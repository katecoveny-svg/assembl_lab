// click.js   what happens under your finger. Whatever you press goes down with it and springs back, with the sound of a real key: one of
// several takes, so no two presses are quite alike. Lists and sliders tick as they go by. No tune. Nothing sounds until something has been
// pressed, and one button turns it off. The recordings are Josh Comeau's (press.LICENSE.txt), cut by tools/sounds/make_press.py.
const KEY='assembl-click',PRESS='a[href],button,summary,[role=button],[role=tab],label:has(input[type=radio],input[type=checkbox])'
// The ones that go down further: a deeper key for the thing you came to press.
const DEEP='.pill,.go,.btn-big,.lib-btn,.everything,.wall a,.tools a,[data-deep]'
// (in a page's own bundle the file is not beside this one)
const FILE=new URL(/\/showcase\/click\.js/.test(import.meta.url)?'./press.mp3?v=1':'/agency-home/showcase/press.mp3?v=1',import.meta.url),SLOT=.18
// first take, how many, seconds of each, how loud
export const PART={down:[0,6,.1,.62],up:[6,6,.09,.5],deep:[12,4,.12,.72],lift:[16,4,.11,.56],notch:[20,7,.045,.36],tick:[20,7,.03,.1],on:[27,3,.11,.62],off:[30,3,.11,.56],pop:[33,5,.08,.6]}
// Until the recordings are here: a small wooden key landing, worked out on the spot. Hertz, loudness, seconds to fall away.
const WOOD=[[296,.62,.017],[838,.8,.0105],[1712,.56,.007],[2980,.3,.0046],[4760,.13,.003]]
const KINDS={down:[1,1,1],deep:[.8,1,1.2],up:[1.36,.46,.8],lift:[1.2,.5,.9],tick:[1.92,.15,.62],notch:[1.62,.2,.6],on:[1.1,.9,1],off:[.9,.8,1],pop:[1.5,.6,.7]}
let ctx=null,made={},on=true,last=0
try{on=localStorage.getItem(KEY)!=='off'}catch{}
const Audio_=globalThis.AudioContext||globalThis.webkitAudioContext,Still_=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext

// One struck note, drawn into a tenth of a second of sound.
export function struck(rate,[pitch,level,length],noise=Math.random){
 const n=Math.ceil(rate*.09),d=new Float32Array(n)
 for(let i=0;i<n;i++){
  const t=i/rate;let v=(noise()*2-1)*.42*Math.exp(-t/.0011)
  for(const[f,a,s]of WOOD)v+=a*Math.sin(2*Math.PI*f*pitch*t)*Math.exp(-t/(s*length))
  d[i]=v*Math.min(1,t/.0004)*Math.min(1,(n-i)/200)*level*.3
 }
 return d
}

