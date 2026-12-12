import * as T from 'three'
import {random} from './random.mjs'
import {strips,foliageMaterial,instances} from './woodland.mjs'

// Mamaku study. Crown sites are [x, ground, z, trunk height, frond radius].
// Every pinna grows from its local tangent, including the drooping outer
// portion. The paired rows alternate and twist away from the rachis.
export function treeFerns(add,sites,seed=11){
  const rand=random(seed),fronds=strips(),ribs=strips(),crowns=[]
  const {sin,cos,PI}=Math
  for(let i=0;i<23;i++){
    const a=i*2.39996+rand()*.2,age=i/22
    const length=.79+.22*rand()-.37*age**6
    const rise=.29+.47*age+.09*rand()
    const fall=.98-.8*age+.09*rand()
    const lean=(rand()-.5)*.59
    const colour=new T.Color([0x97a65e,0xb0be68,0x688547,0x82a65b][i%4])
    colour.multiplyScalar(.64+age*.62)
    function curve(t){
      const r=length*(1.35*t-.35*t*t)
      const heading=a+lean*t
      return new T.Vector3(r*cos(heading),rise*(1-(1-t)**3)-fall*t**2.45,r*sin(heading))
    }
    const axis=new T.Vector3(-sin(a),0,cos(a))
    const rachis=new T.Color(age<.27?0x514435:0x829043)
    for(const dir of [axis,new T.Vector3(0,1,0)]){
      ribs.ribbon((t,w)=>curve(t).addScaledVector(dir,w*(1-.92*t)).toArray(),36,.009,rachis,0)
    }
    const count=31+Math.floor(rand()*6)
    for(let j=0;j<count;j++)for(const sign of [-1,1]){
      const u=(j+(sign===1?.49:.1)+rand()*.24)/count
      const t=.115+.875*u
      const origin=curve(t)
      const along=curve(t+.001).sub(origin).normalize()
      const across=new T.Vector3(-sin(a+lean*t),0,cos(a+lean*t)).multiplyScalar(sign)
      const extent=(.136+.037*rand())*Math.sin((.054+.944*u)*PI)**.69*(1.17-.37*t)
      const pitch=.16+.48*t+rand()*.24
      const roll=.13+.52*rand()
      const offset=(rand()-.5)*.21
      const c=colour.clone().multiplyScalar(.77+.46*rand())
      fronds.ribbon((v,w)=>{
        const p=origin.clone().addScaledVector(across,extent*(v-.12*v*v)-w*pitch)
        p.addScaledVector(along,extent*v*(pitch+.18*v)+w)
        p.y+=extent*v*(offset-roll*v)+w*(.18+.43*v)
        return p.toArray()
      },6,extent*.225,c,j%2)
    }
  }
  for(const [x,y,z,h,r] of sites)crowns.push([x,y+h,z,r,r])
  const frond=fronds.geometry(),rib=ribs.geometry()
  const leafMat=foliageMaterial(true)
  const stemMat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  // Match crown transforms for stalks and leaves.
  instances(add,frond,leafMat,crowns,random(seed+3))
  instances(add,rib,stemMat,crowns,random(seed+3))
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
