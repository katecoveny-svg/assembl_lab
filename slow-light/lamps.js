// Room lamplight: the page. The room and its light are drawn by room/slow.min.js (src/). This keeps the time: how far the light of each lamp has
// gone, or the dark behind it, which is all the room needs to know. Tap a lamp and it sets off at walking pace; drag, and it is pulled back into
// the lamp; let go, and it carries on. Touch anything else and room/ask.min.js, beside the page, works out how the light got there.
import {quiet,ICON} from '/shared/quiet/quiet.mjs?v=2'
import {sceneSharpness} from '/shared/sharp/sharp.mjs?v=1'
import {closer} from '/agency-home/showcase/closer.js?v=1'
import {sum} from './sum.js?v=1'
const $=id=>document.getElementById(id),clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),ease=x=>x<0?0:x>1?1:x*x*(3-2*x),ask_=new URLSearchParams(location.search)
const hold=$('hold'),view=()=>hold.querySelector('canvas:not(#ways)'),ways=$('ways'),ink=ways.getContext('2d'),calm=matchMedia('(prefers-reduced-motion: reduce)').matches,low=matchMedia('(pointer:coarse)').matches||innerWidth<780
// Light goes this far in a billionth of a second (metres). Here it goes at a walk (metres a second), and it is followed this far.
const PACE=1.5,LONG=20,NAMES=['The sofa lamp','The globe lamps','The paper lantern','The kitchen lights'],SEEN={1:[3],2:[0,1],3:[2]},SPOTS=[[2,'Sofa'],[3,'Table'],[1,'Kitchen']]

let scene=null,meta=null,job=0,last=0,clock=40,rate=1,size='',scale=1
let place=2,from=2,to=2,walk=1,px=0,py=0,dx=0,dy=0
// before: which lamps were on already. events: what has been switched since, and how far light had gone when it was.
let before=[1,1,1,1],events=[],gone=0,playing=false,grab=null,ebb=0,told=0
let found=null,curve=null,worker=null,asking=0,waiting=null
const hand=closer(document.body,hold,()=>wake()),fingers=new Set()

const now=i=>{let v=before[i];for(const e of events)if(e.lamp===i&&e.at<=gone+1e-6)v=e.to;return v}
const latest=()=>events.at(-1),went=()=>events.length?gone-latest().at:0,over=()=>!events.length||went()>=LONG-1e-6
// How far each lamp's light has gone, and how far behind it the dark, if it has been put out again.
function reach(){
 const on=[],off=[];for(let i=0;i<4;i++){let a=before[i]?99:-9,b=-9;for(const e of events)if(e.lamp===i&&e.at<=gone+1e-6){if(e.to){a=gone-e.at;b=-9}else b=gone-e.at}on.push(a);off.push(b)}
 return [on,off]
}
function press(i,to_){
 const next=to_??(now(i)?0:1)
 if(over()||events.some(e=>e.lamp===i)){before=[0,1,2,3].map(now);if(to_!==undefined)before[i]=1-to_;events=[{lamp:i,to:next,at:0}];gone=0}
 else{events=events.filter(e=>e.at<=gone);events.push({lamp:i,to:next,at:gone})}
 playing=true;ebb=0;marks();wake();return next
}
const flick=i=>{leave();ui.sound(press(i)?'on':'off');ui.touch()}
function marks(){for(const b of $('rings').children)b.setAttribute('aria-pressed',!!now(+b.dataset.lamp));$('rings').classList.toggle('busy',events.length&&!over()||!!found);hold.setAttribute('aria-valuenow',clamp(went(),0,LONG).toFixed(1));hold.setAttribute('aria-valuetext',events.length?went().toFixed(1)+' metres from '+NAMES[latest().lamp].toLowerCase():'')}