// ---- the recordings: one small file, every take in its own slot ----
let takes=null,asked=null
/** Fetches them, once. Nothing waits for it. */
export const fetchTakes=()=>asked??=(async()=>{
 if(!Still_||!on)return asked=null
 try{
  const r=await fetch(FILE);if(!r.ok)throw r.status
  const raw=await r.arrayBuffer(),b=await new Promise((ok,no)=>{const p=new Still_(1,1,44100).decodeAudioData(raw,ok,no);p?.then?.(ok,no)}),a=b.getChannelData(0),rate=b.sampleRate
  // Some browsers leave a little silence on the front of an mp3, so the first press is found by ear and the rest counted from it.
  let first=0;while(first<a.length&&Math.abs(a[first])<.04)first++;const from=first-Math.round(rate*.0012)
  takes={rate,cut:(i,len)=>{const s=Math.max(0,from+Math.round(i*SLOT*rate));return a.slice(s,s+Math.round(len*rate))}}
 }catch{asked=null}
})()
function ready(){
 if(!Audio_)return null
 if(!ctx){
  // Sits alongside whatever else is playing, and stays quiet when a phone is on silent.
  try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch{}
  ctx=new Audio_({latencyHint:'interactive'})
 }
 return ctx
}
const was={}
function strike(kind,after=0,strong=1){
 const s=ctx.createBufferSource(),g=ctx.createGain(),p=PART[kind]??PART.down
 if(takes){
  let n=p[0]+Math.floor(Math.random()*p[1]);if(n===was[kind])n=p[0]+(n-p[0]+1)%p[1];was[kind]=n
  const id=n+'/'+p[2];if(!made[id]){const d=takes.cut(n,p[2]),b=ctx.createBuffer(1,d.length,takes.rate),f=Math.min(d.length,260);for(let i=0;i<f;i++)d[d.length-1-i]*=i/f;b.copyToChannel(d,0);made[id]=b}
  s.buffer=made[id];g.gain.value=p[3]*strong*(.84+Math.random()*.16);s.playbackRate.value=.965+Math.random()*.07
 }else{
  const id='~'+kind;if(!made[id]){const d=struck(ctx.sampleRate,KINDS[kind]??KINDS.down),b=ctx.createBuffer(1,d.length,ctx.sampleRate);b.copyToChannel(d,0);made[id]=b}
  s.buffer=made[id];g.gain.value=strong;s.playbackRate.value=.97+Math.random()*.06
 }
 s.connect(g).connect(ctx.destination);s.start(ctx.currentTime+after)
}
// Play one now. Presses may wake the sound up; ticks only join in once it is awake. True if it was heard straight away.
export function sound(kind,after=0,strong=1){
 if(!on)return false
 const now=performance.now(),soft=kind==='tick'||kind==='notch'
 if(soft&&!after&&(now-last<26||ctx?.state!=='running'))return false
 last=now
 try{const c=ready();if(!c)return false;if(c.state==='running'){strike(kind,after,strong);return true}c.resume().then(()=>strike(kind,after,strong),()=>{})}catch{}
 return false
}
export const sounding=()=>on
export function hush(value=on){
 on=!value;try{localStorage.setItem(KEY,on?'on':'off')}catch{}
 for(const b of document.querySelectorAll('[data-hush]'))paint(b)
 if(on){fetchTakes();sound('on');sound('off',.09)}
}
const paint=b=>{b.setAttribute('aria-pressed',String(on));b.title=on?'Clicks on':'Clicks off'}

// ---- going down and coming back ----
// A spring let go: past where it was, back, and still. As an easing, so that the browser runs it.
export function spring(damp=.32,rate=27,secs=.52,n=44){const d=rate*Math.sqrt(1-damp*damp),o=[];for(let i=0;i<=n;i++){const t=i/n*secs;o.push(i===n?1:1-Math.exp(-damp*rate*t)*(Math.cos(d*t)+damp*rate/d*Math.sin(d*t)))}return 'linear('+o.map(v=>+v.toFixed(3)).join(',')+')'}
const calm=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)'),BACK=globalThis.CSS?.supports?.('transition-timing-function','linear(0,1)')?spring():'cubic-bezier(.3,1.8,.5,1)'
const down=new Map
/** Everything goes in by about the same few pixels, whatever its size, and something wide tips towards the finger. */
export function sink(el,x,y){
 if(calm?.matches||!el.animate)return
 const c=getComputedStyle(el);if(c.display==='inline'||c.display==='contents')return
 const r=el.getBoundingClientRect(),long=Math.max(r.width,r.height);if(!long)return
 const s=1-Math.min(.105,10/long),to={scale:String(s)},from={scale:down.get(el)?.scale??'1'};down.get(el)?.a.cancel()
 if(long>150&&x!=null&&c.transform==='none'){const u=(x-r.left)/r.width*2-1,v=(y-r.top)/r.height*2-1,k=Math.min(5,900/long);to.transform=`perspective(${Math.round(long*2.2)}px) rotateX(${(-v*k).toFixed(2)}deg) rotateY(${(u*k).toFixed(2)}deg)`;from.transform='none'}
 down.set(el,{a:el.animate([from,to],{duration:74,easing:'cubic-bezier(.2,.7,.3,1)',fill:'forwards'}),to,scale:String(s)})
}
export function rise(el){
 const d=down.get(el);if(!d)return;down.delete(el);const end={scale:'1'};if(d.to.transform)end.transform='none'
 const from={...d.to};if(from.transform)end.transform=from.transform.replace(/-?[\d.]+deg/g,'0deg');el.animate([from,end],{duration:520,easing:BACK});d.a.cancel()
}
// A phone that can buzz gives a small knock too. On an iPhone that is a switch, out of sight, being thrown.
let pad=null
const knock=ms=>{try{if(navigator.vibrate)return void navigator.vibrate(ms);if(!matchMedia('(pointer: coarse)').matches)return;if(!pad){pad=document.createElement('label');pad.dataset.pad='';pad.style.display='none';pad.innerHTML='<input type="checkbox" switch tabindex="-1">';pad.addEventListener('click',e=>e.stopPropagation());document.body.append(pad)}pad.click()}catch{}}

