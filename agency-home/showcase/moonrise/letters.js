// The word as an object. The logo's own drawing is the centre line; the letters are round tubes built along it.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,float,uniform,attribute,texture,mix,smoothstep,exp,dot,max,pow,positionWorld,normalWorld,cameraPosition,normalize,positionGeometry,sin} from 'three/tsl'

const NS='http://www.w3.org/2000/svg'
// Every stroke of the logo, as evenly spaced points in the logo's own units.
export function strokes(svg){
 const out=[]
 for(const p of svg.querySelectorAll('path')){
  if(p.getAttribute('stroke')==='none')continue
  const parts=p.getAttribute('d').split(/(?=M)/)
  for(const shift of p.id==='word-s'||p.id==='letter-s'?[0,28.7]:[0])for(const d of parts){
   const one=document.createElementNS(NS,'path');one.setAttribute('d',d)
   const length=one.getTotalLength(),n=Math.max(8,Math.round(length/.62)),pts=[]
   for(let i=0;i<=n;i++){const q=one.getPointAtLength(length*i/n);pts.push([q.x+shift,q.y])}
   out.push({pts,length,closed:Math.hypot(pts[0][0]-pts[n][0],pts[0][1]-pts[n][1])<.4})
  }
 }
 return out
}
const across=(pts,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],x=b[0]-a[0],y=b[1]-a[1],l=Math.hypot(x,y)||1;return [x/l,y/l]}

// place: logo units to metres. R in logo units.
export function tubes(lines,place,R,sides=22){
 const pos=[],nor=[],run=[],index=[]
 for(const {pts} of lines){
  const n=pts.length-1,first=pos.length/3,ring=(c,t,r,push,k)=>{
   for(let j=0;j<=sides;j++){
    const a=j/sides*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a),nx=-t[1]*ca,ny=t[0]*ca
    pos.push(...place(c[0]+t[0]*push+nx*r,c[1]+t[1]*push+ny*r,sa*r))
    const f=Math.sqrt(Math.max(0,1-(r/R)**2))*Math.sign(push||1)*(k?1:0),g=r/R
    nor.push(nx*g+t[0]*f,-(ny*g+t[1]*f),sa*g);run.push(c[0]/209,k)
   }
  }
  for(let i=6;i>0;i--){const b=i/6*Math.PI/2;ring(pts[0],across(pts,0),R*Math.cos(b),-R*Math.sin(b),1)}
  for(let i=0;i<=n;i++)ring(pts[i],across(pts,i),R,0,0)
  for(let i=1;i<=6;i++){const b=i/6*Math.PI/2;ring(pts[n],across(pts,n),R*Math.cos(b),R*Math.sin(b),1)}
  const rows=n+13,s=sides+1
  for(let i=0;i<rows-1;i++)for(let j=0;j<sides;j++){const a=first+i*s+j,b=a+s;index.push(a,b,a+1,b,b+1,a+1)}
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('run',new T.Float32BufferAttribute(run,2));g.setIndex(index)
 return g
}
// Specks over the same tubes: an even skin, threads that wind along each stroke, and a little loose dust.
export function specks(count,lines,place,R,rand){
 const at=new Float32Array(count*4),nor=new Float32Array(count*4),total=lines.reduce((s,l)=>s+l.length,0),o=place(0,0,0)
 let k=0,left=lines[0].length,walk=0
 for(let i=0;i<count;i++){
  while(walk>left&&k<lines.length-1){walk-=left;left=lines[++k].length}
  const {pts,length}=lines[k],u=Math.min(pts.length-1.001,Math.max(0,walk/length*(pts.length-1))),j=Math.floor(u),f=u-j
  const c=[pts[j][0]+(pts[j+1][0]-pts[j][0])*f,pts[j][1]+(pts[j+1][1]-pts[j][1])*f],t=across(pts,j),z=rand()
  walk+=total/count
  let a,r=R*1.004,kind=0
  if(z<.72)a=rand()*Math.PI*2
  else if(z<.985){a=Math.floor(rand()*13)/13*Math.PI*2+walk*.022+Math.sin(walk*.09)*.35+(rand()+rand()-1)*.05;kind=1;r=R*1.008}
  else{a=rand()*Math.PI*2;r=R*(1.02+.32*rand()**3);kind=2}
  // Specks at an end sit on the round cap.
  const e=!lines[k].closed&&(u<1.2?-1:u>pts.length-2.2?1:0)
  let push=0,g=1;if(e&&rand()<.65){const b=Math.asin(rand());push=e*Math.sin(b)*r;g=Math.cos(b)}
  const nx=-t[1]*Math.cos(a)*g+t[0]*push/r,ny=t[0]*Math.cos(a)*g+t[1]*push/r,nz=Math.sin(a)*g
  const p=place(c[0]+nx*r,c[1]+ny*r,nz*r)
  at.set([p[0],p[1],p[2],Math.min(1,Math.max(0,c[0]/209))],i*4);nor.set([nx,-ny,nz,kind],i*4)
 }
 // Shuffle, so a phone can draw the first part and still have the whole word.
 for(let i=count-1;i>0;i--){const j=Math.floor(rand()*(i+1));for(const b of [at,nor])for(let q=0;q<4;q++){const s=b[i*4+q];b[i*4+q]=b[j*4+q];b[j*4+q]=s}}
 return {at,nor}
}
// Ice at the start, pearl in the middle, a breath of rose at the end, sliding very slowly.
export const tint=Fn(([u])=>{
 const a=vec3(.06,.62,1.0),b=vec3(.42,.86,1.0),c=vec3(.98,.55,.86),d=vec3(.60,.42,1.0)
 const x=u.clamp(0,1)
 return mix(mix(a,b,smoothstep(0,.40,x)),mix(c,d,smoothstep(.72,1,x)),smoothstep(.36,.74,x))
})
export function pearl(sky,clock){
 const m=new T.MeshPhysicalNodeMaterial({roughness:.17,metalness:.0,clearcoat:1,clearcoatRoughness:.03,iridescence:1,iridescenceIOR:1.42,ior:1.62})
 const front=uniform(0),gone=uniform(0),glow=uniform(1),below=uniform(0),run=attribute('run','vec2')
 const p=positionWorld,n=texture(sky.noise,p.xy.mul(.055).add(vec2(clock.mul(.006),0))).b,fine=texture(sky.noise,p.xy.mul(.21).add(p.z.mul(.1))).g
 const u=run.x.add(n.sub(.5).mul(.45)).add(sin(clock.mul(.21)).mul(.03)),c=tint(u)
 const v=normalize(cameraPosition.sub(p)),rim=pow(float(1).sub(max(dot(normalWorld,v),0)),2.6)
 m.iridescenceThicknessNode=float(230).add(n.mul(330)).add(run.x.mul(90))
 m.colorNode=c.mul(vec3(.10,.13,.24)).add(vec3(.006,.012,.035))
 // Light carried inside the pearl, strongest at its edges, so the word lights the water under it.
 m.emissiveNode=mix(c,vec3(.85,.95,1),rim.mul(.35)).mul(float(.040).add(pow(rim,1.5).mul(1.9)).add(smoothstep(.5,.85,n).mul(.10))).mul(glow)
 // The skin closes from left to right, with a soft, uneven edge.
 const edge=run.x.add(fine.sub(.5).mul(.16)).add(n.sub(.5).mul(.10))
 m.maskNode=edge.lessThan(front).and(edge.greaterThan(gone)).and(p.y.greaterThan(0).or(below.lessThan(.5)))
 return {m,front,gone,glow,below}
}
