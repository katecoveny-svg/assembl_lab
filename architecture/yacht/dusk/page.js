// Boat designer: the page. She lies at anchor in the evening. Drag to go round her, tap the hull and new paint runs along it from your finger, tap
// the cabin to step aboard; inside, tap the sofa for another cover; at the helm, turn the wheel and she comes round. scene.min.js (src/scene.js) draws it.
import {quiet} from '/shared/quiet/quiet.mjs?v=2'
import {sceneSharpness} from '/shared/sharp/sharp.mjs?v=1'
const hold=document.getElementById('hold'),calm=matchMedia('(prefers-reduced-motion:reduce)').matches,low=matchMedia('(pointer:coarse)').matches||innerWidth<760,asked=new URLSearchParams(location.search)
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x),mix=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2
const HULLS=[['Pearl',0xf3ede4,'#efe9e0'],['Silver',0x8b8f92,'#a3a8ab'],['Midnight',0x14263a,'#16283c'],['Deep jade',0x0b5a55,'#0c5b56'],['Kauri bronze',0xa27a58,'#a27a58']]
const COVERS=[['Oyster',[1,1,1],'#dccfb8','bay-linen'],['Saddle',[.50,.255,.135],'#9a6242','cognac'],['Marine',[.055,.115,.27],'#2b4560','soundings'],['Moss',[.20,.235,.115],'#6f7650','moss'],['Rose',[.74,.45,.49],'#c08f92','rose']]
// Where to stand aboard: eye, what you face, and how wide (on a wide screen, on a tall one). Metres forward of midships, up from the waterline, to starboard.
const STANDS={deck:{eye:[-10.2,3.2,-2.2],to:[-4,2.3,.6],fov:[50,64],by:.45},inside:{eye:[-4.15,2.42,-.95],to:[-.9,2.30,1.55],fov:[54,66],by:1},helm:{eye:[.95,2.62,.85],to:[3.4,2.2,.8],high:[3.4,2.2,1.12],fov:[58,68],line:[.39,.41],by:1}}
// In over her stern and through the open doors
const IN=[[-15.5,3.6,-4.2],[-11.6,3.5,-1.9],[-7.4,3.02,-.62],[-4.95,2.56,-.56]],ASIDE=[-1.9,2.5,-1.0]

