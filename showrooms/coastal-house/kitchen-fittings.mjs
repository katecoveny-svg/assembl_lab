// The room and House Studio share one deck-mounted mixer geometry.
import * as T from 'three'
import {millimetreParts,kitchenMixer} from '../../architecture/house/src/interior.mjs'

export function deckMixer(add,x,z,ink=false){
  kitchenMixer(add,x-.548,.935,z-.089,ink)
}

const metal=(color,roughness,metalness)=>new T.MeshStandardMaterial({color,roughness,metalness})
// Cable glands seat into the timber ceiling lining at 2.953 m. Use one
// common ceiling datum for the linear light and the staggered opal set.
export function islandLight(add,x,z,diffuser,globes=false){
  const {place,block,cut,finish}=millimetreParts(add,x,0,z,'pendant')
  const brass=metal(0xc69e69,.31,.79),flex=metal(0x3d342d,.69,.06)
  function cord(dx,below,r){
    place(cut([[0,2905],[7,2905],[8,2906],[8,2917],[11,2918],[r-2,2918],
      [r,2920],[r,2924],[r-1.2,2925],[r-1.2,2926.5],[r,2927.5],
      [r,2950],[r-1,2951.5],[r-1,2957],[0,2957]],24),brass,dx)
    place(cut([[2.8,2892],[4,2892],[5.5,2898],[5.5,2906],[0,2906]],12),flex,dx)
    place(new T.CylinderGeometry(3,3,2913-below,10),flex,dx,(2913+below)/2)
  }
  if(globes){
    for(const i of [-1,0,1]){
      const dx=i*733,h=i?2039:1931
      cord(dx,h+199,48)
      // A captive collar sits over the globe's open neck. Its shadow
      // line and the rolled shoulder stay readable from below.
      place(cut([[43,150],[54,150],[56,151],[56,155],[54,157],[45,158],
        [40,161],[36,166],[35,181],[34,182],[34,184],[35,185],[35,192],
        [33,195],[22,198],[10,199],[8,201],[8,211],[7,212],[0,212]],32),brass,dx,h)
      place(cut([[44,148],[53,148],[54,149],[54,150.5],[44,150.5]],32),flex,dx,h)
      const neck=Math.acos(151/158)
      place(new T.SphereGeometry(158,40,24,0,2*Math.PI,neck,Math.PI-neck),diffuser,dx,h)
    }
  }else{
    for(const i of [-777,777]){
      cord(i,2040,35)
      place(cut([[11,2038],[11,2046],[10,2047],[7,2047],[7,2064],[6,2065],[0,2065]],20),brass,i)
    }
    // The extruded body and lower light tray meet at a recessed joint.
    // Keep the same outside envelope and diffuser height.
    block(brass,0,2019,0,2064,46,64,4)
    place(new T.BoxGeometry(2060,4,61),flex,0,1995)
    block(brass,0,1985,0,2064,18,64,2.5)
    block(flex,0,1976,0,2027,4,45,1.7)
    block(diffuser,0,1974,0,2022,5,39,2.1)
    for(const side of [-1,1]){
      block(flex,side*1032,2009,0,2.8,60,58,1.15)
      block(brass,side*1035,2009,0,5,64,62,2)
      for(const dz of [-17,17]){
        place(new T.CylinderGeometry(3.3,3.3,1.8,10).rotateZ(Math.PI/2),flex,side*1037,2018,dz)
      }
    }
  }
  finish()
}
