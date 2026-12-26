// One evening on the water, drawn with three.js on WebGPU (WebGL 2 where a browser has no WebGPU yet). The homepage and the lab each
// take their own way through it: stroll.js and voyage.js.
import * as T from 'three/webgpu'
import {pass,vec3,vec4,uniform,renderOutput,mix,smoothstep,positionWorld,cameraPosition,normalize,Fn,max,dot,pow} from 'three/tsl'
import {bloom} from 'three/addons/tsl/display/BloomNode.js'
import {heavens} from './sky.js'
import {water} from './sea.js'
import {moored} from './yacht.js'
import {survey,dwelling} from './house.js'
import {nursery,garden} from './garden.js'
import {firmament} from './dusk.js'
import {voyage} from './voyage.js'
import {stroll} from './stroll.js'
import {fitout,saloon} from './saloon.js'

// The files that go with this version of the scene. Browsers keep them for an hour, so a new version asks for them by a new name.
const ISSUE='?r=dusk11'
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x)),lerp=(a,b,t)=>a+(b-a)*t
// Both first views are also stills (home-wide, lab-wide and their tall versions), so their shape is fixed, and they fill the screen the
// way those pictures do.
const LAND={wide:1.6,tall:.46,at:.36}
const HULLS=[0x8b8f92,0xf3ede4,0x0b5a55,0x14263a,0xa27a58]

