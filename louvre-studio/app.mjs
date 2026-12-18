import {defaults,readConfig,toParams,quote,money,size,options} from './estimate.mjs?v=deck1'
import {missingDetails} from './interpret.mjs?v=deck1'
import {ready,interpret} from './assistant.mjs?v=deck1'

const $=id=>document.getElementById(id)
const text=(id,v)=>$(id).textContent=v
const show=(id,on=true)=>$(id).hidden=!on
const entries=Object.entries
function node(tag,label){
 const el=document.createElement(tag)
 if(label!=null)el.textContent=label
 return el
}
const query=new URLSearchParams(location.search)
let config=readConfig(query),before=null,baseline=null,view=null,above=false
let goals=[],modelAvailable=false,confirmed=new Set(),version=0
const names={evening:'Evening use',ease:'Easy operation',area:'Keep area',saving:'Lowest cost'}
const example='Cover our 4.2 × 3 m deck in Mount Maunganui. Carbon finish and automatic blades, LED strips for evening dinners. Budget $11k. Side gate access.'
const baseInfo='A local model suggests priorities. Sizes and pricing follow fixed rules.'
const ksize=c=>size(c.width)+' × '+size(c.depth)+' m'
const describe=c=>ksize(c)+', '+c.finish.toLowerCase()+', '+(c.motor?'motorised':'manual')+', '+(c.light?'LED strips':'no lights')
const narrow=matchMedia('(max-width:760px)')
const controls=['width','depth','angle','sun','light','motor']
const siteFields=['site','fixing','access']
const goalSet=new Set()
const valid=()=>['width','depth','budget'].every(k=>$(k).validity.valid)
const budget=()=>$('budget').validity.valid?+$('budget').value:0
const missing=()=>missingDetails({...config,width:confirmed.has('width')?config.width:null,
 depth:confirmed.has('depth')?config.depth:null,budget:budget(),...Object.fromEntries(siteFields.map(k=>[k,$(k).value.trim()]))})

