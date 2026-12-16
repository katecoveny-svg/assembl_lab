import {tools,encode,decode,plan} from './meadow.mjs'
import {atlas,still,flight,light} from './life.mjs'
import {valley,pools,swimmers} from './valley.mjs'
import {blossom} from './flowers.mjs'
import {bee,tui,fantail,fish} from './wildlife.mjs'
import {frameStudy} from '../shared/design/frame-study.mjs'
const $=id=>document.getElementById(id),surface=()=>document.createElement('canvas')
const opening=decode(location.hash.slice(1))
let state=opening||{seed:421,marks:[],empty:false,hour:1},undo=[],redo=[]
const wind=import('./wind.mjs').catch(()=>null)
const garden=$('garden'),layers=['ground','water','bed','air'].map($)
const context=el=>el.getContext('2d')
const [base,water,,air]=layers.map((l,i)=>i===2?null:context(l))
const land=surface(),reduce=matchMedia('(prefers-reduced-motion: reduce)')
const hourNames=['Daylight','Sunset','Moonlight']
let sheet,model,mask,W,H,d,gl,brush=0,clock=0,previous,paused=reduce.matches,film,replaying=false,dirty=true,terrain=true
let pointer=null,px=-500,py=-500,lastKey='',noticeID,activeBed=layers[2],lastFrame=0
const study=frameStudy(layers[0]),coarse=matchMedia('(pointer:coarse)')
const text=(id,s)=>$(id).textContent=s
function notice(s){
 text('tip',s);clearTimeout(noticeID);noticeID=setTimeout(()=>text('tip',''),4100)
}
function resize(){
 W=garden.clientWidth;H=garden.clientHeight
 d=Math.min(devicePixelRatio||1,2,Math.sqrt(2000000/(W*H)))
 for(const l of [...layers,land]){
   if(gl&&l===activeBed)continue
   l.width=Math.round(W*d);l.height=Math.round(H*d)
   context(l).scale(d,d)
 }
 gl?.resize(W,H,d)
 lastKey='';refresh(true)
}
function refresh(background=false){
 model=plan(state,W,H)
 gl?.fill(model.flora,state.hour)
 terrain=terrain||background;dirty=true
 $('time').querySelector('span').textContent=hourNames[state.hour]
 $('time').setAttribute('aria-label',hourNames[state.hour]+' · change light')
 document.body.classList.toggle('night',state.hour===2)
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length
}
function landscape(){
 const key=state.hour+'-'+state.seed
 if(key!==lastKey){
   valley(context(land),W,H,state.seed,state.hour)
   lastKey=key
 }
 base.drawImage(land,0,0,W,H)
 mask=pools(base,W,H,model.water,state.hour)
 terrain=false
}
function render(now){
 const dt=previous==null?0:Math.max(0,Math.min(.1,(now-previous)/1000))
 previous=Math.max(previous??now,now)
 if(!paused||film||replaying)clock+=dt
 if(terrain)landscape()
 water.clearRect(0,0,W,H)
 swimmers(water,mask,model.water,model.fauna,W,H,clock)
 if(gl)gl.draw(clock,paused?-800:px,paused?-800:py)
 else if(dirty||replaying){
   const c=context(activeBed);c.clearRect(0,0,W,H);still(c,model.flora,sheet,H,clock)
 }
 air.clearRect(0,0,W,H)
 light(air,W,H,state.hour)
 flight(air,model,W,H,clock,state.hour)
 if(film)compose(film.canvas)
 if(replaying&&clock>=replaying){
   replaying=false
   if(film)finishFilm()
 }
 if(film&&clock>film.end)finishFilm()
 study?.frame();dirty=false
}
function loop(t){
 requestAnimationFrame(loop)
 if(document.hidden||paused&&!dirty&&!film&&!replaying)return
 if(!dirty&&t-lastFrame<(film||coarse.matches?30:0))return
 lastFrame=t;render(t)
}
function timed(){
 const start=clock,total=state.marks.length
 for(let i=0;i<model.flora.length;i++){
   const f=model.flora[i]
   f.birth=start+.14+1.8*f.y/H+.35*Math.sin(f.x*.01)+f.phase*.073
 }
 // Replay the user's flowers in the order they were planted.
 if(total){
   const copy={...state,marks:state.marks.map((m,i)=>({...m,born:start+2.6+i/total*3.4}))}
   const filled=plan(copy,W,H).flora
   filled.forEach((f,i)=>{if(f.birth>=start)model.flora[i].birth=f.birth})
 }
 replaying=start+(total?6.9:3.6)
 gl?.fill(model.flora,state.hour)
 dirty=true
}
function watch(){
 document.getElementById("ring").hidden=true
 $('menu').close()
 document.body.classList.add('hushed');$('exit').hidden=false
 if(!reduce.matches)timed()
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
 if(location.hash||state.marks.length||state.empty||state.hour!==1||state.seed!==421)history.replaceState(null,'','#'+encode(state))
}
function back(stack,target){
 if(!stack.length||film)return
 pointer=null;target.push(encode(state));state=decode(stack.pop());refresh(true);settle()
}
$('undo').onclick=()=>back(undo,redo)
$('redo').onclick=()=>back(redo,undo)
$('time').onclick=()=>{
 memory();state.hour=(state.hour+1)%3;refresh(true);settle();notice(hourNames[state.hour])
}
function startOver(empty){
 memory();state={...state,seed:empty?state.seed:Math.ceil(Math.random()*999999),marks:[],empty}
 refresh(true);settle();$('menu').close()
 if(!empty&&!paused)timed()
 notice(empty?'Your meadow is ready to paint':'A new wildflower mix')
}
$('shuffle').onclick=()=>startOver(false)
$('clear').onclick=()=>startOver(true)
$('more').onclick=()=>$('menu').showModal()
$('size').oninput=()=>text('sizeVal',$('size').value)
function motion(){
 text('motion',paused?'Resume motion':'Pause motion')
 if(paused){replaying=false;for(const m of state.marks)delete m.born;refresh()}
 previous=null
}
$('motion').onclick=()=>{paused=!paused;motion();$('menu').close()}
reduce.addEventListener('change',()=>{paused=reduce.matches;motion()})
const labels=['Wild mix','Daisy','Hebe','Poppy','Harakeke','Lupin','Fern','Grasses','Pond','Erase','Bees','Pīwakawaka','Tūī','Fish','Chatham']
const help=['Drag to plant a ribbon of wildflowers','Mountain daisy · creamy white petals','Hebe · lilac flowering spikes','Garden poppy · warm coral petals','Harakeke · scarlet flower stalks','Garden lupin · pink and violet spires','Fern · unfurl a koru','Grasses · add soft golden seed heads','Drag to shape water and invite fish','Brush away plants, ponds and wildlife','Tap to add a bee','Tap to invite a pīwakawaka','Tap to invite a tūī','Tap to add a fish and water','Chatham Island forget-me-not']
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
 for(const b of $('brushes').children)b.setAttribute('aria-pressed',String(+b.value===i))
 notice(help[i])
}
function brushes(){
 for(const i of [0,1,8,10,11,14,4,2,3,5,6,7,12,13,9]){
   const b=document.createElement('button'),icon=surface()
   b.value=i;icon.width=icon.height=96
   swatch(context(icon),tools[i])
   b.append(icon,labels[i]);b.title=help[i]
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
let lastX=0,lastY=0,hitAudio=0
function mark(x,y,first){
 const size=+$('size').value
 if(state.marks.length>=500){notice('Garden full · undo a stroke or start a new meadow');return}
 if(brush>=10&&brush<=13&&model.fauna.filter(f=>f.kind===tools[brush]).length>=[18,4,4,12][brush-10]){notice('Try another species or erase one first');return}
 if(first)memory()
 state.aspect??=Math.round(1000*W/H)
 const single=brush>=10&&brush<=13
 const dist=Math.hypot(x-lastX,y-lastY)
 const gap=Math.max(15,size*.01*Math.min(H,W*1.38)*(single?.88:brush===9?.29:.38))
 if(!first&&(dist<gap||single))return
 const n=first?1:Math.min(8,Math.floor(dist/gap),500-state.marks.length)
 for(let i=1;i<=n;i++){
   const snap=q=>Math.round(Math.min(1,Math.max(0,q))*1023)/1023
   state.marks.push({t:brush,size,x:snap((lastX+(x-lastX)*i/n)/W),y:snap((lastY+(y-lastY)*i/n)/H),start:first&&i===1,born:paused||!gl?-5:clock})
 }
 lastX=x;lastY=y
 refresh(brush===8||brush===9||brush===13)
 if(clock-hitAudio>.13){chime(x/W);hitAudio=clock}
}
function ring(x,y){
 px=x;py=y
 const s=+$('size').value*.008*Math.min(H,W*1.38)
 Object.assign($('ring').style,{left:x+'px',top:y+'px',width:s+'px',height:s+'px'})
 $('ring').hidden=false
}
garden.onpointerdown=e=>{
 if(document.body.classList.contains('hushed')||pointer!==null||e.button!==0||!sheet)return
 garden.setPointerCapture(e.pointerId);pointer=e.pointerId
 ring(e.clientX,e.clientY);mark(px,py,true);text('tip','')
}
garden.onpointermove=e=>{
 if(document.body.classList.contains('hushed')||pointer!==null&&pointer!==e.pointerId)return
 ring(e.clientX,e.clientY)
 if(pointer===e.pointerId)mark(px,py,false)
}
garden.onpointerleave=()=>{px=py=-500;$('ring').hidden=true}
garden.onpointercancel=garden.onlostpointercapture=garden.onpointerup=e=>{
 if(pointer!==e.pointerId)return
 pointer=null;settle();$('ring').hidden=true
}
document.addEventListener('keydown',e=>{
 if($('menu').open||$('send').open)return
 if(e.key==='Escape'){exit();return}
 if(e.metaKey||e.ctrlKey){
   if(e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}
   return
 }
 if(e.target!==garden||$('exit').hidden===false)return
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
 for(const l of layers)c.drawImage(l,0,0,canvas.width,canvas.height)
 return canvas
}
const link=()=>location.origin+location.pathname+'#'+encode(state)
function download(blob,name){
 if(!blob){text('message','Could not make this file. Try saving the picture again.');return}
 const url=URL.createObjectURL(blob),a=document.createElement('a')
 a.href=url;a.download='Garden-Bloom.'+name;a.click();const summary=(name==='png'?'Picture':'Film')+' ready · '+Math.ceil(blob.size/1024)+' KB';if($('send').open)text('message',summary);else notice(summary);setTimeout(()=>URL.revokeObjectURL(url),60000)
}
let postcard
$('send').addEventListener('close',()=>{postcard=null})
const capture=()=>compose(Object.assign(surface(),{width:layers[0].width,height:layers[0].height}))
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
 try{await navigator.share({title:'Garden Bloom',text:'I grew you a garden. Open it and plant something of your own.',url:link()})}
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
   const canvas=surface(),q=Math.min(1,1440/Math.max(layers[0].width,layers[0].height))
   canvas.width=2*Math.round(layers[0].width*q/2);canvas.height=2*Math.round(layers[0].height*q/2)
   stream=canvas.captureStream(30)
   const rec=new MediaRecorder(stream,{mimeType:format,videoBitsPerSecond:6500000}),chunks=[]
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
   let recording
   rec.onstop=()=>{
     stream.getTracks().forEach(tr=>tr.stop())
     if(recording?.cancelled||!chunks.length)return notice('Recording interrupted')
     if(chunks.length)download(new Blob(chunks,{type:rec.mimeType}),format.includes('mp4')?'mp4':'webm')
     else notice('Film unavailable · try Save picture')
   }
   rec.onerror=()=>{exit();notice('Recording interrupted')}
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
document.addEventListener('visibilitychange',()=>{previous=null;if(document.hidden&&film){film.cancelled=true;exit()}})
function fallback(){
 const replacement=surface();activeBed.replaceWith(replacement)
 replacement.id='bed';layers[2]=activeBed=replacement;gl=null
 resize();notice('Painting mode · still flowers')
}
async function start(){
 resize();landscape()
 sheet=atlas(surface());brushes();motion()
 render(performance.now());$('load').hidden=true
 window.addEventListener('resize',resize)
 if(opening&&!paused){timed();notice('A garden for you · add a flower of your own')}
 requestAnimationFrame(loop)
 const gpu=await wind
 if(gpu){
   const fresh=surface()
   try{
     gl=gpu.meadowGL(fresh,sheet)
     fresh.addEventListener('webglcontextlost',fallback,{once:true})
     fresh.id='bed';activeBed.replaceWith(fresh);activeBed=layers[2]=fresh
     gl.resize(W,H,d);gl.fill(model.flora,state.hour);dirty=true
   }catch{fallback()}
 }

}
start().catch(()=>{text('load','Could not start the garden. Refresh to retry.');$('load').hidden=false})
