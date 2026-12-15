import {walk,reduced} from '/showcase/walkthrough.js?v=20261215r86'
import {contact} from '/showcase/world/brief.js?v=20261214r80'
import {selections,fresh,choose,pin,pack,ledger,money} from '/showrooms/shared/specification.mjs'
const $ = id => document.getElementById(id)
const all = selector => [...document.querySelectorAll(selector)]
const auto = !reduced && !navigator.connection?.saveData
const openDialog = () => !!document.querySelector('dialog[open]')
const header = $('head')
function scrollBar(){header.classList.toggle('down',scrollY>30)}
scrollBar()
addEventListener('scroll',scrollBar,{passive:true})
const menu=$('menu')
document.addEventListener('click',e=>{if(!menu.contains(e.target)||e.target.closest('a'))menu.open=false})
document.addEventListener('focusin',e=>{if(!menu.contains(e.target))menu.open=false})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary').focus()}})
contact(()=>$('ask').scrollIntoView({block:'center'}))

if($('buyer').showModal){$('examples').hidden=false;$('no-script').hidden=true}

// Reveal the actual edges of the current Coastal House frame. Only the moving
// wipe is composited each frame. Recalculate the drawing only on a new still.
const film=$('walkthrough'),poster=$('architecture-opening').querySelector('img')
const trace=$('trace'),paper=$('paper'),stage=paper.parentElement
let drawing=false,anim=null,intro=false,seen=false,resume=false
function outline(source){
  const w=stage.clientWidth,h=stage.clientHeight
  const sw=source.videoWidth||source.naturalWidth,sh=source.videoHeight||source.naturalHeight
  if(!sw||!sh||!w||!h)return false
  const d=Math.min(1.75,devicePixelRatio,Math.sqrt(1250000/(w*h)))
  const width=paper.width=Math.round(w*d),height=paper.height=Math.round(h*d)
  const scale=Math.max(width/sw,height/sh)
  const ctx=paper.getContext('2d',{willReadFrequently:true})
  if(!ctx)return false
  ctx.drawImage(source,(width-sw*scale)/2,(height-sh*scale)/2,sw*scale,sh*scale)
  const pixels=ctx.getImageData(0,0,width,height),c=pixels.data
  const value=new Uint8Array(width*height)
  for(let i=0;i<value.length;i++) value[i]=(c[4*i]+2*c[4*i+1]+c[4*i+2])/4
  for(let y=0,i=0;y<height;y++){
    for(let x=0;x<width;x++,i++){
      const dx=x>0&&x<width-1?Math.abs(value[i+1]-value[i-1]):0
      const dy=y>0&&y<height-1?Math.abs(value[i+width]-value[i-width]):0
      const stroke=Math.min(1,Math.max(0,(dx+dy-7)/55))**.73
      const tone=value[i]*.14 + (x%50===0||y%50===0?7:0) + (value[i]<92&&(x+y)%9===0?9:0)
      c[4*i]=10+tone+stroke*235
      c[4*i+1]=18+tone*1.26+stroke*199
      c[4*i+2]=31+tone*1.4+stroke*156
      c[4*i+3]=255
    }
  }
  ctx.putImageData(pixels,0,0)
  return true
}
function clearDrawing(){
  anim?.cancel();anim=null;paper.hidden=true
  paper.width=paper.height=1
}
function reveal(){
  if(reduced||!paper.animate){clearDrawing();return}
  anim?.cancel()
  const a='polygon(0 0,100% 0,100% 100%,0 100%)'
  const b='polygon(100% 0,100% 0,100% 100%,100% 100%)'
  anim=paper.animate([{clipPath:a},{clipPath:'polygon(38% 0,100% 0,100% 100%,53% 100%)',offset:.45},{clipPath:b}],
      {duration:intro?1760:730,easing:'cubic-bezier(.52,.08,.22,.96)',fill:'forwards'})
  anim.onfinish=()=>{clearDrawing();intro=false}
}
function applyDrawing(toggle){
  clearDrawing();intro=false
  if(toggle){
    resume=!film.paused
    if(resume)$('walk-play').click()
    try{drawing=outline(film.readyState>=2?film:poster)}catch{drawing=false}
    if(drawing)paper.hidden=false
  }else{
    drawing=false
    if(resume&&seen&&film.paused&&!openDialog())$('walk-play').click()
    resume=false
  }
  trace.setAttribute('aria-pressed',String(drawing))
  trace.querySelector('span').textContent=drawing?'Finishes':'Linework'
}
// Continue the tour until a deliberate pause, scrub, or reduced-motion request.
if(auto&&!location.hash)film.loop=true
$('walk-time').addEventListener('input',()=>{film.loop=false})
function ready(){
  if(!walk||!poster.naturalWidth)return
  trace.hidden=false
  if(!auto||location.hash||scrollY>20||film.currentTime>.8||!paper.animate||drawing)return
  try{
    if(outline(poster)){
      intro=true;paper.hidden=false;reveal()
    }
  }catch{clearDrawing()}
}
if(poster.complete)ready();else poster.addEventListener('load',ready,{once:true})
trace.onclick=()=>{
  if(!drawing){applyDrawing(true);return}
  const playAgain=resume
  drawing=false;resume=false
  trace.setAttribute('aria-pressed','false')
  trace.querySelector('span').textContent='Linework'
  reveal()
  if(playAgain&&seen&&film.paused)$('walk-play').click()
}
function cancelDrawing(){
  if(!drawing&&!intro&&!anim)return
  resume=false;applyDrawing(false)
}
$('walk-play').addEventListener('click',cancelDrawing)
$('walk-time').addEventListener('input',cancelDrawing)
addEventListener('resize',()=>{
  if(drawing)outline(film.readyState>=2?film:poster)
})
const stageObserver=new IntersectionObserver(([e])=>{
  seen=e.isIntersecting&&e.intersectionRatio>=.12
  if(!seen){cancelDrawing();walk?.progress(.05,0)}
  else if(!openDialog())walk?.progress(0,1)
},{threshold:[0,.12,.25]})
stageObserver.observe(stage)

