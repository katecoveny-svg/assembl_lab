import {studioLight} from '../../../shared/design/optics.mjs?v=1'
import {loadFinishes,dress,eased,batchTrim} from './craft.mjs?v=studio5'
import {outdoors} from '../../../shared/garden/coast.mjs?v=studio5'
import {groundShade} from './roots.mjs'
import {poolCoping,poolLinerWalls} from './edge.mjs?v=studio5'
import {floorHeight} from './clearance.mjs'
import {pavilion} from './pavilion.mjs?v=studio5'
import {terrain} from './terrain.mjs?v=studio5'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {daylight,material,poolSurface,glazing,cacheMirror} from '../../../shared/garden/surface.mjs?v=studio5'
import {nursery} from './specimens.mjs?v=studio5'
import {outline,species} from './model.mjs'

export function garden(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  renderer.toneMapping=T.NeutralToneMapping
  renderer.toneMappingExposure=.93
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(50,1,.08,110)
  const lightPass=studioLight(T,renderer,scene,camera,new URLSearchParams(location.search).get('lighting')!=='direct')
  const controls=new OrbitControls(camera,canvas)
  controls.maxPolarAngle=1.51
  controls.maxDistance=32
  controls.minDistance=1
  const sun=daylight(scene)
  outdoors(scene,renderer)
  const sky=scene.children.find(o=>o.isMesh&&o.material.isShaderMaterial)
  const lightStudy={value:0}
  if(sky){
    sky.material.uniforms.late=lightStudy
    sky.material.fragmentShader='uniform float late;\n'+sky.material.fragmentShader.replace(
      '#include <colorspace_fragment>',`
      float evening=smoothstep(1.,2.,late);
      vec3 haze=mix(vec3(1.08,.82,.6),vec3(.16,.4,.66),smoothstep(-.02,.5,n.y));
      float clearSky=1.-smoothstep(.48,.66,cover);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,min(late,1.)*(.19+.52*clearSky));
      vec3 afterglow=mix(vec3(.69,.265,.127),vec3(.032,.078,.176),smoothstep(-.04,.41,n.y));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,afterglow*(.63+.42*cover),evening);
      #include <colorspace_fragment>
    `)
  }
  const group=new T.Group()
  const plants=nursery()
  scene.add(group)
  const finishes=new Map()
  function finish(color,wood=false){
    const kind=wood===true?'timber':wood
    const key=color+'-'+kind
    if(!finishes.has(key)){
      const m=material(color,kind==='timber')
      if(kind)dress(m,kind)
      finishes.set(key,m)
    }
    return finishes.get(key)
  }
  let design,water,pane,dirty=true,ready=false,current='Garden'
  function field(name,portrait){
    if(name==='Plan')return portrait?94:62
    if(name==='Border')return portrait?54:38
    if(name==='Terrace')return portrait?61:45
    return portrait?63:56
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.fov=field(current,w<h)
    camera.updateProjectionMatrix()
    dirty=true
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  function view(name){
    current=name
    const narrow=camera.aspect<1
    const {x,z,width:w,length:l,shape,shelf}=design??{x:0,z:0,width:3.4,length:7}
    const lip=shape==='Oval'||!shelf?l*.24:l*.5-shelf
    const centre=design?.house>=7?1.775:0
    const deck=design?.deck??2.9,back=-5+deck-1.08
    const sunbeds=deck>=2.5
    const views={
      Terrace:sunbeds?[centre+1.84,1.09,back+1.99]:[.66,1.58,-3.42+deck],
      Garden:narrow?[4.35,1.68,3.17]:[4.6,1.52,3.0],
      Pool:[x+l*(shape==='L'?.095:.39),.67,z+w*.29],Shallows:[x-lip+1.27,1.16,z+w*.183],Plan:[0,18,.01],Deck:[3.84,1.58,-2.15],Border:[3.97,1.08,2.72]
    }
    camera.position.set(...views[name])
    camera.fov=field(name,narrow)
    camera.updateProjectionMatrix()
    controls.target.set(name==='Garden'?-.65:0,name==='Garden'?.63:.35,name==='Garden'?-.76:0)
    if(name==='Pool')controls.target.set(x-l*.15,.056,z-w*.09)
    if(name==='Shallows')controls.target.set(x-lip,-.23,z-w*.04)
    if(name==='Border')controls.target.set(1,.47,2.12)
    if(name==='Terrace'){
      if(sunbeds)controls.target.set(centre-.23,.57,back-.30)
      else controls.target.set(-.39,1.13,-5.43)
    }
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
    return add(eased(w,h,d,mat,x,y,z),mat,x,y,z)
  }
  function flat(shape,mat,x,y,z){
    const mesh=add(new T.ShapeGeometry(shape),mat,x,y,z)
    mesh.rotation.x=-Math.PI/2
    return mesh
  }
  const shade={value:null}
  function rebuild(s){
    const moved=design&&['x','z','width','length','shape','shelf'].some(k=>s[k]!==design[k])
    const layout=design&&(s.deck!==design.deck||s.house!==design.house)
    design=s
    if(layout&&current==='Terrace')view(current)
    if(moved&&['Shallows','Pool'].includes(current))view(current)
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
    const lawn=finish('#78834f')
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
    const stone=finish(s.stone==='Limestone'?'#d7cdb7':'#656761')
    const liner=finish(({Porcelain:'#f2f1db',Basalt:'#365361',Cobalt:'#407ad1'})[s.lining]??'#50bac7')
    flat(shape,liner,s.x,-s.depth-.055,s.z)
    const walls=poolLinerWalls(s,ring,liner)
    add(walls.geometry,walls.material,s.x,0,s.z).castShadow=false
    const rim=poolCoping(s,ring,stone)
    add(rim.geometry,rim.material,s.x,0,s.z)
    if(s.shape!=='Oval'&&s.shelf) box(s.x+(s.shelf-s.length)/2,-.37,s.z,s.shelf,.07,s.width,liner)
    water=poolSurface(new T.ShapeGeometry(shape),s)
    if(s.deck>=2.5)water.material.uniforms.awning.value.set(-5+s.deck-1.08+.42,s.house>=7?1.775:0,1)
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
    // Light studies, not a prediction of solar position at the parcel.
    const dusk=s.light==='Dusk'
    const late=s.light==='Late sun'||dusk
    const ambient=scene.children.find(o=>o.isHemisphereLight)
    ambient.intensity=dusk?.37:1.10
    ambient.color.setHex(dusk?0x87a9e6:0xd9f1ff)
    if(dusk){
      const strip=new T.MeshBasicMaterial({color:0xffcf87})
      box(0,s.height-.087,-4.1,s.house+.19,.021,.037,strip)
      for(const d of [-1,1]){
        const x=d*s.house*.29
        const lamp=new T.PointLight(0xffad62,10,6.5,2)
        lamp.position.set(x,s.height-.27,-4.19)
        group.add(lamp)
        box(x,s.height-.078,-4.52,.188,.023,.188,strip)
      }
      water.material.uniforms.daylightFactor.value=.085
      water.material.uniforms.poolLights.value=1
    }
    const season=Math.cos(s.month*Math.PI/6)
    lightStudy.value=dusk?2:late?1:0
    sun.position.set(late?-7:6,late?4.8+season:10,late?6.4:1.4+season*3)
    sun.color.setHex(late?0xffd69a:0xfff6eb)
    sun.intensity=dusk?.36:late?4.29:3.22
    scene.environmentIntensity=dusk?.07:late?.29:.38
    water.material.uniforms.sunward.value.copy(sun.position).normalize()
    if(s.lining==='Lagoon')water.material.uniforms.lining.value.setHex(late?0x568677:0x68bcb4)
    batchTrim(group)
    renderer.shadowMap.needsUpdate=true
    dirty=true
  }
  function pick(x,y){
    const ray=new T.Raycaster(), r=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height),camera)
    return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3())
  }
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const gl=renderer.getContext()
  let pending=null
  let last=0,elapsed=0,previous=null,paused=false
  const still=document.createElement('button')
  still.id='still-motion'
  still.textContent='Still'
  function updateMotion(){
    previous=null
    still.hidden=reduce.matches
    still.setAttribute('aria-pressed',String(paused))
  }
  still.onclick=()=>{paused=!paused;updateMotion()}
  reduce.addEventListener('change',updateMotion)
  document.addEventListener('visibilitychange',updateMotion)
  updateMotion()
  function frame(t){
    if(!ready||document.hidden||(!dirty&&(paused||reduce.matches||t-last<65))) return
    // Do not queue idle animation behind an unfinished frame. Never wait
    // synchronously for the GPU, or hold up camera and editing changes.
    if(pending){
      if(!dirty&&gl.clientWaitSync(pending,0,0)===gl.TIMEOUT_EXPIRED)return
      gl.deleteSync(pending)
      pending=null
    }
    if(!paused&&!reduce.matches){
      if(previous!==null)elapsed+=Math.min(.12,(t-previous)*.001)
      previous=t
      water.material.uniforms.time.value=elapsed*.72
      plants.wind.value=elapsed
    }
    if(dirty){
      const floor=floorHeight(design,camera.position,controls.target)
      if(camera.position.y<floor){camera.position.y=floor;camera.lookAt(controls.target)}
      water.userData.invalidate();pane.userData.invalidate()
    }
    lightPass()
    pending=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    last=t
    dirty=false
  }
  async function start(s){
    await new Promise(resolve=>setTimeout(resolve,0))
    await Promise.all([plants.prepare(s),loadFinishes()])
    rebuild(s)
    await renderer.compileAsync(scene,camera)
    ready=true
    frame(performance.now())
    previous=null
    canvas.parentNode.append(still)
    canvas.style.visibility='visible'
    renderer.setAnimationLoop(frame)
  }
  return {start,rebuild,view,pick,controls}
}
