import {exterior} from './framing.mjs?v=gulf1'
import {readChoices,voyage} from './voyage.mjs?v=gulf1'
import {coatings,hardware} from './deck.mjs'
let journey,upper=false
import {sizes,changeSize,custom,sizeField} from './sizing.mjs'
import {startLayout} from './layout.mjs'
import {planner} from './planner.mjs'
import {schemes,tops,moods,presentation} from './palettes.mjs?v=room2'
import {cabin} from './cabin.mjs?v=room2'
import {room,stand} from './room.mjs?v=surfaces1'
import {equipment,craft} from './equipment.mjs'
import {run} from '../../../shared/design/studio.mjs?v=sharp1'
import {createYacht,views} from './scene.mjs?v=gulf1'
import {evening} from './evening.mjs'
import {initial,measures,locations} from './model.mjs?v=gulf1'

const locationPicker=document.getElementById('location')
for(const where of locations)locationPicker.add(new Option(where))
const drawYacht=createYacht(cabin)
const compact=matchMedia('(max-width:800px), (max-height:500px) and (pointer:coarse)')
// The room inside. If it can't be had, the page falls back to the one it can draw for itself.
const [fitted,dusk]=await Promise.all([room(compact.matches).catch(e=>{console.warn('Drawing the plain cabin.',e);return null}),evening().catch(e=>{console.warn('Drawing a plain sky.',e);return null})])
const angle=document.getElementById('angle')
let currentView, currentKit, bowActive
let dimensions
const canvas=document.querySelector('canvas')
new ResizeObserver(()=>{
  if(currentView==='Above'&&currentKit&&canvas.clientHeight){
    requestAnimationFrame(()=>{
      if(currentView==='Above')document.querySelector('#views [aria-pressed=true]')?.click()
    })
    return
  }
  if(!currentKit||currentView!=='Exterior'||!canvas.clientHeight||!canvas.clientWidth)return
  currentKit.camera.fov=exterior(dimensions,canvas.clientWidth/canvas.clientHeight)[2]
  currentKit.camera.updateProjectionMatrix()
  currentKit.invalidate()
}).observe(canvas)
function draw(s,kit){
  locationPicker.value=s.location
  document.getElementById('place').textContent=['Hauraki Gulf · the far shore as it is','Pēwhairangi · off Urupukapuka Island','Waitematā Harbour · towards Rangitoto'][locations.indexOf(s.location)]
  document.querySelector('#summary strong').textContent=s.size===custom?s.style:s.size
  if(!tour){
    const link=document.getElementById('tour-link')
    const target=new URL(link.href)
    target.searchParams.set('hull',s.hull)
    link.href=target.href
  }
  document.querySelector('#summary span').textContent=s.length.toFixed(2)+' m · '+s.hull
  bowActive=s.loads!=='Off'
  upper=s.style==='Flybridge'&&!s.cut
  for(const el of document.querySelectorAll('#angle option,#views button')){
    if(el.textContent.startsWith('Upper '))el.hidden=!upper
  }
  dimensions=s
  currentKit=kit
  const output=drawYacht(s,{...kit,hollow:!!fitted,dusk})
  if(fitted){
    fitted.set(s)
    kit.root.add(fitted.group)
    kit.camera.layers.enable(1)
  }
  const positions=output.positions
  output.positions=(label,aspect)=>{
    angle.value=currentView=label
    return label==='Exterior'?exterior(s,aspect):fitted&&stand(label,aspect,s)||positions(label,aspect)
  }
  return output
}
function panel(tab,s,{field,action,note,update,view}){
  if(tour&&!journey)journey=()=>voyage(s,update,view)
  locationPicker.onchange=()=>update({location:locationPicker.value})
  if(tab==='Equipment')return equipment(s,{field,action,note,update,view})
  if(tab==='Bow fit')return planner(s,{field,note,action,update,view})
  if(tab==='Boat'){
    sizeField(s,{field,note,update})
    note('Switch location above the water without changing your boat. Light and sea states are simulated.')
    field('style','Superstructure',['Sport cruiser','Open express','Flybridge'],style=>{
      update({style,cut:false})
      view('Exterior')
    })
    if(s.style==='Flybridge'){
      action('Upper lounge',()=>{if(s.cut)update({cut:false});view('Upper lounge')})
      action('Upper table',()=>{if(s.cut)update({cut:false});view('Upper table')})
      action('Upper helm',()=>{if(s.cut)update({cut:false});view('Upper helm')})
      action(s.skyOpen?'Fit hardtop':'Remove hardtop',()=>{update({cut:false,skyOpen:!s.skyOpen});view('Above')})
    }
    field('hull','Gelcoat',hullColours)
    field('coating','Paint finish',Object.keys(coatings))
    field('hardware','Rails and cleats',Object.keys(hardware))
    action('Inspect rails',()=>view('Rails'))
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
    note('Separate brokerage listing · NZ$2,750,000 asking · 13 Dec 2026. Confirm GST and availability. This design requires a builder quote.')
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
    action('Enter saloon',()=>view('Saloon'))
    action('Table detail',()=>view('Lounge'))
    action('Chair detail',()=>view('Joinery'))
    action('Take the helm',()=>view('Helm'))
    action('Skipper’s view',()=>view('Skipper'))
    field('drive','Console',['Standard','Panoramic'],drive=>{update({drive});view('Helm')})
    field('sounder','Display demo',['Engines','Sonar','Energy','Radar'],sounder=>{update({sounder});view('Skipper')})
    field('light','Sky',['Afternoon','Sunset','Blue hour'])
    field('mood','Cabin lights',moods)
    note('Try a finish combination or adjust individual materials. These are visual studies. Ask the builder for a fit-out price.')
    for(const [label,changes] of Object.entries(schemes))action(label,()=>{update(changes);view('Saloon')})
    field('top','Table',tops)
    field('fabric','Squabs',['Oyster','Saddle','Sage','Marine'])
    field('trim','Joinery',['Walnut','Oak'])
    field('glass','Glazing',['Smoke','Azure'])
    if(s.style!=='Open express')action(s.cut?'Replace roof':'Lift roof',()=>{update({cut:!s.cut});view(s.cut?'Exterior':'Above')})
  }else{
    sizeField(s,{field,note,update})
    for(const [key,label,min,max] of [['length','Hull length',17,23],['width','Beam',5.2,6.4],['draft','Draught',1,2]]){
      field(key,label+' · m',[min,max,.001],value=>update({[key]:value,size:custom,deckSource:'Concept',run:'',aft:'',forward:''}))
    }
    note('Concept dimensions. Deck area includes the cabin footprint. The finish schedule covers the sides above water and upper transom.')
    note('Water is simulated. This study does not assess stability or performance.')
  }
}
const hullColours=['Titanium','Midnight','Porcelain','Harbour blue','Graphite','Sea mist','Kauri bronze','Deep jade','Pacific pearl']
const query=new URLSearchParams(location.search)
const hull=query.get('hull')
const selected={hull:hullColours.includes(hull)?hull:'Pacific pearl'}
const tour=query.get('tour')==='1'
if(tour){
  const a=document.getElementById('tour-link')
  a.textContent='Exit tour'
  a.href='./'
  a.target='_self'
}
const choice=query.get('boat')
const study=query.get('bow')==='both'
const options=[...views,'Upper lounge','Upper table','Upper helm','Rails','Lounge','Joinery','Skipper','Fit plan','Davit']
const requested=new URLSearchParams(location.search).get('view')?.toLowerCase()
const first=tour?'Exterior':options.find(name=>name.toLowerCase()===requested)??(study?'Fit plan':null)
const order=first?[first,...options.filter(v=>v!==first)]:options
for(const label of options)angle.add(new Option(label))
const place=new URLSearchParams(location.search).get('location')
const sample=new URLSearchParams(location.search).get('load')
const cargo=sample==='rib'?Object.keys(craft)[0]:sample==='spark'?Object.keys(craft)[1]:'Clear'
function opening(){
  if(tour)return {...initial(),...startLayout,...changeSize(),...readChoices(query)}
  return {...initial(place),light:'Afternoon',...startLayout,...changeSize(sizes.find(m=>m.id===choice)),
    ...(first?.startsWith('Upper ')?{style:'Flybridge'}:{}),
    ...(choice==='65ft'?{length:19.812,style:'Flybridge'}:{}),...presentation(query),...selected,cargo,
    ...(query.get('demo')==='radar'?{sounder:'Radar',drive:'Panoramic'}:{}),
    loads:study?'Both':query.get('bow')==='tender'||first==='Davit'||first==='Fit plan'?'Tender':'Off',hook:first==='Davit'?'Run':'Parked'}
}
import {proof} from '../../../shared/design/proof.mjs?v=front1'
function deckGuide({canvas,read,change,showView}){
  const action=proof({canvas,studio:'Marine configurator',compactActions:true,describe:()=>{
    const s=read()
    return [currentView,s.light,s.hull,s.fabric,s.trim,s.top,s.style==='Flybridge'?(s.skyOpen?'Open sky':'Hardtop'):s.style].join(' · ')
  }})
  function fly(label){
    if(!upper)change({style:'Flybridge',cut:false})
    showView(label)
  }
  action('Flybridge',()=>fly('Upper lounge'))
  action('Drinks on deck',()=>fly('Upper table'))
  const times=['Afternoon','Sunset','Blue hour']
  const nextTime=()=>times[(times.indexOf(read().light)+1)%times.length]
  const light=action('',()=>change({light:nextTime()}))
  const looks=Object.keys(schemes)
  const nextLook=()=>looks[(looks.findIndex(n=>schemes[n].fabric===read().fabric)+1)%looks.length]
  const look=action('',()=>{
    change({...schemes[nextLook()]})
    if(!['Upper table','Upper lounge','Upper helm','Saloon','Lounge','Joinery','Skipper'].includes(currentView))showView('Saloon')
  })
  const roof=action('',()=>change({skyOpen:!read().skyOpen}))
  return ()=>{
    if(currentView?.startsWith('Upper ')&&!upper)showView('Exterior')
    light.textContent='See '+nextTime().toLowerCase()
    look.textContent='Try '+nextLook()
    roof.hidden=!upper
    roof.textContent=read().skyOpen?'Fit hardtop':'Open sky'
  }
}
await run({film:true,studioLighting:true,guide:tour?undefined:deckGuide,initial:opening,draw,panel,views:order,measures,cta:'Configure',tabs:['Boat','Equipment','Interior','Dimensions','Bow fit','Costs']})