// The same finish index, allowance, and encoded room are used in Specification Studio.
function finishes(){
  const front=selections.findIndex(row=>row.id==='JN-01'),row=selections[front]
  const sheet=$('slats'),stage=sheet.parentElement,swatches=$('swatches')
  const base=$('compare').href
  function pick(j){
    const scheme=pin(choose({...fresh(),side:1,t:512},front,j))
    const part=ledger(scheme).rows[front]
    $('compare').href=base+'#spec='+pack(scheme)
    sheet.dataset.option=j
    sheet.replaceChildren(...Array.from({length:17},(_,n)=>{
      const slat=document.createElement('i')
      slat.style.setProperty('--step',n*6.25+'%')
      slat.style.setProperty('--lag',n*22+'ms')
      return slat
    }))
    Array.from(swatches.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===j)))
    const change=part.delta?money(part.delta,true)+' vs '+part.a.finish:'Base option'
    $('estimate').textContent=money(part.b.subtotal)+' · '+change
    $('instructions').value=[
     'Draft an email for an NZ architect to review with their client.',
     'Coastal House example. Kitchen cabinet fronts only, supply and install.',
     'Base finish: '+part.a.finish+'. Selected for review: '+part.b.finish+' ('+part.b.code+').',
     'Practice allowance: '+money(part.b.subtotal)+' NZD incl GST. '+change+'.',
     'Ask the client to confirm the sample before we seek a supplier quote. Leave price and availability subject to confirmation.'
    ].join('\n')
    $('copy').textContent='Copy prompt'
  }
  row.options.forEach((o,j)=>{
    const b=document.createElement('button'),spot=document.createElement('i')
    b.type='button';spot.style.backgroundColor=o.colour;b.append(spot,o.name)
    b.onclick=()=>pick(j);swatches.append(b)
  })
  pick(1);$('choices').hidden=false
  $('copy').onclick=async()=>{
    const box=$('instructions')
    try{await navigator.clipboard.writeText(box.value);$('copy').textContent='Copied'}
    catch{box.focus();box.select();$('copy').textContent='Select and copy'}
  }
  if(!reduced){
    stage.onpointermove=e=>{
      if(e.pointerType==='touch')return
      $('what').classList.remove('show-sample')
      const r=stage.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
      sheet.style.transform='rotateX('+(22-y*20)+'deg) rotateY('+(-38+x*42)+'deg) rotateZ(-6deg)'
      $('stone').style.setProperty('--light',(y-.5)*24+'%')
    }
    stage.onpointerleave=()=>{sheet.style.transform='';$('stone').style.removeProperty('--light')}
  }
}
finishes()

