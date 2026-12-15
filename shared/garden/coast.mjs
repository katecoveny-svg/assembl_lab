// Shared daylight, distant bush and ground cover. No image assets or live site data.
import * as T from 'three'
import {random} from './random.mjs'

// Small linear radiance panorama. Three prefilters it into an environment
// map once per scene. This supplies grazing reflections even in shadow.
export function outdoors(scene,renderer){
  const w=256,h=128,values=new Uint16Array(w*h*4)
  const half=T.DataUtils.toHalfFloat
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const a=((i+.5)/w-.5)*Math.PI*2,b=((j+.5)/h-.5)*Math.PI
    const x=Math.cos(a)*Math.cos(b),y=Math.sin(b),z=Math.sin(a)*Math.cos(b)
    const ridge=.03+.017*Math.cos(a*11)+.012*Math.cos(a*34)
    const t=Math.max(0,y)**.58
    const glare=Math.max(0,x*.52+y*.8+z*.3)**180
    const sky=[1.12-.91*t,1.26-.64*t,1.35-.27*t]
    const ground=y<-.03?[.27,.246,.194]:[.083,.14,.079]
    const n=(j*w+i)*4
    for(let k=0;k<3;k++)values[n+k]=half(y<ridge?ground[k]:sky[k]+glare*7)
    values[n+3]=half(1)
  }
  const map=new T.DataTexture(values,w,h,T.RGBAFormat,T.HalfFloatType)
  map.mapping=T.EquirectangularReflectionMapping
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  if(Number(T.REVISION)>=170)scene.environment=map
  else map.dispose()
  scene.environmentIntensity=.38
  scene.fog.density=.013
  renderer.shadowMap.type=T.PCFShadowMap
  const sky=scene.children.find(m=>m.isMesh)
  if(sky)sky.position.set(0,0,0)
  for(const light of scene.children){
    if(light.isHemisphereLight)light.intensity=Number(T.REVISION)>=170?.66:1.1
    if(light.isDirectionalLight){
      light.shadow.radius=1.65
      light.shadow.normalBias=.005
      light.intensity=3.22
    }
  }
}

function foliage(points,colors,normals,indices){
  const geo=new T.BufferGeometry()
  for(const [key,data] of [['position',points],['color',colors],['normal',normals]]){
    geo.setAttribute(key,new T.Float32BufferAttribute(data,3))
  }
  geo.setIndex(indices)
  return geo
}

