// Slow light: the page. The room and its light are drawn by room/slow.min.js (src/). This keeps the time: how far the light of each lamp has gone,
// which is all the room needs to know. Touching something asks room/ask.min.js, beside the page, how the light got there.
import {closer} from '/agency-home/showcase/closer.js?v=1'
const $=id=>document.getElementById(id),clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),ease=x=>x<0?0:x>1?1:x*x*(3-2*x)
const body=document.body,journey=document.querySelector('.journey'),hold=$('hold'),canvas=()=>hold.querySelector('canvas:not(#ways)'),ways=$('ways'),ink=ways.getContext('2d')
const calm=matchMedia('(prefers-reduced-motion: reduce)'),low=matchMedia('(pointer:coarse)').matches||innerWidth<780,ask_=new URLSearchParams(location.search)
// Light goes this far in a billionth of a second (metres). On the page it goes at a walk (metres a second), and it is followed this far.
const SPEED=.299792458,PACE=1.5,LONG=20
const NAMES=['The sofa lamp','The globe lamps','The paper lantern','The kitchen lights'],SEEN={1:[3],2:[0,1],3:[2]}

let scene=null,meta=null,job=0,last=0,clock=40,rate=1,size='',scale=1,slow=0,shown=true,first=true,stopped=''
let place=2,from=2,to=2,walk=1,px=0,py=0,dx=0,dy=0
// before: which lamps were on already. events: what has been switched since, and how far light had gone when it was.
let before=[0,0,0,0],events=[],gone=0,playing=false,held=false,rested=0,used=false
let found=null,worker=null,asking=0,waiting=null
const hand=closer(journey,hold,()=>wake())

const now=i=>{let v=before[i];for(const e of events)if(e.lamp===i&&e.at<=gone+1e-6)v=e.to;return v}
const latest=()=>events.at(-1),went=()=>events.length?gone-latest().at:0,over=()=>!events.length||went()>=LONG-1e-6
// How far each lamp's light has gone, and how far behind it the dark, if it has been put out again.
function reach(){
 const on=[],off=[];for(let i=0;i<4;i++){let a=before[i]?99:-9,b=-9;for(const e of events)if(e.lamp===i&&e.at<=gone+1e-6){if(e.to){a=gone-e.at;b=-9}else b=gone-e.at}on.push(a);off.push(b)}
 return [on,off]
}
function press(i,to_){
 const lit=now(i),next=to_??(lit?0:1);used=true;first=false
 if(over()||events.some(e=>e.lamp===i)){before=[0,1,2,3].map(now);if(to_!==undefined)before[i]=1-to_;events=[{lamp:i,to:next,at:0}];gone=0}
 else{events=events.filter(e=>e.at<=gone);events.push({lamp:i,to:next,at:gone})}
 playing=true;held=false;rested=0;graph();state();reading();wake()
}
function state(){
 for(const b of $('lamps').children){const v=!!now(+b.dataset.lamp);b.setAttribute('aria-pressed',v)}
 for(const b of $('rings').children)b.classList.toggle('lit',!!now(+b.dataset.lamp))
 body.classList.toggle('still',!playing);$('play').setAttribute('aria-label',playing?'Pause the light':over()&&events.length?'Play it again':'Let the light go on')
 $('rings').classList.toggle('busy',!!events.length&&!over()||!!found)
 const mode=found?'found':events.length&&(!over()||rested<2.2)?'reading':'words'
 for(const n of['found','reading','words'])$(n).hidden=n!==mode
 body.classList.toggle('asked',!!found);$('strip').hidden=!events.length
}
const say=t=>{const l=$('line');if(l.textContent!==t)l.textContent=t}

