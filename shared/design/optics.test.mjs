import {test} from 'node:test'
import assert from 'node:assert/strict'
import {studioLight} from './optics.mjs'
const T=await import('three').catch(e=>{if(e.code!=='ERR_MODULE_NOT_FOUND')throw e})
function setup(supported=true) {
  const camera=new T.PerspectiveCamera(48,1,.035,120)
  const scene=new T.Scene()
  let target=null
  const size=new T.Vector2(840,630), calls=[]
  const gl={FRAMEBUFFER_COMPLETE:1,checkFramebufferStatus:()=>1}
  const renderer={
    extensions:{has:()=>supported},getContext:()=>gl,capabilities:{maxSamples:4},
    getDrawingBufferSize:v=>v.copy(size),
    setRenderTarget:t=>{target=t},
    getRenderTarget:()=>target,
    render:(s,c)=>calls.push({s,c,target})
  }
  return {renderer,scene,camera,size,calls,gl}
}
test('The original colour path remains available without a floating-point buffer',{skip:!T},()=>{
  const {renderer,scene,camera,calls}=setup(false)
  studioLight(T,renderer,scene,camera)()
  assert.equal(calls.length,1)
  assert.equal(calls[0].s,scene)
  assert.equal(calls[0].target,null)
})
test('One model traversal per frame with correct focus, resize and buffer release',{skip:!T},t=>{
  t.after(()=>delete globalThis.matchMedia)
  for(const phone of [false,true]){
    globalThis.matchMedia=()=>({matches:phone})
    const {renderer,scene,camera,size,calls}=setup()
    const draw=studioLight(T,renderer,scene,camera)
    draw()
    const a=calls[0],b=calls[1]
    assert.equal(a.s,scene);assert.notEqual(b.s,scene)
    assert.equal(a.target.samples,phone?0:2)
    assert.equal(b.target,null)
    const u=b.s.children[0].material.uniforms
    assert.equal(u.depthPlate.value,a.target.depthTexture)
    assert.equal(u.colourPlate.value,a.target.texture)
    let disposed=0
    a.target.addEventListener('dispose',()=>disposed++)
    camera.fov=64;camera.aspect=1.6;camera.updateProjectionMatrix()
    size.set(1600,1000)
    draw()
    assert.equal(disposed,1)
    assert.equal(calls[2].target.samples,0)
    assert.ok(Math.abs(u.inverseFocal.value.y-Math.tan(32*Math.PI/180))<1e-6)
    assert.equal(u.pixel.value.y,.001)
    assert.equal(renderer.getRenderTarget(),null)
    size.set(4608,2880)
    draw()
    assert.equal(calls.length,5);assert.equal(calls[4].s,scene)
    assert.equal(u.colourPlate.value,null)
  }
})
