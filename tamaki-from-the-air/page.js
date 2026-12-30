// Tāmaki Makaurau from the air: the page. The city itself is in city/. Heights are the survey's, the sun is worked out for the date and time shown,
// and anything we have worked out from the two says "about". All times are New Zealand time (Pacific/Auckland), daylight saving included.
import * as T from '../waitemata-tides/tide.js'
import {sharpness,cardWork} from '../shared/sharp/sharp.mjs?v=1'

const $=id=>document.getElementById(id),q=new URLSearchParams(location.search),root=document.documentElement
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,CLEAN=q.has('clean'),STILL=q.has('still')
const small=matchMedia('(max-width: 760px)'),coarse=matchMedia('(pointer: coarse)').matches,low=q.get('quality')==='low'||coarse||small.matches
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),RAD=Math.PI/180,FLOOR=3.6
if(CLEAN)root.classList.add('clean')

// the stops along the way, in the order the camera meets them (city/flight.js)
const STOPS=['Westhaven','Wynyard Quarter','Viaduct Harbour','Sky Tower','Albert Park','Pukekawa / Auckland Domain','One tree in the Domain'],NEXT=['Wynyard Quarter','Viaduct Harbour','Sky Tower','Albert Park','The Domain','One tree','Westhaven']
const TOWER=328

let date='',at=0,follow=false,playing=null,city=null,pin=null,floors=0,yaw=0,pitch=0,aim=0,along=null
const now=()=>Math.floor(Date.now()/60000)*60,sunAt=t=>T.sunPosition(t)
const dayWord=d=>{const t=T.dateOf(now());return d===t?'Today':d===T.addDays(t,1)?'Tomorrow':d===T.addDays(t,-1)?'Yesterday':T.shortDate(d)}
const atClock=(d,sec)=>{const a=T.dayStart(d),t=a+sec;return t-(T.offsetMinutes(t)-T.offsetMinutes(a))*60}

// ---- the day, as a line you can drag ----
const VB={w:1000,h:200,t:62,b:38},HIGH=78
let t0=0,t1=1,sun={},turnsAt=[],hoursAt=[]
const xOf=t=>(t-t0)/(t1-t0)*VB.w,yOf=a=>VB.t+(1-clamp(a,0,HIGH)/HIGH)*(VB.h-VB.t-VB.b)
function sunTimes(d){
 const [a,b]=T.dayRange(d);let p=sunAt(a).alt,rise=null,set=null,noon=a,top=-99
 for(let t=a+60;t<=b;t+=60){const s=sunAt(t).alt;if(p<-.833&&s>=-.833)rise=t;if(p>=-.833&&s<-.833)set=t;if(s>top){top=s;noon=t}p=s}
 return {rise,set,noon,top}
}
/** Late in the afternoon, when the shadows are long and the light is gold. */
function golden(d){const s=sunTimes(d);let t=s.noon;while(t<s.set&&sunAt(t).alt>12.5)t+=60;return Math.round(t/300)*300}
function drawDay(){
 [t0,t1]=T.dayRange(date);sun=sunTimes(date);const pts=(a,b)=>{const p=[];for(let t=a;t<b;t+=600)p.push(t);p.push(b);return 'M'+p.map(t=>xOf(t).toFixed(1)+' '+yOf(sunAt(t).alt).toFixed(1)).join('L')},flat=yOf(0),R=sun.rise,S=sun.set,up=pts(R,S)
 $('curve').innerHTML=`<defs><clipPath id="gone"><rect id="goneBox" x="0" y="0" width="0" height="${VB.h}"/></clipPath></defs>`+
  `<rect class="night" x="0" y="0" width="${xOf(R).toFixed(1)}" height="${VB.h-VB.b}"/><rect class="night" x="${xOf(S).toFixed(1)}" y="0" width="${(VB.w-xOf(S)).toFixed(1)}" height="${VB.h-VB.b}"/>`+
  `<path class="sun" d="${up}Z"/><path class="sun past" clip-path="url(#gone)" d="${up}Z"/><line class="flat" x1="0" x2="${VB.w}" y1="${flat}" y2="${flat}"/><path class="line" d="${up}"/><line id="mast" class="mast" y1="0" y2="${VB.h-VB.b}"/>`
 turnsAt=[R,sun.noon,S];const words=['Sunrise',Math.round(sun.top)+'° up','Sunset'],kinds=['rise','noon','set']
 $('turns').innerHTML=turnsAt.map((t,i)=>`<li class="${kinds[i]}" style="left:${(xOf(t)/VB.w*100).toFixed(2)}%;top:${(yOf(i===1?sun.top:0)/VB.h*100).toFixed(2)}%"><button type="button" data-t="${t}" aria-label="${i===1?'Top of the day, '+T.clockOf(t)+', sun '+Math.round(sun.top)+' degrees up':words[i]+', '+T.clockOf(t)}"><b>${T.clockOf(t)}</b><i>${words[i]}</i></button></li>`).join('')
 hoursAt=[0,6,12,18,24].map(h=>h?h===24?1:(atClock(date,h*3600)-t0)/(t1-t0):0);[...$('hours').children].forEach((s,i)=>{s.style.left=hoursAt[i]*100+'%'})
 $('dayName').textContent=dayWord(date)==='Today'?'Today, '+T.shortDate(date).replace(/^\w+ /,''):T.shortDate(date);$('day').value=date
 $('curve').setAttribute('aria-valuemax',String(Math.round((t1-t0)/60)))
}

