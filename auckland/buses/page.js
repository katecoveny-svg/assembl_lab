// Buses, trains and ferries: the page. Where everything is comes from the timetable (timetable.js); the city and the vehicles are drawn in scene.js.
// All times are New Zealand time (Pacific/Auckland).
import * as N from '../../waitemata-tides/tide.js'
import {sharpness,cardWork} from '../../shared/sharp/sharp.mjs?v=1'
import {open as openTimes,unzip,day as tripsOn,covers,busy,ends,routeOf,headOf,lineOf} from './timetable.js?v=1'
import {quiet} from '../../shared/quiet/quiet.mjs?v=2'

const $=id=>document.getElementById(id),q=new URLSearchParams(location.search),clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),RAD=Math.PI/180
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,coarse=matchMedia('(pointer: coarse)').matches,small=matchMedia('(max-width: 760px)'),low=q.get('quality')==='low'||coarse&&Math.min(innerWidth,innerHeight)<900||small.matches
const LINK={INN:'InnerLink',OUT:'OuterLink',CTY:'CityLink',TMK:'TāmakiLink',AIR:'AirportLink',HUIA:'Te Huia'},COLOUR={bus:'#33212f',train:'#b4532f',ferry:'#246f84'},KIND={bus:'Buses',train:'Trains',ferry:'Ferries'},A=4.5*3600,B=26*3600

// ---- the day ----
let table=null,date='',s=0,lists=[],curve=null,most=1,playing=false,rush=0,held=false,shown={bus:true,train:true,ferry:true},ride=-1,scene=null,out=0
const midnight=d=>N.dayStart(d),moment=()=>midnight(date)+s,clockOf=x=>{const m=Math.floor(((x%86400)+86400)%86400/60),h=Math.floor(m/60);return ((h+11)%12+1)+':'+String(m%60).padStart(2,'0')+(h<12?' am':' pm')}
function setDate(d){date=d;$('which').innerHTML='Timetable<br>'+N.shortDate(d);lists=[[tripsOn(table,d),0],[tripsOn(table,N.addDays(d,-1)),86400],[tripsOn(table,N.addDays(d,1)),-86400]];draw()}
const counts=()=>{let sum=null;for(const[l,add]of lists){const c=busy(table,l,A+add,B+add,300,i=>shown[routeOf(table,i).kind]);if(!sum)sum=c;else for(let k=0;k<c.length;k++)sum[k]+=c[k]}return sum}
const xOf=t=>clamp((t-A)/(B-A)),hill=t=>{const f=xOf(t)*(curve.length-1),i=Math.min(curve.length-2,Math.floor(f));return (curve[i]+(curve[i+1]-curve[i])*(f-i))/most}
function draw(){
 curve=counts();most=Math.max(1,...curve);const p=[...curve].map((c,i)=>`${(i/(curve.length-1)*1000).toFixed(1)} ${(100-c/most*96).toFixed(1)}`).join('L')
 $('curve').innerHTML=`<defs><clipPath id="past"><rect id="pastBox" x="0" y="-5" width="0" height="110"/></clipPath></defs><path class="all" d="M0 100L${p}L1000 100Z"/><path class="gone" clip-path="url(#past)" d="M0 100L${p}L1000 100Z"/>`;tell()
}
$('hours').innerHTML=[[6,'6 am'],[9,'9'],[12,'Noon'],[15,'3'],[18,'6 pm'],[21,'9'],[24,'Midnight']].map(([h,t])=>`<span style="left:${xOf(h*3600)*100}%">${t}</span>`).join('')
let told='',box=null,half=90;const measure=()=>{const a=$('day').getBoundingClientRect(),b=$('curve').getBoundingClientRect();box={left:b.left-a.left,top:b.top-a.top,w:b.width,h:b.height,all:a.width}};addEventListener('resize',measure)
function tell(){
 if(!curve)return;if(!box?.w)measure();const x=xOf(s),c=$('curve'),{left,top,w,h}=box;$('pastBox').setAttribute('width',x*1000);const y=top+h*(1-hill(s)*.96);$('thumb').style.transform=`translate(${(left+x*w).toFixed(1)}px,${(y-14).toFixed(1)}px)`
 const t=clockOf(s),k=$('clock'),said=t+out;if(said!==told){told=said;k.firstChild.textContent=t;k.lastChild.textContent=out+' on the move';half=k.offsetWidth/2+2;c.setAttribute('aria-valuenow',String(Math.round((s-A)/60)));c.setAttribute('aria-valuetext',t+', '+out+' on the move')}k.style.transform=`translateX(${clamp(left+x*w,half,box.all-half).toFixed(1)}px)`
}
function go(t,byHand=true){const was=Math.floor(s/1800);s=clamp(t,A,B-1);if(byHand){rush=0;if(Math.floor(s/1800)!==was)frameUI.sound('notch')}scene?.set({time:moment()});tell()}
{
 const c=$('curve'),day=$('day'),at=e=>{const r=c.getBoundingClientRect();go(A+clamp((e.clientX-r.left)/r.width)*(B-A))}
 day.addEventListener('pointerdown',e=>{if(e.button)return;held=true;day.setPointerCapture(e.pointerId);at(e);frameUI.touch()});day.addEventListener('pointermove',e=>held&&at(e));for(const n of['pointerup','pointercancel'])day.addEventListener(n,()=>held=false);day.style.touchAction='none';day.style.cursor='ew-resize'
 c.addEventListener('keydown',e=>{const d={ArrowRight:300,ArrowUp:300,ArrowLeft:-300,ArrowDown:-300,PageUp:3600,PageDown:-3600}[e.key];if(d){go(s+d);e.preventDefault()}else if(e.key==='Home')go(A);else if(e.key==='End')go(B)})
}

