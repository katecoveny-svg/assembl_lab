// Central Auckland's buildings: outlines from OpenStreetMap, heights and roof shapes from the 2024 laser survey. The file holds only corners and
// heights; everything else about a building is worked out here. x runs east and z south from the middle, in metres, and y is height above sea.
import {ShapeUtils,Vector2} from 'three'
export const MID={x:1980,y:1660,e:1757500,n:5920300}

export async function unzip(r){const b=new Uint8Array(await r.arrayBuffer());if(b[0]!==31||b[1]!==139)return b;return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}
const zig=(b)=>{const n=b.length/2,o=new Int32Array(n);for(let i=0;i<n;i++){const c=b[i]|b[n+i]<<8;o[i]=c>>>1^-(c&1)}return o}
const run=a=>{let s=0;return a.map(v=>s+=v)}

/** The file, opened: one record for every building, with its levels. */
export function open(raw){
 const n=raw[0]|raw[1]<<8|raw[2]<<16|raw[3]<<24,head=JSON.parse(new TextDecoder().decode(raw.subarray(4,4+n))),P={};let at=4+n;for(const [k,l] of head.parts){P[k]=raw.subarray(at,at+l);at+=l}
 return {names:head.names,ground:run(zig(P.bg)),levels:P.bn,style:P.bs,name:zig(P.bm),kind:P.lk,ring:zig(P.ln),holes:P.lh,tris:zig(P.lt),extra:zig(P.lp),holeRing:zig(P.rn),x:run(zig(P.x)),y:run(zig(P.y)),z:run(zig(P.z)),drop:zig(P.d),...['px','pz','py'].reduce((o,k,i)=>{const l=P.tp.length/3;o[k]=zig(P.tp.subarray(l*i,l*i+l));return o},{}),tri:zig(P.tr)}
}

