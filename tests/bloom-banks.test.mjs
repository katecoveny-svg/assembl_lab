import {test} from 'node:test'
import assert from 'node:assert/strict'
import {encode,decode,tools} from '../bloom/meadow.mjs'
import {habitat,bedUV} from '../bloom/habitat.mjs'
import {wildlife} from '../bloom/animals.mjs'
import {Group} from '../lab/v3/r187/three.mjs'

const mark=(kind,x,z,size=22)=>({...bedUV(x,z),size,t:tools.indexOf(kind),start:true})
const project=(marks=[],seed=2718281,empty=false)=>
 decode(encode({bed:true,seed,empty,hour:0,marks,aspect:3600}))

test('Existing b2 garden seeds keep their border and the new meadow opens on the pond',()=>{
 for(const seed of [1,742,999999])assert.equal(habitat(project([],seed)).pools.length,0)
 const model=habitat(project())
 assert.ok(model.height(-1.42,.08)<-.11)
 assert.equal(model.fauna.filter(a=>a.kind==='fish').length,2)
 assert.ok(model.height(1.2,.18)>0)
})

test('Shared replay changes birth times without moving plants or changing species',()=>{
 const marks=tools.map((kind,i)=>mark(kind,-3.2+i*.55,.6*Math.sin(i),10+(i*7)%31))
 for(const seed of [742,2718281,2000021,2999999]){
   const s=project(marks,seed)
   const snap=m=>[m.planted.map(({born,...record})=>record),m.fauna,m.pools]
   assert.deepEqual(snap(habitat(s)),snap(habitat(s,0)))
 }
})

test('A small brush can reclaim the waterline without reviving submerged plants or fish',()=>{
 for(const [x,z] of [[-.01469,-.27426],[-2.53978,.74766]]){
   const model=habitat(project([mark('poppy',x,z,10)]))
   assert.ok(model.planted.some(p=>p.kind==='poppy'&&Math.hypot(p.x-x,p.z-z)<.16))
 }
 const strokes=[mark('fish',2,.2),mark('daisy',2,.2)]
 for(const [kind,n] of [['pond',0],['fish',1],['erase',0]]){
   const result=habitat(project([...strokes,mark(kind,2,.2)],2718281,true))
   assert.equal(result.fauna.length,n)
 }
})

test('Drying an occupied pool frees a fish slot',()=>{
 const marks=Array.from({length:12},(_,i)=>mark('fish',-4+i*.66,.1))
 marks.push(mark('daisy',-4,.1),mark('fish',4.7,.1))
 const model=habitat(project(marks,2718281,true))
 assert.equal(model.fauna.length,12)
 assert.ok(model.fauna.some(f=>Math.abs(f.x-4.7)<.01))
})

test('Swim paths stay over water after reshaping the bank',()=>{
 for(const marks of [[],[mark('erase',-1.22,.08,10)],[mark('daisy',-1.42,.08,10)],[mark('fish',1.31,.91,10)]]){
   const model=habitat(project(marks)),group=new Group()
   const move=wildlife(group,model.fauna,{value:0},true)
   for(let i=0;i<32;i++){
     move(i*Math.PI/16/.49)
     for(const {position:{x,y,z}} of group.children)assert.ok(model.height(x,z)<y)
   }
 }
})
