// Use Yacht Studio's exterior inside the homepage inlet.
import * as T from 'three'
import {createYacht} from '/architecture/yacht/src/scene.mjs?v=inlet1'
import {initial} from '/architecture/yacht/src/model.mjs'
import {daylight,material} from '/shared/garden/surface.mjs'
import {outdoors} from '/shared/garden/coast.mjs'

// The sky the paint and glass reflect: ink overhead, a warm band where the sun went down, and a paler
// band behind the camera, so the topsides carry one long soft highlight.
function afterglow(){
 const w=256,h=128,values=new Uint16Array(w*h*4),half=T.DataUtils.toHalfFloat
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const a=((i+.5)/w-.5)*Math.PI*2,b=((j+.5)/h-.5)*Math.PI
  const x=Math.cos(a)*Math.cos(b),y=Math.sin(b),z=Math.sin(a)*Math.cos(b)
  const up=Math.max(0,y),west=Math.max(0,(x*.24-z*.97)/Math.max(.05,Math.hypot(x,z))),east=Math.max(0,(z*.97+x*.1)/Math.max(.05,Math.hypot(x,z)))
  const glow=west**5*Math.exp(-up*7),veil=east**2*Math.exp(-(((up-.16)/.13)**2)),low=Math.exp(-up*5)
  const top=[.030,.050,.066],n=(j*w+i)*4
  for(let k=0;k<3;k++){
   const sky=top[k]+low*[.16,.19,.20][k]+glow*[2.6,1.65,.92][k]+veil*[.92,.98,.98][k]
   values[n+k]=half(y>0?sky:[.004,.016,.019][k]+Math.exp(y*9)*(glow*[.5,.3,.16][k]+.02))
  }
  values[n+3]=half(1)
 }
 const map=new T.DataTexture(values,w,h,T.RGBAFormat,T.HalfFloatType)
 map.mapping=T.EquirectangularReflectionMapping
 map.magFilter=map.minFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}
