import {craft} from './equipment.mjs'
export const [rib,ski]=Object.keys(craft)
export const startLayout={
  loads:'Off',deckSource:'Concept',run:'',aft:'',forward:'',buffer:50,
  tender:rib,tLength:craft[rib][0],tWidth:craft[rib][1],tX:1.36,tZ:0,tAngle:0,
  jet:ski,jLength:craft[ski][0],jWidth:craft[ski][1],jX:1.51,jZ:-1.49,jAngle:0,
  pivotX:.34,pivotZ:1.38,baseRadius:.19,reach:2.6,hook:'Parked',
  exclusion:'None',hatchX:2.35,hatchZ:0,hatchLength:.55,hatchWidth:.54
}

// Origin at the centre of the aft limit of clear deck. X forward, Z starboard.
// The concept is an inscribed approximation, never factory platform data.
export function envelope(s){
  const manual=s.deckSource==='Measured'
  if(manual&&!(s.run>0&&s.aft>0&&s.forward>0))return null
  const run=manual?s.run:s.length*.146
  const aft=manual?s.aft:s.width*.63,forward=manual?s.forward:s.width*.305
  return {run,aft,forward,manual,outline:[[0,-aft/2],[run,-forward/2],[run,forward/2],[0,aft/2]]}
}
export function rectangle(x,z,l,w,angle=0){
  const a=angle*Math.PI/180,c=Math.cos(a),d=Math.sin(a)
  const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+i*c*l/2-j*d*w/2,z+i*d*l/2+j*c*w/2])
  return {x,z,l,w,c,d,points,angle}
}
const gap=(a,b,c,d)=>Math.abs((b.x-a.x)*c+(b.z-a.z)*d)-
  (a.l*Math.abs(c*a.c+d*a.d)+a.w*Math.abs(d*a.c-c*a.d)+
   b.l*Math.abs(c*b.c+d*b.d)+b.w*Math.abs(d*b.c-c*b.d))/2
// Separating axes of both oriented footprints. Touching buffered edges is OK.
export function overlaps(a,b){
  return Math.max(gap(a,b,a.c,a.d),gap(a,b,-a.d,a.c),gap(a,b,b.c,b.d),gap(a,b,-b.d,b.c))< -1e-8
}
function obstruction(s,a){
  const x=s.pivotX-a.x,z=s.pivotZ-a.z
  return Math.hypot(Math.max(0,Math.abs(x*a.c+z*a.d)-a.l/2),Math.max(0,Math.abs(z*a.c-x*a.d)-a.w/2))<s.baseRadius-1e-8
}
function clearance(deck,x,z){
  const slope=(deck.forward-deck.aft)/(2*deck.run)
  return Math.min(x,deck.run-x,(deck.aft/2+slope*x-Math.abs(z))/Math.hypot(1,slope))
}
function load(s,deck,hatch,key,x=s[key+'X'],z=s[key+'Z'],angle=s[key+'Angle']){
  const m=s.buffer/1000
  const a=rectangle(x,z,s[key+'Length']+2*m,s[key+'Width']+2*m,angle)
  a.edge=Math.min(...a.points.map(([u,v])=>clearance(deck,u,v)))
  a.base=obstruction(s,a)
  a.hatch=!!hatch&&overlaps(a,hatch)
  a.radius=Math.hypot(x-s.pivotX,z-s.pivotZ)
  a.clear=a.edge>=-1e-8&&!a.base&&!a.hatch
  return a
}
export function layout(s){
  const deck=envelope(s)
  if(!deck||s.loads==='Off')return null
  const hatch=s.exclusion==='Hatch'?rectangle(s.hatchX,s.hatchZ,s.hatchLength,s.hatchWidth):null
  const t=load(s,deck,hatch,'t'),j=s.loads==='Both'?load(s,deck,hatch,'j'):null
  const clash=!!j&&overlaps(t,j)
  const clear=t.clear&&(!j||j.clear)&&!clash
  return {deck,hatch,t,j,clash,clear}
}
// Keep tender and crane fixed. Prefer reachable centres, then side clearance.
// A discrete search can miss a tight placement. Never infer impossibility.
export function suggest(s){
  const plan=layout(s)
  if(!plan?.t.clear)return null
  const {deck,hatch,t}=plan
  let best=null,score=-Infinity
  for(let a=0;a<180;a+=15){
    const box=rectangle(0,0,s.jLength+s.buffer*.002,s.jWidth+s.buffer*.002,a)
    const dx=Math.max(...box.points.map(p=>p[0])),dz=Math.max(...box.points.map(p=>p[1]))
    const n=deck.run-2*dx,w=Math.max(deck.aft,deck.forward)-2*dz
    if(n< -1e-8||w< -1e-8)continue
    const nx=Math.max(1,Math.ceil(n/.05)),nz=Math.max(1,Math.ceil(w/.05))
    for(let i=0;i<=nx;i++)for(let k=0;k<=nz;k++){
      const jX=+(dx+n*i/nx).toFixed(3),jZ=+(w*(k/nz-.5)).toFixed(3)
      const j=load(s,deck,hatch,'j',jX,jZ,a)
      if(!j.clear||overlaps(t,j))continue
      const merit=(j.radius<=s.reach?10:0)+j.edge-.05*j.radius
      if(merit>score){score=merit;best={loads:'Both',jX,jZ,jAngle:a}}
    }
  }
  return best
}
