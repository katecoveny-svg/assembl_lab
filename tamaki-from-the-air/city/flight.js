// The way through. Each stop is where the camera is, what it looks at and how long its lens is; between them it follows one smooth line.
// `line` is how far down the picture the thing it looks at sits; a phone gets its own aim where the wide one would crop.
export const STOPS=[
 {id:'westhaven',eye:[-2000,40,-1480],to:[-100,88,-420],focal:1.75,line:.43,phone:{to:[-190,84,-400],focal:1.72,line:.37}},
 {id:'wynyard',eye:[-1150,66,-1290],to:[-150,74,-480],focal:1.45,line:.44,phone:{to:[-210,80,-450],focal:1.5,line:.38}},
 {id:'viaduct',eye:[-600,70,-960],to:[20,82,-330],focal:1.20,line:.46,phone:{to:[-10,90,-360],focal:1.25,line:.40}},
 {id:'tower',eye:[-760,190,-520],to:[60,92,-120],focal:1.15,line:.50,phone:{to:[-130,120,-215],focal:1.05,line:.42}},
 {id:'park',eye:[-200,330,-420],to:[420,40,420],focal:1.05,line:.48,phone:{focal:1.15,line:.40}},
 {id:'domain',eye:[470,150,760],to:[985,84,1215],focal:1.25,line:.46,phone:{focal:1.35,line:.38}},
 {id:'one',eye:[850,82,1262],to:[901.5,80.5,1287.5],focal:1.30,line:.44,phone:{eye:[846,82,1259],focal:1.42,line:.36}}
]
const spline=(a,b,c,d,t)=>{const u=t*t,v=u*t;return .5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*u+(3*b-a-3*c+d)*v)}
export function route(p,aspect=1.6){
 const n=STOPS.length-1,x=Math.min(n-1e-6,Math.max(0,p*n)),i=Math.floor(x),t=x-i,small=aspect<=1,s=k=>{const q=STOPS[Math.min(n,Math.max(0,k))];return small?{...q,...q.phone}:q},at=(f,k)=>spline(s(i-1)[f][k],s(i)[f][k],s(i+1)[f][k],s(i+2)[f][k],t),e=[0,1,2].map(k=>at('eye',k)),o=[0,1,2].map(k=>at('to',k)),dx=o[0]-e[0],dy=o[1]-e[1],dz=o[2]-e[2],ease=t*t*(3-2*t),mix=f=>s(i)[f]+(s(i+1)[f]-s(i)[f])*ease
 return {x:e[0],y:e[1],z:e[2],yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz)),focal:mix('focal'),line:mix('line')}
}
