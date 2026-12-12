import test from 'node:test'
import assert from 'node:assert/strict'
import {crop,formats} from './clip.mjs'

test('portrait, square and landscape crop inside the frame without stretching',()=>{
  for(const [w,h] of [[390,680],[1366,768],[1024,1024]])for(const name of ['9:16','1:1','16:9']){
    const [x,y,a,b,,,W,H]=crop(w,h,name)
    const [u,v]=name.split(':').map(Number)
    assert.equal(W*v,H*u)
    assert.ok(Math.abs(a/b-W/H)<.00001)
    assert.ok(x>=-1e-6&&y>=-1e-6&&Math.abs(x*2+a-w)<.00001&&Math.abs(y*2+b-h)<.00001)
  }
})
test('prefer supported MP4 then WebM without forcing an unknown codec',()=>{
  assert.ok(formats({isTypeSupported:()=>true})[0].startsWith('video/mp4'))
  assert.deepEqual(formats({isTypeSupported:s=>s==='video/webm'}),['video/webm'])
  assert.deepEqual(formats({isTypeSupported:()=>false}),[])
})
