// Nothing made up: a line across the house. On one side of it everything is drawn as it will be. On the other, only what was drawn, measured or
// surveyed is left, in white, and whatever we put in ourselves is gone. The line belongs to the viewer (src/twin/light/record.ts). This is the page's
// side of it: the handle on the picture, the strip, where you stand, and what a touch says (record-words.mjs).
import{words}from'./record-words.mjs?v=1'
const $=id=>document.getElementById(id),clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),root=document.documentElement,body=document.body,stage=document.querySelector('.stage'),canvas=$('c')
const calm=matchMedia('(prefers-reduced-motion: reduce)'),wait=ms=>new Promise(r=>setTimeout(r,ms)),ask_=new URLSearchParams(location.search),inpage=root.classList.contains('inpage')
const panel=$('recPanel'),grip=$('recHandle'),run=$('recRun')
let app=null,R=null,on=false,p=.5,move=null,touring=0,busy=0,back=null,places=[],here=0,held=null,away=false

// ---- the line, and what is said about it
let counted=-1
function set(v){p=clamp(v);R.show(p);tell()}
function tell(){
 panel.style.setProperty('--p',(p*100).toFixed(2)+'%');const n=R.made,all=n===R.count,none=p<.002
 if(n!==counted){counted=n;$('recMade').textContent=n;$('recOf').textContent=n===1?'thing made up':'things made up'}
 const t=none?'Everything left was drawn, measured or surveyed.':p>.998?'That’s with all of ours put in.':'White is on record. Colour is ours.',s=$('recSay');if(s.textContent!==t)s.textContent=t
 run.setAttribute('aria-valuenow',Math.round(p*100));run.setAttribute('aria-valuetext',none?'Only what is on record':all&&p>.998?'With everything we put in':`${n} of ${R.count} things we put in`)
 for(const b of $('recHow').children)b.setAttribute('aria-pressed',String(b.dataset.to==='half'?!none&&p<=.998:Math.abs(+b.dataset.to-p)<.002))
}
const soft=x=>x*x*x*(x*(x*6-15)+10)
/** the line goes to `v` by itself, over so many seconds */
function glide(v,secs){if(calm.matches){set(v);return Promise.resolve()}return new Promise(done=>{move?.done();move={a:p,b:v,t:0,secs,done}})}
/** where the line crosses the middle of the view you are in */
const half=()=>places[here]?.p??clamp(R.pull(.06),.12,.88)
// left alone, it shows itself: all of ours in, then all of it out, then half and half
async function tour(){
 const me=++touring,step=async(v,secs,rest)=>{if(me!==touring||!on)return;await glide(v,secs);if(me===touring)await wait(rest)}
 await wait(1500);await step(1,4.4,1700);await step(0,6,2300);await step(half(),3.2,0);if(me===touring&&on)body.classList.add('inviting')
}
function stop(){touring++;move?.done();move=null;body.classList.remove('inviting')}

