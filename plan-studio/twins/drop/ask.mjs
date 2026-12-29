// Ask the house: a question in, and the answer done in front of you. What was meant and how it is put are in ask-words.mjs; the working out, and everything
// that moves in the house, is the viewer's (src/twin/light/asked.ts). This is the page's side: the box to type in, what is said, the strip, the swatches
// and the things to press, where you stand to see it, and the labels that sit on the picture.
import*as W from'./ask-words.mjs?v=2'
const $=id=>document.getElementById(id),clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),root=document.documentElement,body=document.body,stage=document.querySelector('.stage'),canvas=$('c')
const calm=matchMedia('(prefers-reduced-motion: reduce)'),wait=ms=>new Promise(r=>setTimeout(r,ms)),params=new URLSearchParams(location.search),inpage=root.classList.contains('inpage')
const panel=$('askPanel'),box=$('askIn'),by=$('askBy'),said=$('askA'),tags=$('askTags')
const FIRST='Where does the sun land?',DAWN=5,DUSK=22
let app=null,E=null,on=false,turn=0,last=null,md='12-21',back=null,names=[],away=false,typing=0

const sample=()=>root.classList.contains('sample')&&names.length===10
// ---- where to stand: the example's own places, chosen by eye, for a wide screen and for a tall one. Any other plan's are worked out
const HERE={'Bedroom 1':{room:[[8.2,1.62,2.95],[10.5,.72,1.2],[8.15,1.62,2.95],[10.2,.8,1.3]],fit:[[8.14,1.86,3.02],[10.35,.2,1.25],[8.06,1.75,2.85],[10.3,.35,1.35]]},Study:{room:[[6.95,1.62,4.72],[5.7,.6,6.95],[6.9,1.62,4.7],[5.9,.6,6.9]]},Ensuite:{room:[[8.62,1.62,4.1],[11,.85,3.7],[8.6,1.62,4.05],[11,.85,3.75]],fit:[[8.62,2.2,4.24],[10.1,0,3.75],[8.6,2.25,4.2],[10.2,0,3.8]]},Bathroom:{room:[[5.35,1.62,.4],[6.95,.85,2.3],[5.35,1.62,.4],[6.95,.85,2.3]],fit:[[5.28,2.2,.26],[6.45,0,1.75],[5.28,2.25,.26],[6.4,0,1.8]]},'Living and dining':{sun:[[4.8,1.72,4.35],[2.1,.42,6.35],[4.55,1.75,3.1],[2.75,.55,6.6]],room:[[4.72,1.7,7.2],[1.9,.72,4.5],[4.5,1.68,7.3],[2.2,.7,4.4]],fit:[[4.74,1.95,7.3],[2,.3,4.7],[4.86,2.08,6.9],[2.2,.38,4.95]]},Kitchen:{room:[[4.62,1.62,3.7],[1.1,.8,.9],[4.3,1.62,4.9],[2.2,.85,1.0]]},'Bedroom 2':{room:[[8.2,1.62,4.75],[10.4,.72,6.4],[8.15,1.62,4.75],[10.0,.75,6.4]],fit:[[8.14,1.86,4.62],[10.35,.2,6.4],[8.06,1.75,4.85],[10.3,.35,6.3]]}}
const wide=()=>app.camera.aspect>=1,low=()=>wide()?.3:.44,clearTo=()=>clamp((panel.getBoundingClientRect().top-stage.getBoundingClientRect().top)/stage.clientHeight-.03,.3,.95)
/** whether enough of these places are in the clear part of the picture from there: nearly all of them, or on a narrow screen a fair few */
function holds(v,list){const c=app.camera.clone(),p=c.position.clone();c.position.set(...v.eye);c.lookAt(...v.look);c.updateMatrixWorld(true);const edge=1-2*clearTo();return list.filter(q=>{p.set(...q).project(c);return p.z<1&&Math.abs(p.x)<.97&&p.y<.95&&p.y>edge}).length>=list.length*(wide()?.75:.5)}
async function where(i,want='room',focus=[],gone=[]){
 if(i>=0&&sample()){const h=HERE[names[i]],s=h&&(h[want]??h.room),v=s&&(wide()?{eye:s[0],look:s[1]}:{eye:s[2],look:s[3]});if(v&&(focus.length<2||holds(v,focus)))return v}
 if(i<0){const d=E.floor(i),[x0,z0,x1,z1]=d.at,b=app.built.traced.floors[0];if(sample())return wide()?{eye:[-.95,1.75,11.2],look:[4.6,.35,8.2]}:{eye:[-.95,1.8,11.35],look:[3.2,.3,8.4]};const c=[(x0+x1)/2,(z0+z1)/2],out=[c[0]-(b.x0+b.x1)/2,c[1]-(b.z0+b.z1)/2],l=Math.hypot(...out)||1;return{eye:[c[0]+out[0]/l*2.2,d.y+2.1,c[1]+out[1]/l*2.2],look:[c[0]-out[0]/l,d.y+.4,c[1]-out[1]/l]}}
 const s=await E.spot(i,focus,low(),gone);if(s)return s;const r=E.floor(i),m=[(r.at[0]+r.at[2])/2,(r.at[1]+r.at[3])/2];return{eye:[m[0],r.y+1.6,m[1]],look:[m[0]+1,r.y+1,m[1]+1]}
}
async function go(v,i){spot=i;if(!calm.matches){await E.go(v.eye,v.look,i);return}root.classList.add('blink');await wait(160);const c=app.camera;c.position.set(...v.eye);app.controls.target.set(...v.look);app.controls.update();app.wake(1);await wait(120);root.classList.remove('blink')}
const sizeOf=i=>{const[a,b,c,d]=E.layout.rooms[i].at;return[(c-a)*(d-b),Math.min(c-a,d-b)]}
/** somewhere to pass through or to put things, and not a room to ask after (a hall that is a hall and not a hallway is) */
const passing=i=>/wardrobe|robe|cupboard|store/i.test(names[i])||/hall|corridor|passage|entry|foyer/i.test(names[i])&&(sizeOf(i)[0]<9||sizeOf(i)[1]<1.7)
const main=()=>{const i=names.findIndex(n=>/living|lounge|family|sitting/i.test(n));if(i>=0)return i;const all=names.map((_,k)=>k).filter(k=>!passing(k)&&!/garage|bath|wc|toilet|laundry/i.test(names[k])).sort((a,b)=>sizeOf(b)[0]-sizeOf(a)[0]);return all.find(k=>/kitchen|dining/i.test(names[k])&&sizeOf(k)[0]>sizeOf(all[0])[0]*.6)??all[0]??0}
/** the floor that was asked about last */
let spot=null
/** the corners of where a thing is to stand, at its foot and at its top, and the middle */
const corners=(at,w,y,high)=>{const c=Math.cos(at.turn),s=Math.sin(at.turn);return[[0,0,.05],...[.05,...(high>.1?[high]:[])].flatMap(h=>[[-1,-1,h],[1,-1,h],[1,1,h],[-1,1,h]])].map(([a,b,h])=>{const x=a*w.w/2,z=b*w.d/2;return[at.x+c*x+s*z,y+h,at.z-s*x+c*z]})}
/** the room that was meant, or the one we are in, if it is one to ask after. `inside`: a deck will not do */
const meantRoom=(r,inside=false)=>{if(r==='deck')return E.deck??main();if(r!==null&&r!==undefined)return r;const h=spot??main();return h<0?(inside?main():h):passing(h)?main():h}
/** the room a thing would go in, where none was named: a bed in the bedroom we are in or the first, and nothing in a kitchen or a bathroom unless it was asked for */
const place=k=>{const h=meantRoom(null,true);if(k==='bed'||k==='cot')return/bed/i.test(names[h])?h:Math.max(0,names.findIndex(n=>/bed/i.test(n)));return/kitchen|bath|ensuite|wc|toilet|laundry/i.test(names[h])?main():h}
/** the hour a floor is best seen at: when the sun does most on it, or the middle of the morning */
async function best(i){const f=await E.sun(i);if(i<0)return fair(f);const p=f.patches.reduce((x,p)=>p.h>=8&&p.h<=16.5&&(!x||p.area*Math.min(1.5,p.deep)>x.area*Math.min(1.5,x.deep))?p:x,null);return p&&p.area>f.size*.02?p.h:10.5}
/** daylight at a good hour for this floor, if it is not a good hour already; and the lamps on, in a room that has hardly any of its own */
async function shown(i,me,within=1.6){const h=await best(i);if(me!==turn)return false;if(E.lit||Math.abs(E.h-h)>within){await E.rest(h);if(me!==turn)return false}if(i>=0&&await E.dim(i)&&me===turn)await E.lamps(E.h,1);return me===turn}