/** Walls and roofs, ready to draw. `probe` gets each corner's way out, for the script that traces the light. */
export function build(f,{vis=null,probe=null,when=null}={}){
 let cap=1<<16,nv=0,ni=0,icap=1<<17,pos=new Float32Array(cap*3),wall=new Int16Array(cap*4),mark=new Uint8Array(cap*4),index=new Uint32Array(icap)
 const more=()=>{cap*=2;const a=new Float32Array(cap*3);a.set(pos);pos=a;const b=new Int16Array(cap*4);b.set(wall);wall=b;const c=new Uint8Array(cap*4);c.set(mark);mark=c}
 const tri=(a,b,c)=>{if(ni+3>icap){icap*=2;const t=new Uint32Array(icap);t.set(index);index=t}index[ni]=a;index[ni+1]=b;index[ni+2]=c;ni+=3}
 // a roof always faces the sky, whichever way its corners were listed
 const lid=(a,b,c)=>{const A=a*3,B=b*3,D=c*3,up=(pos[B+2]-pos[A+2])*(pos[D]-pos[A])-(pos[B]-pos[A])*(pos[D+2]-pos[A+2]);up>0?tri(a,b,c):tri(a,c,b)}
 let g=0,H=0,style=0,look_=0,tint=0,seed=0,when_=0
 const put=(x,y,z,u,v,roof,nx,ny,nz)=>{if(nv===cap)more();const i=nv*3,j=nv*4;pos[i]=x;pos[i+1]=y;pos[i+2]=z;wall[j]=Math.min(32767,Math.round(u*10));wall[j+1]=Math.max(-32768,Math.min(32767,Math.round(v*10)));wall[j+2]=Math.min(32767,Math.round(H*10));wall[j+3]=seed;mark[j]=vis?vis[nv]:255;mark[j+1]=look_;mark[j+2]=tint;mark[j+3]=roof*128+when_;probe?.push(nx,ny,nz);return nv++}
 let L=0,C=0,Z=0,E=0,T_=0,X=0,R=0;const list=[],runs=[];let run_=null,mid_=null
 for(let b=0;b<f.levels.length;b++){
  const from_=ni;g=f.ground[b]/10;style=look_=f.style[b]>>4;tint=f.style[b]&15;seed=(b*7919)%32749;const boxes=[];H=0;when_=when&&style<8?Math.round(when(f.x[C]/10-MID.x,f.y[C]/10-MID.y,b)*127):0
  // how tall it is at its tallest, for the shape of its windows
  {let z=Z;for(let k=0;k<f.levels[b];k++){const l=L+k,n=f.kind[l]?f.ring[l]:1;for(let i=0;i<n;i++)H=Math.max(H,f.z[z+i]/10-g);z+=n}}
  // the old cement silos on Wynyard Point: the round one by itself, and the six that stand together
  const x0_=f.x[C]/10-MID.x,z0_=f.y[C]/10-MID.y;if(H>28&&(Math.hypot(x0_+1064.6,z0_+1193.2)<9||Math.hypot(x0_+1088.4,z0_+1149.9)<15))look_=11
  for(let k=0;k<f.levels[b];k++,L++){
   const kind=f.kind[L],n=f.ring[L],rings=[],zs=kind?Array.from({length:n},(_,i)=>f.z[Z+i]/10):null,flat=f.z[Z]/10;Z+=kind?n:1
   for(let r=0;r<=f.holes[L];r++){const m=r?f.holeRing[R++]:n,o=[];for(let i=0;i<m;i++,C++)o.push([f.x[C]/10-MID.x,f.y[C]/10-MID.y]);rings.push(o)}
   rings.forEach((o,ri)=>{
    const m=o.length;let s=0;for(let i=0;i<m;i++){const p=o[(i+m-1)%m],q=o[i];s+=p[0]*q[1]-q[0]*p[1]}const way=(s>=0?1:-1)*(ri?-1:1)
    let along=0
    for(let i=0;i<m;i++,E++){
     const a=o[i],c=o[(i+1)%m],dx=c[0]-a[0],dz=c[1]-a[1],l=Math.hypot(dx,dz),d=f.drop[E]/10;if(!d||l<.02){along+=l;continue}
     const ya=zs?zs[i]:flat,yb=zs?zs[(i+1)%m]:flat,low=Math.max(ya,yb)-d,tall=Math.max(ya,yb)-low,ox=dz/l*way,oz=-dx/l*way,cut=tall<12?[0,1]:tall<40?[0,9/tall,1]:[0,10/tall,30/tall,1],nh=Math.max(1,Math.ceil(l/34)),base=nv
     for(let h=0;h<=nh;h++)for(const c_ of cut){const t=h/nh,y=low+(ya+(yb-ya)*t-low)*c_;put(a[0]+dx*t,y,a[1]+dz*t,along+l*t,y-g,0,ox,0,oz)}
     const q=cut.length;for(let h=0;h<nh;h++)for(let v=0;v<q-1;v++){const A=base+h*q+v,B=A+q;if(way>0){tri(A,A+1,B);tri(B,A+1,B+1)}else{tri(A,B,A+1);tri(B,B+1,A+1)}}
     along+=l
    }
   })
   const base=nv;if(kind<2){rings.forEach(o=>o.forEach((p,i)=>put(p[0],zs?zs[i]:flat,p[1],0,(zs?zs[i]:flat)-g,1,0,1,0)));for(const [p,q,r] of ShapeUtils.triangulateShape(rings[0].map(p=>new Vector2(...p)),rings.slice(1).map(o=>o.map(p=>new Vector2(...p)))))lid(base+p,base+q,base+r)}
   else{rings[0].forEach((p,i)=>put(p[0],zs[i],p[1],0,zs[i]-g,1,0,1,0));const [x0,y0]=rings[0][0];for(let i=0;i<f.extra[L];i++,X++)put(x0+f.px[X]/10,f.py[X]/10,y0+f.pz[X]/10,0,f.py[X]/10-g,1,0,1,0);for(let i=0;i<f.tris[L];i++,T_+=3)lid(base+f.tri[T_],base+f.tri[T_+1],base+f.tri[T_+2])}
   boxes.push({ring:rings[0],y:zs?Math.max(...zs):flat})
  }
  if(!run_||run_.n>=220){run_={first:from_,count:0,n:0,box:[1e9,1e9,1e9,-1e9,-1e9,-1e9]};runs.push(run_)}
  run_.n++;run_.count=ni-run_.first;for(const l of boxes)for(const p of l.ring){const k=run_.box;k[0]=Math.min(k[0],p[0]);k[2]=Math.min(k[2],p[1]);k[3]=Math.max(k[3],p[0]);k[5]=Math.max(k[5],p[1])}run_.box[1]=Math.min(run_.box[1],g-4);run_.box[4]=Math.max(run_.box[4],g+H)
  {let hi=boxes[0];for(const l of boxes)if(l.y>=hi.y-.01)hi=l;let x=0,z=0;for(const p of hi.ring){x+=p[0]/hi.ring.length;z+=p[1]/hi.ring.length}mid_=[x,z]}
  list.push({seed,mid:mid_,ground:g,top:g+H,name:f.name[b]?f.names[f.name[b]-1]:'',levels:boxes,style,tint})
 }
 return {position:pos.subarray(0,nv*3),wall:wall.subarray(0,nv*4),mark:mark.subarray(0,nv*4),index:index.subarray(0,ni),buildings:list,runs}
}