// front: 'lab' for the lab's way through, anything else for the homepage's. boat: a function that shapes the yacht.
export async function opening(canvas,low,{webgl=false,front=true,boat}={}){
 const lab=front==='lab'
 // On a screen that can show it, highlights are sent brighter than white.
 const vivid=!webgl&&!!navigator.gpu&&matchMedia('(dynamic-range: high)').matches
 const renderer=new T.WebGPURenderer({canvas,antialias:false,forceWebGL:webgl,powerPreference:'high-performance',...(vivid?{outputType:T.HalfFloatType}:{})})
 await renderer.init()
 const real=!!renderer.backend.isWebGPUBackend
 renderer.toneMapping=T.NoToneMapping;renderer.setClearColor(0,0)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.1,6000),under=new T.PerspectiveCamera(38,1,.1,6000)
 const here=n=>new URL(n,import.meta.url).href,plants=nursery(here('./garden/'),low,ISSUE),plan=survey(here('./house/'),low,ISSUE,lab),arriving=firmament(here('./sky/'),low,ISSUE)
 const aboard=lab?fitout(here('./saloon/'),low,'?r=boat2'):null;aboard?.catch(()=>{})
 // The yacht is shaped while the files are on their way, so it costs no waiting.
 const hull=boat(),sky=heavens(await arriving),mirror=new T.RenderTarget(4,4,{type:T.HalfFloatType,samples:low?0:4,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 // Where something is being put together, its edge glows rose gold.
 sky.seam=[1.35,.74,.56]
 const sea=water(renderer,sky,mirror.texture,low||!real);scene.add(sea.mesh)
 const dome=new T.Mesh(new T.SphereGeometry(5400,48,32),new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false}))
 dome.material.fog=false;dome.material.colorNode=sky.whole(normalize(positionWorld.sub(cameraPosition)));dome.frustumCulled=false;dome.renderOrder=-10;scene.add(dome)
 await sea.start()

 // Light that is brighter than the screen spills a little, the way it does in a lens.
 const frame=pass(scene,cam,{samples:4}),light=frame.getTextureNode('output'),halo=bloom(light,.022,.42,2.2)
 const expose=uniform(1.12),balance=uniform(new T.Vector3(1,1,1)),lamplit=uniform(0),room=uniform(vivid?1.22:1)
 const pipe=new T.RenderPipeline(renderer);pipe.outputColorTransform=false
 const tone=Fn(([c])=>{
  // In a room lit by lamps, colour settles a little and the shadows deepen, the way a camera takes it.
  const l=max(dot(c,vec3(.30,.50,.20)),.00002),s=mix(c,vec3(l),lamplit.mul(.10)).mul(pow(l.div(.25),lamplit.mul(.19)))
  // Keep a highlight's own colour as it rolls off.
  const x=s.mul(expose).mul(balance).toVar(),peak=max(max(x.r,x.g),x.b),span=room.sub(.62),to=peak.greaterThan(.62).select(room.sub(span.mul(span).div(peak.sub(.62).add(span))),peak)
  const y=x.mul(to.div(max(peak,.0001)))
  return mix(y,vec3(to),smoothstep(1.4,7,peak).mul(.22))
 })
 pipe.outputNode=renderOutput(vec4(tone(light.rgb.add(halo.rgb)),1),T.NoToneMapping,T.SRGBColorSpace,true)

 let lean=0,grade=1,w=1,h=1,dpr=1,last=-1,since=0
 function resize(width,height,quality=1){
  w=width;h=height;grade=quality
  // A fixed budget of pixels, so a large screen is drawn steadily sharp, not sharp then soft.
  dpr=Math.min(devicePixelRatio*quality,low?2.25:2,Math.sqrt((low?2600000:4600000)/(w*h)))
  renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)
  const k=(low?.5:.7)*[1,.72,.6][lean];mirror.setSize(Math.round(w*dpr*k),Math.round(h*dpr*k))
 }
 // The house stands at the water's edge, turned a little so you see along it.
 const site=new T.Vector3(0,0,-38),turned=.375
 const local=(x,y,z)=>{const c=Math.cos(turned),s=Math.sin(turned);return [site.x+x*c+z*s,y,site.z-x*s+z*c]}
 const place=garden(scene,sky,await plants,{low}),trip=lab?voyage(local):stroll(local),berth=new T.Vector3(...trip.berth)
 // Which way the evening faces. On the lab the brightest of it stays to the right of the yacht, with the rose cloud behind her.
 {const a=local(-13.4,0,31),b=local(-2.2,0,2.2);sky.bearing.value=Math.atan2(b[0]-a[0],-(b[2]-a[2]))}
 place.place(site,turned);place.root.visible=true
 let line=.5,home=null,vessel=null,cabin=null,shown=-1
 function pose(t,u,dx,dy){
  const tall=w<=h,k=trip.at(u,tall),near=1-(k.near===undefined?k.aboard:k.near*.55),first=1-smooth(u/.5),deck=Math.cos(k.pitch)
  cam.aspect=w/h;cam.fov=k.fov;line=k.line
  const reach=lerp(.35,1,first),sway=k.eye[1]>8?0:1,turn=trip.turn??.16
  cam.position.set(k.eye[0]+Math.cos(k.yaw)*dx*reach*(near*.9+.25)*sway,k.eye[1]+dy*.30*(near*.8+.2)*sway+Math.sin(t*.6)*.02*near,k.eye[2]-Math.sin(k.yaw)*dx*reach*(near*.9+.25)*sway)
  cam.rotation.order='YXZ';cam.rotation.set(k.pitch-dy*.05*(1-first)*deck,k.yaw-dx*lerp(turn,.03,first)*deck,0)
  // Start exactly on the still, then let the frame open to whatever shape the screen is.
  const A=tall?LAND.tall:LAND.wide,y=lerp(1,Math.max(w/(h*A),1),first),H=h*y,W=w*y,X=(W-w)/2,Y=(.5-line)*H+(H-h)*LAND.at
  cam.setViewOffset(W,H,X,Y,w,h);cam.updateMatrixWorld()
  under.copy(cam,false);under.position.y=-cam.position.y;under.rotation.order='YXZ';under.rotation.set(-cam.rotation.x,cam.rotation.y,0);under.setViewOffset(W,H,X,-Y+(H-h),w,h);under.updateMatrixWorld()
  return {tall,k}
 }
 const v=new T.Vector3(),ray=new T.Raycaster()
 function disturb(a,b,amount){
  ray.setFromCamera(new T.Vector2(2*a-1,1-2*b),cam);const d=ray.ray.direction,o=ray.ray.origin;if(d.y>-.01)return
  const k=-o.y/d.y;if(k<90)sea.touch(o.x+d.x*k,o.z+d.z*k,amount)
 }
 // Prepare every material before it is met, in view or not: first as the camera sees it, then as the water mirrors it. three.js
 // hands the page back as it goes. Left alone, each would be built the moment it scrolled into view, and the picture would catch.
 async function prepare(...groups){
  const all=[];for(const g of groups)g?.traverse(o=>all.push(o))
  const listed=start=>{
   const was=all.map(o=>[o.visible,o.frustumCulled]);for(const o of all){o.visible=true;o.frustumCulled=false}
   try{return start()}finally{all.forEach((o,i)=>{[o.visible,o.frustumCulled]=was[i]})}
  }
  try{
   await listed(()=>frame.compileAsync(renderer))
   await listed(()=>{dome.visible=sea.mesh.visible=false;renderer.setRenderTarget(mirror);try{return renderer.compileAsync(scene,under)}finally{renderer.setRenderTarget(null);dome.visible=sea.mesh.visible=true}})
  }catch(e){console.warn('Prepared as it goes',e)}
 }
 // Bring in the house, with the light traced through its rooms, and the yacht.
 async function settle(){
  if(home)return
  const made=dwelling(scene,sky,await plan,low);made.root.position.copy(site);made.root.rotation.y=turned;made.spin.value=turned
  vessel=moored(scene,sky,hull);vessel.at.value.copy(berth);vessel.way.value.fromArray(trip.way);vessel.band.value=trip.band
  if(aboard&&hull.hollow)cabin=saloon(vessel,sky,await aboard)
  await prepare(made.root,place.root,vessel.root)
  home=made;return made
 }
 // What has been put together stays together: the table and the yacht only ever move towards being finished.
 let laid=0,bow=-1e4,up=0
 function draw(t,u,dx=0,dy=0,paint=1){
  const still=!!api.instant,dt=last<0?.016:Math.min(.05,Math.max(.001,t-last));last=t
  // The view is never still: a slow drift from the moment the scene takes over, so the shore, the house and the island slide against each other.
  if(!still&&!lab){const ease=1-smooth(u/.5);dx+=Math.sin(since*.13)*1.25*ease;dy+=(Math.sin(since*.09+.6)-Math.sin(.6))*.22*ease}
  if(home)since+=dt
  const {tall,k}=pose(t,u,dx,dy),lens=2*Math.tan(cam.fov*Math.PI/360)/(h*dpr)
  sky.clock.value=t;sky.blow(still?api.wind:since);sea.eye.value.set(cam.position.x,cam.position.z);sea.pixel.value=place.pixel.value=lens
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
   lamplit.value=Math.max(c,k.aboard*.35);const b=k.aboard;balance.value.set(1-.12*c-.09*b,1+.055*c+.01*b,1+.28*c+.25*b)
  }
  // Looking out at the sunset through a dark room, the glow of the lens would wash over everything.
  halo.strength.value=lean>1?0:.022*(lab?1:1-.75*smooth((u-2.4)/.3)*(1-smooth((u-3.7)/.15)))
  sea.step(t,dt)
  dome.visible=sea.mesh.visible=false;place.below.value=1;place.thin(place.share*.5);if(vessel)vessel.below.value=1;if(home)home.below.value=1
  renderer.setRenderTarget(mirror);renderer.render(scene,under);renderer.setRenderTarget(null)
  dome.visible=sea.mesh.visible=true;place.below.value=0;place.thin(place.share);if(vessel)vessel.below.value=0;if(home)home.below.value=0
  pipe.render()
 }
 function dispose(){cabin?.dispose();cabin=null;vessel?.dispose();vessel=null;home?.dispose();home=null;scene.traverse(o=>{o.geometry?.dispose?.();o.material?.dispose?.()});mirror.dispose();pipe.dispose?.();renderer.dispose()}
 const api={draw,resize,settle,place,disturb,dispose,vivid,real,renderer,instant:false,wind:0,dress(where,colour){if(where==='yacht')cabin?cabin.dress(...colour):vessel?.dress(colour);else home?.dress(...colour)},get lean(){return lean},set lean(n){lean=Math.max(0,Math.min(2,n|0));resize(w,h,grade)},get pixels(){return [Math.round(w*dpr),Math.round(h*dpr),dpr]}}
 canvas.opening=api
 renderer.onDeviceLost=info=>{if(info?.reason!=='destroyed')api.lost?.()}
 return api
}
