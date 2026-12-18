// This module owns the first room independently of the rest of the journey.
// The publisher and the Lab use the same Palm Springs modules.
import {studioPath} from '/showrooms/shared/specification.mjs'

const root=document.documentElement, $=id=>document.getElementById(id)
const qs=new URLSearchParams(location.search)
const optedIn=(()=>{try{return localStorage.getItem('assembl-motion')==='1'}catch{return false}})()
export const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches&&!qs.has('motion')&&!optedIn
export const returning=/^#(?:spec=|decision=|visit=|ask$)/.test(location.hash)

function start(){
 const wrap=$('architecture-opening'),frame=$('room-frame'),panel=$('walk-panel'),button=$('walk-focus')
 const links=[...document.querySelectorAll('[data-studio]')]
 if(!wrap||!frame||!panel||!button||!links.length)return
 if(qs.has('capture')||qs.has('clean')){wrap.hidden=true;return}
 const target=new URL(links[0].href)
 const local=location.hostname==='localhost'||location.hostname==='127.0.0.1'
 const safe=/^https:\/\/(?:lab\.assembl\.co\.nz|[a-z0-9-]+\.assembl-lab\.pages\.dev)$/.test(target.origin)
 if(target.pathname!==studioPath||(!safe&&!(local&&target.hostname===location.hostname)))return
 // The small walk uses the same approved source as Lab, but on this
 // connection. Only the full studio link crosses to the other site.
 const to=location.origin
 const href=new URL((local?'/showcase/house.html?v=ps7':'/showcase/house?v=ps7'),to)
 let motion=!reduced&&!qs.has('stills')&&!navigator.connection?.saveData
 // The camera enters once. Once the visitor takes over, scroll continues
 // from the last presented survey position, including a partial entrance.
 let approach=motion&&!returning&&scrollY===0,anchor=0
 let forced=false,active=false,ready=false,failed=false,mounted=false,loaded=false
 let depth=0,pose=0,eye='',last='',timer,off,timeout,focusWhenReady=false
 const label=button.querySelector('span'),switcher=$('light-switch')
 let light=0,coverLight=0
 // An active renderer changes its own lighting. Request the alternate
 // image only while the cover itself is visible.
 function cover(){
   if(ready||wrap.hidden||coverLight===light)return
   const src='/showcase/stills/pavilion-'+(light?'dusk':'day')
   const tall=wrap.querySelector('picture source'),wide=wrap.querySelector('picture img')
   // Update the current source first. Otherwise changing the inactive
   // source can re-request the outgoing image on a rapid second tap.
   const portrait=matchMedia(tall.media).matches
   if(portrait)tall.srcset=src+'-tall.webp'
   wide.src=src+'-wide.webp'
   if(!portrait)tall.srcset=src+'-tall.webp'
   coverLight=light
 }
 if(switcher){
   switcher.hidden=false
   switcher.onclick=()=>{
     light=1-light
     switcher.setAttribute('aria-pressed',String(!!light))
     switcher.textContent=light?'View by day':'View at dusk'
     cover();address(pose,eye);write()
   }
 }
 let supports=!!window.WebGL2RenderingContext
 // Keep the separate Coastal House finish studio independent of this pavilion.
 function address(){
   for(const link of links)link.href=target.href
 }
 // The public Studio is a separate site. Hint its small HTML once the
 // requested walk starts, with no camera, selections or referring URL.
 // This never runs the Studio or fetches a second set of 3D assets.
 let hinted=false
 function hintStudio(){
   if(hinted||!motion||depth>=.025||navigator.connection?.saveData)return
   hinted=true
   const link=document.createElement('link')
   link.rel='prefetch';link.as='document'
   link.href=target.origin+studioPath
   link.referrerPolicy='no-referrer'
   document.head.append(link)
 }
 function write(){
   const show=depth<.068&&!document.hidden
   if(active||!show||depth>0)approach=false
   const args=[approach?'enter':pose,active,show,motion,light]
   const key=args.join(',')
   if(!loaded||last===key)return
   last=key
   frame.contentWindow.postMessage({type:'assembl-room-view',t:pose,focus:active,visible:show,motion,eye,approach,light},to)
 }
 matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',event=>{
   if(event.matches&&motion){
     motion=false;approach=false;write()
   }
 })
 function focus(want,restore=false){
   active=want
   root.classList.toggle('walk-focus',active)
   frame.inert=!active
   frame.tabIndex=active?0:-1
   button.setAttribute('aria-pressed',String(active))
   label.textContent=active?'Back to the journey':'Explore pavilion'
   if(active){
     focusWhenReady=!ready
     if(ready)frame.focus({preventScroll:true})
   }else{
     focusWhenReady=false
     if(restore)button.focus({preventScroll:true})
   }
   write()
 }
 function controls(){
   const pending=mounted&&!ready
   panel.hidden=!supports||depth>.024
   // Show the retry action even when an automatic launch failed.
   button.disabled=pending&&focusWhenReady
   const name=active?'Back to the journey':failed?'Retry pavilion':pending?'assembling…':'Explore pavilion'
   if(label.textContent!==name)label.textContent=name
 }
 function release(){
   if(!mounted)return
   clearTimeout(timeout)
   loaded=mounted=ready=false
   wrap.classList.remove('is-ready')
   wrap.removeAttribute('aria-busy')
   frame.removeAttribute('src')
   cover()
   controls()
   last=''
 }
 function fail(){
   failed=true
   const hadFocus=active||focusWhenReady
   if(active)focus(false)
   focusWhenReady=false
   release()
   if(hadFocus&&!panel.hidden)button.focus({preventScroll:true})
 }
 function watchdog(){
   clearTimeout(timeout)
   timeout=setTimeout(()=>{if(!ready&&!document.hidden&&mounted)fail()},75000)
 }
 function load(){
   if(mounted||document.hidden||failed||!supports||depth>=.025)return
   mounted=true;controls()
   wrap.setAttribute('aria-busy','true')
   frame.src=href.href
   watchdog()
 }
 frame.addEventListener('load',()=>{
   if(!mounted)return
   loaded=true;last='';watchdog();write()
 })
 addEventListener('message',event=>{
   if(!mounted||event.source!==frame.contentWindow||event.origin!==to)return
   const m=event.data
   if(m?.type==='assembl-room-time'){
     light=Number(!!m.evening)
     switcher.setAttribute('aria-pressed',String(!!light))
     switcher.textContent=light?'View by day':'View at dusk'
     return
   }
   if(m?.type==='assembl-room-exit'){if(active)focus(false,true);return}
   if(m?.type==='assembl-room-error'){fail();return}
   if(m?.type==='assembl-room-loading'&&!ready&&['scene','materials','draw'].includes(m.stage)){
     watchdog()
     if(m.stage==='scene'&&active)hintStudio()
     performance.mark('assembl-room-'+m.stage)
     return
   }
   if(m?.type!=='assembl-room-pose'||!Number.isInteger(m.t)||m.t<0||m.t>1000)return
   if(typeof m.eye!=='string'||(m.eye&&!/^-?\d{1,5}(,-?\d{1,5}){4}$/.test(m.eye)))return
   if(!ready){
     ready=true;clearTimeout(timeout);controls()
     wrap.setAttribute('aria-busy','false')
     wrap.classList.add('is-ready')
     performance.mark('assembl-room-visible')
     if(focusWhenReady&&depth<.014){focusWhenReady=false;focus(true)}
   }
   if(approach&&!active&&!eye&&!m.eye)anchor=pose=m.t
   if(m.eye||active)eye=m.eye
   if(active||eye)pose=m.t
   address(m.t,eye)
 })
 button.onclick=()=>{
   if(active){focus(false,true);return}
   if(!ready){
     // Reduced motion and data-saving both wait for an explicit invitation.
     // The direct Studio link remains usable during loading.
     // A transient frame, network or context failure must not permanently
     // lock a supported browser out of the walkthrough. Retry only on tap.
     failed=false;forced=true;focusWhenReady=true;load();controls();return
   }
   focus(true)
 }
 // A tap on an unobstructed part of the house also enters the walk.
 // Preserve normal page scroll, links, menus and text selection.
 let touch
 addEventListener('pointerdown',e=>{
   touch=null
   if(!e.isPrimary||e.button!==0||active||!ready||panel.hidden||depth>.014)return
   if(root.classList.contains('scene-only')||e.target.closest('dialog,button,a,input,textarea,select,summary,header,h1,p,nav'))return
   touch=[e.pointerId,e.clientX,e.clientY,scrollY]
 })
 addEventListener('pointerup',e=>{
   if(touch&&touch[0]===e.pointerId&&Math.hypot(e.clientX-touch[1],e.clientY-touch[2],scrollY-touch[3])<6&&
      !active&&ready&&!panel.hidden&&depth<.014&&!document.querySelector('dialog[open]')){
     // Wait until after the click so a tap cannot operate a newly visible control.
     setTimeout(()=>{if(ready&&!active&&!panel.hidden&&depth<.014)focus(true)},0)
   }
   touch=null
 })
 addEventListener('pointercancel',()=>{touch=null})
 addEventListener('keydown',event=>{if(event.key==='Escape'&&active)focus(false,true)})
 document.addEventListener('visibilitychange',()=>{
   if(!document.hidden&&depth<.014&&(forced||motion))load()
   if(!document.hidden&&mounted&&!ready)watchdog()
   write()
 })
 addEventListener('pagehide',()=>{if(active)focus(false);release()})
 addEventListener('pageshow',e=>{if(e.persisted)progress(depth,Number(wrap.style.opacity)||1)})
 function progress(p,opacity){
   depth=p
   wrap.style.opacity=String(opacity)
   wrap.hidden=opacity<=0
   cover()
   panel.style.opacity=String(opacity)
   root.classList.toggle('architecture-first',p<.026)
   root.classList.toggle('room-active',p<=.014)
   if(p>=.026){focusWhenReady=false;if(active)focus(false)}
   if(!eye&&!active){
     // Keep the same endpoint, however far the automatic dolly got.
     const u=Math.max(0,Math.min(1,p/.054))
     pose=motion?Math.round(anchor+(214-anchor)*u*u*(3-2*u)):anchor
   }
   if(p<.014){
     clearTimeout(off);off=0
     if(!mounted&&!failed&&!timer&&(forced||motion)){
       timer=requestAnimationFrame(()=>{
         timer=0
         // A returned brief jumps to the enquiry on its first frame,
         // before the scroll event has necessarily updated depth.
         if(returning && depth===0 && scrollY>0)return
         load()
       })
     }
   }else if(p>=.068&&mounted&&!ready){
     // The room is out of sight. Abort a cold start before the heavy
     // geometry task can block the caves. Keep the grace period only
     // for an already drawn room a visitor may scroll right back to.
     clearTimeout(off);off=0
     release()
   }else if(p>.075&&mounted&&!off){
     off=setTimeout(()=>{off=0;if(depth>.075)release()},750)
   }
   controls()
   write()
 }
 function capabilities(hasGL){
   supports=!!hasGL
   if(!supports){
     if(active)focus(false,true)
     release()
     wrap.removeAttribute('aria-busy')
   }
   controls()
 }
 return {progress,capabilities}
}
export const walk=start()
walk?.progress(returning||location.hash&&location.hash!=='#cave'&&location.hash!=='#what'?1:0,returning?0:1)
