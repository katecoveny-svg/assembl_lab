// The return view shares the main House studio's bentwood seats, veneer,
// tap, crockery, recessed fireplace and profile of the brass task light.
// Geometry behind the camera is batched with the fixed shell rather than
// counted as supplier stock or made selectable.
import * as T from 'three'
import {bentwoodStool} from '../../architecture/house/src/bentwood.mjs'
import {hearth} from '../../architecture/house/src/hearth.mjs'
import {eased} from '../../architecture/house/src/tailoring.mjs'

export function joinery({root,add,box,rod,room,palette,atelier}){
  const {pitch,stonePitch}=palette
  const veneer=atelier?.fronts??palette.veneer
  let slab=atelier?.worktop??palette.slab
  const mat=(color,roughness=.61,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness})
  const smoke=mat(0x423129,.44,.35),bronze=mat(0xcfac75,.32,.48)
  const lining=mat(0x191616),enamel=mat(0x252125,.23,.31),porcelain=mat(0xf4e4c9)
  const led=mat(0xffe8c5);led.emissive.setHex(0xffd19a)
  const seatFabric=room.fabric.clone();seatFabric.color.set(0xbaa990)
  const timber=veneer.clone()
  if(atelier)timber.userData.shadow=.9
  timber.color.multiplyScalar(.9)
  let variant=0
  function panel(x,y,z,w,h,d,m,r=.004){
    const o=eased(add,x,y,z,w,h,d,m,r)
    if(m.map){
      const uv=o.geometry.attributes.uv
      const offset=++variant*.359,size=m===slab?stonePitch:pitch
      for(let i=0;i<uv.count;i++)uv.setXY(i,offset+uv.getX(i)/size,.23*offset+uv.getY(i)/size)
    }
    return o
  }
  const cx=-.602,cz=-5.28
  // Shift the island by a few centimetres into the kitchen so that the room
  // camera can move freely between the side of the island and the library.
  const x=cx-.22,z=cz
  const gap=1.53,boxW=.627
  panel(cx,.072,-7.625,gap*2+.96,.144,.517,smoke)
  panel(cx,.5,-7.62,gap*2,.799,.558,timber)
  panel(cx,.908,-7.624,gap*2+.022,.043,.661,slab)
  panel(cx,1.274,-7.868,gap*2,.711,.072,slab)
  panel(cx,2.277,-7.674,gap*2,1.307,.448,smoke)
  for(let i=-1;i<=1;i++){
    const a=cx+i*1.017
    for(let j=0;j<3;j++)panel(a,.253+.254*j,-7.314,1.011,.241,.058,veneer)
  }
  for(let i=0;i<6;i++)panel(cx-1.275+.51*i,2.279,-7.438,.504,1.291,.043,veneer)
  for(const side of [-1,1])for(let j=0;j<2;j++){
    const a=cx+side*(gap+.32+boxW*j)
    panel(a,1.5,-7.63,boxW-.005,2.834,.613,timber)
    panel(a,2.413,-7.302,boxW-.01,1.002,.053,veneer)
    if(side>0&&j===0){
      panel(a,1.176,-7.298,.609,.905,.053,enamel)
      panel(a,1.109,-7.266,.525,.661,.019,lining)
      panel(a,1.47,-7.218,.483,.024,.069,bronze)
      panel(a,1.544,-7.263,.112,.024,.021,lining)
      for(const b of [-1,1])rod([a+b*.205,1.553,-7.233],[a+b*.205,1.553,-7.292],.033,bronze)
      panel(a,.402,-7.3,.615,.611,.057,veneer)
      panel(a,1.765,-7.3,.615,.253,.057,veneer)
    }else{
      panel(a,.996,-7.302,.616,1.795,.053,veneer)
      panel(a-.243*side,1.081,-7.255,.015,.32,.053,bronze)
    }
  }
  panel(cx,1.614,-7.494,2.986,.016,.095,led)
  panel(cx,1.592,-7.743,3.04,.021,.218,bronze)
  panel(cx,.931,-7.634,.79,.008,.479,enamel)
  for(const i of [-1,1])for(const j of [-1,1]){
    add(new T.TorusGeometry(.098,.002,6,40),smoke,cx+.174*i,.938,-7.63+.12*j).rotation.x=Math.PI/2
  }
  for(let i=0;i<3;i++){
    const a=cx+.79+i*.182,b=-7.706+i*.082,h=.21+i*.035
    room.turn(a,.934,b,[[.06,0],[.078,.012],[.078,h],[.062,h+.015]],porcelain)
    panel(a,.95+h,b,.119,.014,.117,timber)
    room.shade(a,.935,b,.284,.236,.51)
  }
  // The cantilever, not the front of the drawers, is over the seats.
  const w=2.797
  panel(x,.047,z-.153,w-.154,.094,.692,smoke)
  panel(x,.456,z-.147,w-.092,.724,.726,timber)
  for(let i=0;i<43;i++){
    const slat=box(x-1.312+.0625*i,.459,z+.231,.037,.732,.052,veneer)
    if(atelier)atelier.slat(slat,i)
  }
  for(const i of [-1,1])panel(x+i*(w/2-.032),.43,z,.056,.86,1.055,slab,.006)
  const start=root.children.length
  room.island(x,.935,z,w,1.067,-.242,-.089,.484,.353)
  atelier?.mixers(start,x,z)
  // Cut the return surface from the same travertine as the rear worktop.
  const counter=root.children[start],uv=counter.geometry.attributes.uv
  counter.material=slab
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/stonePitch,uv.getY(i)/stonePitch)
  room.shade(x,.001,z,w*1.47,1.77,.62)
  // Leave the worktop clear along the living-room camera path.
  for(let i=-1;i<=1;i++)bentwoodStool({root,room,add,rod,smoke,bronze,veneer:palette.veneer,pitch,seatFabric},
    x+i*.795,z+.679+(i===0?.078:0),i===0?.073:i*.17)
  const lamps=root.children.length
  for(const i of [-1,1])rod([x+i*.777,2.954,z],[x+i*.777,2.033,z],.006,smoke)
  panel(x,2.008,z,2.064,.068,.064,bronze,.009)
  panel(x,1.975,z,2.034,.011,.045,led,.003)
  atelier?.pendants(lamps,x,z)
  slab=palette.slab
  // The worktop sits well back from the glazing,
  // so use a short task light over it instead of raising general exposure.
  const task=new T.PointLight(0xffcf94,1.8,3.86,1.82)
  task.position.set(cx,1.54,-7.362);root.add(task)
  // Reset the hearth to its original recessed proportions, with a slim
  // negative joint between the bookshelf and the stone.
  const fx=5.67,fz=-7.56
  panel(fx,.134,fz+.264,2.356,.268,1.195,slab,.015)
  panel(fx,.287,fz+.264,2.24,.038,1.15,lining,.006)
  room.shade(fx,.001,fz+.67,3.61,1.69,.51)
  panel(fx,.68,fz-.303,1.37,.776,.121,lining)
  for(const i of [-1,1]){
    panel(fx+i*.9025,.679,fz+.108,.435,.746,.953,slab,.008)
    panel(fx+i*.677,.679,fz+.11,.019,.746,.945,lining)
  }
  panel(fx,2.009,fz+.103,2.24,1.902,.947,slab,.008)
  panel(fx,1.055,fz+.125,2.24,.011,.946,lining)
  const begin=root.children.length
  const flicker=hearth({root,add},fx,fz+.173,{day:true,enclosed:true,level:.91})
  const stove=new T.Group();stove.name='hearth'
  for(const piece of root.children.slice(begin))stove.add(piece)
  root.add(stove)
  return light=>{
    led.emissiveIntensity=[1.1,2.4,.26][light]
    task.intensity=[1.72,2.36,.22][light]
    stove.visible=light!==2
    flicker(2.17)
  }
}
