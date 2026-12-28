// Slow light, in whatever building is open: a lamp in any of its rooms, or the day with the blinds up, let across at a walk. The light itself is worked
// out and drawn by the viewer (src/twin/light/slow.ts). This is the page's side of it: where you stand, the strip the light is dragged along, and what a touch finds.
// The same words, chips and strip as /slow-light/, where it began.
const $=id=>document.getElementById(id),clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),root=document.documentElement,body=document.body,stage=document.querySelector('.stage'),canvas=$('c')
// light goes this far in a billionth of a second (metres). Here it goes at a walk (metres a second), it is followed this far, and a flash is this long
const SPEED=.299792458,PACE=1.5,LONG=20,PULSE=.9,STEP=.4
const calm=matchMedia('(prefers-reduced-motion: reduce)'),ask_=new URLSearchParams(location.search),wait=ms=>new Promise(r=>setTimeout(r,ms))
const panel=$('slow'),ways=$('ways'),ink=ways.getContext('2d')

const inpage=root.classList.contains('inpage')
let app=null,s=null,on=false,rooms=[],lamp=-1,busy=0
// what lights the room: one lamp, or daylight with every blind going up at once
let day=ask_.get('slow')!=='lamp'
// how the lamp is being used: 'on', put 'off' again, or a 'flash'; how far its light has gone since; and whether it is moving
let how='on',far=-1,playing=false,held=false,rested=9,found=null,asking=0,last=0,back=null

// ---- the strip: how much of its light is in the room, by how far it has gone
const curve=d=>{const c=s?.curve;if(!c?.length||d<=0)return 0;const x=Math.min(c.length-1.001,d/STEP),i=Math.floor(x);return c[i]+(c[i+1]-c[i])*(x-i)}
const here=d=>{if(found?.curve?.length){const c=found.curve,at=q=>{const x=clamp(q/.25,0,c.length-1),i=Math.floor(x);return c[i]+((c[i+1]??c[i])-c[i])*(x-i)};return how==='flash'?at(d)-at(d-PULSE):how==='off'?1-at(d):at(d)}return how==='flash'?curve(d)-curve(d-PULSE):how==='off'?1-curve(d):curve(d)}
let top=1
function graph(){
 const v=[];for(let i=0;i<=120;i++)v.push(here(i/120*LONG));top=Math.max(...v,1e-6);let line='';for(let i=0;i<=120;i++)line+=(i?'L':'M')+(i/1.2*10).toFixed(1)+' '+(100-v[i]/top*96).toFixed(1)
 const run=$('slowRun');run.querySelector('.edge').setAttribute('d',line);const area=line+'L1000 100L0 100Z';run.querySelector('.all').setAttribute('d',area);run.querySelector('.past').setAttribute('d',area)
}
const billion=d=>{const n=Math.round(d/SPEED);return n===1?'1 billionth of a second':n+' billionths of a second'}
function reading(){
 const d=clamp(far,0,LONG),p=d/LONG*100,run=$('slowRun');$('slowThumb').style.left=p+'%';run.querySelector('.past').style.clipPath=`inset(-20% ${100-p}% -20% 0)`
 for(const[i,m]of[...run.querySelectorAll('li')].entries())m.classList.toggle('near',Math.abs(p-25*(i+1))<4)
 $('slowFar').textContent=d.toFixed(1);$('slowOf').textContent=how==='off'?'metres of dark':day?'metres in from the glass':'metres from the lamp';$('slowWhen').textContent=billion(d)+(day?how==='off'?' after the blinds came down':' after the blinds went up':how==='off'?' after it went off':how==='flash'?' after the flash':' after the switch')
 run.setAttribute('aria-valuenow',d.toFixed(1));run.setAttribute('aria-valuetext',d.toFixed(1)+' metres, '+billion(d))
 if(found)for(const li of $('slowShares').children)if(li.dataset.at)li.style.setProperty('--in',d>=+li.dataset.at?1:0)
}
const over=()=>far>=LONG-1e-6,say=t=>{const l=$('slowLine');if(l.textContent!==t)l.textContent=t}
function state(){
 for(const b of $('slowRooms').children){const mine=+b.dataset.lamp===lamp||rooms.find(r=>r.lamp===+b.dataset.lamp)?.name===s?.lamps[lamp]?.room&&!!s?.lamps[lamp]?.room;b.setAttribute('aria-pressed',String(mine&&how!=='off'));b.classList.toggle('here',mine)}
 for(const b of $('slowHow').children)b.setAttribute('aria-pressed',String(b.dataset.how===how&&far>=0))
 for(const b of $('slowBy').children)b.setAttribute('aria-pressed',String((b.dataset.by==='day')===day))
 body.classList.toggle('slow-still',!playing);$('slowPlay').setAttribute('aria-label',playing?'Pause the light':over()?'Play it again':'Let the light go on')
 const told=far>=0&&(!!found||!over()||rested<2.2);$('slowFound').hidden=!found;$('slowReading').hidden=!told;$('slowWords').hidden=told
 $('slowPlace').textContent=day?s?.hour&&s.day?`${clock(s.hour)} ${when()}`:'Daylight':'One lamp, after dark';body.classList.toggle('slow-asked',!!found);$('slowStrip').style.visibility=$('slowHow').style.visibility=lamp<0||far<0?'hidden':'';$('slowStrip').hidden=$('slowHow').hidden=$('slowBy').hidden=lamp<0;body.classList.toggle('slow-day',day);rings()
}
// what the viewer is told: how far the light has gone, and how far behind it the dark is
function send(){if(!s?.on)return;if(how==='on')s.set(far>LONG-1e-3?99:far);else if(how==='off')s.set(99,Math.max(far>LONG-1e-3?99:far,1e-3));else s.set(far,far-PULSE)}
function run(kind){how=kind;far=0;playing=true;held=false;rested=0;graph();state();send();reading()}

