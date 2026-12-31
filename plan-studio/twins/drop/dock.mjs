import {rooms,journey,guardOrbit,plant} from './waiheke.mjs?v=1'
// The board under the house: where to stand, the hour and the time of year. It works the viewer's own controls, so the drawer, a shared
// link and the board always agree.
const $=id=>document.getElementById(id),root=document.documentElement,body=document.body,stage=document.querySelector('.stage')
const sample=root.classList.contains('sample'),quiet=matchMedia('(prefers-reduced-motion: reduce)')
const date=$('sundate'),time=$('suntime'),line=$('dayline'),season=$('season'),places=$('places'),status=$('status'),leave=$('leave'),board=$('board')
let app=null
const localExample=root.classList.contains('waiheke'),home=$('returnHome')
const savedCamera=new URLSearchParams(location.search).has('cam')
let active=-1,portrait=false,houseFlight=null
function selectPlace(i){
  active=i
  for(const [j,b] of [...places.children].entries())b.setAttribute('aria-pressed',String(j===i))
  home.hidden=!localExample||i!==-1
}
const say=(el,t)=>{if(el.textContent!==t)el.textContent=t},wait=ms=>new Promise(r=>setTimeout(r,ms))

// ---- the hour ----
const clock=h=>{const m=Math.round(h*60),H=Math.floor(m/60)%24;return [((H+11)%12+1)+':'+String(m%60).padStart(2,'0'),H<12?'am':'pm']}
const height=h=>{const [y,m,d]=date.value.split('-').map(Number);return app.sunDir(app.constructor.nzToUTC(y,m,d,h)).alt}
let day='',up=6,down=20
function turns(){
  // sunrise and sunset for this date, to the nearest few minutes
  if(day===date.value)return
  day=date.value;const cross=(a,b,rising)=>{for(let i=0;i<22;i++){const c=(a+b)/2;(height(c)>-.6)===rising?b=c:a=c}return b}
  up=cross(3,12,true);down=cross(12,23,false)
  const at=h=>Math.max(0,Math.min(100,(h-line.min)/(line.max-line.min)*100)).toFixed(1)+'%',dark='rgba(36,11,33,.3)'
  line.style.setProperty('--track',`linear-gradient(90deg,${dark} ${at(up-.5)},var(--blush) ${at(up)},#ecd9c4 ${at((up+down)/2)},var(--rose) ${at(down)},${dark} ${at(down+.7)})`)
  season.value=[...season.options].some(o=>o.value===day.slice(5))?day.slice(5):''
}
function tell(){
  if(!app||!date.value)return
  turns();const h=+time.value,[a,b]=clock(h),alt=height(h),[r,rm]=clock(up),[s,sm]=clock(down)
  say($('clock'),a);say($('half'),b)
  say($('sunword'),alt>-.6?`Sun ${Math.max(0,Math.round(alt))}° up. It sets at ${s} ${sm}.`:h<12?`Sunrise is at ${r} ${rm}.`:`The sun set at ${s} ${sm}.`)
  if(document.activeElement!==line||Math.abs(line.value-h)>.01)line.value=h
  line.setAttribute('aria-valuetext',a+' '+b)
}
let asked=0
line.addEventListener('input',()=>{const v=line.value;say($('clock'),clock(+v)[0]);say($('half'),clock(+v)[1]);if(asked)return;asked=requestAnimationFrame(()=>{asked=0;time.value=line.value;time.dispatchEvent(new Event('input',{bubbles:true}))})})
season.addEventListener('change',()=>{if(!season.value)return;date.value=(date.value||'2026-12-21').slice(0,5)+season.value;date.dispatchEvent(new Event('input',{bubbles:true}))})
for(const el of [date,time])el.addEventListener('input',tell)
document.addEventListener('click',e=>{if(e.target.closest?.('[data-sunpreset]'))setTimeout(tell)})

