// What each shell is made of. Colours are light, not paint: red, green and blue as bright as they burn.
import {BALL,RING,PALM,FLOWER,SPLIT} from './shells.js'
const GOLD=[7.0,3.69,.91],AMBER=[5.2,1.75,.22],CRIMSON=[6.8,.085,.37],WHITE=[6.4,6.1,5.6]
const PAIRS=[[[.55,2.1,8.2],[7.2,6.6,5.8]],[[.45,6.4,4.6],[1.0,2.4,8.0]],[[8.0,1.5,3.6],[7.0,5.2,2.2]],[[3.0,1.1,8.0],[.6,5.6,6.2]],[[7.6,3.2,.9],[7.8,.7,1.4]]]
/** Every shell is a few breaks at once. `light` is the colour and strength it throws on the city, `last` how long that takes to die away. */
export const SHELLS={
 pohutukawa:{name:'Pōhutukawa',light:[5.4,.75,.62],last:.85,boom:1,breaks:[
  {kind:FLOWER,a:CRIMSON,b:GOLD,reach:110,life:3.26,k:1.79,g:1.47,trail:1.24,size:2.18,n:180,glitter:.24},
  {kind:BALL,a:AMBER,b:GOLD,reach:43,life:1.85,k:2.32,g:.86,trail:.62,n:48,size:1.85,glitter:.39}]},
 willow:{name:'Gold willow',light:[4.6,2.3,.62],last:1.9,boom:1.25,breaks:[{kind:BALL,a:GOLD,b:AMBER,reach:128,life:5.96,k:1.04,g:2.09,trail:2.94,size:1.78,n:205,glitter:.82}]},
 palm:{name:'Palm',light:[4.4,3.2,1.9],last:1.0,boom:1.1,breaks:[{kind:PALM,a:[7.4,5.2,2.7],b:GOLD,reach:142,life:3.1,k:1.35,g:1.15,trail:1.78,n:104,size:2.73,glitter:.46}]},
 peony:{name:'Peony',light:null,last:.75,boom:.9,pairs:PAIRS,breaks:[{kind:BALL,reach:106,life:2.44,k:2.07,g:1.01,trail:1.04,size:2.18,n:180,glitter:.25},{kind:BALL,swap:true,reach:46,life:1.9,k:2.8,g:.6,trail:.47,n:60,size:1.94}]},
 crackle:{name:'Crackle',light:[4.8,3.6,2.2],last:.8,boom:.95,crackle:1.05,breaks:[{kind:BALL,a:AMBER,b:WHITE,reach:98,life:2.5,k:2.1,g:.85,trail:.80,size:1.95,glitter:.82}]},
 ring:{name:'Ring',light:null,last:.6,boom:.7,pairs:PAIRS,breaks:[{kind:RING,reach:92,life:2.0,k:2.3,g:.7,trail:.16,n:64,size:2.9},{kind:BALL,swap:true,reach:36,life:1.7,k:3,g:.6,trail:.1,n:46,size:2.4}]},
 split:{name:'Cross',light:[4.2,4.0,3.4],last:.8,boom:.8,crackle:.9,breaks:[{kind:SPLIT,a:WHITE,b:[2.2,5.4,7.6],reach:96,life:2.2,k:1.9,g:.8,trail:.36,n:92,size:3.1,turn:.72}]}
}
export const KINDS=['pohutukawa','willow','palm','peony','crackle']
