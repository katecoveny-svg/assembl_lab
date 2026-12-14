import {compareOptions} from '../../../shared/design/comparison.mjs'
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

import {outline,conflict,initial,fit,measures,brushes,species} from './model.mjs'
const el=id=>document.getElementById(id)
const canvas=document.querySelector('canvas')
const undo=[],redo=[]
let state=initial(), saved, active='Plant', brush='Orbit', scene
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
  to.push(state)
  state=from.pop()
  scene.rebuild(state)
  render()
}
el('undo').onclick=()=>history(undo,redo)
el('redo').onclick=()=>history(redo,undo)
el('toggle').onclick=()=>{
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
function field(name,value,limits,change){
  const label=document.createElement('label')
  label.textContent=name
  const numeric=typeof limits[0]==='number'
  const input=document.createElement(numeric?'input':'select')
  if(numeric){
    input.type='number'
    ;[input.min,input.max,input.step]=limits
    input.required=value!==''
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
  note('Indicative NZD, excluding GST. Enter your own unit rates. Blank items are excluded.')
  const rows=measures(state)
  if(rows.some(([name])=>name==='Carex testacea')){
    source('NZ Native Plant Nursery · Carex testacea 0.5 L','https://nznativeplantnursery.co.nz/shop/native-plants/carex-testacea/')
    note('NZ$5.50 incl GST per plant · 13 Dec 2026 · supply only.')
    button(tools,'Apply Carex rate',()=>update({...state,rates:{...state.rates,'Carex testacea':4.78}},false))
  }
  let sum=0,count=0
  const csv=['Item,Unit,Quantity,Rate NZD,Cost NZD']
  for(const [name,unit,qty] of rows){
    const rate=state.rates[name]??''
    if(rate!==''){sum+=qty*rate;count++}
    field(name+' · '+Number(qty.toFixed(2))+' '+unit,rate,[0,1e9,.01],v=>update({...state,rates:{...state.rates,[name]:v}},false))
    csv.push([name,unit,qty.toFixed(3),rate,rate===''?'':(qty*rate).toFixed(2)].join(','))
  }
  note((count?'Priced subtotal '+sum.toLocaleString('en-NZ',{style:'currency',currency:'NZD'}):'No rates entered')+' · '+(rows.length-count)+' unpriced')
  button(tools,'Export CSV',()=>download('indicative-NZD-ex-GST.csv',csv.join('\n')))
}
import {proof} from '../../../shared/design/proof.mjs?v=4'
let refreshStudy
function study(){
  const seasons=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  const action=proof({canvas,studio:'Garden and pool',describe:()=>{
    const camera=document.querySelector('#views [aria-pressed=true]')?.textContent
    return [camera,state.light,state.lining,state.stone,seasons[state.month-1],'Year '+state.age,state.depth+' m deep'].join(' · ')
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
    option('length','Length · m',4,12,.1)
    option('width','Width · m',2,6,.1)
    option('depth','Depth · m',.5,3,.1)
    if(state.shape!=='Oval')option('shelf','Shelf length · m',0,2,.1)
    option('x','East · m',-6,6,.1)
    option('z','South · m',-4,5,.1)
    option('endBoards','Boards per end',0,14,1)
    option('lining','Pool lining','Lagoon','Porcelain','Basalt','Cobalt')
    option('stone','Coping','Limestone','Basalt')
    const quantities=Object.fromEntries(measures(state).map(([name,unit,q])=>[name,q]))
    note(Math.round(quantities.Water).toLocaleString('en-NZ')+' L · '+quantities['Pool surface'].toFixed(1)+' m² water · '+quantities['Pool edge'].toFixed(1)+' m coping')
    source('Bayside Pools · installed fibreglass guide','https://baysidepools.co.nz/pool-cost/')
    const small=state.length<=7&&quantities.Water<35000
    const large=state.length>=8&&state.length<=12&&quantities.Water>35000
    const band=small?'NZ$32,000–60,000':large?'NZ$60,000–80,500':null
    note(band?band+' incl GST · pool only, excluding surrounds. NZ guide by length and volume, 13 Dec 2026. Confirm shape and site with installer.':'Request an installer estimate for this length and volume.')
    source('Pool Warehouse · Tornax TX35','https://poolwarehouse.co.nz/collections/robots')
    note('Optional cleaner · NZ$1,479.44 incl GST · 13 Dec 2026. Confirm suitability with supplier.')
    button(tools,state.cleaner?'Remove cleaner':'Include cleaner',()=>update({...state,cleaner:!state.cleaner,rates:{...state.rates,'Tornax TX35':state.rates['Tornax TX35']??1286.47}},false))
    note('Use fewer boards to leave more room for planting. Concept site. Shelf depth 0.28 m. Check planting clearances in plan.')
  }else if(active==='House'){
    option('house','Frontage · m',4,14,.1)
    option('span','Side · m',2,5,.1)
    option('height','Wall height · m',2,5,.1)
    option('deck','Deck depth · m',.5,4,.1)
    option('finish','Timber','Silvered timber','Charred')
  }else if(active==='Costs')estimate()
  else{
    note('Keep a design, make changes and swap between them from the same viewpoint. Stored for this session.')
    button(tools,'Keep this design',()=>{saved=structuredClone(state);render();say('Design kept.')}).className='primary'
    compareOptions(state,saved,s=>measures(s).map(row=>[row[0],...row]),tools,download)
    if(saved)button(tools,'Swap designs',()=>{const other=saved,previous=state;if(update(other)){saved=previous;render()}})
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
  if(e.key==='Enter')paint(x,z)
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
    const {garden}=await import('./scene.mjs?v=studio5b')
    scene=garden(canvas)
  }
  const views=['Garden','Pool','Plan','Deck']
  if(!usePlan)views.splice(2,0,'Shallows','Terrace','Border')
  const requested=flatURL.searchParams.get('view')?.toLowerCase()
  const opening=usePlan?'Plan':views.find(v=>v.toLowerCase()===requested)||'Garden'
  if(!usePlan&&['Pool','Shallows'].includes(opening))active='Pool'
  if(!usePlan&&opening==='Terrace')active='House'
  await scene.start(state)
  if(!usePlan){scene.view(opening);refreshStudy=study()}
  el('still').remove()
  if(!usePlan)el('loading').textContent='Concept · Drawn live in your browser. Not a photograph.'
  el('toggle').textContent=editLabel
  el('toggle').disabled=false
  choices(el('views'),views,opening,name=>scene.view(name))
  choices(el('tabs'),['Plant','Pool','House','Site','Costs','Compare'],active,name=>{
    active=name;brush='Orbit';scene.controls.enabled=true;render()
  })
  render()
}
const flatURL=new URL(location.href)
flatURL.searchParams.set('mode','plan')
const flat=new URL(location.href).searchParams.get('mode')==='plan'
try{
  await launch(flat)
}catch(error){

  el('loading').textContent='Concept · Rendered still · 3D requires WebGL 2. '
  el('toggle').hidden=true
  button(el('views'),'Open 2D plan',()=>location.assign(flatURL))
  console.error(error)
}
