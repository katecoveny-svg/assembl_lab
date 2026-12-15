import test from 'node:test'
import assert from 'node:assert/strict'
import {crop,formats,shotCrop} from './clip.mjs'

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

test('zoom directions mirror each other and stay in bounds in every crop',()=>{
  for(const [w,h] of [[390,680],[1366,768],[1024,1024]])for(const format of ['9:16','1:1','16:9']){
    const base=crop(w,h,format)
    for(const mode of ['manual','slide','dolly'])assert.deepEqual(shotCrop(w,h,format,mode,.5),base)
    let previous=base[2]
    for(const t of [-1,0,.25,.5,.75,1,2]){
      const frame=shotCrop(w,h,format,'push',t)
      assert.deepEqual(frame,shotCrop(w,h,format,'pull',1-t))
      const [x,y,a,b,,,W,H]=frame
      assert(a<=previous&&a>=base[2]*.86)
      assert(x>=-1e-6&&y>=-1e-6&&x+a<=w+1e-6&&y+b<=h+1e-6)
      assert(Math.abs(a/b-W/H)<1e-6)
      previous=a
    }
  }
})
