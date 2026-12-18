// Embedded Coastal House. Public agency controls can request a camera or
// activation. Material data and personal selections never enter this frame.
import {fresh,roomFor,stageNames} from '../../shared/specification.mjs'
import {loadRoom} from './room-start.mjs?v=detail6'
import {movement} from './move.mjs'
import {code,readEye} from './navigation.mjs'

const interactive=new URLSearchParams(location.search).get('room')==='2'
const canvas=document.querySelector('canvas')
const spec=fresh()
let engine,origin,walk,ready=false,finished=false,active=false,visible=true,motion=false,posted=''
// Use the existing surveyed path and its focal lengths. A free walk can
// finish anywhere in the room, so cut from it instead of flying through walls.
const views=document.getElementById('views'),picker=views.querySelector('select')
let flight=0,firstDraw=0,slow=false
function cancelFlight(){
 cancelAnimationFrame(flight);flight=0
}
function place(t){
 cancelFlight()
 spec.eye=null;delete canvas.dataset.eye;spec.t=t
 engine.request()
}
function viewpoints(stops){
 const [prev,next]=views.querySelectorAll('button')
 picker.add(new Option('Free walk',''))
 picker.options[0].disabled=true
 stops.forEach((t,i)=>picker.add(new Option(stageNames[i],String(t))))
 function move(t){
   if(!ready||!active||!visible||!stops.includes(t))return
   walk.stop()
   cancelFlight()
   picker.value=String(t)
   const from=spec.t
   // A visitor can open the Studio while a slower GPU is still catching
   // up. Pass the selected stop immediately, never a half-finished pan.
   posted=t+'|'
   post('assembl-room-pose',{t,eye:''})
   if(!motion||slow||spec.eye||t===from||Math.abs(t-from)>340){place(t);return}
   const start=performance.now(),duration=560+Math.abs(t-from)*4
   function step(now){
     const u=Math.max(0,Math.min(1,(now-start)/duration))
     if(u>=1){place(t);return}
     const p=Math.round(from+(t-from)*u*u*(3-2*u))
     if(p!==spec.t){spec.t=p;engine.request()}
     flight=requestAnimationFrame(step)
   }
   flight=requestAnimationFrame(step)
 }
 function adjacent(dir){
   const anchor=Number(picker.value||spec.t)
   move(dir>0?(stops.find(t=>t>anchor)??stops[0]):(stops.findLast(t=>t<anchor)??stops.at(-1)))
 }
 picker.onchange=()=>move(Number(picker.value))
 prev.onclick=()=>adjacent(-1)
 next.onclick=()=>adjacent(1)
}
function reflectView(){
 const value=spec.eye?'':String(spec.t)
 if(picker.value!==value){
   picker.value=value
   if(picker.selectedIndex===-1)picker.selectedIndex=0
 }
}
function showViews(){
 views.hidden=!ready||!active||!visible
 if(views.hidden)cancelFlight()
 if(!flight)reflectView()
}
const post=(type,data={})=>{if(origin)parent.postMessage({type,...data},origin)}
// From the threshold to the first surveyed bend, the lens travels 93 cm.
// Keep sub-step precision in the renderer. Only the shared Studio address
// uses whole steps. Schedule the next camera sample after GPU completion.
let invited=false,arrival=null,scrollTimer=0
function cancelArrival(){
 if(arrival)clearTimeout(arrival.timer)
 arrival=null
 clearTimeout(scrollTimer);scrollTimer=0
}
function advance(now){
 const pass=arrival
 if(!pass||pass.timer)return
 // Two slow draws in a row end the pass at the current pose. Compilation
 // of the very first frame alone is a poor measure of sustained speed.
 const cost=now-pass.sent
 pass.slow=cost>160?pass.slow+1:0
 if(pass.slow>=2||cost>480){
   cancelArrival()
   spec.t=Math.round(spec.t);engine.request()
   return
 }
 pass.timer=setTimeout(()=>{
   pass.timer=0
   if(arrival!==pass)return
   if(!visible||active||document.hidden||!motion){cancelArrival();return}
   pass.sent=performance.now()
   const u=Math.min(1,(pass.sent-pass.start)/4750)
   spec.t=107*u*u*(3-2*u)
   if(u===1)cancelArrival()
   engine.request()
 },Math.max(0,32-cost))
}
function stop(){
 if(finished)return
 cancelArrival()
 finished=true;ready=false;walk?.stop();showViews()
 post(interactive?'assembl-room-error':'assembl-walk-error')
 engine?.close()
}
canvas.addEventListener('webglcontextlost',stop)
addEventListener('pagehide',e=>{if(!e.persisted)stop()})
function send(_marks,metrics){
 if(!ready||finished||flight)return
 if(firstDraw){
   const now=performance.now()
   slow=now-firstDraw>480
   if(invited&&!(metrics?.software??slow)&&!document.hidden){
     arrival={start:now,sent:now,timer:0,slow:0}
   }
   firstDraw=0
 }
 if(!interactive){
   post('assembl-walk-frame',{t:spec.t,width:canvas.clientWidth,height:canvas.clientHeight,dpr:devicePixelRatio})
   return
 }
 if(arrival)advance(performance.now())
 reflectView()
 const t=Math.round(spec.t),eye=code(spec.eye),key=t+'|'+eye
 if(posted===key)return
 posted=key
 post('assembl-room-pose',{t,eye})
}
async function start(){
 try{
   if(interactive)post('assembl-room-loading',{stage:'scene'})
   const [{createRoom},{installation,stops}]=await loadRoom()
   if(finished)return
   const atelier=installation()
   engine=await createRoom({
     canvas,atelier,opening:'embedded',
     get:()=>({...roomFor(spec),presentation:true,moving:!!arrival||!!scrollTimer||!!flight||!!walk?.moving,
       ambient:interactive&&ready&&motion&&visible}),
     onError:stop,onFrame:send
   })
   if(finished){engine.close();return}
   if(interactive){
     canvas.removeAttribute('aria-hidden')
     canvas.setAttribute('aria-label','Coastal House. Drag to look. Use WASD or tap the floor to move. Home resets. Escape returns to the journey.')
     canvas.tabIndex=0
     viewpoints(stops)
     walk=movement({
       start:cancelFlight,
       canvas,enabled:()=>ready&&active&&visible,
       pose:()=>spec.eye||atelier.pose(),reduced:!motion,
       point:(x,y)=>{engine.pick(x,y);return atelier.footing()},
       change:eye=>{spec.eye=eye;engine.request()},
       home:()=>place(0),
       finish:()=>engine.request()
     })
     addEventListener('keydown',e=>{
       if(e.key==='Escape'&&active){cancelFlight();post('assembl-room-exit')}
     })
   }
   if(interactive)post('assembl-room-loading',{stage:'materials'})
   await engine.prepare([roomFor(spec)],undefined,true)
   if(interactive)post('assembl-room-loading',{stage:'draw'})
   ready=true;walk?.update();showViews();firstDraw=performance.now();engine.present()
 }catch{stop()}
}
function trusted(host){
 if(host==='https://www.assembl.co.nz'||host==='https://assembl.co.nz')return true
 // A Worker preview can display its own room. A paired Lab preview
 // can also accept the agency preview, as before.
 if((host===location.origin||location.hostname.endsWith('.assembl-lab.pages.dev'))&&
  /^https:\/\/[a-z0-9-]+-assembl-home-site\.assembl-studio\.workers\.dev$/.test(host))return true
 return (location.hostname==='127.0.0.1'||location.hostname==='localhost')&&
   /^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(host)
}
addEventListener('message',e=>{
 if(finished||parent===window||e.source!==parent||!trusted(e.origin)||origin&&e.origin!==origin)return
 const req=e.data
 if(req?.type!==(interactive?'assembl-room-view':'assembl-walk-pose'))return
 if(!Number.isInteger(req.t)||req.t<0||req.t>1000)return
 if(interactive){
   if(typeof req.focus!=='boolean'||typeof req.visible!=='boolean'||typeof req.motion!=='boolean')return
   if(req.light===0||req.light===1)spec.light=req.light
   if(!origin&&req.eye)spec.eye=readEye(req.eye)
   const enter=req.focus&&!active
   active=req.focus;visible=req.visible;motion=req.motion
   invited=req.approach===true&&motion&&visible&&!active&&!spec.eye&&(req.t===0||!!arrival)
   if(!invited)cancelArrival()
   if(!active&&motion&&visible&&!spec.eye&&!arrival&&spec.t!==req.t){
     // Restore full resolution once the parent finishes scrolling.
     scrollTimer=setTimeout(()=>{scrollTimer=0;engine?.request()},135)
   }
   if(enter&&ready)canvas.focus({preventScroll:true})
   walk?.update()
 }
 if(!spec.eye&&!flight&&!arrival)spec.t=req.t
 if(interactive)showViews()
 if(!origin){origin=e.origin;start()}
 else engine?.request()
})

// Standalone plate for the responsive loading covers. Fixed first pose,
// no postMessage bridge, autoplay, stored selections or control overlay.
if(parent===window && !interactive && new URLSearchParams(location.search).has('plate'))start()
