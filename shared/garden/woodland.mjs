import * as T from 'three'
import {random} from './random.mjs'
import {barkFramework as framework} from './bark.mjs?v=plates2'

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
      #if NUM_DIR_LIGHTS > 0
        vec3 L = directionalLights[0].direction;
        float rim = pow(max(0.,dot(-L,normalize(vViewPosition))),3.);
        outgoingLight += diffuseColor.rgb * vec3(1.,1.14,.62) * rim * (.12+.28*edge) * min(directionalLights[0].color,vec3(2.));
      #endif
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
      const length=.195+.29*rand(),rise=.34*(rand()-.15)+up*.12
      const px=x+.34*(rand()-.5),pz=z+.34*(rand()-.5),py=y+.31*(rand()-.5)
      const roll=rand()*2.64-1.32
      const c=tint.clone().multiplyScalar((.47+.69*rand())*(.49+.77*y))
      // Copper new flush on the exposed tips and a cooler shaded underside.
      if(y>1.05&&j%5===0)c.lerp(new T.Color(0xc39454),.29)
      if(y<.6)c.b*=1.16
      sprays.ribbon((t,w)=>{
        const d=length*t
        const v=w*Math.cos(roll+t*.54)
        return [px+d*cos-v*sin,py+t*rise+.084*Math.sin(t*2.46)+w*Math.sin(roll+t*.54),pz+d*sin+v*cos]
      },2,length*.32,c,j%2)
    }
  }
  const ends=[]
  // Independent stream per site. Changing the order of a bed cannot reroll
  // the entire stand. Keep the canopy envelope inside the existing setback.
  for(const [x,y,z,w,h] of sites){
    if(h<2.15){placements.push([x,y,z,w,h]);continue}
    const grow=random(seed^Math.round(x*73856093)^Math.round(z*19349663))
    const radius=w*(.049+grow()*.017)
    const angle=grow()*Math.PI*2
    const at=(dx,dy,dz)=>new T.Vector3(x+w*dx,y+h*dy,z+w*dz)
    const foot=at(0,0,0)
    const bend=at(.085*Math.sin(angle),.19,.051*Math.cos(angle))
    const crotch=at(.19*Math.sin(angle+.51),.30+.083*grow(),.14*Math.cos(angle+.38))
    const fork=at(.163*Math.sin(angle+.20),.47+.061*grow(),.162*Math.cos(angle-.4))
    const leader=at(.12*Math.sin(angle-.4),.57+.04*grow(),.14*Math.cos(angle-.7))
    const chain=(kind,points,radii)=>{
      for(let i=1;i<points.length;i++)limbs.push([points[i-1],points[i],radii[i-1],radii[i],kind])
    }
    // A buried, lobed flare meets the soil. Side roots neck down below
    // grade instead of exposing the open underside of a trunk.
    chain('trunk',[foot.clone().setY(y-.16),foot,bend,crotch,fork,leader],
      [radius*1.61,radius*1.41,radius,radius*.83,radius*.63,radius*.38])
    for(let r=0;r<4;r++){
      const a=angle+r*1.57+grow()*.38,reach=.158+.084*grow()
      chain('root',[foot.clone().lerp(bend,.27),at(.09*Math.cos(a),.009,.09*Math.sin(a)),
        at(reach*Math.cos(a),0,reach*Math.sin(a)).setY(y-.11)],[radius*.49,radius*.37,.024])
    }
    for(let j=0;j<6;j++){
      const a=j*2.4+angle+(grow()-.5)*.47
      const length=j===5?.16:.49+.24*grow()
      const base=j<2?crotch:j<4?fork:leader
      const tip=at(Math.cos(a)*length,j===5?1.20+.13*grow():.64+grow()*.49,Math.sin(a)*length)
      const wide=w*(.39+.28*grow())
      placements.push([tip.x,tip.y-wide*.5,tip.z,wide,wide*.96])
      // Asymmetric forks at three different heights. Thicker primary limbs
      // reach sideways, then turn up. Split wood follows the actual joint.
      const elbow=base.clone().lerp(tip,.37)
      const knuckle=base.clone().lerp(tip,.73)
      const curl=(grow()-.5)*w*.21
      elbow.x+=Math.sin(a)*curl;elbow.z-=Math.cos(a)*curl
      elbow.y-=(tip.y-base.y)*(.09+.16*grow())
      knuckle.x-=Math.sin(a)*curl*.39;knuckle.z+=Math.cos(a)*curl*.39
      const girth=radius*(.41+.08*grow()-.029*j)
      chain('limb',[base,elbow,knuckle,tip],[girth,girth*.73,girth*.42,.008])
      ends.push([tip.x,tip.y-.01,tip.z,.29,.31])
      for(let k=0;k<3;k++){
        const b=a+2.4*k+grow()*.66
        const reach=wide*(.29+.26*grow())
        const end=tip.clone().add(new T.Vector3(reach*Math.cos(b),wide*(.12+.24*grow()),reach*Math.sin(b)))
        const start=k===2?elbow:knuckle
        const node=start.clone().lerp(end,.48)
        node.y-=wide*.073
        node.x+=wide*.096*Math.sin(b)
        node.z-=wide*.096*Math.cos(b)
        chain('twig',[start,node,end],[girth*(k===2?.39:.30),girth*.186,.005])
        ends.push([end.x,end.y-.009,end.z,.22+.08*grow(),.24+.09*grow()])
      }
    }
  }
  frame(add,limbs)
  const leaves=foliageMaterial(false)
  instances(add,sprays.geometry(),leaves,placements,rand)
  if(ends.length){
    // Place real terminal sprays on the wood as well as the loose crown.
    // Four diverging shoots share one geometry across the whole stand.
    const tips=strips()
    for(let j=0;j<4;j++){
      const a=2.4*j,reach=.78-.16*j
      tips.ribbon((t,w)=>[reach*t*Math.cos(a)-w*Math.sin(a),
        (.41+.15*j)*t+.10*Math.sin(3.1*t)+w*.42,reach*t*Math.sin(a)+w*Math.cos(a)],
        3,.26,new T.Color([0x75874e,0x687b48,0x93a45d,0xa0aa67][j]),j%2)
    }
    instances(add,tips.geometry(),leaves,ends,rand)
  }
}
