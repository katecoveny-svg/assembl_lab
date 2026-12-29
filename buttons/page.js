// Satisfying buttons: the page. The board and everything on it is drawn in scene.js; here are the fingers, the keyboard and the sounds.
import {quiet} from '../shared/quiet/quiet.mjs?v=2'
import {sounding} from '/agency-home/showcase/click.js?v=2'
import {open} from './scene.min.js?v=3'
const $=id=>document.getElementById(id),q=new URLSearchParams(location.search),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,coarse=matchMedia('(pointer: coarse)').matches,low=q.get('quality')==='low'||coarse&&Math.min(innerWidth,innerHeight)<700

// ---- the sounds: one small file, every take in its own slot (tools/sounds/make_board.py) ----
export const SLOT=.3,TAKES={thock:[0,4,.148],'thock-up':[4,4,.076],'switch-on':[8,3,.112],'switch-off':[11,3,.125],rattle:[14,2,.035],detent:[16,7,.05],pop:[23,5,.058],film:[28,2,.081],fill:[30,3,.098],squelch:[33,3,.207],boing:[36,3,.274],plop:[39,4,.141],'plop-up':[43,3,.104],glass:[46,2,.199],clink:[48,4,.192],brush:[52,4,.205],soft:[56,3,.083],lock:[59,3,.078],home:[62,2,.275],again:[64,2,.227]}
const Sound=window.AudioContext||window.webkitAudioContext;let ctx=null,tape=null,out=null,asked=null,roll=null;const made={},was={},when={}
const fetchTape=()=>asked??=(async()=>{try{const r=await fetch('sounds.mp3?v=1');if(!r.ok)throw r.status;const raw=await r.arrayBuffer(),b=await new Promise((ok,no)=>{const p=new OfflineAudioContext(1,1,44100).decodeAudioData(raw,ok,no);p?.then?.(ok,no)}),a=b.getChannelData(0);let first=0;while(first<a.length&&Math.abs(a[first])<.05)first++;tape={a,rate:b.sampleRate,from:first-Math.round(b.sampleRate*.0014)}}catch{asked=null}})()
function wakeSound(){
 if(!Sound||!sounding())return false
 try{
  if(!ctx){try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch{}
   ctx=new Sound({latencyHint:'interactive'});const c=ctx.createDynamicsCompressor();c.threshold.value=-9;c.ratio.value=5;c.attack.value=.002;c.release.value=.09;out=ctx.createGain();out.gain.value=.9;out.connect(c).connect(ctx.destination)
   // a marble on plaster: a low, dull rumble that is only there while it moves
   const n=ctx.sampleRate,b=ctx.createBuffer(1,n,n),d=b.getChannelData(0);let y=0;for(let i=0;i<n;i++){y=y*.96+(Math.random()*2-1)*.12;d[i]=y}const s=ctx.createBufferSource(),f=ctx.createBiquadFilter();roll=ctx.createGain();roll.gain.value=0;s.buffer=b;s.loop=true;f.type='bandpass';f.frequency.value=620;f.Q.value=.8;s.connect(f).connect(roll).connect(out);s.start()}
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
 }catch{return false}
 return true
}
let petal=0
function play(kind,k=1,name='',pan=0){
 if(kind==='lock')petal=petal%5+1;else if(kind==='home')petal=0
 buzz(kind,k);if(!tape||!ctx||!sounding()||ctx.state==='closed')return
 const p=TAKES[kind];if(!p)return;const now=performance.now(),gap={brush:120,detent:18,clink:26,fill:14}[kind]||8;if(now-(when[kind]||0)<gap)return;when[kind]=now
 let n=p[0]+Math.floor(Math.random()*p[1]);if(n===was[kind])n=p[0]+(n-p[0]+1)%p[1];was[kind]=n
 const id=n;if(!made[id]){const s=tape.from+Math.round(n*SLOT*tape.rate),d=tape.a.slice(Math.max(0,s),s+Math.round(p[2]*tape.rate)),f=Math.min(d.length,240);for(let i=0;i<f;i++)d[d.length-1-i]*=i/f;const b=ctx.createBuffer(1,d.length,tape.rate);b.copyToChannel(d,0);made[id]=b}
 const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=made[id];s.playbackRate.value=kind==='lock'?[1,1,1.125,1.25,1.5,1.667][petal]:kind==='home'?1:.96+Math.random()*.08;g.gain.value=k*(.86+Math.random()*.14);s.connect(g);let to=g;if(ctx.createStereoPanner){const w=ctx.createStereoPanner();w.pan.value=Math.max(-.7,Math.min(.7,pan*.6));g.connect(w);to=w}to.connect(out);s.start()
}
// a phone that can buzz knocks back
const BUZZ={thock:14,'switch-on':18,'switch-off':18,detent:5,pop:11,squelch:9,plop:8,lock:9,home:26,clink:6}
function buzz(kind,k){const m=BUZZ[kind];if(m&&coarse&&k>.7)try{navigator.vibrate?.(m)}catch{}}

