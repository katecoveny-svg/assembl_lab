// What makes soft things hold up close. A cushion arrives as the cloth simulation left it, a point every centimetre and a half. Here it is
// divided once more, every new point laid where a smooth surface through its neighbours would be, and the two halves of its cover get the cord
// that is sewn into the seam between them.
const key=(a,b,n)=>a<b?a*n+b:b*n+a

// xyz: three whole numbers for each point (points that were kept apart along a seam still lie in the same place). look: lists that go with the
// points, {name:[values, how many each]}. Gives back the same lists for the finer surface, with which way it faces.
export function finer(xyz,wide,index,look,scale,origin,{cord=0,sides=6,calm=false}={}){
 const n=xyz.length/wide|0,T=index.length/3,joined=new Uint32Array(n),seen=new Map();let m=0;const first=[]
 for(let i=0;i<n;i++){const a=i*wide,k=((xyz[a]+32768)*65536+(xyz[a+1]+32768))*65536+(xyz[a+2]+32768);let j=seen.get(k);if(j===undefined){seen.set(k,j=m++);first.push(i)}joined[i]=j}
 const P=new Float32Array(m*3);for(let j=0;j<m;j++)for(let c=0;c<3;c++)P[j*3+c]=xyz[first[j]*wide+c]*scale+origin[c]
 // Every edge: its two ends, and the corners that look at it from either side.
 const edges=new Map(),ends=[],across=[],faces=[],E=new Uint32Array(T*3)
 for(let t=0;t<T;t++)for(let c=0;c<3;c++){const a=joined[index[t*3+c]],b=joined[index[t*3+(c+1)%3]],o=joined[index[t*3+(c+2)%3]],k=key(a,b,m);let e=edges.get(k);if(e===undefined){edges.set(k,e=ends.length/2);ends.push(a,b);across.push(o,-1);faces.push(t*3+c,-1)}else{across[e*2+1]=o;faces[e*2+1]=t*3+c}E[t*3+c]=e}
 // Where the cloth was caught in a knot, as at the corner of a cushion, it is teased out: a point that lies far from the middle of its neighbours
 // moves towards it, over and over, until the corner is only a corner.
 if(calm){
  const near=new Uint16Array(m),sum=new Float32Array(m*3),long=new Float32Array(m);let hot=null
  for(let step=0;step<40;step++){
   near.fill(0);sum.fill(0);long.fill(0);for(let i=0;i<ends.length;i+=2){const a=ends[i],b=ends[i+1];near[a]++;near[b]++;let l=0;for(let k=0;k<3;k++){sum[a*3+k]+=P[b*3+k];sum[b*3+k]+=P[a*3+k];l+=(P[a*3+k]-P[b*3+k])**2}l=Math.sqrt(l);long[a]+=l;long[b]+=l}
   if(!hot){hot=new Uint8Array(m);for(let i=0;i<m;i++){const w=near[i]||1;let d=0;for(let k=0;k<3;k++)d+=(sum[i*3+k]/w-P[i*3+k])**2;if(Math.sqrt(d)>long[i]/w*.42)hot[i]=1}
    // with a little of the cloth round each, so there is no edge to what was smoothed
    for(let r=0;r<2;r++){const h=hot.slice();for(let i=0;i<ends.length;i+=2)if(h[ends[i]]||h[ends[i+1]])hot[ends[i]]=hot[ends[i+1]]=1}}
   for(let i=0;i<m;i++)if(hot[i])for(let k=0;k<3;k++)P[i*3+k]+=(sum[i*3+k]/near[i]-P[i*3+k])*.5
  }
 }
 const e=ends.length/2,Q=new Float32Array((m+e)*3),sum=new Float32Array(m*3),near=new Uint16Array(m),rim=new Uint8Array(m)
 for(let i=0;i<e;i++){const a=ends[i*2],b=ends[i*2+1],c=across[i*2],d=across[i*2+1];near[a]++;near[b]++;for(let k=0;k<3;k++){sum[a*3+k]+=P[b*3+k];sum[b*3+k]+=P[a*3+k];Q[(m+i)*3+k]=d<0?(P[a*3+k]+P[b*3+k])/2:(P[a*3+k]+P[b*3+k])*.375+(P[c*3+k]+P[d*3+k])*.125}if(d<0)rim[a]=rim[b]=1}
 for(let i=0;i<m;i++){const w=near[i],b=rim[i]||!w?0:w===3?.1875:.375/w;for(let k=0;k<3;k++)Q[i*3+k]=P[i*3+k]*(1-w*b)+sum[i*3+k]*b}
 // The same on the cover as it was cut, where points along a seam stay apart because their light does.
 const halves=new Map(),mid=new Uint32Array(T*3),from=[],to=[];let v=n
 for(let t=0;t<T;t++)for(let c=0;c<3;c++){const a=index[t*3+c],b=index[t*3+(c+1)%3],k=key(a,b,n);let h=halves.get(k);if(h===undefined){halves.set(k,h=v++);from.push(a,b);to.push(E[t*3+c])}mid[t*3+c]=h}
 // The cord. Only round covers made of two pieces: their seam is one closed line, each point of it with two neighbours.
 const loops=[]
 if(cord){
  // A seam is where the light changes its place in the picture, not where a crease was given two ways to face.
  const uv=look.uv?.[0],same=(a,b)=>a===b||!!uv&&uv[a*2]===uv[b*2]&&uv[a*2+1]===uv[b*2+1]
  const next=new Map(),join=(a,b,x)=>{(next.get(a)??next.set(a,[]).get(a)).push([b,x])}
  for(let i=0;i<e;i++){const f=faces[i*2],g=faces[i*2+1];if(g<0)continue;const a=index[f],b=index[f-f%3+(f%3+1)%3],c=index[g],d=index[g-g%3+(g%3+1)%3];if(same(a,d)&&same(b,c))continue;const p=joined[a],q=joined[b];join(p,q,a);join(q,p,b)}
  const done=new Set()
  for(const s of next.keys()){if(done.has(s))continue;const loop=[];let a=s,was=-1,good=true;const stack=[s],all=[];done.add(s);while(stack.length){const x=stack.pop();all.push(x);if(next.get(x).length!==2)good=false;for(const[y]of next.get(x))if(!done.has(y)){done.add(y);stack.push(y)}}
   if(!good||all.length<24)continue;do{const l=next.get(a),o=l[0][0]===was?l[1]:l[0];loop.push([a,o[1]]);was=a;a=o[0]}while(a!==s&&loop.length<=all.length);if(loop.length===all.length)loops.push(loop)}
 }
 const more=loops.reduce((s,l)=>s+(l.length+1)*(sides+1),0),all=v+more,pos=new Float32Array(all*3),nor=new Float32Array((m+e)*3),out={},I=new (all>65535?Uint32Array:Uint16Array)(T*12+loops.reduce((s,l)=>s+l.length*sides*6,0)),where=i=>i<n?joined[i]:m+to[i-n]
 for(let i=0;i<v;i++){const w=where(i)*3;pos[i*3]=Q[w];pos[i*3+1]=Q[w+1];pos[i*3+2]=Q[w+2]}
 let o=0;for(let t=0;t<T;t++){const a=index[t*3],b=index[t*3+1],c=index[t*3+2],x=mid[t*3],y=mid[t*3+1],z=mid[t*3+2];for(const i of[a,x,z,x,b,y,z,y,c,x,y,z])I[o++]=i}
 for(let i=0;i<o;i+=3){const a=where(I[i])*3,b=where(I[i+1])*3,c=where(I[i+2])*3,ux=Q[b]-Q[a],uy=Q[b+1]-Q[a+1],uz=Q[b+2]-Q[a+2],vx=Q[c]-Q[a],vy=Q[c+1]-Q[a+1],vz=Q[c+2]-Q[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;for(const k of[a,b,c]){nor[k]+=x;nor[k+1]+=y;nor[k+2]+=z}}
 const N=new Int8Array(all*4);for(let i=0;i<v;i++){const w=where(i)*3,l=Math.hypot(nor[w],nor[w+1],nor[w+2])||1;for(let k=0;k<3;k++)N[i*4+k]=Math.round(nor[w+k]/l*127)}
 for(const[name,[a,w]]of Object.entries(look)){const b=out[name]=new a.constructor(all*w);b.set(a);for(let i=n;i<v;i++)for(let k=0;k<w;k++)b[i*w+k]=(a[from[(i-n)*2]*w+k]+a[from[(i-n)*2+1]*w+k]+1)>>1}
 // The cord itself: a round line along the seam, a hair outside it, lit by what falls on the cloth beside it.
 let q=v;for(const loop of loops){
  const L=loop.length,at=i=>{const a=loop[(i+L)%L][0]*3;return [Q[a],Q[a+1],Q[a+2]]},even=i=>{const a=at(i-1),b=at(i),c=at(i+1);return b.map((x,k)=>x*.5+(a[k]+c[k])*.25)};let side=null
  const C=loop.map((_,i)=>even(i)),mean=C.reduce((s,p)=>s.map((x,k)=>x+p[k]/L),[0,0,0])
  for(let i=0;i<=L;i++){
   const p=C[i%L],a=C[(i+L-1)%L],b=C[(i+1)%L];let d=b.map((x,k)=>x-a[k]);const dl=Math.hypot(...d)||1;d=d.map(x=>x/dl);let r=p.map((x,k)=>x-mean[k]);const s=r[0]*d[0]+r[1]*d[1]+r[2]*d[2];r=r.map((x,k)=>x-d[k]*s);const rl=Math.hypot(...r)||1;r=r.map(x=>x/rl);side=[d[1]*r[2]-d[2]*r[1],d[2]*r[0]-d[0]*r[2],d[0]*r[1]-d[1]*r[0]]
   for(let j=0;j<=sides;j++){const w=j/sides*6.28319,c=Math.cos(w),z=Math.sin(w),g=r.map((x,k)=>x*c+side[k]*z);for(let k=0;k<3;k++){pos[q*3+k]=p[k]+r[k]*cord*.35+g[k]*cord;N[q*4+k]=Math.round(g[k]*127)}
    const src=loop[i%L][1];for(const[name,[A,w2]]of Object.entries(look))for(let k=0;k<w2;k++)out[name][q*w2+k]=A[src*w2+k];if(i<L&&j<sides){const x=q,y=q+sides+1;for(const t of[x,x+1,y+1,x,y+1,y])I[o++]=t}q++}
  }
 }
 return {pos,nor:N,look:out,index:I,loops:loops.length}
}
