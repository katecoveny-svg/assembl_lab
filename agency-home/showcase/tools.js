import {contact} from './world/brief.js?v=agency7'
const $=id=>document.getElementById(id)
contact(()=>$('ask').scrollIntoView({block:'center'}))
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
  const view=name==='yacht'?(await import('./marine.js?v=1')).marine(canvas,low):name==='roof'?await roof(canvas):await (await import('./world/summer-pool.js?v=bay5')).createSummer({canvas,low,reduced:settings.matches})
  stage.append(canvas)
  models.set(name,{view,canvas})
  dirty=true;schedule()
 }catch(e){failed.add(name);console.warn('3D preview unavailable',name,e);schedule()}
}
const intro=$('intro'),lens=$('study'),motion=$('motion')
let drawStudy,paused=settings.matches,started=0,hover=0,target=0,px=0,py=0,dx=0,dy=0
function preference(value){
 paused=value
 motion.textContent=paused?'Play motion':'Pause motion'
 document.body.classList.toggle('still',paused)
 schedule()
}
motion.onclick=()=>{
 const edge=intro.getBoundingClientRect().bottom
 preference(!paused)
 if(edge<=innerHeight)scrollBy(0,intro.getBoundingClientRect().bottom-edge)
 else if(paused)scrollTo(0,0)
}
settings.addEventListener('change',e=>preference(e.matches))
preference(paused)
lens.addEventListener('pointermove',e=>{
 const b=lens.getBoundingClientRect()
 dx=(e.clientX-b.left)/b.width-.5;dy=(e.clientY-b.top)/b.height-.5
 target=1;schedule()
})
lens.addEventListener('pointerleave',()=>{dx=dy=target=0;schedule()})
lens.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){dx=e.clientX/innerWidth-.5;target=1;schedule()}})
lens.addEventListener('pointerup',e=>{if(e.pointerType==='touch'){dx=dy=target=0;schedule()}})
const ease=q=>1-(1-clamp(q))**3
// The same pieces supply the GPU drawing, the shaded model and the
// projected linework for browsers without WebGL.
async function makeStudy(){
 const T=await import('three')
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-9,9,9,-9,.1,150)
 const ink=0x240b21,rose=0x916a70,paper=0xfffdfb,mute=0x654a4e
 const layers=Array.from({length:4},()=>new T.Group())
 scene.add(...layers)
 const cube=new T.BoxGeometry(),edge=new T.EdgesGeometry(cube)
 const outline=new T.LineBasicMaterial({color:ink,transparent:true,opacity:.76})
 const materials=new Map(),parts=[]
 let group
 function box(x,y,z,w,h,d,color=paper,lines=true){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.72,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}))
  const m=new T.Mesh(cube,materials.get(color))
  m.position.set(x,y,z);m.scale.set(w,h,d)
  m.castShadow=m.receiveShadow=true
  if(lines)m.add(new T.LineSegments(edge,outline))
  group.add(m);parts.push(m);return m
 }
 function seat(x,y,z,width){
  box(x,y+.19,z,width-.12,.3,.77,mute)
  box(x,y+.41,z,width,.19,.87)
  box(x,y+.7,z-.4,width,.56,.15)
  for(const side of [-1,1])box(x+side*(width-.11)/2,y+.53,z,.11,.34,.82,rose)
 }
 function balustrade(x,z,w){
  box(x,1.1,z,w,.042,.055,ink,false)
  const n=Math.floor(w/.31)
  for(let i=0;i<=n;i++)box(x+w*(i/n-.5),.56,z,.022,1.08,.022,mute,false)
 }
 // Three open floors, a projecting sun deck and a roof lantern.
 for(let j=0;j<3;j++){
  group=layers[j]
  const x=[0,-.73,.23][j],w=[10.9,10.1,8.65][j],z=[.19,-.4,-1][j]
  box(x,-.17,z,w,.34,7.25)
  box(x,-.37,z,w-.23,.065,7.02,ink)
  box(x,1.41,z-3.35,w-.58,2.82,.16)
  box(x-w/2+.3,1.41,z-.54,.16,2.82,5.76)
  box(x-1.89,1.41,z-1.66,.15,2.82,3.35,rose)
  for(const a of [-1,1])for(const b of [-1,1])box(a*3.7,1.41,b*2-.54,.115,2.82,.115,ink,false)
  for(let i=0;i<=10;i++)box(x+(i/10-.5)*(w-.7),1.41,z+2.31,.045,2.82,.068,mute,false)
  box(x,.04,z+2.31,w-.6,.08,.08,ink)
  for(let i=0;i<19;i++)box(x-w/2+.35+i*.122,1.41,z+2.39,.052,2.82,.23,rose)
  for(let i=0;i<9;i++)box(x+w/2-.34,1.41,z-3.12+i*.36,.18,2.82,.062,rose)
  for(let i=0;i<6;i++)box(x-.05,.35+i*.38,z-3.05,3.28,.06,.46,rose)
  for(let i=0;i<4;i++)box(x-1.66+i*1.08,1.36,z-3.05,.045,2.56,.46,mute)
  if(j===1){
   box(1.51,.79,.1,3.68,.099,1.27)
   for(const a of [-1,1]){
    box(1.51+a*1.31,.39,.1,.12,.78,1,mute)
    for(let i=0;i<4;i++)seat(.17+i*.89,0,.1+a*.97,.55)
   }
  }else{
   seat(.55,0,z-.65,3.26);seat(3.08,0,z+.15,.95)
   box(.46,.36,z+.72,2.25,.1,.86);box(.46,.15,z+.72,1.38,.3,.52,mute)
   box(.05,.45,z+.66,.56,.08,.38,rose)
  }
  balustrade(x,z+3.49,w-.2)
  for(let i=0;i<15;i++)box(x-w/2+.98,.095+i*.184,z+1.99-i*.272,1.43,.115,.29)
 }
 group=layers[3]
 box(.25,.09,-1,9.5,.32,7.65)
 box(.25,.29,-1,9.34,.08,7.46,rose)
 box(-1.35,.65,-1.36,3.89,.66,3.01)
 for(let i=0;i<13;i++)box(-3.16+i*.3,1,-1.36,.085,.17,3.1,mute)
 for(let i=0;i<19;i++)box(2.35,.47,-3.57+i*.278,2.26,.23,.065,rose)
 const grid=new T.GridHelper(44,44,rose,rose)
 grid.position.y=-.53;grid.material.transparent=true;grid.material.opacity=.3;scene.add(grid)
 const sun=new T.DirectionalLight(0xfffdfb,2.15)
 sun.position.set(7,17,9);sun.castShadow=true
 sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.1,far:48})
 sun.shadow.bias=-.0004;sun.shadow.normalBias=.016
 scene.add(sun,new T.HemisphereLight(0xfffdfb,0x916a70,1.49))
 const gl=lens.getContext('webgl2',{antialias:true,alpha:true})
 const renderer=gl&&new T.WebGLRenderer({context:gl,canvas:lens,antialias:true,alpha:true})
 if(renderer){
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  // A floor moves as one rigid unit, including a single set of drafted edges.
  for(const layer of layers){
   const all=layer.children.slice(),segments=[],pt=new T.Vector3()
   for(const part of all){
    part.updateMatrix()
    if(!part.children.length)continue
    const src=edge.attributes.position
    for(let i=0;i<src.count;i++){
     pt.fromBufferAttribute(src,i).applyMatrix4(part.matrix)
     segments.push(pt.x,pt.y,pt.z)
    }
   }
   layer.clear()
   for(const mat of materials.values()){
    const rows=all.filter(m=>m.material===mat)
    if(!rows.length)continue
    const mesh=new T.InstancedMesh(cube,mat,rows.length)
    rows.forEach((m,i)=>mesh.setMatrixAt(i,m.matrix))
    mesh.castShadow=mesh.receiveShadow=true
    layer.add(mesh)
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(segments,3))
   layer.add(new T.LineSegments(geo,outline))
  }
  parts.length=0
 }
 const pen=!renderer&&lens.getContext('2d')
 let W,H

 started=performance.now()
 return (t,q)=>{
  const w=lens.clientWidth,h=lens.clientHeight
  if(!w||!h)return
  if(w!==W||h!==H){
   W=w;H=h
   if(renderer){renderer.setPixelRatio(Math.min(1.7,devicePixelRatio));renderer.setSize(w,h,false)}
   else{lens.width=2*w;lens.height=2*h}
  }
  const moving=paused?0:q
  const rise=paused?0:Math.sin(q*Math.PI)
  const a=.62-.85*moving+px*.59,el=.42+moving*.27+py*.32
  const size=Math.max(w>h*.8?9.45:8.7,7.32*h/w)*(1+rise*.22)/(1+.055*hover+.075*moving)
  cam.top=size;cam.bottom=-size;cam.right=size*w/h;cam.left=-cam.right
  cam.position.set(40*Math.sin(a),4.4+40*Math.tan(el),40*Math.cos(a))
  cam.lookAt(0,4.4,0);cam.updateProjectionMatrix()
  layers.forEach((l,i)=>{
   const entry=paused?0:1-ease((t-started-175*i)/1450)
   l.position.set(entry*[-12,8,-5,4][i],i*3.26+(i-1.5)*rise*1.67+entry*(i-1)*5,entry*4)
  })
  const fill=paused?1:clamp(q*3+hover*.78+.095)
  outline.opacity=.81-.51*fill
  for(const [color,m] of materials)m.color.setHex(0xdfd3d5).lerp(new T.Color(color),color===ink||color===mute?1:fill)
  if(renderer){sun.shadow.intensity=fill;renderer.render(scene,cam)}
  else if(pen){
   scene.updateMatrixWorld();cam.updateMatrixWorld()
   const v=new T.Vector3()
   pen.setTransform(2,0,0,2,0,0);pen.clearRect(0,0,w,h);pen.strokeStyle='#240b21';pen.lineWidth=.75
   for(const p of parts){
    const arr=edge.attributes.position
    pen.beginPath()
    for(let k=0;k<arr.count;k++){
     v.fromBufferAttribute(arr,k).applyMatrix4(p.matrixWorld).project(cam)
     pen[k%2?'lineTo':'moveTo']((1+v.x)*w/2,(1-v.y)*h/2)
    }
    pen.stroke()
   }
  }
 }
}
makeStudy().then(fn=>{drawStudy=fn;schedule()}).catch(()=>{lens.hidden=true})
function frame(t){
 job=0
 if(document.hidden)return
 if($('ask').getBoundingClientRect().top<0){document.body.classList.add('in-work');return}
 const edge=intro.getBoundingClientRect().bottom
 const q=clamp(1-(edge-innerHeight)/Math.max(1,intro.offsetHeight-innerHeight))
 document.body.classList.toggle('in-work',edge<80)
 const still=paused||document.querySelector('dialog[open]')
 if(edge>0){
  px=still?0:px+(dx-px)*.105;py=still?0:py+(dy-py)*.105;hover=still?0:hover+(target-hover)*.08
  if(drawStudy)drawStudy(t,paused?0:q)
  intro.style.setProperty('--shift',paused?'0px':(-q*(innerWidth>990?54:12)+py*15)+'px')
  intro.style.setProperty('--recede',paused?1:1-q*.065)
  if(!still&&(t-started<2100||Math.abs(hover-target)+Math.abs(dx-px)+Math.abs(dy-py)>.001))schedule()
  if(q>.48&&!paused&&!navigator.connection?.saveData)load('yacht')
  if(edge>=innerHeight-1)return
 }
 const h=innerHeight,w=innerWidth
 const positions=sections.map(el=>el.getBoundingClientRect().top/h)
 let index=0
 positions.forEach((y,i)=>{if(y<.42)index=i})
 sections.forEach((section,i)=>{
  const offset=positions[i]
  section.style.setProperty('--line',paused?'0%':clamp((offset-.07)*2)*105+'%')
  section.style.setProperty('--float',paused?'0px':(-offset*innerHeight*.18)+'px')
  section.style.setProperty('--show',paused?1:clamp(1.52-Math.abs(offset)*2.45))
 })
 const name=sections[index].dataset.view
 const progress=paused?.5:clamp((index===0?.22:.5)-positions[index])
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
 if(name==='yacht')view.draw(clamp(progress*2),paused?0:t*.001,trim)
 else if(name==='roof')view.draw(progress)
 else{
  const state={step:reverse?1:paused?(index===1?.21:.73):.08+.32*clamp(.5-positions[1])+.39*clamp(.5-positions[2]),dusk:+dusk,fabric:0}
  // Restoring a camera also invalidates baked shadows. Keep them between frames.
  const pose=JSON.stringify(state)
  if(pose!==model.pose){view.restore(state);model.pose=pose}
  view.render(paused?0:t*.001,Math.min(.12,(t-previous)*.001))
 }
 previous=t
 if(!canvas.classList.contains('live')){
  for(const m of models.values())if(m&&m!==model)m.canvas.classList.remove('live')
  canvas.classList.add('live')
 }
 for(const id of controls[name])$(id).hidden=false
 if(!paused&&name!=='roof'&&!document.querySelector('dialog[open]'))schedule()
}
document.addEventListener('close',schedule,true)
addEventListener('scroll',schedule,{passive:true})
addEventListener('resize',()=>{dirty=true;schedule()})
document.addEventListener('visibilitychange',schedule)
schedule()
