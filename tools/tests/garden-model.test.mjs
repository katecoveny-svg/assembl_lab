// node --test tools/tests/garden-model.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {encode,decode,tools} from '../../bloom/meadow.mjs'
import {habitat,markAt} from '../../bloom/habitat.mjs'

const empty={seed:742,hour:0,aspect:1778,empty:true,marks:[]}
const mark=(kind,x=0,z=0,size=20,aspect=1778)=>({
  t:tools.indexOf(kind),size,start:true,...markAt(x,z,aspect/1000,kind,size)
})
const render=(...marks)=>habitat({...empty,marks})

test('plan targets survive painting, including the far bank',()=>{
  for(const aspect of [460,1000,1778])for(const [x,z] of [[.3,1.2],[-.4,0],[.5,-3.6]]){
    for(const kind of ['fern','mix','pond','fish','erase']){
      const state={...empty,aspect,marks:[mark(kind,x,z,20,aspect)]}
      for(const [model,tolerance] of [[habitat(state),1e-9],[habitat(decode(encode(state))),.04]]){
        const p=model.planted[0]??model.pools[0]
        assert.ok(Math.hypot(p.x-x,p.z-z)<tolerance,kind+' at '+[aspect,x,z])
      }
    }
  }
})

test('default and cleared gardens have distinct plant, animal and water states',()=>{
  const garden=habitat({...empty,empty:false})
  assert.ok(garden.planted.length>0 && garden.height(0,0)<0)
  assert.deepEqual([...new Set(garden.fauna.map(f=>f.kind))].sort(),['bee','fantail','fish','tui'])
  const cleared=render()
  assert.ok(cleared.height(0,0)>0)
  assert.deepEqual([cleared.planted,cleared.fauna,cleared.pools],[[],[],[]])
})

test('pond, flowers on water, erase and refill respect stroke order',()=>{
  const plant=mark('daisy'),pond=mark('pond'),fish=mark('fish'),erase=mark('erase')
  assert.equal(render(plant,pond).planted.length,0)
  assert.equal(render(pond,plant).planted[0].afloat,true)
  const dry=render(fish,plant,erase)
  assert.ok(dry.height(0,0)>0 && !dry.fauna.length && !dry.planted.length)
  const wet=render(pond,erase,fish)
  assert.ok(wet.height(0,0)<-.11)
  assert.equal(wet.fauna[0].kind,'fish')
})

test('wildlife limits apply to replayed marks',()=>{
  for(const [kind,limit] of Object.entries({fish:12,bee:18,fantail:4,tui:4})){
    const {fauna}=render(...Array(limit+2).fill(mark(kind)))
    assert.equal(fauna.length,limit)
    assert.ok(fauna.every(f=>f.kind===kind))
  }
})

test('legacy shares and a full garden round-trip, malformed links fail closed',()=>{
  const legacy='b1.bp.0.0.'
  assert.equal(encode(decode(legacy)),legacy)
  assert.equal(habitat(decode(legacy)).planted.length,habitat({...empty,seed:421,empty:false}).planted.length)
  const state={...empty,hour:2,marks:Array.from({length:500},(_,i)=>({
    t:i%tools.length,x:i/1023,y:(1023-i)/1023,size:10+i%31,start:i%4===0
  }))}
  const restored=decode(encode(state))
  assert.deepEqual(restored,state)
  assert.deepEqual(habitat(restored).planted,habitat(state).planted)
  for(const bad of ['b1.a.0.3.','b1.a.0.0.AA','b1.a.0.0..0',encode({...empty,marks:[...state.marks,mark('mix')]})])
    assert.equal(decode(bad),null)
})

test('irregular alpine shoreline leaves the spring submerged and the spur dry',()=>{
  const pool=habitat({...empty,empty:false})
  assert.equal(pool.spring,true)
  for(const [x,z] of [[-1.1,-.62],[-.85,-.72],[-.43,-.72],[.12,1.8]]){
    assert.ok(pool.height(x,z)<-.08)
  }
  assert.ok(pool.height(-.74,1.72)>.025)
  assert.equal(render(mark('pond',-.85,-.72)).spring,false)
})
