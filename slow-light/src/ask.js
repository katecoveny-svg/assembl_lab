// Touch anything in the room, and this works out where its light comes from. It runs beside the page, not in it. The room's shapes are put
// into boxes so a ray quickly finds what it meets (the same boxes the plan page uses), then light is followed back from the spot: which
// thing it last came off, how far it had come by then, and by what way.
import {Boxes,SOLID,GLASS} from '../../plan-studio/twins/src/twin/light/trace.ts'

const CLEAR=new Set(['glass','glassware','d_crystal','d_wine','led','led_soft','spot','d_wick'])
// What people call it. Small dark things all go together at the end of the list.
const called=(set,name,x,y,z)=>{
 if(set==='lounge')return {loop:'the rug',boucle:'the sofa',hide:'the leather chairs',wood:x>5?'the dining chairs':'the chair frames',stone:'the coffee table',linen:'the dining chairs',wool:'the throw',book:'the books'}[name]
 if(set==='table'||name==='tabletop'||name==='runner')return 'the table'
 return {oak:y<1.4?'the oak floor':'the shelves',cedar:y>3.9?'the ceiling':'the cedar',walnut:'the walnut wall',boardmark:'the concrete',stone:x<-4?'the kitchen bench':'the stone hearth',curtain:'the curtains',canvas:'the painting',print:z<-4.1&&x>5?'the painting':'the pictures',render:'the white wall',deck:'the deck',leaf:'the plants',puka:'the plants',ceramic:'the pots',clay:'the pots',bisque:'the pots',cloth:'the cushions',linen_white:'the cushions',linen_blue:'the cushions',linen_rust:'the cushions',leather:'the leather chairs',book_a:'the books',book_b:'the books',book_c:'the books',brass:y>2.6&&x<-5?'the lampshades':undefined,shade:'the lampshade',bronze:'the window frames'}[name]
}
let room=null
function build({meshes,parts,lamps}){
 let n=0;const all=meshes.map(m=>({...m,part:parts[m.key],set:m.key.split(':')[0]})).filter(m=>m.part&&!CLEAR.has(m.part.name)),keep=[]
 const inside=(x,y,z)=>x>-12.6&&x<12.6&&y>1&&y<4.35&&z>-4.7&&z<6.6
 const own=(x,y,z)=>lamps.findIndex((l,i)=>i>0&&l.balls.some(b=>Math.hypot(x-b[0],(y-b[1])*(i===2?.6:1),z-b[2])<b[3]+.03))
 for(const m of all){const p=m.pos,q=m.idx;for(let i=0;i<q.length;i+=3){const a=q[i]*3,b=q[i+1]*3,c=q[i+2]*3,x=(p[a]+p[b]+p[c])/3,y=(p[a+1]+p[b+1]+p[c+1])/3,z=(p[a+2]+p[b+2]+p[c+2])/3;if(!inside(x,y,z)||own(x,y,z)>=0)continue;keep.push(m,a,b,c);n++}}
 const pos=new Float32Array(n*9),rgb=new Uint8Array(n*3),kind=new Uint8Array(n),what=new Uint8Array(n),names=[],index=new Map()
 for(let t=0,k=0;t<n;t++,k+=4){const m=keep[k],p=m.pos;for(let e=0;e<3;e++){const a=keep[k+1+e];pos[t*9+e*3]=p[a];pos[t*9+e*3+1]=p[a+1];pos[t*9+e*3+2]=p[a+2]}
  const name=called(m.set,m.part.name,pos[t*9],pos[t*9+1],pos[t*9+2])||'everything else';if(!index.has(name)){index.set(name,names.length);names.push({name,rgb:m.part.rgb,n:0})}
  what[t]=index.get(name);for(let e=0;e<3;e++)rgb[t*3+e]=Math.min(219,m.part.rgb[e]*255);kind[t]=SOLID}
 room={boxes:new Boxes({pos,rgb,kind,tris:n}),rgb,what,names,lamps}
 return n
}
const S=(i,n,j)=>{const v=j+i*.6180339887498949;return[(i+.5)/n,v-Math.floor(v)]}
function basis(n){const s=n[2]>=0?1:-1,q=-1/(s+n[2]),r=n[0]*n[1]*q;return[[1+s*n[0]*n[0]*q,s*r,-s*n[0]],[r,s+n[1]*n[1]*q,-n[1]]]}
// What lands on a place straight from a lamp: at one point of the lamp picked by chance.
function straight(L,i,p,n,u,v,soft){
 const {boxes}=room;let sum=0,way=1e9
 for(const[k,[x,y,z,r]]of L.balls.entries()){
  if(i===0&&p[1]>y-.02)continue
  const f=v*Math.PI*2,c=2*u-1,s=Math.sqrt(1-c*c),X=x+r*s*Math.cos(f)*soft-p[0],Y=y+r*c*soft-p[1],Z=z+r*s*Math.sin(f)*soft-p[2],d=Math.hypot(X,Y,Z),cos=(X*n[0]+Y*n[1]+Z*n[2])/d;if(cos<=0)continue
  if(boxes.hit(p[0],p[1],p[2],X/d,Y/d,Z/d,d-(i?r*.6+.02:.06),true,false,0)>=0)continue
  sum+=L.strength[k]*(i===0?1.42:1)*cos/Math.max(d*d,.0025);way=Math.min(way,Math.max(0,Math.hypot(x-p[0],y-p[1],z-p[2])-r))
 }
 return [sum,way]
}
// from: where the touch starts and which way it goes. lamp: whose light to follow.
function ask({ray:[x,y,z,dx,dy,dz],lamp}){
 const {boxes,rgb,what,names,lamps}=room,L=lamps[lamp],k=boxes.hit(x,y,z,dx,dy,dz,60,false,false,0);if(k<0)return null
 const turn=k=>{const s=boxes.nrm;return[s[k*3],s[k*3+1],s[k*3+2]]};let n=turn(k),t=boxes.t;if(n[0]*dx+n[1]*dy+n[2]*dz>0)n=n.map(v=>-v)
 const spot=[x+dx*t+n[0]*.004,y+dy*t+n[1]*.004,z+dz*t+n[2]*.004],on=names[what[boxes.order[k]]],col=L.colour,lum=(r,g,b)=>r*.3+g*.6+b*.1
 const share=names.map(()=>0),paths=[],legs=[];let own=0,near=1e9
 {const m=64;for(let i=0;i<m;i++){const[u,v]=S(i,m,.13),[e,w]=straight(L,lamp,spot,n,u,v,1);own+=e*lum(...col)/m;if(e>0)near=Math.min(near,w)}if(own>0)paths.push({way:near,part:-1,light:own,points:[...L.balls[nearest(L,spot)].slice(0,3),...spot]})}
 // Rays go out all round the spot. Whatever each one meets sends back some of what lands on it, and that came from somewhere too.
 const N=2600,[A,B]=basis(n)
 for(let i=0;i<N;i++){
  const[u,v]=S(i,N,.37),r=Math.sqrt(u),f=v*Math.PI*2,a=r*Math.cos(f),b=r*Math.sin(f),c=Math.sqrt(1-u);let d=[0,1,2].map(e=>a*A[e]+b*B[e]+c*n[e]),o=spot,w=[1,1,1],len=0,first=-1;const at=[...spot]
  for(let j=0;j<6;j++){
   const h=boxes.hit(o[0],o[1],o[2],d[0],d[1],d[2],60,false,false,0);if(h<0)break
   const T=boxes.t,g=boxes.order[h];let m=turn(h);if(m[0]*d[0]+m[1]*d[1]+m[2]*d[2]>0)m=m.map(v=>-v)
   o=[o[0]+d[0]*T+m[0]*.003,o[1]+d[1]*T+m[1]*.003,o[2]+d[2]*T+m[2]*.003];len+=T;w=w.map((v,e)=>v*rgb[g*3+e]/255);if(first<0)first=what[g];at.push(...o)
   const[e,way]=straight(L,lamp,o,m,Math.random(),Math.random(),1);if(e>0){const q=e*lum(w[0]*col[0],w[1]*col[1],w[2]*col[2])/N;share[first]+=q;paths.push({way:len+way,part:first,light:q,at:at.slice(),lamp:o})}
   let p=Math.max(...w);if(j>0){p=Math.min(.95,p*1.7);if(Math.random()>p)break;w=w.map(v=>v/p)}
   const[P,Q]=basis(m),s=Math.random(),R=Math.sqrt(s),F=Math.random()*Math.PI*2,X=R*Math.cos(F),Y=R*Math.sin(F),Z=Math.sqrt(1-s);d=[0,1,2].map(e=>X*P[e]+Y*Q[e]+Z*m[e])
  }
 }
 const all=own+share.reduce((a,b)=>a+b,0);if(!(all>1e-7))return {spot,normal:n,on:on.name,all:0,parts:[],paths:[]}
 // How much had come by each distance.
 paths.sort((a,b)=>a.way-b.way);let so=0;const by=f=>{let s=0;for(const p of paths){s+=p.light;if(s>=all*f)return p.way}return paths.at(-1).way},curve=[];{let i=0;for(let m=0;m<=30;m+=.25){while(i<paths.length&&paths[i].way<=m)so+=paths[i++].light;curve.push(so/all)}}
 // A few of the ways it came, picked in proportion to how much light took them.
 const order=[...paths].sort((a,b)=>b.light-a.light),drawn=[],most=order.filter(p=>p.part>=0),sum=most.reduce((a,p)=>a+p.light,0),n_=22;let run=0,next=sum/n_*.5
 for(const p of most.sort((a,b)=>a.part-b.part||a.way-b.way)){run+=p.light;if(run>=next){drawn.push(p);next+=sum/n_*Math.ceil((run-next)/(sum/n_)+1e-9)}}
 if(own>0)drawn.unshift(paths.find(p=>p.part<0))
 const line=p=>{if(p.points)return p.points;const q=[];for(let i=p.at.length-3;i>=0;i-=3)q.push(p.at[i],p.at[i+1],p.at[i+2]);const b=L.balls[nearest(L,q)];return[b[0],b[1],b[2],...q]}
 const start=share.map((v,i)=>{let s=0;for(const p of paths)if(p.part===i){s+=p.light;if(s>=v*.06)return p.way}return 99})
 const list=share.map((v,i)=>({name:names[i].name,rgb:names[i].rgb,share:v/all,first:start[i]})).filter(p=>p.share>0).sort((a,b)=>b.share-a.share)
 return {spot,normal:n,on:on.name,all,own:own/all,parts:list,first:own>0?Math.min(near,by(.002)):by(.004),half:by(.5),curve,paths:drawn.map(p=>({points:line(p),name:p.part<0?'':names[p.part].name,rgb:p.part<0?null:names[p.part].rgb}))}
}
const nearest=(L,p)=>L.balls.reduce((b,q,i)=>Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])<Math.hypot(...[0,1,2].map(e=>L.balls[b][e]-p[e]))?i:b,0)
onmessage=e=>{const m=e.data,t=performance.now();try{if(m.room){const n=build(m.room);postMessage({ready:n,ms:performance.now()-t})}else if(room)postMessage({id:m.id,found:ask(m),ms:performance.now()-t})}catch(x){postMessage({id:m.id,error:String(x?.message||x)})}}
void GLASS
