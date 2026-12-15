import {test} from 'node:test'
import assert from 'node:assert/strict'
const cloth=await import('./src/summer-linen.mjs').catch(e=>{
  if(e.code!=='ERR_MODULE_NOT_FOUND'||!e.message.includes("package 'three'"))throw e
})
test('The quilt has a continuous upholstered hem at both foot corners',{skip:!cloth},()=>{
  const mesh=cloth.duvet(),p=mesh.attributes.position
  let samples=0
  for(let i=0;i<p.count;i++){
    if(p.getZ(i)<-1.8||Math.abs(p.getX(i))<.86)continue
    assert.ok(p.getY(i)>.348,'point below the platform')
    if(p.getY(i)<.42)samples++
  }
  assert.ok(samples>40)
  const n=mesh.attributes.normal
  for(let i=0;i<n.count;i++)assert.ok(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))>.99)
})
test('The runner lies across the top and over both sides, clear of the foot',{skip:!cloth},()=>{
  const p=cloth.coverlet().attributes.position
  let left=0,right=0
  for(let i=0;i<p.count;i++){
    assert.ok(p.getZ(i)<-1.71)
    if(p.getY(i)<.55){
      assert.ok(Math.abs(p.getX(i))>1.015)
      if(p.getX(i)>0)right++
      else left++
    }
  }
  assert.ok(left>100&&right>100)
})
