// Metres. Keep each selectable product independent from the shell so both
// the design studio and the furniture-only delivery view use the same model.
import {workshop} from './workshop.mjs'
import {subfloor,pavilion,reed} from './pavilion.mjs?v=depth5'
import {seating} from './upholstery.mjs'
import {setting} from './setting.mjs'
import {gallery} from './gallery.mjs'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {interior} from '../../architecture/house/src/interior.mjs'
import {surfaces} from '../../architecture/house/src/coastal-surfaces.mjs'
import {joinery} from './joinery.mjs'
import {products} from '../shared/coastal.mjs'
import {coast} from './coast.mjs?v=grove3'
import {lighting as roomLighting} from './lighting.mjs?v=depth5'

const v=(...xyz)=>new T.Vector3(...xyz), up=v(0,1,0)
const keys=['sofa','chair','rug','table','throw','lamp']
const study={type:'Coastal house',width:14,length:8,height:3.15,lights:[.6,.6,.4],cove:.34,fabric:'Ivory wool',timber:'Oak',stone:'Travertine'}
const finish=(color,roughness=.74)=>new T.MeshStandardMaterial({color,roughness})
export const points=[[4.91,.70,-3.1],[2.17,.47,-3.49],[3.286,.015,-3.642],[3.82,.392,-2.30],[4.687,.63,-1.224],[5.07,1.37,-5.14]]

// Combine repeated static geometry per material *within* each product only.
// The model remains selectable, and the loose items can leave for delivery.
function batch(group){
  const bins=new Map()
  for(const o of group.children){
    if(o.children.length||!o.isMesh)continue
    const m=o.material
    // The contact masks share a texture, colour and blending operation.
    // Their opacity varies per footprint. Leave other glass and cloth alone.
    const contact=m.transparent&&m.isMeshBasicMaterial&&!m.depthWrite&&m.alphaMap&&o.renderOrder===-1
    if(m.transparent&&!contact)continue
    const surface=contact?'contact:'+m.alphaMap.uuid+':'+m.color.getHexString():m.uuid
    const key=[o.userData.assembly,!!o.userData.floorLocked,surface,o.renderOrder,o.castShadow,o.receiveShadow,!!o.geometry.index,Object.keys(o.geometry.attributes).sort()].join(':')
    if(!bins.has(key))bins.set(key,[])
    bins.get(key).push(o)
  }
  for(const items of bins.values()){
    if(items.length<2)continue
    const base=items[0],contact=base.material.transparent
    const geometries=items.map(o=>{
      o.updateMatrix()
      // Cloning a RoundedBoxGeometry first constructs another rounded box.
      // The merge needs only its finished attributes, not a new primitive.
      const g=new T.BufferGeometry().copy(o.geometry).applyMatrix4(o.matrix)
      if(contact){
        const rgba=new Float32Array(g.attributes.position.count*4).fill(1)
        for(let i=3;i<rgba.length;i+=4)rgba[i]=o.material.opacity
        g.setAttribute('color',new T.BufferAttribute(rgba,4))
      }
      return g
    })
    const merged=mergeGeometries(geometries,false)
    if(!merged)continue
    const surface=contact?base.material.clone():base.material
    if(contact){surface.vertexColors=true;surface.opacity=1}
    const mesh=new T.Mesh(merged,surface)
    mesh.renderOrder=base.renderOrder
    mesh.castShadow=base.castShadow;mesh.receiveShadow=base.receiveShadow
    if(base.userData.assembly)mesh.userData.assembly=base.userData.assembly
    if(base.userData.floorLocked)mesh.userData.floorLocked=true
    group.add(mesh)
    for(const o of items){group.remove(o);o.geometry.dispose()}
  }
}