// ---- where you are looking from: round a spot on the ground, at a distance ----
const PLACES={
 town:{x:-330,y:60,z:-60,yaw:.582,pitch:.258,dist:1411},
 harbour:{x:-40,y:14,z:-250,yaw:2.73,pitch:.53,dist:1560},
 bridge:{x:-1700,y:30,z:-1850,yaw:-2.44,pitch:.148,dist:1217},
 region:{x:-100,y:20,z:300,yaw:.241,pitch:.419,dist:7330}},look={...PLACES.town},want={...look},WIDE=[150,13000]
const off={yaw:0,pitch:0,dist:1};let place='town',raise=0
function visit(n){place=n;getOff(false);Object.assign(want,PLACES[n],small.matches?n==='region'?{x:-300,z:-900,pitch:.66,dist:9000}:{dist:PLACES[n].dist*1.25}:{})}
const near=(a,b)=>{let d=(b-a)%(2*Math.PI);if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI;return d}
/** The least you have to look down to see a spot past the buildings. */
function clearOf(t,yaw,from,dist){
 const g=scene.tall;if(!g)return from;const X=Math.sin(yaw),Z=Math.cos(yaw);for(let p=from;p<1.34;p+=.07){const c=Math.cos(p)*dist,u=Math.sin(p)*dist;let ok=true;for(let r=14;r<dist;r+=9){const f=r/dist;if(g.at(t.x+X*c*f,t.z+Z*c*f)>t.y+u*f+2){ok=false;break}}if(ok)return p}return 1.34
}
function camera(dt,v){
 const k=(rate)=>reduced?1:1-Math.exp(-dt*rate)
 if(v){
  // behind the one you are riding, and above whatever is in the way
  const yaw=Math.atan2(-v.dx,-v.dz)+off.yaw,long={bus:240,train:300,ferry:190}[v.k]*off.dist*(small.matches?1.2:1),low_=clamp({bus:.56,train:.5,ferry:.2}[v.k]+off.pitch,.08,1.34);look.yaw+=near(look.yaw,yaw)*k(1.5);const up=clearOf({x:v.x,y:v.y+4,z:v.z},look.yaw,low_,long);look.pitch+=(up-look.pitch)*k(up>look.pitch?3.2:.9);look.dist+=(long-look.dist)*k(2.2);const f=k(raise<1?2.4+raise*30:60);raise=Math.min(1,raise+dt*.45);look.x+=(v.x-look.x)*f;look.y+=(v.y+4-look.y)*f;look.z+=(v.z-look.z)*f
 }else{const f=k(3.4);for(const n of['x','y','z','pitch'])look[n]+=(want[n]-look[n])*f;look.yaw+=near(look.yaw,want.yaw)*f;look.dist*=Math.exp(Math.log(want.dist/look.dist)*f)}
 const c=Math.cos(look.pitch)*look.dist;scene.set({still:true,at:{x:look.x+Math.sin(look.yaw)*c,y:Math.max(12,look.y+Math.sin(look.pitch)*look.dist),z:look.z+Math.cos(look.yaw)*c,yaw:look.yaw,pitch:-look.pitch,focal:small.matches?1.05:1.08,line:small.matches?.40:.42},...weather()})
}
// the further out, the clearer the air, and the trees give way to the photograph. By night the picture is opened up a little more
let sun=0,sunAt=-1e9;function weather(){const t=moment();if(Math.abs(t-sunAt)>60){sunAt=t;sun=N.sunPosition(t).alt}const far=clamp((look.dist-1600)/5000);return {air:.7-.55*far,trees:1-clamp((look.dist-3600)/1500),trunks:look.dist<420,bright:1.3-.1*far+.35*clamp((2-sun)/9)+(ride>=0?.22*clamp((26-sun)/22):0)}}

