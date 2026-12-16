// Embedded Coastal House. Public agency controls can request a camera or
// activation. Material data and personal selections never enter this frame.
import {fresh,roomFor} from '../../shared/specification.mjs'
import {loadRoom} from './room-start.mjs?v=shingle1'
import {movement} from './move.mjs'
import {code,readEye} from './navigation.mjs'

const interactive=new URLSearchParams(location.search).get('room')==='2'
const canvas=document.querySelector('canvas')
const spec=fresh()
let engine,origin,walk,ready=false,finished=false,active=false,visible=true,motion=false,posted=''
const post=(type,data={})=>{if(origin)parent.postMessage({type,...data},origin)}
function stop(){
 if(finished)return
 finished=true;ready=false;walk?.stop()
 post(interactive?'assembl-room-error':'assembl-walk-error')
 engine?.close()
}
canvas.addEventListener('webglcontextlost',stop)
addEventListener('pagehide',e=>{if(!e.persisted)stop()})
function send(){
 if(!ready||finished)return
 if(!interactive){
   post('assembl-walk-frame',{t:spec.t,width:canvas.clientWidth,height:canvas.clientHeight,dpr:devicePixelRatio})
   return
 }
 const eye=code(spec.eye),key=spec.t+'|'+eye
 if(posted===key)return
 posted=key
 post('assembl-room-pose',{t:spec.t,eye})
}
async function start(){
 try{
   if(interactive)post('assembl-room-loading',{stage:'scene'})
   const [{createRoom},{installation}]=await loadRoom()
   if(finished)return
   const atelier=installation()
   engine=await createRoom({
     canvas,atelier,opening:'embedded',
     get:()=>({...roomFor(spec),presentation:true,moving:!!walk?.moving,
       ambient:interactive&&ready&&motion&&visible}),
     onError:stop,onFrame:send
   })
   if(finished){engine.close();return}
   if(interactive){
     canvas.removeAttribute('aria-hidden')
     canvas.setAttribute('aria-label','Coastal House. Drag to look. Use WASD or tap the floor to move. Home resets. Escape returns to the journey.')
     canvas.tabIndex=0
     walk=movement({
       canvas,enabled:()=>ready&&active&&visible,
       pose:()=>spec.eye||atelier.pose(),reduced:!motion,
       point:(x,y)=>{engine.pick(x,y);return atelier.footing()},
       change:eye=>{spec.eye=eye;engine.request()},
       home:()=>{spec.eye=null;spec.t=0;delete canvas.dataset.eye;engine.request()},
       finish:()=>engine.request()
     })
     addEventListener('keydown',e=>{
       if(e.key==='Escape'&&active)post('assembl-room-exit')
     })
   }
   if(interactive)post('assembl-room-loading',{stage:'materials'})
   await engine.prepare([roomFor(spec)],undefined,true)
   if(interactive)post('assembl-room-loading',{stage:'draw'})
   ready=true;walk?.update();engine.present()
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
   if(!origin&&req.eye)spec.eye=readEye(req.eye)
   const enter=req.focus&&!active
   active=req.focus;visible=req.visible;motion=req.motion
   if(enter&&ready)canvas.focus({preventScroll:true})
   walk?.update()
 }
 if(!spec.eye)spec.t=req.t
 if(!origin){origin=e.origin;start()}
 else engine?.request()
})

// Standalone plate for the responsive loading covers. Fixed first pose,
// no postMessage bridge, autoplay, stored selections or control overlay.
if(parent===window && !interactive && new URLSearchParams(location.search).has('plate'))start()
