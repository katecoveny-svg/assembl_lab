// All interior coordinates are metres. Reuse the House studio's actual
// furniture and CC0 material maps, keeping product groups individually pickable.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {interior} from '../../architecture/house/src/interior.mjs'
import {surfaces} from '../../architecture/house/src/coastal-surfaces.mjs'
import {joinery} from './joinery.mjs'
import {products} from '../shared/coastal.mjs'
import {coast} from './coast.mjs'
import {lighting as roomLighting} from './lighting.mjs'

const v=(...xyz)=>new T.Vector3(...xyz), up=v(0,1,0)
const keys=['sofa','chair','rug','table','throw','lamp']
const study={type:'Coastal house',width:14,length:8,height:3.15,lights:[.6,.6,.4],cove:.34,fabric:'Ivory wool',timber:'Oak',stone:'Travertine'}
const finish=(color,roughness=.74)=>new T.MeshStandardMaterial({color,roughness})
export const points=[[4.91,.70,-3.1],[2.17,.47,-3.49],[3.95,.02,-1.24],[3.82,.392,-2.30],[4.18,.48,-1.51],[5.07,1.37,-5.14]]

// Combine repeated static geometry per material *within* each product only.
// The model remains selectable, and the loose items can leave for delivery.
function batch(group){
  const bins=new Map()
  for(const o of group.children){
    if(o.children.length||!o.isMesh||o.material.transparent)continue
    const key=[o.material.uuid,o.castShadow,o.receiveShadow,!!o.geometry.index,Object.keys(o.geometry.attributes).sort()].join(':')
    if(!bins.has(key))bins.set(key,[])
    bins.get(key).push(o)
  }
  for(const items of bins.values()){
    if(items.length<2)continue
    const base=items[0]
    const geometries=items.map(o=>{
      o.updateMatrix()
      return o.geometry.clone().applyMatrix4(o.matrix)
    })
    const merged=mergeGeometries(geometries,false)
    if(!merged)continue
    const mesh=new T.Mesh(merged,base.material)
    mesh.castShadow=base.castShadow;mesh.receiveShadow=base.receiveShadow
    group.add(mesh)
    for(const o of items){group.remove(o);o.geometry.dispose()}
  }
}

function architecture({add,box,rod,kit,oak}){
  const plaster=finish(0xc2b59f),bronze=finish(0x382e26,.46),teak=oak.clone()
  teak.color.lerp(new T.Color(0xeddec7),.22)
  const lining=teak.clone()
  lining.roughness=1
  lining.roughnessMap=null
  lining.normalScale.setScalar(.23)
  lining.color.setHex(0xd7e6f6).multiplyScalar(1.43)
  teak.roughness=1.0
  const outside=teak.clone()
  outside.roughnessMap=null
  outside.roughness=.82
  outside.color.multiplyScalar(.84)
  const shadowGap=finish(0x342723)
  box(3.34,2.901,-7.578,2.213,.089,.48,shadowGap)
  for(const z of [-.018,.011,.039,.069])box(0,.036,z,13.64,.015,.007,bronze)
  // Recessed downlight, angled at the painting. The emitter below and its
  // cylinder share the centre line at the ceiling.
  const trim=finish(0x2e2524,.36)
  add(new T.CylinderGeometry(.094,.094,.019,40),trim,5.038,2.945,-2.866)
  const aim=rod([5.028,2.957,-2.866],[5.151,2.839,-2.866],.056,trim)
  const beam=finish(0xffebbe)
  beam.emissive.setHex(0xffcf8d)
  const tip=add(new T.CylinderGeometry(.044,.044,.005,32),beam,5.152,2.838,-2.866)
  tip.quaternion.copy(aim.quaternion)
  box(0,1.49,-8.025,14,3,.105,plaster)
  box(-6.98,1.49,-4,.15,3,8,plaster)
  box(0,3.057,-3.9,14,.14,8.58,bronze)
  // Separate joints, with grain along the run of each board.
  for(let j=0;j<85;j++){
    const slat=box(0,2.979,-7.96+j*.1,13.92,.052,.089,lining)
    const uv=slat.geometry.attributes.uv
    for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getY(k)*.052+j*.192,uv.getX(k)*7.6+j*.311)
  }
  for(const x of [-6.86,-3.15,.15,3.81,6.8]){
    box(x,1.5,.039,.061,3,.116,bronze)
    box(x+.034,1.5,.082,.011,3,.034,teak)
  }
  box(0,.017,.02,14,.029,.097,bronze)
  box(0,2.883,.01,14,.145,.225,teak)
  for(let j=0;j<23;j++){
    const deck=box(0,-.045,.124+j*.144,14,.078,.14,outside)
    const uv=deck.geometry.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i)*.08+j*.481,uv.getX(i)*7.6+j*.245)
  }
  // Stacked linen, pleated along the wall at the open side of the room.
  const linen=kit.bone.clone()
  linen.side=T.DoubleSide;linen.roughness=.99
  for(const x of [6.48,-.72]){
    const g=new T.PlaneGeometry(.83,2.91,136,16),p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getY(i),phase=a*72+.24*b+.4*Math.sin(3*b+a*10)
      p.setXYZ(i,a*(1.04-.04*b),b+.004*Math.cos(phase),.078*Math.cos(phase)+.018*Math.sin(phase*2))
      g.attributes.uv.setXY(i,a*2.7,b*2.7)
    }
    g.computeVertexNormals()
    add(g,linen,x,1.49,-.245)
  }
  kit.planter(5.88,-.87,1.91)
  kit.shade(5.89,.002,-.86,1.48,1.1,.57)
}