// ---- touch: one finger turns it, two bring it closer or slide it along; a tap picks what is there ----
const view=$('view'),fingers=new Map();let moved=0,pinch=null
const turn=(dx,dy)=>{if(ride>=0){off.yaw-=dx*.0052;off.pitch=clamp(off.pitch+dy*.004,-.34,.9)}else{want.yaw-=dx*.0046;want.pitch=clamp(want.pitch+dy*.0036,.10,1.38);place=''}},zoom=f=>{if(ride>=0)off.dist=clamp(off.dist*f,.3,6);else{want.dist=clamp(want.dist*f,...WIDE);place=''}}
const slide=(dx,dy)=>{if(ride>=0)return;const k=look.dist/view.clientHeight*1.1,c=Math.cos(look.yaw),n=Math.sin(look.yaw);want.x=clamp(want.x-(dx*c+dy*n)*k,-9000,9000);want.z=clamp(want.z+(dx*n-dy*c)*k,-9000,9000);place=''}
view.addEventListener('pointerdown',e=>{view.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY]);if(fingers.size===1)moved=0;view.classList.add('held');frameUI.touch()})
view.addEventListener('pointermove',e=>{
 const p=fingers.get(e.pointerId);if(!p){if(e.pointerType==='mouse')view.classList.toggle('over',!!hit(e.clientX,e.clientY));return}
 const dx=e.clientX-p[0],dy=e.clientY-p[1];moved+=Math.abs(dx)+Math.abs(dy);if(fingers.size===1){if(moved>6)(e.shiftKey||e.buttons&2?slide:turn)(dx,dy)}
 p[0]=e.clientX;p[1]=e.clientY;if(fingers.size===2){const[a,b]=[...fingers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(pinch){zoom(pinch.d/Math.max(d,1));slide(m[0]-pinch.m[0],m[1]-pinch.m[1])}pinch={d,m};moved=99}
})
for(const n of['pointerup','pointercancel'])view.addEventListener(n,e=>{const was=fingers.size;fingers.delete(e.pointerId);pinch=null;if(!fingers.size)view.classList.remove('held');if(n==='pointerup'&&was===1&&moved<=8){const v=hit(e.clientX,e.clientY);if(v){frameUI.sound('down');frameUI.sound('up',.075);board(v.i)}else if(ride>=0)getOff()}})
view.addEventListener('dblclick',async e=>{if(ride>=0||!scene)return;const p=await scene.city.pick(e.clientX/innerWidth,e.clientY/innerHeight);if(p){want.x=p.x;want.z=p.z;want.dist=clamp(want.dist*.55,...WIDE);place=''}})
view.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY,-240,240)*(e.ctrlKey?.008:.0012)))},{passive:false});view.addEventListener('contextmenu',e=>e.preventDefault())
view.addEventListener('keydown',e=>{const d={ArrowLeft:[-26,0],ArrowRight:[26,0],ArrowUp:[0,18],ArrowDown:[0,-18]}[e.key];if(d){turn(...d);e.preventDefault()}else if(e.key==='+'||e.key==='=')zoom(.82);else if(e.key==='-')zoom(1.22);else if(e.key==='Escape')getOff()})

