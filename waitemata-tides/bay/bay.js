// Cheltenham Beach with the tide at the height the tables give, drawn live with three.js on WebGPU (WebGL 2 where there is no WebGPU yet).
import * as T from 'three/webgpu'
import {pass,vec2,vec3,vec4,float,uniform,texture,screenUV,clamp as hold,log2,renderOutput,mix,smoothstep,positionWorld,cameraPosition,normalize,Fn,max,dot} from 'three/tsl'
import {bloom} from 'three/addons/tsl/display/BloomNode.js'
import {sky as fetchSky,heaven} from './heaven.js'
import {land as fetchLand,across} from './land.js'
import {survey,surfaces,beach} from './beach.js'
import {water} from './tide.js'
import {afloat,launch} from './afloat.js'
import {night,stars} from './night.js'
import {hour,toward} from './hours.js'
import {sunPosition,moonPosition,STATION} from '../tide.js'
import {grain} from './grain.js'
import {apple,hasten,blank,facing,breathe} from '../../agency-home/showcase/moonrise/ready.js'

const ISSUE='?r=bay1',clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,smooth=x=>clamp(x)**2*(3-2*clamp(x))
// Where you can stand. The first is on the sand at the top of the beach; the last is as high as a drone would hang.
const LOW={f:-1,y:null,line:.36},HIGH={f:-40,y:46,line:.27}

export async function open(canvas,{low=false,webgl=false,time=Date.now()/1000,level=1.6,wet=2,strand=3,rise=.35,near=true}={}){
 let scene=null,plain=webgl||!navigator.gpu,used=false,over=false,falls=0,going=false,size=null
 const began=performance.now(),said=[],note=x=>{said.push(x);if(said.length>6)said.shift()},after=()=>((performance.now()-began)/1000).toFixed(1)+' s'
 const ask={time,level,wet,strand,rise,yaw:0,high:-9,low:-9,lines:0,still:false,quality:1}
 async function start(){
  for(;;){
   if(used){const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;api.canvas=next}
   used=true;let s=null
   try{s=await stage(canvas,{low,webgl:plain,ask,near,fell});if(size)s.resize(...size);await s.first();if(over)throw new Error('Closed');note((s.real?'WebGPU':'WebGL 2')+' on show after '+after());return s}
   catch(e){s?.dispose();note((plain?'WebGL 2':'WebGPU')+' stopped: '+String(e?.message||e).slice(0,140));if(plain||over)throw e;console.warn('WebGPU did not hold here, so this is WebGL 2',e);plain=true}
  }
 }
 async function fell(e,gone=false){
  if(over||going||!scene)return
  const was=scene;scene=null;going=true;note('lost after '+after()+': '+String(e?.message||e).slice(0,140));try{was.dispose()}catch{}
  if(!gone||falls>0)plain=true
  try{if(++falls>3)throw e;await facing();scene=await start();going=false}catch(x){going=false;api.lost?.(x)}
 }
 const api={canvas,ask,
  set(x){Object.assign(ask,x)},
  draw(t){if(!scene)return false;try{scene.draw(t);return true}catch(e){console.warn('A frame could not be drawn',e);fell(e);return false}},
  resize(...a){size=a;scene?.resize(...a)},spot:(x,y)=>scene?.spot(x,y)??null,project:(x,y,z)=>scene?.project(x,y,z)??null,at:(x,f)=>scene?.at(x,f)??0,across:f=>scene?.across(f)??1,markAt:(k,x)=>scene?.markAt(k,x)??null,get post(){return scene?.post},
  get report(){return said.join('\n')},get renderer(){return scene?.renderer},get full(){return scene?.full},get real(){return !!scene?.real},get pixels(){return scene?.pixels},dispose(){over=true;scene?.dispose();scene=null}}
 scene=await start();return api
}

