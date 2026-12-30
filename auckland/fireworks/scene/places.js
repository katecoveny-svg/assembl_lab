// Where to stand. x runs east and z south from the middle of the city, in metres, y is height above the sea; the Sky Tower is at -390.6, -188.3.
export const TOWER={x:-390.6,z:-188.3,ground:29.6,pod:219.6,top:357.6}
const look=(eye,to,focal,line)=>{const[x,y,z]=eye,dx=to[0]-x,dy=to[1]-y,dz=to[2]-z;return {x,y,z,yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz)),focal,line}}
export const PLACES=[
 {id:'tower',name:'Sky Tower',view:look([-716,149,372],[-390.6,154,-188.3],1.02,.714),tall:look([-670,123,285],[-390.6,132,-188.3],1.30,.696),far:[390,655]},
 {id:'crown',name:'Tower close-up',view:look([-205,180,-486],[-390.6,192,-188.3],.83,.786),tall:look([-238,179,-428],[-390.6,196,-188.3],1.06,.748),far:[320,530]},
 {id:'water',name:'Waitematā',view:look([-70,6,-1590],[-311,6,-188],1.15,.681),tall:look([-120,4,-1590],[-361,3,-188],1.46,.66),far:[535,780]},
 {id:'viaduct',name:'Te Wero',view:look([-508,3.6,-1040],[-410,3.6,-188],.89,.795),tall:look([-508,3.6,-1040],[-420,3.6,-188],1.11,.746),far:[410,630]},
 {id:'east',name:'Eastern wharves',view:look([1250,95,-1320],[-295,110,-220],1.27,.64),tall:look([1160,95,-1280],[-285,105,-224],1.61,.645),far:[570,975]},
 {id:'bridge',name:'Harbour Bridge',view:look([-2650,121,-2740],[-1060,80,-930],1.19,.63),tall:look([-2575,135,-2750],[-645,115,-510],1.56,.638),far:[1050,1610]},
 {id:'above',name:'Above the city',view:look([620,430,-1500],[-330,150,-188],1.05,.60),tall:look([420,470,-1500],[-360,190,-188],1.15,.60),far:[700,1000]}
]