// ---- riding one ----
const bound=h=>{const p=h.split(/\s+via\s+/i)[0].split(/\s+to\s+/i);return p.length<2?h:p.at(-1).replace(/\s+(in)?direct.*$/i,'').replace(/\s*(pier\s*)?\d+$/i,'').replace(/\s+(anti\s*)?clockwise$/i,'').trim()||h}
const goes=h=>/\sto\s/i.test(h)?'To '+bound(h):/anti\s*clockwise/i.test(h)?'Anticlockwise':/clockwise/i.test(h)?'Clockwise':h,LINE={'E-W':'East West line','S-C':'South City line','O-W':'Onehunga West line'}
const nameOf=i=>{const r=routeOf(table,i);return r.kind==='ferry'?bound(headOf(table,i)):LINK[r.no]??r.no}
const neat=n=>n.replace(/^Stop [A-Z]\d* /,'').replace(/ (Train|Bus|Ferry) (Station|Terminal)( \d+)?$/i,' $2')
function board(i){ride=i;raise=0;off.yaw=off.pitch=0;off.dist=1;place='';playing=false;rush=0;frameUI.say('',0);$('ride').className='q '+routeOf(table,i).kind;$('ride').hidden=false;ticket(null);scene.tops();frameUI.sync()}
function getOff(stay=true){if(ride<0)return;ride=-1;$('ride').hidden=true;if(stay)Object.assign(want,{x:look.x,y:14,z:look.z,yaw:look.yaw,pitch:Math.max(.5,look.pitch),dist:Math.max(620,look.dist*2.2)});frameUI.sync()}
let ticketSaid=''
function ticket(v){
 const i=ride,r=routeOf(table,i),l=lineOf(table,i),k=v?table.lo[l]+v.next:-1,p=table.pat[i],when=v?table.begin[i]+table.reach[table.po[p]+v.next]:0,stop=v?neat(table.names[table.stop[k]]):''
 const line=v?(v.low?'Under the city. ':'')+(v.next===table.po[p+1]-table.po[p]-1?'Last stop ':'Next ')+stop+', '+clockOf(when).replace(' ','\u00a0'):'',said=i+line;if(said===ticketSaid)return;ticketSaid=said;const e=$('ride');e.querySelector('b').textContent=r.kind==='ferry'?'Ferry':LINK[r.no]??r.no;e.querySelector('strong').textContent=goes(headOf(table,i));e.querySelector('span').textContent=line||LINE[r.no]||''
}
$('ride').querySelector('button').addEventListener('click',()=>getOff())
/** A good one to ride, and another each time it is asked: a ferry coming in, a bus down Queen Street, a train in the open, then whichever is nearest. */
let turnOf=0,all=[];const been=new Set
function rideOne(){
 const left=v=>ends(table,v.i)-s-v.add,near=v=>Math.hypot(v.x+300,v.z-100),home=v=>bound(headOf(table,v.i))==='Downtown',kinds=[v=>v.k==='ferry'&&near(v)<(home(v)?6500:3600)&&near(v)>1150,v=>v.k==='bus'&&routeOf(table,v.i).no==='CTY'&&near(v)<1500,v=>v.k==='train'&&!v.low&&near(v)<4200,v=>v.k==='bus'&&near(v)<1900]
 for(let n=0;n<kinds.length;n++){const fits=all.filter(v=>shown[v.k]&&!been.has(v.i)&&left(v)>150&&kinds[(turnOf+n)%kinds.length](v)).sort((a,b)=>near(a)-near(b)+(a.k==='ferry'?(home(b)-home(a))*9e3:0));if(fits.length){turnOf=(turnOf+n+1)%kinds.length;been.add(fits[0].i);return board(fits[0].i)}}
 been.clear()
}

