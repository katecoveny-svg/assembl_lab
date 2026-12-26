// The lab's journey: one evening, and nothing in it ever comes apart. From the water beside the boat, round her stern and in through
// the open doors to her saloon; out again and over the water to the garden; in at the open end of the house to its living room. Then a
// sheet of paper with the house drawn on it slides across (the page does that part) and leaves the same drawing lying on the bare deck.
// You come down to the water in front, and there the house goes up out of it at full size (raise.js).
// Whole numbers are the places you stop: 0 the water, 1 the boat, 2 the garden, 3 the living room, 4 the house. 3.5 is the drawing.
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x)),lerp=(a,b,t)=>a+(b-a)*t
export const BERTH=[13.3,0,17]
const LIES=2.566                      // the way she lies at anchor
export const TURN=3.44                // the view changes here, behind the paper

// A curve through every key, whatever the distance between them, without a jolt at any of them.
export function curve(keys,u,at){
 const n=keys.length;let i=0;while(i<n-2&&u>keys[i+1][0])i++
 const t=k=>keys[k][0],v=k=>keys[k][at],slope=k=>{
  if(k<=0||k>=n-1)return 0
  const a=t(k)-t(k-1),b=t(k+1)-t(k),da=(v(k)-v(k-1))/a,db=(v(k+1)-v(k))/b
  // Where the path turns back on itself it comes to rest instead of overshooting.
  return da*db<=0?0:(a+b)*3/((2*b+a)/da+(b+2*a)/db)
 }
 const h=t(i+1)-t(i),s=clamp((u-t(i))/h),s2=s*s,s3=s2*s
 return v(i)*(2*s3-3*s2+1)+slope(i)*h*(s3-2*s2+s)+v(i+1)*(3*s2-2*s3)+slope(i+1)*h*(s3-s2)
}

