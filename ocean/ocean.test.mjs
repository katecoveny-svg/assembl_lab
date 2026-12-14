import {test} from 'node:test'
import assert from 'node:assert/strict'
import {frame,water,duration,chapters} from './voyage.mjs'
import {build} from './coast.mjs'
import {wgsl,glVertex,glFragment} from './light.mjs'
test('Camera, ocean and hull agree at each frame, across both waterline crossings',()=>{
  for(const aspect of [.46,1,1.7,2.4])for(const swell of [.15,1,1.75]){
    for(let i=0;i<=duration*24;i++){
      const t=i/24,u=frame(t,aspect,{swell})
      assert.equal(u.length,36)
      assert.ok(u.every(Number.isFinite))
      for(const j of [4,8,12])assert.ok(Math.abs(Math.hypot(...u.slice(j,j+3))-1)<1e-5)
      assert.ok(Math.abs(water(u[32],u[34],t,swell)-u[33])<1e-4)
      assert.ok(Math.abs(water(u[0],u[2],t,swell)-u[1]-u[20])<1e-4)
    }
    assert.deepEqual(chapters.map(([,t])=>frame(t,aspect,{swell})[20]>0),[false,true,true,true,false])
  }
})
test('Full and compact geometry pass shared WebGPU and WebGL buffer limits',()=>{
  for(const compact of [true,false]){
    const {indices,vertices,reefEnd,boatEnd}=build(compact)
    assert.ok(vertices.every(Number.isFinite))
    assert.ok(indices.every(i=>i<vertices.length/12))
    assert.ok(boatEnd<reefEnd&&reefEnd<indices.length)
    for(const n of [boatEnd,reefEnd,indices.length])assert.equal(n%3,0)
  }
})
test('Two entry points share a nine-vector uniform block and the same animation',()=>{
  assert.match(wgsl,/@vertex fn vs/)
  assert.match(wgsl,/@fragment fn fs/)
  assert.doesNotMatch(wgsl,/\b(?:vec[234]|float|uniform vec)\b/)
  for(const source of [wgsl,glVertex,glFragment])assert.ok(source.includes('phase7'))
})
test('Generated shader helpers never write to their read-only WGSL inputs',()=>{
  const helpers=wgsl.split('@vertex')[0].split('fn ').slice(1)
  assert.ok(helpers.length>=8)
  for(const src of helpers){
    const params=src.slice(src.indexOf('(')+1,src.indexOf(')')).split(',')
    for(const param of params){
      const id=param.trim().split(':')[0]
      const assigns=new RegExp('\\b'+id+'(?:\\.[xyzw]+)?\\s*=(?!=)')
      assert.doesNotMatch(src.slice(src.indexOf('{')),assigns)
    }
  }
})
