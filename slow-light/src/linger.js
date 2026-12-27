// Three places to stand in the house on the water: 1 the kitchen, round the corner from the lamps; 2 the sofa; 3 the table. Between them you walk,
// past the end of the hearth and along the glass.
import {curve} from '../../agency-home/showcase/moonrise/voyage.js'
// How far the eye opens in each place while it is dark there, and which lamps let it settle again: sofa, globes, lantern, kitchen.
const SEEN=[{most:2.3,lit:[.10,.16,.03,1]},{most:1.3,lit:[1,.8,.1,.05]},{most:1.25,lit:[.7,.5,.8,.02]}]
export function linger(local){
 const H=(x,y,z)=>local(x,z,-y)
 const paths=[false,true].map(tall=>{
  const f=(wide,phone)=>tall?phone:wide,keys=[]
  const key=(u,eye,to,fov,line)=>{let yaw=Math.atan2(eye[0]-to[0],eye[2]-to[2]);const was=keys.at(-1)?.[4]??yaw;while(yaw-was>Math.PI)yaw-=2*Math.PI;while(yaw-was<-Math.PI)yaw+=2*Math.PI;keys.push([u,...eye,yaw,0,fov,line])}
  key(.9,H(-8.4,-2.5,2.42),H(f(-3.6,-4.2),f(1.6,2.2),0),f(58,68),f(.52,.40))
  key(1.1,H(-8.4,-2.5,2.42),H(f(-3.6,-4.2),f(1.6,2.2),0),f(58,68),f(.52,.40))
  key(1.38,H(-5.4,-2.72,2.46),H(-1.6,-1.2,0),f(58,68),f(.54,.40))
  key(1.60,H(-1.8,-2.70,2.50),H(1.2,.6,0),f(56,68),f(.55,.38))
  key(1.80,H(1.9,-2.10,2.50),H(.6,2.2,0),f(55,67),f(.56,.37))
  key(1.95,H(f(4.7,5.0),-1.50,2.48),H(f(-.9,-.1),f(2.15,2.7),0),f(54,66),f(.56,.36))
  key(2.05,H(f(4.7,5.0),-1.50,2.48),H(f(-.9,-.1),f(2.15,2.7),0),f(54,66),f(.56,.36))
  key(2.45,H(f(4.2,3.6),f(-1.30,-1.8),2.46),H(f(4.4,3.2),4.2,0),f(53,66),f(.50,.38))
  key(2.95,H(f(3.8,1.9),f(-1.16,-2.2),2.38),H(f(8.0,6.2),f(3.4,2.4),0),f(53,64),f(.45,.37))
  key(3.1,H(f(3.8,1.9),f(-1.16,-2.2),2.38),H(f(8.0,6.2),f(3.4,2.4),0),f(53,64),f(.45,.37))
  return keys
 })
 return {berth:[0,0,0],heading:()=>0,turn:.10,
  at(u,tall){const k=paths[tall?1:0],q=i=>curve(k,u,i);return {eye:[q(1),q(2),q(3)],yaw:q(4),pitch:q(5),fov:q(6),line:q(7),aboard:0,near:1,bright:m=>{const[a,b,t]=u<2?[SEEN[0],SEEN[1],u-1]:[SEEN[1],SEEN[2],u-2],s=Math.max(0,Math.min(1,t)),f=v=>v.most+(1-v.most)*Math.min(1,v.lit.reduce((q,w,i)=>q+w*m[i],0));return f(a)*(1-s)+f(b)*s}}},
  needs:()=>['house','ground','surfaces','rooms','garden'],laid:()=>1,way:[0,1],band:.1,rate:1,hull:[0,1],bow:()=>0,built:()=>1,turns:-1}
}