export function buildRoom(invalidate,atelier,embedded=false){
  const scene=new T.Scene()
  scene.background=new T.Color(0x98afb8)
  const shell=new T.Group(),pieces={},bounds=[],colour=[],stones=[]
  shell.name='architecture'
  scene.add(shell)
  let identifier=0
  const part=(name,...materials)=>{
    bounds.push({start:shell.children.length,name})
    for(const m of materials)m.name=name
  }
  const add=(g,m,x=0,y=0,z=0)=>{
    const o=new T.Mesh(g,m)
    o.position.set(x,y,z)
    o.castShadow=o.receiveShadow=!m.transparent
    o.name='detail-'+ ++identifier
    shell.add(o);return o
  }
  const box=(x,y,z,w,h,d,m)=>add(new T.BoxGeometry(w,h,d),m,x,y,z)
  const rod=(a,b,r,m)=>{
    const start=v(...a),end=v(...b),dir=end.clone().sub(start)
    const mesh=add(new T.CylinderGeometry(r,r,dir.length(),12),m)
    mesh.position.lerpVectors(start,end,.5)
    mesh.quaternion.setFromUnitVectors(up,dir.normalize())
    return mesh
  }
  const palette=surfaces(study,invalidate)
  const oak=palette.veneer
  const plan={...study}
  const kit=interior(plan,{invalidate,add,box,rod,finish,oak,part})
  const c=workshop({root:shell,add,box,rod,kit,palette,part,invalidate})
  subfloor(c)
  atelier?.begin({shell,plan,palette,add,box,rod,kit,invalidate})
  let lighting
  c.assembly('kitchen',()=>{lighting=joinery({root:shell,add,box,rod,room:kit,palette,atelier})})
  const shade=reed(c,points[5])
  const library=gallery(c)
  const {glides,pad}=seating(c)
  const house=pavilion(c,pad,embedded)
  setting(c)
  atelier?.gallery()
  const items=[...shell.children]
  for(const [i,{start,name}] of bounds.entries()){
    if(!name)continue
    const group=pieces[name]=new T.Group()
    group.name=name
    group.userData.index=keys.indexOf(name)
    scene.add(group)
    for(const o of items.slice(start,bounds[i+1]?.start)){
      group.add(o)
      if(name==='throw'&&o.isMesh)o.material.name='throw'
    }
    group.traverse(o=>{
      const m=o.material
      if(!m)return
      if(name==='table'&&m.name==='table'){
        const {uv,position}=o.geometry.attributes
        for(let j=0;j<position.count;j++)uv.setXY(j,.5+position.getX(j)/1.2,.5+position.getZ(j)/1.2)
        stones.push(o)
      }
      if(m.name!==name||name==='table'||colour.some(item=>item.m===m))return
      const idx=group.userData.index
      const original=m.color.clone()
      const tint=name==='rug'?new T.Color(0xd4b994):new T.Color(products[idx].options[0][1])
      colour.push({idx,m,original,ratio:original.clone().multiply(new T.Color(1/tint.r,1/tint.g,1/tint.b))})
    })
    batch(group)
  }
  // The levellers follow the sofa through assembly. The delivery view
  // removes non-mesh helpers, including these room-specific feet.
  const pads=new T.Group()
  pads.name='floor-level extensions'
  for(const foot of glides){
    const pad=new T.Mesh(new T.CylinderGeometry(.026,.026,.015,18),c.felt)
    pad.position.copy(foot);pad.position.y=.0075
    pad.castShadow=pad.receiveShadow=true;pads.add(pad)
  }
  pieces.sofa.add(pads)
  // Static shell, not including any independent product or shadow.
  batch(shell)
  atelier?.bind(scene)
  const {setSky,tide}=coast(scene,invalidate)
  const sky=new T.HemisphereLight(0xf4f8ff,0xeac69c,1.24)
  const soft=new T.DirectionalLight(0xffeddb,.54)
  soft.position.set(-2,4,-1)
  const sun=new T.DirectionalLight(0xffe6c4,2.88)
  sun.target.position.set(0,1.48,-2.38)
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(Math.min(innerWidth,innerHeight)<600?1024:2048)
  Object.assign(sun.shadow.camera,{near:.4,far:25})
  sun.shadow.normalBias=.008;sun.shadow.bias=-.00024;sun.shadow.radius=3
  const lamp=new T.PointLight(0xffac5c,1.41,4.2,1.84)
  lamp.position.set(5.07,1.361,-5.14)
  const spill=new T.SpotLight(0xffc890,.85,5.72,.815,.9,1.64)
  spill.position.set(5.17,2.821,-2.866)
  spill.target.position.set(6.644,1.452,-2.87)
  scene.add(sky,sun,sun.target,lamp,spill,spill.target,soft)
  const irradiance=roomLighting(scene,invalidate,embedded)
  const slabs=[palette]
  const stone=i=>slabs[i]??=surfaces({...study,stone:['Travertine','Marble','Basalt'][i]},invalidate)
  // Let the ordinary room open at once. For deliberate A/B proofs and
  // filming, wait for the actual selected maps so a one-pixel placeholder
  // cannot be mistaken for a different finish halfway through.
  async function prepare(states,signal,strict=false){
    const materials=[palette.veneer,...states.map(s=>stone(s.f3).slab),...(atelier?.prepare(states)??[])]
    const maps=materials.flatMap(m=>[m.map,m.normalMap,m.roughnessMap]).filter(Boolean)
    // Cap a missing print or textile the same way as the scanned finishes.
    // A failed tile must not silently enter a strict capture as a placeholder.
    if(strict)maps.push(...Object.values(c.painted))
    // A cold shader compilation can block image callbacks for much longer
    // than the transfer. Count normal waits in full, discount a blocked turn
    // and still place a wall-clock limit on an unresponsive connection.
    const limit=performance.now()+45000
    let budget=15000
    while(maps.some(t=>!(t.image?.width>1))){
      signal?.throwIfAborted()
      const start=performance.now()
      if(start>limit||budget<=0||maps.some(t=>t.userData.loadFailed))throw Error('Material maps unavailable')
      await new Promise(resolve=>setTimeout(resolve,90))
      budget-=Math.min(500,performance.now()-start)
    }
    // A tiled export must never acquire extra bounce light between tiles.
    // Interactive pairs are painted together in one uninterrupted call.
    const roomReady=Promise.all([irradiance.ready,c.ready])
    if(strict)await roomReady
    else await Promise.race([roomReady,new Promise(resolve=>setTimeout(resolve,4200))])
    signal?.throwIfAborted()
  }
  // These fine yarns are line segments. Match their unlit material to the
  // lower dusk illumination and restore the exact base on either day view.
  const fringes=[],evening=new T.Color(.214,.172,.181)
  for(const piece of [pieces.rug,pieces.throw])for(const line of piece.children){
    if(line.isLineSegments)fringes.push([line.material,line.material.color.clone()])
  }
  let currentLight=-1,currentRug
  function update(s){
    const fittings=atelier?.apply(s)
    const changes=s.light!==currentLight||s.rug!==currentRug||!!fittings
    for(const {idx,m,original,ratio} of colour){
      const f=s['f'+idx]
      if(f===0)m.color.copy(original)
      else m.color.set(products[idx].options[f][1]).multiply(ratio)
      if(m.sheenColor)m.sheenColor.copy(m.color).lerp(new T.Color(0xfff0d2),.21).multiplyScalar(.7)
      if(idx===5){m.roughness=[.36,.52,.43][f];m.metalness=[.64,.49,.72][f]}
      if(idx===0||idx===1){
        // Vary the size of the yarn relief and the soft grazing highlight.
        m.roughness=(idx===0?[.89,.94,.78]:[.47,.59,.53])[f]
        m.bumpScale=(idx===0?[.00086,.00104,.00061]:[.00035,.00041,.00037])[f]
        if(m.sheen!==undefined){
          m.sheen=(idx===0?[.26,.32,.19]:[.08,.13,.11])[f]
          m.sheenRoughness=(idx===0?[.81,.77,.63]:[.73,.84,.79])[f]
        }
      }
    }
    const p=stone(s.f3)
    for(const m of stones){
      if(m.material===p.slab)continue
      m.material=p.slab
      const {position,uv}=m.geometry.attributes
      for(let j=0;j<position.count;j++)uv.setXY(j,.5+position.getX(j)/p.stonePitch,.5+position.getZ(j)/p.stonePitch)
      uv.needsUpdate=true
    }
    irradiance(s,p.slab)
    pads.visible=pieces.rug.visible=!!s.rug
    for(const k of ['sofa','chair','table','throw','nest'])pieces[k].position.y=s.rug?0:-.015
    if(s.rug!==currentRug){
      for(const o of pieces.sofa.children)if(o.userData.floorLocked)o.position.y=s.rug?0:.015
    }
    const i=s.light
    if(i!==currentLight){
      setSky(i)
      for(const [edge,base] of fringes){
        edge.color.copy(base)
        if(i===1)edge.color.multiply(evening)
      }
      lighting(i);library(i);house(i)
      sky.color.setHex([0xe5f2ff,0x768bd1,0xffffff][i])
      sky.groundColor.setHex([0xe2be94,0xce885b,0xe7e6e2][i])
      sky.intensity=[embedded?1.42:1.53,1.02,2.57][i]
      soft.color.setHex([0xe6f1ff,0xb6bdd6,0xffffff][i])
      soft.intensity=[embedded?.38:.57,.41,1.12][i]
      sun.color.setHex([embedded?0xffe8cb:0xffe3c1,0xff9c52,0xe6f0fd][i])
      sun.intensity=[embedded?4.49:4.18,2.69,.52][i]
      // Fit the sun's orthographic camera to the whole pavilion, including
      // the west wall and eaves, at each of the three solar elevations.
      const dir=v(...[[.19,.465,1],[.435,.093,1],[.54,.86,1]][i]).normalize()
      sun.position.copy(sun.target.position).addScaledVector(dir,12.3)
      const horiz=Math.hypot(dir.x,dir.z)
      const width=(7.25*dir.z+5.98*dir.x)/horiz
      const height=1.76*horiz+dir.y*(7.25*dir.x+5.98*dir.z)/horiz
      Object.assign(sun.shadow.camera,{left:-width,right:width,top:height,bottom:-height})
      sun.shadow.camera.updateProjectionMatrix()
      spill.intensity=[embedded?1.27:.58,4.61,0][i]
      currentLight=i
    }
    currentRug=s.rug
    lamp.intensity=s.lamp?[1.18,2.86,.94][i]:0
    shade(i,s.lamp)
    return changes
  }
  return {scene,shell,pieces,update,tide,prepare}
}
