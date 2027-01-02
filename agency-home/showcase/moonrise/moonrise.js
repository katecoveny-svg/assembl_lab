// One evening on the water, drawn with three.js on WebGPU (WebGL 2 where a browser has no WebGPU yet). The homepage and the lab each
// take their own way through it: stroll.js and voyage.js.
import * as T from 'three/webgpu'
import {pass,vec2,vec3,vec4,ivec2,float,uniform,renderOutput,mix,smoothstep,positionWorld,cameraPosition,normalize,Fn,max,min,dot,pow,clamp as held,floor,fract,screenCoordinate} from 'three/tsl'
import {bloom} from 'three/addons/tsl/display/BloomNode.js'
import {heavens} from './sky.js'
import {water} from './sea.js'
import {moored} from './yacht.js'
import {survey,contents,dwelling} from './house.js'
import {plot,nursery,garden} from './garden.js'
import {firmament} from './dusk.js'
import {voyage} from './voyage.js'
import {stroll} from './stroll.js'
import {fitout,saloon} from './saloon.js'
import {photographed,scans} from './weave.js'
import {apple,hasten,blank,facing,breathe} from './ready.js'
import {Steady,free} from './steady.js'

// The files that go with this version of the scene. Browsers keep them for an hour, so a new version asks for them by a new name.
const ISSUE='?r=dusk24'
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x)),lerp=(a,b,t)=>a+(b-a)*t
// Both first views are also stills (home-wide, lab-wide and their tall versions), so their shape is fixed, and they fill the screen the
// way those pictures do.
const LAND={wide:1.6,tall:.46,at:.36}
// How much the camera deepens the picture out of doors. tools/house-on-the-water/sky/evening.py turns the same curve round for the sky.
const PUNCH=.10
// On a computer each frame is drawn with this much of the screen's points across and down, and the picture is put together at all of them (steady.js).
const PART=.75
const HULLS=[0x8b8f92,0xf3ede4,0x0b5a55,0x14263a,0xa27a58]
// What the scene is made of, besides the sky and the water. Each is brought in as it is needed.
const ACTS=['house','ground','surfaces','rooms','garden','boat']
// In the first minute after a release a file can still be missing somewhere. It is asked for again a moment later, by another name, because browsers
// remember a miss.
const patient=async(get,k=0)=>{try{return await get(k?ISSUE+'&again='+k:ISSUE)}catch(e){if(k>2)throw e;await new Promise(r=>setTimeout(r,1500*(k+1)));return patient(get,k+1)}}

