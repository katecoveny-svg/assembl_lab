// The boat, modelled in code at real sizes: x forward from midships, y up from the waterline, z to starboard, in metres. An assembl design.
// Only half of her is written down; the other half is its mirror. What comes out is plain lists of numbers, so that any three.js can draw her
// (moonrise/yacht.js), and so that the light can be traced over exactly the same shapes (tools/boat-hull).
const {sin,cos,tan,asin,acos,PI,max,min,abs,sqrt,hypot,pow,sign,ceil,round}=Math
const clamp=(x,a=0,b=1)=>max(a,min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,smooth=(x,a=0,b=1)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)}
const plus=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],less=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},apart=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
const span=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i))
// A curve through every key without a wobble between them.
function through(keys){
 const n=keys.length,m=keys.map((_,i)=>{if(!i||i===n-1){const a=i?n-2:0;return(keys[a+1][1]-keys[a][1])/(keys[a+1][0]-keys[a][0])}const h0=keys[i][0]-keys[i-1][0],h1=keys[i+1][0]-keys[i][0],a=(keys[i][1]-keys[i-1][1])/h0,b=(keys[i+1][1]-keys[i][1])/h1;return a*b<=0?0:3*(h0+h1)/((2*h1+h0)/a+(h1+2*h0)/b)})
 return x=>{let i=0;while(i<n-2&&x>keys[i+1][0])i++;const h=keys[i+1][0]-keys[i][0],s=clamp((x-keys[i][0])/h),s2=s*s,s3=s2*s;return keys[i][1]*(2*s3-3*s2+1)+m[i]*h*(s3-2*s2+s)+keys[i+1][1]*(3*s2-2*s3)+m[i+1]*h*(s3-s2)}
}

// ---- finishes: colour (as light, not as a screen value), how rough, how much of a metal, and how much light of its own
const LOOK={
 paint:{kind:'paint',col:[.8,.8,.8],r:.05,m:0},gel:{kind:'solid',col:[.80,.765,.715],r:.09,m:0},cream:{kind:'solid',col:[.64,.595,.53],r:.45,m:0},ink:{kind:'solid',col:[.012,.012,.014],r:.16,m:0},rubber:{kind:'solid',col:[.017,.017,.018],r:.62,m:0},gap:{kind:'solid',col:[.010,.010,.011],r:.9,m:0},
 steel:{kind:'solid',col:[.70,.69,.675],r:.10,m:1},satin:{kind:'solid',col:[.52,.51,.50],r:.30,m:1},pane:{kind:'solid',col:[.006,.0065,.008],r:.02,m:0},under:{kind:'solid',col:[.020,.021,.024],r:.35,m:0},
 varnish:{kind:'teak',col:[.30,.135,.055],r:.10,m:0,plain:1},walnut:{kind:'solid',col:[.105,.052,.028],r:.30,m:0},red:{kind:'solid',col:[.20,.006,.006],r:.08,m:0},green:{kind:'solid',col:[.004,.11,.045],r:.08,m:0},white:{kind:'solid',col:[.80,.79,.77],r:.25,m:0},
 teak:{kind:'teak',col:[.40,.245,.135],r:.55,m:0},cloth:{kind:'cloth',col:[.71,.665,.595],r:.95,m:0},welt:{kind:'cloth',col:[.235,.200,.175],r:.95,m:0,plain:1},rose:{kind:'cloth',col:[.50,.235,.225],r:.98,m:0},hide:{kind:'cloth',col:[.34,.17,.095],r:.55,m:0,plain:1},
 glass:{kind:'glass',col:[.05,.055,.06],r:.01,m:0},led:{kind:'solid',col:[1,.62,.32],r:.5,m:0,glow:5,power:26},lamp:{kind:'solid',col:[1,.74,.50],r:.5,m:0,glow:9,power:620},shade:{kind:'solid',col:[1,.70,.44],r:.5,m:0,glow:2.6,power:46},beacon:{kind:'solid',col:[1,.86,.70],r:.5,m:0,glow:12,power:30},screen:{kind:'solid',col:[.10,.28,.36],r:.1,m:0,glow:.9,power:1.2}}

