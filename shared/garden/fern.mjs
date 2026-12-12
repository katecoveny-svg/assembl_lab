import * as T from 'three'
import {random} from './random.mjs'

// Tree fern study. A shared crown of arching fronds, paired pinnae and
// separate tapered leaflets. Each placement is [x, ground, z, trunk, radius].
export function treeFerns(add,sites,seed=11){
  const rand=random(seed),xyz=[],rgb=[],indices=[]
  function blade(p,q,w,c){
    const k=xyz.length/3
    const dx=q[0]-p[0],dz=q[2]-p[2],scale=w/(Math.hypot(dx,dz)||1)
    const x=dz*scale,z=-dx*scale
    xyz.push(p[0]-x,p[1],p[2]-z,p[0]+x,p[1],p[2]+z,q[0]-x*.3,q[1]+w*.4,q[2]-z*.3,q[0]+x*.3,q[1],q[2]+z*.3)
    for(const f of [.61,.84,1,1.16])rgb.push(c.r*f,c.g*f,c.b*f)
    indices.push(k,k+1,k+2,k+1,k+3,k+2)
  }
  for(let i=0;i<19;i++){
    const a=i*2.4,dx=Math.cos(a),dz=Math.sin(a),lift=.38+i*.025
    const length=1-rand()*.22-.21*(i/19)**3
    const c=new T.Color([0x679637,0x558135,0x416e2e,0x86a648][i%4]).multiplyScalar(.53+i*.038)
    const spine=t=>[length*t*dx, lift*(1-(1-t)**3)-t*t*(.71-i*.024),length*t*dz]
    for(let j=0;j<38;j++){
      const t=j/38,p=spine(t)
      blade(p,spine(t+1/38),.006*(1-.82*t),c)
      if(j<5)continue
      for(const s of [-1,1]){
        const width=.144*Math.sin((t-.12)*3.55)**.67*(.88+.23*rand())
        const tip=u=>{
          const k=u*width
          return [p[0]+k*(dx*.36-s*dz),p[1]-k*(.11+.52*u),p[2]+k*(dz*.36+s*dx)]
        }
        blade(p,tip(1),.0017,c)
        for(let l=0;l<10;l++){
          const q=tip(l/10)
          for(const v of [-1,1]){
            const r=.017*v*(1-.056*l)
            blade(q,[q[0]+r*dx-s*.006*dz,q[1]-.002,q[2]+r*dz+s*.006*dx],.0034,c)
          }
        }
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  const leaf=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const bark=new T.MeshStandardMaterial({vertexColors:true,roughness:1})
  for(const [x,y,z,h,r] of sites){
    const stem=new T.CylinderGeometry(.112,.149,h,32,46)
    const p=stem.attributes.position,colors=[]
    for(let j=0;j<p.count;j++){
      const t=p.getY(j)/h+.5
      const k=1+.24*rand()+.16*Math.cos(22*(j%33))+.28*t**12
      p.setXYZ(j,k*p.getX(j)+.18*Math.sin(t*3.14),p.getY(j),p.getZ(j)*k)
      const color=new T.Color(0x493f30).multiplyScalar(.27+rand()**2*1.32)
      colors.push(color.r,color.g,color.b)
    }
    stem.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    stem.computeVertexNormals()
    add(stem,bark,x,y+h/2,z)
    // Remnant stalks around the crown follow a spiral.
    const skirt=new T.CylinderGeometry(.23,.155,.56,32,12,true)
    const points=skirt.attributes.position,shade=[]
    for(let j=0;j<points.count;j++){
      const t=points.getY(j)/.56+.5
      const f=1+.17*Math.sin(7*j)
      points.setXYZ(j,points.getX(j)*f,points.getY(j)+.27*t*rand(),points.getZ(j)*f)
      const v=.28+.73*rand()
      shade.push(.071*v,.062*v,.023*v)
    }
    skirt.setAttribute('color',new T.Float32BufferAttribute(shade,3))
    skirt.computeVertexNormals()
    add(skirt,bark,x,y+h-.27,z)
    const crown=add(g,leaf,x,y+h,z)
    crown.scale.setScalar(r)
    crown.rotation.y=rand()*6.28
  }
}
