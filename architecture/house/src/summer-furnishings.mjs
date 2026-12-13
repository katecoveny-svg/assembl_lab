import * as T from 'three'

let teakMap,clothMap,brushMap,photoTeak
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const n=(x,y)=>{const a=Math.sin(x*127.1+y*311.7)*43758.5453;return a-Math.floor(a)}
function texture(w,h,fn,isColor=true){
  const bytes=new Uint8Array(w*h*4)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const rgb=fn(x/w,y/h,x,y)
    bytes.set([...rgb.map(v=>Math.round(clamp(v)*255)),255],(y*w+x)*4)
  }
  const t=new T.DataTexture(bytes,w,h)
  if(isColor)t.colorSpace=T.SRGBColorSpace
  t.generateMipmaps=true
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.needsUpdate=true
  return t
}
function teak(){
  if(teakMap)return teakMap
  // UV coordinates from the extrusions are in metres. Sample a metre of
  // the longitudinal grain with irregular 1.6–8 mm growth lines.
  teakMap=texture(256,512,(u,v,x,y)=>{
    const g=v+.0037*Math.sin(u*9+Math.sin(v*7))+.00165*Math.sin(u*37+v*28)+.00092*Math.sin(u*131+v*507)
    const line=Math.sin(g*1194)+.62*Math.sin(g*1719+1)+.4*Math.cos(g*802+u*3.9)
    const wide=.484+.039*Math.cos(g*97)+.021*Math.sin(g*185+u*.34)
    const pore=.07*Math.max(0,.4*n(x,y)+.6*n(Math.floor(x*.23),y)-.76)
    const t=wide+.041*line-pore
    return [t*1.34+.10,t*1.06+.062,t*.78+.028]
  })
  return teakMap
}
function weave(){
  if(clothMap)return clothMap
  clothMap=texture(64,64,(u,v,x,y)=>{
    const warp=Math.pow(.5+.5*Math.cos(2*Math.PI*x/8),.75)
    const weft=Math.pow(.5+.5*Math.cos(2*Math.PI*y/8),.75)
    const a=(Math.floor(x/8)+Math.floor(y/8))%2?warp:weft
    const k=.64+.20*a+.055*(warp+weft)+.044*n(x,y)
    return [k,k*.976,k*.91]
  })
  clothMap.repeat.set(54,46)
  return clothMap
}
export function brushedMetal(color=0xa8afac,roughness=.37){
  if(!brushMap){
    brushMap=texture(128,256,(_u,_v,x,y)=>{
      const a=.76+.14*n(Math.floor(x*.11),y)+.10*n(0,y)-.055*Math.sin(y*2.29)
      return [a,a,a]
    },false)
    brushMap.repeat.set(2,4)
  }
  return new T.MeshPhysicalMaterial({color,metalness:.87,roughness,roughnessMap:brushMap,bumpMap:brushMap,bumpScale:.000105,clearcoat:.24,clearcoatRoughness:.20,anisotropy:.47})
}
export function oiledTeak(color=0xffffff){
  // Poly Haven Teak Veneer, Jenelle van Heerden, CC0. UVs on the slats
  // are metres, so this one-metre sample is not stretched over a whole kit.
  if(!photoTeak&&typeof document!=='undefined'){
    const loader=new T.TextureLoader()
    const map=name=>{
      const t=loader.load(new URL('../materials/'+name,import.meta.url).href)
      t.wrapS=t.wrapT=T.RepeatWrapping
      t.anisotropy=4
      return t
    }
    photoTeak={map:map('teak-color.webp'),normalMap:map('teak-normal.webp'),roughnessMap:map('teak-rough.webp')}
    photoTeak.map.colorSpace=T.SRGBColorSpace
  }
  return new T.MeshStandardMaterial(photoTeak?
    {color,roughness:.83,...photoTeak,normalScale:new T.Vector2(.37,.37)}:
    {color,map:teak(),bumpMap:teak(),bumpScale:.00052,roughness:.64})
}
const wood=oiledTeak
function fabric(color=0xe8e3cb){
  return new T.MeshPhysicalMaterial({color,map:weave(),bumpMap:weave(),bumpScale:.00105,roughness:.89,sheen:.63,sheenRoughness:.82,sheenColor:0xc3bba5})
}
export function easedSlab(w,h,d,r=.025,bevel=.004){
  const a=w/2,b=d/2,k=Math.min(r,a-.0001,b-.0001)
  bevel=Math.min(bevel,h*.49,k*.41)
  const sh=new T.Shape()
  sh.moveTo(-a+k,-b);sh.lineTo(a-k,-b);sh.quadraticCurveTo(a,-b,a,-b+k)
  sh.lineTo(a,b-k);sh.quadraticCurveTo(a,b,a-k,b);sh.lineTo(-a+k,b)
  sh.quadraticCurveTo(-a,b,-a,b-k);sh.lineTo(-a,-b+k);sh.quadraticCurveTo(-a,-b,-a+k,-b)
  const g=new T.ExtrudeGeometry(sh,{curveSegments:7,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,depth:h-2*bevel,steps:1})
  // Round bevel normals and keep the tabletop top plane level.
  g.rotateX(-Math.PI/2);g.translate(0,-h/2+bevel,0)
  return g
}
function pipe(pts,r,closed=false,steps=36){
  return new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),closed),steps,r,7,closed)
}
function cushion(w,h,d){
  const g=new T.BoxGeometry(w,h,d,20,8,18)
  const p=g.attributes.position,r=Math.min(.039,h*.45)
  const extent=new T.Vector3(w/2-r,h/2-r,d/2-r),lo=extent.clone().negate()
  for(let j=0;j<p.count;j++){
    const q=new T.Vector3().fromBufferAttribute(p,j),touch=q.clone().clamp(lo,extent)
    q.sub(touch).setLength(r).add(touch)
    const a=q.x/(w/2),b=q.z/(d/2)
    const fullness=.013*(1-a*a)*(1-b*b)
    const wrinkles=.0016*(Math.sin(39*a+5*b)*b**10+Math.cos(32*b-4*a)*a**10)
    q.y+=Math.sign(q.y)*(fullness+wrinkles)
    p.setXYZ(j,q.x,q.y,q.z)
  }
  g.computeVertexNormals()
  return g
}
function roundPath(w,d,r,y){
  const p=[]
  for(const [qx,qz,k] of [[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]]){
    for(let i=0;i<7;i++){
      const t=(k+i/6)*Math.PI/2
      p.push([qx*(w/2-r)+Math.cos(t)*r,y,qz*(d/2-r)+Math.sin(t)*r])
    }
  }
  return p
}
function vessel(profile){return new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),56)}
export function outdoorDining(s,{root,add,rod,tableX,tableZ}){
  const x=tableX,z=tableZ
  const timbers=[wood(0xbebbb2),wood(0xb1b1ab),wood(0xb8b3aa)]
  const teak=timbers[1],bead=wood(0xb4956f)
  const glazes=[
    new T.MeshPhysicalMaterial({color:0xd2bd96,roughness:.31,clearcoat:.61,clearcoatRoughness:.28}),
    new T.MeshPhysicalMaterial({color:0x9d644d,roughness:.37,clearcoat:.43,clearcoatRoughness:.31}),
    new T.MeshPhysicalMaterial({color:0xbcc4a9,roughness:.34,clearcoat:.59,clearcoatRoughness:.25})
  ]
  const textile=fabric(),trim=new T.MeshStandardMaterial({color:0xa9a28a,roughness:.89})
  const webbing=new T.MeshStandardMaterial({color:0x928776,roughness:.89}),darkCord=new T.MeshStandardMaterial({color:0x7b7062,roughness:.93})
  const slab=(x,y,z,w,h,d,r,m,b)=>{
    const g=easedSlab(w,h,d,r,b)
    const {position:p,uv}=g.attributes
    for(let j=0;j<p.count;j++){
      const long=h>w&&h>d?p.getY(j):d>w?p.getZ(j):p.getX(j)
      const across=h>w&&h>d?p.getX(j)+p.getZ(j):d>w?p.getX(j)+p.getY(j):p.getZ(j)+p.getY(j)
      uv.setXY(j,.8*long+.58*x,.9*across+.77*z+.31*y)
    }
    return add(g,m,x,y,z)
  }
  const tableTop=.766
  // Stave thickness 28 mm, with 5-mm drainage joints, eased side rails
  // and cut-back aprons so the silhouette doesn't read as a flat box.
  for(let i=0;i<6;i++)slab(x,tableTop,z+(i-2.5)*.120,1.395,.028,.114,.032,timbers[i%3],.0027)
  for(const side of [-1,1]){
    slab(x,.727,z+side*.324,1.339,.048,.045,.016,teak,.0026)
    slab(x+side*.588,.725,z,.082,.043,.642,.018,teak,.002)
    for(const end of [-1,1]){
      const leg=slab(x+side*.580,.366,z+end*.271,.054,.717,.054,.015,teak,.0032)
      leg.rotation.set(end*.052,0,side*.060)
      slab(x+side*.60,.004,z+end*.286,.051,.020,.052,.013,bead,.001)
    }
  }
  const fixing=new T.MeshStandardMaterial({color:0x554c3f,roughness:.61,metalness:.38})
  for(const ix of [-1,1])for(const iz of [-1,1])add(new T.CylinderGeometry(.006,.006,.003,16),fixing,x+ix*.622,.781,z+iz*.303)
  for(const side of [-1,1]){
    const cz=z+side*.615, cx=x+(side>0?.207:-.235)
    const groupTransform=(dx,y,dz)=>[cx+dx,y,cz+side*dz]
    const rail=(a,b,r,m)=>rod(groupTransform(...a),groupTransform(...b),r,m)
    for(const ix of [-1,1]){
      for(const iz of [-1,1]){
        const foot=groupTransform(ix*.201,-.005,iz*.173)
        const top=groupTransform(ix*.162,.437,iz*.148)
        const pos=new T.Vector3(...foot).lerp(new T.Vector3(...top),.5)
        const beam=slab(pos.x,pos.y,pos.z,.036,new T.Vector3(...foot).distanceTo(new T.Vector3(...top)),.039,.011,teak,.0025)
        beam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...top).sub(new T.Vector3(...foot)).normalize())
      }
      rail([ix*.169,.444,-.156],[ix*.169,.441,.157],.016,teak)
      rail([ix*.171,.443,.141],[ix*.174,.785,.306],.021,teak)
      rail([ix*.190,.442,-.128],[ix*.205,.613,-.129],.013,teak)
      add(pipe([[ix*.2,.604,-.162],[ix*.21,.618,-.10],[ix*.21,.626,.038],[ix*.177,.625,.225]],.016,false),teak,cx,0,cz).scale.z=side
    }
    for(const h of [.484,.763])rail([-.170,h,h*.50-.084],[.170,h,h*.50-.084],.015,teak)
    // Separate cords alternating fore and aft over the softly bowed back.
    // Instancing keeps 46 cords to one draw call per chair.
    const cord=new T.CylinderGeometry(.0028,.0033,1,5)
    const cords=new T.InstancedMesh(cord,webbing,44),pose=new T.Object3D(),up=new T.Vector3(0,1,0)
    for(let j=0;j<44;j++){
      const px=(j-21.5)*.0072
      const from=new T.Vector3(...groupTransform(px,.490,.159+.005*(j%2)))
      const to=new T.Vector3(...groupTransform(px*.999,.765,.298-.010*(j%2)))
      const axis=to.clone().sub(from)
      pose.position.copy(from).addScaledVector(axis,.5)
      pose.quaternion.setFromUnitVectors(up,axis.clone().normalize())
      pose.scale.set(1,axis.length(),1)
      pose.updateMatrix();cords.setMatrixAt(j,pose.matrix)
    }
    cords.castShadow=cords.receiveShadow=true
    root.add(cords)
    for(let j=0;j<13;j++){
      const r=j/12
      const pts=Array.from({length:12},(_,i)=>{
        const u=i/11
        return [-.169+.338*u,.50+.257*r,side*(.168+.124*r+.006*Math.sin(u*11*Math.PI+Math.PI*(j%2)))]
      })
      add(pipe(pts,.0026,false,23),darkCord,cx,0,cz).castShadow=false
    }
    slab(cx,.438,cz,.396,.033,.382,.052,teak,.002)
    add(cushion(.402,.084,.374),textile,cx,.473,cz-side*.010)
    add(pipe(roundPath(.394,.365,.033,.471),.00275,true,54),trim,cx,0,cz-side*.010)
  }
  // Foot ring, inner wall, rounded lip and void. These vessels can be
  // viewed from above; they are not closed cylinders with a top decal.
  const cup=[[0,0],[.034,0],[.034,.006],[.041,.009],[.048,.032],[.052,.069],[.051,.083],[.049,.086],[.046,.086],[.044,.083],[.044,.073],[.041,.030],[.035,.014],[0,.011]]
  const plate=[[0,0],[.055,0],[.061,.006],[.108,.009],[.132,.019],[.137,.024],[.137,.028],[.131,.030],[.118,.022],[.080,.014],[0,.012]]
  for(const [side,mat] of [[-1,glazes[1]],[1,glazes[2]]]){
    const xx=x+side*.332,zz=z+side*.111
    add(vessel(plate),glazes[0],xx,.783,zz)
    add(vessel(cup),mat,xx,.796,zz)
    const loop=[[side*.047,.063,0],[side*.075,.072,0],[side*.087,.052,0],[side*.074,.030,0],[side*.046,.034,0]]
    add(pipe(loop,.0058,false,34),mat,xx,.796,zz)
  }
  const tray=[[0,0],[.079,0],[.082,.007],[.13,.019],[.146,.037],[.148,.043],[.144,.049],[.139,.048],[.129,.036],[.109,.024],[.070,.013],[0,.011]]
  add(vessel(tray),glazes[0],x,.784,z-.021)
  add(cushion(.146,.014,.104),textile,x-.163,.794,z+.177).rotation.y=.29
}

