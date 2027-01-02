// Waitematā tides: the page. Published LINZ values are shown exactly as published. Anything between a high and a low is worked out by us, and
// says "about". All times are New Zealand time (Pacific/Auckland), daylight saving included.
import * as T from './tide.js'
import {sharpness,cardWork} from '../shared/sharp/sharp.mjs?v=1'
import {dryAhead,edgeAt,spell,near} from './sand.js'

const $=id=>document.getElementById(id),q=new URLSearchParams(location.search),root=document.documentElement
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,EMBED=q.get('view')==='harbour',CLEAN=q.has('clean'),STILL=q.has('still')
const small=matchMedia('(max-width: 760px)'),coarse=matchMedia('(pointer: coarse)').matches,low=q.get('quality')==='low'||coarse||small.matches
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,smooth=x=>clamp(x)**2*(3-2*clamp(x))
if(EMBED)root.classList.add('embed');if(CLEAN)root.classList.add('clean')

let events=[],days=null,first='',last='',date='',at=0,follow=true,playing=null,bay=null,pin=null,yaw=0,lift=0
const now=()=>Math.floor(Date.now()/60000)*60,m1=h=>h.toFixed(1)
const dayWord=d=>{const t=T.dateOf(now());return d===t?'Today':d===T.addDays(t,1)?'Tomorrow':d===T.addDays(t,-1)?'Yesterday':T.shortDate(d)}
const told=t=>{const d=T.dateOf(t),c=T.clockOf(t);return d===T.dateOf(at)?c:d===T.addDays(T.dateOf(at),1)?c+' tomorrow':c+' on '+T.shortDate(d)}

// ---- the day, as a line you can drag ----
const VB={w:1000,h:200,t:44,b:34},HMAX=3.9
let t0=0,t1=1,turnsAt=[],hoursAt=[]
const xOf=t=>(t-t0)/(t1-t0)*VB.w,yOf=h=>VB.t+(1-h/HMAX)*(VB.h-VB.t-VB.b)
function sunTimes(d){const [a,b]=T.dayRange(d);let p=T.sunPosition(a).alt,rise=null,set=null;for(let t=a+300;t<=b;t+=300){const s=T.sunPosition(t).alt;if(p<-.833&&s>=-.833)rise=t;if(p>=-.833&&s<-.833)set=t;p=s}return {rise,set}}
function drawDay(){
 [t0,t1]=T.dayRange(date);const {rise,set}=sunTimes(date),pts=[],marks=[]
 for(let t=t0;t<=t1;t+=600){const r=T.heightAt(events,t);if(r)pts.push(xOf(t).toFixed(1)+' '+yOf(r.h).toFixed(1))}
 const line=pts.length>1?'M'+pts.join('L'):'',base=VB.h-VB.b
 $('curve').innerHTML=`<defs><clipPath id="gone"><rect id="goneBox" x="0" y="0" width="0" height="${VB.h}"/></clipPath></defs>`+
  (rise?`<rect class="night" x="0" y="0" width="${xOf(rise).toFixed(1)}" height="${base}"/>`:'')+(set?`<rect class="night" x="${xOf(set).toFixed(1)}" y="0" width="${(VB.w-xOf(set)).toFixed(1)}" height="${base}"/>`:'')+
  (line?`<path class="sea" d="${line}L${VB.w} ${base}L0 ${base}Z"/><path class="sea past" clip-path="url(#gone)" d="${line}L${VB.w} ${base}L0 ${base}Z"/><path class="line" d="${line}"/>`:'')+
  `<line id="mast" class="mast" y1="0" y2="${base}"/>`
 const today=events.filter(e=>e.date===date);turnsAt=today.map(e=>e.t)
 for(const e of today){const x=xOf(e.t)/VB.w*100;marks.push(`<li class="${e.kind.toLowerCase()}" style="left:${clamp(x,6,94).toFixed(2)}%;top:${(yOf(e.h)/VB.h*100).toFixed(2)}%"><button type="button" data-t="${e.t}" aria-label="${e.kind} tide ${e.clock} ${e.zone}, ${e.height} metres"><b>${e.clock}</b><i>${e.height} m</i></button></li>`)}
 $('turns').innerHTML=marks.join('')
 hoursAt=[0,6,12,18,24].map(h=>{const t=t0+h*3600;return h?h===24?1:(t-(T.offsetMinutes(t)-T.offsetMinutes(t0))*60-t0)/(t1-t0):0});[...$('hours').children].forEach((s,i)=>{s.style.left=hoursAt[i]*100+'%'})
 $('dayName').textContent=dayWord(date)==='Today'?'Today, '+T.shortDate(date).replace(/^\w+ /,''):T.shortDate(date);$('day').value=date
 $('prev').disabled=date<=first;$('next').disabled=date>=last
 $('curve').setAttribute('aria-valuemax',String(Math.round((t1-t0)/60)))
}

