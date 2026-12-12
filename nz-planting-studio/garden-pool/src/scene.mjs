import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {daylight,material,poolSurface} from '../../../shared/garden/surface.mjs'
import {plant} from '../../../shared/garden/plants.mjs'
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
  scene.add(group)
  const finishes=new Map()
  function finish(color,wood=false){
    if(!finishes.has(color)) finishes.set(color,material(color,wood))
    return finishes.get(color)
  }
  let water,dirty=true,ready=false,current='Garden'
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
      Garden:narrow?[3.7,1.7,5.8]:[4.4,1.65,5.1],
      Pool:[-3.5,1.1,2.6],Plan:[0,18,.01],Deck:[-3,1.5,-3.6]
    }
    camera.position.set(...views[name])
    camera.fov=name==='Plan'?(narrow?94:62):narrow?65:52
    camera.updateProjectionMatrix()
    controls.target.set(0,name==='Garden'?.9:0,name==='Garden'?-1.5:0)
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
    group.traverse(o=>{
      o.geometry?.dispose()
      if(o.material && ![...finishes.values()].includes(o.material)) o.material.dispose()
    })
    group.clear()
    const ring=outline(s), coords=ring.map(([x,z])=>new T.Vector2(x,-z))
    const shape=new T.Shape(coords)
    const ground=new T.Shape([[-35,-35],[35,-35],[35,35],[-35,35]].map(v=>new T.Vector2(...v)))
    ground.holes.push(new T.Path(coords.map(v=>v.clone().add(new T.Vector2(s.x,-s.z)))))
    flat(ground,finish('#829455'),0,0,0)
    const stone=finish(s.stone==='Limestone'?'#ddceb5':'#989895')
    const liner=finish('#69bcca')
    flat(shape,liner,s.x,-s.depth-.055,s.z)
    ring.forEach(([x,z],i)=>{
      const [u,v]=ring[(i+1)%ring.length], w=Math.hypot(x-u,z-v)
      const dx=s.x+(x+u)/2,dz=s.z+(z+v)/2
      const angle=-Math.atan2(v-z,u-x)
      box(dx,-s.depth/2-.03,dz,w,.06+s.depth,.035,liner).rotation.y=angle
      const pieces=Math.ceil(w/.75)
      for(let j=0;j<pieces;j++){
        const t=(j+.5)/pieces-.5
        box(dx+(u-x)*t,.026,dz+(v-z)*t,w/pieces-.004,.075,.38,stone).rotation.y=angle
      }
    })
    if(s.shape!=='Oval'&&s.shelf) box(s.x+(s.shelf-s.length)/2,-.37,s.z,s.shelf,.07,s.width,stone)
    water=poolSurface(new T.ShapeGeometry(shape),s.depth)
    water.rotation.x=-Math.PI/2
    water.position.set(s.x,-.055,s.z)
    group.add(water)
    const wood=finish(s.finish==='Cedar'?'#a07049':'#463c36',true)
    const black=finish('#302e29'), glass=new T.MeshStandardMaterial({color:0x557379,roughness:.2,metalness:.24})
    const n=Math.ceil(s.deck/.14)
    for(let i=0;i<n;i++) box(0,.045,-5+(i+.5)*s.deck/n,s.house,.09,s.deck/n-.005,wood)
    const h=s.height,w=s.house,d=s.span
    box(0,h/2,-5-d,w,h,.1,wood)
    for(const sign of [-1,1]) box(sign*w/2,h/2,-5-d/2,.1,h,d,wood)
    box(0,h/2,-5,w,h,.04,glass)
    box(0,h+.14,-5-d/2,w+1,.2,d+1.9,black)
    box(0,h,-5-d/2,w+.95,.09,d+1.85,wood)
    for(let i=0;i<=7;i++) box(w*(i/7-.5),h/2,-4.94,.066,h,.09,black)
    for(let i=0;i<22;i++) box(i*.084-w/2,h/2,-4.78,.052,h,.18,wood)
    for(let i=0;i<42;i++) box(-10+i*.5,1,-10,.49,2,.08,wood)
    const surfaces={Moss:'#49622e',Lawn:'#83a456',Gravel:'#ae9b83',Paving:'#dacfb9',Pond:'#346c71'}
    s.items.forEach(({type,x,z},i)=>{
      if(species.includes(type)){
        const item=plant(type,i,s.age,s.month)
        item.position.set(x,0,z)
        group.add(item)
      }else box(x,.009,z,.5,.018,.5,finish(surfaces[type]))
    })
    sun.position.z=5+Math.cos(s.month*Math.PI/6)*3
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
    renderer.render(scene,camera)
    last=t
    dirty=false
  }
  async function start(s){
    rebuild(s)
    await renderer.compileAsync(scene,camera)
    ready=true
    frame(0)
    canvas.style.visibility='visible'
    renderer.setAnimationLoop(frame)
  }
  return {start,rebuild,view,pick,controls}
}
