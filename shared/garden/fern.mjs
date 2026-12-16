import * as T from 'three'
import {random} from './random.mjs'
import {strips,foliageMaterial,instances} from './woodland.mjs?v=grove6'

// Mamaku study. Crown sites are [x, ground, z, trunk height, frond radius].
// Every pinna grows from its local tangent, including the drooping outer
// portion. The paired rows alternate and twist away from the rachis.
export function treeFerns(add,sites,seed=11){
  const rand=random(seed)
  const leafMat=foliageMaterial(true)
  const stemMat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  // A split between spreading canopy, younger crowns and low foliage
  // keeps the near crowns distinct without allocating a mesh per frond.
  const groups=[[],[],[]]
  for(const [x,y,z,h,r] of sites){
    const group=h<1?2:h>4.15?0:1
    groups[group].push([x,y+h,z,r,r*(.81+rand()*.27)])
  }
  groups.forEach((crowns,i)=>{
    if(crowns.length)crown(add,crowns,i,seed+113*i,leafMat,stemMat)
  })
  trunks(add,sites,rand,stemMat)
}

function crown(add,crowns,form,seed,leafMat,stemMat){
  const rand=random(seed),fronds=strips(),ribs=strips()
  const {sin,cos,PI}=Math
  const n=[24,19,14][form]
  for(let i=0;i<n;i++){
    const a=i*2.39996+rand()*.2,age=i/(n-1)
    const length=.83+.24*rand()-.39*age**6-.19*(1-age)**5
    const rise=.19+.53*age+.124*rand()
    const fall=(form===2?.37:1.01)-age*(form===2?.25:.81)+.18*rand()
    const lean=(rand()-.5)*.81
    const colour=new T.Color([0xbabe79,0xbdcf7f,0x809464,0x86a671][i%4])
    colour.multiplyScalar(.54+age*.86)
    function curve(t){
      const r=length*(1.35*t-.35*t*t)
      const heading=a+lean*t
      return new T.Vector3(r*cos(heading),rise*(1-(1-t)**3)-fall*t**2.45,r*sin(heading))
    }
    const axis=new T.Vector3(-sin(a),0,cos(a))
    const rachis=new T.Color(age<.27?0x514435:0x829043)
    for(const dir of [axis,new T.Vector3(0,1,0)]){
      ribs.ribbon((t,w)=>curve(t).addScaledVector(dir,w*(1-.92*t)).toArray(),22,.009,rachis,0)
    }
    const count=(form===2?18:32)+Math.floor(rand()*6)
    for(let j=0;j<count;j++)for(const sign of [-1,1]){
      const u=(j+(sign===1?.49:.1)+rand()*.24)/count
      const t=.115+.875*u
      const origin=curve(t)
      const along=curve(t+.001).sub(origin).normalize()
      const across=new T.Vector3(-sin(a+lean*t),0,cos(a+lean*t)).multiplyScalar(sign)
      const extent=(.136+.037*rand())*Math.sin((.054+.944*u)*PI)**.69*(1.17-.37*t)
      const pitch=.16+.48*t+rand()*.24
      const roll=.1+.33*rand()+.25*(1-age)
      const offset=(rand()-.5)*.21
      const c=colour.clone().multiplyScalar(.77+.46*rand())
      fronds.ribbon((v,w)=>{
        const p=origin.clone().addScaledVector(across,extent*(v-.12*v*v)-w*pitch)
        p.addScaledVector(along,extent*v*(pitch+.18*v)+w)
        p.y+=extent*v*(offset-roll*v)+w*(.18+.43*v)
        return p.toArray()
      },form===2?2:3,extent*(form===2?.29:.205),c,j%2)
    }
  }
  if(form!==2){
    // A small number of unrolling tips rise above the youngest fronds.
    for(let j=0;j<3;j++){
      const a=j*2.4,up=.48+.28*rand()
      const curl=t=>{
        const turn=Math.max(0,t-.62)*21
        const r=.058*(1-turn/10)
        const offset=.13*Math.min(t,.62)+.058-r*cos(turn)
        return new T.Vector3(offset*cos(a),up*Math.min(t/.62,1)+r*sin(turn),offset*sin(a))
      }
      for(const v of [new T.Vector3(-sin(a),0,cos(a)),new T.Vector3(cos(a),0,sin(a))]){
        ribs.ribbon((t,w)=>curl(t).addScaledVector(v,w*(1-.66*t)).toArray(),58,.012,new T.Color(0xb6b863),0)
      }
    }
  }
  instances(add,fronds.geometry(),leafMat,crowns,random(seed+3))
  instances(add,ribs.geometry(),stemMat,crowns,random(seed+3))
}

