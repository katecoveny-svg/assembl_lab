import {outdoors} from '../../../shared/garden/coast.mjs'
import {groundShade} from './roots.mjs'
import {floorHeight} from './clearance.mjs'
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
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(50,1,.08,110)
  const controls=new OrbitControls(camera,canvas)
  controls.maxPolarAngle=1.51
  controls.maxDistance=32
  controls.minDistance=1
  const sun=daylight(scene)
  outdoors(scene,renderer)
  const group=new T.Group()
  const plants=nursery()
  scene.add(group)
  const finishes=new Map()
  function finish(color,wood=false){
    if(!finishes.has(color)) finishes.set(color,material(color,wood))
    return finishes.get(color)
  }
  let design,water,pane,dirty=true,ready=false,current='Garden'
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.fov=current==='Plan'?(w<h?94:62):w<h?63:56
    camera.updateProjectionMatrix()
    dirty=true
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  function view(name){
    current=name
    const narrow=camera.aspect<1
    const views={
      Garden:narrow?[4.35,1.68,3.17]:[4.6,1.52,3.0],
      Pool:[2.9,.64,1.26],Plan:[0,18,.01],Deck:[3.84,1.58,-2.15]
    }
    camera.position.set(...views[name])
    camera.fov=name==='Plan'?(narrow?94:62):narrow?63:56
    camera.updateProjectionMatrix()
    controls.target.set(name==='Garden'?-.65:0,name==='Garden'?.63:.35,name==='Garden'?-.76:0)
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
  const shade={value:null}
  function rebuild(s){
    design=s
    water?.dispose()
    pane?.dispose()
    group.traverse(o=>{
      if(o.isInstancedMesh){o.dispose();if(!o.userData.owned)return}
      o.geometry?.dispose()
      if(o.material && ![...finishes.values()].includes(o.material)) o.material.dispose()
    })
    group.clear()
    const ring=outline(s), coords=ring.map(([x,z])=>new T.Vector2(x,-z))
    const shape=new T.Shape(coords)
    const ground=new T.Shape([[-35,-35],[35,-35],[35,35],[-35,35]].map(v=>new T.Vector2(...v)))
    ground.holes.push(new T.Path(coords.map(v=>v.clone().add(new T.Vector2(s.x,-s.z)))))
    const lawn=finish('#65813b')
    shade.value?.dispose()
    shade.value=groundShade(s.items,s.age)
    lawn.onBeforeCompile=shader=>{
      shader.uniforms.rootShade=shade
      shader.fragmentShader='uniform sampler2D rootShade;\n'+shader.fragmentShader
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 p=vMapUv;
        float tuft=texture2D(map,p*.28).r;
        float mottling=texture2D(map,p*.03).r;
        float soil=texture2D(rootShade,vec2(p.x,-p.y)/20.+.5).r;
        diffuseColor.rgb*=mix(vec3(.57,.42,.38),vec3(1.),soil)*soil;
        diffuseColor.rgb*=clamp(.85+2.7*(tuft-.83)+3.7*(mottling-.83),.43,1.35);
      `)
    }
    flat(ground,lawn,0,0,0)
    const stone=finish(s.stone==='Limestone'?'#dfdfd7':'#989895')
    const liner=finish(({Porcelain:'#f2f1db',Basalt:'#365361',Cobalt:'#407ad1'})[s.lining]??'#50bac7')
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
    if(s.shape!=='Oval'&&s.shelf) box(s.x+(s.shelf-s.length)/2,-.37,s.z,s.shelf,.07,s.width,liner)
    water=poolSurface(new T.ShapeGeometry(shape),s)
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
    if(!reduce.matches) water.material.uniforms.time.value=t*.00072
    if(dirty){
      const floor=floorHeight(design,camera.position,controls.target)
      if(camera.position.y<floor){camera.position.y=floor;camera.lookAt(controls.target)}
      water.userData.invalidate();pane.userData.invalidate()
    }
    renderer.render(scene,camera)
    last=t
    dirty=false
  }
  async function start(s){
    await new Promise(resolve=>setTimeout(resolve,0))
    await plants.prepare(s)
    rebuild(s)
    await renderer.compileAsync(scene,camera)
    ready=true
    frame(0)
    canvas.style.visibility='visible'
    renderer.setAnimationLoop(frame)
  }
  return {start,rebuild,view,pick,controls}
}
