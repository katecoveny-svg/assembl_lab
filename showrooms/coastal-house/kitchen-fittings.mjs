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
      [r,2920],[r,2957],[0,2957]],28),brass,dx)
    place(new T.CylinderGeometry(3,3,2913-below,10),flex,dx,(2913+below)/2)
  }
  if(globes){
    for(const i of [-1,0,1]){
      const dx=i*733,h=i?2039:1931
      cord(dx,h+199,48)
      place(cut([[30,138],[45,146],[45,151],[44,153],[35,156],[30,161],
        [27,197],[26,199],[10,199],[8,201],[8,211],[7,212],[0,212]],32),brass,dx,h)
      place(new T.SphereGeometry(158,38,24),diffuser,dx,h)
    }
  }else{
    for(const i of [-777,777]){
      cord(i,2040,35)
      place(cut([[11,2038],[11,2046],[10,2047],[7,2047],[7,2064],[6,2065],[0,2065]],20),brass,i)
    }
    block(brass,0,2009,0,2064,66,64,5)
    block(flex,0,1976,0,2027,4,45,1.7)
    block(diffuser,0,1974,0,2022,5,39,2.1)
    for(const side of [-1,1]){
      block(flex,side*1032,2009,0,2.8,60,58,1.15)
      block(brass,side*1035,2009,0,5,64,62,2)
    }
  }
  finish()
}
