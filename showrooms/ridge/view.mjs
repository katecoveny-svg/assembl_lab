import * as T from '/assets/vendor/three/three.module.min.js'
import { house } from './house.mjs?v=light20'
import { followed } from './light.mjs?v=light20'
import { landscape, entryGrade, entryX } from './land.mjs?v=arrival17'

const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const V=(...p)=>new T.Vector3(...p)
const stops=[
  [[2.07,5.97,27],[-.16,4.62,2.75],31],
  [[-2.65,4.55,2.31],[-6.68,4.22,-.78],61],
  [[-3.57,4.68,2.2],[-1.13,4.238,-.92],62],
  [[-5.29,7.68,2.48],[-8.16,7.08,-.89],62],
  [[-.54,4.79,1.82],[-.35,4.02,15.2],58],
  [[entryX,entryGrade(11.26)+1.58,11.26],[entryX,4.18,2.69],66],
  [[0,4.6,24],[0,4.6,0],32],
  [[7.66,2.18,1.43],[4.58,1.74,-2.24],64],
  [[-2.95,.75,11.73],[-6.85,2.31,6.38],55]
]
const furnishings=[
  [-8.72,-4.96,-2.04,-.56],[-8.55,-7.13,.31,1.75],
  [-5.28,-3.96,-.68,.64],[-7.57,-5.55,-.78,.67],
  [-5.22,-4.39,-1.85,-1.31],[-4.65,-3.57,-2.59,-1.70],
  [-3.25,.57,-1.58,.43],[-4.08,1.57,-3.2,-2.02],
  [.96,2.08,-3.18,.51],[2.11,4.23,-3.2,-2.35],[2.87,3.77,-2.51,-1.78],[2.25,5.13,-1.24,1.33]
]
function walkable(id,x,z){
  if(id===7)return x>3.39&&x<7.94&&z> -1.68&&z<1.58
  if(id===3)return x> -9.735&&x< -2.09&&z> -2.13&&z<2.88&&
    !(x> -9.43&&x< -7.15&&z< -.54)&&!(x> -9.18&&x< -7.4&&z<.26)&&
    !(x> -5.91&&x< -4.26&&z<1.795)&&!(x> -4.28&&z< -.61)&&!(x> -4.87&&x< -4.22&&z>2.01)
  return id>0&&id<5&&x> -8.61&&x<5.94&&z> -2.87&&z<2.48&&
    !furnishings.some(([l,r,b,f])=>x>=l&&x<=r&&z>=b&&z<=f)
}
const ease=t=>t*t*(3-2*t)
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

// The fixed sky is prefiltered once, with this site's Three r170 PMREM
// generator. The atlas stores the exact RGB half floats of that result.
// Undo row and colour differences in integer space, preserving every bit.
async function daylight(){
  if(!globalThis.DecompressionStream)return environment().catch(()=>null)
  try{
    const res=await fetch('./daylight16.bin')
    if(!res.ok)throw Error('Missing light atlas')
    const stream=res.body.pipeThrough(new DecompressionStream('gzip'))
    const planes=new Uint8Array(await new Response(stream).arrayBuffer())
    const w=384,h=512,n=w*h
    if(planes.length!==6*n)throw Error('Incomplete light atlas')
    const rgbe=new Uint16Array(4*n)
    for(let c=0;c<3;c++){
      for(let y=0;y<h;y++){
        let word=0,j=c*n+w*y,k=w*y*4
        for(let x=0;x<w;x++,j++,k+=4){
          word+=planes[j]|(planes[j+3*n]<<8)
          rgbe[k+c]=word+(c?rgbe[k]:0)
          if(!c)rgbe[k+3]=15360
        }
      }
    }
    const t=new T.DataTexture(rgbe,w,h,T.RGBAFormat,T.HalfFloatType)
    t.mapping=T.CubeUVReflectionMapping
    t.minFilter=t.magFilter=T.LinearFilter
    t.needsUpdate=true
    return t
  }catch{return environment().catch(()=>null)}
}

