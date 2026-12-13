import * as T from 'three'
import {random} from './random.mjs'

// Procedural cutouts in linear colour. Each bent strip carries a single
// secondary frond or a terminal twig, never a silhouette of a whole plant.
// Two variants share the texture. Keep blank borders for mip filtering.
function foliageMap(fern){
  const width=256,height=1024,data=new Uint8Array(width*2*height*4)
  const rand=random(fern?518:327)
  function mark(x,y,r,g,b){
    const i=4*(x+y*width*2)
    data[i]=Math.min(r,255)
    data[i+1]=Math.min(g,255)
    data[i+2]=Math.min(b,255)
    data[i+3]=255
  }
  function leaf(x,y,dx,dy,r,shade,curve,wood=false){
    const length=Math.hypot(dx,dy),pad=r+Math.abs(curve)+2
    const ax=dx/length,ay=dy/length
    const x0=Math.max(0,Math.floor(Math.min(x,x+dx)-pad))
    const x1=Math.min(2*width,Math.ceil(Math.max(x,x+dx)+pad))
    const y0=Math.max(0,Math.floor(Math.min(y,y+dy)-pad))
    const y1=Math.min(height,Math.ceil(Math.max(y,y+dy)+pad))
    for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
      const t=((i-x)*ax+(j-y)*ay)/length
      if(t<0||t>1)continue
      const lateral=(j-y)*ax-(i-x)*ay-curve*4*t*(1-t)
      const u=Math.abs(lateral)
      if(wood){
        if(u<r*(1-.76*t))mark(i,j,68,55,19)
        continue
      }
      const scallop=fern?.94+.06*Math.sin(t*37+lateral*.08):1
      const span=r*(Math.sin(t*Math.PI)**(fern?.58:.76))*scallop*(fern?1.1-.35*t:.85+.32*t)
      if(u>span)continue
      const vein=u<1.24*(1-t)+.34
      const edge=u>span-1.2
      const veins=Math.max(0,Math.cos(54*t-u*.43))**8
      const light=shade*(.61+.35*t+.12*rand()+.14*lateral/r+.095*veins+(edge?.13:0))
      if(vein)mark(i,j,145*light,180*light,60*light)
      else mark(i,j,light*(fern?86:73),light*151,light*(fern?31:47))
    }
  }
  for(const offset of [128,384]){
    const n=fern?32:7
    for(let j=0;j<n;j++)for(const side of [-1,1]){
      const t=(j+rand()*.36+(side>0?.32:0))/n
      const length=(fern?106:78)*Math.sin((.09+.895*t)*Math.PI)**.67*(.85+.15*rand())
      const rise=fern?24+32*t+15*rand():112+91*rand()
      const y=(fern?41:46)+t*(fern?890:750)
      leaf(offset,y,side*length,rise,(fern?15:37)*(.77+rand()*.24)*(1-.33*t),.71+.49*rand(),side*(fern?-5:-18)*rand())
    }
    leaf(offset,fern?854:765,5,fern?148:226,fern?11:39,1.07,4)
    leaf(offset,5,0,fern?930:887,fern?5:8,1,0,true)
  }
  const map=new T.DataTexture(data,2*width,height)
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

