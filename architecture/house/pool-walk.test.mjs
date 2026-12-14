import assert from 'node:assert/strict'
import test from 'node:test'
import {walkPose} from './src/journey.mjs'
import {advance,showerState} from '../../shared/garden/wetness.mjs'

test('Walk uses the open sliding bay, stays above ground and ends on the pool landing',()=>{
  for(const aspect of [.46,1.6])for(const width of [12,14,16])for(const length of [7,8,13])for(const deck of [1,3.6,6]){
    const state={width,length,deck}
    let last,inside=false
    for(let i=0;i<=630;i++){
      const pose=walkPose(state,aspect,i/50)
      const [x,y,z]=pose.eye
      assert.ok(y>1.2&&y<1.75)
      assert.ok(Math.abs(Math.hypot(...pose.dir)-1)<.0001)
      if(Math.abs(z)<.12){inside=true;assert.ok(x>0&&x<width*.11)}
      if(last)assert.ok(Math.hypot(...pose.eye.map((v,j)=>v-last[j]))<.07)
      last=pose.eye
    }
    assert.ok(inside)
    assert.ok(walkPose(state,aspect,13).done)
    assert.equal(last[2],deck+.65)
  }
})
test('Water accumulates, persists after rain and dries progressively',()=>{
  const state=showerState()
  for(let i=1;i<=60;i++)advance(state,'Shower',i*.1)
  assert.ok(state.rain>.99&&state.wet>.94)
  for(let i=61;i<=120;i++)advance(state,'After rain',i*.1)
  assert.ok(state.rain<.01&&state.wet>.99)
  advance(state,'Clear',12.1)
  assert.ok(state.wet>.9)
  for(let i=122;i<=360;i++)advance(state,'Clear',i*.1)
  assert.ok(state.wet<.01)
})
test('Reduced motion has stable, distinct weather states',()=>{
  const s=showerState()
  for(const [mode,rain,wet] of [['Shower',1,1],['After rain',0,1],['Clear',0,0]]){
    advance(s,mode,0)
    assert.deepEqual([s.rain,s.wet],[rain,wet])
  }
})