// ---- which lamp, and where to stand
async function go(i,stay=false,start=true){
 const me=++busy;leave();lamp=i;how='on';far=-1;playing=false;state();body.classList.add('slow-busy');say(day?'One moment. Finding the hour this room gets the most sun.':'One moment. Following this lamp’s light through the building.')
 if(!stay){root.classList.add('blink');await wait(200);if(me!==busy)return}
 const ok=await(day?s.shade(i,stay,want):s.choose(i,stay));if(me===busy&&day&&ok)picks();if(me!==busy||!on)return
 if(!ok){root.classList.remove('blink');body.classList.remove('slow-busy');say(day?'The daylight here could not be followed. Try a lamp.':'This lamp’s light could not be followed. Try another.');return}
 // the room is seen lit first; then its light is taken away, and let back in slowly enough to follow
 how='on';far=LONG;rested=9;graph();send();await s.ready();if(me!==busy||!on)return;look();root.classList.remove('blink');root.classList.add('live');body.classList.remove('slow-busy');state();reading();words();
 if(start&&!calm.matches){await wait(day?2400:1500);if(me!==busy||!on||found||held||document.hidden||far<LONG)return;far=0;rested=0;state();send();reading();await wait(day?1100:600);if(me===busy&&on&&!found&&!held&&far===0)run('on')}else if(calm.matches){say(day?'Drag along the strip to take the daylight back to the glass, or touch a surface to see how the light got there.':'Drag along the strip to take its light back to the lamp, or touch a surface to see how the light got there.')}
}
// the hour, as a clock says it; and when in the year
const clock=h=>{const m=Math.round(h*60),H=Math.floor(m/60);return`${(H+11)%12+1}${m%60?':'+String(m%60).padStart(2,'0'):''} ${H<12?'am':'pm'}`}
const when=()=>{const q=$('season'),t=q?.selectedOptions[0];if(t?.value)return'in '+t.textContent.toLowerCase();const[y,m,d]=($('sundate')?.value||'').split('-').map(Number);return y?'on '+new Date(y,m-1,d).toLocaleDateString('en-NZ',{day:'numeric',month:'long'}):'today'}
// by day: the hour asked for, or null for the one each room gets the most sun at. The day itself is the page's own, and is handed back when this is shut
let want=null,moved=false
function picks(){
 const box=$('slowPick'),season=$('season'),up=app.suns().map(q=>q.h),opt=(v,t)=>new Option(t,v),group=(t,l)=>{const g=document.createElement('optgroup');g.label=t;g.append(...l);return g};if(!up.length)return
 const hours=[];for(let h=Math.ceil(up[0]);h<=up.at(-1);h++)hours.push(opt('h'+h,clock(h)))
 box.replaceChildren(group('Hour',[opt('most',want===null&&s.sunlit>0?`Most sun, ${clock(s.hour)}`:'Most sun in the room'),...hours]),group('Time of year',[...season.options].filter(o=>o.value).map(o=>opt('d'+o.value,o.textContent+(o.selected?' ✓':'')))));box.value=want===null?'most':'h'+want
}
$('slowPick').addEventListener('change',e=>{
 const v=e.target.value;if(v[0]==='d'){const d=$('sundate'),q=$('season');d.value=(d.value||'2026-12-21').slice(0,5)+v.slice(1);q.value=v.slice(1);moved=true;const up=app.suns().map(o=>o.h);if(want!==null)want=Math.max(Math.ceil(up[0]),Math.min(Math.floor(up.at(-1)),want))}else want=v==='most'?null:+v.slice(1);go(lamp,true)
})
function words(){
 if(day){const at=`${clock(s.hour)} ${when()}`;say(s.sunlit>0?want===null?`${cap(when())} this room gets the most sun at ${clock(s.hour)}. Watch it come in.`:`At ${at} the sun gets ${s.deep.toFixed(1)} metres in from the glass. Watch it come.`:want===null?`Hardly any sun gets into this room ${when()}. Watch the light from the sky come in.`:`No sun gets into this room at ${at}. Watch the light from the sky come in.`);return}
 say((app.built.traced.opened&&!hung?'Few models have lamps in them, so we’ve hung one in each room. ':'')+'Watch one lamp’s light cross the room at walking pace.');hung=true
}
let eyes=0,marks=[],hung=false
/** which lamps can be seen from here: each gets a ring to press */
async function look(){const me=++eyes,list=await s.seen();if(me!==eyes||!on)return;marks=list;const box=$('rings');box.replaceChildren(...list.map(i=>{const b=document.createElement('button'),l=s.lamps[i];b.type='button';b.dataset.lamp=i;b.setAttribute('aria-label',i===lamp?'Switch this lamp on':`Switch on ${l.room?'the lamp in '+l.room:'this lamp'}`);b.onclick=e=>{e.stopPropagation();press(i,true)};return b}));rings()}
function press(i,seen=false){if(i!==lamp){go(i,seen);return}leave();run(how==='on'&&far>=0?'off':'on')}
function rings(){
 if(!on||!s)return;const w=stage.clientWidth,h=stage.clientHeight
 for(const b of $('rings').children){const i=+b.dataset.lamp,[q]=project([s.lamps[i].p]),ok=!day&&q&&q[2]>.2&&q[0]>-.98&&q[0]<.98&&q[1]>-.95&&q[1]<.95;b.hidden=!ok;if(ok)b.style.transform=`translate(${((q[0]+1)/2*w).toFixed(1)}px,${((1-q[1])/2*h).toFixed(1)}px)`;b.classList.toggle('lit',i===lamp&&how!=='off'&&far>=0)}
 $('rings').classList.toggle('busy',playing||!!found||body.classList.contains('slow-busy'))
}
let M=null
/** places in the building as places in the picture: across, up (-1 to 1) and how far in front */
function project(list){const c=app.camera;M??=c.projectionMatrix.clone();M.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);const e=M.elements;return list.map(([x,y,z])=>{const w=e[3]*x+e[7]*y+e[11]*z+e[15];return[(e[0]*x+e[4]*y+e[8]*z+e[12])/w,(e[1]*x+e[5]*y+e[9]*z+e[13])/w,w]})}

