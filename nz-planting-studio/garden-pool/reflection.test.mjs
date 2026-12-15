import test from 'node:test'
import assert from 'node:assert/strict'

const T=await import('three').catch(e=>{if(e.code!=='ERR_MODULE_NOT_FOUND')throw e})
test('Offscreen reduction retains the full mesh, UVs, real materials and index on return or error',{skip:!T},async()=>{
  const {reflectionViews,reflectionMesh}=await import('./src/reflection.mjs')
  const g=new T.PlaneGeometry(2,2,84,84)
  const top=g.index,proxy=reflectionMesh(g,.08)
  assert.notEqual(proxy,g)
  assert.ok(proxy.index.count<g.index.count*.45)
  assert.equal(proxy.attributes.position,g.attributes.position)
  assert.equal(proxy.attributes.uv,g.attributes.uv)
  assert.equal(reflectionMesh(new T.BufferGeometry(),.12).index,null)
  assert.equal(reflectionMesh(g,NaN),g)
  const root=new T.Group()
  const solid=new T.Mesh(g,new T.MeshStandardMaterial())
  const clear=new T.Mesh(g,new T.MeshStandardMaterial({transparent:true}))
  const grass=new T.Mesh(g,solid.material)
  grass.userData.lowGrass=true
  const hidden=grass.clone();hidden.visible=false
  root.add(solid,clear,grass,hidden)
  const mirror={onBeforeRender(broken){
    assert.notEqual(solid.geometry,g)
    assert.equal(clear.geometry,g)
    assert.equal(grass.visible,false)
    if(broken)throw Error('Simulated render interruption')
    return 42
  }}
  reflectionViews(root)(mirror)
  for(const broken of [false,true,false]){
    if(broken)assert.throws(()=>mirror.onBeforeRender(true),/interruption/)
    else assert.equal(mirror.onBeforeRender(false),42)
    assert.equal(solid.geometry,g);assert.equal(g.index,top)
    assert.equal(grass.visible,true);assert.equal(hidden.visible,false)
  }
  g.dispose()
})