// front: 'lab' for the lab's way through, anything else for the homepage's. boat: a function that shapes the yacht. at: where on the way the page is.
// It resolves as soon as the view from there can be drawn. settle() goes on with the rest, ready(u) says whether everything seen from u is in, and
// ready() whether everything is. draw() answers false when there is nothing to show.
// root: where the scene's own files are, when this is part of another page's script. way: another way through it. acts: only some of what it is made
// of. lamps: the lamps one at a time, with their light on its way ({load,build}: slow-light/src/slow.js).
export async function opening(canvas,low,{webgl=false,front=true,boat,at=()=>0,root=import.meta.url,way=null,acts=ACTS,lamps=null,brush=false}={}){
 // WebGPU first, then WebGL 2, and only then the page's own pictures. A canvas can only ever be one or the other, so each has a fresh one.
 let scene=null,plain=webgl||!navigator.gpu,used=false,over=false,falls=0,going=false,size=null
 // What happened, in a few words, for ?debug=1: a phone can't be plugged in and looked at.
 const began=performance.now(),said=[],after=()=>((performance.now()-began)/1000).toFixed(1)+' s',note=x=>{said.push(x);if(said.length>6)said.shift()}
 const ask={instant:false,wind:0,lean:0,dress:{}}
 async function start(){
  for(;;){
   if(used){const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;canvas.opening=api}
   used=true;let s=null
   try{s=await stage(canvas,low,{webgl:plain,lab:front==='lab',boat,at:()=>at()??0,ask,fell,root,way,acts,lamps,brush});if(size)s.resize(...size);await s.first();if(over)throw new Error('Closed');note((s.real?'WebGPU':'WebGL 2')+' on show after '+after());return s}
   catch(e){s?.dispose();note((plain?'WebGL 2':'WebGPU')+' stopped: '+String(e?.message||e).slice(0,140));if(plain||over)throw e;console.warn('WebGPU did not hold here, so this is WebGL 2',e);plain=true}
  }
 }
 // The system can take the graphics back at any time, above all while you are in another app. It starts again when you are back.
 async function fell(e,gone=false){
  if(over||going||!scene)return
  const was=scene;scene=null;going=true;note('lost after '+after()+': '+String(e?.message||e).slice(0,140));try{was.dispose()}catch{}
  if(!gone||falls>0)plain=true
  try{if(++falls>3)throw e;await facing();scene=await start();going=false;settle()}catch(x){going=false;api.lost?.(x)}
 }
 const settle=()=>{const s=scene;return s?s.rest().then(()=>{if(s===scene&&s.ready())note('all of it after '+after())}):Promise.resolve()}
 const api={
  draw(...a){if(!scene)return false;try{scene.draw(...a);return true}catch(e){console.warn('A frame could not be drawn',e);fell(e);return false}},
  resize(...a){size=a;scene?.resize(...a)},settle,get report(){return [...said,scene?.drawn].filter(Boolean).join('\n')},ready:u=>!!scene&&scene.ready(u),
  disturb(...a){scene?.disturb(...a)},aim(...a){return scene?.home?scene.aim(...a):null},project(...a){return scene?.home?scene.project(...a):null},get slow(){return scene?.slow},get home(){return scene?.home},get boat(){return scene?.boat},dress(where,colour){ask.dress[where]=colour;scene?.dress(where)},dispose(){over=true;scene?.dispose();scene=null},
  get instant(){return ask.instant},set instant(x){ask.instant=x},get wind(){return ask.wind},set wind(x){ask.wind=x},
  get lean(){return ask.lean},set lean(n){ask.lean=Math.max(0,Math.min(2,n|0));scene?.resize()},
  get pixels(){return scene?scene.pixels:[0,0,1]},get vivid(){return !!scene?.vivid},get real(){return !!scene?.real},get renderer(){return scene?.renderer},get place(){return scene?.place}}
 canvas.opening=api
 scene=await start()
 return api
}