// ---- looking round, and touching something
const fingers=new Map();let down=null,spin=[0,0],pinch=0
function start(e){if(!on||e.button)return;fingers.set(e.pointerId,[e.clientX,e.clientY]);canvas.setPointerCapture?.(e.pointerId);spin=[0,0];down=fingers.size===1?{x:e.clientX,y:e.clientY,t:e.timeStamp,far:0}:null;pinch=0}
function move(e){
 const was=fingers.get(e.pointerId);if(!on||!was)return;const w=stage.clientWidth,h=stage.clientHeight,dx=e.clientX-was[0],dy=e.clientY-was[1];fingers.set(e.pointerId,[e.clientX,e.clientY])
 if(fingers.size===2){const[a,b]=[...fingers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)zoom(pinch/d);pinch=d;s.turn(dx/w/2,dy/h/2);return}
 if(down)down.far+=Math.hypot(dx,dy);
 // inside another page, a finger going up or down moves that page; only one that sets off sideways turns the view
 if(inpage&&e.pointerType==='touch'&&down&&!down.side){if(Math.abs(e.clientX-down.x)<8)return;down.side=true}
 if(!down||down.far>5){s.turn(dx/w,dy/h);spin=[dx/w,dy/h]}
}
function end(e){
 if(!fingers.delete(e.pointerId))return;pinch=0;const d=down;down=null;if(e.type==='pointercancel')spin=[0,0];if(!on||e.type==='pointercancel')return
 if(d&&d.far<9&&e.timeStamp-d.t<700){spin=[0,0];const r=canvas.getBoundingClientRect();touch((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)}else look()
}
function zoom(k){const c=app.camera;c.fov=clamp(c.fov*k,22,Math.max(s.wide,40)*1.15);c.updateProjectionMatrix();app.wake(.4)}
canvas.addEventListener('pointerdown',start);canvas.addEventListener('pointermove',move);for(const n of['pointerup','pointercancel'])canvas.addEventListener(n,end)
canvas.addEventListener('wheel',e=>{if(on&&(!inpage||e.ctrlKey)){e.preventDefault();zoom(Math.exp(clamp(e.deltaY,-90,90)*.0022))}},{passive:false})
async function touch(x,y){
 if(lamp<0||body.classList.contains('slow-busy'))return;const me=++asking,f=await s.ask(x,y);if(me!==asking||!on)return
 if(!f){leave();rested=9;state();say('That’s outside. Touch something in the room.');return}show(f)
}
const lum=c=>c[0]*.27+c[1]*.6+c[2]*.13,bright=c=>c.map(v=>Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055))),lift=c=>{const m=Math.max(...c),k=.62/Math.max(m,.02);return bright(c.map(v=>Math.min(1,v*k*.8+.1)))}
const cap=t=>t[0].toUpperCase()+t.slice(1)
function show(f){
 found=f;$('slowName').textContent=cap(f.on)+'.';const list=$('slowShares');list.replaceChildren();const rows=[],sky=f.sky??0;if(f.own>.004)rows.push({share:f.own,text:day?'straight from the sun':'straight from the lamp',c:[255,220,166],at:f.first});if(sky>.01)rows.push({share:sky,text:'straight from the sky',c:[176,204,250],at:f.skyFirst})
 const big=f.parts.filter(p=>p.share>=.03).slice(0,Math.max(1,4-rows.length-(innerWidth<761?1:0))),rest=1-f.own-sky-big.reduce((a,p)=>a+p.share,0);for(const p of big)rows.push({share:p.share,text:'off '+p.name,c:lift(p.rgb),at:p.first,part:p});if(rest>.012)rows.push({share:rest,text:rows.length?'off everything else':'off all sorts of things',c:[170,155,160],at:f.half})
 // whole percentages that still add up to a hundred
 let left=100;const raw=rows.map(r=>r.share*100),n=raw.map(Math.floor);left-=n.reduce((a,b)=>a+b,0);raw.map((v,i)=>[v-n[i],i]).sort((a,b)=>b[0]-a[0]).slice(0,left).forEach(([,i])=>n[i]++)
 for(const[i,r]of rows.entries()){const li=document.createElement('li'),row=document.createElement(r.part?'button':'div'),b=document.createElement('b'),t=document.createElement('span');b.textContent=n[i]+'%';t.textContent=r.text;t.style.setProperty('--c',`rgb(${r.c})`);li.dataset.at=r.at;row.append(b,t);if(r.part){row.type='button';row.setAttribute('aria-expanded','false');row.onclick=()=>paint(li,r.part)}li.append(row);list.append(li)}
 const bn=d=>Math.max(1,Math.round(d/SPEED));$('slowGot').textContent=!f.all?day?'No daylight gets here.':'None of this lamp’s light gets here.':f.own>=.5?`It got here after ${bn(f.first)} billionths of a second, most of it in one go.`:`First light after ${bn(f.first)} billionths of a second. Half of it by ${bn(f.half)}.`
 f.lines=f.paths.map(p=>{const pts=[],at=[p.part<0?-(f.lead??0):0];for(let i=0;i<p.points.length;i+=3)pts.push([p.points[i],p.points[i+1],p.points[i+2]]);for(let i=1;i<pts.length;i++)at.push(at[i-1]+Math.hypot(...pts[i].map((v,q)=>v-pts[i-1][q])));return{pts,at,part:p.part,colour:p.part===-2?[186,212,255]:p.part<0?[255,226,180]:lift(f.parts[p.part].rgb)}})
 const k=Math.abs(f.normal[1])>.9?[1,0,0]:[0,1,0],u=cross(f.normal,k),v=cross(f.normal,u);f.ring=[];for(let i=0;i<=40;i++){const a=i/40*Math.PI*2;f.ring.push(f.spot.map((q,e)=>q+(u[e]*Math.cos(a)+v[e]*Math.sin(a))*.085))}
 if(how==='off')how='on';run(how)
}
const cross=(a,b)=>{const c=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],l=Math.hypot(...c)||1;return c.map(v=>v/l)}
// One surface painted darker or paler, and what this spot would get then: every way that touched it once, twice or more is worth that much less or more.
function paint(li,p){
 const was=li.querySelector('.paint'),btn=li.querySelector('button');for(const e of $('slowShares').querySelectorAll('.paint'))e.remove();for(const e of $('slowShares').querySelectorAll('button'))e.setAttribute('aria-expanded','false');if(was){only=-1;return}
 btn.setAttribute('aria-expanded','true');only=found.parts.indexOf(p);const now=clamp(lum(p.rgb),.04,.88),box=document.createElement('div'),id='paint'+only;box.className='paint';box.innerHTML=`<label for="${id}"></label><input id="${id}" type="range" min="4" max="88" step="1"><p aria-live="polite"></p>`;box.querySelector('label').textContent=`Try ${p.name} darker or paler`
 const inp=box.querySelector('input'),out=box.querySelector('p');inp.value=Math.round(now*100);inp.style.setProperty('--now',(now*100-4)/84)
 const tell=()=>{const g=inp.value/100/now,sum=p.touch.reduce((a,v,j)=>a+v*g**j,0)/p.touch.reduce((a,v)=>a+v,0),c=Math.round((sum-1)*100);const q=bright([0,1,2].map(e=>clamp(p.rgb[e]*g,0,1)));inp.style.setProperty('--paint',`rgb(${q})`);out.textContent=Math.abs(g-1)<.02?`As it is. If it were black, this spot would lose ${Math.round((1-p.touch[0]/p.touch.reduce((a,v)=>a+v,0))*100)}% of its light.`:c===0?'Hardly any difference here.':c>0?`This spot gets ${c}% more light.`:`This spot gets ${-c}% less light.`};inp.addEventListener('input',tell);tell();li.append(box)
}
let only=-1
function leave(){only=-1;asking++;if(!found)return;found=null;if(s?.curve?.length)graph();state();draw()}