// ---- one moment ----
const far=m=>m>=1000?(m/1000).toFixed(m<9950?1:0)+' km':m>=95?Math.round(m/10)*10+' m':Math.round(m)+' m'
function sentence(){
 const s=sunAt(at);if(s.alt<-.833){const next=at<sun.rise?sun.rise:sunTimes(T.addDays(date,1)).rise;return `Sunrise at ${T.clockOf(next)}${at<sun.rise?'':' tomorrow'}.`}
 if(s.alt<1.6)return at<sun.noon?'The sun is just up.':'The sun is almost down.'
 const b=pin?.kind==='building'?pin:null,h=b?b.tall+floors*FLOOR:TOWER,who=b?(b.name?b.name+'’s':'Its'):'The Sky Tower’s'
 return `${who} shadow is about ${far(h/Math.tan(s.alt*RAD))} long.`
}
let said=''
function moment(t,{user=false}={}){
 at=clamp(t,t0,t1-1);const s=sunAt(at),x=xOf(at),y=yOf(s.alt),n=small.matches;if(user)follow=false
 root.classList.toggle('following',follow)
 ;[...$('hours').children].forEach((e,i)=>e.classList.toggle('near',Math.abs(hoursAt[i]-x/VB.w)<(n?.12:.05)));$('mast').setAttribute('x1',x);$('mast').setAttribute('x2',x);$('mast').setAttribute('y1',y);$('goneBox').setAttribute('width',x)
 ;[...$('turns').children].forEach((li,i)=>li.classList.toggle('near',Math.abs(turnsAt[i]-at)/(t1-t0)<(i===1?(n?.09:.045):(n?.05:.03))))
 const c=$('clock'),clock=T.clockOf(at),zone=T.zoneName(at);c.textContent=clock;c.style.left=clamp(x/VB.w*100,n?5:2,n?95:98)+'%';$('thumb').style.left=x/VB.w*100+'%';$('thumb').style.top=y/VB.h*100+'%'
 $('clockBig').textContent=clock;$('zone').textContent=' · '+zone;$('way').textContent=s.alt>-.833?`sun ${Math.max(0,Math.round(s.alt))}° up`:'after dark'
 const w=sentence();if(w!==said)$('soon').textContent=said=w
 $('curve').setAttribute('aria-valuenow',String(Math.round((at-t0)/60)));$('curve').setAttribute('aria-valuetext',`${clock} ${zone}, ${s.alt>-.833?'sun '+Math.max(0,Math.round(s.alt))+' degrees up':'after dark'}`)
 city?.set({time:at})
}
function pick(d,{t=null,user=false}={}){
 const was=date?at-t0-(T.offsetMinutes(t0)-T.offsetMinutes(at))*60:null,day=date&&sunAt(at).alt>0;date=d;drawDay();const n=now()
 if(t===null){if(d===T.dateOf(n)&&follow)t=n;else if(was===null)t=golden(d);else{t=atClock(d,was);if(day&&sunAt(t).alt<4)t=golden(d)}}
 moment(t,{user});if(pin)sunHours()
}
const month=(d,n)=>{let [y,m,k]=d.split('-').map(Number);m+=n;y+=Math.floor((m-1)/12);m=(m-1+1200)%12+1;const last=new Date(Date.UTC(y,m,0)).getUTCDate();return `${y}-${T.pad(m)}-${T.pad(Math.min(k,last))}`}
const settle=()=>{const u=new URL(location.href);if(follow){u.searchParams.delete('date');u.searchParams.delete('at')}else{u.searchParams.set('date',date);u.searchParams.set('at',T.clockOf(at))}history.replaceState(null,'',u)}

