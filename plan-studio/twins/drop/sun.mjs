// Room sunlight: the sun is yours to move. Drag it across its sky and the light goes round the room with it. Touch anything in the room and the sun comes to it,
// and the sky shows everywhere the sun can be and still reach it. Pull it under and the lamps come on. The light is followed by the viewer
// (src/twin/light/asked.ts), the window of sky is sunsky.mjs, and this is the page's side of it.
import{SPAN,STEPS,calendar,clock,sunSky}from'./sunsky.mjs?v=4'
import{sound}from'/agency-home/showcase/click.js'
const $=id=>document.getElementById(id),RAD=Math.PI/180,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),root=document.documentElement,body=document.body,stage=document.querySelector('.stage'),canvas=$('c')
const calm=matchMedia('(prefers-reduced-motion: reduce)'),wait=ms=>new Promise(r=>setTimeout(r,ms)),params=new URLSearchParams(location.search),inpage=root.classList.contains('inpage'),el=(t,c,...k)=>{const e=document.createElement(t);e.className=c;e.append(...k);return e}
/** the hour of midsummer's day that it opens at: the one in the picture that is there first */
const OPEN=8.25
let app=null,E=null,on=false,names=[],night=false,room=-1,back=null,spot=null,pin=null,asks=0,later=0,touched=false

// ---- before the house is here the sun is already up, where it is over the Hauraki Gulf; after that it is the house's own
const gulf=(h,md)=>{const[M,D]=md.split('-').map(Number),dst=M>9||M<4||M===9&&D>=27||M===4&&D<5,d=Date.UTC(2026,M-1,D)/864e5+(h-(dst?13:12))/24-.5+2440588-2451545,G=RAD*(357.5291+.98560028*d),L=G+RAD*(1.9148*Math.sin(G)+.02*Math.sin(2*G))+RAD*102.9372+Math.PI,e=RAD*23.4397,dec=Math.asin(Math.sin(e)*Math.sin(L)),ra=Math.atan2(Math.sin(L)*Math.cos(e),Math.cos(L)),H=RAD*(280.16+360.9856235*d)+RAD*175-ra,p=RAD*-36.8;return Math.asin(Math.sin(p)*Math.sin(dec)+Math.cos(p)*Math.cos(dec)*Math.cos(H))/RAD}
let cal=calendar(gulf)
const box=el('div','sunsky waiting'),S=sunSky(box,{cal,calm:calm.matches,sound,moved,held}),marks=document.createElementNS('http://www.w3.org/2000/svg','svg'),ring=document.createElementNS('http://www.w3.org/2000/svg','path'),tag=el('p','suntag'),hint=el('p','sunhint','Drag the sun, or touch the room.'),dock=el('div','sundock')
marks.setAttribute('class','sunmarks');marks.setAttribute('aria-hidden','true');marks.append(ring);tag.hidden=true;tag.setAttribute('role','status');dock.setAttribute('role','group');dock.setAttribute('aria-label','Rooms')
for(const q of[marks,tag,hint,dock,box])stage.append(q)
S.set(S.at(OPEN,cal.day(0).md),0)
{let n=0;const early=()=>{if(on)return;S.frame();if(n++<900||!root.classList.contains('live'))requestAnimationFrame(early)};early()}

// ---- the sun has moved
/** the hours of day either side of noon, and how far through them it is */
const along=s=>{const e=cal.side(s.f,1.2);return clamp((s.H+e)/(2*e))}
function moved(s,how){
 if(!on)return;const up=s.alt>-.8;clearTimeout(later)
 if(up===night){night=!up;E.date(s.md);if(night)void E.lamps(s.h);else{pupil(s.alt);void E.rest(s.h)}}
 else{pupil(s.alt);E.sky(s.h,s.md,s.f/STEPS*2,along(s));later=setTimeout(settle,how==='drag'?170:260)}
 if(spot)label()
}
/** how far the eye opens by day: a little less as the sun gets low, and further for a room that has none of it */
function pupil(alt){const v=E.level(app.camera.position),l=v?v[0]*.25+v[1]*.6+v[2]*.15:.09;E.grade.day[0]=(.8-.1*(1-clamp((alt-4)/18)))*(1+(clamp((.09/Math.max(l,.01))**.25,1,1.25)-1)*clamp((alt-2)/14))}
/** it stays where it is: its light is followed all the way */
function settle(){if(!on)return;const s=S.now();if(night)void E.lamps(s.h);else{pupil(s.alt);void E.rest(s.h)}}
function held(yes){if(yes){begun();stopDay()}else if(on){clearTimeout(later);later=setTimeout(settle,40)}}
function begun(){if(touched)return;touched=true;body.classList.add('sunbegun')}

