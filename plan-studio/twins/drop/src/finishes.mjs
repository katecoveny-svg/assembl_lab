// Visual study only. Preserve the source geometry, texture transforms,
// material assignments and evidence fields for direct comparison.
export function finishFor(o,m){
  if(!m?.isMeshStandardMaterial||m.isShaderMaterial||m.isNodeMaterial||m.alphaTest>0)return
  const label=[o.name,o.userData?.kind,o.userData?.material,m.name].join(' ').toLowerCase()
  if(/glass|glaz|balustrade/.test(label)&&m.transparent&&m.opacity<.95)return 'glass'
  if(m.transparent||m.transmission||m.alphaMap)return
  if(/fabric|linen|chair|sofa|wool|squab|upholst/.test(label))return 'fabric'
  if(/concrete|terrazzo|mortar|stone|stucco|plaster|cement|rendered|paving/.test(label))return 'mineral'
  if(/steel|zinc|metal|aluminium|roof.?sheet|flashing/.test(label))return 'metal'
  if(/cedar|timber|deck.?board|wood|oak|plywood|weatherboard|pine|cladding|floor.?board|joinery|veneer/.test(label))return 'grain'
  return null
}

// Integer periods on each axis keep edges continuous, even under UV repeats.
function noise(u,v,w,h){
  const x=u*w,y=v*h,a=Math.floor(x),b=Math.floor(y)
  const smooth=t=>t*t*(3-2*t), fx=smooth(x-a),fy=smooth(y-b)
  function tap(i,j){
    let n=Math.imul(((i%w)+w)%w,1597334677)^Math.imul(((j%h)+h)%h,3812015801)
    n=Math.imul(n^(n>>>16),0x45d9f3b)
    return ((n^(n>>>16))>>>0)/4294967296
  }
  return (1-fy)*(tap(a,b)*(1-fx)+tap(a+1,b)*fx)+fy*(tap(a,b+1)*(1-fx)+tap(a+1,b+1)*fx)
}
export function relief(kind,u,v,compact=false){
  // Keep the tightest detail below Nyquist on the smaller phone texture.
  const pitch=compact?109:177
  const speck=noise(u,v,pitch,pitch)-.5
  if(kind==='mineral'){
    const pores=Math.max(0,noise(u,v,101,117)-.72)
    return .35+noise(u,v,7,6)*.18+noise(u,v,33,35)*.17+speck*.24-pores*1.35
  }
  if(kind==='metal')return .28+noise(u,v,4,pitch)*.36+noise(u,v,11,97)*.11+speck*.14
  if(kind==='fabric'){
    const x=2*Math.PI*60*u+noise(u,v,12,9)*.68,y=2*Math.PI*60*v+noise(u,v,8,16)*.68
    return .5+.21*Math.sin(x)*Math.sin(y)+.11*Math.cos(2*x)+.11*Math.cos(2*y)+speck*.14
  }
  // Wavy growth rings and elongated open pores share the same grain direction.
  const a=u+.034*noise(u,v,6,3)+.008*noise(u,v,12,7)
  // Slender pores interrupt growth rings. Integer cycles keep the grain
  // continuous across adjacent UV tiles, including the colour multiplier.
  const latewood=(.5+.5*Math.cos(a*(compact?58:86)*Math.PI))**4
  const pores=Math.max(0,noise(a,v,pitch,21)-.7)
  return .26+noise(a,v,21,3)*.25+noise(a,v,compact?107:172,8)*.33+speck*.11-latewood*.14-pores*.47
}
export function reliefMap(CanvasTexture,kind,compact=false){
  const size=compact?256:384
  function layer(){
    const c=document.createElement('canvas')
    c.width=c.height=size
    const ctx=c.getContext('2d'),img=ctx.createImageData(size,size)
    return {paint(i,value,rough=value){
      const d=img.data,p=i*4
      d[p]=d[p+2]=value*255
      d[p+1]=rough*255
      d[p+3]=255
    },finish(){
      ctx.putImageData(img,0,0)
      const map=new CanvasTexture(c)
      map.anisotropy=4
      map.wrapS=map.wrapT=1000 // Three.RepeatWrapping
      return map
    }}
  }
  const height=layer(),colour=layer()
  const contrast={grain:.83,fabric:.35,metal:.27,mineral:.55}[kind]
  const gain={grain:.38,fabric:.15,metal:.46,mineral:.32}[kind]
  for(let i=0;i<size*size;i++){
    const h=relief(kind,(i%size)/size,Math.floor(i/size)/size,compact)
    // Three samples red for bump and green for roughness. Dry recesses
    // diffuse light more than burnished ridges, independently of colour.
    height.paint(i,h,.92+(.5-h)*gain)
    // Linear reflectance multiplier, keeps the imported material's base hue.
    colour.paint(i,.98-(.71-h)*contrast)
  }
  return {height:height.finish(),colour:colour.finish()}
}
export function finishStudy(root,makeMap){
  const entries=[],copies=new Map(),textures=new Map()
  root.traverse(o=>{
    if(!o.isMesh||!o.geometry)return
    const original=o.material
    const assign=m=>{
      const kind=finishFor(o,m)
      if(!kind)return m
      const reliefNeeded=kind!=='glass'&&o.geometry.attributes?.uv&&!m.bumpMap&&!m.normalMap
      const key=m.uuid+kind+Boolean(reliefNeeded)
      if(copies.has(key))return copies.get(key)
      const n=m.clone()
      n.roughness={glass:.105,metal:.34,fabric:.91,grain:.63,mineral:.79}[kind]
      n.metalness={glass:0,metal:.48,fabric:0,grain:0,mineral:0}[kind]
      if(kind==='glass')n.envMapIntensity=1.15
      if(kind==='fabric'&&n.isMeshPhysicalMaterial){
        n.sheen=.32
        n.sheenColor.copy(n.color)
        n.sheenRoughness=.82
      }
      if(reliefNeeded){
        if(!textures.has(kind))textures.set(kind,makeMap(kind))
        const {height,colour}=textures.get(kind)
        n.bumpMap=height
        if(!n.map)n.map=colour
        if(!n.roughnessMap)n.roughnessMap=height
        n.bumpScale={grain:.0012,metal:.00011,mineral:.0018,fabric:.00042}[kind]
      }
      copies.set(key,n)
      return n
    }
    const study=Array.isArray(original)?original.map(assign):assign(original)
    if(Array.isArray(original)?study.some((m,i)=>m!==original[i]):study!==original)entries.push({o,original,study})
  })
  function show(enabled){
    for(const {o,original,study} of entries){
      if(o.material===(enabled?original:study))o.material=enabled?study:original
    }
  }
  return {count:entries.length,show,dispose(){
    show(false)
    for(const m of copies.values())m.dispose()
    for(const {height,colour} of textures.values()){height.dispose();colour.dispose()}
  }}
}
