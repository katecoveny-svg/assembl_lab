import test from 'node:test'
import assert from 'node:assert/strict'
import {toNZTM} from '../../roof-solar/linz/nztm.js'
import {rings,placement,footprints} from './parcel.mjs'
test('NZTM point, interiors and multipolygon components stay in metres',()=>{
  const {e,n}=toNZTM(-40,173)
  const a=[[e,n],[e+8,n],[e,n+6],[e,n]]
  const data={crs:'EPSG:2193',parcel:{type:'MultiPolygon',coordinates:[[a,a],[a]]}}
  const result=rings(data,-40,173)
  assert.equal(result.length,3)
  assert.deepEqual(result[0],[[0,0],[8,0],[0,-6],[0,0]])
  assert.deepEqual(rings({...data,parcel:null},-40,173),[])
  assert.throws(()=>rings({...data,crs:'EPSG:4326'},-40,173))
  a[1][0]=NaN
  assert.throws(()=>rings(data,-40,173))
})
test('clockwise from grid north around house centre, pool and deck rotate with it',()=>{
  const paths=footprints(14,8,14,3.6,[[0,10]])
  const [house,deck,pool]=placement(paths,2,3,90)
  assert.ok(Math.abs(pool[0][0]+8)<1e-6&&Math.abs(pool[0][1]+3)<1e-6)
  assert.deepEqual(house[3],deck[0])
  assert.equal(paths[1][2][1],7.6)
})
