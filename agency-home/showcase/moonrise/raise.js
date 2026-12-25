// How the house goes up. First there is only the deck, with the floor plan lying on it at full size. The hearth comes up out of the
// drawing, then the rooms with everything in them, until each stands on its own line. The roof goes out from the hearth to its edges, the
// floor above comes up through it, the lamps come down out of the ceiling, and the lights go on. Nothing moves the other way.
import {vec2,vec3,uniform,texture,positionLocal,positionWorld,positionGeometry,normalLocal,varying,abs,mix,smoothstep,step} from 'three/tsl'
const smooth=(t,a,b)=>{const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x)}
const DECK=1.045,ROOF=4.44,CEILING=4.17,HEARTH=[-3.6,-.5]
export function raising(plan,below){
 const hearth=uniform(1),rooms=uniform(1),roof=uniform(1),above=uniform(1),hung=uniform(1),lights=uniform(1),drawn=uniform(0)
 const place=varying(positionGeometry),y=positionLocal.y,dry=positionWorld.y.greaterThan(.01).or(below.lessThan(.5))
 const still=u=>u.greaterThan(.9995),left=u=>u.oneMinus()
 // What each kind of piece does: rise through the deck, go out from the hearth, rise through the roof, or come down through the ceiling.
 const is=(kind,k)=>step(abs(kind.sub(k)),.5)
 const piece=kind=>({
  at:q=>{
   const out=is(kind,3),x=q.x.sub(HEARTH[0]).mul(roof).add(HEARTH[0]),z=q.z.sub(HEARTH[1]).mul(roof).add(HEARTH[1])
   const down=is(kind,1).mul(left(hearth)).mul(7.5).add(is(kind,2).mul(left(rooms)).mul(3.2)).add(is(kind,4).mul(left(above)).mul(3.7)).sub(is(kind,5).mul(left(hung)).mul(1.9))
   return vec3(mix(q.x,x,out),q.y.sub(down),mix(q.z,z,out))
  },
  shown:dry.and(kind.lessThan(.5)
   .or(is(kind,1).greaterThan(.5).and(y.greaterThan(DECK).or(still(hearth))))
   .or(is(kind,2).greaterThan(.5).and(y.greaterThan(DECK).or(still(rooms))))
   .or(is(kind,3).greaterThan(.5).and(roof.greaterThan(.001)))
   .or(is(kind,4).greaterThan(.5).and(y.greaterThan(ROOF).or(still(above)))).and(kind.lessThan(3.5).or(above.greaterThan(.001)))
   .or(kind.greaterThan(4.5).and(y.lessThan(CEILING).or(still(hung))).and(hung.greaterThan(.001))))})
 // Everything that stands in the rooms.
 const inRooms={at:q=>vec3(q.x,q.y.sub(left(rooms).mul(3.2)),q.z),shown:dry.and(y.greaterThan(DECK).or(still(rooms)))}
 // The light was traced with the roof on. Until the roof has come this far, the evening falls straight in.
 const far=abs(place.x.sub(HEARTH[0])).div(19),covered=smoothstep(far,far.add(.2),roof.mul(1.25)),lift=normalLocal.y.mul(.5).add(.5),evening=mix(vec3(.17,.145,.175),vec3(.33,.315,.405),lift)
 const under=light=>mix(evening,light,covered)
 const drawing=c=>{
  const line=texture(plan,vec2(place.x.add(15.2).div(30.4),place.z.add(6.8).div(13.6))).r.mul(drawn).mul(step(.7,normalLocal.y)).mul(step(place.y,1.2))
  return mix(c,vec3(1.02,.93,.85),line.mul(.92))
 }
 if(plan){plan.flipY=false;plan.anisotropy=8;plan.needsUpdate=true}
 return {place,piece,rooms:inRooms,under,drawing,bare:dry.and(rooms.lessThan(.9995)),lit:dry.and(lights.greaterThan(.004)),
  // t runs from 0, only the drawing, to 1, finished. Returns how far up the lights are.
  to(t){
   hearth.value=smooth(t,0,.30);rooms.value=smooth(t,.13,.47);roof.value=smooth(t,.44,.67);above.value=smooth(t,.60,.82);hung.value=smooth(t,.66,.82)
   drawn.value=1-smooth(t,.40,.60);return lights.value=smooth(t,.80,1)
  }}
}
