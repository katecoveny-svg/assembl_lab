// The lab opens on the homepage's sea: the word stands on the water, then its dust draws the yacht you can fit out next.
// The word is a vector line first, so it reads before any of this runs.
// Reduced motion or a data saver keeps the still picture. Everything below the opening is plain links and CSS.
const arrival=document.querySelector('.arrival'),hold=arrival.querySelector('.hold'),canvas=hold.querySelector('canvas')
const calm=matchMedia('(prefers-reduced-motion: reduce)'),motion=document.querySelector('.motion')
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x))
const low=innerWidth<760||matchMedia('(pointer: coarse)').matches
let scene=null,job=0,last=0,clock=0,entry=0,spelt=0,writing=null,aboard=false,size='',scale=1,slow=0,paused=calm.matches
let dx=0,dy=0,px=0,py=0,glow=0,target=0,before=scrollY

const put=(k,v)=>hold.style.setProperty('--'+k,v)
function progress(){return clamp(-arrival.getBoundingClientRect().top/Math.max(1,arrival.offsetHeight-innerHeight*2))}
function frame(t){
 job=0
 const box=arrival.getBoundingClientRect()
 // The first tool covers the opening one screen before the section ends.
 const past=!paused&&box.bottom<innerHeight*1.02
 hold.classList.toggle('past',past)
 if(document.hidden||past||box.bottom<0)return
 const dt=last?Math.min(.09,(t-last)*.001):.016,took=t-last;last=t
 const q=paused?0:progress()
 put('word',1-ease((q-.03)/.15));put('fade',1-ease((q-.07)/.17));put('rise',(-innerHeight*.05*ease(q/.45))+'px')
 put('cross',ease((q-.46)/.2))
 if(scene&&!paused){
  clock+=dt;entry=Math.min(5,entry+dt);spelt=Math.min(9,spelt+dt)
  // Hold the full sharpness unless a run of slow frames shows this device cannot keep up.
  if(took<400){slow=took>34?slow+1:Math.max(0,slow-.5);if(slow>30){if(scene.bouncing)scene.bouncing=false;else scale=Math.max(.64,scale-.1);slow=0}}
 }
 if(scene){
  const w=innerWidth,h=hold.clientHeight,key=w+'x'+h+'@'+scale
  if(key!==size){scene.resize(w,h,scale);size=key}
  const k=1-Math.exp(-dt*6.8);px+=(dx-px)*k;py+=(dy-py)*k;glow+=(target-glow)*k
  const [set,,skin]=writing(paused?9:spelt)
  const p=q*.66,settle=paused?0:(1-ease(entry/4.3))*(1-ease(p/.32))
  if(!aboard&&(q>.02||spelt>5.2)){aboard=true;import('/agency-home/showcase/boat.js?v=1').then(m=>{scene?.aboard(m.boat(low));wake()}).catch(e=>console.warn('No yacht',e))}
  try{scene.draw(clock,p,paused?0:px+.10*Math.sin(clock*.31),paused?0:py+.10*Math.sin(clock*.37),glow,-1,0,0,1,settle,set,skin);hold.classList.add('live')}
  catch(e){console.warn('Opening shown as a still',e);scene.dispose();scene=null;hold.classList.remove('live')}
 }
 if(!paused)wake()
}
function wake(){if(!job)job=requestAnimationFrame(frame)}
async function open(){
 if(navigator.connection?.saveData)return
 try{const m=await import('/agency-home/showcase/moonrise/moonrise.min.js?v=1'),s=await m.opening(canvas,low);writing=m.writing;scene=s;s.pan=.35;s.lost=()=>{scene=null;hold.classList.remove('live')};wake()}
 catch(e){console.warn('Opening shown as a still',e)}
}
function setMotion(value){
 paused=value;document.body.classList.toggle('quiet',value)
 motion.textContent=value?'Play motion':'Pause motion';motion.setAttribute('aria-pressed',value);last=0;wake()
}
motion.onclick=()=>setMotion(!paused)
calm.addEventListener('change',()=>setMotion(calm.matches))
hold.addEventListener('pointermove',e=>{
 if(paused||e.pointerType==='touch')return
 dx=e.clientX/innerWidth-.5;dy=e.clientY/innerHeight-.5;target=.32
 scene?.point(e.clientX/innerWidth,e.clientY/innerHeight)
},{passive:true})
hold.addEventListener('pointerleave',()=>{dx=dy=target=0;scene?.point()})
hold.addEventListener('pointerdown',e=>{if(!paused&&!e.target.closest('a'))scene?.disturb(e.clientX/innerWidth,e.clientY/innerHeight,1.5)})
addEventListener('scroll',()=>{
 const step=scrollY-before
 if(Math.abs(step)>6){document.body.classList.toggle('tucked',step>0&&scrollY>innerHeight*1.6);before=scrollY}
 wake()
},{passive:true})
addEventListener('resize',wake)
document.addEventListener('visibilitychange',()=>{last=0;wake()})

// In the list, the picture of a tool follows the pointer.
for(const row of document.querySelectorAll('.more li a')){
 const picture=row.querySelector('img')
 if(!picture)continue
 row.addEventListener('pointermove',e=>{
  const w=picture.offsetWidth,h=picture.offsetHeight
  picture.style.setProperty('--x',Math.min(innerWidth-w-20,Math.max(20,e.clientX+28))+'px')
  picture.style.setProperty('--y',Math.min(innerHeight-h-20,Math.max(20,e.clientY-h*.6))+'px')
 },{passive:true})
}
setMotion(paused)
open()