// ---- a number over each one ----
const paper=$('marks'),pen=paper.getContext('2d');let marks=[],dpr=1,bare=false;const flags=new Map()
const hit=(x,y)=>{let best=null,at=coarse?30:22;for(const v of marks){const d=v.box?Math.max(Math.abs(x-v.bx)-v.bw/2,Math.abs(y-v.by)-13,0):99,e=Math.min(d,Math.hypot(x-v.px,y-v.py)-4);if(e<at){at=e;best=v}}return best}
function label(seen,dt){
 const w=innerWidth,h=innerHeight;if(paper.width!==Math.round(w*dpr)||paper.height!==Math.round(h*dpr)){paper.width=Math.round(w*dpr);paper.height=Math.round(h*dpr)}pen.setTransform(dpr,0,0,dpr,0,0);pen.clearRect(0,0,w,h);marks=[]
 for(const v of seen){const p=scene.project(v.x,v.y+(v.k==='ferry'?9:4.5),v.z);if(!p||p.behind||p.x<-30||p.x>w+30||p.y<-30||p.y>h+30)continue;v.px=p.x;v.py=p.y;v.box=false;marks.push(v)}
 marks.sort((a,b)=>b.d-a.d);const floor=h-(bare?6:small.matches?170:190)
 // every one is a dot, bigger as it comes closer
 for(const v of marks){const a=clamp((v.d-620)/500)*clamp(1.25-v.d/(look.dist*7+9000),.3);if(v.i===ride||a<=.01)continue;const r=clamp(4300/v.d,look.dist>4200?2.7:1.7,3.6);pen.globalAlpha=v.low?a*.6:a;pen.beginPath();pen.arc(v.px,v.py,r+(r>2.4?1.6:.8),0,7);pen.fillStyle='rgba(249,246,242,.95)';pen.fill();pen.beginPath();pen.arc(v.px,v.py,r,0,7);pen.fillStyle=COLOUR[v.k];pen.fill()}pen.globalAlpha=1
 // the nearest that fit have their number up; one that has it keeps it while it can
 const taken=[],most_=small.matches?16:44,order=marks.filter(v=>v.i===ride||v.d<(look.dist>4200?0:3400)).sort((a,b)=>(a.i===ride?-1e6:a.d*(flags.has(a.i)?.62:1)*(a.k==='bus'?1:.6))-(b.i===ride?-1e6:b.d*(flags.has(b.i)?.62:1)*(b.k==='bus'?1:.6)));let n=0;const now=new Set
 for(const v of order){
  if(n>=most_||v.py>floor||v.py<92)continue;const big=v.i===ride?1.18:clamp(1500/v.d,.78,1),t=nameOf(v.i);pen.font=`600 ${14.5*big}px Instrument, system-ui, sans-serif`;const tw=pen.measureText(t).width,bw=Math.max(26*big,tw+16*big),bh=24*big,x=v.px,y=v.py-26*big;if(taken.some(q=>Math.abs(q[0]-x)<(q[2]+bw)/2+3&&Math.abs(q[1]-y)<(q[3]+bh)/2+3))continue
  taken.push([x,y,bw,bh]);n++;now.add(v.i);Object.assign(v,{box:true,bx:x,by:y,bw});v.t=t;v.bh=bh;v.big=big
 }
 for(const i of now)flags.set(i,Math.min(1,(flags.get(i)??0)+dt*4));for(const[i,a]of flags)if(!now.has(i)){const b=a-dt*5;b<=0?flags.delete(i):flags.set(i,b)}
 for(let k=order.length-1;k>=0;k--){
  const v=order[k];if(!v.box)continue;const a=(flags.get(v.i)??1)*(v.low&&v.i!==ride?.78:1),me=v.i===ride,x=v.bx-v.bw/2,y=v.by-v.bh/2;pen.globalAlpha=a;pen.font=`600 ${14.5*v.big}px Instrument, system-ui, sans-serif`;pen.textAlign='center';pen.textBaseline='middle'
  pen.beginPath();pen.moveTo(v.px-3.4,v.by+v.bh/2-1);pen.lineTo(v.px+3.4,v.by+v.bh/2-1);pen.lineTo(v.px,v.by+v.bh/2+5);pen.closePath();pen.roundRect(x,y,v.bw,v.bh,v.bh/2);pen.shadowColor='rgba(33,18,31,.38)';pen.shadowBlur=9;pen.shadowOffsetY=2;pen.fillStyle=me||v.k!=='bus'?COLOUR[v.k]:'#f9f6f2';pen.fill();pen.shadowColor='transparent';pen.fillStyle=me||v.k!=='bus'?'#f9f6f2':'#33212f';pen.fillText(v.t,v.bx,v.by+.5);pen.globalAlpha=1
 }
}