// ---- what is said
function say(text,q){body.classList.remove('ask-wait');said.textContent=W.brief(text);if(q!==undefined)$('askQ').textContent=q}
/** what is painted, and what it was called: one of them after another */
const worn=new Map()
const button=(text,act,cls='')=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.className=cls;b.onclick=act;return b}
/** something under the answer to change it by; whatever was there goes */
function offer(kind,...nodes){by.className='by '+kind;by.replaceChildren(...nodes);by.hidden=!nodes.length;for(const r of by.querySelectorAll('.lamps,.pots')){const b=r.querySelector('.here,[aria-pressed=true]');if(b)r.scrollLeft=b.offsetLeft-(r.clientWidth-b.offsetWidth)/2}}
const NEXT={
 sun:q=>[(q.md??md)==='06-21'?'And in summer?':'And in winter?','Which room gets the most sun?','What if the floor was dark?','When does the deck lose the sun?','Would a three metre table fit?'],
 most:()=>['And in winter?','What if the walls were sage?','How big is the kitchen?','What’s it like at night?'],
 paint:q=>[q.thing==='walls'?'What if the floor was dark?':'What if the walls were terracotta?',q.thing==='the sofa'?'Make the kitchen navy':'What if the sofa was green?','Put it back','Where does the sun land?'],
 back:()=>['What if the sofa was mustard?','Would a three metre table fit?','What’s it like at night?','Where does the sun land?'],
 size:()=>['Would a three metre table fit?',`How big is ${second()}?`,'Where does the sun land?','What if the walls were navy?'],
 fit:q=>[q.put==='table'?'What about 2 metres?':'Would a three metre table fit?',q.put==='bed'?'Would a piano fit?':`Would a king bed fit in ${second()}?`,'Put it back','Would table tennis fit?'],
 night:()=>['Where does the sun land?','What if the walls were navy?','How big is the living room?','Would a three metre table fit?'],
 go:()=>['How big is it?','Does it get any sun?','What if the walls were sage?'],
 ends:()=>['Where does the sun land?','What’s it like at night?','Which room gets the most sun?'],
 made:()=>['Where does the sun land?','What if the floor was dark?','Would a three metre table fit?'],
 no:()=>['Where does the sun land?','What if the sofa was green?','Would a three metre table fit?','What’s it like at night?','What if the floor was dark?']}