// ---- the yard: every piece is a sheet of points, with the way each faces, how the grain of its material runs, and its own place in the picture of light
function yard(fine){
 const sheets=[],counts={};let frame=null,part=''
 const begin=n=>{part=n;counts[n]??=0}
 // Pieces can be made where it is easy and then stood where they belong.
 const stand=(o,x,y,z,act)=>{const was=frame;frame={o,x,y,z};try{act()}finally{frame=was}}
 const tilted=(o,turn,lean,act)=>{const c=cos(turn),s=sin(turn),a=cos(lean),b=sin(lean);stand(o,[c*a,b,-s*a],[-c*b,a,s*b],[s,0,c],act)}
 function put(look,P,N,G,U,I,w,h,o){
  if(frame){const{o:q,x,y,z}=frame;for(let i=0;i<P.length;i+=3){const a=P[i],b=P[i+1],c=P[i+2],d=N[i],e=N[i+1],f=N[i+2];for(let k=0;k<3;k++){P[i+k]=q[k]+x[k]*a+y[k]*b+z[k]*c;N[i+k]=x[k]*d+y[k]*e+z[k]*f}}}
  const twin=o.twin!==false;if(twin)for(let i=0;i<P.length;i+=3)if(abs(P[i+2])<1e-4){P[i+2]=0;const l=hypot(N[i],N[i+1])||1;N[i]/=l;N[i+1]/=l;N[i+2]=0}
  sheets.push({look:typeof look==='string'?LOOK[look]:look,P,N,G,U,I,w,h,d:o.d||1,twin,thin:o.thin||0,part,no:counts[part]++,nu:o.nu||0,nv:o.nv||0,air:!!o.air})
 }
 // A sheet of nu by nv points. Where two rows or columns lie on top of each other the surface has an edge.
 function grid(look,nu,nv,at,o={}){
  const n=nu*nv,P=new Float32Array(n*3),N=new Float32Array(n*3),G=new Float32Array(n*2),U=new Float32Array(n*2),I=[],id=(i,j)=>i*nv+j
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const p=at(i,j),k=id(i,j)*3;P[k]=p[0];P[k+1]=p[1];P[k+2]=p[2]}
  const gap=(a,b)=>hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]),u=new Float32Array(nu),v=new Float32Array(nv),cu=new Uint8Array(nu),cv=new Uint8Array(nv)
  for(let i=1;i<nu;i++){let s=0,m=0;for(let j=0;j<nv;j++){const d=gap(id(i,j),id(i-1,j));s+=d;m=max(m,d)}cu[i]=m<1e-6?1:0;u[i]=u[i-1]+(cu[i]?.05:s/nv)}
  for(let j=1;j<nv;j++){let s=0,m=0;for(let i=0;i<nu;i++){const d=gap(id(i,j),id(i,j-1));s+=d;m=max(m,d)}cv[j]=m<1e-6?1:0;v[j]=v[j-1]+(cv[j]?.05:s/nu)}
  const f=o.flip?-1:1
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
   const k=id(i,j);let q
   if(o.normal)q=o.normal(i,j)
   else{
    let i0=i>0&&!cu[i]?i-1:i,i1=i<nu-1&&!cu[i+1]?i+1:i,j0=j>0&&!cv[j]?j-1:j,j1=j<nv-1&&!cv[j+1]?j+1:j;if(o.wrap){if(j===0)j0=nv-2;if(j===nv-1)j1=1}
    const d=(a,b)=>[P[b*3]-P[a*3],P[b*3+1]-P[a*3+1],P[b*3+2]-P[a*3+2]];let a=d(id(i0,j),id(i1,j)),b=d(id(i,j0),id(i,j1))
    // Where a sheet runs together to a point, look at the points next to it.
    if(dot(a,a)<1e-10){const jj=j<nv/2?min(j+1,nv-1):max(j-1,0);a=d(id(i0,jj),id(i1,jj))}if(dot(b,b)<1e-10){const ii=i<nu/2?min(i+1,nu-1):max(i-1,0);b=d(id(ii,j0),id(ii,j1))}
    q=unit(cross(a,b))
   }
   N[k*3]=q[0]*f;N[k*3+1]=q[1]*f;N[k*3+2]=q[2]*f;U[k*2]=u[i];U[k*2+1]=v[j];const g=o.grain?o.grain(i,j,u[i],v[j]):[v[j],u[i]];G[k*2]=g[0];G[k*2+1]=g[1]
   if(i&&j&&!cu[i]&&!cv[j]){const a=id(i-1,j-1),b=id(i,j-1),c=id(i,j),e=id(i-1,j);f>0?I.push(a,b,c,a,c,e):I.push(a,c,b,a,e,c)}
  }
  put(look,P,N,G,U,I,u[nu-1],v[nv-1],{...o,nu,nv})
 }
 // A flat piece with any outline: [x,z] all the way round. y may follow a slope.
 function cap(look,line,y,o={}){
  const n=line.length,Y=typeof y==='function'?y:()=>y,P=new Float32Array(n*3),N=new Float32Array(n*3),G=new Float32Array(n*2),U=new Float32Array(n*2),x0=min(...line.map(p=>p[0])),z0=min(...line.map(p=>p[1])),I=clip(line),up=o.under?-1:1
  line.forEach(([x,z],i)=>{P.set([x,Y(x,z),z],i*3);const e=.02,nx=(Y(x-e,z)-Y(x+e,z))/(2*e),nz=(Y(x,z-e)-Y(x,z+e))/(2*e);N.set(unit([nx,1,nz]).map(v=>v*up),i*3);U.set([x-x0,z-z0],i*2);G.set(o.grain?o.grain(x,z):[z,x],i*2)})
  put(look,P,N,G,U,o.under?I.map((_,i)=>I[i-i%3+[0,2,1][i%3]]):I,max(...line.map(p=>p[0]))-x0,max(...line.map(p=>p[1]))-z0,o)
 }
 // Triangles for a flat outline, cut off one corner at a time; facing up.
 function clip(line){
  let area=0;const n=line.length;for(let i=0;i<n;i++){const a=line[i],b=line[(i+1)%n];area+=a[0]*b[1]-b[0]*a[1]}
  const q=[...Array(n).keys()];if(area<0)q.reverse();const out=[],turn=(a,b,c)=>(line[b][0]-line[a][0])*(line[c][1]-line[a][1])-(line[b][1]-line[a][1])*(line[c][0]-line[a][0])
  let guard=n*n;while(q.length>3&&guard-->0){
   let best=-1,least=1e9;for(let i=0;i<q.length;i++){const a=q[(i+q.length-1)%q.length],b=q[i],c=q[(i+1)%q.length],t=turn(a,b,c);if(t<-1e-12)continue;if(t<1e-12){best=i;break}
    let ok=true;for(const k of q){if(k===a||k===b||k===c)continue;if(turn(a,b,k)>1e-12&&turn(b,c,k)>1e-12&&turn(c,a,k)>1e-12){ok=false;break}}
    if(ok){const l=hypot(line[a][0]-line[c][0],line[a][1]-line[c][1]);if(l<least){least=l;best=i}}}
   if(best<0)break;const a=q[(best+q.length-1)%q.length],b=q[best],c=q[(best+1)%q.length];if(turn(a,b,c)>1e-12)out.push(a,c,b);q.splice(best,1)
  }
  if(q.length===3)out.push(q[0],q[2],q[1]);return out
 }
 const arc=fine>.7?PI/14:PI/7
 // An outline from corners [x,z,r]: each corner rounded by its own r. Gives [x,z,nx,nz], the last two pointing out. open: the ends are not joined (half a piece, from the middle line and back to it).
 function outline(points,{open=false,step=arc}={}){
  const n=points.length,out=[];let area=0;for(let i=0;i<n;i++){const a=points[i],b=points[(i+1)%n];area+=a[0]*b[1]-b[0]*a[1]}const s=area>0?1:-1,way=(a,b)=>{const l=hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[0]-a[0])/l,(b[1]-a[1])/l,l]}
  for(let i=0;i<n;i++){
   const p=points[i];if(open&&(i===0||i===n-1)){const d=i?way(points[i-1],p):way(p,points[1]);out.push([p[0],p[1],d[1]*s,-d[0]*s]);continue}
   const a=way(points[(i+n-1)%n],p),b=way(p,points[(i+1)%n]),c=clamp(a[0]*b[0]+a[1]*b[1],-1,1),q=acos(c),side=sign(a[0]*b[1]-a[1]*b[0])||1;let r=max(p[2]||0,.0015),d=r*tan(q/2);const most=min(a[2],b[2])*.49;if(d>most){d=most;r=d/tan(q/2)}
   if(q<.02){out.push([p[0],p[1],a[1]*s,-a[0]*s]);continue}
   const k=max(1,ceil(q/step)),cx=p[0]-a[0]*d-a[1]*r*side,cz=p[1]-a[1]*d+a[0]*r*side
   for(let j=0;j<=k;j++){const w=q*j/k*side,dx=a[0]*cos(w)-a[1]*sin(w),dz=a[0]*sin(w)+a[1]*cos(w);out.push([cx+dz*r*side,cz-dx*r*side,dz*s,-dx*s])}
  }
  if(open){for(const e of[out[0],out[out.length-1]])if(abs(e[1])<1e-6){e[2]=sign(e[2])||1;e[3]=0}}else out.push([...out[0]])
  return out
 }
 const inset=(line,d)=>line.map(p=>[p[0]-p[2]*d,p[1]-p[3]*d,p[2],p[3]]),shut=(line,open)=>open?line.map(p=>[p[0],p[1]]):line.slice(0,-1).map(p=>[p[0],p[1]])
 // A block with that outline from y0 up to y1. r: how round its top edge is, foot: how round the bottom one. top: what lies on it (null: nothing).
 function block(look,line,y0,y1,{r=.012,foot=0,top=look,bottom=null,open=false,back=null,slope=null,shift=null,skirt=0,...o}={}){
  const close=l=>back===null?l:[...l,[back,0]]
  const n=fine>.7?4:2,up=[],S=slope||(()=>0),M=shift||((x,y,z)=>[x,y,z]);if(foot)for(let i=0;i<=n;i++){const a=i/n*PI/2;up.push([foot-foot*sin(a),y0+foot-foot*cos(a)])}else up.push([skirt,y0])
  if(skirt)up.push([0,y0+skirt]);if(r)for(let i=0;i<=n;i++){const a=i/n*PI/2;up.push([r-r*cos(a),y1-r+r*sin(a)])}else up.push([0,y1])
  grid(look,line.length,up.length,(i,j)=>{const p=line[i],[d,y]=up[j],x=p[0]-p[2]*d,z=p[1]-p[3]*d;return M(x,y+S(x,z),z)},{...o,wrap:false,...faced(line,open)})
  if(top){const l=close(shut(inset(line,r),open)),q=l.map(([x,z])=>M(x,y1+S(x,z),z));cap(top,q.map(p=>[p[0],p[2]]),shift?(x,z)=>{let b=0,e=1e9;q.forEach((p,i)=>{const d=hypot(p[0]-x,p[2]-z);if(d<e){e=d;b=i}});return q[b][1]}:(x,z)=>y1+S(x,z),o)}
  if(bottom){const l=close(shut(inset(line,foot||skirt),open));cap(bottom,l,(x,z)=>y0+S(x,z),{...o,under:true})}
 }
 // Which way round a sheet has to be wound so that it faces out of its outline.
 const faced=line=>{const m=line.length>>1,a=line[m-1],b=line[m];let k=m;while(k<line.length-1&&hypot(line[k][0]-line[k-1][0],line[k][1]-line[k-1][1])<1e-6)k++;const p=line[k-1],q=line[k],t=[q[0]-p[0],q[1]-p[1]],n=[p[2]+q[2],p[3]+q[3]];return{flip:-t[1]*n[0]+t[0]*n[1]<0}}
 // Foam under a tight cover: straight sides, a welted edge, and a top that rises a little from every seam.
 function cushion(look,line,y0,h,{r=.028,crown=.016,open=false,welt='welt',slope=null,low=true,...o}={}){
  const S=slope||(()=>0),n=fine>.7?4:2,up=[],b=min(.012,r*.5);for(let i=0;i<=1;i++)up.push([b*(1-i),y0+b*i]);for(let i=0;i<=n;i++){const a=i/n*PI/2;up.push([r-r*cos(a),y0+h-r+r*sin(a)])}
  const half=min(...[0,1].map(k=>(max(...line.map(p=>p[k]))-min(...line.map(p=>p[k])))*(open&&k?1:.5))),far=min(half*.86,.30);for(const d of fine>.7?[.05,.09,.15,.22,.30]:[.09,.2])if(d<far)up.push([d,y0+h+crown*(1-pow(1-(d-r)/(far-r),2.2))]);up.push([far,y0+h+crown])
  // Round the corners the inside of the cover would fold over itself, so it is drawn in towards the middle instead.
  const cx=(max(...line.map(p=>p[0]))+min(...line.map(p=>p[0])))/2,cz=open?0:(max(...line.map(p=>p[1]))+min(...line.map(p=>p[1])))/2,hx=(max(...line.map(p=>p[0]))-min(...line.map(p=>p[0])))/2,hz=open?max(...line.map(p=>p[1])):(max(...line.map(p=>p[1]))-min(...line.map(p=>p[1])))/2
  const soft=(p,d)=>{if(p.length<8)return[p[0]-p[2]*d,p[1]-p[3]*d];const k=1-smooth(d/r);return[p[4]-p[6]*d+(p[0]-p[4])*k,p[5]-p[7]*d+(p[1]-p[5])*k]},at=(p,d)=>{if(d<=r)return soft(p,d);const q=soft(p,r);return[cx+(q[0]-cx)*(hx-d)/(hx-r),cz+(q[1]-cz)*(hz-d)/(hz-r)]}
  grid(look,line.length,up.length,(i,j)=>{const[x,z]=at(line[i],up[j][0]);return[x,up[j][1]+S(x,z),z]},{...o,...faced(line),grain:(i,j,u,v)=>{const[x,z]=at(line[i],up[j][0]);return j>n+2?[x,z]:[u,v]}})
  cap(look,(open?line:line.slice(0,-1)).map(p=>at(p,far)),(x,z)=>y0+h+crown+S(x,z),{...o,grain:(x,z)=>[x,z]})
  if(welt){const cord=(d,y)=>wire(welt,line.map(p=>[p[0]-p[2]*d,y+S(p[0],p[1]),p[1]-p[3]*d]),.0055,{...o,loop:!open});cord(r*.12,y0+h-r*.42);if(low)cord(0,y0+b+.006)}
 }
 // Frames along a path, so that something can be carried along it. flat: its sides stay level.
 function along(p,flat){
  const n=p.length,T=p.map((_,i)=>{const a=i?unit(less(p[i],p[i-1])):null,b=i<n-1?unit(less(p[i+1],p[i])):null;return unit(a&&b?plus(a,b):a||b)}),S=[],V=[]
  let s=abs(T[0][1])>.9?[0,0,1]:unit(cross(T[0],[0,1,0]));for(let i=0;i<n;i++){if(flat)s=unit(cross(T[i],[0,1,0]));else s=unit(plus(s,T[i],-dot(s,T[i])));S.push(s);V.push(cross(s,T[i]))}return{p,T,S,V}
 }
 // A section [across, up] carried along a path. size: how large it is along the way, 0 to 1.
 function carry(look,path,section,o={}){
  const{p,S,V}=path.p?path:along(path,true),k=o.size||(()=>[1,1]);grid(look,p.length,section.length,(i,j)=>{const[a,b]=k(i/(p.length-1),i);return plus(plus(p[i],S[i],section[j][0]*a),V[i],section[j][1]*b)},o)
 }
 // Round bar or tube. ends: rounded off. taper: how thick it is along its length, 0 to 1.
 function rod(look,points,r,o={}){
  const m=o.sides||(fine>.7?(r>.012?14:8):(r>.012?8:5)),R=o.taper||(()=>r),n=points.length,rings=points.map((p,i)=>({p,r:R(i/(n-1)),e:0}))
  if(o.ends){
   const c=fine>.7?4:2,a=unit(less(points[1],points[0])),b=unit(less(points[n-1],points[n-2])),r0=R(0),r1=R(1),s0=[],s1=[];rings.shift();rings.pop()
   for(let i=0;i<=c;i++){const w=i/c*PI/2,k=max(.03,sin(w));s0.push({p:plus(points[0],a,r0*(1-cos(w))),r:r0*k,e:-cos(w)});s1.push({p:plus(points[n-1],b,-r1*(1-cos(w))),r:r1*k,e:cos(w)})}rings.unshift(...s0);rings.push(...s1.reverse())
  }
  const f=along(rings.map(q=>q.p),false);grid(look,rings.length,m+1,(i,j)=>{const w=j%m/m*2*PI,k=rings[i].r;return plus(plus(rings[i].p,f.S[i],cos(w)*k),f.V[i],sin(w)*k)},{...o,wrap:true,normal:(i,j)=>{const w=j%m/m*2*PI,e=rings[i].e,k=sqrt(max(0,1-e*e));return plus(plus(f.T[i].map(x=>x*e),f.S[i],cos(w)*k),f.V[i],sin(w)*k)}})
 }
 const wire=(look,points,r,{loop=false,...o}={})=>rod(look,points,r,{sides:fine>.7?6:4,thin:r,d:.5,...o})
 // A path through corners, bent round each the way a pipe is bent. A corner may carry its own radius.
 function bent(points,r,step=fine>.7?.14:.28){
  const out=[points[0].slice(0,3)];for(let i=1;i<points.length-1;i++){
   const p=points[i].slice(0,3),a=less(p,points[i-1]),b=less(points[i+1],p),la=hypot(...a.slice(0,3)),lb=hypot(...b.slice(0,3)),A=unit(a),B=unit(b),q=acos(clamp(dot(A,B),-1,1));if(q<.015){out.push(p);continue}
   let R=points[i][3]??r,d=R*tan(q/2);const most=min(la,lb)*.495;if(d>most){d=most;R=d/tan(q/2)}
   const s=plus(p,A,-d),n=unit(plus(B,A,-dot(A,B))),c=plus(s,n,R),k=max(1,ceil(q/step));for(let j=0;j<=k;j++){const w=q*j/k;out.push(plus(plus(c,n,-R*cos(w)),A,R*sin(w)))}}
  out.push(points[points.length-1].slice(0,3));return out
 }
 // Turned on a lathe: [r, h] up an axis.
 function turned(look,c,axis,section,o={}){
  const a=unit(axis),s=unit(cross(a,abs(a[1])>.9?[1,0,0]:[0,1,0])),t=cross(s,a),m=o.sides||(fine>.7?20:10);grid(look,section.length,m+1,(i,j)=>{const w=j%m/m*2*PI,[r,h]=section[i];return plus(plus(plus(c,a,h),s,cos(w)*max(r,1e-5)),t,sin(w)*max(r,1e-5))},{d:1.4,...o,wrap:true})
 }
 return {sheets,begin,fine,grid,cap,outline,inset,shut,block,cushion,carry,along,rod,wire,bent,turned,stand,tilted,arc}
}

// ---- her lines
const L=20.4,at=x=>x/L+.5
const beam=t=>t<=0?2.255+2.3326*t:2.75*(.82+.18*sin(min(t*3,1)*PI/2))*pow(max(0,1-pow(min(t,1),4.2)),.83)
const sheer=x=>{const t=at(x);return 1.15+.94*t*t*(t<0?0:1)+.072*sin(4*t)}
const ring=v=>v<=0?.88+.38*v:.88+.115*sin(v*1.85)+.013*sin(v*3.2)
// The top of her side: down to the bathing platform at the stern in one sweep, level round the cockpit, and into the deck at the bow.
const topline=through([[-11.3,.560],[-11.05,.612],[-10.75,.775],[-10.45,1.01],[-10.15,1.25],[-9.8,1.425],[-9.3,1.55],[-8.5,1.645],[-7,1.745],[-5,1.845],[-3,1.912],[-1,1.955],[1.5,1.975],[3.5,1.945],[5,1.885],[6.2,1.828],[7.1,1.812]])
const knuckle=x=>sheer(x)-.215,KNUCKLE=.018
// How far out her side is at a height. Under the knuckle it is hollowed a little, which is what draws the line of light along her.
function side(x,y){
 const t=at(x),s=sheer(x),b=beam(t);if(y>s)return b*ring(1)-.16*pow((y-s)/.5,1.35)
 const v=y/s,k=knuckle(x),a=.30*s,d=.034*smooth(x,-9.4,-6.4)*(1-smooth(x,6.8,9.4)),hollow=y<a?0:y<=k?d*((y-a)/(k-a))**2:d*max(0,1-(y-k)/KNUCKLE)
 return b*ring(v)*(1-.20*smooth(t,.6,.97)*pow(1-clamp(v),1.5))-hollow
}
const skin=(x,y)=>{const t=at(x);return[x-(t>0?(1-min(1,y/sheer(x)))*.2856*t**5:0),y,max(0,side(x,y))]}
const facing=(x,y,lo=-9,hi=9)=>{const e=.003,a=less(skin(min(x+e,10.1999),y),skin(x-e,y)),b=less(skin(x,min(hi,y+e)),skin(x,max(lo,y-e)));return unit(cross(a,b))}
const out=(x,y,d)=>plus(skin(x,y),facing(x,y),d)
const wall=(x,y)=>side(x,y)-.10
// Hull windows: long, leaning forward, sunk into the side behind a thin steel frame.
const WINDOWS=[{a:-5.75,b:.22,h:()=>.170,e:[.17,.30]},{a:.86,b:7.30,h:x=>lerp(.165,.112,clamp((x-.86)/6.4)),e:[.17,.46]}]
const middle=(w,x)=>knuckle(x)-.085-w.h(x),LEAN=.85
function pane(w,x,i=0){const a=w.a+i,b=w.b-i,h=w.h(x)-i;if(x<=a||x>=b)return 0;const f=q=>q>=1?1:pow(1-pow(1-q,2.7),1/2.7);return h*f((x-a)/w.e[0])*f((b-x)/w.e[1])}
// The upright lines of the sheet lean with the windows, and stand straight again above and below them.
function leaning(x,y){const w=x<.54?WINDOWS[0]:WINDOWS[1],X=clamp(x,-9.5,8.6),m=middle(w,X),h=w.h(X),u=y-m,k=smooth(x,-8.6,-6.4)*(1-smooth(x,7.4,9.6)),D=u>0?.085+h-.004:m-.12;return x+LEAN*k*(abs(u)<=h?u:sign(u)*h*(1-smooth((abs(u)-h)/(D-h))))}
const plate=(x,y,d=0)=>{const q=leaning(x,y);return d?out(q,y,d):skin(q,y)}

