import {frameStudy} from '../../../shared/design/frame-study.mjs'
import {coastalLight,contactShade,solarStudy} from '../../../shared/design/coastal-light.mjs?v=sky2'
import {studioLight} from '../../../shared/design/optics.mjs?v=garden-depth2'
import {loadFinishes,dress,eased,batchTrim} from './craft.mjs?v=atelier4'
import {outdoors} from '../../../shared/garden/coast.mjs?v=crown1'
import {groundShade} from './roots.mjs?v=atelier1'
import {turf} from './grounds.mjs'
import {reflectionViews} from './reflection.mjs'
import {wildlife} from './wildlife.mjs?v=flight1'
import {mosaic} from './book.mjs'
import {areaUnder,timber,timberTrim} from './strokes.mjs'
import {poolCoping,poolLinerWalls} from './edge.mjs?v=basin6'
import {floorHeight,cutaway} from './clearance.mjs?v=atelier1'
import {pavilion} from './pavilion.mjs?v=atelier4'
import {terrain,surrounds} from './terrain.mjs?v=dusk2'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {daylight,material,poolSurface,glazing,cacheMirror} from '../../../shared/garden/surface.mjs?v=basin6'
import {nursery,sprouting} from './specimens.mjs?v=dusk2'
import {outline,species,wideDeck} from './model.mjs'

