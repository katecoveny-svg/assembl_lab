import {sample,dist,mix,foot,offset,build,scaleReview} from './shell.mjs'
import {viewer} from './view.mjs'
const $=id=>document.getElementById(id),map=$('map'),paper=$('paper'),status=s=>{$('tips').textContent=s;$('notice').textContent=s===hints.scale?'':s}
const dims=['height','thick','door','windowWidth']
const hints={pan:'Drag to pan. Choose Wall to trace two endpoints.',scale:'Tap both ends of the written length.',verify:'Pick a different span with a known length.',wall:'Tap the start and end of a wall. Corners snap together.',door:'Tap a wall at the centre of the doorway.',window:'Tap a wall to centre a window.',pin:'Tap clear floor space to add a start facing up the plan.',delete:'Tap a start, opening or wall to erase it.'}
let plan,bg,history=[],zoom=1,tool,first,pdf,view,mode='draw',loading=false
function select(id){
 tool=id;first=null;status(hints[id])
 document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool===id))
 map.style.touchAction=id==='pan'?'auto':'none'
 map.style.cursor=id==='pan'?'grab':'crosshair'
 paint()
}
function paint(){
 if(mode!=='draw'||!plan)return
 const [w,h]=plan.size,z=Math.min((paper.clientWidth-12)/w,(paper.clientHeight-12)/h)*zoom
 if(z<=0)return
 const ratio=Math.min(2,devicePixelRatio,4096/(Math.max(w,h)*z))
 map.style.width=w*z+'px';map.style.height=h*z+'px'
 map.width=Math.round(w*z*ratio);map.height=Math.round(h*z*ratio)
 const c=map.getContext('2d')
 c.scale(map.width/w,map.height/h)
 c.fillStyle='#fffef9';c.fillRect(0,0,w,h)
 if(bg){c.globalAlpha=.69;c.drawImage(bg,0,0,w,h);c.globalAlpha=1}
 const {m,error,check}=scaleReview(plan)
 function line([a,b],col,width){c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()}
 function label(p,txt,color){
   c.fillStyle=color;c.font='500 '+(13/z)+'px Instrument, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(txt,...p)
 }
 function circle(p,r,col){c.fillStyle=col;c.beginPath();c.arc(...p,r/z,0,Math.PI*2);c.fill()}
 if(m){
   const sw=plan.thick/m
   for(const [i,w] of plan.walls.entries()){
     line(w,'#204f43cc',Math.max(2/z,sw))
     if(tool==='delete')label(mix(...w,.5),String(i+1),'#e48941')
   }
   for(const o of plan.openings){
    const wall=plan.walls[o.i],door=o.type==='door',r=(door?plan.door:plan.windowWidth)/(2*m*dist(...wall))
    const ends=[mix(...wall,o.t-r),mix(...wall,o.t+r)]
    line(ends,'#fffef9',sw+2/z)
    line(ends,door?'#c1752e':'#3296b3',door?2/z:4/z)
    for(const p of ends)circle(p,3,door?'#c1752e':'#3296b3')
   }
   plan.pins.forEach((p,i)=>{circle(p,12,'#1e4b38');label(p,i+1,'#fff')})
   plan.refs.forEach((r,i)=>{
     const col=i?'#a0561d':'#246584',a=mix(...r.ends,.5)
     const horizontal=Math.abs(r.ends[0][0]-r.ends[1][0])>Math.abs(r.ends[0][1]-r.ends[1][1])
     a[horizontal?1:0]-=(horizontal?16:26)/z
     line(r.ends,col,1.5/z);r.ends.forEach(p=>circle(p,3,col))
     label(a,r.length+' m',col)
   })
 }
 if(first)circle(first,6,'#df7535')
 $('undo').disabled=!history.length
 $('check').className=error!==null&&Math.abs(error)>.02?'warn':''
 $('check').textContent=!m?'Enter a known length, select Set span and tap its two endpoints.':('Scale set from '+plan.refs[0].length+' m. '+(error===null?'Enter a second length and choose Check.':('Check measures '+check.toFixed(3)+' m against '+plan.refs[1].length+' m ('+(100*error).toFixed(1)+'%). '+(Math.abs(error)>.02?'Review scale before walking.':'Within 2% tolerance.'))))
 $('model').disabled=!plan.walls.length
 $('walk').disabled=!plan.walls.length||!plan.pins.length
 $('stats').textContent=plan.walls.length+' walls · '+plan.openings.length+' openings · '+plan.pins.length+' starts'
 $('lengths').replaceChildren(...plan.walls.map((w,i)=>{
   const li=document.createElement('li')
   const features=plan.openings.filter(o=>o.i===i).map(o=>o.type+' at '+(o.t*m*dist(...w)).toFixed(2)+' m')
   li.textContent=(m*dist(...w)).toFixed(3)+' m'+(features.length?' · '+features.join(', '):'')
   return li
 }))
 for(const key of dims)$(key).value=plan[key]
}
const save=()=>{history.push(structuredClone(plan));if(history.length>65)history.shift()}
function load(p,image,caption){
 $('start').style.display=image||caption.startsWith('Saved')?'none':'grid'
 plan=p;bg=image;history=[];zoom=1;$('mode').textContent=caption;$('length').value=p.refs[0]?.length??''
 mode='draw';go('draw');select(p.refs.length?'pan':'scale')
}
const fresh=image=>load({...sample(),size:[image.width,image.height],walls:[],pins:[],refs:[],openings:[]},image,'Local drawing · one level')
for(const key of dims)$(key).onchange=e=>{
 const input=e.target
 if(input.value&&input.validity.valid){save();plan[key]=+input.value}
 else status('Choose a value from '+input.min+' to '+input.max+' m.')
 paint()
}
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>select(b.dataset.tool))
$('undo').onclick=()=>{if(history.length)plan=history.pop();select(tool)}
for(const [id,f] of [['fit',0],['smaller',.66],['bigger',1.5]])$(id).onclick=()=>{
 const old=zoom,s=paper.scrollLeft+paper.clientWidth/2,t=paper.scrollTop+paper.clientHeight/2
 zoom=Math.max(1,Math.min(10,f*zoom));paint()
 paper.scrollTo(s*zoom/old-paper.clientWidth/2,t*zoom/old-paper.clientHeight/2)
}
let drag
map.onpointerdown=e=>{if(tool==='pan'){drag=[e.clientX,e.clientY,paper.scrollLeft,paper.scrollTop];map.setPointerCapture(e.pointerId)}}
map.onpointermove=e=>{if(drag&&e.pointerType==='mouse')paper.scrollTo(drag[2]+drag[0]-e.clientX,drag[3]+drag[1]-e.clientY)}
map.onlostpointercapture=()=>drag=null
map.onclick=e=>{
 if(tool==='pan'||loading)return
 const rect=map.getBoundingClientRect(),px=plan.size[0]/rect.width
 let p=[(e.clientX-rect.x)*px,(e.clientY-rect.y)*px]
 const {m}=scaleReview(plan)
 if(['scale','verify','wall'].includes(tool)){
  const length=+$('length').value
  if(tool!=='wall'&&!(length>=.01&&length<=500))return status('Enter the written length in metres first.')
  if(tool!=='scale'&&!m)return status('Set a scale before tracing.')
  if(tool==='wall'){
    p=plan.walls.flat().find(q=>dist(q,p)<10*px)||p
    if(first&&!plan.walls.flat().includes(p)){
      if(Math.abs(first[0]-p[0])<5*px)p[0]=first[0]
      if(Math.abs(first[1]-p[1])<5*px)p[1]=first[1]
    }
  }
  if(!first){first=p;paint();return status('Choose the second endpoint.')}
  if(dist(first,p)<5*px)return status('Choose a longer span.')
  save()
  if(tool==='wall')plan.walls.push([first,p])
  else plan.refs[tool==='scale'?0:1]={ends:[first,p],length}
  select(tool==='scale'?'verify':tool==='verify'?'wall':tool)
  return
 }
 if(!m)return status('Set a scale first.')
 const near=plan.walls.map((w,i)=>({w,i,d:offset(p,w)})).sort((a,b)=>a.d-b.d)[0]
 if(tool==='pin'){
   if(!build(plan).clear(p.map(x=>x*m)))return status('Choose a point further from the wall or edge.')
   save();plan.pins.push(p)
 }else if(tool==='delete'){
   const n=plan.pins.findIndex(q=>dist(q,p)<15*px),j=plan.openings.findIndex(o=>dist(mix(...plan.walls[o.i],o.t),p)<15*px)
   if(n>=0){save();plan.pins.splice(n,1)}
   else if(j>=0){save();plan.openings.splice(j,1)}
   else if(near?.d<15*px){
     save();plan.walls.splice(near.i,1);plan.openings=plan.openings.filter(o=>o.i!==near.i)
     for(const o of plan.openings)if(o.i>near.i)o.i--
   }
 }else{
   if(!near||near.d>18*px)return status('Tap closer to a wall.')
   save();plan.openings.push({i:near.i,t:foot(p,near.w),type:tool})
   const issue=build(plan).issues[0]
   if(issue){plan=history.pop();return status(issue)}
 }
 paint();status(hints[tool])
}
function go(id){
 if(loading)return
 let model
 if(id!=='draw'){
  if(!plan.walls.length)return status('Trace at least one wall first.')
  model=build(plan)
  if(model.issues.length)return status(model.issues[0])
  if(id==='walk'&&!model.starts.length)return status('Choose Start and tap a clear part of the floor.')
 }
 const edit=id==='draw',walk=id==='walk'
 mode=id;view?.close()
 for(const k of ['draw','model','walk'])$(k).classList.toggle('on',k===id)
 for(const k of ['edit','tools','paper'])$(k).hidden=!edit
 $('tour').hidden=$('space').hidden=edit;$('keys').hidden=!walk
 document.querySelector('main').classList.toggle('view',!edit);document.querySelector('aside').scrollTop=0
 if(edit){select(tool||'pan');return}
 view??=viewer($('space'),$('keys'),$('renderer'))
 view.open(model,walk)
 $('heading').textContent=walk?'Walk inside':'Check the shell'
 $('guide').textContent=walk?'Drag to look. Use the arrows or WASD to walk at 1.5 m/s.':'Drag to orbit. Check the wall positions and opening heights against your drawing.'
 $('pins').replaceChildren()
 if(walk)model.starts.forEach((p,i)=>{
    const b=document.createElement('button');b.textContent='Start '+(plan.pins.findIndex(q=>q[0]*model.m===p[0]&&q[1]*model.m===p[1])+1)
    b.onclick=()=>view.reset(i);$('pins').append(b)
 })
 const {error}=scaleReview(plan)
 const warn=error===null?'Scale has one reference only.':Math.abs(error)>.02?'Scale discrepancy over 2%. Review the plan.':'Second span within 2%.'
 $('review').textContent=warn+' '+plan.height+' m walls · '+plan.door+' m door · 1.55 m eye height. '+(plan.pins.length>model.starts.length?'Blocked starts omitted.':'')
 status(error!==null&&Math.abs(error)>.02?warn:walk?'Drag to look around':'Drag to orbit')
}
for(const id of ['draw','model','walk'])$(id).onclick=()=>go(id)
$('reset').onclick=()=>view.reset()
function clear(){pdf?.destroy();pdf=null;$('pages').hidden=true}
$('pick').onclick=()=>$('upload').click()
async function drawPage(){
 const page=await pdf.getPage(+$('page').value)
 const orig=page.getViewport({scale:1})
 const viewport=page.getViewport({scale:Math.min(4,2700/Math.max(orig.width,orig.height))})
 const sheet=document.createElement('canvas');sheet.width=Math.ceil(viewport.width);sheet.height=Math.ceil(viewport.height)
 await page.render({canvasContext:sheet.getContext('2d'),viewport}).promise
 page.cleanup();return sheet
}
async function readFile(task){
 if(loading)return
 loading=true;$('page').disabled=true;status('Reading the drawing on this device…')
 try{const sheet=await task();loading=false;fresh(sheet)}
 catch(e){status('Couldn’t read that sheet. Try an unlocked PDF, PNG or JPEG.');console.warn(e.name)}
 finally{loading=false;$('page').disabled=false}
}
$('page').onchange=()=>readFile(drawPage)
$('upload').onchange=e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 if(file.size>40*1024*1024)return status('Choose a drawing under 40 MB.')
 readFile(async()=>{
  clear()
  if(file.type==='application/pdf'||/\.pdf$/i.test(file.name)){
    const lib=await import('./vendor/pdf.min.mjs')
    lib.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href
    pdf=await lib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,enableXfa:false,useSystemFonts:true}).promise
    $('page').replaceChildren(...Array.from({length:pdf.numPages},(_,i)=>new Option(i+1,i+1)))
    $('pages').hidden=pdf.numPages===1
    return drawPage()
  }
  return createImageBitmap(file)
 })
}
$('save').onclick=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(plan)],{type:'application/json'}));a.download='assembl-trace.json';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
$('json').onchange=async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file||loading)return
 try{
   if(file.size>1e6)throw Error()
   const input=JSON.parse(await file.text())
   const {size,walls,pins,height,thick,door,windowWidth}=input
   const p={size,walls,pins,height,thick,door,windowWidth,
    refs:input.refs.map(({ends,length})=>({ends,length})),
    openings:input.openings.map(({i,t,type})=>({i,t,type}))}
   const pt=a=>Array.isArray(a)&&a.length===2&&a.every(n=>Number.isFinite(n)&&n>=0&&n<=50000)
   const wall=w=>Array.isArray(w)&&w.length===2&&w.every(pt)&&dist(...w)>.0001
   if(!pt(p.size)||Math.min(...p.size)<1||p.walls.length>1000||p.openings.length>1000||p.refs.length>2||
    !p.walls.every(wall)||!p.pins.every(pt)||!p.openings.every(o=>Number.isInteger(o.i)&&p.walls[o.i]&&Number.isFinite(o.t)&&['door','window'].includes(o.type))||
    !dims.every(k=>Number.isFinite(p[k]))||!p.refs.every(r=>wall(r.ends)&&Number.isFinite(r.length)&&r.length>0&&r.length<=500))throw Error()
   if(p.refs.length)build(p);else if(p.walls.length||p.pins.length)throw Error()
   clear();load(p,null,'Saved geometry · no underlay')
 }catch{status('Choose a valid Assembl trace JSON.')}
}
new ResizeObserver(paint).observe(paper)
load({...sample(),walls:[],refs:[],pins:[],openings:[]},null,'Local scale check')