function reed({part,add,rod,kit}){
  const [x,,z]=points[5]
  const stem=new T.MeshStandardMaterial({color:0xb99a6d,roughness:.36,metalness:.64})
  const shade=kit.bone.clone();shade.side=T.DoubleSide
  shade.emissive.set(0xffce8d);shade.emissiveIntensity=.6
  part('lamp',stem)
  kit.shade(x,0,z,.84,.81,.76)
  kit.turn(x,.0005,z,[[0,0],[.137,0],[.165,.006],[.171,.02],[.166,.034],[.106,.043],[.024,.044]],stem)
  rod([x,.042,z],[x,1.386,z],.014,stem)
  kit.turn(x,1.113,z,[[.018,0],[.027,.066],[.032,.105],[.021,.172],[.014,.228]],stem)
  const g=new T.CylinderGeometry(.144,.268,.349,208,22,true),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const a=Math.atan2(p.getX(i),p.getZ(i))
    const k=1+.012*Math.cos(52*a)+.018*Math.cos(9*p.getY(i))
    p.setXYZ(i,p.getX(i)*k,p.getY(i),p.getZ(i)*k)
    g.attributes.uv.setXY(i,a*.52,p.getY(i)*2.6)
  }
  g.computeVertexNormals()
  add(g,shade,x,1.391,z).castShadow=false
  for(const [y,r] of [[1.566,.144],[1.217,.268]]){
    add(new T.TorusGeometry(r,.0034,7,86),stem,x,y,z).rotation.x=Math.PI/2
  }
  for(let j=0;j<3;j++){
    const a=j*Math.PI*2/3
    rod([x,1.311,z],[x+.267*Math.sin(a),1.219,z+.267*Math.cos(a)],.0028,stem)
  }
  part()
  return shade
}

