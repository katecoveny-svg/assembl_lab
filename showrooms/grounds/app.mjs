import {design,DEFAULT_BRIEF,DEFAULT_BUDGET,NOTE,budgetFromBrief} from './plan.mjs'
import {diagram} from './diagram.mjs?v=roof1'

const $=id=>document.getElementById(id)
const show=(id,on=true)=>$(id).toggleAttribute('hidden',!on)
const label=(id,text)=>$(id).textContent=text
const money=n=>'$'+Math.abs(n).toLocaleString('en-NZ')
function node(tag,text){
 const el=document.createElement(tag)
 if(text!=null)el.textContent=text
 return el
}
const samples=[
 [DEFAULT_BRIEF,DEFAULT_BUDGET],
 ['A plunge pool, a charcoal pavilion for four, timber decking and a coastal garden.',82000],
 ['No pool. A 7 × 4 m oak pavilion for twelve with a stone terrace and 110 native plants.',75000],
 ['A 10 × 2.5 m lap pool, a cedar pavilion for six and 60 coastal plants.',118000],
 ['Winter sun. 6 × 3 m pool, 5 × 4 m cedar pavilion for six, 80 native plants.',120000]
]
const body=document.body
// A Studio visit is a product preview on a reference site. Do not
// feed its supply cost or measurements into the pavilion budget solver.
let preview,pick
let sky='summer'
const sun={summer:58,winter:22,dusk:5}
function setSky(name){
 sky=Object.hasOwn(sun,name)?name:'summer'
 $('sky').value=sky
 stage?.sky(sun[sky],sky==='dusk')
}
function skyNote(){
 const name={winter:'Winter sun',summer:'Summer sun',dusk:'Dusk'}[sky]
 return name+' · '+sun[sky]+'° above the horizon. Illustrative light on a level site. Check actual shade against the site orientation, terrain and neighbours.'
}
const dining=p=>[6,8].includes(p.pavilion?.seats)
let productNotice=''
const allowance=p=>p.items.find(row=>row.id==='seats')?.cost||0
function configureDining(p,restoring=false){
 if(!pick)return
 const before=pick.getCodes()
 pick.configure(p.pavilion?.seats||0,allowance(p))
 if(!restoring&&before&&!pick.getCodes())productNotice='Seating changed. Previous dining choices were cleared.'
}
function furniture(p){
 const list=dining(p)?pick?.lines():null
 return list?.length?['',...list]:[]
}
function selected(){
 $('estimate-text').hidden=true
 label('printProducts',furniture(plan).join('\n').trim())
 const chosen=pick?.getCodes()
 if(chosen)productNotice=''
 // Keep the allowance visible even after the product notes scroll away.
 const cost=allowance(plan)
 show('included',!!chosen&&!!cost)
 if(chosen&&cost)label('included','Includes NZ'+money(cost)+' for dining')
 label('changedProducts',productNotice);show('changedProducts',!!productNotice)
 const note=chosen?'Changing the seat count or removing the pavilion clears your dining choices.':productNotice
 label('seatAlert',note);show('seatAlert',!!note)
}
let stage,volume,plan,timer,toastTimer,flat=false,evening=false,paused=false
let shared=false,revision=0,drawn=false,previousAmount
let edits={},original,budget
const cameraButtons=[...$('cameras').children]