// ---- the frame round it ----
const BUS='<rect x="4.500" y="4.500" width="15" height="12.500" rx="2.500"/><path d="M4.500 11h15M8 17v2.200M16 17v2.200M8 14v.01M16 14v.01"/>',TRAIN='<rect x="6" y="3.500" width="12" height="13" rx="3.500"/><path d="M6 10h12M9 13.300v.01M15 13.300v.01M9 16.500 6.500 20M15 16.500l2.500 3.500"/>',FERRY='<path d="M3.500 13.500h17L18 18H6zM7 13.500V9.500h10v4M9.500 9.500V6.500h4v3M3 20.500c1.500 0 1.500-1 3-1s1.500 1 3 1 1.500-1 3-1 1.500 1 3 1 1.500-1 3-1 1.500 1 3 1"/>'
const kind=(k,icon)=>({label:KIND[k],icon,go:()=>{const only=KINDS.every(n=>shown[n]===(n===k));for(const n of KINDS)shown[n]=only||n===k;if(ride>=0&&!shown[routeOf(table,ride).kind])getOff();draw();return only?'All of them':KIND[k]+' only'},is:()=>shown[k]&&!KINDS.every(n=>shown[n])}),KINDS=['bus','train','ferry'],spotPic=(n,label)=>({label,pic:`/auckland/buses/img/dock-${n}.webp?v=1`,go:()=>visit(n),is:()=>place===n})
let ready;const frameUI=quiet({name:'Buses, trains and ferries',line:'Drag the day, or tap one to ride it.',more:[...$('notes').children],wait:new Promise((ok,no)=>ready=[ok,no])})
const dock=[{label:'Ride one',text:'Ride one',is:()=>ride>=0,go:rideOne},{label:'Play the day',hush:1,face:()=>playing?'stop':'play',icon:'play',go:()=>{playing=!playing;rush=0;if(playing&&s>B-1800)go(6*3600,false);return playing?ride>=0?'Eight times as fast':'An hour a minute':'As it runs'}},'|',spotPic('town','The city'),spotPic('harbour','The waterfront'),spotPic('bridge','The bridge'),spotPic('region','All of Auckland'),'|',kind('bus',BUS),kind('train',TRAIN),kind('ferry',FERRY)]

