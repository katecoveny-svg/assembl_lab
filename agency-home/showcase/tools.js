import {contact} from './world/brief.js?v=agency7'
const $=id=>document.getElementById(id)
contact(()=>$('ask').scrollIntoView({block:'center'}))
const offer=$('offer')
$('services').onclick=()=>{offer.showModal();offer.scrollTop=0}
offer.querySelector('.close').onclick=()=>offer.close()
if(location.hash==='#what')$('services').click()
const sections=[...document.querySelectorAll('[data-view]')]
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const low=matchMedia('(pointer:coarse)').matches||innerWidth<780
const stage=$('stage'), models=new Map(),failed=new Set()
const clamp=x=>Math.max(0,Math.min(1,x))
let job=0,active='',previous=0,trim=0,reverse=false,dusk=false,angle=null,dirty=true
function schedule(){if(!job&&!document.hidden)job=requestAnimationFrame(frame)}
function button(id,fn){$(id).onclick=()=>{fn();schedule()}}
button('trim',()=>{
 trim=(trim+1)%3
 const paint=['Deep jade','Pacific pearl','Kauri bronze'][trim]
 $('trim').textContent='Hull · '+paint
 const url=new URL($('aboard').href)
 url.searchParams.set('hull',paint)
 $('aboard').href=url.href
})
button('stripe',()=>{
 reverse=!reverse
 $('stripe').textContent=reverse?'View from pool':'View from inside'
})
button('light',()=>{dusk=!dusk;$('light').textContent=dusk?'View by day':'View at dusk'})
button('tilt',()=>{angle=angle===0?78:0;$('tilt').textContent=angle?'Close blades':'Open blades'})
async function roof(canvas){
 const [T,{makeRoof}]=await Promise.all([import('three'),import('./canopy.mjs?v=1')])
 const renderer=new T.WebGLRenderer({canvas,antialias:true})
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,100)
 scene.background=new T.Color(0xe9dfcc)
 const config={width:4,depth:3,angle:60,finish:'Carbon',motor:true}
 const model=makeRoof(T,config)
 const floor=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({color:0xd6c5ae}))
 floor.rotation.x=-Math.PI/2;floor.position.y=-.13;floor.receiveShadow=true
 // One instanced board run sets the scale and catches the slat shadows.
 const boards=new T.InstancedMesh(new T.BoxGeometry(4.16,.12,.134),new T.MeshStandardMaterial({roughness:.71}),23)
 for(let i=0;i<23;i++){
  boards.setMatrixAt(i,new T.Matrix4().makeTranslation(0,-.06,(i-11)*.139))
  boards.setColorAt(i,new T.Color(0xc9a782).multiplyScalar(.92+.081*Math.cos(i*4.14)))
 }
 boards.receiveShadow=boards.castShadow=true
 scene.add(boards)
 const sun=new T.DirectionalLight(0xffefd6,3.6)
 sun.position.set(-3,8,-4);sun.castShadow=true
 sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.012
 scene.add(model,floor,sun,new T.HemisphereLight(0xe5efff,0xffdbac,1.8))
 return {resize(w,h){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(w,h,false)
  camera.aspect=w/h;camera.updateProjectionMatrix()
 },draw(p){
  const a=.95-p*.81,r=8.5/Math.min(1,camera.aspect*.98)
  camera.position.set(r*Math.sin(a),6+p*2,r*Math.cos(a))
  camera.lookAt(0,1.2,0)
  camera.setViewOffset(innerWidth,innerHeight,innerWidth>700?-innerWidth*.165:0,innerWidth>700?0:innerHeight*.143,innerWidth,innerHeight)
  model.userData.adjust({...config,angle:angle??(35+p*47)})
  renderer.render(scene,camera)
 }}
}
const controls={yacht:['trim'],pool:['stripe','light'],roof:['tilt']}
async function load(name){
 if(models.has(name)||failed.has(name))return
 models.set(name,null)
 const canvas=document.createElement('canvas')
 try{
  const view=name==='yacht'?(await import('./marine.js?v=1')).marine(canvas,low):name==='roof'?await roof(canvas):await (await import('./world/summer-pool.js?v=bay5')).createSummer({canvas,low,reduced})
  stage.append(canvas)
  models.set(name,{view,canvas})
  dirty=true;schedule()
 }catch(e){failed.add(name);console.warn('3D preview unavailable',name,e);schedule()}
}
// Project a ring of individually twisted sheets. A small canvas keeps the
// agency introduction independent of the WebGL contexts in the examples.
const intro=$('intro'),paper=$('fold'),ctx=paper.getContext('2d')
const {sin,cos,PI}=Math
let aim=0,turn=0
intro.addEventListener('pointermove',e=>{if(!reduced)aim=(e.clientX/innerWidth-.5)*.46})
function sculpture(t){
 const w=paper.clientWidth,h=paper.clientHeight,d=Math.min(2,devicePixelRatio)
 if(!w||!h||!ctx)return
 if(paper.width!==Math.round(w*d)||paper.height!==Math.round(h*d)){
  paper.width=Math.round(w*d);paper.height=Math.round(h*d)
 }
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
 ctx.translate(w/2,h*.5)
 const scale=Math.min(w,h)*.252
 ctx.scale(scale,scale)
 turn+=(aim-turn)*.05
 const phase=.41+turn+(reduced?0:.26*sin(t*.00038)+scrollY/innerHeight*.55)
 const sheets=[]
 for(let i=0;i<116;i++){
  const a=i/116*PI*2,twist=a*1.5+phase
  function point(u,v){
   const r=1.04+u*cos(twist)-v*sin(twist)
   const z=u*sin(twist)+v*cos(twist)
   const x=r*cos(a),y=r*sin(a)
   return [x*.94+y*.342,(y*.94-x*.342)*.76-z*.65,(y*.94-x*.342)*.65+z*.76]
  }
  const p=[point(-.69,-.36),point(.69,-.36),point(.69,.36),point(-.69,.36)]
  sheets.push({p,a,z:point(0,0)[2]})
 }
 sheets.sort((a,b)=>a.z-b.z)
 for(const {p,a} of sheets){
  const k=.5+.5*cos(a-2.6)
  const grad=ctx.createLinearGradient(...p[0].slice(0,2),...p[2].slice(0,2))
  grad.addColorStop(0,'#421811')
  grad.addColorStop(.48,'hsl(12 67% '+(25+k*19)+'%)')
  grad.addColorStop(1,'hsl(23 80% '+(47+k*29)+'%)')
  ctx.beginPath()
  for(const pt of p)ctx.lineTo(pt[0],pt[1])
  ctx.closePath()
  ctx.fillStyle=grad;ctx.fill()
  ctx.lineWidth=.009;ctx.strokeStyle='rgba(255,190,149,.78)';ctx.stroke()
 }
}