/** another bedroom than the first, as it is called */
const second=()=>{const b=names.filter(n=>/bed/i.test(n));return W.called(b[1]??b[0]??'bedroom')}
/** whether this house has what a question is about */
const able=(t,q0)=>{const s=t.toLowerCase();if(/bed/.test(s)&&!names.some(n=>/bed/i.test(n))||/deck/.test(s)&&E.deck===null||/kitchen/.test(s)&&!names.some(n=>/kitchen/i.test(n))||/living/.test(s)&&!names.some(n=>/living|lounge|family/i.test(n)))return false;const q=W.meant(t,{rooms:names,here:E.room,last:q0??last});return q.kind!=='paint'||E.find(q.thing).length>0}
/** six things to press, each a picture of its own answer. The one question that follows on from the last waits in the box, and the arrow asks it */
const PICS=[['Where does the sun land?','sun',q=>['sun','most','ends'].includes(q.kind)],['Make the kitchen navy','navy',q=>q.kind==='paint'],['Would a three metre table fit?','table',q=>q.kind==='fit'&&q.put!=='piano'],['Would a piano fit?','piano',q=>q.put==='piano'],['How big is the living room?','size',q=>q.kind==='size'],['What’s it like at night?','night',q=>q.kind==='night']]
const pic=([t,f,is],q)=>{const b=button('',()=>ask(t),'pic'),i=new Image(52,52);i.src=`media/ask-dock-${f}.webp?v=1`;i.alt='';b.title=t;b.setAttribute('aria-label',t);b.setAttribute('aria-pressed',String(!!q&&is(q)));b.append(i);return b}
let hint=''
function next(q){const asked=(q?.said??''),then=q?(NEXT[q.kind]??NEXT.no)(q).filter(t=>W.tidyUp(t)!==asked&&able(t,q)&&!PICS.some(p=>p[0]===t))[0]:null;hint=then??'';box.placeholder=hint||'Ask the house';$('askTry').replaceChildren(...PICS.filter(([t])=>able(t,q)).map(p=>pic(p,q)));$('askTry').scrollLeft=0}

// ---- the strip: how much of the floor the sun is on, all day; drag along it and the day goes with you
let day=null
function strip(f,i){
 const s=document.createElement('div');s.className='run';s.id='askRun';s.tabIndex=0;s.setAttribute('role','slider');s.setAttribute('aria-label','Time of day. Drag, or use the arrow keys.');s.setAttribute('aria-valuemin',DAWN);s.setAttribute('aria-valuemax',DUSK)
 const top=Math.max(...f.patches.map(p=>p.area),.6),at=h=>(h-DAWN)/(DUSK-DAWN)*1000,pts=f.patches.map(p=>[at(p.h),100-p.area/top*92]);const line=pts.map(([x,y],k)=>(k?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)).join(''),area=pts.length?`${line}L${pts.at(-1)[0].toFixed(1)} 100L${pts[0][0].toFixed(1)} 100Z`:''
 s.innerHTML=`<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path class="all" d="${area}"/><path class="edge" d="${line}"/></svg><i class="thumb"><b></b></i><ol class="marks" aria-hidden="true">${[6,9,12,15,18,21].map(h=>`<li style="left:${at(h)/10}%">${h===12?'Noon':(h%12)+(h<12?' am':' pm')}</li>`).join('')}</ol>`
 day={f,i,el:s,spans:W.stretches(f.patches,f.size)};let held=false,later=0
 const set=h=>{turn++;busy(false);E.stop();E.land();h=clamp(h,DAWN,DUSK);E.hour(h);E.want([Math.round(h*4)/4,Math.floor(h*2)/2,Math.ceil(h*2)/2]);told(h);clearTimeout(later);later=setTimeout(()=>settle(h),420)}
 const along=e=>{const r=s.getBoundingClientRect();set(DAWN+(e.clientX-r.left)/r.width*(DUSK-DAWN))}
 s.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();s.setPointerCapture(e.pointerId);held=true;along(e)});s.addEventListener('pointermove',e=>{if(held)along(e)});for(const n of['pointerup','pointercancel'])s.addEventListener(n,()=>{held=false})
 s.addEventListener('keydown',e=>{const d={ArrowRight:.25,ArrowUp:.25,ArrowLeft:-.25,ArrowDown:-.25,PageUp:1,PageDown:-1,Home:-99,End:99}[e.key];if(!d)return;e.preventDefault();set(E.h+d)})
 return s
}
const patchAt=(f,h)=>f.patches.reduce((a,p)=>Math.abs(p.h-h)<Math.abs(a.h-h)?p:a,f.patches[0]??{area:0,deep:0})
/** says how it is at the hour the strip has been dragged to */
function told(h){const{f,i,spans}=day,p=patchAt(f,h);clearTags();if(i<0)say(p.area/f.size>.02?`At ${W.clock(h)} the sun is on ${Math.round(p.area/f.size*100)}% of the deck.`:`At ${W.clock(h)} the deck is in shade.`);else say(W.hourSay({name:names[i],md,h,lit:p.area/f.size,deep:p.deep,spans}))}
async function settle(h){const me=++turn;await E.rest(h);if(me!==turn||!on||!day||day.i<0)return;const p=patchAt(day.f,h);if(p.area/day.f.size>.012&&p.deep>.4)depth(p,day.f.y)}
const depth=(p,y=0)=>E.rule([{key:'deep',text:p.deep.toFixed(1)+' m',a:[p.foot[0],y+.012,p.foot[1]],b:[p.tip[0],y+.024,p.tip[1]],up:[0,1,0]}])
const SEASONS=[['Summer','12-21'],['Autumn','03-20'],['Winter','06-21'],['Spring','09-22']]
/** the time of year: four buttons, or on a phone the word itself, to be pressed */
const seasons=()=>{const l=document.createElement('label'),s=document.createElement('select'),t=document.createElement('span');l.className='pick';t.textContent=SEASONS.find(q=>q[1]===md)?.[0]??W.cap(W.when(md).replace(/^(in|on) (the middle of )?/,''));s.setAttribute('aria-label','Time of year');for(const[w,v]of SEASONS)s.append(new Option(w,v,false,v===md));if(!SEASONS.some(q=>q[1]===md))s.selectedIndex=-1;s.onchange=()=>ask(`And in ${s.selectedOptions[0].text.toLowerCase()}?`);l.append(t,s);const d=document.createElement('div');d.className='how';d.setAttribute('role','group');d.setAttribute('aria-label','Time of year');for(const[t,v]of SEASONS){const b=button(t,()=>ask(`And in ${t.toLowerCase()}?`));b.setAttribute('aria-pressed',String(v===md));d.append(b)}return[d,l]}
function clearTags(){E.rule([]);E.tags=[]}