const DECK=1.20,PAD=.53,rounded=(w,h,r,n=3)=>{const o=[];for(const[x,y,a]of[[w-r,r,-PI/2],[w-r,h-r,0],[r-w,h-r,PI/2],[r-w,r,PI]])for(let i=0;i<=n;i++){const q=a+i/n*PI/2;o.push([x+cos(q)*r,y+sin(q)*r])}o.push(o[0]);return o}

function topsides(y){
 const{fine,grid,carry,rod,wire}=y,n=fine>.7?96:52,xs=new Set();for(let i=0;i<=n;i++){const u=i/n;xs.add(-10.2+20.4*(u+.035*sin(PI*2*u)*-1))}
 const m=fine>.7?9:5;for(const w of WINDOWS){for(const x of[...xs])if(x>w.a-.05&&x<w.a+w.e[0]+.05||x>w.b-w.e[1]-.05&&x<w.b+.05)xs.delete(x);for(let k=0;k<=m;k++){const q=pow(k/m,2.7);xs.add(w.a+w.e[0]*q);xs.add(w.b-w.e[1]*q)}}
 const X=[...xs].sort((a,b)=>a-b),hole=x=>{for(const w of WINDOWS)if(x>=w.a&&x<=w.b)return[middle(w,x),pane(w,x)];const w=x<.54?WINDOWS[0]:WINDOWS[1];return[middle(w,clamp(x,-9.5,8.6)),0]}
 const strip=(rows,from,to,lo,hi)=>grid('paint',X.length,rows+1,(i,j)=>plate(X[i],lerp(from(X[i]),to(X[i]),j/rows)),{d:.62,normal:(i,j)=>{const y=lerp(from(X[i]),to(X[i]),j/rows);return facing(leaning(X[i],y),y,lo?lo(X[i]):-9,hi?hi(X[i]):9)}})
 strip(fine>.7?9:5,()=>-.30,x=>{const[a,h]=hole(x);return a-h})
 strip(fine>.7?5:3,x=>{const[a,h]=hole(x);return a+h},knuckle,null,knuckle)
 strip(1,knuckle,x=>knuckle(x)+KNUCKLE,knuckle,x=>knuckle(x)+KNUCKLE)
 strip(3,x=>knuckle(x)+KNUCKLE,sheer,x=>knuckle(x)+KNUCKLE,sheer)
 // Above the rail she turns in again, all the way aft and down to the platform.
 const B=X.filter(x=>x<6.95&&!WINDOWS.some(w=>x>w.a-.01&&x<w.a+w.e[0]*.6||x>w.b-w.e[1]*.6&&x<w.b+.01)).concat([7.1]),rows=fine>.7?6:4;grid('paint',B.length,rows+1,(i,j)=>skin(B[i],lerp(sheer(B[i]),topline(B[i]),j/rows)),{d:.8,normal:(i,j)=>facing(B[i],lerp(sheer(B[i]),topline(B[i]),j/rows),sheer(B[i]),9)})
 const W=span(fine>.7?16:9,u=>-11.28+1.20*u),lap=x=>.0012*smooth(x,-10.45,-10.25);grid('paint',W.length,9,(i,j)=>out(W[i],lerp(.46,min(topline(W[i]),W[i]>-10.2?sheer(W[i])+.04:9),j/8),lap(W[i])),{d:1.2,normal:(i,j)=>facing(W[i],lerp(.46,min(topline(W[i]),W[i]>-10.2?sheer(W[i])+.04:9),j/8))})
 // The square of the stern under the platform
 grid('paint',2,6,(i,j)=>{const h=lerp(-.30,.5,j/5);return[-10.2,h,i*side(-10.2,h)]},{d:.5,normal:()=>[-1,0,0],flip:true})
 // Windows
 for(const w of WINDOWS){
  const k=fine>.7?44:22,x=[];for(let i=0;i<=m;i++)x.push(w.a+w.e[0]*pow(i/m,2.7));const a=w.a+w.e[0],b=w.b-w.e[1];for(let i=1;i<k;i++)x.push(lerp(a,b,i/k));for(let i=m;i>=0;i--)x.push(w.b-w.e[1]*pow(i/m,2.7))
  const place=(q,up,i,d)=>{const s=(q-w.a)/(w.b-w.a),X=lerp(w.a+i,w.b-i,s),h=pane(w,X,i),y=middle(w,X)+up*h;return plate(X,y,d)},n=x.length
  const loop=[...x.map(q=>[q,-1]),...x.slice(1,-1).reverse().map(q=>[q,1]),[x[0],-1]]
  // frame, the wall of the recess, and the glass at the bottom of it
  grid('steel',loop.length,4,(i,j)=>place(loop[i][0],loop[i][1],[-.004,.0,.010,.014][j],[.0005,.004,.004,.0015][j]),{d:.8,flip:true})
  grid('gap',loop.length,2,(i,j)=>place(loop[i][0],loop[i][1],.014,[.003,-.026][j]),{d:.8,flip:true})
  grid('pane',n,5,(i,j)=>{const s=(x[i]-w.a)/(w.b-w.a),X=lerp(w.a+.013,w.b-.013,s),h=pane(w,X,.013);return plate(X,middle(w,X)+(j/2-1)*h,-.022)},{d:.5})
  // Where one light meets the next
  const cuts=w===WINDOWS[0]?[-3.72,-1.66]:[3.02,5.16];for(const c of cuts){const h=pane(w,c,.014);wire('gap',span(6,u=>plate(c,middle(w,c)+(u*2-1)*h,-.021)),.007)}
  if(w===WINDOWS[0]){ // the one that opens
   const c=-2.7,L_=.31,h=.105,line=y.outline([[-L_,-h,.05],[L_,-h,.05],[L_,h,.05],[-L_,h,.05]],{step:.35});wire('steel',line.map(p=>plate(c+p[0],middle(w,c+p[0])+p[1],-.0205)),.0045,{loop:true})}
 }
 // Rubbing strake: black rubber with a bar of polished steel let into it, tapering away at the stern
 const R=span(fine>.7?120:56,u=>-9.98+20.15*(1-pow(1-u,1.25))),lie=(d,h=0)=>R.map(x=>{const f=facing(x,sheer(x)-.004,-9,sheer(x));return plus(plus(skin(x,sheer(x)),unit([f[0],0,f[2]]),d),[0,h,0])}),taper=u=>{const k=lerp(.25,1,smooth(u,0,.03));return[k,k]}
 carry('rubber',lie(-.002),[[-.006,-.030],[.014,-.027],[.021,-.013],[.021,.013],[.014,.027],[-.006,.030]],{size:taper,d:.5});rod('steel',lie(.021),.0125,{taper:u=>.0125*lerp(.2,1,smooth(u,0,.03)),sides:fine>.7?10:6,d:.5})
}
// The edge she is held by: a capping of varnished teak, all the way down to the platform
function capping(y){
 const{fine,carry,grid,rod}=y,x=[...span(fine>.7?26:14,u=>-11.30+2.2*u),...span(fine>.7?44:22,u=>-9.1+16.2*u).slice(1)],p=x.map(q=>[q,topline(q)-.004,wall(q,topline(q))+.052]),n=x.length-1
 const size=(u,i)=>{const q=x[i],a=lerp(.45,1,smooth(q,-11.30,-11.18)),b=lerp(.30,1,1-smooth(q,5.2,7.08));return[a*b,min(a,lerp(.5,1,b))]}
 carry('varnish',p,rounded(.063,.027,.011,fine>.7?3:2),{size,wrap:true,d:1,grain:(i,j,u,v)=>[v/.25,u]})
 for(const e of[0,n]){const[a,b]=size(0,e),f=y.along(p,true);y.cap&&grid('varnish',2,2,(i,j)=>plus(plus(p[e],f.S[e],(i*2-1)*.055*a),f.V[e],.002+j*.022*b),{flip:e===0,d:1,grain:()=>[.3,0]})}
 // Inside of her side, white, down to whatever is underfoot
 const inner=(a,b,k,floor)=>{const X=span(k,u=>lerp(a,b,u)),rows=4;grid('gel',X.length,rows+1,(i,j)=>{const h=lerp(floor(X[i]),topline(X[i]),j/rows);return[X[i],h,wall(X[i],h)]},{flip:true,d:1})}
 inner(-11.26,-9.90,fine>.7?16:8,()=>.50);inner(-9.92,-4.50,fine>.7?20:10,()=>DECK-.02);inner(-4.52,7.08,fine>.7?36:18,x=>sheer(x)-.02)
 // Forward, only a low toe rail
 const t=span(fine>.7?40:20,u=>6.35+3.80*(1-pow(1-u,1.3))),q=t.map(x=>[x,sheer(x)+.004,max(0,side(x,sheer(x))-.040)]);carry('varnish',q,rounded(.026,.040,.010,2),{wrap:true,d:.8,size:u=>[lerp(.3,1,smooth(u,0,.10)),lerp(.1,1,smooth(u,0,.10))],grain:(i,j,u,v)=>[v/.25,u]})
}

// A gate in her side, for stepping ashore: two fine gaps from the capping to the deck, with hinges and a catch inside
function gates(y){
 const{fine,wire,block,outline,rod,stand}=y
 for(const x of[-5.36,-4.66]){
  const t=topline(x),z=wall(x,t)+.052,face=span(fine>.7?8:4,u=>out(x,lerp(sheer(x)+.030,t-.004,u),.0004)),inside=span(3,u=>{const h=lerp(t-.02,DECK+.10,u);return[x,h,wall(x,h)-.0004]})
  wire('gap',face,.0024);wire('gap',inside,.0024);wire('gap',[[x,t+.001,z+.0635],[x,t+.014,z+.0637],[x,t+.0232,z+.056],[x,t+.0236,z],[x,t+.0232,z-.056],[x,t+.014,z-.0637],[x,t+.001,z-.0635]],.0024)
  if(x<-5)for(const h of[DECK+.20,t-.16]){const w=wall(x,h);rod('steel',[[x,h-.040,w-.010],[x,h+.040,w-.010]],.0085,{ends:true,d:1});stand([x,h,w-.0015],[1,0,0],[0,0,-1],[0,1,0],()=>block('steel',outline([[-.062,-.024,.008],[.062,-.024,.008],[.062,.024,.008],[-.062,.024,.008]]),0,.004,{r:.0015,d:1}))}
  else{const h=t-.10,w=wall(x,h);stand([x-.055,h,w-.0015],[1,0,0],[0,0,-1],[0,1,0],()=>block('steel',outline([[-.045,-.022,.018],[.045,-.022,.018],[.045,.022,.018],[-.045,.022,.018]]),0,.010,{r:.003,d:1}))}
 }
}

// ---- small things that come more than once
const upright=(y,p,n,act)=>{const b=unit(n),a=unit(cross(b,[0,0,1]).map((v,i)=>v||(i===0?1e-6:0)));y.stand(p,a,b,cross(a,b),act)}
const FOOT=[[0,0],[.043,0],[.043,0],[.043,.004],[.038,.009],[.024,.012],[.0205,.026],[.0185,.026]]
function foot(y,p,n=[0,1,0],k=1,o={}){y.turned('steel',p,n,FOOT.map(([r,h])=>[r*k,h*k]),{d:1,...o})}
// A post from its foot on the deck up to the rail it holds, with the sleeve where the two are joined
function post(y,a,b,r,n,o={}){foot(y,a,n,r/.0135*.82,o);y.rod('steel',[a,b],r,{d:.6,...o});const u=unit(less(b,a));y.rod('steel',[plus(b,u,-.034),plus(b,u,-.004)],r*1.28,{d:.5,sides:10,...o})}
function cleat(y,p,along_,n=[0,1,0],k=1,o={}){
 const b=unit(n),a=unit(plus(along_,b,-dot(along_,b)));y.stand(p,a,b,cross(a,b),()=>{
  y.block('steel',y.outline([[-.105*k,-.026*k,.025*k],[.105*k,-.026*k,.025*k],[.105*k,.026*k,.025*k],[-.105*k,.026*k,.025*k]],{step:.5}),0,.007*k,{r:.003*k,d:1.2,...o})
  for(const e of[-1,1])y.turned('steel',[e*.045*k,.006*k,0],[0,1,0],[[.019*k,0],[.013*k,.010*k],[.0115*k,.032*k],[.013*k,.045*k]],{d:1.2,sides:10,...o})
  y.rod('steel',[[-.150,.058],[-.105,.053],[-.05,.0485],[0,.048],[.05,.0485],[.105,.053],[.150,.058]].map(([x,h])=>[x*k,h*k,0]),.015*k,{ends:true,taper:u=>.015*k*(1-.42*pow(abs(u*2-1),2)),d:1.2,...o})})
}

