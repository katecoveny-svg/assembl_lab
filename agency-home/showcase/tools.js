import {createSound} from './sound.js?v=1'
import {contact} from './world/brief.js?v=agency7'
const $=id=>document.getElementById(id)
contact(()=>$('ask').scrollIntoView({block:'start'}))
const offer=$('offer')
$('services').onclick=()=>{offer.showModal();offer.scrollTop=0}
offer.querySelector('.close').onclick=()=>offer.close()
if(location.hash==='#what')$('services').click()
const sections=[...document.querySelectorAll('[data-view]')]
const settings=matchMedia('(prefers-reduced-motion: reduce)')
const low=matchMedia('(pointer:coarse)').matches||innerWidth<780
for(const el of sections){
 const heading=el.querySelector('h2')
 for(const node of [...heading.childNodes]){
  if(node.nodeType!==3)continue
  const span=document.createElement('span')
  span.textContent=node.textContent
  span.className='reveal'
  node.replaceWith(span)
 }
}
const stage=$('stage'), models=new Map(),failed=new Set()
const clamp=x=>Math.max(0,Math.min(1,x))
let retirement,job=0,active='',previous=0,trim=0,reverse=false,dusk=false,angle=null,dirty=true
function schedule(){if(!job&&!document.hidden)job=requestAnimationFrame(frame)}
function button(id,fn){$(id).onclick=()=>{fn();sound.touch(.55);schedule()}}
button('trim',()=>{
 trim=(trim+1)%3
 const paint=['Deep jade','Pacific pearl','Kauri bronze'][trim]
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
button('light',()=>{dusk=!dusk;$('light').textContent=dusk?'View by day':'View at dusk'})
button('tilt',()=>{angle=angle===0?78:0;$('tilt').textContent=angle?'Close blades':'Open blades'})
async function roof(canvas){
 const [T,{makeRoof},{Reflector}]=await Promise.all([import('three'),import('./canopy.mjs?v=1'),import('three/addons/objects/Reflector.js')])
 const renderer=new T.WebGLRenderer({canvas,antialias:true})
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,160)
 scene.background=new T.Color(0x281127)
 const config={width:4,depth:3,angle:60,finish:'Carbon',motor:true,light:true}
 const model=makeRoof(T,config)
 // A strip of high-dynamic-range softboxes, reflected in the satin finish.
 const data=new Uint16Array(128*64*4)
 for(let y=0;y<64;y++)for(let x=0;x<128;x++){
  const key=x>76&&x<91&&y>25&&y<53?5:x>8&&x<15&&y>20&&y<58?8:0
  const rim=x>39&&x<61&&y>35&&y<41?9:0
  const c=[.25+key+.46*rim,.14+.83*key+.66*rim,.28+.68*key+rim,1]
  for(let i=0;i<4;i++)data[(128*y+x)*4+i]=T.DataUtils.toHalfFloat(c[i])
 }
 const env=new T.DataTexture(data,128,64,T.RGBAFormat,T.HalfFloatType)
 env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true
 scene.environment=env
 const sun=new T.DirectionalLight(0xffc391,6)
 sun.position.set(-3.3,8,-2.3);sun.castShadow=true
 Object.assign(sun.shadow.camera,{top:4,bottom:-4,left:-4,right:4,far:18})
 sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.008;sun.shadow.bias=-.0001
 const edge=new T.DirectionalLight(0xa3cfff,3.5)
 edge.position.set(3,1,-3)
 const fill=new T.DirectionalLight(0xffecd7,1.8)
 fill.position.set(-.4,.8,3)
 scene.add(model,sun,edge,fill)
 // Luminous edge, soft pool of light on velvet and contact darkening at each foot.
 const surface=new T.MeshStandardMaterial({color:0x765461,roughness:.48,metalness:.28})
 surface.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 ground;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n ground=position.xy;')
  s.fragmentShader='varying vec2 ground;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   float r=length(ground),d=abs(r-2.84);
   float post=length(max(abs(abs(ground)-vec2(1.935,1.435))-.07,0.));
   vec3 velvet=vec3(.027,.006,.022)+vec3(.11,.014,.056)*exp(-.06*dot(ground-vec2(-1.,3.),ground-vec2(-1.,3.)));
   float mask=smoothstep(2.84,2.85,r);
   outgoingLight=mix(outgoingLight*(1.-.83*exp(-post*8.)),velvet,mask);
   vec3 lamp=mix(vec3(1.,.28,.16),vec3(1.,.66,.29),.5+.16*ground.x);
   outgoingLight+=lamp*(.19*exp(-d*5.)+.52*exp(-d*31.)+3.*(1.-smoothstep(.006,.012+fwidth(r),d)));
   #include <opaque_fragment>
  `)
 }
 const floor=new T.Mesh(new T.PlaneGeometry(240,240),surface)
 floor.rotation.x=-Math.PI/2;floor.receiveShadow=true
 const mirror=new Reflector(new T.CircleGeometry(2.81,128),{textureWidth:384,textureHeight:384,multisample:0,color:0x909090,clipBias:.002})
 mirror.rotation.x=-Math.PI/2;mirror.position.y=.002
 mirror.material.transparent=true;mirror.material.depthWrite=false
 mirror.material.fragmentShader=mirror.material.fragmentShader.replace('color ), 1.0','color ), .19').replace('vec4 base = texture2DProj( tDiffuse, vUv );',`
  vec2 p=vUv.xy/vUv.w;
  vec2 spread=vec2(.0018,.0038);
  vec4 base=(texture2D(tDiffuse,p)*2.+texture2D(tDiffuse,p+spread)+texture2D(tDiffuse,p-spread)
             +texture2D(tDiffuse,p+vec2(spread.x,-spread.y))+texture2D(tDiffuse,p+vec2(-spread.x,spread.y)))/6.;
 `)
 scene.add(floor,mirror)
 let blade=null, mobile=false
 return {resize(w,h){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt((low?950000:2000000)/(w*h))));renderer.setSize(w,h,false)
  mobile=w<701||w/h<1
  camera.setViewOffset(w,h,mobile?0:-w*.16,mobile?h*.153:h*.026,w,h)
 },draw(p,orbit,elevation){
  const a=1.03-p*1.09+orbit,r=Math.max(8.5,(mobile?9.8:16.0)/camera.aspect),e=.32+p*.42+elevation
  camera.position.set(r*Math.cos(e)*Math.sin(a),1.12+r*Math.sin(e),r*Math.cos(e)*Math.cos(a))
  camera.lookAt(0,1.12,0)
  const goal=angle??(30+p*52)
  if(angle===null||paused||blade===null||Math.abs(goal-blade)<.08)blade=goal
  else{blade+=(goal-blade)*.17;schedule()}
  model.userData.adjust({...config,angle:blade})
  renderer.render(scene,camera)
 },dispose(){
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

const controls={yacht:['trim'],pool:['stripe','light'],roof:['tilt']}
async function load(name){
 if(models.has(name)||failed.has(name))return
 if(noLand&&!lens.getContext('webgl2')){failed.add(name);return}
 models.set(name,null)
 const canvas=document.createElement('canvas')
 try{
  const view=name==='yacht'?(await import('./marine.js?v=2')).marine(canvas,low):name==='roof'?await roof(canvas):await (await import('./world/summer-pool.js?v=bay5')).createSummer({canvas,low,reduced:settings.matches})
  stage.append(canvas)
  models.set(name,{view,canvas})
  dirty=true;schedule()
 }catch(e){failed.add(name);console.warn('3D preview unavailable',name,e);schedule()}
}
const intro=$('intro'),opening=intro.querySelector('.opening'),lens=$('threshold')
const gate=$('gate'),motion=$('motion'),audio=$('audio'),sound=createSound()
let paused=settings.matches,on=false,clock=0,lastTick=0
let land=null,starting=false,noLand=false,size='',bright=0,lit=0,glow=0,target=0
let px=0,py=0,dx=0,dy=0,ripple=0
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
gate.onclick=()=>{
 bright=1-bright
 gate.setAttribute('aria-pressed',String(!!bright))
 gate.setAttribute('aria-label',bright?'Switch to night':'Switch to daylight')
 $('light-label').textContent=bright?'Night':'Daylight'
 opening.classList.toggle('sunny',!!bright)
 sound.touch(bright?.84:.24)
 land?.disturb(.5,.78,1.6)
 schedule()
}
gate.onpointerenter=()=>{target=1;schedule()}
gate.onpointerleave=()=>{target=0;schedule()}
function water(e,amount){
 if(!land||paused)return
 const u=e.clientX/innerWidth,v=e.clientY/innerHeight
 land.disturb(u,v,amount)
 if(amount>1)sound.touch(u)
}
lens.onpointerdown=e=>water(e,1.5)
opening.addEventListener('pointermove',e=>{
 if(paused)return
 dx=e.clientX/innerWidth-.5;dy=e.clientY/innerHeight-.5
 if(e.target===lens&&e.timeStamp-ripple>160&&dy>.08){water(e,.52);ripple=e.timeStamp}
},{passive:true})
opening.onpointerleave=()=>{dx=dy=target=0}
opening.onpointerup=e=>{if(e.pointerType==='touch')dx=dy=target=0}
opening.onpointercancel=()=>{dx=dy=target=0}
// Use native scrolling for wheel, touch, keyboard and deep links.
for(const link of document.querySelectorAll('.intro-foot a,.down')){
 link.onclick=e=>{
  if(paused||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
  e.preventDefault()
  document.querySelector(link.hash).scrollIntoView({behavior:'smooth'})
 }
}
async function init(){
 if(starting||land||noLand)return
 starting=true
 try{
  const {threshold}=await import('./threshold.js?v=1')
  land=threshold(lens,low);size=''
 }catch{fallback()}
 starting=false;schedule()
}
function fallback(){
 noLand=true;gate.hidden=lens.hidden=true
 land?.dispose();land=null
}
lens.onwebglcontextlost=e=>{e.preventDefault();fallback();schedule()}
lens.onwebglcontextrestored=()=>{noLand=lens.hidden=false;schedule()}
// The opening is its own depth pass. Cut it away along the projected
// circumference, revealing the live renderer underneath as the lens crosses.
function fly(q,w,h,still,dt){
 const p=still?0:q
 let circle
 if(!land)init()
 if(land){
  try{
   if(size!==w+'x'+h){land.resize(w,h);size=w+'x'+h}
   const k=still?1:1-Math.exp(-dt*6.8)
   px+=((still?0:dx)-px)*k;py+=((still?0:dy)-py)*k
   lit+=(bright-lit)*(still?1:1-Math.exp(-dt*3.6))
   if(Math.abs(bright-lit)<.002)lit=bright
   glow+=((still?0:target)-glow)*k
   const arrival=still?0:1-ease(clock/2.2)
   const drift=still?0:(.054*Math.sin(clock*.37)+arrival*.36)
   circle=land.draw(clock,p,px+drift,py-arrival*.74,lit,glow)
   gate.hidden=false
   if(q<.4){
    gate.style.setProperty('--x',circle.x*100+'%')
    gate.style.setProperty('--y',circle.y*100+'%')
    gate.style.setProperty('--span',circle.r*1.95+'px')
   }
  }catch(err){console.warn('Landscape unavailable',err);fallback()}
 }
 const fade=still?1-ease((q-.62)/.38):1-ease((q-.055)/.33)
 opening.style.setProperty('--opacity',fade)
 opening.style.setProperty('--slide',(-px*14-p*w*.11)+'px')
 opening.style.setProperty('--rise',(-py*16-p*h*.16)+'px')
 gate.style.opacity=fade
 const hidden=fade<.08
 if(opening.inert!==hidden)opening.inert=hidden
 if(!still&&circle&&p>.44){
  const {x,y,r}=circle,enter=ease((p-.44)/.15)
  const hole=r*.978
  const feather=Math.min(hole*.095,.034*h)
  opening.style.maskImage='radial-gradient(circle at '+x*100+'% '+y*100+'%,rgba(0,0,0,'+(1-enter)+') '+(hole-feather)+'px,black '+hole+'px)'
 }else opening.style.maskImage='none'
 opening.style.opacity=still||!circle?1-ease((q-.61)/.39):1-ease((p-.79)/.2)
}
// Horizontal motion belongs to the camera. Native vertical touch scroll and
// pinch zoom stay with the browser, including when a gesture starts on a model.
let held=null,turn=0,tilt=0,walkTo=null
function orient(x,y){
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

function retire(name){
 const m=models.get(name)
 if(!m||active===name)return
 models.delete(name);m.canvas.remove()
 m.view.dispose?.()
 m.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
}
function frame(t){
 job=0
 if(document.hidden)return
 const dialog=document.querySelector('dialog[open]')
 const still=paused||!!dialog
 const dt=lastTick?Math.min(.09,(t-lastTick)*.001):.017
 lastTick=t
 if(!still)clock+=dt
 const w=innerWidth,h=innerHeight,edge=intro.getBoundingClientRect().bottom
 const q=clamp(1-edge/intro.offsetHeight)
 const end=$('ask').getBoundingClientRect().top<Math.max(h*.14,110)
 document.body.classList.toggle('contacting',end)
 if(opening.hidden!==(edge<=0))opening.hidden=edge<=0
 if(end)return
 if(edge>0){
  if(q<.93)fly(q,w,h,paused,dt)
  else{opening.style.opacity=0;opening.inert=true}
  if(q<.93&&!still&&!noLand)schedule()
  if(q>.22&&!navigator.connection?.saveData)load('yacht')
  if(q<.42){sound.shift(q*.26);return}
 }
 const positions=sections.map(el=>el.getBoundingClientRect().top/h)
 let index=0
 positions.forEach((y,i)=>{if(y<.5)index=i})
 sound.shift(.11+.89*clamp((.42-positions[0])/3.6))
 sections.forEach((section,i)=>{
  const offset=positions[i]
  section.style.setProperty('--line',paused?'0%':clamp((offset-.06)*2.45)*105+'%')
  section.style.setProperty('--float',paused?'0px':(-offset*h*.19)+'px')
  section.style.setProperty('--show',paused?1:clamp(1.44-Math.abs(offset)*2.65))
 })
 const name=sections[index].dataset.view
 const progress=paused?.5:clamp((index===0?.22:.5)-positions[index])
 if(stage.dataset.stop!==sections[index].id){
  turn=tilt=0;walkTo=null
  if(index!==1){reverse=false;$('stripe').textContent='View from inside'}
  stage.dataset.stop=sections[index].id
  stage.style.backgroundImage=index===0?'':index===3&&!noLand?'radial-gradient(#654a4e,#240b21)':'url(/showcase/stills/'+['','summer-pool','inside-wide','pavilion-dusk-wide'][index]+'.webp)'
 }
 if(active!==name){
  active=name;dirty=true;clearTimeout(retirement);retirement=setTimeout(()=>{
   for(const other of models.keys())retire(other)
  },low?3900:9500);stage.classList.remove('assembling')
  for(const id of Object.values(controls).flat())$(id).hidden=true

  if(!models.get(name))setTimeout(()=>{
   if(active===name&&!models.get(name)){
    for(const m of models.values())m?.canvas.classList.remove('live')
    if(!failed.has(name))stage.classList.add('assembling')
   }
  },420)
  load(name)
 }
 if(!paused&&!navigator.connection?.saveData&&positions[index]<-.06&&sections[index+1])load(sections[index+1].dataset.view)
 const model=models.get(name)
 if(!model){
  if(failed.has(name))stage.classList.remove('assembling')
  if(failed.has(name))for(const m of models.values())m?.canvas.classList.remove('live')
  return
 }
 stage.classList.remove('assembling')
 const {view,canvas}=model
 if(dirty){view.resize(w,h);dirty=false}
 if(name==='yacht'){
  // During the fly-through, leave GPU headroom for the second camera.
  if(q>.8||!model.drawn||t-model.drawn>78){
   view.draw(clamp(progress*2),clock,trim,turn,tilt)
   model.drawn=t
  }
 }
 else if(name==='roof')view.draw(progress,turn,tilt)
 else{
  let step=reverse?1:paused?(index===1?.21:.73):.08+.32*clamp(.5-positions[1])+.39*clamp(.5-positions[2])
  if(walkTo&&!paused){
   const a=ease((clock-walkTo.stamp)/2.8)
   step=walkTo.start+(step-walkTo.start)*a
   if(a===1)walkTo=null
  }
  const state={step,x:Math.atan2(Math.sin(turn),Math.cos(turn))/Math.PI,y:tilt,dusk:+dusk,fabric:0}
  // Restoring a camera also invalidates baked shadows. Keep them between frames.
  const pose=JSON.stringify(state)
  if(model.dusk!==dusk){view.restore(state);model.dusk=dusk}
  else if(pose!==model.pose)view.walk.restore(state)
  model.pose=pose
  view.render(clock,Math.min(.12,(t-previous)*.001))
 }
 previous=t
 if(!canvas.classList.contains('live')){
  for(const m of models.values())if(m&&m!==model)m.canvas.classList.remove('live')
  canvas.classList.add('live')
 }
 for(const id of controls[name])$(id).hidden=false
 if(!still&&name!=='roof')schedule()
}
document.addEventListener('close',schedule,true)
addEventListener('scroll',schedule,{passive:true})
addEventListener('resize',()=>{dirty=true;schedule()})

schedule()