// ---- play the day: from first light until the lamps are on ----
const quiet=()=>{if(playing&&pin)sunHours();playing=null;$('play').setAttribute('aria-pressed','false');$('play').querySelector('span').innerHTML='Play<i> the day</i>'}
function play(){
 if(playing)return quiet()
 const a=sun.rise-2100,b=sun.set+3300,from=at<a||at>b-600?a:at;follow=false;playing={a:from,b,start:performance.now(),ms:28000*(b-from)/(b-a)+1500};$('play').setAttribute('aria-pressed','true');$('play').querySelector('span').textContent='Pause'
}
const roll=ms=>{if(!playing)return;const f=(ms-playing.start)/playing.ms;if(f>=1){moment(playing.b,{user:true});quiet();settle()}else moment(playing.a+f*(playing.b-playing.a),{user:true})}

// ---- what stands where you tap ----
const span=all=>{
 const long=all.filter(s=>s[1]-s[0]>=1500),h=long.length?long:all;if(!h.length)return 'No direct sun here on this date.';const [a]=h,z=h.at(-1);if(h.length===1&&a[0]-sun.rise<1500&&sun.set-z[1]<1500)return 'In the sun from sunrise to sunset.'
 const two=[...h].sort((p,r)=>r[1]-r[0]-p[1]+p[0]).slice(0,2).sort((p,r)=>p[0]-r[0]);return 'Sun here '+two.map(p=>`${T.clockOf(p[0])} to ${T.clockOf(p[1])}`).join(', then ')+'.'
}
function words(){
 const el=$('pin'),p=pin;if(el.hidden)el.style.opacity=0;el.hidden=!p;if(!p)return;const m=n=>Math.round(n)+' m';let a='',b=''
 if(p.kind==='tower')a='Sky Tower, 328 m'
 else if(p.kind==='building'){a=p.name||(p.home?'A house':'This building');b=floors?`${m(p.tall)} tall, now ${m(p.tall+floors*FLOOR)}.`:`${m(p.tall)} tall.`}
 else if(p.kind==='tree')a=`A tree, about ${m(p.tall)} tall`
 else if(p.kind==='deck')a=p.name||'A bridge or deck'
 else if(p.kind==='stack')a=`Containers, ${m(p.tall)} high`
 else if(p.kind==='ship')a=p.name||'A ship at the wharf'
 else if(p.kind==='water')a='Waitematā Harbour'
 else{a='Open ground';b=`${m(p.ground)} above the sea.`}
 if(p.hours&&['building','ground','deck'].includes(p.kind))b=(b?b+' ':'')+span(p.hours)
 el.querySelector('b').textContent=a;const s=el.querySelector('span');s.textContent=b;s.hidden=!b;$('floors').hidden=p.kind!=='building'
}
let asked=0
async function sunHours(){const p=pin,k=++asked;if(!p||!city||!['building','ground','deck'].includes(p.kind))return;const e=p.eye,h=await city.hours({x:e.x,y:e.y+(p.roof?floors*FLOOR:0),z:e.z},sun.rise,sun.set);if(k!==asked||p!==pin)return;p.hours=h;words()}
function choose(p){
 floors=0;const r=$('floors').querySelector('input');r.value=0;grown();pin=p;city.set({chosen:p.kind==='building'?p.i:-1});if(p.kind==='building')city.ask.more=0
 words();root.classList.add('pinned');moment(at);sunHours()
}
const unpin=()=>{pin=null;asked++;floors=0;city?.set({chosen:-1});if(city)city.ask.more=0;root.classList.remove('pinned');words();moment(at)}
async function drop(u,v){const p=await city?.pick(u,v);if(p)choose(p)}
function grown(){const f=$('floors'),r=f.querySelector('input'),o=f.querySelector('output');r.style.setProperty('--at',r.value/r.max*100+'%');o.textContent=+r.value?'+'+r.value:'0';r.setAttribute('aria-valuetext',r.value+' floors')}
function setFloors(n){floors=n;$('floors').querySelector('input').value=n;grown();words();moment(at)}

