// assembl's opening: moonrise over open water, drawn with three.js on WebGPU (WebGL 2 where a browser has no WebGPU yet).
import * as T from 'three/webgpu'
import {pass,vec3,vec4,float,uniform,renderOutput,screenUV,mix,smoothstep,length,positionWorld,cameraPosition,normalize,Fn,uv,attribute,vec2,max,dot,pow,hash,instanceIndex,mrt,normalView,velocity,velocityViewZ,packNormalToRGB,unpackRGBToNormal,sample,rtt,builtinIndirectDiffuseContext} from 'three/tsl'
import {bloom} from 'three/addons/tsl/display/BloomNode.js'
import {ssgi} from 'three/addons/tsl/display/SSGINode.js'
import {temporalDenoise} from 'three/addons/tsl/display/DenoiseNode.js'
import {reprojectedBeauty} from 'three/addons/tsl/display/ReprojectedBeautyNode.js'
import {heavens,studio} from './sky.js'
import {water} from './sea.js'
import {strokes,tubes,specks,pearl} from './letters.js'
import {dust} from './dust.js'
import {moored} from './yacht.js'
import {survey,dwelling} from './house.js'
import {hearth} from './fire.js'
import {cumulus} from './clouds.js'
import {nursery,garden} from './garden.js'
import {firmament} from './dusk.js'
import {voyage} from './voyage.js'

// The files that go with this version of the scene. Browsers keep them for an hour, so a new version asks for them by a new name.
const ISSUE='?r=dusk6'
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x)),lerp=(a,b,t)=>a+(b-a)*t
let seed=41;const rand=()=>(seed=(seed*16807)%2147483647)/2147483647
// Half the width of a stroke, in the logo's own units: the same weight as the logo in the header.
const R=1.42
// How far the dust and the skin have come, t seconds after the scene is ready.
export function writing(t){return [clamp(t/3.6),clamp(t/3.6)>0?1:0,clamp((t-2.5)/2.3)]}