// ---- one moment ----
const wetLine=(t,h)=>{const e=T.lastHigh(events,t);return e?h+Math.max(0,e.h-h)*Math.exp(-(t-e.t)/3600/2.5):h}
function sentence(r){
 const e=r.to;if(!e||!bay)return e?`${e.kind} tide at ${told(e.t)}, ${e.height} m.`:''
 const ahead=edgeAt(bay.at,r.h),then=edgeAt(bay.at,e.h),d=Math.abs(then-ahead),n=d<20?Math.round(d):d<100?Math.round(d/5)*5:Math.round(d/10)*10
 if(n<3)return `${e.kind} tide at ${told(e.t)}, ${e.height} m.`
 return r.rising?`By ${told(e.t)} the sea will be ${n} m further in.`:`By ${told(e.t)} the sea will be ${n} m further out.`
}
let shownSentence=''
function moment(t,{user=false}={}){
 at=clamp(t,t0,t1-1);const r=T.heightAt(events,at),x=xOf(at);if(user){follow=false}
 root.classList.toggle('elsewhen',!follow)
 ;[...$('hours').children].forEach((s,i)=>s.classList.toggle('near',Math.abs(hoursAt[i]-x/VB.w)<(small.matches?.12:.05)));$('mast')?.setAttribute('x1',x);$('mast')?.setAttribute('x2',x);if(r)$('mast')?.setAttribute('y1',yOf(r.h));[...$('turns').children].forEach((li,i)=>li.classList.toggle('near',Math.abs(turnsAt[i]-at)/(t1-t0)<(small.matches?.062:.034)));$('goneBox')?.setAttribute('width',x)
 const exact=events.find(e=>Math.abs(e.t-at)<30),zone=T.zoneName(at)
 {const c=$('clock');c.textContent=T.clockOf(at);c.style.left=clamp(x/VB.w*100,small.matches?5:2,small.matches?95:98)+'%'}$('thumb').style.left=x/VB.w*100+'%';if(r)$('thumb').style.top=yOf(r.h)/VB.h*100+'%'
 $('zone').textContent=zone
 if(!r){$('height').textContent='–';$('way').textContent='';$('soon').textContent=shownSentence=at>=events.at(-1).t?'Past the published tables, which end in 2029.':'No published tide for this time.';return}
 $('height').textContent=exact?exact.height:m1(r.h);$('way').textContent=exact?exact.kind+' tide':r.rising?'rising':'falling'
 const s=sentence(r);if(s!==shownSentence)$('soon').textContent=shownSentence=s
 $('curve').setAttribute('aria-valuenow',String(Math.round((at-t0)/60)));$('curve').setAttribute('aria-valuetext',`${T.clockOf(at)} ${zone}, ${exact?exact.height+' metres, '+exact.kind+' tide':'about '+m1(r.h)+' metres, '+(r.rising?'rising':'falling')}`)
 root.dataset.sky=T.sunPosition(at).alt<-5?'night':'day'
 tell()
}
// The scene takes a few seconds to draw the first time. Until then there is a picture of this beach, in about this light and at about this height of tide.
function opening(){
 const r=T.heightAt(events,at);if(!r)return;const a=T.sunPosition(at).alt
 const name=(a>14?'day':a>-6?'gold':'night')+(r.h>1.95?'-high':'-low')+(innerHeight>innerWidth?'-tall':'')
 $('view').style.setProperty('--open',`url(${new URL('media/open/'+name+'.webp?v=1',import.meta.url).href})`)
}
// What the scene needs to know, whenever any of it changes.
function tell(){
 if(!bay)return;const r=T.heightAt(events,at);if(!r)return
 const hi=T.lastHigh(events,at),H=T.nextOf(events,at,'High'),L=T.nextOf(events,at,'Low')
 bay.set({time:at,level:r.h,wet:wetLine(at,r.h),strand:hi?hi.h:3,high:H?H.h:-9,low:L?L.h:-9,lines:EMBED||CLEAN?0:smooth((lift-.25)/.5)})
 pinWords()
}