function frame(t){
 job=0
 if(document.hidden||$('ask').getBoundingClientRect().top<0)return
 const edge=intro.getBoundingClientRect().bottom
 document.body.classList.toggle('in-work',edge<80)
 if(edge>0){
  sculpture(t)
  if(!reduced&&!document.querySelector('dialog[open]'))schedule()
  if(edge>innerHeight*.92)return
 }
 const h=innerHeight,w=innerWidth
 const positions=sections.map(el=>el.getBoundingClientRect().top/h)
 let index=0
 positions.forEach((y,i)=>{if(y<.42)index=i})
 const name=sections[index].dataset.view
 const progress=reduced?.5:clamp((index===0?.22:.5)-positions[index])
 if(stage.dataset.stop!==sections[index].id){
  if(index!==1){reverse=false;$('stripe').textContent='View from inside'}
  stage.dataset.stop=sections[index].id
  stage.style.backgroundImage=index===0?'':'url(/showcase/stills/'+['','summer-pool','inside-wide','pavilion-dusk-wide'][index]+'.webp)'
 }
 if(active!==name){
  active=name;dirty=true;stage.classList.remove('assembling')
  for(const id of Object.values(controls).flat())$(id).hidden=true

  if(!models.get(name))setTimeout(()=>{
   if(active===name&&!models.get(name)){
    for(const m of models.values())m?.canvas.classList.remove('live')
    if(!failed.has(name))stage.classList.add('assembling')
   }
  },420)
  load(name)
 }
 if(!reduced&&!navigator.connection?.saveData&&positions[index]<-.06&&sections[index+1])load(sections[index+1].dataset.view)
 const model=models.get(name)
 if(!model){
  if(failed.has(name))stage.classList.remove('assembling')
  if(failed.has(name))for(const m of models.values())m?.canvas.classList.remove('live')
  return
 }
 stage.classList.remove('assembling')
 const {view,canvas}=model
 if(dirty){view.resize(w,h);dirty=false}
 if(name==='yacht')view.draw(clamp(progress*2),reduced?0:t*.001,trim)
 else if(name==='roof')view.draw(progress)
 else{
  const state={step:reverse?1:reduced?(index===1?.21:.73):.08+.32*clamp(.5-positions[1])+.39*clamp(.5-positions[2]),dusk:+dusk,fabric:0}
  // Restoring a camera also invalidates baked shadows. Keep them between frames.
  const pose=JSON.stringify(state)
  if(pose!==model.pose){view.restore(state);model.pose=pose}
  view.render(t*.001,Math.min(.12,(t-previous)*.001))
 }
 previous=t
 if(!canvas.classList.contains('live')){
  for(const m of models.values())if(m&&m!==model)m.canvas.classList.remove('live')
  canvas.classList.add('live')
 }
 for(const id of controls[name])$(id).hidden=false
 if(!reduced&&name!=='roof'&&!document.querySelector('dialog[open]'))schedule()
}
document.addEventListener('close',schedule,true)
addEventListener('scroll',schedule,{passive:true})
addEventListener('resize',()=>{dirty=true;schedule()})
document.addEventListener('visibilitychange',schedule)
schedule()