// ---- where to stand ----
// The example's places, chosen by eye for this page, some with their own spot for a tall screen. Another plan uses the views it was built with.
const here=[
  ['Outside',[5.6,3,16.6],[-4,1.1,3],[5.7,3.3,17.8],[1.2,1.1,5]],['The way up',[-13.6,-3.9,14.6],[1.8,.5,5.4]],['On the deck',[-.9,1.6,10.9],[4.4,1.15,6.2]],['The view',[1.6,1.62,10.3],[-20,-2.2,7.2]],
  ['Living room',[4.55,1.55,7],[.9,1,3.4]],['Kitchen',[4.6,1.55,3.6],[.9,1,.7],[4.2,1.6,4.9],[2.3,1,.9]],['Bedroom',[7.98,1.55,4.72],[10.4,.85,6.45],[8.1,1.6,4.8],[10,.8,6.3]],['Bathroom',[5.3,1.6,.38],[6.95,1.02,1.9]],['The setting',[-58,33,50],[2,-1,4]]]
const FACE={Outside:'out','On the deck':'deck','The view':'view','Living room':'living',Kitchen:'kitchen',Bedroom:'bed'}
const wide=()=>app.camera.aspect>=1
// (the viewer's own names for its views, said plainly)
const called=l=>({Approach:'Outside',Hero:'From the front',Aerial:'From above'})[l]||(/^traced plan (?:outside|inside)$/i.test(l)?l.replace(/^.* (\w)/,(m,c)=>c.toUpperCase()):l.replace(/ (outside|inside)$/,', $1'))
let spots=[]
function stand(i){
  const s=spots[i];if(!s)return;const {camera,controls}=app
  if(app.playing)play.click();if(app.walk.on)walk.click()
  const tall=!wide();camera.position.copy(tall&&s.tall?s.tall[0]:s.eye);controls.target.copy(tall&&s.tall?s.tall[1]:s.look)
  // on a tall screen step back, where there is room to
  if(tall&&s.out&&!s.tall)camera.position.sub(s.look).multiplyScalar(1.16).add(s.look)
  controls.update()
  selectPlace(i)
  app.wake(.4)
}
// one picture gives way to the next: it is laid over the one that is coming, and fades once that has been drawn
const was=document.createElement('canvas');was.className='was';was.setAttribute('aria-hidden','true');$('c').after(was)
let going=0,dim=false
function hold(){
  going++;if(!app||app.paused||!root.classList.contains('live'))return
  try{const c=$('c'),k=Math.min(2,devicePixelRatio);app.wake(.2);app.frame();was.width=Math.round(c.clientWidth*k);was.height=Math.round(c.clientHeight*k);was.getContext('2d').drawImage(c,0,0,was.width,was.height);was.classList.add('on')}catch{}
}
async function free(){const me=going;await app?.drawn?.(2);if(me===going)was.classList.remove('on')}
function melt(act){if(localExample&&quiet.matches){root.classList.add('begun');act();return Promise.resolve()}hold();root.classList.add('begun');act();return free()}
// a plan of your own has its pictures taken here, from each place in turn, while the last view is held up in front
// (a new view is drawn in the browser's own next frame, and can be copied only while that frame is being made)
const seen=take=>new Promise(done=>{let n=3,late=setTimeout(()=>{late=0;done()},20000);const f=()=>{if(!late)return;if(--n)return requestAnimationFrame(f);clearTimeout(late);try{app.wake(.2);app.frame();take()}catch{}done()};requestAnimationFrame(f)})
async function faces(){
  if(!root.classList.contains('plain')||sample)return
  for(let n=0;n<400&&(app.priming||app.held);n++)await wait(50)   // (nothing is drawn while its surfaces are being made ready)
  if(app.playing||app.walk.on)return
  hold();const c=$('c'),{camera,controls}=app,eye=camera.position.clone(),look=controls.target.clone(),n=120
  for(const [i,b] of [...places.children].entries()){
    const s=spots[i];if(!s)continue
    camera.position.copy(s.eye);controls.target.copy(s.look);controls.update();app.wake(.4)
    await seen(()=>{
      const p=document.createElement('canvas'),m=Math.min(c.width,c.height)*.74;p.width=p.height=n;p.getContext('2d').drawImage(c,(c.width-m)/2,(c.height-m)*.42,m,m,0,0,n,n)
      b.className='pic';b.title=s.label;b.setAttribute('aria-label',s.label);b.replaceChildren(p)
    })
  }
  camera.position.copy(eye);controls.target.copy(look);controls.update();app.wake(.5);await free()
}
function go(i){app.orbitOn=false;return melt(()=>stand(i))}
// (the planner and the sunlight take the picture away while they get a new one ready: the last one stays up until then)
new MutationObserver(()=>{const b=root.classList.contains('blink');if(b===dim)return;dim=b;if(b)hold();else void free()}).observe(root,{attributes:true,attributeFilter:['class']})
function lay(){
  const V=app.camera.position,at=p=>V.clone().set(...p)
  spots=sample&&app.built.path.length===9?(localExample?rooms:here).map(([label,e,l,te,tl],i)=>({label,eye:at(e),look:at(l),tall:te&&[at(te),at(tl)],out:i<2})):app.built.path.map((k,i)=>({label:called(k.label),eye:k.eye,look:k.look,out:i<2}))
  if(opened())spots=spots.map(fit)
  app.spots=spots
  places.replaceChildren(...spots.map((k,i)=>{const b=document.createElement('button');b.type='button';b.textContent=k.label;const f=root.classList.contains('plain')&&sample&&FACE[k.label];if(f){const im=new Image(52,52);im.src=`media/stand-${f}.webp?v=1`;im.alt='';b.className='pic';b.title=k.label;b.setAttribute('aria-label',k.label);b.replaceChildren(im)}b.setAttribute('aria-pressed',String(i===0));b.addEventListener('click',()=>{go(i);b.scrollIntoView({block:'nearest',inline:'center',behavior:quiet.matches?'auto':'smooth'})});return b}))
}
// ---- a building opened from a file ----
const opened=()=>app?.built.traced?.opened||null
// stand as far back as it takes to see all of it in the clear part of the picture, between the bar at the top and the board; and where a
// neighbour's house is in the way, further round it, higher up or nearer in
function fit(s){
  const o=opened(),b=o?.box;if(!b)return s;const c=app.camera.clone(),W=stage.clientWidth,H=stage.clientHeight,top=innerWidth>700?76:92,low=Math.max(top+150,H-(board.offsetHeight||(innerWidth>700?206:296))-(innerWidth>700?40:26))
  const person=s.eye.y-b.min.y<2.3,land=(x,z)=>{const y=app.built.traced.groundAt(x,z);return Number.isFinite(y)?y:b.min.y}
  const flat0=s.eye.clone().sub(s.look).setY(0),far=flat0.length()||1,own=(s.eye.y-s.look.y)/far;flat0.divideScalar(far);c.clearViewOffset();c.setViewOffset(W,H,0,above(),W,H)
  // from one side of it, at one steepness (none: the height given)
  const from=(turn,steep)=>{
    const look=s.look.clone(),eye=s.eye.clone(),flat=flat0.clone(),C=Math.cos(turn),S=Math.sin(turn);flat.set(flat0.x*C+flat0.z*S,0,flat0.z*C-flat0.x*S)
    const seen=k=>{eye.copy(look).addScaledVector(flat,far*k);const g=land(eye.x,eye.z);eye.y=steep?look.y+steep*far*k:person?g+1.6:Math.max(s.eye.y,g+1.2);c.position.copy(eye);c.lookAt(look);c.updateMatrixWorld();let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9
      for(let i=0;i<8;i++){const v=eye.clone().set(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).project(c);if(v.z>1)return null;x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);y0=Math.min(y0,-v.y);y1=Math.max(y1,-v.y)}
      return [(x0+1)/2*W,(x1+1)/2*W,(y0+1)/2*H,(y1+1)/2*H]}
    let k=1;for(let n=0;n<7;n++){
      let a=.3,z=9;for(let i=0;i<22;i++){k=(a+z)/2;const r=seen(k);if(r&&r[0]>W*.055&&r[1]<W*.945&&r[3]-r[2]<low-top)z=k;else a=k}
      k=z;const r=seen(k);if(!r)return null;look.y-=eye.distanceTo(look)*Math.tan(((r[2]+r[3])/2-(top+low)/2)/H*c.fov*rad)*.9
    }
    seen(k);return {eye,look}
  }
  let best=from(0,own>.35?own:0);if(!best)return s
  if(o.hidden){
    const ease=v=>b.min.clone().lerp(b.max,v),to=[.12,.88].flatMap(x=>[.12,.88].flatMap(z=>[.45,.95].map(y=>[ease(x).x,ease(y).y,ease(z).z]))),cut=v=>o.hidden(v.eye.toArray(),to)
    let least=cut(best);if(least>.12){
      least*=6;const steps=person?[0]:[own>.35?own:0,.32,.5,.8].filter((v,i)=>!i||v>own+.08)
      for(const steep of steps)for(const t of [0,25,-25,50,-50,80,-80,110,-110,145,-145,180]){
        const v=from(t*rad,steep);if(!v)continue
        for(let near=1;near>(person?.3:.55);near-=.1){const u={look:v.look,eye:v.eye.clone().sub(v.look).multiplyScalar(near).add(v.look)};if(!steep)u.eye.y=person?land(u.eye.x,u.eye.z)+1.6:v.eye.y;const price=cut(u)*6+Math.abs(t)/180*1.5+Math.max(0,steep-own)*1.4+(1-near)*1.8;if(price<least){least=price;best=u}}
      }
    }
  }
  return {...s,...best,out:false,tall:null}
}
// the neighbours arrive after the building does: every view is stood clear of them, and the one you are at, if you have not moved from it
addEventListener('assembl:neighbours',()=>{
  if(!app||!opened()||new URLSearchParams(location.search).has('cam'))return
  const i=[...places.children].findIndex(b=>b.getAttribute('aria-pressed')==='true'),s=spots[i],there=s&&!app.playing&&!app.walk.on&&app.camera.position.distanceTo(s.eye)<.05,was=s?.eye.clone();lay()
  for(const [j,b] of [...places.children].entries())b.setAttribute('aria-pressed',String(j===i))
  if(there&&spots[i]&&spots[i].eye.distanceTo(was)>.05)stand(i)
  void faces()
})
// the ground a plan of your own stands on, up to about its ridge
function plot(){const f=app.built.traced.floors,V=app.camera.position,at=(k,pick)=>pick(...f.map(q=>q[k])),min=V.clone().set(at('x0',Math.min),at('y',Math.min),at('z0',Math.min)),max=V.clone().set(at('x1',Math.max),at('y',Math.max)+4.5,at('z1',Math.max));return {min,max,getCenter:t=>t.copy(min).add(max).multiplyScalar(.5)}}
// once round it from above the trees, and down again to where it began
function round(){
  const b=opened()?.box||plot(),V=app.camera.position,s=spots[0],mid=b.getCenter(V.clone()),d=s.eye.clone().sub(mid),r0=Math.hypot(d.x,d.z),a0=Math.atan2(d.z,d.x),size=Math.max(b.max.x-b.min.x,b.max.z-b.min.z),top=Math.max(17,b.max.y+7,size*.42),eye=V.clone(),look=V.clone(),soft=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
  return {dur:Math.min(46,26+size*.25)*1000,at(e){const up=soft(e/.17)*soft((1-e)/.17),a=a0+e*2*Math.PI,r=r0+(Math.max(r0*.86,size*.75)-r0)*up;return {eye:eye.set(mid.x+Math.cos(a)*r,s.eye.y+(top-s.eye.y)*up,mid.z+Math.sin(a)*r),look:look.set(s.look.x+(mid.x-s.look.x)*up,s.look.y+(b.min.y+(b.max.y-b.min.y)*.45-s.look.y)*up,s.look.z+(mid.z-s.look.z)*up)}}}
}

