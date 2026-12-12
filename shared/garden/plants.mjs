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
  const xyz=[],rgb=[],index=[],woody=[]
  function vertex(p,color,light=1){
    woody.push(0)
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
  // Curve along a tapered centreline. Adjacent rings share vertices and
  // their local frame is transported along the arc to avoid twisted elbows.
  function limb(points,base,tip,col,flared=false){
    const path=new T.CatmullRomCurve3(points)
    const steps=base>.06?26:base>.022?12:6
    const sides=base>.06?28:base>.022?13:7
    const frame=path.computeFrenetFrames(steps,false)
    const phase=rand()*PI*2
    for(let k=0;k<=steps;k++){
      const t=k/steps,p=path.getPointAt(t)
      const R=base*(1-t)+tip*t+(flared?base*.81*Math.exp(-t*9):0)
      const start=xyz.length/3
      for(let j=0;j<sides;j++){
        const a=j*2*PI/sides,furrow=sin(a*7+phase+t*5)*.08+sin(a*3-3*t)*.07
        const r=R*(1+furrow+.018*sin(31*t+a*2))
        const pos=p.clone().addScaledVector(frame.normals[k],cos(a)*r).addScaledVector(frame.binormals[k],sin(a)*r)
        const i=vertex(pos,col,.81+furrow+.18*rand())
        woody[i]=1
        if(k){
          const next=start+(j+1)%sides
          join(i-sides,next-sides,i,next)
        }
      }
    }
  }
  // A cupped leaf with a raised midrib. Tip and stem end in single points.
  function leaf(p,a,l,w,lift,color){
    const tilt=(rand()-.5)*.85
    const side=radial(a+PI/2,tilt,1)
    let prev=vertex(p,color,.47)
    for(let j=1;j<=3;j++){
      const t=j*.25
      const q=p.clone().add(radial(a,l*t*(lift+.49*(1-t)),t*l))
      const width=w*sin(PI*t)**.65
      const edge=vertex(q.clone().addScaledVector(side,-width),color,.6+.35*t)
      vertex(q.clone().add(V(0,width*.26,0)),color,.99+.28*t)
      vertex(q.clone().addScaledVector(side,width),color,.66+.46*t)
      if(j===1)index.push(prev,edge,edge+1,prev,edge+1,edge+2)
      else for(let b=0;b<2;b++)join(prev+b,edge+b,prev+b+1,edge+b+1)
      prev=edge
    }
    const tip=vertex(p.clone().add(radial(a,lift*l,l)),color,1.1)
    index.push(prev,tip,prev+1,prev+1,tip,prev+2)
  }
  function sprig(p,a,length,color){
    const top=p.clone().add(radial(a,length,length*.42))
    stem(p,top,.0028,.0008,green,6)
    for(let j=0;j<20;j++){
      const q=p.clone().lerp(top,j/20),angle=j*2.4
      const r=.0115-j*.00028
      const dir=radial(angle,.6,1),side=radial(angle+PI/2,0,1)
      const centre=q.clone().addScaledVector(dir,r)
      const aperture=vertex(centre,color,.56)
      const base=vertex(q,color,.65)
      for(let m=0;m<12;m++){
        const theta=m*PI/6
        const reach=r*(m%3===0?.34:.79)
        const petal=centre.clone().addScaledVector(side,cos(theta)*reach)
        petal.y+=sin(theta)*reach
        petal.addScaledVector(dir,reach*.46)
        const edge=vertex(petal,color,1.17)
        const next=aperture+2+(m+1)%12
        index.push(aperture,edge,next,base,next,edge)
      }
    }
  }
  const bloom=month===12||month<=2
  const bark=C(kind==='Kōhūhū'?0xb5af98:0x827f73),green=C(0x365132)
  function crown(origin,a,span,pohutukawa){
    const out=origin.clone().add(radial(a,.28+rand()*.64,span))
    const elbow=origin.clone().lerp(out,.43).add(radial(a+PI/2,-.09,.13))
    limb([origin,elbow,out],.043,.012,bark)
    for(let j=0;j<21;j++){
      const angle=j*2.4
      const tip=out.clone().add(radial(angle,rand()*.94-.44,.13+.5*rand()))
      stem(out,tip,.009,.0025,green)
      for(let k=0;k<18;k++){
        const q=out.clone().lerp(tip,.24+.76*rand())
        const blade=C(rand()<.24?0x89aa41:0x346332).multiplyScalar(.42+.85*rand()+.22*q.y)
        leaf(q,angle+k*2.4,.102+.117*rand(),.036+rand()*.025,rand()-.42,blade)
      }
      if(pohutukawa&&bloom&&rand()<.32){
        const red=C(rand()<.5?0xe33123:0xb21531)
        for(let k=0;k<25;k++){
          const v=tip.clone().add(radial(k*2.4,.018+.063*rand(),.02+.055*rand()))
          stem(tip,v,.0018,.0008,red,3)
        }
      }
    }
  }
  function tree(spreading){
    const fork=V(.07,1.21+rand()*.32,0)
    limb([V(0,-.09,0),V(-.055,.29,.04),V(.01,.75,.02),fork],.141,.094,bark,true)
    for(let i=0;i<6;i++){
      const a=i*2.4,run=(spreading?1.52:.88)*(.56+.52*rand())
      const high=.3+rand()*.87
      const finish=fork.clone().add(radial(a,high,run))
      limb([fork.clone().add(V(0,-.06,0)),fork.clone().add(radial(a+.28,.2,run*.14)),
        fork.clone().add(radial(a-.13,high*.64,run*.69)),finish],.078,.035,bark)
      for(let k=-1;k<2;k++)crown(finish,a+k*1.45,.28+rand()*.53,spreading)
    }
  }
  function vine(){
    for(let j=0;j<15;j++){
      const a=j*2.4,end=radial(a,.57+.68*rand(),.35+.37*rand())
      const mid=end.clone().multiplyScalar(.56).add(V(0,.12,0))
      limb([V(0,0,0),mid,end],.013,.003,bark)
      if(j%3===1){
        const tail=end.clone().add(radial(a,-.39-rand()*.54,.22))
        tail.z+=.26
        stem(end,tail,.006,.002,green,5)
        for(let b=0;b<37;b++){
          const q=end.clone().lerp(tail,b/37)
          leaf(q,b*2.4,.15,.048,.22,C(0x226530))
          if(bloom)for(let k=0;k<3;k++)leaf(q,b*2.4+k*.48,.088,.043,.4+rand(),C(k===1?0xf41a85:0xba005c))
        }
      }
      for(let k=0;k<12;k++){
        const u=k/12,q=mid.clone().lerp(end,u)
        const tip=q.clone().add(radial(k*2.4,.19*rand()-.065,.28*rand()))
        stem(q,tip,.003,.001,green,3)
        for(let b=0;b<5;b++)leaf(q.clone().lerp(tip,b*.24),b*2.4,.10,.043,.27,C(0x38713b))
        if(bloom||month===3||month===11){
          const pink=C([0xe31073,0xdb0060,0xfc389a,0xba0965][Math.floor(rand()*4)])
          for(let b=0;b<3;b++)leaf(tip,k+b*2.094,.053,.033,.5+rand(),pink)
        }
      }
    }
  }
  function spire(){
    const h=3.2+rand()*.9
    stem(V(0,0,0),V(0,h,0),.063,.001,bark,12)
    for(let j=0;j<710;j++){
      const u=.055+.93*rand(),a=j*2.3999
      const p=V(0,u*h,0),radius=(.16+rand()*.083)*sin(PI*u)**.4*(1.2-u*.64)
      const end=p.clone().add(radial(a,.14+rand()*.17,radius))
      const c=C(0x1f4b2f).multiplyScalar(.49+rand()*1.25)
      for(let b=0;b<5;b++){
        const start=p.clone().lerp(end,b*.18)
        leaf(start,a+.53*sin(b*3),radius*.43,.047,1.4,c)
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
          const length=.038+rand()*.012,arch=.008*rand()-.006
          const edge=radial(a+PI/2,0,1)
          // A narrow ray floret, bent along the centre and rounded at its tip.
          const start=xyz.length/3
          for(let k=0;k<5;k++){
            const t=[.26,.58,.85,.969,1][k]
            const centre=tip.clone().add(radial(a,t*arch+.004*sin(PI*t),t*length))
            const radius=[.0017,.0037,.0047,.0035,.0009][k]
            vertex(centre.clone().addScaledVector(edge,radius),ivory,1.09+.52*t)
            vertex(centre.clone().addScaledVector(edge,-radius),ivory,.94+.54*t)
            const n=start+2*k
            if(k)join(n-2,n-1,n,n+1)
          }
        }
        stem(tip,tip.clone().add(V(0,.009,0)),.017,.013,gold,12)
        stem(tip.clone().add(V(0,.009,0)),tip.clone().add(V(0,.012,0)),.013,0,gold,12)
      }
    }
  }else if(kind==='Pōhutukawa'||kind==='Kōhūhū'){
    tree(kind==='Pōhutukawa')
  }else if(kind==='Bougainvillea'){
    vine()
  }else if(kind==='Italian cypress'){
    spire()
  }else if(kind==='Hebe'){
    for(let i=0;i<35;i++){
      const angle=i*2.4,reach=rand()*.48
      const end=radial(angle,.4+rand()*.36-reach*.37,reach)
      stem(V(0,0,0),end,.008,.004,green,3)
      for(let j=0;j<14;j++)leaf(end.clone().multiplyScalar(.24+j*.054),angle+j*1.58,.07+rand()*.05,.019,.62,C(rand()<.3?0x899c42:0x466334))
      if(bloom&&rand()<.78)sprig(end,angle,.09+rand()*.09,C(seed%4?0xfff6ed:0xc883b6))
    }
  }else{
    const ti=kind==='Tī kōuka',carex=kind==='Carex testacea'
    const height=ti?1.05+rand()*1.38:0
    if(ti)limb([V(0,0,0),V(.02,height*.5,-.05),V(.16,height,0)],.11,.062,bark,true)
    const axis=rand()*PI
    for(let i=0;i<(ti?3:1);i++){
      const origin=ti?radial(i*2.094,height+.48+rand()*.43,.46):V(0,0,0)
      if(ti)limb([V(.16,height,0),V(origin.x*.54,height+.26,origin.z*.56),origin],.06,.036,bark)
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
  g.setAttribute('wood',new T.Float32BufferAttribute(woody,1))
  g.setIndex(index)
  g.computeVertexNormals()
  const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.79}))
  m.material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float wood; varying vec3 localPoint; varying float isBark;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalPoint=position;isBark=wood;')
    shader.fragmentShader=`
      varying vec3 localPoint;
      varying float isBark;
      float hashB(vec2 p){
        vec3 a=fract(p.xyx*vec3(.103,.113,.137));
        a+=dot(a,a.zxy+19.19);
        return fract((a.x+a.y)*a.z);
      }
      float grainB(vec2 p){
        vec2 f=fract(p),i=floor(p); f=f*f*(3.-2.*f);
        return mix(mix(hashB(i),hashB(i+vec2(1,0)),f.x),mix(hashB(i+vec2(0,1)),hashB(i+1.),f.x),f.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=localPoint;
      if(isBark>.5){
        vec2 uv=vec2(p.x+.66*p.z,p.y+.27*p.z);
        float blotch=grainB(uv*9.)*.52+grainB(uv*27.)*.31+grainB(uv*97.)*.17;
        float grain=grainB(uv*vec2(220.,53.)+blotch*3.);
        float fleck=grainB(uv*510.);
        diffuseColor.rgb*=.53+blotch*.69+grain*.32+fleck*.24;
        diffuseColor.rgb*=1.-.49*smoothstep(.67,.78,blotch+.08*grain);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.51,.54,.405),.53*smoothstep(.66,.77,1.-blotch));
      }else{
        diffuseColor.rgb*=.75+.27*clamp(p.y,0.,1.)+.14*grainB(p.xz*31.);
      }
    `)
  }
  m.scale.setScalar((.78+rand()*.37)*(.38+.62*Math.sqrt(age/7)))
  m.castShadow=m.receiveShadow=true
  return m
}
