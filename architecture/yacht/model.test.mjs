import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,station,section,measures,strip} from './src/model.mjs'
test('known rectangular patch',()=>assert.ok(Math.abs(strip(t=>[[t,1,-2],[t,1,2]]).area-4)<1e-8))
test('stem closure, overall length and draft',()=>{
  const s=initial()
  assert.equal(station(s,1).z,0)
  assert.equal(station(s,1).x-station(s,0).x,s.length)
  assert.equal(section(s,.3,-1,1)[1],-s.draft)
})
test('gross deck and finish schedule track geometry, not camera or terrace position',()=>{
  const s=initial(),a=measures(s)
  assert.ok(a[2][3]>0&&a[2][3]<s.length*s.width)
  assert.ok(measures({...s,width:6})[2][3]>a[2][3])
  assert.deepEqual(measures({...s,open:true,cut:true}),a)
})
test('the stem rakes forward and both topsides mirror at every station',()=>{
  for(const length of [19,20.4,23]){
    const s={...initial(),length}
    assert.ok(section(s,1,1,1)[0]>section(s,1,0,1)[0])
    for(let i=0;i<=96;i++){
      const [x,y,z]=section(s,i/96,.72,1)
      assert.deepEqual(section(s,i/96,.72,-1),[x,y,-z])
    }
    assert.deepEqual(measures({...s,light:'Blue hour'}),measures(s))
  }
})

import {centre,offsets,relief} from './src/bay-grid.mjs'
test('Bay opens first and a location change does not change the schedule',()=>{
  assert.equal(initial().location,'Bay of Islands')
  assert.equal(initial('unknown').location,'Bay of Islands')
  assert.equal(initial('waitemata').location,'Waitematā')
  assert.deepEqual(measures(initial()),measures(initial('waitemata')))
})
test('Bay relief is complete with open water around the scene origin',()=>{
  assert.deepEqual(centre,[1711100,6101700])
  assert.equal(offsets.length,371)
  const bytes=Buffer.from(relief,'base64')
  const n=offsets.length
  let k=0,land=0
  for(let i=0;i<bytes.length;i+=2){
    if(bytes[i]===0){k+=bytes[i+1];continue}
    assert.ok(bytes[i+1]<=15)
    assert.ok(Math.hypot(offsets[k%n],offsets[Math.floor(k/n)])>500)
    k++;land++
  }
  assert.equal(k,n*n)
  assert.equal(land,25881)
})
