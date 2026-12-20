// Bay of Islands · a freestanding, modelled house in metre coordinates.
// Architectural surfaces use tiled material maps. All viewpoints share one world.
import {daylight} from '/showrooms/grounds/daylight.mjs?v=sun4'
import {environment,court} from './palm-kit.js?v=bay5'
import {passage,clearScene} from './palm-walk.js?v=bay5'
import {house} from './palm-house.js?v=ps7'
import {terrace} from './palm-terrace.js?v=bay8'
import {dining} from './palm-dining.js?v=bay6'
import {lounge} from './palm-lounge.js?v=bay7'
import {desert} from './palm-desert.js?v=bay8'
import {life} from './palm-life.js?v=ps7'
import {oasis} from './palm-oasis.js?v=bay11'

export async function createSummer(options){
 const ctx=environment(options),{T,scene,camera,renderer,low,reduced}=ctx
 const walk=passage(ctx,'springs')
 const shade=daylight(ctx),pieces=[shade],solids=[],ground=[]
 const colors=[0xe86732,0x307b85,0xa17c42].map(c=>new T.Color(c))
 // Paired weaves and trims. Share the existing normal, linen and shadow maps.
 const linen=[0xffffff,0x77b3b7,0xcbbb88].map(c=>new T.Color(c))
 function setFabric(index){
  dye=colors[index]?index:0
  ctx.swatch.copy(colors[dye])
  for(const part of pieces)part?.setLinen?.(linen[dye])
  water.invalidate()
 }
 let room,galley,water,dye=0,evening=0,mood=0,w=1,h=1,dead=false
 function dispose(){if(!dead){dead=true;clearScene(ctx,pieces)}}
 try{
  for(const builder of [desert,court,house,lounge,dining,terrace,oasis,life]){
   const group=new T.Group()
   scene.add(group)
   if([house,lounge,dining,terrace].includes(builder))solids.push(group)
   if(builder===court)ground.push(group)
   const part=builder({...ctx,group})
   if(builder===court)water=part
   if(builder===house)galley=part
   if(builder===lounge)room=part
   pieces.push(part)
   // Allow scroll, touch and reef animation between expensive builders.
   if(low||builder===house||builder===dining){
    if(globalThis.scheduler?.yield)await globalThis.scheduler.yield()
    else await new Promise(resolve=>setTimeout(resolve,0))
   }
  }
  shade.bake(solids,ground,{x:0,z:-3.24,x0:-9.4,x1:9.4,z0:-7.55,z1:1.07},true)
  await ctx.ready()
  if(renderer.extensions.has('KHR_parallel_shader_compile')){
   await renderer.compileAsync(scene,camera)
  }else{
   renderer.compile(scene,camera)
   await new Promise(resolve=>setTimeout(resolve,0))
  }
 }catch(err){dispose();throw err}
 function resize(width,height,travelling=false){
  w=Math.max(1,width);h=Math.max(1,height)
  const zoom=Math.min(2,window.visualViewport?.scale||1)
  const budget=travelling?(low?1020000:2220000):(low?1680000:4420000)
  const cap=travelling?(low?1.85:1.65):(low?2.4:2)
  const dpr=Math.min((devicePixelRatio||1)*zoom,cap,Math.sqrt(budget/(w*h)))
  ctx.resize(w,h,dpr)
  walk.size(w,h);water.invalidate()
 }
 function save(){return {...walk.state(),fabric:dye,dusk:evening}}
 function restore(v={}){
  walk.restore(v)
  evening=mood=Number(!!+v.dusk);ctx.light(mood)
  setFabric(+v.fabric)
 }
 // Product views use the same geometry, reflection and shadows as the walk.
 // Orbit a real target, maintaining the distance to it and the lens angle.
 const details={
  flower:[[2.04,1.18,8.94],[1.88,1.12,8.63],43,65],
  lounge:[[-2.85,1.66,-1.91],[-4.95,1.99,-3.22],44,62],
  dining:[[4.09,1.64,-.78],[5.32,.69,-1.74],43,68],
  kitchen:[[1.98,1.46,-4.98],[2.231,1.25,-6.32],43,69]
 }
 let detail=null
 function inspect(key){
  const spec=details[key]
  detail=null
  if(spec){
   walk.stop()
   const [pos,target,wide,tall]=spec
   const centre=new T.Vector3(...target)
   const offset=new T.Vector3(...pos).sub(centre)
   detail={centre,offset,wide,tall,turn:0,pitch:0,range:1}
  }
  water.invalidate()
 }
 function orbit(x,y){
  if(!detail)return walk.move(x,y)
  detail.turn=T.MathUtils.clamp(detail.turn-x*1.85,-.52,.52)
  detail.pitch=T.MathUtils.clamp(detail.pitch+y*1.2,-.32,.32)
 }
 const orbitAxis=new T.Vector3(0,1,0)
 function render(t,dt,skim=0,twilight=0){
  if(dead)return
  if(!detail)walk.update(dt)
  else{
   const {centre,offset,turn,pitch,range,wide,tall}=detail
   camera.position.copy(offset).applyAxisAngle(orbitAxis,turn).multiplyScalar(range)
   camera.position.y+=pitch*offset.length()
   camera.position.add(centre)
   camera.lookAt(centre)
   camera.fov=w<h?tall:wide
   camera.updateProjectionMatrix()
   camera.updateMatrixWorld()
  }
  if(skim&&!detail){
   // The next eye position sits just above the pool. Blend back to
   // the walking route while keeping the leading edge of the terrace in view.
   const destination=camera.quaternion.clone()
   camera.position.lerp(new T.Vector3(1.85,.57,6.92),skim)
   camera.lookAt(1.66,-1.1,6.48)
   camera.quaternion.slerp(destination,1-skim)
   camera.updateMatrixWorld()
  }
  const hour=Math.max(evening,twilight)
  if(mood!==hour){
   mood+=(hour-mood)*(reduced?1:Math.min(1,dt*4))
   if(Math.abs(mood-hour)<.002)mood=hour
   ctx.light(mood)
  }
  for(const part of pieces)part?.update?.(t,mood)
  renderer.render(scene,camera)
 }
 function tap(x,y){
  const hit=walk.hit(x,y,[water.surface])
  if(hit&&walk.progress<.62){water.ripple(hit.point);return}
  if(walk.touring){walk.stop();return}
  walk.step(walk.progress+(walk.progress>.92?-.15:.125))
 }
 return {renderer,render,save,restore,resize,dispose,tap,walk,
  get transitioning(){return mood!==evening||(!detail&&walk.moving)},
  inspect,move:orbit,zoom(r){if(detail)detail.range=T.MathUtils.clamp(detail.range*r,.8,1.29);else walk.zoom(r)},
  reset(){inspect(null);walk.reset()},
  setOven(on){galley?.setOven(on);water.invalidate()},
  pendant(on){room?.pendant(on);water.invalidate()},
  fabric(index=(dye+1)%3){setFabric(index)},
  dusk(){evening=1-evening;if(reduced){mood=evening;ctx.light(mood)}},
  travel(){if(walk.touring)walk.stop();else walk.travel()}
 }
}
