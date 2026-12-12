import * as T from 'three'
import {random} from './random.mjs'
const {sin,cos,PI}=Math
const V=(x,y,z)=>new T.Vector3(x,y,z)
const radial=(a,h,r)=>V(r*cos(a),h,r*sin(a))
const C=n=>new T.Color(n)

// Each specimen is one indexed mesh. Leaves, flower racemes and branches
// share vertex colours, never camera-facing planes or cutout textures.
export function plant(kind,seed,age,month) {
  const rand=random(Math.imul(seed+137,74149))
  const xyz=[],rgb=[],index=[]
  function vertex(p,color,light=1){
    xyz.push(p.x,p.y,p.z)
    rgb.push(color.r*light,color.g*light,color.b*light)
    return xyz.length/3-1
  }
  function join(i,j,k,l){index.push(i,j,k,k,j,l)}
  function stem(base,end,r1,r2,color,sides=5){
    const axis=end.clone().sub(base).normalize()
    const u=axis.clone().cross(V(0,0,1)).normalize(),v=u.clone().cross(axis)
    const start=xyz.length/3
    for(let j=0;j<sides;j++){
      const a=2*PI*j/sides,dir=u.clone().multiplyScalar(cos(a)).addScaledVector(v,sin(a))
      const t=.7+.48*rand()
      const i=vertex(base.clone().addScaledVector(dir,r1),color,t)
      vertex(end.clone().addScaledVector(dir,r2),color,t)
      const next=j===sides-1?start:i+2
      join(i,i+1,next,next+1)
    }
  }
  function leaf(p,a,l,w,lift,color){
    const side=radial(a+PI/2,rand()*w,w)
    const mid=p.clone().add(radial(a,l*lift*.6,l*.54))
    const i=vertex(p,color,.48)
    vertex(mid.clone().sub(side),color,.83)
    vertex(mid.clone().add(side),color,1.31)
    vertex(p.clone().add(radial(a,lift*l,l)),color,1.02)
    join(i,i+1,i+2,i+3)
  }
  function sprig(p,a,length,color){
    const top=p.clone().add(radial(a,length,length*.32))
    stem(p,top,.008,.002,color,3)
    for(let j=0;j<15;j++){
      const q=p.clone().lerp(top,j/15),angle=j*2.4
      const r=.022-j*.00065
      const center=q.clone().add(radial(angle,.006,r))
      const n=vertex(center,color,.66)
      for(let m=0;m<8;m++){
        const theta=m*PI/4
        const petal=center.clone().add(radial(angle+PI/2,sin(theta)*r*.46,cos(theta)*r*.55))
        petal.add(radial(angle,.002,.009))
        vertex(petal,color,1.14)
        index.push(n,n+m+1,n+1+(m+1)%8)
      }
    }
  }
  const bloom=month===12||month<=2
  const bark=C(0x55412d),green=C(0x39593a)
  function branch(p,a,h,r,level){
    const end=p.clone().add(radial(a,h*(.45+rand()*.65),h*(.3+.68*rand())))
    const mid=p.clone().lerp(end,.47).add(radial(a+1.5,.14*h,h*(rand()-.5)*.65))
    stem(p,mid,r,r*.84,bark,8)
    stem(mid,end,r*.84,r*.64,bark,8)
    if(level>0){
      for(let j=0;j<3;j++)branch(end,a+j*2.095+rand(),h*(.57+.2*rand()),r*.55,level-1)
      return
    }
    for(let j=0;j<12;j++){
      const angle=j*2.4
      const tip=end.clone().add(radial(angle,rand()*.54-.13,.08+.43*rand()))
      stem(end,tip,.012,.003,green,3)
      for(let k=0;k<18;k++){
        const q=end.clone().lerp(tip,.28+.72*rand())
        leaf(q,rand()*6.28,.13+.14*rand(),.035+rand()*.033,rand()-.3,C(rand()<.32?0x809651:0x436945).multiplyScalar(.4+rand()))
      }
      if(bloom&&rand()<.48){
        const red=C(rand()<.5?0xe33123:0xaf1122)
        for(let k=0;k<27;k++)leaf(tip,k*2.4,.045+rand()*.105,.011,.35+rand(),red)
      }
    }
  }
  // Marlborough rock daisy. Basal rosettes, thick silver leaves, yellow discs.
  if(kind==='Marlborough rock daisy'){
    const silver=C(0x9aab98),ivory=C(0xfffbe7),gold=C(0xffba12)
    for(let k=0;k<8;k++){
      const o=radial(k*2.4,.08+rand()*.13,rand()*.28)
      stem(V(0,0,0),o,.018,.012,green)
      for(let i=0;i<14;i++){
        const angle=i*2.4, length=.105+rand()*.12
        const start=xyz.length/3
        for(let j=0;j<=6;j++){
          const t=j/6
          const q=o.clone().add(radial(angle,length*t*(1.08-t*.63),length*t))
          const edge=radial(angle+PI/2,.009,Math.sin(t**1.3*PI)*.05)
          vertex(q.clone().add(edge),silver,.45+t*.57)
          vertex(q.clone().sub(edge),silver,.36+t*.75)
          if(j)join(start+j*2-2,start+j*2-1,start+j*2,start+j*2+1)
        }
      }
      if(!bloom)continue
      for(let j=0;j<3;j++){
        const tip=o.clone().add(radial(k+j*2,.25+rand()*.21,.12))
        stem(o,tip,.003,.002,silver)
        for(let i=0;i<28;i++){
          const a=i*PI/14
          const end=tip.clone().add(radial(a,.008*rand()-.006,.038+rand()*.012))
          const cross=radial(a+PI/2,.001,.0045)
          const n=vertex(tip,ivory)
          vertex(end.clone().add(cross),ivory)
          vertex(end.clone().sub(cross),ivory)
          index.push(n,n+1,n+2)
        }
        stem(tip,tip.clone().add(V(0,.009,0)),.017,.013,gold,12)
        stem(tip.clone().add(V(0,.009,0)),tip.clone().add(V(0,.012,0)),.013,0,gold,12)
      }
    }
  }else
  if(kind==='Pōhutukawa'){
    for(let i=0;i<4;i++)branch(V(0,0,0),i*1.57,1.6+rand()*.64,.129,3)
  }else if(kind==='Hebe'){
    for(let i=0;i<58;i++){
      const angle=i*2.4,reach=rand()*.48
      const end=radial(angle,.4+rand()*.36-reach*.37,reach)
      stem(V(0,0,0),end,.008,.004,green,3)
      for(let j=0;j<18;j++)leaf(end.clone().multiplyScalar(.24+j*.043),angle+j*1.58,.07+rand()*.05,.019,.62,C(rand()<.3?0x899c42:0x466334))
      if(bloom&&rand()<.78)sprig(end,angle,.09+rand()*.09,C(seed%4?0xfff6ed:0xc883b6))
    }
  }else{
    const ti=kind==='Tī kōuka',carex=kind==='Carex testacea'
    const height=ti?1.05+rand()*1.38:0
    if(ti)stem(V(0,0,0),V(.16,height,0),.11,.062,bark,14)
    const axis=rand()*PI
    for(let i=0;i<(ti?3:1);i++){
      const origin=ti?radial(i*2.094,height+.48+rand()*.43,.46):V(0,0,0)
      if(ti)stem(V(.16,height,0),origin,.06,.036,bark,10)
      const count=carex?150:ti?96:57
      for(let j=0;j<count;j++){
        const u=j/count,a=ti||carex?j*2.4:axis+j%2*PI+rand()*.4+floorFan(j)
        const length=(carex?.63:ti?1.12:1.43)*(.68+rand()*.46)
        const color=C(carex?(rand()<.5?0xd79745:0x90813d):ti?0x789236:rand()<.5?0x455b31:0x838833).multiplyScalar(.63+rand()*.65)
        const lateral=radial(a+PI/2,0,1)
        for(let k=0;k<=9;k++){
          const t=k/9,curve=t*(.2+.96*u)+t*t*u*(ti?1.18:carex?.88:.65)
          const center=origin.clone().add(radial(a,length*t*cos(curve),length*t*sin(curve)))
          const width=(carex?.006:ti?.021:.045)*(1-t**3)
          const n=vertex(center.clone().addScaledVector(lateral,-width),color,.26+.84*t)
          vertex(center.clone().addScaledVector(lateral,width),color,.45+t)
          if(k)join(n-2,n-1,n,n+1)
        }
      }
    }
    if(!ti&&!carex&&bloom){
      for(let k=0;k<2;k++){
        const top=radial(axis+k*PI,1.52+rand()*.55,.32)
        stem(V(0,0,0),top,.014,.006,C(0x793a21))
        for(let j=0;j<6;j++){
          const base=top.clone().multiplyScalar(.61+j*.065),a=j*2.4
          const tip=base.clone().add(radial(a,.12,.17))
          stem(base,tip,.008,.004,C(0x883219))
          sprig(tip,a,.15,C(0xf74112))
        }
      }
    }
  }
  function floorFan(j){return Math.floor(j/15)*.82}
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(index)
  g.computeVertexNormals()
  const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.79}))
  m.scale.setScalar((.78+rand()*.37)*(.38+.62*Math.sqrt(age/7)))
  m.castShadow=m.receiveShadow=true
  return m
}
