import {createSound} from './sound.js?v=1'
import {contact} from './world/brief.js?v=work9'
const $=id=>document.getElementById(id)
contact(()=>$('ask').scrollIntoView({block:'start'}))
const offer=$('offer')
$('services').onclick=()=>{offer.showModal();offer.scrollTop=0}
offer.querySelector('.close').onclick=()=>offer.close()
if(location.hash==='#what')$('services').click()
const sections=[...document.querySelectorAll('[data-view]')]
const settings=matchMedia('(prefers-reduced-motion: reduce)')
const low=matchMedia('(pointer:coarse)').matches||innerWidth<780
const stage=$('stage'), models=new Map(),failed=new Set()
const clamp=x=>Math.max(0,Math.min(1,x))
let retirement,job=0,active='',previous=0,trim=1,reverse=false,dusk=false,angle=null,dirty=true
function schedule(){if(!job&&!document.hidden)job=requestAnimationFrame(frame)}
function button(id,fn){$(id).onclick=()=>{fn();sound.touch(.55);schedule()}}
button('trim',()=>{
 trim=(trim+1)%5
 const paint=['Titanium','Pacific pearl','Deep jade','Midnight','Kauri bronze'][trim]
 $('trim').textContent='Hull · '+paint
 const url=new URL($('aboard').href)
 url.searchParams.set('hull',paint)
 $('aboard').href=url.href
})
button('stripe',()=>{
 turn=tilt=0
 const start=models.get('pool')?.view.save().step
 walkTo=paused||start==null?null:{start,stamp:clock}
 reverse=!reverse
 $('stripe').textContent=reverse?'View from pool':'View from inside'
})
let fabric=0
const fabrics=['Linen','Teal','Ochre']
button('fabric',()=>{
 fabric=(fabric+1)%fabrics.length
 const button=$('fabric')
 button.querySelector('span').textContent=fabrics[fabric]
 button.dataset.fabric=fabric
 button.setAttribute('aria-label','Change fabric colour. Selected '+fabrics[fabric])
 models.get('pool')?.view.fabric(fabric)
})
let diningView=false
button('table',()=>{
 diningView=!diningView;turn=tilt=0
 $('table').textContent=diningView?'Lounge view':'Dining view'
 models.get('pool')?.view.inspect(diningView?'dining':null)
})
let manualLight=false
button('light',()=>{manualLight=true;dusk=!dusk;$('light').textContent=dusk?'View by day':'View at dusk'})
let overhead=false
button('up',()=>{
 overhead=!overhead
 if(overhead){angle=81;$('tilt').textContent='Close blades'}
 $('up').textContent=overhead?'Deck view':'Look up'
})
button('tilt',()=>{angle=angle===0?78:0;$('tilt').textContent=angle?'Close blades':'Open blades'})
async function roof(canvas){
 const [T,{makeRoof,workshop},{lookout,supper},{coastGarden}]=await Promise.all([import('three'),import('./canopy.mjs?v=1'),import('./nocturne.js?v=4'),import('./world/palm-oasis.js?v=bay12')])
 const renderer=new T.WebGLRenderer({canvas,antialias:true})
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,160)
 scene.background=new T.Color(0x081c21)
 const config={width:4,depth:3,angle:60,finish:'Carbon',motor:true,light:true}
 const model=makeRoof(T,config)
 // A strip of high-dynamic-range softboxes, reflected in the satin finish.
 const data=new Uint16Array(128*64*4)
 for(let y=0;y<64;y++)for(let x=0;x<128;x++){
  const key=x>76&&x<91&&y>25&&y<53?5:x>8&&x<15&&y>20&&y<58?8:0
  const rim=x>39&&x<61&&y>35&&y<41?9:0
  const c=[.18+key+.46*rim,.205+.83*key+.66*rim,.28+.68*key+rim,1]
  for(let i=0;i<4;i++)data[(128*y+x)*4+i]=T.DataUtils.toHalfFloat(c[i])
 }
 const env=new T.DataTexture(data,128,64,T.RGBAFormat,T.HalfFloatType)
 env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true
 scene.environment=env
 const sun=new T.DirectionalLight(0xffd3a8,1.04)
 sun.position.set(-3.3,8,-2.3);sun.castShadow=true
 Object.assign(sun.shadow.camera,{top:4,bottom:-4,left:-4,right:4,far:18})
 sun.shadow.mapSize.set(low?1024:2048,low?1024:2048);sun.shadow.radius=2.25;sun.shadow.normalBias=.008;sun.shadow.bias=-.0001
 const edge=new T.DirectionalLight(0xb0c8e0,.94)
 edge.position.set(3,1,-3)
 const fill=new T.DirectionalLight(0xc9d5e1,.35)
 fill.position.set(-.4,.8,3)
 scene.add(model,sun,edge,fill)
 const lightTable=supper(T,scene,workshop)
 const garden=coastGarden(T,scene,low,true)
 const night=lookout(T,scene,schedule)
 let breeze=0
 let blade=null,mobile=false,up=0,width=1,height=1
 return {resize(w,h){
  const pixels=low?1670000:4350000
  renderer.setPixelRatio(Math.min(devicePixelRatio*(window.visualViewport?.scale||1),low?2.4:2,Math.sqrt(pixels/(w*h))))
  renderer.setSize(w,h,false)
  mobile=w<701||w/h<1
  width=w;height=h;camera.aspect=w/h
 },draw(p,orbit,elevation){
  if(paused||Math.abs(+overhead-up)<.002)up=+overhead
  else{up+=(+overhead-up)*.102;schedule()}
  const k=ease(up)
  const a=.72-p*.43+orbit
  const distance=mobile?Math.max(7.5,8.19/camera.aspect):Math.max(6.9,12.49/camera.aspect)
  const r=distance*(1-k)+.21*k
  const h=Math.max(1.29,2.25-.48*p+elevation*3.6)
  camera.fov=36+55*k
  camera.setViewOffset(width,height,(mobile?0:-width*.16)*(1-k),height*(mobile?Math.min(.235,.154+Math.max(0,710-height)*.00058):.006)*(1-k),width,height)
  camera.position.set(r*Math.sin(a),h*(1-k)+1.21*k+.27*Math.sin(k*Math.PI),r*Math.cos(a))
  camera.lookAt(0,1.29+1.26*k,0)
  lightTable(clock)
  clearTimeout(breeze)
  if(!paused&&!document.querySelector('dialog[open]')){
   breeze=setTimeout(()=>{if(active==='roof'&&!document.hidden)schedule()},74)
  }
  garden.update(clock,1)
  night.update(camera,renderer.getPixelRatio(),orbit,k,clock)
  const goal=angle??(30+p*52)
  if(angle===null||paused||blade===null||Math.abs(goal-blade)<.08)blade=goal
  else{blade+=(goal-blade)*.17;schedule()}
  model.userData.adjust({...config,angle:blade})
  renderer.render(scene,camera)
 },dispose(){
  clearTimeout(breeze);night.dispose();garden.dispose()
  const resources=new Set([env])
  scene.traverse(o=>{
   if(o.geometry)resources.add(o.geometry)
   if(o.isReflector){resources.add(o);return}
   if(o.isInstancedMesh||o.isLight)resources.add(o)
   for(const m of [o.material].flat())if(m)resources.add(m)
  })
  for(const resource of resources)resource.dispose?.()
  scene.clear()
  renderer.dispose()
 }}
}

