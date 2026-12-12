import * as T from 'three'
import {random} from '../../../shared/garden/random.mjs'
export function terrain(s,{box,add,finish}){
  const rand=random(151)
  const sand=finish('#e7d7b7'), grey=finish('#797a72'),dark=finish('#535951')
  // Split-faced basalt boundary with a cap and staggered courses.
  for(let j=0;j<8;j++)for(let i=0;i<33;i++){
    box(-7.5+rand()*.045,.13+j*.26,-10+(i+j%2*.5)*.62,.42,.253,.613,rand()<.5?grey:dark)
  }
  box(-7.5,2.1,0,.52,.09,20,grey)
  const half=s.length/2,depth=s.width/2
  const paverCount=Math.ceil(s.length/.92)
  for(let i=0;i<paverCount;i++){
    const w=s.length/paverCount,gap=5-s.deck+s.z-depth-.18
    if(gap>.04)box(s.x-half+(i+.5)*w,.023,-5+s.deck+gap/2,w-.007,.056,gap,sand)
  }
  for(let i=0;i<26;i++){
    const x=(i%2?1:-1)*(4.15+rand()*2.6),z=rand()*10-4
    if(Math.abs(x-s.x)<half+.3&&Math.abs(z-s.z)<depth+.4)continue
    const g=new T.IcosahedronGeometry(.42,5),p=g.attributes.position
    for(let k=0;k<p.count;k++){
      const u=p.getX(k),v=p.getY(k),w=p.getZ(k)
      const f=1+.12*Math.sin(14*u+6*v)*Math.cos(10*w)+.034*Math.sin(47*w+8*v)
      p.setXYZ(k,u*f,v*f,w*f)
    }
    g.computeVertexNormals()
    const rock=add(g,rand()<.5?grey:dark,x,.02,z)
    rock.scale.set(.7+rand(),.48+rand()*.36,.7+rand())
  }
}