let m=null,scene=null,view=null,boat=null,ui=null,job=0,last=0,clock=0,size='',scale=1,W=0,H=0
let where='out',az=innerHeight>innerWidth?-2.62:-2.06,el=.10,far=innerHeight>innerWidth?26:27,vaz=0,vel=0,yaw=0,pitch=0,trip=null,idle=0,hull=0,cover=0,lit=1,glow=1,touched=false
let wheel=0,spin=0,held=null,swing=0,tooth=0
const aim=(eye,to)=>({yaw:Math.atan2(eye[0]-to[0],eye[2]-to[2]),pitch:Math.atan2(to[1]-eye[1],Math.hypot(to[0]-eye[0],to[2]-eye[2]))}),tall=()=>H>W
// Round her: always the same distance off, a little lower than her roof, and looking just aft of her middle when you are off her stern so that she sits square
const orbit=()=>{const r=far*(tall()?1.52:1),eye=[r*Math.cos(el)*Math.cos(az),1.15+r*Math.sin(el),r*Math.cos(el)*Math.sin(az)],mid=[Math.cos(az)*(tall()?5.4:3.1),1.5,0];return{eye,...aim(eye,mid),fov:tall()?46:36,line:tall()?.48:.54,aboard:0,near:0}}
const stand=n=>{const s=STANDS[n],a=aim(s.eye,tall()&&s.high||s.to);return{eye:[...s.eye],yaw:a.yaw+yaw,pitch:a.pitch+pitch,fov:s.fov[tall()?1:0],line:s.line?.[tall()?1:0]??.5,aboard:s.by,near:1}}
const turnTo=(a,b)=>{while(b-a>Math.PI)b-=TAU;while(b-a<-Math.PI)b+=TAU;return b}
// A way from one place to the next: a smooth line through a few points at an even pace, eyes ahead, then settling on what you came to see
function line(points,t){const n=points.length-1,x=clamp(t)*n,i=Math.min(n-1,Math.floor(x)),f=x-i,p=k=>points[clamp(k,0,n)];return[0,1,2].map(k=>{const a=p(i-1)[k],b=p(i)[k],c=p(i+1)[k],d=p(i+2)[k];return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f)})}
function even(points){const steps=[[0,0]],N=140;let l=0,was=points[0];for(let i=1;i<=N;i++){const q=line(points,i/N);l+=Math.hypot(...q.map((v,k)=>v-was[k]));steps.push([l,i/N]);was=q}return{long:l,at:s=>{const d=clamp(s)*l;let i=1;while(i<N&&steps[i][0]<d)i++;const[a,u]=steps[i-1],[b,v]=steps[i];return line(points,u+(v-u)*clamp((d-a)/Math.max(1e-6,b-a)))}}}
function go(to,quick=calm){
 if(to===where)return;const from=trip?{...trip.now}:where==='out'?orbit():stand(where),was=where,out=was==='out';where=to;yaw=pitch=vaz=vel=0;idle=0;held=null;rules()
 const goal=()=>to==='out'?orbit():stand(to);if(to==='out'){az=tall()?-2.62:-2.30;el=.12;far=tall()?26:23}
 if(quick){trip=null;ui?.touch();arrive();wake();return}
 const pts=[from.eye]
 if(out){ // round to her stern first, never through her
  const a0=Math.atan2(from.eye[2],from.eye[0]),a1=turnTo(a0,-2.88),r0=Math.hypot(from.eye[0],from.eye[2]),n=Math.ceil(Math.abs(a1-a0)/.4);for(let i=1;i<n;i++){const k=i/n,a=mix(a0,a1,k),r=mix(r0,16,ease(k));pts.push([r*Math.cos(a),mix(from.eye[1],3.6,k),r*Math.sin(a)])}
  pts.push(...IN.slice(0,to==='deck'?1:4))
 }else if(to==='out')pts.push(...(was==='helm'?[ASIDE]:[]),...[...IN].reverse().slice(was==='deck'?3:0))
 else if(was==='deck'||to==='deck'){const mid=[IN[2],IN[3],...(was==='helm'||to==='helm'?[ASIDE]:[])];pts.push(...(to==='deck'?mid.reverse():mid))}
 else pts.push(ASIDE)
 if(to==='helm')pts.push([.1,2.6,.2]);if(was==='helm')pts.splice(1,0,[.1,2.6,.2])
 pts.push(goal().eye);const path=even(pts);trip={path,from,goal,t:0,for:clamp(path.long/9+.9,1.2,4.4),now:from};ui?.sync();ui?.touch();wake()
}
function travel(dt){
 trip.t=Math.min(1,trip.t+dt/trip.for);const s=ease(trip.t),g=trip.goal(),f=trip.from,eye=trip.path.at(s),k0=ease(trip.t/.3),k1=ease((trip.t-.6)/.4),S=STANDS[where]
 // Eyes ahead on the way in; on the way out, back at her
 const mid=S?aim(eye,[mix(Math.max(eye[0]+3,-2),S.to[0],k1),mix(1.95,S.to[1],s),mix(.1,S.to[2],k1)]):aim(eye,[mix(-3,g.eye[0]*.1,s),1.8,0]);let y=mix(f.yaw,turnTo(f.yaw,mid.yaw),k0),p=mix(mix(f.pitch,mid.pitch,k0),g.pitch,k1);y=mix(y,turnTo(y,g.yaw),k1)
 const within=eye[0]>-6.5&&eye[0]<4&&Math.abs(eye[2])<2.2?1:Math.abs(eye[2])<2.4&&eye[0]>-11&&eye[0]<0?.45:0
 const q=trip.now={eye,yaw:y,pitch:p,fov:mix(f.fov,g.fov,s),line:mix(f.line,g.line,s),aboard:trip.t<1?mix(trip.now.aboard,within,1-Math.exp(-dt*5)):g.aboard,near:mix(f.near,g.near,s)};if(trip.t>=1){trip=null;arrive()}return q
}
const told=new Set(),arrive=()=>{ui?.sync();if(told.has(where))return;told.add(where);const t={inside:'Tap the sofa.',helm:'Turn the wheel.',deck:''}[where];if(t)ui?.say(t,3200)}
const wake=()=>{if(!job&&scene)job=requestAnimationFrame(frame)}
const sharp=sceneSharpness(()=>scene,()=>wake())
function steer(dt){
 // The wheel comes back by itself when it is let go, and she keeps a little of her way on.
 if(!held){spin+=(-24*wheel-4.4*spin)*dt;wheel+=spin*dt;if(Math.abs(wheel)<.0015&&Math.abs(spin)<.01)wheel=spin=0}
 swing+=((held||Math.abs(wheel)>.02?clamp(wheel*.16,-.45,.45):0)-swing)*(1-Math.exp(-dt*(held?1.6:.75)));if(Math.abs(swing)<.0004&&!held)swing=0
 view.turn=(view.turn-swing*dt)%TAU;if(boat?.cabin)boat.cabin.wheel.value=wheel
 const n=Math.round(wheel/.262);if(n!==tooth){tooth=n;if(held)ui?.sound('notch')}
}
function frame(t){
 job=0;if(document.hidden||!scene)return;const took=last?t-last:16,dt=clamp(took*.001,.001,.06);last=t;clock+=dt;idle+=dt;if(view.open<1)view.open=calm?1:Math.min(1,view.open+dt/2)
 W=hold.clientWidth;H=hold.clientHeight;scale=sharp.scale();const key=W+'x'+H+'@'+scale;if(key!==size){scene.resize(W,H,scale);size=key}
 if(!grip.size&&!trip){const k=Math.exp(-dt*3.4);if(where==='out'){az+=vaz*dt;el=clamp(el+vel*dt,.03,.62)}else{yaw+=vaz*dt;pitch=clamp(pitch+vel*dt,-.7,.6)}vaz*=k;vel*=k;const rest=touched?9:1.4;if(where==='out'&&!calm&&idle>rest)az+=dt*.022*ease((idle-rest)/3)}
 boat=scene.boat;steer(dt);const q=trip?travel(dt):where==='out'?orbit():stand(where)
 // Aboard, you ride with her.
 if(q.aboard&&!calm)q.eye=[q.eye[0],q.eye[1]+(.022*Math.sin(clock*.83)+.012*Math.sin(clock*1.31+1))*q.aboard,q.eye[2]]
 Object.assign(view,q);if(boat){glow+=(lit-glow)*(1-Math.exp(-dt*5));if(boat.cabin)boat.cabin.glow.value=.04+1.26*glow;for(const[l,power]of boat.vessel.lamps)l.intensity=power*glow}
 sharp.begin();scene.draw(clock,1,0,0,1);sharp.end();sharp.frame(t);hold.classList.add('live');if(!calm||trip||grip.size||wheel||swing||Math.abs(glow-lit)>.01||boat?.vessel.wet||boat?.cabin?.fresh)wake();else sharp.still()
}
function paint(i,p=null){
 if(!boat)return;hull=(i+HULLS.length)%HULLS.length;const s=Math.sin(az)<0?-1:1;p??={x:clamp(Math.cos(az)*7,-7,7),y:1.2,z:2.4*s}
 if(calm)boat.vessel.colour(HULLS[hull][1]);else boat.vessel.sweep(HULLS[hull][1],p.x,p.y,p.z);ui.sync();wake()
}
function dress(i,p=null){cover=(i+COVERS.length)%COVERS.length;const c=COVERS[cover][1],q=boat?.cabin;if(!q)return;q.dress(...c,calm?null:p?[p.x,p.y,p.z]:undefined);ui.sync();wake()}
const lamps=()=>{lit=lit?0:1;wake();return lit?'Lamps on':'Lamps off'}