// ---- the strip: how much of its light has landed, by how far it has gone
let curve=null
function graph(){
 const e=latest();if(!e||!meta)return
 const all=found?.curve?{y:found.curve,x:d=>d/.25}:{y:meta.lamps[e.lamp].curve,x:d=>{const s=meta.air.steps;let k=1;while(k<s.length-1&&s[k]<d)k++;return k-1+(d-s[k-1])/(s[k]-s[k-1])}}
 const at=d=>{const x=clamp(all.x(d),0,all.y.length-1),k=Math.floor(x),v=all.y[k]+((all.y[k+1]??all.y[k])-all.y[k])*(x-k);return e.to?v:1-v}
 let line='';for(let i=0;i<=100;i++)line+=(i?'L':'M')+i*10+' '+(100-at(i/100*LONG)*96).toFixed(1)
 curve=at;$('run').querySelector('.edge').setAttribute('d',line);const area=line+'L1000 100L0 100Z';$('run').querySelector('.all').setAttribute('d',area);$('run').querySelector('.past').setAttribute('d',area)
}
function reading(){
 const e=latest();if(!e)return
 const d=clamp(went(),0,LONG),p=d/LONG*100;$('thumb').style.left=p+'%';$('run').querySelector('.past').style.clipPath=`inset(-20% ${100-p}% -20% 0)`
 for(const[i,m]of[...$('run').querySelectorAll('li')].entries())m.classList.toggle('near',Math.abs(p-25*(i+1))<4)
 const n=Math.round(d/SPEED),t=n===1?'1 billionth of a second':n+' billionths of a second';$('far').textContent=d.toFixed(1)
 $('reading').querySelector('span').textContent=e.to?'metres from the lamp':'metres of dark';$('when').textContent=(e.to?t+' after the switch':t+' after it went off')
 const r=$('run');r.setAttribute('aria-valuenow',d.toFixed(1));r.setAttribute('aria-valuetext',d.toFixed(1)+' metres, '+t)
 if(found)for(const li of $('shares').children)li.style.setProperty('--in',d>=+li.dataset.at?1:0)
}
function drag(e){const r=$('run').getBoundingClientRect();gone=latest().at+clamp((e.clientX-r.left)/r.width)*LONG;playing=false;rested=0;state();wake()}
$('run').addEventListener('pointerdown',e=>{if(!events.length||e.button)return;e.preventDefault();$('run').setPointerCapture(e.pointerId);held=true;drag(e)})
$('run').addEventListener('pointermove',e=>{if(held)drag(e)})
for(const n of['pointerup','pointercancel'])$('run').addEventListener(n,()=>{held=false;wake()})
$('run').addEventListener('keydown',e=>{
 const step={ArrowRight:.25,ArrowUp:.25,ArrowLeft:-.25,ArrowDown:-.25,PageUp:2,PageDown:-2,Home:-99,End:99}[e.key];if(!step||!events.length)return
 e.preventDefault();gone=latest().at+clamp(went()+step,0,LONG);playing=false;rested=0;state();wake()
})
$('play').onclick=()=>{if(playing)playing=false;else{if(over())gone=latest().at;playing=true}rested=0;state();wake()}
$('lamps').onclick=e=>{const b=e.target.closest('button');if(b){leave();press(+b.dataset.lamp)}}
$('places').onclick=e=>{const b=e.target.closest('button');if(b)go(+b.dataset.place)}
function go(n){if(n===to)return;from=place;to=n;walk=0;for(const b of $('places').children)b.setAttribute('aria-pressed',+b.dataset.place===n);wake()}