function pick(d,{t=null,user=false}={}){
 if(!days[d])d=d<first?first:last
 date=d;drawDay();const n=now(),today=T.dateOf(n)
 if(t!=null)moment(t,{user});else if(d===today){follow=true;moment(n)}else{follow=false;const e=events.find(e=>e.date===d&&e.kind==='High');moment(e?e.t:t0+43200)}
 if(EMBED)return
 const u=new URL(location.href);d===today&&follow?u.searchParams.delete('date'):u.searchParams.set('date',d);t!=null?u.searchParams.set('at',String(Math.round(at))):u.searchParams.delete('at');u.searchParams.delete('event');history.replaceState(null,'',u)
}

// ---- play the day ----
const quiet=()=>{playing=null;$('play').setAttribute('aria-pressed','false');$('play').querySelector('span').innerHTML='Play<i> the day</i>'}
function play(){
 if(playing)return quiet()
 follow=false;const span=t1-t0,long=26000;playing={from:performance.now()-(at>=t1-300?0:(at-t0)/span*long),span,long};$('play').setAttribute('aria-pressed','true');$('play').querySelector('span').textContent='Pause'
}
const roll=ms=>{if(!playing)return;const f=(ms-playing.from)/playing.long;if(f>=1){moment(t1-60);quiet()}else moment(t0+f*playing.span)}

// ---- a place on the sand ----
function pinWords(){
 const el=$('pin');if(!pin){el.hidden=true;return}
 const s=spell(events,at,pin.over);let a,b=''
 if(!s){a='No tide table for this time'}
 else if(s.under){a=s.until?`Under water until about ${told(near(s.until))}`:'Under water all week';b=s.then?`Dry for ${long(s.then-s.until)}`:''}
 else{a=s.until?`Dry until about ${told(near(s.until))}`:'Above every tide this week';b=s.until&&s.then?`Then under for ${long(s.then-s.until)}`:''}
 el.querySelector('b').textContent=a;el.querySelector('span').textContent=b;el.querySelector('span').hidden=!b
}
const long=s=>{const m=Math.round(s/900)*15,h=Math.floor(m/60),r=m%60;return (h?h+' h ':'')+(r?r+' min':h?'':'0 min').trim()}
function drop(px,py){
 const b=$('view').getBoundingClientRect(),p=bay?.spot((px-b.left)/b.width,(py-b.top)/b.height);if(!p||p.h>4.3)return
 pin={x:p.x,f:p.f,h:p.h,over:p.h};root.classList.add('pinned');tell()
}
const unpin=()=>{pin=null;root.classList.remove('pinned');tell()}

