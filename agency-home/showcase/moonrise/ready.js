// Getting a browser ready to draw the scene.
// Safari builds shaders one at a time and keeps the page's own drawing waiting behind them. On a first visit that took fourteen seconds on a
// fast laptop, and longer on a phone. Here the same shaders are built side by side by a few workers. The system remembers what it has built, so
// when the page asks for the same one a moment later it is there at once. Other browsers already build side by side and are left alone.
export const apple=/^Apple/.test(navigator.vendor||'')

const BUILDER=`let device
const module=code=>device.createShaderModule({code})
onmessage=async({data:m})=>{
 try{
  if(m.open){device=await(await navigator.gpu.requestAdapter(m.adapter)).requestDevice(m.device);postMessage({open:true});return}
  const d=m.state,layout=device.createPipelineLayout({bindGroupLayouts:m.groups.map(g=>device.createBindGroupLayout(g))})
  if(d.compute)await device.createComputePipelineAsync({layout,compute:{...d.compute,module:module(m.code[0])}})
  else await device.createRenderPipelineAsync({...d,layout,vertex:{...d.vertex,module:module(m.code[0])},fragment:{...d.fragment,module:module(m.code[1])}})
  postMessage({built:true})
 }catch(e){postMessage({failed:String(e)})}
}`

// Give a device its helpers. Returns the way to send them home again.
export function hasten(device,count){
 const groups=new WeakMap(),plans=new WeakMap(),texts=new WeakMap(),under=new WeakMap(),crew=[],idle=[],line=[]
 let open=true,built=0,spent=0,asked=0,least=1e9
 const url=URL.createObjectURL(new Blob([BUILDER],{type:'text/javascript'}))
 const next=()=>{while(idle.length&&line.length){const w=idle.pop(),job=w.job=line.shift();job.at=performance.now();w.postMessage(job.order)}}
 // Whatever was still waiting is then built by the page itself, in the ordinary way.
 const close=()=>{
  if(!open)return
  open=false;clearTimeout(limit);URL.revokeObjectURL(url)
  for(const w of crew){w.job?.done();w.terminate()}for(const job of line)job.done()
  crew.length=idle.length=line.length=0
 }
 const limit=setTimeout(()=>{if(!crew.some(w=>w.up))close()},5000)
 try{
  for(let i=0;i<count;i++){
   const w=new Worker(url);crew.push(w);w.onerror=close
   w.onmessage=({data:m})=>{
    if(!open)return
    // A browser that has no WebGPU in its workers says so here.
    if(m.failed&&!w.up){close();return}
    w.up=true;const job=w.job;w.job=null
    if(job){built++;spent+=performance.now()-job.at;job.done()}
    idle.push(w);next()
   }
   w.postMessage({open:true,adapter:{powerPreference:'high-performance'},device:{requiredFeatures:[...device.features]}})
  }
 }catch{close();return close}
 const keep=(name,f)=>{const was=device[name].bind(device);device[name]=d=>f(was,d)}
 keep('createBindGroupLayout',(was,d)=>{const x=was(d);groups.set(x,structuredClone({entries:[...d.entries]}));return x})
 keep('createPipelineLayout',(was,d)=>{const x=was(d);plans.set(x,[...d.bindGroupLayouts].map(g=>groups.get(g)));return x})
 keep('createShaderModule',(was,d)=>{const x=was(d);texts.set(x,d.code);return x})
 const bare=({module,...rest})=>rest
 // Have it built, then ask for it. a and b are its two shaders: the same pair is only ever built once.
 function send(was,copy,state,a,b){
  const plan=plans.get(copy.layout),code=[texts.get(a),...(b?[texts.get(b)]:[])]
  if(!open||!plan||plan.includes(undefined)||code.includes(undefined))return was(copy)
  let pairs=under.get(a);if(!pairs)under.set(a,pairs=new Map())
  let done=pairs.get(b)
  if(!done){done=new Promise(done=>line.push({order:{groups:plan,code,state:structuredClone(state)},done}));pairs.set(b,done);next()}
  return done.then(async()=>{
   const t=performance.now(),x=await was(copy);asked++;least=Math.min(least,performance.now()-t)
   // If a browser doesn't remember what its workers built, not one of these is quick, and this would only be doing everything twice.
   if(asked===24&&least>Math.max(40,.6*spent/built))close()
   return x
  })
 }
 // three.js empties its description as soon as it has asked, so everything is read straight away.
 keep('createRenderPipelineAsync',(was,d)=>{
  const copy={...d,vertex:{...d.vertex},fragment:{...d.fragment},primitive:{...d.primitive},multisample:{...d.multisample}};if(d.depthStencil)copy.depthStencil={...d.depthStencil};else delete copy.depthStencil
  const{layout,label,...state}=copy;return send(was,copy,{...state,vertex:bare(copy.vertex),fragment:bare(copy.fragment)},copy.vertex.module,copy.fragment.module)
 })
 keep('createComputePipelineAsync',(was,d)=>{const copy={...d,compute:{...d.compute}};return send(was,copy,{compute:bare(copy.compute)},copy.compute.module)})
 return close
}

// Look before it is shown: a browser can draw nothing at all and say nothing about it. Only Safari is asked, and two ways of reading have to agree,
// because a browser can also hand back an empty copy of a canvas that is perfectly full (Chrome does, when it is busy).
export async function blank(canvas){
 if(!apple)return false
 const c=document.createElement('canvas'),x=c.getContext('2d');c.width=16;c.height=32
 const flat=picture=>{
  x.clearRect(0,0,16,32);x.drawImage(picture,0,0,16,32);const d=x.getImageData(0,0,16,32).data;let low=765,high=0
  for(let i=0;i<d.length;i+=4){const l=d[i]+d[i+1]+d[i+2];low=Math.min(low,l);high=Math.max(high,l)}return high-low<30
 }
 if(!flat(canvas))return false
 try{const copy=await createImageBitmap(canvas),none=flat(copy);copy.close();return none}catch{return false}
}
// The next moment the page is in front of someone.
export const facing=()=>new Promise(done=>{const look=()=>{if(document.hidden)return;document.removeEventListener('visibilitychange',look);done()};document.addEventListener('visibilitychange',look);look()})
// Hand the page back, so nothing holds it up for long. With something on show, wait until the next frame has been drawn; before that a moment is
// enough. (scheduler.yield would come straight back here, ahead of the frame.)
export const breathe=shown=>new Promise(done=>{
 if(shown&&!document.hidden){let once=()=>{once=()=>{};done()};requestAnimationFrame(()=>setTimeout(()=>once(),0));setTimeout(()=>once(),120)}
 else{const c=new MessageChannel();c.port1.onmessage=()=>{c.port1.close();done()};c.port2.postMessage(0)}
})
