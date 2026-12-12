import {pavilion} from './pavilion.mjs'
import {terrain} from './terrain.mjs'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {daylight,material,poolSurface,glazing,cacheMirror} from '../../../shared/garden/surface.mjs'
import {nursery} from './specimens.mjs'
import {outline,species} from './model.mjs'

export function garden(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(50,1,.08,110)
  const controls=new OrbitControls(camera,canvas)
  controls.maxPolarAngle=1.51
  controls.maxDistance=32
  controls.minDistance=1
  const sun=daylight(scene)
  const group=new T.Group()
  const plants=nursery()
  scene.add(group)
  const finishes=new Map()
  function finish(color,wood=false){
    if(!finishes.has(color)) finishes.set(color,material(color,wood))
    return finishes.get(color)
  }
  let water,pane,dirty=true,ready=false,current='Garden'
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    dirty=true
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  function view(name){
    current=name
    const narrow=camera.aspect<1
    const views={
      Garden:narrow?[3.85,1.52,3.25]:[3.96,1.38,3.09],
      Pool:[-3.5,1.1,2.6],Plan:[0,18,.01],Deck:[-3,1.5,-3.6]
    }
    camera.position.set(...views[name])
    camera.fov=name==='Plan'?(narrow?94:62):narrow?63:56
    camera.updateProjectionMatrix()
    controls.target.set(0,name==='Garden'?.53:0,name==='Garden'?-.88:0)
    controls.update()
    dirty=true
  }
  view(current)
  controls.addEventListener('change',()=>dirty=true)
  function add(geo,mat,x,y,z){
    const mesh=new T.Mesh(geo,mat)
    mesh.position.set(x,y,z)
    mesh.castShadow=mesh.receiveShadow=true
    group.add(mesh)
    return mesh
  }
  function box(x,y,z,w,h,d,mat){
    return add(new T.BoxGeometry(w,h,d),mat,x,y,z)
  }
  function flat(shape,mat,x,y,z){
    const mesh=add(new T.ShapeGeometry(shape),mat,x,y,z)
    mesh.rotation.x=-Math.PI/2
    return mesh
  }
  function rebuild(s){
    water?.dispose()
    pane?.dispose()
    group.traverse(o=>{
      if(o.isInstancedMesh){o.dispose();return}
      o.geometry?.dispose()
      if(o.material && ![...finishes.values()].includes(o.material)) o.material.dispose()
    })
    group.clear()
    const ring=outline(s), coords=ring.map(([x,z])=>new T.Vector2(x,-z))
    const shape=new T.Shape(coords)
    const ground=new T.Shape([[-35,-35],[35,-35],[35,35],[-35,35]].map(v=>new T.Vector2(...v)))
    ground.holes.push(new T.Path(coords.map(v=>v.clone().add(new T.Vector2(s.x,-s.z)))))
    flat(ground,finish('#666338'),0,0,0)
    const stone=finish(s.stone==='Limestone'?'#ddceb5':'#989895')
    const liner=finish('#69bcca')
    flat(shape,liner,s.x,-s.depth-.055,s.z)
    ring.forEach(([x,z],i)=>{
      const [u,v]=ring[(i+1)%ring.length], w=Math.hypot(x-u,z-v)
      const dx=s.x+(x+u)/2,dz=s.z+(z+v)/2
      const angle=-Math.atan2(v-z,u-x)
      box(dx,-s.depth/2-.03,dz,w,.06+s.depth,.035,liner).rotation.y=angle
      const extended=s.shape==='Rectangle'&&v===z?w+.42:w
      const pieces=Math.ceil(extended/.75)
      for(let j=0;j<pieces;j++){
        const t=(j+.5)/pieces-.5
        box(dx+(u-x)*t*extended/w,.026,dz+(v-z)*t*extended/w,extended/pieces-.004,.075,.42,stone).rotation.y=angle
      }
    })
    if(s.shape!=='Oval'&&s.shelf) box(s.x+(s.shelf-s.length)/2,-.37,s.z,s.shelf,.07,s.width,stone)
    water=poolSurface(new T.ShapeGeometry(shape),s.depth)
    water.rotation.x=-Math.PI/2
    water.position.set(s.x,-.055,s.z)
    group.add(water)
    pane=glazing(s.house,s.height)
    group.add(pane)
    for(const reflector of [water,pane])cacheMirror(reflector,camera)
    pavilion(s,{box,add,finish})
    terrain(s,{box,add,finish})
    const surfaces={Moss:'#49622e',Lawn:'#83a456',Gravel:'#ae9b83',Paving:'#dacfb9',Pond:'#346c71'}
    plants.fill(group,s)
    for(const {x,z,type} of s.items)if(!species.includes(type)){
      box(x,.009,z,.5,.018,.5,finish(surfaces[type]))
    }
    sun.position.z=1.4+Math.cos(s.month*Math.PI/6)*3
    renderer.shadowMap.needsUpdate=true
    dirty=true
  }
  function pick(x,y){
    const ray=new T.Raycaster(), r=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height),camera)
    return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3())
  }
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let last=0
  function frame(t){
    if(!ready||document.hidden||(!dirty&&(reduce.matches||t-last<65))) return
    if(!reduce.matches) water.material.uniforms.time.value=t*.00055
    if(dirty){water.userData.invalidate();pane.userData.invalidate()}
    renderer.render(scene,camera)
    last=t
    dirty=false
  }
  async function start(s){
    await new Promise(resolve=>setTimeout(resolve,0))
    rebuild(s)
    await renderer.compileAsync(scene,camera)
    ready=true
    frame(0)
    canvas.style.visibility='visible'
    renderer.setAnimationLoop(frame)
  }
  return {start,rebuild,view,pick,controls}
}
