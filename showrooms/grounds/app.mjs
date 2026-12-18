import {design,DEFAULT_BRIEF,DEFAULT_BUDGET,NOTE,budgetFromBrief} from './plan.mjs'
import {diagram} from './diagram.mjs'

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
 ['A 10 × 2.5 m lap pool, a cedar pavilion for six and 60 coastal plants.',118000]
]
const body=document.body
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
 body.classList.toggle('folded',on)
 show('briefForm',!on);show('edit',on)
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
 const params=new URLSearchParams({v:1,b:p.budget,s:p.paving,n:p.garden.count,g:p.garden.style})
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
 try{await navigator.clipboard.writeText(url);toast('Design link copied. Your original wording stays private.')}
 catch{window.prompt('Copy your design link',url)}
}
function estimateBrief(p){
 const review=['Please check site measurements, access, drainage and installation costs.']
 if(p.pool)review.push('Confirm excavation, pool barriers and equipment.')
 if(p.pavilion)review.push('Check connections, foundations and wind exposure.')
 return ['Outdoor living · preliminary enquiry',p.summary,'Budget NZ'+money(p.budget)+' · Concept NZ'+money(p.total),
 money(p.remaining)+(p.remaining<0?' over budget':' remaining'),'',
 ...p.items.map(r=>r.label+' · '+r.qty+' '+r.unit+' × '+money(r.rate)+' = '+money(r.cost)),
 '',...p.warnings,...p.changes,...review,'',NOTE,'Fictional site. Only listed allowances are included.','View this design',designURL(p)].join('\n')
}
$('copy-estimate').onclick=async()=>{
 const brief=estimateBrief(plan)
 try{await navigator.clipboard.writeText(brief);toast('Estimate and design link copied. Your original wording stays private.')}
 catch{const box=$('estimate-text');box.value=brief;box.hidden=false;box.focus();box.select()}
}
function renderBill(){
 $('estimate-text').hidden=true
 label('summary',plan.summary)
 const items=$('items');items.replaceChildren()
 for(const row of plan.items){
  const item=node('div'),name=node('div',row.label)
  name.append(node('small',row.qty+' '+row.unit+' × '+money(row.rate)))
  item.append(name,node('b',money(row.cost)))
  items.append(item)
 }
 label('disclaimer',NOTE+' The site is fictional. Furnishings and appliances are illustrative. Only the listed allowances are included.')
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
  section.append(heading,inside)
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
 flat=true;body.classList.add('flat')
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
 toast(plan.warnings[0]||[plan.summary,plan.changes.length?'See the estimate for budget changes.':''].join(' '),5200)
}
$('brief').onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey))$('briefForm').requestSubmit()}
$('fold').onclick=()=>fold(true)
$('edit').onclick=()=>{closePanel();fold(false);$('brief').focus();$('brief').select()}
$('clear').onclick=()=>clean(!body.classList.contains('clean'))
$('close').onclick=closePanel
$('tune').onclick=$('settings').onclick=()=>panel('settings')
$('costs').onclick=$('bill').onclick=()=>panel('bill')
$('print').onclick=()=>window.print()
addEventListener('beforeprint',()=>{diagram($('plan'),plan)})
addEventListener('keydown',e=>{if(e.key==='Escape'){closePanel();clean(false);show('toast',false)}})
$('closer').onclick=()=>stage?.zoom(.84)
$('further').onclick=()=>stage?.zoom(1.19)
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
 else submit(...samples[0])
}
makeControls();openDesign()
addEventListener('hashchange',openDesign)
async function start(){
 const canvas=$('scene')
 if(!canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance',alpha:false})){
  fallback('Plan view · WebGL 2 unavailable');return
 }
 try{
  const [{world},{poolVolume}]=await Promise.all([import('./world.mjs?v=sun3'),import('./pool.mjs?v=sun3')])
  stage=world(canvas,events);volume=poolVolume
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)show('motion',false)
  refresh()
  await render(true)
 }catch(error){console.error(error);fallback('Plan view · 3D could not start')}
}
start()
