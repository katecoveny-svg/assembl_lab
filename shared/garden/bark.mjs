import * as T from 'three'
import {random} from './random.mjs'

// The broken, stringy plates of kānuka and grey-brown coastal scrub are
// references, not a species ID. NZPCN Kunzea robusta, bark description
// https://www.nzpcn.org.nz/site/assets/files/0/13/747/12052018_74254_p_m_.pdf#page=9
// As in Manu's perch, lichen follows the wood and moss favours upper faces.
// A local procedural fallback remains available if either scan cannot load.
let atlas,loading
function texture(data,width,height){
  const t=new T.DataTexture(data,width,height)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter
  t.magFilter=T.LinearFilter;t.anisotropy=4;t.needsUpdate=true
  return t
}

// Existing CC0 ambientCG Bark001 pair (agency-home/showcase/tex/CREDIT.md).
// These are surface references, not a survey of a particular NZ species.
// Both maps are decoded before either replaces the procedural fallback.
// UVs follow the actual tapered branches and turn with every instance.
async function decode(url){
  const image=new Image()
  image.src=url
  await image.decode()
  return image
}
export function warmBark(){
  if(loading)return loading
  if(typeof document==='undefined'||typeof Image==='undefined')return Promise.resolve(false)
  loading=Promise.all([decode('/shared/garden/bark-col.webp'),decode('/shared/garden/bark-nrm.webp')]).then(([albedo,normals])=>{
    const size=512
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=size
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    ctx.translate(0,size)
    ctx.scale(1,-1)
    const pixels=image=>{
      ctx.drawImage(image,0,0,size,size)
      return new Uint8Array(ctx.getImageData(0,0,size,size).data.buffer)
    }
    const colour=pixels(albedo),normal=pixels(normals)
    // Vertex colours already carry the local hue, footing and moss. Use
    // scan channel values as a relative linear modulation of those colours.
    for(let i=0;i<colour.length;i+=4){
      for(let k=i;k<i+3;k++)colour[k]=Math.min(255,Math.max(27,colour[k]*1.56-31))
    }
    if(!atlas)atlas={map:texture(colour,size,size),normalMap:texture(normal,size,size)}
    else for(const [map,data] of [[atlas.map,colour],[atlas.normalMap,normal]]){
      // Existing instances retain their texture references. Release the
      // old GPU allocation before increasing its dimensions.
      map.dispose()
      map.image={data,width:size,height:size}
      map.needsUpdate=true
    }
    return true
  }).catch(()=>false)
  return loading
}

export function barkMaps(){
  warmBark()
  if(atlas)return atlas
  const W=256,H=512,L=W*H,rand=random(4723)
  const colour=new Uint8Array(L*4),height=new Float32Array(L),normal=new Uint8Array(L*4)
  const tile=Float32Array.from({length:65536},rand)
  function noise(u,v,w,h){
    u*=w;v*=h
    const i=Math.floor(u),j=Math.floor(v)
    u-=i;v-=j
    u=u*u*(3-2*u);v=v*v*(3-2*v)
    const x=i&(w-1),y=(j&(h-1))*256,r=(i+1)&(w-1),s=((j+1)&(h-1))*256
    return (tile[y+x]*(1-u)+tile[y+r]*u)*(1-v)+(tile[s+x]*(1-u)+tile[s+r]*u)*v
  }
  const clamp=v=>Math.max(0,Math.min(1,v))
  const byte=v=>Math.round(clamp(v)*255)
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x,u=x/W,v=y/H,grit=rand()-.5
    const drift=noise(u,v,8,8),fleck=noise(u,v,64,128)
    const w=u+.041*drift+.009*noise(u,v,32,32)+.003*fleck
    const plate=noise(w,v,32,8),split=noise(w,v,64,16),fibre=noise(w,v,128,64)
    const fissure=clamp(1-Math.abs(.47-plate)*19)*(.3+.7*split)
    const stria=clamp(1-Math.abs(.56-split)*15)
    const chip=clamp((noise(w,v,32,64)-.73)*9)*fibre
    const pale=clamp((noise(u,v,16,32)+.35*fleck+.13*grit-.986)*10)
    const value=.53+.28*plate+.24*fibre+.26*drift+.22*grit-.62*fissure-.24*stria-.31*chip
    colour[i*4]=byte(.79*value+.14*pale)
    colour[i*4+1]=byte((.69+.11*drift)*value+.31*pale)
    colour[i*4+2]=byte((.65+.15*drift)*value+.24*pale)
    colour[i*4+3]=255
    height[i]=.52*plate+.31*split+.18*fibre+.07*grit-.40*fissure-.12*stria-.18*chip+.085*pale
  }
  // Central differences wrap at both seams. Use mip-filtered tangent normals
  // so the ridges respond to moving light and disappear below pixel scale.
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x
    const a=1.48*(height[y*W+((x-1)&255)]-height[y*W+((x+1)&255)])
    const b=1.48*(height[(i-W)&(L-1)]-height[(i+W)&(L-1)])
    const r=.5/Math.sqrt(1+a*a+b*b)
    normal.set([byte(.5+r*a),byte(.5+r*b),byte(.5+r),255],4*i)
  }
  return atlas={map:texture(colour,W,H),normalMap:texture(normal,W,H)}
}

export function barkMaterial({color=0xffffff,furrow=38,stretch=5}={}){
  const m=new T.MeshStandardMaterial({color,...barkMaps(),vertexColors:true,
    normalScale:new T.Vector2(furrow/38,Math.min(1.25,stretch/5)),roughness:.91,metalness:0,side:T.DoubleSide})
  m.userData.anchored=true
  return m
}