function notify(message=''){
 text('status',message);show('status',!!message)
}
function page(id,reveal=true){
 const active=$(id)
 document.querySelectorAll('[data-page]').forEach(btn=>{
  const on=btn.dataset.page===id
  show(btn.dataset.page,on)
  if(on)btn.setAttribute('aria-current','page')
  else btn.removeAttribute('aria-current')
 })
 active.before($('status'))
 if(reveal){
  document.querySelector('.panel').scrollTop=0
  if(narrow.matches)document.querySelector('main').scrollIntoView({block:'start'})
 }
}
for(const btn of document.querySelectorAll('[data-page],[data-go]')){
 btn.onclick=()=>{cancelOffer();notify();page(btn.dataset.page||btn.dataset.go)}
}
function fill(){
 for(const k of controls){
  if(typeof defaults[k]==='boolean')$(k).checked=config[k]
  else $(k).value=config[k]
 }
 for(const item of document.querySelectorAll('[data-finish]'))item.setAttribute('aria-pressed',String(item.dataset.finish===config.finish))
 for(const k of ['angle','sun'])$(k).previousElementSibling.value=config[k]+'°'
}
function snapshot(){
 return {config:{...config},amount:budget(),confirmed:[...confirmed],goals:[...goals],selected:[...goalSet],
  notes:Object.fromEntries([...siteFields,'notes'].map(id=>[id,$(id).value]))}
}
function restore(s){
 config={...s.config}
 $('budget').value=s.amount||''
 confirmed=new Set(s.confirmed)
 goals=s.goals;goalSet.clear();s.selected.forEach(k=>goalSet.add(k))
 for(const [id,value] of entries(s.notes))$(id).value=value
 render()
}
function previous(){
 before=snapshot();show('undo')
}
function checkInputs(){
 const okay=valid()
 $('review').disabled=$('save').disabled=!okay||!!pending
 if(!okay){
  const problem=!$('width').validity.valid||!$('depth').validity.valid?'Check the dimensions under Design.':'Check the supply budget under Costs.'
  text('gap',problem+' Showing the last valid roof.')
  $('gap').dataset.kind='over'
  text('advice','');$('choices').replaceChildren()
 }
 return okay
}
function costs(){
 const {lines,total}=quote(config),limit=budget(),gap=limit-total
 text('price',money(total))
 text('ledCost','+'+money(quote({...config,light:true}).lines[3].cost))
 $('lines').replaceChildren(...[...lines,{label:'Total incl GST',cost:total}].map(({label,cost})=>{
  const el=node('div');el.className='row'
  el.append(node('span',label),node('span',money(cost)))
  return el
 }))
 $('gap').dataset.kind=!limit?'':gap<0?'over':'fit'
 text('gap',limit?(gap<0?money(-gap)+' over':gap>0?money(gap)+' under':'Exactly on')+' the '+money(limit)+' supply budget.':'Installation and delivery excluded.')
 for(const id of ['delta','base','restore'])show(id,!!baseline)
 if(baseline){
  const ref=quote(baseline.config).total,diff=total-ref
  text('delta',diff?money(Math.abs(diff))+(diff>0?' more':' less')+' than saved '+money(ref):'Same cost as saved design · '+money(ref))
  text('base','Saved · '+describe(baseline.config)+' · '+money(ref))
 }
 if(!checkInputs())return
 show('priorities',!!goals.length)
 $('goals').replaceChildren(...goals.map(key=>{
  const b=node('button',names[key]);b.setAttribute('aria-pressed',String(goalSet.has(key)))
  b.onclick=()=>{goalSet.has(key)?goalSet.delete(key):goalSet.add(key);costs();$('goals').children[goals.indexOf(key)].focus({preventScroll:true})}
  return b
 }))
 const alternatives=options(config,limit,[...goalSet])
 text('advice',!limit?'':gap>=0?'Fits the supply budget. Allow separately for installation and delivery.':
   !alternatives.length?'Manual blades without lights are already selected. Review dimensions or the supply budget with a supplier.':
   alternatives[0].price>limit?'No option fits at this size. You can still reduce the gap.':'Keep the same roof size. Select a change to try it.')
 $('choices').replaceChildren(...alternatives.map(o=>{
  const b=node('button')
  const result=o.price>limit?money(o.price-limit)+' over':o.price<limit?money(limit-o.price)+' left':'on budget'
  const note=o.trade.length?' · Check '+o.trade.map(t=>names[t].toLowerCase()).join(' and '):''
  b.append(node('span',o.label),node('span',money(o.price)),node('small','Save '+money(o.saving)+' · '+result+note))
  b.onclick=()=>{
   previous()
   if(!baseline){baseline=snapshot();text('save','Update baseline')}
   config.motor=o.motor;config.light=o.light
   render();notify('Updated · '+o.label.toLowerCase()+'. The saved design is available below.')
   $('review').focus({preventScroll:true})
  }
  return b
 }))
}
function render(syncControls=true){
 version++
 if(syncControls)fill()
 costs()
 text('size',ksize(config)+'  /  '+size(config.width*config.depth)+' m²')
 $('garden').href='/showrooms/grounds/?louvre=1&'+toParams(config)
 if(view)view.update(config)

}
for(const id of controls){
 const el=$(id)
 el.oninput=()=>{
  if(!el.validity.valid){version++;checkInputs();return}
  const val=el.type==='checkbox'?el.checked:+el.value
  config[id]=val
  if(id==='width'||id==='depth')confirmed.add(id)
  if(id==='sun'||id==='angle')el.previousElementSibling.value=val+'°'
  notify()
  // Keep the editing cursor and any temporarily empty sibling input intact.
  render(false)

 }
}
$('budget').oninput=()=>{version++;notify();costs()}
for(const b of document.querySelectorAll('[data-finish]'))b.onclick=()=>{
 if(!checkInputs())return
 config.finish=b.dataset.finish;notify();render()
}
$('save').onclick=()=>{
 baseline=snapshot();text('save','Update baseline');costs()
}
$('restore').onclick=()=>{previous();restore(baseline);notify('Restored the saved design and budget.')}
$('undo').onclick=()=>{if(before){const old=before;previous();restore(old);text('undo','Swap designs');notify()}}
let pending
function cancelOffer(){
 version++;pending=null;show('apply',false);show('dismiss',false);show('proposal',false);checkInputs()
}
$('dismiss').onclick=()=>{cancelOffer();$('request').focus()}
$('example').onclick=()=>{cancelOffer();$('request').value=example;$('request').focus();notify()}
$('request').oninput=()=>{cancelOffer();notify()}
text('engine',baseInfo)
ready().then(ok=>{
 modelAvailable=ok
 if(ok)text('engine','Your browser’s AI checks site details on this device. Prices use fixed rules.')
})
$('briefForm').onsubmit=e=>{e.preventDefault();read()}
async function read(){
 const description=$('request').value.trim()
 if(description.length<3){notify('Describe your deck or choose an example.');return}
 cancelOffer();notify()
 const revision=version
 $('build').disabled=true;text('build','Reading brief…')
 try{
  const result=await interpret(description,modelAvailable)
  if(revision!==version)return
  const {values,warnings,source,goals:found}=result
  const sourceText={
   local:'Read on this device',device:'Read with browser AI',
   fallback:'Browser AI unavailable · read locally'
  }[source]
  const card=$('proposal')
  show('proposal');card.replaceChildren(node('p',sourceText))
  const cfg={...config,...values},limit=values.budget??budget()
  if(warnings.length){card.append(node('p',warnings.join(' ')+' No changes applied.'))}
  else if(!Object.keys(values).length&&!found.length){
   card.append(node('p','Try a width and projection such as 4 × 3 m, a finish or a budget in NZD. No changes applied.'))
  }else{
   const total=quote(cfg).total,delta=total-quote(config).total
   const message=limit?(limit===total?' · on budget':' · '+money(Math.abs(total-limit))+(total>limit?' over':' left')):''
   const confirmedSize=Object.fromEntries(['width','depth'].filter(k=>k in values||confirmed.has(k)).map(k=>[k,cfg[k]]))
   const details=Object.fromEntries(siteFields.map(k=>[k,values[k]??$(k).value]))
   const missingNow=missingDetails({...confirmedSize,...details,budget:limit})
   const seen=siteFields.filter(k=>values[k]).map(k=>values[k])
   card.append(node('strong',money(total)+' supply'+message),node('p',describe(cfg)+' · '+cfg.angle+'° open.'))
   if(delta)card.append(node('p',money(Math.abs(delta))+(delta>0?' more':' less')+' than the current roof.'))
   card.append(node('p','Unspecified settings stay as shown.'))
   if(found.length)card.append(node('p','Suggested priorities · '+found.map(t=>names[t]).join(', ')))
   if(seen.length)card.append(node('p','Site details · '+seen.join(' · ')))
   if(missingNow.length)card.append(node('p','Please confirm '+missingNow.join(', ').toLowerCase()+'.'))
   pending={...result,revision}
   show('apply');show('dismiss');checkInputs()
  }
  if(narrow.matches||card.getBoundingClientRect().bottom>innerHeight)card.scrollIntoView({block:narrow.matches?'start':'center'})
 }finally{
  $('build').disabled=false;text('build','Read brief →')
 }
}
$('apply').onclick=()=>{
 if(!pending||pending.revision!==version){cancelOffer();notify('The settings changed. Read the brief again before applying.');return}
 const {values,source,goals:found}=pending
 cancelOffer()
  const newlyRead=[]
  previous()
  for(const [key,value] of entries(values)){
   if(key in defaults){
    config[key]=value
    if(key==='width'||key==='depth')confirmed.add(key)
   }else if([...siteFields,'budget'].includes(key))$(key).value=value
   newlyRead.push(key)
  }
  goals=found;goalSet.clear();goals.forEach(t=>goalSet.add(t))
  render()
  const next=budget()?'cost':'design'
  page(next)
  const notes=[newlyRead.length?describe(config)+'.':'Kept the current design.']
  if(!confirmed.has('width')||!confirmed.has('depth'))notes.push('Confirm the dimensions before requesting a price.')
  if(source==='device')notes.push('Browser AI checked for site details. Review them in your brief.')
  if(source==='fallback')notes.push('Browser AI was unavailable. Used the local rules and priority model.')
  if(!budget()&&goals.length)notes.push('Suggested priorities · '+goals.map(k=>names[k]).join(', ')+'.')
  if(missing().length)notes.push('Still needed · '+missing().join(', ').toLowerCase()+'.')
  notify(notes.join(' '))

}
function compose(){
 const gaps=missing(),{lines,total}=quote(config),delta=budget()-total
 text('gaps',gaps.length?'Still to confirm · '+gaps.join(', ').toLowerCase()+'.':'Your details are complete for a supplier review.')
 const notes=[
  'Could you check this louvred roof and price the installation separately?',
  '',ksize(config)+(confirmed.size===2?'':' (measurements to confirm)'),
  config.finish+' · '+(config.motor?'motorised':'manual')+' blades · '+(config.light?'LED strips':'no lights'),
  'Modelled at '+config.angle+'° blade opening and '+config.sun+'° sun elevation.',
  ...siteFields.map((k,i)=>['Site','Fixing','Access'][i]+' — '+($(k).value.trim()||'to confirm')),
  $('notes').value.trim(),
  goalSet.size?'Priorities — '+[...goalSet].map(k=>names[k]).join(', '):'',
  '', 'Sample supply costs · NZD incl GST',
  ...lines.map(l=>l.label+' — '+money(l.cost)),
  'Total — '+money(total),
  budget()?'Supply budget — '+money(budget())+' ('+(delta===0?'on budget':money(Math.abs(delta))+(delta<0?' over':' left'))+')':'Supply budget to confirm',
  baseline?'Compared with saved roof — '+describe(baseline.config)+' at '+money(quote(baseline.config).total):'',
  gaps.length?'Please confirm — '+gaps.join(', '):'',
  '', 'View the roof — '+new URL('/louvre-studio/?'+toParams(config),location.origin).href,
  '', 'These are illustrative rates. The supplier needs to confirm measurements, spans, fixings and actual prices. Delivery, installation, foundations and electrical work are excluded.'
 ]
 const content=notes.join('\n').replace(/\n{3,}/g,'\n\n')
 text('brief',content)
 const variants=[false,true].flatMap(motor=>[false,true].map(light=>{
  const option={...config,motor,light}
  return describe(option)+' — '+money(quote(option).total)
 }))
 $('prompt').value=[
  'Prepare a customer reply and a separate estimator checklist for this NZ louvred roof.',
  'Compare the selected configuration with one alternative. Keep the footprint fixed.',
  'Use only the fictional supply amounts listed below, in NZD including GST. Do not invent costs.',
  'Delivery, installation, electrical work and foundations are unknown. Check location, access, surface and mounting. Do not claim structural suitability or issue a binding quote.',
  'Selected roof — '+describe(config)+' — '+money(total),
  budget()?'Supply budget — '+money(budget()):'Ask for the budget.',
  'Options',...variants
 ].join('\n')
 text('copyPrompt','Copy AI prompt')
 $('mail').href='mailto:assembl@assembl.co.nz?subject=Louvre%20Studio%20project&body='+encodeURIComponent(content.toWellFormed?.()??content.replace(/[\uD800-\uDFFF]/gu,'�'))
 text('copied','')
}
let priorSize
$('review').onclick=()=>{
 if(pending||!checkInputs())return
 priorSize=new Set(confirmed)
 const check=$('confirm')
 check.checked=false
 show('confirmLabel',confirmed.size!==2)
 check.nextElementSibling.textContent='I confirm the displayed '+ksize(config)+' dimensions.'
 compose()
 $('dialog').showModal()
 $('dialog').scrollTop=0
}
$('confirm').oninput=()=>{
 confirmed=$('confirm').checked?new Set(['width','depth']):new Set(priorSize)
}
$('dialog').oninput=()=>{cancelOffer();compose()}
$('close').onclick=()=>$('dialog').close()
$('copyPrompt').onclick=async()=>{
 const box=$('prompt')
 try{await navigator.clipboard.writeText(box.value);text('copyPrompt','Copied')}
 catch{box.focus();box.select();text('copyPrompt','Choose Copy on your device')}
}
$('copy').onclick=async()=>{
 try{
  await navigator.clipboard.writeText($('brief').textContent)
  text('copied','Brief copied.')
 }catch{
  $('brief').closest('details').open=true
  const r=document.createRange();r.selectNodeContents($('brief'))
  const sel=getSelection();sel.removeAllRanges();sel.addRange(r)
  text('copied','Brief selected. Choose Copy on your device.')
 }
}
$('download').onclick=()=>{
 const url=URL.createObjectURL(new Blob([$('brief').textContent],{type:'text/plain;charset=utf-8'}))
 const a=node('a');a.href=url;a.download='Louvre-Studio-brief.txt';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),3000)
}
$('seat').onclick=()=>{
 const on=$('seat').getAttribute('aria-pressed')!=='true'
 setTop(false)
 view?.seat(on)
 $('seat').setAttribute('aria-pressed',String(on))
 text('seat',on?'Full roof':'Table view')
}
function setTop(value){
 $('seat').setAttribute('aria-pressed','false')
 text('seat','Table view')
 above=value
 view?.top(value)
 $('view').setAttribute('aria-pressed',String(above))
 text('view',above?'Angled':'Above')
}
$('view').onclick=()=>setTop(!above)
$('turn').onclick=()=>view?.turn()
$('reset').onclick=()=>{view?.reset();setTop(false)}
$('deck').onkeydown=e=>{
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();view?.turn()}
 if(e.key==='Home'){e.preventDefault();$('reset').click()}
}
async function diagramView(){
 if(!$('fallback').hidden)return
 show('seat',false);show('deck',false);show('fallback');text('mode','Roof diagram')
 const {diagram}=await import('./diagram.mjs?v=deck1')
 view=diagram($('plan'),config);setTop(above)
}
async function start(){
 try{
  const {createView}=await import('./view.mjs?v=deck4')
  view=await createView($('deck'),config)
  show('seat');view.update(config)
  if(above)view.top(true)
  $('deck').addEventListener('webglcontextlost',e=>{
   e.preventDefault()
   view?.dispose()
   diagramView()
  },{once:true})
 }catch{await diagramView()}
 finally{show('opening',false)}
}
if(query.get('example')==='deck' && !$('request').value){
 $('request').value=example
 document.querySelector('#start h2').textContent='Can we cover this deck for $11,000?'
 $('briefForm').previousElementSibling.textContent='Sample enquiry · Choose “Read brief” to check the suggested design and supply cost before applying it.'
}
render()
start()

