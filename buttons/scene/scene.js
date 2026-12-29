// A board of nine things to press, drawn live with three.js on WebGPU (WebGL 2 where there is no WebGPU yet). Everything is built and lit in
// code: no photographs, no baked light. things.js has the nine, light.js how they light one another, kit.js the board they sit in.
import * as T from 'three/webgpu'
import {pass,vec2,vec3,vec4,float,uniform,renderOutput,mix,smoothstep,uv,length,dot} from 'three/tsl'
import {bloom as halo} from 'three/addons/tsl/display/BloomNode.js'
import {U,at,lay,grain,lerp,sat,smooth,TAU,Spring,NAMES} from './kit.js'
import {light} from './light.js'
import {all,ground} from './things.js'
import {apple,hasten,blank,breathe} from '../../agency-home/showcase/moonrise/ready.js'

export async function open(canvas,{low=false,webgl=false,say=()=>{},only=null,calm=false}={}){
 const renderer=new T.WebGPURenderer({canvas,antialias:false,forceWebGL:webgl||!navigator.gpu,powerPreference:'high-performance'})
 let lost=null,faults=0;renderer.onDeviceLost=i=>{if(i?.reason!=='destroyed')lost?.(i)};{const was=renderer.onError;renderer.onError=e=>{faults++;was.call(renderer,e)}}
 await renderer.init();const real=!!renderer.backend.isWebGPUBackend,release=real&&apple?hasten(renderer.backend.device,3):()=>{}
 renderer.toneMapping=T.NoToneMapping;renderer.setClearColor(0xe9e1dc,1)
 const L=light(renderer,low),scene=new T.Scene,noise=grain(),cam=new T.PerspectiveCamera(24,1,.5,40),it=all(L,scene,low,only);ground(L,scene,low,noise,true)
 const frame=pass(scene,cam,{samples:4}),pic=frame.getTextureNode('output'),glow=halo(pic,.10,.55,1.35),pipe=new T.RenderPipeline(renderer),open_=uniform(1)
 pipe.outputColorTransform=false;{const c=pic.rgb.add(glow.rgb).mul(open_).toVar(),v=uv().sub(.5),dim=smoothstep(.42,.95,length(v)).mul(.16);const o=renderOutput(vec4(c.mul(float(1).sub(dim)),1),T.NeutralToneMapping,T.SRGBColorSpace).rgb.clamp(0,1).toVar();/* a little more depth in the darks */pipe.outputNode=vec4(mix(o,o.mul(o).mul(vec3(3).sub(o.mul(2))),.42),1)}
 // ---- where we look from ----
 let W=1,H=1,tall=false,size=[4,3];const look={x:0,y:0,tx:0,ty:0},aim=new T.Vector3,pitch=()=>(tall?68:61)*Math.PI/180
 const stand=(d,z,ox=0,oy=0)=>{const a=pitch()+oy,b=ox;cam.position.set(Math.sin(b)*Math.cos(a)*d,Math.sin(a)*d,z+Math.cos(b)*Math.cos(a)*d);cam.up.set(0,1,0);cam.lookAt(aim.set(0,0,z));cam.updateMatrixWorld()}
 let dist=9,mid=0
 const fit=()=>{
  // step back until the four corners are inside what is free of the name and the line
  const pad=tall?{x:.94,top:.80,low:-.86}:{x:.93,top:.79,low:-.86},w=size[0]/2+.02,h=size[1]/2+.02,v=new T.Vector3;let a=2,b=40
  const ok=(d,z)=>{stand(d,z);let t=-9,l=9,s=0;for(const[x,Z]of[[-w,-h],[w,-h],[-w,h],[w,h]]){v.set(x,0,Z).project(cam);s=Math.max(s,Math.abs(v.x));t=Math.max(t,v.y);l=Math.min(l,v.y)}return {s,t,l}}
  for(let i=0;i<40;i++){const d=(a+b)/2;let z0=-3,z1=3;for(let j=0;j<24;j++){const z=(z0+z1)/2,q=ok(d,z);(q.t+q.l)/2>(pad.top+pad.low)/2?z1=z:z0=z}mid=(z0+z1)/2;const q=ok(d,mid);q.s<pad.x&&q.t<pad.top&&q.l>pad.low?b=d:a=d}dist=b;stand(dist,mid)
 }
 function resize(w,h,dpr=1){W=w;H=h;const t=w/h<.86;if(t!==tall||resize.first!==1){tall=t;resize.first=1;size=lay(tall).size;L.span(size[0]+1.3,size[1]+1.3)}renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();fit();wake()}
 // ---- the light the dial, the bead and the switch are holding ----
 const day=new Spring(1.5,.9,1),warm=new Spring(2.2,.9,.42),noon=new T.Color(1.98,1.93,1.86),gold=new T.Color(3.35,2.0,1.10),moon=new T.Color(.22,.165,.20),c1=new T.Color
 day.to=1;warm.to=warm.x;it.dial?.start(-3);it.bead?.start(.42)
 const set=()=>{const a=it.dial?it.dial.angle:-Math.PI/4,k=sat(warm.x),d=sat(day.x),el=lerp(56,25,k)*Math.PI/180;U.sun.value.set(Math.sin(a)*Math.cos(el),Math.sin(el),-Math.cos(a)*Math.cos(el));c1.copy(noon).lerp(gold,k*k*(3-2*k));U.beam.value.copy(moon).lerp(c1,d);U.day.value=d;const n=(1-d)**1.4;U.jelly.value.setRGB(2.5*n,.74*n,.40*n);U.bead.value.setRGB(.36*n,1.02*n,.58*n);open_.value=lerp(.98,.485,d)}
 // ---- time ----
 let last=0,until=0,ring=null,first=true,fresh=3;const wake=(s=1.2)=>{until=Math.max(until,performance.now()/1000+s)}
 const hear=(kind,k=1,name='')=>{if(kind)say(kind,k,name)}
 const wave=(name,k=1)=>{const o=at[name].value;ring={x:o.x,z:o.y,t:0,k,hit:new Set([name])};wake(3)}
 function step(dt){
  let on=false;for(const n in it)if(it[n].step(dt,(kind,k)=>{hear(kind,k,n);if(n==='bloom'&&kind==='home')wave('bloom')}))on=true
  if(it.toggle)day.to=it.toggle.on?1:0;if(it.bead)warm.to=it.bead.at;day.step(dt);warm.step(dt);if(!day.still||!warm.still)on=true
  if(ring){ring.t+=dt;const r=ring.t*2.7,h=.085*ring.k*Math.exp(-ring.t*.75)*smooth(0,.12,ring.t);U.wave.value.set(ring.x,ring.z,r,h);on=true;for(const n in it)if(!ring.hit.has(n)&&Math.hypot(at[n].value.x-ring.x,at[n].value.y-ring.z)<r){ring.hit.add(n);const s=it[n].knock?.(ring.k);hear(s||{key:'thock',jelly:'boing',toggle:'rattle',metal:'plop',wrap:'fill',wool:null,bead:'clink',dial:'detent'}[n],.62,n)}if(ring.t>2.4){ring=null;U.wave.value.w=0}}
  look.x+=(look.tx-look.x)*Math.min(1,dt*4);look.y+=(look.ty-look.y)*Math.min(1,dt*4);if(on)fresh=3;return on||Math.abs(look.tx-look.x)+Math.abs(look.ty-look.y)>.0004
 }
 /** Moves everything on to time t (seconds) and draws it. False when nothing has changed and nothing was drawn. */
 function draw(t,{force=false,still=false}={}){
  const dt=Math.min(.05,Math.max(0,t-last));last=t;const on=(still?false:step(dt))||performance.now()/1000<until;if(force||first)fresh=3;if(!on&&!force&&!first){if(calm)return false;if(t-(draw.was||0)<.030)return false}first=false;draw.was=t
  U.time.value=t;if(!calm)U.sway.value=Math.sin(t*.43)*1.1+Math.sin(t*.97+1)*.45;set();stand(dist,mid,look.x*.055,look.y*.030);if(fresh-->0)L.draw();pipe.render();return true
 }
 /** Draws it before anyone sees it, and makes sure that something was drawn. */
 async function begin(){for(let i=0;;i++){renderer._nodes.nodeFrame.update();draw(i*.016,{force:true,still:true});await(real?renderer.backend.device.queue.onSubmittedWorkDone():breathe());if(faults)throw new Error('The browser reported '+faults+' faults while drawing');if(i){draw(i*.016,{force:true,still:true});if(!await blank(canvas))break;if(i>7)throw new Error('Nothing was drawn');await breathe(true)}}release()}
 // ---- fingers ----
 const v=new T.Vector3,o=new T.Vector3
 const ray=(x,y)=>{v.set(x/W*2-1,1-y/H*2,.5).unproject(cam).sub(cam.position).normalize();return v},on=(q,top)=>{const t=(top-cam.position.y)/v.y;o.copy(cam.position).addScaledVector(v,t);return [o.x-at[q].value.x,o.z-at[q].value.y,t]}
 const find=(x,y)=>{ray(x,y);let best=null;for(const n in it){const k=it[n];for(const h of[k.top,k.top*.4,0]){const[a,b,t]=on(n,h),c=k.round,d=Math.hypot(Math.max(Math.abs(a)-k.half+c,0),Math.max(Math.abs(b)-k.half+c,0))-c;if(d<0&&(!best||t<best.t)){best={n,t,a,b,h};break}}}return best}
 const local=(n,x,y,h)=>{ray(x,y);const[a,b]=on(n,h);return [a,b]},fingers=new Map;let over=null,hx=0,hz=0
 const api={renderer,scene,cam,it,L,U,real,first:begin,get tall(){return tall},resize,draw,wake,wave,set lost(f){lost=f},
  find:(x,y)=>find(x,y)?.n??null,
  down(id,x,y){const f=find(x,y);if(!f)return null;const h=f.h;fingers.set(id,{n:f.n,h});const k=it[f.n].down(f.a,f.b);hear(k,1,f.n);if(k==='again')wave(f.n,.8);wake();return f.n},
  move(id,x,y){const f=fingers.get(id);if(!f)return;const[a,b]=local(f.n,x,y,f.h);hear(it[f.n].move?.(a,b),1,f.n);wake()},
  up(id){const f=fingers.get(id);if(!f)return;fingers.delete(id);hear(it[f.n].up?.(),1,f.n);wake()},
  hover(x,y){look.tx=x/W*2-1;look.ty=1-y/H*2;const f=x<0?null:find(x,y);if(over&&over!==f?.n){it[over].hover?.(false,0,0,0,0);over=null}if(f){const same=over===f.n;over=f.n;hear(it[f.n].hover?.(true,f.a,f.b,same?f.a-hx:0,same?f.b-hz:0),.5,f.n);hx=f.a;hz=f.b}wake(.6);return over},
  /** From the keyboard, a switch or a test: press one by name, let it go. */
  press(n,x=0,z=0){const k=it[n].down(x,z);hear(k,1,n);if(k==='again')wave(n,.8);wake()},release(n){hear(it[n].up?.(),1,n);wake()},turn(n,d){const k=it[n];hear(n==='dial'?k.turn(d):(k.nudge?.(d*1.3),'glass'),1,n);wake()},pop(){hear(it.wrap.next(),1,'wrap');wake()},
  /** Where one is on the page, for the real button that sits over it: middle x, y and how big. */
  spot(n){const k=it[n],p=at[n].value,q=[];for(const[a,b]of[[-1,-1],[1,-1],[1,1],[-1,1]]){v.set(p.x+a*k.half,k.top*.6,p.y+b*k.half).project(cam);q.push([(v.x+1)/2*W,(1-v.y)/2*H])}const xs=q.map(a=>a[0]),ys=q.map(a=>a[1]);return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)}},
  advance(dt){step(dt);last+=dt},
  state:()=>({day:day.to,sun:it.dial?.stop,warm:it.bead?.at,left:it.wrap?.left,done:it.bloom?.done}),dispose(){L.dispose();renderer.dispose()}}
 return api
}