// Follow the actual spans. Every control point gets its own ring, so a
// child emerges from the centre of its parent even on unequal spans.
// Transport the cross-section along each curve to avoid frame flips.
export function barkTubes(chains,{tint=[.15,.128,.095],seed=1}={}){
  const xyz=[],rgb=[],idx=[],uv=[],seams=[],rand=random(seed)
  const n=new T.Vector3(),b=new T.Vector3(),p=new T.Vector3(),v=new T.Vector3(),t=new T.Vector3()
  const prev=new T.Vector3(),next=new T.Vector3(),last=new T.Vector3()
  const TAU=2*Math.PI
  for(const [points,radii,sides=10,perSpan=4,kind] of chains){
    if(points.length<2)continue
    const curve=new T.CatmullRomCurve3(points,false,'centripetal')
    const steps=perSpan*(points.length-1),start=xyz.length/3
    const phase=rand()*TAU,offset=rand(),knot=.22+.57*rand(),grain=.78+.48*rand()
    const broad=radii[0]>.065,wraps=Math.max(1,Math.round(TAU*radii[0]/.55))
    let length=0
    for(let i=0;i<=steps;i++){
      const u=i/steps,span=Math.min(points.length-2,Math.floor(i/perSpan)),f=i/perSpan-span
      curve.getPoint(u,p)
      curve.getPoint(Math.max(0,u-.0005),prev)
      curve.getPoint(Math.min(1,u+.0005),next)
      t.subVectors(next,prev).normalize()
      if(!i)n.set(Math.abs(t.y)>.95?1:0,Math.abs(t.y)>.95?0:1,0)
      n.addScaledVector(t,-n.dot(t)).normalize()
      b.crossVectors(t,n)
      if(i)length+=p.distanceTo(last)
      last.copy(p)
      const r=T.MathUtils.lerp(radii[span],radii[span+1],f)
      const collar=kind==='limb'?1+.24*Math.exp(-((u-.11)**2)*210):1
      const burr=broad?.28*Math.exp(-((u-knot)**2)*125):0
      const footing=kind==='trunk'?Math.max(0,1-length/.75):0
      seams.push(xyz.length/3,xyz.length/3+sides)
      for(let k=0;k<=sides;k++){
        const a=k===sides?0:k/sides*TAU
        v.copy(n).multiplyScalar(Math.cos(a)).addScaledVector(b,Math.sin(a))
        const rib=Math.sin(3*a+phase+u*3.1)
        const swell=burr*Math.max(0,Math.cos(a-phase))**3
        const R=r*collar*(1+.059*rib+.028*Math.sin(5*a+phase+u*7)+swell+footing*.26*Math.max(0,rib))
        xyz.push(p.x+v.x*R,p.y+v.y*R,p.z+v.z*R)
        const damp=Math.min(1,Math.max(0,Math.sin(a+phase+length*2.86))*(Math.max(0,v.y)*1.14+footing*.73))
        const value=grain*(1+.16*rib+.14*Math.cos(length*4.42+phase)+.19*swell)*(1-.48*footing)
        rgb.push(tint[0]*value*(1-.31*damp),tint[1]*value*(1+.39*damp),tint[2]*value*(1-.59*damp))
        // A small drift follows the grain around the knot. Both sides
        // of the seam use the same offset and an integer number of wraps.
        uv.push(k/sides*wraps+offset+.027*Math.sin(3*a+phase+length*4.5)+swell*.13,
          phase+length/.77+.047*Math.sin(2*a+length*2.4))
        if(i&&k){
          const q=xyz.length/3-1
          idx.push(q-sides-2,q-sides-1,q-1,q-1,q-sides-1,q)
        }
      }
    }
    // A low domed terminal closes the cut even through a gap in the leaves.
    const pole=xyz.length/3,tip=radii.at(-1)*.47
    xyz.push(p.x+t.x*tip,p.y+t.y*tip,p.z+t.z*tip)
    rgb.push(...tint);uv.push(.5+offset,phase+length/.77+.01)
    const end=start+steps*(sides+1)
    for(let k=0;k<sides;k++)idx.push(end+k,end+k+1,pole)
  }
  const g=new T.BufferGeometry()
  for(const [key,data,size] of [['position',xyz,3],['color',rgb,3],['uv',uv,2]])
    g.setAttribute(key,new T.Float32BufferAttribute(data,size))
  g.setIndex(idx)
  g.computeVertexNormals()
  const normals=g.attributes.normal
  for(let i=0;i<seams.length;i+=2){
    const j=seams[i],k=seams[i+1]
    n.fromBufferAttribute(normals,j).add(v.fromBufferAttribute(normals,k)).normalize()
    normals.setXYZ(j,n.x,n.y,n.z);normals.setXYZ(k,n.x,n.y,n.z)
  }
  return g
}

export function barkFramework(add,limbs){
  const chains=[]
  let chain
  for(const [p,q,r0,r1,kind] of limbs){
    if(chain&&chain[0].at(-1)===p&&chain[4]===kind){
      chain[0].push(q);chain[1].push(r1)
    }else{
      const trunk=kind==='trunk',fine=kind==='twig'
      const spans=trunk||kind==='limb'?3:fine&&r0<.021?1:2
      chain=[[p,q],[r0,r1],trunk?14:fine?5:8,spans,kind]
      chains.push(chain)
    }
  }
  if(chains.length)add(barkTubes(chains),barkMaterial())
}
