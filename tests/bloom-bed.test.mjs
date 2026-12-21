import {test} from 'node:test'
import assert from 'node:assert/strict'
import {encode,decode} from '../bloom/meadow.mjs'
import {habitat,bedUV,bedPoint} from '../bloom/habitat.mjs'
const mark=(t,x,z)=>({...bedUV(x,z),t,size:22,start:true})
const garden={bed:true,empty:true,hour:0,seed:742,marks:[]}
test('A traced drift is stable across Plan, Paint and Explore and respects plant spacing',()=>{
 const marks=Array.from({length:17},(_,j)=>mark(0,-1+j*.125,.5))
 const encoded=encode({...garden,marks})
 assert.ok(encoded.startsWith('b2.'))
 const s=decode(encoded)
 assert.equal(encode(s),encoded)
 const a=habitat(s).planted
 assert.ok(a.length>28)
 assert.deepEqual(a,habitat({...s,aspect:440}).planted)
 for(const [i,p] of a.entries()){
   for(const q of a.slice(i+1))assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=.085)
 }
 const d=bedPoint(marks[4])
 assert.ok(Math.abs(d.x+.5)<.001&&Math.abs(d.z-.5)<.001)
})
test('Brush width changes area, a pond removes roots and erased ground can be replanted',()=>{
 const plant=mark(1,0,0),water=mark(8,0,0),erase=mark(9,0,0)
 const plantCount=size=>habitat({...garden,marks:[{...plant,size}]}).planted.length
 assert.ok(plantCount(40)>plantCount(10))
 const wet=habitat({...garden,marks:[plant,water]})
 assert.ok(wet.height(0,0)<0)
 assert.equal(wet.planted.length,0)
 const dry=habitat({...garden,marks:[plant,water,erase,plant]})
 assert.ok(dry.height(0,0)>0&&dry.planted.length>0)
})
test('Original b1 links retain the old camera and seeded pond',()=>{
 const first='b1.km.0.0.'
 const project=decode(first)
 assert.equal(encode(project),first)
 assert.ok(habitat(project).spring)
 assert.ok(habitat(project).pools.length>0)
})
