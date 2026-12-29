// The numbers everything on the board shares: where each thing sits, the light it sits in, and small shapes built from code.
// Lengths are in cells. A cell is about 90 mm. x is across, y is up, z is towards whoever is looking.
import * as T from 'three/webgpu'
import {vec2,vec3,float,uniform,max,min,length,abs} from 'three/tsl'
export const lerp=(a,b,t)=>a+(b-a)*t,sat=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),TAU=Math.PI*2,smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
export const C=h=>{const c=new T.Color(h);return vec3(c.r,c.g,c.b)}
// Three ways to lay it out, by the shape of the window: four across, three across, and three across and five down for a phone, where the jelly
// goes right across and the marble gets a long run. [middle x, middle z]
export const LAYS={
 wide:{size:[4,3],jelly:[1,1],run:.29,at:{jelly:[-1,-.5],toggle:[.5,-1],dial:[1.5,-1],key:[.5,0],metal:[1.5,0],wrap:[-1.5,1],wool:[-.5,1],bead:[.5,1],bloom:[1.5,1]}},
 mid:{size:[3,4],jelly:[1,1],run:.29,at:{toggle:[-1,-1.5],dial:[0,-1.5],key:[1,-1.5],jelly:[-.5,0],metal:[1,-.5],bead:[1,.5],wrap:[-1,1.5],wool:[0,1.5],bloom:[1,1.5]}},
 slim:{size:[3,5],jelly:[1.66,1.04],run:.76,at:{toggle:[-1,-2],dial:[0,-2],key:[1,-2],jelly:[0,-.5],metal:[-1,1],bead:[.5,1],wrap:[-1,2],wool:[0,2],bloom:[1,2]}}}
export const NAMES=['jelly','toggle','dial','key','metal','wrap','wool','bead','bloom']
/** Where they are, as uniforms, so that a turned phone moves them without building anything again. */
export const at=Object.fromEntries(NAMES.map(n=>[n,uniform(new T.Vector2(...LAYS.wide.at[n]))]))
/** What the light is doing. `day` runs from 1 to 0 as the switch goes over. `wave` is a ring going out over the board: middle x and z, how far, how high. */
export const U={sun:uniform(new T.Vector3(-.5,.72,-.48).normalize()),beam:uniform(new T.Color(1,1,1)),sky:uniform(new T.Color(1,1,1)),turn:uniform(0),day:uniform(1),time:uniform(0),sway:uniform(0),tick:uniform(0),
 wave:uniform(new T.Vector4(0,0,0,0)),jelly:uniform(new T.Color(0,0,0)),bead:uniform(new T.Color(0,0,0)),beadAt:uniform(new T.Vector3(0,0,0)),wide:uniform(new T.Vector2(1,1)),run:uniform(.29),slab:uniform(new T.Vector2(2.2,1.7))}
export const EDGE=.17,THICK=.30
export function lay(name){const L=LAYS[name];for(const n of NAMES)at[n].value.set(...L.at[n]);U.wide.value.set(...L.jelly);U.run.value=L.run;U.slab.value.set(L.size[0]/2+EDGE,L.size[1]/2+EDGE);return L}
// how the clear ones take colour out of light, per unit of the way through
export const RED=vec3(.82,6.4,4.1),GREEN=vec3(3.5,.62,1.9)

