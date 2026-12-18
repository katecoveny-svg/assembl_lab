import {contact} from './world/brief.js?v=agency6'
const $=id=>document.getElementById(id)
contact(()=>$('ask').scrollIntoView({block:'center'}))
if(location.hash==='#what')$('examples').click()
const sections=[...document.querySelectorAll('[data-view]')]
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const low=matchMedia('(pointer:coarse)').matches||innerWidth<780
const stage=$('stage'), models=new Map(),failed=new Set()
const clamp=x=>Math.max(0,Math.min(1,x))
let job=0,active='',previous=0,trim=0,stripe=0,dusk=false,angle=null,dirty=true
function schedule(){if(!job&&!document.hidden)job=requestAnimationFrame(frame)}
function button(id,fn){$(id).onclick=()=>{fn();schedule()}}
button('trim',()=>{trim=(trim+1)%3})
button('stripe',()=>{stripe=(stripe+1)%3})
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
const controls={launch:['trim'],pool:['stripe','light'],roof:['tilt']}
async function load(name){
 if(models.has(name)||failed.has(name))return
 models.set(name,null)
 const canvas=document.createElement('canvas')
 try{
  const view=name==='roof'?await roof(canvas):await (await import('./world/summer-'+name+'.js?v=bay5')).createSummer({canvas,low,reduced})
  stage.append(canvas)
  models.set(name,{view,canvas})
  dirty=true;schedule()
 }catch(e){failed.add(name);console.warn('3D preview unavailable',name,e);schedule()}
}
function frame(t){
 job=0
 if(document.hidden||$('ask').getBoundingClientRect().top<0)return
 const h=innerHeight,w=innerWidth
 const positions=sections.map(el=>el.getBoundingClientRect().top/h)
 let index=0
 positions.forEach((y,i)=>{if(y<.49)index=i})
 const name=sections[index].dataset.view
 const progress=reduced?.5:clamp((index===0?0:.5)-positions[index])
 if(stage.dataset.stop!==sections[index].id){
  stage.dataset.stop=sections[index].id
  stage.style.backgroundImage='url(/showcase/stills/'+['summer-launch','summer-pool','inside-wide','pavilion-dusk-wide'][index]+'.webp)'
 }
 if(active!==name){
  active=name;dirty=true
  for(const id of Object.values(controls).flat())$(id).hidden=true
  for(const m of models.values())m?.canvas.classList.remove('live')
  load(name)
 }
 if(!reduced&&!navigator.connection?.saveData&&positions[index]<-.12&&sections[index+1])load(sections[index+1].dataset.view)
 const model=models.get(name)
 if(!model)return
 const {view,canvas}=model
 if(dirty){view.resize(w,h);dirty=false}
 if(name==='roof')view.draw(progress)
 else{
  const state=name==='launch'?{x:-.24+progress*.98,y:.02,zoom:1-progress*.36,fabric:trim}:{step:reduced?(index===1?.21:.73):.08+.32*clamp(.5-positions[1])+.39*clamp(.5-positions[2]),dusk:+dusk,fabric:stripe}
  // Restoring a camera also invalidates baked shadows. Keep them between frames.
  const pose=JSON.stringify(state)
  if(pose!==model.pose){view.restore(state);model.pose=pose}
  view.render(t*.001,Math.min(.12,(t-previous)*.001))
 }
 previous=t
 canvas.classList.add('live')
 for(const id of controls[name])$(id).hidden=false
 if(!reduced&&name!=='roof'&&!document.querySelector('dialog[open]'))schedule()
}
document.addEventListener('close',schedule,true)
addEventListener('scroll',schedule,{passive:true})
addEventListener('resize',()=>{dirty=true;schedule()})
document.addEventListener('visibilitychange',schedule)
schedule()
