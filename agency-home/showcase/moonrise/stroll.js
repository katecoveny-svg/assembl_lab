// The homepage's journey: one unbroken move through one evening. From the water, over the terrace and in through the open door; past
// the fire and the sofa; round to the table, which lays itself for dinner as you reach it; out at the open end of the house, over the
// garden, to the yacht, which rises from the waterline up. Nothing that has been made ever comes apart.
// Whole numbers are the places you stop: 0 the water, 1 just inside the door, 2 the sofa, 3 the table, 4 the yacht.
import {curve} from './voyage.js'
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x)),lerp=(a,b,t)=>a+(b-a)*t
export const BERTH=[43.5,0,-41]

export function stroll(local){
 // The house's own plan: x along its front, y inland, z up.
 const H=(x,y,z)=>local(x,z,-y)
 const paths=[false,true].map(tall=>{
  const f=(wide,phone)=>tall?phone:wide,keys=[]
  const key=(u,eye,to,fov,line)=>{
   let yaw=Math.atan2(eye[0]-to[0],eye[2]-to[2]);const was=keys.at(-1)?.[4]??yaw
   while(yaw-was>Math.PI)yaw-=2*Math.PI;while(yaw-was<-Math.PI)yaw+=2*Math.PI
   keys.push([u,...eye,yaw,0,fov,line])
  }
  // The first view is also a still (home-wide, home-tall). On a wide screen what you came to see sits to the right: the words are bottom left.
  key(0,H(f(-13.4,-14.5),f(-31,-42),f(1.65,2)),H(f(-2.2,1),f(-2.2,0),0),f(46,50),f(.70,.60))
  key(.30,H(f(-9.4,-10),f(-22,-26),2.0),H(f(-.4,1),0,0),f(46,52),f(.58,.54))
  key(.58,H(f(-2.2,-1.6),-11.4,2.45),H(1.0,1,0),f(48,58),f(.54,.52))
  key(.78,H(1.05,-5.3,2.60),H(.5,2,0),f(52,64),f(.54,.52))
  key(.90,H(1.45,-3.70,2.60),H(f(-3.15,-2.3),f(1.23,1.9),0),f(54,68),f(.55,.40))
  key(1.12,H(2.15,-3.02,2.58),H(f(-3.75,-3.1),f(.83,1.7),0),f(54,68),f(.55,.37))
  key(1.50,H(3.7,-1.95,2.52),H(-1.8,2.0,0),f(54,66),f(.55,.38))
  key(1.88,H(f(4.7,5.2),-1.50,2.48),H(-.9,2.15,0),f(54,66),f(.56,.36))
  key(2.12,H(f(4.35,4.7),-1.38,2.46),H(-1.2,2.2,0),f(54,66),f(.56,.36))
  key(2.46,H(3.9,-1.25,2.46),H(4.9,4.2,0),f(54,66),f(.52,.40))
  key(2.84,H(f(3.55,3.3),f(-.98,-.75),2.40),H(f(8.53,9.5),f(3.2,1.15),0),f(51,62),f(.43,.36))
  key(3.14,H(f(4.05,3.8),f(-1.16,-.90),2.34),H(f(8.58,9.5),f(3.07,1.2),0),f(51,62),f(.42,.35))
  key(3.38,H(6.9,-1.72,2.44),H(15,-.6,0),f(52,64),f(.48,.46))
  key(3.54,H(11.0,-2.15,2.70),H(30,-6.5,0),f(50,62),f(.50,.48))
  key(3.72,H(17.8,-13,3.05),H(41,-12.4,0),f(46,56),f(.48,.46))
  key(3.88,[f(41.2,42.6),3.15,f(-7,11)],[f(35.6,43.0),0,f(-45,-45)],f(38,50),f(.42,.34))
  key(4.12,[f(43.2,43.6),3.2,f(-5.6,13.2)],[f(36.8,43.7),0,f(-45,-45)],f(36,49),f(.41,.34))
  key(4.6,[f(44.2,44.1),3.25,f(-5,14)],[f(37.6,44.2),0,f(-45,-45)],f(36,49),f(.41,.34))
  return keys
 })
 return {berth:BERTH,heading:()=>.42,
  at(u,tall){
   const k=paths[tall?1:0],q=i=>curve(k,u,i)
   // Indoors the view leans less with the pointer.
   return {eye:[q(1),q(2),q(3)],yaw:q(4),pitch:q(5),fov:q(6),line:q(7),aboard:0,near:smooth((u-.62)/.2)*(1-smooth((u-3.5)/.2))}
  },
   // What can be seen from each place, so that it is there before you are. From the water a wide screen takes in the trees beside the house.
  needs:(u,tall)=>u<.62?tall?['house','ground']:['house','ground','garden']:u<2.35?['house','ground','surfaces','rooms']:u<3.45?['house','ground','surfaces','rooms','garden']:['house','ground','surfaces','rooms','garden','boat'],
  laid:u=>clamp((u-2.42)/.46),
  // She is built from the waterline up, her bow a little ahead, so every part has something under it. Metres, and metres a second.
  way:[-.05,1],band:.14,rate:3.2,hull:[-.7,6],bow:u=>u>=4?1e4:lerp(-.7,6,smooth((u-3.60)/.33)),
  built:()=>1,turns:-1}
}