// Each chapter has native links. Only the selected film can play. Opening a
// live tool disposes of the room renderer before creating the new iframe.
const tabs=all('#tabs a'),chapters=all('.chapter'),demo=$('demo')
let paused=!auto,visible=false,active=chapters[0],hold=!auto,atEnd=false
let skyTimer=0,seaTimer=0
const aliases={arch:'architecture',plan:'architecture',inside:'developers',detail:'products',
  yacht:'marine',pool:'garden','landscape-pool':'garden',sky:'campaigns',titiwai:'tourism',cave:'tourism',
  daylight:'top',showroom:'what',services:'what','coastal-demo':'top',studio:'work',lab:'work','arch-platform':'architecture',
  contact:'ask',faq:'ask',inlet:'tourism','night-sky':'campaigns'}
function route(go){
 const hash=location.hash.slice(1),key=Object.hasOwn(aliases,hash)?aliases[hash]:hash
 const scene=chapters.find(el=>el.id===key)
 if(scene)active=scene
 chapters.forEach(el=>{
   el.hidden=el!==active
   if(el.hidden)el.querySelector('video')?.pause()
 })
 tabs.forEach(tab=>{
   if(tab.hash==='#'+active.id)tab.setAttribute('aria-current','true')
   else tab.removeAttribute('aria-current')
 })
 if(go&&scene){
    active.focus({preventScroll:true})
    $('tabs').scrollIntoView({block:'start'})
 }else if(go&&key!==hash)$(key)?.scrollIntoView()
 sync()
}
addEventListener('hashchange',()=>route(true))
tabs.forEach(tab=>tab.addEventListener('click',e=>{
  if(tab.hash===location.hash&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();route(true)}
}))
const pause=$('pause'),holdButton=$('hold')
function playLabel(el,resting){
 el.hidden=false;el.textContent=resting?'Play motion':'Pause motion'
}
function sync(){
 const run=visible&&!document.hidden&&!openDialog()
 const video=active.querySelector('video')
 playLabel(pause,paused);playLabel(holdButton,hold)
 if(video){
   if(!run||paused)video.pause()
   else{
     if(!video.hasAttribute('src')){
       video.style.opacity='0'
       video.onloadeddata=()=>{video.style.opacity='1'}
       video.src=video.dataset.movie
     }
     video.muted=true
     video.play()?.catch(err=>{
       if(err.name!=='AbortError'&&video===active.querySelector('video')){
          paused=true;playLabel(pause,true)
          if(video.error){pause.hidden=true;video.style.opacity='0';video.removeAttribute('src');video.load()}
       }
     })
   }
 }
 cancelAnimationFrame(skyTimer);cancelAnimationFrame(seaTimer)
 if(run&&!video)sky()
 if(atEnd&&!document.hidden&&!openDialog())tide()
}
pause.onclick=()=>{paused=!paused;sync()}
holdButton.onclick=()=>{hold=!hold;sync()}
document.addEventListener('visibilitychange',sync)
let loadTimer
for(const chapter of chapters){
  const launch=chapter.querySelector('.embed'),a=chapter.querySelector('.full')
  const preview=chapter.querySelector('video')
  if(preview)preview.style.opacity='0'
  if(!demo.showModal)continue
  launch.hidden=false
  launch.onclick=()=>{
    walk?.progress(.05,0);$('outside').href=a.href
    const frame=document.createElement('iframe')
    frame.title=chapter.getAttribute('aria-label')+' · '+a.getAttribute('aria-label')
    frame.allowFullscreen=true
    $('wait').hidden=false
    frame.addEventListener('load',()=>{$('wait').hidden=true;clearTimeout(loadTimer)},{once:true})
    loadTimer=setTimeout(()=>{$('wait').hidden=true},8000)
    frame.src=a.href
    $('viewer').replaceChildren(frame);demo.showModal()
  }
}
demo.querySelector('button').onclick=()=>demo.close()
// The close event may be deferred until the next frame. Release the GPU
// on the open-attribute change before resuming any other movie or scene.
function removeViewer(){
 if(demo.open||!$('viewer').firstChild)return
 clearTimeout(loadTimer)
 $('viewer').replaceChildren()
}
demo.addEventListener('close',removeViewer)
new MutationObserver(()=>{
 removeViewer()
 if(openDialog())walk?.progress(.05,0)
 else if(seen)walk?.progress(0,1)
 sync()
}).observe(document.body,{subtree:true,attributeFilter:['open'],attributes:true})

