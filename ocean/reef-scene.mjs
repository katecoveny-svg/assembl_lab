import {species} from './fish.mjs?v=1'
import {anatomy} from './specimen.mjs?v=3'
import {fishVertex,fishFragment} from './skin.mjs?v=3'
import {reef} from './reef-world.mjs?v=3'
import {school,step,scatter} from './shoal.mjs?v=2'

export function createReef(T,compact=false){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.018,48)
  const shared={elapsed:{value:0},sun:{value:new T.Vector3(-.39,.63,-.78).normalize()},
    daylight:{value:1},depthShift:{value:0},current:{value:1}}
  shared.shadowA={value:new T.Vector4()}
  shared.shadowB={value:new T.Vector4()}
  shared.shadowC={value:new T.Vector4()}
  shared.sightline={value:new T.Vector3()}
  const scales={value:null},painted={value:0}
  shared.substrate={value:null};shared.coated={value:0}
  const shapes=species.map((_,i)=>[anatomy(T,i,false),anatomy(T,i,true)])
  const members=school(compact)
  for(const a of members){
    const uniforms={...shared,scales,painted,kind:{value:a.type},stroke:{value:new T.Vector4(0,0,0,a.id+.79)}}
    const config={uniforms,vertexShader:fishVertex,fragmentShader:fishFragment,side:T.DoubleSide}
    const mesh=new T.Mesh(shapes[a.type][+a.guide],[new T.ShaderMaterial(config),new T.ShaderMaterial({...config,transparent:true,forceSinglePass:true})])
    mesh.scale.setScalar(a.size);mesh.userData.fish=a.id
    a.mesh=mesh;a.stroke=uniforms.stroke.value
    scene.add(mesh)
  }
  reef(T,scene,shared,compact)
  let time=0,selected=0,broadside=0,bearing=.061,yaw=.061,pitch=.052,zoom=1,wide=false,pending=false
  const focus=new T.Vector3(),target=new T.Vector3(),eye=new T.Vector3(),ray=new T.Raycaster()
  const pickable=members.map(m=>m.mesh)
  const stepSize=1/60
  let carry=0
  function advance(dt,flow=1,sky=null){
    carry+=Math.min(.12,dt)
    while(carry>=stepSize){
      time+=stepSize;step(members,stepSize,time,flow);carry-=stepSize
    }
    shared.current.value=flow
    shared.elapsed.value=time
    shared.depthShift.value=sky?sky.tide*.21:0
    shared.daylight.value=sky?.light==null?1:.56+sky.light*.46-.28*sky.night
    if(sky)shared.sun.value.set(Math.sin(sky.solar)*.8,Math.max(.38,Math.sin(sky.altitude)), -Math.cos(sky.solar)*.8).normalize()
    else shared.sun.value.set(-.39,.63,-.78).normalize()
    for(const a of members){
      if(a.guide)shared[['shadowA','shadowB','shadowC'][a.type]].value.set(...a.pos,a.size)
      a.mesh.position.set(...a.pos)
      a.mesh.rotation.set(a.bank,a.yaw,a.pitch,'YZX')
      a.stroke.set(a.phase,a.amplitude,a.turn,a.id+.79)
    }
  }
  function look(aspect,dt=0,snap=false){
    const a=members[selected]
    camera.aspect=aspect
    camera.fov=360/Math.PI*Math.atan(Math.tan(21*Math.PI/180)/Math.max(.42,Math.min(aspect,1)))
    camera.updateProjectionMatrix()
    const fov=Math.tan(camera.fov*Math.PI/360)
    // At a three-quarter angle the snout can project half a body length
    // towards the lens. Preserve space below the jaw above the controls.
    const facing=wide?0:Math.abs(Math.sin(yaw+broadside-a.yaw))
    const radius=wide?Math.max(.985,1.04/aspect)/fov/zoom:a.size*Math.max(1.08+.16*facing,Math.max(.57,.669/aspect)/fov/zoom)
    const vert=wide?.14:.078
    if(wide)target.set(0,.014,-.39)
    else target.copy(a.mesh.position)
    target.y=Math.max(-.54-shared.depthShift.value,target.y-radius*fov*vert)
    const k=snap?1:1-Math.exp(-8.8*dt)
    const oldRange=camera.position.distanceTo(focus)
    focus.lerp(target,k)
    // Track the animal's position, leaving the reef stable as it turns.
    // Interpolate around the focus, so turning the camera never flies it
    // through the body to reach the opposite side.
    const desired=yaw+(wide?0:broadside),el=pitch+(wide?.07:0)
    const arc=Math.atan2(Math.sin(desired-bearing),Math.cos(desired-bearing))
    bearing=snap?desired:bearing+arc*k
    const az=bearing
    eye.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(radius).add(target)
    eye.y=Math.max(-.59-shared.depthShift.value,eye.y)
    const range=eye.distanceTo(target)
    camera.position.copy(eye).sub(target).setLength(oldRange+(range-oldRange)*k).add(focus)
    camera.position.y=Math.max(-.59-shared.depthShift.value,camera.position.y)
    pending=(!snap&&Math.abs(arc)>.0001)||camera.position.distanceToSquared(eye)>1e-8||target.distanceToSquared(focus)>1e-8
    shared.sightline.value.copy(focus)
    camera.lookAt(focus)
    camera.updateMatrixWorld()
    const separation=new T.Vector3(),line=focus.clone().sub(camera.position)
    for(const b of members){
      // Cull schoolmates that would obscure the selected specimen.
      b.mesh.visible=true
      if(!wide&&b.id!==selected){
        const off=separation.subVectors(b.mesh.position,camera.position)
        const along=off.dot(line)/Math.max(line.lengthSq(),.00001)
        if(along<1.13&&along>-.3&&off.addScaledVector(line,-along).length()<.55*(a.size+b.size))b.mesh.visible=false
      }
    }
  }
  function pick(x,y,width,height){
    const p=new T.Vector2(x/width*2-1,1-y/height*2)
    ray.setFromCamera(p,camera)
    scene.updateMatrixWorld(true)
    const hits=ray.intersectObjects(pickable.filter(o=>o.visible),false)
    if(hits.length)return hits[0].object.userData.fish
    // The shader bends the tail beyond the rest pose. Give finger taps a
    // small margin measured in screen pixels, including at the tail.
    let best=Infinity,id=null
    for(const b of members){
      if(!b.mesh.visible)continue
      const c=b.mesh.position.clone().project(camera)
      if(c.z<0||c.z>1)continue
      const pixels=b.size*height/((2*Math.tan(camera.fov*Math.PI/360))*camera.position.distanceTo(b.mesh.position))
      const distance=Math.hypot((c.x-p.x)*width*.5/(.54*pixels+12),(c.y-p.y)*height*.5/(.215*pixels+12))
      if(distance<1&&distance<best){id=b.id;best=distance}
    }
    return id
  }
  function disturb(x,y,width,height){
    ray.setFromCamera(new T.Vector2(x/width*2-1,1-y/height*2),camera)
    scatter(members,ray.ray.origin.toArray(),ray.ray.direction.toArray())
  }
  function reset(){
    yaw=.061;pitch=.052;zoom=1
    const heading=members[selected].yaw
    broadside=wide?0:heading-Math.round(heading/Math.PI)*Math.PI
  }
  function choose(id){
    if(id==null){wide=true;reset();return}
    selected=id;wide=false
    for(const a of members)a.mesh.geometry=shapes[a.type][+(a.guide||a.id===selected)]
    reset()
  }
  return {scene,camera,members,shared,
    setSubstrate(texture){shared.substrate.value=texture;shared.coated.value=1},
    setScales(texture){scales.value=texture;painted.value=1},
    advance,look,pick,disturb,choose,reset,
    get moving(){return pending},get selected(){return members[selected]},get wide(){return wide},
    get zoom(){return zoom},get yaw(){return yaw},get pitch(){return pitch},
    orbit(dx,dy){yaw+=dx;pitch=T.MathUtils.clamp(pitch+dy,-1.03,1.13)},
    scale(v){zoom=T.MathUtils.clamp(v,wide?.76:.69,wide?1.72:1.52)}}
}
