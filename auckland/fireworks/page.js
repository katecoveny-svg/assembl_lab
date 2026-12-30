import {celebration} from './new-year.js?v=2'
// Auckland fireworks: the page. The city, the sky and the shells are drawn in scene/; here are the fingers, the sounds, and the name you write.
import {quiet} from '../../shared/quiet/quiet.mjs?v=2'
import {sharpness,cardWork} from '../../shared/sharp/sharp.mjs?v=1'
import {sounding} from '/agency-home/showcase/click.js?v=2'
import {open,KINDS,SHELLS,LENGTH} from './scene.min.js?v=9'
const $=id=>document.getElementById(id),q=new URLSearchParams(location.search),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,coarse=matchMedia('(pointer: coarse)').matches,bare=q.has('embed'),low=q.get('quality')==='low'||coarse&&Math.min(innerWidth,innerHeight)<700
const view=$('view'),clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
let scene=null,t0=0,now=0,seen=true,kind=null,used=-1e9,sharp=null

// ---- the bangs: one small file (tools/sounds/make_fireworks.py), each take [where it starts, how long] in seconds ----
export const CUTS={lift:[[.05,.75],[.86,.75],[1.67,.75]],boom:[[2.48,2.9],[5.44,2.9],[8.4,2.9],[11.36,2.9]],big:[[14.32,3.3],[17.68,3.3]],pop:[[21.04,1.2],[22.3,1.2],[23.56,1.2]],crackle:[[24.82,1.9],[26.78,1.9]],sizzle:[[28.74,2.7]],volley:[[31.5,1.1],[32.66,1.1]]}
const Sound=window.AudioContext||window.webkitAudioContext,LOUD={lift:.62,boom:1,big:1.1,pop:.62,crackle:.5,sizzle:.34,volley:.7},playing=new Set();let ctx=null,out=null,tape=null,asked=null;const was={}
const fetchTape=()=>asked??=(async()=>{try{const r=await fetch('sounds.mp3?v=1');if(!r.ok)throw r.status;const raw=await r.arrayBuffer(),b=await new Promise((ok,no)=>{const p=new OfflineAudioContext(1,1,44100).decodeAudioData(raw,ok,no);p?.then?.(ok,no)}),a=b.getChannelData(0);let first=0;while(first<a.length&&Math.abs(a[first])<.012)first++;tape={b,from:first/b.sampleRate-.0502}}catch{asked=null}})()
function wake(){
 if(nye?.active||!Sound||!sounding()||bare)return false
 try{if(!ctx){try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch{}ctx=new Sound({latencyHint:'interactive'});const c=ctx.createDynamicsCompressor();c.threshold.value=-13;c.ratio.value=6;c.attack.value=.003;c.release.value=.22;out=ctx.createGain();out.gain.value=.95;out.connect(c).connect(ctx.destination)}if(ctx.state!=='running')ctx.resume().catch(()=>{})}catch{return false}
 fetchTape();return true
}
/** Something went off, `d` metres away, at `at` on the scene's clock. The bang comes a tenth as late as it really would: enough to feel the distance, near enough to belong to the flash. */
function hear({kind:k,at,d,late,big=1,near=false,p}){
 if(nye?.active||!tape||!ctx||!sounding()||ctx.state!=='running'||playing.size>42)return
 const name=k==='boom'&&big>1.15?'big':k,takes=CUTS[name],wait=at-now+(near?0:late*.1);if(wait<-.25||wait>14)return
 let n=Math.floor(Math.random()*takes.length);if(takes.length>1&&n===was[name])n=(n+1)%takes.length;was[name]=n
 const s=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter(),far=near?260:d,when=ctx.currentTime+Math.max(0,wait)
 s.buffer=tape.b;s.playbackRate.value=(name==='boom'||name==='big'?1.12-.12*Math.min(2,big):1)*(.95+Math.random()*.10);f.type='lowpass';f.frequency.value=Math.min(16000,(name==='crackle'||name==='sizzle'?15000:10500)/(1+(far/900)**1.4));g.gain.value=LOUD[name]*clamp((620/Math.max(far,140))**.8,.10,1.25)*(.62+.38*Math.min(1.5,big))*(.88+Math.random()*.12)
 let end=s.connect(f).connect(g);if(ctx.createStereoPanner&&p&&scene){const w=ctx.createStereoPanner(),x=scene.city.project(...p).x/innerWidth*2-1;w.pan.value=clamp(x*.7,-.8,.8);end=end.connect(w)}end.connect(out)
 s.start(when,Math.max(0,tape.from+takes[n][0]),takes[n][1]);playing.add(s);s.onended=()=>playing.delete(s)
}
const quieten=()=>{for(const s of playing)try{s.stop()}catch{}playing.clear()}