// ---- the one line: how far, then what else there is to do, once each
let line='';const tell=(t,ms=0)=>{if(t===line)return;line=t;ui.say(t,ms);if(ms)setTimeout(()=>{if(line===t)line=''},ms)}
function reading(){if(!events.length||found)return;const d=clamp(went(),0,LONG);if(playing||grab?.on||ebb)tell(d.toFixed(1)+(latest().to?' m':' m of dark'))}
function hint(){const t=['Drag to pull it back.','Now touch a wall.'][told];told++;t?tell(t,5200):tell('')}

// ---- pulling the light back
function pull(){if(!events.length){const i=SEEN[to].find(now)??SEEN[to][0];before=[0,1,2,3].map(now);before[i]=0;events=[{lamp:i,to:1,at:0}];gone=LONG}return went()}
hold.addEventListener('pointerdown',e=>{ui.touch();fingers.add(e.pointerId);if(ebb){ebb=0;playing=true}grab=!scene||e.button||fingers.size>1?null:{id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp,on:false,from:0}})
addEventListener('pointermove',e=>{
 if(!grab||e.pointerId!==grab.id)return;const x=e.clientX-grab.x
 if(!grab.on){if(Math.abs(x)<10||Math.abs(x)<Math.abs(e.clientY-grab.y))return;leave();grab.on=true;grab.from=pull();grab.x=e.clientX;told=Math.max(told,1);return}
 gone=latest().at+clamp(grab.from+x/(innerWidth*(innerWidth<innerHeight?1.05:.72))*LONG,0,LONG);playing=false;marks();wake()
},{passive:true})
for(const n of['pointerup','pointercancel'])addEventListener(n,e=>{fingers.delete(e.pointerId);if(grab?.id===e.pointerId){const g=grab;setTimeout(()=>{if(grab===g)grab=null},0);if(g.on){playing=true;wake()}}})
hold.addEventListener('keydown',e=>{const step={ArrowRight:.5,ArrowUp:.5,ArrowLeft:-.5,ArrowDown:-.5,PageUp:3,PageDown:-3,Home:-99,End:99}[e.key];if(!step||!scene)return;e.preventDefault();leave();pull();gone=latest().at+clamp(went()+step,0,LONG);playing=false;ebb=0;marks();tell(went().toFixed(1)+(latest().to?' m':' m of dark'),2400);wake()})
function go(n){if(n===to)return;leave();from=place;to=n;walk=0;wake()}

