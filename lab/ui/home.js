// The lab's front page is one live scene (moonrise.js, 'lab') and one long camera move through it, driven by the scroll.
// Until it has loaded, pictures of the same views lie behind the page and melt one into the next as it moves (views.js). A browser that
// can't draw the scene keeps them, reduced motion sets them one under another, and every place is a plain link either way.
import {views} from '/agency-home/showcase/views.js?v=2'
import {closer} from '/agency-home/showcase/closer.js?v=1'
import {listen} from '/agency-home/showcase/click.js?v=2'
import {sceneSharpness} from '/shared/sharp/sharp.mjs?v=1'
const journey=document.querySelector('.journey'),hold=journey.querySelector('.hold'),canvas=hold.querySelector('canvas'),arrival=journey.querySelector('.arrival')
const stops=[...journey.querySelectorAll('.stop')],sheet=journey.querySelector('.sheet'),paper=sheet.querySelector('.paper'),fresh=document.querySelector('.wall'),end=document.querySelector('.lib-close')
const calm=matchMedia('(prefers-reduced-motion: reduce)'),motion=document.querySelector('.motion'),body=document.body
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x))
const low=innerWidth<760||matchMedia('(pointer: coarse)').matches
let scene=null,job=0,last=0,clock=0,entry=0,size='',scale=1,paused=calm.matches,at=null
let paint=1,dx=0,dy=0,px=0,py=0,before=scrollY,marks=[],asked=false
// Behind the paper the view changes to the drawing on the bare deck, and the house comes up out of that.
const deck=document.createElement('picture');deck.innerHTML='<source media="(max-aspect-ratio:1/1)" srcset="/lab/ui/journey/deck-tall.webp?v=3"><img src="/lab/ui/journey/deck-wide.webp?v=3e4c5c2212fe" alt="">'
const places=stops.map((s,i)=>({u:i+1,from:s.querySelector('.still')}));places[3].melt=[3.70,3.88];places.splice(3,0,{u:3.6,from:deck,melt:[3.40,3.42],rest:.2})
// The scene comes in place by place. ready(u) says whether everything seen from there is in; with no place given, whether all of it is.
let whole=false
const able=(s,u)=>!s.ready||s.ready(u)
const pictures=views(hold,places,()=>wake()),hand=closer(journey,hold,()=>wake())

