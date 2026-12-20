import {estimate,csv} from '../shared/costing.mjs'
import {catalogue,exclusions} from './finish-catalogue.mjs'
const money=n=>new Intl.NumberFormat('en-NZ',{style:'currency',currency:'NZD'}).format(n)
const qty=n=>n.toFixed(2)
const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e}
export function mountEstimator(root,cfg){
  let items=null,result=null
  const rates=Object.fromEntries(catalogue.map(c=>[c.id,[...c.rates]]))
  const status=el('p','Selected scope · indicative NZD · unverified rates','estimate-note')
  const total=el('output','Measuring model…','estimate-total'),comparison=el('p','','estimate-note')
  const tax=el('input');tax.type='checkbox';tax.checked=true;tax.id='estimate-gst'
  const taxLabel=el('label',' Include 15% GST','estimate-tax');taxLabel.prepend(tax)
  const list=el('div'),details=el('details'),summary=el('summary','Measurement basis & exclusions')
  details.append(summary,el('p',exclusions,'estimate-note'))
  const takeoff=el('div');details.append(takeoff)
  const download=el('button','Export finishes schedule','primary estimate-export');download.disabled=true
  const reset=el('button','Reset rates','secondary estimate-reset')
  root.append(el('h2','Finishes allowance'),status,el('p','Rates and line items exclude GST. Swatches show the change from your current total. Original finishes use your edited rates. Rates reset on reload and stay out of shared links.','estimate-note'),total,comparison,taxLabel,list,details,download,reset)
  const views={}
  for(const c of catalogue){
    const d=el('details',undefined,'estimate-item'),heading=el('summary'),sub=el('span',c.label),cost=el('strong','—')
    heading.append(sub,cost);d.append(heading)
    const q=el('p','','estimate-note');d.append(q)
    const alternatives=c.options.map((name,i)=>{
      const line=el('div',undefined,'estimate-rate'),text=el('label',name),input=el('input'),out=el('output','—')
      input.type='number';input.min='0';input.max='1000000';input.step='.01';input.value=rates[c.id][i];input.id='rate-'+c.id+'-'+i
      text.htmlFor=input.id;input.setAttribute('aria-label',name+' NZD per '+c.unit)
      input.oninput=()=>{
        if(input.value===''||!input.validity.valid){input.setAttribute('aria-invalid','true');return}
        input.removeAttribute('aria-invalid');rates[c.id][i]=Number(input.value);refresh()
      }
      input.onblur=()=>{input.value=rates[c.id][i];input.removeAttribute('aria-invalid')}
      line.append(text,input,out);d.append(line);return {line,input,out}
    })
    d.append(el('p',c.basis,'estimate-note'));list.append(d);views[c.id]={cost,q,alternatives}
  }
  function refresh(){
    if(!items){total.textContent='Waiting for 3D model';return}
    result=estimate(items,catalogue,cfg,rates,tax.checked?.15:0)
    total.textContent=money(result.total)
    const signed=n=>(n<0?'−':n>0?'+':'')+money(Math.abs(n))
    const taxBasis=tax.checked?'incl. GST':'ex GST'
    comparison.textContent=signed(result.deltaWithTax)+' vs original finishes · '+taxBasis
    document.getElementById('running-total').textContent='NZD '+money(result.total)
    document.getElementById('running-diff').textContent=(status.textContent.startsWith('Saved')?'Saved takeoff · ':'')+'Unverified · '+taxBasis+' · '+signed(result.deltaWithTax)+' vs original'
    for(const row of result.rows){
      const v=views[row.id];v.cost.textContent=money(row.subtotal)
      v.q.textContent=qty(row.quantity)+' '+row.unit+' · '+row.selected+' · ex GST'
      v.alternatives.forEach(({line,out},i)=>{
        const label=document.getElementById('diff-'+row.id+i)
        if(label){
          const variant=estimate(items,catalogue,{...cfg,[row.id]:i},rates,result.gst)
          const difference=Math.round((variant.total-result.total)*100)/100
          label.textContent=i===row.choice?'Selected':signed(difference)
        }
        line.classList.toggle('selected',i===row.choice)
        out.textContent=money(row.quantity*rates[row.id][i])
      })
    }
    download.disabled=false
    const badge=document.getElementById('estimate-trigger')
    if(badge){badge.textContent='Finishes · '+money(result.total);badge.dataset.amount=money(result.total);badge.parentElement.title='Unverified NZD allowance '+taxBasis}
  }
  function setQuantities(next,offline=false){
    status.textContent=offline?'Saved model takeoff · 3D unavailable on this device · unverified NZD':'Live model takeoff · indicative NZD · unverified rates'
    items=next;takeoff.replaceChildren()
    for(const c of catalogue){
      const zones={}
      items.filter(x=>x.group===c.id).forEach(x=>zones[x.zone]=(zones[x.zone]??0)+x.quantity)
      takeoff.append(el('p',c.label+': '+Object.entries(zones).map(([z,n])=>z+' '+qty(n)+' '+c.unit).join('; '),'estimate-note'))
    }
    refresh()
  }
  function schedule(){
    if(!result)return 'FINISHES ALLOWANCE\nUnavailable until the 3D model is measured.'
    return ['FINISHES ALLOWANCE — NZD, unverified',...result.rows.map(r=>r.label+' / '+r.selected+' / '+qty(r.quantity)+' '+r.unit+' @ '+money(r.rate)+' = '+money(r.subtotal)+' ex GST'),'Subtotal '+money(result.subtotal),'GST '+money(result.tax),'Total '+money(result.total),'Original selection difference ex GST '+money(result.delta),exclusions].join('\n')
  }
  download.onclick=()=>{
    if(!result)return
    const lines=[['Ridge House · concept finishes schedule'],['Source','PR #717; house.mjs d5107b5f6017bcdd750233989a784fd59707a15d; app.mjs 660eaeea644511b7b19e3014aeab7a813cc124fa'],['Status','Unverified editable demonstration allowances, not quotes'],['Item','Selection','Quantity','Unit','Rate NZD ex GST','Subtotal NZD ex GST','Baseline NZD ex GST','Basis'],...result.rows.map(r=>[r.label,r.selected,r.quantity,r.unit,r.rate,r.subtotal,r.baseline,r.basis]),['Subtotal','','','','',result.subtotal],['GST',result.gst*100+'%','','','',result.tax],['Total','','','','',result.total],['Total vs original on selected GST basis','','','','',result.deltaWithTax],['Delta vs original ex GST','','','','',result.delta],['Exclusions',exclusions],[],['Takeoff ID','Group','Zone','Quantity','Unit','Measurement basis'],...items.map(p=>[p.id,p.group,p.zone,p.quantity,p.unit,p.basis]),[],['Alternative','Option','Rate NZD ex GST','Extended allowance NZD ex GST'],...result.rows.flatMap(r=>r.options.map((o,i)=>[r.label,o,rates[r.id][i],(r.quantity*rates[r.id][i]).toFixed(2)]))]
    const url=URL.createObjectURL(new Blob(['\ufeff'+csv(lines)],{type:'text/csv;charset=utf-8'}));const a=el('a');a.href=url;a.download='Ridge-House-finishes.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
  }
  tax.onchange=refresh
  reset.onclick=()=>{for(const c of catalogue){rates[c.id]=[...c.rates];views[c.id].alternatives.forEach(({input},i)=>{input.value=c.rates[i];input.removeAttribute('aria-invalid')})}refresh()}
  return {setQuantities,refresh,schedule}
}
