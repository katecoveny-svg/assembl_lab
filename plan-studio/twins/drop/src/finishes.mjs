// Visual study only. Preserve the source geometry, texture transforms,
// material assignments and evidence fields for direct comparison.
export function finishFor(o,m){
  if(!m?.isMeshStandardMaterial||m.isShaderMaterial||m.isNodeMaterial||m.alphaTest>0)return
  const label=[o.name,o.userData?.kind,m.name].join(' ').toLowerCase()
  if(/glass|glaz|balustrade/.test(label)&&m.transparent&&m.opacity<.95)return 'glass'
  if(m.transparent||m.transmission||m.alphaMap)return
  if(/fabric|linen|chair|sofa|wool|squab|upholst/.test(label))return 'fabric'
  if(/steel|zinc|metal|aluminium|roof.?sheet|flashing/.test(label))return 'metal'
  if(/cedar|timber|deck.?board|wood|oak|plywood|weatherboard|pine|cladding/.test(label))return 'grain'
  return null
}

// A seamless height field, with small variations in timber fibre spacing.
export function relief(kind,u,v){
  const tau=2*Math.PI,x=tau*u,y=tau*v
  if(kind==='fabric')return .5+.21*Math.sin(76*x)*Math.cos(76*y)+.13*Math.cos(152*x)+.13*Math.cos(152*y)
  const ring=x*27+1.78*Math.sin(y+Math.cos(4*x))+.7*Math.sin(x*6+y*2)
  return .5+.19*Math.sin(ring)+.13*Math.sin(3*ring)+.12*Math.sin(131*x+Math.sin(2*y)*3)
}
export function reliefMap(CanvasTexture,kind){
  const c=document.createElement('canvas')
  c.width=c.height=512
  const ctx=c.getContext('2d'),img=ctx.createImageData(512,512)
  for(let j=0;j<512;j++)for(let i=0;i<512;i++){
    const n=Math.round(255*relief(kind,i/512,j/512))
    img.data.set([n,n,n,255],(j*512+i)*4)
  }
  ctx.putImageData(img,0,0)
  const map=new CanvasTexture(c)
  map.anisotropy=4
  map.wrapS=map.wrapT=1000 // Three.RepeatWrapping
  return map
}
export function finishStudy(root,makeMap){
  const entries=[],copies=new Map(),textures=new Map()
  root.traverse(o=>{
    if(!o.isMesh||!o.geometry)return
    const original=o.material
    const assign=m=>{
      const kind=finishFor(o,m)
      if(!kind)return m
      const reliefNeeded=(kind==='fabric'||kind==='grain')&&o.geometry.attributes?.uv&&!m.bumpMap&&!m.normalMap
      const key=m.uuid+kind+Boolean(reliefNeeded)
      if(copies.has(key))return copies.get(key)
      const n=m.clone()
      n.roughness={glass:.105,metal:.34,fabric:.91,grain:.63}[kind]
      n.metalness={glass:0,metal:.48,fabric:0,grain:0}[kind]
      if(kind==='glass')n.envMapIntensity=1.15
      if(kind==='fabric'&&n.isMeshPhysicalMaterial){
        n.sheen=.32
        n.sheenColor.copy(n.color)
        n.sheenRoughness=.82
      }
      if(reliefNeeded){
        if(!textures.has(kind))textures.set(kind,makeMap(kind))
        n.bumpMap=textures.get(kind)
        n.bumpScale=kind==='grain'?.0012:.00042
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
    for(const t of textures.values())t.dispose()
  }}
}
