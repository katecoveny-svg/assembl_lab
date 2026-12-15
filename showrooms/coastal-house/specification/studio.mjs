import {clamp,playhead} from '../../shared/decision.mjs'
import {basePath,coastal} from '../../shared/coastal.mjs'
import {selections,entry,ledger,money,fresh,pack,unpack,selected,choose,isAllowed,isPinned,pin,roomFor,
  schemeNames,stageNames,lightNames,studioPath} from '../../shared/specification.mjs'
import {mountPanels,swatch,icon} from './panels.mjs?v=view1'
import {movement} from './move.mjs'
import {code,suffix,readEye} from './navigation.mjs'
const still=matchMedia('(prefers-reduced-motion: reduce)')

const $=id=>document.getElementById(id)
const main=document.querySelector('main'),canvas=$('view'),frame=$('frame')
const press=(id,b)=>$(id).setAttribute('aria-pressed',String(b))
const set=(id,v)=>$(id).textContent=v
const linkBase=$('enquire').href.split('#')[0]
const query=new URL(location.href)
function decode(hash=location.hash.slice(1)){
  const params=new URLSearchParams(hash)
  const s=unpack(params.get('spec'))
  if(!s)return null
  if(params.has('eye')){
    const eye=readEye(params.get('eye'))
    if(!eye)return null
    s.eye=eye
  }
  return s
}
const initial=decode()
const savedKey='assembl:specification:as1'
const stations=[0,250,528,731,1000]
const viewFor=t=>stations.reduce((a,v,i)=>Math.abs(v-t)<Math.abs(stations[a]-t)?i:a,0)
const syncView=i=>({t:stations[i],pan:0,tilt:0,zoom:100,eye:null})
const url=(s,include=false)=>location.origin+studioPath+'#spec='+pack(s,{hideRates:!include})+suffix(s.eye)
const enquiry=(s,include=false)=>linkBase+'#spec='+pack(s,{hideRates:!include})+suffix(s.eye)
function furniture(s){
  const r=roomFor(s)
  r.pan=clamp(r.pan,-48,48);r.tilt=clamp(r.tilt,-28,28);r.zoom=clamp(r.zoom,80,200)
  return basePath+'#decision='+coastal.pack(r)+'&atelier='+pack(s,{hideRates:true})
}
let state=initial??fresh(),role='client',engine,ready=false,fallback=false,brush=false,pending,controller,toastTimer,hitTimer,drag,stroke
let surface,daub,paintFrame=0,walk,halted=false
let detailCache='',compareKey='',pendingPlay=false,manualClose=false
const past=[],future=[]
function toast(t,ms=3300){
  clearTimeout(toastTimer);set('toast',t);$('toast').hidden=false
  toastTimer=setTimeout(()=>$('toast').hidden=true,ms)
}
function stamp(name){try{performance.mark('assembl-spec-'+name)}catch{}}
function available(s=state){
  const k=s.t>374&&s.t<855?1:0
  const example=fresh()
  const edited=selections.some((_,i)=>selected(s,i)!==selected(example,i,s.side))||s.lamp!==1
  return {k,edited}
}
const source=(k,light,side)=>(side?'b':'a')+'-'+light+'-'+k+'.webp'
function preset(){
  const {k,edited}=available()
  // These ray-traced views use the original Pumice opening only. A saved
  // decision, another scheme and the accessible presets use native room captures.
  const opening=!fallback&&!edited&&!state.side&&!state.t&&!state.light&&!state.eye&&!state.compare&&!state.pan&&!state.tilt&&state.zoom===100
  const poster=opening?'arrival.webp':source(k,state.light,state.side)
  for(const node of $('opening').querySelectorAll('source')){
    if(opening)node.srcset=node.dataset.srcset||node.srcset
    else if(node.hasAttribute('srcset')){
      node.dataset.srcset=node.srcset
      node.removeAttribute('srcset')
    }
  }
  if($('cover').getAttribute('src')!==poster)$('cover').setAttribute('src',poster)
  $('cover').alt=schemeNames[state.side]+' · '+lightNames[state.light]+' · '+(k?'kitchen':'living room')+' · original example'
  if(fallback){
    $('note').hidden=false
    set('note',edited||state.compare?'Preset views only · edits appear in the schedule':'Preset view · select finishes for the schedule')
  }else set('note',opening?'assembling':'Preset view · assembling 3D')
}
function stopBrush(){
  cancelPaint()
  brush=false;pending=undefined;stroke=null
  main.dataset.brush='false'
  walk?.update()
}
function sync(){
  const t=state.t,i=viewFor(t)
  $('time').value=t
  $('time').style.setProperty('--done',t/10+'%')
  $('time').setAttribute('aria-valuetext',(t/10)+'% · '+stageNames[i])
  $('stop').selectedIndex=i;set('stageName',state.eye?'My view':stageNames[i])
  if(state.eye)canvas.dataset.eye=code(state.eye)
  else delete canvas.dataset.eye
  $('enquire').href=enquiry(state)
  if(!ready)preset()
}
const clock=playhead({get:()=>state.t/10,duration:24000,step:.1,set:x=>{
  state={...state,t:Math.round(x*10)}
  sync();engine?.request()
},done:()=>pause(true)})
function playState(){
  const on=clock.playing||pendingPlay
  $('play').innerHTML=icon(on?'pauseShape':'playShape')+'<span>'+(on?'Pause':state.t===1000?'Replay':'Walkthrough')+'</span>'
  $('play').setAttribute('aria-label',on?'Pause walkthrough':'Play walkthrough')
}
function pause(reveal=false){
  const on=clock.playing||pendingPlay
  if(on){clock.pause();halted=true}
  pendingPlay=false
  if(on){engine?.request();playState()}
  if(reveal&&!manualClose)tray(true,false)
}
function play(){
  if(clock.playing||pendingPlay){pause(true);return}
  if(fallback)return
  walk?.stop();halted=false
  if(state.eye||state.compare||brush||state.pan||state.tilt||state.zoom!==100){
    stopBrush();state={...state,eye:null,compare:0,pan:0,tilt:0,zoom:100};refresh()
  }
  clearHash()
  tray(false,false)
  if(ready){clock.play();stamp('play')}else pendingPlay=true
  playState()
}
function tray(open,manual=true){
  $('toggle').setAttribute('aria-expanded',String(open))
  $('material').hidden=!open
  if(manual)manualClose=!open
  if(!open&&brush){stopBrush();samples()}
}
function clearHash(){
  if(location.hash.startsWith('#spec='))try{history.replaceState(history.state,'',location.pathname+location.search)}catch{}
}
function replace(next,remember=false){
  walk?.stop()
  cancelPaint()
  pause()
  pack(next)
  if(remember){
    past.push(state)
    if(past.length>48)past.shift()
    future.length=0
  }
  clearHash()
  state=next
  refresh()
}
function historyStep(from,to){
  if(!from.length)return
  stopBrush();to.push(state);replace(from.pop())
}
function choosePart(i,go){
  const r=selections[i]
  stopBrush();tray(true)
  replace({...state,...go?{...syncView(r.view),tilt:i===1?-24:0}:{},focus:i,compare:0})
  if(go)toast(r.name+' · '+r.id,1550)
}
function tip(){
  $('brushTip').hidden=!brush
  if(!brush)return
  const i=state.focus,r=selections[i]
  const next=r.options[pending].name
  $('brushTip').querySelector('span').textContent=i<4?
    pending===selected(state,i)?'Choose a new finish to brush onto the '+r.name.toLowerCase()+'.':
    'Brush '+next+' onto the '+r.name.toLowerCase()+'. Lift to apply.':
    'Touch '+r.name.toLowerCase()+' to apply '+next
}
function arm(){
  if(fallback)return
  walk?.stop();pause();tray(true)
  if(brush){stopBrush();samples();return}
  brush=true
  pending=selected(state,state.focus)
  state={...state,compare:0}
  clearHash();refresh()
}
function apply(j,message=true){
  const i=state.focus
  if(!isAllowed(state,i,j))return
  const changed=j!==selected(state,i)
  const previous=entry(state,i)
  const next=choose(state,i,j)
  const after=entry(next,i)
  stopBrush();tray(true)
  replace(next,changed)
  if(message){
    const diff=after.subtotal==null||previous.subtotal==null||after.scope!==previous.scope?null:after.subtotal-previous.subtotal
    const suffix=fallback?' · schedule updated':diff==null?' · check scope and rate':diff===0?'':' · NZD '+money(diff,true)+' incl GST'
    const amounts=i===0&&panels.badges()
    const hint=amounts?(panels.isCustomPaint()?' · Your packs ':' · Retail packs ')+amounts[j]+' · Supply only, NZD incl GST':suffix
    toast((state.side?'B':'A')+' · '+after.finish+hint,amounts?3300:2350)
  }
}
function samples(){
  const i=state.focus,r=selections[i],j=selected(state,i)
  $('part').selectedIndex=i;set('targetName',r.name)
  press('pin',isPinned(state,i));press('brush',brush)
  $('pin').setAttribute('aria-label',isPinned(state,i)?'Remove '+r.name+' from shortlist':'Shortlist '+r.name)
  main.dataset.brush=String(brush)
  const amounts=i===0&&panels.badges()
  $('inspect').querySelector('span').textContent=amounts?(panels.isCustomPaint()?'Your prices':'Packs · NZD'):'Inspect & price'
  const items=r.options.map((o,k)=>{
    const p=entry(state,i,state.side,k)
    const suffix=p.cents==null?'':r.unit==='m²'?'/m²':''
    const label=amounts?amounts[k]:money(p.cents)+suffix
    const basis=amounts?(panels.isCustomPaint()?' · Your pack prices':' · Retail pack prices')+' · Supply only, NZD incl GST':''
    return !isAllowed(state,i,k)?'':'<button class="sample'+(brush&&k===pending?' armed':'')+'" role="radio" aria-checked="'+(k===j)+'" data-sample="'+k+'" aria-label="'+o.name+' · '+label+basis+'">'+
      swatch(i,k)+'<span class="copy">'+o.name+'<small>'+label+'</small></span></button>'
  }).filter(Boolean)
  if(items.join('')!==detailCache){
    const current=document.activeElement?.dataset.sample
    $('swatches').innerHTML=detailCache=items.join('')
    $('swatches').style.setProperty('--cols',items.length)
    if(current!=null)$('swatches').querySelector('[data-sample="'+current+'"]')?.focus({preventScroll:true})
  }
  tip()
}
function refresh(){
  walk?.update()
  $('role').querySelector('span').textContent=role==='client'?'Client':'Architect'
  $('undo').disabled=!past.length;$('redo').disabled=!future.length
  press('schemeA',!state.side);press('schemeB',!!state.side);press('compare',!!state.compare)
  $('light').selectedIndex=state.light;set('lightName',lightNames[state.light])
  const budget=ledger(state)
  set('delta',money(budget.delta,true))
  set('scope','B − A · '+budget.count+'/'+selections.length+' · NZD incl GST')
  $('cost').setAttribute('aria-label','Schedule and budget. Scheme B less A, NZD '+money(budget.delta,true)+' including GST, '+budget.count+' comparable items')
  set('favs',budget.shortlist.length)
  samples();sync();playState()
  engine?.request()
  pair()
}
function dragSplit(){
  $('pair').style.setProperty('--x',state.split+'%')
  $('divider').value=state.split
  $('divider').setAttribute('aria-valuetext',state.split+'% A · '+(100-state.split)+'% B')
}
async function stills(){
  const {k}=available()
  return Promise.all([0,1].map(async b=>{
    const img=new Image()
    img.src=source(k,state.light,b);await img.decode()
    return img
  }))
}
function copySurface(dst,src){
  dst.width=src.width;dst.height=src.height
  dst.getContext('2d').drawImage(src,0,0)
  dst.style.objectFit=ready?'fill':'cover'
}
async function pair(){
  dragSplit()
  const visible=!!state.compare&&(ready||fallback)
  const w=frame.clientWidth,h=frame.clientHeight
  const key=visible?JSON.stringify([ready,w,h,state.t,state.eye,state.pan,state.tilt,state.zoom,state.light,state.lamp,
      selections.map((_,i)=>[selected(state,i,0),selected(state,i,1)])]):''
  if(visible&&key===compareKey)return
  compareKey=key
  controller?.abort()
  $('pair').hidden=true
  canvas.tabIndex=visible?-1:0
  if(!visible){
    $('pair').dataset.matched='false'
    if(ready)$('note').hidden=true
    return
  }
  const signal=(controller=new AbortController()).signal
  if(ready){
    set('note','Matching the two views…');$('note').hidden=false
  }
  try{
    const poses=[0,1].map(k=>roomFor(state,k))
    const surfaces=ready?await engine.matched(poses,signal,w/h,Math.min(1650,Math.max(w,h)*(w<640?1.28:1))):await stills()
    if(signal.aborted)return
    copySurface($('left'),surfaces[0]);copySurface($('right'),surfaces[1])
    $('pair').hidden=false
    $('pair').dataset.matched=ready?'true':'preset'
    if(ready)$('note').hidden=true
    stamp(ready?'matched':'presets')
  }catch(e){
    if(signal.aborted)return
    compareKey=''
    state={...state,compare:0}
    refresh();toast('Comparison unavailable. Try again when the room has loaded.')
  }
}
function terminal(){
  ready=false;fallback=true;pendingPlay=false
  walk?.update()
  engine?.close();engine=null
  main.dataset.ready='false';main.dataset.mode='presets'
  stopBrush();pause()
  $('play').disabled=true;$('brush').disabled=true;$('reframe').disabled=true
  $('time').disabled=true;$('play').title='Walkthrough needs browser 3D'
  for(const item of $('stop').options)item.disabled=![0,2].includes(item.index)
  refresh();stamp('presets')
}
async function start(){
  if(query.searchParams.get('view')==='stills'||navigator.connection?.saveData)return terminal()
  try{
    if(!canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'}))return terminal()
    const [{createRoom},{installation}]=await Promise.all([import('../render.mjs?v=travel1'),import('./installation.mjs?v=travel1')])
    surface=installation()
    engine=await createRoom({canvas,atelier:surface,opening:'studio',get:()=>({...roomFor(state),
      moving:clock.playing||!!drag?.moved||!!walk?.moving,
      ambient:ready&&!still.matches&&!state.compare&&!brush&&!halted&&!$('sheet').open}),
      onError:terminal,onFrame:(_,m)=>{
        if(fallback)return
        if(!ready){
          ready=true;main.dataset.ready='true';main.dataset.mode='room';$('note').hidden=true
          walk?.update()
          stamp('first-draw')
          if(pendingPlay){pendingPlay=false;play()}
          if(state.compare)pair()
        }
        canvas.dataset.tick=String(state.t)
        canvas.dataset.choice=selections.map((_,i)=>selected(state,i)).join('')
        canvas.dataset.draws=m.draws
      }})
    walk=movement({canvas,reduced:still.matches,
      enabled:()=>ready&&!brush&&!state.compare&&!$('sheet').open,
      pose:()=>state.eye||surface.pose(),
      point:(x,y)=>{engine.pick(x,y);return surface.footing()},
      start:()=>{pause();clearHash()},
      change:eye=>{state={...state,eye};engine.request()},
      finish:()=>{sync();engine?.request()},
      tap:paint,home:()=>$('reframe').click()
    })
    await engine.prepare([roomFor(state)],undefined,true).then(()=>{
      if(fallback)return
      main.dataset.finishes='ready';stamp('maps')
    }).catch(()=>{
      if(!fallback){main.dataset.finishes='limited';toast('Some textures are unavailable. Check physical samples before choosing.',6500)}
    }).finally(()=>engine?.present())
  }catch{terminal()}
}
// A tap explores the model. With a loaded brush it changes only the target
// under the ray. A drag from a material sample has the same physical bounds.
function paint(x,y,drop=null){
  if(!ready||state.compare)return
  const i=engine.pick(x,y)
  if(i<0||((brush||drop!=null)&&i!==state.focus)){
    toast(brush||drop!=null?'Touch '+selections[state.focus].name.toLowerCase()+' or choose Apply.':'Choose a wall, floor, kitchen finish or furnishing.',2200)
    return
  }
  const v=drop??(brush?pending:selected(state,i))
  const hit=$('hit'),r=frame.getBoundingClientRect()
  clearTimeout(hitTimer)
  hit.hidden=false
  hit.style.cssText='left:'+(x-r.left)+'px;top:'+(y-r.top)+'px;--hit:'+selections[i].options[v].colour
  hitTimer=setTimeout(()=>hit.hidden=true,570)
  if(brush||drop!=null){apply(v);stamp('painted')}
  else{choosePart(i,false);toast(selections[i].name+' · '+selections[i].options[v].name,1450)}
}
function cancelPaint(){
  if(!daub)return
  daub=null
  cancelAnimationFrame(paintFrame);paintFrame=0
  delete canvas.dataset.paint
  surface?.dry()
}
function layPaint(){
  paintFrame=0
  if(!daub||!ready)return
  const {i,j,x,y,size}=daub
  if(engine.pick(x,y)!==i)return
  const count=surface.swipe(i,j,size/Math.max(1,canvas.clientHeight))
  if(count)canvas.dataset.paint=count
}
canvas.addEventListener('pointerdown',e=>{
  if(daub&&daub.id!==e.pointerId){cancelPaint();return}
  if(e.button||!e.isPrimary||drag||!ready||stroke)return
  if(brush&&state.focus<4){
    const i=state.focus,j=pending
    if(engine.pick(e.clientX,e.clientY)!==i){
      toast('Start on the '+selections[i].name.toLowerCase()+'.',1500)
      return
    }
    if(j===selected(state,i)){toast('Choose a new finish first.',1500);return}
    const size=Math.min(canvas.clientWidth*.22,e.pointerType==='touch'?98:128)
    daub={id:e.pointerId,i,j,x:e.clientX,y:e.clientY,size}
    canvas.setPointerCapture(e.pointerId)
    layPaint()
    return
  }
  pause(true);drag={id:e.pointerId,x:e.clientX,y:e.clientY,pan:state.pan,tilt:state.tilt}
  canvas.setPointerCapture(e.pointerId)
})
canvas.addEventListener('pointermove',e=>{
  if(daub?.id===e.pointerId){
    daub.x=e.clientX;daub.y=e.clientY
    if(!paintFrame)paintFrame=requestAnimationFrame(layPaint)
    return
  }
  if(!drag||e.pointerId!==drag.id)return
  const x=e.clientX-drag.x,y=e.clientY-drag.y
  if(!drag.moved&&Math.hypot(x,y)<6)return
  drag.moved=true
  clearHash()
  state={...state,pan:clamp(Math.round(drag.pan-x*.28),-70,70),tilt:clamp(Math.round(drag.tilt+y*.19),-35,35)}
  engine?.request()
})
canvas.addEventListener('pointerup',e=>{
  if(e.pointerId===daub?.id){
    const {i,j}=daub
    const finish=brush&&state.focus===i&&pending===j&&document.elementFromPoint(e.clientX,e.clientY)===canvas
    cancelPaint()
    if(finish&&engine.pick(e.clientX,e.clientY)===i)paint(e.clientX,e.clientY,j)
    else toast('Stroke cancelled · Lift on the '+selections[i].name.toLowerCase()+' to apply.',2200)
    return
  }
  if(e.pointerId!==drag?.id)return
  const click=!drag.moved;drag=null
  if(click)paint(e.clientX,e.clientY)
  else{sync();engine?.request()}
})
for(const ev of ['lostpointercapture','pointercancel'])canvas.addEventListener(ev,e=>{if(e.pointerId===daub?.id)cancelPaint()})
addEventListener('blur',cancelPaint)
addEventListener('resize',cancelPaint)
canvas.addEventListener('lostpointercapture',()=>{if(drag){drag=null;sync();engine?.request()}})
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();terminal()})
canvas.addEventListener('wheel',e=>{
  if(!ready||e.ctrlKey)return
  e.preventDefault();replace({...state,zoom:clamp(state.zoom-5*Math.sign(e.deltaY),70,180)})
},{passive:false})
canvas.onkeydown=e=>{
  if(!ready)return
  const {pan,tilt,zoom}=state
  const hot={ArrowUp:{tilt:Math.min(tilt+3,35)},ArrowDown:{tilt:Math.max(tilt-3,-35)},
    ArrowLeft:{pan:Math.max(-70,pan-4)},ArrowRight:{pan:Math.min(70,pan+4)},'+':{zoom:Math.min(180,zoom+5)},
    '-':{zoom:Math.max(70,zoom-5)},Home:{pan:0,tilt:0,zoom:100}}
  if(Object.hasOwn(hot,e.key)){e.preventDefault();replace({...state,...hot[e.key]})}
}
const sampleBar=$('swatches')
sampleBar.role='radiogroup'
sampleBar.addEventListener('pointerdown',e=>{
  const b=e.target.closest('[data-sample]')
  if(!b||!ready||e.button||!e.isPrimary||stroke||daub||state.compare)return
  stroke={id:e.pointerId,j:Number(b.dataset.sample),x:e.clientX,y:e.clientY}
  b.setPointerCapture(e.pointerId)
})
sampleBar.addEventListener('pointermove',e=>{
  if(stroke?.id!==e.pointerId||Math.hypot(stroke.x-e.clientX,stroke.y-e.clientY)<10)return
  stroke.moved=true
  const r=frame.getBoundingClientRect(),hit=$('hit')
  clearTimeout(hitTimer)
  hit.hidden=false
  hit.style.cssText='left:'+(e.clientX-r.left)+'px;top:'+(e.clientY-r.top)+'px;--hit:'+selections[state.focus].options[stroke.j].colour
})
let ignoreClick=0
sampleBar.addEventListener('pointerup',e=>{
  if(e.pointerId!==stroke?.id)return
  if(stroke.moved){
    ignoreClick=performance.now()+150
    $('hit').hidden=true
    if(document.elementFromPoint(e.clientX,e.clientY)===canvas)paint(e.clientX,e.clientY,stroke.j)
  }
  stroke=null
})
sampleBar.addEventListener('lostpointercapture',()=>{if(stroke){stroke=null;$('hit').hidden=true}})
sampleBar.onclick=e=>{
  const b=e.target.closest('[data-sample]')
  if(!b||e.detail&&ignoreClick>performance.now())return
  pause(true)
  const j=Number(b.dataset.sample)
  if(brush){pending=j;samples()}else apply(j)
}
sampleBar.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
  e.preventDefault()
  const a=[...sampleBar.children],k=a.indexOf(document.activeElement)
  const i=(k+(e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1)+a.length)%a.length
  a[i].focus();a[i].click()
}
$('part').innerHTML=selections.map((r,i)=>'<option value="'+i+'">'+r.name+' · '+r.id+'</option>').join('')
$('part').onchange=()=>choosePart($('part').selectedIndex,true)
$('stop').innerHTML=stageNames.map(s=>'<option>'+s+'</option>').join('')
$('stop').onchange=()=>replace({...state,...syncView($('stop').selectedIndex)})
$('time').oninput=e=>replace({...state,eye:null,t:Number(e.target.value)})
$('divider').oninput=e=>{clearHash();state={...state,split:Number(e.target.value)};sync();dragSplit()}
$('light').onchange=()=>replace({...state,light:$('light').selectedIndex})
$('toggle').onclick=()=>tray($('material').hidden)
$('play').onclick=play
$('reframe').onclick=()=>replace({...state,eye:null,pan:0,tilt:0,zoom:100})
$('brush').onclick=arm
$('apply').onclick=()=>apply(pending)
$('undo').onclick=()=>historyStep(past,future)
$('redo').onclick=()=>historyStep(future,past)
$('pin').onclick=()=>{
  replace(pin(state,state.focus),true)
  toast((isPinned(state,state.focus)?'Shortlisted · ':'Removed · ')+entry(state,state.focus).finish)
}
for(const [k,id] of ['schemeA','schemeB'].entries())$(id).onclick=()=>{
  if(state.compare&&!manualClose)tray(true,false)
  stopBrush();replace({...state,side:k,compare:0})
}
$('compare').onclick=()=>{
  stopBrush()
  const entering=!state.compare
  replace({...state,compare:+entering})
  if(entering){tray(false,false);toast('Drag the divider to compare A and B.',2200)}
  else if(!manualClose)tray(true,false)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelPaint();pause(true)}})
addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return
  if(e.key==='Escape'){
    if(brush)arm()
    else if(state.compare)$('compare').click()
    else if(clock.playing||pendingPlay)pause(true)
    else tray(!$('material').hidden?false:true)
  }
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}
})
addEventListener('hashchange',()=>{
  const s=decode()
  // Opening another saved view in the same tab must leave its fragment
  // intact across refresh, just as a link opened in a fresh tab does.
  if(s){
    walk?.stop()
    pause();stopBrush();past.length=future.length=0
    state=s;role='client';panels.forget()
    if($('sheet').open)$('sheet').close()
    refresh()
  }
  else if(location.hash)toast('Invalid or incomplete link. The current room was kept.')
})
new ResizeObserver(()=>{main.style.setProperty('--tray-height',$('tray').offsetHeight+'px')}).observe($('tray'))
new ResizeObserver(()=>pair()).observe(frame)
const panels=mountPanels({get:()=>state,change:(s,record=true)=>{stopBrush();replace(s,record)},getRole:()=>role,setRole:r=>{role=r;panels.forget();refresh()},
  getEngine:()=>ready?engine:null,decode,url,enquiry,furniture,choosePart,toast,pause,savedKey,samples})
for(const [id,fn] of Object.entries({role:'role',project:'project',save:'save',cost:'budget',schedule:'budget',inspect:'details'})){
  $(id).onclick=()=>{walk?.stop();cancelPaint();pause();panels[fn]()}
}
$('enquire').onclick=e=>{
  if(Object.keys(state.rates).length||clock.playing||pendingPlay){
    e.preventDefault();pause();panels.save(true)
  }
}
if(matchMedia('(max-height:480px) and (orientation:landscape)').matches||state.compare)tray(false,false)
refresh();stamp('controls')
document.body.dataset.controls='ready'
if(query.searchParams.get('panel')==='brief')panels.writing()
if(!initial&&location.hash)toast('This link is incomplete. Showing the example room.')
else if(initial)toast('Saved view · '+schemeNames[state.side]+' · '+lightNames[state.light],2200)
requestAnimationFrame(()=>setTimeout(start,0))
