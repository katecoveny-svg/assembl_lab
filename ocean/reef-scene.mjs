import {colony} from './cycle.mjs'
import {clearance} from './relief.mjs'
import {newJelly,drift,pilot} from './passage.mjs'
import {moon,jelly} from './moon.mjs?v=current4'
import {species} from './fish.mjs?v=1'
import {anatomy} from './specimen.mjs?v=current4'
import {fishVertex,fishFragment} from './skin.mjs?v=current4'
import {reef} from './reef-world.mjs?v=tidelight3'
import {school,step,scatter} from './shoal.mjs?v=gulf'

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
  shared.bed={value:new T.Vector4(0,0,0,0)}
  shared.canopy={value:.48}
  const helm=pilot(),medusa=jelly(T,shared,compact)
  const shapes=species.map((_,i)=>[anatomy(T,i,false,compact),anatomy(T,i,true,compact)])
  const members=school(compact)
  for(const a of members){
    const uniforms={...shared,scales,painted,kind:{value:a.type},stroke:{value:new T.Vector4(0,0,0,a.id+.79)}}
    const config={uniforms,vertexShader:fishVertex,fragmentShader:fishFragment,side:T.DoubleSide}
    const mesh=new T.Mesh(shapes[a.type][+a.guide],[new T.ShaderMaterial(config),new T.ShaderMaterial({...config,transparent:true,forceSinglePass:true})])
    mesh.scale.setScalar(a.size);mesh.userData.fish=a.id
    a.mesh=mesh;a.stroke=uniforms.stroke.value
    scene.add(mesh)
  }
  const orb=newJelly(members.length,moon.length)
  orb.mesh=medusa.root
  const animals=[...members,orb]
  let noJelly=false,seasonSun=1
  const floor=reef(T,scene,shared,compact)
  let nursery=null,stage=null
  function study(month){
    if(month!==null&&(!Number.isInteger(month)||month<0||month>11))return
    if(month!==null&&!nursery)nursery=colony(T,scene,shared,floor)
    if(month!==null&&(selected!==orb.id||wide))choose(orb.id)
    stage=month
    nursery?.select(month)
    reset()
  }
  function canopy(study){
    shared.bed.value.set(...Array.from({length:4},(_,i)=>study.life[i]===undefined?0:.15+.85*Math.sqrt(study.life[i])))
    shared.canopy.value=study.forest
    // Let part of the school shelter near the visitor's newly grown
    // canopy. Population size and generation are never inferred from it.
    for(const a of members){
      if(a.guide||a.visited||a.controlled||a.type===2)continue
      const slot=a.id%4,v=study.life[slot]
      a.cover=v==null||a.id%3===0?0:.26+.65*Math.sqrt(v)
    }
    seasonSun=.95+.13*study.sun
  }
  let time=0,selected=0,broadside=0,bearing=.061,yaw=.061,pitch=.052,zoom=1,wide=false,pending=false
  const focus=new T.Vector3(),target=new T.Vector3(),eye=new T.Vector3(),ray=new T.Raycaster()
  const pickable=members.map(m=>m.mesh)
  const stepSize=1/60
  let carry=0
  function advance(dt,flow=1,sky=null){
    carry+=Math.min(.12,dt)
    while(carry>=stepSize){
      time+=stepSize;helm.advance(stepSize,flow)
      step(members,stepSize,time,flow)
      if(!orb.controlled)drift(orb,stepSize,time,flow)
      carry-=stepSize
    }
    shared.current.value=flow
    shared.elapsed.value=time
    shared.depthShift.value=sky?sky.tide*.21:0
    shared.daylight.value=sky?.light==null?seasonSun:.56+sky.light*.46-.28*sky.night
    if(sky)shared.sun.value.set(Math.sin(sky.solar)*.8,Math.max(.38,Math.sin(sky.altitude)), -Math.cos(sky.solar)*.8).normalize()
    else shared.sun.value.set(-.39,.63,-.78).normalize()
    for(const a of animals){
      const low=clearance(a.pos[0],a.pos[2])-shared.depthShift.value+(a===orb?.132:.03)
      if(a.pos[1]<low)a.pos[1]=low
    }
    nursery?.pose(time)
    medusa.pose(orb,time,orb.controlled)
    for(const a of members){
      if(a.guide)shared[['shadowA','shadowB','shadowC'][a.type]].value.set(...a.pos,a.size)
      a.mesh.position.set(...a.pos)
      a.mesh.rotation.set(a.bank,a.yaw,a.pitch,'YZX')
      a.stroke.set(a.phase,a.amplitude,a.turn,a.id+.79)
    }
  }
  function look(aspect,dt=0,snap=false){
    const a=animals[selected],swim=!!helm.subject,moonView=!wide&&a===orb
    camera.aspect=aspect
    camera.fov=360/Math.PI*Math.atan(Math.tan(21*Math.PI/180)/Math.max(.42,Math.min(aspect,1)))
    camera.updateProjectionMatrix()
    const fov=Math.tan(camera.fov*Math.PI/360)
    // At a three-quarter angle the snout can project half a body length
    // towards the lens. Preserve space below the jaw above the controls.
    const facing=wide?0:Math.abs(Math.sin(yaw+broadside-a.yaw))
    const macro=nursery?.active
    const radius=macro?(stage>=9?.058:.046)*Math.max(1,1/aspect)/fov/zoom:swim?Math.max(.73,a.size*1.93)*Math.max(1,.59/aspect)/zoom:
      moonView?a.size*Math.max(1.38,.83/fov,.94/(aspect*fov))/zoom:wide?Math.max(.985,1.04/aspect)/fov/zoom:a.size*Math.max(1.08+.16*facing,Math.max(.57,.669/aspect)/fov/zoom)
    const vert=macro?(aspect<.85?.22:.18):wide?.14:swim?-.146:moonView?(aspect<.89?.204:.13):.078
    if(macro)target.copy(nursery.centre)
    else if(wide)target.set(0,.014,-.39)
    else target.copy(a.mesh.position)
    target.y=Math.max(-.54-shared.depthShift.value,target.y-radius*fov*vert)
    const k=(snap||stage!==null)?1:1-Math.exp(-(swim?11:8.8)*dt)
    const oldRange=camera.position.distanceTo(focus)
    focus.lerp(target,k)
    // Track the animal's position, leaving the reef stable as it turns.
    // Interpolate around the focus, so turning the camera never flies it
    // through the body to reach the opposite side.
    const desired=yaw+(macro?Math.PI:wide?0:swim?a.yaw+Math.PI/2+.219:broadside)
    const el=macro?Math.max(-.05,Math.min(1.17,pitch+.061)):pitch+(wide?.07:swim?.017:moonView?-.23:0)
    const arc=Math.atan2(Math.sin(desired-bearing),Math.cos(desired-bearing))
    bearing=snap?desired:bearing+arc*k
    const az=bearing
    eye.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(radius).add(target)
    if(macro)eye.y=Math.max(eye.y,floor(eye.x,eye.z)+.018-shared.depthShift.value)
    else eye.y=Math.max(-.59-shared.depthShift.value,clearance(eye.x,eye.z)-shared.depthShift.value,eye.y)
    // Lift the sightline over a crest before it passes between the
    // visitor and a swimmer. This uses the same live tide offset as the bed.
    if(!wide&&!macro){
      let y=eye.y
      for(let i=2;i<=9;i++){
        const u=i*.1
        const x=target.x+(eye.x-target.x)*u,z=target.z+(eye.z-target.z)*u
        const floor=clearance(x,z)-.073-shared.depthShift.value
        y=Math.max(y,target.y+(floor-target.y)/u)
      }
      eye.y=Math.max(eye.y,Math.min(target.y+1.27*radius,y))
    }
    const range=eye.distanceTo(target)
    camera.position.copy(eye).sub(target).setLength(oldRange+(range-oldRange)*k).add(focus)
    if(!macro)camera.position.y=Math.max(-.59-shared.depthShift.value,camera.position.y,clearance(camera.position.x,camera.position.z)-shared.depthShift.value)
    pending=(!snap&&Math.abs(arc)>.0001)||camera.position.distanceToSquared(eye)>1e-8||target.distanceToSquared(focus)>1e-8
    shared.sightline.value.copy(focus)
    camera.lookAt(focus)
    camera.updateMatrixWorld()
    const separation=new T.Vector3(),line=focus.clone().sub(camera.position)
    for(const b of members){
      // Cull schoolmates that would obscure the selected specimen.
      b.mesh.visible=true
      // Only the specimen in focus and large nearby profiles need a full
      // eye socket, paired fin ribs and tightly spaced gill stations.
      const previous=b.mesh.geometry===shapes[b.type][1]
      const near=b.size/(Math.max(.03,b.mesh.position.distanceTo(camera.position))*fov)
      b.mesh.geometry=shapes[b.type][+(!wide&&selected===b.id||near>(previous?.53:.67))]
      if(macro&&b.mesh.position.distanceTo(camera.position)<.52)b.mesh.visible=false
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
    if(!noJelly){
      const jellyHit=ray.intersectObject(medusa.pick,false)[0]
      if(jellyHit&&(!hits.length||jellyHit.distance<hits[0].distance))return orb.id
    }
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
    const heading=animals[selected].yaw
    broadside=wide||selected===orb.id?0:heading-Math.round(heading/Math.PI)*Math.PI
  }
  function choose(id){
    helm.release()
    if(id==null){wide=true;reset();return}
    selected=id;wide=false
    for(const a of members)a.mesh.geometry=shapes[a.type][+(a.guide||a.id===selected)]
    reset()
  }
  return {scene,camera,members,animals,shared,helm,canopy,study,get stage(){return stage},
    hideJelly(yes){noJelly=yes},
    get jellyVisible(){
      if(noJelly||nursery?.active)return false
      const v=orb.mesh.position.clone().project(camera)
      return v.z>0&&v.z<1&&Math.abs(v.x)<1.65&&Math.abs(v.y)<1.75
    },
    drawJelly(renderer,target,size){medusa.draw(renderer,camera,target,size)},
    setSubstrate(texture){shared.substrate.value=texture;shared.coated.value=1},
    setScales(texture){scales.value=texture;painted.value=1},
    advance,look,pick,disturb,choose,reset,
    get moving(){return pending},get selected(){return animals[selected]},get wide(){return wide},
    get zoom(){return zoom},get yaw(){return yaw},get pitch(){return pitch},
    orbit(dx,dy){yaw+=dx;pitch=T.MathUtils.clamp(pitch+dy,-1.03,1.13)},
    scale(v){zoom=T.MathUtils.clamp(v,wide?.76:.69,wide?1.72:1.52)}}
}
