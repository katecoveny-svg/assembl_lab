import {test} from 'node:test'
import assert from 'node:assert/strict'
import {exterior} from './framing.mjs'
import {initial,station} from './model.mjs'
import {sizes} from './sizing.mjs'
const T=await import('three').catch(e=>{if(e.code!=='ERR_MODULE_NOT_FOUND')throw e})
test('Bow, stern, hardtop and waterline remain in the opening frame',{skip:!T},()=>{
  for(const spec of [{},...sizes])for(const style of ['Sport cruiser','Flybridge']){
    const s={...initial(),...spec,style}
    for(const aspect of [.38,.462,.68,.99,1,1.3,1.6,1.78,2.2,2.7]){
      const [eye,at,fov]=exterior(s,aspect)
      assert.ok(fov<125)
      const camera=new T.PerspectiveCamera(fov,aspect,.035,820),target=new T.Vector3(...at)
      for(let j=0;j<=10;j++){
        camera.position.set(...eye).sub(target).applyAxisAngle(camera.up,j*.024).add(target)
        camera.lookAt(target);camera.updateMatrixWorld()
        assert.ok(camera.position.distanceTo(target)<42)
        const inside=(x,y,z)=>{
          const p=new T.Vector3(x,y,z).project(camera)
          assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<.94&&p.z>=-1&&p.z<=1)
        }
        for(const sign of [-1,1])for(let i=0;i<=50;i++){
          const {x,y,z}=station(s,i/50)
          inside(x,y+.89,sign*z)
          inside(x,0,sign*z)
        }
        if(style==='Flybridge')inside(-5.47,5.97,-1.48)
      }
    }
  }
})
