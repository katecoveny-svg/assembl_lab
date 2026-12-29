// The boat, from wherever you like. The evening, the sea, the house on the shore and the light in her saloon are the ones the front pages are made of
// (agency-home/showcase/moonrise). There a page scrolls through them; here you stand where you please, and she can be painted, covered, lit and steered.
import * as T from 'three/webgpu'
import {opening} from '../../../../agency-home/showcase/moonrise/moonrise.js'
import {voyage} from '../../../../agency-home/showcase/moonrise/voyage.js'
import {WHEEL} from '../../../../agency-home/showcase/moonrise/saloon.js'

/** where you are, in her own measure (metres forward of midships, up from the waterline, to starboard), and which way you look. turn: how far she has swung, to port.
 *  open: 0 is framed exactly as the still picture is, 1 fills whatever shape the screen has */
export const view={eye:[-14,3,-24],yaw:0,pitch:0,fov:38,line:.5,aboard:0,near:0,turn:0,open:0}
let world=null
/** from her own measure to the sea's */
export const on=(x,y,z)=>world(x,y,z)
export async function open(canvas,low,{boat,webgl=false}={}){
 const way=local=>{
  const trip=voyage(local),B=trip.berth,heading=()=>trip.heading()+view.turn;world=(x,y,z)=>{const c=Math.cos(heading()),s=Math.sin(heading());return[B[0]+x*c+z*s,y,B[2]-x*s+z*c]}
  return {berth:B,heading,way:trip.way,band:trip.band,turn:0,turns:1e9,bow:()=>1e4,built:()=>1,needs:()=>['boat','house','ground','surfaces','garden'],
   at:()=>({eye:on(...view.eye),yaw:view.yaw+heading(),pitch:view.pitch,fov:view.fov,line:view.line,aboard:view.aboard,near:view.near})}
 }
 return opening(canvas,low,{webgl,front:'lab',way,at:()=>.5*view.open,boat,brush:true,root:new URL('/agency-home/showcase/moonrise/',import.meta.url).href,acts:['boat','house','ground','surfaces','garden','rooms']})
}

const ray=new T.Raycaster(),A=new T.Vector3(),D=new T.Vector3()
const sight=({cam,root},a,b)=>{ray.setFromCamera(new T.Vector2(2*a-1,1-2*b),cam);A.copy(ray.ray.origin);D.copy(A).add(ray.ray.direction);root.worldToLocal(A);root.worldToLocal(D).sub(A).normalize()}
/** what a finger is on (a across, b down, in screens): her paint, her covers, some other part of her, or the sea, and where that is */
export function pick(boat,a,b){
 sight(boat,a,b);const{vessel,root}=boat,solid=m=>!(m.transparent&&m.opacity<.8),hit=ray.intersectObject(root,true).find(h=>solid([h.object.material].flat()[0])),o=ray.ray.origin,d=ray.ray.direction,sea=d.y<-.004?-o.y/d.y:1e9
 if(!hit||hit.distance>sea)return sea<90?{on:'sea'}:null
 const p=root.worldToLocal(hit.point.clone()),m=[hit.object.material].flat()[0]
 return{on:vessel.painted.includes(m)||p.y<1.95&&p.x>-9.4&&Math.abs(p.z)>1.95?'hull':p.x>-3.86&&p.x<-.24&&p.z>-.48&&p.y<2.2&&p.y>1.35&&(p.z>.98||p.x>-1.26)||p.x>.7&&p.x<1.6&&p.z>.3&&p.z<1.75&&p.y>1.5?'covers':'boat',x:p.x,y:p.y,z:p.z}
}
/** where a finger is on her wheel: how far out from the middle, and how far round, clockwise from the top */
export function grasp(boat,a,b){
 sight(boat,a,b);const c=WHEEL.at,n=WHEEL.axis,e=[A.x-c[0],A.y-c[1],A.z-c[2]],k=-(e[0]*n[0]+e[1]*n[1]+e[2]*n[2])/(D.x*n[0]+D.y*n[1]+D.z*n[2]);if(!(k>0))return null
 const x=e[0]+D.x*k,y=e[1]+D.y*k,z=e[2]+D.z*k,up=x*-n[1]+y*n[0];return{out:Math.hypot(z,up)/WHEEL.wide,round:Math.atan2(z,up)}
}
