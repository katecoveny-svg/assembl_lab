import test from 'node:test'
import assert from 'node:assert/strict'
import {shellData} from './pilot.mjs'
test('Both helm seats have closed shells and pads with consistent winding',()=>{
  for(const z of [-.8,.8])for(const pad of [true,false]){
    const {pos,uv,indices}=shellData(z,pad)
    assert.equal(uv.length*3,pos.length*2)
    assert.ok([...uv,...pos].every(Number.isFinite))
    assert.ok(pos.every((v,i)=>i%3!==2||Math.abs(v-z)<.39))
    const edges=new Set()
    for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
      const a=indices[i+j],b=indices[i+(j+1)%3]
      assert.ok(a!==b&&a>=0&&a<pos.length/3)
      if(!edges.delete(b+','+a))edges.add(a+','+b)
    }
    assert.equal(edges.size,0)
  }
})
