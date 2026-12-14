// Each tile stays a normal single-tap link. Keep rendering only a small
// visible set. A departing renderer leaves its last completed frame behind.
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const phone = matchMedia('(max-width:760px), (pointer:coarse)')
const motion = document.querySelector('.motion')
const ocean = document.querySelector('[data-preview="ocean"] video')
const summer = document.querySelector('[data-preview="summer"] video')
const boat = document.querySelector('#boat-view')
const yacht = document.querySelector('#boat-view video')

// Keep the small yacht render moving until its interactive canvas is ready.
// A blocked video leaves the matched poster and all studio links in place.
function playback(video,active){
  if(!video)return
  if(!active){
    if(!video.paused)video.pause()
    return
  }
  if(!video.hasAttribute('src'))video.src=video.dataset.src
  if(video.paused){
    video.muted=true
    video.play()?.catch(()=>{})
  }
}
const modules = {
  summer:'house-cards',house:'house-cards','interior-lighting':'house-cards',
  garden:'garden-cards',pool:'garden-cards','auckland-live':'site-cards',
  'plan-drop':'site-cards','roof-solar':'site-cards',waitomo:'cave-card','waitemata-tides':'tide-card'
}
const cards = [...document.querySelectorAll('[data-preview]')]
  .filter(node=>node.dataset.preview==='ocean'||Object.hasOwn(modules,node.dataset.preview))
  .map(node=>({
  node,kind:node.dataset.preview,link:node.closest('a'),area:0,elapsed:0,lastUsed:0
}))
let hover,focus,frame,boot,clock=0,rotate=0,hidden=false
const quiet=()=>document.hidden||hidden||motion.hasAttribute('data-paused')||reduced.matches||navigator.connection?.saveData
function release(card,keep=true){
  const s=card.session
  if(!s)return
  card.session=null
  const {controller,draw,canvas}=s
  if(draw && keep){
    // WebGL clears its drawing buffer on presentation. Copy synchronously
    // after drawing, before losing the context. No per-frame readback.
    try {
      const still=document.createElement('canvas')
      still.width=canvas.width;still.height=canvas.height
      still.setAttribute('aria-hidden','true')
      draw(card.elapsed)
      still.getContext('2d').drawImage(canvas,0,0)
      card.node.append(still)
      card.still?.remove()
      card.still=still
    }catch{}
  }
  controller.abort()
  canvas.remove()
  card.node.removeAttribute('data-stage')
}
function fail(card,session){
  if(session!==card.session)return
  card.failed=true
  release(card,false)
  schedule()
}
async function start(card){
  const {node,kind}=card
  const controller=new AbortController(),canvas=document.createElement('canvas')
  const session=card.session={controller,canvas,previous:0}
  const width=phone.matches?480:kind==='summer'?720:624
  canvas.width=width;canvas.height=Math.round(width*9/16)
  canvas.setAttribute('aria-hidden','true')
  node.dataset.stage=card.still?'resuming':'loading'
  canvas.addEventListener('webglcontextlost',()=>fail(card,session),{once:true})
  try {
    const mod=await import('./'+modules[kind]+'.mjs?v=labcards2')
    if(controller.signal.aborted)return
    const draw=await mod.start(kind,canvas,controller.signal)
    if(controller.signal.aborted)return
    draw(card.elapsed)
    session.draw=draw
    node.append(canvas)
    card.still?.remove();card.still=null
    node.dataset.stage='moving'
    card.lastUsed=++clock
    if(!frame)frame=requestAnimationFrame(tick)
  }catch(error){
    if(!controller.signal.aborted){
      console.warn('3D preview unavailable',kind,error)
      fail(card,session)
    }
  }
}
function tick(now){
  frame=0
  if(quiet())return
  for(const card of cards){
    const s=card.session
    if(!s?.draw)continue
    const pointed=card===hover||card===focus
    if(now-s.previous>=1000/(pointed?24:phone.matches?15:18)-1){
      if(s.previous)card.elapsed+=Math.min(.12,(now-s.previous)/1000)
      s.previous=now
      try{s.draw(card.elapsed)}catch{fail(card,s)}
    }
    if(!frame)frame=requestAnimationFrame(tick)
  }
}
function schedule(){
  clearTimeout(boot)
  boot=setTimeout(sync,80)
}
function sync(){
  clearTimeout(boot)
  clearTimeout(rotate)
  const move=!quiet()
  const hero=boat.getBoundingClientRect()
  playback(yacht,move && (boat.hasAttribute('data-loading')||boat.hasAttribute('data-preview-only')) &&
    Math.min(innerHeight,hero.bottom)-Math.max(0,hero.top)>40)
  const visible=[]
  // Let the first yacht frame land before building secondary 3D cards.
  // Software renderers keep the matched posters and terrace preview.
  const loading=boat.hasAttribute('data-loading')
  const still=boat.hasAttribute('data-software')||boat.hasAttribute('data-preview-only')
  for(const card of cards){
    const r=card.node.getBoundingClientRect()
    const h=Math.min(innerHeight,r.bottom)-Math.max(0,r.top)
    card.area=move && r.width>0 && h>Math.min(46,r.height*.25)?h/r.height:0
    if(card.kind==='ocean'){
      playback(ocean,card.area)
    }else if(card.kind==='summer'&&(still||card.failed)){
      playback(summer,card.area)
    }else if(!loading&&!still&&card.area&&!card.failed)visible.push(card)
  }
  const priority=c=>c===focus?4:c===hover?3:c.kind==='summer'?2:0
  const count=phone.matches?1:(navigator.deviceMemory||8)<6?2:3
  visible.sort((a,b)=>priority(b)-priority(a)||Number(!!b.session)-Number(!!a.session)||b.area-a.area||a.lastUsed-b.lastUsed)
  const chosen=visible.slice(0,count)
  for(const card of cards)if(card.session&&!chosen.includes(card))release(card)
  // Spread scene creation over separate frames so a scroll never builds a
  // row of houses, gardens and boats in a single event handler.
  const next=chosen.find(c=>!c.session)
  if(next){
    start(next)
    if(chosen.some(c=>!c.session))boot=setTimeout(sync,410)
  }
  if(visible.length>count){
    rotate=setTimeout(()=>{
      const oldest=chosen.filter(c=>!priority(c)&&c.session?.draw).sort((a,b)=>a.lastUsed-b.lastUsed)[0]
      const fresh=visible.slice(count).sort((a,b)=>a.lastUsed-b.lastUsed)[0]
      if(oldest&&fresh){
        release(oldest)
        start(fresh)
      }
      schedule()
    },8200)
  }
}
for(const card of cards){
  const {link}=card
  link.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=card;schedule()}})
  link.addEventListener('pointerleave',()=>{if(hover===card){hover=null;schedule()}})
  link.addEventListener('focus',()=>{focus=card;schedule()})
  link.addEventListener('blur',()=>{if(focus===card){focus=null;schedule()}})
}
for(const video of [ocean,summer,yacht]){
  video?.addEventListener('playing',()=>video.classList.add('visible'))
  video?.addEventListener('error',()=>video.classList.remove('visible'))
}
new MutationObserver(sync).observe(boat,{attributes:true,attributeFilter:['data-loading','data-preview-only']})
new MutationObserver(sync).observe(motion,{attributes:true,attributeFilter:['data-paused']})
document.querySelector('.choose').addEventListener('click',schedule)
reduced.addEventListener('change',sync)
navigator.connection?.addEventListener('change',sync)
document.addEventListener('visibilitychange',sync)
addEventListener('pagehide',()=>{hidden=true;sync()})
addEventListener('pageshow',()=>{hidden=false;schedule()})
addEventListener('scroll',schedule,{passive:true})
addEventListener('resize',schedule)
sync()
