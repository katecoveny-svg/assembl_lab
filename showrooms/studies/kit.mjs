// Original tabletop models. Units are metres unless a group is explicitly
// scaled (the miniature journey). Batch static geometry per surface response.
import * as T from 'three'
import {plant} from '../../shared/garden/plants.mjs'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export const V=(...v)=>new T.Vector3(...v)
export const Y=V(0,1,0),PI=Math.PI,rad=PI/180
export const tone={
  ink:0x263b3a,steel:0x53605d,black:0x243236,pewter:0xa8afac,canvas:0xf4e5cf,linen:0xefe4d5,
  house:0xefede0,cream:0xfff7e6,timber:0xb47747,bark:0x735641,board:0xc59261,window:0x3d6269,
  sandstone:0xd7c6ab,clay:0xb45f3f,chalk:0xf4f0e9,sage:0x718563,plum:0x602a3d,berry:0xc64337,
  turf:0x97aa77,pine:0x32533d,fern:0x617d47,sea:0x327e86,gold:0xe59f42,leaf:0xa6af57
}
const P=tone
export const rnd=(a=211)=>()=>((a=(Math.imul(a,1664525)+1013904223)>>>0)/4294967296)
export function group(parent,x=0,y=0,z=0){
  const g=new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}
export function material(colour,opts={}){
  return new T.MeshStandardMaterial({color:colour,roughness:.79,...opts})
}
export function glow(colour){
  return new T.MeshBasicMaterial({color:colour,toneMapped:false})
}
export function ghost(colour,opacity=.27){
  return material(colour,{transparent:true,opacity,depthWrite:false,side:T.DoubleSide})
}
export function mesh(parent,g,m,x=0,y=0,z=0){
  const o=new T.Mesh(g,m?.isMaterial?m:material(m))
  o.position.set(x,y,z)
  o.castShadow=!o.material.transparent && !o.material.isMeshBasicMaterial
  o.receiveShadow=true
  parent.add(o)
  return o
}
export const box=(o,x,y,z,w,h,d,c,r=0)=>mesh(o,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),c,x,y,z)
export const drum=(o,x,y,z,rt,rb,h,c,n=20)=>mesh(o,new T.CylinderGeometry(rt,rb,h,n),c,x,y,z)
export const orb=(o,x,y,z,w,h,d,c,n=1)=>{
  const b=mesh(o,new T.IcosahedronGeometry(1,n),c,x,y,z)
  b.scale.set(w,h,d);return b
}
export function rod(parent,a,b,r,c,rt=r,n=9){
  const from=V(...a),dest=V(...b),v=dest.clone().sub(from),mid=from.lerp(dest,.5)
  const o=drum(parent,mid.x,mid.y,mid.z,rt,r,Math.max(.0001,v.length()),c,n)
  o.quaternion.setFromUnitVectors(Y,v.normalize())
  return o
}
export function tube(o,points,r,c,closed=false,n=6){
  const path=new T.CatmullRomCurve3(points.map(p=>V(...p)),closed,'centripetal')
  return mesh(o,new T.TubeGeometry(path,Math.max(10,points.length*4),r,n,closed),c)
}
export function frame(o,x,z,w,d,y,c,thick=.028){
  for(const sign of [-1,1]){
    box(o,x,y,z+sign*d/2,w,thick,thick,c)
    box(o,x+sign*w/2,y,z,thick,thick,d,c)
  }
}
export function ribbon(o,points,y,c,width=.075,dash=.31){
  for(let j=1;j<points.length;j++){
    const [x,z]=points[j-1],[x1,z1]=points[j],dx=x1-x,dz=z1-z
    const length=Math.hypot(dx,dz),n=dash?Math.ceil(length/dash):1
    for(let i=0;i<n;i++){
      const t=(i+.5)/n
      const p=box(o,x+t*dx,y,z+t*dz,width,.018,(dash?.61:1)*length/n,c)
      p.rotation.y=Math.atan2(dx,dz);p.castShadow=false
    }
  }
}
export function ring(o,x,y,z,r,c,width=.023,segments=60){
  const mesh1=mesh(o,new T.TorusGeometry(r,width,6,segments),c,x,y,z)
  mesh1.rotation.x=PI/2
  return mesh1
}
export const finish=(colour,amount=.14)=>{
  const seed=rnd(769),size=128,bytes=new Uint8Array(size*size*4)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=i*PI*2/size,v=j*PI*2/size
    const f=1-amount*(.46+.18*Math.cos(12*v+.83*Math.cos(2*u)+1.9*Math.sin(v*3))+.14*Math.cos(23*v+Math.sin(u))+.24*(seed()-.25))
    const k=4*(j*size+i)
    bytes[k]=bytes[k+1]=bytes[k+2]=Math.round(255*Math.min(1,f))
    bytes[k+3]=255
  }
  const t=new T.DataTexture(bytes,size,size)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipMapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true
  return material(colour,{map:t,bumpMap:t,bumpScale:.0017,roughness:.63})
}
export function boards(o,x,y,z,w,d,n=14,across=false){
  const seed=rnd(546)
  const opt=[0xe1af79,0xd9a26f,0xc98b58,0xd9a16d].map(c=>finish(c,.23))
  const pitch=(across?w:d)/n
  for(let i=0;i<n;i++){
    const a=(i-(n-1)/2)*pitch,c=opt[Math.floor(seed()*4)]
    box(o,x+(across?a:0),y,z+(across?0:a),across?pitch-.009:w,.07,across?d:pitch-.009,c)
  }
}
// Compress only the static leaves. Dynamic parents retain local transforms.
export function bake(root){
  root.updateWorldMatrix(true,true)
  const inv=new T.Matrix4().copy(root.matrixWorld).invert()
  const groups=new Map(),removed=[]
  root.traverse(obj=>{
    if(!obj.isMesh||obj.isInstancedMesh||Array.isArray(obj.material)||obj.material.transparent||obj.userData.keep)return
    const m=obj.material
    if(m.map||m.bumpMap||m.vertexColors||m.isShaderMaterial||m.isMeshBasicMaterial)return
    const k=[m.type,m.roughness,m.metalness,m.side,m.emissive?.getHex(),m.emissiveIntensity,obj.castShadow].join(':')
    if(!groups.has(k))groups.set(k,{m:m.clone(),list:[],cast:obj.castShadow})
    const g=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone()
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,obj.matrixWorld))
    for(const key of Object.keys(g.attributes))if(!['position','normal'].includes(key))g.deleteAttribute(key)
    if(!g.attributes.normal)g.computeVertexNormals()
    const n=g.attributes.position.count,ar=new Float32Array(3*n)
    for(let i=0;i<n;i++)m.color.toArray(ar,i*3)
    g.setAttribute('color',new T.BufferAttribute(ar,3))
    groups.get(k).list.push(g)
    removed.push(obj)
  })
  for(const o of removed){o.removeFromParent();o.geometry.dispose();o.material.dispose()}
  for(const {m,list,cast} of groups.values()){
    const geometry=mergeGeometries(list,false)
    m.color.setHex(0xffffff);m.vertexColors=true
    mesh(root,geometry,m).castShadow=cast
    list.forEach(g=>g.dispose())
  }
  return root
}
export function tuft(o,x,y,z,r=.4,col=P.fern,seed=17){
  const rand=rnd(seed),p=[],idx=[]
  for(let i=0;i<19;i++){
    const a=i*2.39996,t=rand(),reach=r*(.25+t*.82),h=r*(.89+rand()*.6),cos=Math.cos(a),sin=Math.sin(a)
    for(let j=0;j<=4;j++){
      const u=j/4,rise=h*(u-.81*t*u*u),b=reach*u*u,w=r*(1-u*.97)*.093,n=p.length/3
      for(const d of [-1,1])p.push(x+b*cos-d*w*sin,y+rise,z+b*sin+d*w*cos)
      if(j)idx.push(n-2,n,n-1,n-1,n,n+1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals()
  mesh(o,g,material(col,{side:T.DoubleSide}))
}
// Use the native planting study's botanical meshes at the near edge.
// Board units are metres. Keep specimen bases in the planting surface.
export function specimen(o,kind,x,z,height,seed,shade=true){
  const m=plant(kind,seed,6,4)
  m.geometry.computeBoundingBox()
  const bounds=m.geometry.boundingBox
  m.scale.setScalar(height/(bounds.max.y-bounds.min.y))
  m.position.set(x,-bounds.min.y*m.scale.y-.018,z)
  m.rotation.y=(seed*1.913)%6.28
  m.castShadow=shade
  o.add(m)
  return m
}
export function tree(o,x,z,size=1,seed=1,y=.01,shade=true){
  const rand=rnd(seed*301),g=group(o,x,y,z)
  const dx=(rand()-.5)*.38
  rod(g,[0,-.08,0],[dx,1.46,.04],.094,P.bark,.052)
  for(let i=0;i<7;i++){
    const a=2.39996*i,h=1.47+rand()*.59,r=.21+.26*rand(),tx=dx+Math.sin(a)*r,tz=Math.cos(a)*r
    rod(g,[dx*.58,.8+rand()*.36,.03],[tx,h,tz],.047,P.bark,.019)
    for(let j=0;j<(size<.32?3:6);j++){
      const a=(i+j)*2.39996,r=.163+rand()*.181
      const px=tx+Math.cos(a)*.245,py=h+rand()*.51,pz=tz+Math.sin(a)*.233
      const b=orb(g,px,py,pz,r*1.28,r*.674,r,[P.pine,0x385e3c,0x557644,0x70864e,0x2e5741][(i+j)%5],size<.32?0:1)
      b.rotation.set(rand()*.631,rand()*4,rand()*.522)
      // Coherent lobes keep the crown intact with darker foliage beneath.
      const attr=b.geometry.attributes.position
      for(let k=0;k<attr.count;k++){
        const x=attr.getX(k),y=attr.getY(k),z=attr.getZ(k)
        const w=1+.145*Math.sin(8*x+7*y)*Math.cos(6*z+2*y)+.091*Math.cos(14*y+8*z+3*x)
        attr.setXYZ(k,x*w,y*w,z*w)
      }
      b.geometry.computeVertexNormals()
      if(size>=.4)rod(g,[tx,h-.062,tz],[px,py-.067,pz],.014,P.bark,.007,5)
    }
  }
  g.scale.setScalar(size)
  if(!shade)g.traverse(o=>{if(o.isMesh)o.castShadow=false})
  return g
}
export function slab(o,w,d,h=.37,colour=P.turf){
  box(o,0,-h/2-.04,0,w,h,d,P.sandstone,.086)
  box(o,0,-.048,0,w+.01,.095,d+.01,colour,.044)
  box(o,0,-h-.075,0,w-.18,.08,d-.18,P.steel,.024)
}
export function seat(o,x,y,z,yaw=0,colour=P.canvas){
  const g=group(o,x,y,z)
  g.rotation.y=yaw
  for(const a of [-1,1])for(const b of [-1,1])rod(g,[a*.242,.005,b*.228],[a*.211,.439,b*.194],.019,P.timber)
  box(g,0,.451,0,.501,.077,.465,colour,.035)
  for(const a of [-1,1])rod(g,[a*.207,.44,-.185],[a*.218,.834,-.256],.019,P.timber)
  box(g,0,.782,-.24,.478,.17,.053,P.board,.022).rotation.x=-.15
  return g
}
export function table(o,x,y,z,n=3){
  const w=n*.798
  for(const i of [-1,1])for(const j of [-1,1])box(o,x+i*(w/2-.134),y+.365,z+j*.318,.067,.73,.067,P.timber)
  box(o,x,y+.76,z,w,.082,.872,P.board,.032)
  drum(o,x,y+.852,z,.067,.089,.152,P.clay)
  tuft(o,x,y+.918,z,.129,P.fern,12)
  for(let i=0;i<n;i++)for(const j of [-1,1]){
    const xx=x+.774*(i-(n-1)/2)
    seat(o,xx,y,z+j*.69,j>0?PI:0,i%2===0?P.canvas:P.sage)
    drum(o,xx,y+.812,z+j*.245,.116,.098,.021,P.cream)
    drum(o,xx+.18,y+.859,z+j*.191,.032,.03,.112,P.house,10)
  }
}
export function hut(o,x,z,w,d,y,h=2.71,front=-1){
  const f=group(o,x,y,z)
  if(front===1)f.rotation.y=PI
  const frame=P.ink
  const glass=material(P.window,{roughness:.164,metalness:.32})
  const timber=finish(P.board,.22)
  box(f,0,.063,0,w,.126,d,P.sandstone)
  box(f,0,h-.04,0,w,.13,d,P.cream)
  box(f,0,h*.5,d*.5-.08,w,h,.16,P.canvas)
  for(const sign of [-1,1]){
    box(f,sign*(w/2-.09),h/2,0,.18,h,d,P.house)
    for(let i=0;i<Math.floor(d/.154);i++)box(f,sign*(w/2+.008),h*.51,-d/2+.062+i*.154,.03,h*.967,.122,timber)
  }
  const windows=Math.ceil(w/1.15),pitch=w/windows
  for(let i=0;i<windows;i++){
    const px=-w/2+(i+.5)*pitch
    box(f,px,h*.52,-d/2+.057,pitch-.019,h-.25,.059,glass)
    box(f,px-pitch/2,h*.52,-d/2+.02,.042,h-.154,.09,frame)
    box(f,px,h*.84,-d/2+.016,pitch,.031,.09,frame)
    if(i===0||i===windows-1){
      for(let j=0;j<7;j++)box(f,px+(j-3)*pitch/7,h/2,-d/2-.07,.074,h,.086,timber)
    }
  }
  for(const a of [.128,h-.072])box(f,0,a,-d/2+.027,w,.073,.092,frame)
  box(f,0,h+.033,0,w+.28,.115,d+.38,frame,.026)
  return f
}
