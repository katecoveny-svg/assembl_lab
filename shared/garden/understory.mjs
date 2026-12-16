import * as T from 'three'
import {instances,strips} from './woodland.mjs?v=wood1'
import {random} from './random.mjs'

// Kawakawa study. Curled heart-shaped blades with radiating ribs,
// occasional insect damage and colours varying along each stem.
export function kawakawa(add,sites,seed=719){
  const rand=random(seed),{PI,sin,cos}=Math
  const xyz=[],rgb=[],idx=[],branches=strips()
  const palette=[0x44682b,0x677e31,0x7d973e,0x59783d,0x829d52]
  for(let i=0;i<12;i++){
    const angle=i*2.4
    const h=.53+rand()*.56,reach=.13+rand()*.49
    const stem=t=>new T.Vector3(reach*t*cos(angle+.33*t),t*h,reach*t*sin(angle+.33*t))
    const bark=new T.Color(0x596432)
    for(const v of [[1,0,0],[0,0,1]])branches.ribbon((t,w)=>stem(t).addScaledVector(new T.Vector3(...v),w*(1-.78*t)).toArray(),12,.01,bark,0)
    for(let j=0;j<11;j++){
      const t=.31+.068*j,a=angle+j*2.4
      const p=stem(t),c=cos(a),s=sin(a)
      const len=.117+.078*rand(),width=len*(.39+.11*rand()),slope=.24+.54*rand()
      const tilt=rand()-.5
      branches.ribbon((u,w)=>[p.x+c*.055*u-w*s,p.y+.035*u,p.z+s*.055*u+w*c],2,.003,bark,0)
      const tint=new T.Color(palette[(i+j)%palette.length]).multiplyScalar(.46+.62*t)
      const base=xyz.length/3
      const eaten=rand()<.33
      for(let row=0;row<=14;row++)for(let col=0;col<=8;col++){
        const u=row/14,v=(col-4)/4
        const lateral=width*v*sin(PI*u)**.62*(1.55-1.25*u)
        const f=len*(u-.23*sin(PI*u)**.52*v*v*(1-u)**3)
        const y=p.y+.035+len*u*(slope-.68*u)+lateral*tilt+.167*Math.abs(lateral)
        xyz.push(p.x+c*(.055+f)-s*lateral,y,p.z+s*(.055+f)+c*lateral)
        const rib=col===4||row===2+Math.abs(col-4)||row===5+Math.abs(col-4)
        rgb.push(...tint.clone().multiplyScalar((rib?1.27:1)*(.68+.36*u+.19*v)).toArray())
        if(!row||!col||(eaten&&((row===7&&col===6)||(row===4&&col===2))))continue
        const k=base+row*9+col
        idx.push(k-10,k-9,k-1,k-1,k-9,k)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(idx)
  g.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.43})
  instances(add,g,mat,sites,random(seed))
  instances(add,branches.geometry(),mat,sites,random(seed))
}