// ---- every frame ----
const RIDING={bus:150,train:300,ferry:200};let last=0,since=0,sized='',sharp=null
function tick(ms){
 requestAnimationFrame(tick);const t=ms/1000,dt=Math.min(.1,t-last||.016);last=t;if(!scene||document.hidden)return
 const size=innerWidth+'x'+innerHeight+'x'+devicePixelRatio;if(size!==sized){sized=size;dpr=Math.min(2,devicePixelRatio||1);scene.resize(innerWidth,innerHeight);sharp.limit(scene.city.full);tell()}
 // it comes in with a rush and settles to the pace of the day
 let pace=playing?ride>=0?8:60:1;if(rush>0){pace=1+rush*rush*260;rush=Math.max(0,rush-dt/4.2)}if(!held){s+=dt*pace;if(s>=B-1){s=B-1;playing=false}}
 if(playing||rush>0||held||(since+=dt)>20){since=0;scene.set({time:moment()})}
 const seen=scene.show(lists,s,{past:reduced?0:clamp(pace*1.5,ride>=0?30:80,160),keep:shown,ride,grow:ride>=0?RIDING:380,most:3.2,thick:1+.7*clamp((look.dist-3000)/3000)});out=seen.out;all=seen;let me=ride>=0?seen.find(v=>v.i===ride):null
 if(ride>=0&&!me){getOff();me=null}if(me)ticket(me)
 camera(dt,me);sharp.begin();const drew=scene.draw(t);sharp.end();sharp.frame(ms,{drew});label(seen,dt);tell()
}

// ---- start ----
try{
 const bin=fetch('./data/day.bin?v=1').then(r=>{if(!r.ok)throw new Error('timetable '+r.status);return unzip(r)}),mod=import('./scene.min.js?v=4');mod.catch(()=>{});table=openTimes(await bin)
 const now=Date.now()/1000;let d=N.dateOf(now),t=now-midnight(d);if(t<A){d=N.addDays(d,-1);t+=86400}
 // before six and once it is dark it opens on the morning instead, and the clock says so
 const sun=N.sunPosition(now).alt;if(t<6*3600||t>=86400||sun<-2)t=8.25*3600;if(q.get('at')){const[h,m]=q.get('at').split(':').map(Number);if(h>=0)t=h*3600+(m||0)*60}
 if(!covers(table,d)){const w=new Date(d+'T00:00:00Z').getUTCDay();let k=table.from;while(new Date(k+'T00:00:00Z').getUTCDay()!==w)k=N.addDays(k,1);d=N.addDays(k,7)}
 {const e=N.addDays(table.from,table.days-1);$('until').textContent=', the timetable to '+N.shortDate(e)}
 rush=reduced||q.has('still')?0:1;s=clamp(t-(rush?390:0),A,B);setDate(d);const {open}=await mod
 scene=await open(view.querySelector('canvas'),{table,low,webgl:q.has('webgl'),time:moment(),home:new URL('../../tamaki-from-the-air/city/',import.meta.url).href});view.dataset.how=scene.real?'webgpu':'webgl2'
 scene.city.lost=()=>location.reload();sharp=sharpness({full:scene.city.full??Math.min(2,devicePixelRatio||1),card:cardWork(()=>scene.city.renderer),onChange:ratio=>{scene.city.set({ratio});scene.city.resize()}});if(small.matches){look.dist*=1.25;want.dist*=1.25}if(!reduced){look.dist*=1.6;look.pitch=.40}requestAnimationFrame(x=>{last=x/1000;requestAnimationFrame(tick);setTimeout(()=>{$('view').classList.add('on');ready[0]({dock})},60)})
 window.__buses={get scene(){return scene},get s(){return s},set s(v){go(v)},set bare(v){bare=v},board,getOff,rideOne,visit,look,want,get marks(){return marks},get ride(){return ride},table}
}catch(e){console.warn('The live view is not available here:',e);ready[1](e)}