// ---- the handle, on the picture where the line crosses it
let seen=''
function place(){
 const w=stage.clientWidth,h=stage.clientHeight,[x,y]=R.handle(p),r=grip.offsetWidth/2+4,low=panel.getBoundingClientRect().top-stage.getBoundingClientRect().top
 const X=clamp((x+1)/2*w,r,w-r),Y=clamp((1-y)/2*h,h*.3,Math.max(h*.32,low-r-10));grip.style.transform=`translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`
}
function pull(clientX){
 const w=stage.clientWidth,x=clamp((clientX-held.off)/w)*2-1,a=R.handle(0)[0],b=R.handle(1)[0]
 // seen end on, the line hardly moves across the picture: then it goes by how far the hand does
 if(Math.abs(b-a)<.6){set(held.p+(clientX-held.x)/w);return}
 set(x>.95?b>a?1:0:x<-.95?b>a?0:1:R.pull(x))
}
grip.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();stop();leave();grip.setPointerCapture(e.pointerId);const r=grip.getBoundingClientRect(),s=stage.getBoundingClientRect();held={off:e.clientX-(r.left+r.width/2-s.left),x:e.clientX,p};grip.classList.add('held')})
grip.addEventListener('pointermove',e=>{if(held)pull(e.clientX)});for(const n of['pointerup','pointercancel'])grip.addEventListener(n,()=>{held=null;grip.classList.remove('held')})
// the strip under it does the same, for a finger or the arrow keys
let dragging=false
const along=e=>{const r=run.getBoundingClientRect();set((e.clientX-r.left)/r.width)}
run.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();stop();leave();run.setPointerCapture(e.pointerId);dragging=true;along(e)})
run.addEventListener('pointermove',e=>{if(dragging)along(e)});for(const n of['pointerup','pointercancel'])run.addEventListener(n,()=>{dragging=false})
run.addEventListener('keydown',e=>{const s={ArrowRight:.02,ArrowUp:.02,ArrowLeft:-.02,ArrowDown:-.02,PageUp:.1,PageDown:-.1,Home:-9,End:9}[e.key];if(!s)return;e.preventDefault();stop();set(p+s)})
$('recHow').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;stop();leave();const v=b.dataset.to==='half'?half():+b.dataset.to;glide(v,.9+Math.abs(v-p)*3.6)})

// ---- where you stand
// the example's own places, chosen by eye: for a wide screen and for a tall one, and where the line rests in each
const HERE=[['The house',[-9,6.5,17],[5.4,.2,5],[-9.4,9.6,23.4],[3.7,-.5,4.6],.5],['Living room',[4.55,1.55,7],[.9,1,3.4],[4.3,1.6,7.2],[1.9,1,3.1],.42],['Kitchen',[4.6,1.55,3.6],[.9,1,.7],[4.2,1.6,4.9],[2.3,1,.9],.42],['The site',[-20,25,30],[4,-1,2],[-14,34,34],[4,-1,2],.5]]
const wide=()=>app.camera.aspect>=1
function stand(i){const s=places[i],c=app.camera,k=!wide()&&s.tall?s.tall:s;here=i;c.position.copy(k.eye);app.controls.target.copy(k.look);app.controls.update();for(const[j,b]of[...$('recPlaces').children].entries()){b.classList.toggle('here',j===i);b.setAttribute('aria-pressed',String(j===i))}}
async function go(i){const me=++busy;stop();leave();if(!calm.matches){root.classList.add('blink');await wait(190);if(me!==busy||!on)return}stand(i);set(half());await wait(110);root.classList.remove('blink')}
/** what a view is called when nobody has named it */
const plainly=(s,all)=>s==='Hero'?'The house':s==='Aerial'?'From above':/ (outside|inside)$/.test(s)&&all.filter(k=>k.label.endsWith(s.split(' ').pop())).length===1?s.endsWith('outside')?'Outside':'Inside':s
function lay(){
 const V=app.camera.position,at=q=>V.clone().set(...q),sample=root.classList.contains('sample')&&app.built.path.length===9
 places=sample?HERE.map(([label,e,l,te,tl,at_])=>({label,eye:at(e),look:at(l),tall:{eye:at(te),look:at(tl)},p:at_})):(app.spots??app.built.path).slice(0,7).map((k,_,all)=>({label:plainly(k.label,all),eye:k.eye,look:k.look}))
 $('recPlaces').replaceChildren(...places.map((k,i)=>{const b=document.createElement('button');b.type='button';b.textContent=k.label;b.onclick=()=>{go(i);b.scrollIntoView({block:'nearest',inline:'center',behavior:calm.matches?'auto':'smooth'})};return b}))
}

