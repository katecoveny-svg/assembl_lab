import {harbour} from './harbour.mjs?v=reef5'
import {chapters,frame,duration,clamp} from './voyage.mjs?v=reef4'
import {renderer} from './renderer.mjs?v=reef5'
import {build} from './coast.mjs?v=reef5'

const $=id=>document.getElementById(id),canvas=$('c')
const params=new URLSearchParams(location.search)
const read=(key,def,a,b)=>params.has(key)&&isFinite(+params.get(key))?clamp(+params.get(key),a,b):def
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
const state={yaw:read('yaw',0,-7,7),pitch:read('pitch',0,-1.45,1.45),zoom:read('zoom',1,.72,2.6),
  light:read('light',.25,0,1),swell:read('swell',1,.15,1.75),shoal:read('shoal',1,0,1)}
const posters=['breach','dive','kelp','pair','sunset']
let t=read('at',reduced?3.3:0,0,52),playing=!reduced&&!params.has('at'),gallery=false
let current=-1,last=0,dirty=true,engine,scale=1,prev=0,slow=0,fast=0
let audio,muted=true
$('light').value=state.light*100;$('swell').value=state.swell*100;$('shoal').checked=!!state.shoal
function centre(){state.yaw=state.pitch=0;state.zoom=1;dirty=true}
function redraw(){dirty=true}
function update(){
  const idx=t<8?0:t<21?1:t<31?2:t<46.9?3:4
  if(idx!==current){
    current=idx
    document.querySelector('#title h2').textContent=chapters[idx][0]
    Array.from($('shots').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===idx))
    const nav=$('shots'),active=nav.children[idx]
    if(active)nav.scrollLeft=active.offsetLeft+active.offsetWidth/2-nav.offsetWidth/2
    if(gallery){
      $('still').src=posters[idx]+'.svg'
      $('still').alt=chapters[idx][2]
    }
  }
  $('clock').value=t
  $('timer').textContent=String(Math.floor(t)).padStart(2,'0')+' / 52 s'
  $('play').textContent=playing?'Ⅱ':'▶'
  $('play').setAttribute('aria-label',playing?'Pause':t>=duration?'Replay':'Play')
  $('reset').hidden=gallery||!(state.yaw||state.pitch||state.zoom!==1)
}
function shot(i){
  t=chapters[i][1];playing=false;centre();update()
}
chapters.forEach(([name],i)=>{
  const button=document.createElement('button')
  const number=document.createElement('span');number.textContent='0'+(i+1)
  button.append(number,name);button.onclick=()=>shot(i)
  $('shots').append(button)
})
$('play').onclick=()=>{if(t>=duration)t=0;playing=!playing;last=0;dirty=true;update()}
$('reset').onclick=centre
$('clock').oninput=e=>{playing=false;t=+e.target.value;dirty=true;update()}
$('full').hidden=!document.fullscreenEnabled
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('scene').requestFullscreen()
const coast=harbour({redraw,params,closeEditor(){if(!$('settings').hidden)panel(false)}})
function panel(on){
  if(on)coast.close()
  $('settings').hidden=!on;$('edit').setAttribute('aria-expanded',on)
  $(on?'close':'edit').focus()
}
$('edit').onclick=()=>panel(true);$('close').onclick=()=>panel(false)
function settings(e){
  if(e?.target===$('light'))coast.unlink()
  state.swell=$('swell').value/100;state.light=$('light').value/100;state.shoal=+$('shoal').checked
  $('lightVal').textContent=state.light<.15?'Sunset':state.light<.47?'Golden hour':state.light<.8?'Morning':'Daylight'
  $('swellVal').textContent=state.swell.toFixed(2)+'×'
  dirty=true
}
$('settings').oninput=settings;settings()
$('share').onclick=async()=>{
  const url=new URL(location.href)
  url.search=new URLSearchParams({at:t.toFixed(2),...Object.fromEntries(Object.entries(state).map(([k,v])=>[k,v.toFixed(4)]))})
  if(coast.timestamp())url.searchParams.set('coast',coast.timestamp())
  try{await navigator.clipboard.writeText(url.href);$('share').textContent='View copied'}
  catch{prompt('Copy this view',url.href)}
  setTimeout(()=>$('share').textContent='Copy this view',2200)
}
const pointers=new Map()
function separation(){
  const [a,b]=pointers.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)}
