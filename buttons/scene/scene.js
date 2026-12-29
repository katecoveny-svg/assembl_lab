// A board of nine things to press, drawn live with three.js on WebGPU (WebGL 2 where there is no WebGPU yet). Every shape is built in code and
// lit as it goes. things.js has the nine, board.js the slab they sit in, light.js the studio they mirror and how they light one another.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,vec4,mat3,float,uniform,texture,mix,smoothstep,uv,length,dot,max,min,log2,pow,clamp,sRGBTransferOETF,interleavedGradientNoise,screenCoordinate} from 'three/tsl'
import {bloom as halo} from 'three/addons/tsl/display/BloomNode.js'
import {U,at,lay,grain,lerp,sat,smooth,TAU,Spring,NAMES,THICK} from './kit.js'
import {light,studio} from './light.js'
import {board} from './board.js'
import {all} from './things.js'
import {apple,hasten,blank,breathe} from '../../agency-home/showcase/moonrise/ready.js'

/** Light to paper: AgX, the way a film takes a bright thing, with a little more contrast and colour. */
const film=Fn(([c])=>{
 const into=mat3(vec3(.6274,.0691,.0164),vec3(.3293,.9195,.0880),vec3(.0433,.0113,.8956)),inset=mat3(vec3(.856627153315983,.137318972929847,.11189821299995),vec3(.0951212405381588,.761241990602591,.0767994186031903),vec3(.0482516061458583,.101439036467562,.811302368396859)),outset=mat3(vec3(1.1271005818144368,-.1413297634984383,-.14132976349843826),vec3(-.11060664309660323,1.157823702216272,-.11060664309660294),vec3(-.016493938717834573,-.016493938717834257,1.2519364065950405)),back=mat3(vec3(1.6605,-.1246,-.0182),vec3(-.5876,1.1329,-.1006),vec3(-.0728,-.0083,1.1187))
 const x=clamp(log2(max(inset.mul(into.mul(c)),1e-10)).add(12.47393).div(16.5),0,1).toVar(),x2=x.mul(x).toVar(),x4=x2.mul(x2).toVar(),y=x4.mul(x2).mul(15.5).sub(x4.mul(x).mul(40.14)).add(x4.mul(31.96)).sub(x2.mul(x).mul(6.868)).add(x2.mul(.4298)).add(x.mul(.1191)).sub(.00232).max(0).toVar()
 const p=pow(y,vec3(1.30)).mul(1.075).toVar(),l=dot(p,vec3(.2126,.7152,.0722)),q=l.add(p.sub(l).mul(1.30));return clamp(back.mul(pow(max(outset.mul(q),0),vec3(2.2))),0,1)
})
// the i-th of a set of points that fill a square, and a disc, evenly
const spread=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r},disc=i=>{const r=Math.sqrt(spread(i,2)),a=spread(i,3)*TAU;return [Math.cos(a)*r,Math.sin(a)*r]}

