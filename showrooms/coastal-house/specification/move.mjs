// One input controller is shared by the agency opening and Specification Studio.
// It owns only movement. Painting, picking a finish and scrubbing the optional
// camera path are handled by the studio after the walk gesture has ended.
import {code,path,step,sight,turn} from './navigation.mjs'

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const choices=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'])
export function movement({canvas,enabled,start,pose,point,change,tap,home,finish,reduced=false}){
 const parent=canvas.parentElement,dom=document.createElement('div')
 dom.className='ramble'
 dom.innerHTML='<span class="walk-ring" hidden></span><button class="walk-pad" aria-label="Move forward. Hold to walk, or drag in a direction." title="Hold to walk or drag to steer"><svg aria-hidden="true" width="66" height="66" viewBox="0 0 66 66"><path d="m28 12 5-5 5 5M12 28l-5 5 5 5m16 16 5 5 5-5m16-26 5 5-5 5"/></svg><i></i></button><span class="walk-guide"></span>'
 parent.append(dom)
 const guide=dom.querySelector('.walk-guide'),pad=dom.querySelector('button'),ring=dom.querySelector('.walk-ring')
 const touch=matchMedia('(pointer: coarse)').matches
 guide.textContent=touch?'Drag to look · Tap the floor to walk':'Drag to look · Click the floor or use WASD'
 const keys=new Set()
 let drag,stick,route=[],frame=0,hitFrame=0,tick=0,velocity=0,wheel=0,strafe=0,held=false,active=false,hit=null
 const set=(v,dynamic=true)=>{
   if(!code(v))return
   canvas.dataset.eye=code(v)
   change(v,dynamic)
 }
 function resetPad(){
   stick=null
   pad.style.removeProperty('--dx')
   pad.style.removeProperty('--dy')
   pad.classList.remove('steering')
 }
 function ringOff(){
   hit=null
   cancelAnimationFrame(hitFrame);hitFrame=0
   ring.hidden=true;canvas.classList.remove('can-step')
 }
 function stop(){
   ringOff()
   keys.clear()
   resetPad()
   drag=null;held=false
   cancelAnimationFrame(frame)
   frame=wheel=strafe=tick=velocity=0
   route=[]
   if(active){active=false;finish?.()}
 }
 function begin(){
   ringOff()
   guide.hidden=true
   if(!active){active=true;start?.()}
 }
 function on(){
   if(!enabled()){stop();return false}
   return true
 }
 function queue(){
   if(!frame)frame=requestAnimationFrame(advance)
 }
 function advance(now){
   frame=0
   if(!on())return
   const dt=tick?clamp((now-tick)/1000,.001,.08):1/60
   tick=now
   let v=pose()
   if(!v){stop();return}
   if(route.length){
     // Braking is based on distance to the endpoint, not corners between
     // smoothed waypoints. No jumps through the table on a long frame.
     const remaining=route.reduce((n,p,i)=>n+distance(p,route[i-1]||v),0)
     velocity=Math.min(2200,velocity+5600*dt,Math.sqrt(2*4500*remaining)+45)
     let stepLength=Math.max(2,velocity*dt)
     while(route.length&&stepLength>0){
       const goal=route[0],d=distance(v,goal)
       if(d<=stepLength){
         if(!sight(v,goal)){route=[];break}
         v={...v,x:goal.x,z:goal.z}
         route.shift();stepLength-=d
       }else{
         const f=stepLength/d,q={...v,x:Math.round(v.x+(goal.x-v.x)*f),z:Math.round(v.z+(goal.z-v.z)*f)}
         if(sight(v,q))v=q
         else route=[]
         break
       }
     }
   }else{
     let x=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+(stick?.x||0)
     let z=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))+(stick?.z||0)
     const norm=Math.max(1,Math.hypot(x,z)),length=(held?2550:1580)*dt/norm
     const decay=1-Math.exp(-18*dt)
     const fwd=wheel*decay,side=strafe*decay
     wheel-=fwd;strafe-=side
     if(Math.abs(wheel)<1)wheel=0
     if(Math.abs(strafe)<1)strafe=0
     if(keys.size)v=turn(v,8400*dt*(Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight'))),
       5700*dt*(Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown'))))
     v=step(v,z*length+fwd,x*length+side)
   }
   set(v)
   if(route.length||keys.size||stick||wheel||strafe)queue()
   else if(!drag)stop()
 }
 function walk(q){
   const v=pose()
   if(!q||!v)return false
   const points=path(v,q)
   if(!points.length)return false
   begin()
   if(reduced){
     set({...v,x:q.x,z:q.z},false)
     stop()
   }else{
     route=points;velocity=180;queue()
   }
   return true
 }
 function hover(e){
   if(touch||active||e.buttons||!enabled())return
   hit={x:e.clientX,y:e.clientY}
   if(!hitFrame)hitFrame=requestAnimationFrame(()=>{
     hitFrame=0
     if(!hit||active||!enabled())return
     const ok=!!point(hit.x,hit.y)
     ring.hidden=!ok;canvas.classList.toggle('can-step',ok)
     if(ok){
       const r=canvas.getBoundingClientRect()
       ring.style.left=hit.x-r.x+'px';ring.style.top=hit.y-r.y+'px'
     }
   })
 }
 // Capture-phase listeners leave the canvas free for the atelier's brush
 // whenever a sample is loaded. A click on joinery still inspects that object.
 canvas.addEventListener('pointerdown',e=>{
   // Let the other thumb steer the view while the pad owns the walk.
   // A second touch on the canvas alone still belongs to the browser.
   if(!enabled()||e.button||drag||(!e.isPrimary&&!(stick&&e.pointerType==='touch')))return
   e.stopImmediatePropagation()
   const walking=!!stick||keys.size>0
   if(!walking)stop()
   canvas.focus({preventScroll:true})
   const v=pose()
   if(!v)return
   begin()
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:walking}
   canvas.setPointerCapture(e.pointerId)
 },true)
 canvas.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId){hover(e);return}
   e.stopImmediatePropagation()
   if(!on())return
   const x=e.clientX-drag.x,y=e.clientY-drag.y
   if(!drag.moved&&Math.hypot(x,y)<5)return
   drag.moved=true;begin()
   const speed=clamp(13300/canvas.clientWidth,7.7,23)
   // Turn the current pose so a look never rewinds the last walking step.
   const v=pose()
   if(!v){stop();return}
   drag.x=e.clientX;drag.y=e.clientY
   set(turn(v,x*speed,y*speed))
 },true)
 canvas.addEventListener('pointerup',e=>{
   if(!drag||drag.id!==e.pointerId)return
   e.stopImmediatePropagation()
   const single=!drag.moved
   drag=null
   if(!on())return
   if(stick||keys.size)return
   if(single&&!walk(point(e.clientX,e.clientY))){stop();tap?.(e.clientX,e.clientY)}
   else if(!frame)stop()
 },true)
 for(const event of ['lostpointercapture','pointercancel'])canvas.addEventListener(event,e=>{
   if(drag?.id!==e.pointerId)return
   drag=null
   if(!stick&&!keys.size)stop()
 },true)
 canvas.addEventListener('pointerleave',ringOff)
 canvas.addEventListener('wheel',e=>{
   if(!enabled()||e.ctrlKey||e.metaKey||!e.deltaY)return
   e.preventDefault();e.stopImmediatePropagation()
   const r=canvas.getBoundingClientRect()
   const v=pose()
   if(!v)return
   const dir=(e.clientX-r.left)/r.width-.5
   const scale=e.deltaMode===1?22:e.deltaMode===2?320:1
   const amount=clamp(e.deltaY*scale*-4,-580,580)
   begin();route=[]
   wheel=clamp(wheel+amount,-1250,1250)
   strafe=clamp(strafe+amount*dir*1.35,-760,760)
   if(reduced){set(step(v,wheel,strafe),false);stop()}
   else queue()
 },{passive:false,capture:true})
 function keyboard(e){
   if(!enabled()||e.ctrlKey||e.altKey||e.metaKey||!choices.has(e.code))return
   if(e.target!==document.body&&e.target!==canvas&&e.target!==pad&&e.target!==document.documentElement)return
   e.preventDefault();e.stopImmediatePropagation()
   if(e.repeat||!pose())return
   if(drag)drag.moved=true
   held=e.shiftKey;begin();route=[]
   keys.add(e.code)
   // A discrete key tap also has a visible result if keyup precedes rAF.
   const p=pose(),v=turn(p,320*(Number(e.code==='ArrowLeft')-Number(e.code==='ArrowRight')),
     280*(Number(e.code==='ArrowUp')-Number(e.code==='ArrowDown')))
   set(step(v,95*(Number(e.code==='KeyW')-Number(e.code==='KeyS')),95*(Number(e.code==='KeyD')-Number(e.code==='KeyA'))))
   queue()
 }
 addEventListener('keydown',e=>{
   if(!enabled()||e.ctrlKey||e.metaKey||e.altKey)return
   if(e.key==='Home'&&[canvas,pad,document.body].includes(e.target)){
     e.preventDefault();e.stopImmediatePropagation();stop();home();return
   }
   if(e.key==='Escape'&&active)stop()
   keyboard(e)
 },true)
 addEventListener('keyup',e=>{
   if(!keys.delete(e.code)||keys.size)return
   held=false
   if(!stick&&!drag)stop()
 })
 pad.addEventListener('pointerdown',e=>{
   if(!enabled()||stick||e.button||(!e.isPrimary&&!(drag&&e.pointerType==='touch')))return
   e.preventDefault()
   if(drag)drag.moved=true
   else if(!keys.size)stop()
   begin()
   pad.setPointerCapture(e.pointerId)
   const r=pad.getBoundingClientRect()
   stick={id:e.pointerId,x:0,z:1};pad.classList.add('steering')
   const update=(x,y)=>{
     const dx=x-r.x-r.width/2,dy=y-r.y-r.height/2,d=Math.hypot(dx,dy)
     stick.x=d<7?0:dx/Math.max(22,d)
     stick.z=d<7?1:-dy/Math.max(22,d)
     pad.style.setProperty('--dx',stick.x*17+'px')
     pad.style.setProperty('--dy',-stick.z*17+'px')
   }
   stick.update=update
   update(e.clientX,e.clientY);queue()
 })
 pad.addEventListener('pointermove',e=>{if(stick?.id===e.pointerId)stick.update(e.clientX,e.clientY)})
 for(const ev of ['pointercancel','pointerup','lostpointercapture'])pad.addEventListener(ev,e=>{
   if(stick?.id!==e.pointerId)return
   if(drag||keys.size)resetPad()
   else stop()
 })
 pad.onclick=e=>{if(e.detail===0&&enabled()&&pose()){begin();set(step(pose(),420),false);stop()}}
 addEventListener('blur',stop)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 function update(){
   dom.hidden=!enabled()
   if(dom.hidden)stop()
 }
 update()
 return {stop,update,walk,get moving(){return active}}
}
