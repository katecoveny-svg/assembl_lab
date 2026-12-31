import {sharpness,cardWork} from '../sharp/sharp.mjs?v=1'
import {frameStudy} from './frame-study.mjs'
import {takeRig} from './take.mjs'
import {summerOrbit} from './summer-orbit.mjs'
import {studioLight} from './optics.mjs?v=sea3'
import {compareOptions} from './comparison.mjs'
import {outdoors} from '../garden/coast.mjs?v=studio5'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {daylight,material} from '../garden/surface.mjs?v=studio5'

export function stage(canvas,design){
  // The mobile arrival renders at CSS size. The full mobile light pass
  // uses its own HDR target with edge smoothing in the resolve shader.
  const renderer=new T.WebGLRenderer({canvas,antialias:!design.arrival,preserveDrawingBuffer:true})
  // Moving and still frames are both drawn at the screen's own ratio; see shared/sharp.
  const fullStudio=!design.preview && !!design.studioLighting
  const density=fullStudio?Math.max(1,devicePixelRatio):devicePixelRatio
  const sharp=Math.min(density,design.preview?2:3),fluid=Math.min(density,2)
  let ratio=fluid,moved=-1e9
  const pace=design.preview?null:sharpness({full:fluid,card:cardWork(renderer),onChange:()=>{dirty=true}})
  // Allocate the first studio buffer once the CSS dimensions and the
  // travel budget are known. A large unbounded DPR buffer may fail before
  // the first shader can even be compiled.
  if(!fullStudio)renderer.setPixelRatio(ratio)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,1,.035,120)
  const shaded=!!design.studioLighting&&!design.preview
  const studioName=shaded&&document.getElementById('studio-entry')?.dataset.studio
  const house=studioName==='house',marine=studioName==='yacht'
  const light=studioLight(T,renderer,scene,camera,shaded&&new URLSearchParams(location.search).get('lighting')!=='direct',{film:!!design.film,marine})
  if(shaded)renderer.toneMapping=T.NeutralToneMapping
  const controls=new OrbitControls(camera,canvas)
  const study=frameStudy(canvas,design.preview?null:controls)
  controls.maxPolarAngle=Math.PI*.496
  controls.minDistance=.45
  controls.maxDistance=42
  const sun=daylight(scene)
  outdoors(scene,renderer)
  const sky=scene.children.find(o=>o.isMesh)
  // The studio sky is an opaque, depth-tested dome with a costly layered
  // cloud shader. Fill only the gaps left by the nearer opaque surfaces.
  // Transparent glass and spray still draw after the opaque pass.
  if((marine||house)&&sky?.material?.depthTest&&!sky.material.transparent)sky.renderOrder=100
  const ambient=scene.children.find(o=>o.isHemisphereLight)
  const surfaces=new Map(),grains=new Map()
  function finish(hex,timber=false){
    const key=hex+':'+timber
    if(!surfaces.has(key)){
      if(!design.arrival)surfaces.set(key,material(hex,timber))
      else{
        // The procedural grain is seeded by finish type, independently of
        // tint. Clone its texture transform but share the original pixels.
        if(!grains.has(timber))grains.set(timber,material(hex,timber))
        const m=grains.get(timber).clone()
        m.color.set(hex)
        m.map=m.bumpMap=m.map.clone()
        surfaces.set(key,m)
      }
    }
    return surfaces.get(key)
  }
  const root=new T.Group()
  scene.add(root)
  function add(g,m,x=0,y=0,z=0){
    const o=new T.Mesh(g,m)
    o.position.set(x,y,z)
    o.castShadow=o.receiveShadow=!m.transparent
    root.add(o)
    return o
  }
  const box=(x,y,z,w,h,d,m)=>add(new T.BoxGeometry(w,h,d),m,x,y,z)
  const rod=(a,b,r,m)=>{
    const p=new T.Vector3(...a),q=new T.Vector3(...b)
    const mesh=add(new T.CylinderGeometry(r,r,p.distanceTo(q),18),m,...p.clone().lerp(q,.5).toArray())
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize())
    return mesh
  }
  let active=design.views[0],state,dirty=true,ready=false,animate,positions,guard,look=false
  const requestedEye=new T.Vector3(),previousAim=new T.Vector3(),requestedRotation=new T.Quaternion()
  let manualOrbit=false
  const summer=()=>!design.preview&&state?.summer&&state.type==='Coastal house'
  const kit={scene,camera,renderer,root,sun,ambient,sky,finish,add,box,rod,invalidate:()=>{if(!opening)dirty=true}}
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  // Optional soft crossfade between saved views: the camera jumps while a
  // still of the previous frame fades out, so it never travels through walls.
  const veil=design.crossfade?document.createElement('canvas'):null
  let fading=false,fadeStart=null,baseFov=48
  if(veil){
    veil.setAttribute('aria-hidden','true')
    veil.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0;visibility:hidden'
    canvas.after(veil)
  }
  const compact=matchMedia('(pointer:coarse)').matches
  const mirrorPose={eye:new T.Vector3(),orientation:new T.Quaternion(),time:-Infinity}
  const room=()=>house&&(active==='Living'||active==='Kitchen'||active==='Loft'||active==='Dining'||active==='Inside'||
    summer()&&active==='Joinery'&&state.deck<2.7)
  let settledCeiling=sharp,lastWidth,lastHeight
  let pendingSize,detail=sharp,travel=fluid,openingLens
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    if(fullStudio&&lastWidth===w&&lastHeight===h)return
    lastWidth=w;lastHeight=h
    if(fullStudio){
      // A phone keeps its smaller budget. A computer has room for 1440 x 900 at two to one.
      travel=Math.min(fluid,Math.sqrt((compact?820000:5300000)/(w*h)))
      if(marine){
        // Keep stills in the same HDR processing path as the live scene.
        const limit=renderer.capabilities.maxTextureSize/Math.max(w,h)
        detail=Math.min(sharp,limit,Math.sqrt((compact?2400000:5300000)/(w*h)))
        travel=Math.min(travel,detail)
      }
    }
    if(house){
      // Keep the half-float lighting pass inside its mobile and desktop limits.
      // On small desktops, supersample past the multisample cutoff and resolve
      // just once. Cap both area and the longest edge before allocating.
      const area=w*h,small=compact
      const limit=Math.min(4096,renderer.capabilities.maxTextureSize)/Math.max(w,h)
      detail=Math.min(limit,Math.sqrt((small?1640000:5300000)/area),
        Math.max(2,sharp,compact?0:Math.min(3,Math.sqrt(1160000/area))))
      travel=Math.min(limit,fluid,Math.sqrt((small?820000:5300000)/area))
      if(room())moved=performance.now()
    }
    if(house||marine)settledCeiling=Math.min(sharp,detail)
    pace?.limit(travel)
    // Changing the drawing buffer clears it immediately. Leave the last
    // complete frame visible while the previous GPU submission finishes.
    if(ready&&!design.preview&&design.studioLighting)pendingSize=[w,h]
    else if(fullStudio)renderer.setDrawingBufferSize(w,h,ratio=travel)
    else renderer.setSize(w,h,false)
    const portrait=camera.aspect<1
    camera.aspect=w/h
    if(ready&&(design.preview||portrait!==(camera.aspect<1)||
      (design.orbitLimits?.(state,active,1)&&!manualOrbit)))view(active)
    camera.updateProjectionMatrix()
    dirty=true
  }
  if(!design.arrival)resize()
  new ResizeObserver(resize).observe(canvas)
  controls.addEventListener('change',()=>{dirty=true;moved=performance.now()})
  const pinchGesture=controls.touches.TWO
  let span=0
  function view(label){
    mirrorPose.time=-Infinity
    if(design.preview){
      started=null
      stopped=label!=='Exterior'
    }else if(ready){
      stopped=!(poolIntro&&label==='Pool')
      poolIntro=false
      started=null
    }
    moved=performance.now()
    if(ready&&veil&&(!design.preview||label!==active)&&!reduce.matches&&canvas.width&&canvas.height){
      veil.width=canvas.width
      veil.height=canvas.height
      veil.getContext('2d').drawImage(canvas,0,0)
      veil.style.opacity='1'
      veil.style.visibility='visible'
      fading=true
      fadeStart=null
    }
    active=label
    manualOrbit=false
    // The controls appear after the initial camera is chosen. Selecting Living
    // again in the same window should restore the opening crop.
    const living=house&&state.type==='Waiheke Tent House'&&label==='Living'
    if(living&&!ready)openingLens={w:canvas.clientWidth,h:innerHeight,aspect:camera.aspect}
    const original=living&&openingLens?.w===canvas.clientWidth&&openingLens.h===innerHeight
    const [eye,at,fov]=positions(label,original?openingLens.aspect:camera.aspect)
    camera.position.set(...eye)
    camera.fov=baseFov=fov
    camera.updateProjectionMatrix()
    // Room views turn the head in place instead of orbiting a point a metre
    // or two away, so dragging never swings the camera through a wall or roof.
    look=!!design.look?.(label)||(summer()&&label==='Joinery'&&state.deck<2.7)
    // OrbitControls keeps its single-finger rotation when both dolly and
    // pan are disabled. Release its two-finger gesture in fixed-eye views.
    controls.touches.TWO=look?null:pinchGesture
    span=0
    // Reset per-view constraints before changing rooms or house type.
    if(design.orbitLimits){
      controls.minAzimuthAngle=-Infinity
      controls.maxAzimuthAngle=Infinity
    }
    if(look){
      const ahead=new T.Vector3(...at).sub(camera.position).normalize()
      controls.target.copy(camera.position).addScaledVector(ahead,.02)
      Object.assign(controls,{minDistance:.02,maxDistance:.02,minPolarAngle:Math.PI*.16,maxPolarAngle:Math.PI*.84,enableZoom:false,enablePan:false,rotateSpeed:-.38})
    }else{
      controls.target.set(...at)
      Object.assign(controls,{minDistance:.45,maxDistance:42,minPolarAngle:0,maxPolarAngle:Math.PI*.496,enableZoom:true,enablePan:true,rotateSpeed:1})
      const bounds=design.orbitLimits?.(state,label,camera.position.distanceTo(controls.target))
      if(bounds)Object.assign(controls,bounds)
    }
    if(summer()&&!look){
      // A low saved viewpoint may deliberately look slightly upward.
      controls.maxPolarAngle=Math.max(controls.maxPolarAngle,
        new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target)).phi)
    }
    controls.update()
    dirty=true
  }
  // The sea is rendered from a mirrored camera when the viewpoint changes.
  // Reduce only that offscreen pass during movement. Restore its original
  // dimensions on settle and before reading a full-resolution still.
  const mirrors=[]
  // The Reflector stores its projection with the captured texture. During a
  // small orbit the water shader still projects each world-space surface
  // point through that same textureMatrix. Only parallax grows stale.
  // Limit that error in metres and angle as well as elapsed time.
  function refreshSea(now,moving,force){
    if(!mirrors.length)return dirty
    const saved=mirrorPose
    const limit=Math.max(.075,Math.min(.68,camera.position.distanceTo(controls.target)*.028))
    const jump=saved.label!==active||saved.aspect!==camera.aspect||
      Math.abs(saved.fov-camera.fov)>.42||
      Math.abs(saved.orientation.dot(camera.quaternion))<.99987||
      saved.eye.distanceToSquared(camera.position)>limit*limit
    const settled=saved.moving&&!moving
    if(!force&&!jump&&!settled){
      if(!moving&&!dirty)return false
      if(moving&&now-saved.time<96)return false
    }
    saved.eye.copy(camera.position)
    saved.orientation.copy(camera.quaternion)
    saved.fov=camera.fov
    saved.aspect=camera.aspect
    saved.label=active
    saved.time=now
    saved.moving=moving
    return true
  }
  function waterDetail(moving){
    for(const {mesh,target,edge} of mirrors){
      const side=moving?Math.min(edge,compact?384:640):edge
      if(target.width===side)continue
      target.setSize(side,side)
      mirrorPose.time=-Infinity
      mesh.userData.invalidate()
      dirty=true
    }
  }
  let opening,refineAfter,retarget,lightingPending=false
  // The same camera and editable scene are used throughout. Start the
  // refinement clock only once the first GPU submission has completed.
  // A recording, export, edit or change of view always forces the final light.
  function finishOpening(){
    if(!opening)return
    opening.dispose()
    opening=null
    lightingPending=true
    dirty=true
    renderer.shadowMap.needsUpdate=true
  }
  function rebuild(next,reset=false){
    finishOpening()
    if(!reset&&retarget?.(state,next)){
      state=next
      dirty=true
      return
    }
    const old=new Set()
    root.traverse(o=>{
      if(o.userData.retain)return
      if(o.isReflector||o.isInstancedMesh)o.dispose()
      o.geometry?.dispose()
      if(o.material)old.add(o.material)
    })
    for(const m of surfaces.values())old.delete(m)
    for(const m of old){
      if(m.userData.ownsMap)m.map.dispose()
      m.dispose()
    }
    root.clear()
    state=next
    const output=design.draw(state,kit)
    if(marine){
      mirrorPose.time=-Infinity
      mirrors.length=0
      root.traverse(mesh=>{
        if(!mesh.isReflector||!mesh.material?.uniforms?.keel||!mesh.userData.invalidate)return
        const target=mesh.getRenderTarget()
        mirrors.push({mesh,target,edge:target.width})
      })
    }
    retarget=output.retarget
    positions=output.positions
    guard=output.guard
    animate=output.animate
    renderer.shadowMap.needsUpdate=true
    if(reset)view(active)
    dirty=true
  }
  const framedPool=window.parent!==window && location.pathname.includes('/garden-pool/')
  let poolIntro=framedPool
  let last=-100,started=null,stopped=false
  const intro=new T.Vector3()
  function navigate(){stopped=true;manualOrbit=true}
  controls.addEventListener('start',navigate)
  // Inspect joinery or a view through glass without moving through walls.
  // Scale tan(fov/2) so the same pinch doubles the image at any saved FOV.
  function inspect(scale){
    if(!look||!ready||!controls.enabled||!(scale>0))return false
    navigate()
    if(fading){fading=false;veil.style.visibility='hidden'}
    const lens=Math.tan(baseFov*Math.PI/360)
    const next=Math.tan(camera.fov*Math.PI/360)/scale
    const focal=Math.min(lens,Math.max(lens/2.4,next))
    camera.fov=360/Math.PI*Math.atan(focal)
    camera.updateProjectionMatrix()
    controls.rotateSpeed=-.38*focal/lens
    dirty=true
    moved=performance.now()
    return true
  }
  if(!design.preview){
    canvas.addEventListener('wheel',e=>{
      if(!look||e.metaKey||e.altKey||!e.deltaY)return
      const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1)
      if(inspect(Math.exp(Math.max(-.38,Math.min(.38,-delta*(e.ctrlKey?.01:.0015))))))e.preventDefault()
    },{passive:false})
    function pinch(e){
      if(!look||e.touches.length!==2){span=0;return}
      const [a,b]=e.touches
      const next=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
      if(span>8&&next>8)inspect(next/span)
      span=next
    }
    for(const event of ['touchstart','touchmove','touchend','touchcancel'])
      canvas.addEventListener(event,pinch,{passive:true})
  }
  // Preserve single-frame backpressure for previews and touch.
  // Desktop Marine and House may submit one more frame while the previous one
  // finishes. A late poll no longer has to cost an entire display refresh.
  const capacity=(marine||house)&&!compact?2:1
  const fences=[]
  const previewGL=design.preview?.limitQueuedFrames||!design.preview&&design.studioLighting
    ?renderer.getContext():null
  const take=design.film?takeRig(canvas,camera,controls.target,()=>{
    dirty=true
    stopped=true
    moved=performance.now()
  }):null
  let pendingStill,firstPreview=!!design.preview?.limitQueuedFrames
  function draw(t,exporting=false){
    if(!ready||document.hidden||design.preview?.paused)return
    if(firstPreview&&!design.preview.onDeck())return
    // Poll the oldest fence first. A still must drain the whole queue so
    // the canvas cannot be overwritten before its pixels have been read.
    while(fences.length){
      if(!exporting&&previewGL.clientWaitSync(fences[0],0,0)===previewGL.TIMEOUT_EXPIRED){
        if(pendingStill||fences.length>=capacity)return
        break
      }
      previewGL.deleteSync(fences.shift())
    }
    if(lightingPending==='submitted'&&!fences.length){
      performance.mark('tent-studio-light')
      lightingPending=false
    }
    // A canvas read can block on a busy GPU. Wait for the submitted pose,
    // then start encoding before any subsequent input can replace its pixels.
    if(pendingStill){
      const finish=pendingStill
      pendingStill=null
      encodeStill(finish)
    }
    if(!exporting)study?.move()
    const glide=!exporting&&!stopped&&!reduce.matches&&(design.preview||['Exterior','Outside'].includes(active)||(framedPool&&active==='Pool'))
    if(fading&&!exporting){
      if(fadeStart===null){fadeStart=t;dirty=true}
      else{
        const u=Math.min(1,(t-fadeStart)/460),e=u*u*(3-2*u)
        veil.style.opacity=String(1-e)
        camera.fov=baseFov*(1+.035*(1-e))
        camera.updateProjectionMatrix()
        dirty=true
        if(u===1){fading=false;veil.style.visibility='hidden'}
      }
    }
    const now=performance.now()
    const filming=take?.active&&!exporting
    if(opening){
      if(!refineAfter&&opening.submitted&&!fences.length){
        performance.mark('tent-first-draw')
        // Present the completed pose before submitting any heavy work.
        refineAfter=Infinity
        const delay=opening.refineDelay??240
        requestAnimationFrame(()=>{refineAfter=performance.now()+delay})
      }
      // The animated Tent House was submitting the second orbit pose in
      // the same tick that the first one finished on the GPU. Give the
      // compositor a refresh first. A gesture, resize or capture wins.
      if((refineAfter===Infinity||opening.refineDelay!=null&&now<=refineAfter)&&glide&&!dirty&&!exporting&&!filming&&active===design.views[0])return
      if(exporting||filming||active!==design.views[0]||now>refineAfter&&(glide||now-moved>240))finishOpening()
    }
    if(filming)dirty=true
    if(glide||fading||filming)moved=now
    // Resolve once after the final camera change, even if a prior outdoor
    // animation dropped adaptive to 0.8. Keep the Kiwi Summer bedroom's
    // existing exception for turning back towards the moving terrace.
    const interior=room()&&!(summer()&&active==='Inside'&&manualOrbit&&camera.matrixWorld.elements[10]<=.56)
    const stillRoom=interior&&!fading&&now-moved>=320
    const travelling=now-moved<=300
    if(marine)waterDetail(travelling&&!exporting)
    // `held` is below full only when the card has shown, over several seconds, that it cannot keep up.
    const held=pace&&pace.ratio<pace.full-.01?pace.ratio:Infinity
    const want=opening?Math.min(1,travel):design.preview?renderer.getPixelRatio():exporting||stillRoom?detail:interior||travelling?Math.min(held,travel)
      :animate&&!reduce.matches?Math.min(held,settledCeiling):settledCeiling
    if(want!==ratio||exporting)dirty=true
    // The studio normally rests inside rooms. Keep the full-resolution
    // draw for a visible, moving outlook, gated on the existing frame clock.
    if(interior&&!dirty&&(!animate?.throughWindow||reduce.matches||
       t-last<(compact?49:32)||!animate.throughWindow()))return
    if(!dirty&&(!animate&&!glide||reduce.matches||t-last<(design.preview||fullStudio?(compact?31:15):33)))return
    if(glide){
      if(started===null){started=t||performance.now();intro.copy(camera.position).sub(controls.target)}
      const u=Math.min(1,Math.max(0,t-started)/4600)
      const pool=framedPool&&active==='Pool'
      const angle=design.preview?design.preview.angle(t):pool ? .056*Math.sin((t-started)/4100):.24*(1-u)**3
      camera.position.copy(intro).applyAxisAngle(camera.up,angle).add(controls.target)
      camera.lookAt(controls.target)
      if(!design.preview&&!pool&&u===1)stopped=true
    }
    // Outside views keep the eye clear of the building shell when orbiting,
    // zooming or using the keys; the design supplies the solid volume.
    if(guard&&!look)guard(camera.position,controls.target)
    const project=manualOrbit&&!look&&summer()
    if(project){
      requestedEye.copy(camera.position)
      requestedRotation.copy(camera.quaternion)
      previousAim.copy(controls.target)
      summerOrbit(state,active,camera.position,controls.target)
      // Apply any bounded pan to the control rig as well.
      requestedEye.add(controls.target).sub(previousAim)
      camera.lookAt(controls.target)
    }
    try{
      if(want!==ratio||pendingSize){
        // Apply simultaneous layout and density changes with one buffer resize.
        const [w,h]=pendingSize??[canvas.clientWidth,canvas.clientHeight]
        renderer.setDrawingBufferSize(w,h,want)
        ratio=want
        pendingSize=null
      }
      if(filming){
        take.apply(now)
        if(guard&&!look)guard(camera.position,controls.target)
      }
      // Marine uses this flag solely for its cached planar reflection.
      // Surface normals, lighting and the yacht still animate every frame.
      const refresh=marine?refreshSea(now,travelling,exporting||filming):dirty
      if(animate)animate(reduce.matches?0:(exporting&&last>=0?last:t)/1000,refresh)
      if(opening){opening.draw();opening.submitted=true}
      else{
        pace?.begin()
        light()
        pace?.end()
        if(lightingPending)lightingPending='submitted'
      }
      if(!exporting)study?.frame()
      if(previewGL){
        const fence=previewGL.fenceSync(previewGL.SYNC_GPU_COMMANDS_COMPLETE,0)
        if(fence)fences.push(fence)
      }
      if(firstPreview){
        firstPreview=false
        design.preview.firstFrame()
      }
    }finally{
      if(filming)take.restore()
      if(project){
        camera.position.copy(requestedEye)
        camera.quaternion.copy(requestedRotation)
        camera.updateMatrixWorld()
      }
    }
    // Only moving frames say anything about whether the card keeps up.
    // Deliberately spaced idle frames are not a measure of GPU load.
    if(!exporting&&!opening&&(!interior||dirty)&&(animate||now-moved<300)&&!reduce.matches)pace?.frame(now)
    last=t
    if(exporting&&interior&&!fading)moved=-1e9
    dirty=false
  }
  function saveStill(done){
    // During a recorded take the camera has already returned to its
    // interactive pose. Keep the displayed take frame for the snapshot.
    if(marine&&take?.active)return encodeStill(done)
    const needsMirror=marine&&mirrors.length>0
    if((house||marine)&&(opening||dirty||pendingSize||ratio!==detail||needsMirror)){
      const position=camera.position.clone(),rotation=camera.quaternion.clone()
      try{
        draw(performance.now(),true)
      }finally{
        camera.position.copy(position)
        camera.quaternion.copy(rotation)
        camera.updateMatrixWorld()
      }
    }
    if((house||marine)&&fences.length)pendingStill=done
    else encodeStill(done)
  }
  function encodeStill(done){
    if(previewGL?.isContextLost())return done(null)
    try{canvas.toBlob(done,'image/png')}catch{done(null)}
  }
  async function start(s){
    if(design.arrival)resize()
    rebuild(s,true)
    // Let a gesture land between setup, shader preparation and the first
    // reflection. If the visitor has already scrolled past, do not queue
    // several seconds of work on devices with a slow graphics driver.
    if(firstPreview){
      const settle=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
      await settle()
      if(design.preview.onDeck()){
        await renderer.compileAsync(scene,camera)
        await settle()
      }
    }else{
      opening=design.arrival?.(kit,s,active)
      if(!opening)await renderer.compileAsync(scene,camera)
    }
    ready=true
    if(room())moved=performance.now()
    draw(0)
    renderer.setAnimationLoop(t=>draw(t))
  }
  return {start,rebuild,view,controls,inspect,stopMotion:navigate,saveStill,scene,T}
}