// ---- the answers
const range=(a,b,s)=>{const o=[];for(let h=a;h<b+1e-6;h+=s)o.push(h);if(o.at(-1)<b-.01)o.push(b);return o},ready=async(list,n,ms)=>{const t=performance.now();while(E.have(list)<n&&performance.now()-t<ms&&on)await wait(60)}
/** out goes whatever the last answer put in */
function tidy(){E.clear();day=null;if(E.steady)E.settleOn();if(placed){E.put(null);E.furniture([]);placed=false}}
let placed=false
const DO={
 async sun(q,me){
  const i=meantRoom(q.room);tidy();if(q.md)md=q.md;q.md=md;E.date(md);const f=await E.sun(i);if(me!==turn)return;const spans=W.stretches(f.patches,f.size),deck=i<0
  const s=strip(f,i);offer('by-sun',s,...seasons());let h=q.h;const part=h===null&&!deck&&q.part?{morning:[5,12],afternoon:[12,17],evening:[17,22]}[q.part]:null,some=part?spans.map(([a,b])=>[Math.max(a,part[0]),Math.min(b,part[1])]).filter(([a,b])=>b-a>=.25).sort((x,y)=>y[1]-y[0]-x[1]+x[0]):null
  if(part&&!some.length){say(W.partSay({name:names[i],md,part:q.part,spans:[],all:spans}));const v=await where(i,'sun');if(me!==turn)return;await go(v,i);if(me!==turn)return;const m=clamp((part[0]+part[1])/2,8.5,18);await E.rest(m);if(me===turn&&await E.dim(i)&&me===turn)await E.lamps(m,1);return}
  const far=f.patches.reduce((a,p)=>!a||p.deep*(p.area>f.size*.03)>a.deep?p:a,null);if(q.far&&h===null&&far&&spans.length)h=far.h
  // one hour was asked for
  if(h!==null){h=clamp(h,DAWN,DUSK);const p=patchAt(f,h);say(deck?(p.area/f.size>.02?`At ${W.clock(h)} ${W.when(md)} the sun is on ${Math.round(p.area/f.size*100)}% of the deck.`:`At ${W.clock(h)} ${W.when(md)} the deck is in shade.`):W.hourSay({name:names[i],md,h,lit:p.area/f.size,deep:p.deep,spans}));E.want(range(Math.min(E.h,h),Math.max(E.h,h),1));const v=await where(i,'sun',p.deep?[[p.tip[0],f.y+.03,p.tip[1]]]:[]);if(me!==turn)return;const a=E.h;await Promise.all([go(v,i),(async()=>{await ready([h],1,2600);if(me===turn)await E.run(a,h,calm.matches?.01:Math.min(3,.8+Math.abs(h-a)*.3))})()]);if(me!==turn)return;await E.rest(h);if(me===turn&&!deck&&p.deep>.4&&p.area/f.size>.012)depth(p,f.y);return}
  // the whole day
  if(!spans.length){let other=null;if(!deck){for(const m of['12-21','09-22','06-21'])if(m!==md&&!other){E.date(m);const g=await E.sun(i),t=W.stretches(g.patches,g.size);if(t.length)other={md:m,spans:t}}E.date(md)}if(me!==turn)return;say(deck?W.deckSay({md,spans}):W.sunSay({name:names[i],md,spans,most:0,other}));const v=await where(i);if(me!==turn)return;await go(v,i);if(me===turn)await shown(i,me);return}
  const half=deck?halfGone(f):null;say(deck?W.deckSay({md,spans,half}):some?W.partSay({name:names[i],md,part:q.part,spans:some,all:spans}):W.sunSay({name:names[i],md,spans,most:f.most.hours}))
  // the longest stretch of it is what is shown, and a deck losing the sun is shown losing it
  const[a0,b0]=deck?[q.shade&&half?Math.max(spans[0][0],half-3):spans[0][0],spans.at(-1)[1]]:some?some[0]:W.longestOf(spans),a=Math.max(DAWN,a0-.25),b=Math.min(DUSK,b0+.25),keys=range(a,b,b-a>7?1:.5);E.want(keys)
  const v=await where(i,'sun',[[f.most.at[0],f.y+.03,f.most.at[1]]]);if(me!==turn)return;const flight=go(v,i);await Promise.all([flight,ready(keys,Math.min(3,keys.length),3200)]);if(me!==turn)return
  // the hour it was at its best, to come back to with all of the day's track still there
  const peak=(deck?(q.shade&&half?half:fair(f)):f.patches.reduce((x,p)=>p.h>=a0&&p.h<=b0&&(!x||p.area*Math.min(1.5,p.deep)>x.area*Math.min(1.5,x.deep))?p:x,null)?.h)??b
  E.track(f);if(calm.matches){E.whole();E.hour(peak);await E.rest(peak)}else{E.hour(a);await E.run(a,b,clamp((b-a)*1.05,4,8.5));if(me!==turn)return;E.whole();bands(f);if(b-peak>.2){await wait(700);if(me!==turn)return;await E.run(b,peak,1.8);if(me!==turn)return;await E.rest(peak)}else await E.rest(b)}
  if(me!==turn)return;if(calm.matches)bands(f);E.want(range(Math.ceil(f.patches[0].h),Math.floor(f.patches.at(-1).h),1))
 },
 async most(q,me){
  tidy();if(q.md)md=q.md;q.md=md;E.date(md);const list=(await E.everywhere()).map(r=>({...r,name:names[r.room],spans:W.stretches(r.patches,r.size)})).sort((a,b)=>b.sum-a.sum);if(me!==turn)return;say(W.mostSay({md,list}));const top=Math.max(list[0].sum,.01)
  const o=document.createElement('ol');o.className='bars';for(const r of list.slice(0,6)){const li=document.createElement('li'),b=button('',()=>ask(`Where does the sun land in ${W.called(r.name).replace(/^the /,'the ')}?`));b.innerHTML='<span></span><i></i><em></em>';b.children[0].textContent=W.titled(r.name);b.children[1].style.setProperty('--w',(r.sum/top*100).toFixed(1)+'%');b.children[2].textContent=r.sum<=.02?'None':r.spans.length?spanWords([W.longestOf(r.spans)]):'A sliver';li.append(b);o.append(li)}offer('by-most',o,...seasons())
  const w=list[0];if(w.sum<=0)return;const f=await E.sun(w.room),p=f.patches.reduce((a,p)=>p.area>a.area?p:a),v=await where(w.room,'sun',[[f.most.at[0],f.y+.03,f.most.at[1]]]);if(me!==turn)return;E.want([p.h,p.h-.5,p.h+.5]);await Promise.all([go(v,w.room),ready([p.h],1,3000)]);if(me!==turn)return;E.track(f);await E.run(E.h,p.h,calm.matches?.01:2.2);if(me!==turn)return;E.whole();await E.rest(p.h);if(me===turn)bands(f)
 },
 async paint(q,me){
  const stay=last?.kind==='paint'&&E.steady;E.clear();day=null;if(placed){E.put(null);E.furniture([]);placed=false}if(!stay)E.settleOn();const spots=E.find(q.thing);if(!spots.length){say('There’s nothing here by that name to paint.');offer('');return}
  const here=E.room,at=spots.find(s=>s.room===here)??(spots.length&&/^(floor|walls|ceiling)$/.test(q.thing)?spots.find(s=>s.room===main()):null)??spots[0],i=at.room>=0?at.room:here>=0?here:main(),pal=palette(q.thing);if(!q.hex){q.hex=pal[1][1];q.word=pal[1][0]}
  offer('by-paint',swatches(q,pal));say(`${W.cap(W.painted(q.thing,q.word))}.`)
  if(i!==here||!stay){const v=await where(i,'room',[[at.at.x,at.at.y,at.at.z]]);if(me!==turn)return;await go(v,i);if(me!==turn)return}
  // by day, so that there is light to lose
  if(!stay||E.h<8||E.h>16.5){if(!await shown(i,me))return}
  const r=await E.paint(q.thing,W.linear(q.hex),i,at.at);if(me!==turn||!r)return;worn.delete(q.thing);worn.set(q.thing,q.word);say(W.paintSay({all:[...worn].map(([thing,word])=>({thing,word})),keeps:r.keeps,tint:r.tint,name:names[i],h:E.h,md,lit:E.lit}))
 },
 async back(q,me){const p=last?.kind==='paint'?last:null,put=placed;if(put){E.clear();E.put(null);E.furniture([]);placed=false}for(const t of E.coats){const s=E.find(t)[0];await E.paint(t,null,s?.room>=0?s.room:main(),s?.at??app.camera.position)}worn.clear();if(me!==turn)return;say(W.backSay());offer('',...(p?[swatches({...p,hex:null},palette(p.thing))]:[]));if(p)by.className='by by-paint'},
 async size(q,me){
  const i=q.room==='deck'?E.deck:meantRoom(q.room);tidy();offer('by-rooms',rooms(i,n=>`How big is ${W.called(n)}?`));const r=E.floor(i),[x0,z0,x1,z1]=r.at,out=i>=0?E.inRoom(i):[],s=i>=0?await E.survey(i,E.called(out)):null,area=r.within?W.areaOf(r.within):(x1-x0)*(z1-z0);if(me!==turn)return
  say(i<0?`The deck is ${Math.max(x1-x0,z1-z0).toFixed(1)} metres by ${Math.min(x1-x0,z1-z0).toFixed(1)} at its widest, and ${area.toFixed(0)} square metres all up.`:W.sizeSay({name:names[i],w:x1-x0,d:z1-z0,high:s.high},q.high));const v=await where(i,'fit',[[(x0+x1)/2,r.y,(z0+z1)/2]]);if(me!==turn)return;const flight=go(v,i);
  // the furniture steps out, so that the floor can be seen for what it is
  if(out.length){E.furniture(out);placed=true}await flight;if(me!==turn)return;if(!await shown(i,me))return;const list=await E.sizes(i,s?.grid??null,clearTo());if(me!==turn)return;E.rule(list,.35);E.area(i,`${area<10?area.toFixed(1):area.toFixed(0)} m^2`,s?.grid??null,list,clearTo())
 },
 async fit(q,me){
  if(!q.put){tidy();say('What would you like to put in? A table, a bed, a sofa, a piano, or anything with its size: 1.8 by 0.9.');offer('by-rooms');return}
  const P=W.PUT[q.put]??{word:`${q.w} by ${q.d} metre block`,w:q.w,d:q.d,h:1,sides:.6,ends:.3},want={w:q.w,d:q.d,h:q.h,sides:P.sides,ends:P.ends,wall:P.wall},i=q.room??place(q.put);tidy();q.room=q.room??null;const name=names[i],word=q.word??P.word
  const slider=P.long?length(q,P):null;offer('by-fit',...(slider?[slider]:[]),rooms(i,n=>`In ${W.called(n)}`,q));say(`Trying ${/^[aeiou]/.test(word)?'an':'a'} ${P.long?q.w.toFixed(1).replace(/\.0$/,'')+' metre ':''}${word} in ${W.called(name)}.`)
  const f=await E.fits(i,want,P.long?.[0]??want.w,q.put==='bed'?/\bbed\b/i:q.put==='sofa'?/sofa/i:undefined);if(me!==turn)return;const y=E.floor(i).y,tooHigh=f.high&&want.h>f.high[1]-.02?want.h-f.high[1]:0,R={word,w:q.w,long:!!P.long,name}
  if(tooHigh){say(W.fitSay({...R,tooHigh}))}else if(!f.at)say(W.fitSay({...R,fits:false,best:f.best??f.beside}));else say(W.fitSay(f.swap?{...R,fits:false,swap:true,then:f.at.room,beside:f.beside,inway:W.inWay(f.out.map(o=>String(o.userData.name??'')))}:{...R,fits:true,room:f.at.room}))
  const at=f.at&&!tooHigh?f.at:null,v=await where(i,'fit',at?corners(at,want,y,{table:.78,bed:.7,sofa:.75}[q.put]??0):[],at?f.out:[]);if(me!==turn)return;const flight=go(v,i);if(at){E.furniture(f.out);placed=true}await flight;if(me!==turn)return;if(!await shown(i,me)||!at)return
  await E.stand(q.put,want,at,y,P.tag??(q.put==='block'?`${q.w} × ${q.d}`:''));if(me!==turn)return;await wait(calm.matches?0:900);if(me===turn)E.rule(E.around(at,want,y,{table:want.h,bed:.68}[q.put]??0,clearTo()),.2)
 },
 async night(q,me){const i=meantRoom(q.room,true);tidy();if(q.md)md=q.md;q.md=md;E.date(md);const down=ends()[1],h=q.h??Math.max(19.5,Math.min(21.5,down+.35));say(W.nightSay({name:names[i]??'the deck',h,md}));offer('by-rooms',rooms(i,n=>`${W.cap(W.called(n))} at night`));const v=await where(i);if(me!==turn)return;await go(v,i);if(me===turn)await E.lamps(h)},
 async go(q,me){const i=meantRoom(q.room);tidy();say(i<0?'The deck.':`${W.cap(W.called(names[i]))}.`);offer('by-rooms',rooms(i,n=>`Show me ${W.called(n)}`));const v=await where(i);if(me!==turn)return;await go(v,i);if(me===turn)await shown(i,me)},
 async ends(q,me){tidy();if(q.md)md=q.md;q.md=md;E.date(md);const[up,down]=ends();say(W.endsSay({md,up,down}));offer('by-sun',...seasons());const i=meantRoom(null);if(me!==turn)return;E.want([down-1,down-.5]);await ready([down-1,down-.5],2,2600);if(me!==turn)return;await E.run(E.h,down-.3,calm.matches?.01:2.4);if(me===turn)await E.lamps(down-.15);void i},
 async made(){tidy();say(W.madeSay)},
 async no(q){E.clear();say(W.NO[q.why]??W.NO.what);offer('')}
}
/** the hour a deck is best seen at: in the thick of the day, with the most sun on it */
function fair(f){return f.patches.reduce((x,p)=>p.h>=9&&p.h<=16&&(!x||p.area>x.area)?p:x,null)?.h??12}
/** when half of a deck has gone into shade, once most of it has had the sun */
function halfGone(f){const top=Math.max(...f.patches.map(p=>p.area));let was=null;for(const p of f.patches)if(p.area>=top*.5)was=p.h;return was}
const spanWords=s=>s.slice(0,2).map(([a,b])=>`${W.clock(a,(a<12)===(b<12))}–${W.clock(b)}`).join(', ')
/** sunrise and sunset on the day being shown */
function ends(){const alt=h=>app.sunFor(h).alt,cross=(a,b,up)=>{for(let i=0;i<22;i++){const c=(a+b)/2;(alt(c)>-.6)===up?b=c:a=c}return b};return[cross(3,12,true),cross(12,23,false)]}
/** how many hours each band of gold stands for, written across them from the middle outwards */
function bands(f){for(const[k,{text,at}]of E.levels(f,clearTo()).entries())E.tags.push({key:'band'+k,text,at,show:0,kind:'band',born:performance.now()+k*160})}

