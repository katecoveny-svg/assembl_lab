import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../lab/v3/r187/three.mjs'
import {foliage} from '../bloom/fronds.mjs'
import {blossom} from '../bloom/petals.mjs'
import {habitat} from '../bloom/habitat.mjs'
import {plantBeds} from '../bloom/walk-bed.mjs'
import {makeBank} from '../bloom/walk-bank.mjs'
import {canopy} from '../bloom/walk-light.mjs'
import {createWater} from '../bloom/walk-water.mjs'
import {ranges} from '../bloom/ranges.mjs'
import {trees} from '../bloom/canopy.mjs'
const state={seed:2718281,bed:true,empty:false,hour:0,marks:[]}

for(const compact of [true,false]){
 test('All botanical forms have finite, indexed geometry at one metre. Compact '+compact,()=>{
   for(const kind of ['fern','grass','daisy','poppy','hebe','chatham','flax','lupin']){
     const herb=kind==='fern'||kind==='grass'
     for(let form=0;form<(herb?4:3);form++){
       const g=(herb?foliage:blossom)(T,kind,form,compact)
       const n=g.attributes.position.count
       for(const name of ['position','normal','color','detail']){
         assert.equal(g.attributes[name].count,n)
         assert.ok(g.attributes[name].array.every(Number.isFinite))
       }
       assert.equal(g.index.count%3,0)
       assert.ok(g.index.array.every(i=>i<n))
       g.computeBoundingBox()
       assert.ok(Math.abs(g.boundingBox.max.y-1)<1e-5)
       assert.ok(g.boundingBox.max.z-g.boundingBox.min.z>.10)
       g.dispose()
     }
   }
 })
 test('Pond, sun and plants share one space and release all instances. Compact '+compact,()=>{
   const model=habitat(state),scene=new T.Scene(),cam=new T.PerspectiveCamera()
   model.hour=0
   makeBank(T,scene,model,new T.Texture(),compact)
   const plants=plantBeds(T,scene,model,compact)
   const batches=scene.children.filter(m=>m.isInstancedMesh)
   assert.ok(batches.length<=26)
   const anchors=new Set(),key=(x,y,z)=>[x,y,z].map(v=>v.toFixed(4)).join()
   let disposed=0
   for(const m of batches){
     m.addEventListener('dispose',()=>disposed++)
     for(let i=0;i<m.count;i++){
       const a=new T.Matrix4()
       m.getMatrixAt(i,a)
       anchors.add(key(...a.elements.slice(12,15)))
     }
   }
   for(const p of model.planted)assert.ok(anchors.has(key(p.x,p.y,p.z)))
   let active=null,calls=0
   const renderer={
     getRenderTarget:()=>active,setRenderTarget:t=>{active=t},
     render(s){calls++;assert.ok(s.overrideMaterial);assert.equal(s.overrideMaterial.colorWrite,false)}
   }
   const sun=canopy(T,renderer,scene,compact,0)
   assert.equal(calls,1)
   assert.equal(active,null)
   assert.equal(scene.overrideMaterial,null)
   cam.aspect=.46
   cam.position.set(-1.58,.76,1.88)
   cam.lookAt(-1,0,-.1);cam.updateMatrixWorld();cam.updateProjectionMatrix()
   const count=()=>batches.reduce((n,b)=>n+b.count,0),all=count()
   plants.frame(cam)
   assert.ok(count()>0&&count()<all)
   const initial=batches.map(b=>b.instanceMatrix.array.slice(0,16*b.count))
   cam.position.set(.46,.765,2.34);cam.updateMatrixWorld()
   plants.frame(cam)
   cam.position.set(-1.58,.76,1.88);cam.updateMatrixWorld()
   plants.frame(cam)
   for(const [i,m] of batches.entries())assert.deepEqual(m.instanceMatrix.array.slice(0,16*m.count),initial[i])
   const pond=createWater(T,scene,renderer,cam,model,compact)
   const water=scene.getObjectByName('Spring pool')
   assert.equal(water.material.uniforms.lightDepth.value,sun.depthTexture)
   assert.equal((batches[0].material.vertexShader.match(/varying vec3 resting/g)||[]).length,1)
   assert.ok(pond.tap({x:-1.42,z:.08}))
   assert.ok(!pond.tap({x:2,z:1}))
   pond.update(1,true,true)
   pond.update(1.1,false,false)
   assert.equal(water.getRenderTarget().width,compact?352:576)
   pond.dispose();plants.dispose();sun.dispose()
   assert.equal(disposed,batches.length)
   assert.equal(scene.getObjectByName('Spring pool'),undefined)
 })
}
test('An erased garden stays dry and empty',()=>{
 const model=habitat({...state,empty:true}),scene=new T.Scene()
 const plants=plantBeds(T,scene,model,true)
 const pond=createWater(T,scene,null,null,model,true)
 assert.equal(scene.children.length,0)
 assert.equal(pond.tap({x:-1.42,z:.08}),false)
 plants.dispose();pond.dispose()
})

