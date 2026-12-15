import * as T from 'three'

// The two offscreen views are a few hundred pixels across. Weld subpixel
// vertices there. The main lens, raycaster, rig, texture coordinates and
// shadow geometry stay on the full mesh, including during a brush stroke.
export function reflectionMesh(g,step){
  const p=g.attributes.position
  if(!p||g.morphAttributes?.position||g.userData?.keepFull)return g
  const n=g.index?.count??p.count
  if(n<2900||n%3||g.groups?.length||!p.array||p.itemSize!==3||p.isInterleavedBufferAttribute||
    !Number.isFinite(step)||step<=0||g.drawRange.start!==0||g.drawRange.count!==Infinity)return g
  const index=g.index?.array,points=p.array
  const cells=new Map(),mapped=new Uint32Array(p.count)
  for(let i=0;i<p.count;i++){
    const x=Math.round(points[3*i]/step),y=Math.round(points[3*i+1]/step),z=Math.round(points[3*i+2]/step)
    if(!(Math.max(Math.abs(x),Math.abs(y),Math.abs(z))<16384))return g
    const cell=(x*32768+y)*32768+z
    const prev=cells.get(cell)
    if(prev===undefined){cells.set(cell,i);mapped[i]=i}
    else mapped[i]=prev
  }
  const reduced=[]
  for(let i=0;i<n;i+=3){
    const a=mapped[index?index[i]:i],b=mapped[index?index[i+1]:i+1],c=mapped[index?index[i+2]:i+2]
    if(a!==b&&b!==c&&a!==c)reduced.push(a,b,c)
  }
  // Retain thin structures rather than erasing an entire surface.
  if(reduced.length>n*.86||reduced.length<30)return g
  const proxy=new T.BufferGeometry()
  for(const [key,v] of Object.entries(g.attributes))proxy.setAttribute(key,v)
  proxy.setIndex(reduced)
  if(!g.boundingSphere)g.computeBoundingSphere()
  proxy.boundingSphere=g.boundingSphere
  const free=()=>{proxy.dispose();g.removeEventListener('dispose',free)}
  g.addEventListener('dispose',free)
  return proxy
}

export function reflectionViews(...roots){
  const simplified=new WeakMap()
  function reduce(g,dist){
    let proxy=simplified.get(g)
    if(!proxy){proxy=reflectionMesh(g,dist);simplified.set(g,proxy)}
    return proxy
  }
  return function install(mirror){
    const before=mirror.onBeforeRender
    mirror.onBeforeRender=function(...args){
      const hidden=[],changed=[]
      try{
        for(const root of roots)root.traverseVisible(mesh=>{
          if(!mesh.isMesh||mesh.isSkinnedMesh||mesh.isReflector||mesh.material?.transparent||mesh.material?.isShaderMaterial)return
          if(mesh.userData.lowGrass){mesh.visible=false;hidden.push(mesh);return}
          const geometry=mesh.geometry
          const next=reduce(geometry,mesh.isInstancedMesh?(mesh.userData.owned?.095:.048):.034)
          if(next!==geometry){
            changed.push([mesh,geometry]);mesh.geometry=next
          }
        })
        return before.apply(this,args)
      }finally{
        for(const [mesh,g] of changed)mesh.geometry=g
        for(const mesh of hidden)mesh.visible=true
      }
    }
  }
}