// ---- touching something
hold.addEventListener('click',e=>{
 if(!scene||walk<1||grab?.on||grab&&(Math.hypot(e.clientX-grab.x,e.clientY-grab.y)>9||e.timeStamp-grab.t>700))return
 const r=hold.getBoundingClientRect(),a=(e.clientX-r.left)/r.width,b=(e.clientY-r.top)/r.height
 for(const i of SEEN[to])for(const p of meta.lamps[i].balls){const q=scene.project(p.slice(0,3),[]);if(q[2]>0&&Math.hypot((q[0]/q[2]+1)/2*r.width-a*r.width,(1-q[1]/q[2])/2*r.height-b*r.height)<34){flick(i);return}}
 touch(a,b)
})
function whose(){for(const e of [...events].reverse())if(e.to&&now(e.lamp))return e.lamp;const on=[0,1,2,3].filter(now);return on.find(i=>SEEN[to].includes(i))??on[0]??SEEN[to][0]}
function touch(a,b){
 const ray=scene.aim(a,b);if(!ray)return
 told=9;begin();waiting={id:++asking,ray,lamp:whose()};if(worker?.ready)worker.postMessage(waiting);else tell('One moment.')
}
function begin(){
 if(worker)return
 worker=new Worker(new URL('room/ask.min.js?v=1',import.meta.url),{type:'module'})
 worker.onerror=()=>{tell('This browser can’t follow the light back.',4000);worker=null}
 worker.onmessage=({data:m})=>{
  if(m.ready){worker.ready=true;if(waiting)worker.postMessage(waiting);return}
  if(m.id!==asking)return
  const lamp=waiting?.lamp??0;waiting=null
  if(!m.found){leave();tell(m.error?'Try another spot.':'That’s outside.',2600);return}
  show(m.found,lamp)
 }
 const meshes=scene.home.root.children.filter(o=>o.name&&meta.parts[o.name]).map(o=>({key:o.name,pos:o.geometry.attributes.position.array.slice(),idx:o.geometry.index.array.slice()}))
 worker.postMessage({room:{meshes,parts:meta.parts,lamps:meta.lamps}},meshes.flatMap(m=>[m.pos.buffer,m.idx.buffer]))
}
const bright=c=>c.map(v=>Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055))),lift=c=>{const m=Math.max(...c),k=.62/Math.max(m,.02);return bright(c.map(v=>Math.min(1,v*k*.8+.10)))}
function show(f,lamp){
 found=f;f.say=sum(f);tell(f.say)
 // Each way the light came, with how far along it every corner is.
 f.lines=f.paths.map(p=>{const at=[0];for(let i=3;i<p.points.length;i+=3)at.push(at.at(-1)+Math.hypot(p.points[i]-p.points[i-3],p.points[i+1]-p.points[i-2],p.points[i+2]-p.points[i-1]));return {points:p.points,at,colour:p.rgb?lift(p.rgb):[255,226,180],clip:[]}})
 const[x,y,z]=f.spot,k=Math.abs(f.normal[1])>.9?[1,0,0]:[0,1,0],u=cross(f.normal,k),v=cross(f.normal,u);f.ring=[];for(let i=0;i<=40;i++){const a=i/40*Math.PI*2;for(let e=0;e<3;e++)f.ring.push([x,y,z][e]+(u[e]*Math.cos(a)+v[e]*Math.sin(a))*.085)}
 curve=f.curve;press(lamp,1)
}
const cross=(a,b)=>{const c=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],l=Math.hypot(...c);return c.map(v=>v/l)}
function leave(){asking++;waiting=null;if(!found)return;found=curve=null;line='';marks();draw()}
addEventListener('keydown',e=>{if(e.key==='Escape'&&found){leave();tell('');wake()}})

// The ways the light came, growing at the speed the light does.
const bead=(()=>{const c=document.createElement('canvas');c.width=c.height=48;const g=c.getContext('2d'),r=g.createRadialGradient(24,24,0,24,24,24);r.addColorStop(0,'rgba(255,244,222,1)');r.addColorStop(.16,'rgba(255,232,196,.95)');r.addColorStop(.34,'rgba(255,200,130,.32)');r.addColorStop(1,'rgba(255,180,100,0)');g.fillStyle=r;g.fillRect(0,0,48,48);return c})()
let marked=false
function draw(){
 const w=hold.clientWidth,h=hold.clientHeight,k=Math.min(devicePixelRatio,2);if(!found){if(marked){ink.clearRect(0,0,ways.width,ways.height);marked=false}return}
 if(ways.width!==Math.round(w*k)||ways.height!==Math.round(h*k)){ways.width=Math.round(w*k);ways.height=Math.round(h*k)}
 ink.setTransform(k,0,0,k,0,0);ink.clearRect(0,0,w,h);ink.lineCap=ink.lineJoin='round';marked=true
 const X=(x,q)=>(x/q+1)/2*w,Y=(y,q)=>(1-y/q)/2*h,NEAR=.12,d=went(),heads=[]
 for(const l of found.lines){
  const c=scene.project(l.points,l.clip),end=l.at.at(-1),done=d>=end;if(d<=0)continue
  ink.strokeStyle=`rgba(${l.colour},${done?.5:.88})`;ink.lineWidth=done?1.3:1.9;ink.beginPath();let pen=false
  for(let i=0;i<l.at.length-1&&l.at[i]<d;i++){
   const f=Math.min(1,(d-l.at[i])/(l.at[i+1]-l.at[i])),o=i*3;let ax=c[o],ay=c[o+1],aw=c[o+2],bx=ax+(c[o+3]-ax)*f,by=ay+(c[o+4]-ay)*f,bw=aw+(c[o+5]-aw)*f;const hx=bx,hy=by,hw=bw
   if(aw<NEAR&&bw<NEAR){pen=false;continue}
   if(aw<NEAR){const s=(NEAR-aw)/(bw-aw);ax+=(bx-ax)*s;ay+=(by-ay)*s;aw=NEAR;pen=false}else if(bw<NEAR){const s=(NEAR-aw)/(bw-aw);bx=ax+(bx-ax)*s;by=ay+(by-ay)*s;bw=NEAR}
   if(!pen)ink.moveTo(X(ax,aw),Y(ay,aw));ink.lineTo(X(bx,bw),Y(by,bw));pen=bw>NEAR
   if(f<1&&hw>NEAR)heads.push([X(hx,hw),Y(hy,hw)])
  }
  ink.stroke()
 }
 for(const[x,y]of heads)ink.drawImage(bead,x-14,y-14,28,28)
 const at=clamp(d/.25,0,(curve?.length??1)-1),i0=Math.floor(at),lit=curve?curve[i0]+((curve[i0+1]??curve[i0])-curve[i0])*(at-i0):1,r=scene.project(found.ring,found.clip??=[]);ink.beginPath();for(let i=0;i<r.length;i+=3){if(r[i+2]<NEAR)return;ink[i?'lineTo':'moveTo'](X(r[i],r[i+2]),Y(r[i+1],r[i+2]))}
 ink.fillStyle=`rgba(255,226,180,${.10+.45*lit})`;ink.fill();ink.strokeStyle='#fff';ink.lineWidth=2;ink.stroke()
}