// ---- the ways the light came, growing at the speed the light does
const bead=(()=>{const c=document.createElement('canvas');c.width=c.height=48;const g=c.getContext('2d'),r=g.createRadialGradient(24,24,0,24,24,24);r.addColorStop(0,'rgba(255,244,222,1)');r.addColorStop(.16,'rgba(255,232,196,.95)');r.addColorStop(.34,'rgba(255,200,130,.32)');r.addColorStop(1,'rgba(255,180,100,0)');g.fillStyle=r;g.fillRect(0,0,48,48);return c})()
let marked=false
function draw(){
 const w=stage.clientWidth,h=stage.clientHeight,k=Math.min(devicePixelRatio,2);if(!found){if(marked){ink.setTransform(1,0,0,1,0,0);ink.clearRect(0,0,ways.width,ways.height);marked=false}return}
 if(ways.width!==Math.round(w*k)||ways.height!==Math.round(h*k)){ways.width=Math.round(w*k);ways.height=Math.round(h*k)}
 ink.setTransform(k,0,0,k,0,0);ink.clearRect(0,0,w,h);ink.lineCap=ink.lineJoin='round';marked=true;const NEAR=.12,d=how==='off'?-99:far,heads=[],mix=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f)
 // clip space, so a way that starts behind you is cut where it comes into view
 project([]);const e=M.elements,clip=([x,y,z])=>[e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[3]*x+e[7]*y+e[11]*z+e[15]],X=p=>(p[0]/p[2]+1)/2*w,Y=p=>(1-p[1]/p[2])/2*h
 for(const l of found.lines){
  if(d<=l.at[0])continue;const done=d>=l.at.at(-1),dim=only>=0&&l.part!==only;ink.beginPath();let pen=false
  for(let i=0;i<l.pts.length-1&&l.at[i]<d;i++){
   const f=Math.min(1,(d-l.at[i])/(l.at[i+1]-l.at[i]||1));let a=clip(l.pts[i]),b=mix(a,clip(l.pts[i+1]),f);const head=b;if(a[2]<NEAR&&b[2]<NEAR){pen=false;continue}
   if(a[2]<NEAR){a=mix(a,b,(NEAR-a[2])/(b[2]-a[2]));pen=false}else if(b[2]<NEAR)b=mix(a,b,(NEAR-a[2])/(b[2]-a[2]))
   if(!pen)ink.moveTo(X(a),Y(a));ink.lineTo(X(b),Y(b));pen=b[2]>NEAR;if(f<1&&head[2]>NEAR&&!dim)heads.push([X(head),Y(head)])
  }
  // a line of light; over a bright room it has a soft shadow of its own, to be seen by
  const a=(done?.5:.9)*(dim?.25:1);if(day){ink.strokeStyle=`rgba(60,34,30,${a*.3})`;ink.lineWidth=done?2.6:3.6;ink.stroke()}ink.strokeStyle=day?`rgba(255,${done?250:244},${done?240:214},${Math.min(1,a*1.3)})`:`rgba(${l.colour},${a*.92})`;ink.lineWidth=day?done?1:1.6:done?1.1:1.7;ink.stroke()
 }
 for(const[x,y]of heads)ink.drawImage(bead,x-12,y-12,24,24)
 ink.beginPath();for(const[i,p]of found.ring.entries()){const c=clip(p);if(c[2]<NEAR)return;ink[i?'lineTo':'moveTo'](X(c),Y(c))}ink.fillStyle=`rgba(255,226,180,${.1+.45*clamp(here(d)/top)})`;ink.fill();ink.strokeStyle='#240b21';ink.lineWidth=4.2;ink.stroke();ink.strokeStyle='#fff';ink.lineWidth=2;ink.stroke()
}

