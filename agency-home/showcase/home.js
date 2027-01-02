// The homepage is one live scene (moonrise/) and one long camera move through it, driven by the scroll. Until the scene has loaded, pictures
// of the same views lie behind the page and melt one into the next as it moves (views.js). A browser that can't draw the scene keeps them,
// reduced motion sets them one under another, and every word and link is there either way. The enquiry is written in world/brief.js and sent by send.js.
import {views} from './views.js?v=2'
import {closer} from './closer.js?v=1'
import {listen} from './click.js?v=2'
import {sceneSharpness} from '/shared/sharp/sharp.mjs?v=1'
import {peek} from './peek.js?v=3'
import {contact} from './world/brief.js?v=work13'
import {sending} from './send.js?v=1'
const $=id=>document.getElementById(id),clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x))
contact(()=>$('ask').scrollIntoView({block:'start'}))
sending()
const offer=$('offer')
$('services').onclick=()=>{offer.showModal();offer.scrollTop=0}
offer.querySelector('.close').onclick=()=>offer.close()
for(const a of offer.querySelectorAll('a[href^="#"]'))a.onclick=()=>offer.close()
if(location.hash==='#what')$('services').click()

const journey=$('intro'),hold=journey.querySelector('.hold'),canvas=$('threshold'),arrival=journey.querySelector('.arrival'),stops=[...journey.querySelectorAll('.stop')],sheet=$('useful'),end=$('last'),body=document.body
const calm=matchMedia('(prefers-reduced-motion: reduce)'),low=matchMedia('(pointer:coarse)').matches||innerWidth<780
let scene=null,asked=false,paused=calm.matches,job=0,last=0,clock=0,entry=0,at=null,size='',scale=1,paint=1
let dx=0,dy=0,px=0,py=0,before=scrollY,ripple=0,marks=[],why='loading'
// The scene comes in place by place. ready(u) says whether everything seen from there is in; with no place given, whether all of it is.
let whole=false
const able=(s,u)=>!s.ready||s.ready(u)
const pictures=views(hold,stops.map((s,i)=>({u:i+1,from:s.querySelector('.still')})),()=>wake()),hand=closer(journey,hold,()=>wake())