// ---- the board ----
const view=$('view'),hands=$('hands');let scene=null,DPR=Math.min(devicePixelRatio||1,2),slow=0,quick=0,seen=true
const say=(kind,k,name)=>{const s=name&&scene?scene.spot(name):null;play(kind,k,name,s?(s.x+s.w/2)/innerWidth*2-1:0);tell()}
async function start(webgl=q.has('webgl')){
 let canvas=view.querySelector('canvas');if(canvas.dataset.used){const c=canvas.cloneNode(false);canvas.replaceWith(c);canvas=c}canvas.dataset.used=1
 try{const s=await open(canvas,{low,webgl,calm:reduced,say});s.resize(innerWidth,innerHeight,DPR);await s.first?.();s.lost=()=>{scene=null;start(true).catch(()=>{})};return scene=s}
 catch(e){if(webgl)throw e;console.warn('WebGPU did not hold here, so this is WebGL 2',e);return start(true)}
}
const ready=start(),ui=quiet({name:'Satisfying buttons',line:'Press everything.',more:['#notes>*'],wait:ready.then(()=>({}))});ui.right.prepend($('hush'))
addEventListener('resize',()=>{scene?.resize(innerWidth,innerHeight,DPR);place()})
document.addEventListener('visibilitychange',()=>{seen=!document.hidden;if(document.hidden&&ctx?.state==='running')ctx.suspend().catch(()=>{});else if(ctx&&!document.hidden)ctx.resume().catch(()=>{})})

// ---- fingers: as many as you have ----
const at=e=>[e.clientX,e.clientY]
view.addEventListener('pointerdown',e=>{if(e.button||!scene)return;wakeSound();fetchTape();const n=scene.down(e.pointerId,...at(e));if(!n)return;try{view.setPointerCapture(e.pointerId)}catch{}view.classList.add('down');view.dataset.over=n;ui.touch()})
view.addEventListener('pointermove',e=>{if(!scene)return;for(const m of e.getCoalescedEvents?.().slice(-3)??[e])scene.move(e.pointerId,m.clientX,m.clientY);if(e.pointerType==='mouse'){const n=scene.hover(...at(e));if(!e.buttons){if(n)view.dataset.over=n;else delete view.dataset.over}}})
for(const n of['pointerup','pointercancel'])view.addEventListener(n,e=>{if(!scene)return;wakeSound();scene.up(e.pointerId);view.classList.remove('down');if(e.pointerType!=='mouse')delete view.dataset.over;tell()})
view.addEventListener('pointerleave',()=>scene?.hover(-1,-1))
view.addEventListener('contextmenu',e=>e.preventDefault())
let spun=0;view.addEventListener('wheel',e=>{if(!scene||scene.find(...at(e))!=='dial')return;e.preventDefault();spun+=e.deltaY;while(Math.abs(spun)>=32){scene.turn('dial',Math.sign(spun));spun-=Math.sign(spun)*32}},{passive:false})