// Exact mobile reflection target for each sun position. Fall back to the
// normal in-scene capture if the atlas isn't supported or can't be read.
async function bayLight(dusk){
  if(!globalThis.DecompressionStream||navigator.connection?.saveData)return null
  try{
    const file=await fetch(dusk?'./bay-dusk16.bin':'./bay-day16.bin')
    if(!file.ok)return null
    const rgb=new Uint8Array(await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
    if(rgb.length!==640*320*3)return null
    const rgba=new Uint8Array(640*320*4)
    for(let j=0,i=0;i<rgb.length;j+=4,i+=3){
      rgba[j]=rgb[i];rgba[j+1]=rgb[i+1];rgba[j+2]=rgb[i+2];rgba[j+3]=255
    }
    const texture=new T.DataTexture(rgba,640,320)
    texture.magFilter=T.LinearFilter
    texture.minFilter=T.LinearMipmapLinearFilter
    texture.generateMipmaps=texture.needsUpdate=true
    return {dusk,texture}
  }catch{return null}
}

export async function createView(canvas,config){
  const low=matchMedia('(pointer:coarse)').matches||innerWidth<690
  const skyReady=daylight()
  const reflection=low?bayLight(+config.dusk):Promise.resolve(null)
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(33.5,1,.048,1800)
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  // Strong colours go pale as they get bright, as they do in a photograph, instead of turning orange.
  if(!T.ShaderChunk.tonemapping_pars_fragment.includes('ridgeLook'))T.ShaderChunk.tonemapping_pars_fragment=T.ShaderChunk.tonemapping_pars_fragment.replace('color = agxDefaultContrastApprox( color );','color = agxDefaultContrastApprox( color ); /* ridgeLook */ color=pow(max(color,vec3(0.)),vec3(1.3));color=mix(vec3(dot(color,vec3(.2126,.7152,.0722))),color,1.12);')
  renderer.toneMapping=T.AgXToneMapping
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
  // Begin fetching the shared material maps before building the meshes.
  // The regular texture cache supplies the same Texture for every use.
  for(const name of ['cedar','charred','rough_linen','concrete_wall_006','studio-limestone',
    'plastered_wall_04-n','pohutukawa-bark','pohutukawa-bark-n','pohutukawa-sprays',
    'aerial_grass_rock','rock_face_03','chips-color']){
    tex('/agency-home/pavilion/assets/'+name+'.webp',1,1,name.endsWith('-n'))
  }
  for(const name of ['oak_veneer_01','walnut_veneer'])tex('/architecture/house/materials/'+name+'-diff.webp')
  const context={T,scene,renderer,camera,low,tex,shadow,sun}
  const land=landscape(context)
  // Let input, the poster and image decoding proceed between the two builds.
  await new Promise(resolve=>setTimeout(resolve,0))
  const traced=followed({T,renderer,scene,phone:low,dusk:config.dusk})
  const building=house({...context,followed:traced})
  // Let nearby opaque walls mask the view outside before drawing foliage.
  // Preserve the depth order of glass, curtains and contact shadows.
  if(low)land.group.renderOrder=1
  performance.mark('assembl-house-geometry')
  scene.environment=await skyReady
  scene.environmentRotation.y=.7
  const readyMaps=Promise.all(requests)
  const prewarm=renderer.extensions.has('KHR_parallel_shader_compile')?
    renderer.compileAsync(scene,camera):Promise.resolve(renderer.compile(scene,camera))
  const [bay]=await Promise.all([reflection,readyMaps,prewarm,traced.settle()])
  building.setBay(bay)
  performance.mark('assembl-house-materials')
  let notify,entered=false
  const presented=new Promise(resolve=>{notify=resolve})
  function present(){
    // The browser can queue several seconds of GPU work. A submission
    // timestamp alone does not establish that the image can be seen.
    const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    const done=notify;notify=null
    gl.flush()
    function check(){
      if(sync&&!disposed&&!gl.isContextLost()&&gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED){
        requestAnimationFrame(check)
        return
      }
      if(sync)gl.deleteSync(sync)
      performance.mark('assembl-house-gpu')
      done()
    }
    requestAnimationFrame(check)
  }
  let stale=true,frame=0,disposed=false,pose=0,angle=0,pitch=0,zoom=1
  let width=0,height=0,flight=null,door=+config.open,doorTarget=door,prev=0
  const duskSky=new T.Color(0x97b7d4),duskGround=new T.Color(0x9e6e55),dust=new T.Color(0xdec7ad),orange=new T.Color(0xffb682)
  // Day turns to dusk over a second or so. The sun, the sky and the light in the house move together.
  let hour=+config.dusk,turning=null
  function light(){
    const t=hour
    traced.u.twilight.value=t;traced.u.lampLevel.value=config.dim/100*(.3+.7*t)
    renderer.toneMappingExposure=1.85+.3*t
    scene.environmentIntensity=.66-.49*t
    scene.background.set(0xdecfbd).lerp(dust,t)
    scene.fog.color.copy(scene.background)
    hemi.color.set(0xc2dcff).lerp(duskSky,t);hemi.groundColor.set(0xd4b89f).lerp(duskGround,t)
    hemi.intensity=1.16-.35*t
    sun.position.set(18,22-17*t,27)
    sun.color.set(0xffe3b8).lerp(orange,t);sun.intensity=4.73-3.9*t
    shadow();land.update?.(t)
  }
  const feet=V(),forward=V(),right=V(),up=V(0,1,0),raycaster=new T.Raycaster()
  const idleHz=low?9:15,gl=renderer.getContext()
  let fence=null,timer=0,motion=null
  // Only spend the extra pixels when the GPU can keep up. Wait for
  // sustained slow motion before dropping a level, then resolve once
  // at full quality after a gesture. Never resize for a single tap.
  let lastMove=0,lastActive=0,slow=0,fullScale=1,workingScale=1
  const metrics=new URLSearchParams(location.search).get('stats')==='1'?document.createElement('output'):null
  if(metrics){
    metrics.style.cssText='position:absolute;left:12px;max-width:calc(100% - 38px);top:34%;padding:7px;background:#171915dc;color:white;font:11px monospace;pointer-events:none;z-index:3'
    canvas.parentElement.append(metrics)
  }
  const samples=[]
  function pixelBudget(t,active){
    const delta=lastActive?t-lastActive:0
    if(active&&delta>0&&delta<500){
      slow=delta>34?slow+1:Math.max(0,slow-1)
      if(low&&slow>=4&&fullScale>1.36&&workingScale===fullScale){
        workingScale=Math.max(1.31,fullScale*.74)
        renderer.setPixelRatio(workingScale)
      }
      if(metrics){
        samples.push(delta)
        if(samples.length>180)samples.shift()
      }
    }
    lastActive=active?t:0
    if(!active){
      slow=0
      if(workingScale!==fullScale)renderer.setPixelRatio(workingScale=fullScale)
    }
    if(metrics&&(!active||samples.length%6===0)){
      const sorted=samples.slice().sort((a,b)=>a-b),n=sorted.length
      const first=performance.getEntriesByName('assembl-house-visible')[0]
      metrics.textContent=(first?('3D '+(first.startTime/1000).toFixed(2)+'s · '):'')+(low?'Mobile':'Desktop')+' · '+canvas.width+'×'+canvas.height+
        (n?' · '+Math.round(1000/sorted[n>>1])+' fps · p95 '+Math.round(sorted[Math.floor(.95*n)])+' ms · '+n:'')
    }
  }
  function desired(){
    const [a,b,view]=stops[pose]
    let from=V(...a),to=V(...b),fov=view
    const aspect=width/height
    if(!pose){
      const arm=new T.Spherical().setFromVector3(from.clone().sub(to))
      arm.theta+=clamp(angle,-.67,.51)
      arm.phi=clamp(arm.phi+pitch,.69,1.57)
      // Frame the entire elevation at rest. Move the lens in for details,
      // keeping the physical eye in the clear corridor between the trees.
      const half=Math.max(7.31,12.69/aspect)
      arm.radius=Math.max(24.3,half/1.06)*Math.max(1,zoom)
      fov=2*Math.atan(half*Math.min(1,zoom)/Math.max(24.3,half/1.06))*180/Math.PI
      from=to.clone().add(V().setFromSpherical(arm))
    }else{
      // In portrait let the sofa, table and rug occupy the frame.
      if(pose===1){
        const portrait=clamp((1-aspect)*2,0,1)
        to.y-=.23*portrait;to.x+=.085*portrait
      }
      const ray=new T.Spherical().setFromVector3(to.sub(from))
      ray.theta+=angle;ray.phi=clamp(ray.phi+pitch,.54,2.48)
      from.copy(feet)
      to=from.clone().add(V().setFromSpherical(ray))
      fov=clamp(view*zoom+Math.max(0,1.16-aspect)*29,34,97)
    }
    return {from,to,fov}
  }
  // Look through the same live model with a parallel lens. Its near plane
  // removes the front skin. Only the exposed cut edges and soil are added.
  const sectionSky=new T.Color(0x313b47)
  const parallel=new T.OrthographicCamera(-1,1,1,-1,22.21,67)
  let sectionOffset=0,sectionRise=0,cut
  const sectionFrame=new T.Vector2()
  function sectionLens(){
    const aspect=width/height,half=Math.max(6.96,11.84/aspect)*zoom
    const dx=half*aspect
    sectionFrame.set(dx*2,half*2)
    sectionOffset=clamp(sectionOffset,-Math.max(0,11.84-dx),Math.max(0,11.84-dx))
    sectionRise=clamp(sectionRise,-Math.max(0,6.96-half),Math.max(0,6.96-half))
    parallel.position.set(sectionOffset-.11,4.64+sectionRise,24)
    Object.assign(parallel,{left:-dx,right:dx,top:half,bottom:-half})
    parallel.updateProjectionMatrix()
    return parallel
  }
  function cutFaces(){
    const drawing=new T.Group()
    const ground=new T.MeshBasicMaterial({color:0x302d2a,toneMapped:false})
    const edge=new T.MeshBasicMaterial({color:0x131720,toneMapped:false})
    const lightEdge=new T.MeshBasicMaterial({color:0xe4d7c4,toneMapped:false})
    function fill(pairs,m=edge,z=1.765){
      const outline=new T.Shape(pairs.map(([x,y])=>new T.Vector2(x,y)))
      const part=new T.Mesh(new T.ShapeGeometry(outline),m)
      part.position.z=z;drawing.add(part)
    }
    function strip(l,r,b,t){fill([[l,b],[l,t],[r,t],[r,b]])}
    fill([[-120,-120],[-120,3.72],[-18,3.72],[-9.97,3.94],[-9.97,3.13],[-9.15,3.08],[-9.15,2.77],[-1.62,2.77],
      [-1.62,1.57],[2.91,1.11],[2.91,.39],[8.39,.39],[8.39,.08],[13,-.26],[17,-.38],[21,.21],[31,2.81],[120,2.81],[120,-120]],ground,1.74)
    strip(-10.13,-1.62,5.91,6.235)
    strip(-10.5,-1.62,9.15,9.46)
    strip(-1.81,-1.62,6.23,9.17)
    fill([[-10.5,9.19],[-10.5,7.24],[-10.14,5.91],[-9.93,5.91],[-10.30,7.25],[-10.30,9.19]])
    strip(-9.15,10.31,2.875,3.2)
    strip(-9.15,-8.96,2.34,5.91)
    strip(-1.78,-1.62,.87,2.88)
    fill([[-1.62,5.71],[-1.62,6.012],[10.31,5.75],[10.31,5.448]])
    strip(10.12,10.31,3.2,5.47)
    strip(2.91,3.116,-.68,2.88);strip(8.184,8.39,-.68,2.88)
    strip(2.91,8.39,.376,.756)
    fill([[-9.16,3.18],[10.31,3.18],[10.31,3.205],[-9.16,3.205]],lightEdge,1.78)
    drawing.name='Live section · cut surfaces';scene.add(drawing)
    return drawing
  }
  let lastDoorShadow=-Infinity
  const centre=V()
  function draw(t){
    frame=0
    if(disposed||document.hidden)return
    if(fence){
      const ready=gl.clientWaitSync(fence,0,0)
      if(ready===gl.TIMEOUT_EXPIRED){invalidate();return}
      gl.deleteSync(fence);fence=null
    }
    const dragging=t-lastMove<145&&lastMove>0
    if(door!==doorTarget){
      const advance=prev?Math.min((t-prev)/700,.38):.035
      door=reduced?doorTarget:clamp(door+Math.sign(doorTarget-door)*advance,0,1)
      // The doors still move every frame. Limit the costly shadow
      // pass on phones, always refreshing at the final position.
      const refresh=!low||door===doorTarget||t-lastDoorShadow>=65
      if(refresh)lastDoorShadow=t
      building.open(ease(door),refresh)
    }
    prev=t
    if(motion){
      const k=clamp((t-motion.start)/motion.duration,0,1)
      feet.lerpVectors(motion.origin,motion.end,ease(k))
      if(k>=1)motion=null
    }
    const {from,to,fov}=desired()
    if(flight){
      const u=clamp((t-flight.start)/flight.duration,0,1)
      const k=ease(u)
      if(flight.entry===2){
        // Rise with the treads, flatten on both landings, then turn
        // through the open sliders towards the lounge.
        const z=T.MathUtils.lerp(flight.origin.z,from.z,u*u*(3-2*u))
        const settle=ease(clamp((5-z)/2.65,0,1))
        camera.position.set(entryX,entryGrade(z)+1.58-.15*settle,z)
        centre.set(entryX,entryGrade(z-3.25)+1.11,z-3.25)
        centre.lerp(flight.aim,1-ease(clamp(u/.27,0,1))).lerp(to,settle)
      }else if(flight.entry){
        // Cross the threshold straight on. Turn towards the chairs only at the end.
        const w=flight.entry===1?u:1-u
        const a=flight.entry===1?flight.origin:from,b=flight.entry===1?from:flight.origin
        camera.position.lerpVectors(a,b,1-(1-w)**2.65*(1+1.7*w))
        camera.position.x=T.MathUtils.lerp(a.x,b.x,ease(Math.min(1,w*1.55)))
        const turn=ease(clamp((w-.49)/.51,0,1))
        const outside=flight.entry===1?flight.aim:to,inside=flight.entry===1?to:flight.aim
        centre.lerpVectors(outside,inside,turn)
      }else{
        camera.position.lerpVectors(flight.origin,from,k)
        centre.lerpVectors(flight.aim,to,k)
      }
      camera.fov=flight.fov+(fov-flight.fov)*k
      if(u>=1)flight=null
    }else{
      camera.position.copy(from);centre.copy(to);camera.fov=fov
    }
    camera.lookAt(centre)
    camera.updateProjectionMatrix()
    if(!reduced)land.tick?.(t*.001)
    pixelBudget(t,!!(dragging||flight||motion||door!==doorTarget))
    if(turning){
      const k=ease(clamp((t-turning.start)/900,0,1))
      hour=turning.from+(turning.to-turning.from)*k;light()
      if(k>=1)turning=null
      else invalidate()
      stale=true
    }
    building.reflections?.()
    traced.eye(camera.position)
    if(stale&&!turning){stale=false;traced.probe()}
    if(pose!==6)traced.reflect(camera)
    if(pose===6){
      if(!cut)cut=cutFaces()
      land.group.visible=false;cut.visible=true
      const sky=scene.background
      scene.background=sectionSky
      try{renderer.render(scene,sectionLens())}
      finally{scene.background=sky;land.group.visible=true;cut.visible=false}
    }else{
      if(pose===7)land.group.visible=false
      const restore=notify&&low&&pose===1?firstView(scene,camera):null
      try{renderer.render(scene,camera)}finally{restore?.();land.group.visible=true}
    }
    if(notify)present()
    if(!reduced&&gl.fenceSync)fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    if(flight||motion||door!==doorTarget)invalidate()
    else if(dragging)timer=setTimeout(invalidate,Math.max(16,lastMove+154-t))
    else queueWind()
  }
  function queueWind(){
    // Give the compositor a chance to reveal the house and process a tap
    // before animating leaves. A user action always overrides the idle timer.
    if(!disposed&&entered&&!reduced&&!frame&&land.tick&&[0,4,5,8].includes(pose)){
      clearTimeout(timer)
      timer=setTimeout(invalidate,1000/idleHz)
    }
  }
  function invalidate(){
    clearTimeout(timer)
    if(!frame&&!disposed&&!document.hidden)frame=requestAnimationFrame(draw)
  }
  let lastRatio=0
  function resize(){
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight)
    if(w===width&&h===height&&lastRatio===devicePixelRatio)return
    width=w;height=h;lastRatio=devicePixelRatio
    const scale=Math.min(devicePixelRatio||1,low?2.25:1.8,Math.sqrt((low?1530000:2890000)/(width*height)))
    fullScale=workingScale=scale;slow=lastActive=0
    renderer.setDrawingBufferSize(width,height,scale)
    camera.aspect=width/height
    invalidate()
  }
  const events=new AbortController(),opts={signal:events.signal}
  document.addEventListener('visibilitychange',()=>{lastActive=slow=0;invalidate()},opts)
  const observe=new ResizeObserver(resize)
  observe.observe(canvas)
  function move(x,y){
    lastMove=performance.now()
    flight=null
    if(pose===6){
      sectionOffset-=x*sectionFrame.x
      sectionRise+=y*sectionFrame.y
      invalidate();return
    }
    angle-=x*(pose?4.3:3.6)
    if(!pose)angle=clamp(angle,-.67,.51)
    pitch=clamp(pitch-y*(pose?2.38:1.87),pose?-1.22:-.97,pose?.88:.138)
    invalidate()
  }
  function scale(r){
    lastMove=performance.now()
    flight=null;zoom=clamp(zoom*r,pose===6?.23:pose?.59:.47,pose===6?1:pose?1.36:2.12)
    invalidate()
  }
  function glide(delta){
    if(!pose||pose===5||pose===6||pose===8||flight)return false
    delta.y=0
    const d=delta.length()
    if(d<.04)return false
    const end=feet.clone(),dist=Math.min(2.7,d),n=Math.ceil(dist/.045)
    delta.multiplyScalar(dist/(n*d))
    for(let i=0;i<n;i++){
      if(!walkable(pose,end.x+delta.x,end.z+delta.z))break
      end.add(delta)
    }
    const length=feet.distanceTo(end)
    if(length<.04)return false
    if(reduced)feet.copy(end)
    else motion={origin:feet.clone(),end,start:performance.now(),duration:165+length*330}
    invalidate()
    return true
  }
  function step(dx=0,dz=1){
    camera.getWorldDirection(forward);forward.y=0;forward.normalize()
    right.crossVectors(forward,up)
    return glide(forward.multiplyScalar(.79*dz).addScaledVector(right,.79*dx))
  }
  function tap(x,y){
    if(!pose||pose===5||pose===6||pose===8||flight)return
    const box=canvas.getBoundingClientRect()
    raycaster.setFromCamera({x:(x-box.left)/width*2-1,y:1-(y-box.top)/height*2},camera)
    const dir=raycaster.ray.direction
    if(dir.y<-.015)glide(dir.clone().multiplyScalar(((pose===3?6.24:pose===7?.756:3.2)-feet.y)/dir.y))
  }
  const touches=new Map()
  const gap=()=>{const [a,b]=touches.values();return Math.hypot(a.x-b.x,a.y-b.y)}
  let start=null
  canvas.addEventListener('pointerdown',e=>{
    canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
    start=touches.size===1?{x:e.clientX,y:e.clientY}:null
  },opts)
  canvas.addEventListener('pointermove',e=>{
    const p=touches.get(e.pointerId)
    if(!p)return
    if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<5)return
    start=null
    const before=touches.size===2?gap():0
    const x=e.clientX-p.x,y=e.clientY-p.y
    p.x=e.clientX;p.y=e.clientY
    if(touches.size===1)move(x/width,y/height)
    else if(before)scale(before/Math.max(gap(),1))
  },opts)
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
    if(start&&type==='pointerup'&&touches.has(e.pointerId))tap(e.clientX,e.clientY)
    touches.delete(e.pointerId);start=null
  },opts)
  canvas.addEventListener('wheel',e=>{e.preventDefault();scale(Math.exp(clamp(e.deltaY,-140,140)*.0013))},{...opts,passive:false})
  canvas.addEventListener('keydown',e=>{
    const keys={ArrowLeft:[.04,0],ArrowRight:[-.04,0],ArrowUp:[0,.04],ArrowDown:[0,-.04]}
    const walk={w:[0,1],s:[0,-1],a:[-1,0],d:[1,0],arrowup:[0,1],arrowdown:[0,-1]}
    const dir=walk[e.key.toLowerCase()]
    if(e.ctrlKey||e.metaKey||e.altKey)return
    if(pose&&pose!==6&&pose!==8&&dir){e.preventDefault();if(!e.repeat||!motion)step(...dir)}
    else if(keys[e.key]){e.preventDefault();move(...keys[e.key])}
    if(e.key==='-'||e.key==='+'||e.key==='='){e.preventDefault();scale(e.key==='-'?1.11:.9)}
  },opts)
  function goto(id,animate=true){
    const front=(pose===0||pose===5)&&id===1
    const exit=pose===1&&id===0&&feet.distanceTo(V(...stops[1][0]))<.15
    const cross=pose+id===3&&pose*id===2&&feet.z>2.07
    const travel=(front||exit||cross)&&config.open&&Math.abs(angle)<.43&&Math.abs(pitch)<.3
    flight=animate&&!flight&&travel&&!reduced?
      {origin:camera.position.clone(),aim:centre.clone(),fov:camera.fov,start:performance.now(),
       duration:cross?1350:pose===5?4550:2780,entry:cross?0:pose===5?2:front?1:-1}:null
    if(pose===6||id===6)shadow()
    sectionOffset=sectionRise=0
    motion=null;pose=id;angle=0
    // Frame the water beyond the roof. Explicit saved camera values still
    // override this initial angle in restore().
    pitch=id===0?-.065:0;zoom=1
    feet.set(...stops[id][0])
    invalidate()
  }
  resize();light();building.update(config);building.open(door)
  return {
    presented,goto,scale,step, quantities:building.quantities,
    showReady(ms){
      entered=true
      queueWind()
      if(metrics&&!metrics.textContent.startsWith('3D '))metrics.textContent='3D '+(ms/1000).toFixed(2)+'s · '+metrics.textContent
    },
    snapshot(){
      if(pose===6)return [sectionOffset,sectionRise,zoom].map(n=>+n.toFixed(4)).join(',')
      const a=angle%(2*Math.PI)
      return [a,pitch,zoom,...(pose?[feet.x,feet.z]:[])].map(n=>+n.toFixed(4)).join(',')
    },
    restore(s){
      if(!s||s.length>65)return
      const a=s.split(',').map(Number)
      if(pose===6){
        if(a.length===3&&a.every(Number.isFinite)){
          sectionOffset=a[0];sectionRise=a[1];zoom=clamp(a[2],.23,1);invalidate()
        }
        return
      }
      if(!a.every(Number.isFinite)||a.length!==(pose?5:3))return
      if(pose===8?(a[3]!==-2.95||a[4]!==11.73):pose===5?(a[3]!==entryX||a[4]!==11.26):pose&&!walkable(pose,a[3],a[4]))return
      if(Math.abs(a[0])>(pose?Math.PI*2:1.45)||a[1]<-1.22||a[1]>.88)return
      angle=pose?a[0]:clamp(a[0],-.67,.51);pitch=pose?a[1]:clamp(a[1],-.97,.138);zoom=clamp(a[2],pose?.59:.47,pose?1.36:2.12)
      if(pose)feet.set(a[3],feet.y,a[4])
      invalidate()
    },
    fit(){goto(0,false);zoom=1},
    update(key){
      doorTarget=+config.open
      building.update(config);stale=true
      const to=+config.dusk
      if(to===hour||!entered){turning=null;hour=to;light();if(!entered)traced.mood(config.dusk).then(invalidate)}
      else{light();traced.mood(config.dusk).catch(()=>{}).then(()=>{if(+config.dusk!==to||disposed)return;turning={from:hour,to,start:performance.now()};if(reduced)turning.start-=900;invalidate()})}
      invalidate()
    },
    dispose(){
      metrics?.remove()
      disposed=true;cancelAnimationFrame(frame);clearTimeout(timer)
      if(fence)gl.deleteSync(fence)
      events.abort();observe.disconnect()
      scene.traverse(m=>{m.geometry?.dispose();m.material?.dispose?.()})
      cache.forEach(t=>t.dispose())
      land.dispose?.();building.dispose();scene.environment?.dispose()
      sun.shadow.dispose();renderer.dispose()
    }
  }
}