function toast(text,ms=3400){
 clearTimeout(toastTimer)
 label('toast',text);show('toast')
 toastTimer=setTimeout(()=>show('toast',false),ms)
}
function fold(on){
 if(preview)on=true
 body.classList.toggle('folded',on)
 show('briefForm',!on);show('edit',on&&!preview)
 show('shortcuts',on&&!preview)
}
function form(brief,amount){
 $('brief').value=brief
 $('budget').value=amount.toLocaleString('en-NZ')
 previousAmount=budgetFromBrief(brief)
 $('budget').setCustomValidity('')
 $('brief').setCustomValidity('')
}
function closePanel(){
 body.classList.remove('open');show('sheet',false)
}
function panel(id){
 show('toast',false);show('sheet');body.classList.add('open')
 show('adjustments',id==='settings');show('details',id==='bill')
 for(const key of ['settings','bill'])$(key).setAttribute('aria-pressed',key===id)
 document.querySelector('.scroll').scrollTop=0
}
function clean(on){
 body.classList.toggle('clean',on)
 $('clear').setAttribute('aria-label',on?'Show controls':'Hide controls')
 $('clear').title=on?'Show controls':'Hide controls'
 $('clear').querySelector('path').setAttribute('d',on?'M9 3v6H3m12-6v6h6M3 15h6v6m12-6h-6v6':'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6')
}
function textFor(p){
 return [
  p.pool?p.pool.length+' × '+p.pool.width+' m pool, '+p.pool.depth+' m deep':'No pool',
  p.pavilion?p.pavilion.width+' × '+p.pavilion.depth+' m '+p.pavilion.finish+' pavilion for '+p.pavilion.seats:'no pavilion',
  p.garden.count?p.garden.count+' '+p.garden.style+' plants':'no planting',
  p.paving==='stone'?'stone terrace':'timber deck'
 ].join(', ')+'.'
}
// Only share the measured result. Free text and personal information stay here.
function designURL(p){
 if(preview){
  const params=preview.toParams(p.louvre)
  params.set('louvre','1')
  return location.origin+location.pathname+'?'+params
 }
 const params=new URLSearchParams({v:1,b:p.budget,s:p.paving,n:p.garden.count,g:p.garden.style})
 if(sky!=='summer')params.set('light',sky)
 const codes=dining(p)&&pick?.getCodes()
 if(codes)params.set('products',codes)
 if(p.pool)params.set('pool',[p.pool.length,p.pool.width,p.pool.depth].join(','))
 if(p.pavilion)params.set('pavilion',[p.pavilion.width,p.pavilion.depth,p.pavilion.seats,p.pavilion.finish].join(','))
 return location.origin+location.pathname+'#'+params
}
function fromURL(){
 const q=new URLSearchParams(location.hash.slice(1,500))
 if(q.get('v')!=='1'||!/^\d{1,10}$/.test(q.get('b')))return
 const [l,w,d]=(q.get('pool')||'').split(',')
 const [a,b,seats,finish]=(q.get('pavilion')||'').split(',')
 const overrides={pool:l?{length:+l,width:+w,depth:+d}:null,pavilion:a?{width:+a,depth:+b,seats:+seats,finish}:null,
  garden:{count:+q.get('n'),style:q.get('g')},paving:q.get('s')}
 const p=design('',+q.get('b'),overrides)
 // Do not interpolate arbitrary values from a hash into a share or a label.
 if(!['cedar','charcoal','oak',undefined].includes(p.pavilion?.finish)||!['lush','native','coastal'].includes(p.garden.style)||!['timber','stone'].includes(p.paving))return
 if(p.conflicts.length)return
 return p
}
function updateLink(){
 if(location.hash||shared)history.replaceState(null,'',designURL(plan))
}
$('share').onclick=async()=>{
 const url=designURL(plan)
 shared=true
 updateLink()
 try{await navigator.clipboard.writeText(url);toast(preview?'Roof design link copied.':'Design link copied. Your original wording stays private.')}
 catch{window.prompt('Copy your design link',url)}
}
const roofNote='Sample roof supply only, including GST. Excludes delivery, installation, foundations and electrical work. The pool, terrace, furnishings and garden are excluded and shown for scale on a fictional site.'
const siteNote=NOTE+' The site is fictional. Furnishings and appliances are illustrative. Only the listed allowances are included.'
function estimateBrief(p){
 const link=['View this design',designURL(p)]
 if(preview){
  const {total,lines}=preview.quote(p.louvre)
  return ['Louvred roof · preliminary enquiry',p.summary,
   'Sample roof supply NZ'+money(total),'',
   ...lines.map(r=>r.label+' · '+money(r.cost)),'',roofNote,
   'Please confirm pricing, span, site measurements, foundations and wind exposure. List any installation costs separately.',
   '',...link].join('\n')
 }
 const review=['Please check local availability, pricing, site measurements, access, drainage and installation costs.']
 if(p.pool)review.push('Confirm excavation, pool barriers and equipment.')
 if(p.pavilion)review.push('Check connections, foundations and wind exposure.')
 const balance=p.remaining<0?'Over budget by NZ'+money(-p.remaining):'Remaining budget NZ'+money(p.remaining)
 const directory=document.querySelector('#builder a').href
 return ['Outdoor living · preliminary enquiry','Proposed layout · please confirm all assumed sizes and quantities.',p.summary,skyNote(),'Budget NZ'+money(p.budget)+' · Concept NZ'+money(p.total),
  balance,'',...p.items.map(r=>r.label+' · '+r.qty+' '+r.unit+' × '+money(r.rate)+' = '+money(r.cost)),
  ...furniture(p),'',...p.warnings,...p.changes,...review,'',siteNote,'',
  'Local builder directory · New Zealand Certified Builders',directory,'',...link].join('\n')
}
$('copy-estimate').onclick=async()=>{
 const brief=estimateBrief(plan)
 const box=$('estimate-text')
 try{
  await navigator.clipboard.writeText(brief)
  box.hidden=true
  toast('Estimate and design link copied. Your original wording stays private.')
 }catch{
  box.value=brief;box.hidden=false;box.focus();box.select()
 }
}
function renderBill(){
 $('estimate-text').hidden=true
 if(preview){
  const {total,lines}=preview.quote(plan.louvre)
  const cost='NZ'+money(total)
  label('summary',plan.summary)
  const items=$('items');items.replaceChildren()
  for(const row of lines){
   const item=node('div')
   item.append(node('div',row.label),node('b',money(row.cost)))
   items.append(item)
  }
  label('disclaimer',roofNote+' Ask a supplier to check the site and span.')
  label('total',cost);label('left','Supply only · incl. GST')
  $('costs').setAttribute('aria-label','Sample roof supply '+cost+'. View breakdown.')
  document.querySelector('.sheetTotal strong').textContent=cost
  document.querySelector('.sheetTotal span').textContent='Sample roof supply incl. GST'
  return
 }
 label('summary',plan.summary)
 label('sunNote',skyNote());show('sunNote')
 label('proposed','Proposed layout · check assumed sizes and quantities')
 show('proposed')
 configureDining(plan)
 show('products',dining(plan))
 show('productIntro',!dining(plan))
 if(!dining(plan)){
  const current=plan.pavilion?'Your pavilion seats '+plan.pavilion.seats+'. ':'This design has no pavilion. '
  label('productReason',current+'NZ dining options here are for six or eight. In Design, '+(plan.pavilion?'':'enable Pavilion and ')+'set Seats to 6 or 8. Check the revised size and estimate.')
 }
 selected()
 const items=$('items');items.replaceChildren()
 for(const row of plan.items){
  const item=node('div'),name=node('div',row.label)
  name.append(node('small',row.qty+' '+row.unit+' × '+money(row.rate)))
  item.append(name,node('b',money(row.cost)))
  items.append(item)
 }
 label('disclaimer',siteNote)
 $('messages').replaceChildren(...[...plan.warnings,...plan.changes].map(text=>node('li',text)))
 const delta=money(plan.remaining)+(plan.remaining>=0?' left':' over')
 const tag=plan.changes.length?' · '+plan.changes.length+' adjusted':plan.warnings.length?' · Review':''
 label('total','NZ'+money(plan.total));label('left',delta+tag)
 $('left').style.color=plan.feasible?'':'#ffce9c'
 $('costs').setAttribute('aria-label','Indicative estimate NZ'+money(plan.total)+', '+delta+tag)
 document.querySelector('.sheetTotal strong').textContent='NZ'+money(plan.total)
 document.querySelector('.sheetTotal span').textContent=delta+' of '+money(plan.budget)
}
const fields=[
 ['Pool','poolEnabled','pool',[
  ['Length','poolLength','length',3,12,.1],['Width','poolWidth','width',2,5,.1],['Water depth','poolDepth','depth',1,2,.1]
 ]],
 ['Pavilion','pavilionEnabled','pavilion',[
  ['Seats','seats','seats',2,14,1],['Width','pavilionWidth','width',4,10,.1],['Depth','pavilionDepth','depth',3,6,.1],
  ['Timber','pavilionFinish','finish',['cedar','charcoal','oak']]
 ]],
 ['Garden','gardenEnabled','garden',[
  ['Plants','count','count',1,200,1],['Planting','style','style',['native','coastal','lush']]
 ]],
 ['Terrace',null,null,[['Surface','paving','paving',['stone','timber']]]]
]
const controls=[]
function showRoof(){
 const c=plan.louvre
 plan.summary=c.width+' × '+c.depth+' m '+c.finish.toLowerCase()+' louvres · '+(c.motor?'motorised':'manual')+(c.light?' with LED lighting':'')+' · '+c.angle+'° open.'
 $('studioLink').href='/louvre-studio/?'+preview.toParams(c)
}
function setupRoof(api){
 preview=api
 const c=api.readConfig(new URLSearchParams(location.search))
 const seats=c.depth<2.6||c.width<3?0:c.width>=4.1?6:4
 plan={louvre:c,pavilion:{width:c.width,depth:c.depth,seats,finish:c.finish},
  pool:{length:7,width:3,depth:1.4},paving:'stone',garden:{style:'lush',count:76}}
 document.title='Louvres in Grounds · assembl.'
 cameraButtons[2].textContent='Louvres'
 $('estimate').setAttribute('aria-label','Louvre supply cost')
 $('costs').querySelector('small').textContent='Sample roof cost'
 $('tune').setAttribute('aria-label','Adjust blade opening and sun')
 label('settings','Shade');label('bill','Roof cost')
 fold(true);show('studioLink')
 const section=node('section')
 section.append(node('h2',c.width+' × '+c.depth+' m · '+c.finish))
 for(const [key,title,min,max] of [['angle','Blades',0,90],['sun','Sun height',15,85]]){
  const row=node('label',title),readout=node('span',c[key]+'°'),input=node('input')
  Object.assign(input,{id:key,type:'range',min,max,value:c[key]})
  input.setAttribute('aria-label',title+' in degrees')
  input.oninput=()=>{
   c[key]=+input.value;readout.textContent=c[key]+'°'
   if(key==='sun'&&evening)$('light').click()
   stage?.adjustRoof()
   showRoof();renderBill();drawPlan()
  }
  input.onchange=()=>history.replaceState(null,'',designURL(plan))
  row.append(input,readout);section.append(row)
 }
 section.append(node('small','The sun moves at a fixed bearing on a level site. Dimensions, finish and options can be changed in Louvre Studio.'))
 $('adjustments').append(section)
 showRoof();refresh()
 show('composer');show('estimate');show('share')
}
function makeControls(){
 const dest=$('adjustments')
 for(const [title,enabled,group,params] of fields){
  const section=node('section'),heading=node('h2',title)
  const inside=node('div')
  if(enabled){
   const checkbox=node('input');checkbox.type='checkbox';checkbox.id=enabled
   checkbox.setAttribute('aria-label','Include '+title.toLowerCase())
   checkbox.onchange=()=>{
    edits[enabled]=checkbox.checked
    if(enabled==='gardenEnabled'&&checkbox.checked)edits.count=edits.count||60
    adjust(true)
   }
   heading.append(checkbox)
   controls.push(()=>{
    checkbox.checked=!!(group==='garden'?plan.garden.count:plan[group])
    inside.hidden=!checkbox.checked
   })
  }
  section.append(heading)
  if(group==='pavilion'){
   const alert=node('small');alert.id='seatAlert';alert.setAttribute('role','status')
   section.append(alert)
  }
  section.append(inside)
  for(const [name,id,key,min,max,step] of params){
   const choices=Array.isArray(min)
   const row=node('label',name),value=node('span')
   const input=node(choices?'select':'input')
   input.id=id;input.setAttribute('aria-label',title+' '+name.toLowerCase())
   if(choices){
    for(const item of min)input.add(new Option(item[0].toUpperCase()+item.slice(1),item))
   }else{
    Object.assign(input,{type:'range',min,max,step})
   }
   row.append(input);if(!choices)row.append(value)
   inside.append(row)
   controls.push(()=>{
    if(inside.hidden)return
    const n=(group?plan[group]:plan)[key]
    input.value=n;value.textContent=n+(step===1?'':' m')
   })
   input.oninput=()=>{
    edits[id]=choices?input.value:Number(input.value)
    adjust(choices)
   }
   if(!choices)input.onchange=()=>flush()
  }
  const info=node('small');inside.append(info)
  controls.push(()=>{
   if(inside.hidden)return
   info.textContent=group==='pool'?(volume?'Approx. '+Math.round(1000*volume(plan.pool)).toLocaleString('en-NZ')+' L after steps':''):
    group==='pavilion'?+(plan.pavilion.width*plan.pavilion.depth).toFixed(2)+' m² under cover':
    group==='garden'?'Plant count covers the landscaped beds.':plan.deckArea+' m² of '+plan.paving
  })
  dest.append(section)
 }
 dest.append(node('small','The planner reads sizes, seats, finishes, planting and budget locally. Building a new brief clears manual adjustments.'))
}
const portrait=matchMedia('(max-aspect-ratio: 4/5)')
function drawPlan(){if(flat)diagram($('plan'),plan,portrait.matches)}
portrait.addEventListener('change',drawPlan)
addEventListener('afterprint',drawPlan)
function refresh(){
 for(const fn of controls)fn()
 renderBill()
 for(const b of cameraButtons)b.disabled=b.textContent==='Pool'&&!plan.pool||b.textContent==='Garden'&&!plan.garden.count||b.textContent==='Pavilion'&&!plan.pavilion
 drawPlan()
 updateLink()
}
function adjust(immediate){
 plan=design(original,budget,edits)
 refresh()
 clearTimeout(timer)
 if(immediate)flush()
 else timer=setTimeout(flush,155)
}
function flush(){
 clearTimeout(timer)
 timer=0
 if(stage)render(false,true)
}
function fallback(reason){
 if(preview){show('tune',false);show('settings',false);closePanel()}
 flat=true;body.classList.add('flat')
 if(!preview)$('sky').setAttribute('aria-label','Light to check in the quote. Plan view does not show shadows.')
 stage=null;show('loading',false)
 show('plan');show('fallback');label('fallback',reason)
 drawPlan()
}
async function render(animate,keep=false){
 if(!stage)return
 const n=++revision
 try{await stage.build(plan,animate,keep)}
 catch(error){if(n===revision){console.error(error);fallback('Plan view · 3D could not start')}}
}
function submit(brief,amount,restored){
 clearTimeout(timer)
 productNotice=''
 if(restored){
  const params=new URLSearchParams(location.hash.slice(1,500))
  setSky(params.get('light'))
  configureDining(restored,true)
  pick?.restore(params.get('products'))
 }else if(brief!==original){
  if(pick?.getCodes())productNotice='New brief. Previous dining choices were cleared.'
  pick?.clear()
  const season=brief.toLowerCase().match(/\b(winter|summer|dusk)\b/)
  if(season)setSky(season[1])
 }
 original=brief;budget=amount
 edits={}
 plan=restored||design(original,budget)
 form(original,budget)
 refresh()
 if(stage)render(true)
}
$('example').onchange=e=>{
 form(...samples[+e.target.value]);e.target.value=''
 $('brief').focus()
}
$('brief').oninput=e=>{
 e.target.setCustomValidity('')
 const amount=budgetFromBrief(e.target.value)
 if(amount!==null&&amount!==previousAmount){
  $('budget').value=amount.toLocaleString('en-NZ');$('budget').setCustomValidity('')
 }
 previousAmount=amount
}
$('budget').oninput=e=>e.target.setCustomValidity('')
$('briefForm').onsubmit=e=>{
 e.preventDefault()
 const brief=$('brief').value.trim()
 if(!brief){$('brief').setCustomValidity('Describe a pool, pavilion or garden.');$('brief').reportValidity();return}
 const raw=$('budget').value.trim().toLowerCase().replace(/^(?:nzd?|\$)\s*\$?\s*/,'').replace(/[ ,]/g,'')
 const amount=/^\d+(?:\.\d+)?[km]?$/.test(raw)?budgetFromBrief('$'+raw):null
 if(!amount||amount>999999999){$('budget').setCustomValidity('Enter a budget such as 95000 or 95k.');$('budget').reportValidity();return}
 document.activeElement?.blur()
 closePanel();fold(true)
 submit(brief,amount)
 const notice=plan.warnings[0]||'Suggested layout · '+plan.summary
 toast([notice,productNotice,plan.changes.length?'See the estimate for budget changes.':''].filter(Boolean).join(' '),5200)
}
$('brief').onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey))$('briefForm').requestSubmit()}
$('fold').onclick=()=>fold(true)
$('edit').onclick=()=>{closePanel();fold(false);$('brief').focus();$('brief').select()}
$('clear').onclick=()=>clean(!body.classList.contains('clean'))
$('close').onclick=closePanel
$('tune').onclick=$('settings').onclick=()=>panel('settings')
$('costs').onclick=$('bill').onclick=()=>panel('bill')
$('print').onclick=()=>window.print()
function jump(target,focus){
 $(target).scrollIntoView({block:'start'})
 $(target).querySelector(focus)?.focus({preventScroll:true})
}
$('exploreProducts').onclick=$('toProducts').onclick=()=>{
 panel('bill')
 jump('productPath',dining(plan)?'input':'button')
}
$('findBuilder').onclick=$('toBuilder').onclick=()=>{
 panel('bill')
 jump('builder','a')
}
$('chooseSeats').onclick=()=>{
 panel('settings')
 const field=$(plan.pavilion?'seats':'pavilionEnabled')
 field.closest('section').scrollIntoView({block:'start'})
 field.focus({preventScroll:true})
}
addEventListener('beforeprint',()=>{diagram($('plan'),plan)})
addEventListener('keydown',e=>{if(e.key==='Escape'){closePanel();clean(false);show('toast',false)}})
$('closer').onclick=()=>stage?.zoom(.84)
$('further').onclick=()=>stage?.zoom(1.19)
$('sky').onchange=()=>{
 setSky($('sky').value)
 renderBill();updateLink()
 if(!flat&&!body.classList.contains('open'))toast(skyNote(),4200)
 else if(flat)toast('Light noted for your quote. Plan view does not show shadows.')
}
$('light').onclick=()=>{
 evening=!evening;stage?.evening(evening)
 $('light').querySelector('span').textContent=evening?'Dusk':'Day'
 $('light').setAttribute('aria-pressed',evening)
}
$('motion').onclick=()=>{
 paused=!paused;stage?.play(!paused)
 $('motion').setAttribute('aria-pressed',paused)
 $('motion').title=paused?'Resume water and wind':'Pause water and wind'
 $('motion').setAttribute('aria-label',$('motion').title)
 $('motion').querySelector('path').setAttribute('d',paused?'M6 4v16l13-8z':'M8 5v14m8-14v14')
}
for(const btn of cameraButtons)btn.onclick=()=>{
 if(!stage)return
 show('toast',false);closePanel();if(btn.textContent!=='Site')fold(true)
 stage.finish();stage.goto(btn.textContent)
}
$('replay').onclick=()=>{fold(true);stage?.replay()}
$('progress').oninput=e=>stage?.seek(+e.target.value/1000)
$('finish').onclick=()=>stage?.finish()
const events={
 view(name){
  for(const b of cameraButtons)b.setAttribute('aria-pressed',b.textContent===name)
 },
 stage(n){
  $('progress').value=Math.round(n*1000)
  $('replay').querySelector('span').textContent=n<1?Math.floor(n*100)+'%':'Replay build'
 },
 ready(){if(drawn)show('loading',false)},
 drawn(){if(!drawn){drawn=true;show('loading',false)}},
 error(message){label('loading',message);show('loading')}
}
function openDesign(){
 const restored=fromURL()
 if(restored){shared=true;fold(true);submit(textFor(restored),restored.budget,restored)}
 else{
  const winter=new URLSearchParams(location.search).get('example')==='winter'
  setSky(winter?'winter':'summer')
  submit(...samples[winter?4:0])
 }
}
async function start(){
 if(new URLSearchParams(location.search).get('louvre')==='1'){
  body.classList.add('roof')
  show('composer',false);show('estimate',false);show('share',false)
  try{setupRoof(await import('/louvre-studio/estimate.mjs?v=deck1'))}
  catch(error){
   console.error(error)
   body.classList.add('flat')
   label('loading','The louvre preview could not load. ')
   const retry=node('a','Try again');retry.href=location.href;retry.style.color='inherit'
   $('loading').append(retry)
   return
  }
 }else{
  show('light',false);show('skyControl');show('builder');show('nextSteps');show('productPath')
  try{
   const {shortlist}=await import('./products.mjs?v=nz2')
   pick=shortlist($('products'),()=>{selected();updateLink()})
  }catch{
   $('products').append(node('small','Product references are unavailable. You can still prepare a brief.'))
  }
  makeControls();openDesign()
  addEventListener('hashchange',openDesign)
 }
 const canvas=$('scene')
 if(!canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance',alpha:false})){
  fallback('Plan view · WebGL 2 unavailable');return
 }
 try{
  const [{world},{poolVolume},roof]=await Promise.all([import('./world.mjs?v=winter2'),
    import('./pool.mjs?v=sun3'),preview?import('/louvre-studio/canopy.mjs?v=deck1'):null])
  stage=world(canvas,events,roof?.makeRoof);volume=poolVolume
  if(!preview)setSky(sky)
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)show('motion',false)
  refresh()
  await render(!preview)
 }catch(error){console.error(error);fallback('Plan view · 3D could not start')}
}
start()