// ---- fingers
const grip=new Map();let press=null,wide=0
const across=(X,Y)=>{const r=hold.getBoundingClientRect();return[(X-r.left)/r.width,(Y-r.top)/r.height]}
function tap(X,Y){
 if(!boat||trip)return;const[a,b]=across(X,Y),f=m.pick(boat,a,b);if(!f)return
 if(f.on==='sea'){scene.disturb(a,b,1.6);ui.sound('tick');return}
 const changed=(list,i)=>{ui.sound('pop');ui.say(list[i][0])}
 if(where==='out'){if(f.on==='hull'){paint(hull+1,f);changed(HULLS,hull)}else{ui.sound('down');go(f.x<-5.2?'deck':'inside')}}
 else if(where==='deck'){if(f.on==='hull'){paint(hull+1,f);changed(HULLS,hull)}else if(f.x>-5.2){ui.sound('down');go('inside')}}
 else if(f.on==='covers'){dress(cover+1,f);changed(COVERS,cover)}
 else if(f.x<-4.7){ui.sound('down');go('deck')}else if(where==='inside'&&f.x>1.6&&f.y>1.7){ui.sound('down');go('helm')}
}
hold.addEventListener('pointerdown',e=>{
 if(e.button)return;try{hold.setPointerCapture(e.pointerId)}catch{}grip.set(e.pointerId,[e.clientX,e.clientY,e.timeStamp]);press=grip.size===1?{x:e.clientX,y:e.clientY,t:e.timeStamp,far:0}:null;vaz=vel=0;wide=0;idle=0;touched=true
 if(where==='helm'&&!trip&&boat&&grip.size===1){const g=m.grasp(boat,...across(e.clientX,e.clientY));if(g&&g.out<1.35&&g.out>.12){held={id:e.pointerId,round:g.round};spin=0;ui.sound('down')}}wake()
})
hold.addEventListener('pointermove',e=>{
 const g=grip.get(e.pointerId);if(!g)return;const dx=e.clientX-g[0],dy=e.clientY-g[1],ms=Math.max(8,e.timeStamp-g[2]);grip.set(e.pointerId,[e.clientX,e.clientY,e.timeStamp]);idle=0;if(press)press.far+=Math.hypot(dx,dy)
 if(held){const n=m.grasp(boat,...across(e.clientX,e.clientY));if(n&&n.out>.10){const d=turnTo(0,n.round-held.round);held.round=n.round;wheel=clamp(wheel+d,-4.4,4.4);spin=0}wake();return}
 if(grip.size===2){const[a,b]=[...grip.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(wide)far=clamp(far*wide/d,14,34);wide=d;wake();return}
 if(trip||press&&press.far<5)return
 const k=where==='out'?[4.6/W,1.5/H]:[1.35*(W>H?1.25:.8)/W,1/H];if(where==='out'){az+=dx*k[0];el=clamp(el+dy*k[1],.03,.62)}else{yaw+=dx*k[0];pitch=clamp(pitch+dy*k[1],-.7,.6)}
 vaz=mix(vaz,dx*k[0]/ms*1000,.4);vel=mix(vel,dy*k[1]/ms*1000,.4);wake()
})
const lift=e=>{if(!grip.delete(e.pointerId))return;wide=0;const steered=held;if(held?.id===e.pointerId){held=null;ui.sound('up')}if(performance.now()-last>90||e.type==='pointercancel')vaz=vel=0;if(e.type==='pointerup'&&!steered&&press&&press.far<9&&e.timeStamp-press.t<600){vaz=vel=0;tap(e.clientX,e.clientY)}press=null;wake()}
hold.addEventListener('pointerup',lift);hold.addEventListener('pointercancel',lift)
hold.addEventListener('wheel',e=>{if(where!=='out')return;e.preventDefault();far=clamp(far*Math.exp(clamp(e.deltaY,-120,120)*.0016),14,34);idle=0;touched=true;wake()},{passive:false})
addEventListener('keydown',e=>{const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];if(e.key==='Escape'&&where!=='out')go('out');else if(k&&!e.target.closest?.('.q')){if(where==='helm'&&k[0])spin+=k[0]*9;else{vaz+=k[0]*.9;vel+=k[1]*.35}idle=0;touched=true;wake()}})
addEventListener('resize',()=>{size='';wake()});document.addEventListener('visibilitychange',()=>{last=0;wake()})