async function stage(canvas,{low,webgl,ask,near,fell}){
 const here=new URL('./',import.meta.url).href,vivid=!low&&!webgl&&matchMedia('(dynamic-range: high)').matches
 const renderer=new T.WebGPURenderer({canvas,antialias:false,forceWebGL:webgl,powerPreference:'high-performance',...(vivid?{outputType:T.HalfFloatType}:{})})
 const skies={},fetching={},sky_=n=>fetching[n]??=fetchSky(here+'sky/',n,ISSUE).then(s=>skies[n]=s)
 const now=()=>{const s=sunPosition(ask.time),m=moonPosition(ask.time);return {s,m,h:hour(s.alt)}}
 const first_=now().h,need=[...new Set([first_.t<1?first_.a:first_.b,first_.t>0?first_.b:first_.a])]
 const arriving=Promise.all([Promise.all(need.map(sky_)),fetchLand(here+'data/',ISSUE),survey(here+'data/',ISSUE),surfaces(here+'data/',['flat',...(near?['near']:[]),'rippled','wet','dry'],ISSUE),launch(here+'data/',ISSUE).catch(()=>null),stars(here+'sky/',ISSUE).catch(()=>new Uint16Array(0))]);arriving.catch(()=>{})
 let gone=null,faults=0,closed=false
 const said=renderer.onError;renderer.onError=e=>{faults++;said.call(renderer,e)}
 renderer.onDeviceLost=info=>{if(closed||info?.reason==='destroyed')return;gone=new Error('The graphics were taken back: '+(info?.message||''));fell(gone,true)}
 await renderer.init()
 const real=!!renderer.backend.isWebGPUBackend
 if(real){const d=renderer.backend.device,was=d.createRenderPipelineAsync;d.createRenderPipelineAsync=x=>was.call(d,x).catch(e=>{faults++;throw e})}
 const release=real&&apple?hasten(renderer.backend.device,3):()=>{}
 renderer.toneMapping=T.NoToneMapping;renderer.setClearColor(0,1)
 const [,strip,ground,skin,hull,list]=await arriving,noise=grain()
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(40,1,.2,9000),under=new T.PerspectiveCamera(40,1,.2,9000),sky=heaven(skies[need[0]])
 sky.blot=q=>texture(noise,q).r
 const dome=new T.Mesh(new T.SphereGeometry(7000,48,32),new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false}));dome.material.fog=false;dome.material.colorNode=sky.look(normalize(positionWorld.sub(cameraPosition)),0);dome.frustumCulled=false;dome.renderOrder=5;scene.add(dome)
 const isles=across(scene,sky,strip);sky.far=isles.inWater
 // Whatever stands on the water is drawn once more from underneath, and broken up by the waves in front of it.
 const glass=new T.RenderTarget(4,4,{type:T.HalfFloatType,samples:low?0:4,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const mirror=(lean,far,rough)=>Fn(()=>{const base=vec2(screenUV.x,screenUV.y.oneMinus()),push=lean.mul(vec2(.20,.80)).mul(hold(float(12).div(far),.06,.85)),reach=rough.mul(.35).add(.0015),lod=hold(log2(rough.mul(60).add(1)),0,4);let c=vec4(0);for(const[o,k]of[[-1,.18],[-.35,.32],[.35,.32],[1,.18]])c=c.add(texture(glass.texture,base.add(push).add(vec2(0,reach.mul(o)))).level(lod).mul(k));return c})()
 const sand=beach(scene,sky,noise,ground,skin,low,mirror),sea=water(scene,sky,noise,sand,mirror),fleet=afloat(scene,sky,noise,sand,hull),dark=night(scene,sky,list)
 const frame=pass(scene,cam,{samples:4}),light=frame.getTextureNode('output'),halo=bloom(light,.02,.42,1.6),expose=uniform(1.08),room=uniform(vivid?1.22:1)
 const pipe=new T.RenderPipeline(renderer);pipe.outputColorTransform=false
 // Keep a highlight's own colour as it rolls off.
 const tone=Fn(([c])=>{const x=c.mul(expose).toVar(),peak=max(max(x.r,x.g),x.b),span=room.sub(.62),to=peak.greaterThan(.62).select(room.sub(span.mul(span).div(peak.sub(.62).add(span))),peak),y=x.mul(to.div(max(peak,.0001)));return mix(y,vec3(to),smoothstep(1.4,7,peak).mul(.22))})
 pipe.outputNode=renderOutput(vec4(tone(light.rgb.add(halo.rgb)),1),T.NoToneMapping,T.SRGBColorSpace,true)

 let w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight,dpr=0,lit=null
 // As fine as the screen, up to 2 (2.25 on a phone). `ask.ratio` is the page's own rule for a card that cannot keep up.
 const most=(W,H)=>Math.min(devicePixelRatio||1,low?2.25:2,Math.sqrt((low?2600000:5300000)/(W*H)))
 function resize(width=w,height=h){
  const ratio=Math.min(most(width,height),ask.ratio||9);if(width===w&&height===h&&ratio===dpr)return
  w=width;h=height;dpr=ratio;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);glass.setSize(Math.round(w*dpr*(low?.5:.7)),Math.round(h*dpr*(low?.5:.7)))
 }
 // The light follows the time, and is only worked out again when that has moved.
 function dawn(){
  const {s,m,h:o}=now(),key=[s.alt.toFixed(2),s.az.toFixed(1),Object.keys(skies).length].join();if(key===lit)return;lit=key
  const A=skies[o.a],B=skies[o.b];if(!A&&o.t<1)sky_(o.a).catch(()=>{});if(!B&&o.t>0)sky_(o.b).catch(()=>{})
  const a=A||B||Object.values(skies)[0],b=B||A||Object.values(skies)[0],tint=new T.Color(...o.tint),top=sky.between(a,b,A&&B?o.t:B?1:0,o.up,tint,lerp(.55,.42,o.low))
  // Once the sun has gone, what light there is comes from the moon, if it is up.
  const byMoon=s.alt<-6?smooth((m.alt+1)/9)*m.frac*smooth((-6-s.alt)/5):0,way=byMoon>0?toward(m.alt,m.az):toward(s.alt,s.az),beam=byMoon>0?[.072,.088,.115].map(x=>x*byMoon):o.sun
  sky.sun.value.set(...way);sky.sunlight.value.setRGB(...beam);sky.glow.value.setRGB(...beam).multiplyScalar(byMoon>0?1.3:.55);dark.dark.value=o.night;dark.at(ask.time,STATION.lat,STATION.lon,toward(m.alt,m.az),toward(s.alt,s.az));dark.group.visible=o.night>.01||m.alt>0
  const flat=[0,1,2].map(i=>top[i]+beam[i]*Math.max(0,sky.sun.value.y));sky.bounce.value.setRGB(...flat.map((x,i)=>x*[.30,.26,.20][i]));sky.clear.value=1/lerp(27000,18000,o.low)
  sea.scatter.value.setRGB(.020,.086,.126);sea.silver.value=byMoon>0?1:0
 }
 const height=()=>{const r=clamp(ask.rise),ground=sand.at(0,LOW.f)+1.65,y=ground*(HIGH.y/ground)**r;return {y,f:lerp(LOW.f,HIGH.f,r**1.3),line:lerp(LOW.line,HIGH.line,r)}}
 function pose(t){
  const c=height(),tall=w<=h,drift=ask.still?0:1,focal=tall?Math.max(h*.98,w*1.75):Math.max(w*.80,h*1.02)
  cam.position.set(Math.sin(t*.043)*.55*drift,c.y+Math.sin(t*.071)*.05*drift,-c.f);cam.rotation.set(0,ask.yaw,0);cam.aspect=w/h;cam.fov=2*Math.atan(h/2/focal)*180/Math.PI
  cam.setViewOffset(w,h,0,(.5-c.line)*h,w,h);cam.updateMatrixWorld()
  const face=Math.max(ask.level,sand.at(fleet.post.x,fleet.post.f)+.02);under.copy(cam,false);under.position.y=2*face-cam.position.y;under.setViewOffset(w,h,0,-(.5-c.line)*h,w,h);under.updateMatrixWorld();return focal
 }
 let since=0,last=-1
 function draw(t){
  const dt=last<0?.016:clamp(t-last,.001,.05);last=t;since+=dt;dawn();const focal=pose(since)
  sand.level.value=ask.level;sand.wet.value=Math.max(ask.wet,ask.level+.05);sand.strand.value=ask.strand;sand.mark(ask.high,ask.low);sand.lines.value=ask.lines;sand.fat.value=Math.max(1,dpr);sand.clock.value=since;sea.mesh.position.set(cam.position.x,ask.level,cam.position.z);sea.pixel.value=1/(focal*dpr);sea.step(since);fleet.step(since,ask.level);dark.pixel.value=sea.pixel.value;dark.clock.value=since
  dome.visible=isles.mesh.visible=sand.mesh.visible=sea.mesh.visible=false;const was=dark.group.visible;dark.group.visible=false;fleet.low.value=1;renderer.setClearColor(0,0);renderer.setRenderTarget(glass);renderer.render(scene,under);renderer.setRenderTarget(null);renderer.setClearColor(0,1)
  dome.visible=isles.mesh.visible=sand.mesh.visible=sea.mesh.visible=true;dark.group.visible=was;fleet.low.value=0
  pipe.render()
 }
 const check=()=>{if(gone)throw gone;if(closed)throw new Error('Closed')},count=()=>renderer._nodes.nodeFrame.update()
 async function rehearse(act){
  const asked=[],depth=renderer.depth;count()
  renderer.render=(s,c)=>{const to=renderer.getRenderTarget();renderer.depth=to?to.depthBuffer:depth;asked.push(renderer.compileAsync(s,c));renderer.depth=depth}
  try{act()}finally{delete renderer.render}
  await Promise.all(asked);check()
 }
 async function first(){
  resize();dawn();pose(0);sea.mesh.position.y=ask.level;await rehearse(()=>draw(0))
  for(let i=0;;i++){
   count();draw(i*.016);await(real?renderer.backend.device.queue.onSubmittedWorkDone():breathe());check()
   if(faults)throw new Error('The browser reported '+faults+' faults while drawing')
   if(i){count();draw(i*.016);if(!await blank(canvas))break;if(i>7)throw new Error('Nothing was drawn');await breathe(true)}
  }
  release()
 }
 // the place on the sand under a point of the screen
 const ray=new T.Raycaster()
 function spot(a,b){
  ray.setFromCamera(new T.Vector2(2*a-1,1-2*b),cam);const o=ray.ray.origin,d=ray.ray.direction;if(d.y>-.004)return null
  let k=0,step=.5;for(let i=0;i<4000;i++){k+=step;const x=o.x+d.x*k,y=o.y+d.y*k,f=-(o.z+d.z*k);if(Math.abs(x)>383||f>462)return null;if(f>-47&&y<=sand.at(x,f)){let lo=k-step,hi=k;for(let j=0;j<14;j++){const m=(lo+hi)/2,X=o.x+d.x*m,F=-(o.z+d.z*m);if(o.y+d.y*m<=sand.at(X,F))hi=m;else lo=m}return {x:o.x+d.x*hi,f:-(o.z+d.z*hi),h:sand.at(o.x+d.x*hi,-(o.z+d.z*hi))}}step=Math.min(4,step*1.02)}
  return null
 }
 const v=new T.Vector3(),project=(x,y,z)=>{v.set(x,y,z).project(cam);return {x:(v.x+1)/2*w,y:(1-v.y)/2*h,behind:v.z>1}}
 function dispose(){closed=true;release();fleet.dispose();dark.dispose();glass.dispose();scene.traverse(o=>{o.geometry?.dispose?.();o.material?.dispose?.()});for(const s of Object.values(skies))s.dispose();for(const t of Object.values(skin))t.dispose();pipe.dispose?.();renderer.dispose()}
 return {draw,resize,first,spot,project,at:sand.at,post:fleet.post,markAt:sand.markAt,across:f=>{const c=height(),focal=w<=h?Math.max(h*.98,w*1.75):Math.max(w*.80,h*1.02);return (f-c.f)*w/focal},dispose,real,renderer,get full(){return most(w,h)},get pixels(){return [Math.round(w*dpr),Math.round(h*dpr),dpr]}}
}
