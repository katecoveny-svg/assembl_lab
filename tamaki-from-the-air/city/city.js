// Central Auckland as the 2024 laser survey measured it, drawn live with three.js on WebGPU (WebGL 2 where there is no WebGPU yet).
import * as T from 'three/webgpu'
import {pass,vec2,vec3,vec4,float,uniform,texture,renderOutput,mix,smoothstep,positionWorld,cameraPosition,normalize,Fn,max,attribute} from 'three/tsl'
import {bloom} from 'three/addons/tsl/display/BloomNode.js'
import {sky as fetchSky,heaven} from './sky.js'
import {shade as makeShade,BLOCK} from './shade.js'
import {open as openTown,build,unzip,MID} from './town.js'
import {facade} from './walls.js'
import {quay,round,land} from './ground.js'
import {trees as makeTrees} from './trees.js'
import {water,SEA} from './harbour.js'
import {marks} from './marks.js'
import {boats} from './afloat.js'
import {route} from './flight.js'
import {grid,meet,hours,which,crown} from './place.js'
import {grain} from '../../waitemata-tides/bay/grain.js'
import {hour,toward} from './hours.js'
import {sunPosition,moonPosition} from '../../waitemata-tides/tide.js'
import {apple,hasten,blank,facing,breathe} from '../../agency-home/showcase/moonrise/ready.js'

const ISSUE='?r=city1',clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,smooth=x=>clamp(x)**2*(3-2*clamp(x))

