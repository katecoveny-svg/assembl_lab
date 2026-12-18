import * as T from 'three'
import {daylight} from './daylight.mjs?v=sun3'
import {environment} from './engine.mjs?v=sun3'
import {layout} from './plan.mjs'
import {site} from './site.mjs?v=winter1'
import {planting} from './planting.mjs?v=sun3'
import {pool} from './pool.mjs?v=sun3'
import {deck} from './deck.mjs?v=sun3'
import {pavilion} from './pavilion.mjs?v=sun3'
import {furniture} from './furniture.mjs?v=sun3'

const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x))
const V=(...a)=>new T.Vector3(...a)
const section=[
 ['site',site,0,0],['deck',deck,0,.25],['pool',pool,.08,.71],
 ['pavilion',pavilion,.22,.72],['furniture',furniture,.59,.87],['planting',planting,.64,1]
]
function retire(parts){
 const trash=new Set()
 for(const {root,work} of parts){
  root.removeFromParent()
  work.dispose?.()
  root.traverse(obj=>{
   if(obj.geometry)trash.add(obj.geometry)
   for(const m of [obj.material].flat())if(m)trash.add(m)
   if(obj.isInstancedMesh||obj.isLight)trash.add(obj)
  })
 }
 for(const obj of trash)obj.dispose?.()
}
function louvres({T,plan,group,layout},makeRoof){
 const {x,z}=layout.pavilion
 const roof=makeRoof(T,plan.louvre)
 group.position.set(x,0,z)
 group.add(roof)
 return {
  adjust(){roof.userData.adjust(plan.louvre)},
  update(t,n){group.scale.y=Math.max(.001,T.MathUtils.smoothstep(n,0,1))}
 }
}
export function world(canvas,events,makeRoof){
 const engine=environment(canvas)
 const {scene,camera,renderer,shadow,low,reduced}=engine
 const shade=daylight(engine)
 const graphics=renderer.getContext()
 const hint=graphics.getExtension('WEBGL_debug_renderer_info')
 const soft=hint&&/swiftshader|llvmpipe|software/i.test(graphics.getParameter(hint.UNMASKED_RENDERER_WEBGL))
 let parts=[],plan,box,water,building=false,t=0,last=0,anim=0,progress=1,mood=0,dusk=0,sunHeight=58
 let ticket=0,pause=false,raf=0,request=true,away=false,freeze=0
 let w=0,h=0,frameBudget=0,scale=1,submitted=0
 const focus=V(),nextFocus=V(),offset=V(),ray=new T.Raycaster(),mouse=new T.Vector2()
 const eye=new T.Spherical(),goal=new T.Spherical()
 let motion=false,view='Site',resetCamera=true
 function redraw(){request=true;if(!raf&&!document.hidden&&!away)raf=requestAnimationFrame(frame)}
 function resize(){
  w=canvas.clientWidth;h=canvas.clientHeight
  if(!w||!h)return
  const limit=soft?870000:low?1240000:2380000
  const ratio=Math.min(devicePixelRatio||1,low?1.8:1.65,Math.sqrt(limit/(w*h)))
  engine.resize(w,h,Math.max(.48,ratio*scale))
  if(view&&plan)goto(view,true)
  water?.invalidate?.();redraw()
 }
 function goto(name,snap=false){
  if(!plan)return
  const {deck:d,pool:p,pavilion:r}=box
  const x=(d.x0+d.x1)*.5,z=(d.z0+d.z1)*.5
  const mobile=w/h<.88
  const width=d.x1-d.x0,depth=d.z1-d.z0
  const size=Math.max(width/10.5,depth/11.87,.71)
  const delta=mobile?clamp(.94*h/w,1,2.12):Math.max(.9,1.48*h/w)
  let from,target
  if(name==='Pool'&&p){
    target=V(p.x-.5,.46,p.z-.85)
    from=V(p.x1+.96,1.22,p.z1+.8)
  }else if(name==='Louvres'&&plan.louvre){
    const {width,depth}=plan.louvre
    // Keep the opening visible above the front beam, even in landscape.
    const range=Math.max(6.4,1.48*(width+.36*depth)*h/w)+depth*.4
    target=V(r.x,1.25,r.z)
    from=target.clone().add(V(.36,mobile?.24:.34,.88).multiplyScalar(range))
  }else if(name==='Pavilion'&&r){
    from=V(r.x+Math.min(1.9,plan.pavilion.width*.28),1.55,r.z1+(mobile?1.8:.73))
    target=V(r.x-.37,1.25,r.z-.5)
  }else if(name==='Garden'&&plan.garden.count){
    from=V(d.x0+3.25,1.43,d.z1-.65)
    target=V(d.x0-1.7,1.8,z+.45)
  }else if(name==='Plan'){
    const radius=1.37*Math.max(depth+2.8,(width+2.4)*h/w)
    from=V(x,radius,z+.04);target=V(x,0,z)
  }else{
    name='Site'
    const radius=size*delta
    target=V(x, mobile?-.56:.67,z)
    from=target.clone().add(V(6.9,4.12,11.05).multiplyScalar(radius))
  }
  view=name;events.view(name)
  nextFocus.copy(target)
  goal.setFromVector3(from.sub(target)).makeSafe()
  goal.theta=eye.theta+Math.atan2(Math.sin(goal.theta-eye.theta),Math.cos(goal.theta-eye.theta))
  if(snap||resetCamera||reduced){focus.copy(nextFocus);eye.copy(goal);resetCamera=false}
  motion=true;redraw()
 }
 function moveCamera(dt){
  if(motion){
   const f=reduced?1:1-Math.exp(-dt*(pointers.size?24:7))
   focus.lerp(nextFocus,f)
   for(const k of ['phi','theta','radius'])eye[k]+=(goal[k]-eye[k])*f
   motion=focus.distanceToSquared(nextFocus)>.000002||Math.abs(goal.theta-eye.theta)+Math.abs(goal.phi-eye.phi)+Math.abs(goal.radius-eye.radius)>.0005
   if(!motion){focus.copy(nextFocus);eye.copy(goal)}
  }
  camera.position.copy(focus).add(offset.setFromSpherical(eye))
  camera.position.y=Math.max(.32,camera.position.y)
  camera.lookAt(focus);camera.updateMatrixWorld()
 }
 function manual(){
  if(view){view='';events.view('')}
  motion=true;redraw()
 }
 function pan(dx,dy){
  const a=goal.theta,q=Math.min(22,goal.radius)
  nextFocus.x=clamp(nextFocus.x+(-dx*Math.cos(a)+dy*Math.sin(a))*q,-8,8)
  nextFocus.z=clamp(nextFocus.z+(dx*Math.sin(a)+dy*Math.cos(a))*q,-9,9)
  manual()
 }
 function orbit(x,y){
  goal.theta-=x*4.4
  goal.phi=clamp(goal.phi-y*2.5,.01,Math.PI/2+.12)
  manual()
 }
 function zoom(ratio){
  goal.radius=clamp(goal.radius*ratio,.55,Math.max(42,27*h/w))
  manual()
 }
 const pointers=new Map()
 let gesture=null,span=0
 const centre=()=>{
  const [a,b]=[...pointers.values()]
  if(!b)return [a.x,a.y,0]
  return [(a.x+b.x)*.5,(a.y+b.y)*.5,Math.hypot(b.x-a.x,b.y-a.y)]
 }
 canvas.addEventListener('pointerdown',e=>{
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  const [x,y,u]=centre();span=u
  gesture={x,y,d:pointers.size>1?12:0,pan:e.button===2||e.shiftKey}
  canvas.classList.add('drag')
 })
 canvas.addEventListener('pointermove',e=>{
  if(!gesture||!pointers.has(e.pointerId))return
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  const [x,y,u]=centre(),dx=x-gesture.x,dy=y-gesture.y
  gesture.x=x;gesture.y=y;gesture.d+=Math.abs(dx)+Math.abs(dy)
  if(gesture.d<3)return
  if(span&&u)zoom(span/u)
  if(u||gesture.pan)pan(dx/h,dy/h)
  else orbit(dx/Math.max(w,h*.8),dy/h)
  span=u
 })
 function end(e){
  if(!pointers.has(e.pointerId))return
  if(e.type==='pointerup'&&gesture?.d<5&&water?.surface?.visible){
   const rect=canvas.getBoundingClientRect()
   mouse.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height)
   ray.setFromCamera(mouse,camera)
   const hit=ray.intersectObject(water.surface,false)[0]
   if(hit){water.ripple(hit.point);freeze=t+1.7;redraw()}
  }
  pointers.delete(e.pointerId)
  if(pointers.size){
   const [x,y,u]=centre();span=u;gesture={x,y,d:10}
  }else{canvas.classList.remove('drag');gesture=null}
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,end)
 canvas.addEventListener('contextmenu',e=>e.preventDefault())
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?16:1)*.0011,-.26,.26)))},{passive:false})
 canvas.addEventListener('keydown',e=>{
  const map={ArrowLeft:()=>orbit(.05,0),ArrowRight:()=>orbit(-.05,0),ArrowUp:()=>orbit(0,.05),ArrowDown:()=>orbit(0,-.05),
   a:()=>pan(.05,0),d:()=>pan(-.05,0),w:()=>pan(0,-.05),s:()=>pan(0,.05),'+':()=>zoom(.86),'=':()=>zoom(.86),'-':()=>zoom(1.16),Home:()=>goto('Site')}
  if(!e.ctrlKey&&!e.metaKey&&Object.hasOwn(map,e.key)){e.preventDefault();map[e.key]()}
 })
 function setProgress(n){
  progress=clamp(n)
  events.stage(progress)
  shadow();water?.invalidate?.();redraw()
 }
 function replay(){
  goto(plan.louvre?'Louvres':'Site')
  last=0;building=true;anim=0;setProgress(0)
 }
 async function build(newPlan,animate=true,keep=false){
  const stamp=++ticket
  const bounds=layout(newPlan),batch=[]
  // Reuse finished meshes and GPU resources whose inputs did not change.
  // A cancelled build only owns the new pieces it created.
  const fresh=[]
  const deps={
   site:[bounds.deck,bounds.pool],deck:[bounds,newPlan.paving,newPlan.pavilion?.seats],
   pool:newPlan.pool,pavilion:newPlan.louvre||newPlan.pavilion,
   furniture:[bounds.pavilion,newPlan.pavilion?.seats],planting:[bounds.deck,newPlan.garden]
  }
  try{
   for(const [key,builder,start,end] of section){
    if(stamp!==ticket){retire(fresh);return}
    if((key==='pool'&&!newPlan.pool)||(['pavilion','furniture'].includes(key)&&!newPlan.pavilion)||(key==='planting'&&!newPlan.garden.count))continue
    if(key==='furniture'&&!newPlan.pavilion.seats)continue
    const signature=JSON.stringify(deps[key])
    const cached=parts.find(part=>part.key===key&&part.signature===signature)
    if(cached){batch.push(cached);continue}
    const root=new T.Group();root.name=key
    const part={key,signature,root,work:{},start,end}
    fresh.push(part);batch.push(part)
    // The deck's baked map models a kitchen and rear wall. A freestanding
    // frame instead receives its own contact shade and direct blade shadows.
    const layout=newPlan.louvre&&key==='deck'?{...bounds,pavilion:null}:bounds
    const ctx={...engine,group:root,plan:newPlan,layout}
    part.work=newPlan.louvre&&key==='pavilion'?louvres(ctx,makeRoof):builder(ctx)
    if(key==='site'||key==='pavilion')await new Promise(resolve=>setTimeout(resolve,0))
   }
   await Promise.race([engine.ready(),new Promise(r=>setTimeout(r,3200))])
   if(stamp!==ticket){retire(fresh);return}
  }catch(e){retire(fresh);throw e}
  retire(parts.filter(old=>!batch.includes(old)));parts=batch
  plan=newPlan;box=bounds;water=parts.find(piece=>piece.key==='pool')?.work
  for(const part of fresh)scene.add(part.root)
  // Rebuild the local lighting only for changed geometry. Sample with
  // assembled transforms, then let the next frame restore the build state.
  if(bounds.pavilion&&fresh.some(o=>['pavilion','furniture','deck'].includes(o.key))){
   const solids=batch.filter(p=>p.key==='pavilion'||p.key==='furniture')
   for(const p of solids)p.work.update(t,1,mood,1)
   shade.bake(solids.map(p=>p.root),[batch.find(p=>p.key==='deck').root],bounds.pavilion)
  }
  if(!keep||view)goto(keep?view:plan.louvre?'Louvres':'Site',!keep&&resetCamera)
  if(animate&&!reduced)replay()
  else{building=false;setProgress(1)}
  events.ready(newPlan)
 }
 function sunAngle(){
  const angle=T.MathUtils.degToRad((plan.louvre?.sun??sunHeight)*(1-mood)+5*mood)
  const r=32*Math.cos(angle)
  if(plan.louvre)engine.sun.position.set(-.6*r,32*Math.sin(angle),-.8*r)
  else{
   // Keep the bearing and light distance fixed as the shadow length changes.
   const scale=r/Math.hypot(26,12)
   engine.sun.position.set(-26*scale,32*Math.sin(angle),12*scale)
  }
 }
 function frame(now){
  raf=0
  if(!plan||document.hidden||away)return
  const live=!pause&&!reduced
  const playing=live||building||motion||t<freeze
  if(!request&&!playing&&!engine.dirty()&&Math.abs(mood-dusk)<.0001){
   // Texture callbacks can arrive after the first still frame.
   if(performance.now()-submitted<6500)raf=requestAnimationFrame(frame)
   return
  }
  if(!request&&last&&now-last<(low?30:22)){raf=requestAnimationFrame(frame);return}
  const elapsed=last?Math.max(0,(now-last)/1000):.016
  const dt=Math.min(.22,elapsed)
  if(request)submitted=now
  last=now;request=false
  engine.dirty()
  if(live||t<freeze)t+=dt
  if(building){
   anim+=Math.min(.68,elapsed)
   progress=clamp(anim/5.4)
   if(progress>=1)building=false
   events.stage(progress)
   shadow()
  }
  if(mood!==dusk){
   mood+= (dusk-mood)*(reduced?1:Math.min(1,dt*4.5))
   if(Math.abs(mood-dusk)<.001)mood=dusk
   engine.light(mood)
  }
  sunAngle()
  shade.progress(progress)
  moveCamera(dt)
  for(const {root,work,start,end} of parts){
   const n=end===0?1:clamp((progress-start)/(end-start))
   root.visible=n>0
   if(root.visible)work.update?.(t,n,mood,progress)
  }
  renderer.render(scene,camera)
  events.drawn()
  if(!soft&&playing&&!building&&elapsed<.32){
   frameBudget=clamp(frameBudget+(elapsed>.067?1:-.7),0,16)
   if(frameBudget>14&&scale>.76){scale=.76;frameBudget=0;resize()}
  }
  raf=requestAnimationFrame(frame)
 }
 function resume(){last=0;redraw()}
 addEventListener('resize',resize)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume()})
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();away=true;events.error('3D paused. Restoring graphics…')})
 canvas.addEventListener('webglcontextrestored',()=>{away=false;shadow();events.ready(plan);resume()})
 resize()
 return {build,goto,replay,zoom,resize,
  adjustRoof(){
   parts.find(part=>part.key==='pavilion')?.work.adjust?.()
   shadow();water?.invalidate?.();redraw()
  },
  sky(degrees,night){
   if(!night)sunHeight=degrees
   dusk=night?1:0
   shadow();water?.invalidate?.();redraw()
  },
  evening(on){dusk=on?1:0;redraw()},
  play(on){pause=!on;redraw()},
  seek(n){building=false;setProgress(n)},
  finish(){building=false;setProgress(1)}
 }
}