// ---- small labels that belong to places in the picture ----
let vw=0,vh=0
const wide=new Map(),widthOf=el=>{const k=el.textContent;let w=wide.get(k);if(!w){w=el.offsetWidth;if(w)wide.set(k,w)}return w}
const place=(el,p,dx=0,dy=0,edge=8)=>{
 const w=vw,h=vh,ok=p&&!p.behind&&p.x>-20&&p.x<w+20&&p.y>70&&p.y<h
 if(!ok){el.style.opacity=0;return}
 const bw=widthOf(el);el.style.opacity=1;el.style.transform=`translate(${Math.round(clamp(p.x+dx,edge,w-bw-edge))}px,${Math.round(p.y+dy)}px)`
}
function labels(){
 if(!bay||EMBED||CLEAN)return
 const r=T.heightAt(events,at);if(!r)return
 const on=bay.ask.lines>.3&&!pin,H=T.nextOf(events,at,'High'),L=T.nextOf(events,at,'Low'),w=vw
 for(const [el,e] of [[$('tagHigh'),H],[$('tagLow'),L]]){
  if(!on||!e){el.style.opacity=0;continue}
  const text=`${e.kind} ${told(e.t)}`;if(el.textContent!==text)el.textContent=text
  // stand on the line, a little in from the left edge of the picture
  const k=e.kind==='Low'?1:0,f0=bay.markAt(k,0);let p=null;if(f0!=null){const x=-bay.across(f0)*(small.matches?.30:.34),f=bay.markAt(k,x);if(f!=null)p=bay.project(x,Math.max(e.h,bay.at(x,f)),-f)}
  place(el,p,-10,-34)
 }
 const chip=$('chip'),words=m1(r.h)+' m',afloat=r.h>bay.at(bay.post.x,bay.post.f)+.06,post=afloat&&!pin&&lift<.75&&bay.project(bay.post.x,r.h,-bay.post.f);if(chip.textContent!==words)chip.textContent=words
 if(post){const cw=widthOf(chip),flip=post.x+30+cw>w-8;chip.classList.toggle('flip',flip);place(chip,post,flip?-26-cw:26,-13)}else chip.style.opacity=0
 if(pin){const p=bay.project(pin.x,pin.h,-pin.f),el=$('pin');el.hidden=false;const ok=p&&!p.behind&&p.y>60;el.style.opacity=ok?1:0;if(ok){const bw=el.offsetWidth,x=clamp(p.x-bw/2,10,w-bw-10);el.style.transform=`translate(${Math.round(x)}px,${Math.round(p.y-el.offsetHeight-22)}px)`;$('stem').style.transform=`translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`}}
}

// ---- the picture ----
const plain=reason=>{root.classList.add('no3d');root.classList.remove('live');const t=$('fallback');if(t)t.replaceWith(t.content.cloneNode(true));if(reason)console.warn('The live view is not available here:',reason)}
async function openBay(){
 if(q.has('poster'))return plain()
 const canvas=$('view').querySelector('canvas'),r=T.heightAt(events,at)
 try{
  const {open}=await import('./bay/bay.min.js?v=sharp1'),hi=T.lastHigh(events,at)
  bay=await open(canvas,{low,webgl:q.has('webgl'),time:at,level:r?r.h:1.6,wet:r?wetLine(at,r.h):2,strand:hi?hi.h:3,rise:riseOf(lift)})
  bay.lost=e=>{bay=null;plain(e)};sharp=sharpness({full:bay.full,card:cardWork(()=>bay?.renderer),onChange:ratio=>{if(bay){bay.ask.ratio=ratio;bay.resize()}}});sized();root.classList.add('live');moment(at);begin()
  window.tides={bay,go:t=>{follow=false;pick(T.dateOf(t),{t})}}
 }catch(e){plain(e?.message||e)}
}
const sized=()=>{const v=$('view');vw=v.clientWidth;vh=v.clientHeight;wide.clear();if(vw&&vh){bay?.resize(vw,vh);if(bay)sharp.limit(bay.full)}}
const riseOf=l=>lerp(small.matches?.27:.24,1,smooth(l))
let raf=0,seen=true,shown=.0,sharp=null,then=0
function begin(){
 const view=$('view');new ResizeObserver(sized).observe(view)
 new IntersectionObserver(([e])=>{seen=e.isIntersecting;wake()}).observe(view)
 document.addEventListener('visibilitychange',wake);wake()
}
const wake=()=>{if(!raf&&bay&&seen&&!document.hidden){then=0;raf=requestAnimationFrame(frame)}}
function frame(ms){
 raf=0;if(!bay||!seen||document.hidden)return
 const dt=then?ms-then:16;then=ms;roll(ms)
 const to=riseOf(lift);shown=shown||to;shown=reduced||STILL?to:shown+(to-shown)*(1-Math.exp(-dt*.006));bay.ask.rise=shown;bay.ask.yaw+=(yaw-bay.ask.yaw)*(1-Math.exp(-dt*.01));bay.ask.still=reduced||STILL
 sharp.begin();const drew=bay.draw(reduced||STILL?8:ms/1000);sharp.end();if(!drew)return
 sharp.frame(ms,{drew})
 labels()
 raf=requestAnimationFrame(frame)
}

