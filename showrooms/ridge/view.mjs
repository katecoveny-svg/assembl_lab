import * as T from '/assets/vendor/three/three.module.min.js'
import { house } from './house.mjs?v=r1'
import { landscape } from './land.mjs?v=r1'

const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const V=(...p)=>new T.Vector3(...p)
const stops=[
  [[1.5,5.83,29],[-.15,5.1,0],33.5],
  [[-.14,4.57,2.38],[-3.67,4.17,-.46],65],
  [[-4.837,4.64,1.911],[-7.34,4.25,-.12],61],
  [[-9.52,7.32,2.889],[-8.055,6.81,-.08],66],
  [[1.023,4.68,-.74],[1.65,4.39,15.2],61]
]
// A small half-float reflection source from the shared pavilion materials.
async function environment(){
  const raw=await fetch('/agency-home/pavilion/assets/pavilion-daylight-512.hdr')
  if(!raw.ok)throw Error('Daylight unavailable')
  const bytes=new Uint8Array(await raw.arrayBuffer())
  const dimensions=new TextDecoder().decode(bytes.subarray(0,180)).match(/-Y 256 \+X 512\n/)
  if(!dimensions)throw Error('Unexpected HDR dimensions')
  let read=dimensions.index+dimensions[0].length
  const data=new Uint16Array(512*256*4)
  const scan=new Uint8Array(2048)
  for(let y=255;y>=0;y--){
    read+=4
    for(let i=0;i<2048;){
      const c=bytes[read++]
      if(!c||c===128)throw Error('Incomplete daylight probe')
      if(c>128){scan.fill(bytes[read++],i,i+c-128);i+=c-128}
      else{scan.set(bytes.subarray(read,read+c),i);read+=c;i+=c}
    }
    for(let x=0;x<512;x++){
      const m=2**(scan[x+1536]-136),u=(y*512+x)*4
      for(let i=0;i<3;i++)data[u+i]=T.DataUtils.toHalfFloat(Math.min(28,m*scan[x+512*i]))
      data[u+3]=15360
    }
  }
  const texture=new T.DataTexture(data,512,256,T.RGBAFormat,T.HalfFloatType)
  texture.mapping=T.EquirectangularReflectionMapping
  texture.minFilter=texture.magFilter=T.LinearFilter;texture.needsUpdate=true
  return texture
}

