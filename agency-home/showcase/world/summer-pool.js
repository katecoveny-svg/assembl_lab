// Palm Springs · a freestanding, modelled house in metre coordinates.
// Architectural surfaces use tiled material maps. All viewpoints share one world.
import {daylight} from '/showrooms/grounds/daylight.mjs?v=field2'
import {environment,court} from './palm-kit.js?v=field2'
import {passage,clearScene} from './palm-walk.js?v=field2'
import {house} from './palm-house.js?v=field2'
import {terrace} from './palm-terrace.js?v=field2'
import {dining} from './palm-dining.js?v=field2'
import {lounge} from './palm-lounge.js?v=field2'
import {desert} from './palm-desert.js?v=field2'
import {oasis} from './palm-oasis.js?v=field2'

export async function createSummer(options){
 const ctx=environment(options),{T,scene,camera,renderer,low,reduced}=ctx
 const walk=passage(ctx,'springs')
 const shade=daylight(ctx),pieces=[shade],solids=[],ground=[]
 const colors=[0xe86732,0x198c95,0xb4b24a].map(c=>new T.Color(c))
 let water,dye=0,evening=0,mood=0,scale=1,w=1,h=1,slow=0,dead=false
 function dispose(){if(!dead){dead=true;clearScene(ctx,pieces)}}
 try{
  for(const builder of [desert,court,house,lounge,dining,terrace,oasis]){
   const group=new T.Group()
   scene.add(group)
   if([house,lounge,dining,terrace].includes(builder))solids.push(group)
   if(builder===court)ground.push(group)
   const part=builder({...ctx,group})
   if(builder===court)water=part
   pieces.push(part)
   if(builder===house||builder===dining)await new Promise(resolve=>setTimeout(resolve,0))
  }
  shade.bake(solids,ground,{x:0,z:-3.24,x0:-9.4,x1:9.4,z0:-7.55,z1:1.07},true)
  await ctx.ready()
 }catch(err){dispose();throw err}
 function resize(width,height){
  w=Math.max(1,width);h=Math.max(1,height)
  const dpr=Math.min(devicePixelRatio||1,low?1.85:1.65,Math.sqrt((low?1020000:2220000)/(w*h)))
  ctx.resize(w,h,dpr*scale)
  walk.size(w,h);water.invalidate()
 }
 function save(){return {...walk.state(),fabric:dye,dusk:evening}}
 function restore(v={}){
  walk.restore(v)
  evening=mood=Number(!!+v.dusk);ctx.light(mood)
  dye=colors[+v.fabric]?+v.fabric:0;ctx.swatch.copy(colors[dye])
 }
 function render(t,dt){
  if(dead)return
  walk.update(dt)
  if(mood!==evening){
   mood+=(evening-mood)*(reduced?1:Math.min(1,dt*4))
   if(Math.abs(mood-evening)<.002)mood=evening
   ctx.light(mood)
  }
  for(const part of pieces)part?.update?.(t,mood)
  renderer.render(scene,camera)
  if(dt>0&&dt<.35&&scale===1){
   slow=Math.max(0,slow+(dt>.062?1:-.54))
   if(slow>16){scale=.76;resize(w,h)}
  }
 }
 function tap(x,y){
  const hit=walk.hit(x,y,[water.surface])
  if(hit&&walk.progress<.62){water.ripple(hit.point);return}
  if(walk.touring){walk.stop();return}
  walk.step(walk.progress+(walk.progress>.92?-.15:.125))
 }
 return {render,save,restore,resize,dispose,tap,walk,
  move:walk.move,zoom:walk.zoom,reset:walk.reset,
  fabric(){dye=(dye+1)%3;ctx.swatch.copy(colors[dye]);water.invalidate()},
  dusk(){evening=1-evening;if(reduced){mood=evening;ctx.light(mood)}},
  travel(){if(walk.touring)walk.stop();else walk.travel()}
 }
}
