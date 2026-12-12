import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,measures,fit} from './src/model.mjs'
const value=(s,k)=>measures(s).find(([name])=>name===k)[2]
test('water displaces shelf and follows shape',()=>{
  const s={...initial(),length:8,width:4,depth:2}
  assert.equal(value(s,'Water'),57120)
  assert.equal(value({...s,shape:'L'},'Pool surface'),26.4)
  assert.ok(Math.abs(value({...s,shape:'Oval'},'Water')-Math.PI*16000)<40)
})
test('deck, walls and site limits follow parameters',()=>{
  const s={...initial(),height:4,house:8,span:3,deck:3}
  assert.equal(value(s,'Opaque walls'),56)
  assert.equal(value(s,'Deck'),24)
  assert.ok(fit(s))
  assert.ok(!fit({...s,z:-1}))
})
import {conflict} from './src/model.mjs'
test('initial planting is clear and shape cut-outs remain usable',()=>{
  const s=initial()
  assert.equal(s.items.filter(p=>conflict(s,p)).length,0)
  assert.equal(conflict(s,{x:3,z:1.5}),true)
  for(const shape of ['L','Oval'])assert.equal(conflict({...s,shape},{x:3,z:1.5}),false)
})
