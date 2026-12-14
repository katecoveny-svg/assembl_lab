// A card is a fixed route through the actual model. The Lab owns the clock,
// canvas dimensions and visibility. No local RAF, observers or input layer.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {createHouse} from '../../architecture/house/src/scene.mjs?v=labcards1'
import {initial,house,presets} from '../../architecture/house/src/model.mjs'
import {daylight,material} from '../../shared/garden/surface.mjs'
import {bush,outdoors} from '../../shared/garden/coast.mjs'
import {woodland} from '../../shared/garden/woodland.mjs'

const {sin,cos}=Math

function settings(kind){
  const s=initial()
  if(kind==='house')return {...s,wind:'Gusts',lights:presets.Dinner}
  Object.assign(s,house('Coastal house'),{cladding:'Charred timber',stone:'Travertine',
    terrace:'Clear',cove:.48,uplights:.42})
  if(kind==='summer')return {...s,summer:true,time:'Golden hour',lining:'Porcelain',
    weather:'Clear',louvres:'Half shade',grillLid:'Closed',outdoorTimber:'Smoked',bed:'Clear'}
  return {...s,time:'Dusk',pendant:'Nebula brass',lights:presets.Dinner}
}

function makeKit(renderer,scene,camera){
  const root=new T.Group(),sun=daylight(scene)
  outdoors(scene,renderer)
  const sky=scene.children.find(o=>o.isMesh),ambient=scene.children.find(o=>o.isHemisphereLight)
  scene.add(root)
  // Two shared grain textures suffice at card size.
  const mats=new Map(),samples=[]
  function finish(color,timber=false){
    const key=color+':'+timber
    if(!mats.has(key)){
      const sample=samples[+timber]??=material('#fff',timber)
      const m=sample.clone()
      m.color.set(color)
      mats.set(key,m)
    }
    return mats.get(key)
  }
  function add(g,m,x=0,y=0,z=0){
    const o=new T.Mesh(g,m)
    o.position.set(x,y,z)
    o.castShadow=o.receiveShadow=!m.transparent
    root.add(o)
    return o
  }
  const box=(x,y,z,w,h,d,m)=>add(new T.BoxGeometry(w,h,d),m,x,y,z)
  function rod(a,b,r,m){
    const p=new T.Vector3(...a),q=new T.Vector3(...b)
    const o=add(new T.CylinderGeometry(r,r,p.distanceTo(q),8),m,...p.clone().lerp(q,.5).toArray())
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize())
    return o
  }
  return {root,scene,camera,renderer,sun,ambient,sky,add,box,rod,finish}
}

function nativeBelt(add,tent){
  const trees=tent?
    [[-6,-.8,-4,3,5],[5.7,-.8,2,2.4,4.9],[7.2,-.8,-4,3.6,7.1],[-7,-.8,2,3.2,4.5]]:
    [[-8.1,-.39,2.6,2.1,4.8],[-9,-.39,-2.2,2.7,6.1]]
  woodland(add,trees)
  const under=[]
  if(tent){
    // Low banks continue behind the platform and hide the post feet.
    for(const side of [-1,1])under.push([side*4.48,-.76,-1,2.68,1.38],[side*2.31,-.83,3.44,1.62,.89])
    for(let i=-7;i<=7;i+=2){
      const x=i*1.05
      under.push([x,-.79,5+.55*cos(i*4),1.14,.56+.17*cos(i*2.7)])
      if(Math.abs(i)>3)under.push([x,-.79,2.8+.48*sin(i),1.31,1.14+.44*cos(i)])
    }
  }else{
    for(let i=0;i<8;i++)under.push([-4.51+.26*sin(i),-.39,5+i*.65,.93,.49+.17*cos(i)])
  }
  bush(add,under)
}