// ---- every frame
let seen=''
function tick(t){
 if(!on)return;requestAnimationFrame(tick);const dt=last?clamp((t-last)*.001,0,.07):.016;last=t
 if(playing&&!held&&!away&&far>=0){far=Math.min(LONG,far+dt*PACE);if(over()){playing=false;state()}send();reading()}
 if(far>=0&&over()&&!held&&rested<9){const was=rested;rested+=dt;if(was<2.2&&rested>=2.2){say(how==='off'?day?'Dark again. Raise the blinds, or try another room.':'Out. Switch it on again, or try another room.':'Touch any surface to see how its light got there.');state()}}
 if(!fingers.size&&(Math.abs(spin[0])>1e-5||Math.abs(spin[1])>1e-5)){s.turn(spin[0],spin[1]);const k=Math.exp(-dt*7);spin=[spin[0]*k,spin[1]*k]}
 const c=app.camera,key=[...c.matrixWorld.elements,c.fov,c.aspect,stage.clientHeight].join();if(key!==seen){seen=key;rings();draw()}else if(found&&playing)draw()
}
$('slowPlay').onclick=()=>{if(playing)playing=false;else{if(over()||far<0)far=0;playing=true}rested=0;state();send()}
$('slowHow').onclick=e=>{const b=e.target.closest('button');if(b)run(b.dataset.how)}
$('slowBy').onclick=e=>{const b=e.target.closest('button');if(!b||(b.dataset.by==='day')===day)return;day=!day;chips();const mine=shown();go(mine.some(r=>r.lamp===lamp||(s.lamps[lamp]?.room&&s.lamps[r.lamp].room===s.lamps[lamp].room))?lamp:mine[0].lamp,false)}
$('slowRooms').onclick=e=>{const b=e.target.closest('button');if(!b)return;const i=+b.dataset.lamp,mine=s.lamps[i].room&&s.lamps[i].room===s.lamps[lamp]?.room;if(i===lamp||mine){leave();run(how==='on'&&far>=0?'off':'on')}else go(i);b.scrollIntoView({block:'nearest',inline:'center',behavior:calm.matches?'auto':'smooth'})}
function drag(e){const r=$('slowRun').getBoundingClientRect();far=clamp((e.clientX-r.left)/r.width)*LONG;playing=false;rested=0;state();send();reading();draw()}
$('slowRun').addEventListener('pointerdown',e=>{if(far<0||e.button)return;e.preventDefault();$('slowRun').setPointerCapture(e.pointerId);held=true;drag(e)})
$('slowRun').addEventListener('pointermove',e=>{if(held)drag(e)});for(const n of['pointerup','pointercancel'])$('slowRun').addEventListener(n,()=>{held=false})
$('slowRun').addEventListener('keydown',e=>{const step={ArrowRight:.25,ArrowUp:.25,ArrowLeft:-.25,ArrowDown:-.25,PageUp:2,PageDown:-2,Home:-99,End:99}[e.key];if(!step||far<0)return;e.preventDefault();far=clamp(far+step,0,LONG);playing=false;rested=0;state();send();reading();draw()})
$('slowShut').onclick=()=>{leave();rested=9;state()}
$('slowLeave').onclick=()=>shut()
addEventListener('keydown',e=>{if(!on||e.key!=='Escape')return;if(found){leave();state()}else if(!inpage)shut()})
// scrolled out of sight, the light waits
let away=false;new IntersectionObserver(([e])=>{away=!e.isIntersecting;last=0},{threshold:.15}).observe(stage)
document.addEventListener('visibilitychange',()=>{last=0})
new ResizeObserver(()=>{if(on&&s&&app){const c=app.camera;if(Math.abs(c.fov-s.wide)>1&&!fingers.size){c.fov=s.wide;c.updateProjectionMatrix()}seen='';for(const l of s.lamps)l.view=undefined}}).observe(stage)

