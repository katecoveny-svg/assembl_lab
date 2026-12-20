// Render Yacht Studio's exterior with its actual hull, sea and terrain.
import * as T from 'three'
import {createYacht} from '/architecture/yacht/src/scene.mjs'
import {initial} from '/architecture/yacht/src/model.mjs'
import {daylight,material} from '/shared/garden/surface.mjs'
import {outdoors} from '/shared/garden/coast.mjs'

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
  const mesh=add(new T.CylinderGeometry(r,r,start.distanceTo(end),12),m,...start.clone().lerp(end,.5).toArray())
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize())
  return mesh
 }
 const state={...initial(),style:'Sport cruiser',light:'Afternoon',hull:'Titanium',glass:'Smoke'}
 const yacht=createYacht()(state,{scene,root,add,rod,sun,ambient,sky,camera,finish:material})
 const paint=new Set()
 root.traverse(o=>{
  for(const m of [o.material].flat())if(m?.isMeshPhysicalMaterial&&m.color.getHex()===0x78868d)paint.add(m)
 })

 // The studio normally adds a full-scale harbour and planar reflector.
 // They never enter the inlet's render list or allocate render targets.
 for(const o of [...root.children]){
  if(!o.isMesh)continue
  o.geometry.computeBoundingSphere()
  if(o.isReflector||o.geometry.boundingSphere.radius>100){
   root.remove(o);o.geometry.dispose()
   if(o.isReflector)o.dispose()
   else o.material.dispose()
  }
 }
 sky.material.dispose();sky.geometry.dispose()
 world.environment=scene.environment
 world.environmentIntensity=.66
 world.fog=scene.fog
 world.fog.color.set(0xb3cbdb);world.fog.density=.0038
 renderer.shadowMap.enabled=true
 renderer.shadowMap.autoUpdate=false
 renderer.toneMapping=T.NeutralToneMapping
 sun.position.add(at);sun.target.position.copy(at)
 sun.shadow.mapSize.setScalar(low?768:1280)
 sun.color.set(0xffebd6)
 world.add(root,sun,sun.target,ambient)
 root.position.copy(at)
 const sunlight=sun.position.clone().sub(at)
 let previous=-1,lastAngle=100
 return {
  update(time,angle,finish,anchor,visible){
   root.visible=visible
   if(!visible)return
   root.position.copy(anchor)
   sun.position.copy(anchor).add(sunlight)
   sun.target.position.copy(anchor)
   if(previous!==finish){
    for(const m of paint)m.color.setHex([0x78868d,0xd7e3e5,0x095351,0x132434,0x967255][finish])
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
  dispose(){
   const resources=new Set([sun,world.environment])
   root.traverse(o=>{
    if(o.geometry)resources.add(o.geometry)
    if(o.isInstancedMesh||o.isLight)resources.add(o)
    for(const m of [o.material].flat())if(m){
     resources.add(m)
     for(const item of Object.values(m))if(item?.isTexture)resources.add(item)
    }
   })
   world.remove(root,sun,sun.target,ambient)
   world.environment=null;world.fog=null
   for(const item of resources)item?.dispose?.()
   renderer.shadowMap.enabled=false
  }
 }
}