// ---- things to press
const palette=t=>({floor:[['as it is',null],['dark','#3b2a20'],['black','#1d1c1d'],['pale','#d9c7a8'],['walnut','#5b4030'],['grey','#8f8f8e'],['terracotta','#a5593c']],'the benchtop':[['as it is',null],['black','#1d1c1d'],['green','#33503f'],['terracotta','#a5593c'],['grey','#8f8f8e']],'the deck':[['as it is',null],['grey','#8d8a85'],['black','#262426'],['pale','#cdb894'],['walnut','#5b4030']]})[t]??[['as it is',null],['sage','#93a487'],['terracotta','#b5603f'],['forest','#27432f'],['navy','#1f2c47'],['mustard','#c1932f'],['blush','#d9b3b0'],['charcoal','#3a3a3c'],['white','#f1eee7']]
function swatches(q,pal){const d=document.createElement('div');d.className='pots';d.setAttribute('role','group');d.setAttribute('aria-label','Colours');if(q.hex&&!pal.some(p=>p[1]===q.hex)){const k=pal.findIndex(p=>p[0]===q.word);pal=k>0?pal.map((p,i)=>i===k?[q.word,q.hex]:p):[pal[0],[q.word,q.hex],...pal.slice(1)]}const own=E.colour(q.thing);for(const[w,hex]of pal){const b=button('',()=>hex?ask(`What if ${W.asThing(q.thing)} ${W.many(q.thing)?'were':'was'} ${w}?`,{...q,kind:'paint',word:w,hex}):ask('Put it back'));b.className='pot';b.style.setProperty('--c',hex??own);b.innerHTML='<i></i><span></span>';b.lastChild.textContent=W.cap(w);b.setAttribute('aria-pressed',String(hex===(q.hex??null)));d.append(b)}return d}
function rooms(i,words,q){const d=document.createElement('div');d.className='lamps';[...names.entries(),...(!q&&E.deck!==null&&/^(How|Show)/.test(words('x'))?[[E.deck,'Deck']]:[])].forEach(([k,n])=>{if(k>=0&&passing(k)||q&&/bath|ensuite|wc|toilet/i.test(n))return;const b=button(W.titled(n),()=>q?ask(words(n),{...q,room:k}):ask(words(n)));if(k===i)b.className='here';b.setAttribute('aria-pressed',String(k===i));d.append(b)});return d}
function length(q,P){const l=document.createElement('label');l.className='long';l.innerHTML='<span></span><input type="range" step="0.1">';const r=l.lastChild,t=l.firstChild,tell=()=>{t.textContent=`${(+r.value).toFixed(1).replace(/\.0$/,'')} m`};r.min=P.long[0];r.max=Math.max(P.long[1],q.w);r.value=q.w;r.setAttribute('aria-label',`How long the ${P.word} is, in metres`);tell();r.addEventListener('input',tell);r.addEventListener('change',()=>ask(`What about ${(+r.value).toFixed(1).replace(/\.0$/,'')} metres?`,{...q,w:+r.value}));return l}