function frame(kind,camera,t){
  // The finite paths allow a conservative visibility sweep before upload.
  const x=sin(.38*t),d=sin(.28*t+.34)
  if(kind==='house'){
    camera.position.set(-2.08+1.49*x,2.92+.23*d,14.02-.6*d)
    camera.lookAt(.02,3.65,.38)
    camera.fov=43
  }else if(kind==='summer'){
    camera.position.set(2.18+1.24*x,2.26+.26*d,11.68-.37*d)
    camera.lookAt(-1.67+.19*x,1.32,2.56)
    camera.fov=41
  }else{
    camera.position.set(-1.11+.71*x,1.44+.074*d,-2.06-.25*d)
    camera.lookAt(-.59+.1*x,1.21,-5.84)
    camera.fov=43
  }
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}

// Collapse repeated static fixtures and cladding into one draw per finish.
// Dynamic objects, transparent surfaces and custom attributes stay separate.
function batch(root,terrace){
  const groups=new Map(),movable=new Set()
  if(terrace){
    terrace.set([0,.217])
    for(const o of root.children)if(Math.abs(o.rotation.x-.217)<.00001)movable.add(o)
    terrace.set(terrace.targets)
  }
  for(const o of root.children){
    if(!o.visible||!o.isMesh||o.children.length||o.isInstancedMesh||o.isReflector||movable.has(o))continue
    const g=o.geometry,m=o.material
    if(m.transparent||m.isShaderMaterial||!g.attributes.normal||!g.attributes.uv||Object.keys(g.attributes).length!==3)continue
    const key=m.uuid+'-'+o.castShadow+'-'+o.receiveShadow+'-'+Boolean(g.index)
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(o)
  }
  for(const group of groups.values()){
    if(group.length<3)continue
    const parts=group.map(o=>o.geometry.clone().applyMatrix4(o.matrixWorld))
    const geometry=mergeGeometries(parts)
    for(const part of parts)part.dispose()
    if(!geometry)continue
    const first=group[0],merged=new T.Mesh(geometry,first.material)
    merged.castShadow=first.castShadow
    merged.receiveShadow=first.receiveShadow
    root.add(merged)
    for(const o of group)o.removeFromParent()
  }
}

function simplify(kind,{root,camera,sun,renderer},model){
  const interior=kind==='interior-lighting',tent=kind==='house',mirrors=[]
  const frusta=[]
  for(const t of [0,4,10,12,16,20,26,30]){
    frame(kind,camera,t)
    camera.fov+=8
    camera.updateProjectionMatrix()
    frusta.push(new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)))
  }
  frame(kind,camera,0)
  root.updateMatrixWorld()
  const sphere=new T.Sphere()
  for(const o of root.children){
    if(o.isLight){
      if(o.isPointLight&&(o.intensity<.38||(interior?o.position.x>1.2:!tent&&o.position.z<-.1)))o.visible=false
      if(o.isRectAreaLight&&!interior)o.visible=false
    }
    if(o.isReflector){
      if(interior){o.visible=false;continue}
      o.getRenderTarget().setSize(256,144)
      mirrors.push(o)
      continue
    }
    if(!o.isMesh||o.children.length)continue
    if(o.isInstancedMesh){
      // Discard only those shore stones behind every camera in the route.
      if(o.geometry.type==='IcosahedronGeometry'&&o.count>100){
        const matrix=new T.Matrix4(),tint=new T.Color()
        let count=0
        for(let i=0;i<o.count;i++){
          o.getMatrixAt(i,matrix)
          sphere.center.setFromMatrixPosition(matrix)
          sphere.radius=.19
          if(matrix.getMaxScaleOnAxis()<.043||!frusta.some(f=>f.intersectsSphere(sphere)))continue
          if(o.instanceColor){o.getColorAt(i,tint);o.setColorAt(count,tint)}
          o.setMatrixAt(count++,matrix)
        }
        o.count=count
        o.computeBoundingSphere()
      }
      continue
    }
    const g=o.geometry
    if(!g.boundingSphere)g.computeBoundingSphere()
    sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld)
    const radius=sphere.radius,range=camera.position.distanceTo(sphere.center)
    // Suppress tiny accessories which cannot resolve at card scale.
    // Keep long narrow details such as mullions and railings.
    if(!frusta.some(f=>f.intersectsSphere(sphere))||radius<range*(interior?.006:.010)||
      (!interior&&!tent&&sphere.center.x< -3&&sphere.center.z+radius< -.28)||
      (!interior&&g.type==='LatheGeometry'&&range>8&&radius<.24)||
      (tent&&sphere.center.z+radius< -4.3)||
      (interior&&sphere.center.z-radius> -1.98)){
      o.visible=false
      continue
    }
    if(radius<range*.027)o.castShadow=false
  }
  batch(root,model.terrace)
  sun.shadow.mapSize.set(768,768)
  sun.shadow.radius=1.5
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  return mirrors
}