// ---- the day goes by once by itself, night and all, until somebody takes it over
const DAY=[[0,null],[1.1,null],[5.4,-4],[7.4,74],[9.7,107.5],[11.2,140],[12.6,180],[13.9,222],[15.2,251],[18,290]]
let day=null
function playDay(){if(calm.matches||touched||document.hidden)return;const s=S.now();day={t:0,from:s.H}}
function stopDay(){day=null}
function dayStep(dt){
 if(!day)return;day.t+=dt;const t=day.t,k=DAY.map(([a,h])=>[a,h??day.from]);let i=0;while(i<k.length-2&&k[i+1][0]<t)i++
 // through the points without a jerk at any of them
 const g=j=>{const a=k[Math.max(0,j-1)],b=k[Math.min(k.length-1,j+1)];return j===0||j===k.length-1?0:(b[1]-a[1])/(b[0]-a[0])},[t0,h0]=k[i],[t1,h1]=k[i+1],w=t1-t0,u=clamp((t-t0)/w),m0=i<1?0:g(i),m1=i+1===1?0:g(i+1),h=(2*u**3-3*u*u+1)*h0+(u**3-2*u*u+u)*w*m0+(-2*u**3+3*u*u)*h1+(u**3-u*u)*w*m1
 S.set(h>180?h-360:h,0);if(t>=k.at(-1)[0]){day=null;settle()}
}

