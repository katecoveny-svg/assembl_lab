import test from 'node:test'
import assert from 'node:assert/strict'
import { sample, hours, budget } from './site-study.mjs'
const grid=()=>({n:101,originE:-50,originN:50,data:new Float32Array(101*101)})
const site={dsm:grid(),dem:grid(),point:{e:0,n:0,lat:-41.28,lon:174.78}}
const obs={east:0,north:0,height:0,base:'ground'}
test('winter daylight drops behind a northern obstacle',()=>{
  const point=sample(site,obs)
  const winter=hours(site,point,2026,6,21)
  assert.ok(winter>0 && winter<hours(site,point,2026,12,21))
  const wall=grid()
  wall.data.fill(12,45*101,46*101)
  assert.ok(hours({...site,dsm:wall},point,2026,6,21)<winter)
})
test('no estimate outside data, below the surface or for invalid heights',()=>{
  assert.equal(sample(site,{...obs,east:75}),null)
  assert.equal(sample(site,{...obs,height:NaN}),null)
  const roof=grid()
  roof.data.fill(4)
  const built={...site,dsm:roof}
  assert.equal(hours(built,sample(built,obs),2026,6,21),null)
  assert.equal(sample(built,{...obs,base:'surface'}).z,4)
})
test('budget uses the placed count and an entered price',()=>{
  assert.equal(budget(5,12.5),62.5)
  for(const r of [NaN,null,-1]) assert.equal(budget(5,r),null)
  assert.equal(budget(0,5),null)
})

import {sprays} from './sprays.mjs'
test('both canopy detail levels have curved surfaces with unit normals and bounded UVs',()=>{
  for(const detail of [false,true]){
    const {pos,norm,uv,idx}=sprays(detail)
    const n=pos.length/3
    assert.ok(idx.every(i=>Number.isInteger(i)&&i>=0&&i<n))
    assert.ok(uv.length===2*n&&uv.every(x=>x>=0&&x<=1))
    assert.ok(pos.every(Number.isFinite))
    for(let i=0;i<n;i++)assert.ok(Math.abs(Math.hypot(...norm.slice(i*3,i*3+3))-1)<1e-6)
  }
})
