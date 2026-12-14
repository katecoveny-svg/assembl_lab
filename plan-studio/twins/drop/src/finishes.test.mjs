import test from 'node:test'
import assert from 'node:assert/strict'
import {relief,finishStudy} from './finishes.mjs'
test('timber and woven relief tile continuously',()=>{
  for(const k of ['grain','fabric','metal','mineral'])for(let i=0;i<=24;i++){
    assert.ok(Math.abs(relief(k,0,i/24)-relief(k,1,i/24))<1e-10)
    assert.ok(Math.abs(relief(k,i/24,0)-relief(k,i/24,1))<1e-10)
  }
})
test('only recognised surfaces change, with reversible materials and unchanged evidence',()=>{
  const m={uuid:'a',isMeshStandardMaterial:true,roughness:.4,clone(){return {...this,dispose(){}}}}
  const evidence={source:'scaled'},original=[m,{...m,transparent:true}]
  const o={name:'Deck_boards',geometry:{attributes:{uv:{}}},material:original,isMesh:true,userData:evidence}
  const study=finishStudy({traverse:visit=>visit(o)},()=>({height:{dispose(){}},colour:{dispose(){}}}))
  assert.equal(o.material,original)
  study.show(true)
  assert.equal(o.material[0].roughness,.63)
  assert.equal(o.material[1],original[1])
  assert.equal(o.userData,evidence)
  study.show(false)
  assert.equal(o.material,original)
  study.show(true)
  o.material=m
  study.dispose()
  assert.equal(o.material,m)
})

test('shares study textures, keeps existing colour and roughness maps, disposes only study layers',()=>{
  const original={uuid:'s',isMeshStandardMaterial:true,map:{},roughnessMap:{},clone(){return {...this,dispose(){}}}}
  const parts=[1,2].map(()=>({name:'Cast concrete',isMesh:true,material:original,geometry:{attributes:{uv:{}}}}))
  let freed=0
  const maps={height:{dispose(){freed++}},colour:{dispose(){freed++}}}
  const study=finishStudy({traverse:fn=>parts.forEach(fn)},()=>maps)
  study.show(true)
  assert.equal(parts[0].material,parts[1].material)
  assert.equal(parts[0].material.map,original.map)
  assert.equal(parts[1].material.roughnessMap,original.roughnessMap)
  assert.equal(parts[1].material.bumpMap,maps.height)
  study.dispose()
  assert.equal(parts[1].material,original)
  assert.equal(freed,2)
})
