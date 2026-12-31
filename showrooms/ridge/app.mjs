import {snapshot} from './takeoff-snapshot.mjs?v=canopy16'
import {mountEstimator} from './finish-panel.mjs?v=canopy16'
const $=id=>document.getElementById(id)
const views=['Exterior','Living room','Kitchen','Upper suite','The bay','Garden path','Section','Wine cellar','Native planting']
const presets={cladding:0,frame:0,sofa:0,floor:0,dusk:false,open:false,dim:88}
const cfg={...presets}
const sceneModule=import('./view.mjs?v=bay25')
const estimator=mountEstimator($('estimator'),cfg)
const palette=[
  ['cladding','Timber cladding',['Charred','Cedar','Smoked'],['#302d2d','#aa6845','#805944']],
  ['frame','Window frames',['Graphite','Bronze','Chalk'],['#2d2827','#95734a','#efe5d4']],
  ['floor','Bedroom & study floors',['Oak','Honey','Espresso'],['#dfc7a4','#c68f54','#57382c']],
  ['sofa','Upholstery',['Oat','Clay','Olive'],['#dfcbae','#ad5234','#687559']]
]
const params=new URLSearchParams(location.search)
for(const key of Object.keys(cfg)){
  if(!params.has(key))continue
  const n=Number(params.get(key))
  if(!Number.isInteger(n)||n<0)continue
  if(typeof cfg[key]==='boolean')cfg[key]=!!n
  else if(n<=(key==='dim'?100:2))cfg[key]=n
}
let view,stop=/^[0-8]$/.test(params.get('view'))?Number(params.get('view')):0,focus
const nav=[...document.querySelectorAll('[data-stop]')]
const pressed=(el,value)=>el.setAttribute('aria-pressed',String(value))
function select(id,enter=true){
  stop=id
  if(id===1&&enter&&!cfg.open){cfg.open=true;update('open')}
  nav.forEach(el=>pressed(el,Number(el.dataset.stop)===(id===8?5:id)))
  $('name').textContent=views[id]
  $('walk').querySelector('span').textContent=id===5?'Walk up steps':'Walk inside'
  $('walk').hidden=!!id&&id!==5
  $('fit').hidden=!!id
  $('plants').hidden=id!==5&&id!==8
  $('plants').textContent=id===8?'Garden path':'Planting'
  $('section').hidden=![0,6,7].includes(id)
  $('section').textContent=id===6?'Exterior':'Section'
  $('cellar').hidden=id!==6
  $('doors').hidden=id===6||id===7
  $('stage').classList.toggle('cut',id===6)
  $('tip').textContent=id===6?'Zoom and drag to inspect':id===8?'Drag to look around':id?'Drag to look · Tap the floor to walk':'Drag to orbit · Pinch or scroll to zoom'
  $('stage').classList.toggle('inside',!!id&&id!==5)
  view?.goto(id,enter)
}
nav.forEach(btn=>btn.onclick=()=>select(Number(btn.dataset.stop)))
$('walk').onclick=()=>{select(1);$('screen').focus({preventScroll:true})}
$('section').onclick=()=>select(stop===6?0:6)
$('plants').onclick=()=>select(stop===8?5:8)
$('cellar').onclick=()=>select(7)
$('fit').onclick=()=>view?.fit()
$('reset').onclick=()=>select(stop,false)
$('retry').onclick=()=>location.reload()
$('day').onclick=()=>{cfg.dusk=!cfg.dusk;update('dusk')}
$('doors').onclick=()=>{cfg.open=!cfg.open;update('open')}
$('dim').oninput=e=>{cfg.dim=Number(e.target.value);update('dim')}
$('original').onclick=()=>{Object.assign(cfg,presets);update()}
for(const [key,title,names,colors] of palette){
  const row=document.createElement('fieldset')
  const legend=document.createElement('legend')
  legend.textContent=title
  const focusView=document.createElement('button')
  focusView.textContent=key==='cladding'?'See exterior ↗':'See in room ↗'
  focusView.onclick=()=>select(key==='cladding'?0:key==='floor'?3:1)
  legend.append(focusView)
  const set=document.createElement('div')
  names.forEach((name,n)=>{
    const btn=document.createElement('button')
    const chip=document.createElement('i')
    btn.id=key+n
    const file=key==='cladding'?(n?'cedar':'charred'):key==='sofa'?'rough_linen':''
    chip.style.backgroundColor=colors[n]
    if(file){
      chip.style.backgroundImage='url(/agency-home/pavilion/assets/'+file+'.webp)'
      chip.style.backgroundBlendMode='soft-light'
    }
    if(key==='floor'){
      chip.style.backgroundImage='url(/architecture/house/materials/oak_veneer_01-diff.webp)'
      chip.style.backgroundBlendMode='multiply'
    }
    const diff=document.createElement('small')
    diff.id='diff-'+key+n
    btn.append(chip,name,diff)
    btn.onclick=()=>{cfg[key]=n;update(key)}
    set.append(btn)
  })
  row.append(legend,set);$('palettes').append(row)
}
function schedule(){
  return [
    ...palette.map(([key,title,names])=>[title,names[cfg[key]]]),
    ['Living sliders',cfg.open?'Stacked open':'Closed'],
    ['Interior lights',cfg.dim+'%'],
    ['Setting',cfg.dusk?'Dusk':'Daylight']
  ]
}
function update(key){
  view?.update(key)
  estimator.refresh()
  for(const [name,,names] of palette)names.forEach((_,n)=>pressed($(name+n),n===cfg[name]))
  $('day').querySelector('span').textContent=cfg.dusk?'Daylight':'Dusk'
  $('doors').querySelector('span').textContent=cfg.open?'Close doors':'Open doors'
  $('level').value=cfg.dim+'%';$('dim').value=cfg.dim
  $('details').replaceChildren()
  for(const [name,value] of schedule()){
    const dt=document.createElement('dt'),dd=document.createElement('dd')
    dt.textContent=name;dd.textContent=value
    $('details').append(dt,dd)
  }
  $('manual').hidden=true;$('message').textContent=''
}
function panel(brief){
  if($('sheet').hidden)focus=document.activeElement
  $('sheet').hidden=false
  $('options').hidden=brief;$('summary').hidden=!brief
  pressed($('finishes'),!brief);pressed($('notes'),brief)
  $('sheet').scrollTop=0
  $(brief?'notes':'finishes').focus({preventScroll:true})
}
$('finishes').onclick=$('design').onclick=()=>panel(false)
$('review').onclick=$('notes').onclick=$('brief').onclick=()=>panel(true)
function close(){
  if($('sheet').hidden)return
  $('sheet').hidden=true;focus?.focus?.({preventScroll:true})
}
$('dismiss').onclick=close
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()})
if(!document.fullscreenEnabled)$('expand-view').hidden=true
$('expand-view').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{$('expand-view').hidden=true}
}
document.addEventListener('fullscreenchange',()=>$('expand-view').setAttribute('aria-label',document.fullscreenElement?'Exit full screen':'Enter full screen'))
function link(){
  const url=new URL(location.pathname,location.origin)
  for(const [key,value] of Object.entries(cfg))url.searchParams.set(key,Number(value))
  url.searchParams.set('view',stop)
  if(view)url.searchParams.set('camera',view.snapshot())
  return url.toString()
}
$('share').onclick=async()=>{
  try{await navigator.clipboard.writeText(link());$('message').textContent='View link copied.'}
  catch{$('manual').value=link();$('manual').hidden=false;$('manual').select()}
}
$('budget').oninput=e=>{
  const digits=e.target.value.replace(/[^0-9]/g,'').slice(0,11)
  e.target.value=digits?Number(digits).toLocaleString('en-NZ'):''
}
$('save').onclick=()=>{
  const budget=$('budget').value,request=$('request').value.trim()
  const text=[
    'ARCHITECTURAL WALKTHROUGH','Architecture reference — Tuarangi by TOA Architects.',
    '3D interpretation by assembl. Coastal setting, plan depths and finishes are illustrative.','',
    'FINISHES & PREFERENCES',...schedule().map(pair=>pair.join('   —   ')),
    'Selected view   —   '+views[stop],
    budget?'Budget target   —   NZ$'+budget:'',
    request?'\nNOTES FOR THE DESIGNER\n'+request:'',
    '\nTO CONFIRM WITH THE DESIGNER',
    'Check site access, engineering, sun exposure and consent requirements.',
    'Confirm finish samples, dimensions and supplier prices before costing.',
    'This brief includes partial finish allowances only, not a construction estimate or construction drawings.',
    estimator.schedule(),
    '\nOPEN THE WALKTHROUGH',link()
  ].join('\n')
  const a=document.createElement('a')
  a.download='Waiheke-brief.txt';a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}))
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
// Show one matching capture from the same renderer while the shader
// programs compile. No video or second renderer competes with the walkthrough.
const still=$('first-view')
const room=stop===1&&cfg.open&&!cfg.dusk
if((room||(!stop&&!cfg.dusk&&!cfg.open))&&!params.has('camera')&&
    ['cladding','frame','floor','sofa','dim'].every(k=>cfg[k]===presets[k])){
  still.onerror=()=>still.removeAttribute('src')
  still.src=(room?'living':'house')+'-'+(innerWidth<innerHeight?'portrait':'landscape')+'.webp?v='+(room?'day24':'day25')
}
// The snapshot is generated by the same takeoff code. Switching to live
// geometry preserves edits to allowances, finishes and GST during startup.
estimator.setQuantities(snapshot,'loading')
update()
select(stop,false)
if(params.get('finishes')==='1')panel(false)
try{
  const mod=await sceneModule
  view=await mod.createView($('screen'),cfg)
  estimator.setQuantities(view.quantities)
  select(stop,false)
  if(stop===Number(params.get('view')))view.restore(params.get('camera'))
  // Count the submitted 3D scene separately from the loading image. On
  // mobile, wait for the WebGL fence before declaring the view ready.
  await view.presented
  $('loading').hidden=true;still.removeAttribute('src');$('walkbar').hidden=false
  requestAnimationFrame(()=>{
    const visible=performance.mark('assembl-house-visible')
    view.showReady?.(visible.startTime)
  })
  addEventListener('pagehide',e=>{if(!e.persisted)view.dispose()})
}catch(error){
  console.error(error)
  $('stage').classList.add('saved')
  $('screen').setAttribute('aria-label','Saved render of the living room')
  $('screen').removeAttribute('tabindex')
  for(const b of document.querySelectorAll('legend button'))b.hidden=true
  estimator.setQuantities(snapshot,true)
  $('loading').hidden=true;$('failure').hidden=false
}