// ---- the stern: a thin bathing platform, moulded stairs on either side, the garage between them with a sunbed on its roof, rails, and a ladder into the water
const TREADS=[[-10.75,.6975,.98],[-10.47,.865,1.12],[-10.19,1.0325,1.27]],GARAGE={aft:-10.16,fore:-7.62,half:1.25,top:1.455,rake:.16}
const rake=h=>GARAGE.aft+GARAGE.rake*(h-.5)/(GARAGE.top-.5)
function stern(y){
 const{fine,grid,cap,outline,inset,shut,block,cushion,carry,rod,wire,bent,turned,stand}=y,O={open:true}
 const edge=outline([[-11.66,0],[-11.585,2.045,.42],[-10.42,side(-10.42,.5)+.012,.5],[-10.04,side(-10.04,.5)-.012]],O)
 block('gel',edge,.408,.526,{...O,back:-10.04,r:.016,foot:.030,top:null,bottom:'under',d:1.1});grid('gel',edge.length,3,(i,j)=>{const d=[.016,.040,.068][j],p=edge[i];return[p[0]-p[2]*d,.526,p[1]-p[3]*d]},{flip:true,d:1.3})
 const ring_=edge.map(p=>[p[0]-p[2]*.002,.464,p[1]-p[3]*.002]);carry('rubber',ring_,[[-.004,-.026],[.012,-.023],[.018,-.011],[.018,.011],[.012,.023],[-.004,.026]],{d:.6});rod('steel',edge.map(p=>[p[0]+p[2]*.016,.464,p[1]+p[3]*.016]),.0105,{d:.5,sides:fine>.7?10:6})
 // Teak: a margin board all round, and the planks fore and aft inside it
 const band=(line,a,b,h,o={})=>grid('teak',line.length,2,(i,j)=>{const d=lerp(a,b,j);return[line[i][0]-line[i][2]*d,h,line[i][1]-line[i][3]*d]},{grain:(i,j,u)=>[j,u],flip:true,d:1.1,...o})
 band(edge,.062,.132,PAD);cap('teak',[...shut(inset(edge,.132),true),[-10.04,0]],PAD,{grain:(x,z)=>[z/.048,x],d:1.3})
 // The underside runs up out of the water to meet it
 const n=8,low=u=>lerp(-.30,.42,pow(u,1.35)),wide=u=>lerp(1.98,1.70,u);grid('under',n+1,3,(i,j)=>[-10.18-1.22*i/n,low(i/n),wide(i/n)*j/2],{d:.5});grid('under',n+1,2,(i,j)=>[-10.18-1.22*i/n,lerp(low(i/n),.42,j),wide(i/n)],{d:.5,flip:true})
 // Stairs, moulded in one: each tread turns the corner at its inner end. Teak let into them, and a line of light under every edge.
 for(const[k,[x,h,z0]]of TREADS.entries()){
  const fore=k<2?-10.12:-9.86,w=q=>wall(q,h)+.014;block('gel',outline([[x,z0,.15],[x,w(x),.02],[fore,w(fore),.02],[fore,z0,.02]]),h-.1775,h,{r:.017,d:1.5})
  const next=k<2?TREADS[k+1]:[-9.91,0,1.27],a=x+.036,b=next[0]-.012,z=next[2]+(k<2?.02:.045),t=outline([[a,z,k<2?.10:.02],[a,wall(a,h)-.04,.02],[b,wall(b,h)-.04,.02],[b,z,.02]]);cap('teak',shut(t),h+.0018,{grain:(x,z)=>[(x-a)/.0455,z],d:1.8});wire('gap',t.map(p=>[p[0],h+.0012,p[1]]),.0022,{loop:true})
  wire('led',[[x-.0015,h-.030,z0+.15],[x-.0015,h-.030,w(x)-.03]],.0036)
 }
 block('gel',outline([[-9.91,1.24,.02],[-9.91,wall(-9.91,DECK)+.014,.02],[-9.5,wall(-9.5,DECK)+.014,.02],[-9.5,1.24,.02]]),DECK-.18,DECK-.002,{r:.017,d:1.4});wire('led',[[-9.9115,DECK-.032,1.29],[-9.9115,DECK-.032,wall(-9.91,DECK)-.02]],.0036)
 // The garage, leaning forward a little, and its door
 const G=GARAGE,box=outline([[G.aft,0],[G.aft,G.half,.11],[G.fore,G.half,.05],[G.fore,0]],O),shift=(x,h,z)=>[x+G.rake*(h-.5)/(G.top-.5)*smooth(-x,9.4,10.05),h,z];block('gel',box,.50,G.top,{...O,r:.030,shift,d:1.3})
 const on=(h,z,d=0)=>[rake(h)-d,h,z],door=outline([[-1.05,.60,.09],[1.05,.60,.09],[1.05,1.345,.09],[-1.05,1.345,.09]]);wire('gap',door.map(p=>on(p[1],p[0],.0005)),.0055,{loop:true,twin:false})
 {const f=unit([-1,G.rake/(G.top-.5),0]),a=[0,0,1];stand(on(1.245,0),a,f,cross(a,f),()=>{const o={twin:false,d:1.4};block('steel',outline([[-.10,-.028,.027],[.10,-.028,.027],[.10,.028,.027],[-.10,.028,.027]]),0,.007,{r:.004,...o});block('gap',outline([[-.058,-.012,.011],[.058,-.012,.011],[.058,.012,.011],[-.058,.012,.011]]),.004,.0076,{r:.001,...o})})}
 wire('led',[[-9.66,DECK+.028,G.half+.0015],[G.fore-.02,DECK+.028,G.half+.0015]],.004)
 // Sunbed: three long cushions, the head of each one raised
 for(const z of[0,.83]){
  const o={twin:!!z,d:1.2},line=outline([[-9.935,z-.40,.055],[-8.37,z-.40,.05],[-8.37,z+.40,.05],[-9.935,z+.40,.055]]);cushion('cloth',line,G.top+.003,.125,{...o,r:.030,crown:.014})
  y.tilted([-8.345,G.top+.012,z],0,.40,()=>cushion('cloth',outline([[0,-.40,.05],[.70,-.40,.055],[.70,.40,.055],[0,.40,.05]]),0,.115,{...o,r:.030,crown:.016}))
 }
 block('gel',outline([[-8.30,0],[-8.30,1.235,.03],[G.fore+.02,1.235,.03],[G.fore+.02,0]],O),G.top-.01,G.top+.262,{...O,r:.02,d:.8,slope:(x)=>.262*clamp((x+8.30)/.66)-.262})
 // Towels, rolled, on the end of it
 for(const[k,[x,z,q]]of[[-9.60,-.70,.06],[-9.47,-.68,.10]].entries()){const r=.056-.003*k,h=G.top+.128+.014+r,a=[x-.21*sin(q),h,z-.21],b=[x+.21*sin(q),h,z+.21];rod(k?'cloth':'rose',[a,plus(a,less(b,a),.5),b],r,{twin:false,air:true,ends:true,d:1.6,taper:u=>r*(1-.05*pow(abs(u*2-1),6))});for(const[p,d]of[[a,-1],[b,1]])for(const s of[.36,.68])wire('welt',span(12,u=>[p[0]+cos(u*2*PI)*r*s,p[1]+sin(u*2*PI)*r*s,p[2]+d*.0005]),.0014,{twin:false,air:true,loop:true})}
 // Jandals, kicked off by the stairs
 for(const[x,z,q,f]of[[-11.02,-.42,.30,1],[-10.98,-.27,.05,-1]])y.tilted([x,PAD+.001,z],q,0,()=>{const o={twin:false,air:true,d:1.4},l=outline([[-.130,-.034,.034],[.02,-.038,.08],[.128,-.044,.040],[.134,.040,.038],[.02,.034,.10],[-.130,.034,.034]].map(([a,b,r])=>[a,b*f,r]));block('rose',l,0,.015,{r:.004,...o});for(const e of[-1,1])rod('ink',[[.075,.012,.004*f],[.055,.034,.012*e],[.010,.040,.032*e],[-.035,.012,.038*e]],.0042,o)})
 // Rails, bent from one length of tube, standing on the capping
 const lip=x=>[x,topline(x)+.022,wall(x,topline(x))+.052],tilt=x=>unit([-(topline(x+.03)-topline(x-.03))/.06,1,0]),A=lip(-10.90),B=lip(-9.18),rise=.43,line=bent([A,plus(A,[-.015,rise,0]),plus(B,[-.10,rise-.03,0]),B],.17)
 foot(y,A,tilt(-10.90));foot(y,B,tilt(-9.18));rod('steel',line,.0175,{d:.9})
 for(const x of[-10.12]){const p=lip(x),k=(x-A[0]+.015)/(B[0]-A[0]-.085),q=[x,lerp(A[1]+rise,B[1]+rise-.03,k),lerp(A[2],B[2],k)];post(y,p,q,.0135,tilt(x))}
 cleat(y,lip(-8.72),[1,.07,0],tilt(-8.72),1.05)
 // Ladder: two rails hinged at the edge of the platform, going down into the water, and a loop to hold on either side
 const Z=1.17,w=.175,O1={twin:false,air:true},X=h=>-11.715-.10*(.5-h),leg=z=>bent([[-11.545,.556,z],[X(.53),.556,z],[X(-.9),-.9,z]],.055)
 for(const z of[Z-w,Z+w]){
  rod('steel',leg(z),.0155,{...O1,d:.8});stand([-11.555,PAD+.001,z],[1,0,0],[0,1,0],[0,0,1],()=>{block('steel',outline([[-.055,-.030,.010],[.055,-.030,.010],[.055,.030,.010],[-.055,.030,.010]]),0,.006,{r:.002,...O1,d:1.2});for(const e of[-1,1])for(const f of[-.034,.034])turned('satin',[f,.006,e*.019],[0,1,0],[[.0055,0],[.005,.0025],[0,.003]],{...O1,sides:8})})
  rod('steel',[[-11.545,.556,z-.034],[-11.545,.556,z+.034]],.0125,{...O1,ends:true,d:.8});for(const e of[-1,1])block('steel',outline([[-11.572,z+e*.028-.004,.002],[-11.518,z+e*.028-.004,.002],[-11.518,z+e*.028+.004,.002],[-11.572,z+e*.028+.004,.002]]),PAD+.004,.568,{r:.0012,...O1,d:1})
 }
 for(const h of[.275,-.005,-.285]){block('varnish',outline([[X(h)-.045,Z-w+.006,.008],[X(h)+.045,Z-w+.006,.008],[X(h)+.045,Z+w-.006,.008],[X(h)-.045,Z+w-.006,.008]]),h-.013,h+.013,{r:.006,foot:.006,...O1,bottom:'varnish',grain:(x,z)=>[.35,z],d:1.2});for(const z of[Z-w,Z+w])rod('steel',[[X(h+.035),h+.035,z],[X(h-.035),h-.035,z]],.0195,{...O1,ends:true,sides:10,d:.8})}
 for(const z of[Z-w-.125,Z+w+.125]){const a=[-11.06,PAD+.001,z],b=[-11.47,PAD+.001,z];foot(y,a,[0,1,0],1,O1);foot(y,b,[0,1,0],1,O1);rod('steel',bent([a,[-11.05,1.225,z],[-11.50,1.165,z],b],.155),.0165,{...O1,d:.9})}
 const lid=outline([[-11.40,Z-.215,.03],[-10.88,Z-.215,.03],[-10.88,Z+.215,.03],[-11.40,Z+.215,.03]]);wire('gap',lid.map(p=>[p[0],PAD+.0008,p[1]]),.0032,{...O1,loop:true});block('steel',outline([[-10.99,Z-.036,.012],[-10.93,Z-.036,.012],[-10.93,Z+.036,.012],[-10.99,Z+.036,.012]]),PAD-.002,PAD+.0025,{r:.001,...O1})
}