// ---- touching something
let down=null
hold.addEventListener('pointerdown',e=>{down=e.isPrimary?{x:e.clientX,y:e.clientY,t:e.timeStamp}:null})
hold.addEventListener('click',e=>{
 if(!scene||walk<1||down&&(Math.hypot(e.clientX-down.x,e.clientY-down.y)>9||e.timeStamp-down.t>700))return
 const r=hold.getBoundingClientRect(),a=(e.clientX-r.left)/r.width,b=(e.clientY-r.top)/r.height
 for(const i of SEEN[to])for(const p of meta.lamps[i].balls){const q=scene.project(p.slice(0,3),[]);if(q[2]>0&&Math.hypot((q[0]/q[2]+1)/2*r.width-a*r.width,(1-q[1]/q[2])/2*r.height-b*r.height)<30){leave();press(i);return}}
 touch(a,b)
})
function whose(){for(const e of [...events].reverse())if(e.to&&now(e.lamp))return e.lamp;const on=[0,1,2,3].filter(now);return on.find(i=>SEEN[to].includes(i))??on[0]??SEEN[to][0]}
function touch(a,b){
 const ray=scene.aim(a,b);if(!ray)return
 used=true;begin();waiting={id:++asking,ray,lamp:whose()};if(worker?.ready)worker.postMessage(waiting)
 else say('Getting to know the room. One moment.')
}
function begin(){
 if(worker)return
 worker=new Worker(new URL('room/ask.min.js?v=1',import.meta.url),{type:'module'})
 worker.onerror=()=>{say('This browser can’t follow the light back.');worker=null}
 worker.onmessage=({data:m})=>{
  if(m.ready){worker.ready=true;if(waiting)worker.postMessage(waiting);return}
  if(m.id!==asking)return
  const lamp=waiting?.lamp??0;waiting=null
  if(!m.found){leave();if(over()){rested=9;state()}say(m.error?'That one got away. Try another spot.':'That’s outside. Touch something in the room.');return}
  show(m.found,lamp)
 }
 const meshes=scene.home.root.children.filter(o=>o.name&&meta.parts[o.name]).map(o=>({key:o.name,pos:o.geometry.attributes.position.array.slice(),idx:o.geometry.index.array.slice()}))
 worker.postMessage({room:{meshes,parts:meta.parts,lamps:meta.lamps}},meshes.flatMap(m=>[m.pos.buffer,m.idx.buffer]))
}
const bright=c=>c.map(v=>Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)))
const lift=c=>{const m=Math.max(...c),k=.62/Math.max(m,.02);return bright(c.map(v=>Math.min(1,v*k*.8+.10)))}
function show(f,lamp){
 found=f;const name=f.on==='everything else'?'this':f.on;$('foundName').textContent=name[0].toUpperCase()+name.slice(1)+'.'
 const list=$('shares');list.replaceChildren();const rows=[]
 if(f.own>.004)rows.push({share:f.own,text:'straight from the lamp',c:[255,220,166],at:f.first})
 const parts=f.parts.filter(p=>p.name!=='everything else'),big=parts.slice(0,(f.own>.004?3:4)-(innerWidth<761?1:0)).filter(p=>p.share>=.03),rest=1-f.own-big.reduce((a,p)=>a+p.share,0)
 for(const p of big)rows.push({share:p.share,text:'off '+p.name,c:lift(p.rgb),at:p.first})
 if(rest>.012)rows.push({share:rest,text:rows.length?'off everything else':'off all sorts of things',c:[170,155,160],at:f.half})
 // Whole percentages that still add up to a hundred.
 let left=100;const raw=rows.map(r=>r.share*100),n=raw.map(Math.floor);left-=n.reduce((a,b)=>a+b,0);raw.map((v,i)=>[v-n[i],i]).sort((a,b)=>b[0]-a[0]).slice(0,left).forEach(([,i])=>n[i]++)
 for(const[i,r]of rows.entries()){const li=document.createElement('li'),b=document.createElement('b'),s=document.createElement('span');b.textContent=n[i]+'%';s.textContent=r.text;s.style.setProperty('--c',`rgb(${r.c})`);li.dataset.at=r.at;li.append(b,s);list.append(li)}
 const bn=d=>Math.max(1,Math.round(d/SPEED));$('foundWhen').textContent=!f.all?'None of this lamp’s light gets here.':f.own>=.5?`It got here after ${bn(f.first)} billionths of a second, most of it in one go.`:`First light after ${bn(f.first)} billionths of a second. Half of it by ${bn(f.half)}.`
 // Each way the light came, with how far along it every corner is.
 f.lines=f.paths.map(p=>{const at=[0];for(let i=3;i<p.points.length;i+=3)at.push(at.at(-1)+Math.hypot(p.points[i]-p.points[i-3],p.points[i+1]-p.points[i-2],p.points[i+2]-p.points[i-1]));return {points:p.points,at,colour:p.rgb?lift(p.rgb):[255,226,180],clip:[]}})
 const[x,y,z]=f.spot,k=Math.abs(f.normal[1])>.9?[1,0,0]:[0,1,0],u=cross(f.normal,k),v=cross(f.normal,u);f.ring=[];for(let i=0;i<=40;i++){const a=i/40*Math.PI*2;for(let e=0;e<3;e++)f.ring.push([x,y,z][e]+(u[e]*Math.cos(a)+v[e]*Math.sin(a))*.085)}
 press(lamp,1)
}
const cross=(a,b)=>{const c=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],l=Math.hypot(...c);return c.map(v=>v/l)}
function leave(){if(!found){asking++;return}found=null;asking++;graph();state();draw()}
$('shut').onclick=()=>{leave();rested=9;state();wake()}
addEventListener('keydown',e=>{if(e.key==='Escape'&&found){leave();state();wake()}})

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
  ink.strokeStyle=`rgba(${l.colour},${done?.42:.8})`;ink.lineWidth=done?1.1:1.6;ink.beginPath();let pen=false
  for(let i=0;i<l.at.length-1&&l.at[i]<d;i++){
   const f=Math.min(1,(d-l.at[i])/(l.at[i+1]-l.at[i])),o=i*3;let ax=c[o],ay=c[o+1],aw=c[o+2],bx=ax+(c[o+3]-ax)*f,by=ay+(c[o+4]-ay)*f,bw=aw+(c[o+5]-aw)*f;const hx=bx,hy=by,hw=bw
   if(aw<NEAR&&bw<NEAR){pen=false;continue}
   if(aw<NEAR){const s=(NEAR-aw)/(bw-aw);ax+=(bx-ax)*s;ay+=(by-ay)*s;aw=NEAR;pen=false}else if(bw<NEAR){const s=(NEAR-aw)/(bw-aw);bx=ax+(bx-ax)*s;by=ay+(by-ay)*s;bw=NEAR}
   if(!pen)ink.moveTo(X(ax,aw),Y(ay,aw));ink.lineTo(X(bx,bw),Y(by,bw));pen=bw>NEAR
   if(f<1&&hw>NEAR)heads.push([X(hx,hw),Y(hy,hw)])
  }
  ink.stroke()
 }
 for(const[x,y]of heads)ink.drawImage(bead,x-12,y-12,24,24)
 const r=scene.project(found.ring,found.clip??=[]),lit=curve?curve(d):1;ink.beginPath();for(let i=0;i<r.length;i+=3){if(r[i+2]<NEAR)return;ink[i?'lineTo':'moveTo'](X(r[i],r[i+2]),Y(r[i+1],r[i+2]))}
 ink.fillStyle=`rgba(255,226,180,${.10+.45*lit})`;ink.fill();ink.strokeStyle='#fff';ink.lineWidth=1.8;ink.stroke()
}