// Where each place holds, in pixels down the page. Between them the camera travels. After the room, a sheet of paper slides over with
// the house drawn on it. Behind it the camera goes overhead, and when the paper slides on, the same drawing lies underneath it on the
// real deck, line for line. Then down to the water, and the house goes up.
const OVER=3.44 // where moonrise/voyage.js changes view
let laid=0
// Heights come from the picture behind the page, not the window: on a phone the window grows and shrinks as its bars come and go.
function measure(){
 const h=hold.clientHeight,top=e=>{let y=0;for(;e;e=e.offsetParent)y+=e.offsetTop;return y}
 marks=[[0,0]]
 laid=top(sheet)
 for(const [i,s] of stops.entries()){
  const y=top(s),long=s.offsetHeight-h
  if(i===3){const gone=laid+sheet.offsetHeight;marks.push([laid-h,3.20],[laid,OVER+.02],[gone-h,OVER+.05],[gone,3.63],[gone+(y-gone)*.33,3.765])}
  marks.push([y,i+1-(i===3?.028:.12)],[y+Math.max(1,long),i+1+.12])
 }
 marks.push([top(fresh),4.6])
}
function where(y){
 let i=0;while(i<marks.length-2&&y>marks[i+1][0])i++
 const [a,u]=marks[i],[b,v]=marks[i+1];return u+(v-u)*clamp((y-a)/Math.max(1,b-a))
}
const sharp=sceneSharpness(()=>scene,()=>wake())
function frame(t){
 job=0
 const h=hold.clientHeight,cover=sheet.getBoundingClientRect(),list=fresh.getBoundingClientRect()
 // Under the last of the paper the evening is there again, from the stern. Everything is in that view, so it waits for all of it.
 const foot=end.getBoundingClientRect().top,sea=!paused&&list.top<=0&&foot<h&&!!scene&&able(scene),past=!paused&&list.top<=0&&!sea
 body.classList.toggle('sea',sea);body.classList.toggle('shore',foot<60)
 hold.classList.toggle('past',past)
 if(document.hidden)return
 const dt=last?Math.min(.09,(t-last)*.001):.016,took=t-last;last=t
 const goal=paused?0:where(scrollY)
 // The camera glides to where the page is, so a wheel's steps never show.
 at=at===null||Math.abs(goal-at)>1.4?goal:at+(goal-at)*(1-Math.exp(-dt*7))

 // The view changes only while the paper hides it.
 if(!paused){if(scrollY<laid-1)at=Math.min(at,OVER-.01);else at=Math.max(at,OVER+.01)}
 paper.style.visibility=cover.bottom<0||cover.top>h?'hidden':''
 body.classList.toggle('on-paper',!paused&&cover.top<40&&cover.bottom>40||list.top<40)
 body.classList.toggle('films',list.top<40&&list.bottom>h*.6)
 // Whether there is sky behind the header, or a ceiling.
 const seen=sea||!!scene&&able(scene,paused?0:at),place=paused?where(scrollY):at,under=(a,b)=>place>a&&place<b
 body.classList.toggle('indoors',seen?under(.85,1.38)||under(2.35,3.735):under(.48,1.48)||under(2.48,3.79))
 arrival.style.setProperty('--fade',paused?1:1-ease((at-.10)/.20))
 // Words come up where they will stay, once the page is holding them.
 for(const [i,s] of stops.entries())s.style.setProperty('--say',paused?1:ease((at-(i===3?3.962:i+1-.15))/(i===3?.03:.09))*(i<3?1-ease((at-(i+1+.13))/.12):1))
 if(past)return
 if(!seen){pictures.show(paused?0:at);hold.classList.remove('live');whole=false}
 if(seen&&!paused){
  clock+=dt;entry=Math.min(5,entry+dt)
  // Full sharpness, unless the card shows it cannot keep up (shared/sharp).
  scale=sharp.scale()
 }
 if(seen){
  const w=innerWidth,H=hold.clientHeight,key=w+'x'+H+'@'+scale
  if(key!==size){scene.resize(w,H,scale);size=key}
  const k=1-Math.exp(-dt*4.6);px+=(dx-px)*k;py+=(dy-py)*k
  const wake=paused?0:ease(entry/3)
  // Steady while you are looking closely at something.
  const look=sea?{zoom:1,x:0,y:0,turn:w>H?-.55:-.25}:hand.step(dt,paused),hush=wake/look.zoom
  try{sharp.begin();const drawn=scene.draw(clock,sea?0:at,(px+.10*Math.sin(clock*.31))*hush,(py+.10*Math.sin(clock*.37))*hush,paint,look)!==false;sharp.end();if(paused)sharp.still();else sharp.frame(t,{drew:drawn});hold.classList.toggle('live',drawn);if(!sea)hand.live();if(drawn&&!whole&&able(scene)){whole=true;setTimeout(()=>{if(scene)pictures.clear()},1600)}}
  catch(e){console.warn('Journey shown as pictures',e);scene?.dispose();scene=null;hold.classList.remove('live')}
 }
 if(!paused)wake()
}
function wake(){if(!job)job=requestAnimationFrame(frame)}
// A phone that runs out of room can drop the whole tab. If that ever happens while the scene is coming in, the next few visits keep the pictures.
const NOTE='assembl-scene',keep=(on=true)=>{if(!low)return;try{on?localStorage.setItem(NOTE,Date.now()):localStorage.removeItem(NOTE)}catch{}}
const dropped=()=>{try{return Date.now()-localStorage.getItem(NOTE)<2592e5}catch{return false}}
let risky=false
addEventListener('pagehide',()=>{if(risky)keep(false)})
const safe=()=>{if(risky){risky=false;keep(false)}}
// Reduced motion starts on stills. Only a deliberate Play may override it for this visit.
async function open(explicit=false){
 if(asked||navigator.connection?.saveData||(calm.matches&&!explicit))return
 asked=true
 if(low&&dropped())return
 risky=true;keep()
 try{
  const [m,b]=await Promise.all([import('/agency-home/showcase/moonrise/moonrise.min.js?v=5838964f44fe'),import('/agency-home/showcase/boat.js?v=cb2385ede748')])
  const s=await m.opening(canvas,low,{front:'lab',at:()=>at??0,boat:()=>b.boat(low,undefined,true)}),rest=s.settle();if(!s.ready)await rest
  scene=s;s.lost=()=>{scene=null;whole=false;hold.classList.remove('live');wake()};wake()
  await rest;for(const g of document.querySelectorAll('.try'))g.hidden=false;wake();setTimeout(safe,4000)
 }catch(e){console.warn('Journey shown as pictures',e);safe()}
}
function setMotion(value,explicit=false){
 paused=value;body.classList.toggle('resting',value);body.classList.toggle('moving',!value)
 motion.textContent=value?'Play motion':'Pause motion';motion.setAttribute('aria-pressed',value);last=0
 if(!value&&!scene)open(explicit)
 measure();wake();for(const f of films)f.roll()
}
// Pausing sets the journey out as pictures, which makes the page shorter. Whoever is past it stays where they were.
motion.onclick=()=>{
 const was=fresh.getBoundingClientRect().top,root=document.documentElement.style;root.overflowAnchor='none';setMotion(!paused,true)
 if(was<innerHeight)scrollBy({top:fresh.getBoundingClientRect().top-was,behavior:'instant'})
 setTimeout(()=>root.overflowAnchor='',300)
}
calm.addEventListener('change',()=>setMotion(calm.matches))
addEventListener('pointermove',e=>{
 if(paused||e.pointerType==='touch')return
 dx=e.clientX/innerWidth-.5;dy=e.clientY/innerHeight-.5
},{passive:true})
document.documentElement.addEventListener('pointerleave',()=>{dx=dy=0})
addEventListener('pointerdown',e=>{if(!paused&&(at<.6||body.classList.contains('sea'))&&!e.target.closest('a,button,.wall'))scene?.disturb(e.clientX/innerWidth,e.clientY/innerHeight,1.5)})
addEventListener('scroll',()=>{
 const step=scrollY-before
 if(Math.abs(step)>6){body.classList.toggle('tucked',step>0&&scrollY>innerHeight*1.2);before=scrollY}
 wake()
},{passive:true})
addEventListener('resize',()=>{measure();wake()})
addEventListener('load',()=>{measure();wake()})
document.addEventListener('visibilitychange',()=>{last=0;if(risky)keep(!document.hidden);wake()})