const toggle=document.getElementById('toggle')
const tools=document.getElementById('panel')
for(const el of document.querySelectorAll('#views button'))if(el.textContent.startsWith('Upper '))el.hidden=!upper
if(!toggle.disabled&&tour)journey()
else if(!toggle.disabled){
  if(study||cargo!=='Clear'){
    toggle.click()
    Array.from(document.querySelectorAll('#tabs button')).find(b=>b.textContent===(study?'Bow fit':'Equipment'))?.click()
  }
  angle.disabled=false
  angle.onchange=()=>[...document.querySelectorAll('#views button')].find(b=>b.textContent===angle.value)?.click()
  const tabs=document.getElementById('tabs')
  const main=document.querySelector('main')
  // The shared studio owns tab state; keep the selector in reach while fields scroll.
  document.getElementById('views').addEventListener('click',e=>{
    if(bowActive||!['Fit plan','Davit'].includes(e.target.textContent))return
    if(!main.classList.contains('open'))toggle.click()
    Array.from(tabs.querySelectorAll('button')).find(b=>b.textContent==='Bow fit')?.click()
  })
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
    if(!event.defaultPrevented&&compact.matches&&event.key==='Escape'&&main.classList.contains('open')){
      toggle.click()
      toggle.focus({preventScroll:true})
    }
  })
}
