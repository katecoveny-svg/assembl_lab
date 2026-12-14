import * as T from 'three'
import {V,group,rad,PI} from './kit.mjs'
import {clamp} from '../shared/decision.mjs'
import {backyard} from './yard.mjs'
import {marine} from './vessel.mjs'
import {construction} from './works.mjs'
import {weekend} from './lodge.mjs'

// A small continuous reflection map supplies the horizon and two broad
// highlights in glass, brushed metal and water. The direct light remains
// independent so the selected date controls every cast shadow.
function studio(){
  const w=192,h=96,pixels=new Uint8Array(w*h*4)
  const sky=new T.Color(0x9abbc9),haze=new T.Color(0xfff2d5)
  const coast=new T.Color(0x52685e),soil=new T.Color(0xaca593)
  const sample=new T.Color()
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=2*PI*x/w,t=(y+.5)*2/h-1
    const edge=.063+.036*Math.sin(3*a)+.065*Math.cos(6*a+.39)+.021*Math.sin(17*a)
    if(t>edge){
      sample.copy(haze).lerp(sky,Math.pow(t,.44))
      const gloss=Math.pow(Math.max(0,Math.cos(a-2.148)),22)*Math.exp(-15*(t-.49)**2)
      sample.lerp(haze,gloss)
    }else{
      sample.copy(coast).lerp(soil,clamp(-t,0,1))
      sample.multiplyScalar(.75+.16*Math.cos(5*a)+.09*Math.cos(36*a))
    }
    const i=4*(y*w+x)
    pixels[i]=sample.r*255;pixels[i+1]=sample.g*255;pixels[i+2]=sample.b*255;pixels[i+3]=255
  }
  const texture=new T.DataTexture(pixels,w,h,T.RGBAFormat)
  texture.mapping=T.EquirectangularReflectionMapping
  texture.minFilter=texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  return texture
}
export function create(canvas,lens,id,lost){
  const mount=canvas.parentElement
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'})
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-9,9,7,-7,.1,120)
  const mobile=matchMedia('(max-width: 760px)').matches
  renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.45:1.6))
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.05
  renderer.outputColorSpace=T.SRGBColorSpace
  scene.background=new T.Color(0xf2efe9)
  scene.environment=studio()
  const sky=new T.HemisphereLight(0xfffbf2,0xccb7a4,1.84)
  const sun=new T.DirectionalLight(0xffedcf,2.57)
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(mobile?1024:1536)
  Object.assign(sun.shadow.camera,{left:-10.2,right:10.2,top:10.2,bottom:-10.2,near:.1,far:74})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00022;sun.shadow.normalBias=.011;sun.shadow.radius=2.7
  scene.add(sky,sun,sun.target)
  const floor=new T.Mesh(new T.PlaneGeometry(264,264),new T.ShadowMaterial({color:0x654635,opacity:.14}))
  floor.rotation.x=-PI/2;floor.position.y=-.535;floor.receiveShadow=true
  scene.add(floor)
  const land=group(scene)
  const model={seasons:backyard,berth:marine,build:construction,stay:weekend}[id](land,scene)
  let angle=0,pitch=0,scale=1,drag=null,queued=false,w=0,h=0,dead=false
  let current,alive=true
  const anchor=V(0,.57,0)
  const controller=new AbortController()
  const on=(node,key,fn)=>node.addEventListener(key,fn,{signal:controller.signal})
  const draw=()=>{
    if(dead||canvas.hidden||!current||!alive)return
    const width=mount.clientWidth,height=mount.clientHeight
    if(!width||!height)return
    if(w!==width||h!==height){w=width;h=height;renderer.setSize(w,h,false)}
    renderFrame()
  }
  function renderFrame(){
    const [s,d]=current
    const cfg=model.update(s,d)
    const dir=cfg.light||[-.44,1,.55]
    const altitude=Math.asin(clamp(V(...dir).normalize().y,-1,1))
    const strength=cfg.strength??(altitude<=0?0:Math.min(1,altitude/.55))
    const late=altitude<.38
    sun.position.copy(V(...dir).normalize()).multiplyScalar(31)
    sun.intensity=3.13*strength
    scene.environmentIntensity=.16+.42*strength
    sun.color.setHex(late?0xffb976:0xffebce)
    sky.color.setHex(cfg.sky??(strength<.12?0xb3c4e3:0xfffbf2))
    sky.intensity=(cfg.ambient??(1.22+strength*.75))*.86
    sky.groundColor.setHex(strength<.33?0x9a8c97:0xc8b4a0)
    scene.background.setHex(cfg.paper??0xf2efe9)
    const a=(cfg.yaw+angle)*rad,b=clamp(cfg.pitch+pitch,17,78)*rad
    const vh=Math.max(cfg.height,cfg.width*h/w)/scale, vw=vh*w/h
    camera.left=-vw/2;camera.right=vw/2;camera.top=vh/2;camera.bottom=-vh/2
    camera.updateProjectionMatrix()
    anchor.set(...(cfg.target||[0,.66,0]))
    // A little extra room above the model for the title and view controls.
    anchor.y+=.04*vh
    camera.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(38).add(anchor)
    camera.lookAt(anchor)
    renderer.render(scene,camera)
    if(!alive){dead=true;lost()}
  }
  // Reframe the same model at print size. A close inspection zoom or a
  // phone's aspect ratio must never cut a result off the shared picture.
  function capture(){
    const backup=[w,h,scale,angle,pitch,renderer.getPixelRatio()]
    const out=document.createElement('canvas')
    out.width=1200;out.height=672
    try{
      w=out.width;h=out.height;scale=1;angle=pitch=0
      renderer.setPixelRatio(1)
      renderer.setSize(w,h,false)
      renderFrame()
      out.getContext('2d').drawImage(canvas,0,0)
    }finally{
      ;[w,h,scale,angle,pitch]=backup
      renderer.setPixelRatio(backup[5])
      renderer.setSize(w,h,false)
      request()
    }
    return out
  }
  function request(){
    if(!queued&&!dead){
      queued=true
      requestAnimationFrame(()=>{queued=false;draw()})
    }
  }
  function reset(){scale=1;angle=0;pitch=0;request()}
  function zoom(factor){scale=clamp(scale*factor,.67,2.84);request()}
  on(lens.children[0],'click',()=>zoom(1/1.23))
  on(lens.children[1],'click',reset)
  on(lens.children[2],'click',()=>zoom(1.23))
  on(canvas,'pointerdown',e=>{
    if(e.button||!e.isPrimary)return
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:angle,b:pitch}
  })
  on(canvas,'pointermove',e=>{
    if(drag?.id!==e.pointerId)return
    angle=drag.a-(e.clientX-drag.x)*.42
    pitch=clamp(drag.b+(e.clientY-drag.y)*.2,-30,36)
    request()
  })
  on(canvas,'lostpointercapture',()=>{drag=null})
  on(canvas,'keydown',e=>{
    const controls={ArrowLeft:()=>angle-=12,ArrowRight:()=>angle+=12,ArrowUp:()=>pitch+=8,ArrowDown:()=>pitch-=8,'+':()=>zoom(1.2),'=':()=>zoom(1.2),'-':()=>zoom(.84),'0':reset}
    if(!Object.hasOwn(controls,e.key))return
    e.preventDefault();controls[e.key]();request()
  })
  on(canvas,'webglcontextlost',e=>{e.preventDefault();alive=false;lost()})
  const observer=new ResizeObserver(request)
  observer.observe(mount)
  return {reset,capture,update(s,d){current=[s,d];draw()},dispose(){
    dead=true;controller.abort();observer.disconnect()
    const materials=new Set()
    scene.traverse(o=>{o.geometry?.dispose();if(o.material)materials.add(o.material)})
    materials.forEach(m=>{m.map?.dispose();m.dispose()})
    scene.environment.dispose();sun.shadow.dispose();renderer.dispose()
  }}
}