// ---- asking
const busy=v=>body.classList.toggle('ask-busy',v)
/** asks it. `known`: what was meant, where a thing that was pressed says so already */
async function ask(text,known){
 if(!on||!String(text).trim())return;const me=++turn;typing++;E.stop();E.land();const q=known?{...known,kind:known.kind??'fit',said:W.tidyUp(text)}:W.meant(text,{rooms:names,here:E.room,last});box.value='';$('askQ').textContent=W.cap(String(text).trim());if(document.activeElement===box&&matchMedia('(pointer: coarse)').matches)box.blur();busy(true);body.classList.add('asked','ask-wait');next(q);if(warming){await warming;if(me!==turn)return;E.ready(false)}
 try{await(DO[q.kind]??DO.no)(q,me)}catch(e){console.warn('that could not be answered',e);if(me===turn)say('Something went wrong working that out. Try asking it another way.')}
 if(me!==turn||!on)return;busy(false);body.classList.remove('ask-wait');if(q.kind!=='no')last=q;next(q)
}
$('askForm').addEventListener('submit',e=>{e.preventDefault();const own=box.dataset.own;delete box.dataset.own;ask(own?FIRST:box.value.trim()||hint||FIRST)});box.addEventListener('focus',()=>{typing++;if(box.dataset.own){box.value='';delete box.dataset.own}});box.addEventListener('input',()=>{typing++;delete box.dataset.own})
/** left alone, it asks something itself */
async function first(){const me=++typing;await wait(700);for(let i=1;i<=FIRST.length;i++){if(me!==typing||!on)return;box.dataset.own=1;box.value=FIRST.slice(0,i);await wait(FIRST[i-1]===' '?70:34)}await wait(420);if(me!==typing||!on)return;delete box.dataset.own;ask(FIRST)}