// ---- every frame
function wake(){if(!job&&!document.hidden&&shown)job=requestAnimationFrame(frame)}
function frame(t){
 job=0;if(!scene)return
 const took=t-last,dt=last?clamp(took*.001,0,.07):.016;last=t
 if(playing&&!held&&events.length){gone+=dt*PACE;if(went()>=LONG){gone=latest().at+LONG;playing=false;state()}}
 if(events.length&&over()&&!held&&rested<9){const was=rested;rested+=dt;if(was<2.2&&rested>=2.2){state();if(!found)say(used?'Touch a wall, the floor or the ceiling to see how its light got there.':'Switch on another lamp, or touch a wall to see how its light got there.')}}
 // While light is on its way, nothing else has time to move.
 const calmly=events.length&&(!over()||held);rate+=((calmly?0:1)-rate)*(1-Math.exp(-dt*(calmly?10:1.8)));clock+=dt*rate
 if(walk<1){walk=Math.min(1,walk+dt/(Math.abs(to-from)>1?3.8:2.6));place=from+(to-from)*ease(walk)}
 if(!(took>400)&&last){slow=took>46?slow+1:Math.max(0,slow-.5);if(slow>40){if(scene.lean<2)scene.lean++;else scale=Math.max(.75,scale-.1);size='';slow=0}}
 const w=hold.clientWidth,h=hold.clientHeight,key=w+'x'+h+'@'+scale;if(key!==size){scene.resize(w,h,scale);size=key}
 const k=1-Math.exp(-dt*4.6);px+=(dx-px)*k;py+=(dy-py)*k;const look=hand.step(dt,false)
 scene.slow?.set(...reach())
 let drawn=false;try{drawn=scene.draw(clock,place,px/look.zoom,py/look.zoom,1,look)!==false}catch(e){fell(e);return}
 hold.classList.toggle('live',drawn);hand.live()
 if(drawn){reading();draw();rings()}
 meter(dt)
 wake()
}
function rings(){
 const w=hold.clientWidth,h=hold.clientHeight,here=walk<1?[]:SEEN[to]
 for(const b of $('rings').children){const i=+b.dataset.lamp,p=meta.lamps[i].balls,m=[0,1,2].map(e=>p.reduce((a,q)=>a+q[e],0)/p.length),q=scene.project(m,[]),x=(q[0]/q[2]+1)/2,y=(1-q[1]/q[2])/2,ok=here.includes(i)&&q[2]>0&&x>.02&&x<.98&&y>.05&&y<.95;b.hidden=!ok;if(ok)b.style.transform=`translate(${x*w}px,${y*h}px)`}
}
function fell(e){
 stopped=String(e?.message||e).slice(0,300);console.warn('Shown as a picture',e);scene=null;hold.classList.remove('live');body.classList.add('no3d');leave()
 const i=hold.querySelector('.poster'),s=hold.querySelector('source');s.srcset='/slow-light/media/lit-tall.webp?v=1';i.src='/slow-light/media/lit-wide.webp?v=1';i.alt='A living room at night, lit by the lamp over the sofa.';$('words').hidden=false;$('reading').hidden=$('found').hidden=true
 say('This browser can’t draw the room live, so here it is with the lamp on.')
}
let frames=0,span=0,box=null
function meter(dt){
 if(!ask_.has('debug'))return
 if(!box){box=document.createElement('output');box.className='meter';body.append(box)}
 frames++;span+=dt;if(span<.5)return;const[a,b,r]=scene.pixels;box.textContent=(frames/span).toFixed(0)+' frames a second\n'+a+' × '+b+' drawn ('+r.toFixed(2)+'× of '+devicePixelRatio+'×)\n'+(scene.real?'WebGPU':'WebGL 2')+'\neffects step '+scene.lean+' of 2 · sharpness '+Math.round(scale*100)+'%\n'+(scene.report||'');frames=span=0
}
async function open(){
 try{
  const m=await import('./room/slow.min.js?v=1'),s=await m.open(canvas(),low,{webgl:ask_.has('gl'),at:()=>place,issue:'?v=1'});await s.settle();meta=await m.meta()
  scene=s;s.lost=()=>fell('the graphics were taken back');if(Number.isFinite(meta.rays))$('rays').textContent=(meta.rays/1e9).toFixed(1).replace('.0','')+' billion'
  for(const i of[0,1,2,3]){const b=document.createElement('button');b.type='button';b.dataset.lamp=i;b.hidden=true;b.setAttribute('aria-label','Switch on '+NAMES[i].toLowerCase());b.onclick=e=>{e.stopPropagation();leave();press(i)};$('rings').append(b)}
  $('lamps').hidden=$('places').hidden=false;const q=ask_.get('place');if(q)place=from=to=+q
  state();wake()
  // The first lamp comes on by itself, so there is something to see before there is anything to do.
  if(ask_.has('d')){const i=+(ask_.get('lamp')||0);press(i,1);gone=+ask_.get('d');playing=false;state()}
  else if(!calm.matches)setTimeout(()=>{if(first&&scene&&!document.hidden){press(0,1);used=false}},1500)
  setTimeout(()=>{if(scene)begin()},low?9000:5000)
 }catch(e){fell(e)}
}
addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;dx=e.clientX/innerWidth-.5;dy=e.clientY/innerHeight-.5},{passive:true})
document.documentElement.addEventListener('pointerleave',()=>{dx=dy=0})
addEventListener('resize',()=>wake());document.addEventListener('visibilitychange',()=>{last=0;wake()})
new IntersectionObserver(([e])=>{shown=e.isIntersecting;last=0;wake()}).observe(journey)
if(ask_.has('clean'))body.classList.add('clean')
open()