for(const compact of [true,false]){
 test('Near plants keep their roots. Only the mirror draws reflected instances. Compact '+compact,()=>{
   const scene=new T.Scene(),model=habitat(state),camera=new T.PerspectiveCamera(compact?55:47,compact?.462:1.58,.082,275)
   makeBank(T,scene,model,new T.Texture(),compact)
   assert.ok(model.ledges.length>0)
   const plants=plantBeds(T,scene,model,compact)
   const anchors=new Set()
   const root=(m,i)=>m.instanceMatrix.array.subarray(i*16+12,i*16+15).join()
   for(const m of scene.children)if(m.isInstancedMesh){
     for(let i=0;i<m.count;i++)anchors.add(root(m,i))
   }
   function look(x,y,z,pitch,yaw){
     camera.position.set(x,y,z)
     camera.rotation.set(pitch,yaw,0,'YXZ')
     camera.updateMatrixWorld()
     plants.frame(camera)
   }
   look(.46,.765,2.34,-.298,.265)
   const near=scene.children.filter(m=>m.name.endsWith(' · near')&&m.visible)
   for(const kind of ['fern','daisy','chatham','hebe']){
     const m=near.find(o=>o.name.startsWith(kind+' '))
     assert.ok(m&&m.count>0,kind)
     const base=scene.children.find(o=>o.name===m.name.split(' · near')[0])
     assert.ok(m.geometry.index.count>base.geometry.index.count)
     assert.ok(m.geometry.index.array.every(i=>i<m.geometry.attributes.position.count))
     assert.ok(m.geometry.attributes.position.array.every(Number.isFinite))
   }
   const mirror=scene.children.find(o=>o.userData.reflectionOnly)
   assert.ok(!mirror.visible&&mirror.children.some(o=>o.count>0))
   const used=new Set()
   for(const mesh of scene.children)if(mesh.isInstancedMesh){
     assert.ok(mesh.userData.noReflect)
     for(let i=0;i<mesh.count;i++){
       const pos=root(mesh,i)
       assert.ok(anchors.has(pos)&&!used.has(pos))
       used.add(pos)
     }
   }
   look(-.64,1.65,4.44,-.138,-.091)
   assert.ok(near.every(o=>o.count===0&&!o.visible))
   plants.dispose()
   assert.ok(!mirror.parent&&!scene.children.some(m=>m.isInstancedMesh))
 })
 test('Shore, slopes and canopy have separate depths. Compact '+compact,()=>{
   const scene=new T.Scene(),clock={value:0}
   const day=ranges(T,scene,new T.Texture(),clock,compact)
   trees(T,scene,clock,compact)
   const mountains=scene.getObjectByName('Southern Alps')
   assert.equal(mountains.material.uniforms.hour,day)
   assert.equal(scene.children.length,3)
   for(const mesh of scene.children){
     const g=mesh.geometry
     assert.ok(g.attributes.position.array.every(Number.isFinite))
     assert.ok(g.index.array.every(i=>i<g.attributes.position.count))
     assert.ok(g.index.count/3<30000)
   }
   const positions=mountains.geometry.attributes.position,radii=[]
   for(let i=0;i<positions.count;i++){
     radii.push(Math.hypot(positions.getX(i),positions.getZ(i)-3.5))
   }
   assert.ok(Math.min(...radii)<5&&Math.max(...radii)>145)
   assert.ok(radii.some(d=>d>33&&d<52)&&radii.some(d=>d>55&&d<110))
 })
}