// ---- the way through: in over the deck, through the rooms by their doors, and out again to where it began ----
const way=[[5.6,3,16.6,-4,1.1,3],[3.9,2.6,14.4,-.6,1,3],[2.4,2.05,11.4,1.6,1.1,3],[1.9,1.72,9,2.2,1.1,2.6],[1.8,1.6,7.5,2.6,1.05,2.4],[2.3,1.56,6.3,2.9,1,1.2],[3.2,1.55,5.2,1.7,1,.5],[3.45,1.55,4.6,4.2,1.05,.6],[3.9,1.55,4.16,6.6,1.25,3.9],[4.8,1.55,4.08,8.4,1.3,4],[5.9,1.55,4.06,8.7,1.2,4.1],[7,1.55,3.92,8.6,1.05,5.6],[7.8,1.55,4.45,10,.9,6.1],[8.45,1.56,5.4,10.2,.9,6.9],[8.8,1.6,6.7,8.2,1.1,10.4],[8.8,1.68,7.75,4.6,1,10.6],[8.5,1.85,8.8,2.4,.9,9.8],[7.9,2.2,11,1.2,.9,8.8],[7,2.7,14.4,-2.4,1,5],[5.6,3,16.6,-4,1.1,3]]
function tour(){
  if(localExample){
    const route=journey(!wide()),eye=app.camera.position.clone(),look=eye.clone()
    return {dur:route.dur,at(t){
      const [x,y,z,u,v,w]=route.sample(t)
      return {eye:eye.set(x,y,z),look:look.set(u,v,w)}
    }}
  }
  const V=app.camera.position,n=way.length-1,cr=(k,t)=>{const i=Math.min(n-1,Math.floor(t)),f=t-i,p=j=>way[Math.max(0,Math.min(n,j))][k],a=p(i-1),b=p(i),c=p(i+1),d=p(i+2);return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f)}
  // even speed along the way, and quicker down the hall
  const N=700,run=[0];let q=[0,1,2].map(k=>cr(k,0));for(let i=1;i<=N;i++){const r=[0,1,2].map(k=>cr(k,i/N*n));const t=i/N*n,hall=Math.max(0,Math.min(1,(t-7.6)*1.6,(11.6-t)*1.6));run.push(run[i-1]+(Math.hypot(r[0]-q[0],r[1]-q[1],r[2]-q[2])+.012)*(1-.45*hall));q=r}
  const all=run[N],eye=V.clone(),look=V.clone()
  return {dur:all/1.15*1000,at(e){const want=e*all;let i=run.findIndex(v=>v>=want);if(i<1)i=1;const t=(i-1+(want-run[i-1])/(run[i]-run[i-1]))/N*n;return {eye:eye.set(cr(0,t),cr(1,t),cr(2,t)),look:look.set(cr(3,t),cr(4,t),cr(5,t))}}}
}
// the glass doors to the deck stand open for it, and the two doors on the way lie back against their walls
function ajar(){
  app.scene.traverse(o=>{const n=o.name==='leaf_hinge'&&o.parent?.name||'';if(localExample&&/^door_(bathroom|bedroom_1|study|ensuite)_door$/.test(n))o.rotation.y=0;if(/living_door/.test(n))o.rotation.y=-3.03;if(/bedroom_2_door/.test(n))o.rotation.y=-Math.PI/2})
  for(const name of ['door_living_bi_fold_doors','door_bedroom_2_slider']){
    let g=null;app.scene.traverse(o=>{if(o.name===name)g=o});const s=g?.getObjectByName('sliding_panel'),f=g?.getObjectByName('fixed_panel');if(!s||!f)continue
    app.stir=1.5
    const mid=o=>{const m=o.children[0];m.geometry.computeBoundingBox();const b=m.geometry.boundingBox;return (b.min.x+b.max.x)/2},d=mid(f)-mid(s),by=d-Math.sign(d)*.06;s.position.x+=by;s.userData.slid=by
  }
}
// ---- walking and flying: the board steps aside ----
const walk=$('walk'),play=$('play')
function touring(){const w=walk.classList.contains('on'),p=/stop/i.test(play.textContent),on=w||p;body.classList.toggle('touring',on);leave.hidden=!on;say(leave,w?'Leave the walk':'Stop');lift()}
// a walk begins on the deck, or in a room, unless you are standing in one already
function goWalk(){
  const p=app.camera.position,b=app.built.traced?.floors[0],inHere=b&&p.x>b.x0-1&&p.x<b.x1+4&&p.z>b.z0-1&&p.z<b.z1+4&&p.y>b.y&&p.y<b.y+3
  const onFloor=localExample?p.y>.55&&p.y<2.45&&(
    (p.x>-.98&&p.x<11.2&&p.z>0&&p.z<8.8)||
    (p.x>-.98&&p.x<4.85&&p.z>7.6&&p.z<11.4)||
    (p.x>-.98&&p.x<6.1&&p.z>-2.2&&p.z<=0)):inHere
  if(!onFloor&&spots.length){
    if(sample){p.set(.35,1.65,10.8);app.controls.target.set(1.85,1.5,6)}
    else{const s=spots.find(s=>/deck|living/i.test(s.label))||spots.find(s=>/inside/i.test(s.label))||spots[2];if(s){p.copy(s.eye);app.controls.target.copy(s.look)}}
    app.controls.update()
  }
  walk.click()
}
$('goWalk').addEventListener('click',()=>melt(goWalk))
$('goPlay').addEventListener('click',()=>{
  if(localExample&&quiet.matches){
    const order=spots.flatMap((s,i)=>FACE[s.label]?[i]:[])
    return go(order[(order.indexOf(active)+1)%order.length])
  }
  return melt(()=>{
    if(localExample&&(!app.flight||app.flight===houseFlight))app.flight=houseFlight=tour()
    else if(spots.length&&!app.flight){
      if(sample)app.flight=tour()
      else if(opened()||app.built.traced?.floors)app.flight=round()
    }
    play.click()
  })
})
function prepareExample(){
  portrait=!wide()
  const bush=app.built.layers.find(l=>l.id==='bush')?.object
  if(bush&&app.built.traced){
    guardOrbit(app,bush)
    plant(window.__twinThree,bush,app.built.traced,app.lowTier||app.phone)
  }
  function freeView(){if(active!==-1)selectPlace(-1)}
  app.controls.addEventListener('start',freeView)
  app.onPlay.push(freeView)
  new MutationObserver(freeView).observe(walk,{attributes:true,attributeFilter:['class']})
  home.addEventListener('click',()=>{go(0);places.firstElementChild.focus({preventScroll:true})})
  function label(){
    const name=quiet.matches?'Next view':'Fly through'
    $('goPlay').textContent=name
    $('goPlay').setAttribute('aria-label',name)
  }
  label()
  quiet.addEventListener?.('change',label)
}
leave.addEventListener('click',()=>(walk.classList.contains('on')?walk:play).click())
new MutationObserver(touring).observe(walk,{attributes:true,attributeFilter:['class']});new MutationObserver(touring).observe(play,{childList:true,characterData:true,subtree:true})