// ---- touch the room
let sky=null
/** the way to the sun from here for every place it can be: rows by the time of year, columns by the hour */
function ways(){
 if(sky)return sky;const rows=2*STEPS+1,cols=97,v=new Float32Array(rows*cols*3);for(let r=0;r<rows;r++){const{md}=cal.day(r/2),n=cal.noon(md);for(let c=0;c<cols;c++){const s=app.sunFor(n+(c/(cols-1)*2-1)*SPAN/15,md);v.set([s.v.x,s.alt>.7?s.v.y:-1,s.v.z],(r*cols+c)*3)}}
 return sky={rows,cols,v}
}
const Hof=c=>(c/96*2-1)*SPAN
/** leaves let it through in flecks: each place in the sky is shown with something of those round it */
function smooth(v,rows,cols){const o=new Float32Array(v.length),K=[1,2,1];for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){let s=0,n=0;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const i=r+a,j=c+b;if(i<0||j<0||i>=rows||j>=cols)continue;const k=K[a+1]*K[b+1];s+=v[i*cols+j]*k;n+=k}o[r*cols+c]=Math.max(s/n,v[r*cols+c]*.6)}return o}
/** when in a day the sun is on it: from and to, in degrees round from noon. A gap of a few minutes is a branch */
function runs(lit,cols,f){
 const r=clamp(f*2,0,2*STEPS),a=Math.floor(Math.min(r,2*STEPS-1)),k=r-a,raw=c=>c<0||c>=cols?0:lit[a*cols+c]*(1-k)+lit[(a+1)*cols+c]*k,v=c=>(raw(c-1)+2*raw(c)+raw(c+1))/4,ON=.42,out=[];let from=null
 for(let c=0;c<=cols;c++){const w=v(c),p=v(c-1);if(w>=ON&&from===null)from=Hof(c-1+(ON-p)/(w-p||1));else if(w<ON&&from!==null){const to=Hof(c-1+(p-ON)/(p-w||1)),z=out.at(-1);if(z&&from-z[1]<6.5)z[1]=to;else if(to-from>1.8)out.push([from,to]);from=null}}
 return out
}
/** the nearest place in the sky that the sun gets to it from, and well inside it: along the day it is, sooner than at another time of the year */
function nearest(lit,soft,rows,cols){
 const s=S.now(),most=lit.reduce((a,b)=>Math.max(a,b),0),least=Math.min(.6,most-.01);let best=null;if(most<.25)return null;for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const q=r*cols+c;if(lit[q]<least)continue;const h=Hof(c),f=r/2,low=cal.up(h,f),cost=((h-s.H)/38)**2+((f-s.f)/1.9)**2+(1-soft[q])*1.7+(low<.14?(.14-low)*7:0);if(!best||cost<best.cost)best={H:h,f,cost}}
 return best
}
/** what is there, and the sky it sees */
async function find(x,y){
 const w=ways(),got=await E.reach(x,y,w.v);if(!got||!on)return null;const c=app.camera.position;if(Math.hypot(got.spot[0]-c.x,got.spot[1]-c.y,got.spot[2]-c.z)>18)return null
 const[,ny]=got.normal,k=Math.abs(ny)>.9?[1,0,0]:[0,1,0],u=cross(got.normal,k),v=cross(got.normal,u),ring=Array.from({length:37},(_,i)=>{const a=i/36*Math.PI*2;return got.spot.map((q,e)=>q+(u[e]*Math.cos(a)+v[e]*Math.sin(a))*.095)}),most=got.lit.reduce((a,b)=>Math.max(a,b),0)
 return{...got,ring,rows:w.rows,cols:w.cols,soft:smooth(got.lit,w.rows,w.cols),ever:most<.25?'Never in the sun':most<.6?'Hardly ever in the sun':''}
}
/** puts the ring, the label and the gold on a spot, or takes them all away */
function present(q){if(q===spot)return;spot=q;if(!q){tag.hidden=true;ring.setAttribute('d','');S.sees(null);return}S.sees({rows:q.rows,cols:q.cols,lit:q.soft});label();place()}
async function touch(x,y){
 begun();stopDay();at=null;const me=++asks;sound('pop');const q=await find(x,y);if(me!==asks||!on)return
 pin=q;present(q);if(!q)return;const to=nearest(q.lit,q.soft,q.rows,q.cols)
 if(!to){box.classList.remove('no');void box.offsetWidth;box.classList.add('no');sound('off');return}
 const s=S.now(),far=Math.abs(to.H-s.H)/60+Math.abs(to.f-s.f)/5;if(far>.03){await S.to(to.H,to.f,clamp(.7+far*.75,.8,2.6));if(me===asks&&on)settle()}
}
// a mouse going over the room shows, as it goes, the sky that each thing under it sees. What was pressed is come back to when it leaves
let at=null,looking=false
async function hover(){
 if(looking)return;looking=true;while(at&&on){const[x,y]=at;at=null;if(S.held||S.flying)break;const q=await find(x,y);if(!on||!inside||S.held||S.flying)break;present(q??pin);await new Promise(r=>requestAnimationFrame(r))}looking=false
}
let inside=false
canvas.addEventListener('pointermove',e=>{if(!on||e.pointerType!=='mouse'||e.buttons||fingers.size)return;inside=true;const r=canvas.getBoundingClientRect();at=[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];void hover()})
canvas.addEventListener('pointerleave',()=>{inside=false;at=null;if(on)present(pin)})
const cross=(a,b)=>{const c=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],l=Math.hypot(...c)||1;return c.map(v=>v/l)}
function drop(){asks++;pin=null;present(null)}
/** an hour to the nearest five minutes, and its am or pm only where the next one hasn't the same */
const span=([a,b])=>{const p=clock(a),q=clock(b);return(p.slice(-2)===q.slice(-2)?p.slice(0,-3):p)+' – '+q}
function label(){
 const s=S.now(),n=cal.noon(s.md),r=runs(spot.lit,spot.cols,s.f).map(([a,b])=>[n+a/15,n+b/15]),what=spot.on.replace(/^the /,''),name=what[0].toUpperCase()+what.slice(1)
 const t=r.length?r.slice(0,2).map(span).join(', '):spot.ever||`No sun in ${s.month}`;if(tag.dataset.t!==name+t){tag.dataset.t=name+t;tag.replaceChildren(el('b','',name),' '+t)}tag.classList.toggle('none',!r.length);tag.hidden=false
}
/** the ring lies on what was touched, and its label stands over it */
function place(){
 if(!spot)return;const w=stage.clientWidth,h=stage.clientHeight,p=spot.ring.map(q=>E.project({x:q[0],y:q[1],z:q[2]}));if(p.some(q=>q[2]<.15)){ring.setAttribute('d','');tag.style.opacity=0;return}
 ring.setAttribute('d','M'+p.map(q=>(q[0]*w).toFixed(1)+' '+(q[1]*h).toFixed(1)).join('L')+'Z');const xs=p.map(q=>q[0]*w),ys=p.map(q=>q[1]*h),x=(Math.min(...xs)+Math.max(...xs))/2,y=Math.min(...ys),b=tag.offsetWidth/2+10,top=box.offsetTop+box.offsetHeight+34,under=y-54<top
 tag.style.opacity=x<-30||x>w+30||y<0||y>h?0:1;tag.style.transform=`translate(${clamp(x,b,Math.max(b,w-b)).toFixed(1)}px,${(under?Math.max(...ys)+14:y-56).toFixed(1)}px) translate(-50%,0)`
}

