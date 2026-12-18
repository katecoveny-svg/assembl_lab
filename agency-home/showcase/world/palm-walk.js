// An eye-height path on the open paving and between furniture groups.
// Looking around is independent of distance. There is no fixed viewing cone.
const limit=(x,a,b)=>Math.min(b,Math.max(a,x))
const ease=t=>t*t*(3-2*t)
const tau=Math.PI*2
const routes={
 springs:[
  // step, x, z, eye, bearing from -Z, pitch
  [0,5.81,10.83,1.69,-.59,-.057],
  [.14,4.91,7.05,1.54,-.59,-.058],
  [.29,4.72,3.28,1.58,-1.18,-.018],
  [.37,4.39,1.95,1.59,-.88,.01],
  [.48,1.99,1.38,1.59,-.88,-.055],
  [.56,.38,.74,1.57,-.63,-.067],
  [.66,.06,-1.34,1.55,-.79,-.11],
  [.76,.04,-3.16,1.53,-1.46,-.115],
  [.845,-.24,-4.32,1.55,-2.5,-.091],
  [.93,-.32,-5.63,1.55,-3.79,-.08],
  [1,.02,-5.85,1.54,-3.57,-.105]
 ],
 coast:[
  [0,3.68,6.36,1.45,-.435,-.06],
  [.17,3.38,4.59,1.51,-.50,-.06],
  [.32,3.43,2.18,1.53,-.52,-.012],
  [.48,2.85,.28,1.55,-.72,-.034],
  [.61,2.68,-1.58,1.53,-.72,-.068],
  [.74,2.62,-3.65,1.52,-1.16,-.104],
  [.83,2.29,-5.36,1.56,-1.99,-.135],
  [1,1.23,-5.63,1.52,-2.76,-.127]
 ]
}
export function passage(ctx,name,options={}){
 const {camera,T,reduced}=ctx
 const coast=name==='coast',route=routes[name]
 const ray=new T.Raycaster(),mouse=new T.Vector2()
 const aim=new T.Vector3()
 const pose=(v)=>{
  let i=0
  while(i<route.length-2&&route[i+1][0]<v)i++
  const a=route[i],b=route[i+1],l=route[Math.max(0,i-1)],r=route[Math.min(route.length-1,i+2)]
  const t=limit((v-a[0])/(b[0]-a[0]),0,1),span=b[0]-a[0]
  return a.map((x,k)=>{
   const m=(b[k]-l[k])/(b[0]-l[0]),n=(r[k]-a[k])/(r[0]-a[0])
   return x+(b[k]-x)*ease(t)+span*t*(1-t)*((1-t)*m-t*n)
  })
 }
 let paused=null,s=0,goal=0,yaw=0,tilt=0,pan=0,pitch=0,zoom=1,clock=0,run=0,from=0,duration=0
 let intro=reduced?0:1,aspect=1,anim=0,side=0,shift=0,active=false
 function state(){
  const x=(pan/tau+.5)%1
  return {step:+goal.toFixed(4),x:+((x<0?x+1:x)*2-1).toFixed(4),y:+(pitch/1.2).toFixed(4),zoom,shift:+shift.toFixed(3)}
 }
 function restore(v){
  s=goal=limit(+v.step||0,0,1)
  yaw=pan=limit(+v.x||0,-1,1)*Math.PI;pitch=tilt=limit(+v.y||0,-1,1)*1.2
  side=shift=limit(+v.shift||0,-1,1)
  zoom=limit(+v.zoom||1,.62,1.25)
  if(s||yaw||pitch||zoom!==1)intro=0
  paused=null;run=0;active=true
 }
 function cut(){if(run){goal=s;run=0}}
 function travel(target=paused??(goal>.5?0:1)){
  paused=null
  from=s;goal=limit(target,0,1)
  anim=0;duration=Math.max(1.1,Math.abs(s-goal)*(coast?9:17.6))
  run=1;active=true
  shift=0;pan=Math.round(yaw/tau)*tau;pitch=0;zoom=1
  if(reduced){s=goal;run=0}
 }
 function step(value){
  cut();paused=null
  goal=limit(value,0,1)
  if(reduced)s=goal
  active=true
 }
 function move(dx,dy){
  pan-=dx*3.55
  pitch=limit(pitch-dy*1.78,-1.16,1.16)
  active=true
 }
 function walk(k){
  if(k==='w'||k==='ArrowUp')step((run?s:goal)+.042)
  else if(k==='s'||k==='ArrowDown')step((run?s:goal)-.042)
  else if(k==='a'||k==='d'){
   cut();shift=limit(shift+(k==='a'?-.3:.3),-1,1);active=true
  }else if(k==='ArrowLeft'||k==='ArrowRight')move(k==='ArrowLeft'?.09:-.09,0)
  else return false
  return true
 }
 function stride(delta){
  // Accumulate thumb travel against the target, even on slower devices.
  step((run?s:goal)+delta*.49)
 }
 function reverse(){pan+=Math.PI;pitch=0;active=true}
 function update(dt){
  dt=limit(dt||0,0,.16)
  clock+=dt
  const a=reduced?1:1-Math.exp(-dt*12)
  if(run){
   anim=Math.min(1,anim+dt/duration)
   const u=anim<.1?anim*anim/.18:anim>.9?1-(1-anim)**2/.18:(anim-.05)/.9
   s=from+(goal-from)*u
   if(anim>=1){s=goal;run=0}
  }else s+=(goal-s)*a
  if(!reduced)intro=Math.max(0,intro-dt/3.2)
  yaw+=(pan-yaw)*a;tilt+=(pitch-tilt)*a;side+=(shift-side)*a
  const [,x,z,h,heading,angle]=pose(s)
  const drift=ease(intro)*(1-s)
  const offset=side*(coast?.28:.64)
  const widthScale=aspect<1?Math.min(1,(1-aspect)*2):0
  const orbit=heading+yaw+drift*.114-(coast?0:widthScale*(.235*(1-ease(limit(s/.32,0,1)))+.275*Math.exp(-(((s-.29)/.086)**2))))
  const el=limit(angle+tilt+(run?.002*Math.sin(clock*4):0)+.024*widthScale,-1.44,1.44)
  const gait=run&&!reduced?Math.sin(Math.PI*anim):0
  const bob=.012*Math.sin(2*Math.PI*27*s)*gait
  const sway=.017*Math.sin(Math.PI*27*s)*gait
  camera.position.set(x+sway*Math.cos(orbit)+offset-drift*(coast?.66:1.57),h+bob-.18*drift,z+sway*Math.sin(orbit))
  aim.set(Math.sin(orbit)*Math.cos(el),Math.sin(el),-Math.cos(orbit)*Math.cos(el)).add(camera.position)
  camera.lookAt(aim)
  const fov=2*Math.atan(Math.tan((coast?53:59)*Math.PI/360)*(1+widthScale*.49+s*.106)*zoom)*180/Math.PI
  if(fov!==camera.fov){camera.fov=fov;camera.updateProjectionMatrix()}
  camera.updateMatrixWorld()
  active=!!run||intro>0||Math.abs(side-shift)+Math.abs(pan-yaw)+Math.abs(pitch-tilt)+Math.abs(goal-s)>.0003
 }
 function hit(x,y,objects){
  mouse.set(2*x-1,1-2*y);ray.setFromCamera(mouse,camera)
  return ray.intersectObjects(objects,true)[0]
 }
 return {restore,state,walk,stride,travel,reverse,step,move,update,hit,
  zoom(r){zoom=limit(zoom*r,.62,1.25);active=true},
  reset(){intro=0;restore({})},
  size(w,h){aspect=w/h},
  get progress(){return s},get moving(){return active},get touring(){return !!run},
  get paused(){return paused!==null},
  stop(){if(run)paused=goal;cut();active=true}
 }
}
export function clearScene(ctx,pieces){
 const trash=new Set()
 for(const p of pieces)p?.dispose?.()
 ctx.scene.traverse(node=>{
  if(node.geometry)trash.add(node.geometry)
  if(node.isInstancedMesh||node.isLight)trash.add(node)
  for(const mat of [node.material].flat())if(mat)trash.add(mat)
 })
 for(const item of trash)item.dispose?.()
 ctx.dispose()
}
