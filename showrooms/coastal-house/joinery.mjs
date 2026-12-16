// Fixed interior fit-out. Fronts, stone and fittings retain their Atelier
// target ids. Building components are separate from supplier stock.
import * as T from 'three'
import {counterStool} from './kitchen-seat.mjs'
import {millimetreParts} from '../../architecture/house/src/interior.mjs'
import {hearth} from '../../architecture/house/src/hearth.mjs'
import {eased} from '../../architecture/house/src/tailoring.mjs'
import {deckMixer,islandLight} from './kitchen-fittings.mjs'
import {islandTop,taskWash} from './kitchen-worktop.mjs'

// Appliance details in mm about the front of the oven. Batch the dials,
// handle and ventilation slots with the existing cabinet materials.
function ovenHardware(add,x,bronze,smoke,lining){
  const {place,block,cut,finish}=millimetreParts(add,x,1.553,-7.272,'cabinet')
  for(const side of [-1,1]){
    const dx=side*205
    const dial=(profile,m)=>place(cut(profile,32).rotateX(Math.PI/2),m,dx)
    dial([[0,-2],[34,-2],[36,0],[36,2],[35,3],[30,3],[30,6],[0,6]],smoke)
    dial([[0,4],[27,4],[29,6],[29,8],[28,9],[28,30],[27,32],
      [25,33],[23,33],[22,32],[0,32]],bronze)
    place(new T.BoxGeometry(2.4,13,2),lining,dx,19,32.6)
    // Protective collars keep the brushed pull clear of the glass.
    block(smoke,side*223,-83,5,24,27,10,3)
    block(bronze,side*223,-83,29,16,19,43,3)
    for(let i=0;i<4;i++)place(new T.BoxGeometry(62,4,3),lining,side*(36+i*67),-46,1)
  }
  const pull=cut([[0,-242],[8,-242],[10,-240],[10,240],[8,242],[0,242]],20)
  place(pull.rotateZ(Math.PI/2),bronze,0,-83,55)
  finish()
}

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
  let first=root.children.length
  function tag(key){
    for(const part of root.children.slice(first))part.userData.assembly??=key
    first=root.children.length
  }
  const cx=-.602,cz=-5.28
  // Shift the island by a few centimetres into the kitchen so that the room
  // camera can move freely between the side of the island and the library.
  const x=cx-.22,z=cz
  const gap=1.53,boxW=.627
  const wash=taskWash(slab,cx)
  panel(cx,.056,-7.675,gap*2+2.47,.112,.572,smoke)
  panel(cx,.493,-7.653,gap*2,.789,.624,timber)
  panel(cx,.908,-7.624,gap*2+.022,.043,.661,slab)
  panel(cx,1.274,-7.868,gap*2,.711,.072,slab)
  panel(cx,2.277,-7.713,gap*2,1.307,.526,smoke)
  for(let i=-1;i<=1;i++){
    const a=cx+i*1.017
    for(let j=0;j<3;j++)panel(a,.242+.258*j,-7.319,1.011,.251,.05,veneer)
  }
  for(let i=0;i<6;i++)panel(cx-1.275+.51*i,2.279,-7.438,.504,1.291,.043,veneer)
  for(const side of [-1,1])for(let j=0;j<2;j++){
    const a=cx+side*(gap+.32+boxW*j)
    panel(a,1.5,-7.649,boxW-.005,2.834,.651,timber)
    panel(a,2.413,-7.302,boxW-.01,1.002,.053,veneer)
    if(side>0&&j===0){
      panel(a,1.176,-7.298,.609,.905,.053,enamel)
      panel(a,1.109,-7.266,.525,.661,.019,lining)
      ovenHardware(add,a,bronze,smoke,lining)
      panel(a,.758,-7.269,.548,.011,.01,smoke)
      panel(a,1.544,-7.263,.112,.024,.021,lining)
      panel(a,.402,-7.3,.615,.611,.057,veneer)
      panel(a,1.765,-7.3,.615,.253,.057,veneer)
    }else{
      panel(a,.996,-7.302,.616,1.795,.053,veneer)
      const px=a-.243*side
      for(const end of [-1,1])panel(px,1.081+.14*end,-7.253,.014,.019,.052,bronze,.002)
      panel(px,1.081,-7.23,.017,.32,.018,bronze)
    }
  }
  panel(cx,1.619,-7.647,3.049,.022,.373,bronze)
  panel(cx,1.608,-7.532,2.986,.009,.036,led,.003)
  panel(cx,.931,-7.634,.79,.008,.479,enamel)
  for(const i of [-1,1])for(const j of [-1,1]){
    add(new T.TorusGeometry(.098,.002,6,40),smoke,cx+.174*i,.938,-7.63+.12*j).rotation.x=Math.PI/2
  }
  for(let i=0;i<3;i++){
    const a=cx+.79+i*.182,b=-7.706+i*.082,h=.21+i*.035
    const form=profile=>new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),32)
    add(form([[.054,0],[.062,0],[.074,.009],[.078,.019],[.078,h-.011],
      [.076,h-.006],[.07,h-.002],[.057,h],[.056,h+.005],[0,h+.005]]),porcelain,a,.929,b)
    const lid=form([[.057,0],[.062,.002],[.062,.012],[.061,.014],[.058,.015],[0,.015]])
    const {position:p,uv}=lid.attributes
    for(let k=0;k<p.count;k++)uv.setXY(k,(p.getX(k)+i)/pitch,(p.getZ(k)+p.getY(k))/pitch)
    add(lid,timber,a,.929+h,b)
    room.shade(a,.929,b,.284,.236,.56)
  }
  // A 280 mm overhang on the lounge side. The upper carcase is hollow
  // under the steel bowl, with drawer fronts facing the working aisle.
  const w=2.797
  panel(x,.048,z-.153,w-.164,.096,.686,smoke)
  panel(x,.371,z-.147,w-.104,.554,.726,timber)
  panel(x,.769,z+.197,w-.104,.25,.038,timber)
  panel(x,.769,z-.491,w-.104,.25,.038,timber)
  for(let i=0;i<43;i++){
    panel(x-1.3125+.0625*i,.493,z+.232,.037,.798,.047,veneer,.003)
  }
  for(let i=-1;i<=1;i++)for(let j=0;j<3;j++){
    panel(x+i*.894,.226+.263*j,z-.52,.888,.255,.024,veneer,.0025)
  }
  room.shade(x,.001,z,w*1.47,1.77,.62)
  tag('cabinet')
  islandTop({add,panel,stone:slab,pitch:stonePitch,lining},x,z,w)
  tag('worktop')
  if(atelier)atelier.mixers(first,x,z)
  else deckMixer(add,x,z)
  tag('mixer')
  const frame=palette.veneer.clone()
  frame.color.setHex(0x8b7565)
  frame.roughness=.74
  for(let i=-1;i<=1;i++)counterStool({root,room,add,rod,frame,bronze,veneer:palette.veneer,pitch,seatFabric},
    x+i*.795,z+.679+(i===0?.078:0),i===0?.073:i*.17,.57+.23*i)
  tag('stool')
  islandLight(add,x,z,led)
  atelier?.pendants(first,x,z)
  tag('pendant')
  slab=palette.slab
  // The worktop sits well back from the glazing,
  // so use a short task light over it instead of raising general exposure.
  const task=new T.PointLight(0xffd59a,.31,2.48,1.57)
  task.position.set(cx,1.45,-7.257);root.add(task)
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
    wash(light)
    task.intensity=[.29,.46,0][light]
    stove.visible=light!==2
    flicker(2.17)
  }
}