// `home` is where data/ and sky/ are, for a page elsewhere that puts this city in its own bundle (auckland/buses). That page also sets
// `air` (how thick the haze is, 1 as here), `bright` (how far the picture is opened up, 1 as here) and `trees` (0 to 1: they sink away as you pull
// right out, where the photograph has them already), and leaves out the `trunks` unless it is down among them.
// `paint` may change the sky before anything is coloured by it, and add boats (auckland/fireworks).
export async function open(canvas,{low=false,webgl=false,time=Date.now()/1000,along=0,rise=1,tick=null,home=null,paint=null}={}){
 let scene=null,plain=webgl||!navigator.gpu,used=false,over=false,falls=0,going=false,size=null
 const began=performance.now(),said=[],PARTS=17;let parts=0;const got=()=>tick?.(Math.min(1,++parts/PARTS)),note=x=>{said.push(x);if(said.length>8)said.shift()},after=()=>((performance.now()-began)/1000).toFixed(1)+' s'
 const ask={time,along,rise,yaw:0,pitch:0,still:false,quality:1,chosen:-1,more:0,air:1,bright:1,trees:1,trunks:true}
 async function start(){
  for(;;){
   if(used){const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;api.canvas=next}
   used=true;let s=null
   try{s=await stage(canvas,{low,webgl:plain,ask,fell,got,home,paint,note:x=>{got();note(x+' '+after())}});if(size)s.resize(...size);await s.first();if(over)throw new Error('Closed');note((s.real?'WebGPU':'WebGL 2')+' on show after '+after());return s}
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
  resize(...a){size=a;scene?.resize(...a)},pick:async(u,v)=>scene?await scene.pick(u,v):null,hours:async(...a)=>scene?await scene.hours(...a):[],project:(x,y,z)=>scene?.project(x,y,z)??null,get buildings(){return scene?.buildings??[]},get one(){return scene?.one},
  get report(){return said.join('\n')},get renderer(){return scene?.renderer},get full(){return scene?.full},get stage(){return scene},get real(){return !!scene?.real},get pixels(){return scene?.pixels},dispose(){over=true;scene?.dispose();scene=null}}
 scene=await start();return api
}

// more boats than the survey found, for a page that wants them
const more=(B,add)=>{if(!add?.length)return B;const o={};for(const k in B)o[k]=[...B[k],...add.map(b=>b[k])];return o}

async function stage(canvas,{low,webgl,ask,fell,note,got,home,paint}){
 const here=home??new URL('./',import.meta.url).href,vivid=!low&&!webgl&&matchMedia('(dynamic-range: high)').matches,s_=low?'-s':''
 const renderer=new T.WebGPURenderer({canvas,antialias:false,forceWebGL:webgl,powerPreference:'high-performance',...(vivid?{outputType:T.HalfFloatType}:{})})
 const get=async n=>{const r=await fetch(here+'data/'+n+ISSUE);if(!r.ok)throw new Error(n+' '+r.status);return unzip(r)}
 // AVIF is a third of the weight; the few browsers without it get a smaller WebP
 const picture=async(n,srgb=true)=>{const L=new T.TextureLoader(),one=u=>L.loadAsync(here+'data/'+u+ISSUE);let t;try{t=await one(n+s_+'.avif')}catch{t=await one(n+'-s.webp')}t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=8;t.needsUpdate=true;return t}
 const skies={},fetching={},sky_=n=>fetching[n]??=fetchSky(here+'sky/',n,low,'?r=city2').then(s=>skies[n]=s)
 const now=()=>{const s=sunPosition(ask.time),m=moonPosition(ask.time);return {s,m,h:hour(s.alt)}}
 const first_=now().h,need=[...new Set([first_.t<1?first_.a:first_.b,first_.t>0?first_.b:first_.a])]
 const arriving=Promise.all([Promise.all(need.map(sky_)),get('town.bin'),get('light.bin'),get('trees'+s_+'.bin'),get('quay.bin'),get('round.bin'),get('marks.bin'),get('trunks.bin'),picture('city'),picture('suburbs'),picture('hills'),new T.TextureLoader().loadAsync(here+'data/shade.avif'+ISSUE).catch(()=>null)].map(p=>p.then(v=>{got();return v})));arriving.catch(()=>{})
 let gone=null,faults=0,closed=false
 const said=renderer.onError;renderer.onError=e=>{faults++;said.call(renderer,e)}
 renderer.onDeviceLost=info=>{if(closed||info?.reason==='destroyed')return;gone=new Error('The graphics were taken back: '+(info?.message||''));fell(gone,true)}
 await renderer.init()
 const real=!!renderer.backend.isWebGPUBackend
 if(real){const d=renderer.backend.device,was=d.createRenderPipelineAsync;d.createRenderPipelineAsync=x=>was.call(d,x).catch(e=>{faults++;throw e})}
 const release=real&&apple?hasten(renderer.backend.device,3):()=>{}
 renderer.toneMapping=T.NoToneMapping;renderer.setClearColor(0,1)
 const [,town,light,leaves,edge,far,models,stems,cityMap,suburbs,hills,openMap]=await arriving;note('here')
 const noise=grain(),scene=new T.Scene(),cam=new T.PerspectiveCamera(40,1,3,90000),under=new T.PerspectiveCamera(40,1,3,90000),sky=heaven(skies[need[0]]),night=uniform(0),rise=uniform(1),own=paint?.({sky,noise,scene,renderer,low})??null
 const open_=openMap??new T.DataTexture(new Uint8Array([200,200,200,255]),1,1);open_.colorSpace=T.NoColorSpace;open_.flipY=false;open_.needsUpdate=true
 const dome=new T.Mesh(new T.SphereGeometry(80000,48,32),new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false}));dome.material.fog=false;dome.material.colorNode=sky.look(normalize(positionWorld.sub(cameraPosition)),0);dome.frustumCulled=false;dome.renderOrder=5;scene.add(dome)
 const shade=makeShade(renderer,sky,low?4:2),q=quay(edge),R=round(far,low),look=land(scene,sky,shade,noise,{edge:q,round:R,city:cityMap,open:open_,suburbs,hills,night});note('ground')
 shade.prepare((p,h)=>look.photo(p),look.lamp);await breathe()
 // buildings come up from the wharves inland
 const vis=light;for(let i=0;i<vis.length;i++)vis[i]=Math.min(255,vis[i]*10)
 const B=build(openTown(town),{vis,when:(x,z,b)=>clamp(.80*clamp(Math.hypot(x+120,z+900)/2900)**.8+((b*7919)%97)/97*.10)}),tg=new T.BufferGeometry();tg.setAttribute('position',new T.BufferAttribute(B.position,3));tg.setAttribute('wall',new T.BufferAttribute(B.wall,4,true));tg.setAttribute('mark',new T.BufferAttribute(B.mark,4,true));tg.setIndex(new T.BufferAttribute(B.index,1));note('buildings')
 await breathe()
 const front=facade({sky,shade,photo:look.photo,lamp:look.lamp,noise,night,rise,low}),houses=B.runs.map(r=>{const g=new T.BufferGeometry();for(const a of['position','wall','mark'])g.setAttribute(a,tg.attributes[a]);g.setIndex(new T.BufferAttribute(B.index.subarray(r.first,r.first+r.count),1));const [a,b,c,d,e,f]=r.box;g.boundingSphere=new T.Sphere(new T.Vector3((a+d)/2,(b+e)/2,(c+f)/2),Math.hypot(d-a,e-b,f-c)/2+2);const m=new T.Mesh(g,front.look);m.north=c;scene.add(m);return m});const flat=new T.Mesh(tg,front.flat);flat.frustumCulled=false;shade.scene.add(flat)
 const wood=makeTrees(scene,sky,shade,look,noise,leaves,low);wood.build(attribute('leaf','vec4'));const one=wood.trunks(stems);const landmarks=marks(scene,sky,shade,look,models,{night,rise}),fleet=boats(scene,sky,shade,look,noise,more(q.boats,own?.boats),low)
 const glass=new T.RenderTarget(4,4,{type:T.HalfFloatType,samples:low?0:4,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}),sea=water(scene,sky,shade,noise,glass)
 const frame=pass(scene,cam,{samples:4}),lit_=frame.getTextureNode('output'),halo=bloom(lit_,.05,.45,1.5),expose=uniform(1.08),room=uniform(vivid?1.22:1)
 const pipe=new T.RenderPipeline(renderer);pipe.outputColorTransform=false
 // Keep a highlight's own colour as it rolls off.
 const tone=Fn(([c])=>{const x=c.mul(expose).toVar(),peak=max(max(x.r,x.g),x.b),span=room.sub(.62),to=peak.greaterThan(.62).select(room.sub(span.mul(span).div(peak.sub(.62).add(span))),peak),y=x.mul(to.div(max(peak,.0001))),z=mix(y,vec3(to),smoothstep(1.4,7,peak).mul(.22)).toVar(),l=z.r.mul(.3).add(z.g.mul(.55)).add(z.b.mul(.15));z.assign(mix(vec3(l),z,1.10).max(0));return mix(z,z.mul(z).mul(float(2.55).sub(z.mul(1.25))),.30)})
 pipe.outputNode=renderOutput(vec4(tone(lit_.rgb.add(halo.rgb)),1),T.NoToneMapping,T.SRGBColorSpace,true);note('scene')

 let w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight,dpr=0,lit=null,risen=null
 // As fine as the screen, up to 2 (2.25 on a phone). `ask.ratio` is the page's own rule for a card that cannot keep up.
 const most=(W,H)=>Math.min(devicePixelRatio||1,low?2.25:2,Math.sqrt((low?2600000:5300000)/(W*H)))
 function resize(width=w,height=h){
  const ratio=Math.min(most(width,height),ask.ratio||9);if(width===w&&height===h&&ratio===dpr)return
  w=width;h=height;dpr=ratio;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);glass.setSize(Math.round(w*dpr*(low?.4:.6)),Math.round(h*dpr*(low?.4:.6)))
 }
 // The light follows the time, and is only worked out again when that has moved.
 let thin=1/30000
 function dawn(){
  const {s,m,h:o}=now(),key=[s.alt.toFixed(2),s.az.toFixed(1),Object.keys(skies).length].join();if(key===lit)return false;lit=key
  const A=skies[o.a],B=skies[o.b];if(!A&&o.t<1)sky_(o.a).catch(()=>{});if(!B&&o.t>0)sky_(o.b).catch(()=>{})
  const a=A||B||Object.values(skies)[0],b=B||A||Object.values(skies)[0],tint=new T.Color(...o.tint);sky.between(a,b,A&&B?o.t:B?1:0,o.up,tint,lerp(.50,.34,o.low),s.az*Math.PI/180)
  const byMoon=s.alt<-6?smooth((m.alt+1)/9)*m.frac*smooth((-6-s.alt)/5):0,way=byMoon>0?toward(m.alt,m.az):toward(s.alt,s.az),beam=byMoon>0?[.072,.088,.115].map(x=>x*byMoon):o.sun
  sky.sun.value.set(...way);sky.sunlight.value.setRGB(...beam);sky.glow.value.setRGB(...beam).multiplyScalar(byMoon>0?1.3:.55);night.value=o.night;if(o.night>.02)evening();wood.bloom.value=[0,11].includes(new Date(ask.time*1000).getMonth())?1:0;thin=1/lerp(30000,19000,o.low);return true
 }
 function pose(t){
  const c=ask.at??route(clamp(ask.along),w/h),drift=ask.still?0:1,tall=w<=h,focal=tall?Math.max(w*c.focal*1.3,h*.62):Math.max(w*c.focal*.66,h*c.focal*.92)
  cam.position.set(c.x+Math.sin(t*.043)*3*drift,c.y+Math.sin(t*.071)*1.2*drift,c.z+Math.cos(t*.037)*3*drift);cam.rotation.set(clamp(c.pitch+ask.pitch,-1.45,.5),c.yaw+ask.yaw,0,'YXZ');cam.aspect=w/h;cam.fov=2*Math.atan(h/2/focal)*180/Math.PI;const off=(.5-(c.line??.5))*h;cam.setViewOffset(w,h,0,off,w,h);cam.updateMatrixWorld()
  under.copy(cam,false);under.position.y=2*SEA-cam.position.y;under.rotation.set(-cam.rotation.x,cam.rotation.y,0,'YXZ');under.setViewOffset(w,h,0,-off,w,h);under.updateMatrixWorld();return focal
 }
 let since=0,last=-1,measured=-1
 const state=()=>ask.rise+'|'+ask.chosen+'|'+ask.more
 function measure(){wood.whole();shade.measure();risen=state();heights=null}
 let heights=null
 function draw(t){
  const dt=last<0?.016:clamp(t-last,.001,.05);last=t;since+=dt;rise.value=ask.rise;{const b=B.buildings[ask.chosen],to=b?1:0;if(b)front.chosen.value=b.seed;front.more.value=b?ask.more:0;front.picked.value+=(to-front.picked.value)*(1-Math.exp(-dt*9))}
  const moved=dawn(),grew=risen!==state()&&(ask.rise<=0||ask.rise>=1||since-measured>.09);if(grew)measured=since;if(grew)measure();if(moved||grew)shade.sweep()
  sky.clear.value=thin*ask.air;expose.value=1.08*ask.bright
  for(const f of look.finer)if(f.want)f.on.value=ask.still?1:Math.min(1,f.on.value+dt*1.2)
  const focal=pose(since);sea.mesh.position.set(cam.position.x,SEA,cam.position.z);dome.position.copy(cam.position);sea.pixel.value=1/(focal*dpr);sea.step(since);wood.pixel.value=sea.pixel.value;wood.thin(cam.position,(low?800:2400)*ask.quality);wood.wood.visible=cam.position.z>-700&&ask.trunks;for(const t of wood.tiles){t.mesh.visible=ask.trees>.02;if(ask.trees<1)t.mesh.userData.grow*=ask.trees}
  // the boats are all along the north side, so they are left out once the harbour is behind you
  const afloat=cam.position.z<-560||Math.cos(cam.rotation.y)>-.15;for(const b of fleet.meshes)b.visible=afloat
  // the water only needs its mirror while there is water to be seen close by
  const near=cam.position.z<-250;sea.mirrored.value=near?1:0
  if(near){const off=[dome,sea.mesh,look.meshes.ground,look.meshes.far,look.meshes.pontoon],on=wood.tiles.map(t=>t.mesh.visible);off.forEach(o=>o.visible=false);wood.tiles.forEach(t=>t.mesh.visible=t.Z<-700);if(low)houses.forEach(m=>m.visible=m.north<-420);renderer.setClearColor(0,0);renderer.setRenderTarget(glass);renderer.render(scene,under);renderer.setRenderTarget(null);renderer.setClearColor(0,1);off.forEach(o=>o.visible=true);wood.tiles.forEach((t,i)=>t.mesh.visible=on[i]);houses.forEach(m=>m.visible=true)}
  pipe.render()
 }
 const check=()=>{if(gone)throw gone;if(closed)throw new Error('Closed')},count=()=>renderer._nodes.nodeFrame.update()
 async function first(){
  resize();dawn();lit=null;pose(0)
  for(let i=0;;i++){
   count();draw(i*.016);await(real?renderer.backend.device.queue.onSubmittedWorkDone():breathe());check()
   if(faults)throw new Error('The browser reported '+faults+' faults while drawing')
   if(i){count();draw(i*.016);if(!await blank(canvas))break;if(i>7)throw new Error('Nothing was drawn');await breathe(true)}
  }
  release()
  // Closer ground, for where the page comes in low, once the first view is up and the page is quiet
  const idle=window.requestIdleCallback??(f=>setTimeout(f,900));idle(()=>{for(const n of['gold','dusk','day'])sky_(n).catch(()=>{});for(const f of look.finer){if(low&&f.name==='viaduct')continue;new T.TextureLoader().loadAsync(here+'data/'+f.name+'.avif'+ISSUE).then(t=>{if(closed){t.dispose();return}t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=8;t.needsUpdate=true;f.map.value=t;f.want=1;finer.push(t)}).catch(()=>{})}},{timeout:2500})
 }
 const finer=[]
 // The street lamps are fetched the first time the sun gets low
 let lamps=null;const evening=()=>lamps??=new T.TextureLoader().loadAsync(here+'data/lamps'+s_+'.avif'+ISSUE).then(t=>{if(closed){t.dispose();return}t.colorSpace=T.NoColorSpace;t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=8;t.needsUpdate=true;look.lamps.value=t;finer.push(t);lit=null}).catch(()=>{})
 const v=new T.Vector3(),project=(x,y,z)=>{v.set(x,y,z).project(cam);return {x:(v.x+1)/2*w,y:(1-v.y)/2*h,behind:v.z>1}}
 // The heights come back from the graphics once, the first time anyone asks, and again if a building has grown since
 async function known(){if(heights)return heights;const t=shade.high,n=t.width*t.height,raw=await renderer.readRenderTargetPixelsAsync(t,0,0,t.width,t.height),four=raw.length/n>=4?Math.round(raw.length/n):4,o=new Float32Array(n),half=raw instanceof Uint16Array;for(let j=0;j<t.height;j++){const r=real?j:t.height-1-j;for(let i=0;i<t.width;i++){const v=raw[(r*t.width+i)*four];o[j*t.width+i]=half?T.DataUtils.fromHalfFloat(v):v}}return heights=grid(o,t.width,t.height)}
 const ray=new T.Raycaster()
 async function pick(a,b){
  const g=await known();ray.setFromCamera(new T.Vector2(2*a-1,1-2*b),cam);const o=ray.ray.origin,d=ray.ray.direction,p=meet(g,[o.x,o.y,o.z],[d.x,d.y,d.z]);if(!p)return null
  const back=p.t-g.cell*1.5/Math.max(Math.hypot(d.x,d.z),.2),eye={x:o.x+d.x*back,y:o.y+d.y*back,z:o.z+d.z*back}
  if(Math.hypot(p.x+390.6,p.z+188.3)<25&&p.y>70)return {kind:'tower',i:-1,name:'Sky Tower',x:p.x,y:p.y,z:p.z,ground:29.6,top:357.6,mid:[-390.6,-188.3],tall:328}
  const i=which(B.buildings,p.x,p.z,p.y),ground=q.level(p.x,p.z);if(i>=0){const b=B.buildings[i];return {kind:['building','deck','stack','ship'][Math.max(0,b.style-7)],i,name:b.name,home:b.style===0,eye,roof:p.y>b.top-1.5,x:p.x,y:p.y,z:p.z,ground:b.ground,top:b.top,mid:b.mid,tall:b.top-b.ground}}
  if(p.y<.3||ground===null)return {kind:'water',i:-1,x:p.x,y:-.55,z:p.z,tall:0};if(p.y-ground<2.6)return {kind:'ground',i:-1,eye,x:p.x,y:ground,z:p.z,ground,tall:0};const c=crown(g,p.x,p.z),low_=q.level(c.x,c.z)??ground;return {kind:'tree',i:-1,x:c.x,y:c.y,z:c.z,ground:low_,top:c.y,tall:c.y-low_}
 }
 function dispose(){closed=true;release();shade.dispose();wood.dispose();glass.dispose();scene.traverse(o=>{o.geometry?.dispose?.();o.material?.dispose?.()});for(const s of Object.values(skies))s.dispose();for(const t of[cityMap,suburbs,hills,open_,...finer])t.dispose();pipe.dispose?.();renderer.dispose()}
 return {draw,resize,first,project,one,pick,level:q.level,hours:(p,a,b)=>known().then(g=>hours(g,p,a,b,sunPosition)),get buildings(){return B.buildings},dispose,real,renderer,get full(){return most(w,h)},cam,scene,shade,sky,own,boats:q.boats,parts:{houses,wood,landmarks,fleet,sea,look,dome,front,halo,night},expose,get pixels(){return [Math.round(w*dpr),Math.round(h*dpr),dpr]}}
}
