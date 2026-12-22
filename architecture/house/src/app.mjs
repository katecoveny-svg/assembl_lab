import {RectAreaLightUniformsLib as fixtureTables} from 'three/addons/lights/RectAreaLightUniformsLib.js'
import {startTextures} from './light-linen.mjs'
import {prepareLight} from './filtered-light.mjs'
import {arrival} from './arrival.mjs?v=daylight13'
import {finishNotes} from '../../../shared/design/nz-finishes.mjs'
import {siteView} from '../../../shared/design/parcel.mjs'
import {readSite,siteHash,siteShapes} from './site.mjs?v=fold2'
const incomingSite=readSite()
const siteNote=document.getElementById('tent-site')
const sitePlan=document.getElementById('site-plan')
const setPlanLink=hash=>{if(sitePlan)sitePlan.hash=hash}
setPlanLink(siteHash(incomingSite.point&&{...incomingSite.point,offset:incomingSite.offset}))
const parcel=siteView({angle:incomingSite.point?180:0,...incomingSite,onParcel:site=>{
  const hash=siteHash(site)
  setPlanLink(hash)
  history.replaceState(null,'',location.pathname+location.search+hash)
}})
import {specifyPanel,productLink,pendants,choose} from './products.mjs'
import {guide} from './journey.mjs?v=optics2'
import {run} from '../../../shared/design/studio.mjs?v=daylight13'
import {warmBark} from '../../../shared/garden/bark.mjs?v=plates2'
import {createHouse,views} from './scene.mjs?v=daylight13'
import {lidOptions,louvreOptions,summerFits} from './summer.mjs?v=terrace12'
import {mountSummerFallback} from './summer-fallback.mjs'
import {initial,types,house,measures,presets,tent,coastal,geometry} from './model.mjs?v=fold2'