// Reuse Yacht Studio's fitted hull. The inlet owns the camera, water,
// terrain and reflections from the cave entrance to the swim platform.
export function moor(world,renderer,low,at){
 const scene=new T.Scene(),root=new T.Group()
 const camera=new T.PerspectiveCamera(44,innerWidth/innerHeight,.06,820)
 const sun=daylight(scene)
 if(low)sun.shadow.mapSize.set(1024,1024)
 outdoors(scene,renderer)
 const ambient=scene.children.find(o=>o.isHemisphereLight),sky=scene.children.find(o=>o.isMesh)
 sky.renderOrder=100
 scene.add(root)
 function add(g,m,x=0,y=0,z=0){
  const o=new T.Mesh(g,m)
  o.position.set(x,y,z)
  o.castShadow=o.receiveShadow=!m.transparent
  root.add(o)
  return o
 }
 function rod(a,b,r,m){
  const start=new T.Vector3(...a),end=new T.Vector3(...b)
  const mesh=add(new T.CylinderGeometry(r,r,start.distanceTo(end),low?6:12),m,...start.clone().lerp(end,.5).toArray())
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize())
  return mesh
 }
 const state={...initial(),style:'Sport cruiser',light:'Blue hour',hull:'Titanium',glass:'Smoke'}
 const yacht=createYacht()(state,{scene,root,add,rod,sun,ambient,sky,camera,finish:material,inlet:true,compact:low})
 const paint=new Set()
 root.traverse(o=>{
  for(const m of [o.material].flat())if(m?.isMeshPhysicalMaterial&&m.color.getHex()===0x78868d)paint.add(m)
 })
 // By day the paint picks up turquoise from the shallows. After sunset it should stay a clean pearl.
 for(const m of paint){
  const before=m.onBeforeCompile,key=m.customProgramCacheKey
  m.onBeforeCompile=(sh,gl)=>{
   before.call(m,sh,gl)
   sh.fragmentShader=sh.fragmentShader.replace('vec3(.021,.128,.145)','vec3(.050,.052,.046)').replace('vec3(.012,.082,.092)','vec3(.020,.024,.024)')
  }
  m.customProgramCacheKey=()=>key.call(m)+'dusk'
 }

 // Render the large opaque panels and cabin glass into the rippled
 // reflection. Subpixel fittings still render in the direct view.
 const reflections=new T.Group()
 const finishes=new Map()
 const mirroredPaint=[]
 root.updateMatrixWorld(true)
 root.traverse(o=>{
  if(!o.isMesh||!o.visible||o.parent!==root||!o.material?.color)return
  const g=o.geometry,m=o.material
  g.computeBoundingBox()
  const size=g.boundingBox.getSize(new T.Vector3()).multiply(o.scale)
  const area=Math.max(size.x*size.z,size.x*size.y,size.y*size.z)
  if(area<1.2||g.index?.count>30000&&!paint.has(m))return
  let copy=finishes.get(m)
  if(!copy){
   copy=new T.MeshBasicMaterial({color:m.color,side:T.DoubleSide})
   copy.color.multiplyScalar(.30)
   finishes.set(m,copy)
   if(paint.has(m))mirroredPaint.push(copy)
  }
  const mesh=new T.Mesh(g,copy)
  mesh.applyMatrix4(o.matrix)
  reflections.add(mesh)
 })
 reflections.visible=false
 world.add(reflections)
 sky.material.dispose();sky.geometry.dispose()
 scene.environment?.dispose()
 world.environment=afterglow()
 world.environmentIntensity=1
 world.fog=scene.fog
 world.fog.color.set(0x16262e);world.fog.density=.0016
 renderer.shadowMap.enabled=true
 renderer.shadowMap.autoUpdate=false
 renderer.toneMapping=T.NeutralToneMapping
 sun.shadow.mapSize.setScalar(low?768:1280)
 // The sun has set behind the islands. What is left is a low warm edge, a cool sky and the lamps on board.
 sun.position.set(5.5,3.1,-13).add(at);sun.target.position.copy(at);sun.color.set(0xffa766);sun.intensity=1.9
 ambient.color.set(0xb9c6c8);ambient.groundColor.set(0x1a2a2c);ambient.intensity=.62
 // The last of the light from over your shoulder, along the topsides.
 const evening=new T.DirectionalLight(0xf1ece0,1.35);evening.position.set(-7,5,16).add(at);evening.target=sun.target
 // Lamps on: the saloon should read from across the water, with a little bloom through the glass.
 for(const[x,power]of[[-3.1,30],[-.9,34],[1.5,24]]){
  const lamp=new T.PointLight(0xffc88c,power,5.2,1.7);lamp.position.set(x,2.82,0);root.add(lamp)
 }
 const c=document.createElement('canvas');c.width=c.height=64
 const paper=c.getContext('2d'),halo=paper.createRadialGradient(32,32,0,32,32,32)
 for(const[k,v]of[[0,.85],[.25,.42],[.55,.12],[1,0]])halo.addColorStop(k,`rgba(255,190,120,${v})`)
 paper.fillStyle=halo;paper.fillRect(0,0,64,64)
 const warmth=new T.Mesh(new T.PlaneGeometry(10.5,3.4),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,opacity:.95,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false,fog:false}))
 warmth.position.set(-.9,2.35,0);warmth.renderOrder=6;root.add(warmth);reflections.add(warmth.clone())
 world.add(root,sun,evening,sun.target,ambient)
 root.position.copy(at)
 const sunlight=sun.position.clone().sub(at),over=evening.position.clone().sub(at)
 let previous=-1,lastAngle=100
 return {
  update(time,angle,finish,anchor,visible){
   root.visible=visible
   if(!visible)return
   root.position.copy(anchor)
   sun.position.copy(anchor).add(sunlight)
   sun.target.position.copy(anchor)
   evening.position.copy(anchor).add(over)
   if(previous!==finish){
    const colour=[0x78868d,0xd7e3e5,0x095351,0x132434,0x967255][finish]
    for(const m of paint)m.color.setHex(colour)
    for(const m of mirroredPaint)m.color.setHex(colour).multiplyScalar(.30)
    previous=finish
   }
   root.rotation.y=-angle
   root.position.y=at.y+.029*Math.sin(time*1.37)
   root.rotation.x=.005*Math.sin(time*.81)
   if(Math.abs(angle-lastAngle)>.026){
    renderer.shadowMap.needsUpdate=true
    lastAngle=angle
   }
   yacht.animate(time,false)
  },
  reflect(on){
   if(on){
    if(!root.visible)return
    reflections.position.copy(root.position)
    reflections.quaternion.copy(root.quaternion)
    reflections.visible=true
    root.visible=false
   }else if(reflections.visible){
    reflections.visible=false
    root.visible=true
   }
  },
  dispose(){
   world.remove(reflections)
   for(const m of finishes.values())m.dispose()
   const resources=new Set([sun,world.environment])
   root.traverse(o=>{
    if(o.geometry)resources.add(o.geometry)
    if(o.isInstancedMesh||o.isLight)resources.add(o)
    for(const m of [o.material].flat())if(m){
     resources.add(m)
     for(const item of Object.values(m))if(item?.isTexture)resources.add(item)
    }
   })
   world.remove(root,sun,evening,sun.target,ambient)
   world.environment=null;world.fog=null
   for(const item of resources)item?.dispose?.()
   renderer.shadowMap.enabled=false
  }
 }
}