const inlet=$('inlet')
const deep=document.createElement('canvas')
let sea=null
let reef=null,fetching=false,subject=0,reefFailed=false
function focusReef(value){
 subject=value
 $('follow').textContent=subject?'Wider view':'Follow jellyfish'
 schedule()
}
button('follow',()=>focusReef(1-subject))
let diveDrag=null
inlet.addEventListener('pointermove',e=>{
 if(!diveDrag||e.pointerId!==diveDrag.id||paused)return
 reef?.look((diveDrag.x-e.clientX)*2.65/innerWidth,(e.clientY-diveDrag.y)*2/innerHeight)
})
function releaseDive(){diveDrag=null;reef?.look(0,0)}
inlet.addEventListener('lostpointercapture',releaseDive)
inlet.addEventListener('pointerdown',e=>{
 if(!paused&&e.isPrimary&&!e.target.closest('button,a')){
  diveDrag={id:e.pointerId,x:e.clientX,y:e.clientY}
  inlet.setPointerCapture(e.pointerId)
 }
 if(!paused&&e.isPrimary&&!e.target.closest('button,a'))reef?.stir(e.clientX/innerWidth,e.clientY/innerHeight)
})
async function primeReef(){
 if(fetching||reef||reefFailed||noLand)return
 fetching=true
 try{
  const [{shoal},{tide}]=await Promise.all([import('./shoal.js?v=7'),import('./tide.js?v=1')])
  if(!sea){deep.id='deep';stage.append(deep);sea=tide(deep,low)}
  reef=shoal(low)
 }
 catch(err){reefFailed=true;console.warn('Reef unavailable',err)}
 finally{fetching=false;schedule()}
}
const controls={yacht:['trim'],pool:['stripe','light','table','fabric'],roof:['tilt','up']}
async function load(name){
 if(models.has(name)||failed.has(name))return
 if(name==='yacht'&&!land){
  if(!noLand)init()
  else failed.add(name)
  return
 }
 if(noLand&&!document.createElement('canvas').getContext('webgl2')){failed.add(name);return}
 models.set(name,null)
 const canvas=name==='yacht'?lens:document.createElement('canvas')
 try{
  let view
  if(name==='yacht'){
   // She is part of the opening, already afloat.
   if(!land)throw new Error('No opening')
   view=land
  }else{
   view=name==='roof'?await roof(canvas):await (await import('./world/summer-pool.js?v=bay13')).createSummer({canvas,low,reduced:settings.matches})
   stage.append(canvas)
  }
  models.set(name,{view,canvas})
  // A module requested on the way up may arrive after the grace period.
  if(name!=='yacht'&&openingSettled&&atOpening())retire(name)
  dirty=true;schedule()
 }catch(e){failed.add(name);console.warn('3D preview unavailable',name,e);schedule()}
}
const intro=$('intro'),chapter=$('house'),opening=intro.querySelector('.opening'),lens=$('threshold')
const motion=$('motion'),audio=$('audio'),sound=createSound()
let paused=settings.matches,on=false,clock=0,lastTick=0
let land=null,starting=false,noLand=false,size=''
let px=0,py=0,dx=0,dy=0,ripple=0,lastCaption=null,spelt=0
const ease=x=>clamp(x)**2*(3-2*clamp(x))
function preference(value){
 paused=value
 motion.title=paused?'Play motion':'Pause motion'
 motion.setAttribute('aria-label',motion.title)
 document.body.classList.toggle('still',paused)
 schedule()
}
preference(paused)
settings.addEventListener('change',()=>preference(settings.matches))
motion.onclick=()=>preference(!paused)
function mute(){
 on=false;sound.stop()
 audio.setAttribute('aria-pressed','false')
 $('audio-state').textContent='Sound off'
}
audio.hidden=!(window.AudioContext||window.webkitAudioContext)
audio.onclick=async()=>{
 if(on){mute();return}
 try{
  on=true
  await sound.play()
  if(on){
   audio.setAttribute('aria-pressed','true')
   $('audio-state').textContent='Sound on'
  }
 }catch{mute();audio.hidden=true}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)mute();else{lastTick=0;schedule()}})