// ---- decks: planks that follow her side, a margin board along the edge, a king plank down the middle of the bow
const FRONT=5.71,SILL=1.73,inner=x=>x<4.49?2.045:x<FRONT?2.045*sin(acos(clamp(1-(FRONT-x)/1.18,-1,1))):.072,edgeOf=x=>max(.075,wall(x,sheer(x))-.004)
const deckAt=(x,z)=>sheer(x)+.035*smooth(x,4.5,6.6)*(1-min(1,z/edgeOf(x))**2)
function decks(y){
 const{fine,grid}=y,X=span(fine>.7?16:8,u=>lerp(-9.872,-4.36,u));grid('teak',X.length,4,(i,j)=>[X[i],DECK,(wall(X[i],DECK)-.088)*j/3],{flip:true,d:1.1,grain:(i,j)=>[(wall(X[i],DECK)-.088)*j/3/.048,X[i]]})
 grid('teak',X.length,2,(i,j)=>[X[i],DECK,wall(X[i],DECK)-.088+.080*j],{flip:true,d:1,grain:(i,j)=>[j,X[i]]})
 // A step up to the side decks
 const step=y.outline([[-4.53,2.05,.016],[-4.53,wall(-4.5,1.3)+.014,.016],[-4.36,wall(-4.4,1.3)+.014,.016],[-4.36,2.05,.016]]);y.block('gel',step,DECK-.02,sheer(-4.5)-.001,{r:.014,d:1.2})
 const D=[...span(fine>.7?22:12,u=>lerp(-4.47,4.49,u)),...span(fine>.7?16:9,u=>4.49+(FRONT-4.49)*(1-pow(1-u,2))).slice(1),...span(fine>.7?22:12,u=>lerp(FRONT+.002,10.02,u))],hi=x=>edgeOf(x)-.082
 grid('teak',D.length,5,(i,j)=>{const x=D[i],z=lerp(min(inner(x),hi(x)),hi(x),j/4);return[x,deckAt(x,z),max(0,z)]},{flip:true,d:1,grain:(i,j)=>{const x=D[i],z=lerp(min(inner(x),hi(x)),hi(x),j/4);return[(hi(x)-z)/.048,x]}})
 grid('teak',D.length,2,(i,j)=>{const x=D[i],z=hi(x)+.080*j;return[x,deckAt(x,z)+.0006,max(0,z)]},{flip:true,d:.9,grain:(i,j)=>[j,D[i]]})
 const K=span(fine>.7?18:9,u=>lerp(FRONT,10.02,u));grid('teak',K.length,2,(i,j)=>[K[i],deckAt(K[i],0)+.0012,.074*j],{flip:true,d:.8,grain:(i,j)=>[j,K[i]]})
}

// ---- the cockpit: a settee round a table, and a passage either side of it to the doors
// Channels stitched into a back: the outline of one, seen from above, its front towards +z
function channels(len,deep,pitch,fine){const n=round(len/pitch),p=len/n,k=fine?6:3,o=[],h=deep/2;for(let i=0;i<n;i++)for(let j=0;j<=k;j++){const u=j/k,x=-len/2+p*(i+u),e=.0115,f=pow(sin(PI*u),.62);const e_=.02,g=(pow(sin(PI*min(1,u+e_)),.62)-pow(sin(PI*max(0,u-e_)),.62))/(p*2*e_)*e,q=unit([-g,0,1]);const edge=clamp((len/2-abs(x))/.045),c=.045*(1-sqrt(max(0,1-(1-edge)**2))),bx=edge<1?sign(x)*(1-edge):0,bz=sqrt(max(0,1-bx*bx));o.push([x,h-e*(1-f)-c,q[0]*bz+bx,q[2]*bz,x,h-c,bx,bz])}
 const R=min(.045,h*.75),back=[];for(let i=0;i<=5;i++){const w=i/5*PI/2;back.push([len/2-R+cos(w)*R,-h+R-sin(w)*R,cos(w),-sin(w)])}for(let i=5;i>=0;i--){const w=i/5*PI/2;back.push([-len/2+R-cos(w)*R,-h+R-sin(w)*R,-cos(w),-sin(w)])}o.push(...back.map(q=>[...q,...q]));const l=o.map(q=>{const s=hypot(q[2],q[3])||1;return[q[0],q[1],q[2]/s,q[3]/s,...q.slice(4)]});l.push([...l[0]]);return l}
function pillow(y,look,o_,turn,lean,size,o={}){
 // Two squares of cloth sewn together and stuffed
 const m=y.fine>.7?14:7;y.tilted(o_,turn,lean,()=>{for(const s of[-1,1])y.grid(look,m+1,m+1,(i,j)=>{const u=i/m*2-1,v=j/m*2-1,a=(1-u*u)*(1-v*v),k=1-.055*(1-abs(u)**2)*v*v-.055*(1-abs(v)**2)*u*u;return[u*size/2*k,s*.072*pow(max(0,a),.44)*(size/.44),v*size/2*k]},{flip:s>0,d:1.1,twin:false,grain:(i,j)=>[i/m*size,j/m*size],...o})})
}
function cockpit(y){
 const{fine,outline,block,cushion,wire,rod,turned,stand}=y,O={open:true},U=[[-7.60,0],[-7.60,1.42,.09],[-5.56,1.42,.17],[-5.56,.80,.10],[-6.90,.80,.09],[-6.90,0]]
 block('gel',outline(U,O),1.275,1.505,{...O,r:.014,foot:.012,d:1.1});const kick=outline([[-7.55,0],[-7.55,1.37,.05],[-5.62,1.37,.12],[-5.62,.85,.06],[-6.95,.85,.05],[-6.95,0]],O);block('ink',kick,DECK-.005,1.28,{...O,top:null,r:0,d:.6})
 wire('led',kick.slice(2,-2).map(p=>[p[0]+p[2]*.012,1.268,p[1]+p[3]*.012]),.004)
 const seat=(x0,x1,z0,z1,o)=>cushion('cloth',outline([[x0,z0,.05],[x1,z0,.05],[x1,z1,.05],[x0,z1,.05]]),1.508,.125,{r:.030,crown:.016,d:1.2,...o})
 seat(-7.43,-6.86,-.79,.79,{twin:false});seat(-7.43,-6.80,.81,1.27,{});seat(-6.78,-5.62,.81,1.27,{})
 // Backs: aft, facing forward, and along either side
 const a=.17;stand([-7.545,1.515,0],[0,0,-1],[-sin(a),cos(a),0],[cos(a),sin(a),0],()=>cushion('cloth',channels(2.70,.135,.118,fine>.7),0,.47,{r:.034,crown:.010,twin:false,d:1.1,low:false}))
 stand([-6.60,1.515,1.375],[-1,0,0],[0,cos(a),sin(a)],[0,sin(a),-cos(a)],()=>cushion('cloth',channels(1.62,.125,.118,fine>.7),0,.43,{r:.034,crown:.010,d:1.1,low:false}))
 pillow(y,'rose',[-7.30,1.83,.98],.55,1.16,.42);pillow(y,'cloth',[-7.33,1.81,-.96],-.5,1.13,.40);pillow(y,'rose',[-5.95,1.80,-1.21],1.75,1.12,.38)
 // Table: teak, with a pale line let in, on one steel leg
 const T=outline([[-6.70,0],[-6.70,.385,.10],[-5.74,.385,.10],[-5.74,0]],O);block('varnish',T,1.728,1.768,{...O,r:.012,foot:.012,bottom:'varnish',d:1.4,grain:(x,z)=>[.1+z,x]});wire('cream',y.inset(T,.045).map(p=>[p[0],1.7683,p[1]]),.0028)
 turned('steel',[-6.22,DECK,0],[0,1,0],[[0,.016],[.150,.012],[.158,.004],[.158,0]].reverse(),{twin:false});rod('steel',[[-6.22,DECK+.01,0],[-6.22,1.73,0]],.038,{twin:false,sides:fine>.7?20:10})
 for(const[x,z,k]of[[-6.38,.13,1],[-6.10,-.16,1]]){turned('pane',[x,1.769,z],[0,1,0],[[.026,0],[.034,.004],[.039,.030],[.041,.060],[.039,.090]].map(([r,h])=>[r*k,h*k]),{twin:false,air:true,sides:18})}
 turned('white',[-6.02,1.769,.16],[0,1,0],[[.030,0],[.038,.003],[.074,.030],[.092,.058],[.088,.059],[.066,.032],[0,.018]],{twin:false,air:true,sides:24})
}

// ---- the cabin: a low coaming, and glass all round. The room inside is a file of its own on the lab (moonrise/saloon.js), so the glass keeps its place.
const front_=(t,h)=>{const a=t*PI/2;return[5.6712-3.12*h-1.18*(1-cos(a)),SILL+1.67*h,(2.0075-.25*h)*sin(a)]},flank=(t,h)=>[lerp(-4.4472+1.66*h,4.4912-3.12*h,t),SILL+1.67*h,2.0075-.25*h+.030*sin(PI*h)*pow(max(0,sin(PI*t)),.7)]
const off=(f,t,h,d)=>{const e=.004,a=less(f(min(1,t+e),h),f(max(0,t-e),h)),b=less(f(t,h+e),f(t,h-e)),n=unit(cross(a,b)),c=f(t,h),s=n[0]*(f===front_?1:0)+n[2]+n[1]*.2<0?-1:1;return plus(c,n,d*s)}
function cabin(y,hollow){
 const{fine,grid,rod,wire}=y,path=[...span(fine>.7?12:6,u=>[lerp(-4.462,4.49,u),2.045]),...span(fine>.7?18:9,u=>{const a=PI/2*(1-u);return[4.53+1.18*cos(a),2.045*sin(a)]}).slice(1)],n=path.length,foot_=([x,z])=>x<-4.44?DECK-.02:deckAt(x,z)-.02,lift=x=>lerp(.060,.050,smooth(x,2,5))
 // White where it meets the deck, black above it up to the glass
 const top=([x,z])=>deckAt(x,z)+lift(x)
 const lean=(k,d)=>{const p=path[k],q=path[min(n-1,k+1)],o=path[max(0,k-1)],t=unit([q[0]-o[0],0,q[1]-o[1]]);return k===n-1?[p[0]-d,0]:[p[0]+t[2]*d,p[1]-t[0]*d]}
 grid('gel',n,5,(i,j)=>{const p=path[i],h=top(p),[x,z]=lean(i,[0,0,.004,.012,.05][j]);return[x,[foot_(p),h-.012,h-.003,h,h][j],z]},{d:1})
 grid('ink',n,3,(i,j)=>{const p=path[i],[x,z]=lean(i,[.010,.012,.040][j]),h=top(p);return[x,[h-.01,max(h-.008,SILL-.012),max(h-.006,SILL)][j],z]},{d:.8})
 grid('gel',2,4,(i,j)=>[-4.462,lerp(DECK-.02,1.32,i),lerp(1.90,2.045,j/3)],{d:.8})
 const nu=fine>.7?30:16,nv=fine>.7?9:6;grid('glass',nu,nv,(i,j)=>flank(i/(nu-1),j/(nv-1)),{d:.4});grid('glass',nu,nv,(i,j)=>front_(1-i/(nu-1),j/(nv-1)),{d:.4})
 // The black band baked into the edge of the glass, and the posts behind it
 const band=(f,a,b,h0,h1,k,rev)=>{const q=[[0,-.005],[1,-.005],[1,-.005],[1,-.020],[1,-.020],[0,-.020],[0,-.020],[0,-.005]];grid('ink',k+1,8,(i,j)=>off(f,lerp(a,b,i/k),lerp(h0,h1,q[j][0]),q[j][1]),{flip:!!rev,d:.7})}
 const bar=(f,t,w,rev)=>{const q=[[-1,-.005],[1,-.005],[1,-.005],[.6,-.045],[.6,-.045],[-.6,-.045],[-.6,-.045],[-1,-.005]],k=fine>.7?8:5;grid('ink',k+1,8,(i,j)=>off(f,clamp(t+q[j][0]*w,0,1),i/k,q[j][1]),{flip:!rev,d:.7})}
 band(flank,0,1,-.004,.030,fine>.7?24:12);band(flank,0,1,.93,1.004,fine>.7?24:12);band(front_,0,1,-.004,.050,fine>.7?20:10,true);band(front_,0,1,.93,1.004,fine>.7?20:10,true)
 bar(flank,.004,.006);bar(flank,.46,.0034);bar(flank,.82,.0036);bar(flank,.994,.010);bar(front_,.992,.012,true);wire('rubber',span(8,u=>off(flank,.9995,u,-.001)),.007)
 // Wipers, parked: an arm on a pivot, and the blade it carries
 for(const s of[1]){const p=(t,h,d=.03)=>off(front_,t,h,d),a=p(.40,.030),b=p(.215,.110,.036);y.turned('ink',p(.40,.030,.002),less(p(.40,.03,.05),p(.40,.03,0)),[[.024,0],[.022,.014],[.014,.030],[0,.032]],{sides:12});rod('ink',[a,b],.0065,{d:.4});rod('ink',[p(.42,.032),p(.235,.112,.036)],.0045,{d:.4});rod('ink',span(fine>.7?12:6,u=>p(lerp(.035,.40,u),lerp(.098,.128,sin(u*PI)*.5+u*.4),.017)),.0085,{d:.4})}
 if(!hollow){y.begin('posts');for(const z of[1.80,.62])y.block('ink',y.outline([[-4.47,z-.025,.004],[-4.41,z-.025,.004],[-4.41,z+.025,.004],[-4.47,z+.025,.004]]),DECK,3.34,{r:.002,top:null,d:.5})}
 // Below the frames of her doors (they end where the old, higher sole was)
 else{y.begin('stubs');for(const[x0,x1,z0,z1,h]of[[-4.47,-4.43,1.78,1.82,1.42],[-4.47,-4.43,.64,.68,1.42],[-4.42,-4.37,1.84,1.88,1.32],[-4.42,-4.37,.58,.62,1.32],[-4.42,-4.37,-1.38,-1.34,1.32]])y.block('ink',y.outline([[x0,z0,.003],[x1,z0,.003],[x1,z1,.003],[x0,z1,.003]]),DECK-.01,h,{r:.002,top:null,d:.5,twin:false})}
}