// ---- looking round, and every frame
canvas.addEventListener('pointerdown',()=>{if(!on)return;typing++;E.land()})
let start=null;canvas.addEventListener('pointerdown',e=>{if(!on)return;start=inpage&&e.pointerType==='touch'?{x:e.clientX}:null},true)
canvas.addEventListener('pointermove',e=>{if(!on||!start)return;if(Math.abs(e.clientX-start.x)<8)e.stopImmediatePropagation();else start=null},true)
canvas.addEventListener('wheel',e=>{if(on&&inpage&&!e.ctrlKey)e.stopImmediatePropagation()},{capture:true,passive:true})
const marks=new Map()
function labels(){
 const w=stage.clientWidth,h=stage.clientHeight,edge=panel.getBoundingClientRect().top-stage.getBoundingClientRect().top,seen=new Set(),now=performance.now()
 for(const t of E.tags){let el=marks.get(t.key);if(!el){el=document.createElement('span');marks.set(t.key,el);tags.append(el)}seen.add(t.key);if(el.textContent!==t.text)el.textContent=t.text;el.className=t.kind;const[x,y,d]=E.project(t.at),k=t.born?clamp((now-t.born)/420):t.show,ok=d>.2&&x>.015&&x<.985&&y>.02&&y*h<edge-14;el.style.opacity=ok?k:0;el.style.transform=`translate(-50%,-50%) translate(${(x*w).toFixed(1)}px,${(y*h).toFixed(1)}px)`}
 for(const[k,el]of marks)if(!seen.has(k)){el.remove();marks.delete(k)}
}
let was=0,shownH=-1
function tick(t){
 if(!on)return;requestAnimationFrame(tick);const dt=was?clamp((t-was)*.001,0,.06):.016;was=t;if(away||document.hidden)return;E.tick(dt);labels()
 if(day&&Math.abs(E.h-shownH)>.004){shownH=E.h;const x=clamp((E.h-DAWN)/(DUSK-DAWN)),i=day.el.querySelector('.thumb');i.style.left=x*100+'%';i.firstChild.textContent=W.clock(E.h);i.classList.toggle('late',x>.9);i.classList.toggle('early',x<.06);for(const m of day.el.querySelectorAll('.marks li'))m.classList.toggle('near',Math.abs(parseFloat(m.style.left)/100-x)*day.el.clientWidth<30);day.el.setAttribute('aria-valuenow',E.h.toFixed(2));day.el.setAttribute('aria-valuetext',W.clock(E.h))}
}
new IntersectionObserver(([e])=>{away=!e.isIntersecting;was=0},{threshold:.12}).observe(stage)
addEventListener('keydown',e=>{if(!on||e.key!=='Escape')return;if(document.activeElement===box&&box.value)box.value='';else if(!inpage)shut()})

