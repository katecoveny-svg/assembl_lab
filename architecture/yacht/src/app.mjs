import {equipment,craft} from './equipment.mjs'
import {run} from '../../../shared/design/studio.mjs'
import {createYacht,views} from './scene.mjs'
import {initial,measures,locations} from './model.mjs'

const locationPicker=document.getElementById('location')
for(const where of locations)locationPicker.add(new Option(where))
const drawYacht=createYacht()
const compact=matchMedia('(max-width:800px), (max-height:500px) and (pointer:coarse)')
const angle=document.getElementById('angle')
let currentView, currentKit
// Horizontal framing for the standalone studio. Never change the shared scene or hero.
function exteriorFov(aspect){
  return Math.min(78,Math.max(30,360/Math.PI*Math.atan(.377/aspect)))
}
const canvas=document.querySelector('canvas')
new ResizeObserver(()=>{
  if(!compact.matches||!currentKit||currentView!=='Exterior'||!canvas.clientHeight)return
  currentKit.camera.fov=exteriorFov(canvas.clientWidth/canvas.clientHeight)
  currentKit.camera.updateProjectionMatrix()
  currentKit.invalidate()
}).observe(canvas)
function draw(s,kit){
  locationPicker.value=s.location
  document.getElementById('place').textContent=s.location===locations[0]?'Pēwhairangi · off Urupukapuka Island':'Waitematā Harbour · towards Rangitoto'
  document.querySelector('#summary strong').textContent=s.style
  document.querySelector('#summary span').textContent=s.length.toFixed(1)+' m · '+s.hull
  currentKit=kit
  const output=drawYacht(s,kit)
  const positions=output.positions
  output.positions=(label,aspect)=>{
    angle.value=currentView=label
    const pose=positions(label,aspect)
    if(compact.matches&&label==='Exterior'){
      const [eye,target]=positions(label,.9)
      return [eye,target,exteriorFov(aspect)]
    }
    return pose
  }
  return output
}
function panel(tab,s,{field,action,note,update,view}){
  locationPicker.onchange=()=>update({location:locationPicker.value})
  if(tab==='Equipment')return equipment(s,{field,action,note,update,view})
  if(tab==='Yacht'){
    note('Switch location above the water without changing your yacht. Light and sea states are simulated.')
    field('style','Superstructure',['Sport cruiser','Open express','Flybridge'],style=>{
      update({style,cut:false})
      view('Exterior')
    })
    field('hull','Gelcoat',['Titanium','Midnight','Porcelain','Harbour blue','Graphite','Sea mist','Kauri bronze','Deep jade','Pacific pearl'])
    field('stripe','Boot stripe',['Champagne','Ink','Silver','Copper'])
    field('deck','Deck',['Teak','Silvered teak'])
    field('light','Light',['Afternoon','Sunset','Blue hour'])
    field('sea','Water',['Calm','Breeze','Chop'])
    const market=document.createElement('a')
    market.href='https://www.alexandermarinenz.co.nz/boats/2016-Elite-Marine-20m-MidPilothouseSkylounge-Motor-Yacht/'
    market.target='_blank'
    market.rel='noopener noreferrer'
    market.textContent='2016 Elite Marine 20 m · Alexander Marine ↗'
    document.getElementById('tools').append(market)
    note('Separate brokerage listing · NZ$2,750,000 asking · 13 Dec 2026. Confirm GST and availability. This configurator concept requires a builder quote.')
    field('fenders','Wilco Mega fenders',[0,12,1],fenders=>update({fenders,rates:{...s.rates,fender:s.rates.fender??277.39}},false))
    note('Optional supply · 35 × 110 cm · NZ$319 each incl GST at standard retail. Confirm fit with dealer.')
    const source=document.createElement('a')
    source.href='https://www.smartmarine.co.nz/products/category/196/fenders-portable'
    source.target='_blank'
    source.rel='noopener noreferrer'
    source.textContent='Smart Marine · 8037291 · 13 Dec 2026 ↗'
    document.getElementById('tools').append(source)
    action(s.open?'Fold terraces':'Open terraces',()=>{update({open:!s.open});view('Stern')})
  }else if(tab==='Interior'){
    field('fabric','Squabs',['Oyster','Saddle','Sage','Marine'])
    field('trim','Joinery',['Walnut','Oak'])
    field('glass','Glazing',['Smoke','Azure'])
    if(s.style!=='Open express')action(s.cut?'Replace roof':'Lift roof',()=>{update({cut:!s.cut});view(s.cut?'Exterior':'Above')})
    action('Enter saloon',()=>view('Saloon'))
  }else{
    field('length','Hull length · m',[19,23,.1])
    field('width','Beam · m',[5.2,6.4,.1])
    field('draft','Draught · m',[1,2,.05])
    note('Concept dimensions. Deck area includes the cabin footprint. The finish schedule covers the sides above water and upper transom.')
    note('Water is simulated. This study does not assess stability or performance.')
  }
}
const requested=new URLSearchParams(location.search).get('view')?.toLowerCase()
const first=views.find(name=>name.toLowerCase()===requested)
const order=first?[first,...views.filter(v=>v!==first)]:views
for(const label of views)angle.add(new Option(label))
const place=new URLSearchParams(location.search).get('location')
const sample=new URLSearchParams(location.search).get('load')
const cargo=sample==='rib'?Object.keys(craft)[0]:sample==='spark'?Object.keys(craft)[1]:'Clear'
await run({initial:()=>({...initial(place),cargo}),draw,panel,views:order,measures,cta:'Edit yacht',tabs:['Yacht','Equipment','Interior','Dimensions','Costs']})

const toggle=document.getElementById('toggle')
const tools=document.getElementById('panel')
if(!toggle.disabled){
  if(cargo!=='Clear'){
    toggle.click()
    Array.from(document.querySelectorAll('#tabs button')).find(b=>b.textContent==='Equipment')?.click()
  }
  angle.disabled=false
  angle.onchange=()=>[...document.querySelectorAll('#views button')].find(b=>b.textContent===angle.value)?.click()
  const tabs=document.getElementById('tabs')
  const main=document.querySelector('main')
  // The shared studio owns tab state; keep the selector in reach while fields scroll.
  const arrange=()=>{
    if(compact.matches)main.querySelector('aside').insertBefore(tabs,toggle)
    else tools.insertBefore(tabs,document.getElementById('tools'))
    if(currentView)document.querySelector('#views [aria-pressed=true]')?.click()
  }
  if(compact.matches)main.querySelector('aside').insertBefore(tabs,toggle)
  compact.addEventListener('change',arrange)
  tabs.addEventListener('click',e=>{
    if(!compact.matches||!e.target.matches('button'))return
    tools.scrollTop=0
    e.target.scrollIntoView({block:'nearest',inline:'nearest'})
  })
  toggle.addEventListener('click',()=>{tools.scrollTop=0})
  document.addEventListener('keydown',event=>{
    if(compact.matches&&event.key==='Escape'&&main.classList.contains('open')){
      toggle.click()
      toggle.focus({preventScroll:true})
    }
  })
}
