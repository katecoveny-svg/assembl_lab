import test from 'node:test'
import assert from 'node:assert/strict'
import {coastal,products} from './coastal.mjs'
import {defaultPair,pairToken,readPair,paired,choices} from '../coastal-house/pairs.mjs'

test('pairs hold the camera, shortlist, sizes and all but one design variable',()=>{
  for(const [i] of products.entries())for(const kind of ['finish','light','lamp','rug']){
    const start={...coastal.make(),view:i+1,pan:8,tilt:2,zoom:121,q0:3,selected:i,rug:0,notes:'private'}
    const before={...start}
    const n=choices(start,kind).length
    for(let left=0;left<n;left++)for(let right=0;right<n;right++){
      if(left===right)continue
      const pair={kind,left,right}
      assert.deepEqual(readPair(pairToken(pair)),pair)
      const {states:[a,b],names}=paired(start,pair)
      const diff=Object.keys(a).filter(k=>a[k]!==b[k])
      assert.deepEqual(diff,[kind==='finish'?'f'+i:kind])
      assert.notEqual(names[0],names[1])
      assert.ok(!('notes' in a))
      if(i===2&&kind==='finish')assert.equal(a.rug,1)
      assert.equal(b.q0,3)
      for(const k of ['pan','tilt','zoom','door','turn','selected','view'])assert.equal(a[k],start[k])
    }
    const initial=defaultPair(start,kind)
    assert.notEqual(initial.left,initial.right)
    assert.deepEqual(start,before)
  }
})
test('comparison URLs are bounded and cannot carry notes or an external destination',()=>{
  for(const text of [null,'','p1.f.0.0','p1.s.0.8','p1.r.0.2','p1.l.2.0','p1.q.0.1','p1.f.0.2#note','p1.f.1.2https://example.com','p2.s.1.2','p1.s.1.2\n']){
    assert.equal(readPair(text),null,text)
  }
  assert.throws(()=>pairToken({kind:'lamp',left:0,right:2}))
  assert.throws(()=>paired({...coastal.make(),mode:1},{kind:'finish',left:0,right:1}))
})