canvas.onpointermove=e=>{
  const old=pointers.get(e.pointerId)
  if(!old)return
  if(pointers.size===2){
    const before=separation();pointers.set(e.pointerId,e)
    state.zoom=clamp(state.zoom*separation()/Math.max(1,before),.72,2.6)
  }else{
    state.yaw=clamp(state.yaw-(e.clientX-old.clientX)*.003/state.zoom,-7,7)
    state.pitch=clamp(state.pitch+(e.clientY-old.clientY)*.003/state.zoom,-1.4,1.4)
    pointers.set(e.pointerId,e)
  }
  dirty=true
}
canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>pointers.delete(e.pointerId)
canvas.ondblclick=centre
canvas.onwheel=e=>{e.preventDefault();state.zoom=clamp(state.zoom*Math.exp(-e.deltaY*.001),.72,2.6);dirty=true}
addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('settings').hidden){panel(false);return}
  if(e.metaKey||e.ctrlKey||e.altKey||e.target.matches('input,select,textarea'))return
  if(/^[1-5]$/.test(e.key))return shot(+e.key-1)
  if(gallery)return
  if(e.code==='Space'&&!e.target.closest('button,a')){e.preventDefault();$('play').click()}
  if(e.key==='r'||e.key==='R')centre()
  if(e.key.startsWith('Arrow')&&e.target===canvas){
    e.preventDefault()
    state.yaw=clamp(state.yaw+({ArrowLeft:-.09,ArrowRight:.09}[e.key]||0),-7,7)
    state.pitch=clamp(state.pitch+({ArrowUp:.09,ArrowDown:-.09}[e.key]||0),-1.4,1.4)
    dirty=true
  }
})
// Locally synthesised wind, wash and low calls, only after explicit opt-in.
$('sound').onclick=async()=>{
  try{
    if(!audio){
      const ctx=new AudioContext(),wash=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
      const master=ctx.createGain(),tone=ctx.createOscillator(),call=ctx.createGain()
      const buf=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate)
      const a=buf.getChannelData(0)
      for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
      wash.buffer=buf;wash.loop=true;wash.connect(filter).connect(master)
      tone.connect(call).connect(master);master.gain.value=0;master.connect(ctx.destination)
      wash.start();tone.start()
      audio={ctx,master,call,filter,tone}
    }
    await audio.ctx.resume()
    muted=!muted;$('sound').textContent=muted?'Sound off':'Sound on'
    $('sound').setAttribute('aria-pressed',!muted);dirty=true
  }catch{$('sound').textContent='No audio';$('sound').disabled=true}
}
function listen(immersed){
  if(!audio)return
  const {ctx,master,call,tone,filter}=audio,now=ctx.currentTime
  master.gain.setTargetAtTime(muted||!playing||document.hidden||gallery?0:.17+.32*Math.exp(-((t-5.4)**2)*2),now,.12)
  filter.frequency.setTargetAtTime(immersed?243:920+230*Math.sin(t*1.84),now,.18)
  tone.frequency.setTargetAtTime(101+27*Math.cos(t*1.1)+8*Math.sin(t*2.38),now,.17)
  call.gain.setTargetAtTime(immersed?.18*Math.max(0,Math.cos(t*.81))**4:0,now,.28)
}
document.addEventListener('visibilitychange',()=>{last=prev=0;listen(t>8&&t<47);dirty=true})
addEventListener('resize',redraw)
function fallback(){
  gallery=true;playing=false;current=-1;listen(false)
  $('scene').classList.add('gallery');$('fallback').hidden=false;$('engine').textContent='Five rendered views'
  $('settings').hidden=true;$('still').hidden=false;update()
}
function tick(now){
  if(gallery)return
  requestAnimationFrame(tick)
  if(document.hidden)return
  const dt=last?Math.min(.12,(now-last)/1000):0
  last=now
  if(!dirty&&!playing)return
  if(playing){
    t+=dt*Number($('speed').value)
    if(t>=duration){t=$('loop').checked?0:duration;playing=t===0}
    const elapsed=now-prev
    slow=elapsed>51?slow+1:0;fast=elapsed<22?fast+1:0
    if(slow>8){scale=Math.max(.57,scale*.84);slow=0}
    if(fast>100){scale=Math.min(1,scale+.08);fast=0}
  }
  prev=now
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const density=Math.min(devicePixelRatio,2,Math.sqrt(2560000/(w*h)))*(playing?scale:1)
  if(canvas.width!==Math.round(w*density)||canvas.height!==Math.round(h*density)){
    canvas.width=Math.round(w*density);canvas.height=Math.round(h*density)
  }
  const view=frame(t,w/h,{...state,...coast.scene()})
  try{engine.draw(view)}catch(error){console.error(error);fallback();return}
  if(!$('still').hidden)$('still').hidden=true
  listen(view[20]>0);update();dirty=false
}
update()
try{
  const geometry=build(matchMedia('(pointer:coarse)').matches||innerWidth<780)
  engine=await renderer(canvas,geometry,fallback,params.has('gl'))
  $('engine').textContent=engine.name
  requestAnimationFrame(tick)
}catch(error){console.warn(error);fallback()}