// Two small, viewport-bounded drawing passes. The end surface uses perspective
// projection with a travelling interference pattern. No background render loop.
function canvas(el){
 const w=el.clientWidth,h=el.clientHeight,k=Math.min(devicePixelRatio,1.5,Math.sqrt(1920000/(w*h)))
 if(w<1||h<1)return
 if(el.width!==Math.round(w*k)||el.height!==Math.round(h*k)){el.width=Math.round(w*k);el.height=Math.round(h*k)}
 const g=el.getContext('2d')
 if(!g)return
 g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,w,h)
 return {w,h,g}
}
let seed=4125
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const sparks=Array.from({length:920},()=>[rand(),rand(),rand()**2,rand()*6.28])
let lit=0,curl=0,last=0,lastWave=0
function sky(now=performance.now()){
 if(!paused)skyTimer=requestAnimationFrame(sky)
 if(!paused&&now-last<34)return
 if(!paused)lit+=Math.min(70,now-last)*.001
 last=now
 const ctx=canvas($('titiwai'))
 if(!ctx)return
 const {g,w,h}=ctx
 g.globalCompositeOperation='lighter'
 for(const [u,v,d,phase] of sparks){
   const x=w*u,y=h*(.04+v*.22+.18*Math.sin(5.7*u+v*.8)+d*.066)
   const a=.52+.45*Math.sin(phase+lit*(.64+.52*d)),r=.5+d*1.4
   g.fillStyle='rgba(62,201,254,'+(.075*a)+')'
   g.beginPath();g.arc(x,y,6*r,0,Math.PI*2);g.fill()
   g.fillStyle='rgba(116,240,255,'+a+')'
   g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()
 }
}
let aim=.55,target=.55
$('contact').addEventListener('pointermove',e=>{if(!hold)target=e.clientX/innerWidth})
function tide(now=performance.now()){
 if(!hold)seaTimer=requestAnimationFrame(tide)
 if(!hold&&now-lastWave<32)return
 if(!hold)curl+=Math.min(65,now-lastWave)*.00075
 lastWave=now
 const ctx=canvas($('tide'))
 if(!ctx)return
 const {g,w,h}=ctx,t=curl
 const narrow=w<830,rows=narrow?62:104,steps=narrow?60:112
 const colors=g.createLinearGradient(0,h,w,.17*h)
 colors.addColorStop(0,'rgba(123,100,210,.06)')
 colors.addColorStop(.35,'rgba(134,92,147,.11)')
 colors.addColorStop(.55,'rgba(231,87,100,.4)')
 colors.addColorStop(.72,'rgba(255,170,112,.72)')
 colors.addColorStop(.87,'rgba(255,224,148,.85)')
 colors.addColorStop(1,'rgba(196,131,232,.56)')
 g.globalCompositeOperation='lighter';g.strokeStyle=colors
 if(!hold)aim+=(target-aim)*.08
 const bend=(aim-.5)*.22
 for(let j=0;j<rows;j++){
   const z=j/(rows-1),angle=z*3.35+t*.36,b=2*z-1
   g.lineWidth=(j%14===0?1.25:.65)
   g.globalAlpha=(.2+.47*Math.pow(Math.sin(angle*1.55),6))*(.6+.4*Math.sin(Math.PI*z))
   g.beginPath()
   for(let i=0;i<=steps;i++){
     const u=i/steps
     const roll=Math.sin(u*5.3+angle-1.86)
     const crest=.29*Math.sin(4.96*u+.46*Math.sin(t*.76)-.05)
     const twist=.19*roll+.04*Math.sin(u*11-2*z+1.15*t)+bend*Math.sin(u*6.28)
     const y=.63+crest+twist+.135*b+.036*Math.sin(10*u+z*4-t*.71)
     const x=w*(u+.13*roll*z*Math.sin(u*Math.PI))
     g.lineTo(x,h*(narrow?.70+.35*y:y))
   }
   g.stroke()
 }
 g.globalAlpha=1
 for(const [u,v,d,phase] of sparks){
   const x=w*u,y=h*(v+.022*Math.sin(phase+t*.33))
   const a=(.44+.38*Math.sin(phase+t*1.12))*(narrow?.35:u)*d
   g.fillStyle='rgba(255,204,157,'+a+')'
   const r=.35+1.41*d;g.fillRect(x,y,r,r)
 }
}
route(true)
const observer=new IntersectionObserver(entries=>{
 for(const e of entries){
  if(e.target===$('chapters'))visible=e.isIntersecting
  else if(e.target===$('contact'))atEnd=e.isIntersecting
  else if(e.isIntersecting){
    e.target.classList.add('arrive')
    if(e.target.id==='what'&&auto){
      e.target.classList.add('show-sample')
      observer.unobserve(e.target)
    }
  }
 }
 sync()
})
for(const id of ['chapters','contact','what','work'])observer.observe($(id))
addEventListener('resize',()=>{if(paused&&visible&&!active.querySelector('video'))sky();if(atEnd&&hold)tide()})