function credit(s){
  if(siteNote)siteNote.hidden=!tent(s)
  for(const button of document.querySelectorAll('#views button')){
    if(['Loft','Threshold','Fire deck','Dining'].includes(button.textContent))button.hidden=!tent(s)
    if(['Arrival','Doorway','Shade','Pool','Bloom','Shelf','Terrace','Joinery'].includes(button.textContent))button.hidden=!coastal(s)||!s.summer||button.textContent==='Bloom'&&s.bed==='Clear'
  }
  return tent(s)?'Tent House · Design by Chris Tate · Assembl interior concept':s.type+' · Concept in 3D'
}
function panel(tab,s,{field,action,note,update,view}){
  if(tab==='Summer'&&coastal(s)&&s.summer){
    field('time','Light',['Golden hour','Dusk','Daylight'])
    field('weather','Weather',['Clear','Shower','After rain'])
    field('lining','Pool lining',['Porcelain','Lagoon','Basalt','Cobalt'])
    field('wind','Wind',['Still','Breeze','Gusts'])
    field('grillLid','Grill lid',lidOptions)
    field('louvres','Louvres',louvreOptions)
    field('outdoorTimber','Timber',['Smoked','Natural','Charcoal'])
    field('stone','Countertops',['Travertine','Basalt','Marble'])
    action('Outdoor kitchen view',()=>view('Terrace'))
    action('Inspect the shallow shelf',()=>view('Shelf'))
    note('The illustrative garden pool is excluded from house costs and site placement.')
    if(!summerFits(s))note('The illustrative terrace is hidden below 2.7 m deck depth.')
    note('Concept visualization only. No manufacturer dimensions, installation or clearance assessment.')
    return
  }
  if(tab==='Summer'){
    note('Choose Coastal house in the House tab to return to the outdoor kitchen study.')
    return
  }
  if(tab==='Site')return parcel(siteShapes(s))
  if(tab==='Specify')return specifyPanel(s,geometry(s).deckWidth,{field,note,action,update,view})
  if(tab==='House'){
    // A new state enters history only after all dependencies are ready.
    // Undo, redo, comparison and later switches remain synchronous.
    field('type','House',Object.keys(types),type=>{
      const commit=()=>update({...house(type),fabric:type==='Waiheke Tent House'?'Espresso leather':s.fabric==='Espresso leather'?'Ivory wool':s.fabric,terrace:type==='Waiheke Tent House'?'Clear':'Loungers',stone:type==='Waiheke Tent House'?'Basalt':'Travertine',cut:false,...(type==='Coastal house'?{cladding:'Charred timber'}:{})})
      const pending=type!=='Waiheke Tent House'&&fixtureTables.prepare?.()
      if(!pending)return commit()
      const select=document.querySelector('#tools select')
      const current=()=>select.isConnected&&select.value===type
      let feedback=document.getElementById('fixture-status')
      if(!feedback){
        feedback=document.createElement('p')
        feedback.id='fixture-status'
        feedback.setAttribute('role','status')
        select.parentElement.after(feedback)
      }
      feedback.textContent='Loading room lighting…'
      pending.then(()=>{
        if(current())commit()
      },()=>{
        if(!current())return
        select.value=s.type
        feedback.textContent='Lighting unavailable. Select the house again to retry.'
      })
    })
    field('width','Width · m',[coastal(s)?12:tent(s)?6.7:7.6,16,.1])
    field('length',tent(s)?'Enclosed length · m':'Length · m',[7,tent(s)?20:13,.1])
    field('height',tent(s)?'Ridge · m':'Wall · m',tent(s)?[7,10,.1]:[2.7,4,.05])
    field('deck','Deck depth · m',[1,6,tent(s)?.05:.1])
    if(tent(s)){
      field('terrace','Front deck',['Clear','Café chairs'])
      note('Approximate deck and approach. The garden walk and raised fire deck beyond the entry spur are excluded from pricing.')
      action('Raised fire deck',()=>{update({time:'Dusk',outdoor:'On'});view('Fire deck')})
    }
    if(!coastal(s))action('Evening arrival',()=>{update({time:'Dusk',lights:presets.Dinner,cove:.72,uplights:.48,outdoor:'On'});view('Grove')})
    field('wind','Wind',['Still','Breeze','Gusts'])
    if(coastal(s)){
      if(!s.summer){
        const link=document.createElement('a')
        link.href='?house=coastal&study=summer'
        link.textContent='Open Kiwi Summer terrace study'
        document.getElementById('tools').append(link)
      }
      field('bed','Planting',['Mixed natives','Daisies','Flax','Clear'])
      if(!s.summer)field('terrace','Deck setting',['Loungers','Bench','Clear'])
      if(s.deck<2.3)note('Deck furniture is hidden below 2.3 m depth.')
    }
    if(tent(s))field('projection','Ridge overhang · m',[.6,2.8,.05])
    action(s.cut?'Restore shell':'Cut away roof',()=>update({cut:!s.cut}))
    if(tent(s))note('Based on published plans, sections and photographs. Dimensions, furniture and finish selections are approximate.')
    note('Illustrative dimensions. The schedule measures the complete shell even in cutaway.')
  }else if(tab==='Light'){
    if(!coastal(s))field('outdoor','Garden lighting',['On','Off'])
    field('time','Sky',['Daylight','Golden hour','Dusk'])
    if(!tent(s)){
      field('pendant','Island pendant',['Linear',...Object.keys(pendants)],value=>update(choose(s,'pendant',value)))
      note('Compare the same view at dusk. See Specify for the fitting, price and source.')
      action('View island',()=>view('Kitchen'))
      action('View seating',()=>view('Living'))
    }
    for(const [name,values] of Object.entries(presets))action(name,()=>update({lights:values,time:'Dusk',cove:values[1]*.75,uplights:values[2]*.65}))
    const zones=tent(s)?['Kitchen','Loft','Living','Stair']:['Island','Joinery','Reading','Hearth']
    zones.forEach((zone,i)=>{
      fieldProxy(zone,i)
    })
    if(!tent(s)){fieldProxy('Cove',4,'cove');fieldProxy('Uplights',5,'uplights')}
    function fieldProxy(zone,i,key){
      const level=key?s[key]:s.lights[i]
      const label=document.createElement('label')
      const slider=document.createElement('input')
      const text=document.createTextNode(zone+' '+Math.round(100*level)+'%')
      slider.type='range'
      slider.value=level*100
      slider.setAttribute('aria-label',zone)
      slider.oninput=()=>text.nodeValue=zone+' '+slider.value+'%'
      slider.onchange=()=>{
        const lights=s.lights.slice()
        lights[i]=+slider.value/100
        update(key?{[key]:+slider.value/100}:{lights})
        document.querySelectorAll('#tools input')[i].focus({preventScroll:true})
      }
      label.append(text,slider)
      document.getElementById('tools').append(label)
    }
    note('Simulated lighting · relative brightness only. Fitting forms are approximate. No measured light levels.')
  }else{
    field('cladding','Cladding',['Silvered timber','Charred timber','Cedar'])
    field('roof','Roof',['FlaxPod','Pale zinc'])
    field('frame','Joinery',['Graphite','Chalk'])
    field('timber','Floor and kitchen',['Oak','Walnut'])
    field('stone','Island',['Travertine','Basalt','Marble'])
    field('fabric','Upholstery',tent(s)?['Espresso leather','Ivory wool','Sage linen']:['Ivory wool','Sage linen'])
    finishNotes(s,document.getElementById('tools'))
  }
}
// Review links select existing modes without changing the default hero.
const query=new URLSearchParams(location.search)
if(siteNote)siteNote.hidden=['coastal','pavilion'].includes(query.get('house'))
const summer=query.get('study')==='summer'
// Retired macro links must land on the architecture, even on reload or
// when the URL is shared. Keep parcel hashes and all other choices.
if(summer&&query.get('view')?.toLowerCase()==='citrus'){
  query.set('view','Terrace')
  history.replaceState(history.state,'',location.pathname+'?'+query+location.hash)
}
const tentViews=["Exterior","Threshold","Living","Loft","Dining","Kitchen","Inside","Outlook","Fire deck","Grove","Profile","Plan"]
const availableViews=summer?['Arrival','Terrace','Joinery','Kitchen','Doorway','Shade','Pool','Shelf','Bloom',...views.filter(v=>v!=='Kitchen')]:tentViews
const openingViews=summer||tent(opening())?availableViews:views
const selected=query.get('view')==='fire'&&openingViews===tentViews?'Fire deck':openingViews.find(name=>name.toLowerCase()===query.get('view')?.toLowerCase())
const order=selected?[selected,...availableViews.filter(name=>name!==selected)]:availableViews
if(summer){
  document.documentElement.classList.add('summer-house')
  document.title='Kiwi Summer · Coastal House · assembl'
  document.querySelector('header h1').textContent='Kiwi Summer'
  if(siteNote)siteNote.hidden=true
}
function opening(){
  const state=initial()
  if(query.get('house')==='coastal')Object.assign(state,house('Coastal house'),{terrace:'Loungers',cladding:'Charred timber',stone:'Travertine'})
  if(query.get('house')==='pavilion')Object.assign(state,house('Waiheke Pavilion'),{terrace:'Loungers',stone:'Travertine'})
  if(summer)Object.assign(state,house('Coastal house'),{summer:true,weather:query.get('weather')==='rain'?'Shower':'Clear',lining:'Porcelain',cladding:'Charred timber',stone:'Travertine',terrace:'Clear',time:'Golden hour',grillLid:'Closed',louvres:'Half shade',outdoorTimber:'Smoked',cove:.38,uplights:.35})
  if(query.get('time')==='dusk')Object.assign(state,{time:'Dusk',cove:.72,uplights:.48})
  if(query.get('study')==='lighting')Object.assign(state,{time:'Dusk',lights:presets.Dinner,cove:.72,uplights:.42})
  if(tent(state))state.fabric='Espresso leather'
  return productLink(state,query)
}
// Begin lighting before drawing the first frame. Limit the delay on
// uncached connections and use the procedural environment if unavailable.
const firstState=opening()
const mobileOpening=tent(firstState)&&order[0]==='Exterior'&&firstState.time==='Daylight'&&
  matchMedia('(pointer:coarse)').matches&&query.get('lighting')!=='direct'