// ---- the scene ----
async function start(webgl=q.has('webgl')){
 const c=view.querySelector('canvas'),s=await open(c,{low,webgl,home:new URL('/tamaki-from-the-air/city/',location.href).href,stars:new URL('/waitemata-tides/bay/sky/',location.href).href,heard:hear})
 s.go(q.get('from')??(bare||q.has('say')||q.has('free')?'water':'tower'));s.resize(innerWidth,innerHeight)
 sharp=sharpness({full:s.city.full,card:cardWork(()=>s.city.renderer),onChange:ratio=>{s.set({ratio});s.resize(innerWidth,innerHeight)}})
 return scene=s
}
const clock=()=>performance.now()/1000-t0,ready=start(),SPOT='<path d="M12 21c4.500-5 7-8.200 7-11.500a7 7 0 1 0-14 0C5 12.800 7.500 16 12 21z"/><circle cx="12" cy="9.500" r="2.400"/>',NAME='<path d="M3.500 18.500 8.500 5.500l5 13M5.300 14h6.400"/><circle cx="18" cy="15.300" r="3.100"/><path d="M21.100 12.200v6.300"/>',TWELVE='<circle cx="12" cy="12" r="8.500"/><path d="M12 12V6.200M12 12V8.600"/><path d="M12 3.500v.01"/>'
const year=()=>{const d=new Date(Date.now()+13*36e5);return String(d.getUTCFullYear()+(d.getUTCMonth()>5?1:0))}
const dock=()=>[...KINDS.map(k=>({label:SHELLS[k].name,pic:`img/${k}.webp?v=1`,is:()=>kind===k,go:()=>{kind=kind===k?null:k;if(kind)fire(.5+(Math.random()-.5)*.34,.24+Math.random()*.1);else return 'All sorts'}})),'|',
 {label:'Another spot',icon:SPOT,go:()=>{const P=scene.PLACES,n=P[(P.indexOf(scene.place)+1)%P.length];hop(n);return n.name}},
 {label:'Write a name',icon:NAME,hush:true,go:()=>{write()}},
 {label:'Midnight',icon:TWELVE,hush:true,go:()=>midnight()}]
const ui=quiet({name:'Auckland fireworks',line:'Tap the sky.',more:['#notes>*'],wait:ready.then(()=>({dock:dock()}))});ui.right.prepend($('hush'))
$('hush').addEventListener('click',()=>{if(sounding())wake();else quieten()})

const resetClock=()=>{t0=performance.now()/1000-now}
function cut(id){
 clearTimeout(hopping);view.classList.remove('cut');held.clear();list.length=0;scene.stop();shut();done();quieten()
 // Advance the particle clock past spent trails and lighting on a cut.
 now+=64;resetClock();used=now
 lean.X=lean.Y=lean.x=lean.y=0
 scene.lean(0,0);scene.go(id);scene.draw(now);scene.draw(now)
}
const nye=bare||q.has('still')?null:celebration({
 ready,ui,low,reduced,read:()=>now,cut,resetClock,free:q.has('say')||q.has('free'),offline:false
})

// ---- sending them up ----
let hopping=0
function hop(n){clearTimeout(hopping);view.classList.add('cut');hopping=setTimeout(()=>{if(nye?.active)return;scene.go(n.id);scene.draw(now);requestAnimationFrame(()=>{view.classList.remove('cut');if(nye?.active)return;fire(.5,n.id==='viaduct'?.2:.26,'pohutukawa')})},190)}
function fire(u,v,name=kind,big){if(!scene)return;wake();used=now;return scene.tap(u,v,name,big?{big}:{})}
const held=new Map(),at=e=>[e.clientX/innerWidth,e.clientY/innerHeight]
view.addEventListener('pointerdown',e=>{if(e.button||!scene||nye?.locked)return;try{view.setPointerCapture(e.pointerId)}catch{}const[u,v]=at(e);held.set(e.pointerId,{u,v,x:e.clientX,y:e.clientY,last:now,n:0});fire(u,v);ui.touch();if(coarse)try{navigator.vibrate?.(9)}catch{}done()})
view.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){lean.x=e.clientX/innerWidth*2-1;lean.y=e.clientY/innerHeight*2-1}const h=held.get(e.pointerId);if(!h)return;[h.u,h.v]=at(e);if(Math.hypot(e.clientX-h.x,e.clientY-h.y)>Math.min(110,innerWidth*.16)&&now-h.last>.07){h.x=e.clientX;h.y=e.clientY;h.last=now;fire(h.u,h.v,kind,.72)}})
for(const n of['pointerup','pointercancel'])view.addEventListener(n,e=>{wake();held.delete(e.pointerId)})
view.addEventListener('contextmenu',e=>e.preventDefault())
view.addEventListener('keydown',e=>{if(nye?.locked||e.key!=='Enter'&&e.key!==' ')return;e.preventDefault();fire(.14+Math.random()*.72,.14+Math.random()*.24);ui.touch()})
const lean={x:0,y:0,X:0,Y:0}