// ---- looking round: a head turning where it stands
const fingers=new Map();let down=null,spin=[0,0],pinch=0
function turn(x,y){const c=app.camera,t=app.controls.target,p=c.position,up=c.fov*RAD,d=[t.x-p.x,t.y-p.y,t.z-p.z],yaw=Math.atan2(d[2],d[0])-x*2*Math.atan(Math.tan(up/2)*c.aspect),pitch=clamp(Math.atan2(d[1],Math.hypot(d[0],d[2]))+y*up,-1.35,1.2),k=Math.cos(pitch)*3;t.set(p.x+Math.cos(yaw)*k,p.y+Math.sin(pitch)*3,p.z+Math.sin(yaw)*k);app.controls.update();app.wake(.3)}
function zoom(k){const c=app.camera;c.fov=clamp(c.fov*k,20,lens()*1.12);c.updateProjectionMatrix();app.wake(.4)}
const lens=()=>{const r=app.camera.aspect;return r>=1?52:Math.min(74,52+(1-r)*44)}
canvas.addEventListener('pointerdown',e=>{if(!on||e.button)return;e.stopImmediatePropagation();fingers.set(e.pointerId,[e.clientX,e.clientY]);canvas.setPointerCapture(e.pointerId);spin=[0,0];pinch=0;E.land();down=fingers.size===1?{x:e.clientX,y:e.clientY,t:e.timeStamp,far:0}:null},true)
canvas.addEventListener('pointermove',e=>{
 const was=fingers.get(e.pointerId);if(!on||!was)return;e.stopImmediatePropagation();const w=stage.clientWidth,h=stage.clientHeight,dx=e.clientX-was[0],dy=e.clientY-was[1];fingers.set(e.pointerId,[e.clientX,e.clientY])
 if(fingers.size===2){const[a,b]=[...fingers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)zoom(pinch/d);pinch=d;turn(dx/w/2,dy/h/2);return}
 if(down)down.far+=Math.hypot(dx,dy);if(!down||down.far>6){begun();turn(dx/w,dy/h);spin=[dx/w,dy/h]}
},true)
for(const n of['pointerup','pointercancel'])canvas.addEventListener(n,e=>{if(!fingers.delete(e.pointerId))return;e.stopImmediatePropagation();pinch=0;const d=down;down=null;if(n==='pointercancel'){spin=[0,0];return}if(on&&d&&d.far>=9)present(pin);if(on&&d&&d.far<9&&e.timeStamp-d.t<700){spin=[0,0];const r=canvas.getBoundingClientRect();void touch((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)}},true)
canvas.addEventListener('wheel',e=>{if(!on)return;e.preventDefault();e.stopImmediatePropagation();zoom(Math.exp(clamp(e.deltaY,-90,90)*.0022))},{capture:true,passive:false})
addEventListener('keydown',e=>{if(!on||e.key!=='Escape')return;if(spot)drop();else if(!inpage)shut()})

// ---- the rooms. The example's are stood in by eye, for a wide screen and for a tall one; any other plan's are worked out
const HERE={'Living and dining':['Living room','living',[4.73,1.52,7],[2.04,1.25,5.67],[3.4,1.52,7.3],[1.81,1.25,4.76]],Kitchen:['Kitchen','kitchen',[4.5,1.55,3.44],[.9,1,.7],[4.2,1.6,4.9],[2.3,1.1,.9]],'Bedroom 2':['Bedroom','bed',[7.98,1.55,4.72],[10.3,.95,6.58],[8.1,1.6,4.8],[10,.9,6.3]],Deck:['Deck','deck',[-.95,1.75,11.2],[4.6,.35,8.2],[-.95,1.8,11.35],[3.2,.3,8.4]]}
const sample=()=>root.classList.contains('sample')&&names.length===10,wide=()=>app.camera.aspect>=1,called=i=>i<0?'Deck':names[i]
const small=i=>/wardrobe|robe|cupboard|store|hall|corridor|passage|entry|foyer|garage/i.test(names[i]),main=()=>{const i=names.findIndex(n=>/living|lounge|family|sitting/i.test(n));if(i>=0)return i;const size=k=>{const[a,b,c,d]=E.layout.rooms[k].at;return(c-a)*(d-b)};return names.map((_,k)=>k).filter(k=>!small(k)).sort((a,b)=>size(b)-size(a))[0]??0}
async function where(i){
 const h=sample()&&HERE[called(i)];if(h)return wide()?{eye:h[2],look:h[3]}:{eye:h[4],look:h[5]};if(i>=0){const s=await E.spot(i,[],.3);/* looking down by half as much: the sky has the top of the picture */if(s)return{eye:s.eye,look:[s.look[0],s.eye[1]+(s.look[1]-s.eye[1])*.5,s.look[2]]}}
 const r=E.floor(i),m=[(r.at[0]+r.at[2])/2,(r.at[1]+r.at[3])/2];return{eye:[m[0],r.y+1.6,m[1]],look:[m[0]+1,r.y+1,m[1]+1]}
}
function rooms(){
 const list=sample()?Object.keys(HERE).map(k=>k==='Deck'?E.deck:names.indexOf(k)).filter(i=>i!==null&&i!==-1):[...names.keys()].filter(i=>!small(i)&&!/bath|ensuite|wc|toilet|laundry/i.test(names[i])).slice(0,7).concat(E.deck!==null?[E.deck]:[])
 const many={},plain=i=>{const n=called(i).replace(/ and dining$/i,''),k=many[n]=(many[n]??0)+1;return k<2?n:/\d$/.test(n)?n+'bcdefg'[k-2]:n+' '+k};dock.className='sundock'+(sample()?' pics':'');dock.replaceChildren(...list.map(i=>{const b=document.createElement('button'),h=sample()&&HERE[called(i)];b.type='button';b.dataset.room=i;if(h){const im=new Image(52,52);im.src=`media/stand-${h[1]}.webp?v=1`;im.alt='';im.draggable=false;b.title=h[0];b.setAttribute('aria-label',h[0]);b.append(im)}else b.textContent=plain(i);b.onclick=()=>visit(i);return b}));dock.hidden=list.length<2
}
const pressed=()=>{for(const b of dock.children)b.setAttribute('aria-pressed',String(+b.dataset.room===room))}
/** the hour of the day being shown that a floor gets most sun at, or null */
async function best(i){const f=await E.sun(i),p=f.patches.reduce((x,p)=>p.h>=6.5&&p.h<=19&&(!x||p.area*Math.min(1.4,.5+p.deep)>x.area*Math.min(1.4,.5+x.deep))?p:x,null);return p&&p.area>f.size*.02?p.h:null}
let visits=0
async function visit(i){
 if(!on||i===room)return;begun();stopDay();S.stop();drop();const me=++visits;room=i;pressed();const v=await where(i);if(me!==visits||!on)return
 if(calm.matches){root.classList.add('blink');await wait(160);app.camera.position.set(...v.eye);app.controls.target.set(...v.look);app.controls.update();app.wake(1);root.classList.remove('blink')}else void E.go(v.eye,v.look,i)
 // the sun comes too, to where it does most
 const h=night?null:await best(i);if(me!==visits||!on||h===null||S.held||spot)return;const s=S.now(),to=S.at(h,s.md);if(Math.abs(to-s.H)>9){await S.to(to,s.f,1.9);if(me===visits)settle()}
}

// ---- every frame
let last=0,seen=''
function tick(t){
 if(!on)return;requestAnimationFrame(tick);const dt=last?clamp((t-last)*.001,0,.06):.016;last=t;if(document.hidden)return
 E.tick(dt);dayStep(dt);if(!fingers.size&&(Math.abs(spin[0])>1e-5||Math.abs(spin[1])>1e-5)){turn(spin[0],spin[1]);const k=Math.exp(-dt*7);spin=[spin[0]*k,spin[1]*k]}
 S.frame();if(spot){const c=app.camera,k=[...c.matrixWorld.elements,c.fov,c.aspect,stage.clientHeight,tag.dataset.t].join();if(k!==seen){seen=k;place()}}
}
/** the glass doors that stand open for a walk are shut, as they were when the light was followed */
function doors(shut){app.scene.traverse(o=>{const by=o.userData.slid;if(by)o.position.x+=shut?-by:by})}

/** the sun under, and the lamps on; or up again where it was */
let was=null
export function lampsOn(){if(!on)return;begun();stopDay();const s=S.now();if(night){const w=was??{H:S.at(9,s.md),f:s.f};was=null;return S.to(w.H,w.f,1.5).then(settle)}was={H:s.H,f:s.f};return S.to(cal.side(s.f,-7),s.f,1.7).then(settle)}

let opening=false
/** `straight`: the page came here first, so nothing has been drawn yet */
export async function open(straight=false){
 if(on||opening)return false;app=window.__twin;E=app?.asking?.();if(!E&&app?.traced&&!app.traced.plan&&!app.built.traced?.opened){opening=true;await Promise.race([app.followed(),wait(6e4)]);opening=false;E=app.asking()}
 if(!E){box.remove();return false}if(!box.isConnected)stage.append(box)
 names=E.layout.rooms.map(r=>r.name);sky=null;cal=calendar((h,md)=>app.sunFor(h,md).alt);S.use(cal);S.set(S.at(OPEN,cal.day(0).md),0)
 back={eye:app.camera.position.clone(),look:app.controls.target.clone(),fov:app.camera.fov,date:$('sundate').value};app.pickHook=()=>true;app.orbitOn=false;app.controls.enabled=false;body.classList.add('sunny');if(!straight){root.classList.add('blink');await wait(200)}app.paused=true;if(sample())doors(true)
 // the room is left as warm and as dim as it would look, and not as an eye makes of it that has had time to get used to it
 E.grade={day:[.8,.85,.055],lamps:[.76,.42,0],view:4.6};const first=cal.day(0).md,light=E.enter(OPEN,first),i=main(),v=await where(i);room=i;app.camera.fov=lens();app.camera.updateProjectionMatrix();app.camera.position.set(...v.eye);app.controls.target.set(...v.look);app.controls.update();rooms();pressed();await Promise.all([app.prime(),light])
 if(!app.traced.plan){on=true;shut();return false}
 await app.prime();app.updateInterior(9);app.paused=false;app.wake(2);await app.drawn();on=true;night=false;last=0;requestAnimationFrame(tick);root.classList.remove('blink');root.classList.add('live');box.classList.remove('waiting')
 E.over([0,STEPS/2,STEPS].map(f=>{const{md}=cal.day(f),n=cal.noon(md),e=cal.side(f,1.2)/15;return{md,from:n-e,to:n+e}}),[0,along(S.now())])
 window.__sun={S,E,cal,touch,visit,lampsOn,playDay,still(){begun();stopDay();S.stop()},get state(){return{...S.now(),night,room,spot:spot&&{on:spot.on,at:spot.spot,text:tag.textContent},done:E.done,day:!!day}}};dispatchEvent(new Event('assembl:sunny'))
 // it waits for enough of the day's light to be ready for it to go by in
 void(async()=>{const t=performance.now();while(on&&!touched&&E.done<.24&&performance.now()-t<6000)await wait(80);if(on)playDay()})();return true
}
export function shut(){
 if(!on)return;on=false;clearTimeout(later);stopDay();S.stop();drop();body.classList.remove('sunny','sunbegun');touched=false;if(sample())doors(false);app.pickHook=null;app.controls.enabled=true;E.grade=null;void E.leave();app.camera.fov=back.fov;app.camera.updateProjectionMatrix();app.camera.position.copy(back.eye);app.controls.target.copy(back.look);app.controls.update();app.wake(2)
 if(params.has('sun')){params.delete('sun');history.replaceState(null,'',location.pathname+'?'+params)}dispatchEvent(new Event('assembl:sunshut'))
}
$('slowLeave').addEventListener('click',()=>{if(on)shut()})
document.addEventListener('visibilitychange',()=>{last=0})
new ResizeObserver(()=>{if(on){app.camera.fov=lens();app.camera.updateProjectionMatrix();seen=''}}).observe(stage)