const maps=new Map()
export function foliageMaterial(fern){
  if(!maps.has(fern))maps.set(fern,foliageMap(fern))
  const mat=new T.MeshStandardMaterial({
    map:maps.get(fern),alphaTest:.37,side:T.DoubleSide,vertexColors:true,
    roughness:fern?.68:.49,metalness:0,alphaToCoverage:true
  })
  // Backlit edges retain their green transmission in shade.
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge = 1. - abs(dot(normal,normalize(vViewPosition)));
      outgoingLight += diffuseColor.rgb * ( .036 + .071*edge ) * clamp(length(irradiance),0.,1.);
      #include <opaque_fragment>
    `)
  }
  return mat
}

export function strips(){
  const xyz=[],rgb=[],uv=[],idx=[]
  function ribbon(point,n,width,colour,variant){
    const base=xyz.length/3
    for(let i=0;i<=n;i++){
      const t=i/n
      for(const side of [-1,1]){
        const p=point(t,side*width)
        xyz.push(...p)
        const intensity=.48+.52*Math.sqrt(t)
        rgb.push(colour.r*intensity,colour.g*intensity,colour.b*intensity)
        uv.push(variant*.5+.25+side*.249,t)
      }
      const a=base+i*2
      if(i)idx.push(a-2,a-1,a,a,a-1,a+1)
    }
  }
  function geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }
  return {ribbon,geometry}
}

export function instances(add,g,mat,placements,rand){
  const anchor=add(g,mat)
  const mesh=new T.InstancedMesh(g,mat,placements.length)
  const obj=new T.Object3D()
  placements.forEach(([x,y,z,w,h],i)=>{
    obj.position.set(x,y,z)
    obj.scale.set(w,h,w)
    obj.rotation.y=rand()*6.283
    obj.updateMatrix()
    mesh.setMatrixAt(i,obj.matrix)
    mesh.setColorAt(i,new T.Color().setScalar(.63+.56*rand()))
  })
  mesh.castShadow=mesh.receiveShadow=true
  anchor.parent.add(mesh)
  anchor.removeFromParent()
  return mesh
}

// Layer small-leaved kōhūhū-like sprays around irregular groups of branch
// tips. Break up tall placements into several crowns, keeping leaves small.
// Pass {framework} to draw the exposed limbs with another builder.
export function woodland(add,sites,seed=208,{framework:frame=framework}={}){
  const rand=random(seed),sprays=strips(),placements=[],limbs=[]
  for(let i=0;i<35;i++){
    const angle=i*2.4,up=rand()*1.56-.69
    const radius=Math.sqrt(1-up*up)*(.58+.31*rand())
    const x=radius*Math.cos(angle),z=radius*Math.sin(angle),y=.84+up*.82
    const tint=new T.Color([0x59795a,0x7a885c,0x9ca060,0x59766a,0x7d9469][i%5])
    for(let j=0;j<14;j++){
      const a=angle+(rand()-.5)*4.9
      const cos=Math.cos(a),sin=Math.sin(a)
      const length=.22+.26*rand(),rise=.34*(rand()-.15)+up*.12
      const px=x+.34*(rand()-.5),pz=z+.34*(rand()-.5),py=y+.31*(rand()-.5)
      const roll=rand()*2.64-1.32
      const c=tint.clone().multiplyScalar((.49+.73*rand())*(.51+.69*y))
      sprays.ribbon((t,w)=>{
        const d=length*t
        const v=w*Math.cos(roll+t*.54)
        return [px+d*cos-v*sin,py+t*rise+.084*Math.sin(t*2.46)+w*Math.sin(roll+t*.54),pz+d*sin+v*cos]
      },3,length*.32,c,j%2)
    }
  }
  for(const [x,y,z,w,h] of sites){
    if(h<2.15){placements.push([x,y,z,w,h]);continue}
    const foot=new T.Vector3(x,y,z)
    const fork=foot.clone().add(new T.Vector3(w*(rand()-.5)*.46,h*.56,w*(rand()-.5)*.52))
    const bend=foot.clone().lerp(fork,.53)
    bend.z+=w*.11
    limbs.push([foot,bend,w*.079,w*.043],[bend,fork,w*.047,w*.036])
    for(let j=0;j<6;j++){
      const a=j*2.4+x
      const radius=j===5?.16:.49+.24*rand()
      const tip=new T.Vector3(x+Math.cos(a)*radius*w,y+h*(j===5?1.33:.61+rand()*.57),z+Math.sin(a)*radius*w)
      const joint=fork.clone().lerp(tip,.52)
      joint.y-=h*.12
      const wide=w*(.39+.28*rand())
      placements.push([tip.x,tip.y-wide*.5,tip.z,wide,wide*.96])
      limbs.push([fork,joint,w*.036,w*.021],[joint,tip,w*.024,.013])
      for(let k=0;k<3;k++){
        const b=a+2.4*k
        const end=tip.clone().add(new T.Vector3(.54*wide*Math.cos(b),wide*.32,.54*wide*Math.sin(b)))
        limbs.push([joint.clone().lerp(tip,.72),end,w*.012,.009])
      }
    }
  }
  frame(add,limbs)
  instances(add,sprays.geometry(),foliageMaterial(false),placements,rand)
}

// The exposed branch framework is merged into one buffer. Segments narrow
// towards the crown and branch tips end inside the foliage.
function framework(add,limbs){
  const xyz=[],rgb=[],idx=[]
  for(const [p,q,r0,r1] of limbs){
    const tangent=q.clone().sub(p).normalize()
    const normal=tangent.clone().cross(new T.Vector3(0,0,1)).normalize()
    const side=tangent.clone().cross(normal)
    const start=xyz.length/3
    for(let i=0;i<=8;i++){
      const a=i*Math.PI/4,v=normal.clone().multiplyScalar(Math.cos(a)).addScaledVector(side,Math.sin(a))
      const shade=.38+.17*Math.sin(12*a+.71*p.x)+.17*Math.sin(a*7+.1*q.z)
      for(const [o,r] of [[p,r0],[q,r1]]){
        xyz.push(...o.clone().addScaledVector(v,r).toArray())
        rgb.push(.14*shade,.121*shade,.086*shade)
      }
      const k=start+i*2
      if(i)idx.push(k-2,k,k-1,k,k+1,k-1)
    }
  }
  if(!xyz.length)return
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(idx)
  g.computeVertexNormals()
  add(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
}
