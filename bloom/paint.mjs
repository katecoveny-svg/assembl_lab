import {tools,encode,decode} from './meadow.mjs?v=bed1'
let blossom,bee,tui,fantail,fish
const $=id=>document.getElementById(id),surface=()=>document.createElement('canvas')
const opening=decode(location.hash.slice(1))
const query=new URLSearchParams(location.search)
const editBed=opening?!!opening.bed:!query.has('render')&&query.get('mode')!=='light'&&(query.get('bed')==='1'||[null,'paint','plan','birds'].includes(query.get('view')))
let state=opening||{...(editBed?{bed:true}:{}),seed:editBed?2718281:742,marks:[],empty:false,hour:0},undo=[],redo=[]
const garden=$('garden'),context=el=>el.getContext('2d')
let view=$('view')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const hourNames=['Daylight','Sunset','Moonlight']
let model,W,H,d,gl,brush=0,clock=0,previous,paused=reduce.matches,film,replaying=false,dirty=true
let pointer=null,px=-500,py=-500,noticeID,lastFrame=0,pending=false
let study
const coarse=matchMedia('(pointer:coarse)')
const text=(id,s)=>$(id).textContent=s
function notice(s){
 text('tip',s);clearTimeout(noticeID);noticeID=setTimeout(()=>text('tip',''),4100)
}
// Scale only supersampling, never below one device pixel per CSS pixel
// unless the existing two megapixel ceiling already requires it.
let ceiling=2,windowStart=0,frames=0,slowWindows=0,manual=false
function trackCost(t){
 if(!windowStart||paused||film||(!opening&&replaying)||document.body.classList.contains('hushed')){
   frames=0;windowStart=t;slowWindows=0;return
 }
 frames++
 const elapsed=t-windowStart
 if(elapsed<2200)return
 const fps=1000*frames/elapsed,target=coarse.matches?30:55
 // Two sustained low-rate samples trigger the same full-quality still
 // mode as Pause motion. Every edit remains live. A manual restart wins.
 slowWindows=fps<12?slowWindows+1:0
 if(slowWindows>=2&&!manual){
   paused=true;motion()
   notice('Motion paused for smoother painting · resume in garden options')
 }else if(fps<target*.88&&d>1){ceiling=Math.max(1,d*.8);resize()}
 else if(fps>(coarse.matches?29:target*1.07)&&d<devicePixelRatio&&ceiling<2){ceiling=Math.min(2,ceiling+.12);resize()}
 windowStart=t;frames=0
}
function resize(){
 W=Math.max(1,garden.clientWidth);H=Math.max(1,garden.clientHeight)
 d=Math.min(devicePixelRatio||1,ceiling,Math.sqrt(2000000/(W*H)))
 gl.resize(W,H,d)
 // Rendering a new viewport does not change the saved planting model.
 if(!model)refresh()
 else {dirty=true;queue()}
}
function refresh(){
 model=gl.fill(state,replaying?replaying-6:null)
 dirty=true;pending=false;queue()
 $('time').querySelector('span').textContent=hourNames[state.hour]
 $('time').setAttribute('aria-label',hourNames[state.hour]+' · change light')
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length
}
function render(now){
 const dt=previous==null?0:Math.max(0,Math.min(.1,(now-previous)/1000))
 previous=Math.max(previous??now,now)
 if(!paused||film||replaying)clock+=dt
 if(pending)refresh()
 gl.draw(clock,document.body.classList.contains('hushed'))
 if(film)compose(film.canvas)
 study?.frame();dirty=false
 if(replaying&&clock>=replaying)replaying=false
 if(film&&clock>=film.end){finishFilm();refresh()}
}
// No background painter while the visitor is walking or planning.
// A paused brush, resize or undo queues one frame and then sleeps again.
let frame=null
function queue(){
 if(frame===null&&gl&&!$('editor').hidden&&!document.hidden&&(!paused||dirty||film||replaying))
   frame=requestAnimationFrame(loop)
}
export function closePaint(){
 if(frame!==null)cancelAnimationFrame(frame)
 frame=null;previous=null;windowStart=0
 if(pointer!==null){pointer=null;drag=null;settle()}
 if(editBed)dirty=true
 $('ring').hidden=true
}
function loop(t){
 frame=null
 if(!gl||$('editor').hidden||document.hidden||(paused&&!dirty&&!film&&!replaying))return
 const gap=film||coarse.matches?30:15
 if(dirty&&!pending||t-lastFrame>=gap){
   lastFrame=t;render(t);trackCost(t)
 }
 queue()
}
function timed(){
 replaying=clock+6
 refresh()
}
function watch(){
 document.getElementById("ring").hidden=true
 $('menu').close()
 document.body.classList.add('hushed');$('exit').hidden=false
 // Explicit playback runs once even when ordinary motion is paused.
 timed()
}
function exit(){
 document.body.classList.remove('hushed');$('exit').hidden=true
 replaying=false;finishFilm();refresh()
}
$('exit').onclick=exit
$('show').onclick=$('watch').onclick=watch
function memory(){
 undo.push(encode(state));if(undo.length>60)undo.shift()
 redo=[];replaying=false
}
function settle(){
 if(location.hash||state.marks.length||state.empty||state.hour!==0||state.seed!==742)history.replaceState(null,'','#'+encode(state))
}
function back(stack,target){
 if(!stack.length||film)return
 pointer=null;replaying=false;target.push(encode(state));state=decode(stack.pop());refresh();settle()
}
$('undo').onclick=()=>back(undo,redo)
$('redo').onclick=()=>back(redo,undo)
$('time').onclick=()=>{
 memory();state.hour=(state.hour+1)%3;refresh();settle();notice(hourNames[state.hour])
}
function startOver(empty){
 memory();state={...(state.bed?{bed:true}:{}),hour:state.hour,seed:empty?state.seed:(state.bed?2000000:0)+Math.ceil(Math.random()*999999),marks:[],empty}
 if(!empty&&!paused)timed();else refresh()
 settle();$('menu').close()
 notice(empty?'Your meadow is ready to paint':'A new wildflower mix')
}
$('shuffle').onclick=()=>startOver(false)
$('clear').onclick=()=>startOver(true)
$('more').onclick=()=>$('menu').showModal()
$('size').oninput=()=>{text('sizeVal',$('size').value);$('diameter').value=$('size').value}
function motion(){
 text('motion',paused?'Resume motion':'Pause motion')
 if(paused&&gl){replaying=false;for(const m of state.marks)delete m.born;refresh()}
 previous=null;queue()
}
$('motion').onclick=()=>{manual=true;paused=!paused;motion();$('menu').close()}
reduce.addEventListener('change',()=>{paused=reduce.matches;motion()})
const labels=['Wild mix','Daisy','Hebe','Poppy','Harakeke','Lupin','Fern','Grasses','Pond','Erase','Bees','Pīwakawaka','Tūī','Fish','Chatham']
const help=['Drag to paint a border','Mountain daisy · creamy white petals','Hebe · lilac flowering spikes','Garden poppy · warm coral petals','Harakeke · scarlet flower stalks','Garden lupin · pink and violet spires','Fern · unfurl a koru','Grasses · add soft golden seed heads','Drag to shape water and invite fish','Brush away plants, ponds and wildlife','Tap to add a bee','Tap to invite a pīwakawaka','Tap to invite a tūī','Tap to add a fish and water','Chatham Island forget-me-not']
function swatch(c,k){
 c.translate(48,48)
 if(k==='mix'){
   for(const [j,x,y] of [['hebe',-21,-7],['poppy',14,-7],['daisy',-5,19]]){
     c.save();c.translate(x,y);c.scale(.62,.62);blossom(c,j,37);c.restore()
   }
 }else if(k==='pond'){
   c.scale(.96,.79)
   for(let i=0;i<3;i++){
     c.beginPath();c.ellipse(0,i*5-6,40-i*9,35-i*8,-.2,0,Math.PI*2);c.fillStyle=['#88c0ae','#5da192','#266975'][i];c.fill()
   }
   c.strokeStyle='#fbedd8';c.lineWidth=2
   for(let x of [-5,13]){c.beginPath();c.ellipse(x,-5+x,16,6,-.2,0,5);c.stroke()}
 }else if(k==='erase'){
   c.rotate(-.7);c.fillStyle='#df9c92';c.fillRect(-32,-17,64,34);c.fillStyle='#fcdfb2';c.fillRect(-32,-17,29,34)
   c.strokeStyle='#b89774';c.lineWidth=2;c.strokeRect(-32,-17,64,34)
 }else if(['tui','fantail','bee','fish'].includes(k)){
   const s=k==='bee'?2.1:.78;c.scale(s,s);({tui,fantail,bee,fish})[k](c,.03,3)
 }else blossom(c,k,18)
}
function select(i){
 brush=i
 if(orbit)navigate(false)
 for(const b of $('brushes').children)b.setAttribute('aria-pressed',String(+b.value===i))
 notice(help[i])
}
function brushes(){
 for(const i of (editBed?[0,1,4,6,2,7,14,3,5,8,9,10,11,12,13]:[0,1,8,10,11,14,4,2,3,5,6,7,12,13,9])){
   const b=document.createElement('button'),icon=surface()
   b.value=i;icon.width=icon.height=96
   if(editBed){
     b.dataset.kind=tools[i]
     const dot=document.createElement('i')
     dot.style.background=['#bfaed1','#fffef5','#b695c2','#e68667','#b74c3b','#b081a6','#8ea978','#d5c392','#629794','transparent','#f3b754','#b4997a','#579394','#e58b46','#9bbbea'][i]
     b.append(dot,labels[i])
   }else{
     if(!gl.icon?.(context(icon),tools[i]))swatch(context(icon),tools[i])
     b.append(icon,labels[i])
   }
   b.title=help[i]
   if(i===11)b.style.flexBasis='79px'
   b.onclick=()=>{select(i);b.scrollIntoView({inline:'nearest',block:'nearest',behavior:reduce.matches?'instant':'smooth'})}
   $('brushes').append(b)
 }
 select(0)
}
$('brushes').addEventListener('wheel',e=>{
 const row=$('brushes')
 if(row.scrollWidth>row.clientWidth&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();row.scrollLeft+=e.deltaY}
},{passive:false})
let orbit=false,drag=null
function update(){dirty=true;queue()}
function navigate(value){
 orbit=value
 $('turn').setAttribute('aria-pressed',String(orbit))
 $('turn').textContent=orbit?'Paint':'Rotate'
 garden.style.cursor=orbit?'grab':'crosshair'
 $('ring').hidden=true
 notice(orbit?'Drag to rotate · Select Paint to keep planting':'Drag to plant')
}
$('turn').onclick=()=>navigate(!orbit)
$('closer').onclick=()=>{gl.zoom(1.27);update()}
$('wider').onclick=()=>{gl.zoom(.79);update()}
$('resetBed').onclick=()=>{gl.reset();update();navigate(false)}
$('diameter').oninput=e=>{$('size').value=e.target.value;$('size').oninput()}
garden.addEventListener('wheel',e=>{
 if(!gl?.zoom)return
 e.preventDefault()
 gl.zoom(Math.exp(-e.deltaY*.001));update()
},{passive:false})
let lastX=0,lastY=0,hitAudio=0
function mark(x,y,first){
 if(!gl||film)return
 const single=brush>=10&&brush<=13
 // Do not run a pending terrain rebuild from a touchmove on a tap-only brush.
 if(single&&!first)return
 const size=+$('size').value
 if(state.bed&&model.planted.length>=950&&!single&&brush!==8&&brush!==9){notice('Planting limit reached · erase part of a bed to make room');return}
 if(state.marks.length>=500){notice('Garden full · undo a stroke or start a new meadow');return}
 if(pending&&single)refresh()
 if(single&&model.fauna.filter(f=>f.kind===tools[brush]).length>=[18,4,4,12][brush-10]){notice('Try another species or erase one first');return}
 // Use a common frame for new gardens. Never clamp a rotated or shared
 // garden's out-of-frame brush into a line along its original edge.
 const frame=state.bed?3600:state.aspect??(state.marks.length?1778:Math.min(4000,Math.max(2200,Math.round(1000*W/H))))
 const where=gl.anchor(x/W,y/H,frame)
 if(where.x<0||where.x>1||where.y<0||where.y>1){
   if(first)pointer=null
   notice('Outside the saved view · move closer to the centre')
   return
 }
 if(first)memory()
 // Old links with marks but no aspect use the 16:9 habitat camera.
 state.aspect=frame
 const dist=Math.hypot(x-lastX,y-lastY)
 const gap=state.bed?Math.max(4,gl.diameter(size)*.27):Math.max(15,size*.01*Math.min(H,W*1.38)*(single?.88:brush===9?.29:.38))
 if(!first&&dist<gap)return
 const n=first?1:Math.min(state.bed?120:8,Math.floor(dist/gap),500-state.marks.length)
 for(let i=1;i<=n;i++){
   const snap=q=>Math.round(Math.min(1,Math.max(0,q))*1023)/1023
   const xx=(lastX+(x-lastX)*i/n)/W,yy=(lastY+(y-lastY)*i/n)/H
   const a=!state.bed&&state.aspect===Math.round(1000*W/H)?{x:xx,y:yy}:gl.anchor(xx,yy,state.aspect)
   state.marks.push({t:brush,size,x:snap(a.x),y:snap(a.y),start:first&&i===1,...(paused?{}:{born:clock})})
 }
 lastX=x;lastY=y
 // Rebuild only once per rendered frame during a fast brush stroke.
 pending=dirty=true;queue()
 if(clock-hitAudio>.13){chime(x/W);hitAudio=clock}
}
function ring(x,y){
 px=x;py=y
 const s=state.bed?gl.diameter(+$('size').value):+$('size').value*.008*Math.min(H,W*1.38)
 Object.assign($('ring').style,{left:x+'px',top:y+'px',width:s+'px',height:s+'px'})
 $('ring').hidden=false
}
garden.onpointerdown=e=>{
 if(document.body.classList.contains('hushed')||pointer!==null||e.button!==0||!gl)return
 garden.setPointerCapture(e.pointerId);pointer=e.pointerId
 if(orbit){drag={x:e.clientX,y:e.clientY,pan:e.shiftKey};return}
 text('tip','');ring(e.clientX,e.clientY);mark(px,py,true)
}
garden.onpointermove=e=>{
 if(document.body.classList.contains('hushed')||pointer!==null&&pointer!==e.pointerId)return
 if(orbit||drag){
   if(drag&&pointer===e.pointerId){
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y
     if(drag.pan)gl.pan(-dx*.008,-dy*.008)
     else gl.rotate(dx,dy)
     drag.x=e.clientX;drag.y=e.clientY;update()
   }
   return
 }
 ring(e.clientX,e.clientY)
 if(pointer===e.pointerId)mark(px,py,false)
}
garden.onpointerleave=()=>{px=py=-500;$('ring').hidden=true}
garden.onpointercancel=garden.onlostpointercapture=garden.onpointerup=e=>{
 if(pointer!==e.pointerId)return
 pointer=null;drag=null;settle();$('ring').hidden=true
}
document.addEventListener('keydown',e=>{
 if($('editor').hidden||$('menu').open||$('send').open)return
 if(e.key==='Escape'&&!$('exit').hidden){exit();return}
 if(!$('exit').hidden||!gl)return
 if(e.metaKey||e.ctrlKey){
   if(e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}
   return
 }
 if(e.target!==garden)return
 if(orbit){if(e.key==='Escape')navigate(false);return}
 if(px<0)ring(W/2,H*.6)
 if(e.key===' '){e.preventDefault();mark(px,py,true);settle()}
 const delta={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
 if(delta){e.preventDefault();ring(Math.max(0,Math.min(W,px+delta[0]*24)),Math.max(0,Math.min(H,py+delta[1]*24)))}
})
let audio,enabled=false
function chime(x){
 if(!enabled)return
 const osc=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime
 osc.frequency.value=261.63*2**([0,4,7,9,12,16,19][Math.min(6,Math.floor(7*x))]/12)
 v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(.044,t+.035);v.gain.exponentialRampToValueAtTime(.0001,t+1.25)
 osc.connect(v).connect(audio.destination);osc.start();osc.stop(t+1.26)
}
$('mute').onclick=async()=>{
 try{
  audio??=new AudioContext();await audio.resume()
  enabled=!enabled;$('mute').setAttribute('aria-pressed',enabled)
  $('mute').querySelector('path').setAttribute('d','M3 9h4l6-5v16l-6-5H3Z'+(enabled?'M17 8q4 4 0 8m3-11q7 7 0 14':'M17 9l5 6m-5 0 5-6'))
  chime(.53);notice(enabled?'Musical brush on':'Sound off')
 }catch{notice('Sound is unavailable in this browser')}
}
function compose(canvas){
 const c=context(canvas)
 c.drawImage(view,0,0,canvas.width,canvas.height)
 
 return canvas
}
const link=()=>location.origin+location.pathname+(mesh?'?render=mesh':'')+'#'+encode(state)
function download(blob,name){
 if(!blob){text('message','Could not make this file. Try saving the picture again.');return}
 const url=URL.createObjectURL(blob),a=document.createElement('a')
 a.href=url;a.download='Garden-Bloom.'+name;a.click();const summary=(name==='png'?'Picture':'Film')+' ready · '+Math.ceil(blob.size/1024)+' KB';if($('send').open)text('message',summary);else notice(summary);setTimeout(()=>URL.revokeObjectURL(url),60000)
}
let postcard
$('send').addEventListener('close',()=>{postcard=null})
const capture=()=>compose(Object.assign(surface(),{width:view.width,height:view.height}))
$('share').onclick=()=>{
 replaying=false
 for(const m of state.marks)delete m.born
 refresh();render(performance.now())
 postcard=capture()
 $('address').hidden=true;text('message','')
 $('postcard').src=postcard.toDataURL('image/jpeg',.9)
 $('send').showModal()
}
$('native').hidden=!navigator.share
$('native').onclick=async()=>{
 try{await navigator.share({title:'Wildflower painter',text:'I grew you a garden. Open it and plant something of your own.',url:link()})}
 catch(e){if(e.name!=='AbortError')text('message','Use Copy garden link instead.')}
}
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(link());text('message','Garden link copied')}
 catch{$('address').hidden=false;$('address').value=link();$('address').select();text('message','Select and copy the link above.')}
}
$('save').onclick=()=>postcard.toBlob(blob=>download(blob,'png'),'image/png')
const format=window.MediaRecorder&&['video/mp4;codecs=avc1.42E01F','video/webm;codecs=vp9','video/webm'].find(m=>MediaRecorder.isTypeSupported(m))
$('film').hidden=!format||!HTMLCanvasElement.prototype.captureStream
$('film').onclick=()=>{
 let stream
 try{
   const canvas=surface(),q=Math.min(1,1440/Math.max(view.width,view.height))
   canvas.width=2*Math.round(view.width*q/2);canvas.height=2*Math.round(view.height*q/2)
   stream=canvas.captureStream(30)
   const rec=new MediaRecorder(stream,{mimeType:format,videoBitsPerSecond:6500000}),chunks=[]
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
   let recording
   rec.onstop=()=>{
     stream.getTracks().forEach(tr=>tr.stop())
     if(recording?.cancelled||!chunks.length)return notice('Recording interrupted')
     download(new Blob(chunks,{type:rec.mimeType}),format.includes('mp4')?'mp4':'webm')
   }
   rec.onerror=()=>{if(gl)exit();notice('Recording interrupted')}
   rec.start();film=recording={canvas,rec,end:clock+8.2}
   $('send').close();watch();text('exit','Finish film')
 }catch{stream?.getTracks().forEach(tr=>tr.stop());text('message','This browser cannot record. Try Save picture.')}
}
function finishFilm(){
 if(!film)return
 const {rec}=film;film=null
 if(rec.state!=='inactive')rec.stop()
 text('exit','Back to painting');document.body.classList.remove('hushed');$('exit').hidden=true
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
   if(film){film.cancelled=true;exit()}
   closePaint()
 }else queue()
})
// These are captures of the initial meadow, never of a visitor's edits.
const standard=()=>!state.bed&&state.seed===742&&!state.empty&&!state.marks.length&&!state.aspect
const portrait=matchMedia('(max-aspect-ratio: 4/5)')
const studyButtons=[...$('study').querySelectorAll('.hours button')]
let slide=null,requested=0,hour=state.hour,reason=''
function showStudy(i){
 const id=++requested
 const photo=new Image()
 photo.className='plate'
 photo.alt=''
 photo.decoding='async'
 photo.fetchPriority=$('study').hidden?'low':'high'
 photo.onload=()=>{
   if(id!==requested||!document.body.classList.contains('loading'))return
   if(slide)slide.replaceWith(photo)
   else $('editor').prepend(photo)
   slide=photo
   hour=i
   if(!$('study').hidden)$('reason').textContent=reason
   studyButtons.forEach((button,j)=>button.setAttribute('aria-pressed',String(j===hour)))
 }
 photo.onerror=()=>{
   if(id===requested&&!$('study').hidden)$('reason').textContent='This preview could not load. Check your connection or try another light.'
 }
 photo.src='./meadow'+(portrait.matches?'-phone':'')+i+'.webp'
}
function failed(error){
 if(film){film.cancelled=true;finishFilm()}
 if(editBed){
   gl=null;pointer=null;$('load').hidden=false
   $('load').textContent='3D unavailable · Open Plan to keep planting'
   $('bedTools').hidden=true
   return
 }
 gl=null;pointer=null;document.body.classList.add('loading')
 for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close()
 garden.inert=true
 $('load').hidden=true
 $('study').hidden=false
 $('ring').hidden=true
 $('reason').textContent=reason=(error?.type==='webglcontextlost'?'3D paused. ':'Garden assets could not load. ')+
   (standard()?'Preview the light here. ':'Showing a sample garden. Your link is unchanged. ')+'Reload to resume painting.'
 studyButtons.forEach((button,i)=>button.onclick=()=>showStudy(i))
 $('retry').onclick=()=>{history.replaceState(null,'','#'+encode(state));location.reload()}
 showStudy(state.hour)
 document.body.classList.remove('hushed');$('exit').hidden=true
}
portrait.addEventListener('change',()=>{
 if(!$('study').hidden||(!$('load').hidden&&standard()))showStudy(hour)
})
// Both studies read the same saved projection. A deliberate switch preserves
// the undo stack, can be reversed, and never requests a mesh on first use.
const meshRequested=new URLSearchParams(location.search).get('render')==='mesh'
let mesh=meshRequested
async function create(view,full){
 if(editBed){
   document.body.classList.add('bed')
   $('geometry').hidden=true
   const {createBed}=await import('./bed.mjs?v=alpine2')
   const engine=await createBed(view)
   view.addEventListener('webglcontextlost',()=>failed(new Error('Graphics context lost')),{once:true})
   $('bedTools').hidden=false
   return engine
 }
 if(!full){
   const {createAlpine}=await import('./alpine.mjs?v=pool4')
   return createAlpine(view)
 }
 if(!view.getContext('webgl2',{alpha:true,depth:true,stencil:false,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true}))
   throw Error('No WebGL 2')
 document.head.append($('assets').content.cloneNode(true))
 const {createGarden}=await import('./scene.mjs?v=8')
 const engine=await createGarden(view)
 view.addEventListener('webglcontextlost',e=>{if(mesh)failed(e)},{once:true})
 return engine
}
const modes=new Map()
function label(){
 text('geometry',mesh?'Return to alpine garden':'Open full 3D study')
}
$('geometry').onclick=async()=>{
 const btn=$('geometry')
 btn.disabled=true;text('geometry','assembling…')
 try{
   if(!modes.has(!mesh)){
     const frame=surface()
     modes.set(!mesh,{engine:await create(frame,!mesh),canvas:frame})
   }
   const next=modes.get(!mesh)
   view.replaceWith(next.canvas)
   view=next.canvas;view.id='view';gl=next.engine;mesh=!mesh
   pointer=null;replaying=false;manual=false;windowStart=0;slowWindows=0
   model=null;resize();label()
   $('menu').close();notice(mesh?'Full geometry · best with a dedicated GPU':'Alpine garden')
 }catch{
   $('menu').close();notice('That view is unavailable. Your current garden is safe.')
 }finally{btn.disabled=false;label()}
}
async function start(){
 const brushesReady=Promise.all([editBed?{}:import('./flowers.mjs'),editBed?{}:import('./wildlife.mjs'),import('../shared/design/frame-study.mjs')])

 if(standard()&&!mesh)showStudy(state.hour)
 async function engine(){
   try{return await create(view,mesh)}
   catch(e){
     if(!mesh)throw e
     const other=surface();view.replaceWith(other);view=other;view.id='view'
     mesh=false
     return create(view,false)
   }
 }
 const [graphics,[flowers,visitors,studyTools]]=await Promise.all([engine(),brushesReady])
 gl=graphics;study=studyTools.frameStudy(view)
 blossom=flowers.blossom
 ;({bee,tui,fantail,fish}=visitors)
 modes.set(mesh,{engine:gl,canvas:view})
 label()
 brushes()
 text('motion',paused?'Resume motion':'Pause motion')
 if(opening&&!paused&&!changed){replaying=clock+6;notice('A garden for you · add a flower of your own')}
 if(!$('editor').hidden){resize();render(performance.now())}
 $('load').hidden=true
 document.body.classList.remove('loading')
 requested++;slide?.remove();slide=null
 window.addEventListener('resize',()=>{if(gl&&!$('editor').hidden)resize()})
 queue()
}
let started,changed=false
export async function openPaint(kind){
 started??=start().catch(e=>{console.error(e);failed(e)})
 await started
 if($('editor').hidden)return
 if(!gl){if(!editBed)showStudy(state.hour);return}
 if(changed){refresh();changed=false}
 previous=null;windowStart=0
 if(W!==garden.clientWidth||H!==garden.clientHeight)resize()
 queue()
 if(kind&&tools.includes(kind)){
   select(tools.indexOf(kind))
   $('brushes').querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest',inline:'center'})
 }
}
export const project={
 get state(){return state},
 get canUndo(){return !!undo.length},
 get canRedo(){return !!redo.length},
 put(m,aspect,first){
   if(state.marks.length>=500)return false
   if(first)memory()
   state.aspect??=aspect
   state.marks.push(m);changed=true;settle()
   return true
 },
 step(forward){
   const [from,to]=forward?[redo,undo]:[undo,redo]
   if(!from.length)return
   replaying=false;to.push(encode(state));state=decode(from.pop())
   changed=true;settle()
 }
}
