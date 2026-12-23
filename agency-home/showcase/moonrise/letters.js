// The word as an object. The logo's own drawing is the centre line; the letters are round tubes built along it.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,float,uniform,attribute,texture,mix,smoothstep,exp,dot,max,pow,positionWorld,normalWorld,cameraPosition,normalize,sin,reflect,equirectUV} from 'three/tsl'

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
   // A sharp turn becomes two strokes meeting on a round joint, the way a pen would draw it.
   const turn=[0];for(let i=1;i<n;i++){const a=[pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]],b=[pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1]];if((a[0]*b[0]+a[1]*b[1])/(Math.hypot(...a)*Math.hypot(...b))<.86&&i-turn.at(-1)>2)turn.push(i)}
   turn.push(n)
   for(let k=1;k<turn.length;k++){const part=pts.slice(turn[k-1],turn[k]+1);out.push({pts:part,length:length*(part.length-1)/n,closed:turn.length===2&&Math.hypot(pts[0][0]-pts[n][0],pts[0][1]-pts[n][1])<.4})}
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
// Thin-film interference, worked out the way light really does it: every wavelength is summed for each thickness and angle.
// After Phenomena's soap film by pradeepxkapoor (MIT). u = thickness 0 to 900 nm, v = cosine of the angle you look from.
function film(){
 const W=256,H=32,out=new Uint16Array(W*H*4),half=T.DataUtils.toHalfFloat
 const g=(x,m,a,b)=>Math.exp(-.5*((x-m)/(x<m?a:b))**2)
 const xyz=l=>[1.056*g(l,599.8,37.9,31)+.362*g(l,442,16,26.7)-.065*g(l,501.1,20.4,26.2),.821*g(l,568.8,46.9,40.5)+.286*g(l,530.9,16.3,31.1),1.217*g(l,437,11.8,36)+.681*g(l,459,26,13.8)]
 const rgb=([x,y,z])=>[3.2406*x-1.5372*y-.4986*z,-.9689*x+1.8758*y+.0415*z,.0557*x-.204*y+1.057*z]
 const waves=[],total=[0,0,0];for(let i=0;i<64;i++){const l=385+(i+.5)/64*330,c=rgb(xyz(l));waves.push([l,c,1.324+3046/(l*l)]);for(let k=0;k<3;k++)total[k]+=c[k]}
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const h=i/(W-1)*900,c=Math.max(.004,j/(H-1)),sum=[0,0,0]
  for(const[l,w,n]of waves){
   const ct=Math.sqrt(1-(1-c*c)/(n*n)),rs=((c-n*ct)/(c+n*ct))**2,rp=((n*c-ct)/(n*c+ct))**2,s2=Math.sin(2*Math.PI*n*h*ct/l)**2
   let R=0;for(const r of[rs,rp]){const F=4*r/(1-r)**2;R+=.5*F*s2/(1+F*s2)}
   for(let k=0;k<3;k++)sum[k]+=w[k]*R
  }
  const o=(j*W+i)*4;for(let k=0;k<3;k++)out[o+k]=half(Math.max(0,sum[k]/total[k]));out[o+3]=half(1)
 }
 const t=new T.DataTexture(out,W,H,T.RGBAFormat,T.HalfFloatType);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t
}
// Moonlit white, like the logo. Colour only comes from the film on the surface and slides as the word moves.
export const tint=Fn(([u])=>mix(vec3(.80,.90,1),vec3(1,.96,.98),smoothstep(0,1,u)))
export function pearl(sky,clock,air){
 // Polished white metal, almost liquid, under a skin of soap film.
 const m=new T.MeshPhysicalNodeMaterial({roughness:.09,metalness:.92,clearcoat:1,clearcoatRoughness:.02})
 const front=uniform(0),gone=uniform(0),glow=uniform(1),below=uniform(0),run=attribute('run','vec2')
 const p=positionWorld,n=texture(sky.noise,p.xy.mul(.055).add(vec2(clock.mul(.006),0))).b,fine=texture(sky.noise,p.xy.mul(.21).add(p.z.mul(.1))).g
 const v=normalize(cameraPosition.sub(p)),facing=max(dot(normalWorld,v),0),rim=pow(float(1).sub(facing),2.6)
 // The film is thicker at the foot of each stroke, where it has drained, and stirred by slow air.
 const swirl=texture(sky.noise,p.xy.mul(.12).add(vec2(clock.mul(.011),clock.mul(-.007))).add(n.mul(.5))).r
 const thick=float(210).add(swirl.mul(420)).add(n.mul(260)).add(p.y.mul(-14)).div(900)
 const colour=texture(film(),vec2(thick.clamp(0,1),facing)).rgb.mul(5.2)
 const r=reflect(v.negate(),normalWorld),e=equirectUV(r),shine=texture(air,e).rgb
 m.colorNode=vec3(.94,.965,1)
 m.emissiveNode=vec3(.40,.42,.46).mul(facing.mul(.75).add(.25)).add(colour.mul(shine).mul(.13)).add(vec3(.92,.96,1).mul(rim).mul(.34)).mul(glow)
 // The skin closes from left to right, with a soft, uneven edge.
 const edge=run.x.add(fine.sub(.5).mul(.16)).add(n.sub(.5).mul(.10))
 m.maskNode=edge.lessThan(front).and(edge.greaterThan(gone)).and(p.y.greaterThan(0).or(below.lessThan(.5)))
 return {m,front,gone,glow,below}
}
