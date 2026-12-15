import {cost,reading,schedule,enquiry,NZD,nzTime,compareCosts} from './pricing.mjs?v=delta2'
import {poolURL,mosaic,boards,cladding} from './book.mjs'
import {shells,shellFor,shellURL,shellScope} from './shells.mjs'
import {clientLink} from './share.mjs'

function make(parent,tag,text,style){
  const v=document.createElement(tag)
  if(text!==undefined)v.textContent=text
  if(style)v.className=style
  parent.append(v)
  return v
}
function href(host,label,url){
  const a=make(host,'a',label+' ↗')
  a.href=url;a.target='_blank';a.rel='noreferrer noopener'
  return a
}
export const difference=v=>(v<0?'−':v>0?'+':'')+NZD(Math.abs(v))
export function comparison(a,b){
  const change=compareCosts(a,b)
  const totals=NZD(a.total)+' → '+NZD(b.total)+' incl GST on priced items.'
  if(!change.comparable)return totals+' Different lines are priced. Review the gaps before comparing designs.'
  if(!change.ratesChanged)return totals+' Change '+difference(change.delta)+'.'
  return totals+' Price change '+difference(change.rateDelta)+' on kept quantities. Design change '+difference(change.designDelta)+' at current rates.'
}
export function budget({getState,scene,download,manual,notify}){
  let book=null,pending=false,notice='',kept,previous,deadline
  const dialog=make(document.body,'dialog',undefined,'gp-prices')
  dialog.setAttribute('aria-labelledby','gp-cost-heading')
  const header=make(dialog,'div',undefined,'price-top')
  const heading=make(header,'div')
  make(heading,'small','Garden & pool · NZD')
  make(heading,'h2','Selections & costs').id='gp-cost-heading'
  const exit=make(header,'button','Back to garden')
  exit.onclick=()=>dialog.close()
  const body=make(dialog,'div',undefined,'gp-scroll')
  const toolbar=make(body,'div',undefined,'gp-actions')
  const action=(label,fn,cls)=>{
    const b=make(toolbar,'button',label,cls)
    b.onclick=fn
    return b
  }
  const check=action('Check NZ prices',refresh,'gp-dark')
  check.id='gp-check'
  const pin=action('Keep estimate',()=>{kept=cost(getState(),book);render();info.textContent='Estimate pinned in this tab. Later checks leave this version intact.'})
  pin.id='gp-hold'
  action('Enter rates',()=>{dialog.close();manual()})
  action('Estimate CSV',()=>download('Garden-estimate-NZD.csv',schedule(getState(),cost(getState(),book))))
  action('Client schedule',()=>download('Garden-selections.csv',schedule(getState(),cost(getState(),book),true)))
  action('Copy design link',share)
  action('Enquiry draft',()=>{
    const s=getState()
    draftText.value=enquiry(s,clientLink(s,scene.current||'Garden'))
    draft.hidden=false
    draftText.focus()
    draftText.scrollTop=0
  })
  const info=make(body,'p','', 'gp-info')
  info.setAttribute('role','status')
  const draft=make(body,'section',undefined,'gp-draft')
  draft.hidden=true
  make(draft,'h3','Request current pricing')
  make(draft,'p','Edit or save this draft locally. No message is sent. The review link omits private costs and site details.')
  const draftText=make(draft,'textarea')
  draftText.rows=8
  draftText.setAttribute('aria-label','Unsent garden enquiry')
  const save=make(draft,'button','Save draft')
  save.onclick=()=>download('Garden-enquiry-unsent.txt',draftText.value)
  const close=make(draft,'button','Close draft')
  close.onclick=()=>{draft.hidden=true;check.focus()}
  dialog.addEventListener('close',()=>{draft.hidden=true;draftText.value=''})
  const bodyContent=make(body,'div',undefined,'gp-content')
  async function share(){
    const link=clientLink(getState(),scene.current||'Garden')
    if(!link){info.textContent='This layout needs a clearance check before it can be shared.';return}
    try{
      await navigator.clipboard.writeText(link)
      info.textContent='Copied the design. The recipient can review it without your rates, totals or site details.'
    }catch{
      info.textContent='Copy this design link without rates or site details.'
      const input=make(info,'input')
      input.readOnly=true;input.value=link;input.setAttribute('aria-label','Link to design only')
      input.focus();input.select()
    }
  }
  async function refresh(){
    if(pending)return
    pending=true;notice='Checking NZ listings. Only a fixed set of product IDs is requested.'
    render();notify()
    try{
      const r=await fetch('/api/garden-prices',{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
        headers:{Accept:'application/json'},signal:AbortSignal.timeout(12500)})
      if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))throw Error('Retail check unavailable')
      const fresh=reading(await r.json())
      if(!fresh)throw Error('No matching current products')
      book=fresh
      const sizeRefs=fresh.entries.filter(row=>shells.some(s=>s.sku===row.sku)).length
      const matched=fresh.entries.filter(row=>row.status==='priced').length-sizeRefs
      notice=matched+' product prices checked · '+(sizeRefs?sizeRefs+' indicative pool sizes':'pool list unavailable')+' · '+nzTime(fresh.checked)+'. Stock and quantities need confirmation.'
      clearTimeout(deadline)
      deadline=setTimeout(expire,Math.max(0,15*60*1000+fresh.checked-Date.now()+50))
    }catch{
      book=null
      notice='Retail check unavailable. Unverified listings are excluded. Use a project allowance or try again.'
    }finally{
      pending=false;previous=null;render();notify()
    }
  }
  function expire(){
    if(!book||reading(book))return
    notice='Price check expired. Recheck to include retail listings.'
    book=null;render();notify()
  }
  window.addEventListener('pageshow',expire)
  document.addEventListener('visibilitychange',expire)
  function render(){
    const s=getState(),result=cost(s,book),{dims}=result
    check.disabled=pending
    check.textContent=pending?'Checking…':book?'Recheck NZ prices':'Check NZ prices'
    info.textContent=notice||'Check current public listings for the indicated products. No design, account or location is sent.'
    bodyContent.replaceChildren()
    const top=make(bodyContent,'div',undefined,'gp-balance')
    const left=make(top,'div')
    make(left,'small','Priced items · incl GST')
    make(left,'strong',NZD(result.total)).id='gp-total'
    make(left,'div',result.confirmed+' included · '+result.pending+' unpriced or excluded')
    const right=make(top,'div')
    make(right,'small',s.shape+' · '+s.length+' × '+s.width+' m')
    make(right,'strong',dims.volume.toLocaleString('en-NZ')+' L')
    make(right,'div',dims.area.toFixed(2)+' m² wet area · '+dims.edge.toFixed(2)+' m edge')
    const previousReport=kept||previous
    if(previousReport){
      make(bodyContent,'p',(kept?'Pinned estimate':'Before edit')+' '+comparison(previousReport,result),'gp-delta')
    }
    if(s.lining==='Fibreglass'){
      make(bodyContent,'p',shellFor(s)?'Nominal 3 m wide shell · 1.5 m deep, modelled with 1.4 m of water and no shelf. The visual and calculated fill use a simplified rectangular interior. Confirm dimensions, capacity and engineering.':'Custom size. No standard shell rate applies. Check the revised scope with the supplier.')
      href(bodyContent,'Thermasplash Pools · public size list',shellURL)
      make(bodyContent,'p',shellScope+'. The equipment kit does not include installation labour. No supplier affiliation. Published pages may be cached for up to six hours. Source times are shown below.')
    }
    const glass=mosaic[s.lining]
    if(glass)make(bodyContent,'p',glass.title+' · '+dims.area.toFixed(2)+' m² × '+glass.coverage+
      ' sheets/m² + 10% cutting allowance, rounded up to '+dims.sheets+' sheets. Check substrate, shelf, slip and fixing suitability with the installer.')
    if(glass?.clearance)make(bodyContent,'p','Clearance · public supply price only. Ask Tile Trends to confirm stock for this quantity in one batch. Installation is excluded.')
    if(boards[s.boards]||cladding[s.finish])make(bodyContent,'p','Timber · regional supply reference from Stratford, Taranaki. Runs round up to whole lineal metres (lm), including 10% for cuts. Confirm lengths, cover, fixings and delivery before specifying.')
    make(bodyContent,'p','Example project. Retail amounts cover supply. No freight, labour or site works unless a line says so. Confirm stock, GST and suitability directly before specifying. No supplier quote or endorsement.')
    const table=make(bodyContent,'div',undefined,'gp-lines')
    for(const row of result.rows){
      const item=make(table,'article')
      item.dataset.spec=row.sku
      const head=make(item,'div')
      make(head,'b',row.option)
      make(head,'span',row.sku+(row.label===row.option?'':' · '+row.label))
      if(row.url)href(head,row.source,row.url)
      const qty=make(item,'div')
      make(qty,'b',row.qty.toLocaleString('en-NZ',{maximumFractionDigits:3})+' '+(row.qty!==1&&['sheet','plant'].includes(row.unit)?row.unit+'s':row.unit))
      make(qty,'span',row.scope)
      const rate=make(item,'div')
      make(rate,'b',row.rate===null?row.kind:NZD(row.rate)+' / '+row.unit)
      make(rate,'span',[row.rate===null?'':row.kind,row.basis,row.day].filter(Boolean).join(' · '))
      const ext=make(item,'div')
      make(ext,'b',row.included?NZD(row.incl):row.extended===null?'—':NZD(row.extended))
      make(ext,'span',row.included?'incl GST':'Excluded')
      if(!row.included)item.dataset.excluded=''
    }
    const guide=make(bodyContent,'div',undefined,'gp-guide')
    make(guide,'h3','Alternative installed pool guide')
    make(guide,'p',dims.band?'NZ$'+dims.band.map(v=>v.toLocaleString('en-NZ')).join(' – NZ$')+' incl GST for a fibreglass pool supplied and installed. Length and volume guide only.':'This pool falls between published size bands. Ask for a site estimate.')
    href(guide,'Bayside Pools · 15 Dec 2026',poolURL)
    make(guide,'p','Excluded from the subtotal. Check shell type, site, equipment, excavation, crane, fencing and surrounds separately. Never add a glass finish to a fibreglass allowance without installer advice.')
    make(guide,'p','Estimate CSV includes rates. Client schedule and design link omit all prices, allowances, subtotals and deltas. Opening a link does not approve the design.')
  }
  dialog.addEventListener('keydown',e=>e.stopPropagation())
  return {refresh,get pending(){return pending},get message(){return notice},open(){render();dialog.showModal();body.scrollTop=0},get book(){return book},
    before(s){previous=cost(s,book)},get kept(){return kept},
    get status(){return reading(book)?'Checked':'Check NZ prices'},
    get summary(){return cost(getState(),book)}}
}