async function stage(canvas,low,{webgl,lab,boat,at,ask,fell,root,way,acts,lamps,brush}){
 // On a screen that can show it, highlights are sent brighter than white. Not on a phone, where it doubles what the canvas takes.
 const vivid=!low&&!webgl&&matchMedia('(dynamic-range: high)').matches
 const renderer=new T.WebGPURenderer({canvas,antialias:false,forceWebGL:webgl,powerPreference:'high-performance',...(vivid?{outputType:T.HalfFloatType}:{})})
 // What is seen first is asked for first. The rest of the files follow when those have landed.
 const here=n=>new URL(n,root).href,files={},arriving=patient(i=>firmament(here('./sky/'),i,low)),single=lamps?.load();single?.catch(()=>{})
 const load={house:i=>survey(here('./house/'),low,i,lab,!!lamps),surfaces:i=>photographed(here('./house/'),low,i),rooms:i=>contents(here('./house/'),i,fetched('house'),low,!lamps),ground:i=>plot(here('./garden/'),i),garden:i=>nursery(here('./garden/'),i,fetched('ground')),boat:i=>lab?fitout(here('./saloon/'),low,'?r=boat3'+i.slice(ISSUE.length)):null}
 const fetched=n=>{if(!(n in files)){files[n]=patient(load[n]);files[n].catch(()=>{})}return files[n]}
 // The house stands at the water's edge, turned a little so you see along it.
 const site=new T.Vector3(0,0,-38),turned=.375
 const local=(x,y,z)=>{const c=Math.cos(turned),s=Math.sin(turned);return [site.x+x*c+z*s,y,site.z-x*s+z*c]}
 const trip=way?way(local):lab?voyage(local):stroll(local),berth=new T.Vector3(...trip.berth)
 let lean=0,grade=1,w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight,dpr=0,last=-1,since=0
 const needs=u=>trip.needs(u,w<=h);{const soon=needs(at());Promise.all(soon.map(fetched)).then(async()=>{for(const n of acts)if(!closed)await fetched(n)}).catch(()=>{})}

 let gone=null,faults=0,closed=false
 const said=renderer.onError;renderer.onError=e=>{faults++;said.call(renderer,e)}
 renderer.onDeviceLost=info=>{if(closed||info?.reason==='destroyed')return;gone=new Error('The graphics were taken back: '+(info?.message||''));fell(gone,true)}
 await renderer.init()
 const real=!!renderer.backend.isWebGPUBackend,calm_=real&&!low
 // A frame has fewer points than the picture that is put together from it, so photographs are read as finely as the picture needs and not only the frame.
 if(calm_){const make=renderer.backend.createNodeBuilder;renderer.backend.createNodeBuilder=function(...a){const b=make.apply(this,a),was=b.generateTexture;b.generateTexture=function(...q){const c=was.apply(this,q);return q[3]||q[4]?c:c.replace(/^textureSample\((.*)\)$/s,`textureSampleBias($1,${Math.log2(PART).toFixed(2)})`)};return b}}
 // A shader that can't be built is only reported, and what it was for never appears. Here it counts as a fault.
 if(real){const d=renderer.backend.device,was=d.createRenderPipelineAsync;d.createRenderPipelineAsync=x=>was.call(d,x).catch(e=>{faults++;throw e})}
 const release=real&&apple?hasten(renderer.backend.device,4):()=>{}
 renderer.toneMapping=T.NoToneMapping;renderer.setClearColor(0,0)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.1,6000),under=new T.PerspectiveCamera(38,1,.1,6000)
 // The yacht is shaped while the files are on their way, so it costs no waiting, and nothing has to stop for it later.
 const hull=boat(),sky=heavens(await arriving),mirror=new T.RenderTarget(4,4,{type:T.HalfFloatType,samples:low?0:4,generateMipmaps:!low,minFilter:low?T.LinearFilter:T.LinearMipmapLinearFilter})
 const scan=scans()
 // Where something is being put together, its edge glows rose gold.
 sky.seam=[1.35,.74,.56]
 // Which way the evening faces. On the lab the brightest of it stays to the right of the yacht, with the rose cloud behind her.
 {const a=local(-13.4,0,31),b=local(-2.2,0,2.2);sky.bearing.value=Math.atan2(b[0]-a[0],-(b[2]-a[2]))}
 // On WebGL 2 three.js 0.188 makes the smaller copies of a picture before its four samples are put together, so they would belong to the frame before.
 // Here they are made afterwards.
 const behind=!real&&!low;if(behind)mirror.texture.mipmapsAutoUpdate=false
 const sea=water(renderer,sky,mirror.texture,low);scene.add(sea.mesh)
 const dome=new T.Mesh(new T.SphereGeometry(5400,48,32),new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false}))
 dome.material.fog=false;dome.material.colorNode=sky.whole(normalize(positionWorld.sub(cameraPosition)));dome.frustumCulled=false;dome.renderOrder=9;scene.add(dome)
 await sea.start()

 // Light that is brighter than the screen spills a little, the way it does in a lens.
 const frame=pass(scene,cam,{samples:calm_?0:4}),light=frame.getTextureNode('output'),steady=calm_?new Steady(light,frame.getTextureNode('depth')):null
 const halo=bloom(steady?Fn(()=>vec4(free(steady.out.rgb),1))():light,.022,.42,2.2)
 const expose=uniform(1.12),balance=uniform(new T.Vector3(1,1,1)),lamplit=uniform(0),room=uniform(vivid?.22:0)
 const pipe=new T.RenderPipeline(renderer);pipe.outputColorTransform=false
 // A little of the softness that comes with averaging is taken back, never past what lies beside it.
 const crisp=steady?Fn(()=>{
  const p=ivec2(screenCoordinate.xy),end=ivec2(steady.size).sub(1),at=(x,y)=>steady.out.load(held(p.add(ivec2(x,y)),ivec2(0),end)).rgb,c=at(0,0).toVar(),a=at(1,0).toVar(),b=at(-1,0).toVar(),d=at(0,1).toVar(),e=at(0,-1).toVar()
  const low_=min(min(min(a,b),min(d,e)),c),high=max(max(max(a,b),max(d,e)),c);return free(held(c.add(c.mul(4).sub(a).sub(b).sub(d).sub(e).mul(.18)),low_,high))
 })():light.rgb
 const tone=Fn(([c])=>{
  // The way a camera takes it: darks a little deeper, lights a little lighter. In a room lit by lamps more so, and colour settles.
  const l=max(dot(c,vec3(.30,.50,.20)),.00002),s=mix(c,vec3(l),lamplit.mul(.10)).mul(pow(l.div(.25),lamplit.mul(.09).add(PUNCH)))
  // Keep a highlight's own colour as it rolls off. On a screen that can show it, only what is truly bright goes past white.
  const x=s.mul(expose).mul(balance).toVar(),peak=max(max(x.r,x.g),x.b),to=peak.greaterThan(.62).select(float(1).sub(float(.1444).div(max(peak,.62).sub(.24))),peak).mul(room.mul(smoothstep(1.6,9,peak)).add(1))
  const y=x.mul(to.div(max(peak,.0001)))
  return mix(y,vec3(to),smoothstep(1.4,7,peak).mul(.22))
 })
 // The last grain hides the steps between one shade and the next.
 const grain_=fract(fract(dot(floor(screenCoordinate.xy),vec2(.06711056,.00583715))).mul(52.9829189)).sub(.5).div(255)
 pipe.outputNode=renderOutput(vec4(tone(crisp.add(halo.rgb)),1),T.NoToneMapping,T.SRGBColorSpace,true).add(vec4(vec3(grain_),0))

 let part=1
 function resize(width=w,height=h,quality=grade){
  // Every point the screen has, up to a fixed budget, so a large screen is drawn steadily sharp, not sharp then soft. When a computer can't keep up, a frame
  // is drawn with fewer points, and still put together at all of them.
  const ratio=Math.min(devicePixelRatio*(steady?1:quality),low?2.25:2,Math.sqrt((low?2600000:steady?8400000:6000000)/(width*height))),share=steady?Math.max(.5,Math.min(1,quality*Math.min(PART,Math.sqrt(3300000/(width*height))/ratio))):1
  if(width===w&&height===h&&ratio===dpr&&share===part&&ask.lean===lean)return
  w=width;h=height;grade=quality;dpr=ratio;part=share;lean=ask.lean
  renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);frame.setResolutionScale(part)
  const k=(low?.5:steady?.55:.7)*[1,.72,.6][lean];mirror.setSize(Math.round(w*dpr*k),Math.round(h*dpr*k))
 }
 let line=.5,place=null,home=null,slow=null,vessel=null,cabin=null,shown=-1
 const PLAIN={zoom:1,x:0,y:0,turn:0},straight=new T.Matrix4();let look=PLAIN
 // Preserve the house as the focal point. Open slightly towards the tree
 // only on the landscape approach, then rejoin the original indoor path.
 function shoreFrame(k,u,aspect){
  if(aspect<=1||u>=.34)return
  const ease=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)}
  const weight=ease((aspect-1)/.28)*(1-ease(u/.34))
  k.yaw+=weight*.088
  k.fov+=weight*(1.6+2.8*(1-ease((aspect-1.28)/.32)))
 }
 // At a quiet water view the reflected house changes much more slowly
 // than the ripples. Cache only its off-screen image between small camera
 // changes. Water shading, wind, main scene and temporal resolve still run
 // every frame. Never reuse across a scroll, resize, zoom or loading change.
 let reflection=null
 function refreshWater(t,u,cam,look,mirror,ready){
  const p=cam.position,r=cam.rotation,prev=reflection
  if(u!==0||look.zoom!==1||look.turn||!ready()){
   reflection=null;return true
  }
  if(prev&&t>prev.t&&t-prev.t<.070&&mirror.width===prev.w&&mirror.height===prev.h&&
     Math.abs(r.y-prev.yaw)<.00065&&Math.abs(r.x-prev.pitch)<.0005&&
     Math.abs(p.x-prev.x)+Math.abs(p.z-prev.z)<.022&&Math.abs(p.y-prev.y)<.007)return false
  reflection={t,w:mirror.width,h:mirror.height,x:p.x,y:p.y,z:p.z,yaw:r.y,pitch:r.x}
  return true
 }
 function pose(t,u,dx,dy){
  const tall=w<=h,k=trip.at(u,tall),near=1-(k.near===undefined?k.aboard:k.near*.55),first=1-smooth(u/.5),deck=Math.cos(k.pitch)
  if(!lab&&!way)shoreFrame(k,u,w/h)
  cam.aspect=w/h;cam.fov=k.fov;line=k.line
  const reach=lerp(.35,1,first),sway=k.eye[1]>8?0:1,turn=trip.turn??.16
  cam.position.set(k.eye[0]+Math.cos(k.yaw)*dx*reach*(near*.9+.25)*sway,k.eye[1]+dy*.30*(near*.8+.2)*sway+Math.sin(t*.6)*.02*near,k.eye[2]-Math.sin(k.yaw)*dx*reach*(near*.9+.25)*sway)
  cam.rotation.order='YXZ';cam.rotation.set(k.pitch-dy*.05*(1-first)*deck,k.yaw-dx*lerp(turn,.03,first)*deck+look.turn,0)
  // Start exactly on the still, then let the frame open to whatever shape the screen is.
  // Looking closer: the same view, drawn larger about the place that was pinched, so it is as sharp as ever.
  const A=tall?LAND.tall:LAND.wide,y=lerp(1,Math.max(w/(h*A),1),first),z=look.zoom,H=h*y*z,W=w*y*z,X=(w*y-w)/2*z+look.x*w,Y=((.5-line)*h*y+(h*y-h)*LAND.at)*z+look.y*h
  cam.setViewOffset(W,H,X,Y,w,h);cam.updateMatrixWorld()
  under.copy(cam,false);under.position.y=-cam.position.y;under.rotation.order='YXZ';under.rotation.set(-cam.rotation.x,cam.rotation.y,0);under.setViewOffset(W,H,X,-Y+(H-h),w,h);under.updateMatrixWorld()
  // Each frame is drawn from a slightly different place inside a point (steady.js).
  if(steady){straight.copy(cam.projectionMatrix);const[x,y]=steady.step(),k=1/(dpr*part),q=w/mirror.width;cam.setViewOffset(W,H,X+x*k,Y+y*k,w,h);steady.seen(cam,straight);under.setViewOffset(W,H,X+x*q,-Y+(H-h)+y*q,w,h)}
  return {tall,k}
 }
 const v=new T.Vector3(),ray=new T.Raycaster()
 // Where a touch points, and where things are in the view (across, up, and how far in: divide by that), in the house's own measure: x along its
 // front, y up, z towards the water.
 function aim(a,b){
  ray.setFromCamera(new T.Vector2(2*a-1,1-2*b),cam);const o=home.root.worldToLocal(ray.ray.origin.clone()),d=home.root.worldToLocal(ray.ray.origin.clone().add(ray.ray.direction)).sub(o).normalize();return [o.x,o.y,o.z,d.x,d.y,d.z]
 }
 const onto=new T.Matrix4()
 function project(points,out){
  onto.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(home.root.matrixWorld);const e=onto.elements
  for(let i=0;i<points.length;i+=3){const x=points[i],y=points[i+1],z=points[i+2];out[i]=e[0]*x+e[4]*y+e[8]*z+e[12];out[i+1]=e[1]*x+e[5]*y+e[9]*z+e[13];out[i+2]=e[3]*x+e[7]*y+e[11]*z+e[15]}return out
 }
 function disturb(a,b,amount){
  ray.setFromCamera(new T.Vector2(2*a-1,1-2*b),cam);const d=ray.ray.direction,o=ray.ray.origin;if(d.y>-.01)return
  const k=-o.y/d.y;if(k<90)sea.touch(o.x+d.x*k,o.z+d.z*k,amount)
 }

 // --- bringing it in ----------------------------------------------------------------------------------------------------
 // Nothing is drawn until the shaders it needs have been built. Left alone, each would be built the moment it came into view, and the picture
 // would catch. live: something is on show already, so the page is given back after every short stretch of work.
 let live=false,since_=performance.now()
 const pause=async()=>{if(performance.now()-since_<(live?8:24))return;await breathe(live);since_=performance.now()}
 const check=()=>{if(gone)throw gone;if(closed)throw new Error('Closed')}
 // Ask for one object's shaders the way three.js will, first as the camera sees it, then as the water mirrors it.
 function listed(some,start){
  const all=[];scene.traverse(o=>all.push([o,o.visible,o.frustumCulled]))
  for(const[o]of all){o.visible=!o.isMesh||some.has(o);o.frustumCulled=false}
  try{return start()}finally{for(const[o,a,b]of all){o.visible=a;o.frustumCulled=b}}
 }
 // The view is drawn from inside the last pass, one level down, and three.js keeps what it makes by level.
 const inside=start=>{renderer._callDepth++;try{return start()}finally{renderer._callDepth--}}
 const seen=o=>listed(new Set([o]),()=>inside(()=>frame.compileAsync(renderer)))
 const mirrored=o=>listed(new Set([o]),()=>{renderer.setRenderTarget(mirror);try{return renderer.compileAsync(scene,under)}finally{renderer.setRenderTarget(null)}})
 async function prepare(some){
  const asked=[];for(const o of some){asked.push(seen(o).then(()=>o===dome||o===sea.mesh?null:mirrored(o)));await pause();check()}
  await Promise.all(asked);check()
 }
 // three.js draws the view once for every frame the browser shows. Before there are any, each one is counted here.
 const count=()=>renderer._nodes.nodeFrame.update()
 // Draw one thing by itself in both pictures, and wait until that is done, so that the work never piles up into one long stop. (WebGL only.)
 async function once(o){
  listed(new Set([o]),()=>{for(const[to,eye]of o===dome||o===sea.mesh?[[frame.renderTarget,cam]]:[[mirror,under],[frame.renderTarget,cam]]){renderer.setRenderTarget(to);renderer.render(scene,eye)}renderer.setRenderTarget(null)})
  const gl=renderer.backend.gl,mark=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.clientWaitSync(mark,gl.SYNC_FLUSH_COMMANDS_BIT,0);gl.deleteSync(mark)
  await breathe(live);check()
 }
 // Go through something without drawing it, so that every shader it would have used is built.
 async function rehearse(act){
  // A picture kept without depth needs its shaders built without it too, and three.js only looks at the renderer for that.
  const asked=[],depth=renderer.depth;count()
  renderer.render=(s,c)=>{const to=renderer.getRenderTarget();renderer.depth=to?to.depthBuffer:depth;asked.push(renderer.compileAsync(s,c));renderer.depth=depth}
  try{act()}finally{delete renderer.render}
  await Promise.all(asked);check()
 }
 const parts={},hide=list=>{for(const o of list)o.visible=false;return list}
 // Whatever is put into something already standing.
 const added=async(root,act)=>{const had=new Set(root.children);await act();return root.children.filter(o=>!had.has(o))}
 const make={
  // The house, with the light traced through its rooms. The large things you see from the water come first, and what lies about in the rooms after.
  async house(){
   const made=await dwelling(scene,sky,scan,await fetched('house'),low,pause,lamps?slow=lamps.build(await single):null)
   made.root.position.copy(site);made.root.rotation.y=turned;made.spin.value=turned;home=made;if(ask.dress.house)home.dress(...ask.dress.house)
   return home.root.children
  },
  // What wood, cloth, leather and concrete look like close up.
  async surfaces(){scan.show(await fetched('surfaces'));return []},
  async rooms(){return added(home.root,async()=>home.fill(await fetched('rooms')))},
  async ground(){const made=await garden(scene,sky,scan,await fetched('ground'),{low,pause,calm:calm_});place=made;place.place(site,turned);place.root.visible=true;return place.root.children},
  async garden(){return added(place.root,async()=>place.plant(await fetched('garden')))},
  async boat(){
   const inner=await fetched('boat'),made=await moored(scene,sky,hull,pause,brush),all=()=>{const l=[];made.root.traverse(o=>{if(o.isMesh)l.push(o)});return l}
   hide(all());made.at.value.copy(berth);made.way.value.fromArray(trip.way);made.band.value=trip.band;vessel=made
   // Her paint and chrome mirror the evening through a softened copy of it, which three.js makes the first time it is asked for.
   await rehearse(()=>renderer.getPMREMGenerator().fromEquirectangular(made.air).dispose());await pause()
   if(inner&&hull.hollow)cabin=await saloon(made,sky,scan,inner,pause,brush)
   dress('yacht');return all()
  }
 }
 const done=new Set()
 async function bring(n){
  if(done.has(n))return
  if(!parts[n]){parts[n]=hide([...await make[n]()].filter(o=>o.isMesh));await pause();check()}
  await prepare(parts[n])
  // WebGL finishes a shader only when it is first used, and the page waits while it does. So there each thing is drawn once by itself, where
  // nobody sees it, before it is shown: the next frame draws over both pictures.
  if(!real)for(const o of parts[n])await once(o)
  for(const o of parts[n])o.visible=true
  if(n==='rooms')home.swap()
  done.add(n)
 }
 async function first(){
  resize();pose(0,at(),0,0)
  await Promise.all([rehearse(()=>listed(new Set(),()=>pipe.render())),prepare([dome,sea.mesh]).then(async()=>{if(!real)for(const o of[dome,sea.mesh])await once(o)}),(async()=>{for(const n of needs(at()))await bring(n)})()])
  // Look before it is shown, more than once: a browser may hand over a frame or two late.
  for(let i=0;;i++){
   count();draw(0,at());await(real?renderer.backend.device.queue.onSubmittedWorkDone():breathe());check()
   if(faults)throw new Error('The browser reported '+faults+' faults while drawing')
   if(i){count();draw(0,at());if(!await blank(canvas))break;if(i>7)throw new Error('Nothing was drawn');await breathe(true)}
  }
  last=-1;since=0;live=true
 }
 let resting=null
 const rest=()=>resting??=(async()=>{
  // The rest, starting with whatever comes next from where you are now.
  try{for(;;){const next=needs(at()).find(n=>!done.has(n))??acts.find(n=>!done.has(n));if(!next)break;await bring(next)}}
  catch(e){if(!closed&&!gone)console.warn('Part of the scene could not be brought in',e)}
  finally{release()}
 })()
 const ready=u=>u===undefined?acts.every(n=>done.has(n)):needs(u).every(n=>done.has(n))
 function dress(where){const c=ask.dress[where];if(!c)return;if(where==='yacht')cabin?cabin.dress(...c):vessel?.dress(c);else home?.dress(...c)}

 // What has been put together stays together: the table and the yacht only ever move towards being finished.
 // The house stands finished on the homepage from the first frame, as it does in the picture before it.
 let laid=lamps?1:0,bow=-1e4,up=lab?0:1
 // closer: {zoom, x, y, turn}. How much larger to draw it, how far across and down that larger picture to look (in screens), and a turn of the head.
 function draw(t,u,dx=0,dy=0,paint=1,closer=PLAIN){
  look=closer
  const still=!!ask.instant,dt=last<0?.016:Math.min(.05,Math.max(.001,t-last));last=t
  // The view is never still: a slow drift from the moment the scene takes over, so the shore, the house and the island slide against each other.
  if(!still&&!lab){const ease=1-smooth(u/.5);dx+=Math.sin(since*.13)*1.25*ease;dy+=(Math.sin(since*.09+.6)-Math.sin(.6))*.22*ease}
  since+=dt
  const {tall,k}=pose(t,u,dx,dy),lens=2*Math.tan(cam.fov*Math.PI/360)/(h*dpr*part*look.zoom)
  sky.clock.value=t;sky.blow(still?ask.wind:since);sea.eye.value.set(cam.position.x,cam.position.z);sea.pixel.value=lens;if(place)place.pixel.value=lens
  if(vessel){
   const to=trip.bow(u),angle=trip.heading(u)-(lab?0:.012*Math.sin(t*.29))
   if(lab||still)bow=to;else{const[from,full]=trip.hull;bow=Math.max(bow,from,Math.min(to,bow+dt*trip.rate));if(bow>=full)bow=1e4}
   vessel.root.visible=lab||bow>trip.hull[0]+.01;vessel.hide.value=bow
   vessel.root.position.set(berth.x,berth.y+.022*Math.sin(t*.83)+.012*Math.sin(t*1.31+1),berth.z);vessel.root.rotation.set(.0075*Math.sin(t*.71)+.004*Math.sin(t*1.13+2),angle,.0022*Math.sin(t*.57+1))
   vessel.at.value.copy(vessel.root.position);vessel.turn.value=angle;vessel.settle(dt);cabin?.settle(dt);vessel.aboard.value=k.aboard
   if(paint!==shown){vessel.colour(HULLS[paint]);shown=paint}
  }
  if(home){
   // On the lab the house goes up once more at the end, from its drawing. The scroll says how far, and it never goes back down in view.
   const to=trip.built(u);up=u<trip.turns?0:still?to:Math.max(up,Math.min(to,up+dt*.42))
   home.root.visible=true;home.raise(u<trip.turns?1:up);home.face(cam);home.settle(dt)
   laid=still||lab?(lab?1:trip.laid(u)):Math.max(laid,Math.min(trip.laid(u),laid+dt*.42));home.laid.value=laid
   // Indoors the eye settles to lamplight: whites turn cream instead of orange, and the evening outside goes bluer.
   const q=home.root.worldToLocal(v.copy(cam.position)),d=Math.hypot(Math.max(0,Math.abs(q.x)-9.2),Math.max(0,q.y-4),Math.max(0,Math.abs(q.z+.4)-3.6));let c=1-smooth(d/3.4)
   lamplit.value=Math.max(c,k.aboard*.35)*(slow?.6:1);if(k.bright)expose.value=1.12*k.bright(slow.mean);balance.value.set(1-.12*c,1+.055*c,1+.28*c)
  }
  // Looking out at the sunset through a dark room, the glow of the lens would wash over everything.
  halo.strength.value=lean>1?0:.022*(lab?1:1-.75*smooth((u-2.4)/.3)*(1-smooth((u-3.7)/.15)))
  sea.step(t,dt)
  if(!steady||lab||way||refreshWater(t,u,cam,look,mirror,ready)){
   dome.visible=sea.mesh.visible=false;if(place){place.below.value=1;place.thin(place.share*.5)}if(vessel)vessel.below.value=1;if(home)home.below.value=1
   renderer.setRenderTarget(mirror);renderer.render(scene,under);renderer.setRenderTarget(null);if(behind)renderer.backend.generateMipmaps(mirror.texture)
   dome.visible=sea.mesh.visible=true;if(place){place.below.value=0;place.thin(place.share)}if(vessel)vessel.below.value=0;if(home)home.below.value=0
  }
  pipe.render()
 }
 function dispose(){closed=true;release();cabin?.dispose();cabin=null;vessel?.dispose();vessel=null;home?.dispose();home=null;scene.traverse(o=>{o.geometry?.dispose?.();[o.material].flat().forEach(m=>m?.dispose?.())});scan.dispose();mirror.dispose();steady?.dispose();pipe.dispose?.();renderer.dispose()}
 return {draw,resize,first,rest,ready,disturb,dress,dispose,vivid,real,renderer,aim,project,get slow(){return slow},get home(){return home},get boat(){return vessel&&{vessel,cabin,cam,root:vessel.root}},get place(){return place},get pixels(){return [Math.round(w*dpr),Math.round(h*dpr),dpr]},get drawn(){return part<1?`each frame ${Math.floor(w*dpr*part)} × ${Math.floor(h*dpr*part)}, put together at full size`:''}}
}