// ---- the roof: thin at the edge, thicker where nobody sees it, carried on two blades
const wide=x=>2.15-.22*pow(clamp((x+7.36)/10.2),1.5),brow=through([[-7.4,3.338],[-5,3.402],[-3,3.436],[-1,3.455],[1,3.462],[2.9,3.448]]),crown=through([[-7.4,.138],[-4,.150],[0,.140],[2.9,.022]])
const roofAt=(x,z)=>brow(x)+crown(x)*(1-(z/wide(x))**2),LINING=.131
// Points along a dense line, closer together where it bends
function even(p,n,bias=.35){const a=[0];for(let i=1;i<p.length;i++){const d=hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);let w=0;if(i<p.length-1){const u=[p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]],v=[p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]];w=abs(Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1]))}a.push(a[i-1]+d+w*bias*2.6)}
 const o=[];for(let k=0,i=1;k<=n;k++){const s=a[a.length-1]*k/n;while(i<a.length-1&&a[i]<s)i++;const t=clamp((s-a[i-1])/max(1e-9,a[i]-a[i-1]));o.push([lerp(p[i-1][0],p[i][0],t),lerp(p[i-1][1],p[i][1],t)])}return o}
function brim(n){
 const e=2/4.2,q=[];for(let i=0;i<=900;i++){const u=i/900,f=PI*(u-.060*sin(4*PI*u)*.0),c=cos(f),s=sin(f),x=-2.27-5.09*sign(c)*pow(abs(c),e);q.push([x,wide(x)*pow(max(0,s),e)])}
 const l=even(q,n,.5);l[0]=[-7.36,0];l[n]=[2.82,0];return l.map((p,i)=>{if(!i)return[...p,-1,0];if(i===n)return[...p,1,0];const a=l[i-1],b=l[i+1],d=hypot(b[0]-a[0],b[1]-a[1]);return[p[0],p[1],-(b[1]-a[1])/d,(b[0]-a[0])/d]})
}
function roof(y,hollow){
 const{fine,grid,wire,block,outline,rod,turned}=y,line=brim(fine>.7?84:44),core=p=>[clamp(p[0],-5.3,.9),0],put=(p,d)=>{const c=core(p),l=hypot(p[0]-c[0],p[1]-c[1]),k=1-min(1,d/l);return[c[0]+(p[0]-c[0])*k,c[1]+(p[1]-c[1])*k]}
 const over=fine>.7?[9,1.5,1.0,.62,.36,.20,.10,.05,.024,.010,.003,0]:[9,1.2,.5,.16,.04,.010,0],dip=d=>d>=.10?0:-.030*pow(1-d/.10,3.2)
 const face=(rows,h)=>(i,j)=>{const d=rows[j],[x,z]=put(line[i],d);return[x,roofAt(x,z)+h(d),z]}
 grid('gel',line.length,over.length,face(over,dip),{d:.62,flip:true})
 const nose=fine>.7?[0,.0035,.010,.022,.040]:[0,.008,.040],under=d=>-.030-.020*(1-pow(1-clamp(d/.04),2.2));grid('gel',line.length,nose.length,face(nose,under),{d:.8})
 const slope=[.040,.30],fall=d=>lerp(-.050,-LINING,clamp((d-.04)/.26));grid('gel',line.length,2,face(slope,fall),{d:.9});wire('led',line.filter(p=>p[0]<1.2).map(p=>{const[x,z]=put(p,.292);return[x,roofAt(x,z)-LINING-.0035,z]}),.0055)
 const flat=fine>.7?[.30,.55,.9,1.4,9]:[.30,.8,9];grid('cream',line.length,flat.length,face(flat,()=>-LINING),{d:.55})
 // Two panes let into the top of it, mirroring the sky
 for(const[a,b,h]of[[-3.62,-.92,1.30],[-.72,1.62,1.22]]){
  const l=outline([[a,0],[a,h,.16],[b,h-(a>-2?.10:0),.16],[b,0]],{open:true}),c=[(a+b)/2,0],rows=[1,.985,.8,.5,.2,.02];const m=l.length,dense=[];for(let i=0;i<m-1;i++){const k=max(1,ceil(hypot(l[i+1][0]-l[i][0],l[i+1][1]-l[i][1])/.35));for(let j=0;j<k;j++)dense.push([lerp(l[i][0],l[i+1][0],j/k),lerp(l[i][1],l[i+1][1],j/k)])}dense.push([l[m-1][0],l[m-1][1]])
  grid('pane',dense.length,rows.length,(i,j)=>{const x=c[0]+(dense[i][0]-c[0])*rows[j],z=dense[i][1]*rows[j];return[x,roofAt(x,z)+(j?.004:-.003),z]},{d:.5,flip:true});wire('gap',dense.map(p=>[p[0]+(p[0]-c[0])*.004,roofAt(p[0],p[1])+.001,p[1]*1.004]),.005)
 }
 // The blades that hold it: a wing in section, wider where it stands on the capping and where it runs into the roof
 const x0=-6.12,x1=-4.24,b=topline(x0)-.012,t=roofAt(x1,1.86)-.10,z0=wall(x0,topline(x0))+.052,z1=1.865,rows=fine>.7?18:10,m=fine>.7?28:14
 const at_=s=>({x:lerp(x0,x1,s)+.045*sin(PI*s)*(1-s),y:lerp(b,t,s),z:lerp(z0,z1,pow(s,.92)),c:.41+.26*pow(1-min(1,s/.30),2.4)+.30*pow(max(0,(s-.68)/.32),2.2),w:.074+.026*pow(1-min(1,s/.2),2)+.10*pow(max(0,(s-.78)/.22),2.2)})
 const ring_=(q,w,k=1)=>{const c=cos(w),s=sin(w),e=.78;return[q.x+q.c/2*k*sign(c)*pow(abs(c),e),q.y,q.z+q.w/2*k*sign(s)*pow(abs(s),e)*(1-.22*c)]}
 grid('gel',rows+1,m+1,(i,j)=>ring_(at_(i/rows),j%m/m*2*PI),{wrap:true,d:1.1});wire('gap',span(m,u=>{const p=ring_(at_(.012),u*2*PI,1.01);return[p[0],topline(p[0])+.0235,p[2]]}),.0035,{loop:true})
 // Lamps under the overhang (on the lab they come with the room)
 if(!hollow){y.begin('downlights');for(const x of[-6.10,-5.05])turned('lamp',[x,roofAt(x,1.12)-LINING-.001,1.12],[0,-1,0],[[0,.002],[.030,.002],[.034,0]].reverse(),{sides:12});y.begin('mast')}else y.begin('mast')
 // Mast: a short fin, a wing across the top of it, radar, and the light she shows at anchor
 const base=roofAt(-4.42,0),fin=s=>({x:lerp(-4.34,-4.80,s),y:base-.02+.54*s,z:0,c:.66-.28*s+.20*pow(1-min(1,s/.25),2),w:.17-.075*s+.10*pow(1-min(1,s/.22),2)});grid('gel',9,m+1,(i,j)=>ring_(fin(i/8),j%m/m*2*PI),{wrap:true,twin:false,d:1})
 const top=base+.52,foil=z=>({c:lerp(.30,.19,z/.62),h:lerp(.040,.024,z/.62),x:-4.80-.10*z,y:top+.05*z*z});{const k=fine>.7?16:10;grid('gel',8,k+1,(i,j)=>{const z=.62*(i<7?i/6:1),q=foil(z),w=j%k/k*2*PI,e=i<7?1:.35;return[q.x+q.c/2*cos(w)*e,q.y+q.h/2*sin(w)*e,min(z+(i<7?0:.010),.63)]},{wrap:true,d:1,flip:true})}
 turned('gel',[-4.78,top+.015,0],[0,1,0],[[.105,0],[.100,.05],[.086,.11],[.075,.125],[0,.128]],{twin:false});y.tilted([-4.78,top+.150,0],1.15,0,()=>block('gel',outline([[-.56,-.045,.042],[.56,-.045,.042],[.56,.045,.042],[-.56,.045,.042]]),0,.085,{r:.022,foot:.022,bottom:'gel',twin:false}))
 turned('gel',[-4.86,top+.018,.52],[0,1,0],[[.112,0],[.118,.03],[.118,.11],[.108,.150],[.078,.186],[.040,.203],[0,.208]]);wire('gap',span(20,u=>[-4.86+cos(u*2*PI)*.1185,top+.050,.52+sin(u*2*PI)*.1185]),.0022,{loop:true})
 rod('steel',[[-4.98,top,0],[-5.02,top+.42,0]],.011,{twin:false});turned('ink',[-5.02,top+.42,0],[0,1,0],[[.026,0],[.026,.012],[0,.012]],{twin:false,sides:12});turned('beacon',[-5.02,top+.432,0],[0,1,0],[[.021,0],[.021,.042],[.012,.050],[0,.051]],{twin:false,sides:12})
 {const p=[-5.45,roofAt(-5.45,1.38)-.004,1.38],u=unit([-.36,1,.03]);foot(y,p,[0,1,0],.8);rod('steel',[p,plus(p,u,.16)],.012,{d:.5});rod('gel',[plus(p,u,.15),plus(p,u,1.0),plus(p,u,2.15)],.0085,{taper:q=>lerp(.0085,.0030,q),d:.4,ends:true})}
}

