// Render Yacht Studio's exterior with its actual hull, sea and terrain.
import * as T from 'three'
import {createYacht} from '/architecture/yacht/src/scene.mjs'
import {initial} from '/architecture/yacht/src/model.mjs'
import {daylight,material} from '/shared/garden/surface.mjs'
import {outdoors} from '/shared/garden/coast.mjs'

export function marine(canvas,low){
 const renderer=new T.WebGLRenderer({canvas,antialias:true})
 renderer.shadowMap.enabled=true
 renderer.shadowMap.autoUpdate=false
 renderer.shadowMap.needsUpdate=true
 renderer.shadowMap.type=T.PCFShadowMap
 renderer.toneMapping=T.NeutralToneMapping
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
  const mesh=add(new T.CylinderGeometry(r,r,start.distanceTo(end),12),m,...start.clone().lerp(end,.5).toArray())
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize())
  return mesh
 }
 const state={...initial(),style:'Flybridge',light:'Afternoon',hull:'Deep jade'}
 const yacht=createYacht()(state,{scene,root,add,rod,sun,ambient,sky,camera,finish:material})
 const paint=new Set()
 root.traverse(o=>{
  for(const m of [o.material].flat())if(m?.isMeshPhysicalMaterial&&m.color.getHex()===0x095351)paint.add(m)
 })
 let last=-1,colour=-1,disposed=false
 return {
  dispose(){
   if(disposed)return
   disposed=true
   const resources=new Set()
   scene.traverse(o=>{
    if(o.geometry)resources.add(o.geometry)
    if(o.isInstancedMesh||o.isLight)resources.add(o)
    // The water reflector owns its material and its offscreen render target.
    if(o.isReflector){resources.add(o);return}
    for(const m of [o.material].flat()){
     if(!m||resources.has(m))continue
     resources.add(m)
     for(const value of Object.values(m))if(value?.isTexture)resources.add(value)
     // The terrain strip and finish atlas are bound by onBeforeCompile.
     // Release this scene's GPU uploads before retiring its renderer.
     const uniforms=renderer.properties.get(m).uniforms
     for(const key of ['ridge','yardSheet']){
      const map=uniforms?.[key]?.value
      if(map?.isTexture)resources.add(map)
     }
    }
   })
   if(scene.environment)resources.add(scene.environment)
   for(const resource of resources)resource.dispose?.()
   paint.clear()
   root.clear()
   scene.clear()
   renderer.dispose()
  },
  resize(w,h){
   if(disposed)return
   renderer.setPixelRatio(Math.min(devicePixelRatio,low?1.5:1.8,Math.sqrt((low?950000:2150000)/(w*h))))
   renderer.setSize(w,h,false)
   camera.aspect=w/h
   last=-1
  },
  draw(p,t,choice,orbit=0,elevation=0,approach=1){
   if(disposed)return
   const a=camera.aspect,portrait=a<1
   const turn=.89-.79*p+orbit+.052*Math.sin(t*.32)
   const range=portrait?Math.max(26,20.7/a):Math.max(23,32/a)
   const r=range+(1-approach)*(portrait?84:63)
   camera.position.set(r*Math.sin(turn),1.55+approach*4.25+p*5+elevation*14,r*Math.cos(turn))
   camera.lookAt(.35,1.55+.7*approach,0)
   camera.fov=portrait?59:42
   camera.setViewOffset(innerWidth,innerHeight,portrait?0:-innerWidth*.122,portrait?innerHeight*.144:0,innerWidth,innerHeight)
   if(choice!==colour)for(const m of paint)m.color.setHex([0x095351,0xd7e3e5,0x967255][choice])
   const refresh=Math.abs(last-turn)>.006||choice!==colour
   if(refresh)last=turn
   colour=choice
   yacht.animate(t,refresh)
   renderer.render(scene,camera)
  }
 }
}
