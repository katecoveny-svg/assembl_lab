// The numbers everything on the board shares: where each thing sits, the light it sits in, and small shapes built from code.
import * as T from 'three/webgpu'
import {vec2,vec3,float,uniform,texture,max,min,mix,smoothstep,length,abs} from 'three/tsl'
export const lerp=(a,b,t)=>a+(b-a)*t,sat=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),TAU=Math.PI*2,smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
export const C=h=>{const c=new T.Color(h);return vec3(c.r,c.g,c.b)}
// One cell is one unit. Wide: four across, three down. Tall: three across, four down. [middle x, middle z]
const WIDE={size:[4,3],at:{jelly:[-1,-.5],toggle:[.5,-1],dial:[1.5,-1],key:[.5,0],metal:[1.5,0],wrap:[-1.5,1],wool:[-.5,1],bead:[.5,1],bloom:[1.5,1]}}
const TALL={size:[3,5.1],at:{toggle:[-1,-2.02],dial:[0,-2.02],key:[1,-2.02],jelly:[-.5,-.10],metal:[1,-.70],bead:[1,.52],wrap:[-1,1.94],wool:[0,1.94],bloom:[1,1.94]}}
export const NAMES=['jelly','toggle','dial','key','metal','wrap','wool','bead','bloom']
/** Where they are, as uniforms, so that a turned phone moves them without building anything again. */
export const at=Object.fromEntries(NAMES.map(n=>[n,uniform(new T.Vector2(...WIDE.at[n]))]))
export function lay(tall){const L=tall?TALL:WIDE;for(const n of NAMES)at[n].value.set(...L.at[n]);return L}
/** What the light is doing. `day` runs from 1 to 0 as the switch goes over. `wave` is a ring going out over the board: middle x and z, how far, how high. */
export const U={sun:uniform(new T.Vector3(-.5,.72,-.48).normalize()),beam:uniform(new T.Color(1,1,1)),day:uniform(1),time:uniform(0),sway:uniform(0),wave:uniform(new T.Vector4(0,0,0,0)),jelly:uniform(new T.Color(0,0,0)),bead:uniform(new T.Color(0,0,0)),beadAt:uniform(new T.Vector3(0,0,0))}
// how the clear ones take colour out of light, per unit of the way through
export const RED=vec3(.22,3.1,2.15),GREEN=vec3(4.6,.7,2.0)

// ---- the board: smooth plaster with a shallow place pressed into it for each thing ----
export const rbox=(p,h,r)=>{const q=abs(p).sub((typeof h==='number'?float(h):h).sub(r)).toVar();return length(max(q,0)).add(min(max(q.x,q.y),0)).sub(r)}
export const capsule=(p,h,r)=>length(vec2(max(abs(p.x).sub(h),0),p.y)).sub(r)
const HOLES={jelly:[p=>rbox(p,.80,.46),.055,.034],key:[p=>rbox(p,.428,.145),.15,.025],dial:[p=>length(p).sub(.425),.065,.026],metal:[p=>length(p).sub(.425),.085,.03],wrap:[p=>rbox(p,.455,.11),.03,.02],wool:[p=>rbox(p,.44,.2),.07,.03],bloom:[p=>length(p).sub(.44),.06,.03],toggle:[p=>length(p).sub(.385),.045,.026]}
export const GROOVE={half:.30,r:.135,deep:.10}
/** How high the board is at a place (world x and z). */
export function board(p){
 let h=float(0);for(const[n,[f,deep,lip]]of Object.entries(HOLES))h=h.sub(smoothstep(lip,-lip,f(p.sub(at[n]))).mul(deep))
 const g=capsule(p.sub(at.bead),GROOVE.half,0),r=GROOVE.r;h=h.sub(max(float(r*r).sub(g.mul(g)),0).sqrt().mul(GROOVE.deep/r).mul(smoothstep(r+.0,r-.03,g).mul(.4).add(.6)))
 const w=U.wave,d=length(p.sub(w.xy)).sub(w.z);return h.add(w.w.mul(d.mul(d).mul(-34).exp()))
}