// ---- the bow: rails, a sunbed on a low coachroof, and what she anchors with
const hold=x=>{const k=smooth(x,6.7,7.4);return[x,lerp(topline(min(x,7.1))+.022,sheer(x)+.042,k),max(0,lerp(wall(min(x,7.1),topline(min(x,7.1)))+.052,side(x,sheer(x))-.040,k))]}
function bow(y){
 const{fine,grid,outline,block,cushion,rod,wire,bent,turned,cap}=y,O={open:true}
 const high=x=>sheer(x)+lerp(.60,.70,clamp((x-4)/6)),run=x=>{const p=hold(x);return[x,high(x),max(0,p[2]-.012)]},start=hold(3.50)
 const main=[...bent([start,[4.02,high(4.02),run(4.02)[2]],run(4.6)],.24),...span(fine>.7?30:16,u=>run(lerp(4.75,9.72,u))),...[[9.86,.245],[9.95,.155],[9.995,.070],[10.005,0]].map(([x,z])=>[x,high(x),z])]
 foot(y,start,[.05,1,0]);rod('steel',main,.0170,{d:.8})
 const mid=x=>{const a=hold(x),b=run(x);return[x,lerp(a[1],b[1],.52),lerp(a[2],b[2],.52)]};rod('steel',[...span(fine>.7?24:12,u=>mid(lerp(4.18,9.76,u))),[9.90,mid(9.76)[1]+.01,.185],[9.965,mid(9.76)[1]+.014,.075],[9.975,mid(9.76)[1]+.014,0]],.0068,{d:.5})
 for(const x of[4.75,5.75,6.75,7.70,8.55,9.28])post(y,hold(x),run(x),.0128,[0,1,.03])
 cleat(y,[.55,topline(.55)+.022,hold(.55)[2]],[1,-.02,0],[0,1,0],1.05);cleat(y,[8.95,deckAt(8.95,.3)+.002,edgeOf(8.95)-.13],[1,.08,-.42],[0,1,0],1)
 // Coachroof, and the sunbed on it
 const lie=(h=0)=>(x,z)=>deckAt(x,0)-deckAt(7,0)+h,D=deckAt(7,0),base=outline([[5.86,0],[5.66,1.20,.12],[8.36,.60,.30],[8.52,0]],O);block('gel',base,D-.05,D+.150,{...O,r:.035,slope:lie(),d:1})
 wire('led',base.slice(1,-1).map(p=>[p[0]+p[2]*.002,deckAt(p[0],p[1])+.022,p[1]+p[3]*.002]),.0035)
 cushion('cloth',outline([[6.52,.018,.05],[6.52,1.055,.06],[8.08,.625,.10],[8.16,.018,.06]]),D+.152,.105,{slope:lie(),r:.028,crown:.014,d:1.1})
 block('gel',outline([[5.90,0],[5.90,1.02,.06],[6.50,1.02,.03],[6.50,0]],O),D-.05,D+.150+.262,{...O,r:.022,d:.9,slope:(x,z)=>deckAt(x,0)-deckAt(7,0)-.262*clamp((x-5.90)/.60)})
 y.stand([6.48,deckAt(6.48,0)+.160,0],[-cos(.42),sin(.42),0],[sin(.42),cos(.42),0],[0,0,-1],()=>cushion('cloth',outline([[0,.018,.05],[.62,.018,.05],[.62,1.05,.06],[0,1.05,.06]]).map(p=>[p[0],-p[1],p[2],-p[3]]).reverse(),0,.105,{r:.028,crown:.014,d:1.1}))
 // Windlass, the lid over the chain, and the anchor in its roller
 const w=deckAt(9.12,0);turned('steel',[9.12,w,0],[0,1,0],[[.115,0],[.115,.012],[.088,.022],[.070,.050],[.062,.080],[.074,.112],[.080,.120],[.080,.128],[.030,.136],[0,.137]],{twin:false})
 const lid=outline([[8.70,0],[8.70,.235,.05],[9.42,.150,.05],[9.42,0]],O);wire('gap',lid.map(p=>[p[0],deckAt(p[0],p[1])+.0022,p[1]]),.0032)
 for(const e of[1])block('steel',outline([[9.62,.046*e,.004],[10.36,.046*e,.05],[10.36,.056*e,.05],[9.62,.056*e,.004]]),2.030,2.125,{r:.003,d:1})
 block('steel',outline([[9.60,0],[9.60,.056],[10.30,.056,.02],[10.30,0]],O),2.030,2.042,{...O,r:.002,d:1});turned('rubber',[10.31,2.084,-.046],[0,0,1],[[.034,0],[.022,.030],[.020,.046],[.022,.062],[.034,.092]],{twin:false,sides:14})
 // Shank and flukes
 rod('steel',[[9.70,2.128,0],[10.18,2.132,0],[10.40,2.100,0],[10.49,1.985,0],[10.475,1.86,0]],.0165,{twin:false,ends:true,d:1})
 {const T_=[10.215,1.520,0],R=[10.475,1.865,0],H=[10.500,1.945,.165],E=[10.33,1.700,.145];const f=(a,b,c,d,fl)=>grid('steel',4,4,(i,j)=>{const u=i/3,v=j/3,p=plus(a.map(q=>q*(1-u)*(1-v)),b,u*(1-v)),r=plus(plus(p,c,u*v),d,(1-u)*v),s=sin(PI*u)*sin(PI*v)*.012;return[r[0]-s,r[1],r[2]]},{flip:fl,d:1.2});f(T_,R,H,E,false);const g=.007;f(plus(T_,[g,-g,0]),plus(R,[g,-g,0]),plus(H,[g,-g,0]),plus(E,[g,-g,0]),true)}
 // Polished plate down the stem, where the anchor comes up against it
 const V=span(fine>.7?10:6,u=>lerp(1.02,1.985,u)),broad=h=>.012+.105*pow(smooth(h,1.02,1.99),1.5);grid('steel',5,V.length,(i,j)=>out(10.1995-broad(V[j])*(1-i/4),V[j],.003),{d:.9})
 // The light on the bow, green on this side and red on the other: off, as they are at anchor
 {const p=hold(5.35),q=[5.35,topline(5.35)-.055,side(5.35,topline(5.35)-.055)],f=facing(5.35,topline(5.35)-.055);y.stand(plus(q,f,-.002),[1,0,0],f,cross([1,0,0],f),()=>{block('steel',outline([[-.050,-.022,.020],[.050,-.022,.020],[.050,.022,.020],[-.050,.022,.020]]),0,.010,{r:.004,d:1.2});block('pane',outline([[-.036,-.013,.012],[.036,-.013,.012],[.036,.013,.012],[-.036,.013,.012]]),.004,.013,{r:.003,d:1.2})})}
}
// Air for the engines: a slot in her quarter with blades across it, and the small round outlets above the waterline
function vents(y){
 const{fine,grid,wire,turned}=y,a=-8.55,b=-7.20,f=(u,v,d)=>{const x=lerp(a,b,u)+v*.10,m=lerp(1.405,1.470,u),h=.046*pow(1-pow(abs(u*2-1),5),.5);return out(x,m+v*h,d)},n=fine>.7?22:12
 grid('gap',n,2,(i,j)=>f(i/(n-1),j*2-1,.0025),{d:.8});const loop=[...span(n,u=>f(u,-1,.0045)),...span(n,u=>f(1-u,1,.0045))];wire('steel',loop,.0055,{loop:true})
 for(let k=1;k<=9;k++){const u=k/10;grid('ink',2,3,(i,j)=>f(u+(i?.030:-.004),j-1,i?.006:.0035),{d:.8})}
 for(const[x,h]of[[-8.9,.30],[-8.62,.30],[-3.9,.27],[2.6,.30],[2.85,.30]]){const p=skin(x,h),n_=facing(x,h);turned('steel',plus(p,n_,-.004),n_,[[.030,0],[.030,.008],[.024,.013],[.017,.012],[.015,.004]],{sides:16,d:1.2});turned('gap',plus(p,n_,.002),n_,[[.0165,0],[0,.0005]],{sides:12})}
}

// ---- the room, for pages that see her from across the water: what shows through the glass, and no more
function room(y){
 const{fine,grid,outline,block,cushion,rod,turned,stand,wire}=y,S={twin:false,d:.6},box=(look,x0,x1,z0,z1,h0,h1,o={})=>block(look,outline([[x0,z0,o.c||.02],[x1,z0,o.c||.02],[x1,z1,o.c||.02],[x0,z1,o.c||.02]]),h0,h1,{r:.012,...S,...o})
 grid('teak',2,2,(i,j)=>[lerp(-4.36,2.6,i),DECK-.001,lerp(-1.98,1.98,j)],{...S,flip:true,grain:(i,j)=>[j*3.96/.11,i*6.9]})
 for(const s of[1])grid('cream',2,2,(i,j)=>[lerp(-4.36,4.3,i),lerp(DECK,SILL,j),s*1.985],{d:.5,flip:true})
 grid('cream',12,5,(i,j)=>{const x=lerp(-4.36,2.45,i/11),z=1.74*j/4;return[x,min(roofAt(x,z)-.16,3.41),z]},{d:.5});grid('varnish',12,2,(i,j)=>{const x=lerp(-4.2,1.4,i/11);return[x,min(roofAt(x,.3)-.166,3.395),.66*j]},{d:.6,grain:(i,j)=>[.5+j*.2,i*.5]})
 for(const x of[-3.7,-2.45,-1.2,.05,1.2])turned('lamp',[x,min(roofAt(x,1.12)-.161,3.40),1.12],[0,-1,0],[[0,.002],[.030,.002],[.034,0]].reverse(),{sides:10})
 // The settee: starboard side and across the forward end
 box('walnut',-3.74,-.36,1.02,1.93,DECK+.06,1.50);box('walnut',-1.22,-.36,-.34,1.04,DECK+.06,1.50)
 const pad=(x0,x1,z0,z1,h,d)=>cushion('cloth',outline([[x0,z0,.06],[x1,z0,.06],[x1,z1,.06],[x0,z1,.06]]),h,d,{r:.035,crown:.02,...S});for(let i=0;i<3;i++)pad(-3.70+i*.83,-2.89+i*.83,1.03,1.66,1.50,.14);pad(-1.20,-.62,-.32,1.66,1.50,.14)
 stand([-2.45,1.60,1.76],[-1,0,0],[0,.985,.17],[0,.17,-.985],()=>cushion('cloth',channels(2.48,.15,.16,false),0,.42,{r:.05,crown:.01,...S,welt:null}));stand([-.50,1.60,.70],[0,0,1],[.17,.985,0],[-.985,.17,0],()=>cushion('cloth',channels(2.0,.15,.16,false),0,.42,{r:.05,crown:.01,...S,welt:null}))
 pillow(y,'rose',[-3.35,1.86,1.50],2.7,1.1,.42,{d:.8});pillow(y,'cloth',[-1.55,1.86,1.48],2.9,1.15,.42,{d:.8})
 box('varnish',-2.95,-1.70,.10,.80,1.86,1.90,{c:.12,grain:(x,z)=>[.3+z*.5,x]});rod('steel',[[-2.33,DECK,.45],[-2.33,1.87,.45]],.04,{...S,sides:12})
 // Lockers along the port side, with a lamp and a few things on them
 box('walnut',-3.32,.24,-1.93,-1.46,DECK+.08,1.76);box('cream',-3.34,.26,-1.94,-1.44,1.76,1.795)
 turned('steel',[-2.9,1.795,-1.68],[0,1,0],[[.075,0],[.075,.012],[.012,.022],[.010,.26],[0,.26]],S);turned('shade',[-2.9,2.03,-1.68],[0,1,0],[[.105,0],[.070,.17]],{...S,sides:16});for(let i=0;i<6;i++)box(['cream','walnut','rose','ink','cream','walnut'][i],-1.50+i*.045,-1.462+i*.045,-1.90,-1.73,1.795,1.985+.02*((i*7)%3),{c:.004,r:.003});turned('white',[-.5,1.795,-1.68],[0,1,0],[[.05,0],[.09,.05],[.075,.16],[.045,.21],[.05,.24]],S)
 // The helm: two seats on pedestals, the dash, two screens and the wheel
 for(const z of[.56,1.40]){turned('steel',[1.10,DECK,z],[0,1,0],[[.20,0],[.20,.015],[.055,.04],[.055,.47],[.12,.50]],S);cushion('hide',outline([[.80,z-.27,.10],[1.40,z-.27,.08],[1.40,z+.27,.08],[.80,z+.27,.10]]),1.70,.14,{r:.045,crown:.02,...S,welt:'welt'});stand([.80,1.80,z],[0,0,-1],[-.17,.985,0],[.985,.17,0],()=>cushion('hide',channels(.52,.13,.13,false),0,.72,{r:.05,crown:.01,...S,welt:'welt'}))}
 box('walnut',1.98,2.62,-.05,1.93,DECK,2.02);box('ink',2.00,4.6,-1.80,1.90,2.02,2.075,{c:.08});block('ink',outline([[2.28,.08,.05],[2.62,.08,.05],[2.62,1.92,.05],[2.28,1.92,.05]]),2.07,2.36,{r:.04,...S})
 for(const z of[.72,1.28])stand([2.262,2.215,z],[0,0,1],[-.90,.436,0],[-.436,-.90,0],()=>{block('ink',outline([[-.255,-.155,.02],[.255,-.155,.02],[.255,.155,.02],[-.255,.155,.02]]),0,.02,{r:.006,...S});block('screen',outline([[-.235,-.135,.01],[.235,-.135,.01],[.235,.135,.01],[-.235,.135,.01]]),.01,.0212,{r:.001,...S})})
 {const c=[1.88,2.075,1.03],a=unit([.91355,-.40674,0]),u=[0,0,1],v=cross(a,u),R=.19;wire('hide',span(28,w=>plus(plus(c,u,cos(w*2*PI)*R),v,sin(w*2*PI)*R)),.0155,{twin:false,loop:true,thin:0,sides:8});for(const w of[.3,2.4,4.5])rod('satin',[c,plus(plus(c,u,cos(w)*R),v,sin(w)*R)],.010,S);rod('satin',[c,plus(c,a,.22)],.028,S)}
 grid('ink',10,2,(i,j)=>{const[x,h,z]=front_(i/9,.02);return[lerp(x-.02,4.2,j),1.80,z*lerp(.98,.8,j)]},{d:.5,flip:true})
}