// Three materials carry shared image maps across studio rebuilds. Releasing
// their GPU allocations is safe: a retained source can upload again.
function release(scene,renderer){
  const textures=new Set(),geometries=new Set(),mats=new Set()
  scene.traverse(o=>{
    if(o.isReflector||o.isInstancedMesh)o.dispose()
    if(o.shadow)o.shadow.dispose()
    if(o.geometry)geometries.add(o.geometry)
    if(o.material)for(const m of [o.material].flat())mats.add(m)
  })
  for(const m of mats){
    for(const value of Object.values(m))if(value?.isTexture)textures.add(value)
    m.dispose()
  }
  if(scene.environment)textures.add(scene.environment)
  for(const t of textures)t.dispose()
  for(const g of geometries)g.dispose()
  for(const node of scene.children)if(node.isGroup)node.clear()
  scene.clear()
  renderer.dispose()
}

export async function start(kind,canvas,signal){
  signal.throwIfAborted()
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(43,canvas.width/canvas.height,.045,110)
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'})
  let disposed=false
  function stop(){
    if(disposed)return
    disposed=true
    signal.removeEventListener('abort',stop)
    release(scene,renderer)
  }
  signal.addEventListener('abort',stop,{once:true})
  try{
    const kit=makeKit(renderer,scene,camera)
    const tent=kind==='house',interior=kind==='interior-lighting'
    const model=createHouse({previewPlanting:()=>{if(!interior)nativeBelt(kit.add,tent)}})(settings(kind),kit)
    const mirrors=simplify(kind,kit,model)
    const lights=kit.root.children.filter(o=>o.isLight&&o.visible).map(o=>[o,o.intensity])
    const glow=new Map()
    if(interior)kit.root.traverse(o=>{
      const m=o.material
      if(m?.emissiveIntensity&&m.emissive?.getHex())glow.set(m,m.emissiveIntensity)
    })
    const base=kit.sun.intensity
    let previous=-Infinity,width=canvas.width,height=canvas.height
    function draw(t){
      if(disposed||signal.aborted)return
      if(width!==canvas.width||height!==canvas.height){
        width=canvas.width
        height=canvas.height
        renderer.setViewport(0,0,width,height)
      }
      camera.aspect=width/Math.max(1,height)
      frame(kind,camera,t)
      model.animate?.(t,false)
      if(model.terrace)model.terrace.set([0,.77+.61*sin(.57*t)])
      if(interior){
        const level=.65+.35*cos(t*.75)
        for(const [light,power] of lights)light.intensity=power*level
        for(const [m,power] of glow)m.emissiveIntensity=power*level
        kit.sun.intensity=base+.74*(1-level)
        kit.ambient.intensity=.32+.26*(1-level)
      }
      // Refresh the two small planar reflections at a lower cadence than
      // the pool ripples, canopy rotation, flying birds and wind uniforms.
      if(t-previous>.24||t<previous){
        for(const mirror of mirrors)mirror.userData.refresh=true
        if(model.terrace)renderer.shadowMap.needsUpdate=true
        previous=t
      }
      renderer.render(scene,camera)
    }
    draw(0)
    return draw
  }catch(error){
    stop()
    throw error
  }
}