// ---- what a touch finds
function touch(e){
 const r=canvas.getBoundingClientRect(),f=R.touch((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);stop();if(!f){leave();return}
 const u=f.by?.userData??{},w=words({is:f.is,sky:f.sky,past:f.past,gone:f.gone,name:f.piece?.name||(u.name??f.by?.name),cls:u.ifcClass,kind:u.kind,source:f.source,note:u.note,material:u.material,own:!root.classList.contains('sample')})
 $('recName').textContent=w.name;const t=$('recTag');t.textContent={record:'On record',ours:'Ours',out:'On record, left out',none:'Not on record'}[w.tag];t.className='tag '+w.tag;$('recWhy').textContent=w.why;$('recCard').hidden=false;body.classList.add('asked-of');R.mark(f)
}
function leave(){if($('recCard').hidden)return;$('recCard').hidden=true;body.classList.remove('asked-of');R.mark(null)}
$('recShut').onclick=()=>{leave();canvas.focus?.({preventScroll:true})}
addEventListener('keydown',e=>{if(!on||e.key!=='Escape')return;if(!$('recCard').hidden)leave();else if(!inpage)shut()})
// inside another page a finger going up or down moves that page: the view only turns for one that sets off sideways. A wheel moves the page too, unless it is a pinch
let first=null
canvas.addEventListener('pointerdown',e=>{if(!on)return;first=inpage&&e.pointerType==='touch'?{x:e.clientX}:null},true)
canvas.addEventListener('pointermove',e=>{if(!on||!first)return;if(Math.abs(e.clientX-first.x)<8)e.stopImmediatePropagation();else{first=null;stop()}},true)
canvas.addEventListener('wheel',e=>{if(on&&inpage&&!e.ctrlKey)e.stopImmediatePropagation()},{capture:true,passive:true})

// ---- every frame
let last=0
function tick(t){
 if(!on)return;requestAnimationFrame(tick);const dt=last?clamp((t-last)*.001,0,.06):.016;last=t
 if(move&&!away&&!document.hidden){const m=move;m.t+=dt/m.secs;const k=Math.min(1,m.t);set(m.a+(m.b-m.a)*soft(k));if(k>=1){move=null;m.done()}}
 const c=app.camera,key=[...c.matrixWorld.elements,c.fov,c.aspect,p,stage.clientHeight].join();if(key!==seen){seen=key;place()}
}
new IntersectionObserver(([e])=>{away=!e.isIntersecting;last=0},{threshold:.15}).observe(stage)

let opening=false
/** `straight`: the page came here first, so nothing has been drawn yet */
export async function open(straight=false){
 if(on||opening)return false;app=window.__twin;if(app?.traced&&!app.traced.plan){opening=true;await Promise.race([app.followed(),wait(6e4)]);opening=false}
 R=app?.onRecord?.();if(!R)return false
 on=true;back={eye:app.camera.position.clone(),look:app.controls.target.clone()};app.pickHook=e=>{touch(e);return true};app.orbitOn=false;body.classList.add('measured','measure-busy');panel.hidden=false;grip.hidden=false
 if(!straight){root.classList.add('blink');await wait(220)}
 // nothing is drawn until the white side has its own light: it was sent for as the page opened (app.ts), and the picture waits for it, though not for ever
 app.paused=true;R.start();lay();stand(0);R.settle();set(half());for(let i=0;i<240&&!R.lit;i++)await wait(50)
 const n=()=>new Promise(r=>requestAnimationFrame(()=>r()));app.paused=false;app.wake(2);for(let i=0;i<4;i++)await n()
 if(!on)return false;last=0;requestAnimationFrame(tick);root.classList.remove('blink');root.classList.add('live');body.classList.remove('measure-busy');if(!calm.matches)tour();return true
}
export function shut(){
 if(!on)return;stop();leave();on=false;busy++;body.classList.remove('measured','measure-busy','inviting');panel.hidden=true;grip.hidden=true;app.pickHook=null;R.stop();app.camera.position.copy(back.eye);app.controls.target.copy(back.look);app.controls.update();app.wake(2)
 if(ask_.has('record')){ask_.delete('record');history.replaceState(null,'',location.pathname+'?'+ask_)}dispatchEvent(new Event('assembl:recordshut'))
}
$('slowLeave').addEventListener('click',()=>{if(on)shut()})
canvas.addEventListener('pointerdown',()=>{if(on)stop()})
