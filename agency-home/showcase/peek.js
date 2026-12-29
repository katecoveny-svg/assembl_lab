// peek.js   the picture that comes up beside the pointer in a list, and goes along with it. Each line's own small picture opens out to it.
// Where the pointer is is kept all the time, so the picture is in the right place from the first moment, even when it is the page that moved
// and the pointer stood still.
export function peek(list){
 if(!list)return
 const roomy=matchMedia('(hover:hover) and (pointer:fine) and (min-width:900px)'),calm=matchMedia('(prefers-reduced-motion:reduce)')
 const box=document.createElement('div'),sheets=[new Image,new Image],reel=document.createElement('video'),line=document.createElement('p')
 reel.muted=reel.loop=reel.playsInline=true;reel.preload='none';reel.tabIndex=-1
 box.className='peek';box.setAttribute('aria-hidden','true');for(const s of sheets){s.alt='';s.decoding='async';box.append(s)}box.append(reel,line);document.body.append(box)
 let mx=-1,my=-1,x=0,y=0,tilt=0,row=null,front=0,side=1,job=0,last=0
 const found=()=>{if(mx<0||!roomy.matches)return null;const e=document.elementFromPoint(mx,my)?.closest?.('a');return e&&list.contains(e)&&e.querySelector('img')?e:null}
 function goal(){
  const w=box.offsetWidth,h=box.offsetHeight,W=innerWidth,H=innerHeight
  // To the right of the pointer while there is room, then to the left; it doesn't flip back and forth at the change.
  if(mx+44+w>W-20)side=-1;else if(mx+44+w<W-90)side=1
  // and never over the name it belongs to
  const name=row?.querySelector('strong')?.getBoundingClientRect().right??0
  return [Math.max(20,Math.min(W-w-20,Math.max(name+34,side>0?mx+44:mx-44-w))),Math.max(20,Math.min(H-h-20,my-h*.5))]
 }
 // A line that has a film of itself plays it here, over its picture, once there is something of it to see.
 function roll(own){
  const film=calm.matches||navigator.connection?.saveData?'':own?.dataset.film||'';reel.classList.remove('on')
  if(!film)return reel.pause()
  if(reel.dataset.film!==film){reel.dataset.film=film;reel.replaceChildren(...[['.hevc.mp4','video/mp4; codecs="hvc1"'],['.mp4','video/mp4']].map(([end,type])=>Object.assign(document.createElement('source'),{src:film+end,type})));reel.load()}
  const mine=row;reel.currentTime=0;reel.style.objectPosition=getComputedStyle(own).objectPosition;reel.play().then(()=>{if(row===mine)reel.classList.add('on')},()=>{})
 }
 function show(next){
  if(next===row)return
  row?.classList.remove('peeked');const from=row;row=next
  if(!row){box.classList.remove('on');reel.pause();return}
  row.classList.add('peeked')
  const own=row.querySelector('img'),src=own.currentSrc||own.src;front=1-front
  const s=sheets[front];s.src=own.dataset.full||src;s.style.objectPosition=getComputedStyle(own).objectPosition;s.classList.add('on');sheets[1-front].classList.remove('on')
  line.textContent=row.querySelector('span')?.textContent??'';roll(own)
  // The first one opens out of the small picture on the line; after that it travels.
  if(!from){[x,y]=goal();tilt=0;const r=own.getBoundingClientRect(),w=box.offsetWidth,h=box.offsetHeight
   if(!calm.matches&&r.width>4)box.animate([{translate:`${r.left+r.width/2-w/2}px ${r.top+r.height/2-h/2}px`,scale:r.width/w,opacity:.2},{}],{duration:420,easing:'cubic-bezier(.2,.85,.25,1)'})}
  box.classList.add('on')
 }
 function step(t){
  job=0;const dt=Math.min(.05,(t-last)/1000||.016);last=t
  show(found());if(!row)return
  const[gx,gy]=goal(),k=calm.matches?1:1-Math.exp(-dt*11),vx=(gx-x)*k;x+=vx;y+=(gy-y)*k
  tilt+=((calm.matches?0:Math.max(-5,Math.min(5,vx*.32)))-tilt)*(1-Math.exp(-dt*9))
  box.style.translate=`${x.toFixed(1)}px ${y.toFixed(1)}px`;box.style.rotate=tilt.toFixed(2)+'deg'
  // The picture inside slides a little against the pointer, so it reads as a window and not a card.
  const r=row.getBoundingClientRect(),inx=(mx-r.left)/r.width-.5,iny=(my-r.top)/r.height-.5;sheets[front].style.translate=`${(-inx*3.2).toFixed(2)}% ${(-iny*3).toFixed(2)}%`
  if(Math.abs(gx-x)+Math.abs(gy-y)>.3||Math.abs(tilt)>.03)wake()
 }
 const wake=()=>{if(!job)job=requestAnimationFrame(step)}
 addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;mx=e.clientX;my=e.clientY;if(row||list.contains(e.target))wake()},{passive:true})
 addEventListener('pointerover',e=>{if(e.pointerType==='touch')return;mx=e.clientX;my=e.clientY;if(row||list.contains(e.target))wake()},{passive:true})
 addEventListener('scroll',()=>{if(mx>=0)wake()},{passive:true})
 document.documentElement.addEventListener('pointerleave',()=>{mx=my=-1;wake()})
 for(const m of[roomy])m.addEventListener('change',wake)
 // Someone moving through the list by keyboard sees each picture too, beside its line.
 list.addEventListener('focusin',e=>{const a=e.target.closest('a');if(!a||!roomy.matches||!a.matches(':focus-visible'))return;const r=a.getBoundingClientRect();mx=r.left+r.width*.36;my=r.top+r.height/2;wake()})
 list.addEventListener('focusout',()=>{if(row&&!row.matches(':hover')){mx=my=-1;wake()}})
}