export function garden(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
  const gl=renderer.getContext(),hint=gl.getExtension('WEBGL_debug_renderer_info')
  const software=!!(hint&&/SwiftShader|llvmpipe|softpipe|software rasterizer/i.test(gl.getParameter(hint.UNMASKED_RENDERER_WEBGL)))
  const compact=matchMedia('(max-width:700px)').matches
  const mobile=compact||matchMedia('(pointer:coarse)').matches
  const targetMs=1000/(mobile?30:55)
  let detail,travel,adaptive,slow=0,fast=0
  renderer.toneMapping=T.NeutralToneMapping
  renderer.toneMappingExposure=.93
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(50,1,.08,110)
  const portrait={focus:{value:0},software}
  const lightPass=studioLight(T,renderer,scene,camera,new URLSearchParams(location.search).get('lighting')!=='direct',portrait)
  const controls=new OrbitControls(camera,canvas)
  const study=frameStudy(canvas,controls)
  controls.maxPolarAngle=1.51
  controls.maxDistance=32
  controls.minDistance=1
  const sun=daylight(scene)
  const ambient=scene.children.find(o=>o.isHemisphereLight)
  const bounce=new T.DirectionalLight(0xfff2de,0)
  scene.add(bounce,bounce.target)
  outdoors(scene,renderer)
  if(software||mobile)sun.shadow.mapSize.set(1024,1024)
  const sky=scene.children.find(o=>o.isMesh&&o.material.isShaderMaterial)
  const lightStudy={value:0}
  if(sky){
    sky.material.uniforms.late=lightStudy
    sky.material.uniforms.gardenSun={value:sun.position}
    const source=sky.material.fragmentShader
    // Keep the shared sky's noise functions and its colour-management hook.
    sky.material.fragmentShader=source.slice(0,source.indexOf('void main()'))+`
    uniform float late;
    uniform vec3 gardenSun;
    void main(){
      vec3 ray=normalize(dir);
      vec3 key=normalize(gardenSun);
      float high=smoothstep(-.10,.72,ray.y);
      float facing=max(dot(ray,key),0.);
      float towards=max(dot(normalize(ray.xz+vec2(.00001)),normalize(key.xz)),0.);
      float dusk=smoothstep(1.,2.,late);
      float gold=min(late,1.)-dusk;
      float rim=exp(-9.*abs(ray.y-.015));
      // A cooler horizon on the side opposite the evening light.
      vec3 low=mix(vec3(.78,.869,.91),vec3(.79,.697,.611),gold);
      low=mix(low,vec3(.255,.335,.500),dusk);
      vec3 highSky=mix(vec3(.075,.298,.628),vec3(.104,.243,.476),gold);
      highSky=mix(highSky,vec3(.020,.066,.180),dusk);
      vec3 radiance=mix(low,highSky,pow(high,.67));
      radiance+=vec3(.64,.244,.096)*(gold*.64+dusk*.79)*rim*(.16+.84*towards*towards);
      // Light the cloud bank from the same direction as shadows and pool glints.
      vec2 p=ray.xz*vec2(1.37,1.87)/(max(ray.y,.015)+.134);
      float density=vapour(p);
      float edge=vapour(p+key.xz*.125);
      float scatter=clamp(.48+3.5*(density-edge),0.,1.);
      float cloud=smoothstep(.477,.682,density)*smoothstep(.018,.174,ray.y);
      vec3 lightColour=mix(vec3(1.15,1.105,1.024),vec3(1.32,.907,.57),gold);
      lightColour=mix(lightColour,vec3(.355,.203,.184),dusk);
      vec3 underside=mix(low,highSky,.36)*(.85-.29*smoothstep(.56,.83,density));
      vec3 cloudColour=mix(underside,lightColour,scatter*(.53+.44*facing));
      radiance=mix(radiance,cloudColour,cloud);
      float glare=.135*pow(facing,9.)+.39*pow(facing,106.)+1.15*pow(facing,1500.);
      radiance+=lightColour*(1.-.86*cloud)*glare*(1.-.93*dusk);
      gl_FragColor=vec4(radiance,1.);
      #include <colorspace_fragment>
    }
    `
  }
  const group=new T.Group()
  let part=group,sections={}
  const layer=name=>{part=sections[name]||group}
  const growth=sprouting(),plants=nursery(growth)
  const beds=new T.Group(),preview=new T.Group()
  scene.add(group,beds,preview)
  const residents=wildlife(scene,error=>{
    dirty=true
    if(error)canvas.dispatchEvent(new CustomEvent('visitor-message',{detail:error}))
  })
  let close=null
  function resetPlantGroup(g){
    growth.forget(g)
    g.traverse(child=>{if(child.isInstancedMesh)child.dispose()})
    g.clear()
  }
  let shown=0,testing=false,environment=.38
  function trail(list=[]){
    if(!list.length||shown>list.length){resetPlantGroup(preview);shown=0}
    if(list.length>shown){
      const fresh=list.slice(shown)
      if(!paused&&!reduce.matches)growth.wake(fresh,elapsed)
      plants.fill(preview,{...design,items:fresh},true)
      shown=list.length
    }
    dirty=true
  }
  function subject(type){
    const shot=residents.focus(type)
    if(!shot)return false
    close=type
    camera.fov=field('Wildlife',camera.aspect<1)
    camera.near=.018
    camera.updateProjectionMatrix()
    controls.minDistance=shot.distance*.79
    camera.position.copy(shot.eye)
    controls.target.copy(shot.point)
    controls.update()
    dirty=true
    return true
  }
  // The fallback grain is deterministic. Share its two textures between
  // finishes even when the photograph has not arrived or is unavailable.
  const finishes=new Map(),grain=new Map()
  function finish(color,wood=false,slot=''){
    const kind=wood===true?'timber':wood
    const key=slot||color+'-'+kind
    if(!finishes.has(key)){
      const woodGrain=kind==='timber'
      let template=grain.get(woodGrain)
      if(!template){
        template=material(0xffffff,woodGrain)
        grain.set(woodGrain,template)
      }
      const m=template.clone()
      m.color.set(color)
      if(kind)dress(m,kind)
      if(slot){m.userData.slot=slot;m.userData.brush=slot.split('.')[0]}
      finishes.set(key,m)
    }
    return finishes.get(key)
  }
  let design,water,pane,dirty=true,ready=false,current='Garden'
  function field(name,portrait){
    if(name==='Plan')return portrait?94:62
    if(name==='Wildlife')return portrait?46:34
    if(name==='Planting')return portrait?61:44
    if(name==='Pavilion')return portrait?60:44
    if(name==='Boards')return portrait?57:45
    if(name==='Border')return portrait?54:38
    if(name==='Terrace')return portrait?61:45
    return portrait?63:56
  }
  let size=null
  const mount=document.getElementById('atelier'),main=document.querySelector('main')
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    // A drawing-buffer resize clears its content. Keep the prior image
    // until the GPU is ready to draw the new aspect in this same frame.
    size={w,h}
    const limit=Math.min(4096,renderer.capabilities.maxTextureSize)/Math.max(w,h)
    detail=Math.min(devicePixelRatio,limit,software?1:mobile?1.45:1.75,
      Math.sqrt((software?1200000:mobile?2100000:4500000)/(w*h)))
    travel=Math.min(detail,software?.78:mobile?1.18:1.55,
      Math.sqrt((software?520000:mobile?780000:1580000)/(w*h)))
    adaptive=travel
    slow=fast=0
    // Continue the real perspective behind the floating paint box. The
    // optical centre stays in the usable window. The raycaster uses this
    // same projection over the entire canvas, including the side gutters.
    const open=main.classList.contains('gp-open')&&!mount.hidden
    const top=open?Math.max(0,document.querySelector('header').getBoundingClientRect().bottom):0
    const foot=open?Math.max(0,h-mount.getBoundingClientRect().top):0
    main.style.setProperty('--gp-foot',Math.ceil(foot)+'px')
    const room=Math.max(h-top-foot,1)
    const span=Math.max(room,Math.min(h,Math.max(h*.53,w*.365)))
    camera.aspect=w/span
    camera.fov=field(close?'Wildlife':current,w<span)
    if(open)camera.setViewOffset(w,span,0,(span-room)*.5-top,w,h)
    else camera.clearViewOffset()
    dirty=true
  }
  const watch=new ResizeObserver(resize)
  watch.observe(canvas);watch.observe(mount)
  resize()
  function view(name){
    current=name;close=null
    camera.near=.08;controls.minDistance=1
    const narrow=camera.aspect<1
    const {x,z,width:w,length:l,shape,shelf}=design??{x:0,z:0,width:3.4,length:7}
    const lip=shape==='Oval'||!shelf?l*.24:l*.5-shelf
    const centre=design?.house>=7?1.775:0
    const deck=design?.deck??2.9,back=-5+deck-1.08
    const sunbeds=deck>=2.5
    const face=(design?.house??9)/2
    const views={
      Pavilion:[face+2.93,1.51,-3.65],
      Boards:[face-.84,.87,-5+deck+.83],
      Planting:narrow?[.96,1.98,6.47]:[1.1,1.87,6.62],
      Terrace:sunbeds?[centre+1.84,1.09,back+1.99]:[.66,1.58,-3.42+deck],
      Garden:narrow?[4.35,1.68,3.17]:[4.6,1.52,3.0],
      Pool:[x+l*(shape==='L'?.095:.39),.67,z+w*.29],Shallows:[x-lip+1.27,1.16,z+w*.183],Plan:[0,18,.01],Deck:[3.84,1.58,-2.15],Border:[3.97,1.08,2.72]
    }
    camera.position.set(...views[name])
    camera.fov=field(name,narrow)
    camera.updateProjectionMatrix()
    controls.target.set(name==='Garden'?-.65:0,name==='Garden'?.63:.35,name==='Garden'?-.76:0)
    if(name==='Pavilion')controls.target.set(face-.09,1.50,-5.59)
    if(name==='Boards')controls.target.set(face-1.24,.18,-5+deck-Math.min(.58,deck*.55))
    if(name==='Pool')controls.target.set(x-l*.15,.056,z-w*.09)
    if(name==='Shallows')controls.target.set(x-lip,-.23,z-w*.04)
    if(name==='Planting')controls.target.set(-.4,.59,2.06)
    if(name==='Border')controls.target.set(1,.47,2.12)
    if(name==='Terrace'){
      if(sunbeds)controls.target.set(centre-.23,.57,back-.30)
      else controls.target.set(-.39,1.13,-5.43)
    }
    controls.update()
    dirty=true
  }
  view(current)
  let orbiting=false,reflected=-Infinity,passes=0,lastMotion=-Infinity,inMotion=false
  controls.addEventListener('start',()=>{orbiting=true;if(!inMotion)passes=0})
  controls.addEventListener('change',()=>{
    dirty=true
    if(ready&&(orbiting||study))lastMotion=performance.now()
  })
  // Final camera and reflection are exact, even after wheel or touch end.
  controls.addEventListener('end',()=>{orbiting=false;dirty=true})
  function add(geo,mat,x,y,z){
    const mesh=new T.Mesh(geo,mat)
    mesh.position.set(x,y,z)
    mesh.castShadow=mesh.receiveShadow=true
    part.add(mesh)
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
  const dressLawn=turf(()=>{dirty=true},lightStudy)
  let facing=[]
  // Keep one slot for each trim, grain variant and lining. A paint gesture
  // changes existing material uniforms without remeshing the property.
  function coat(s){
    const glass=mosaic[s.lining]
    const color=glass?.colour??({Fibreglass:'#bee3df',Porcelain:'#f2f1db',Basalt:'#365361',Cobalt:'#407ad1'})[s.lining]??'#50bac7'
    for(const m of facing){
      const [name,index,end]=m.userData.slot.split('.')
      if(name==='finish')m.color.set(timberTrim(s,index==='1'))
      if(name==='boards')m.color.set(timber(s,Number(index),!!end))
      if(name==='stone'){
        m.color.set(s.stone==='Limestone'?'#d7cdb7':'#656761')
        m.roughness=s.stone==='Limestone'?.86:.72
      }
      if(name==='lining')m.color.set(color)
    }
    const {lining,pitch}=water.material.uniforms
    lining.value.set(s.lining==='Lagoon'?(s.light==='Midday'?0x68bcb4:0x568677):color)
    pitch.value=glass?.size??(s.lining==='Porcelain'?.3:.055)
    water.material.uniforms.factoryFinish.value=s.lining==='Fibreglass'?1:0
  }
  function tryFinish(key,value){
    testing=!!key
    coat(testing?{...design,[key]:value}:design)
    dirty=true
  }
  const basin=new T.Group(),backdrop=new T.Group()
  part=backdrop
  surrounds({box,add,finish,light:lightStudy,onReady:()=>{dirty=true}})
  batchTrim(backdrop)
  scene.add(backdrop)
  part=group
  function disposeParts(g){
    const retained=new Set(finishes.values())
    g.traverse(o=>{
      if(o.isInstancedMesh){o.dispose();if(!o.userData.owned)return}
      o.geometry?.dispose()
      if(o.material&&!retained.has(o.material))o.material.dispose()
    })
    g.clear()
  }
  const simplify=reflectionViews(group,beds,backdrop)
  function mirror(reflector){
    // Protect the two facing mirrors from cumulative half-float glints.
    const m=reflector.material
    m.fragmentShader=m.fragmentShader.replace('gl_FragColor=base;', 'gl_FragColor=vec4(clamp(base.rgb,0.,4.),base.a);')
    simplify(reflector)
    cacheMirror(reflector,camera)
  }
  function rebuildBasin(s,reuse){
    if(water)basin.remove(water)
    disposeParts(basin)
    part=basin
    const ring=outline(s), coords=ring.map(([x,z])=>new T.Vector2(x,-z))
    const shape=new T.Shape(coords)
    const ground=new T.Shape([[-35,-35],[35,-35],[35,35],[-35,35]].map(v=>new T.Vector2(...v)))
    ground.holes.push(new T.Path(coords.map(v=>v.clone().add(new T.Vector2(s.x,-s.z)))))
    const lawn=finish('#78834f')
    if(!reuse){shade.value?.dispose();shade.value=groundShade(s.items,s.age)}
    dressLawn(lawn,shade)
    flat(ground,lawn,0,0,0)
    const stone=finish('#d7cdb7',false,'stone')
    const liner=finish('#50bac7',false,'lining')
    flat(shape,liner,s.x,-s.depth-.055,s.z)
    const walls=poolLinerWalls(s,ring,liner)
    add(walls.geometry,walls.material,s.x,0,s.z).castShadow=false
    const rim=poolCoping(s,ring,stone)
    add(rim.geometry,rim.material,s.x,0,s.z)
    if(s.shape!=='Oval'&&s.shelf) box(s.x+(s.shelf-s.length)/2,-.37,s.z,s.shelf,.07,s.width,liner)
    if(!water){
      water=poolSurface(new T.ShapeGeometry(shape),s,{courtyard:true})
      // Local to this model. Keep the same optics, edge shade and caustics,
      // with continuous gelcoat instead of a mosaic pattern on factory shells.
      const surface=water.material
      surface.uniforms.factoryFinish={value:0}
      surface.fragmentShader='uniform float factoryFinish;\n'+surface.fragmentShader.replace(
        'vec3 tile=lining*','detail*=1.-factoryFinish; vec3 tile=lining*')
      if(mobile||software)water.getRenderTarget().setSize(software?384:640,software?384:640)
      mirror(water)
    }else{
      // Reuse the shader and reflection framebuffer. Change the waterline,
      // walls and sampled floor together to prevent a stale shallow end.
      water.geometry.dispose()
      water.geometry=new T.ShapeGeometry(shape)
      const u=water.material.uniforms
      u.centre.value.set(s.x,s.z);u.halfSize.value.set(s.length/2,s.width/2)
      u.depth.value=s.depth;u.shelf.value=s.shelf
      u.shapeKind.value=['Rectangle','Oval','L'].indexOf(s.shape)
    }
    if(s.deck>=2.5)water.material.uniforms.awning.value.set(-5+s.deck-1.08+.42,s.house>=7?1.775:0,1)
    water.rotation.x=-Math.PI/2
    water.position.set(s.x,-.055,s.z)
    basin.add(water)
    terrain(s,{box,add,finish})
    batchTrim(basin)
    part=group
  }
  function recoated(s){
    const active=new Set()
    group.traverse(o=>{if(o.material?.userData.slot)active.add(o.material)})
    facing=Array.from(active)
    coat(s)
    renderer.shadowMap.needsUpdate=true
    dirty=true
  }
  function perches(s,list){
    // Lift a perch above adjacent foliage in the current planting year.
    // Coordinates, plant counts and the saved decision remain unchanged.
    residents.sync(list.map(p=>p.type==='Kahukura'?p:{...p,minimum:floorHeight(s,p,{...p,y:0})}))
  }
  function tryVisitor(list){
    perches(design,list||design.wild)
    dirty=true
  }
  function seasonLight(s){
    const dusk=s.light==='Dusk',late=s.light==='Late sun'
    // Start from the same palette on both full and month-only updates.
    // The house has a fixed model bearing. Dusk uses a low skylight proxy.
    ambient.color.setHex(dusk?0xa4c6f2:late?0xd2e3ff:0xd9f1ff)
    ambient.groundColor.setHex(dusk?0xb89983:late?0xe4c8a6:0xcbd2bd)
    if(dusk)sun.position.set(-7,1.2,6.4)
    else sun.position.set(...solarStudy(s.month,late?16:12,-36.85,26)).multiplyScalar(16)
    coastalLight(sun,ambient,dusk?'dusk':late?'low':'day','garden')
    water.material.uniforms.sunward.value.copy(sun.position).normalize()
    renderer.shadowMap.needsUpdate=true
  }
  function rebuild(s){
    const prev=design
    trail()
    if(!prev||s.wild!==prev.wild||s.age!==prev.age||s.items!==prev.items)perches(s,s.wild)
    if(close&&!s.wild?.some(v=>v.type===close))view(current)
    const tileRows=design=>design.items.filter(p=>!species.includes(p.type))
    // One new instance buffer per species, variant and part. A planted
    // stroke must not recook the house, pool, shadows and coastline.
    if(prev&&['x','z','width','length','shape','shelf','height','house','span','deck','endBoards','light','depth'].every(k=>s[k]===prev[k])
      &&wideDeck(s)===wideDeck(prev)&&(!wideDeck(s)||s.boards===prev.boards)
      &&(s.finish==='Rustic')===(prev.finish==='Rustic')
      &&(s.items===prev.items||JSON.stringify(tileRows(prev))===JSON.stringify(tileRows(s)))){
      design=s
      if(['lining','stone','boards','finish'].some(k=>s[k]!==prev[k]))coat(s)
      const seasonal=s.month!==prev.month
      if(seasonal)seasonLight(s)
      if(s.items!==prev.items||s.age!==prev.age||seasonal){
        resetPlantGroup(beds);plants.fill(beds,s)
        if(s.items!==prev.items||s.age!==prev.age){shade.value?.dispose();shade.value=groundShade(s.items,s.age)}
        renderer.shadowMap.needsUpdate=true
      }
      dirty=true
      return
    }
    const moved=design&&['x','z','width','length','shape','shelf'].some(k=>s[k]!==design[k])
    const layout=design&&(s.deck!==design.deck||s.house!==design.house)
    design=s
    if(layout&&['Terrace','Pavilion','Boards'].includes(current))view(current)
    if(moved&&['Shallows','Pool'].includes(current))view(current)
    // A pool-size edit only needs the basin, coping, grass and bordering
    // boards. Retain the entire pavilion, glazing, planting and landscape.
    if(prev&&['height','house','span','deck','month','light','age','items','boards'].every(k=>prev[k]===s[k])
      &&(s.finish==='Rustic')===(prev.finish==='Rustic')){
      if(moved||s.endBoards!==prev.endBoards)plants.refreshCover(beds,s)
      rebuildBasin(s,true);recoated(s)
      return
    }
    // Retain the reflection target and program across light and layout
    // edits. rebuildBasin replaces its footprint and all dimensional values.
    if(water)basin.remove(water)
    group.remove(basin)
    pane?.dispose()
    disposeParts(group)
    group.add(basin)
    sections={house:new T.Group(),shades:new T.Group()}
    for(const [key,section] of Object.entries(sections)){
      section.name=key
      group.add(section)
    }
    rebuildBasin(s,false)
    pane=glazing(s.house,s.height)
    if(mobile||software)pane.getRenderTarget().setSize(software?320:512,software?320:512)
    sections.house.add(pane)
    mirror(pane)
    pavilion(s,{box,add,finish,layer})
    const surfaces={Moss:'#49622e',Lawn:'#83a456',Gravel:'#ae9b83',Paving:'#dacfb9',Pond:'#346c71'}
    resetPlantGroup(beds)
    plants.fill(beds,s)
    for(const {x,z,type} of s.items)if(!species.includes(type)){
      box(x,.009,z,.5,.018,.5,finish(surfaces[type]))
    }
    // Light studies, not a prediction of solar position at the parcel.
    const dusk=s.light==='Dusk'
    const late=s.light==='Late sun'||dusk
    // Keep shadow-side foliage cool while warm light rakes the timber.
    ambient.intensity=dusk?1.35:late?.92:1.10
    scene.fog.color.setHex(dusk?0x8296bb:late?0xe7cbb4:0xcbe1ee)
    scene.fog.density=dusk?.016:late?.014:.012
    sun.shadow.radius=dusk?2.65:late?2.15:1.65
    if(dusk){
      layer("house")
      const strip=new T.MeshBasicMaterial({color:0xffcf87})
      box(0,s.height-.087,-4.1,s.house+.19,.021,.037,strip)
      for(const d of [-1,1]){
        const x=d*s.house*.29
        const lamp=new T.PointLight(0xffad62,10,6.5,2)
        lamp.position.set(x,s.height-.27,-4.19)
        part.add(lamp)
        box(x,s.height-.078,-4.52,.188,.023,.188,strip)
      }
      layer()
      // Garden lights at the foot of the taller plants, the way a landscaper would light them.
      const tall=s.items.filter(p=>['Mamaku','Pōhutukawa','Tī kōuka','Kōhūhū'].includes(p.type))
        .sort((a,b)=>Math.hypot(a.x-1,a.z)-Math.hypot(b.x-1,b.z)).slice(0,mobile?3:5)
      for(const p of tall){
        const lamp=new T.SpotLight(0xffc285,p.type==='Mamaku'?64:26,7.5,p.type==='Mamaku'?.62:.74,.85,1.7)
        const toPool=Math.hypot(p.x,p.z)||1
        lamp.position.set(p.x-p.x/toPool*.72+.25,.10,p.z-p.z/toPool*.72+.3)
        lamp.target.position.set(p.x,p.type==='Mamaku'?2.6:2.1,p.z)
        part.add(lamp,lamp.target)
      }
    }
    water.material.uniforms.daylightFactor.value=dusk?.085:1
    water.material.uniforms.poolLights.value=dusk?1:0
    lightStudy.value=dusk?2:late?1:0
    sun.intensity=dusk?.62:late?3.86:3.22
    environment=dusk?.27:late?.29:.38
    seasonLight(s)
    for(const g of [group,...Object.values(sections)])batchTrim(g)
    // Same floor datum and dimensions as the sofa, table and island in pavilion().
    contactShade(T,sections.house,[
      [-s.house*.17,.085,-5-s.span*.59,s.house*.16,.45,.21],
      [-s.house*.17,.085,-5-s.span*.22,.349,.155,.17],
      [s.house*.135,.085,-4.98-s.span*.75,s.house*.115,.425,.2]
    ])
    recoated(s)
  }
  function pick(x,y){
    const ray=new T.Raycaster(), r=canvas.getBoundingClientRect()
    // A fast tap after a view switch must hit the new camera, even
    // if the previous frame is still in flight.
    camera.updateMatrixWorld(true)
    ray.setFromCamera(new T.Vector2(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height),camera)
    return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3())
  }
  function surface(x,y){
    const ray=new T.Raycaster(),r=canvas.getBoundingClientRect()
    // A fast tap after a view switch must hit the new camera, even
    // if the previous frame is still in flight.
    camera.updateMatrixWorld(true)
    ray.setFromCamera(new T.Vector2(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height),camera)
    // Hit visible structure only. Exclude the skydome, distant landscape,
    // instanced plant clusters and animated wildlife from the finish brush.
    const candidates=[...group.children,...basin.children,...Object.values(sections).filter(g=>g.visible).flatMap(g=>g.children)]
      .filter(o=>o.isMesh&&!o.isInstancedMesh&&o.visible&&(o.material.userData.brush||o===water||o.parent===sections.house))
    const hit=ray.intersectObjects(candidates,false)[0]?.object
    if(hit===water)return 'lining'
    if(hit)return hit.material.userData.brush||'finish'
    return areaUnder(design,pick(x,y))
  }
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let pending=null
  let last=0,elapsed=0,previous=null,paused=false
  const still=document.createElement('button')
  still.id='still-motion'
  still.textContent='Still'
  function updateMotion(){
    previous=null
    still.hidden=reduce.matches
    still.setAttribute('aria-pressed',String(paused))
    still.textContent=paused?'Play':'Still'
    dirty=true
    canvas.dispatchEvent(new Event('motion-change'))
  }
  still.onclick=()=>{paused=!paused;updateMotion()}
  reduce.addEventListener('change',updateMotion)
  document.addEventListener('visibilitychange',updateMotion)
  updateMotion()
  function frame(t){
    // The startup shell may finish while this tab is in the background.
    // Draw the opening view once before handing the canvas to the shell.
    if(!ready||(document.hidden&&last!==0))return
    if(!paused)study?.move()
    // Keep adjacent wheel and touch events in one motion window. Redraw
    // the exact final camera and reflections even when animation is off.
    const moving=t-lastMotion<210
    if(inMotion&&!moving)dirty=true
    if(!dirty&&(paused||reduce.matches||t-last<65))return
    // Do not queue idle animation behind an unfinished frame. Never wait
    // synchronously for the GPU, or hold up camera and editing changes.
    if(pending){
      if(gl.clientWaitSync(pending,0,0)===gl.TIMEOUT_EXPIRED)return
      gl.deleteSync(pending)
      pending=null
    }
    // Measure completed draws, including skipped callbacks while a GPU
    // fence was pending. Downshift quickly, recover only after stable input.
    if(moving&&inMotion&&t-last>0&&t-last<300){
      const ms=t-last
      slow=ms>targetMs*1.14?slow+(ms>65?3:1):Math.max(0,slow-1)
      fast=ms<targetMs?fast+1:0
      if(slow>=8){
        adaptive=Math.min(travel,Math.max(software?.5:.72,adaptive*.84))
        slow=0
      }
      if(fast>=100){adaptive=Math.min(travel,adaptive+.12);fast=0}
    }else slow=fast=0
    inMotion=moving
    const ratio=moving?adaptive:detail
    if(size||renderer.getPixelRatio()!==ratio){
      renderer.setDrawingBufferSize(size?.w??canvas.clientWidth,size?.h??canvas.clientHeight,ratio)
      size=null
    }
    const dt=previous===null||paused||reduce.matches?0:Math.max(0,Math.min(close&&close!=='Kahukura'?.216:.12,(t-previous)*.001))
    if(!paused&&!reduce.matches){
      elapsed+=dt
      previous=t
      water.material.uniforms.time.value=elapsed*.72
      plants.wind.value=elapsed
    }
    if(growth.update(elapsed,paused||reduce.matches)){
      renderer.shadowMap.needsUpdate=true
      dirty=true
    }
    residents.update(elapsed,dt,paused||reduce.matches)
    if(close){
      const focus=residents.focus(close)
      if(focus&&(close==='Kahukura'||focus.follow)){
        if(focus.follow)camera.position.copy(focus.eye)
        else camera.position.add(focus.point.clone().sub(controls.target))
        controls.target.copy(focus.point);camera.lookAt(controls.target)
      }
      if(focus&&canvas.dataset.phase!==focus.phase)canvas.dataset.phase=focus.phase
    }else if(canvas.hasAttribute('data-phase'))delete canvas.dataset.phase
    if(dirty){
      const floor=close?.12:floorHeight(design,camera.position,controls.target)
      if(camera.position.y<floor){camera.position.y=floor;camera.lookAt(controls.target)}
      const slice=cutaway(design,camera.position,controls.target)
      for(const [key,section] of Object.entries(sections))if(section.visible===slice[key]){
        section.visible=!slice[key]
        renderer.shadowMap.needsUpdate=true
      }
      water.material.uniforms.awning.value.z=design.deck>=2.5&&!slice.shades?1:0
      canvas.dataset.section=slice.house||slice.shades?'cut':'full'
      // Reproject the last texture while orbiting. Refresh at most
      // every third moving frame and always when the interaction ends.
      if(!shown&&!testing&&(!moving||(++passes>=3&&t-reflected>=108))){
        water.userData.invalidate();pane.userData.invalidate()
        reflected=t;passes=0
      }
      // Reuse the existing fill for a soft, stationary lift from the lit pool.
      // Keep the rest of the dusk scene dark and the plants legible against the lawn.
      const poolBounce=design.light==='Dusk'&&!close&&(current==='Planting'||current==='Garden')
      const terraceFill=design.light!=='Dusk'&&!close&&current!=='Pavilion'
      bounce.color.setHex(poolBounce?0xa9e0e5:terraceFill?0xe2f3ee:0xfff2de)
      bounce.intensity=poolBounce?.70:close?(design.light==='Dusk'?.86:1.92):current==='Pavilion'?(design.light==='Dusk'?.21:1.14):0
      if(poolBounce)bounce.position.set(0,.56,-1)
      if(terraceFill){
        // Indirect skylight reaches the shadow side of the tree ferns,
        // with a cool contribution from the pool below the canopy.
        bounce.position.set(.86,.23,.34)
        bounce.intensity=design.light==='Late sun'?.59:.27
      }
      scene.environmentIntensity=close?Math.max(.32,environment*2.08):environment
      if(close||current==='Pavilion'){
        bounce.position.copy(camera.position).sub(controls.target).normalize()
        bounce.position.y+=.6
      }
    }
    portrait.focus.value=close?camera.position.distanceTo(controls.target):0
    lightPass()
    study?.frame()
    if(dirty){
      canvas.dataset.shot=close||current
      canvas.dispatchEvent(new Event('garden-frame'))
    }
    pending=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    last=t
    dirty=false
  }
  async function start(s,opening){
    await new Promise(resolve=>setTimeout(resolve,0))
    await Promise.all([plants.prepare(s),loadFinishes()])
    resize()
    rebuild(s)
    if(opening)view(opening)
    await renderer.compileAsync(scene,camera)
    ready=true
    frame(performance.now())
    previous=null
    canvas.parentNode.append(still)
    canvas.style.visibility='visible'
    renderer.setAnimationLoop(frame)
  }
  return {start,rebuild,view,pick,controls,surface,trail,tryFinish,tryVisitor,subject,fly:type=>{
    if(reduce.matches||paused||!residents.fly(type))return false
    if(close!==type)subject(type)
    dirty=true
    return true
  },get current(){return current},
    get moving(){return !paused&&!reduce.matches},get close(){return close}}
}
