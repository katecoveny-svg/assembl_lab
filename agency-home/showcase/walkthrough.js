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
  let gettingCopy=false,localCopy='',resume=false,requested=null,reattached=false
  const origin=new URL(base).origin
  let scene=null,startTimer=0,closed=false,frames=0,missed=0,lastFrame=0,inShot=false,badSize=0,sizeBlocked=false
  function sendPose(){
    scene?.contentWindow?.postMessage({type:'assembl-walk-pose',t:pose},origin)
  }
  function detach(){
    clearTimeout(startTimer)
    scene?.remove()
    scene=null;frames=0;missed=0;lastFrame=0;badSize=0
  }
  function mount(){
    if(!inShot||scene||closed||document.hidden||!visible||failed||
       navigator.connection?.saveData||!window.WebGL2RenderingContext)return
    scene=document.createElement('iframe')
    scene.tabIndex=-1
    scene.title='Coastal House'
    scene.className='walk-render'
    scene.src=new URL('walk.html',base).href
    scene.addEventListener('load',sendPose)
    wrap.append(scene)
  }
  function schedule(){
    clearTimeout(startTimer)
    if(!scene&&inShot&&!closed&&(automatic||shown>0))startTimer=setTimeout(mount,video.paused?120:1450)
  }
  addEventListener('message',e=>{
    if(!scene||e.source!==scene.contentWindow||e.origin!==origin)return
    const data=e.data
    if(data?.type==='assembl-walk-error'){closed=true;detach();return}
    if(data?.type!=='assembl-walk-frame'||!Number.isInteger(data.t))return
    // A separately composited cross-site frame can have a stale size or
    // device scale after a resize. Never promote a cropped render.
    if(!Number.isFinite(data.dpr)||Math.abs(data.dpr-devicePixelRatio)>.01||
       !(Math.abs(data.width-scene.clientWidth)<=1&&Math.abs(data.height-scene.clientHeight)<=1)){
      scene.classList.remove('in-sync')
      frames=0
      if(++badSize>=6){closed=true;sizeBlocked=true;detach()}
      return
    }
    badSize=0
    const now=performance.now()
    // Tolerate the odd dropped frame without switching between a cropped
    // film and an aspect-correct lens on each missed deadline.
    const gap=Math.abs(data.t-pose)
    if(video.paused){
      scene.classList.toggle('in-sync',gap===0)
      frames=0;missed=0
    }else{
      const ok=gap<=5&&now-lastFrame<92
      frames=ok?frames+1:0
      missed=ok?0:missed+1
      if(frames>=3)scene.classList.add('in-sync')
      if(missed>=3||gap>12)scene.classList.remove('in-sync')
    }
    lastFrame=now
  })
  addEventListener('resize',()=>{
    scene?.classList.remove('in-sync')
    if(scene)requestAnimationFrame(sendPose)
    else if(sizeBlocked){sizeBlocked=false;closed=false;schedule()}
  })
  addEventListener('pagehide',detach)
  addEventListener('pageshow',schedule)
  document.addEventListener('visibilitychange',()=>document.hidden?detach():schedule())
  const buttonText=()=>{
    const playing=!video.paused&&!video.ended
    button.setAttribute('aria-label',playing?'Pause walkthrough':video.ended||pose===1000?'Replay walkthrough':'Play walkthrough')
    button.firstChild.innerHTML=playing?'<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>':'<path d="M7 4l13 8-13 8z"/>'
  }
  function update(t){
    pose=t
    if(scene){
      if(video.seeking||(!video.paused&&performance.now()-lastFrame>230))scene.classList.remove('in-sync')
      sendPose()
    }
    const s=fresh()
    s.t=t
    if(t>375&&t<859)s.focus=t<610?2:3
    const address=t?base+'#spec='+pack(s):base
    for(const link of links)link.href=address
    bar.value=t
    bar.style.setProperty('--at',t/10+'%')
    bar.setAttribute('aria-valuetext',(t/10)+'% · '+(s.focus?'Kitchen':'Living room'))
    stamp.textContent=gettingCopy?'Seeking…':String(Math.round(t*24/1000)).padStart(2,'0')+' / 24 s'
    video.dataset.position=String(t)
  }
  function rendered(seconds){
    if(failed||gettingCopy)return
    // A pending WebKit frame callback can be a couple of frames ahead of
    // the paused decoder. Keep the actual stopped frame as the link source.
    const next=tickFor(video.paused?video.currentTime:seconds)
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
      // A reduced-motion visitor can scrub before pressing Play. Metadata
      // must load after that gesture without starting playback.
      video.muted=true;video.preload='auto';video.src=video.dataset.film
    }
  }
  function pause(){
    resume=false
    video.pause()
    if(!failed&&!gettingCopy&&want==null&&!video.seeking&&video.readyState>=2){
      update(tickFor(video.currentTime))
    }
    buttonText()
  }
  function play(){
    if(failed||!visible||document.hidden||!root.classList.contains('js'))return
    if(gettingCopy||want!=null){resume=true;return}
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
    if(want==null||!video.readyState||gettingCopy||video.seeking)return
    requested=want
    video.currentTime=seekTime(requested)
    watch()
  }
  function still(){
    failed=true;gettingCopy=false;want=null;armed=false;pause();update(0)
    detach();video.hidden=true;setFocus(false)
    if(localCopy){URL.revokeObjectURL(localCopy);localCopy=''}
    panel.querySelector('.walk-controls').hidden=true
    stamp.textContent='Still view'
  }
  // Some intermediaries return the entire MP4 for a Range request. A
  // streaming decoder can then clamp a seek to zero, even with data in
  // its buffer. Keep the progressive start. Only recover after observing
  // a failed seek, a complete but stalled buffer or an early end. Reuse
  // one in-memory copy on retry.
  async function recover(){
    if(gettingCopy||failed)return
    if(localCopy){still();return}
    gettingCopy=true;stamp.textContent='Seeking…'
    if(frameId)video.cancelVideoFrameCallback?.(frameId)
    frameId=0;video.pause()
    const controller=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),30000)
    try{
      const r=await fetch(video.dataset.film,{mode:'same-origin',signal:controller.signal})
      if(r.status!==200)throw new Error('Incomplete walkthrough')
      const file=await r.blob()
      if(failed)return
      localCopy=URL.createObjectURL(file)
      mediaTick=0;gettingCopy=false;requested=null
      // Assigning src already starts resource selection. Calling load()
      // again here interrupts that initial selection on some WebKit builds.
      video.src=localCopy
    }catch{still()}
    finally{clearTimeout(timeout)}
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
    armed=false;want=+bar.value;pause();update(want);buttonText();load();seek()
  })
  focus.addEventListener('click',()=>setFocus(!root.classList.contains('walk-focus')))
  document.addEventListener('keydown',e=>{if(e.key==='Escape')setFocus(false)})
  video.addEventListener('loadedmetadata',seek)
  video.addEventListener('loadeddata',()=>{video.classList.add('ready');seek()})
  video.addEventListener('seeked',()=>{
    if(want==null||video.seeking||gettingCopy)return
    const target=seekTime(want)
    if(Math.abs(video.currentTime-target)>.022){
      // A fast scrub may have replaced the pending target mid-seek.
      if(requested!==want)seek()
      else recover()
      return
    }
    want=null;update(tickFor(video.currentTime));buttonText()
    if(resume){resume=false;play()}
  })
  video.addEventListener('playing',()=>{buttonText();watch();schedule()})
  video.addEventListener('play',buttonText)
  video.addEventListener('pause',buttonText)
  video.addEventListener('stalled',()=>{
    // Do not request another copy on a slow connection. Some decoders
    // stall at the first frame even after buffering the whole film.
    if(localCopy||gettingCopy||video.paused||video.buffered.length!==1||
       video.buffered.start(0)>.05||video.buffered.end(0)<23.95)return
    const at=video.currentTime
    setTimeout(()=>{
      if(localCopy||gettingCopy||failed||!visible||document.hidden||
         video.paused||video.seeking||want!=null||video.currentTime!==at)return
      want=tickFor(at);resume=true;recover()
    },650)
  })
  video.addEventListener('ended',()=>{
    if(gettingCopy||failed||want!=null||!video.ended)return
    if(video.currentTime<23.95){
      want=pose;resume=true;recover();return
    }
    buttonText();update(1000);armed=false
  })
  if(!video.requestVideoFrameCallback)video.addEventListener('timeupdate',()=>rendered(video.currentTime))
  video.addEventListener('error',()=>{
    if(localCopy&&!reattached&&want!=null&&!video.readyState){
      // A failed initial decoder attachment can reuse the resident bytes
      // once, with no network request. Preserve the latest requested view.
      reattached=true;video.load();return
    }
    still()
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
    if(inShot!==(p<.014)){
      inShot=p<.014
      if(inShot)schedule()
      else detach()
    }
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
