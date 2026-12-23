import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Split the sheet before mip generation. Independent wraps keep the stone
// and cloth from bleeding into a distant timber board.
const maps=new Map()
const finishes={
  timber:[0,0,1.55,.64,.0024,.61],
  limestone:[1,0,1.07,1.07,.0036,.71],
  linen:[0,1,.245,.245,.0014,.91],
  plaster:[1,1,3.1,3.1,.0016,.9]
}
export async function loadFinishes(){
  if(maps.size||typeof document==='undefined')return
  try{
    const im=await new T.ImageLoader().loadAsync('/shared/design/finishes.webp')
    const w=Math.floor(im.width/2),h=Math.floor(im.height/2)
    for(const [name,[cx,cy]] of Object.entries(finishes)){
      const tile=document.createElement('canvas')
      tile.width=w-12;tile.height=h-12
      const ctx=tile.getContext('2d')
      ctx.drawImage(im,w*cx+6,h*cy+6,w-12,h-12,0,0,w-12,h-12)
      const rgba=ctx.getImageData(0,0,w-12,h-12).data
      const avg=new T.Vector3()
      let count=0
      for(let i=0;i<rgba.length;i+=32){
        avg.x+=rgba[i];avg.y+=rgba[i+1];avg.z+=rgba[i+2];count++
      }
      avg.divideScalar(count*255)
      const tex=new T.CanvasTexture(tile)
      // This is a relative reflectance and height field. The underlying
      // material already supplies the selected colour in linear space.
      tex.colorSpace=T.NoColorSpace
      tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping
      tex.anisotropy=4
      maps.set(name,{tex,avg})
    }
  }catch(error){console.warn('Using procedural surface finishes',error)}
}

export function dress(mat,name){
  const info=finishes[name]
  mat.userData.finish=name
  mat.roughness=info[5]
  const sample=maps.get(name)
  if(!sample)return mat
  const {tex,avg}=sample
  mat.map=mat.bumpMap=tex
  mat.bumpScale=info[4]
  const before=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+'-oiled-'+name
  mat.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer)
    shader.uniforms.meanDye={value:avg}
    shader.fragmentShader='uniform vec3 meanDye;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 dye=texture2D(map,vMapUv).rgb;
      vec3 reflectance=dye/max(vec3(.01),meanDye);
      diffuseColor.rgb*=clamp(vec3(.83)+(reflectance-1.)*${name==='plaster'?'.24':'1.11'},.2,1.4);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+(reflectance.g-1.)*.29,.28,1.);
    `)
  }
  return mat
}

// UV lengths are in metres. A vertical post, a cross rail and an end-deck
// board must each run the grain in the direction of their longest axis.
export function mill(g,m,x=0,y=0,z=0){
  const kind=m.userData.finish
  if(!kind)return g
  const [,,a,b]=finishes[kind]
  const {position:p,uv,normal:n}=g.attributes
  g.computeBoundingBox()
  const size=g.boundingBox.getSize(new T.Vector3())
  const shift=x*.57+z*.81+y*.72
  for(let i=0;i<p.count;i++){
    const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i))
    let u=0,v=1
    if(ax>=ay&&ax>=az)u=2
    else if(ay>=az)v=2
    if(kind==='timber'&&size.getComponent(u)<size.getComponent(v))[u,v]=[v,u]
    uv.setXY(i,p.getComponent(i,u)/a+shift,p.getComponent(i,v)/b+shift*3.31)
  }
  return g
}
export function eased(w,h,d,material,x,y,z){
  const radius=Math.min(.009,.14*Math.min(w,h,d))
  return mill(new RoundedBoxGeometry(w,h,d,1,radius),material,x,y,z)
}

// A 3 mm arris catches the low sun. The same bevel follows the full board,
// including the two sides facing into the dark drainage joint.
export function plank(length,width,lift,shade,seed,pitch=.136){
  const half=width*.5,bevel=.003,points=[],uv=[],colour=[],index=[]
  const profile=[[-half,-lift,.42],[-half,-bevel,.65],[-half+.001,-.001,.91],[-half+bevel,0,1],
    [half-bevel,0,1],[half-.001,-.001,.88],[half,-bevel,.59],[half,-lift,.35]]
  // Only the soft contact shadow varies along the full-length arris.
  // Use a closer spacing on decking near chair feet than on cladding.
  const n=Math.ceil(length/pitch)
  for(let j=0;j<=n;j++){
    const x=length*(j/n-.5)
    for(const [z,y,c] of profile){
      const i=points.length/3
      points.push(x,y,z)
      const v=c*shade(x,z)
      colour.push(v,v,v)
      uv.push(x/1.54+seed*.417,(z+y)/.64+seed*.278)
      if(j&&i%8)index.push(i-9,i-8,i-1,i-8,i,i-1)
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,values,num] of [['position',points,3],['color',colour,3],['uv',uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(values,num))
  g.setIndex(index);g.computeVertexNormals()
  return g
}

// Batch repeated static trim after placement so each finish can be drawn
// once per pass. Reflections and instanced, animated foliage stay separate.
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export function batchTrim(group){
  const batches=new Map()
  for(const mesh of group.children){
    if(!mesh.isMesh||mesh.isInstancedMesh||mesh.material.transparent||!mesh.castShadow)continue
    const g=mesh.geometry,key=mesh.material.id+'/'+Object.keys(g.attributes).sort().join(',')+'/'+!!g.index
    if(!batches.has(key))batches.set(key,[])
    batches.get(key).push(mesh)
  }
  for(const parts of batches.values()){
    if(parts.length<3)continue
    const merged=mergeGeometries(parts.map(part=>{
      part.updateMatrix()
      return part.geometry.clone().applyMatrix4(part.matrix)
    }))
    if(!merged)continue
    const mesh=new T.Mesh(merged,parts[0].material)
    mesh.receiveShadow=mesh.castShadow=true
    group.add(mesh)
    for(const part of parts){
      part.geometry.dispose()
      group.remove(part)
    }
  }
}