// ---- every frame
function wake(){if(!job&&!document.hidden)job=requestAnimationFrame(frame)}
const sharp=sceneSharpness(()=>scene,()=>wake())
function frame(t){
 job=0;if(!scene)return
 const took=t-last,dt=last?clamp(took*.001,0,.07):.016;last=t
 if(playing&&!grab?.on&&events.length){gone+=dt*PACE;if(went()>=LONG){gone=latest().at+LONG;playing=false;marks();if(!found)hint()}}
 // Left alone at the start, the light is drawn back into the lamp once and let go, which is what a finger can do.
 if(ebb){ebb=Math.min(1,ebb+dt/2.6);gone=latest().at+LONG*(1-ease(ebb))**1.7;if(ebb>=1){ebb=0;playing=true;marks()}}
 // While light is on its way, nothing else has time to move.
 const calmly=events.length&&(!over()||grab?.on);rate+=((calmly?0:1)-rate)*(1-Math.exp(-dt*(calmly?10:1.8)));clock+=dt*rate
 if(walk<1){walk=Math.min(1,walk+dt/(Math.abs(to-from)>1?3.8:2.6));place=from+(to-from)*ease(walk)}
 scale=sharp.scale();const w=hold.clientWidth,h=hold.clientHeight,key=w+'x'+h+'@'+scale;if(key!==size){scene.resize(w,h,scale);size=key}
 const k=1-Math.exp(-dt*4.6);px+=(dx-px)*k;py+=(dy-py)*k;const look={...hand.step(dt,false),turn:0}
 scene.slow?.set(...reach())
 let drawn=false;try{sharp.begin();drawn=scene.draw(clock,place,px/look.zoom,py/look.zoom,1,look)!==false;sharp.end()}catch(e){fell(e);return}
 sharp.frame(t,{drew:drawn})
 if(drawn&&!hold.classList.contains('live')){hold.classList.add('live');shown()}
 hand.live();if(drawn){reading();draw();rings()}
 meter(dt);wake()
}
function rings(){
 const w=hold.clientWidth,h=hold.clientHeight,here=walk<1?[]:SEEN[to]
 for(const b of $('rings').children){const i=+b.dataset.lamp,p=meta.lamps[i].balls,m=[0,1,2].map(e=>p.reduce((a,q)=>a+q[e],0)/p.length),q=scene.project(m,[]),x=(q[0]/q[2]+1)/2,y=(1-q[1]/q[2])/2,ok=here.includes(i)&&q[2]>0&&x>.02&&x<.98&&y>.05&&y<.95;b.hidden=!ok;if(ok)b.style.transform=`translate(${x*w}px,${y*h}px)`}
}
function fell(e){console.warn('Shown as a picture',e);scene=null;hold.classList.remove('live');$('rings').replaceChildren();leave();ui.say('This browser can’t draw it live. Here is the picture.',0)}
let frames=0,span=0,box=null
function meter(dt){
 if(!ask_.has('debug'))return
 if(!box){box=document.createElement('output');box.style.cssText='position:fixed;left:12px;top:90px;z-index:999;padding:8px 10px;border-radius:10px;background:#240b21cc;color:#fff;font:12px/1.5 Instrument;white-space:pre-line;pointer-events:none';document.body.append(box)}
 frames++;span+=dt;if(span<.5)return;const[a,b,r]=scene.pixels;box.textContent=(frames/span).toFixed(0)+' frames a second\n'+a+' × '+b+' ('+r.toFixed(2)+'× of '+devicePixelRatio+'×)\n'+(scene.real?'WebGPU':'WebGL 2')+', effects '+scene.lean+' of 2, '+Math.round(scale*100)+'%\n'+(scene.report||'');frames=span=0
}
let shown;const up=new Promise(r=>shown=r)
async function open(){
 const m=await import('./room/slow.min.js?v=1'),s=await m.open(view(),low,{webgl:ask_.has('gl'),at:()=>place,issue:'?v=1'});await s.settle();meta=await m.meta()
 scene=s;s.lost=()=>fell('the graphics were taken back')
 for(const i of[0,1,2,3]){const b=document.createElement('button');b.type='button';b.className='q-spot';b.dataset.lamp=i;b.hidden=true;b.setAttribute('aria-label',NAMES[i]);b.onclick=e=>{e.stopPropagation();flick(i)};$('rings').append(b)}
 const q=+ask_.get('place');if(SEEN[q])place=from=to=q
 marks();wake();await up
}
const ready=open()
const ui=quiet({name:'Room lamplight',line:'Tap a lamp.',more:['#notes>*'],ticks:'',wait:ready.then(()=>({dock:SPOTS.map(([n,label])=>({label,pic:`/slow-light/media/from-${label.toLowerCase()}.webp?v=1`,is:()=>to===n,go:()=>{go(n)}}))}))})
{const b=document.createElement('button');b.type='button';b.className='q-i';b.setAttribute('aria-label','The same thing by day');b.title='By day';b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+ICON.sun+'</svg>';b.onclick=()=>{location.href='/slow-light/'};ui.right.prepend(b)}
ready.then(()=>{
 if(ask_.has('d')){press(+(ask_.get('lamp')||0),1);gone=+ask_.get('d');playing=false;marks()}
 else if(!calm&&!ask_.has('still'))setTimeout(()=>{if(!events.length&&scene&&!document.hidden&&!grab&&to===2){pull();ebb=.001;marks();wake()}},2400)
 setTimeout(()=>{if(scene)begin()},low?9000:5000)
},e=>{console.warn(e)})
addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;dx=e.clientX/innerWidth-.5;dy=e.clientY/innerHeight-.5},{passive:true})
document.documentElement.addEventListener('pointerleave',()=>{dx=dy=0})
addEventListener('resize',()=>wake());document.addEventListener('visibilitychange',()=>{last=0;wake()})
if(ask_.has('debug'))window.lamps={press,go,touch,get scene(){return scene},set gone(v){pull();gone=latest().at+v;playing=false;marks();wake()}}