addEventListener('pagehide',mute)
function water(e,amount){
 if(!land||paused)return
 const u=e.clientX/innerWidth,v=e.clientY/innerHeight
 land.disturb(u,v,amount)
 if(amount>1)sound.touch(u)
}
opening.onpointerdown=e=>{if(e.target.closest('a,button'))return;water(e,1.5);schedule()}
opening.addEventListener('pointermove',e=>{
 if(paused)return
 dx=e.clientX/innerWidth-.5;dy=e.clientY/innerHeight-.5
 if(e.target===opening&&e.timeStamp-ripple>160&&dy>.08){water(e,.52);ripple=e.timeStamp}
},{passive:true})
opening.onpointerleave=()=>{dx=dy=0}
opening.onpointerup=e=>{if(e.pointerType==='touch')dx=dy=0}
opening.onpointercancel=()=>{dx=dy=0}
// Use native scrolling for wheel, touch, keyboard and deep links.
for(const link of document.querySelectorAll('.intro-foot a,.down')){
 if(!link.getAttribute('href').startsWith('#'))continue
 link.onclick=e=>{
  if(paused||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
  e.preventDefault()
  document.querySelector(link.hash).scrollIntoView({behavior:'smooth'})
 }
}
function reefRoute(enabled){
 inlet.hidden=!enabled
 const next=$('next-sea')
 next.href=enabled?'#inlet':'#architecture'
}
// The way in, measured in screens: the house as you land on it, its drawing, a walk along the deck, then over the water to the boat.
const swell=1.73,arrives=1
let tour=0
function road(edge,h){
 const all=intro.offsetHeight/h,s=all-edge/h,held=Math.max(.01,all-swell+arrives)
 return s<held?{q:arrives/swell,tour:clamp((s-.12)/(held-.12)),s}:{q:clamp(arrives/swell+(s-held)/swell),tour:1,s}
}
async function init(){
 if(starting||land||noLand)return
 starting=true
 try{
  const [m,{boat}]=await Promise.all([import('./moonrise/moonrise.min.js?v=26'),import('./boat.js?v=3')])
  const scene=await m.opening(lens,low,{front:true,boat:()=>boat(low)})
  // The still stays up until the same picture is ready to move.
  await scene.settle()
  land=scene;size=''
  scene.lost=()=>{fallback();schedule()}
  stage.prepend(lens)
  reefRoute(true)
  if(active==='yacht')load('yacht')
 }catch(err){console.warn('Opening shown as a still',err);fallback()}
 starting=false;schedule()
}
function fallback(){
 noLand=true;lens.hidden=true;reefRoute(false);reef?.dispose();reef=null
 opening.classList.remove('ready')
 models.delete('yacht');failed.add('yacht')
 land?.dispose();land=null
}
// WebGPU draws the house, the sea and the boat. A small WebGL layer over it takes the dive and the reef.
let idleAt=0
let scale=1,slow=0,settle=0,previousY=0,resizeAt=0,tuckY=0
function fitBay(w,h,quality=scale){
 const key=w+'x'+h+'@'+quality
 if(size!==key){land.resize(w,h,quality);size=key}
}
// Bounced light and full sharpness, unless a run of slow frames shows this device cannot keep up. The light goes first.
let ease2=1,late=0
// ?night keeps the night scene for comparison. ?debug=1 shows what this device is actually drawing.
const query=new URLSearchParams(location.search)
let meter=null,frames=0,span=0,card=''
function gauge(dt){
 if(query.get('debug')!=='1'||!land)return
 if(!meter){
  meter=document.createElement('output');meter.style.cssText='position:fixed;z-index:99;left:8px;bottom:8px;padding:6px 9px;background:#fffdfbe6;color:#33212f;font:12px/1.4 Plex,ui-monospace,monospace;white-space:pre;pointer-events:none'
  document.body.append(meter)
  navigator.gpu?.requestAdapter().then(a=>{const i=a?.info;card=i?[i.vendor,i.architecture,i.device,i.description].filter(Boolean).join(' '):''}).catch(()=>{})
 }
 frames++;span+=dt
 if(span<.5)return
 const [pw,ph,ratio]=land.pixels
 meter.textContent=(frames/span).toFixed(0)+' frames a second\n'+pw+' × '+ph+' drawn ('+ratio.toFixed(2)+'× of '+devicePixelRatio+'×)\n'+(land.real?'WebGPU':'WebGL 2')+(card?' · '+card:'')+'\neffects step '+land.lean+' of 2 · sharpness '+Math.round(Math.min(ease2,scale)*100)+'%'
 frames=0;span=0
}
function pace(dt,still){
 gauge(dt)
 if(still)return
 late=dt>.036?late+1:Math.max(0,late-.34)
 if(late>42){
  // Give up the softer reflections and the lens glow before any sharpness, and never much of that.
  if(land?.bouncing)land.bouncing=false
  else if(land&&land.lean<2){land.lean++;size=''}
  else ease2=Math.max(.8,ease2*.9)
  late=0
 }
}
function submerge(w,h,amount,quality=1,paint){
 if(!sea)return
 const on=amount>.004
 if(on){sea.fit(w,h,quality);paint()}
 if(deep.classList.contains('live')!==on)deep.classList.toggle('live',on)
}
function fly(q,w,h,still,dt,s=0){
 submerge(w,h,0)
 // Without motion, the house simply stands there finished.
 const stroll=still?(q<.675?0:1):tour,drawn=0 // The house never comes apart.
 if(!land)init()
 if(land){
  try{
   fitBay(w,h,Math.min(ease2,scale))
   const k=still?1:1-Math.exp(-dt*6.8)
   px+=((still?0:dx)-px)*k;py+=((still?0:dy)-py)*k
   spelt=still?9:Math.min(9,spelt+dt)
   if(spelt>1.5)pace(dt,still)
   // It starts exactly where the still is, then begins to breathe.
   const wake=ease(spelt/3),drift=still?0:.10*Math.sin(clock*.31)*wake
   land.draw(clock,.6,(px+drift)*wake,(py+(still?0:.10*Math.sin(clock*.37)))*wake,0,-1,0,0,trim,0,1,1,stroll,drawn)
   if(!lens.classList.contains('live')){
    stage.querySelectorAll('canvas.live').forEach(c=>c.classList.remove('live'))
    lens.classList.add('live');opening.classList.add('ready')
   }
  }catch(err){console.warn('Landscape unavailable',err);fallback()}
 }
 const pos=still?-2-s:s
 if(lastCaption!==pos){
  lastCaption=pos
  const fade=1-ease((s-.10)/.34),enter=ease((s-.62)/.28),leave=ease((s-1.62)/.24),read=enter*(1-leave)
  const put=(key,value)=>opening.style.setProperty('--'+key,value)
  put('opacity',fade);put('rise',(still?0:-h*.05*(1-fade))+'px');put('slide','0px')
  chapter.style.setProperty('--show',read)
  chapter.style.setProperty('--float',(still?0:(1-enter)*26-leave*26)+'px')
  chapter.classList.toggle('offstage',read<.06)
  if(chapter.inert!==(read<.15))chapter.inert=read<.15
  for(const block of opening.querySelectorAll('.intro-copy,.intro-foot'))if(block.inert!==(fade<.08))block.inert=fade<.08
  if(opening.inert!==(q>.664))opening.inert=q>.664
  opening.style.opacity=1-ease((q-.6)/.075)
 }
}
// Horizontal motion belongs to the camera. Native vertical touch scroll and
// pinch zoom stay with the browser, including when a gesture starts on a model.
let held=null,turn=0,tilt=0,walkTo=null
function orient(x,y){
 if(diningView)models.get('pool')?.view.move(-x*.36,-y)
 turn+=x
 tilt=Math.max(-.22,Math.min(.22,tilt+y))
 schedule()
}
for(const section of sections){
 const hint=document.createElement('span')
 hint.className='drag-hint'
 hint.textContent='↔ Drag to look'
 section.querySelector('.over').append(hint)
 section.tabIndex=0
 section.addEventListener('focusin',e=>{
  // Tab can land on a pinned control when its caption is already fading.
  if(e.target.matches(':focus-visible')&&Math.abs(section.getBoundingClientRect().top)>.26*innerHeight)
   section.scrollIntoView({block:'start',behavior:'instant'})
 })
 section.setAttribute('aria-label',section.querySelector('h2').innerText.replace(/\n/g,' ')+' Use left and right arrows to look around.')
 section.onkeydown=e=>{
  if(e.target!==section||!['ArrowRight','ArrowLeft'].includes(e.key))return
  e.preventDefault()
  orient(e.key==='ArrowRight'?.25:-.25,0)
 }
 section.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||e.target.closest('a,button')||!models.get(active))return
  held={id:e.pointerId,x:e.clientX,y:e.clientY}
  section.setPointerCapture(e.pointerId)
 }
 section.onpointermove=e=>{
  if(!held||held.id!==e.pointerId)return
  const unit=Math.max(310,Math.min(innerWidth,innerHeight*1.45))
  orient((held.x-e.clientX)*3.9/unit,(e.clientY-held.y)/unit)
  held.x=e.clientX;held.y=e.clientY
 }
 section.onlostpointercapture=()=>{held=null}
}

