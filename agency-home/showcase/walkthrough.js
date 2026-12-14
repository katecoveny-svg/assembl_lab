// One frame per pose in the same Coastal House model (24 seconds at 24
// frames/s). A stopped walkthrough opens an editable room at that position.
import {fresh,pack} from '/showrooms/shared/specification.mjs'
const $=id=>document.getElementById(id)
function startWalk({automatic,enabled}){
  const root=document.documentElement,wrap=$('architecture-opening')
  const video=$('walkthrough'),panel=$('walk-panel'),button=$('walk-play'),bar=$('walk-time')
  const focus=$('walk-focus'),stamp=$('walk-position'),links=[...document.querySelectorAll('[data-studio]')]
  if(!enabled){wrap.hidden=true;return null}
  const base=links[0].href
  const seekTime=t=>Math.min(575,Math.round(t*575/1000))/24
  const tickFor=seconds=>Math.min(1000,Math.round(Math.min(575,Math.floor(24*seconds+.001))*1000/575))
  let visible=false,armed=automatic,pose=0,want=null,failed=false,mediaTick=0,frameId=0,shown=0
  const buttonText=()=>{
    const playing=!video.paused&&!video.ended
    button.setAttribute('aria-label',playing?'Pause walkthrough':video.ended||pose===1000?'Replay walkthrough':'Play walkthrough')
    button.firstChild.innerHTML=playing?'<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>':'<path d="M7 4l13 8-13 8z"/>'
  }
  function update(t){
    pose=t
    const s=fresh()
    s.t=t
    if(t>375&&t<859)s.focus=t<610?2:3
    const address=t?base+'#spec='+pack(s):base
    for(const link of links)link.href=address
    bar.value=t
    bar.style.setProperty('--at',t/10+'%')
    bar.setAttribute('aria-valuetext',(t/10)+'% · '+(s.focus?'Kitchen':'Living room'))
    stamp.textContent=String(Math.round(t*24/1000)).padStart(2,'0')+' / 24 s'
    video.dataset.position=String(t)
  }
  function rendered(seconds){
    if(failed)return
    const next=tickFor(seconds)
    if(want==null&&next!==pose)update(next)
    if(shown<2&&seconds>mediaTick){
      performance.mark('assembl-walk-frame-'+(++shown))
      video.dataset.frames=String(shown)
    }
    mediaTick=seconds
  }
  function watch(){
    if(frameId||!video.requestVideoFrameCallback)return
    frameId=video.requestVideoFrameCallback((_,meta)=>{
      frameId=0;rendered(meta.mediaTime)
      if(!video.paused&&!video.ended)watch()
    })
  }
  function load(){
    if(!video.hasAttribute('src')){
      video.muted=true;video.src=video.dataset.film
    }
  }
  function pause(){
    video.pause()
    buttonText()
  }
  function play(){
    if(failed||!visible||document.hidden||!root.classList.contains('js'))return
    load()
    // The final frame is 1/24 s before the media end. Seeking to it does
    // not always set ended in WebKit. Play there means replay the room.
    if(video.ended||pose===1000){
      // Discard a pending last-frame callback. A direct seek to zero can
      // still dispatch the previous playback's end on a new WebKit play.
      if(frameId)video.cancelVideoFrameCallback?.(frameId)
      frameId=0;mediaTick=0;want=null;update(0)
      video.classList.remove('ready');video.load()
    }
    const promise=video.play()
    watch()
    promise?.catch(()=>{buttonText()})
  }
  function seek(){
    if(want==null||!video.readyState)return
    video.currentTime=seekTime(want)
    watch()
  }
  function setFocus(active){
    root.classList.toggle('walk-focus',active)
    focus.setAttribute('aria-pressed',String(active))
    focus.setAttribute('aria-label',active?'Show the overview':'See the room without the title')
  }
  const click=()=>{
    if(failed)return
    armed=false
    if(video.paused||video.ended)play()
    else pause()
  }
  button.addEventListener('click',click)
  bar.addEventListener('input',()=>{
    armed=false;pause();want=+bar.value;update(want);buttonText();load();seek()
  })
  focus.addEventListener('click',()=>setFocus(!root.classList.contains('walk-focus')))
  document.addEventListener('keydown',e=>{if(e.key==='Escape')setFocus(false)})
  video.addEventListener('loadedmetadata',seek)
  video.addEventListener('loadeddata',()=>{video.classList.add('ready');seek()})
  video.addEventListener('seeked',()=>{
    if(want!=null&&Math.abs(video.currentTime-seekTime(want))<.043){want=null;rendered(video.currentTime)}
  })
  video.addEventListener('playing',()=>{buttonText();watch()})
  video.addEventListener('play',buttonText)
  video.addEventListener('pause',buttonText)
  video.addEventListener('ended',()=>{buttonText();update(1000);armed=false})
  if(!video.requestVideoFrameCallback)video.addEventListener('timeupdate',()=>rendered(video.currentTime))
  video.addEventListener('error',()=>{
    failed=true;armed=false;update(0);video.hidden=true;setFocus(false)
    panel.querySelector('.walk-controls').hidden=true
    stamp.textContent='Still view'
  })
  for(const link of links){
    // Keep middle-click and copy-link working without intercepting navigation.
    link.addEventListener('pointerdown',()=>{if(!video.paused)pause()})
    link.addEventListener('click',pause)
  }
  $('examples').addEventListener('click',()=>{armed=false;pause()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden){armed=false;pause()}})
  addEventListener('load',()=>{if(!root.classList.contains('js')){armed=false;pause()}},{once:true})
  update(0);panel.hidden=false
  function progress(p,opacity){
    wrap.style.opacity=opacity
    wrap.hidden=opacity<=0
    panel.style.opacity=opacity
    const next=p<.026
    if(next===visible)return
    visible=next
    root.classList.toggle('architecture-first',visible)
    if(!visible){setFocus(false);pause()}
    else if(armed)play()
  }
  return {progress}
}

// Load as an independent module. main.js imports this same instance. The
// pause button and camera link work while a later chapter is downloading.
const qs=new URLSearchParams(location.search)
const optedIn=(()=>{try{return localStorage.getItem('assembl-motion')==='1'}catch{return false}})()
export const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches&&!qs.has('motion')&&!optedIn
export const returning=/^#(?:spec=|decision=|visit=|ask$)/.test(location.hash)
export const walk=startWalk({
  enabled:!qs.has('capture')&&!qs.has('clean'),
  automatic:!reduced&&!returning&&!qs.has('stills')&&!navigator.connection?.saveData
})
walk?.progress(0,1)
