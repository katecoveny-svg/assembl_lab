// The gallery owns the canvas, timing and visibility. Share the editable
// studio's planting, joinery, pool construction and refracting water.
import * as T from 'three'
import {daylight,poolSurface,cacheMirror} from '../../shared/garden/surface.mjs?v=studio5'
import {bush,outdoors} from '../../shared/garden/coast.mjs?v=studio5'
import {initial,outline,endDeck,boardPitch} from '../../nz-planting-studio/garden-pool/src/model.mjs'
import {pavilion} from '../../nz-planting-studio/garden-pool/src/pavilion.mjs?v=studio5'
import {poolCoping,poolLinerWalls} from '../../nz-planting-studio/garden-pool/src/edge.mjs?v=studio5'
import {borderStock} from '../../nz-planting-studio/garden-pool/src/border.mjs?v=studio5'
import {groundShade} from '../../nz-planting-studio/garden-pool/src/roots.mjs'
import {batchTrim,dress,eased,loadFinishes,plank} from '../../nz-planting-studio/garden-pool/src/craft.mjs?v=studio5'

let sheet
// The two previews use the same six CPU-side specimens. Reusing their
// typed arrays avoids regenerating every leaf when the pointer returns.
// Each card still releases its GL buffers and programs on abort.
const specimens=new Map(),wind={value:0}
const idle=()=>new Promise(resolve=>setTimeout(resolve,0))
const stopped=()=>{}

// One instanced specimen per species at gallery scale. The foliage, including
// the folded flax blades, retains its wind shader and seed-specific shape.
async function plantBeds(root,s,pool,signal){
  const ferns=[[-5.69,-2.9],[-5.9,-.65],[-5.54,1.69]]
  const beds=new Map([
    ['Mamaku',ferns],
    ['Harakeke',[[-5.58,-3.55],[-5.62,-1.48],[-5.36,.46],[-5.3,2.6]]],
    ['Bougainvillea',Array.from({length:pool?8:4},(_,i)=>[-3.87+i*.97,-4.74])],
    ['Marlborough rock daisy',pool?[[-4.98,1.35],[-4.96,.35],[-4.99,-.69]]:
      s.items.filter(a=>a.type==='Marlborough rock daisy'&&a.x<3.1&&a.z>1.98).map(a=>[a.x,a.z])],
    ['Carex testacea',[
      [-5.05,-2.86],[-5.02,-1.6],[-5.07,-.15],[-4.94,1.77],
      ...(pool?[]:s.items.filter(a=>a.type==='Carex testacea'&&a.z<3.6).map(a=>[a.x,a.z]))
    ]]
  ])
  beds.set('Hebe',[
    [-5.02,-3.67],[-5.12,-2.03],[-5.05,-.67],[-5.15,.73],[-5.25,2.16],
    ...(pool?[]:[[-3.59,3.64],[-2.24,3.69],[-.93,3.59],[.43,3.77],[1.21,3.85],[2.4,3.93]])
  ])
  const pose=new T.Object3D()
  for(const [type,sites] of beds){
    await idle()
    if(signal.aborted)return
    const seed=type==='Mamaku'?13:14
    if(!specimens.has(type))specimens.set(type,borderStock(type,seed,s.month,wind))
    for(const {geometry,material,local} of specimens.get(type)){
      const batch=new T.InstancedMesh(geometry,material,sites.length)
      sites.forEach(([x,z],i)=>{
        const scale=.96+.12*Math.cos(i*12.37+z*7.31)
        pose.position.set(x,type==='Bougainvillea'?.30:0,z)
        pose.rotation.y=i*2.4+.81*x
        pose.scale.set(scale,scale+.15*Math.sin(3.72*i+z),scale)
        pose.updateMatrix()
        batch.setMatrixAt(i,pose.matrix.multiply(local))
      })
      batch.castShadow=batch.receiveShadow=true
      root.add(batch)
    }
  }
}