// the marker stands over its place in the picture
let vw=0,vh=0
function marker(){
 if(!pin||CLEAN)return;const el=$('pin'),b=pin.kind==='building',p=b?city.project(pin.mid[0],pin.top+city.ask.more,pin.mid[1]):city.project(pin.x,pin.y,pin.z),ok=p&&!p.behind&&p.x>-40&&p.x<vw+40&&p.y>-60&&p.y<vh
 el.style.opacity=ok?1:0;el.style.pointerEvents=ok?'':'none';$('stem').style.opacity=ok?'':0;if(!ok)return
 const w=el.offsetWidth,h=el.offsetHeight,floor=$('board').offsetTop-h-68,y=clamp(p.y-h-22,66,Math.max(66,floor));el.style.transform=`translate(${Math.round(clamp(p.x-w/2,10,vw-w-10))}px,${Math.round(y)}px)`
 $('stem').style.transform=`translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;$('stem').style.opacity=p.y-h-22>=60?'':0
}

// ---- the picture ----
const plain=reason=>{root.classList.add('no3d');root.classList.remove('live','loading');const t=$('fallback');if(t)t.replaceWith(t.content.cloneNode(true));if(reason)console.warn('The live view is not available here:',reason)}
let born=0
async function openCity(){
 if(q.has('poster'))return plain()
 root.classList.add('loading')
 try{
  const {open}=await import('./city/city.min.js?v=sharp1'),whole=reduced||STILL
  city=await open($('view').querySelector('canvas'),{low,webgl:q.has('webgl'),time:at,along:along??aim,rise:whole?1:0,tick:f=>$('hint').style.setProperty('--done',f.toFixed(2))})
  city.lost=e=>{city=null;plain(e)};sharp=sharpness({full:city.full,card:cardWork(()=>city?.renderer),onChange:ratio=>{city?.set({ratio});city?.resize()}});sized();root.classList.remove('loading');root.classList.add('live');moment(at);begin()
  window.tamaki={city,go:t=>pick(T.dateOf(t),{t,user:true})}
 }catch(e){plain(e?.message||e)}
}
const sized=()=>{const v=$('view');vw=v.clientWidth;vh=v.clientHeight;if(vw&&vh){city?.resize(vw,vh);if(city)sharp.limit(city.full)}}
let raf=0,seen=true,sharp=null,then=0
function begin(){
 const view=$('view');new ResizeObserver(sized).observe(view);new IntersectionObserver(([e])=>{seen=e.isIntersecting;wake()}).observe(view)
 document.addEventListener('visibilitychange',wake);wake()
}
const wake=()=>{if(!raf&&city&&seen&&!document.hidden){then=0;raf=requestAnimationFrame(frame)}}
function frame(ms){
 raf=0;if(!city||!seen||document.hidden)return
 const dt=then?Math.min(ms-then,400):16;then=ms;roll(ms);const a=city.ask,ease=k=>1-Math.exp(-Math.min(dt,60)*k),calm=reduced||STILL
 // The city comes up once, from the wharves inland
 if(a.rise<1){born=born||ms+450;a.rise=clamp((ms-born)/4600)}
 const to=calm?Math.round(aim*6)/6:aim;along=along===null||calm?to:along+(to-along)*ease(.0045);a.along=along;a.yaw+=(yaw-a.yaw)*ease(.008);a.pitch+=(pitch-a.pitch)*ease(.008);a.still=calm
 if(pin?.kind==='building'){const g=floors*FLOOR;a.more=calm||Math.abs(g-a.more)<.08?g:a.more+(g-a.more)*ease(.012)}
 sharp.begin();const drew=city.draw(calm?8:ms/1000);sharp.end();if(!drew)return
 sharp.frame(ms,{drew})
 marker();gauge?.(dt)
 raf=requestAnimationFrame(frame)
}
let gauge=null
if(q.has('debug')){const p=document.createElement('p');p.className='gauge';$('stage').append(p);let n=0,s=0;const t_=performance.now();gauge=dt=>{n++;s+=dt;if(s<500)return;const [w,h,d]=city.pixels;p.textContent=`${Math.round(n*1000/s)} frames a second\n${w} × ${h}, ${d.toFixed(2)}× of ${devicePixelRatio}×\n${city.real?'WebGPU':'WebGL 2'}, quality ${city.ask.quality.toFixed(2)}\n${city.report}`;n=s=0}}

// ---- the way through: the page's own scroll; or, where the page is one picture high and has nowhere to scroll, the wheel and the button ----
const run=()=>Math.max(1,$('flight').offsetHeight-$('stage').offsetHeight),flat=()=>run()<40;let stop=-1,gliding=null,way=0
function read(){
 const a=q.has('along')?+q.get('along'):flat()?way:clamp(scrollY/run());if(Math.abs(a-aim)>.004)yaw=pitch=0;aim=a;const k=Math.round(a*6);if(k===stop)return;if(stop>=0)dispatchEvent(new CustomEvent('assembl:over',{detail:STOPS[k]}));stop=k
 $('where').textContent=STOPS[k];const f=$('fly');f.querySelector('span').textContent=NEXT[k];f.setAttribute('aria-label',k<6?'Fly on to '+NEXT[k]:'Fly back to Westhaven');f.classList.toggle('home',k===6)
}
function glideTo(y,ms){
 const put=v=>{if(flat()){way=clamp(v/run());read()}else scrollTo(0,v)}
 gliding?.();if(reduced){put(y);return Promise.resolve(true)}
 return new Promise(done=>{const from=flat()?way*run():scrollY,s=performance.now(),ev=['wheel','touchstart','keydown'];let on=true;const end=whole=>{if(!on)return;on=false;for(const n of ev)removeEventListener(n,cut);gliding=null;done(whole)},cut=()=>end(false);for(const n of ev)addEventListener(n,cut,{passive:true});gliding=cut
  const go=t=>{if(!on)return;const u=clamp((t-s)/ms),e=u<.5?4*u**3:1-(2-2*u)**3/2;put(from+(y-from)*e);u<1?requestAnimationFrame(go):end(true)};requestAnimationFrame(go)})
}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
// Ten more floors on a building by the Viaduct, to show how it goes
async function tryIt(){
 if(!city)return;quiet();unpin();if(!await glideTo(run()*2/6,3600))return;await wait(700);const b=city.buildings,[X,Z]=SITE;let i=-1,near=1e9;b.forEach((o,k)=>{const d=Math.hypot(o.mid[0]-X,o.mid[1]-Z);if(o.style<8&&d<near){near=d;i=k}});if(i<0)return
 const o=b[i];choose({kind:'building',i,name:'',home:false,roof:true,x:o.mid[0],y:o.top,z:o.mid[1],eye:{x:o.mid[0],y:o.top+1.2,z:o.mid[1]},ground:o.ground,top:o.top,mid:o.mid,tall:o.top-o.ground});await wait(600)
 for(let n=1;n<=10;n++){if(pin?.i!==i)return;setFloors(n);await wait(150)}sunHours()
}
const SITE=[-345,-754]

// ---- hands ----
function hands(){
 const view=$('view');let d=null;const spot=e=>{const b=view.getBoundingClientRect();return [(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height]}
 view.addEventListener('pointerdown',e=>{if(e.button||e.target.closest('.pin'))return;d={x:e.clientX,y:e.clientY,yaw,pitch,t:e.timeStamp,far:0,mouse:e.pointerType==='mouse'}})
 view.addEventListener('pointermove',e=>{if(!d)return;d.far=Math.max(d.far,Math.hypot(e.clientX-d.x,e.clientY-d.y));if(d.far>6){yaw=clamp(d.yaw+(e.clientX-d.x)/view.clientWidth*.9,-.6,.6);if(d.mouse)pitch=clamp(d.pitch+(e.clientY-d.y)/view.clientHeight*.5,-.22,.22);view.classList.add('turning')}})
 const up=e=>{if(d&&e.type==='pointerup'&&d.far<=6&&e.timeStamp-d.t<700)drop(...spot(e));d=null;view.classList.remove('turning')}
 view.addEventListener('pointerup',up);view.addEventListener('pointercancel',up);view.addEventListener('pointerleave',()=>{d=null;view.classList.remove('turning')})
 $('pin').querySelector('.shut').onclick=unpin;$('middle').onclick=()=>drop(.5,small.matches?.36:.42);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&pin)unpin()})
 const r=$('floors').querySelector('input');r.addEventListener('input',()=>setFloors(+r.value));let later=0;r.addEventListener('change',()=>{clearTimeout(later);later=setTimeout(sunHours,650)})
 // the line of the day
 const c=$('curve'),toT=e=>{const b=c.getBoundingClientRect();return t0+clamp((e.clientX-b.left)/b.width)*(t1-t0)};let on=false,held=null
 const grab=$('scrub'),want=e=>{held=toT(e);if(on!==2){on=2;requestAnimationFrame(()=>{if(on===2)on=1;if(held!==null)moment(held,{user:true});held=null})}}
 grab.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;grab.setPointerCapture(e.pointerId);quiet();on=1;want(e)});grab.addEventListener('pointermove',e=>{if(on)want(e)});for(const n of ['pointerup','pointercancel'])grab.addEventListener(n,()=>{if(on)settle();on=false})
 c.addEventListener('keydown',e=>{const s=e.shiftKey?3600:900,k={ArrowLeft:-s,ArrowDown:-s,ArrowRight:s,ArrowUp:s};if(e.key in k){e.preventDefault();quiet();moment(at+k[e.key],{user:true})}if(e.key==='Home'){e.preventDefault();quiet();moment(t0,{user:true})}if(e.key==='End'){e.preventDefault();quiet();moment(t1-60,{user:true})}})
 $('turns').addEventListener('click',e=>{const b=e.target.closest('button[data-t]');if(b){quiet();moment(Number(b.dataset.t),{user:true});settle()}})
 $('prev').onclick=()=>{quiet();follow=false;pick(month(date,-1));settle()};$('next').onclick=()=>{quiet();follow=false;pick(month(date,1));settle()}
 $('day').onchange=e=>{quiet();if(e.target.value){follow=false;pick(e.target.value);settle()}};$('day').addEventListener('click',e=>{try{e.target.showPicker()}catch{/* the browser opens its own */}})
 $('now').onclick=()=>{quiet();follow=true;pick(T.dateOf(now()),{t:now()});settle()};$('play').onclick=play;$('try').onclick=tryIt
 $('fly').onclick=()=>stop<6?glideTo(run()*(stop+1)/6,2600):glideTo(0,5200)
 addEventListener('scroll',read,{passive:true});addEventListener('resize',read)
 $('stage').addEventListener('wheel',e=>{if(!flat()||e.ctrlKey)return;e.preventDefault();way=clamp(way+Math.max(-120,Math.min(120,e.deltaY))*.00026);read()},{passive:false})
}

function main(){
 hands();read();const d=q.get('date'),a=q.get('at'),ok=/^\d{4}-\d\d-\d\d$/.test(d||'')&&!Number.isNaN(Date.parse(d))?d:T.dateOf(now()),m=/^(\d\d):(\d\d)$/.exec(a||'')
 pick(ok,{t:m?atClock(ok,m[1]*3600+m[2]*60):null})
 setInterval(()=>{if(document.hidden||!follow||playing)return;const t=now();if(t===at)return;T.dateOf(t)!==date?pick(T.dateOf(t),{t}):moment(t)},1000)
 // On a metered connection the live city waits to be asked for.
 if(navigator.connection?.saveData){plain();const b=$('wake');b.hidden=false;b.onclick=()=>{b.remove();root.classList.remove('no3d');document.querySelector('#view picture:not(.first)')?.remove();openCity()};return}
 // Someone who came for the notes further down gets the city when they scroll up to it
 const o=new IntersectionObserver(([e])=>{if(e.isIntersecting){o.disconnect();openCity()}},{rootMargin:'50% 0px'});o.observe($('stage'))
}
main()