// ---- things that happen by the clock ----
const list=[],later=(t,f)=>{list.push([t,f]);list.sort((a,b)=>a[0]-b[0])}
function midnight(){
 if(!scene)return;wake();done();list.length=0;scene.stop();const t=now+.25;used=t+LENGTH+9
 ;['3','2','1'].forEach((n,i)=>later(t+i*1.08,()=>scene.spell(n,{rise:.6,stay:.30,v:innerWidth<innerHeight?.36:.33,big:.9})))
 scene.midnight(t+3.9);later(t+3.9+39.4,()=>scene.spell(year(),{stay:5.5,v:innerWidth<innerHeight?.34:.31}))
}
// a name in the sky
const ask=$('ask'),word=$('word'),send=$('send');let last=''
function write(){ui.strip.classList.add('q-gone');ui.say('');ask.hidden=false;word.focus({preventScroll:true});lift()}
function shut(){ask.hidden=true;word.blur();ui.strip.classList.remove('q-gone');ask.style.bottom=''}
function lift(){const v=visualViewport;if(ask.hidden||!v)return;const under=innerHeight-v.height-v.offsetTop;ask.style.bottom=under>60?under+12+'px':''}
visualViewport?.addEventListener('resize',lift);visualViewport?.addEventListener('scroll',lift)
async function spell(text,{share=true}={}){
 last=text;used=now+8;list.length=0;const tall=innerWidth<innerHeight;const r=await scene.spell(text,{stay:5,v:tall?.33:.29});if(!r)return
 later(r.at+.2,()=>scene.tap(tall?.24:.17,tall?.15:.2,'pohutukawa',{big:.8}));later(r.at+.5,()=>scene.tap(tall?.78:.84,tall?.13:.18,'pohutukawa',{big:.8}));later(r.at+5.4,()=>scene.tap(.5,tall?.16:.2,'willow',{big:1.1}));if(share)later(r.at+2.4,()=>offer())
}
ask.addEventListener('submit',e=>{e.preventDefault();const w=word.value.replace(/\s+/g,' ').trim();if(!w){shut();return}wake();shut();spell(w);const u=new URL(location.href);u.searchParams.set('say',w);history.replaceState(null,'',u)})
word.addEventListener('keydown',e=>{if(e.key==='Escape')shut()});ask.addEventListener('focusout',e=>{if(!ask.contains(e.relatedTarget))setTimeout(()=>{if(!ask.contains(document.activeElement)&&!word.value)shut()},220)})
let away=0;function offer(){send.hidden=false;requestAnimationFrame(()=>send.classList.remove('off'));clearTimeout(away);away=setTimeout(done,14000)}
function done(){clearTimeout(away);send.classList.add('off');away=setTimeout(()=>send.hidden=true,450)}
send.addEventListener('click',async()=>{const u=new URL(location.pathname,location.href);u.searchParams.set('say',last);const s={title:'Auckland fireworks',text:'Look up. This one’s for you.',url:u.href};done();try{if(navigator.share&&coarse){await navigator.share(s);return}await navigator.clipboard.writeText(u.href);ui.say('Link copied')}catch(e){if(e?.name!=='AbortError')ui.say(u.href.replace(/^https?:\/\//,''),6000)}})

// ---- what you can see from where, and tonight's wind ----
const real=$('real');if(Date.now()<Date.parse('2027-01-01T01:00+13:00'))real.hidden=false
fetch('places.json?v=1').then(r=>r.json()).then(({places})=>{const ul=$('places')??document.querySelector('#places');for(const p of places){const li=document.createElement('li'),cut=(1-p.seen/328)*78,id='c-'+p.id;li.innerHTML=`<svg viewBox="0 0 26 78" aria-hidden="true"><defs><clipPath id="${id}"><rect width="26" height="${cut.toFixed(1)}"/></clipPath></defs><g class="lost"><use href="#t-${p.id}"/></g><g clip-path="url(#${id})"><path id="t-${p.id}" d="M12.400 0h1.200l.4 21h-2zM10.400 20.500h5.200l.7 5h-6.600zM7.600 25.500h10.800l1.500 3.200v4.600l-2.600 3.400H8.700l-2.600-3.400v-4.600zM10.900 36.700h4.200L16.400 74l3.100 4h-13l3.100-4z"/></g></svg><div><b></b><span></span></div>`;li.querySelector('b').textContent=p.name;li.querySelector('span').textContent=`${p.km.toFixed(1)} km · ${p.late.toFixed(1)} s`;li.setAttribute('aria-label',`${p.name}: you can see the top ${328-p.seen} metres of the tower, from ${p.km.toFixed(1)} kilometres. The sound takes ${p.late.toFixed(1)} seconds.`);ul.append(li)}}).catch(()=>{})
ready.then(s=>{s.wind(1.6,-1.1);fetch('/api/live/?feeds=weather&place=auckland').then(r=>r.ok?r.json():null).then(j=>{const v=j?.feeds?.weather?.values,k=v?.windKmh,d=v?.windFromDeg;if(!Number.isFinite(k)||!Number.isFinite(d))return;const a=(d+180)*Math.PI/180,m=Math.min(14,k/3.6*1.57);s.wind(Math.sin(a)*m,-Math.cos(a)*m)}).catch(()=>{})},()=>{})

// ---- time ----
let next=0;function tick(ms){
 requestAnimationFrame(tick);if(!scene||!seen)return
 if(nye?.frozen){resetClock();return}
 now=clock();nye?.frame(now);while(list.length&&list[0][0]<=now)list.shift()[1]()
 for(const h of held.values())if(now-h.last>(h.n?.19:.42)){h.last=now;h.n++;fire(clamp(h.u+(Math.random()-.5)*.09),clamp(h.v+(Math.random()-.5)*.08),kind,.7+Math.random()*.3)}
 // left alone, it goes on by itself, quietly
 if(!nye?.locked&&now-used>7&&now>next&&!reduced){
  next=now+2.6+Math.random()*2.6
  if(!nye?.interval(now))scene.tap(.16+Math.random()*.68,(innerWidth<innerHeight?.12:.14)+Math.random()*.2,Math.random()<.3?'pohutukawa':null,{big:.8+Math.random()*.35})}
 lean.X+=(lean.x-lean.X)*.045;lean.Y+=(lean.y-lean.Y)*.045;if(!reduced&&!nye?.active)scene.lean(lean.X,lean.Y)
 sharp.begin();const drew=scene.draw(now);sharp.end();sharp.frame(ms,{drew})
}
ready.then(s=>{
 t0=performance.now()/1000-1;now=clock();s.resize(innerWidth,innerHeight);s.draw(now);if(nye?.active)nye.cover();else s.begin(now)
 s.draw(now);resetClock();used=now-3.4
 if(q.has('still')){view.classList.add('on');return}
 requestAnimationFrame(()=>{requestAnimationFrame(tick);requestAnimationFrame(()=>view.classList.add('on'))});const w=(q.get('say')||'').replace(/\s+/g,' ').trim().slice(0,18);if(w){word.value=w;later(now+1.7,()=>spell(w,{share:false}))}
 if(bare){try{parent.postMessage({type:'assembl-hero-ready'},'*')}catch{}}
 ;(window.requestIdleCallback??(f=>setTimeout(f,1200)))(()=>{if(!navigator.connection?.saveData&&!bare)fetchTape()})
},e=>console.warn(e))
addEventListener('resize',()=>{scene?.resize(innerWidth,innerHeight);if(scene){sharp.limit(scene.city.full);if(nye?.frozen){scene.draw(now);scene.draw(now)}}lift()})
document.addEventListener('visibilitychange',()=>{seen=!document.hidden;if(document.hidden){away_=performance.now();if(ctx?.state==='running')ctx.suspend().catch(()=>{})}else{t0+=(performance.now()-away_)/1000;if(ctx)ctx.resume().catch(()=>{})}});let away_=performance.now()
if(q.has('debug'))window.sky={get scene(){return scene},get now(){return now},hear,midnight,spell}