function build(root,s,pool){
  const finishes=new Map()
  function finish(color,wood=false){
    const kind=wood===true?'timber':wood
    const key=color+'-'+kind
    if(!finishes.has(key)){
      const m=new T.MeshStandardMaterial({color,roughness:.75})
      finishes.set(key,kind?dress(m,kind):m)
    }
    return finishes.get(key)
  }
  function add(g,m,x=0,y=0,z=0){
    const part=new T.Mesh(g,m)
    part.position.set(x,y,z)
    part.castShadow=part.receiveShadow=true
    root.add(part)
    return part
  }
  const box=(x,y,z,w,h,d,m)=>add(eased(w,h,d,m,x,y,z),m,x,y,z)
  const ring=outline(s),points=ring.map(([x,z])=>new T.Vector2(x,-z))
  const footprint=new T.Shape(points)
  const site=new T.Shape([[-21,-21],[21,-21],[21,21],[-21,21]].map(([x,z])=>new T.Vector2(x,z)))
  site.holes.push(new T.Path(points))
  const lawn=finish('#6a7543')
  const soil=groundShade(s.items,s.age)
  lawn.map=soil
  lawn.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      float contact=texture2D(map,clamp(vec2(vMapUv.x,-vMapUv.y)/20.+.5,0.,1.)).r;
      diffuseColor.rgb*=contact*mix(vec3(.46,.37,.27),vec3(1.),contact);
    `)
  }
  add(new T.ShapeGeometry(site),lawn).rotation.x=-Math.PI/2
  const lime=finish('#e7dbc8','plaster')
  box(-6.55,1.02,-1.66,.2,2.04,7.42,lime)
  box(-6.55,2.06,-1.66,.25,.07,7.48,lime)
  box(-5.54,.85,-4.99,2,1.7,.12,lime)
  bush(add,Array.from({length:11},(_,i)=>[-11.52+.69*Math.sin(i*3.4),-.59,-8+i*1.9,2.33,3.05+Math.sin(i*4)]),327,true)
  const {offset,run}=endDeck(s)
  const board=finish('#b19c80',true)
  board.vertexColors=true
  for(let i=0;i<s.endBoards;i++){
    const g=plank(run,boardPitch-.004,.042,x=>.88+.12*Math.sin(2.51*x+i),i)
    add(g,board,-offset-(i+.5)*boardPitch,.059,0).rotation.y=Math.PI/2
  }
  for(let i=0;i<8;i++)box((i-3.5)*.875,.02,-1.992,.869,.06,.225,finish('#d2c5ae','limestone'))
  pavilion(s,{add,box,finish})
  const pane=add(new T.PlaneGeometry(s.house,s.height),new T.MeshStandardMaterial({
    color:0x879a9c,roughness:.074,metalness:.56,transparent:true,depthWrite:false,opacity:.32
  }),0,s.height*.5,-4.985)
  pane.castShadow=false
  const liner=finish(pool?'#b7c3bd':'#689788')
  add(new T.ShapeGeometry(footprint),liner,0,-s.depth-.055,0).rotation.x=-Math.PI/2
  const wall=poolLinerWalls(s,ring,liner),coping=poolCoping(s,ring,finish('#d7cdb7'))
  add(wall.geometry,wall.material).castShadow=false
  add(coping.geometry,coping.material)
  if(pool){
    const cove=new T.MeshBasicMaterial({color:0xffd99e})
    box(0,s.height-.087,-4.1,s.house+.19,.023,.037,cove)
    for(const x of [-2.61,2.61]){
      const lamp=new T.PointLight(0xffad62,15,6.5,2)
      lamp.position.set(x,s.height-.27,-4.19)
      root.add(lamp)
    }
  }
  batchTrim(root)
  const water=poolSurface(new T.ShapeGeometry(footprint),s)
  water.rotation.x=-Math.PI/2
  water.position.y=-.055
  water.getRenderTarget().setSize(384,216)
  root.add(water)
  return water
}

function lighting(scene,renderer,pool){
  const sun=daylight(scene)
  outdoors(scene,renderer)
  const hemi=scene.children.find(o=>o.isHemisphereLight)
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8})
  sun.shadow.camera.updateProjectionMatrix()
  sun.position.set(-7,pool?3.4:5.8,6.4)
  sun.color.setHex(pool?0xffab71:0xffe5c2)
  sun.intensity=pool?.86:3.86
  hemi.color.setHex(pool?0x92b2f1:0xd9f1ff)
  hemi.intensity=pool?.58:1.06
  scene.environmentIntensity=pool?.12:.34
  scene.fog.color.setHex(pool?0x7f8fab:0xc7d7d6)
  scene.fog.density=.032
  if(pool){
    const sky=scene.children.find(o=>o.isMesh)
    sky.material.fragmentShader=sky.material.fragmentShader.replace('#include <colorspace_fragment>',`
      vec3 dusk=mix(vec3(.87,.389,.203),vec3(.037,.074,.183),smoothstep(-.06,.45,n.y));
      gl_FragColor.rgb=dusk*(.53+.33*cover);
      #include <colorspace_fragment>
    `)
  }
  return sun
}

function release(scene,renderer){
  const materials=new Set(),textures=new Set(),geometries=new Set()
  scene.traverse(o=>{
    if(o.isInstancedMesh||o.isReflector)o.dispose()
    if(o.shadow)o.shadow.dispose()
    if(o.geometry)geometries.add(o.geometry)
    if(o.material&&!o.isReflector)materials.add(o.material)
  })
  for(const m of materials){
    for(const value of Object.values(m))if(value?.isTexture)textures.add(value)
    m.dispose()
  }
  for(const g of geometries)g.dispose()
  for(const t of textures)t.dispose()
  scene.environment?.dispose()
  scene.clear()
  renderer?.dispose()
}

export async function start(kind,canvas,signal){
  if(signal.aborted)return stopped
  const pool=kind==='pool'
  const s=initial()
  if(pool){s.light='Dusk';s.lining='Porcelain'}
  const scene=new T.Scene(),root=new T.Group()
  const camera=new T.PerspectiveCamera(pool?45:38,canvas.width/canvas.height,.06,100)
  scene.add(root)
  let renderer,disposed=false,resolveStop
  const cancelled=new Promise(resolve=>{resolveStop=resolve})
  function dispose(){
    if(disposed)return
    disposed=true
    signal.removeEventListener('abort',dispose)
    resolveStop()
    release(scene,renderer)
  }
  signal.addEventListener('abort',dispose,{once:true})
  try{
    sheet??=loadFinishes()
    await Promise.race([cancelled,Promise.all([sheet,plantBeds(root,s,pool,signal)])])
    if(disposed)return stopped
    const water=build(root,s,pool)
    const uniforms=water.material.uniforms
    cacheMirror(water,camera)
    await idle()
    if(disposed)return stopped
    renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
    renderer.shadowMap.enabled=true
    renderer.shadowMap.autoUpdate=false
    renderer.shadowMap.needsUpdate=true
    renderer.toneMapping=T.NeutralToneMapping
    renderer.toneMappingExposure=pool?1.06:.94
    const sun=lighting(scene,renderer,pool)
    uniforms.sunward.value.copy(sun.position).normalize()
    uniforms.awning.value.set(-5+s.deck-.66,1.775,1)
    uniforms.daylightFactor.value=pool?.16:1
    uniforms.poolLights.value=pool?1:0
    if(!pool)uniforms.lining.value.setHex(0x679f90)
    let w=canvas.width,h=canvas.height,reflectedAt=-Infinity
    return function draw(t){
      if(disposed)return
      if(!canvas.width||!canvas.height)return
      if(w!==canvas.width||h!==canvas.height){
        w=canvas.width
        h=canvas.height
        renderer.setViewport(0,0,w,h)
        camera.aspect=w/h
        camera.updateProjectionMatrix()
        reflectedAt=-Infinity
      }
      const pan=Math.sin(t*.37),sway=Math.sin(t*.52)
      if(pool){
        // Ease from the last sunlight into the pool's evening light study.
        const dusk=.5+.5*Math.sin(t*.39)
        uniforms.daylightFactor.value=.32-.23*dusk
        uniforms.poolLights.value=.47+.53*dusk
        sun.intensity=1.52-1.05*dusk
        scene.environmentIntensity=.18-.09*dusk
        camera.position.set(2.66+.96*pan,1.13+.23*sway,1.63+.18*Math.cos(t*.37))
        camera.lookAt(-.55+.37*pan,.38,-1.65)
      }else{
        camera.position.set(3.98+.61*pan,1.04+.14*sway,2.72+.17*Math.cos(t*.37))
        camera.lookAt(.79+.32*pan,.46,2.04-.23*pan)
      }
      // The planar reflection redraws the garden a second time. Limit the
      // extra pass on small cards while surface optics still move every frame.
      if(w>512||Math.abs(t-reflectedAt)>=1/12){
        water.userData.invalidate()
        reflectedAt=t
      }
      uniforms.time.value=t*.96
      wind.value=t*1.22
      renderer.render(scene,camera)
    }
  }catch(error){
    dispose()
    throw error
  }
}
