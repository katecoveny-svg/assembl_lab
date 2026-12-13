import * as T from 'three'

// Local CC0 scans, loaded only for Coastal, and only for selected finishes.
// Share decoded images during edits. Keep a neutral texel on failure rather
// than blocking the studio or painting the joinery black while loading.
const maps=new Map()
function map(file,invalidate){
  if(!maps.has(file)){
    const normal=/-nor\.|_nrm\./.test(file),colour=/-diff\.|_col\./.test(file)
    const seed=document.createElement('canvas')
    seed.width=seed.height=1
    const c=seed.getContext('2d')
    c.fillStyle=normal?'#8080ff':colour?(file.includes('veneer')?'#a18267':'#e4d9be'):'#a4a4a4'
    c.fillRect(0,0,1,1)
    const t=new T.Texture(seed)
    if(colour)t.colorSpace=T.SRGBColorSpace
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.anisotropy=4
    t.needsUpdate=true
    const waiting=new Set()
    maps.set(file,{t,waiting})
    new T.ImageLoader().load(new URL('../materials/'+file,import.meta.url).href,img=>{
      t.dispose() // the immutable 1px WebGL allocation cannot be resized
      t.image=img
      t.needsUpdate=true
      for(const draw of waiting)draw()
      waiting.clear()
      maps.get(file).waiting=null
    },undefined,()=>{maps.get(file).waiting=null})
  }
  const entry=maps.get(file)
  if(invalidate)entry.waiting?.add(invalidate)
  return entry.t
}
export function surfaces(s,invalidate){
  const sample=(name,color,roughness,strength)=>new T.MeshStandardMaterial({
    color,roughness,map:map(name+'-diff.webp',invalidate),
    normalMap:map(name+'-nor.webp',invalidate),normalScale:new T.Vector2(strength,strength),
    roughnessMap:map(name+'-rough.webp',invalidate)
  })
  const oak=s.timber==='Oak',marble=s.stone==='Marble'
  const veneer=sample(oak?'oak_veneer_01':'walnut_veneer',oak?0xf6f1e7:0xc3ac9e,.88,.45)
  const slab=s.stone==='Basalt'?new T.MeshStandardMaterial():sample(marble?'Marble012':'Travertine009',marble?0xfffdf9:0xfaf9f6,marble?.88:.75,.38)
  if(s.stone==='Basalt'){
    // Reuse the existing CC0 granite proxy, cropping inside a single tile.
    const load=channel=>map('../../../configure/pool/textures/basalt_'+channel+'.webp',invalidate)
    slab.color.set(0x98999b)
    slab.map=load('col')
    slab.normalScale.set(.28,.28)
    slab.normalMap=load('nrm')
    slab.roughnessMap=load('arm')
    slab.roughness=.76
  }
  const pitch=oak?1.83:1.8
  const stonePitch=marble?2.2:s.stone==='Basalt'?27:1.2
  return {veneer,slab,pitch,stonePitch}
}
