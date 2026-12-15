// A take offsets only the rendered eye. Orbit controls and saved poses keep
// their own coordinates, including when a take is cancelled midway.
export function takeRig(canvas,camera,target,invalidate){
  const eye=camera.position.clone(),rotation=camera.quaternion.clone()
  const shift=eye.clone(),aim=eye.clone()
  let shot
  canvas.addEventListener('assembl-take',event=>{
    const {detail}=event
    if(!['dolly','slide'].includes(detail.mode)||!(detail.duration>0))return
    shot=detail
    detail.release=()=>{
      if(shot===detail){shot=null;invalidate()}
    }
    invalidate()
  })
  return {
    get active(){return !!shot},
    apply(now){
      eye.copy(camera.position)
      rotation.copy(camera.quaternion)
      const t=Math.max(0,Math.min(1,(now-shot.start)/shot.duration))
      const ease=t*t*(3-2*t)
      // Look-around views put the controller pivot just 2 cm from the
      // lens. Track a point in the room instead of circling that pivot.
      aim.copy(target)
      if(eye.distanceTo(target)<.1)camera.getWorldDirection(aim).multiplyScalar(2).add(eye)
      const distance=eye.distanceTo(aim)
      if(shot.mode==='slide'){
        shift.set(1,0,0).applyQuaternion(rotation)
        camera.position.addScaledVector(shift,ease*Math.min(.38,distance*.065))
        camera.lookAt(aim)
      }else{
        camera.translateZ(-ease*Math.min(.54,distance*.115))
      }
    },
    restore(){
      camera.position.copy(eye)
      camera.quaternion.copy(rotation)
      camera.updateMatrixWorld()
    }
  }
}