// ---- small shapes ----
/** A closed ring of points round a rounded square (or a circle, when the corner is as big as the half). */
export function ring(half,corner,n=96,deep=half){
 const o=[],c=Math.min(corner,half,deep),sx=half-c,sz=deep-c;for(let i=0;i<n;i++){const t=(i+.5)/n*TAU,x=Math.cos(t),z=Math.sin(t),k=(X,Z)=>Math.hypot(Math.max(Math.abs(X)-sx,0),Math.max(Math.abs(Z)-sz,0))-c
  let a=0,b=2*Math.max(half,deep);for(let j=0;j<26;j++){const m=(a+b)/2;k(x*m,z*m)>0?b=m:a=m}o.push([x*a,z*a])}
 return o
}
/** The same idea with no straight anywhere in it: a circle swelling towards a square, so that what it mirrors never breaks. */
export function swell(half,n=96,power=3.3){return Array.from({length:n},(_,i)=>{const t=(i+.5)/n*TAU,c=Math.cos(t),s=Math.sin(t),r=half/Math.pow(Math.abs(c)**power+Math.abs(s)**power,1/power);return [c*r,s*r]})}
/** How far round and out each corner of a skin is from its crown, for laying a pattern over it without a seam. */
export function unrolled(g,around,dishRows){const p=g.attributes.position,k=p.count,rows=(k-1)/around,o=new Float32Array(k*2);for(let i=0;i<around;i++){let s=0,x=p.getX(k-1),y=p.getY(k-1),z=p.getZ(k-1);for(let j=rows-1;j>=0;j--){const a=j*around+i;s+=Math.hypot(p.getX(a)-x,p.getY(a)-y,p.getZ(a)-z);x=p.getX(a);y=p.getY(a);z=p.getZ(a);const l=Math.hypot(x,z)||1;o[a*2]=x/l*s;o[a*2+1]=z/l*s}}g.setAttribute('skin',new T.Float32BufferAttribute(o,2));return g}
/** Skin over a stack of rings: [[ring, y], …], closed at the top by drawing the last one in to its middle with `dish(x, z)` as its height. */
export function loft(rows,{dish=null,caps=8}={}){
 const n=rows[0][0].length,p=[],ix=[];for(const[r,y]of rows)for(const[x,z]of r)p.push(x,y,z);let k=rows.length
 if(dish){const[r,y]=rows.at(-1),d0=dish(...r[0]);for(let j=1;j<caps;j++){const f=1-j/caps;for(const[x,z]of r)p.push(x*f,y+dish(x*f,z*f)-d0,z*f);k++}p.push(0,y+dish(0,0)-d0,0)}
 for(let j=0;j<k-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;ix.push(a,c,b,b,c,d)}
 if(dish){const m=p.length/3-1,j=(k-1)*n;for(let i=0;i<n;i++)ix.push(j+i,m,j+(i+1)%n)}
 return made(p,ix)
}
export function made(p,ix){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g}
/** A shape turned on a lathe, [radius, y] from the bottom up, with `flute(angle, i)` to press a pattern into its side. */
export function turned(profile,n=128,flute=null){
 const p=[],ix=[],m=profile.length;for(let i=0;i<=n;i++){const t=i/n*TAU,c=Math.cos(t),s=Math.sin(t);profile.forEach(([r,y],j)=>{const q=r*(flute?flute(t,j):1);p.push(c*q,y,s*q)})}
 for(let i=0;i<n;i++)for(let j=0;j<m-1;j++){const a=i*m+j,b=a+m;ix.push(a,a+1,b,b,a+1,b+1)}
 const g=made(p,ix),N=g.attributes.normal;for(let j=0;j<m;j++){const a=j,b=n*m+j,x=N.getX(a)+N.getX(b),y=N.getY(a)+N.getY(b),z=N.getZ(a)+N.getZ(b),l=Math.hypot(x,y,z)||1;for(const i of[a,b])N.setXYZ(i,x/l,y/l,z/l)}return g
}
/** Part of a circle in a profile. */
export const bend=(cx,cy,rad,a,b,n=6)=>Array.from({length:n+1},(_,i)=>{const t=(a+(b-a)*i/n)*Math.PI/180;return [cx+Math.cos(t)*rad,cy+Math.sin(t)*rad]})
/** Several shapes as one, each marked with its number in `part`. */
export function join(list){const p=[],n=[],k=[],ix=[];list.forEach((g,i)=>{const o=p.length/3,P=g.attributes.position,N=g.attributes.normal;for(let j=0;j<P.count;j++){p.push(P.getX(j),P.getY(j),P.getZ(j));n.push(N.getX(j),N.getY(j),N.getZ(j));k.push(g.userData.part??i)}for(const v of g.index.array)ix.push(v+o)})
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('part',new T.Float32BufferAttribute(k,1));g.setIndex(ix);return g}
/** A spring that keeps its own time: x goes to `to`. */
export class Spring{constructor(hz=4,damp=.2,x=0){this.w=hz*TAU;this.z=damp;this.x=x;this.v=0;this.to=x}
 step(dt){const n=Math.max(1,Math.ceil(dt/.004)),h=dt/n;for(let i=0;i<n;i++){this.v+=(-(this.w*this.w)*(this.x-this.to)-2*this.z*this.w*this.v)*h;this.x+=this.v*h}return this.x}
 kick(v){this.v+=v;return this}get still(){return Math.abs(this.v)<2e-3&&Math.abs(this.x-this.to)<2e-4}}
/** Four sizes of soft noise in one small picture that repeats. */
export function grain(n=256){
 const d=new Uint8Array(n*n*4),R=(s=>()=>(s=s*16807%2147483647)/2147483647)(77);[4,16,48,128].forEach((c,k)=>{const g=Float32Array.from({length:c*c},R),s=n/c;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/s,v=y/s,i=Math.floor(u),j=Math.floor(v),f=u-i,h=v-j,a=f*f*(3-2*f),b=h*h*(3-2*h),q=(i,j)=>g[j%c*c+i%c];d[(y*n+x)*4+k]=255*lerp(lerp(q(i,j),q(i+1,j),a),lerp(q(i,j+1),q(i+1,j+1),a),b)}})
 const t=new T.DataTexture(d,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t
}