// ---- the real buttons, for a keyboard or a screen reader ----
const real={},el=(t,a)=>{const e=document.createElement(t);for(const k in a)e.setAttribute(k,a[k]);return e}
function build(){
 const press=(n,label,extra={})=>{const b=el('button',{type:'button','aria-label':label,...extra});let on=false,byKey=false;const down=()=>{if(on)return;on=true;wakeSound();fetchTape();scene.press(n,(Math.random()-.5)*.2,(Math.random()-.5)*.2);ui.touch()},up=()=>{if(!on)return;on=false;scene.release(n);tell()}
  b.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){byKey=true;down();e.preventDefault()}else if(e.key===' '||e.key==='Enter')e.preventDefault()});b.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter'){up();e.preventDefault();setTimeout(()=>byKey=false,50)}});b.addEventListener('blur',up);b.addEventListener('click',()=>{if(byKey)return;down();setTimeout(up,n==='bloom'?1500:160)});return b}
 const range=(label,min,max,value,go)=>{const r=el('input',{type:'range','aria-label':label,min,max,step:1,value});let was=+value;r.addEventListener('input',()=>{wakeSound();fetchTape();go(+r.value,was);was=+r.value;ui.touch()});r.sync=v=>{was=v;r.value=v};return r}
 Object.assign(real,{jelly:press('jelly','Jelly'),toggle:press('toggle','Daylight',{role:'switch','aria-checked':'true'}),dial:range('Where the sun is',0,23,21,(v,w)=>scene.turn('dial',Math.round(v-w))),key:press('key','Key'),metal:press('metal','Liquid metal'),wrap:press('wrap','Bubble wrap'),wool:press('wool','Wool'),bead:range('How warm the light is',0,10,4,(v,w)=>scene.turn('bead',Math.sign(v-w)*.55)),bloom:press('bloom','Flower. Hold to put it together')})
 // for these two, a press is the next bubble, or a stroke
 real.wrap.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){scene.pop();e.stopImmediatePropagation();e.preventDefault()}},true)
 for(const n in real)hands.append(real[n]);hands.hidden=false;place()
}
function place(){if(!scene)return;for(const n in real){const s=scene.spot(n);Object.assign(real[n].style,{left:s.x+'px',top:s.y+'px',width:s.w+'px',height:s.h+'px'})}}
function tell(){if(!scene||!real.toggle)return;const s=scene.state();real.toggle.setAttribute('aria-checked',String(!!s.day));real.dial.sync(((s.sun%24)+24)%24);real.bead.sync(Math.round(s.warm*10));real.wrap.setAttribute('aria-label',`Bubble wrap, ${s.left} left`)}

// ---- time ----
let before=0,gaps=[];function tick(now){
 requestAnimationFrame(tick);if(!scene||!seen)return
 const drew=scene.draw(now/1000),gap=now-before;before=now;const r=scene.it.bead?.rolling||0;if(roll&&ctx)roll.gain.setTargetAtTime(Math.min(.5,r*.32),ctx.currentTime,.03)
 // if this machine cannot keep up at full sharpness, give up a little of it
 if(drew&&gap<200){gaps.push(gap);if(gaps.length>=50){gaps.sort((a,b)=>a-b);const m=gaps[25];gaps=[];if(m>25&&DPR>1&&!q.has('sharp')){DPR=Math.max(1,DPR*.8);scene.resize(innerWidth,innerHeight,DPR)}}}
}
ready.then(async s=>{build();s.draw(performance.now()/1000,{force:true});requestAnimationFrame(tick);requestAnimationFrame(()=>view.classList.add('on'));(window.requestIdleCallback??(f=>setTimeout(f,900)))(()=>fetchTape());if(!reduced&&!q.has('still'))setTimeout(()=>s.wave('jelly',.62),650)},e=>console.warn(e))
if(q.has('debug'))window.board={get scene(){return scene},play}
