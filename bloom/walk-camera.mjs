// Metres in the painting habitat. Look towards -Z, Euler pitch and yaw in radians.
const lake=[.24,1.25,-5.21,-.077,-.042]
const spring = {
  lake,
  overview: [0, 1.45, 4.6, -.098, 0],
  falls:    [-2.58, 1.05, 1.95, -.215, -.474],
  water:    [-.21, .705, 2.49, -.161, .148],
  meadow:   [2.76, 1.58, 2.07, -.331, .652]
}

export function walkCamera(T, camera, canvas, notify = () => {}, tap = () => {}, embedded = false) {
  const brook={
    lake,
    overview:[-.64,1.65,4.44,-.096,-.091],
    water:[-1.53,.91,2.03,-.115,-.112],
    falls:[-1.14,.787,3.10,-.262,-.164],
    meadow:[.46,.765,2.34,-.298,.265]
  }
  let poses=spring
  function layout(bed){
    poses=bed?brook:spring
    if(first){
      pose.splice(0,5,...poses.overview)
      target.splice(0,5,...pose)
      apply()
    }
  }
  const {clamp, lerp} = T.MathUtils
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const originalTouch = canvas.style.touchAction
  const originalTab = canvas.getAttribute('tabindex')
  canvas.style.touchAction = embedded ? 'pan-y pinch-zoom' : 'none'
  if (canvas.tabIndex < 0) canvas.tabIndex = 0
  const listeners = new AbortController()
  const on = (el, type, fn) => el.addEventListener(type, fn, {signal:listeners.signal, passive:false})
  const points = new Map(), keys = new Set()
  const pose = poses.overview.slice(), target = pose.slice()
  let crossing=null
  let selected = 'overview', flight, click, first = true

  function apply() {
    // Keep the camera above the near flax when looking from the right bank.
    const clearance = clamp((pose[0]-.63)*1.8,0,1)*clamp((3.52-pose[2])*1.55,0,1)
    camera.position.set(pose[0], Math.max(pose[1],clearanceAt(pose[0],pose[2]), .64+.73*clearance, .64+1.45*clamp(1.24-pose[2],0,1)*clamp((pose[2]+4.85)*.97,0,1)), pose[2])
    camera.rotation.set(pose[3], pose[4], 0, 'YXZ')
    camera.updateMatrixWorld()
  }
  apply()

  function enter(){
    if(!first || reduce.matches)return
    pose.splice(0,5,...poses.overview)
    go('overview')
    if(poses===brook)target.splice(0,5,-.94,1.39,3.68,-.084,-.097)
    else target.splice(0,5,-.44,1.32,3.97,-.118,-.071)
    flight.duration=3.6
    flight.arc=.06
    flight.arriving=true
    apply()
  }

  function go(name) {
    if (!Object.hasOwn(poses, name)) return
    keys.clear()
    click = null
    const to = poses[name]
    const distance = Math.hypot(pose[0]-to[0], pose[1]-to[1], pose[2]-to[2])
    flight = {from:pose.slice(), elapsed:0, duration:1.12+Math.min(2.67,.56*distance), arc:Math.min(1.48,distance*.38)}
    for (let i=0; i<5; ++i) target[i] = to[i]
    crossing=null
    selected = name
    notify(name)
  }

  function manual() {
    if (!selected) return
    for (let i=0; i<5; ++i) target[i] = pose[i]
    flight = crossing = null
    selected = ''
    notify('')
  }

  function keepOnBank() {
    const x=target[0]=clamp(target[0],-3.23,3.23)
    // Rise over the planting on the way across the pond to the outer shore.
    target[2]=clamp(target[2],-17.4,5.15)
    // At the outer ends of the path turn across the pool. A side step
    // carries the eye around the flowers rather than into a thicket.
    const angle=Math.atan2(x,Math.max(2.,target[2]))*clamp((target[2]+2.8)/4.,0,1)
    target[4]=clamp(target[4],Math.max(-.91,angle-.66),Math.min(.91,angle+.66))
  }
  // Lift above the two sloping spits when leaving the garden. Walking
  // out of the channel reveals the rear of the near planting.
  function clearanceAt(x,z) {
    const left=clamp((-x-.39)*.91,0,1)*clamp((z+14.25)*.63,0,1)*clamp((-z-6.5)*.72,0,1)
    const right=clamp((x-.43)*1.23,0,1)*clamp((z+12.8)*.65,0,1)*clamp((-z-6.25)*1.2,0,1)
    return .64+Math.max(1.47*left,1.41*right)
  }
  // A single sideways move at water level, with a small counter-pan.
  // After settling, the view stays put. Drag, pinch or keys cancel it.
  function crossInlet(){
    if(!reduce.matches)crossing={time:0,from:pose.slice()}
  }
  function dolly(metres) {
    target[0]-=Math.sin(target[4])*metres
    target[2]-=Math.cos(target[4])*metres*(1+1.15*clamp((-target[2]-3)*.38,0,1))
    keepOnBank()
  }

  function update(dt,playing) {
    dt = Number.isFinite(dt) ? Math.max(0,dt) : 0
    let moved = first
    first = false
    if (keys.size) {
      const held = (a,b) => +(keys.has(a)||keys.has(b))
      const side = held('ArrowRight','KeyD')-held('ArrowLeft','KeyA')
      const along = held('ArrowUp','KeyW')-held('ArrowDown','KeyS')
      const step = Math.min(dt,.1)*1.36/Math.max(1,Math.hypot(side,along))
      dolly(along*step)
      target[0]+=side*step*Math.cos(target[4])
      target[2]-=side*step*Math.sin(target[4])
      keepOnBank()
      target[1] = clamp(target[1]+(+keys.has('KeyE')-keys.has('KeyQ'))*step*.7, .64, 2.15)
    }
    if (flight) {
      const f = flight
      if(f.arriving && !playing){flight=null;pose.splice(0,5,...target);apply();return true}
      f.elapsed += dt
      const u = reduce.matches ? 1 : Math.min(1, f.elapsed/f.duration)
      const t = u*u*u*(10+u*(-15+6*u))
      for (let i=0; i<5; ++i) pose[i] = lerp(f.from[i],target[i],t)
      // Travel around the rim of the pond with a slight rise through the turn.
      const bow = 4*t*(1-t)*f.arc
      pose[2] = Math.min(5.15, pose[2]+bow)
      pose[1] = Math.min(2.15, pose[1]+bow*.53)
      if (u===1){
        flight = null
        if(selected==='lake')crossInlet()
      }
      moved = true
    } else if(crossing) {
      if(playing&&!reduce.matches){
        const c=crossing
        const f=Math.min(1,(c.time+=dt)/9.5),t=f*f*(3-2*f)
        pose[0]=lerp(c.from[0],-1.05,t)
        pose[1]=lerp(c.from[1],1.036,t)
        pose[2]=lerp(c.from[2],-5.97,t)
        pose[4]=lerp(c.from[4],-.089,t)
        target.splice(0,5,...pose)
        if(f===1)crossing=null
        moved=true
      }
    } else {
      const k = reduce.matches ? 1 : 1-Math.exp(-14*dt)
      for (let i=0; i<5; ++i) {
        const d = target[i]-pose[i]
        if (!d) continue
        pose[i] = Math.abs(d)<.00001 ? target[i] : pose[i]+k*d
        moved = true
      }
    }
    if (moved) apply()
    return moved
  }

  on(canvas,'pointerdown',e=>{
    if (e.button!==0 || points.size>=2) return
    canvas.focus({preventScroll:true})
    canvas.setPointerCapture(e.pointerId)
    const p = {x:e.clientX,y:e.clientY}
    click = points.size ? null : p
    points.set(e.pointerId,p)
  })

  on(canvas,'pointermove',e=>{
    const p = points.get(e.pointerId)
    if (!p) return
    const x=e.clientX, y=e.clientY, dx=x-p.x, dy=y-p.y
    if (click && Math.hypot(dx,dy)<6) return
    click = null
    manual()
    if (points.size===2) {
      const other = Array.from(points.values()).find(q=>q!==p)
      const span = (a,b)=>Math.max(10,Math.hypot(a-other.x,b-other.y))
      dolly(2.4*Math.log(span(x,y)/span(p.x,p.y)))
    } else {
      const px = 2*Math.tan(camera.fov*Math.PI/360)/Math.max(1,canvas.clientHeight)
      // Share lateral motion between translation and looking around, so close
      // stems slide past distant ones even on a small touch screen.
      const speed=(2.34+3.4*clamp((-target[2]-3)*.5,0,1))*px
      const angle=Math.atan2(target[0],Math.max(2.,target[2]))*clamp((target[2]+2.8)/4.,0,1)
      target[0]-=dx*speed*Math.cos(angle)
      target[2]+=dx*speed*Math.sin(angle)
      target[4]-=dx*px*(target[2]<-3?.22:.34)
      keepOnBank()
      target[3] = clamp(target[3]+dy*px*.92, -.57, .06)
    }
    p.x=x; p.y=y
  })

  function release(e) {
    if (!points.delete(e.pointerId)) return
    const start = click
    click = null
    if (e.type!=='pointerup'||!start||Math.hypot(e.clientX-start.x,e.clientY-start.y)>=6) return
    const rect = canvas.getBoundingClientRect()
    const u=(e.clientX-rect.left)/rect.width, v=(e.clientY-rect.top)/rect.height
    if (u>=0 && u<=1 && v>=0 && v<=1) tap(u,v)
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) on(canvas,type,release)

  if (!embedded) on(canvas,'wheel',e=>{
    e.preventDefault()
    const px=e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1
    manual()
    dolly(clamp(-e.deltaY*px*(e.ctrlKey?.014:.0027),-.65,.65))
  })
  on(canvas,'keydown',e=>{
    if (e.metaKey||e.altKey||e.ctrlKey) return
    if (e.code==='Home') {e.preventDefault();go('overview');return}
    if (!/^(Arrow(Left|Right|Up|Down)|Key[WASDQE])$/.test(e.code)) return
    e.preventDefault()
    manual()
    keys.add(e.code)
  })
  on(canvas,'keyup',e=>keys.delete(e.code))
  function reset() {
    keys.clear()
    click = null
    for (const id of points.keys()) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
    points.clear()
  }
  on(canvas,'blur',reset)
  on(window,'blur',reset)
  function dispose() {
    listeners.abort()
    reset()
    canvas.style.touchAction = originalTouch
    if (originalTab===null) canvas.removeAttribute('tabindex')
    else canvas.setAttribute('tabindex',originalTab)
  }
  // A visit carries only metres and radians, rounded to three decimals.
  // Enforce the same shoreline, height and heading limits as manual travel.
  function snapshot() {
    return [...camera.position.toArray(),pose[3],pose[4]].map(v=>Math.round(v*1000)).join(',')
  }
  function arrive(entry) {
    if (!entry) return false
    const name = Object.hasOwn(poses,entry.view) ? entry.view : ''
    let p = name ? poses[name] : null
    if (typeof entry.eye === 'string' && /^-?\d{1,5}(,-?\d{1,5}){4}$/.test(entry.eye)) {
      const v = entry.eye.split(',').map(n=>Number(n)/1000)
      const [x,y,z,pitch,yaw] = v
      if (Math.abs(x)<=3.23 && y>=.64 && y<=2.15 && z>=-17.4 && z<=5.15 &&
          pitch>=-.57 && pitch<=.06 && Math.abs(yaw)<=.91) p=v
    }
    if (!p) return false
    reset()
    first=false
    flight=crossing=null
    target.splice(0,5,...p)
    keepOnBank()
    pose.splice(0,5,...target)
    selected=name
    notify(name)
    apply()
    if(name==='lake'&&p===lake)crossInlet()
    return true
  }
  return {layout,enter,go,update,dispose,snapshot,arrive,reset}
}
