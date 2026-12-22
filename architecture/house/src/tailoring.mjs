// Cushions are cut on the bias around the corners, so the weave, pinch and
// welt have to follow one surface. Dimensions are metres throughout.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const {abs,cos,sin,PI,exp}=Math

export function tailored(w,h,d,soft,phase){
  const geo=new T.BufferGeometry(),xyz=[],uv=[],tone=[],indices=[],welt=[]
  // Uniform sample density across the face, tighter at the roll. The narrow
  // channel sections of the Waiheke sofa need fewer columns than a seat.
  const cols=soft?40:Math.max(8,Math.min(28,Math.ceil(w*24)))
  const rows=soft?36:Math.max(8,Math.min(28,Math.ceil(d*24)))
  const axis=t=>sin(PI*(t-.5))
  const corner=Math.min(w,d)*(soft?.17:.19)
  for(const sign of [1,-1]){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=axis(i/cols),v=axis(j/rows),a=abs(u),b=abs(v)
      const edge=Math.max(a,b)
      const round=corner*.24
      // Pulled-in sides, proud ears and an asymmetric crown. The thickness
      // vanishes on the cut edge for a single continuous line of piping.
      const bow=soft?.036:.007
      const x=u*(w*.5-round*b**5-bow*w*(1-b*b))
      const z=v*(d*.5-round*a**5-bow*d*(1-a*a))
      const fill=((1-a**(soft?3.2:7))*(1-b**(soft?3.4:7)))**(soft?.39:.22)
      const crease=(s,t,k)=>{
        const flow=s*14+1.6*sin(s*5+k)+t*3+k
        return exp(-(((1-abs(t))*5)**2))*(.55+sin(s*9+k)*.45)*(1-abs(sin(flow)))**3
      }
      const folds=crease(u,v,phase)+crease(v,u,phase+3.2)
      const wave=cos(v*4+phase)*sin(u*4+v)
      const lift=soft?1+.059*wave-.21*folds:1+.012*wave-.052*folds-.032*(1-edge**4)
      const y=h*.5*(sign*fill*lift+(soft?.042:.013)*sin(4*u+3*v+phase)*edge)
      const k=xyz.length/3
      xyz.push(x,y,z)
      uv.push((u*w*.5+.135*h*u**7)*2.6,(v*d*.5+.135*h*v**7)*2.6)
      const occlusion=(.95+.045*sign)*(1-.24*edge**12-.15*folds)
      tone.push(occlusion,occlusion,occlusion)
      if(i<cols&&j<rows){
        const m=k+cols+1
        if(sign===1)indices.push(k,m,k+1,m,m+1,k+1)
        else indices.push(k,k+1,m,m,k+1,m+1)
      }
    }
  }
  const point=(i,j)=>welt.push(new T.Vector3().fromArray(xyz,3*(j*(cols+1)+i)))
  for(let i=0;i<cols;i++)point(i,0)
  for(let j=0;j<rows;j++)point(cols,j)
  for(let i=cols;i>0;i--)point(i,rows)
  for(let j=rows;j>0;j--)point(0,j)
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(tone,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const curve=new T.CatmullRomCurve3(welt,true)
  const seam=new T.TubeGeometry(curve,soft?132:88,soft?.0024:.003,6,true)
  return {geo,seam}
}

// Thin radius catches a narrow highlight at the edge of each drawer and
// book cover. Scale UVs to the actual cut instead of stretching a square.
export function eased(add,x,y,z,w,h,d,m,r=.003,offset=0){
  const g=new RoundedBoxGeometry(w,h,d,2,r)
  const {uv,position:p,normal:n}=g.attributes
  for(let i=0;i<p.count;i++){
    const sx=abs(n.getX(i)),sy=abs(n.getY(i)),sz=abs(n.getZ(i))
    uv.setXY(i,(sx>sy&&sx>sz?p.getZ(i):p.getX(i))+offset,
      (sy>sx&&sy>sz?p.getZ(i):p.getY(i))+offset)
  }
  return add(g,m,x,y,z)
}

// Retain the yarn relief if the optional swatch cannot be decoded. The
// source is monochromatised so that changing upholstery still dyes it.
import {activeTextures} from './light-linen.mjs'
let cloth,waiting=new Set()
export function linenMap(fallback,invalidate){
  if(invalidate)waiting?.add(invalidate)
  if(cloth)return cloth
  const {data,width,height}=fallback.image
  cloth=new T.DataTexture(data.slice(),width,height)
  cloth.magFilter=T.LinearFilter
  cloth.minFilter=T.LinearMipmapLinearFilter
  cloth.generateMipmaps=true
  cloth.anisotropy=4
  cloth.wrapS=cloth.wrapT=T.RepeatWrapping
  cloth.needsUpdate=true
  const end=()=>{waiting=null}
  const apply=swatch=>{
    try{
      let average=0
      for(let i=0;i<swatch.length;i++)average+=swatch[i]/(width*height)
      const pixels=cloth.image.data
      for(let j=0;j<height;j++)for(let i=0;i<width;i++){
        const k=4*(j*width+i)
        const blend=Math.min(1,Math.min(i,j,width-i-1,height-j-1)/16)
        const lum=data[k]+blend*(swatch[k>>2]-average)*1.35
        pixels[k]=pixels[k+1]=pixels[k+2]=Math.max(40,Math.min(255,lum))
      }
      cloth.needsUpdate=true
      for(const draw of waiting)draw()
    }finally{end()}
  }
  const original=()=>new T.ImageLoader().load(new URL('../../../shared/design/finishes.webp',import.meta.url).href,image=>{
    try{
      const canvas=document.createElement('canvas')
      canvas.width=width
      canvas.height=height
      // Read this small swatch on the CPU. Requesting a compositor
      // readback can drain every queued 3D command during a walkthrough.
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      const w=image.width/2,h=image.height/2
      ctx.drawImage(image,6,h+6,w-12,h-12,0,0,width,height)
      const swatch=ctx.getImageData(0,0,width,height).data
      apply(Uint8Array.from({length:width*height},(_,i)=>swatch[4*i+1]))
    }catch{end()}
  },undefined,end)
  const pack=activeTextures()
  if(pack&&width===512&&height===512)pack.then(src=>src?apply(src.cloth):original())
  else original()
  return cloth
}