// ---- hands ----
function hands(){
 const view=$('view');let d=null
 view.addEventListener('pointerdown',e=>{if(e.button)return;d={x:e.clientX,y:e.clientY,yaw,t:performance.now(),far:0}})
 view.addEventListener('pointermove',e=>{if(!d)return;d.far=Math.max(d.far,Math.hypot(e.clientX-d.x,e.clientY-d.y));if(d.far>6){yaw=clamp(d.yaw+(e.clientX-d.x)/view.clientWidth*.55,-.24,.24);view.classList.add('turning')}})
 const up=e=>{if(d&&e.type==='pointerup'&&d.far<=6&&performance.now()-d.t<600)drop(e.clientX,e.clientY);d=null;view.classList.remove('turning')}
 view.addEventListener('pointerup',up);view.addEventListener('pointercancel',up);view.addEventListener('pointerleave',()=>{d=null})
 $('pin').querySelector('button').onclick=unpin
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&pin)unpin()})
 // the line of the day
 const c=$('curve'),toT=e=>{const b=c.getBoundingClientRect();return t0+clamp((e.clientX-b.left)/b.width)*(t1-t0)};let on=false
 const grab=$('scrub');grab.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;on=true;grab.setPointerCapture(e.pointerId);quiet();moment(toT(e),{user:true})});grab.addEventListener('pointermove',e=>{if(on)moment(toT(e),{user:true})});for(const n of ['pointerup','pointercancel'])grab.addEventListener(n,()=>{if(on)settle();on=false})
 c.addEventListener('keydown',e=>{const s=e.shiftKey?3600:900,k={ArrowLeft:-s,ArrowDown:-s,ArrowRight:s,ArrowUp:s};if(e.key in k){e.preventDefault();quiet();moment(at+k[e.key],{user:true})}if(e.key==='Home'){e.preventDefault();quiet();moment(t0,{user:true})}if(e.key==='End'){e.preventDefault();quiet();moment(t1-60,{user:true})}})
 $('turns').addEventListener('click',e=>{const b=e.target.closest('button[data-t]');if(b){quiet();moment(Number(b.dataset.t),{user:true});settle()}})
 $('prev').onclick=()=>{quiet();pick(T.addDays(date,-1))};$('next').onclick=()=>{quiet();pick(T.addDays(date,1))}
 $('day').onchange=e=>{quiet();if(e.target.value)pick(e.target.value)};$('day').addEventListener('click',e=>{try{e.target.showPicker()}catch{/* the browser opens its own */}})
 $('now').onclick=()=>{quiet();pick(T.dateOf(now()))};$('play').onclick=play
 $('weekRows').addEventListener('click',e=>{const a=e.target.closest('a[data-day]');if(!a)return;e.preventDefault();quiet();pick(a.dataset.day);scrollTo({top:0,behavior:reduced?'auto':'smooth'})})
 // The page itself is the lift: scroll and you rise over the beach. Where it is one picture high and has nowhere to scroll, the button and the wheel take you up.
 const shore=$('shore'),climb=()=>Math.max(1,shore.offsetHeight-$('stage').offsetHeight),flat=()=>climb()<40;let rising=0
 const rise=l=>{cancelAnimationFrame(rising);if(reduced)return to(l);const a=lift,s=performance.now(),step=t=>{const u=clamp((t-s)/1900);to(a+(l-a)*u*u*(3-2*u));if(u<1)rising=requestAnimationFrame(step)};rising=requestAnimationFrame(step)}
 const read=()=>{if(!flat())to(clamp(scrollY/climb()))},to=l=>{if(l===lift)return;lift=l;const up=l>.5;if($('lift').getAttribute('aria-pressed')!==String(up)){$('lift').setAttribute('aria-pressed',String(up));$('lift').querySelector('span').textContent=up?'On the sand':'From above'}tell()}
 addEventListener('scroll',read,{passive:true});addEventListener('resize',read);read()
 $('lift').onclick=()=>flat()?rise(lift>.5?0:1):scrollTo({top:lift>.5?0:climb(),behavior:reduced?'auto':'smooth'})
 $('stage').addEventListener('wheel',e=>{if(!flat()||e.ctrlKey)return;e.preventDefault();cancelAnimationFrame(rising);to(clamp(lift+Math.max(-120,Math.min(120,e.deltaY))*.0011))},{passive:false})
}
const settle=()=>{if(EMBED)return;const u=new URL(location.href);u.searchParams.set('date',date);u.searchParams.set('at',String(Math.round(at)));history.replaceState(null,'',u)}