let opening=false,queued=null,warming=null
// shown inside another page of ours (/ask-the-house/), that page may ask something too
if(inpage)addEventListener('message',e=>{if(e.source!==parent||e.origin!==location.origin||typeof e.data?.ask!=='string')return;const t=e.data.ask.slice(0,140);e.source.postMessage({asked:e.data.ask},location.origin);if(on&&root.classList.contains('live'))ask(t);else queued=t})
/** `straight`: the page came here first, so nothing has been drawn yet */
export async function open(straight=false){
 if(on||opening)return false;app=window.__twin;E=app?.asking?.();if(!E&&app?.traced&&!app.traced.plan){opening=true;await Promise.race([app.followed(),wait(6e4)]);opening=false;E=app.asking()}
 if(!E)return false;on=true;names=E.layout.rooms.map(r=>r.name);last=null;spot=null;md='12-21';back={eye:app.camera.position.clone(),look:app.controls.target.clone()};app.pickHook=()=>true;app.orbitOn=false;body.classList.add('asking','ask-busy');panel.hidden=false;tags.hidden=false;offer('');say('Tap a picture, or ask.','');next(null)
 if(!straight){root.classList.add('blink');await wait(200)}app.paused=true
 // the light is followed and the surfaces in view are got ready at the same time; and then whatever has come in the meantime
 const light=E.enter(9.25,md),v=await where(main(),'sun');app.camera.position.set(...v.eye);app.controls.target.set(...v.look);app.controls.update();await Promise.all([app.prime(),light])
 if(!app.traced.plan){shut();return false}
 await app.prime();app.updateInterior(9)
 if(!on)return false;app.paused=false;app.wake(2);await app.drawn();if(!on)return false;was=0;requestAnimationFrame(tick)
 // what the answers are drawn with is got ready with the other rooms, now that there is a picture, and the first of them waits for it
 const me=turn;E.ready(true);warming=Promise.race([app.rest(),wait(4e3)]).then(()=>{warming=null;if(me===turn)E.ready(false)})
 root.classList.remove('blink');root.classList.add('live');busy(false);const q=queued??params.get('q');queued=null;if(q)ask(q);else if(!calm.matches)first();else ask(FIRST);return true
}
export function shut(){
 if(!on)return;turn++;typing++;on=false;worn.clear();body.classList.remove('asking','ask-busy','ask-wait','asked');panel.hidden=true;tags.hidden=true;tags.replaceChildren();marks.clear();offer('');app.pickHook=null;placed=false;day=null;void E.leave();app.camera.position.copy(back.eye);app.controls.target.copy(back.look);app.controls.update();app.wake(2)
 if(params.has('ask')){params.delete('ask');history.replaceState(null,'',location.pathname+'?'+params)}dispatchEvent(new Event('assembl:askshut'))
}
$('slowLeave').addEventListener('click',()=>{if(on)shut()})
