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
import {floorHeight} from './src/clearance.mjs'
test('orbit rises over flowers, retains a low water view and follows growth',()=>{
  const s=initial(),target={x:0,y:.35,z:0}
  const flower=s.items.find(i=>i.type==='Hebe')
  const low=floorHeight(s,flower,target)
  assert.ok(low>1.1)
  assert.ok(floorHeight({...s,age:15},flower,target)>low)
  assert.ok(floorHeight(s,{x:2.9,z:1.26},target)<.64)
})

test('both end decks share the measured footprint and respect planting',()=>{
  const s={...initial(),endBoards:6,width:3.8}
  assert.equal(value(s,'Pool end decks'),2*6*.126*4.22)
  assert.equal(conflict(s,{x:4,z:0}),true)
  assert.equal(conflict({...s,endBoards:0},{x:4,z:0}),false)
  assert.equal(value({...s,endBoards:0},'Pool end decks'),0)
})

test('native courtyard stays editable and lighting is independent of quantities',()=>{
  const garden=initial()
  assert.equal(value(garden,'Mamaku'),3)
  assert.equal(garden.light,'Late sun')
  assert.deepEqual(measures(garden),measures({...garden,light:'Midday'}))
  const items=garden.items.filter(p=>p.type!=='Mamaku')
  assert.ok(!measures({...garden,items}).some(row=>row[0]==='Mamaku'))
  const fern=garden.items.find(p=>p.type==='Mamaku')
  assert.ok(floorHeight(garden,fern,{x:0,y:.35,z:0})>3)
})
