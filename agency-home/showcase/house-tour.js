// One WebGL world shared with the Lab. This frame owns its render loop only
// while the opening is visible. No text, prices or lead data cross the frame.
const $=id=>document.getElementById(id)
const standalone=parent===window
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const low=innerWidth<740||matchMedia('(pointer:coarse)').matches||navigator.hardwareConcurrency<=4
const send=(type,payload={})=>{if(!standalone)parent.postMessage({type:'assembl-room-'+type,...payload},location.origin)}
const canvas=$('view'),buttons=[...document.querySelectorAll('[data-place]')]
const products={
 lounge:{name:'Coral 800',brand:'David Trubridge',spec:'Coral pendant · 800 mm · bamboo',url:'https://davidtrubridge.com/products/coral',verb:['Light on','Light off']},
 kitchen:{name:'Series 9 oven',brand:'Fisher & Paykel',spec:'Series 9 · 60 cm · OB60SDPTDX2',url:'https://www.fisherpaykel.com/nz/cooking/ovens/contemporary-ovens/60cm-series-9-contemporary-pyrolytic-oven-16-function-ob60sdptdx2-84934.html',verb:['Open door','Close door']}
}
const active={lounge:true,kitchen:false}
const shortlist=new Set()
try{
 const cache=JSON.parse(sessionStorage.getItem('assembl.pavilion')||'[]')
 for(const k of Object.keys(products))if(cache.includes(k))shortlist.add(k)
}catch{}
const pressed=(b,on)=>b.setAttribute('aria-pressed',String(on))
let model,raf=0,last=0,t=0,place='pool',focus=standalone,visible=true,dusk=false,started=false,move=null
// Limit frames in flight. On slow devices let input and the tour take
// priority over continuous idle redraws. A still view retains its resolution.
let gl,fence,wake=0,slowCount=0,slow=false
let pending={t:0,light:0,focus,visible:true},broken=false
function frame(){
 if(!model||document.hidden||!visible||raf||broken)return
 clearTimeout(wake)
 raf=requestAnimationFrame(draw)
}
function feedback(){
 const {walk}=model
 const label=walk.touring?'Pause walk':walk.paused?'Resume':walk.progress>.5?'Walk out':walk.progress>.005?'Walk on':'Walk inside'
 if($('tour').textContent!==label)$('tour').textContent=label
 const tick=Math.round(walk.progress*1000)
 if($('progress').valueAsNumber!==tick&&document.activeElement!==$('progress'))$('progress').value=tick
}
function fail(e){
 broken=true;console.warn('Pavilion could not start',e)
 send('error')
 if(standalone)$('note').textContent='3D unavailable. Try a browser with WebGL enabled.'
}
function draw(ms){
 raf=0
 if(!visible||document.hidden||broken)return
 if(last&&!reduced&&ms-last<(focus?low?29:15:40)){frame();return}
 if(fence){
  const status=gl.clientWaitSync(fence,0,0)
  if(status===gl.TIMEOUT_EXPIRED){frame();return}
  gl.deleteSync(fence);fence=null
 }
 const elapsed=last?ms-last:0
 if(!slow&&elapsed>0)slowCount=Math.max(0,slowCount+(elapsed>140?1:-.65))
 if(slowCount>=3)slow=true
 const dt=Math.min(.16,elapsed/1000)
 t+=dt;last=ms
 try{
  model.render(t,dt)
  if(!reduced&&gl&&!gl.isContextLost()){
   fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
   gl.flush()
  }
  if(focus)feedback()
  if(!started){
   started=true
   send('pose',{t:0,eye:''})
  }
 }catch(e){fail(e);return}
 if(!reduced){
  if(slow&&!model.walk.touring&&!model.transitioning)wake=setTimeout(frame,1100)
  else frame()
 }
}
function time(on){
 if(dusk!==on){dusk=on;model.dusk()}
 pressed($('time'),on);$('time').textContent=on?'Daylight':'Dusk'
 frame()
}
function details(){
 const product=products[place]
 $('route').hidden=!!product||place==='flower'
 $('detail').hidden=!product
 $('plan').hidden=place!=='pool'
 $('saved').hidden=!shortlist.size
 $('saved').textContent='Selections ('+shortlist.size+')'
 if(product){
  $('source').textContent=product.name+' ↗'
  $('source').href=product.url
  $('source').title=product.brand+' · '+product.spec
  $('action').textContent=product.verb[+active[place]]
  pressed($('action'),active[place])
  const kept=shortlist.has(place)
  $('save').textContent=kept?'Saved ✓':'Save'
  pressed($('save'),kept)
 }
 $('note').textContent=product?product.brand+' · 3D study':
  place==='flower'?'Hibiscus · Drag to turn around the bloom':matchMedia('(pointer:coarse)').matches?'Left side ↕ Walk · Right side ↔ Look':'Drag to look around · Tap the water'
 for(const b of buttons)pressed(b,b.dataset.place===place)
}
function placeAt(key){
 place=key
 if(key==='pool')model.reset()
 else model.inspect(key)
 details();frame()
}
function receive(m){
 pending=m
 if(!model)return
 visible=m.visible
 if(!visible)last=0
 const changed=focus!==m.focus
 focus=m.focus
 // Enter the walk on an explicit invitation. Leave reduced-motion visitors
 // at the controls and respect a user pausing to look around.
 if(changed&&focus&&visible&&m.motion&&!reduced&&place==='pool'&&!model.walk.touring)model.travel()
 $('toolbar').hidden=!focus
 if(changed&&!focus){
  if($('schedule').open)$('schedule').close()
  placeAt('pool')
 }
 if(!focus&&Number.isInteger(m.t)&&m.t>=0&&m.t<=1000)model.walk.step(m.t/1000)
 time(Boolean(m.light));frame()
}
window.addEventListener('message',e=>{
 if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='assembl-room-view')return
 receive(e.data)
})
function saveList(){
 if(shortlist.has(place))shortlist.delete(place)
 else shortlist.add(place)
 try{sessionStorage.setItem('assembl.pavilion',JSON.stringify([...shortlist]))}catch{}
 details()
}
$('saved').onclick=()=>{
 $('brief').value=['Bay of Islands House · NZ product selections','',
  ...[...shortlist].flatMap(k=>[products[k].brand+' · '+products[k].spec,products[k].url,'']),
  'Please confirm current finishes, installation requirements, lead time and price. The pavilion uses illustrative 3D models.'].join('\n')
 $('copy').textContent='Copy list';$('schedule').showModal()
}
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText($('brief').value);$('copy').textContent='Copied'}
 catch{$('brief').focus();$('brief').select();$('copy').textContent='Choose Copy'}
}
$('done').onclick=()=>$('schedule').close()
$('save').onclick=saveList
$('action').onclick=()=>{
 active[place]=!active[place]
 if(place==='kitchen')model.setOven(active.kitchen)
 else model.pendant(active.lounge)
 details();frame()
}
$('time').onclick=()=>{time(!dusk);send('time',{evening:dusk})}
for(const b of buttons)b.onclick=()=>placeAt(b.dataset.place)
$('tour').onclick=()=>{model.travel();feedback();frame()}
$('turn').onclick=()=>{model.walk.reverse();frame()}
$('progress').oninput=e=>{model.walk.step(+e.target.value/1000);frame()}
canvas.onpointerdown=e=>{
 if(!focus||!e.isPrimary)return
 canvas.setPointerCapture(e.pointerId)
 move={x:e.clientX,y:e.clientY,d:0,id:e.pointerId,stride:place==="pool"&&e.pointerType==="touch"&&e.clientX<innerWidth*.39}
}
canvas.onpointermove=e=>{
 if(move?.id!==e.pointerId)return
 const dx=e.clientX-move.x,dy=e.clientY-move.y
 move.d+=Math.abs(dx)+Math.abs(dy)
 if(move.d>=7&&model.walk.touring)model.walk.stop()
 move.x=e.clientX;move.y=e.clientY
 if(move.stride)model.walk.stride(-dy/innerHeight)
 else model.move(dx/innerWidth,dy/innerHeight)
 frame()
}
canvas.onpointerup=e=>{
 if(move?.id!==e.pointerId)return
 if(move.d<7&&place==='pool')model.tap(e.clientX/innerWidth,e.clientY/innerHeight)
 move=null;frame()
}
canvas.onlostpointercapture=()=>{move=null}
canvas.onwheel=e=>{
 if(focus){e.preventDefault();model.zoom(Math.exp(Math.sign(e.deltaY)*.078));frame()}
}
window.addEventListener('keydown',e=>{
 if(!focus||$('schedule').open||!model)return
 if(e.key==='Escape'){send('exit');return}
 if(e.target.tagName==='INPUT')return
 if(place==='pool'&&model.walk.walk(e.key)){e.preventDefault();frame()}
 else if(e.key==='Home')placeAt('pool')
 else if(e.key==='+'||e.key==='-'){model.zoom(e.key==='+'?.9:1.11);frame()}
 else if(e.key.startsWith('Arrow')){
  model.move(({ArrowLeft:.08,ArrowRight:-.08})[e.key]||0,({ArrowUp:.08,ArrowDown:-.08})[e.key]||0)
  e.preventDefault();frame()
 }
})
function resize(){if(model){model.resize(innerWidth,innerHeight);frame()}}
addEventListener('resize',resize)
document.addEventListener('visibilitychange',()=>{last=0;frame()})
canvas.addEventListener('webglcontextlost',()=>fail('WebGL lost'))
window.addEventListener('pagehide',e=>{if(!e.persisted){cancelAnimationFrame(raf);clearTimeout(wake);if(fence)gl.deleteSync(fence);model?.dispose()}})
async function start(){
 send('loading',{stage:'scene'})
 const {createSummer}=await import('./world/summer-pool.js?v=bay5')
 send('loading',{stage:'materials'})
 model=await createSummer({canvas,low,reduced})
 gl=canvas.getContext('webgl2')
 send('loading',{stage:'draw'})
 resize();details();receive(pending)
}
start().catch(fail)
