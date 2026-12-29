// Where to stand. x runs east and z south from the middle of the city, in metres, y is height above the sea; the Sky Tower is at -390.6, -188.3.
export const TOWER={x:-390.6,z:-188.3,ground:29.6,pod:219.6,top:357.6}
const look=(eye,to,focal,line)=>{const[x,y,z]=eye,dx=to[0]-x,dy=to[1]-y,dz=to[2]-z;return {x,y,z,yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz)),focal,line}}
export const PLACES=[
 {id:'water',name:'Out on the water',view:look([-70,3.2,-1590],[-300,3.2,-188],1.04,.665),tall:look([-120,3.2,-1590],[-362,3.2,-188],1.24,.64),far:[520,760]},
 {id:'viaduct',name:'Te Wero',view:look([-508,3.6,-1040],[-440,3.6,-188],.94,.86),tall:look([-508,3.6,-1040],[-420,3.6,-188],1.02,.86),far:[420,620]},
 {id:'above',name:'From above',view:look([620,430,-1500],[-330,150,-188],1.05,.60),tall:look([420,470,-1500],[-360,190,-188],1.15,.60),far:[700,1000]}
]
