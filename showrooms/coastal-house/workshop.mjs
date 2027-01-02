// Original procedural furniture for the showroom. Dimensions and UVs
// are in metres. The timber uses the House studio's existing CC0 oak.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {close} from '../../shared/close-up/cloth.mjs?v=1'
const {abs,cos,sin,PI}=Math
const TAU=PI*2
export const vec=(...p)=>new T.Vector3(...p)
export const mat=(color,roughness=.66,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness})
export const mix=(a,b,t)=>a+(b-a)*t
export const sat=x=>Math.max(0,Math.min(x,1))
export const attr=(values,channels=3)=>new T.Float32BufferAttribute(values,channels)

export function geometry(p,uv,idx,colours){
  const g=new T.BufferGeometry()
  g.setAttribute('position',attr(p))
  if(uv)g.setAttribute('uv',attr(uv,2))
  if(colours)g.setAttribute('color',attr(colours))
  if(idx)g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// Decoding refines the room. A failed tile leaves a usable tinted material.
// Keep a distinct one-pixel source until the real texture can be uploaded.
function pattern(file,seed,invalidate){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1
  const c=canvas.getContext('2d')
  c.fillStyle=seed;c.fillRect(0,0,1,1)
  const map=new T.CanvasTexture(canvas)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  map.colorSpace=T.SRGBColorSpace
  const done=new Promise(resolve=>{
    new T.ImageLoader().load(new URL('./interior/'+file+'.webp',import.meta.url).href,image=>{
      map.dispose()
      map.image=image
      map.needsUpdate=true
      invalidate()
      resolve(true)
    },undefined,()=>{
      map.userData.loadFailed=true
      resolve(false)
    })
  })
  return {map,done}
}

export function workshop({root,add,box,rod,kit,palette,part,invalidate}){
  const {pitch}=palette
  const painted={}
  const pending=[]
  for(const [name,seed] of Object.entries({shale:'#eeeeee',tidal:'#d3d3d3',estuary:'#ab9e87'})){
    const {map,done}=pattern(name,seed,invalidate)
    painted[name]=map
    pending.push(done)
  }
  const ready=Promise.all(pending)
  const oak=palette.veneer.clone()
  oak.color.setHex(0xd4b594)
  oak.roughness=.88
  oak.normalScale.setScalar(.29)
  const wood=oak.clone()
  wood.color.setHex(0xbaa38d)
  const metal=mat(0xba9161,.36,.81),felt=mat(0x302720,.89)
  const trim=mat(0x2d2823,.37,.62)
  // Threads and grain are drawn by where a point is, not by how the shape was unrolled (shared/close-up).
  function cloth(color,leather=false){
    const surface=new T.MeshPhysicalMaterial({
      color,
      roughness:leather?.47:.88,sheen:leather?.08:.31,sheenRoughness:leather?.49:.79,
      sheenColor:new T.Color(color).lerp(new T.Color(0xffefcf),.23).multiplyScalar(.72)
    })
    return close(surface,leather?'leather':'linen',{level:leather?.728:.681,strength:leather?1:1.35,draw:invalidate})
  }
  function pot(color,rough=.48){
    return new T.MeshStandardMaterial({color,map:painted.shale,roughness:rough,bumpMap:painted.shale,bumpScale:.00069})
  }
  function mark(first,assembly){
    for(let i=first;i<root.children.length;i++)root.children[i].userData.assembly??=assembly
  }
  function assembly(name,fn){
    const start=root.children.length
    fn()
    mark(start,name)
  }
  function local(x,y,z,yaw,fn){
    const start=root.children.length
    fn()
    const rotation=new T.Quaternion().setFromAxisAngle(vec(0,1,0),yaw)
    const origin=vec(x,y,z)
    for(let i=start;i<root.children.length;i++){
      const m=root.children[i]
      m.position.applyQuaternion(rotation).add(origin)
      m.quaternion.premultiply(rotation)
    }
  }
  // Select the true long direction on each face, including the end grain.
  // Offsets deliberately vary across successive saw cuts.
  let stock=0
  function panel(x,y,z,w,h,d,m,r=.004,axis,p=0){
    const g=r>0?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
    if(m.map){
      const size=p||(m.map===painted.shale?.30:m===palette.slab?palette.stonePitch:pitch)
      const {position:a,normal:n,uv}=g.attributes
      const dims=[w,h,d],offset=++stock
      const long=axis??dims.indexOf(Math.max(...dims))
      for(let i=0;i<a.count;i++){
        const nx=abs(n.getX(i)),ny=abs(n.getY(i)),nz=abs(n.getZ(i))
        const face=nx>ny&&nx>nz?0:ny>nz?1:2
        const along=face!==long?long:(dims[(face+1)%3]>dims[(face+2)%3]?(face+1)%3:(face+2)%3)
        const across=3-face-along
        const u=a.getComponent(i,across),v=a.getComponent(i,along)
        uv.setXY(i,u/size+.317*offset,v/size+.591*offset)
      }
    }
    return add(g,m,x,y,z)
  }
  // A drawn section avoids a high-density spline where a bowl has a
  // straight foot or a thin rim. Input points run bottom-to-top, outside-in.
  function lathe(x,y,z,profile,m,segments=44,p=0){
    const g=new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a,b)),segments)
    if(m.map){
      const size=p||(m.map===painted.shale?.3:pitch)
      const {position:a,normal:n,uv}=g.attributes
      const radius=Math.max(...profile.map(p=>p[0]))
      const turns=Math.max(1,Math.round(TAU*radius/size))
      for(let j=0;j<a.count;j++){
        if(abs(n.getY(j))>.82)uv.setXY(j,.5+a.getX(j)/size,.5+a.getZ(j)/size)
        else uv.setXY(j,uv.getX(j)*turns,a.getY(j)/size)
      }
    }
    return add(g,m,x,y,z)
  }
  const ring=(x,y,z,r,t,m,segments=48)=>{
    const o=add(new T.TorusGeometry(r,t,5,segments),m,x,y,z)
    o.rotation.x=PI/2
    return o
  }
  // Sweep an oval, slightly flattened joiner's profile with grain running
  // along the bend. The frame is parallel transported to prevent UV flips.
  function rail(points,radius,m,segments=22,sides=12,flat=1,vector=vec(0,1,0),closed=false){
    const path=new T.CatmullRomCurve3(points.map(p=>p.isVector3?p:vec(...p)),closed)
    const total=path.getLength(),a=[],uv=[],idx=[]
    const n=vector.clone().normalize(),cross=vec()
    const size=m.userData.cloth?.15:pitch
    for(let i=0;i<=segments;i++){
      const t=i/segments,c=path.getPointAt(t),d=path.getTangentAt(t)
      n.addScaledVector(d,-n.dot(d))
      if(n.lengthSq()<.00001)n.set(0,0,1).addScaledVector(d,-d.z)
      n.normalize()
      cross.crossVectors(d,n)
      const r=typeof radius==='function'?radius(t):radius
      for(let j=0;j<=sides;j++){
        const angle=j*TAU/sides
        const u=cos(angle),v=sin(angle)
        const point=c.clone().addScaledVector(n,r*flat*u).addScaledVector(cross,r*v)
        const k=a.length/3
        a.push(point.x,point.y,point.z)
        uv.push(.176+j/sides*TAU*r/size,t*total/size)
        if(i&&j){
          const b=k-sides-1
          idx.push(b-1,b,k-1,k-1,b,k)
        }
      }
    }
    if(!closed)for(let k=1;k<sides-1;k++){
      const last=(sides+1)*segments
      idx.push(0,k+1,k,last,last+k,last+k+1)
    }
    const g=geometry(a,uv,idx)
    // Stitch the normal only. Keep separate UVs where a panel wraps.
    const normal=g.attributes.normal
    for(let i=0;i<=segments;i++){
      const k=i*(sides+1)
      const n=vec().fromBufferAttribute(normal,k).add(vec().fromBufferAttribute(normal,k+sides)).normalize()
      for(const j of [k,k+sides])normal.setXYZ(j,n.x,n.y,n.z)
    }
    return add(g,m)
  }
  function shadow(x,y,z,w,d,opacity=.57){
    kit.shade(x,y,z,w,d,opacity)
    return root.children.at(-1)
  }
  return {root,add,box,rod,kit,palette,part,painted,ready,oak,wood,metal,felt,trim,cloth,pot,assembly,local,panel,lathe,ring,rail,shadow}
}