export async function opening(canvas,low,{webgl=false,figure=null,bounce=!low,front=false,boat=null}={}){
 // 'boat' is the yacht on the water. 'lab' is the lab's whole journey: yacht, garden and house in one evening.
 const lab=front==='lab',ashore=front===true||lab
 // On a screen that can show it, highlights are sent brighter than white: the moon's path really does shine.
 const vivid=!webgl&&!!navigator.gpu&&matchMedia('(dynamic-range: high)').matches
 const renderer=new T.WebGPURenderer({canvas,antialias:false,forceWebGL:webgl,powerPreference:'high-performance',...(vivid?{outputType:T.HalfFloatType}:{})})
 await renderer.init()
 const real=!!renderer.backend.isWebGPUBackend
 renderer.toneMapping=T.NoToneMapping;renderer.shadowMap.enabled=!low;renderer.setClearColor(0,0)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.1,6000),under=new T.PerspectiveCamera(38,1,.1,6000)
 const here=n=>new URL(n,import.meta.url).href,coming=ashore?[nursery(here('./garden/'),low,ISSUE),survey(here('./house/'),low,ISSUE,!lab)]:null,arriving=front?firmament(here('./sky/'),low,ISSUE):null
 // The yacht is shaped while the files are on their way, so it costs no waiting.
 const hull=boat?.(),evening_=await arriving
 const sky=heavens(real&&!front&&globalThis.CLOUDS!==0?(moon)=>cumulus(renderer,moon,low||globalThis.CLOUDS===1):null,front,evening_),mirror=new T.RenderTarget(4,4,{type:T.HalfFloatType,samples:low?0:4,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 if(front){sky.blue.value=1;sky.show.value=0;sky.moon.value.set(.3,.35,-1).normalize()}
 const sea=water(renderer,sky,mirror.texture,low||!real,lab)
 if(lab)sky.seam=[1.35,.74,.56]
 scene.add(sea.mesh);const air=studio();scene.environment=air
 const dome=new T.Mesh(new T.SphereGeometry(5400,48,32),new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false}))
 dome.material.fog=false;dome.material.colorNode=sky.whole(normalize(positionWorld.sub(cameraPosition)));dome.frustumCulled=false;dome.renderOrder=-10;scene.add(dome)
 const key=new T.DirectionalLight(0xe4edff,1.15),back=new T.DirectionalLight(0xcfe0ff,4.2);key.position.set(-9,12,10);if(!front)scene.add(key,back)
 const body=pearl(sky,sky.clock,air),letters=new T.Mesh(new T.BufferGeometry(),body.m);letters.frustumCulled=false;scene.add(letters);letters.visible=false
 const stars=dust(renderer,sky,lab?64:real?(low?70000:210000):(low?26000:80000));scene.add(stars.o)
 await sea.start()

 // Light that is brighter than the screen spills a little, the way it does in a lens.
 const frame=pass(scene,cam,{samples:4})
 // Global illumination. Every frame, light leaving the sea, the lamps, the pearl and the paint is gathered again from what the
 // camera can see (SSGI, in high dynamic range), cleaned up over time, and fed back into each surface as indirect light, so
 // colour bounces between things and corners go dark on their own.
 let indirect=null
 if(real&&bounce&&!ashore){
  const guide=pass(scene,cam,{type:T.UnsignedByteType});guide.transparent=false
  guide.setMRT(mrt({output:packNormalToRGB(normalView),velocity:vec3(velocity,velocityViewZ)}));guide.getTexture('velocity').type=T.HalfFloatType
  const depth=guide.getTextureNode('depth'),packed=guide.getTextureNode(),normal=sample(at=>unpackRGBToNormal(packed.sample(at)))
  const gather=ssgi(rtt(reprojectedBeauty(frame,guide)),depth,normal,cam)
  gather.resolutionScale=.5;gather.sliceCount.value=2;gather.stepCount.value=8;gather.radius.value=7;gather.thickness.value=.8;gather.giIntensity.value=9;gather.aoIntensity.value=1.15
  const clean=temporalDenoise(vec4(gather.getGINode().rgb,gather.getAONode().r),{depth,normal,camera:cam,velocity:guide.getTextureNode('velocity'),alpha:true}).getTextureNode().sample(screenUV)
  indirect=builtinIndirectDiffuseContext(vec4(clean.rgb.mul(Math.PI),clean.a.oneMinus()));frame.contextNode=indirect
 }
 const light=frame.getTextureNode('output'),halo=bloom(light,.22,.42,front?2.2:.95),expose=uniform(1.12),balance=uniform(new T.Vector3(1,1,1)),room=uniform(vivid?(front?1.22:1.9):1),pale=front?.22:.55
 const pipe=new T.RenderPipeline(renderer);pipe.outputColorTransform=false
 const tone=Fn(([c])=>{
  // Keep a highlight's own colour as it rolls off.
  const x=c.mul(expose).mul(balance).toVar(),peak=max(max(x.r,x.g),x.b),span=room.sub(.62),to=peak.greaterThan(.62).select(room.sub(span.mul(span).div(peak.sub(.62).add(span))),peak)
  const y=x.mul(to.div(max(peak,.0001)))
  return mix(y,vec3(to),smoothstep(1.4,7,peak).mul(pale))
 })
 pipe.outputNode=renderOutput(vec4(tone(light.rgb.add(halo.rgb)),1),T.NoToneMapping,T.SRGBColorSpace,true)

 let lean=0,grade=1
 let w=1,h=1,dpr=1,lit=false,wordFor='',lines=null,last=-1
 function resize(width,height,quality=1){
  w=width;h=height;grade=quality
  // A fixed budget of pixels, so a large screen is drawn steadily sharp, not sharp then soft.
  dpr=Math.min(devicePixelRatio*quality,low?2.25:2,Math.sqrt((low?2600000:(place?4600000:8400000))/(w*h)))
  renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)
  const k=(low?.5:front?.7:.6)*[1,.72,.6][lean];mirror.setSize(Math.round(w*dpr*k),Math.round(h*dpr*k))
  stars.u.size.value=Math.max(1.5,dpr*1.18)
 }
 // The house stands at the water's edge, turned a little so you see along it. The yacht lies past the end of its deck.
 const site=new T.Vector3(0,0,-38),turned=.375,berth=new T.Vector3(0,0,-30)
 const local=(x,y,z)=>{const c=Math.cos(turned),s=Math.sin(turned);return [site.x+x*c+z*s,y,site.z-x*s+z*c]}
 let line=.5,home=null,since=0
 const grown=ashore?garden(scene,sky,await coming[0],{low,growing:lab}):null,place=grown,trip=lab?voyage(local):null
 // Which way the evening faces. On the lab the brightest of it stays to the right of the yacht, with the rose cloud behind her.
 if(ashore){const a=local(-13.4,0,31),b=local(-2.2,0,2.2);sky.bearing.value=Math.atan2(b[0]-a[0],-(b[2]-a[2]))}else if(front)sky.bearing.value=.30
 if(place){place.place(site,turned);place.root.visible=true}
 // Where the camera goes once the house is built: [how far, eye, what it faces, field of view, height of the horizon].
 // The first frame is also a still (home-wide, home-tall), so its shape is fixed and it fills the screen the way that picture does.
 const LAND={wide:1.6,tall:.46,at:.36}
 const walk=tall=>front?(tall
  ?[[0,local(-14.5,2.0,42),local(1.0,0,0),50,.60],[.36,local(-14.5,2.1,38),local(1.2,0,0),50,.44],[.60,local(-9.0,2.35,21),local(-1.5,0,0),50,.50],[.76,local(-1.5,2.5,15),local(1.6,0,0),52,.50],[.89,[20,2.9,-13],[24,0,-60],49,.46]]
  :[[0,local(-13.4,1.65,31),local(-2.2,2.2,2.2),46,.70],[.36,local(-12.2,1.75,26),local(-1.2,1.8,0),46,.55],[.60,local(-8.6,2.1,17.5),local(-1.4,1.2,0),44,.53],[.76,local(-1.2,2.3,13),local(1.4,1.4,0),44,.52],[.89,[19,2.8,-14],[22,0,-60],40,.47]])
 :tall
  ?[[0,local(-15,2.1,42),local(1.2,0,0),50,.40],[.36,local(-9.5,2.35,21),local(-1.5,0,0),50,.50],[.62,local(-1.5,2.5,15),local(1.6,0,0),52,.50],[.80,[20,2.9,-13],[24,0,-60],49,.46]]
  :[[0,local(-13.6,2.0,35.5),local(.4,0,0),36,.475],[.34,local(-8.6,2.3,17.5),local(-1.4,0,0),40,.53],[.60,local(-1.2,2.45,12.5),local(1.4,0,0),42,.52],[.80,[19,2.8,-14],[22,0,-60],38,.47]]
 const cubic=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t)
 function along(keys,u){
  let i=0;while(i<keys.length-2&&u>keys[i+1][0])i++
  const A=keys[Math.max(0,i-1)],B=keys[i],C=keys[i+1],D=keys[Math.min(keys.length-1,i+2)],t=clamp((u-B[0])/(C[0]-B[0]))
  const mix3=k=>B[k].map((_,n)=>cubic(A[k][n],B[k][n],C[k][n],D[k][n],t)),one=k=>cubic(A[k],B[k],C[k],D[k],t)
  return {eye:mix3(1),to:mix3(2),fov:one(3),line:one(4)}
 }
 // One move: from the word, through its dust, to the house, along its deck, over the water to the boat, round it, and under.
 function pose(t,p,dx,dy,arrival,progress,orbit,elevation,tour=0){
  if(lab){
   const tall=w<=h,k=trip.at(tour,tall),near=1-k.aboard,first=1-smooth(tour/.5),deck=Math.cos(k.pitch)
   cam.aspect=w/h;cam.fov=k.fov;line=k.line
   const lean=lerp(.35,1,first),sway=k.eye[1]>8?0:1
   cam.position.set(k.eye[0]+Math.cos(k.yaw)*dx*lean*(near*.9+.25)*sway,k.eye[1]+dy*.30*(near*.8+.2)*sway+Math.sin(t*.6)*.02*near,k.eye[2]-Math.sin(k.yaw)*dx*lean*(near*.9+.25)*sway)
   cam.rotation.order='YXZ';cam.rotation.set(k.pitch-dy*.05*(1-first)*deck,k.yaw-dx*lerp(.16,.03,first)*deck,0)
   // Start exactly on the still, then let the frame open to whatever shape the screen is.
   const A=tall?LAND.tall:LAND.wide,y=lerp(1,Math.max(w/(h*A),1),first),H=h*y,W=w*y
   const X=(W-w)/2,Y=(.5-line)*H+(H-h)*LAND.at
   cam.setViewOffset(W,H,X,Y,w,h);cam.updateMatrixWorld()
   under.copy(cam,false);under.position.y=-cam.position.y;under.rotation.order='YXZ';under.rotation.set(-cam.rotation.x,cam.rotation.y,0);under.setViewOffset(W,H,X,-Y+(H-h),w,h);under.updateMatrixWorld()
   return {tall,near:1,pass:0,skim:0}
  }
  const aspect=w/h,tall=aspect<=1,travel=front?1:smooth((p-.03)/.5),near=figure?0:travel,pass=smooth((progress+.18)/.51),skim=smooth((progress-.22)/.28)
  const reach=tall?Math.max(36,26/aspect):Math.max(33,57/aspect)
  const high=lerp(lerp(2.15+dy*.5,2.5,travel),3.2+dy*.4+pass*2.6+elevation*12,near)
  cam.aspect=aspect
  let eye=[berth.x+dx*lerp(2.4,1.2,near),lerp(high,1.05,skim)+Math.sin(t*.6)*.03,figure?lerp(27,21,travel)+arrival*5:lerp(27+arrival*5,berth.z+reach-7*pass-6*skim,near)],yaw=dx*lerp(.075,.03,near)
  let fov=lerp(tall?50:38,tall?46:36,near),hor=lerp(tall?.46:.475,tall?(figure?.36:.275+.10*(1-api.pan)):.44,near),pan=tall||figure?0:-.15*near*(1-skim)*api.pan
  if(home){
   const keys=walk(tall),e=smooth((tour-.72)/.28),last=keys[keys.length-1];keys.push([1,[berth.x,3.2+pass*2.6,berth.z+reach],[berth.x,0,berth.z-20],tall?46:36,hor])
   const k=along(keys,tour),away=tour<1?1:0
   const face=Math.atan2(k.eye[0]-k.to[0],k.eye[2]-k.to[2])
   if(away){
    const start=[dx*2.4,2.15+dy*.5+Math.sin(t*.6)*.03,27+arrival*5],wide=[k.eye[0]+dx*1.1,k.eye[1]+dy*.35+Math.sin(t*.6)*.02,k.eye[2]]
    eye=start.map((x,i)=>lerp(x,wide[i],near));yaw=lerp(dx*.075,face+dx*.03,near)+orbit*.12*near*(1-e)
    fov=lerp(tall?50:38,k.fov,near);hor=lerp(tall?.46:.475,k.line,near);pan=pan*e-(tall?0:.115*near*(front?smooth((tour-.10)/.18)*(1-smooth((tour-.46)/.18)):1-smooth((tour-.16)/.24)))
   }
  }
  // The lab lands on the yacht instead: a long way across the water, drawing in and round as you scroll.
  if(front==='boat'){
   const u=smooth(p),swing=(tall?-.10:-.16)+.34*u,far=lerp(tall?62:30,tall?50:23.5,u);fov=tall?46:36;hor=lerp(tall?.525:.655,tall?.46:.57,u);pan=0
   yaw=swing+dx*.03;eye=[berth.x+Math.sin(swing)*far+dx*1.1,2.3+dy*.35+u*1.1+Math.sin(t*.6)*.02,berth.z+Math.cos(swing)*far]
  }
  cam.fov=fov;cam.position.set(...eye);cam.rotation.order='YXZ';cam.rotation.set(-1.488*skim,yaw,0)
  line=hor
  const off=(.5-line)*(1-skim)
  // Fill the screen the way the still does: scale the fixed frame until it covers, keep the same point in place.
  let W=w,H=h,X=pan*w,Y=off*h
  if(front&&(home||front==='boat')){const c=home?1-smooth((tour-.80)/.2):1,A=tall?LAND.tall:LAND.wide,k=Math.max(w/(h*A),1),y=lerp(1,k,c);H=h*y;W=w*y;X=pan*w+(W-w)/2;Y=off*H+(H-h)*LAND.at}
  cam.setViewOffset(W,H,X,Y,w,h);cam.updateMatrixWorld()
  under.copy(cam,false);under.position.y=-cam.position.y;under.rotation.order='YXZ';under.rotation.set(-cam.rotation.x,cam.rotation.y,0);under.setViewOffset(W,H,X,-Y+(H-h),w,h);under.updateMatrixWorld()
  return {tall,near,pass,skim}
 }
 let api={pan:1,bare:false}
 const v=new T.Vector3(),ray=new T.Raycaster()
 // Build the word where the page has set it, so the picture and the layout agree at every size.
 function spell(){
  if(front)return
  const el=document.querySelector('[data-wordmark]'),svg=el?.querySelector('svg');if(!svg)return
  let x=0,y=0;for(let e=el;e&&e!==document.body;e=e.offsetParent){x+=e.offsetLeft;y+=e.offsetTop}
  const now=[x,y,el.offsetWidth,w,h].join();if(now===wordFor)return
  wordFor=now;lines??=strokes(svg)
  pose(0,0,0,0,0,-1,0,0)
  const on=(X,Y)=>{v.set(X/w*2-1,1-Y/h*2,.5).unproject(cam).sub(cam.position);return v.multiplyScalar(-cam.position.z/v.z).add(cam.position).clone()}
  const unit=el.offsetWidth/209,a=on(x,y+unit),b=on(x+el.offsetWidth,y+unit),U=(b.x-a.x)/209
  const place=(px,py,pz)=>[a.x+px*U,a.y-py*U,pz*U]
  letters.geometry.dispose();letters.geometry=tubes(lines,place,R,low?16:26)
  const s=specks(stars.count,lines,place,R,rand);stars.shape(s.at,s.nor);stars.u.reset.value=1
  // The moon stands above the word.
  const M=globalThis.MOON||[w>h?.77:.72,w>h?.2:.2,.088,1,0],c=on(w*M[0],h*M[1]).sub(cam.position).normalize()
  sky.moon.value.copy(c);sky.real?.relight();sky.size.value=M[2];sky.soft.value=M[3];if(M[4]&&!lit){lit=true;sky.face()}sky.show.value=M[4];back.position.copy(c).multiplyScalar(50)
  stars.u.path.value.set(c.x,0,c.z).normalize()
 }
 function point(a,b){
  if(a==null){stars.u.hand.value.w=0;return}
  ray.setFromCamera(new T.Vector2(2*a-1,1-2*b),cam);const d=ray.ray.direction,o=ray.ray.origin,k=-o.z/d.z
  stars.u.hand.value.set(o.x+d.x*k,o.y+d.y*k,.2,1)
 }
 function disturb(a,b,amount){
  ray.setFromCamera(new T.Vector2(2*a-1,1-2*b),cam);const d=ray.ray.direction,o=ray.ray.origin;if(d.y>-.01)return
  const k=-o.y/d.y;if(k<90)sea.touch(o.x+d.x*k,o.z+d.z*k,amount)
 }
 let vessel=null,shown=-1,built=0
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
 function aboard(boat){if(vessel)return;vessel=moored(scene,sky,boat,low,!!front);if(!home&&!lab)stars.hull(boat.lines(stars.count,rand));vessel.at.value.copy(berth)}
 // Bring in the house: its rooms, the light traced through them, and the drawing the dust follows.
 async function settle(base=new URL('./house/',import.meta.url).href){
  if(home)return
  const plan=await(coming?.[1]??survey(base,low,ISSUE)),flame=hearth(renderer,sky,real&&!low);flame.warm?.(150)
  const made=dwelling(scene,sky,plan,flame,low);made.flame=flame;made.root.position.copy(site);made.root.rotation.y=turned;made.spin.value=turned
  berth.set(...(lab?trip.berth:[43.5,0,-41]));vessel?.at.value.copy(berth);stars.hull(made.lines(stars.count,rand))
  if(hull)aboard(hull)
  await prepare(made.root,place?.root,vessel?.root,real&&!lab?stars.o:null);if(real&&!lab)await stars.ready()
  home=made;return made
 }
 // A shape made ahead of time: metres across, up and towards you, and a colour for each speck.
 function trace(points,scale=8.8/16000){
  const from=new Int16Array(points),n=from.length/4,out=new Float32Array(stars.count*4),j=()=>(rand()+rand()+rand()-1.5)*.05
  for(let i=0;i<stars.count;i++){const k=i%n*4;out.set([from[k]*scale+j(),from[k+1]*scale+j(),-from[k+2]*scale+j(),from[k+3]],i*4)}
  stars.hull(out)
 }
 if(figure)trace(figure)
 function draw(t,p,dx,dy,glow=0,progress=-1,orbit=0,elevation=0,paint=0,arrival=0,set=1,skin=1,tour=0,draft=0){
  spell();if(!real)draft=0
  // The view is never still: a slow drift from the moment the scene takes over, so the shore, the house and the island slide against each other.
  if(place&&!api.instant&&!lab){const ease=1-smooth(tour/.5);dx+=Math.sin(since*.13)*1.25*ease;dy+=Math.sin(since*.09+.6)*.22*ease-.22*Math.sin(.6)*ease}
  const {tall,near,pass,skim}=pose(t,p,dx,dy,arrival,progress,orbit,elevation,tour)
  const dt=last<0?.016:Math.min(.05,Math.max(.001,t-last));last=t
  sea.dive.value=skim;sky.clock.value=t;sea.eye.value.set(cam.position.x,cam.position.z)
  const lens=2*Math.tan(cam.fov*Math.PI/360)/(h*dpr);sea.pixel.value=lens;if(place)place.pixel.value=lens
  const u=stars.u,gone=smooth((p-.012)/.17),solid=clamp((p-.37)/.17),angle=lab?-trip.heading(tour):.52-.10*(home?1:near)-.50*pass+(home&&tour<1?0:orbit)+.012*Math.sin(t*.29)
  u.clock.value=t;u.dt.value=dt;u.gather.value=set;built=home?(api.instant?1:Math.min(1,built+dt*.9)):0;u.flow.value=(home||vessel||figure)?clamp((p-.03)/.34):0;u.fade.value=figure||front?1:1-smooth((p-(home?.44:.50))/.11)
  if(figure){u.yaw.value=.05*Math.sin(t*.35);u.mooring.value.set(tall?.3:.6,tall?5.4:5.0,tall?-14:-12)}
  else if(home){u.yaw.value=turned;u.mooring.value.copy(site)}
  else{u.yaw.value=-angle;u.mooring.value.set(berth.x,berth.y+.03*Math.sin(t*1.1),berth.z)}
  if(front){u.gather.value=u.flow.value=1}
  if(lab)draft=real?trip.drawn(tour):0
  stars.o.visible=front?draft>0&&!!home:!api.bare&&!!wordFor&&(!!figure||p<(home?.55:.62))
  u.calm.value=smooth((skin-.35)/.6)*(1-gone);body.front.value=lerp(-.2,1.3,skin);body.gone.value=lerp(-.3,1.35,gone);body.glow.value=1+glow*.5;letters.visible=!front&&!api.bare&&skin>0&&gone<1
  if(vessel){
   vessel.root.visible=lab?tour<1.52:!figure&&(home?tour>.4:front||solid>0)&&skim<.94
   if(vessel.lamp){vessel.lamp.visible=vessel.root.visible;vessel.lamp.position.copy(berth).add(v.set(-15,17,17));vessel.spot.position.copy(berth)}
   vessel.root.position.set(berth.x,berth.y+.022*Math.sin(t*.83)+.012*Math.sin(t*1.31+1),berth.z);vessel.root.rotation.set(.0075*Math.sin(t*.71)+.004*Math.sin(t*1.13+2),-angle,.0022*Math.sin(t*.57+1));vessel.at.value.copy(vessel.root.position);vessel.turn.value=-angle
   vessel.hide.value=lab?trip.bow(tour):solid<1&&!home&&!front?-13+27*solid:1e4
   if(paint!==shown){vessel.colour((front?[0x8b8f92,0xf3ede4,0x0b5a55,0x14263a,0xa27a58]:[0x78868d,0xd7e3e5,0x095351,0x132434,0x967255])[paint]);shown=paint}
  }
  if(place){since+=home?dt:0;// The lamps are on from the first frame, so the still and the scene are the same picture.
   if(home)home.glow.value=globalThis.LAMPS??1;place.lamps.value=globalThis.LAMPS??1}
  if(home){
   const up=front?1-draft:Math.min(solid,built);home.root.visible=!figure&&up>0&&skim<.6;home.hide.value=lab?trip.roof(tour):up<1?-.5+9.6*up:1e4;if(front)u.front.value=lab?1.0:home.hide.value
   if(home.root.visible){home.face(cam);if(lab||up>.3&&tour<.9)home.flame.step(dt)}
   if(lab){
    home.settle(dt);vessel?.settle(dt)
    const g=trip.grown(tour),top=trip.roof(tour);place.grow.value=g;for(const o of place.plants)o.visible=g>0
    home.tear.value=1-smooth((tour-3.36)/.16);home.cap.visible=top<4&&home.tear.value<.5;home.cap.position.y=top-.012
   }
  }
  if(front){
   // Indoors the eye settles to lamplight: whites turn cream instead of orange, and the evening outside goes bluer.
   let k=0;if(home){const q=home.root.worldToLocal(v.copy(cam.position)),d=Math.hypot(Math.max(0,Math.abs(q.x)-9.2),Math.max(0,q.y-4),Math.max(0,Math.abs(q.z+.4)-3.6));k=1-smooth(d/3.4);if(lab)k=Math.max(k,.85*smooth((tour-3.2)/.2))}
   if(lab)k=Math.max(k,.55*trip.at(tour,tall).aboard)
   balance.value.set(1-.09*k,1+.02*k,1+.23*k)
  }
  halo.strength.value=lean>1?0:front?.022*(place&&!lab?1-.75*smooth((tour-.66)/.08)*(1-smooth((tour-.9)/.05)):1):lerp(.22,.16,near);back.intensity=lerp(4.2,1.7,near);key.intensity=lerp(1.15,.35,near)
  if(skim<1){sea.step(t,dt);if(lit||t>0)sky.real?.step(dt,!!api.instant)}
  // Moving the dust needs compute. Without WebGPU the letters and the boat close over on their own.
  if(!real)stars.o.visible=false
  if(front)sea.still.value=1
  if(front==='boat'){sea.calm.value=1;sea.heft.value=globalThis.HEFT??.13;sea.limit.value=cam.position.distanceTo(berth)+12}
  // The house stands in a sheltered bay, so the water settles as you come in.
  if(home&&front){sea.calm.value=1;sea.heft.value=globalThis.HEFT??.11;sea.limit.value=400}
  else if(home){const quiet=near*(1-.55*smooth((tour-.66)/.3));sea.calm.value=quiet;sea.limit.value=place?400:Math.max(cam.position.distanceTo(site)+7,tour>.4?cam.position.distanceTo(berth)+10:0);sea.heft.value=lerp(1,.26,quiet)}
  sea.glint.value=front?0:home?lerp(.8,tour<1?.15:.4,near):tall?lerp(1,.42,near):lerp(1,.8,near)
  if(stars.o.visible)stars.step()
  if(skim<.96){
   dome.visible=sea.mesh.visible=false;body.below.value=u.below.value=1;if(vessel)vessel.below.value=1;if(home)home.below.value=1;if(place){place.below.value=1;place.thin(place.share*.5)}
   u.lens.value=lens/(low?.5:.6)*.8
   renderer.setRenderTarget(mirror);renderer.render(scene,under);renderer.setRenderTarget(null)
   dome.visible=sea.mesh.visible=true;body.below.value=u.below.value=0;if(vessel)vessel.below.value=0;if(home)home.below.value=0;if(place){place.below.value=0;place.thin(place.share)}
  }
  u.lens.value=lens
  pipe.render()
 }
 function dispose(){vessel?.dispose();vessel=null;home?.dispose();home=null;scene.traverse(o=>{o.geometry?.dispose?.();o.material?.dispose?.()});mirror.dispose();pipe.dispose?.();renderer.dispose()}
 api={draw,resize,aboard,settle,place,dress(where,colour){if(where==='yacht')vessel?.dress(colour);else home?.dress(...colour)},get lean(){return lean},set lean(n){lean=Math.max(0,Math.min(2,n|0));resize(w,h,grade)},get pixels(){return [Math.round(w*dpr),Math.round(h*dpr),dpr]},get home(){return home},trace,dispose,vivid,get bouncing(){return !!indirect&&frame.contextNode===indirect},set bouncing(on){if(!indirect)return;frame.contextNode=on?indirect:null;frame.needsUpdate=true},get moored(){return !!vessel},settled:true,point,disturb,renderer,real,sky,sea,stars,body,expose,halo,scene,cam,lost:null,bare:false,pan:1}
 canvas.opening=api
 renderer.onDeviceLost=info=>{if(info?.reason!=='destroyed')api.lost?.()}
 return api
}