export async function createView(canvas,config){
  const low=matchMedia('(pointer:coarse)').matches||innerWidth<690
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(33.5,1,.048,1800)
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=T.PCFSoftShadowMap
  scene.background=new T.Color(0xdecfbd)
  scene.fog=new T.FogExp2(0xdecfbd,.0024)
  const sun=new T.DirectionalLight(0xffe7b9,4.3)
  const hemi=new T.HemisphereLight(0xc2dcff,0xd4b89f,1.16)
  scene.add(sun,hemi,sun.target)
  sun.target.position.set(0,3,0)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:.25,far:74})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.setScalar(low?1536:2048)
  sun.shadow.bias=-.00015;sun.shadow.normalBias=.021
  const shadow=()=>{renderer.shadowMap.needsUpdate=true}
  const cache=new Map(),requests=[],loader=new T.TextureLoader()
  const anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
  function tex(url,u=1,v=1,linear=false){
    const id=[url,u,v,linear].join('|')
    if(cache.has(id))return cache.get(id)
    let t
    requests.push(new Promise(resolve=>{
      t=loader.load(url,resolve,undefined,()=>{console.warn('Texture unavailable',url);resolve()})
    }))
    t.anisotropy=anisotropy;t.wrapS=t.wrapT=T.RepeatWrapping
    if(!linear)t.colorSpace=T.SRGBColorSpace
    t.repeat.set(u,v)
    cache.set(id,t)
    return t
  }
  requests.push(environment().then(t=>{scene.environment=t;scene.environmentRotation.y=.7}).catch(()=>{}))
  const context={T,scene,renderer,camera,low,tex,shadow,sun}
  const land=landscape(context),building=house(context)
  await Promise.all(requests)
  let frame=0,disposed=false,pose=0,angle=0,pitch=0,zoom=1
  let width=0,height=0,flight=null,door=+config.open,doorTarget=door,prev=0
  const duskSky=new T.Color(0x9a93bb),duskGround=new T.Color(0x9e6e55),dust=new T.Color(0xd6a9a1),orange=new T.Color(0xffb682)
  function light(){
    const t=+config.dusk
    renderer.toneMappingExposure=1.05+.17*t
    scene.environmentIntensity=.66-.49*t
    scene.background.set(0xdecfbd).lerp(dust,t)
    scene.fog.color.copy(scene.background)
    hemi.color.set(0xc2dcff).lerp(duskSky,t);hemi.groundColor.set(0xd4b89f).lerp(duskGround,t)
    hemi.intensity=1.16-.35*t
    sun.position.set(18,22-17*t,27)
    sun.color.set(0xffe3b8).lerp(orange,t);sun.intensity=4.73-3.9*t
    shadow();land.update?.(t)
  }
  function desired(){
    const [a,b,view]=stops[pose]
    let from=V(...a),to=V(...b),fov=view
    if(!pose){
      const arm=new T.Spherical().setFromVector3(from.clone().sub(to))
      arm.theta+=angle;arm.phi=clamp(arm.phi+pitch,.54,1.677)
      // Widen the lens first, then dolly back on very narrow screens.
      const aspect=width/height
      fov=clamp(2*Math.atan(.525/aspect)*180/Math.PI,29,78)
      const fit=Math.max(1,.5/(aspect*Math.tan(fov*Math.PI/360)))
      arm.radius*=fit*zoom
      from=to.clone().add(V().setFromSpherical(arm))
    }else{
      const ray=new T.Spherical().setFromVector3(to.clone().sub(from))
      ray.theta+=angle;ray.phi=clamp(ray.phi+pitch,.54,2.48)
      to=from.clone().add(V().setFromSpherical(ray));fov=clamp(view*zoom+(width<height?18:0),34,99)
    }
    return {from,to,fov}
  }
  let centre=V()
  function draw(t){
    frame=0
    if(disposed)return
    if(door!==doorTarget){
      const advance=(prev?Math.min((t-prev)/690,.22):.025)
      door=reduced?doorTarget:clamp(door+Math.sign(doorTarget-door)*advance,0,1)
      building.open(door*door*(3-2*door))
    }
    prev=t
    const {from,to,fov}=desired()
    if(flight){
      const u=clamp((t-flight.start)/flight.duration,0,1),k=u*u*(3-2*u)
      camera.position.lerpVectors(flight.origin,from,k)
      centre.lerpVectors(flight.aim,to,k)
      camera.fov=flight.fov+(fov-flight.fov)*k
      if(u>=1)flight=null
    }else{
      camera.position.copy(from);centre.copy(to);camera.fov=fov
    }
    camera.lookAt(centre)
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
    if(flight||door!==doorTarget)invalidate()
  }
  function invalidate(){if(!frame&&!disposed)frame=requestAnimationFrame(draw)}
  function resize(){
    width=Math.max(1,canvas.clientWidth);height=Math.max(1,canvas.clientHeight)
    const scale=Math.min(devicePixelRatio||1,low?2.15:1.75,Math.sqrt((low?1370000:2640000)/(width*height)))
    renderer.setPixelRatio(scale);renderer.setSize(width,height,false)
    camera.aspect=width/height
    invalidate()
  }
  const events=new AbortController(),opts={signal:events.signal}
  const observe=new ResizeObserver(resize)
  observe.observe(canvas)
  function move(x,y){
    flight=null
    angle=clamp(angle-x*(pose?4.3:3.6),pose?-Math.PI*2:-1.37,pose?Math.PI*2:1.37)
    pitch=clamp(pitch-y*(pose?2.38:1.87),pose?-1.22:-.97,pose?.88:.138)
    invalidate()
  }
  function scale(r){
    flight=null;zoom=clamp(zoom*r,pose?.59:.47,pose?1.36:1.65)
    invalidate()
  }
  const touches=new Map()
  const gap=()=>{const [a,b]=touches.values();return Math.hypot(a.x-b.x,a.y-b.y)}
  canvas.addEventListener('pointerdown',e=>{
    canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
  },opts)
  canvas.addEventListener('pointermove',e=>{
    const p=touches.get(e.pointerId)
    if(!p)return
    const before=touches.size===2?gap():0
    const x=e.clientX-p.x,y=e.clientY-p.y
    p.x=e.clientX;p.y=e.clientY
    if(touches.size===1)move(x/width,y/height)
    else if(before)scale(before/Math.max(gap(),1))
  },opts)
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>touches.delete(e.pointerId),opts)
  canvas.addEventListener('wheel',e=>{e.preventDefault();scale(Math.exp(clamp(e.deltaY,-140,140)*.0013))},{...opts,passive:false})
  canvas.addEventListener('keydown',e=>{
    const keys={ArrowLeft:[.04,0],ArrowRight:[-.04,0],ArrowUp:[0,.04],ArrowDown:[0,-.04]}
    if(keys[e.key]){e.preventDefault();move(...keys[e.key])}
    if(e.key==='-'||e.key==='+'||e.key==='='){e.preventDefault();scale(e.key==='-'?1.11:.9)}
  },opts)
  function goto(id){
    const canTravel=(pose===0&&id===1)||(pose===1&&id===0)||(pose===1&&id===2)||(pose===2&&id===1)
    flight=!reduced&&canTravel&&Math.abs(angle)<.35&&Math.abs(pitch)<.23?
      {origin:camera.position.clone(),aim:centre.clone(),fov:camera.fov,start:performance.now(),duration:pose===0||id===0?1820:910}:null
    pose=id;angle=0;pitch=0;zoom=1
    invalidate()
  }
  resize();light();building.update(config);building.open(door)
  return {
    goto,scale,
    update(key){
      doorTarget=+config.open
      if(key==='dusk'||!key)light()
      building.update(config);invalidate()
    },
    dispose(){
      disposed=true;cancelAnimationFrame(frame)
      events.abort();observe.disconnect()
      scene.traverse(m=>{m.geometry?.dispose();m.material?.dispose?.()})
      cache.forEach(t=>t.dispose())
      land.dispose?.();building.dispose();scene.environment?.dispose()
      sun.shadow.dispose();renderer.dispose()
    }
  }
}