// Do not evict a scene actively being warmed for the next scroll stop.
let warming='',openingTimer=0,openingSettled=false
const atOpening=()=>road(intro.getBoundingClientRect().bottom,innerHeight).q<.675
function releaseLaterChapters(inIntro){
 if(!inIntro){
  if(openingTimer)clearTimeout(openingTimer)
  openingTimer=0;openingSettled=false
  return
 }
 if(openingTimer||openingSettled||!(models.has('pool')||models.has('roof')))return
 openingTimer=setTimeout(()=>{
  openingTimer=0
  if(!atOpening())return
  // Keep the opening renderer and the yacht on their existing lifecycle.
  // Jumping to the top can bypass the chapter that would change active.
  openingSettled=true
  if(active==='pool'||active==='roof'){
   active='';dirty=true;delete stage.dataset.stop
  }
  warming=''
  retire('pool');retire('roof')
 },low?3900:9500)
}
function retire(name){
 if(name===warming)return
 const m=models.get(name)
 if(!m||active===name)return
 models.delete(name)
 if(name==='yacht'){models.set(name,m);return}
 m.canvas.remove()
 m.view.dispose?.()
 m.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
}
function frame(t){
 job=0
 if(document.hidden)return
 const dialog=document.querySelector('dialog[open]')
 const still=paused||!!dialog
 const elapsed=t-lastTick
 const motion=Math.abs(scrollY-previousY)>1
 previousY=scrollY
 const dt=lastTick?Math.min(.09,(t-lastTick)*.001):.017
 lastTick=t
 if(!still)clock+=dt
 const w=innerWidth,h=innerHeight,edge=intro.getBoundingClientRect().bottom
 const place=road(edge,h),q=place.q
 tour=place.tour
 const end=$('useful').getBoundingClientRect().top<Math.max(h*.14,110)
 document.body.classList.toggle('contacting',end)
 document.body.classList.toggle('asking',end&&$('ask').getBoundingClientRect().top<h*.2)
 const step=scrollY-tuckY
 if(Math.abs(step)>6||!end){document.body.classList.toggle('tucked',end&&step>0);tuckY=scrollY}
 if(opening.hidden!==(edge<=0))opening.hidden=edge<=0
 releaseLaterChapters(q<.675)
 if(end)return
 const stops=sections.map(el=>el.getBoundingClientRect().top/h)
 const leg=1-stops[1]
 const fromBoat=-stops[0]
 const length=Math.max(.01,fromBoat+1-leg)
 const offset=inlet.getBoundingClientRect().top
 const u=clamp((fromBoat-.5)/Math.max(.01,length-1))
 const below=!inlet.hidden&&fromBoat>=.5&&leg<=.5
 const bay=leg<.5
 if(motion||held)idleAt=t+360
 const travelling=t<idleAt&&!still
 if(bay&&travelling){
  const target=low?34:20
  if(elapsed>0&&elapsed<500){
   slow=clamp(slow+(elapsed>target*1.38?.115:-.044))
   settle=clamp(settle+(motion||elapsed>target*1.05?-.12:.019))
  }
  if(t>resizeAt){
   const next=slow>.83?Math.max(.66,scale-.17):settle>.9?Math.min(1,scale+.17):scale
   if(next!==scale){scale=next;slow=settle=0;resizeAt=t+2200}
  }
 }else if(!travelling){
  // Settle at the true native target even after an expensive entry frame.
  slow=settle=0;scale=1
 }
 const dive=paused?+below:ease((Math.min(fromBoat,1-leg)-.37)/.127)
 const show=below?(paused?1:ease(Math.min(u,1-u)/.22)):0
 inlet.style.setProperty('--depth',show)
 inlet.style.setProperty('--pin',paused?'0px':(-offset*.88)+'px')
 if(inlet.inert!==(show<.15))inlet.inert=show<.15
 if($('follow').hidden!==!reef)$('follow').hidden=!reef
 if(!below&&subject)focusReef(0)
 if(!inlet.hidden&&((fromBoat>-.17&&leg<.93&&!navigator.connection?.saveData)||below))primeReef()
 if(reef&&(leg>1.24||q<.44)){reef.dispose();reef=null}

 stage.style.setProperty('--shade',below?.17:(paused?1:ease((q-.73)/.27)*(1-dive)))
 if(edge>0){
  warming=''
  if(q<.675)fly(q,w,h,paused,dt,place.s)
  else{opening.style.opacity=0;opening.inert=true}
  if(q<.675&&!still&&!noLand)schedule()
  if(land&&(place.s>.2||spelt>3)&&(!navigator.connection?.saveData||place.s>1.6))load('yacht')
  if(q<.675){sound.shift(q*.26);return}
 }
 const positions=stops
 let index=0
 positions.forEach((y,i)=>{if(y<.5)index=i})
 sound.shift(.11+.89*clamp((.42-positions[0])/3.6))
 sections.forEach((section,i)=>{
  const offset=positions[i]
  // Keep the whole caption on one baseline throughout the read window.
  const distance=Math.abs(offset)
  // Clear the caption before the waterline passes over the boat.
  const atWater=!inlet.hidden&&((i===0&&offset<0)||(i===1&&offset>0))
  const exit=atWater?ease((distance-.29)/.08):ease((distance-.35)/.125)
  section.style.setProperty('--float',(distance>.55?0:-offset*h+(paused?0:Math.sign(offset)*exit*12))+'px')
  const visible=paused?+(distance<(atWater ? .37 : .5)):1-exit
  section.style.setProperty('--show',visible)
  section.classList.toggle('offstage',visible<.06)
 })
 const name=sections[index].dataset.view
 const progress=paused?.5:clamp((index===0?.22:.5)-positions[index])
 if(stage.dataset.stop!==sections[index].id){
  if(diningView){
   diningView=false;models.get('pool')?.view.inspect(null)
   $('table').textContent='Dining view'
  }
  turn=tilt=0;walkTo=null
  if(index!==2)manualLight=false
  if(index!==3){overhead=false;$('up').textContent='Look up'}
  if(index!==1){reverse=false;$('stripe').textContent='View from inside'}
  stage.dataset.stop=sections[index].id
  stage.style.backgroundImage=index===0?'':'url(/showcase/stills/'+['','summer-pool','inside-wide',innerWidth<700?'terrace-night-tall':'terrace-night-wide'][index]+'.webp)'
 }
 if(name==='yacht'&&!models.has(name))load(name)
 if(active!==name){
  active=name;dirty=true;clearTimeout(retirement);retirement=setTimeout(()=>{
   for(const other of models.keys())retire(other)
  },low?3900:9500);stage.classList.remove('assembling')
  for(const id of Object.values(controls).flat())$(id).hidden=true

  if(name!=='yacht'&&!models.get(name))setTimeout(()=>{
   if(active===name&&!models.get(name)){
    if(name!=='pool'||!models.get('yacht'))for(const m of models.values())m?.canvas.classList.remove('live')
    if(!failed.has(name))stage.classList.add('assembling')
   }
  },420)
  load(name)
 }
 warming=''
 if(!paused&&!navigator.connection?.saveData){
  if(index===0&&u>.16)warming='pool'
  if(index===2&&positions[index]<-.12&&models.get('pool'))warming='roof'
  if(index===1&&positions[index]>.05)warming='yacht'
  if(warming)load(warming)
 }
 const model=models.get(name)
 if(!model){
  if(name==='yacht'&&below&&land){
   submerge(w,h,1,1,()=>sea.surface(sea.renderer,clock,1,(u-.5)*1.25,w/h))
   if(!still)schedule()
   return
  }
  if(name==='pool'&&models.get('yacht')&&lens.classList.contains('live')&&!failed.has(name)&&!paused){
   submerge(w,h,1,1,()=>sea.surface(sea.renderer,clock,1,0,w/h))
   if(!still)schedule()
  }
  if(name==='yacht'&&land&&!failed.has(name))fly(Math.min(q,.79),w,h,paused,dt,place.s)
  if(name==='yacht'&&!still&&land&&!failed.has(name))schedule()
  if(failed.has(name))stage.classList.remove('assembling')
  if(failed.has(name))for(const m of models.values())m?.canvas.classList.remove('live')
  return
 }
 stage.classList.remove('assembling')
 const {view,canvas}=model
 if(name==='pool'&&model.travelling!==travelling){
  model.travelling=travelling
  dirty=true
 }
 if(dirty){
  if(name!=='yacht')view.resize(w,h,travelling)
  dirty=false
 }
 if(name==='yacht'){
  if(below&&reef&&sea){
   try{submerge(w,h,1,Math.max(.85,scale),()=>reef.render(sea,clock,paused?.5:u,subject,still,paused?1:scale))}
   catch(e){console.warn('Reef unavailable',e);reefFailed=true;reef.dispose();reef=null;schedule()}
  }else{fitBay(w,h,Math.min(ease2,scale));pace(dt,still);view.draw(clock,paused?1:q,0,0,0,paused?0:Math.min(.5,fromBoat),turn,tilt,trim,0,1,1,1,0)}
 }
 else if(name==='roof')view.draw(progress,turn,tilt)
 else{
  // Cross the threshold between captions. Hold the lounge in view
  // while the swatches are available, with the same path in reverse.
  const crossing=ease((.76-positions[2])/.6)
  let step=reverse?1:paused?(index===1?.21:.661):.08+.32*clamp(.5-positions[1])+.144*crossing+.188*clamp(.5-positions[2])
  if(walkTo&&!paused){
   const a=ease((clock-walkTo.stamp)/2.8)
   step=walkTo.start+(step-walkTo.start)*a
   if(a===1)walkTo=null
  }
  // Keep upholstery above the caption on portrait phones. Ease out
  // the downward pitch as the visitor turns back towards the sea.
  const across=ease((step-.43)/.16)*(1-ease((step-.65)/.108))
  const framing=turn-(w>h?.37:.403)*across
  const glance=(w<h?.211:.048)*ease((step-.42)/.14)*(1-ease((step-.76)/.18))
  const elevation=tilt-glance*(.5+.5*Math.cos(turn))
  const state={step,x:Math.atan2(Math.sin(framing),Math.cos(framing))/Math.PI,y:elevation,dusk:+dusk,fabric}
  // Restoring a camera also invalidates baked shadows. Keep them between frames.
  const pose=JSON.stringify(state)
  if(model.dusk!==dusk){
   if(model.dusk==null||paused)view.restore(state)
   else{view.walk.restore(state);view.dusk()}
   model.dusk=dusk
  }
  else if(pose!==model.pose)view.walk.restore(state)
  model.pose=pose
  view.render(clock,Math.min(.12,(t-previous)*.001),paused||index!==1?0:ease((positions[1]-.13)/.37),paused||manualLight?0:ease((-positions[2]-.09)/.35))
 }
 if(!(below&&reef&&name==='yacht')){
  if(dive&&sea&&name==='yacht')submerge(w,h,dive,1,()=>sea.surface(sea.renderer,clock,dive,(u-.5)*1.25,w/h))
  else submerge(w,h,0)
  if(dive&&sea&&name==='pool'&&index<2)sea.surface(view.renderer,clock,dive,(u-.5)*1.25,w/h)
 }
 previous=t
 if(!canvas.classList.contains('live')){
  // A direct jump may never register the yacht in models.
  if(canvas!==lens)lens.classList.remove('live')
  for(const m of models.values())if(m&&m!==model)m.canvas.classList.remove('live')
  canvas.classList.add('live')
 }
 for(const id of controls[name])if($(id).hidden)$(id).hidden=false
 if(!still&&name!=='roof')schedule()
}
document.addEventListener('close',schedule,true)
addEventListener('scroll',schedule,{passive:true})
function layoutChanged(){size='';dirty=true;schedule()}
addEventListener('resize',layoutChanged)
window.visualViewport?.addEventListener('resize',layoutChanged)

schedule()

import('/shared/rendering/arrival.mjs?v=20').then(m=>m.prepareWalkthrough()).catch(()=>{})

// In the list, the picture of a tool follows the pointer.
for(const row of document.querySelectorAll('.tools a')){
 const picture=row.querySelector('img')
 if(!picture)continue
 row.addEventListener('pointermove',e=>{
  const w=picture.offsetWidth,h=picture.offsetHeight
  picture.style.setProperty('--x',Math.min(innerWidth-w-20,Math.max(20,e.clientX+28))+'px')
  // Above the row being read, or below it when there is no room, so the words stay clear.
  const line=row.getBoundingClientRect(),above=line.top-h-12
  picture.style.setProperty('--y',(above>90?above:line.bottom+12)+'px')
 },{passive:true})
}