/** the colours her hull can be, as numbers */
export const paints=[0x8b8f92,0xf3ede4,0x0b5a55,0x14263a,0xa27a58]
const PARTS=[['topsides',topsides],['capping',capping],['stern',stern],['decks',decks],['cockpit',cockpit],['gates',gates],['cabin',cabin],['roof',roof],['bow',bow],['vents',vents],['room',room]]
/** everything she is made of, sheet by sheet. hollow: her shell alone, for a page that brings a room of its own */
export function sheets(fine,hollow){const y=yard(fine);for(const[n,f]of PARTS)if(!hollow||n!=='room'){y.begin(n);f(y,hollow)}return y.sheets}
// All the sheets of one kind of material as one list of points: port side and starboard, colour, finish, and where its light is kept.
function joined(kind,list){
 let n=0,m=0;for(const s of list){const k=s.twin?2:1;n+=s.P.length/3*k;m+=s.I.length*k}
 const position=new Float32Array(n*3),normal=new Int8Array(n*4),col=new Uint8Array(n*4),fin=new Uint8Array(n*4),light=new Uint16Array(n*2),grain=new Float32Array(n*2),index=n>65535?new Uint32Array(m):new Uint16Array(m);let v=0,q=0
 for(const s of list){
  const{r,m:metal,glow=0,plain=0}=s.look,c=s.look.col.map(x=>round(sqrt(clamp(x))*255)),t=CHARTS[s.part]?.slice(s.no*5,s.no*5+5)||[0,0,1,1,0],[x,y,w,h,turned]=t,f=[r*255,(metal||plain)*255,min(255,glow*16),min(255,s.thin*1e4)].map(round),count=s.P.length/3
  for(const side of s.twin?[1,-1]:[1]){
   for(let i=0;i<count;i++){
    const k=v+i;position[k*3]=s.P[i*3];position[k*3+1]=s.P[i*3+1];position[k*3+2]=s.P[i*3+2]*side;normal[k*4]=round(s.N[i*3]*127);normal[k*4+1]=round(s.N[i*3+1]*127);normal[k*4+2]=round(s.N[i*3+2]*127)*side
    for(let j=0;j<3;j++)col[k*4+j]=c[j];for(let j=0;j<4;j++)fin[k*4+j]=f[j];let a=s.U[i*2]/(s.w||1)*(w-1),b=s.U[i*2+1]/(s.h||1)*(h-1);if(turned)[a,b]=[b,a];light[k*2]=round((x+.5+a)/1024*65535);light[k*2+1]=round((y+.5+b)/1024*65535);grain[k*2]=s.G[i*2];grain[k*2+1]=s.G[i*2+1]
   }
   const I=s.I;if(side>0)for(let i=0;i<I.length;i++)index[q++]=I[i]+v;else for(let i=0;i<I.length;i+=3){index[q++]=I[i]+v;index[q++]=I[i+2]+v;index[q++]=I[i+1]+v}v+=count
  }
 }
 return{kind,index,attributes:{position:[position,3],normal:[normal,4,true],col:[col,4,true],fin:[fin,4,true],light:[light,2,true],grain:[grain,2]}}
}
// What the scene asks for. She is only shaped when she is needed, a little at a time (pause), so nothing on the page has to stop for it.
export function boat(low,_,hollow=false){
 return{low,hollow,light:new URL('./moonrise/boat/light'+(low?'-s':'')+'.webp?v=1',import.meta.url).href,async build(pause=()=>{}){
  const y=yard(low?.5:1),kinds=new Map();for(const[n,f]of PARTS){if(hollow&&n==='room')continue;y.begin(n);f(y,hollow);await pause()}
  for(const s of y.sheets){const k=s.look.kind;if(!kinds.has(k))kinds.set(k,[]);kinds.get(k).push(s)}const out=[];for(const[k,l]of kinds){out.push(joined(k,l));await pause()}return out
 }}
}
// where each sheet lies in the picture of light, written by tools/boat-hull/pack.py: x, y, wide, high, turned
const CHARTS={"topsides":[43,23,743,51,1,2,942,753,9,0,2,968,746,3,0,2,955,747,9,0,2,906,803,22,0,441,407,90,29,0,175,739,59,26,0,43,820,574,3,0,43,827,571,3,0,901,244,176,12,1,902,424,13,3,0,618,827,13,3,0,536,321,50,2,1,2,1018,620,3,0,43,789,616,3,0,328,165,191,10,1,621,820,12,3,0,989,794,10,3,0,43,804,595,4,0,43,796,596,4,0],"capping":[2,2,1020,17,0,233,545,4,2,0,427,624,3,2,0,322,472,86,27,0,465,845,315,33,0,2,975,673,27,0,98,165,194,9,0],"stern":[406,891,220,11,0,98,423,102,139,1,765,785,256,5,0,1013,656,122,4,1,669,455,102,3,1,909,23,212,6,1,557,230,113,156,0,271,629,43,54,0,279,405,40,13,1,981,331,298,18,1,342,348,53,101,1,447,378,25,98,1,98,565,66,2,0,0,0,0,0,0,784,842,231,18,0,342,439,29,90,1,436,440,25,87,1,180,656,60,2,1,0,0,0,0,0,809,904,205,18,0,98,656,27,79,0,436,469,25,87,1,1013,960,61,2,1,0,0,0,0,0,343,23,216,17,0,98,571,32,77,0,0,0,0,0,0,686,431,361,75,1,571,23,175,93,1,557,44,161,2,1,206,640,38,2,0,968,794,17,5,0,608,592,22,2,1,961,764,11,3,1,0,0,0,0,0,919,332,283,38,1,129,656,68,15,1,1003,23,320,4,1,643,796,321,4,0,98,272,164,37,0,563,628,8,15,0,343,84,200,4,0,343,44,202,4,0,766,23,283,38,1,134,633,68,15,0,1011,23,320,4,1,626,1018,321,4,0,98,313,164,37,0,575,631,8,15,1,343,92,200,4,0,549,44,202,4,1,968,633,147,15,1,194,656,32,57,0,506,325,45,21,1,582,583,5,2,1,154,627,8,2,0,1013,833,5,2,1,381,660,8,2,0,250,687,45,20,0,405,637,5,2,1,383,646,8,2,1,411,637,5,2,1,389,646,8,2,1,179,545,50,3,0,651,599,22,7,1,613,636,13,4,0,651,625,12,4,1,527,440,50,3,1,640,606,22,7,1,667,641,12,4,1,591,650,12,4,1,600,637,9,12,0,530,630,9,12,0,674,318,133,7,1,161,757,8,10,1,866,415,10,4,0,413,627,2,5,0,475,536,36,2,1,322,460,16,5,0,370,694,5,8,0,370,706,5,8,0,642,523,24,5,1,662,561,76,6,1,802,400,23,2,1,358,721,9,5,1,180,720,2,3,0,428,616,2,3,0,422,604,2,3,0,426,594,2,3,0,473,576,5,4,1,315,453,8,3,0,632,624,4,2,0,387,730,8,3,1,367,746,4,2,0,434,498,76,6,0,940,779,23,2,0,358,734,9,5,1,434,616,2,3,0,434,623,2,3,0,428,601,2,3,0,432,594,2,3,0,1004,960,5,4,0,379,678,8,3,1,416,616,4,2,1,381,666,8,3,1,417,636,4,2,1,98,757,59,4,0,368,759,7,24,1,250,656,7,24,0,413,605,6,5,1,417,594,6,5,1,186,656,59,4,1,456,348,7,24,0,154,571,7,24,0,386,678,6,5,1,388,669,6,5,0,186,719,59,4,0,154,599,7,24,0,588,555,7,24,1,393,660,6,5,0,395,651,6,5,0,543,638,9,12,1,559,647,9,12,1,535,407,86,7,1,575,649,9,12,1,651,641,9,12,1,651,509,86,7,1,179,539,55,2,0,614,566,15,2,1,393,742,5,6,0],"decks":[765,431,350,150,1,1003,347,319,6,1,571,202,98,9,0,318,641,11,38,1,2,23,879,37,1,2,932,773,6,0,343,75,200,5,0],"cockpit":[637,812,381,17,0,557,390,129,90,1,784,864,204,4,0,0,0,0,0,0,752,968,257,32,0,260,552,7,77,0,406,883,290,4,0,968,332,292,4,1,474,254,120,28,1,240,614,18,6,1,263,354,144,4,1,549,250,146,4,1,296,165,193,28,1,250,588,54,6,1,901,23,217,4,1,753,960,219,4,0,43,845,418,34,0,1019,833,165,3,1,642,804,357,4,0,844,23,251,32,1,549,400,97,3,1,779,932,218,4,0,481,552,29,29,0,412,561,29,29,0,589,523,28,28,0,556,551,28,28,0,514,580,27,27,0,473,585,27,27,0,866,278,133,6,1,98,529,77,32,0,179,552,77,32,0,263,502,45,2,1,319,620,15,60,1,1000,864,31,15,1,299,687,9,20,0,614,611,9,20,1,940,746,17,29,0],"gates":[412,555,18,2,0,668,181,17,2,1,645,644,6,2,1,318,704,7,3,0,312,687,20,2,1,376,718,8,4,1,383,637,7,3,0,981,880,20,2,1,379,730,8,4,1,215,727,18,2,0,215,733,18,2,0,386,688,6,2,0,594,631,15,2,1,676,672,6,4,0],"cabin":[2,1006,666,8,0,43,834,532,7,0,367,734,8,8,0,0,0,0,0,0,0,0,0,0,0,43,883,359,15,0,98,212,175,22,0,815,299,103,24,1,342,405,95,30,0,296,362,96,15,1,98,739,73,14,0,651,390,115,14,1,844,278,143,18,1,880,277,144,13,1,1003,670,103,3,1,367,721,5,9,0,1001,932,14,2,0,512,626,14,2,0,549,578,27,3,1],"posts":[148,727,8,63,1,514,498,8,63,0],"roof":[686,23,404,76,1,43,812,590,4,0,43,770,639,15,0,0,0,0,0,0,919,23,305,58,1,271,462,88,47,1,809,926,151,2,0,322,525,78,42,0,536,184,133,2,1,98,354,161,65,0,176,588,41,2,1],"mast":[271,554,44,71,0,481,508,40,28,1,182,588,18,38,0,674,181,133,8,1,168,565,63,4,1,630,897,63,4,0,434,508,24,43,1,467,348,23,2,1,447,348,26,5,1,989,322,5,10,1,0,0,0,0,0,660,680,8,10,1,396,762,6,4,0,662,509,48,2,1],"bow":[613,644,9,12,1,672,1006,327,6,0,542,156,182,3,1,674,680,8,10,0,504,612,14,4,1,419,630,2,4,1,358,694,8,10,0,1003,1004,18,4,1,419,624,2,4,1,358,678,8,10,0,240,588,22,4,1,422,616,2,4,0,358,666,8,10,1,402,582,23,4,1,417,644,2,4,1,360,651,8,10,0,504,585,23,4,1,423,636,2,4,0,360,639,8,10,1,976,960,24,4,0,427,630,2,4,1,250,711,36,2,0,951,1016,16,5,0,370,678,5,8,0,372,666,5,8,0,642,551,24,5,1,1019,309,34,2,1,971,1016,16,5,0,372,651,5,8,0,374,639,5,8,0,642,579,23,5,1,759,942,255,14,0,342,184,160,66,0,0,0,0,0,0,808,23,272,32,1,148,656,67,28,1,981,23,304,4,1,1013,347,305,4,1,506,184,137,26,1,238,727,30,53,1,98,238,171,30,0,331,759,7,33,1,563,23,203,4,1,784,872,204,4,0,434,536,21,37,1,542,342,32,2,1,315,362,87,7,1,352,656,44,2,1,964,926,48,2,0,249,717,42,5,0,568,609,9,15,0,179,529,58,6,0,621,523,27,17,1,621,554,27,17,1,206,646,6,52,1,663,789,18,2,0,385,742,8,4,1,575,643,13,2,0,395,644,6,3,0],"vents":[319,571,65,11,0,802,310,86,2,1,607,665,4,11,1,675,656,4,12,0,129,728,4,12,1,629,644,4,12,1,629,652,4,12,1,599,653,4,12,0,645,654,4,12,1,607,657,4,12,1,638,662,4,11,1,653,662,4,11,0,261,680,3,6,1,622,669,4,11,1,398,669,3,6,1,637,670,4,11,1,403,662,3,6,1,661,672,4,11,1,405,651,3,6,0,652,677,4,11,0,412,651,3,6,0],"room":[98,23,241,138,0,880,23,250,17,1,343,100,197,52,0,343,156,195,24,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,989,23,295,10,1,766,310,117,32,1,668,23,154,10,1,206,588,30,48,0,527,497,79,18,1,514,565,11,5,1,676,556,96,3,1,571,215,97,3,0,412,472,79,18,1,661,657,11,5,1,328,360,96,3,1,571,222,97,3,0,322,503,79,18,0,623,660,11,5,0,335,360,96,3,1,676,455,97,3,1,919,619,157,17,1,271,405,4,53,0,961,510,173,3,1,961,332,174,3,1,343,52,201,19,0,815,425,83,2,0,273,238,163,19,1,630,891,66,2,0,588,566,22,22,0,614,585,22,22,0,556,583,22,22,0,582,592,22,22,0,808,299,128,3,1,329,704,44,25,1,815,406,25,10,0,700,882,277,18,0,940,619,123,17,1,1019,23,282,3,1,241,423,125,18,1,279,449,13,9,0,0,0,0,0,0,613,624,15,8,0,394,637,3,7,1,531,611,15,9,1,402,630,3,7,1,544,625,15,9,0,402,616,3,7,0,632,632,15,8,0,402,609,3,7,1,581,618,15,9,0,409,616,3,7,0,600,618,15,9,1,410,594,3,7,0,512,611,11,15,1,445,561,24,29,0,134,571,57,16,1,1003,777,6,4,0,961,687,73,3,1,266,272,75,3,1,295,711,44,30,1,557,209,16,2,1,285,761,42,3,0,262,633,43,3,1,556,523,24,29,1,230,656,57,16,1,395,678,6,4,1,549,501,73,3,1,405,503,75,3,1,318,656,44,30,1,1019,1002,16,2,1,329,752,42,3,0,238,761,43,3,0,98,178,180,30,0,679,975,23,69,1,579,834,430,4,0,342,254,90,128,1,987,633,146,12,1,388,571,10,62,0,282,178,56,2,1,1003,794,19,12,0,0,0,0,0,0,0,0,0,0,0,288,178,56,2,1,545,609,19,12,0,0,0,0,0,0,0,0,0,0,0,992,864,36,4,1,379,694,8,4,1,379,706,8,4,1,384,718,8,4,1,358,708,9,8,1,319,586,60,30,0],"stubs":[991,1016,6,8,1,375,746,6,8,0,396,752,6,5,1,387,694,6,5,1,387,704,6,5,1]}