// ---- slow light: one lamp, and its light let across at a walk ----
const slow=()=>import('./slow.mjs?v=5'),slowFirst=new URLSearchParams(location.search).has('slow')
// ---- room sunlight: the sun itself to drag, for a home whose rooms are known (sun.mjs). Any other building has its light let in slowly instead ----
const sun=()=>import('./sun.mjs?v=8'),sunFirst=new URLSearchParams(location.search).has('sun')
if(sunFirst)void sun()   // (the sky is there with the first picture)
// ---- ask the house: a question in, and the answer done in front of you ----
const ask=()=>import('./ask.mjs?v=3'),askFirst=new URLSearchParams(location.search).has('ask')
if(askFirst)void ask()   // (fetched while the house is being built)
$('goAsk').addEventListener('click',async()=>{if(!app)return;if(app.playing)play.click();if(app.walk.on)walk.click();if(open())shut();const m=await ask();if(!await m.open())say(status,'This only works on a home drawn from a plan.');lift()})
addEventListener('assembl:askshut',()=>{frame();lift();for(const b of places.children)if(b.getAttribute('aria-pressed')==='true')b.focus({preventScroll:true})})
new MutationObserver(()=>{if(app){frame();lift()}}).observe($('askPanel'),{attributes:true,attributeFilter:['hidden']})
$('goSlow').addEventListener('click',async()=>{if(!app)return;if(app.playing)play.click();if(app.walk.on)walk.click();if(open())shut();const u=await sun();if(await u.open()){lift();return}const m=await slow();lift();if(!await m.open())say(status,'This building’s light could not be followed on this device.');lift()})
for(const n of['assembl:slowshut','assembl:sunshut'])addEventListener(n,()=>{frame();lift();for(const b of places.children)if(b.getAttribute('aria-pressed')==='true')b.focus({preventScroll:true})})
new MutationObserver(()=>lift()).observe($('slow'),{attributes:true,attributeFilter:['hidden']})