export async function open(canvas,{low=false,webgl=false,say=()=>{},only=null,calm=false}={}){
 const renderer=new T.WebGPURenderer({canvas,antialias:false,forceWebGL:webgl||!navigator.gpu,powerPreference:'high-performance'})
 let lost=null,faults=0;renderer.onDeviceLost=i=>{if(i?.reason!=='destroyed')lost?.(i)};{const was=renderer.onError;renderer.onError=e=>{faults++;was.call(renderer,e)}}
 const[,room]=await Promise.all([renderer.init(),studio(low)]);const real=!!renderer.backend.isWebGPUBackend,release=real&&apple?hasten(renderer.backend.device,3):()=>{}
 renderer.toneMapping=T.NoToneMapping;renderer.setClearColor(0xb98f8c,1)
 const L=light(renderer,low,room),scene=new T.Scene,noise=grain(),cam=new T.PerspectiveCamera(22,1,.5,60),ground=board(L,scene,low,noise),it=all(L,scene,low,only,noise)

 // ---- one frame, then what the frames before it have gathered, then the page
 const sheet=(o={})=>new T.RenderTarget(4,4,{type:T.HalfFloatType,format:T.RGBAFormat,generateMipmaps:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,...o}),raw=sheet({samples:4,depthBuffer:true}),kept=[sheet(),sheet()],quad=new T.QuadMesh
 const fresh=texture(raw.texture),before=texture(kept[0].texture),shown=texture(kept[1].texture),part=uniform(1),squeeze=c=>c.div(max(max(c.x,c.y),c.z).mul(.30).add(1)),loosen=c=>c.div(float(1).sub(max(max(c.x,c.y),c.z).mul(.30)).max(.02))
 const mGather=new T.NodeMaterial;mGather.depthTest=mGather.depthWrite=false;mGather.fragmentNode=Fn(()=>vec4(mix(before.rgb,squeeze(fresh.rgb.max(0).min(400)),part),1))()
 const pipe=new T.RenderPipeline(renderer),open_=uniform(1);pipe.outputColorTransform=false
 {const pic=loosen(shown.rgb),glow=halo(vec4(pic,1),low?.05:.07,.45,9),v=uv().sub(.5),dim=smoothstep(.36,.92,length(v.mul(vec2(1,1.06)))).mul(.26),c=pic.add(glow.rgb).mul(open_).mul(float(1).sub(dim));pipe.outputNode=vec4(sRGBTransferOETF(film(c)).add(interleavedGradientNoise(screenCoordinate.xy).sub(.5).mul(1/200)),1)}

 // ---- where we look from ----
 let W=1,H=1,bw=4,bh=4,dpr=1,shape='',size=[4,3];const look={x:0,y:0,tx:0,ty:0},aim=new T.Vector3,PITCH={wide:57,mid:61,slim:63},pitch=()=>PITCH[shape]*Math.PI/180
 const stand=(d,z,ox=0,oy=0)=>{const a=pitch()+oy,b=ox;cam.position.set(Math.sin(b)*Math.cos(a)*d,Math.sin(a)*d,z+Math.cos(b)*Math.cos(a)*d);cam.up.set(0,1,0);cam.lookAt(aim.set(0,0,z));cam.updateMatrixWorld()}
 let dist=9,mid=0
 const fit=()=>{
  // step back until the slab is inside what is free of the name and the line
  const pad={wide:{x:.955,top:.815,low:-.855},mid:{x:.955,top:.835,low:-.865},slim:{x:.965,top:.815,low:-.845}}[shape],w=U.slab.value.x,h=U.slab.value.y,v=new T.Vector3;let a=2,b=50
  const ok=(d,z)=>{stand(d,z);let t=-9,l=9,s=0;for(const[x,y,Z]of[[-w,0,-h],[w,0,-h],[-w,0,h],[w,0,h],[-w,-THICK,h],[w,-THICK,h]]){v.set(x,y,Z).project(cam);s=Math.max(s,Math.abs(v.x));t=Math.max(t,v.y);l=Math.min(l,v.y)}return {s,t,l}}
  cam.clearViewOffset();for(let i=0;i<40;i++){const d=(a+b)/2;let z0=-3,z1=3;for(let j=0;j<24;j++){const z=(z0+z1)/2,q=ok(d,z);(q.t+q.l)/2>(pad.top+pad.low)/2?z1=z:z0=z}mid=(z0+z1)/2;const q=ok(d,mid);q.s<pad.x&&q.t<pad.top&&q.l>pad.low?b=d:a=d}dist=b;stand(dist,mid)
 }
 let ease=1,easing=1,close=null;const room_=()=>{raw.setSize(Math.max(4,Math.round(bw*easing)),Math.max(4,Math.round(bh*easing)))}
 function resize(w,h,r=1){W=w;H=h;dpr=r;const s=w/h>1.02?'wide':w/h>.60?'mid':'slim';if(s!==shape){shape=s;size=lay(s).size;ground.lay(s);L.span(U.slab.value.x*2+1.0,U.slab.value.y*2+1.0);for(const n in it)it[n].laid?.(s)}renderer.setPixelRatio(r);renderer.setSize(w,h,false);bw=canvas.width;bh=canvas.height;for(const k of kept)k.setSize(bw,bh);room_();cam.aspect=w/h;cam.updateProjectionMatrix();fit();wake()}

 // ---- the light the dial, the bead and the switch are holding ----
 const day=new Spring(1.5,.9,1),warm=new Spring(2.2,.9,.42),noon=new T.Color(8.4,8.0,7.5),gold=new T.Color(14.5,8.6,4.5),moon=new T.Color(.34,.30,.46),clear=new T.Color(1,1,1),amber=new T.Color(1.06,.86,.66),dusk=new T.Color(.040,.034,.052),c1=new T.Color
 day.to=1;warm.to=warm.x;it.dial?.start(-3);it.bead?.start(.42)
 const set=()=>{const a=it.dial?it.dial.angle:-Math.PI/4,k=sat(warm.x),d=sat(day.x),el=lerp(58,26,k)*Math.PI/180,g=k*k*(3-2*k);U.sun.value.set(Math.sin(a)*Math.cos(el),Math.sin(el),-Math.cos(a)*Math.cos(el));c1.copy(noon).lerp(gold,g);U.beam.value.copy(moon).lerp(c1,d);U.sky.value.copy(dusk).lerp(c1.copy(clear).lerp(amber,g),d);U.turn.value=(a+Math.PI/4)/TAU;U.day.value=d;const n=(1-d)**1.4;U.jelly.value.setRGB(3.6*n,.62*n,.34*n);U.bead.value.setRGB(.55*n,1.9*n,1.0*n);open_.value=lerp(.95,.325,d)}

 // ---- time ----
 const GATHER=low?14:48;let last=0,until=0,ring=null,first=true,got=0,moved=true,wind=0,windy=0,blew=0;const wake=(s=.25)=>{until=Math.max(until,performance.now()/1000+s);windy=0}
 const hear=(kind,k=1,name='')=>{if(kind)say(kind,k,name)}
 const wave=(name,k=1)=>{const o=at[name].value;ring={x:o.x,z:o.y,t:0,k,hit:new Set([name])};wake(3)}
 function step(dt){
  let on=false;for(const n in it)if(it[n].step(dt,(kind,k)=>{hear(kind,k,n);if(n==='bloom'&&kind==='home')wave('bloom')}))on=true
  if(it.toggle)day.to=it.toggle.on?1:0;if(it.bead)warm.to=it.bead.at;day.step(dt);warm.step(dt);if(!day.rest()||!warm.rest())on=true
  if(ring){ring.t+=dt;const r=ring.t*2.7,h=.085*ring.k*Math.exp(-ring.t*.75)*smooth(0,.12,ring.t);U.wave.value.set(ring.x,ring.z,r,h);on=true;for(const n in it)if(!ring.hit.has(n)&&Math.hypot(at[n].value.x-ring.x,at[n].value.y-ring.z)<r){ring.hit.add(n);const s=it[n].knock?.(ring.k);hear(s||{key:'thock',jelly:'boing',toggle:'rattle',metal:'plop',wrap:'fill',wool:null,bead:'clink',dial:'detent'}[n],.62,n)}if(ring.t>2.4){ring=null;U.wave.value.w=0}}
  look.x+=(look.tx-look.x)*Math.min(1,dt*7);look.y+=(look.ty-look.y)*Math.min(1,dt*7);if(Math.abs(look.tx-look.x)+Math.abs(look.ty-look.y)>.002)on=true;return on
 }
 // a breath of wind in the leaves outside, now and then, and then it is still
 const blow=(t,dt)=>{if(calm)return false;windy+=dt;const w=windy%26,k=smooth(0,1.5,w)*smooth(7,4,w);if(k<=0&&wind<.002){wind=0;return false}wind+=(k-wind)*Math.min(1,dt*2);blew+=dt*(.25+wind);U.sway.value=(Math.sin(blew*1.3)*1.1+Math.sin(blew*2.9+1)*.45)*wind;return true}
 // how long the graphics card itself takes over a frame: from handing it the work until it says it is done
 const times=[],timer=T.GPUTimer?new T.GPUTimer(renderer):null;let asked=0;const done=()=>{if(real)return renderer.backend.device.queue.onSubmittedWorkDone();const gl=renderer.backend.gl,s=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();return new Promise(ok=>{const see=()=>{if(gl.isContextLost()||gl.getSyncParameter(s,gl.SYNC_STATUS)===gl.SIGNALED){gl.deleteSync(s);ok()}else setTimeout(see,1)};see()})}
 const note=ms=>{times.push(ms);if(times.length<15)return;times.sort((a,b)=>a-b);const m=api.took=times[7];times.length=0;const least=dpr>1?1.5/dpr:1;if(m>18)ease=Math.max(least,ease-.08);else if(m<10)ease=Math.min(1,ease+.08)}
 const time=()=>{if(asked)return ()=>{};asked=1;const t=performance.now();try{timer?.begin()}catch{}return ()=>{let p;try{p=timer?.end()}catch{}Promise.resolve(p).then(r=>r?note(r.delta):done().then(()=>note(performance.now()-t))).catch(()=>{}).then(()=>{asked=0})}}
 /** Moves everything on to time t (seconds) and draws it. False when nothing has changed and nothing was drawn. */
 function draw(t,{force=false,still=false,gather=false}={}){
  const dt=Math.min(.05,Math.max(0,t-last));last=t;const on=(still?false:step(dt))||performance.now()/1000<until,gust=still?false:blow(t,dt)
  if(on||first||force&&!gather){got=0;moved=true}else if(moved){got=0;moved=false}else if(gust)got=Math.min(got,10);else if(got>=GATHER&&!gather)return false
  first=false;const timed=moved&&!still?time():null,e=moved?ease:1;if(e!==easing){easing=e;room_()}
  U.time.value=t;set();stand(dist,mid,look.x*.050,look.y*.028);close?.(cam);U.tick.value=got%64;const n=got%240;if(n)cam.setViewOffset(bw,bh,spread(n,2)-.5,spread(n,3)-.5,bw,bh);else cam.clearViewOffset()
  L.draw(n?disc(n):null);renderer.setRenderTarget(raw);renderer.render(scene,cam);part.value=1/(got+1);before.value=kept[0].texture;quad.material=mGather;renderer.setRenderTarget(kept[1]);quad.render(renderer);renderer.setRenderTarget(null);shown.value=kept[1].texture;pipe.render();kept.reverse();got++
  cam.clearViewOffset();timed?.();return true
 }
 /** Draws it before anyone sees it, and makes sure that something was drawn. */
 async function begin(){for(let i=0;;i++){renderer._nodes.nodeFrame.update();draw(i*.016,{force:true,still:true});await(real?renderer.backend.device.queue.onSubmittedWorkDone():breathe());if(faults)throw new Error('The browser reported '+faults+' faults while drawing');if(i){draw(i*.016,{force:true,still:true});if(!await blank(canvas))break;if(i>7)throw new Error('Nothing was drawn');await breathe(true)}}release()}

 // ---- fingers ----
 const v=new T.Vector3,o=new T.Vector3,half=k=>typeof k.half==='number'?[k.half,k.half]:k.half
 const ray=(x,y)=>{v.set(x/W*2-1,1-y/H*2,.5).unproject(cam).sub(cam.position).normalize();return v},on=(q,top)=>{const t=(top-cam.position.y)/v.y;o.copy(cam.position).addScaledVector(v,t);return [o.x-at[q].value.x,o.z-at[q].value.y,t]}
 const find=(x,y)=>{ray(x,y);let best=null;for(const n in it){const k=it[n],[hx,hz]=half(k);for(const h of[k.top,k.top*.4,0]){const[a,b,t]=on(n,h),c=k.round,d=Math.hypot(Math.max(Math.abs(a)-hx+c,0),Math.max(Math.abs(b)-hz+c,0))-c;if(d<0&&(!best||t<best.t)){best={n,t,a,b,h};break}}}return best}
 const local=(n,x,y,h)=>{ray(x,y);const[a,b]=on(n,h);return [a,b]},fingers=new Map;let over=null,hx=0,hz=0
 const api={renderer,scene,cam,it,L,U,real,first:begin,took:0,get ease(){return ease},get shape(){return shape},get tall(){return shape!=='wide'},get got(){return got},resize,draw,wake,wave,set lost(f){lost=f},
  find:(x,y)=>find(x,y)?.n??null,
  down(id,x,y){const f=find(x,y);if(!f)return null;const h=f.h;fingers.set(id,{n:f.n,h});const k=it[f.n].down(f.a,f.b);hear(k,1,f.n);if(k==='again')wave(f.n,.8);wake();return f.n},
  move(id,x,y){const f=fingers.get(id);if(!f)return;const[a,b]=local(f.n,x,y,f.h);hear(it[f.n].move?.(a,b),1,f.n);wake()},
  up(id){const f=fingers.get(id);if(!f)return;fingers.delete(id);hear(it[f.n].up?.(),1,f.n);wake()},
  hover(x,y){look.tx=x<0?look.tx:x/W*2-1;look.ty=x<0?look.ty:1-y/H*2;const f=x<0?null:find(x,y);if(over&&over!==f?.n){it[over].hover?.(false,0,0,0,0);over=null}if(f){const same=over===f.n;over=f.n;hear(it[f.n].hover?.(true,f.a,f.b,same?f.a-hx:0,same?f.b-hz:0),.5,f.n);hx=f.a;hz=f.b}wake(.12);return over},
  /** From the keyboard, a switch or a test: press one by name, let it go. */
  press(n,x=0,z=0){const k=it[n].down(x,z);hear(k,1,n);if(k==='again')wave(n,.8);wake()},release(n){hear(it[n].up?.(),1,n);wake()},turn(n,d){const k=it[n];hear(n==='dial'?k.turn(d):(k.nudge?.(d*1.3),'glass'),1,n);wake()},pop(){hear(it.wrap.next(),1,'wrap');wake()},
  /** Where one is on the page, for the real button that sits over it: middle x, y and how big. */
  spot(n){const k=it[n],p=at[n].value,q=[],[hx,hz]=half(k);for(const[a,b]of[[-1,-1],[1,-1],[1,1],[-1,1]]){v.set(p.x+a*hx,k.top*.6,p.y+b*hz).project(cam);q.push([(v.x+1)/2*W,(1-v.y)/2*H])}const xs=q.map(a=>a[0]),ys=q.map(a=>a[1]);return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)}},
  advance(dt){step(dt);last+=dt},
  /** The picture as it stands, gathered from n frames: a bitmap of all of it, or of one part. */
  async picture(n=GATHER,...part){const t=last;draw(t,{force:true,still:true});for(let i=1;i<n;i++){draw(t,{still:true,gather:true});if(i%8===7)await done()}return createImageBitmap(canvas,...part)},
  /** For looking closely: move the camera. */
  eye(name,near=3){const p=name&&at[name]?.value;close=p?c=>{c.position.x+=p.x;c.position.z+=p.y-mid;c.updateMatrixWorld()}:null;cam.zoom=p?near:1;cam.updateProjectionMatrix();wake()},
  /** For checking: one of the pictures the light is worked out from. */
  peek(name,k=1){const m=new T.NodeMaterial;m.fragmentNode=vec4(sRGBTransferOETF(texture(L.rt[name].texture,uv()).rgb.mul(k).clamp(0,1)),1);quad.material=m;renderer.setRenderTarget(null);quad.render(renderer)},
 state:()=>({day:day.to,sun:it.dial?.stop,warm:it.bead?.at,left:it.wrap?.left,done:it.bloom?.done}),dispose(){L.dispose();renderer.dispose()}}
 return api
}
