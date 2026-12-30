import {copyLink,download} from '../../shared/decision.mjs'
import {viewLabel,selections,schemeNames,lightNames,entry,ledger,money,pin,isAllowed,curate,selected,writingBrief,
  choose,setRate,rateKey,rateSlot,parseRate,published,fresh,pack,unpack,schedule,scopes,basis,standard,taxSource,clientView} from '../../shared/specification.mjs?v=fixture2'
const $=id=>document.getElementById(id)
export const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const safe=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const date=d=>d?new Date(d+'T00:00:00Z').toLocaleDateString('en-NZ',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}):''
const options=(a,k)=>a.map((v,i)=>'<option value="'+i+'"'+(i===k?' selected':'')+'>'+v+'</option>').join('')
const letter=k=>k?'B':'A'
const list=(id,name,desc='',glyph='out')=>'<button class="list" id="'+id+'"><span>'+name+(desc?'<small>'+desc+'</small>':'')+'</span>'+icon(glyph)+'</button>'
const link=(url,name,desc='')=>'<a class="list" href="'+safe(url)+'"><span>'+name+(desc?'<small>'+desc+'</small>':'')+'</span>'+icon('out')+'</a>'
function ref(p){
  return (p.url?'<a href="'+p.url+'" rel="noopener noreferrer" target="_blank">'+p.source+' ↗</a>':p.source)+(p.date?' · '+date(p.date):'')
}
export function swatch(i,j,type='swatch'){
  const r=selections[i],o=r.options[j]
  const kind=o.texture?(j===2?'tinted':''):i===0?'paint':i===4||i===5||i===11?'metal':'cloth'
  const style='--tone:'+o.colour+(o.texture?';--texture:url('+o.texture+')':'')
  return '<span aria-hidden="true" class="'+type+'" style="'+style+'"><span class="texture '+kind+'"></span>'+
    (type==='swatch'?icon('tick'):type==='sampleDetail'?'<span class="ref">'+o.code+' · '+o.name+'</span>':'')+'</span>'
}
function sourceLine(p){
  const orig=p.raw==null?'':p.excl?'Input '+money(p.raw)+' excl GST. ':''
  return '<p>'+p.basis+' · '+ref(p)+'</p><p>'+orig+p.quantity+' '+p.unit+' × '+money(p.cents)+' · '+p.scope+'<br>'+
  (p.subtotal==null?'No subtotal':money(p.subtotal)+' incl GST')+'</p>'
}
export function mountPanels(api){
  const {get,change,getRole,setRole,getEngine,url,enquiry,furniture,choosePart,toast,savedKey}=api
  const dialog=$('sheet'),body=$('details')
  let cancel
  function close(){dialog.close()}
  $('close').onclick=close
  dialog.addEventListener('click',e=>{
    if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)close()
  })
  dialog.addEventListener('close',()=>{cancel?.abort();body.replaceChildren()})
  const message=t=>$('notice').textContent=t
  function show(title,html,sub='Coastal House · Example',wide=false){
    cancel?.abort();cancel=new AbortController()
    $('context').textContent=sub
    $('sheetTitle').textContent=title
    dialog.classList.toggle('wide',wide)
    body.innerHTML=html+'<output id="notice" aria-live="polite"></output>'
    if(!dialog.open)dialog.showModal()
    dialog.scrollTop=0
    $('sheetTitle').focus({preventScroll:true})
    return cancel.signal
  }
  let paint
  const priceButton=()=>'<button id="checkPacks" class="list"><span>'+(paint?.label()??'Compare paint packs')+
    '<small>Gallery wall · Check retail or enter your own prices</small></span>'+icon('out')+'</button>'
  async function openPaint(){
    if(paint)return paint.open()
    const signal=show('Paint by the pack','<p role="status">Opening pack calculator…</p>','Material Atelier · PT-01')
    try{
      const {priceTools}=await import('./packs.mjs?v=nz2')
      if(signal.aborted)return
      paint=priceTools({...api,budget,show,swatch,close})
      paint.open()
    }catch{if(!signal.aborted)message('Price tools unavailable. Your schedule is unchanged.')}
  }
  function reset(){
    paint?.clear()
    change(fresh());close();toast('Example restored · Undo to return')
  }
  function role(){
    const architect=getRole()==='architect'
    show('Review together','<p>Switch tools during a design review. Both views use this room and the same selections.</p>'+
      list('asClient','Client'+(!architect?' · Current view':''),'Walk the room, compare the two schemes and shortlist individual choices.','bookmark')+
      list('asArchitect','Architect'+(architect?' · Current view':''),'Curate the alternatives on offer, adjust dated unit rates and open a local 3D model.','pencil')+
      '<p class="small">These are presentation modes. Anyone with the link can change their own copy. An architect must confirm the specification separately.</p>'+
      list('openModel','Study a private model','Open a self-contained GLB in this browser. No upload.')+
      list('projectInfo','About this example','Scope, dimensions, light and pricing.'))
    $('asClient').onclick=()=>{setRole('client');close();toast('Client view · bookmark a choice to shortlist it')}
    $('asArchitect').onclick=()=>{setRole('architect');details()}
    $('openModel').onclick=openModel;$('projectInfo').onclick=project
  }
  async function openModel(){
    const signal=cancel.signal
    message('Preparing the local viewer…')
    try{
      const {mountModel}=await import('./model.mjs?v=sharp1')
      if(signal.aborted)return
      close();mountModel($('model'))
    }catch{if(!signal.aborted)message('Could not open the private viewer. The example stays available.')}
  }
  function project(){
    const s=get()
    show('Coastal House','<p>A living room and kitchen in a fictional New Zealand home. Start the walkthrough, pause anywhere, then touch the part you want to change.</p>'+
      list('newReview','Review as client or architect','Curate a palette and price it before a client presentation.')+
      list('openModel','Study a private model','GLB · opens only in this browser')+
      link(furniture(s),'Furniture study','Inspect the six finishes, adjust quantities or check access. Save custom rates first. They stay out of the study and its return link.')+
      '<h3>What the model shows</h3><p>The example floor is 14 × 8 m. The measured wall is 7.88 × 2.97 m. Dimensions and lighting refer to this model only. Daylight and dusk are art directed. Neutral light reduces colour cast for comparison.</p>'+
      '<p>Furnishings and fittings are design studies. Swatches indicate character, not colour accuracy. Confirm dimensions, finishes, lead times and supplier terms against physical samples and project documentation.</p>'+
      '<h3>What the budget covers</h3><p>CH-CP-01 uses example practice allowances and public prices for selected taps and lights. It excludes unpriced and differently scoped items on both sides. It is not a project estimate or a supplier offer.</p>'+
      '<p class="small">Model finishes use the existing Assembl material library and original geometry. <a href="'+taxSource+'" target="_blank" rel="noopener noreferrer">GST basis · Inland Revenue ↗</a></p>'+
      '<div class="actions"><button class="outline" id="reset">Reset example</button><a class="button ink" href="'+enquiry(s)+'">Draft an enquiry '+icon('out')+'</a></div>'+
      '<p class="small">Custom rates are left unpriced in this enquiry. Use Save &amp; share to include them.</p>','assembl Specification Studio')
    $('openModel').onclick=openModel;$('newReview').onclick=role;$('reset').onclick=reset
  }
  function details(j=selected(get(),get().focus)){
    const s=get(),i=s.focus,r=selections[i],p=entry(s,i,s.side,j)
    const active=j===selected(s,i),inUse=j===selected(s,i,0)||j===selected(s,i,1),canEdit=getRole()==='architect'
    const other=entry(s,i,1-s.side)
    const like=p.subtotal!=null&&other.subtotal!=null&&p.scope===other.scope
    const delta=like?(s.side?1:-1)*(p.subtotal-other.subtotal):null
    const select=r.options.map((o,k)=>{
      if(!canEdit&&!isAllowed(s,i,k))return ''
      const line=entry(s,i,s.side,k)
      return '<button data-option="'+k+'" class="cat">'+swatch(i,k,'chip')+'<span class="stretch"><strong>'+o.name+(k===selected(s,i)?' · In room':'')+
        '</strong><small>'+o.code+' · '+(isAllowed(s,i,k)?line.basis:'Hidden from client')+'</small></span><span class="cash">'+money(line.cents)+'</span></button>'
    }).join('')
    show(r.name,swatch(i,j,'sampleDetail')+
      '<div class="row"><h3>'+p.finish+'</h3><span class="ref">'+p.code+'</span></div>'+
      '<div class="actions">'+(active?'<button class="ink" id="short">'+icon('bookmark')+(p.status==='Shortlisted'?'Remove from shortlist':'Shortlist')+'</button>':
        '<button class="ink" id="use" '+(isAllowed(s,i,j)?'':'disabled')+'>Apply to '+letter(s.side)+'</button>')+
        '<button class="outline" id="look">View in room</button></div>'+
      (i===0?priceButton():'')+
      (i===11?'<button class="outline" id="lampPower">'+(s.lamp?'Switch lamp off':'Switch lamp on')+'</button>':'')+
      '<div class="block"><div class="row"><strong class="rate">'+money(p.cents)+(p.cents!=null?' / '+p.unit:'')+'</strong><span class="small">'+standard+'</span></div>'+
      sourceLine(p)+'<p class="small">'+(like?(active?'B − A':'If applied, B − A')+' for this item · '+money(delta,true):'Outside the comparison. A price is missing or the scopes differ.')+'</p></div>'+
      '<p>'+p.note+'</p>'+
      (p.drawing?'<a class="small" target="_blank" rel="noopener noreferrer" href="'+p.drawing+'">Product specification ↗</a>':'')+
      '<p class="small">Check a physical sample. Image and texture scale are indicative. '+(p.url?'Retail reference only. The fitting is an approximation.':'')+'</p>'+
      (canEdit?'<h3>Architect tools</h3><div class="actions"><button id="editRate" class="ink">Edit unit rate</button>'+
        '<button class="outline" id="visibility" '+(inUse?'disabled':'')+'>'+(isAllowed(s,i,j)?'Hide choice':'Offer choice')+'</button></div>'+
        '<p class="small">'+(inUse?'In use in a scheme. Change that selection before hiding this option.':'Hidden choices remain in the architect view only.')+'</p>':'')+
      '<h3>'+(canEdit?'Curate options':'Available finishes')+'</h3>'+select+
      '<div class="actions"><button class="outline" id="showBudget">View full schedule</button></div>',
      r.id+' · '+(canEdit?'Architect':'Material Atelier')+' · '+letter(s.side)+' '+schemeNames[s.side])
    body.querySelectorAll('[data-option]').forEach(b=>b.onclick=()=>details(+b.dataset.option))
    if(active)$('short').onclick=()=>{change(pin(s,i));details(j)}
    else $('use').onclick=()=>{change(choose(s,i,j));close();toast(p.finish+' · applied to scheme '+letter(s.side))}
    $('look').onclick=()=>{close();choosePart(i,true)}
    if(i===0)$('checkPacks').onclick=openPaint
    if(i===11)$('lampPower').onclick=()=>{change({...s,lamp:1-s.lamp});close()}
    if(canEdit){
      $('editRate').onclick=()=>editRate(i,j)
      $('visibility').onclick=()=>{change(curate(s,i,j));details(j)}
    }
    $('showBudget').onclick=budget
  }
  function editRate(i,j){
    const s=get(),p=entry(s,i,s.side,j),r=s.rates[rateKey(i,j)]
    const kind=r?.kind??(p.cents==null?2:0)
    show('Set a unit rate','<p><strong>'+p.name+' · '+p.finish+'</strong><br>'+p.quantity+' '+p.unit+' in this room. The rate applies to this option in either scheme.</p>'+
      '<form id="rateForm" class="quote"><label class="full">Price source<select id="rateKind">'+options(basis,kind)+'</select></label>'+
      '<label>NZD per '+p.unit+'<input type="text" inputmode="decimal" maxlength="10" autocomplete="off" id="rateValue" value="'+(p.raw==null?'':(p.raw/100).toFixed(2))+'"></label>'+
      '<label>GST basis<select id="excl">'+options(['Incl GST','Excl GST'],p.excl)+'</select></label>'+
      '<label>Scope<select id="rateScope">'+options(scopes,scopes.indexOf(p.scope))+'</select></label>'+
      '<label>Source date<input id="rateDate" required type="date" min="2000-01-01" max="2099-12-31" value="'+(p.date||published)+'"></label>'+
      '<p class="small full">Enter final client prices only. Keep trade costs and margins out. Use a quote only with supplier evidence. Prices are unverified and excluded from links by default. Exclusive rates gain 15% GST, rounded per unit.</p>'+
      '<div class="actions full"><button class="ink" type="submit">Save rate</button><button type="button" class="outline" id="cancelRate">Cancel</button></div></form>'+
      (r?'<button id="restoreRate" class="outline">Restore example rate</button>':''),'Architect · '+p.code)
    const adjust=()=>{
      const off=+$('rateKind').value===2
      $('rateValue').disabled=off;$('excl').disabled=off
    }
    $('rateKind').onchange=adjust;adjust()
    $('cancelRate').onclick=()=>details(j)
    if(r)$('restoreRate').onclick=()=>{change(setRate(s,i,j,null));details(j)}
    $('rateForm').onsubmit=e=>{
      e.preventDefault()
      try{
        const k=+$('rateKind').value
        const rate={kind:k,scope:+$('rateScope').value,date:$('rateDate').value,excl:k===2?0:+$('excl').value,amount:k===2?0:parseRate($('rateValue').value)}
        change(setRate(s,i,j,rate));details(j)
      }catch(err){message(err.message)}
    }
  }
  function exportCsv(s,shared=false){
    const data=schedule(s,url(s,shared))
    download(new Blob([data],{type:'text/csv;charset=utf-8'}),'Coastal-House-Selections.csv')
    message(shared?'Client schedule prepared with the same prices as the link.':'Working schedule prepared. It includes entered amounts. Its link hides custom prices.')
  }
  function budget(){
    const s=get(),l=ledger(s)
    const summaries=[['A · Pumice',l.a],['B · Estuary',l.b],['Difference · B − A',l.delta]]
    const item=(p,k)=>'<div class="block"><span class="ref">'+letter(k)+' · '+p.code+'</span><p><strong>'+p.finish+'</strong> · '+p.status+'</p>'+
        sourceLine(p)+'<p class="small">'+p.note+'</p><div class="actions"><button class="outline" data-pin="'+p.row+'-'+k+'">'+(p.status==='Shortlisted'?'Remove':'Shortlist')+'</button>'+
        '<button data-go="'+p.row+'-'+k+'">View '+letter(k)+' '+icon('out')+'</button></div></div>'
    const sum=p=>'<span>'+p.finish+'<small>'+money(p.subtotal)+(p.status==='Shortlisted'?' · Saved':'')+'</small></span>'
    const rows=l.rows.map(({a,b,reason,delta},i)=>'<details id="line'+i+'"><summary><span>'+a.name+'<small>'+a.id+' · '+a.quantity+' '+a.unit+'</small></span>'+
      sum(a)+sum(b)+'<span>'+(reason||money(delta,true))+'</span></summary><div class="sources">'+item(a,0)+item(b,1)+'</div></details>')
    show('Selections schedule','<div class="costs">'+summaries.map(([label,value],i)=>'<span><small>'+label+'</small>'+money(value,i===2)+'</span>').join('')+'</div>'+
      '<p><strong>'+standard+' · '+l.count+' of '+l.rows.length+' matched items</strong></p>'+
      '<p class="small">Comparable subtotals only. No whole-project total. Each item below shows the source, date, units, supply and installation basis.'+
      (l.missing.length?' Excluded on both sides · '+l.missing.join(', ')+'.':'')+'</p>'+
      '<div class="actions keep"><button id="download" class="ink">Export CSV</button><button id="review" class="outline">Save &amp; share</button>'+
      '<button id="pinned" aria-pressed="false">Shortlist ('+l.shortlist.length+')</button></div>'+
      priceButton()+
      '<div class="budget"><div class="comparison ref"><span>Selection</span><span>Scheme A</span><span>Scheme B</span><span>B − A</span></div>'+rows.join('')+'</div>'+
      '<p class="small" id="emptyPins" hidden>Use the bookmark in Material Atelier to keep a choice, or open a row in this schedule and choose Shortlist.</p>'+
      '<p class="small">CH-CP-01 · Illustrative practice budget, '+date(published)+'. MX-01 and LT-01 include public retail references. Check the date on each option. Prices, product matches and site allowances need checking. The CSV includes both schemes and any custom rates. No selection is an approval or order.</p>',
      'Coastal House · Design review',true)
    $('checkPacks').onclick=openPaint
    $('download').onclick=()=>exportCsv(s)
    $('review').onclick=()=>save(false)
    $('pinned').onclick=()=>{
      const on=$('pinned').getAttribute('aria-pressed')==='false'
      $('pinned').setAttribute('aria-pressed',String(on))
      $('pinned').textContent=on?'All items':'Shortlist ('+l.shortlist.length+')'
      $('emptyPins').hidden=!on||!!l.shortlist.length
      l.rows.forEach(({a,b},i)=>$('line'+i).hidden=on&&a.status!=='Shortlisted'&&b.status!=='Shortlisted')
    }
    for(const button of body.querySelectorAll('[data-pin]'))button.onclick=()=>{
      const [i,k]=button.dataset.pin.split('-').map(Number)
      const old=dialog.scrollTop,open=[...body.querySelectorAll('details[open]')].map(d=>d.id)
      const filtered=$('pinned').getAttribute('aria-pressed')==='true'
      change({...pin({...s,side:k},i),side:s.side})
      budget()
      open.forEach(id=>$(id).open=true)
      if(filtered)$('pinned').click()
      dialog.scrollTop=old
    }
    for(const button of body.querySelectorAll('[data-go]'))button.onclick=()=>{
      const [i,k]=button.dataset.go.split('-').map(Number)
      change({...s,side:k},false);close();choosePart(i,true)
    }
  }
  function writing(){
    show('Design review brief',
      '<p>Prepare a follow-up for an architect and client using both schemes. The text below is a prompt to review and use in your chosen AI tool.</p>'+
      '<p class="small">No AI service is connected. Nothing leaves this page automatically. Custom rates are removed, including from the matched budget difference.</p>'+
      '<label class="formLabel">Editable prompt<textarea id="writingText" rows="11" autocomplete="off" spellcheck="false"></textarea></label>'+
      '<div class="actions"><button class="ink" id="copyWriting">Copy prompt</button><button class="outline" id="saveWriting">Save text</button></div>'+
      '<p class="small">Edited text stays in this panel until you close it. Confirm sources before using a generated draft.</p>','Coastal House · AI workflow')
    $('writingText').value=writingBrief(get())
    $('copyWriting').onclick=async()=>{
      const field=$('writingText'),ok=await copyLink(field.value,field)
      if(dialog.open&&$('writingText')===field)message(ok?'Prompt copied. Nothing sent.':'Choose Copy to keep the selected prompt.')
    }
    $('saveWriting').onclick=()=>download(new Blob([$('writingText').value],{type:'text/plain;charset=utf-8'}),'Coastal-House-Review-Prompt.txt')
  }
  function save(drafting=false){
    const s=get(),custom=Object.keys(s.rates).length>0
    const rates=Object.entries(s.rates).flatMap(([key,r])=>{
      const k=+key,[i,j]=rateSlot(k)
      if(r.kind===2||![selected(s,i,0),selected(s,i,1)].includes(j))return []
      return [{k,item:entry(s,i,s.side,j)}]
    })
    const choices=rates.map(({k,item},n)=>'<label class="check"><input type="checkbox" id="'+(n?'include'+k:'include')+'" data-price="'+k+'"><span>'+item.code+' · '+item.finish+
      '<small>'+money(item.cents)+' / '+item.unit+' incl GST · '+item.scope+'</small></span></label>').join('')
    let stored=null
    try{const value=localStorage.getItem(savedKey);if(value)stored=api.decode('spec='+value)}catch{}
    const signal=show(drafting?'Your project enquiry':'Keep this decision',
      '<p><strong>Scheme '+letter(s.side)+' · '+schemeNames[s.side]+'</strong> · '+lightNames[s.light]+' · '+viewLabel(s)+'</p>'+
      '<p class="small">The link contains two example schemes, the palette, shortlist, view and light. Anyone who has it can edit their own copy. Opening a link gives no approval.</p>'+
      (rates.length?'<h3>Prices to share</h3><p class="small">Tick only final client prices you can disclose. Each amount you tick is visible in the link, QR board, client schedule and draft. Other custom prices stay unpriced and outside the comparison.</p>'+choices:custom?'<p class="small">Withheld or unused custom prices stay out of this decision.</p>':'')+
      '<p id="sharedBudget"></p>'+
      '<label class="formLabel">Decision link<input id="link" type="text" readonly></label>'+
      '<div class="actions"><button id="copy" class="ink">Copy link</button><a id="draft" class="button outline">Draft enquiry '+icon('out')+'</a></div>'+
      '<p class="small">Review the draft on the Assembl site. Nothing is sent by opening it.</p>'+
      '<h3>For the meeting</h3>'+
      (getEngine()?list('board','Comparison board','A and B from this camera and light, with the matched cost change and a QR link. JPEG.'):'<p class="small">The comparison board needs 3D. The schedule and decision link still work with preset views.</p>')+
      list('download','Client selections schedule','Both schemes, the same prices as the link, sources and shortlist status. CSV.','book')+
      list('writing','Design review brief','Prepare a private AI prompt from the two schemes, without custom rates.','pencil')+
      '<h3>On this device</h3><p class="small">Save a private copy in this browser including all entered prices. A shared link never overwrites it.</p>'+
      '<div class="actions"><button id="local" class="outline">'+(stored?'Replace saved copy':'Save to device')+'</button>'+
      (stored?'<button id="restore">Restore</button><button id="forget">Forget</button>':'')+'</div>'+
      '<output id="progress" class="small" aria-live="polite"></output>','Coastal House · Design review')
    const publicState=()=>clientView(s,[...body.querySelectorAll('[data-price]:checked')].map(x=>+x.dataset.price))
    const update=()=>{
      const v=publicState(),l=ledger(v)
      $('link').value=url(v,true);$('draft').href=enquiry(v,true)
      $('copy').textContent='Copy link'
      $('sharedBudget').textContent='Shared change · B − A · NZD '+money(l.delta,true)+' incl GST · '+l.count+'/'+l.rows.length+' items'
    }
    for(const box of body.querySelectorAll('[data-price]'))box.onchange=update
    update()
    $('copy').onclick=async()=>{
      const ok=await copyLink($('link').value,$('link'))
      if(!signal.aborted)$('copy').textContent=ok?'Copied':'Select and copy'
    }
    $('link').onclick=e=>e.target.select()
    $('writing').onclick=writing
    $('download').onclick=()=>exportCsv(publicState(),true)
    $('local').onclick=()=>{
      try{localStorage.setItem(savedKey,url(s,true).split("#spec=")[1]);save();message('Saved in this browser.')}
      catch{message('This browser blocks local saves. Use the decision link instead.')}
    }
    if(stored){
      $('restore').onclick=()=>{paint?.clear();change(stored);close();toast('Saved copy restored')}
      $('forget').onclick=()=>{
        try{localStorage.removeItem(savedKey);save();message('Saved copy removed.')}
        catch{message('Browser storage unavailable.')}
      }
    }
    if($('board'))$('board').onclick=async e=>{
      const target=e.currentTarget,v=publicState(),token=url(v,true)
      target.disabled=true;target.querySelector('span').textContent='Preparing the board…'
      try{
        const {board}=await import('./board.mjs?v=view1')
        if(signal.aborted)return
        await board(getEngine(),v,token,signal)
        if(!signal.aborted)target.querySelector('span').textContent='Comparison board prepared · save again'
      }catch{
        if(!signal.aborted)target.querySelector('span').textContent='Board unavailable. Try the CSV or link.'
      }finally{target.disabled=false}
    }
  }
  return {details:()=>details(),budget,save,project,role,writing,
    badges:()=>paint?.badges(),isCustomPaint:()=>!!paint?.custom(),forget:()=>paint?.clear()}
}