// Listens to the whole page, so a page only has to load this. ticks: what gives a faint tick as the pointer arrives on it.
export function listen({ticks='[data-tick]'}={}){
 for(const b of document.querySelectorAll('[data-hush]')){if(!Audio_){b.hidden=true;continue}paint(b);b.addEventListener('click',()=>hush())}
 const key=e=>{const el=e.target.closest?.(PRESS);return el&&!el.closest('[data-pad]')&&!el.disabled?el:null},own=e=>e.target.closest?.('[data-hush]'),deep=el=>el.matches(DEEP)
 const idle=globalThis.requestIdleCallback??(f=>setTimeout(f,1200));if(!navigator.connection?.saveData)idle(()=>fetchTakes(),{timeout:4000})
 let p=null
 const go=()=>{p.went=true;sink(p.el,p.x,p.y);if(p.mouse||ctx?.state==='running')p.heard=own({target:p.el})||sound(deep(p.el)?'deep':'down')||p.mouse},let_=quiet=>{if(!p)return;clearTimeout(p.wait);const q=p;if(q.went)rise(q.el);if(quiet)p=null}
 addEventListener('pointerdown',e=>{
  if(e.button)return;const el=key(e);if(!el)return;let_(true);p={el,id:e.pointerId,x:e.clientX,y:e.clientY,mouse:e.pointerType==='mouse'}
  // A finger may only be scrolling, so a touch waits a moment to see.
  if(p.mouse)go();else p.wait=setTimeout(()=>p&&!p.went&&go(),42)
 },{capture:true,passive:true})
 addEventListener('pointermove',e=>{if(p&&!p.mouse&&e.pointerId===p.id&&Math.hypot(e.clientX-p.x,e.clientY-p.y)>10)let_(true)},{capture:true,passive:true})
 addEventListener('pointercancel',()=>let_(true),{capture:true,passive:true})
 addEventListener('pointerup',e=>{if(!p||e.pointerId!==p.id)return;clearTimeout(p.wait);const q=p,quick=!q.went;/* a tap can be over before it has gone down: give it time to */if(quick){go();setTimeout(()=>rise(q.el),80)}else rise(q.el);if(q.heard&&!own({target:q.el}))sound(deep(q.el)?'lift':'up',quick?.075:0);q.up=e.timeStamp;setTimeout(()=>{if(p===q)p=null},400)},{capture:true,passive:true})
 addEventListener('click',e=>{if(!e.isTrusted)return;const el=key(e);if(!el)return;const q=p;p=null;if(!own(e)&&!(q?.heard)){const d=deep(el);sound(d?'deep':'down');sound(d?'lift':'up',.08)}if(!q){sink(el);setTimeout(()=>rise(el),90)}if(!q?.mouse)knock(9)},true)
 let over=null
 addEventListener('pointerover',e=>{if(e.pointerType!=='mouse')return;const t=e.target.closest?.(ticks)??null;if(t&&t!==over)sound('tick');over=t},{passive:true})
 const notch=new WeakMap
 addEventListener('input',e=>{const r=e.target;if(r.type!=='range')return;const at=Math.round((r.value-r.min)/((r.max||100)-r.min)*28);if(notch.get(r)!==at){if(notch.has(r))sound('notch');notch.set(r,at)}},true)
 addEventListener('visibilitychange',()=>{if(document.hidden&&ctx?.state==='running')ctx.suspend().catch(()=>{})})
}