export function buildRoom(invalidate,atelier){
  const scene=new T.Scene()
  scene.background=new T.Color(0x98afb8)
  const shell=new T.Group(),pieces={},bounds=[],colour=[],stones=[]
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
  kit.floor(14,8,palette)
  atelier?.begin({shell,plan,palette,add,box,rod,kit,invalidate})
  architecture({add,box,rod,kit,oak})
  const lighting=joinery({root:shell,add,box,rod,room:kit,palette,atelier})
  const shade=reed({part,add,rod,kit})
  kit.lounge(2.66,-2.65,3.3,2.5,-1.37,1.22)
  atelier?.gallery()
  // Two of the four sofa glides sit outside the rectangular pile when
  // angled. Extend those feet all the way to the oak, including on a close-up.
  const pads=new T.Group(),glide=finish(0x342724)
  scene.add(pads)
  for(const i of [-1,1])for(const j of [-1,1]){
    const foot=v(i*1.525,0,j*.351).applyAxisAngle(up,-1.355).add(v(4.865,0,-2.78))
    if(Math.abs(foot.x-3.475)<=2.03&&Math.abs(foot.z+2.62)<=1.68)continue
    const pad=new T.Mesh(new T.CylinderGeometry(.022,.025,.015,16),glide)
    pad.position.copy(foot);pad.position.y=.0075
    pad.castShadow=pad.receiveShadow=true;pads.add(pad)
  }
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
  // Static shell, not including any independent product or shadow.
  batch(shell)
  atelier?.bind(scene)
  const {setSky,tide}=coast(scene)
  const sky=new T.HemisphereLight(0xf4f8ff,0xeac69c,1.24)
  const soft=new T.DirectionalLight(0xffeddb,.54)
  soft.position.set(-2,4,-1)
  const sun=new T.DirectionalLight(0xffe6c4,2.88)
  sun.target.position.set(2.57,1.33,-3.11)
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(Math.min(innerWidth,innerHeight)<600?1024:2048)
  Object.assign(sun.shadow.camera,{left:-6.25,right:6.25,top:5.77,bottom:-5.37,near:.5,far:25})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.008;sun.shadow.bias=-.00024;sun.shadow.radius=3
  const lamp=new T.PointLight(0xffac5c,1.41,4.2,1.84)
  lamp.position.set(5.07,1.361,-5.14)
  const spill=new T.SpotLight(0xffc890,.85,5.72,.815,.9,1.64)
  spill.position.set(5.17,2.821,-2.866)
  spill.target.position.set(6.644,1.452,-2.87)
  scene.add(sky,sun,sun.target,lamp,spill,spill.target,soft)
  const irradiance=roomLighting(scene,invalidate)
  const slabs=[palette]
  const stone=i=>slabs[i]??=surfaces({...study,stone:['Travertine','Marble','Basalt'][i]},invalidate)
  // Let the ordinary room open at once. For deliberate A/B proofs and
  // filming, wait for the actual selected maps so a one-pixel placeholder
  // cannot be mistaken for a different finish halfway through.
  async function prepare(states,signal,strict=false){
    const materials=[palette.veneer,...states.map(s=>stone(s.f3).slab),...(atelier?.prepare(states)??[])]
    const maps=materials.flatMap(m=>[m.map,m.normalMap,m.roughnessMap]).filter(Boolean)
    const deadline=performance.now()+15000
    while(maps.some(t=>!(t.image?.width>1))){
      signal?.throwIfAborted()
      if(performance.now()>deadline)throw Error('Material maps unavailable')
      await new Promise(resolve=>setTimeout(resolve,90))
    }
    // A tiled export must never acquire extra bounce light between tiles.
    // Interactive pairs are painted together in one uninterrupted call.
    if(strict)await irradiance.ready
    else await Promise.race([irradiance.ready,new Promise(resolve=>setTimeout(resolve,4200))])
    signal?.throwIfAborted()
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
        m.roughness=(idx===0?[.89,.94,.78]:[.86,.9,.93])[f]
        m.bumpScale=(idx===0?[.00082,.00104,.00042]:[.00048,.00055,.00064])[f]
        if(m.sheen!==undefined){
          m.sheen=(idx===0?[.19,.23,.11]:[.27,.29,.34])[f]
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
    const i=s.light
    if(i!==currentLight){
      setSky(i)
      lighting(i)
      sky.color.setHex([0xe5f2ff,0x768bd1,0xffffff][i])
      sky.groundColor.setHex([0xe2be94,0xce885b,0xe7e6e2][i])
      sky.intensity=[1.53,1.02,2.57][i]
      soft.color.setHex([0xe6f1ff,0xb6bdd6,0xffffff][i])
      soft.intensity=[.57,.41,1.12][i]
      sun.color.setHex([0xffe3c1,0xff9c52,0xe6f0fd][i])
      sun.intensity=[4.18,2.69,.52][i]
      sun.position.copy(sun.target.position).add(v(...[ [.19,.465,1],[.435,.093,1],[.54,.86,1] ][i]).normalize().multiplyScalar(11.5))
      spill.intensity=[.58,4.61,0][i]
      currentLight=i
    }
    currentRug=s.rug
    lamp.intensity=s.lamp?[1.18,2.86,.94][i]:0
    shade.emissiveIntensity=s.lamp?[.29,1.28,.27][i]:0
    return changes
  }
  return {scene,pieces,update,tide,prepare}
}