function trunks(add,sites,rand,stemMat){
  const {sin,cos,PI}=Math
  const bark=new T.MeshStandardMaterial({vertexColors:true,roughness:1})
  const fibres=strips()
  for(const [x,y,z,h,r] of sites){
    if(h<1){
      add(new T.CylinderGeometry(.045,.071,h,12),new T.MeshLambertMaterial({color:0x352d21}),x,y+h*.5,z)
      continue
    }
    const stem=new T.CylinderGeometry(.128,.19,h,56,64)
    const p=stem.attributes.position,colors=[]
    const bow=.09+.11*rand()
    for(let j=0;j<p.count;j++){
      const t=p.getY(j)/h+.5
      const a=Math.atan2(p.getZ(j),p.getX(j))
      const furrow=.083*cos(17*a+2*t)+.067*cos(9*a+5*t)
      const f=1+furrow+.093*rand()+.42*t**12+.31*(1-t)**9
      p.setXYZ(j,f*p.getX(j)+bow*sin(t*PI),p.getY(j),p.getZ(j)*f)
      const tone=new T.Color(0x473827).multiplyScalar((.75+furrow*2+rand()*.37)*(.35+.68*sin(t*PI)))
      colors.push(tone.r,tone.g,tone.b)
    }
    stem.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    stem.computeVertexNormals()
    add(stem,bark,x,y+h/2,z)
    // Spent fronds hang from short, bowed petioles beneath the crown.
    for(let j=0;j<19;j++){
      const a=j*2.4,len=.45+.88*rand(),reach=.18+.44*rand()
      const umber=new T.Color([0x645037,0x725d44,0x433e28][j%3])
      const point=(t,w)=>{
        const d=.086+reach*(1-(1-t)**5)-.16*t*t
        return [x+d*cos(a)-w*sin(a),y+h-len*t**1.67,z+d*sin(a)+w*cos(a)]
      }
      fibres.ribbon((t,w)=>point(t,w*(1-.9*t)),16,.019,umber,0)
      for(let k=0;k<25;k++){
        const t=.22+.74*rand(),length=(.083+.15*rand())*(1.23-t)
        const side=k%2?1:-1
        fibres.ribbon((u,w)=>{
          const v=point(t,(side*length*u+w*(1-u))*(1-.34*u))
          v[1]-=length*u*(.37+u)
          return v
        },4,.014,umber,0)
      }
    }
    // Fibrous skirt and persistent stipe bases, darkest near the crown.
    for(let i=0;i<680;i++){
      const a=i*2.4,t=1-rand()**1.65
      const len=.08+rand()*.27
      const tone=new T.Color(i%5?0x433427:0x795936).multiplyScalar(.44+rand()*.72)
      fibres.ribbon((v,w)=>{
        const radial=.13+.06*(1-t)+.11*t**7+.04*sin(PI*v)+.03*rand()
        const yy=t-v*len/h
        return [x+bow*sin(yy*PI)+cos(a)*radial-sin(a)*w*(1-v),y+yy*h,z+sin(a)*radial+cos(a)*w*(1-v)]
      },3,.017,tone,0)
    }
  }
  add(fibres.geometry(),stemMat)
}