// Where each place holds, in pixels down the page. Between them the camera travels.
// Heights come from the picture behind the page, not the window: on a phone the window grows and shrinks as its bars come and go.
function measure(){
 const h=hold.clientHeight,top=e=>{let y=0;for(;e;e=e.offsetParent)y+=e.offsetTop;return y}
 marks=[[0,0]]
 for(const[i,s]of stops.entries()){const y=top(s);marks.push([y,i+1-.12],[y+Math.max(1,s.offsetHeight-h),i+1+.12])}
 marks.push([top(sheet),stops.length+.6])
}
function where(y){
 let i=0;while(i<marks.length-2&&y>marks[i+1][0])i++
 const[a,u]=marks[i],[b,v]=marks[i+1];return u+(v-u)*clamp((y-a)/Math.max(1,b-a))
}
function wake(){if(!job&&!document.hidden)job=requestAnimationFrame(frame)}
const sharp=sceneSharpness(()=>scene,()=>wake())
function frame(t){
 job=0
 const h=hold.clientHeight,cover=sheet.getBoundingClientRect().top,foot=end.getBoundingClientRect().top,talking=!!document.querySelector('dialog[open]')
 // Under the last of the paper the evening is there again, looking out to sea. That view has everything in it, so it waits for all of it.
 const out=!paused&&cover<=0&&foot<h,sea=out&&!!scene&&able(scene),past=!paused&&cover<=0&&!sea
 hold.classList.toggle('past',past)
 body.classList.toggle('contacting',cover<Math.max(h*.1,84))
 body.classList.toggle('shore',foot<60)
 body.classList.toggle('sea',sea)
 const took=t-last,dt=last?Math.min(.09,took*.001):.016;last=t
 const goal=paused?0:where(scrollY)
 // The camera glides to where the page is, so a wheel's steps never show.
 at=at===null||Math.abs(goal-at)>1.4?goal:at+(goal-at)*(1-Math.exp(-dt*7))
 // Whether there is sky behind the header, or a ceiling.
 const place=paused?where(scrollY):at;body.classList.toggle('indoors',place>.46&&place<3.45)
 arrival.style.setProperty('--fade',paused?1:1-ease((at-.06)/.16))
 // Words come up where they will stay, once the page is holding them, so none slide past the buttons.
 for(const[i,s]of stops.entries())s.style.setProperty('--say',paused?1:ease((at-(i+1-.15))/.09)*(i<stops.length-1?1-ease((at-(i+1+.13))/.12):1))
 if(past)return
 const seen=sea||!!scene&&able(scene,paused?0:at)
 if(!seen){pictures.show(paused?0:at);hold.classList.remove('live');whole=false}
 if(seen&&!talking){
  if(!paused){
   clock+=dt;entry=Math.min(5,entry+dt)
   // Full sharpness, unless the card shows it cannot keep up (shared/sharp).
   scale=sharp.scale()
  }
  const w=innerWidth,H=hold.clientHeight,key=w+'x'+H+'@'+scale
  if(key!==size){scene.resize(w,H,scale);size=key}
  const k=1-Math.exp(-dt*4.6);px+=(dx-px)*k;py+=(dy-py)*k
  // It starts exactly where the still is, then begins to breathe.
  const wakes=paused?0:ease(entry/3)
  // Steady while you are looking closely at something.
  const look=sea?{zoom:1,x:0,y:0,turn:w>H?-1:-.55}:hand.step(dt,paused),hush=wakes/look.zoom
  try{sharp.begin();const drawn=scene.draw(clock,sea?0:at,(px+.10*Math.sin(clock*.31))*hush,(py+.10*Math.sin(clock*.37))*hush,paint,look)!==false;sharp.end();if(paused)sharp.still();else sharp.frame(t,{drew:drawn});hold.classList.toggle('live',drawn);if(!sea)hand.live();if(drawn&&!whole&&able(scene)){whole=true;setTimeout(()=>{if(scene)pictures.clear()},1600)}}
  catch(e){fell(e);scene?.dispose();scene=null;hold.classList.remove('live')}
 }
 gauge(dt)
 if(!paused&&!talking)wake()
}
const safe=()=>{if(risky){risky=false;keep(false)}}
const fell=e=>{why=String(e?.message||e).slice(0,300);console.warn('Shown as pictures',e)}
// ?debug=1 shows what this device is actually drawing.
let meter=null,frames=0,span=0
function gauge(dt){
 if(!/[?&]debug=1/.test(location.search))return
 if(!meter){meter=document.createElement('output');meter.className='meter';body.append(meter)}
 frames++;span+=dt;if(span<.5)return
 if(!scene){meter.textContent='pictures: '+why+'\n'+(navigator.gpu?'has WebGPU':'no WebGPU')+' · '+innerWidth+' × '+innerHeight+' at '+devicePixelRatio+'×\nplace '+at.toFixed(2);frames=0;span=0;return}
 const[pw,ph,ratio]=scene.pixels
 meter.textContent=(frames/span).toFixed(0)+' frames a second\n'+pw+' × '+ph+' drawn ('+ratio.toFixed(2)+'× of '+devicePixelRatio+'×)\n'+(scene.real?'WebGPU':'WebGL 2')+'\neffects step '+scene.lean+' of 2 · sharpness '+Math.round(scale*100)+'% · place '+at.toFixed(2)+(scene.report?'\n'+scene.report:'');frames=0;span=0
}
// A phone that runs out of room can drop the whole tab. If that ever happens while the scene is coming in, the next few visits keep the pictures.
const NOTE='assembl-scene',keep=(on=true)=>{if(!low)return;try{on?localStorage.setItem(NOTE,Date.now()):localStorage.removeItem(NOTE)}catch{}}
const dropped=()=>{try{return Date.now()-localStorage.getItem(NOTE)<2592e5}catch{return false}}
let risky=false
addEventListener('pagehide',()=>{if(risky)keep(false)})
// Reduced motion starts on stills. Only a deliberate Play may override it for this visit.
async function open(explicit=false){
 if(asked||navigator.connection?.saveData||(calm.matches&&!explicit))return
 asked=true
 if(low&&dropped()){why='the last visit was dropped while the scene came in';return}
 risky=true;keep()
 try{
  const[m,{boat}]=await Promise.all([import('./moonrise/moonrise.min.js?v=add178b59fc5'),import('./boat.js?v=cb2385ede748')])
  const s=await m.opening(canvas,low,{at:()=>at??0,boat:()=>boat(low)}),rest=s.settle();if(!s.ready)await rest
  scene=s;s.lost=()=>{fell('the graphics were taken back');scene=null;whole=false;hold.classList.remove('live');wake()};wake()
  await rest;for(const e of document.querySelectorAll('.choose,#trim'))e.hidden=false;measure();wake();setTimeout(safe,4000)
 }catch(e){fell(e);safe()}
}

