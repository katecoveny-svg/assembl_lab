// Boulders. A welded icosphere pushed out by a layered field: squash, a slow warp, tilted strata ledges, ridged creases,
// flat fracture cuts and grain. After the rock builder in LAAS by Remi Sebastian Kits (MIT), ported from TypeScript.
import * as T from 'three/webgpu'
const mix32=h=>{h=Math.imul(h^h>>>16,0x85ebca6b);h=Math.imul(h^h>>>13,0xc2b2ae35);return(h^h>>>16)>>>0}
const hash3=(x,y,z,s)=>{let h=s>>>0;h=mix32(h^Math.imul(x|0,0x27d4eb2f));h=mix32(h^Math.imul(y|0,0x165667b1));h=mix32(h^Math.imul(z|0,0x9e3779b1));return h/4294967296}
const ease=t=>t*t*(3-2*t)
export function value3(x,y,z,seed){
 const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),a=ease(x-xi),b=ease(y-yi),c=ease(z-zi),h=(i,j,k)=>hash3(xi+i,yi+j,zi+k,seed),l=(p,q,t)=>p+(q-p)*t
 return l(l(l(h(0,0,0),h(1,0,0),a),l(h(0,1,0),h(1,1,0),a),b),l(l(h(0,0,1),h(1,0,1),a),l(h(0,1,1),h(1,1,1),a),b),c)*2-1
}
export function fbm3(x,y,z,seed,octaves=5,lac=2.02,gain=.5){let amp=.5,f=1,sum=0,norm=0;for(let i=0;i<octaves;i++){sum+=amp*value3(x*f,y*f,z*f,mix32(seed+i*0x9e37));norm+=amp;amp*=gain;f*=lac}return sum/norm}
export function ridged3(x,y,z,seed,octaves=5,lac=2.1,gain=.52){let amp=.5,f=1,sum=0,norm=0;for(let i=0;i<octaves;i++){const n=1-Math.abs(value3(x*f,y*f,z*f,mix32(seed+i*0x51ed)));sum+=amp*n*n;norm+=amp;amp*=gain;f*=lac}return sum/norm}
export const KINDS={
 boulder:{radius:1.1,squash:[1,.74,.92],macro:.24,strata:.045,freq:3.2,tilt:.2,ridged:.05,cuts:2,bite:.1,micro:.012},
 slab:{radius:1.7,squash:[1,.42,.78],macro:.16,strata:.08,freq:5,tilt:.12,ridged:.05,cuts:5,bite:.28,micro:.012},
 talus:{radius:.95,squash:[1,.8,.9],macro:.2,strata:.05,freq:4.2,tilt:.4,ridged:.14,cuts:7,bite:.36,micro:.02},
 cobble:{radius:.16,squash:[1,.72,.88],macro:.14,strata:0,freq:1,tilt:0,ridged:.02,cuts:0,bite:0,micro:.01}}
function icosphere(detail){
 const t=(1+Math.sqrt(5))/2,v=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(p=>{const l=Math.hypot(...p);return p.map(x=>x/l)})
 let f=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]]
 const seen=new Map(),mid=(a,b)=>{const k=a<b?a*16777216+b:b*16777216+a;if(seen.has(k))return seen.get(k);const m=[0,1,2].map(i=>(v[a][i]+v[b][i])/2),l=Math.hypot(...m);v.push(m.map(x=>x/l));seen.set(k,v.length-1);return v.length-1}
 for(let d=0;d<detail;d++){const n=[];for(const[a,b,c]of f){const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);n.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca])}f=n}
 return {pos:new Float32Array(v.flat()),idx:new Uint32Array(f.flat())}
}
// detail 3 is about 1,300 triangles, 4 about 5,000, 5 about 20,000. Colour: strata band, how open to the sky, cavity shade.
export function rock(kind,rand,detail=4){
 const p=KINDS[kind],seed=()=>rand()*0x7fffffff|0,sa=seed(),sb=seed(),sc=seed(),gauss=()=>(rand()+rand()+rand()+rand()-2)*1.2
 const cuts=[];for(let i=0;i<p.cuts;i++)cuts.push({n:new T.Vector3(gauss(),gauss()*.7,gauss()).normalize(),off:1-p.bite*(.4+rand()*.6)})
 const a0=rand()*6.28,a1=rand()*6.28,axis=new T.Vector3(Math.sin(p.tilt)*Math.cos(a0),Math.cos(p.tilt),Math.sin(p.tilt)*Math.sin(a1)).normalize(),phase=rand()*10,band=[];for(let i=0;i<24;i++)band.push(.55+rand()*.9)
 const {pos,idx}=icosphere(detail),n=pos.length/3,tone=new Float32Array(n*3),d=new T.Vector3()
 for(let i=0;i<n;i++){
  d.set(pos[i*3],pos[i*3+1],pos[i*3+2])
  const macro=fbm3(d.x*1.4,d.y*1.4,d.z*1.4,sa,3)*p.macro,s=d.dot(axis)*p.freq+phase+fbm3(d.x*2.3,d.y*2.3,d.z*2.3,sb,2)*.5,b=Math.floor(s),f=s-b
  const ledge=(Math.min(f*4.2,1)-f*.62)*p.strata*band[(b%24+24)%24],rid=ridged3(d.x*3.1,d.y*3.1,d.z*3.1,sc,3)*p.ridged,micro=fbm3(d.x*14,d.y*14,d.z*14,sb^0x55aa,2)*p.micro
  let r=1+macro+ledge+rid+micro,cav=0
  for(const c of cuts){const dn=d.dot(c.n);if(dn>.001){const cut=c.off/dn;if(cut<r){cav=Math.max(cav,Math.min((r-cut)*3,1)*.4);r=cut+(r-cut)*.035}}}
  cav=Math.min(1,cav+Math.max(0,-macro-ledge)*2.2)
  tone[i*3]=f;tone[i*3+1]=Math.max(0,d.y);tone[i*3+2]=1-cav*.85
  pos[i*3]=d.x*r*p.radius*p.squash[0];pos[i*3+1]=d.y*r*p.radius*p.squash[1];pos[i*3+2]=d.z*r*p.radius*p.squash[2]
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('tone',new T.BufferAttribute(tone,3));g.setIndex(new T.BufferAttribute(idx,1));g.computeVertexNormals();return g
}
