import {sharpness,cardWork,isPhone} from '../../shared/sharp/sharp.mjs?v=1'
import * as T from 'three'
import {buildRoom,points} from './room.mjs?v=depth6'
import {clamp} from '../shared/decision.mjs'
import {delivery} from './delivery.mjs'

// The reverse camera is the original House studio's living-room view.
// The other views target real features, including the seam and folded hem.
const cameras=[
  [[1.046,1.42,-6.884],[4.258,.91,-2.919],49.2],
  [[2.04,1.025,-3.33],[4.9,.54,-2.62],41],
  [[3.44,1.17,-2.73],[2.1,.503,-3.61],43],
  [[1.67,2.25,-.22],[3.62,0,-2.48],54],
  [[2.58,1.064,-1.292],[3.47,.41,-2.28],38],
  [[3.201,.823,-1.05],[4.139,.516,-1.382],29],
  [[3.36,1.34,-4.02],[5.04,1.11,-5.17],45],
  [[.868,1.215,-.23],[2.515,.755,-2.46],57]
]
// The only opening onto the moving inlet is the glazed front wall.
// Use the entire wall plus a margin, including the transom. This remains
// conservative while a user turns, walks up to the doors or zooms in.
function seesInlet(camera,frustum,clip,opening){
  if(camera.position.z>=-.12)return true
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  frustum.setFromProjectionMatrix(clip)
  return frustum.intersectsBox(opening)
}
const vec=(...a)=>new T.Vector3(...a),yAxis=vec(0,1,0),radians=Math.PI/180
export async function createRoom({canvas,get,onFrame,onError,atelier,opening=false}){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false})
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.type=T.PCFSoftShadowMap
  let raf=0,disposed=false,first=true
  const native=()=>Math.min(2,Math.max(embedded&&!software?1.2:1,devicePixelRatio||1))
  const camera=new T.PerspectiveCamera(50,1,.032,685)
  const pickRay=new T.Raycaster()
  const frustum=new T.Frustum(),clip=new T.Matrix4()
  const glazing=new T.Box3(vec(-7.12,-.12,-.12),vec(7.12,3.27,.13))
  // An embedded room is covered until its maps are available. Do not
  // submit an expensive, untextured frame that will never be shown.
  let waiting=opening==='embedded',queued=false,presentTimer=0,pending=null,afterPresent=null,coalesce=0
  const embedded=opening==='embedded'
  const room=buildRoom(request,atelier,embedded)
  // Sharpen grazing-angle surfaces without increasing the motion buffer.
  const sampleCount=Math.min(innerWidth<710?4:8,renderer.capabilities.getMaxAnisotropy())
  if(sampleCount>1)room.scene.traverse(o=>{
    if(!o.isMesh)return
    for(const m of [].concat(o.material||[])){
      for(const texture of [m.map,m.normalMap,m.roughnessMap]){
        if(texture?.isTexture && texture.generateMipmaps && texture.anisotropy<sampleCount && !texture.isVideoTexture){
          texture.anisotropy=sampleCount
          texture.needsUpdate=true
        }
      }
    }
  })
  let route,azimuth=39,elevation=42,repaint=false,recording=false
  const gl=renderer.getContext(),extension=gl.getExtension('WEBGL_debug_renderer_info')
  const software=extension&&/SwiftShader|llvmpipe|softpipe|software rasterizer/i.test(gl.getParameter(extension.UNMASKED_RENDERER_WEBGL))
  if(software&&opening==='studio'){
    waiting=true
    coalesce=setTimeout(present,550)
  }
  function present(){
    clearTimeout(coalesce)
    if(waiting){waiting=false;request()}
  }
  // A moving room is drawn at the screen's own ratio and steps down only if the card cannot keep up; see shared/sharp.
  const pace=sharpness({full:native(),card:cardWork(renderer),onChange:()=>request()})
  let ambientTimer=0,fence=null,elapsed=0,last=0
  function idleTick(){
    if(disposed||recording||document.hidden||!get().ambient)return
    // Let the last image finish before scheduling the next. Water should
    // never build a GPU queue ahead of a pointer or touch gesture.
    if(fence){
      if(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED){
        ambientTimer=setTimeout(idleTick,42);return
      }
      gl.deleteSync(fence);fence=null
    }
    request()
  }
  function resume(){if(!document.hidden&&!disposed)request()}
  document.addEventListener('visibilitychange',resume)
  function orbit(x,y){azimuth=clamp(azimuth+x,-65,112);elevation=clamp(elevation+y,21,83);request()}
  function centre(){azimuth=39;elevation=42;request()}
  function request(){
    if(waiting||disposed||recording)return
    if(pending){queued=true;return}
    if(!raf)raf=requestAnimationFrame(render)
  }
  function completed(){
    if(disposed||!pending)return
    const result=gl.clientWaitSync(pending,0,0)
    if(result===gl.TIMEOUT_EXPIRED){
      presentTimer=setTimeout(completed,software?25:8)
      return
    }
    gl.deleteSync(pending);pending=null
    if(gl.isContextLost()){onError(Error('3D unavailable'));return}
    if(afterPresent){
      const announce=afterPresent
      afterPresent=null
      announce()
    }
    if(queued){queued=false;request()}
  }
  function position(s,aspect){
    if(atelier&&s.atelier)return atelier.position(camera,s,aspect)
    const [start,target,fov]=cameras[s.view]
    const aim=vec(...target)
    const offset=vec(...start).sub(aim)
    // Bound the camera to the bay. A walk through the wall, ceiling or
    // floor is never used as a digital zoom.
    offset.applyAxisAngle(yAxis,s.pan*radians*.48)
    const vertical=Math.atan2(offset.y,Math.hypot(offset.x,offset.z))
    const horiz=Math.hypot(offset.x,offset.z)
    offset.y=horiz*Math.tan(vertical+s.tilt*radians*.51)
    camera.position.copy(aim).add(offset)
    // In the wide living view the orbit grazes the kitchen island at
    // the left limit. Keep the lens on the aisle side of its end panel.
    camera.position.x=clamp(camera.position.x,s.view===0 ? .88:-1.1,6.14)
    camera.position.z=clamp(camera.position.z,-6.93,-.175)
    camera.position.y=clamp(camera.position.y,s.view===0?1.18:.19,2.764)
    camera.aspect=aspect
    const narrow=clamp((1.42-aspect)/.7)
    camera.fov=s.view===7&&aspect<1?78:fov+narrow*(s.view===0?21:11)
    camera.zoom=s.zoom/100
    camera.lookAt(aim)
    camera.updateMatrixWorld()
    camera.updateProjectionMatrix()
  }
  function locate(){
    return (atelier?.points??points).map(xyz=>{
      const p=vec(...xyz).project(camera)
      return [(p.x+1)*.5,(1-p.y)*.5,p.z<1&&p.z>-1]
    })
  }
  function render(){
    raf=0
    if(disposed||recording)return
    const s=get()
    clearTimeout(ambientTimer)
    if(fence){gl.deleteSync(fence);fence=null}
    if(s.mode&&canvas.parentElement.id!=='turnbox')return
    try{
      const w=canvas.clientWidth,h=canvas.clientHeight
      if(w<4||h<4)return
      // A computer has room for 1440 x 900 at two to one, moving or still. Phones and
      // software renderers keep their smaller budgets.
      const computer=!software&&!isPhone()
      const travel=embedded&&!software?(w<710?1160000:2380000):(w<710?620000:1350000)
      const pixels=s.presentation&&!s.moving?(w<710?2100000:6400000):computer?5300000:
        s.moving?travel:s.mode?1160000:embedded&&!software?(w<710?1800000:5400000):4200000
      pace.limit(native())
      // Water moving under a stopped camera is not a moving picture: it stays at full.
      if(!s.moving)pace.still()
      const ratio=Math.min(s.moving?pace.ratio:pace.full,Math.sqrt(pixels/(w*h)))
      const rw=Math.round(w*ratio),rh=Math.round(h*ratio)
      if(canvas.width!==rw||canvas.height!==rh)renderer.setSize(rw,rh,false)
      if(s.mode){
        route??=delivery(room.pieces)
        room.update(s)
        route.render(renderer,s,w/h,azimuth,elevation)
        repaint=true
        onFrame([],{first,delivery:true})
        first=false;return
      }
      position(s,w/h)
      renderer.toneMappingExposure=[1.08,1.22,1.05][s.light]
      if(room.update(s)||repaint)renderer.shadowMap.needsUpdate=true
      repaint=false
      const t=performance.now()
      if(s.ambient){
        elapsed+=Math.max(0,Math.min(160,t-(last||t)))/1000
        last=t
      }else last=0
      room.tide(elapsed)
      pace.begin()
      renderer.render(room.scene,camera)
      pace.end()
      if(s.moving)pace.frame(t)
      // Interior stops face opaque walls. Draw an exact, sharp frame
      // on every change, then let the GPU sleep until water is in sight.
      // Input, lighting, texture loads and resize still request frames.
      if(s.ambient&&!s.moving&&!document.hidden&&!software&&seesInlet(camera,frustum,clip,glazing)){
        fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
        ambientTimer=setTimeout(idleTick,canvas.clientWidth<700?63:43)
      }
      const marks=locate(),metrics={first,software:!!software,moving:!!s.moving,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles}
      // On slower GPUs don't queue up an entire walk in front of the
      // visitor. When the GPU catches up, draw the most recent pose.
      if(opening&&(first||s.moving||software)){
        pending=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
        if(pending){
          gl.flush()
          presentTimer=setTimeout(completed,software?25:8)
        }
      }
      // The embedded camera advances on completed frames. Signal only after
      // the GPU has caught up, including when a user grabs a moving scene.
      if((first||embedded)&&pending)afterPresent=()=>onFrame(marks,metrics)
      else onFrame(marks,metrics)
      first=false
    }catch(err){onError(err)}
  }
  const resize=new ResizeObserver(request)
  resize.observe(canvas)
  function pick(x,y){
    const r=canvas.getBoundingClientRect()
    pickRay.setFromCamera({x:(x-r.x)/r.width*2-1,y:1-(y-r.y)/r.height*2},camera)
    if(atelier)return atelier.pick(pickRay)
    const objects=Object.values(room.pieces).filter(g=>g.visible&&g.userData.index>=0)
    for(const {object} of pickRay.intersectObjects(objects,true)){
      if(object.material.transparent)continue
      let g=object
      while(g&&g.userData.index==null)g=g.parent
      if(g)return g.userData.index
    }
    return -1
  }
  // Reuse the interactive scene and WebGL context for explicit exports.
  // Frame *i* is rendered at its own camera pose and model time. Closing
  // the sheet or cancelling restores the original size, light and orbit.
  function sequence(state,width,height){
    if(disposed||recording)throw Error('Room busy')
    const w=canvas.width,h=canvas.height,aspect=width/height
    renderer.setSize(width,height,false)
    recording=true
    let previous=''
    function draw(frame){
      if(disposed||!recording||renderer.getContext().isContextLost())throw Error('Room unavailable')
      const path=frame.shot==='passage'
      const s={...state,...frame,mode:path?1:0}
      const dirty=room.update(s)
      room.tide(frame.seconds)
      if(path){
        route??=delivery(room.pieces)
        route.render(renderer,s,aspect,frame.azimuth,frame.elevation)
      }else{
        const tile=frame.tile
        position(s,tile?tile.width/tile.height:aspect)
        if(tile)camera.setViewOffset(tile.width,tile.height,tile.left,tile.top,tile.bufferW,tile.bufferH)
        if(frame.dolly){
          camera.position.x+=frame.dolly*.58
          camera.position.z+=frame.dolly*.67
          camera.position.y-=frame.dolly*.11
          camera.lookAt(4.258,.91,-2.919)
        }
        if(!previous||previous==='passage'||dirty)renderer.shadowMap.needsUpdate=true
        renderer.toneMappingExposure=[1.08,1.22,1.05][s.light]
        renderer.render(room.scene,camera)
      }
      previous=frame.shot
      return canvas
    }
    function end(){
      if(!recording)return
      recording=false
      camera.clearViewOffset()
      room.tide(0);repaint=true
      renderer.setSize(w,h,false)
      request()
    }
    return {draw,end}
  }
  async function matched(states,signal,layout=1.5,edge=1200){
    await room.prepare(states,signal)
    const exposure=states[0].light===states[1].light?[1.08,1.22,1.05][states[0].light]:1.12
    try{
      return states.map(s=>capture(edge,layout,s,exposure))
    }finally{
      room.update(get())
      repaint=true;request()
    }
  }
  // Explicit output only. Restore the interactive canvas immediately.
  // No WebGL drawing buffer is retained between frames.
  function capture(edge=1920,layout=0,state=get(),exposure=0){
    if(disposed||recording)throw Error('3D unavailable')
    const {width:w,height:h}=canvas
    const aspect=layout||w/h,edgeSize=Math.min(edge,renderer.capabilities.maxTextureSize,2880)
    const target=document.createElement('canvas')
    target.width=Math.round(edgeSize*Math.min(1,aspect));target.height=Math.round(edgeSize*Math.min(1,1/aspect))
    const context=target.getContext('2d')
    try{
      room.tide(0)
      const s=state
      if(room.update(s))renderer.shadowMap.needsUpdate=true
      renderer.setSize(target.width,target.height,false)
      if(s.mode){
        route??=delivery(room.pieces)
        route.render(renderer,s,aspect,azimuth,elevation)
        repaint=true
      }else{
        position(s,aspect)
        renderer.toneMappingExposure=exposure||[1.08,1.22,1.05][s.light]
        renderer.render(room.scene,camera)
      }
      context.drawImage(canvas,0,0)
    }finally{
      renderer.setSize(w,h,false);request()
    }
    return target
  }
  function close(){
    disposed=true;cancelAnimationFrame(raf);clearTimeout(ambientTimer)
    clearTimeout(coalesce);clearTimeout(presentTimer)
    if(pending){gl.deleteSync(pending);pending=null}
    afterPresent=null
    document.removeEventListener('visibilitychange',resume)
    if(fence){gl.deleteSync(fence);fence=null}
    resize.disconnect();pace.dispose();renderer.dispose()
  }
  request()
  return {request,present,pick,capture,sequence,prepare:room.prepare,matched,close,locate,orbit,centre}
}