if(tent(firstState))startTextures()
else if(fixtureTables.prepare)await fixtureTables.prepare()
const {warmLight}=await import('./summer-light.mjs?v=daylight13')
// The first diffuse pass consumes the bark maps. Only the full light
// pass requires the HDR environment, which also handles late arrivals.
const lighting=warmLight()
const preload=mobileOpening?[warmBark()]:[lighting,warmBark()]
// Only use spare bandwidth after both bark maps and the HDR pack arrive.
if(mobileOpening)Promise.allSettled([...preload,startTextures()]).then(prepareLight)
if(summer)preload.push(import('./summer-food.mjs').then(m=>m.loadFruit()))
await Promise.race([Promise.allSettled(preload),new Promise(resolve=>setTimeout(resolve,summer?750:480))])
const rooms=['Doorway','Pool','Shelf','Bloom','Shade','Threshold','Living','Loft','Dining','Kitchen','Inside','Outlook']
// Keep the front elevation inside the clearing. Profile, Grove and
// Plan retain their full ranges, including the long side elevation.
function orbitLimits(state,label,distance){
  if(!tent(state)||label!=='Exterior')return
  return {
    maxDistance:Math.min(42,distance*1.08),
    minDistance:Math.min(5,distance*.32),
    minAzimuthAngle:-.47,maxAzimuthAngle:.34,
    enablePan:false
  }
}
await run({arrival:mobileOpening?arrival:null,orbitLimits,film:true,studioLighting:true,guide,credit,initial:opening,draw:createHouse(),panel,views:order,measures,crossfade:true,look:label=>rooms.includes(label),cta:summer?'Configure terrace':'Edit house',tabs:summer?['Summer','House','Finishes','Light','Site','Specify','Costs']:incomingSite.point?['Site','House','Finishes','Specify','Light','Costs']:query.get('study')==='lighting'?['Light','Specify','House','Finishes','Site','Costs']:query.has('pendant')||query.has('mixer')||query.has('board')?['Specify','House','Finishes','Light','Site','Costs']:['House','Finishes','Specify','Light','Site','Costs']})

if(summer&&document.getElementById('toggle').disabled)mountSummerFallback(opening().time)
if(summer&&!document.getElementById('toggle').disabled){
  document.querySelector('#panel h2').textContent='Kiwi Summer'
  document.getElementById('toggle').textContent='Configure terrace'
}

if(incomingSite.point&&!document.getElementById('toggle').disabled&&
   document.getElementById('toggle').getAttribute('aria-expanded')==='false'){
  document.getElementById('toggle').click()
}

const frameHouse=document.getElementById('reframe')
frameHouse.disabled=document.getElementById('toggle').disabled
frameHouse.onclick=()=>{
  const row=document.getElementById('views')
  Array.from(row.children).find(b=>b.textContent==='Exterior')?.click()
  row.scrollLeft=0
}
