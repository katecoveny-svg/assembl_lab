import {atelier} from './atelier.mjs?v=leaf2'
import {decode} from './share.mjs'
import {mosaic} from './book.mjs'
import {cost,NZD,nzTime,schedule} from './pricing.mjs?v=delta2'
import {comparison} from './cost-panel.mjs?v=delta2'
const poolEntry=new URLSearchParams(location.search).get('view')?.toLowerCase()==='pool'
const editLabel=poolEntry?'Edit pool':'Edit garden'
function source(name,url){
  const a=document.createElement('a')
  a.href=url
  a.target='_blank'
  a.rel='noopener noreferrer'
  a.textContent=name+' ↗'
  tools.append(a)
}
import {siteView,footprints} from '../../../shared/design/parcel.mjs'
const parcel=siteView()
import {plan} from './plan.mjs'

import {outline,conflict,initial,fit,measures,brushes,species} from './model.mjs?v=dusk2'
const el=id=>document.getElementById(id)
const canvas=document.querySelector('canvas')
const undo=[],redo=[]
const incoming=decode(location.hash.slice(1))
let state=incoming||initial(), saved, snapshot, paintbox, active='Plant', brush='Orbit', scene
// The home pages link here with ?time=dusk, so the tool opens as their picture shows it. A shared design keeps its own light.
if(!incoming&&new URLSearchParams(location.search).get('time')==='dusk')state.light='Dusk'
const say=text=>el('message').textContent=text
function button(parent,label,action,pressed){
  const b=document.createElement('button')
  b.textContent=label
  b.onclick=action
  if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed))
  parent.append(b)
  return b
}
function choices(parent,list,value,onPick){
  const row=document.createElement('div')
  row.className='row'
  parent.append(row)
  for(const item of list) button(row,item,()=>{
    onPick(item)
    for(const b of row.children)b.setAttribute('aria-pressed',String(b.textContent===item))
  },value===item)
}
function update(next,draw=true){
  if(next.wild.some(v=>v.z< -5+next.deck||conflict(next,v))){say('Move the visitor away from the new footprint first.');return false}
  if(!fit(next)){say('Move the pool clear of the deck and inside the garden.');return false}
  if(next.items.some(p=>conflict(next,p))){say('This overlaps planting or paving. Clear the area in Plan first.');return false}
  undo.push(state)
  if(undo.length>60)undo.shift()
  redo.length=0
  state=next
  if(draw)scene.rebuild(state)
  render()
  return true
}
function history(from,to){
  if(!from.length)return
  paintbox?.cancel()
  to.push(state)
  state=from.pop()
  scene.rebuild(state)
  render()
}
el('undo').onclick=()=>history(undo,redo)
el('redo').onclick=()=>history(redo,undo)
el('toggle').onclick=()=>{
  paintbox?.close();brush='Orbit';scene.controls.enabled=true
  const open=document.querySelector('main').classList.toggle('open')
  el('toggle').setAttribute('aria-expanded',String(open))
  el('toggle').textContent=open?'Close controls':editLabel
  document.querySelector('aside').scrollTop=0
}
const tools=el('tools')
function note(text){
  const p=document.createElement('p')
  p.textContent=text
  tools.append(p)
}
function field(name,value,limits,change,optional=false){
  const label=document.createElement('label')
  label.textContent=name
  const numeric=typeof limits[0]==='number'
  const input=document.createElement(numeric?'input':'select')
  if(numeric){
    input.type='number'
    ;[input.min,input.max,input.step]=limits
    input.required=!optional&&value!==''
  }else for(const option of limits)input.add(new Option(option))
  input.value=value
  input.onchange=()=>{
    if(!input.checkValidity()){input.reportValidity();input.value=value;return}
    const index=[...tools.querySelectorAll('input,select')].indexOf(input)
    if(change(numeric&&input.value!==''?Number(input.value):input.value)===false)input.value=value
    else tools.querySelectorAll('input,select')[index]?.focus({preventScroll:true})
  }
  label.append(input)
  tools.append(label)
}
function option(key,name,...limits){
  field(name,state[key],limits,value=>update({...state,[key]:value}))
}
function download(name,data){
  const a=document.createElement('a')
  a.download=name
  a.href=URL.createObjectURL(new Blob([data]))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function estimate(){
  button(tools,'Selections & costs',()=>paintbox.prices.open()).className='primary'
  note('Enter project allowances in NZD per unit, excluding GST. A project rate overrides the retail reference for that finish. Clear the field to use the checked price.')
  const report=paintbox.prices.summary
  for(const row of report.rows){
    if(!row.qty)continue
    field(row.option+' · '+row.qty+' '+row.unit,state.rates[row.rateKey]??'',[0,1e9,.01],v=>{
      const rates={...state.rates},rateDays={...state.rateDays}
      if(v===''){delete rates[row.rateKey];delete rateDays[row.rateKey]}
      else{rates[row.rateKey]=v;rateDays[row.rateKey]=nzTime(Date.now())}
      paintbox.prices.before(state)
      return update({...state,rates,rateDays},false)
    },true)
  }
  note('Priced items '+NZD(report.total)+' incl GST · '+report.pending+' gaps')
  button(tools,'Export CSV',()=>download('Garden-estimate-NZD.csv',schedule(state,paintbox.prices.summary)))
}
import {proof} from '../../../shared/design/proof.mjs?v=front1'
let refreshStudy
function study(){
  const seasons=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  const action=proof({canvas,studio:'Garden and pool',describe:()=>{
    const camera=document.querySelector('#views [aria-pressed=true]')?.textContent
    return [camera,state.light,state.lining,state.stone,state.boards,state.items.length+' marks',seasons[state.month-1],'Year '+state.age,state.depth+' m deep'].join(' · ')
  }})
  function option(key,items,label){
    const next=()=>items[(items.indexOf(state[key])+1)%items.length]
    const b=action('',()=>update({...state,[key]:next()}))
    return ()=>b.textContent=label(next())
  }
  const light=option('light',['Late sun','Dusk','Midday'],v=>'See '+v.toLowerCase())
  const lining=option('lining',['Lagoon','Porcelain','Basalt','Cobalt'],v=>'Try '+v.toLowerCase())
  const growth=option('age',[1,7,15],v=>'See year '+v)
  const season=option('month',[12,3,6,9],v=>'See '+seasons[v-1])
  return ()=>{light();lining();growth();season()}
}
function render(){
  paintbox?.refresh()
  refreshStudy?.()
  el('undo').disabled=!undo.length
  el('redo').disabled=!redo.length
  tools.replaceChildren()
  say('')
  if(active==='Site'){
    const s=state
    const water=outline(s).map(([x,z])=>[x+s.x,z+s.z+5+s.span/2])
    return parcel(footprints(s.house,s.span,s.house,s.deck,water))
  }
  if(active==='Plant'){
    const age=document.createElement('label'),slider=document.createElement('input')
    slider.type='range'
    slider.min=1
    slider.max=15
    slider.value=state.age
    const text=document.createTextNode('Year '+state.age)
    slider.oninput=()=>text.textContent='Year '+slider.value
    slider.onchange=()=>{update({...state,age:+slider.value});tools.querySelector('input').focus({preventScroll:true})}
    age.append(text,slider)
    tools.append(age)
    const months=['January','February','March','April','May','June','July','August','September','October','November','December']
    if(!flat)option('light','Light study','Late sun','Midday','Dusk')
    field('Season',months[state.month-1],months,m=>update({...state,month:months.indexOf(m)+1}))
    note('Illustrative growth and flowering. Choose a brush, then tap the ground.')
    choices(tools,['Orbit','Mix',...brushes,'Erase'],brush,v=>{
      brush=v
      scene.controls.enabled=v==='Orbit'
      el('toggle').textContent='Close · '+v
    })
    button(tools,'Clear planting',()=>update({...state,items:[]}))
  }else if(active==='Pool'){
    if(!flat)option('light','Light study','Late sun','Midday','Dusk')
    option('shape','Shape','Rectangle','Oval','L')
    button(tools,'Compare pool sizes',()=>paintbox.openSizes()).className='primary'
    option('length','Length · m',3,12,.1)
    option('width','Width · m',2,6,.1)
    option('depth','Water depth · m',.5,3,.1)
    if(state.shape!=='Oval')option('shelf','Shelf length · m',0,2,.1)
    option('x','East · m',-6,6,.1)
    option('z','South · m',-4,5,.1)
    option('endBoards','End deck · 126 mm modules',0,14,1)
    option('lining','Pool lining','Fibreglass','Lagoon','Porcelain','Basalt','Cobalt',...Object.keys(mosaic))
    button(tools,'Selections & costs',()=>paintbox.prices.open())
    option('stone','Coping','Limestone','Basalt')
    const quantities=Object.fromEntries(measures(state).map(([name,unit,q])=>[name,q]))
    note(Math.round(quantities.Water).toLocaleString('en-NZ')+' L · '+quantities['Pool surface'].toFixed(1)+' m² water · '+quantities['Pool edge'].toFixed(1)+' m coping')
    source('Bayside Pools · installed fibreglass guide','https://baysidepools.co.nz/pool-cost/')
    const small=state.length<=7&&quantities.Water<35000
    const large=state.length>=8&&state.length<=12&&quantities.Water>35000
    const band=small?'NZ$32,000–60,000':large?'NZ$60,000–80,500':null
    note(band?band+' incl GST · pool only, excluding surrounds. NZ guide by length and volume, 15 Dec 2026. Confirm shape and site with installer.':'Request an installer estimate for this length and volume.')
    source('Pool Warehouse · Tornax TX35','https://poolwarehouse.co.nz/collections/robots')
    note('Optional cleaner · request current price and confirm suitability with supplier.')
    button(tools,state.cleaner?'Remove cleaner':'Include cleaner',()=>update({...state,cleaner:!state.cleaner},false))
    note('Use fewer modules to leave more room for planting. Concept site. Shelf depth 0.28 m. Check planting clearances in plan.')
  }else if(active==='House'){
    option('house','Frontage · m',4,14,.1)
    option('span','Side · m',2,5,.1)
    option('height','Wall height · m',2,5,.1)
    option('deck','Deck depth · m',.5,4,.1)
    option('finish','Cladding','Silvered timber','Charred','Cedar','Rustic')
    option('boards','Deck boards','Honey','Umber','Ash','Coal','Smooth 140','Kwila 140')
  }else if(active==='Costs')estimate()
  else{
    note('Keep a design, make changes and swap between them from the same viewpoint. Stored for this session.')
    button(tools,'Keep this design',()=>{saved=structuredClone(state);snapshot=paintbox.prices.summary;render();say('Design kept.')}).className='primary'
    const now=paintbox.prices.summary
    note('Current '+NZD(now.total)+' incl GST · '+now.pending+' gaps')
    if(saved){
      note('Kept '+comparison(snapshot,now))
      for(const k of ['shape','length','width','depth','shelf','lining','stone','boards','finish','age','month','light']){
        if(saved[k]!==state[k])note(k+' · '+saved[k]+' → '+state[k])
      }
      note('Planting & ground marks · '+saved.items.length+' → '+state.items.length)
      button(tools,'Kept estimate CSV',()=>download('Garden-kept-NZD.csv',schedule(saved,snapshot)))
    }
    button(tools,'Selections & costs',()=>paintbox.prices.open())
    if(saved)button(tools,'Swap designs',()=>{const other=saved,previous=state;if(update(other)){saved=previous;snapshot=now;render();say('Current design uses the latest active checks. Kept estimate refers to the other design.')}})
    button(tools,'Save image',()=>canvas.toBlob(blob=>download('garden.png',blob)))
    button(tools,'Export design',()=>download('garden.json',JSON.stringify(state,null,2)))
  }
}
function paint(x,z){
  if(brush==='Orbit')return
  let items=state.items.slice()
  if(brush==='Erase'){
    items=items.filter(p=>Math.hypot(p.x-x,p.z-z)>.65)
  }else{
    const types=brush==='Mix'?['Harakeke','Hebe','Carex testacea']:[brush]
    for(const [i,type] of types.entries()){
      const tile=!species.includes(type)
      const px=tile?Math.round(x*2)/2:x+i*.48,pz=tile?Math.round(z*2)/2:z
      if(Math.abs(px)>8||pz>6||pz< -5+state.deck||
        conflict(state,{x:px,z:pz,type})){
        say('Choose open ground outside the pool and deck.');return
      }
      if(tile)items=items.filter(p=>p.x!==px||p.z!==pz||species.includes(p.type))
      items.push({type,x:px,z:pz})
    }
  }
  update({...state,items})
}
canvas.onpointerup=e=>{
  if(brush==='Orbit')return
  const point=scene.pick(e.clientX,e.clientY)
  if(point)paint(point.x,point.z)
}
let x=4,z=2
canvas.onkeydown=e=>{
  if(e.key==='Enter'&&!paintbox?.keyboard(x,z))paint(x,z)
  if(!e.key.startsWith('Arrow'))return
  e.preventDefault()
  x+=.5*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))
  z+=.5*((e.key==='ArrowDown')-(e.key==='ArrowUp'))
  say('Planting point '+x+', '+z+' m')
}
async function launch(usePlan){
  el('toggle').disabled=true
  if(usePlan){
    scene=plan(canvas)
    document.querySelector('footer').textContent='Concept · 2D planting plan'
    canvas.setAttribute('aria-label','Garden plan. Arrow keys move the planting point. Enter paints.')
  }else{
    const {garden}=await import('./scene.mjs?v=dusk2')
    scene=garden(canvas)
  }
  const views=['Garden','Pool','Plan','Deck']
  if(!usePlan)views.splice(2,0,'Shallows','Terrace','Border','Planting','Pavilion','Boards')
  const requested=flatURL.searchParams.get('view')?.toLowerCase()
  const paintEntry=(flatURL.searchParams.get('paint')||'').toLowerCase()
  const opening=usePlan?'Plan':['flora','wildlife','ground'].includes(paintEntry)?'Planting':
    paintEntry==='architecture'?(['Smooth 140','Kwila 140','Honey','Umber','Ash','Coal'].includes(flatURL.searchParams.get('brush'))?'Boards':'Pavilion'):
    paintEntry==='sizes'?'Garden':views.find(v=>v.toLowerCase()===requested)||(paintEntry==='pool'?'Pool':'Garden')
  if(!usePlan&&['Pool','Shallows'].includes(opening))active='Pool'
  if(!usePlan&&opening==='Terrace')active='House'
  document.querySelector('main').classList.toggle('gp-plan',usePlan)
  choices(el('views'),views,opening,selectView)
  choices(el('tabs'),['Plant','Pool','House','Site','Costs','Compare'],active,name=>{
    active=name;brush='Orbit';scene.controls.enabled=true;render()
  })
  function selectView(name){
    scene.view(name)
    for(const button of el('views').querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.textContent===name))
    paintbox?.refresh()
  }
  function closeAside(){
    if(document.querySelector('main').classList.contains('open'))el('toggle').click()
  }
  function manual(){
    if(!document.querySelector('main').classList.contains('open'))el('toggle').click()
    el('tabs').querySelectorAll('button')[4].click()
    el('tabs').scrollIntoView({block:'nearest'})
  }
  paintbox=atelier({canvas,getState:()=>state,scene,update,download,manual,flat,selectView,closeAside,legacy:v=>brush=v})
  // Lay out the brush rail before the renderer computes its first
  // projection. The first visible frame and the first tap share a camera.
  paintbox.start()
  await scene.start(state,opening)
  if(!usePlan)refreshStudy=study()
  el('still').remove()
  if(!usePlan)el('loading').textContent='Courtyard study · Illustrative 3D'
  el('toggle').textContent=editLabel
  el('toggle').disabled=false
  render()
  if(incoming)say('Shared design · for review. Private rates and site details are excluded.')
}
const flatURL=new URL(location.href)
flatURL.searchParams.set('mode','plan')
const flat=new URL(location.href).searchParams.get('mode')==='plan'
try{
  await launch(flat)
}catch(error){

  paintbox?.close()
  el('loading').textContent='Concept · Rendered still · 3D requires WebGL 2. '
  el('toggle').hidden=true
  button(el('views'),'Open 2D plan',()=>location.assign(flatURL))
  console.error(error)
}