// ---- opening
const LAMP='<path d="M8 4h8l3 8.500H5zM12 12.500V20M8.500 20h7"/>',PIC=n=>'/architecture/yacht/dusk/dock/'+n+'.webp?v=1'
const swatch=(list,i,on,change,when)=>({label:list[i][0],swatch:list[i][2],is:()=>on()===i,when,go:()=>change(i)})
const rule=document.createElement('hr'),rules=()=>{rule.hidden=where==='helm';const c=document.documentElement.classList;c.toggle('two',where!=='helm');c.toggle('steering',where==='helm')}
const dock=[...HULLS.map((_,i)=>swatch(HULLS,i,()=>hull,paint,()=>where==='out')),...COVERS.map((_,i)=>swatch(COVERS,i,()=>cover,dress,()=>where==='inside'||where==='deck')),rule,
 ...[['out','Outside'],['deck','On deck'],['inside','Inside'],['helm','At the helm']].map(([n,label])=>({label,pic:PIC(n),is:()=>where===n,go:()=>go(n)})),'|',{label:'Lamps',icon:LAMP,is:()=>!!lit,go:lamps}]
const ready=(async()=>{
 const[s,b]=await Promise.all([import('./scene.min.js?v=7'),import('/agency-home/showcase/boat.js?v=9')]);m=s;view=s.view
 // Where the page was asked to open, and links to the older page
 const h=(asked.get('hull')||'').toLowerCase(),i=HULLS.findIndex(x=>x[0].toLowerCase()===({'pacific pearl':'pearl',titanium:'silver'}[h]||h)),c=COVERS.findIndex(x=>x[3]&&x[3]===asked.get('palette')),v={saloon:'inside',inside:'inside',helm:'helm',stern:'deck',deck:'deck'}[asked.get('view')];if(v){where=v;told.add(v)}rules()
 W=hold.clientWidth;H=hold.clientHeight;Object.assign(view,where==='out'?orbit():stand(where))
 const got=await m.open(hold.querySelector('canvas'),low,{webgl:asked.has('gl'),boat:()=>b.boat(low,undefined,true)});got.lost=()=>{scene=null;hold.classList.remove('live')}
 boat=got.boat;boat?.vessel.colour(HULLS[0][1]);scene=got;wake();got.settle();setTimeout(()=>{if(i>0)paint(i);if(c>0)dress(c)},900);return{dock,line:{out:'Tap the hull, or step aboard.',inside:'Tap the sofa.',helm:'Turn the wheel.',deck:'Step inside.'}[where]}
})()
ui=quiet({name:'Boat designer',more:['#more'],wait:ready});ready.catch(e=>console.warn('Shown as a picture',e))
// The boat as it stands, in a link: its paint, its covers and where you are
const here=()=>{const q=[];if(hull)q.push('hull='+encodeURIComponent(HULLS[hull][0]));if(cover)q.push('palette='+COVERS[cover][3]);if(where!=='out')q.push('view='+where);return location.origin+'/architecture/yacht/'+(q.length?'?'+q.join('&'):'')}
document.getElementById('share').onclick=async e=>{const b=e.currentTarget,was='Copy a link to this boat';try{await navigator.clipboard.writeText(here());b.textContent='Copied'}catch{history.replaceState(null,'',here());b.textContent='It’s in the address bar'}setTimeout(()=>{b.textContent=was},2200)}
if(asked.has('debug'))window.boat={go,here,paint,dress,lamps,tap,aim,stands:STANDS,get where(){return where},get trip(){return trip},get scene(){return scene},get m(){return m},look(o){Object.assign(view,o)},set(o){if('az'in o)az=o.az;if('el'in o)el=o.el;if('far'in o)far=o.far;if('yaw'in o)yaw=o.yaw;if('pitch'in o)pitch=o.pitch;if('wheel'in o)wheel=o.wheel;if('hold'in o)held=o.hold;if('turn'in o)view.turn=o.turn}}
