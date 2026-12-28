// click.js   the small sounds under your finger: a press, its release, a faint tick as the pointer passes along a list or a slider crosses a
// notch. Worked out on the spot: no tune, nothing to download. Nothing sounds until something has been pressed, and one button turns it off.
const KEY='assembl-click',PRESS='a[href],button,summary,[role=button],[role=tab],label:has(input[type=radio],input[type=checkbox])'
// A small wooden key landing: a few notes that die away almost at once, with a breath of noise at the front. Hertz, loudness, seconds to fall away.
const WOOD=[[296,.62,.017],[838,.8,.0105],[1712,.56,.007],[2980,.3,.0046],[4760,.13,.003]]
const KINDS={down:[1,1,1],up:[1.36,.46,.8],tick:[1.92,.15,.62],notch:[1.62,.2,.6]}
let ctx=null,made={},on=true,last=0,pressed=0
try{on=localStorage.getItem(KEY)!=='off'}catch{}
const Audio_=globalThis.AudioContext||globalThis.webkitAudioContext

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
function ready(){
 if(!Audio_)return null
 if(!ctx){
  // Sits alongside whatever else is playing, and stays quiet when a phone is on silent.
  try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch{}
  ctx=new Audio_({latencyHint:'interactive'})
  for(const k in KINDS){const d=struck(ctx.sampleRate,KINDS[k]),b=ctx.createBuffer(1,d.length,ctx.sampleRate);b.copyToChannel(d,0);made[k]=b}
 }
 return ctx
}
function strike(kind,after=0){
 const s=ctx.createBufferSource();s.buffer=made[kind];s.playbackRate.value=.97+Math.random()*.06;s.connect(ctx.destination);s.start(ctx.currentTime+after)
}
// Play one now. Presses may wake the sound up; ticks only join in once it is awake.
export function sound(kind,after=0){
 if(!on)return
 const now=performance.now(),soft=kind==='tick'||kind==='notch'
 if(soft&&(now-last<34||ctx?.state!=='running'))return
 last=now
 try{const c=ready();if(!c)return;if(c.state==='running')strike(kind,after);else c.resume().then(()=>strike(kind,after),()=>{})}catch{}
}
export const sounding=()=>on
export function hush(value=on){
 on=!value;try{localStorage.setItem(KEY,on?'on':'off')}catch{}
 for(const b of document.querySelectorAll('[data-hush]'))paint(b)
 if(on){sound('down');sound('up',.075)}
}
const paint=b=>{b.setAttribute('aria-pressed',String(on));b.title=on?'Clicks on':'Clicks off'}

// Listens to the whole page, so a page only has to load this. ticks: what gives a faint tick as the pointer arrives on it.
export function listen({ticks='[data-tick]'}={}){
 for(const b of document.querySelectorAll('[data-hush]')){if(!Audio_){b.hidden=true;continue}paint(b);b.addEventListener('click',()=>hush())}
 const key=e=>e.target.closest?.(PRESS),own=e=>e.target.closest?.('[data-hush]')
 addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button===0&&key(e)&&!own(e)){pressed=e.timeStamp;sound('down')}},{capture:true,passive:true})
 // A finger may only be scrolling, so a touch sounds once it turns out to be a press.
 addEventListener('click',e=>{if(!key(e)||own(e))return;if(pressed){pressed=0;sound('up')}else{sound('down');sound('up',.07)}},true)
 let over=null
 addEventListener('pointerover',e=>{if(e.pointerType!=='mouse')return;const t=e.target.closest?.(ticks)??null;if(t&&t!==over)sound('tick');over=t},{passive:true})
 const notch=new WeakMap
 addEventListener('input',e=>{const r=e.target;if(r.type!=='range')return;const at=Math.round((r.value-r.min)/((r.max||100)-r.min)*28);if(notch.get(r)!==at){if(notch.has(r))sound('notch');notch.set(r,at)}},true)
 addEventListener('visibilitychange',()=>{if(document.hidden&&ctx?.state==='running')ctx.suspend().catch(()=>{})})
}
