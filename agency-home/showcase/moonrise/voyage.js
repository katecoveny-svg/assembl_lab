// The lab's journey: one unbroken move. From the water beside the yacht, over her stern and into the saloon. She swings on her
// anchor while you sit in her, until the house lies ahead; then the bow takes itself apart and you go on across the water. The
// garden grows as you reach it. In at the open end of the house, through its rooms, and up through the roof until they lie below
// you as a plan. Whole numbers are the places you stop: 0 the water, 1 the saloon, 2 the garden, 3 the living room, 4 the plan.
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x)),lerp=(a,b,t)=>a+(b-a)*t
export const BERTH=[13.3,0,17]
const AWAY=2.566,HOME=1.606           // the way she lies when you find her, and when she has come round
const swing=u=>{const x=clamp((u-.80)/.44);return lerp(AWAY,HOME,x*x*x*(x*(6*x-15)+10))}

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
 // Everything is measured from the yacht: metres forward of midships, up, and to starboard. Once she has come round, the shore
 // holds still in that frame too, so one curve can run all the way. H is the house's own plan: x along its front, y inland, z up.
 const c=Math.cos(HOME),s=Math.sin(HOME)
 const H=(x,y,z)=>{const p=local(x,z,-y),a=p[0]-BERTH[0],b=p[2]-BERTH[2];return [a*c-b*s,p[1],a*s+b*c]}
 const facing=yaw=>yaw-HOME
 const paths=[false,true].map(tall=>{
  const f=(wide,phone)=>tall?phone:wide,keys=[]
  const key=(u,eye,to,fov,line,pitch=0,turn=null)=>{
   let yaw=turn??Math.atan2(eye[0]-to[0],eye[2]-to[2]);const was=keys.at(-1)?.[4]??yaw
   while(yaw-was>Math.PI)yaw-=2*Math.PI;while(yaw-was<-Math.PI)yaw+=2*Math.PI
   keys.push([u,...eye,yaw,pitch,fov,line])
  }
  key(0,[f(-1.5,-3.2),2.2,f(-30,-62)],[0,0,0],f(36,46),f(.655,.525))
  key(.36,[-10.5,2.7,f(-18,-24)],[-3.5,0,0],f(40,50),f(.57,.50))
  key(.58,[-18.4,3.35,-7.2],[-4,0,0],f(44,54),f(.55,.52))
  key(.72,[-15.4,3.45,-1.3],[0,0,0],f(50,60),f(.55,.54))
  key(.90,[f(-5.3,-5.6),f(2.72,2.78),.03],[6,0,0],f(56,72),f(.55,.41))
  key(1.12,[f(-4.1,-4.6),f(2.66,2.72),.03],[6,0,0],f(56,72),f(.55,.41))
  key(1.40,[-1.6,2.86,0],[9,0,0],f(52,64),f(.54,.46))
  key(1.60,[11,3.0,0],H(17,-2,0),f(46,56),f(.50,.49))
  key(1.86,H(11.5,-18,2.8),H(24.5,0,0),f(46,56),f(.45,.44))
  key(2.12,H(16.2,-14.6,2.8),H(26,1,0),f(46,56),f(.45,.44))
  key(2.40,H(17.4,-6.6,3.0),H(6,1.4,0),f(48,58),f(.50,.50))
  key(2.62,H(12.4,-1.9,2.80),H(-2,-.6,0),f(52,62),f(.52,.52))
  key(2.72,H(9.4,-1.66,2.64),H(-1.6,.6,0),f(53,63),f(.54,.54))
  key(2.90,H(5.6,-1.60,2.52),H(-.6,2.1,0),f(54,66),f(.56,.43))
  key(3.12,H(4.5,-1.45,2.48),H(-1.2,2.2,0),f(54,66),f(.56,.43))
  key(3.34,H(2.8,-2.3,3.3),H(-1.6,1.6,0),f(54,64),f(.54,.54),-.12)
  key(3.60,H(.6,-6.6,10.5),[0,0,0],f(48,58),f(.50,.50),-.86,facing(f(.80,1.72)))
  // From here the view is square to the plan and holds still, so the ink drawing (tools/house-on-the-water/plan.py) lies exactly over it.
  const over=H(f(-1.6,2.6),f(-2.2,-.7),f(27,35)),square=facing(f(.375,1.946))
  key(3.92,over,[0,0,0],f(40,46),.5,-Math.PI/2,square)
  key(4.6,over,[0,0,0],f(40,46),.5,-Math.PI/2,square)
  return keys
 })
 return {berth:BERTH,heading:swing,
  at(u,tall){
   const k=paths[tall?1:0],q=i=>curve(k,u,i),a=swing(u),C=Math.cos(a),S=Math.sin(a),x=q(1),z=q(3)
   return {eye:[BERTH[0]+x*C+z*S,q(2),BERTH[2]-x*S+z*C],yaw:q(4)+a,pitch:q(5),fov:q(6),line:q(7),aboard:smooth((u-.62)/.16)*(1-smooth((u-1.44)/.14))}
  },
  // Everything ahead of this many metres along her deck has come apart.
  way:[1,0],band:.55,bow:u=>u<1.22?1e4:lerp(10.9,-3.6,smooth((u-1.22)/.24)),
  // The house stands up to here.
  roof:u=>u<3.14?1e4:lerp(9.2,3.42,smooth((u-3.14)/.20)),
  grown:u=>clamp((u-1.52)/.50),
  drawn:()=>0}
}