const motion=$('motion')
function setMotion(value,explicit=false){
 paused=value;body.classList.toggle('resting',value);body.classList.toggle('moving',!value);last=0
 motion.title=value?'Play motion':'Pause motion';motion.setAttribute('aria-label',motion.title)
 if(!value)open(explicit)
 measure();wake()
}
motion.onclick=()=>setMotion(!paused,true)
calm.addEventListener('change',()=>setMotion(calm.matches))
listen({ticks:'.tools a,.try button,.chips button'})
// The pictures over the box say their names in the line above them.
const picks=$('picks'),wants=[...$('ask').querySelectorAll('.chip-btn')],invite=picks.textContent,called=b=>b.textContent.trim()
function name(over){const on=wants.filter(b=>b.getAttribute('aria-pressed')==='true').map(called);if(over&&!on.includes(called(over)))on.push(called(over));picks.textContent=on.join(' + ')||invite}
for(const b of wants){b.onpointerenter=e=>{if(e.pointerType==='mouse')name(b)};b.onpointerleave=b.onblur=()=>name();b.onfocus=()=>{if(b.matches(':focus-visible'))name(b)};b.addEventListener('click',()=>name())}
addEventListener('hashchange',()=>name());name()

// The view leans with the pointer, and the water answers it.
addEventListener('pointermove',e=>{
 if(paused||e.pointerType==='touch')return
 dx=e.clientX/innerWidth-.5;dy=e.clientY/innerHeight-.5
 if((at<.5||body.classList.contains('sea'))&&dy>.08&&e.timeStamp-ripple>160&&!e.target.closest('a,button,textarea,#useful')){scene?.disturb(e.clientX/innerWidth,e.clientY/innerHeight,.52);ripple=e.timeStamp}
},{passive:true})
document.documentElement.addEventListener('pointerleave',()=>{dx=dy=0})
addEventListener('pointerdown',e=>{
 if(paused||!body.classList.contains('sea')&&at>=.6&&at<3.7||e.target.closest('a,button,textarea,dialog,#useful'))return
 scene?.disturb(e.clientX/innerWidth,e.clientY/innerHeight,1.5)
})
addEventListener('scroll',()=>{
 const step=scrollY-before
 if(Math.abs(step)>6){body.classList.toggle('tucked',step>0&&scrollY>innerHeight*1.2);before=scrollY}
 wake()
},{passive:true})
for(const e of['resize','load'])addEventListener(e,()=>{measure();wake()})
document.addEventListener('visibilitychange',()=>{last=0;if(risky)keep(!document.hidden);if(!document.hidden)wake()})
document.addEventListener('close',()=>{last=0;wake()},true)

// Choose a fabric or a hull and it changes in the scene. The hull goes with you to the boat's configurator.
for(const group of document.querySelectorAll('.try'))group.addEventListener('click',e=>{
 const pick=e.target.closest('button');if(!pick)return
 for(const b of group.children)b.setAttribute('aria-pressed',b===pick)
 scene?.dress('house',pick.dataset.rgb.split(',').map(Number));$('picked').textContent=pick.textContent
})
const HULLS=['Titanium','Pacific pearl','Deep jade','Midnight','Kauri bronze']
$('trim').onclick=()=>{
 paint=(paint+1)%HULLS.length;$('trim').textContent='Hull · '+HULLS[paint]
 const link=$('aboard'),url=new URL(link.href);url.searchParams.set('hull',HULLS[paint]);link.href=url.href;wake()
}
peek(document.querySelector('.tools'))
setMotion(paused)
