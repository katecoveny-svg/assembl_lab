import test from 'node:test'
import assert from 'node:assert/strict'
import {circuit,duration,plumage} from './src/circuit.mjs'
import {initial} from './src/model.mjs'
import {stroke} from './src/strokes.mjs'
import {cost} from './src/pricing.mjs'
import {decode,encode} from './src/share.mjs'

test('native edge, visitor and plants are one edit, with no charge for wildlife',()=>{
  const blank={...initial(),items:[],wild:[]}
  const pen=stroke(blank,'Native edge')
  pen.sample({x:-5,z:4.72})
  pen.sample({x:5,z:4.72})
  const a=pen.result
  assert.ok(pen.count>8)
  assert.equal(a.items.length,pen.count)
  assert.deepEqual(blank.items,[])
  assert.deepEqual(blank.wild,[])
  assert.equal(a.items[0].type,'Hebe')
  assert.deepEqual(a.wild,[{...a.items[0],type:'Kahukura'}])
  assert.deepEqual(decode(encode(a)),a)
  const now=Date.UTC(2026,11,15)
  assert.deepEqual(cost(a,null,now),cost({...a,wild:[]},null,now))
  const second=stroke(a,'Native edge')
  second.sample({x:-5,z:3.55})
  assert.ok(second.count)
  assert.deepEqual(second.result.wild,a.wild)
  const erase=stroke(a,'Erase')
  erase.sample(a.wild[0])
  assert.deepEqual(erase.result.wild,[])
  const invalid=stroke(blank,'Native edge')
  invalid.sample({x:0,z:0})
  assert.equal(invalid.result,blank)
})

for(const type of ['Tūī','Pīwakawaka','Kererū']){
  test(type+' returns to its own perch in either direction without a yaw jump',()=>{
    for(const side of [-1,1]){
      const phases=[]
      let last,high=0
      for(let step=0;step<=500;step++){
        const f=circuit(type,side,step*duration(type)/500)
        const {x,y,z,yaw,phase}=f
        if(phase!==phases.at(-1))phases.push(phase)
        if(last){
          assert.ok(Math.hypot(x-last.x,y-last.y,z-last.z)<.08)
          assert.ok(Math.abs(last.yaw-yaw)<.06)
        }
        if(step===0||step===500){
          assert.ok(Math.hypot(x,y,z)<1e-8)
          assert.equal(f.support,0)
          assert.equal(f.zoom,0)
          assert.ok(Math.abs(yaw-(step?2*Math.PI*side:0))<1e-8)
        }
        const pose={wing:{L:{},R:{}},bodyPitch:0,bodyRoll:0,headPitch:0,bodyShift:{y:0},fluff:0,tailPitch:0}
        plumage(pose,f)
        if(f.support){
          assert.ok(pose.wing.L.spread>0&&pose.wing.L.spread<=1)
          assert.equal(pose.wing.L.spread,pose.wing.R.spread)
          assert.ok(pose.grip>=0&&pose.grip<=1)
        }
        last=f;high=Math.max(high,y)
      }
      assert.ok(high>.60)
      assert.deepEqual(phases,['perched','ready','lift','bank','return','settle','perched'])
    }
  })
}
