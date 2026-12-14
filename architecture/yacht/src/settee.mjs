import {loftGeometry} from './saloon.mjs'

// Each squab follows its own crown and rake. Piping and the pressed seam
// share the same section, including the broad turn at the outer corners.
const power=x=>Math.sign(x)*Math.pow(Math.abs(x),.43)
const seat=[[0,.84],[.04,.941],[.15,.989],[.3,1],[.57,1],
  [.665,.992],[.72,1],[.835,.973],[.94,.852],[1,.586],[1.028,.26]]
const rest=[[0,.807],[.067,.941],[.165,.996],[.334,1],[.542,.962],
  [.638,.915],[.659,.897],[.688,.917],[.87,.89],[.954,.779],[.987,.58],[1,.31]]
export function settee({x,side,cloth,welt,add,line,index}){
  for(const back of [false,true]){
    const shape=(a,[h,k])=>{
      const u=power(Math.cos(a))*k,v=power(Math.sin(a))*k
      const tuck=Math.exp(-((Math.abs(u)-.825)**2)*140)
      const eased=.0032*Math.sin(a*14+index)*tuck
      const crown=(1-u*u)*(1-v*v)
      const px=x+.473*u+.0025*Math.sin(8*a+index)*h
      if(!back)return [px,4.029+.192*h+.022*crown*h+eased,
        1.058*side+.373*v+side*.013*u*u]
      return [px,4.106+.564*h+.014*h*(1-u*u)+eased,
        side*(1.25+.104*h+.024*u*u)+.118*v-side*.031*Math.sin(3.9*h)*crown]
    }
    add(loftGeometry(back?rest:seat,shape),cloth)
    const ring=back?[.66,.906]:[.663,1.001]
    const path=Array.from({length:49},(_,i)=>shape(i*Math.PI/24,ring))
    line(path,.0038,welt).castShadow=false
  }
}