export function voyage(local){
 // H is the house's own plan: x along its front, y inland, z up.
 const H=(x,y,z)=>local(x,z,-y)
 // And S is the boat's: metres forward of midships, up, and to starboard.
 const c=Math.cos(LIES),s=Math.sin(LIES),S=(x,y,z)=>[BERTH[0]+x*c+z*s,y,BERTH[2]-x*s+z*c]
 const paths=[false,true].map(tall=>{
  const f=(wide,phone)=>tall?phone:wide
  const path=()=>{const keys=[];return {keys,key(u,eye,to,fov,line,pitch=0,turn=null){
   let yaw=turn??Math.atan2(eye[0]-to[0],eye[2]-to[2]);const was=keys.at(-1)?.[4]??yaw
   while(yaw-was>Math.PI)yaw-=2*Math.PI;while(yaw-was<-Math.PI)yaw+=2*Math.PI
   keys.push([u,...eye,yaw,pitch,fov,line])
  }}}
  const a=path(),b=path(),key=a.key
  // The first view is also a still (lab-wide, lab-tall).
  key(0,[f(-1.77,-17.76),2.2,f(42.98,70.75)],BERTH,f(36,46),f(.655,.525))
  key(.34,S(-9.5,2.7,f(-18,-24)),S(-3.5,0,0),f(40,50),f(.57,.50))
  key(.56,S(-17.0,3.9,-7.2),S(-4,0,0),f(44,54),f(.57,.52))
  key(.70,S(-12.4,3.95,-2.6),S(-1,0,.1),f(48,58),f(.60,.50))
  key(.82,S(-7.4,3.02,-.62),S(-1,0,.2),f(54,62),f(.52,.37))
  key(.92,S(-4.95,2.56,-.56),S(-.9,0,1.05),f(56,66),f(.48,.38))
  key(1.12,S(-4.15,2.42,-.95),S(-.9,0,1.55),f(54,66),f(.46,.37))
  key(1.26,S(-5.4,2.62,-.30),S(1.6,0,5.4),f(54,64),f(.49,.44))
  key(1.40,S(-7.4,2.95,1.7),S(5,0,16),f(50,60),f(.50,.46))
  key(1.54,S(-5.6,3.0,6.6),S(14,0,34),f(48,58),f(.49,.46))
  key(1.70,S(4.4,2.95,18),S(24,0,48),f(46,56),f(.47,.45))
  key(1.88,H(11.5,-18,2.8),H(24.5,0,0),f(46,56),f(.45,.44))
  key(2.12,H(16.2,-14.6,2.8),H(26,1,0),f(46,56),f(.45,.44))
  key(2.40,H(17.4,-6.6,3.0),H(6,1.4,0),f(48,58),f(.50,.50))
  key(2.62,H(12.4,-1.9,2.80),H(-2,-.6,0),f(52,62),f(.52,.52))
  key(2.72,H(9.4,-1.66,2.64),H(-1.6,.6,0),f(53,63),f(.54,.52))
  key(2.90,H(5.6,-1.60,2.52),H(-.6,2.1,0),f(54,66),f(.56,.36))
  key(3.12,H(4.5,-1.45,2.48),H(-1.2,2.2,0),f(54,66),f(.56,.36))
  key(3.60,H(3.6,-1.30,2.48),H(-1.8,2.3,0),f(54,66),f(.56,.36))
  // Overhead the view is square to the plan and holds still, so the drawing on the page (tools/house-on-the-water/drawing.py) lies
  // exactly over the one on the deck. Then down to the water in front, to stand there while the house goes up.
  const over=H(f(-1.6,2.6),f(-2.2,-.7),f(27,35)),square=f(.375,1.946)
  b.key(3.40,over,[0,0,0],f(40,46),.5,-Math.PI/2,square)
  b.key(3.63,over,[0,0,0],f(40,46),.5,-Math.PI/2,square)
  b.key(3.70,H(f(-2.6,-.6),f(-11,-13),f(22,27)),H(f(-1.2,-.4),0,0),f(42,50),f(.50,.48),f(-1.06,-1.08))
  b.key(3.765,H(f(-3.4,-3.4),f(-24,-29),f(9.5,11)),H(f(-1.2,-.2),0,0),f(44,52),f(.52,.45),f(-.36,-.33))
  b.key(3.82,H(f(-5.6,-5),f(-28.6,-35),f(4.0,4.6)),H(f(-1.8,.6),0,0),f(45,53),f(.51,.40),f(-.09,-.08))
  b.key(3.90,H(f(-8.2,-7.2),f(-29.0,-36.2),f(2.7,3.0)),H(f(-3,1),0,0),f(45,53),f(.50,.38),f(-.012,-.01))
  b.key(4.6,H(f(-10.6,-9.4),f(-29.4,-37),f(2.1,2.4)),H(f(-3.8,1.3),0,0),f(45,53),f(.50,.38))
  return [a.keys,b.keys]
 })
 return {berth:BERTH,heading:()=>LIES,
  at(u,tall){
   const k=paths[tall?1:0][u<TURN?0:1],q=i=>curve(k,u,i)
   return {eye:[q(1),q(2),q(3)],yaw:q(4),pitch:q(5),fov:q(6),line:q(7),aboard:smooth((u-.78)/.12)*(1-smooth((u-1.22)/.12)),near:Math.max(smooth((u-.70)/.16)*(1-smooth((u-1.40)/.16)),smooth((u-2.62)/.2)*(1-smooth((u-TURN)/.01)))}
  },
  // What can be seen from each place, so that it is there before you are.
  needs:u=>u<.4?['boat','house','ground','garden']:u<2.35?['boat','house','ground','surfaces','garden']:u<TURN?['house','surfaces','rooms','ground','garden']:['house','surfaces','rooms','ground','garden','boat'],
  way:[1,0],band:.55,bow:()=>1e4,
  // When the house goes up out of its drawing (raise.js), and from where on the way that is.
  built:u=>u<TURN?1:clamp((u-3.765)/.205),turns:TURN}
}