// Try a hull or a fabric. It changes in the scene, and the boat opens in the colour you chose.
for(const group of document.querySelectorAll('.try'))group.addEventListener('click',e=>{
 const pick=e.target.closest('button');if(!pick)return
 for(const b of group.children)b.setAttribute('aria-pressed',b===pick)
 scene?.dress(group.dataset.room,pick.dataset.rgb.split(',').map(Number));wake()
 if(!pick.dataset.palette)return
 const link=group.parentElement.querySelector('.open'),url=new URL(link.href);url.searchParams.set('palette',pick.dataset.palette);link.href=url.href
})

// The newest tools, each at work in a film of itself. It is fetched as it comes near and plays while you can see it. The still under it is
// its own first picture, so nothing shows if a film is slow, or not wanted, or never comes.
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const films=[...document.querySelectorAll('.film[data-film]')].map(box=>{
 const f={near:false,seen:false,video:null,roll(){
  if(paused||!f.seen)return f.video?.pause()
  if(f.near&&!f.video&&!navigator.connection?.saveData)f.load()
  f.video?.play()?.catch(()=>{})
 },async load(){
  const v=f.video=document.createElement('video'),tight=innerWidth<700,hevc=!tight&&v.canPlayType('video/mp4; codecs="hvc1.1.6.L120.90"')
  v.muted=v.loop=v.playsInline=true;v.disableRemotePlayback=true;v.setAttribute('aria-hidden','true')
  v.addEventListener('playing',()=>box.classList.add('on'),{once:true})
  // a tile as wide as the page has a film of its own on a large, sharp screen
  let kind=tight?'-small':hevc?(box.hasAttribute('data-wide')&&box.clientWidth*devicePixelRatio>2100?'-wide.hevc':'.hevc'):''
  v.addEventListener('error',()=>{box.classList.remove('on');if(kind.endsWith('.hevc')){kind='';get()}})
  const get=async()=>{for(let i=0;i<3;i++)try{const r=await fetch(`/lab/ui/wall/${box.dataset.film}${kind}.mp4?v=1`,i?{cache:'reload'}:{});if(!r.ok)throw r.status;v.src=URL.createObjectURL(await r.blob());return f.roll()}catch{await wait(900*(i+1))}}
  box.append(v);get()
 }}
 new IntersectionObserver(([e])=>{f.near=e.isIntersecting;if(f.near&&!f.video&&!paused&&!navigator.connection?.saveData)f.load()},{rootMargin:'70% 0px'}).observe(box)
 new IntersectionObserver(([e])=>{f.seen=e.intersectionRatio>.28;f.roll()},{threshold:[0,.3]}).observe(box)
 return f
})

listen({ticks:'.wall a,.try button'})
paused=!paused;setMotion(!paused)