// ---- the picture sits above the board ----
const rad=Math.PI/180,lens=r=>r>=1?(sample?50:42):Math.min(62,42+(1-r)*34),slowLens=r=>r>=1?52:Math.min(74,52+(1-r)*44),askLens=r=>r>=1?lens(r):Math.min(72,lens(1)+(1-r)*48),above=()=>Math.round(Math.max(0,Math.min(stage.clientHeight*.16,(board.offsetHeight-40)/2)))
const slowed=()=>body.classList.contains('slow')||body.classList.contains('sunny'),asking=()=>body.classList.contains('asking')
function lift(){
  if(!app)return;const px=slowed()?Math.round(stage.clientHeight*(wide()?.1:.15)):asking()?Math.round(stage.clientHeight*(wide()?.1:.18)):body.classList.contains('touring')||!root.classList.contains('live')&&!sample?0:above(),x=open()&&innerWidth>1100?210:0;if(px===app.lift&&x===app.aside)return
  app.lift=px;app.aside=x;app.resize()
}
function frame(){if(slowed())return;const f=asking()?askLens(app.camera.aspect):lens(app.camera.aspect);if(app.camera.fov!==f&&!new URLSearchParams(location.search).has('cam')){app.camera.fov=f;app.camera.updateProjectionMatrix()}}
// the still that is up while the house is built is this same view, drawn a little wider: laid exactly where the live one will be
const first=document.querySelector('.first img')
function lay0(){
  if(!first||root.classList.contains('live'))return
  const h=stage.clientHeight,r=stage.clientWidth/h,[still,live]=slowFirst||sunFirst?[r>=1?62.4:74,slowLens(r)]:askFirst?[r>=1?62.4:90,askLens(r)]:[r>=1?62.4:73.8,lens(r)],k=h*Math.tan(still/2*rad)/Math.tan(live/2*rad),up=askFirst?h*(r>=1?.1:.18):sunFirst?(h-k)*(r>=1?.1:.15):!slowFirst?above():r>=1?h*.1:(h-k)*.15;first.style.height=k+'px';first.style.top=(h-k)/2-up+'px'
}
lay0();document.fonts?.ready.then(lay0)
new ResizeObserver(()=>{
  lay0()
  if(!app)return
  frame();lift()
  if(localExample&&portrait!==!wide()){
    portrait=!wide()
    if(active>=0&&!app.playing&&!app.walk.on&&!asking()&&!slowed())stand(active)
  }
}).observe(stage);new ResizeObserver(()=>{lay0();lift()}).observe(board)