/** rooms by name, the one with most to see first; a name in the file is used as it is written. By day, only the ones with a window to let it in by */
const rank=r=>/living|lounge|family|wohn|stue|sala|séjour/i.test(r.name)?0:/kitchen|dining|küche|essen/i.test(r.name)?1:/bed|master|schlaf/i.test(r.name)?2:3
const shown=()=>{const lit=day?rooms.filter(r=>r.windows>.012):rooms;if(!lit.length)return rooms;return day&&app.built.traced.opened?[...lit].sort((a,b)=>Math.min(1,rank(a))-Math.min(1,rank(b))||b.windows-a.windows):lit}
function chips(){
 $('slowRooms').replaceChildren(...shown().map(r=>{const b=document.createElement('button');b.type='button';b.dataset.lamp=r.lamp;b.textContent=r.name;b.setAttribute('aria-pressed','false');return b}));state()
}
// the example's own rooms, stood in by eye: for a wide screen, and for a tall one
const HERE={'Living and dining':[9,[4.73,1.52,7],[2.04,1.25,5.67],[3.4,1.52,7.3],[1.81,1.25,4.76]],Kitchen:[8,[4.5,1.55,3.44],[.9,1,.7],[4.2,1.6,4.9],[2.3,1.1,.9]],'Bedroom 2':[4,[7.98,1.55,4.72],[10.3,.95,6.58],[8.1,1.6,4.8],[10,.9,6.3]],Bathroom:[6,[5.3,1.6,.38],[6.95,1.02,1.9],[5.3,1.6,.38],[6.95,1.02,1.9]]}
/** the glass doors that stand open for a walk are shut while the light is watched, as the tracer had them */
function doors(shut){app.scene.traverse(o=>{const by=o.userData.slid;if(by)o.position.x+=shut?-by:by})}
let waiting=false
/** `first`: the page came straight here, so nothing has been drawn yet */
export async function open(first=false){
 if(on||waiting)return;app=window.__twin;
 // a big building's light can still be on its way round it
 if(app?.traced&&!app.traced.plan){waiting=true;$('status').classList.remove('said');$('status').textContent='Following the light through every room. A big building takes a little longer.';await Promise.race([app.followed(),wait(9e4)]);waiting=false}
 s=app?.slowly?.();if(!s)return false
 on=true;back={eye:app.camera.position.clone(),look:app.controls.target.clone()};app.pickHook=()=>on;doors(true);body.classList.add('slow','slow-busy');panel.hidden=false;lamp=-1;far=-1;rooms=[];chips();say('One moment.');if(!first){root.classList.add('blink');await wait(220)}app.paused=true
 await s.enter();if(!on)return;rooms=await s.rooms();if(!on)return
 if(!rooms.length){shut();return false}
 // a home drawn from a plan is known by its rooms: the living room first, and one chip to a room
 if(!app.built.traced.opened)rooms.sort((a,b)=>rank(a)-rank(b));else{const many={};rooms=rooms.slice(0,12).sort((a,b)=>Math.min(1,rank(a))-Math.min(1,rank(b))).map(r=>({...r,name:(many[r.name]=(many[r.name]??0)+1)>1?r.name+' '+many[r.name]:r.name}))}
 if(root.classList.contains('sample')&&s.lamps.length===10)for(const r of rooms){const h=HERE[r.name];if(h){r.lamp=h[0];s.lamps[r.lamp].set={wide:{eye:h[1],look:h[2]},tall:{eye:h[3],look:h[4]}}}}
 rooms=rooms.map(r=>({...r,name:r.name.replace(/ and dining$/i,'')}));chips();last=0;requestAnimationFrame(tick);await go(shown()[0].lamp);return true
}
export function shut(){
 if(!on)return;on=false;busy++;eyes++;leave();playing=false;far=-1;root.classList.remove('blink');body.classList.remove('slow','slow-busy','slow-asked','slow-still');panel.hidden=true;$('rings').replaceChildren();app.paused=false;app.pickHook=null;s.leave();doors(false);want=null;if(moved){moved=false;$('sundate').dispatchEvent(new Event('input',{bubbles:true}))}app.camera.position.copy(back.eye);app.controls.target.copy(back.look);app.controls.update();app.wake(2)
 if(ask_.has('slow')){ask_.delete('slow');history.replaceState(null,'',location.pathname+'?'+ask_)}dispatchEvent(new Event('assembl:slowshut'))
}