// ---- the week, and what the gauge says ----
function week(){
 const today=T.dateOf(now()),from=days[today]?today:first,rows=[]
 for(let i=0;i<7;i++){const d=T.addDays(from,i);if(!days[d])break
  const ev=events.filter(e=>e.date===d);rows.push(`<tr${d===today?' class="today"':''}><th scope="row"><a href="?date=${d}" data-day="${d}">${dayWord(d)}${dayWord(d)===T.shortDate(d)?'':`<small>${T.shortDate(d)}</small>`}</a></th>`+ev.map(e=>`<td class="${e.kind.toLowerCase()}"><i>${e.kind}</i><b>${e.clock}</b><span>${e.height} m</span></td>`).join('')+'<td></td>'.repeat(Math.max(0,4-ev.length))+'</tr>')}
 $('weekRows').innerHTML=rows.join('');const [y,m]=from.split('-');$('monthLink').href=`tables/${y}-${m}.html`
}

async function main(){
 hands()
 try{const r=await fetch('data/events.json');if(!r.ok)throw new Error('tables '+r.status);days=await r.json()}
 catch(e){$('way').textContent='';$('soon').textContent='The predictions could not load. The monthly tables still work.';root.classList.add('nodata');plain(e?.message);return}
 events=T.flatten(days);const keys=Object.keys(days).sort();first=keys[0];last=keys.at(-1);$('day').min=first;$('day').max=last
 const a=q.get('at'),d=q.get('date'),n=now()
 if(a){const t=/^\d+$/.test(a)?Number(a):Date.parse(a)/1000;Number.isFinite(t)&&t>=events[0].t&&t<=events.at(-1).t?pick(T.dateOf(t),{t,user:true}):pick(T.dateOf(n))}
 else if(d&&days[d]){const i=q.has('event')?Number(q.get('event')):-1,l=events.filter(e=>e.date===d);pick(d,Number.isInteger(i)&&l[i]?{t:l[i].t,user:true}:{})}
 else pick(T.dateOf(n))
 opening();week();let was=n,day=T.dateOf(n)
 setInterval(()=>{const t=now();if(document.hidden||t===was)return;was=t;const d=T.dateOf(t);if(d!==day){day=d;week();if(follow)pick(d)}else if(follow&&!playing)moment(t)},1000)
 if(!EMBED&&!CLEAN)import('./watch.js?v=water3').then(({mountGauge})=>mountGauge($('gauge'),{events})).catch(()=>{$('gauge').textContent='The gauge is not available right now.'})
 // On a metered connection the picture waits to be asked for.
 if(navigator.connection?.saveData&&!EMBED){plain();const b=$('wake');b.hidden=false;b.onclick=()=>{b.remove();root.classList.remove('no3d');document.querySelector('#view picture')?.remove();openBay()};return}
 openBay()
}
main()