// ---- how far a place is from the edge of a shape ----
export const rbox=(p,h,r)=>{const q=abs(p).sub((typeof h==='number'?float(h):h).sub(r)).toVar();return length(max(q,0)).add(min(max(q.x,q.y),0)).sub(r)}
export const capsule=(p,h,r)=>length(vec2(max(abs(p.x).sub(h),0),p.y)).sub(r)
/** The marble's channel: half its run, the round it is cut with, and how far below the board the middle of that round lies (less than nought: above). */
export const GROOVE={r:.172,up:.040};GROOVE.half=Math.sqrt(GROOVE.r**2-GROOVE.up**2);GROOVE.deep=GROOVE.r-GROOVE.up
/** What has been cut into the board: how far a place is from the edge of the hole, how deep, how round its lip is. JavaScript, for building it. */
const box=(h,r)=>(x,z)=>{const a=Math.abs(x)-h+r,b=Math.abs(z)-h+r;return Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0)-r},disc=r=>(x,z)=>Math.hypot(x,z)-r
export const HOLES={dial:{sd:disc(.432),deep:.040,lip:.012},key:{sd:box(.424,.125),deep:.170,lip:.014},metal:{sd:disc(.425),deep:.105,lip:.020,bowl:true},wrap:{sd:box(.452,.075),deep:.034,lip:.010,stuff:1},wool:{sd:box(.446,.16),deep:.085,lip:.014},bloom:{sd:disc(.440),deep:.060,lip:.018,stuff:2,bowl:true},
 bead:{sd:run=>(x,z)=>Math.hypot(Math.max(Math.abs(x)-run,0),z)-GROOVE.half,deep:GROOVE.deep,lip:.010,groove:true}}

// ---- small shapes ----
/** A closed ring of points round a rounded square (or a circle, when the corner is as big as the half). */
export function ring(half,corner,n=96,deep=half){
 const o=[],c=Math.min(corner,half,deep),sx=half-c,sz=deep-c;for(let i=0;i<n;i++){const t=(i+.5)/n*TAU,x=Math.cos(t),z=Math.sin(t),k=(X,Z)=>Math.hypot(Math.max(Math.abs(X)-sx,0),Math.max(Math.abs(Z)-sz,0))-c
  let a=0,b=2*Math.max(half,deep);for(let j=0;j<26;j++){const m=(a+b)/2;k(x*m,z*m)>0?b=m:a=m}o.push([x*a,z*a])}
 return o
}
/** The same idea with no straight anywhere in it: a circle swelling towards a square, so that what it mirrors never breaks. */
export function swell(half,n=96,power=3.3){return Array.from({length:n},(_,i)=>{const t=(i+.5)/n*TAU,c=Math.cos(t),s=Math.sin(t),r=half/Math.pow(Math.abs(c)**power+Math.abs(s)**power,1/power);return [c*r,s*r]})}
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
 kick(v){this.v+=v;return this}get still(){return Math.abs(this.v)<2e-3&&Math.abs(this.x-this.to)<2e-4}rest(){if(this.still){this.x=this.to;this.v=0}return this.still}}
/** Four sizes of soft noise in one small picture that repeats: clouds, mottle, grain, dust. */
export function grain(n=512){
 const d=new Uint8Array(n*n*4),R=(s=>()=>(s=s*16807%2147483647)/2147483647)(77),lay=(c)=>{const g=Float32Array.from({length:c*c},R),s=n/c,o=new Float32Array(n*n);for(let y=0;y<n;y++){const v=y/s,j=Math.floor(v),h=v-j,b=h*h*(3-2*h),j0=j%c*c,j1=(j+1)%c*c;for(let x=0;x<n;x++){const u=x/s,i=Math.floor(u),f=u-i,a=f*f*(3-2*f),i0=i%c,i1=(i+1)%c;o[y*n+x]=lerp(lerp(g[j0+i0],g[j0+i1],a),lerp(g[j1+i0],g[j1+i1],a),b)}}return o}
 const sum=(...k)=>{const l=k.map(([c,w])=>[lay(c),w]),o=new Float32Array(n*n);let a=9,b=-9;for(let i=0;i<n*n;i++){let v=0;for(const[g,w]of l)v+=g[i]*w;o[i]=v;if(v<a)a=v;if(v>b)b=v}for(let i=0;i<n*n;i++)o[i]=(o[i]-a)/(b-a);return o}
 const q=[sum([4,1],[8,.55],[16,.3],[32,.16]),sum([16,1],[32,.7],[64,.4],[128,.25]),sum([64,.7],[128,1],[256,.8]),sum([256,1])];for(let i=0;i<n*n;i++)for(let k=0;k<4;k++)d[i*4+k]=q[k][i]*255
 const t=new T.DataTexture(d,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=8;t.needsUpdate=true;return t
}