// Batch the triangles in the opening frustum first. The complete index is
// always available to the sun, the reflection pass and all later poses.
// Geometry already carries world positions here. Never reorder transparent
// or independently moving groups, and pad animated planting for wind.
function firstView(scene,camera){
  camera.updateMatrixWorld()
  const frustum=new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const reset=[]
  let total=0,used=0
  for(const root of scene.children){
    if(root.name!=='Ridge House'&&root.name!=='Ridge vegetation and coast')continue
    for(const mesh of root.children){
      const g=mesh.geometry
      if(!g||!mesh.isMesh||mesh.isInstancedMesh||Array.isArray(mesh.material)||mesh.material.transparent||!g.index||
        g.index.count<900||g.drawRange.count!==Infinity||mesh.material.isShaderMaterial)continue
      mesh.updateWorldMatrix(true,false)
      if(!mesh.matrixWorld.equals(new T.Matrix4()))continue
      const {array:p,count}=g.attributes.position
      const index=g.index.array,skip=new Uint8Array(count)
      const r=root.name.startsWith('Ridge vegetation')?.38:.01
      for(let j=0;j<count;j++){
        const x=p[3*j],y=p[3*j+1],z=p[3*j+2]
        let out=0
        for(let i=0;i<6;i++){
          const plane=frustum.planes[i],n=plane.normal
          if(n.x*x+n.y*y+n.z*z+plane.constant < -r)out|=1<<i
        }
        skip[j]=out
      }
      const rest=new index.constructor(index.length)
      let shown=0,later=0
      for(let i=0;i<index.length;i+=3){
        const a=index[i],b=index[i+1],c=index[i+2]
        if(skip[a]&skip[b]&skip[c]){
          rest[later++]=a;rest[later++]=b;rest[later++]=c
        }else{
          index[shown++]=a;index[shown++]=b;index[shown++]=c
        }
      }
      total+=index.length;used+=shown
      if(!later)continue
      index.set(rest.subarray(0,later),shown)
      g.index.needsUpdate=true
      const prior=mesh.onBeforeRender
      mesh.onBeforeRender=function(...args){
        prior.apply(this,args)
        if(args[2]===camera)g.setDrawRange(0,shown)
      }
      reset.push(()=>{mesh.onBeforeRender=prior;g.setDrawRange(0,Infinity)})
    }
  }
  performance.mark('assembl-house-frustum',{detail:{submitted:used,total}})
  return ()=>reset.forEach(f=>f())
}
