import * as T from 'three'
import {buildRoom,points} from './room.mjs'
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
const vec=(...a)=>new T.Vector3(...a),yAxis=vec(0,1,0),radians=Math.PI/180
export async function createRoom({canvas,get,onFrame,onError}){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false})
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.type=T.PCFSoftShadowMap
  let raf=0,disposed=false,n=0,first=true,pixelCap=Math.min(1.65,devicePixelRatio||1)
  const camera=new T.PerspectiveCamera(50,1,.032,685)
  const pickRay=new T.Raycaster()
  const room=buildRoom(request)
  let route,azimuth=39,elevation=42,repaint=false
  function orbit(x,y){azimuth=clamp(azimuth+x,-65,112);elevation=clamp(elevation+y,21,83);request()}
  function centre(){azimuth=39;elevation=42;request()}
  function request(){
    if(!raf&&!disposed)raf=requestAnimationFrame(render)
  }
  function position(s,aspect){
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
    camera.position.x=clamp(camera.position.x,-1.1,6.14)
    camera.position.z=clamp(camera.position.z,-6.93,-.175)
    camera.position.y=clamp(camera.position.y,.19,2.764)
    camera.aspect=aspect
    const narrow=clamp((1.42-aspect)/.7)
    camera.fov=s.view===7&&aspect<1?78:fov+narrow*(s.view===0?21:11)
    camera.zoom=s.zoom/100
    camera.lookAt(aim)
    camera.updateMatrixWorld()
    camera.updateProjectionMatrix()
  }
  function locate(){
    return points.map(xyz=>{
      const p=vec(...xyz).project(camera)
      return [(p.x+1)*.5,(1-p.y)*.5,p.z<1&&p.z>-1]
    })
  }
  function render(){
    raf=0
    if(disposed)return
    const s=get()
    if(s.mode&&canvas.parentElement.id!=='turnbox')return
    try{
      const w=canvas.clientWidth,h=canvas.clientHeight
      if(w<4||h<4)return
      const ratio=Math.min(pixelCap,Math.sqrt((s.mode?1160000:2240000)/(w*h)))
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
      renderer.render(room.scene,camera)
      if(n>1&&performance.now()-t>105)pixelCap=Math.max(.8,pixelCap*.83)
      n++
      onFrame(locate(),{first,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles})
      first=false
    }catch(err){onError(err)}
  }
  const resize=new ResizeObserver(request)
  resize.observe(canvas)
  function pick(x,y){
    const r=canvas.getBoundingClientRect()
    pickRay.setFromCamera({x:(x-r.x)/r.width*2-1,y:1-(y-r.y)/r.height*2},camera)
    const objects=Object.values(room.pieces).filter(g=>g.visible&&g.userData.index>=0)
    for(const {object} of pickRay.intersectObjects(objects,true)){
      if(object.material.transparent)continue
      let g=object
      while(g&&g.userData.index==null)g=g.parent
      if(g)return g.userData.index
    }
    return -1
  }
  // Explicit output only. Keep the view's aspect and restore the interactive
  // canvas immediately. No WebGL drawing buffer is retained between frames.
  function capture(edge=1920,layout=0){
    if(disposed)throw Error('3D unavailable')
    const {width:w,height:h}=canvas
    const aspect=layout||w/h,edgeSize=Math.min(edge,renderer.capabilities.maxTextureSize,2880)
    const target=document.createElement('canvas')
    target.width=Math.round(edgeSize*Math.min(1,aspect));target.height=Math.round(edgeSize*Math.min(1,1/aspect))
    const context=target.getContext('2d')
    try{
      const s=get()
      if(room.update(s))renderer.shadowMap.needsUpdate=true
      renderer.setSize(target.width,target.height,false)
      if(s.mode){
        route??=delivery(room.pieces)
        route.render(renderer,s,aspect,azimuth,elevation)
        repaint=true
      }else{
        position(s,aspect)
        renderer.toneMappingExposure=[1.08,1.22,1.05][s.light]
        renderer.render(room.scene,camera)
      }
      context.drawImage(canvas,0,0)
    }finally{
      renderer.setSize(w,h,false);request()
    }
    return target
  }
  function close(){disposed=true;cancelAnimationFrame(raf);resize.disconnect();renderer.dispose()}
  request()
  return {request,pick,capture,close,locate,orbit,centre}
}