// ---- the drawer ----
const toggle=$('panelToggle'),open=()=>!body.classList.contains('panel-closed'),shut=()=>{if(open()){toggle.click();toggle.focus()}}
$('panelShut').addEventListener('click',shut)
new MutationObserver(lift).observe(body,{attributes:true,attributeFilter:['class']})
addEventListener('keydown',e=>{if(e.key==='Escape'&&open()&&!walk.classList.contains('on'))shut()})

// ---- ready ----
let hush=0
function heard(){
  const t=status.textContent;status.classList.remove('said');status.classList.toggle('ready',!/could not|couldn|cannot|can.t|error|only works/i.test(t));clearTimeout(hush)
  if(t.startsWith('Ready')&&!app)begin()
  if(t&&!/could not|couldn|cannot|can.t|error/i.test(t)&&root.classList.contains('live'))hush=setTimeout(()=>status.classList.add('said'),t.startsWith('Ready')?6000:8000)
}
// ?debug=1: how fast this device draws it, to read out or photograph
function gauge(shown){
  const p=document.createElement('p');p.className='gauge';stage.append(p);let n=0,t=performance.now()
  const f=()=>{n++;const now=performance.now();if(now-t>900){p.textContent=`${Math.round(n*1000/(now-t))} frames a second · ${app.renderer.getPixelRatio().toFixed(2)}× of ${devicePixelRatio}× · ${app.webgpu?'WebGPU':'WebGL 2'}${app.lowTier?' · light version':''} · up in ${(shown/1000).toFixed(1)} s · ${innerWidth} × ${innerHeight}`;n=0;t=now}requestAnimationFrame(f)};f()
}
async function begin(){
  app=window.__twin;if(!app?.built){app=null;return}
  // an opened Revit file doesn't say what each of its parts is for
  $('goAsk').hidden=!!opened()
  if(!sample){$('goPlay').innerHTML='Fly<span> round</span>';$('goPlay').setAttribute('aria-label','Fly round it')}
  if(!sample)$('hint').textContent=opened()?'Drag to look round.':root.classList.contains('own-heights')?'Drag to look round. The garden is a guess.':'Drag to look round. The roof, heights and garden are a guess.'
  frame();lay();tell();lift();if(sample){
    ajar()
    if(localExample)prepareExample()
    if(savedCamera)selectPlace(-1)
    else stand(0)
  }else if(opened()&&!new URLSearchParams(location.search).has('cam'))stand(0)
  // straight into a dark room: nothing else is drawn first
  let missed=false
  if(askFirst){lift();const m=await ask();if(await m.open(true)){heard();return}app.paused=false}
  if(sunFirst){lift();const m=await sun();if(await m.open(true)){lift();heard();return}app.paused=false}
  if(slowFirst||sunFirst){const m=await slow();if(await m.open(true)){heard();return}app.paused=false;missed=true}
  // the first true frame is drawn before the still over it goes
  await app.drawn?.();if(app.firstCompactFrame)await Promise.race([app.firstCompactFrame,wait(45000)])
  // the board is laid out by now, so an opened building can be stood exactly above it
  if(opened()&&!new URLSearchParams(location.search).has('cam')){lift();lay();stand(0)}
  root.classList.add('live');lift();heard();for(const e of ['pointerdown','wheel','keydown'])stage.addEventListener(e,()=>root.classList.add('begun'),{once:true,passive:true});if(missed)say(status,'This building’s light could not be followed on this device.');const shown=performance.now();if(new URLSearchParams(location.search).has('debug'))gauge(shown)
  // the picture comes first: what there is to check waits under Details
  if(!sample&&open())toggle.click()
  await faces()
}
new MutationObserver(heard).observe(status,{childList:true,characterData:true,subtree:true});heard()