// The linen is a continuous folded surface with overlocked hems, not
// parallel cubes. Stitches and the dobby stripe follow the same drape.
export function foldedLinen(add,x,y,z){
  const m=fabric(0x9c9c80)
  m.vertexColors=true
  const g=new T.PlaneGeometry(1,1,108,38),p=g.attributes.position,uv=g.attributes.uv
  const colors=[]
  const point=(u,v)=>{
    const drape=Math.sin(v*8+u*3)*.0021+Math.sin(u*13+v*4)*.0014+
      Math.pow(u,6)*Math.cos(v*23)*.0011
    const crease=.004*Math.sin(u*4+.21*Math.cos(v*8))**2+.0011*Math.cos(52*u)
    return [u*.197-.0985+.004*Math.sin(5*v),.012+drape+crease,v*.343-.1715+.004*Math.sin(u*9+v*4)]
  }
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i),v=uv.getY(i)
    p.setXYZ(i,...point(u,v))
    const stripe=(u>.119&&u<.149)||(u>.184&&u<.204)||(u>.827&&u<.856)
    const c=stripe?1.68:v<.04||v>.96?.83:.95
    colors.push(c,c,c)
    uv.setXY(i,u*.32,v*.54)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  m.side=T.DoubleSide
  add(g,m,x,y,z).rotation.y=.19
  const under=fabric(0x737561)
  const lower=easedSlab(.194,.008,.335,.009,.0032)
  add(lower,under,x,y+.004,z).rotation.y=.19
  const seam=new T.MeshStandardMaterial({color:0x666752,roughness:.94})
  for(const side of [0,1]){
    const pts=Array.from({length:27},(_,j)=>point(side,j/26))
    add(pipe(pts,.0024,false,33),seam,x,y-.0015,z).rotation.y=.19
    const edge=Array.from({length:29},(_,j)=>point(j/28,side))
    add(pipe(edge,.0034,false,32),under,x,y-.002,z).rotation.y=.19
  }
}
