// The shapes of the small things as plain lists of numbers, ready for the graphics card. It needs nothing of the page, so it can be done beside it
// (shape.js) while the page goes on answering.
import {grow,spread} from './forms.js'
export const SKINS=['glaze','clay','bisque','peel','board','pages','metal','wood','leaf','stem','soil','strap','wax','photo','story','felt','card','cloth','berry','crust','crumb','label']
const at=Object.fromEntries(SKINS.map((n,i)=>[n,i]))
// Where people can stand, in the house's own measure. What is further off is made with fewer faces.
const STAND=[[1.5,2.55,2.5],[4.5,2.5,1.4],[3.8,2.4,1.1],[7.2,2.45,1.8]]

// One unit vector in two numbers.
const pack=([x,y,z])=>{const s=Math.abs(x)+Math.abs(y)+Math.abs(z)||1;let a=x/s,b=z/s;if(y<0)[a,b]=[(1-Math.abs(b))*(a<0?-1:1),(1-Math.abs(a))*(b<0?-1:1)];return [Math.round((a*.5+.5)*255),Math.round((b*.5+.5)*255)]}

// off: how far a surface may ever be from the real shape, in metres.
export function shapes({forms,light,glows=[]},off){
 const groups=new Map();let from=0
 for(const f of forms){
  const M=f.at,x=M[3],y=M[11],z=-M[7],d=Math.min(...STAND.map(([a,b,c])=>Math.hypot(a-x,b-y,c-z))),parts=grow(f,off*Math.max(1,Math.min(6,d/2.4)))
  const key=f.foot?'laid':x>4.6&&z<2?'table':x<-4.2?'kitchen':z<-3.6?'shelf':z>2.9?'deck':'room';let g=groups.get(key);if(!g)groups.set(key,g={n:0,i:0,parts:[]})
  const way=pack([f.way[0],f.way[2],-f.way[1]]),seed=f.seed??((from*.61803)%1),size=f.op==='book'?f.size:null
  for(const p of parts){
   const k=spread(p,light[0],from,3),l=spread(p,light[1],from,3),n=p.P.length/3;from+=(p.nu+1)*(p.nv+1)
   g.parts.push({p,k,l,way,pull:f.pull,skin:at[p.skin]??0,a:size?Math.min(1,size[0]*12):f.rough??.5,b:size?Math.min(1,size[2]*2.5):f.metal??0,seed,foot:f.foot});g.n+=n;g.i+=p.I.length
  }
 }
 const made=[]
 for(const [name,g] of groups){
  const P=new Float32Array(g.n*3),N=new Int16Array(g.n*4),C=new Uint8Array(g.n*4),K=new Uint8Array(g.n*4),S=new Uint8Array(g.n*4),L=new Uint8Array(g.n*4),U=new Float32Array(g.n*2),D=name==='laid'&&new Int16Array(g.n*4),I=new (g.n>65535?Uint32Array:Uint16Array)(g.i);let v=0,o=0
  for(const {p,k,l,way,pull,skin,a,b,seed,foot} of g.parts){
   const n=p.P.length/3
   for(let i=0;i<n;i++){
    const q=(v+i)*3,w=(v+i)*4,j=i*3;P[q]=p.P[j];P[q+1]=p.P[j+2];P[q+2]=-p.P[j+1];N[w]=p.N[j]*32767;N[w+1]=p.N[j+2]*32767;N[w+2]=-p.N[j+1]*32767
    for(let c=0;c<3;c++){C[w+c]=Math.min(255,Math.sqrt(Math.max(0,p.C[j+c]))*255);S[w+c]=k[j+c];L[w+c]=l[j+c]}
    if(D){D[w]=foot[0]*1000;D[w+1]=foot[2]*1000;D[w+2]=-foot[1]*1000;D[w+3]=foot[3]*1000}
    C[w+3]=pull*255;S[w+3]=way[0];L[w+3]=way[1];K[w]=skin;K[w+1]=a*255;K[w+2]=b*255;K[w+3]=seed*255
   }
   U.set(p.U,v*2);for(const i of p.I)I[o++]=i+v;v+=n
  }
  made.push({name,lists:{position:[P,3],normal:[N,4,true],col:[C,4,true],kind:[K,4],sky:[S,4,true],lamp:[L,4,true],spot:[U,2],...(D?{mid:[D,4]}:{})},index:I,skins:[...new Set(g.parts.map(q=>SKINS[q.skin]))]})
 }
 return {made,lamps:['shade','bulb'].map(kind=>({kind,parts:glows.filter(f=>f.glow===kind).flatMap(f=>grow(f,off)).map(({P,N,C,I})=>({P,N,C,I:Uint32Array.from(I)}))}))}
}