export async function run(design){
  const el=id=>document.getElementById(id),canvas=document.querySelector('canvas')
  let state=design.initial(),active=design.tabs[0],current=design.views[0],studio
  const tools=el('tools'),toggle=el('toggle'),status=el('loading')
  const history=[],future=[]
  function button(parent,name,fn,on){
    const b=document.createElement('button')
    b.textContent=name
    if(on!==undefined)b.setAttribute('aria-pressed',String(on))
    b.onclick=fn
    parent.append(b)
    return b
  }
  function showView(v){
    studio.view(v)
    current=v
    for(const b of el('views').children)b.setAttribute('aria-pressed',String(b.textContent===current))
  }
  function note(text){
    const p=document.createElement('p')
    p.textContent=text
    tools.append(p)
  }
  function update(change,geometry=true){
    history.push(state)
    if(history.length>50)history.shift()
    future.length=0
    apply({...state,...change},geometry)
  }
  function apply(next,geometry=true){
    const reset=state.type!==next.type||state.width!==next.width||state.length!==next.length||state.height!==next.height
    state=next
    if(geometry)studio.rebuild(state,reset)
    refresh()
  }
  function input(label,value,options,callback){
    const list=typeof options[0]==='string'
    const row=document.createElement('label'),field=document.createElement(list?'select':'input')
    row.textContent=label
    if(list)for(const v of options)field.add(new Option(v))
    else{
      field.type='number'
      ;[field.min,field.max,field.step]=options
      field.required=value!==''
    }
    field.value=value
    field.onchange=()=>{
      if(!field.checkValidity()){field.reportValidity();field.value=value;return}
      const i=[...tools.children].indexOf(row)
      callback(list||field.value===''?field.value:Number(field.value))
      tools.children[i]?.querySelector('input,select')?.focus({preventScroll:true})
    }
    row.append(field)
    tools.append(row)
  }
  function field(key,label,opts,fn){input(label,state[key],opts,fn||((v)=>update({[key]:v})))}
  function action(label,fn){return button(tools,label,fn)}
  function save(name,blob){
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download=name
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1500)
  }
  function estimate(){
    note('Indicative NZD excluding GST. Add your rates. Blank lines are excluded.')
    const csv=['Description,Unit,Quantity,Rate NZD,Cost NZD']
    let total=0,count=0
    for(const [key,name,unit,q] of design.measures(state)){
      const rate=state.rates[key]??''
      if(rate!==''){total+=q*rate;count++}
      input(name+' · '+Number(q.toFixed(2))+' '+unit,rate,[0,1e9,.01],v=>update({rates:{...state.rates,[key]:v}},false))
      csv.push([name,unit,q.toFixed(4),rate,rate===''?'':(rate*q).toFixed(2)].join(','))
    }
    note((count?'Priced subtotal '+total.toLocaleString('en-NZ',{style:'currency',currency:'NZD'}):'No prices entered')+' · '+(csv.length-1-count)+' unpriced')
    action('Export schedule',()=>save('indicative-NZD.csv',new Blob([csv.join('\n')],{type:'text/csv'})))
  }
  let saved
  function compare(){
    note('Keep one option for this session, then change the design to compare finishes and rates.')
    action('Keep this option',()=>{saved=structuredClone(state);refresh()})
    if(saved)action('Swap options',()=>{
      const previous=saved
      saved=structuredClone(state)
      update(previous)
    })
    compareOptions(state,saved,design.measures,tools,save)
  }
  function mountViews(){
    for(const v of design.views)button(el('views'),v,()=>showView(v),current===v)
  }
  function mountGuide(){
    syncGuide=design.guide?.({canvas,controls:studio.controls,showView,read:()=>state,change:update})
  }
  let syncGuide
  function refresh(){
    syncGuide?.()
    if(design.credit)status.textContent=design.credit(state)
    el('undo').disabled=!history.length
    el('redo').disabled=!future.length
    tools.replaceChildren()
    if(active==='Costs')estimate()
    else if(active==='Compare')compare()
    else design.panel(active,state,{note,action,field,update,view:showView})
  }
  try{
    studio=stage(canvas,design)
    if(design.arrival){
      // The route, view switcher and attribution change the available
      // height on a phone. Size the camera once with those rows in place
      // while the loading cover still makes all controls inert.
      mountViews()
      mountGuide()
      if(design.credit)status.textContent=design.credit(state)
    }
    await studio.start(state)
  }catch(error){
    console.error(error)
    status.textContent='3D unavailable. Check WebGL 2 and reload.'
    if(design.credit&&state.type==='Waiheke Tent House'){
      const link=document.createElement('a')
      link.href='./site.html'+location.hash
      link.textContent=' Open Tent House site plan · Design by Chris Tate ↗'
      status.append(link)
    }
    return
  }
  canvas.style.visibility='visible'
  // The calm frame puts its touch points on the things themselves.
  canvas.studio=studio
  status.textContent='Concept · Drawn live in your browser. Not a photograph.'
  if(!design.arrival)mountViews()
  for(const name of [...design.tabs,'Compare'])button(el('tabs'),name,()=>{
    active=name
    for(const b of el('tabs').children)b.setAttribute('aria-pressed',String(b.textContent===name))
    refresh()
  },name===active)
  toggle.disabled=false
  toggle.onclick=()=>{
    const open=document.querySelector('main').classList.toggle('open')
    toggle.textContent=open?'Close controls':design.cta
    toggle.setAttribute('aria-expanded',String(open))
    document.querySelector('aside').scrollTop=0
  }
  el('undo').onclick=()=>{if(history.length){future.push(state);apply(history.pop())}}
  el('redo').onclick=()=>{if(future.length){history.push(state);apply(future.pop())}}
  canvas.onkeydown=e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return
    const key=e.key==='='?'+':e.key
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(key))return
    studio.stopMotion()
    e.preventDefault()
    if((key==='+'||key==='-')&&studio.inspect(key==='+'?1.15:1/1.15))return
    const {object:camera,target}=studio.controls
    const offset=camera.position.clone().sub(target)
    const s=new T.Spherical().setFromVector3(offset)
    if(e.key.startsWith('Arrow')){
      s.theta+=e.key==='ArrowLeft'?-.1:e.key==='ArrowRight'?.1:0
      s.phi+=e.key==='ArrowUp'?-.1:e.key==='ArrowDown'?.1:0
      s.makeSafe()
    }else s.radius*=key==='+'?.9:1.1
    camera.position.copy(target).add(offset.setFromSpherical(s))
    studio.controls.update()
  }
  if(!design.arrival)mountGuide()
  const still=el('save'),caption=still.textContent
  still.onclick=()=>{
    still.disabled=true
    still.textContent='Saving…'
    const finish=blob=>{
      still.disabled=false
      still.textContent=blob?caption:'Retry save'
      if(blob)save('assembl.png',blob)
    }
    try{studio.saveStill(finish)}catch{finish(null)}
  }
  refresh()
}