// A patch of folded evergreen leaf sprays. Reuse buffers per belt, varying
// the crown profile, orientation, colour and height across the hillside.
export function bush(add,centres,seed=327,detail=false,leaves=detail?33:42){
  const span=Math.min(1.52,Math.sqrt((detail?33:42)/leaves))
  const rand=random(seed),xyz=[],norm=[],rgb=[],ix=[]
  for(let b=0;b<66;b++){
    const phi=b*2.39996,up=rand()*1.95-.95
    const r=Math.sqrt(1-up*up)*(.53+.4*rand())
    const cx=r*Math.cos(phi),cz=r*Math.sin(phi),cy=.75+.72*up
    const base=new T.Color([0x436637,0x254432,0x617439,0x3c5e36,0x294732][b%5])
    for(let j=0;j<leaves;j++){
      const u=rand()*2-1,a=rand()*6.283,v=Math.sqrt(1-u*u)
      const dx=v*Math.cos(a),dz=v*Math.sin(a)
      const x=cx+.26*dx,y=cy+.28*u,z=cz+.26*dz
      const size=(.038+.062*rand())*span,angle=phi+rand()*5
      const ex=size*Math.cos(angle),ez=size*Math.sin(angle)
      const k=xyz.length/3
      const c=base.clone().multiplyScalar((.49+.69*rand())*Math.max(.21,y)*(.87+.32*u))
      const n=new T.Vector3(dx+cx,u+up+.85,dz+cz).normalize()
      if(detail){
        // Uneven elliptic leaf sprays. Keep the silhouette fine enough
        // against a bright sky to avoid visible rows of diamond cards.
        const pitch=(rand()-.37)*size*1.55,tilt=(rand()-.5)*size*.85
        const width=.37+.27*rand()
        const vein=size*.19
        xyz.push(x-ex,y-pitch,z-ez,
          x-ex*.53+ez*width,y-.53*pitch+tilt,z-ez*.53-ex*width,
          x-ex*.53-ez*width,y-.53*pitch-tilt,z-ez*.53+ex*width,
          x+ex*.32+ez*width*.92,y+.32*pitch+tilt+vein,z+ez*.32-ex*width*.92,
          x+ex*.32-ez*width*.92,y+.32*pitch-tilt+vein,z+ez*.32+ex*width*.92,
          x+ex,y+pitch-vein*.41,z+ez)
        c.lerp(new T.Color(0x627365),.12)
        for(const f of [.31,.79,.65,1.11,.85,1.23]){
          rgb.push(c.r*f,c.g*f,c.b*f)
          norm.push(n.x,n.y,n.z)
        }
        ix.push(k,k+1,k+2, k+1,k+3,k+2, k+2,k+3,k+4, k+3,k+5,k+4)
        continue
      }
      xyz.push(x-ex,y-.048,z-ez, x+ez*.56,y+.015,z-ex*.56,x-ez*.56,y+.038,z+ex*.56, x+ex,y+.08,z+ez)
      for(const f of [.44,.87,1,1.21]){
        rgb.push(c.r*f,c.g*f,c.b*f)
        norm.push(n.x,n.y,n.z)
      }
      ix.push(k,k+1,k+2,k+1,k+3,k+2)
    }
  }
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const holder=add(foliage(xyz,rgb,norm,ix),mat,0,0,0)
  const mesh=new T.InstancedMesh(holder.geometry,mat,centres.length)
  const dummy=new T.Object3D()
  centres.forEach(([x,y,z,w,h],i)=>{
    dummy.rotation.y=rand()*Math.PI*2
    dummy.scale.set(w,h,w)
    dummy.position.set(x,y,z)
    dummy.updateMatrix()
    mesh.setMatrixAt(i,dummy.matrix)
    mesh.setColorAt(i,new T.Color().setScalar(.73+rand()*.53))
  })
  holder.parent.add(mesh)
  holder.removeFromParent()
  mesh.userData.owned=true
}

// Thin curved bunches, root shade baked into each blade. Each rectangle
// is [x min, x max, z min, z max]. The caller masks paving and water.
export function verge(add,rectangles,y,exclude=()=>false){
  const rand=random(829),xyz=[],norm=[],rgb=[],ix=[]
  for(const [l,r,f,b] of rectangles){
    const count=Math.min(5300,Math.max(0,Math.floor((r-l)*(b-f)*420)))
    for(let j=0;j<count;j++){
      const x=l+(r-l)*rand(),z=f+(b-f)*rand()
      if(exclude(x,z))continue
      const patch=Math.sin(4*x+Math.sin(6*z))+Math.sin(z*9-x*.66)
      const blade=new T.Color(patch>.38?0x82983b:patch< -.49?0x526927:0x637f2f)
      blade.multiplyScalar(.6+rand()*.58)
      const height=.022+rand()*.049+.007*patch
      for(let k=0;k<4;k++){
        const a=k*1.571+rand(),c=Math.cos(a),s=Math.sin(a)
        const w=.0015+.0018*rand(),bend=.016+.046*rand(),h=height*(.46+rand()*.54)
        const i=xyz.length/3
        xyz.push(x-w*s,y,z+w*c,x+w*s,y,z-w*c,
          x+.26*bend*c-w*s,y+.6*h,z+.26*bend*s+w*c,
          x+.26*bend*c+w*s,y+.6*h,z+.26*bend*s-w*c,
          x+bend*c,y+h,z+bend*s)
        for(const f of [.21,.23,.79,.65,1.56]){
          norm.push(c*.36,.93,s*.36)
          rgb.push(blade.r*f,blade.g*f,blade.b*f)
        }
        ix.push(i,i+2,i+1,i+1,i+2,i+3,i+2,i+4,i+3)
      }
    }
  }
  if(!xyz.length)return
  const m=add(foliage(xyz,rgb,norm,ix),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),0,0,0)
  m.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal*=faceDirection;
    `)
  }
  m.castShadow=false
}
