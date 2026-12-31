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
 paint:{kind:'paint',col:[.8,.8,.8],r:.05,m:0},slit:{kind:'paint',col:[.8,.8,.8],r:.05,m:0},gel:{kind:'solid',col:[.80,.765,.715],r:.09,m:0},cream:{kind:'solid',col:[.64,.595,.53],r:.45,m:0},ink:{kind:'solid',col:[.012,.012,.014],r:.16,m:0},rubber:{kind:'solid',col:[.017,.017,.018],r:.62,m:0},gap:{kind:'solid',col:[.010,.010,.011],r:.9,m:0},
 steel:{kind:'solid',col:[.70,.69,.675],r:.10,m:1},satin:{kind:'solid',col:[.52,.51,.50],r:.30,m:1},pane:{kind:'solid',col:[.006,.0065,.008],r:.02,m:0},under:{kind:'solid',col:[.020,.021,.024],r:.35,m:0},
 varnish:{kind:'teak',col:[.30,.135,.055],r:.10,m:0,plain:1},walnut:{kind:'solid',col:[.105,.052,.028],r:.30,m:0},red:{kind:'solid',col:[.20,.006,.006],r:.08,m:0},green:{kind:'solid',col:[.004,.11,.045],r:.08,m:0},white:{kind:'solid',col:[.80,.79,.77],r:.25,m:0},
 teak:{kind:'teak',col:[.40,.245,.135],r:.55,m:0},cloth:{kind:'cloth',col:[.71,.665,.595],r:.95,m:0},welt:{kind:'cloth',col:[.235,.200,.175],r:.95,m:0,plain:1},rose:{kind:'cloth',col:[.50,.235,.225],r:.98,m:0},hide:{kind:'cloth',col:[.34,.17,.095],r:.55,m:0,plain:1},
 glass:{kind:'glass',col:[.05,.055,.06],r:.01,m:0},led:{kind:'solid',col:[1,.62,.32],r:.5,m:0,glow:5,power:26},lamp:{kind:'solid',col:[1,.74,.50],r:.5,m:0,glow:9,power:1500},shade:{kind:'solid',col:[1,.70,.44],r:.5,m:0,glow:3.2,power:70},beacon:{kind:'solid',col:[1,.86,.70],r:.5,m:0,glow:12,power:30},screen:{kind:'solid',col:[.10,.28,.36],r:.1,m:0,glow:.9,power:1.2}}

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

// Half-round section: how high, how proud
const half=(h,d,n)=>span(n,u=>{const w=(u-.5)*PI;return[cos(w)*d,sin(w)*h]})
const DECK=1.20,PAD=.53,rounded=(w,h,r,n=3)=>{const o=[];for(const[x,y,a]of[[w-r,r,-PI/2],[w-r,h-r,0],[r-w,h-r,PI/2],[r-w,r,PI]])for(let i=0;i<=n;i++){const q=a+i/n*PI/2;o.push([x+cos(q)*r,y+sin(q)*r])}o.push(o[0]);return o}

function topsides(y){
 const{fine,grid,carry,rod,wire}=y,n=fine>.7?96:52,xs=new Set();for(let i=0;i<=n;i++){const u=i/n;xs.add(-10.2+20.4*(u+.035*sin(PI*2*u)*-1))}
 const m=fine>.7?9:5;for(const w of WINDOWS){for(const x of[...xs])if(x>w.a-.05&&x<w.a+w.e[0]+.05||x>w.b-w.e[1]-.05&&x<w.b+.05)xs.delete(x);for(let k=0;k<=m;k++){const q=pow(k/m,2.7);xs.add(w.a+w.e[0]*q);xs.add(w.b-w.e[1]*q)}}
 const X=[...xs].sort((a,b)=>a-b),hole=x=>{for(const w of WINDOWS)if(x>=w.a&&x<=w.b)return[middle(w,x),pane(w,x)];const w=x<.54?WINDOWS[0]:WINDOWS[1];return[middle(w,clamp(x,-9.5,8.6)),0]}
 const T_=span(fine>.7?16:9,u=>-11.28+1.08*u),tail=T_.length,Q=l=>[...T_,...l],kept=(i,x,y)=>i<tail?min(max(y,.46),topline(x)):y
 const strip=(rows,from,to,lo,hi)=>{const l=Q(X),h=(i,j)=>kept(i,l[i],lerp(from(l[i]),to(l[i]),j/rows));grid('paint',l.length,rows+1,(i,j)=>plate(l[i],h(i,j)),{d:.70,normal:(i,j)=>{const y=h(i,j);return facing(leaning(l[i],y),y,lo?lo(l[i]):-9,hi?hi(l[i]):9)}})}
 strip(fine>.7?9:5,()=>-.30,x=>{const[a,h]=hole(x);return a-h})
 strip(fine>.7?5:3,x=>{const[a,h]=hole(x);return a+h},knuckle,null,knuckle)
 strip(1,knuckle,x=>knuckle(x)+KNUCKLE,knuckle,x=>knuckle(x)+KNUCKLE)
 strip(3,x=>knuckle(x)+KNUCKLE,sheer,x=>knuckle(x)+KNUCKLE,sheer)
 // Above the rail she turns in again, all the way aft and down to the platform.
 const B=X.filter(x=>x<6.95&&!WINDOWS.some(w=>x>w.a-.01&&x<w.a+w.e[0]*.6||x>w.b-w.e[1]*.6&&x<w.b+.01)).concat([7.1]),rows=fine>.7?6:4,l=Q(B),h=(i,j)=>kept(i,l[i],lerp(sheer(l[i]),max(sheer(l[i]),topline(l[i])),j/rows));grid('paint',l.length,rows+1,(i,j)=>skin(l[i],h(i,j)),{d:.8,normal:(i,j)=>facing(l[i],h(i,j),sheer(l[i]),9)})
 // The square of the stern under the platform
 grid('paint',2,6,(i,j)=>{const h=lerp(-.30,.5,j/5);return[-10.2,h,i*side(-10.2,h)]},{d:.5,normal:()=>[-1,0,0],flip:true})
 // Windows
 for(const w of WINDOWS){
  const k=fine>.7?44:22,x=[];for(let i=0;i<=m;i++)x.push(w.a+w.e[0]*pow(i/m,2.7));const a=w.a+w.e[0],b=w.b-w.e[1];for(let i=1;i<k;i++)x.push(lerp(a,b,i/k));for(let i=m;i>=0;i--)x.push(w.b-w.e[1]*pow(i/m,2.7))
  const place=(q,up,i,d)=>{const s=(q-w.a)/(w.b-w.a),X=lerp(w.a+i,w.b-i,s),h=pane(w,X,i),y=middle(w,X)+up*h;return plate(X,y,d)},n=x.length
  const loop=[...x.map(q=>[q,-1]),...x.slice(1,-1).reverse().map(q=>[q,1]),[x[0],-1]]
  // frame, the wall of the recess, and the glass at the bottom of it
  grid('steel',loop.length,4,(i,j)=>place(loop[i][0],loop[i][1],[-.004,.0,.010,.014][j],[.0005,.004,.004,.0015][j]),{d:.8})
  grid('gap',loop.length,2,(i,j)=>place(loop[i][0],loop[i][1],.014,[.003,-.026][j]),{d:.8})
  grid('pane',n,5,(i,j)=>{const s=(x[i]-w.a)/(w.b-w.a),X=lerp(w.a+.013,w.b-.013,s),h=pane(w,X,.013);return plate(X,middle(w,X)+(j/2-1)*h,-.022)},{d:.5})
  // Where one light meets the next
  const cuts=w===WINDOWS[0]?[-3.72,-1.66]:[3.02,5.16];for(const c of cuts){const h=pane(w,c,.014);wire('gap',span(6,u=>plate(c,middle(w,c)+(u*2-1)*h,-.021)),.007)}
  if(w===WINDOWS[0]){ // the one that opens
   const c=-2.7,L_=.31,h=.105,line=y.outline([[-L_,-h,.05],[L_,-h,.05],[L_,h,.05],[-L_,h,.05]],{step:.35});wire('steel',line.map(p=>plate(c+p[0],middle(w,c+p[0])+p[1],-.0185)),.0065,{loop:true})}
 }
 // Rubbing strake: black rubber with a bar of polished steel let into it, tapering away at the stern
 const R=span(fine>.7?120:56,u=>-9.98+20.15*(1-pow(1-u,1.25))),lie=(d,h=0)=>R.map(x=>{const f=facing(x,sheer(x)-.004,-9,sheer(x));return plus(plus(skin(x,sheer(x)),unit([f[0],0,f[2]]),d),[0,h,0])}),taper=u=>{const k=lerp(.25,1,smooth(u,0,.03));return[k,k]}
 carry('steel',lie(-.001),half(.017,.019,fine>.7?8:5),{size:taper,d:.6})
}
// The edge she is held by: a capping of varnished teak, all the way down to the platform
function capping(y){
 const{fine,carry,grid,rod}=y,x=[...span(fine>.7?26:14,u=>-11.30+2.2*u),...span(fine>.7?44:22,u=>-9.1+16.2*u).slice(1)],p=x.map(q=>[q,topline(q)-.004,wall(q,topline(q))+.052]),n=x.length-1
 const size=(u,i)=>{const q=x[i],a=lerp(.45,1,smooth(q,-11.30,-11.18)),b=lerp(.30,1,1-smooth(q,5.2,7.08));return[a*b,min(a,lerp(.5,1,b))]}
 carry('varnish',p,rounded(.063,.027,.011,fine>.7?3:2),{size,wrap:true,d:1,grain:(i,j,u,v)=>[v/.25,u]})
 for(const e of[0,n]){const[a,b]=size(0,e),f=y.along(p,true);y.cap&&grid('varnish',2,2,(i,j)=>plus(plus(p[e],f.S[e],(i*2-1)*.055*a),f.V[e],.002+j*.022*b),{flip:e!==0,d:1,grain:()=>[.3,0]})}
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
  wire('slit',face,.0024);wire('gap',inside,.0024);wire('gap',[[x,t+.001,z+.0635],[x,t+.014,z+.0637],[x,t+.0232,z+.056],[x,t+.0236,z],[x,t+.0232,z-.056],[x,t+.014,z-.0637],[x,t+.001,z-.0635]],.0024)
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
 block('gel',edge,.408,.526,{...O,back:-10.04,r:.016,foot:.030,top:null,bottom:'under',d:1.1});grid('gel',edge.length,3,(i,j)=>{const d=[.016,.040,.068][j],p=edge[i];return[p[0]-p[2]*d,.526,p[1]-p[3]*d]},{d:1.3})
 const ring_=edge.map(p=>[p[0]-p[2]*.002,.464,p[1]-p[3]*.002]);carry('steel',ring_,half(.0155,.017,fine>.7?8:5),{d:.6,size:(u,i)=>{const k=lerp(.12,1,smooth(-ring_[i][0],10.04,10.42));return[k,k]}})
 // Teak: a margin board all round, and the planks fore and aft inside it
 const band=(line,a,b,h,o={})=>grid('teak',line.length,2,(i,j)=>{const d=lerp(a,b,j);return[line[i][0]-line[i][2]*d,h,line[i][1]-line[i][3]*d]},{grain:(i,j,u)=>[j,u],d:1.1,...o})
 band(edge,.062,.132,PAD);cap('teak',[...shut(inset(edge,.132),true),[-10.04,0]],PAD,{grain:(x,z)=>[z/.048,x],d:1.3})
 // Under it the hull runs on aft and up out of the water, narrowing, in her own colour
 const n=fine>.7?12:7,low=u=>lerp(-.30,.425,pow(u,1.25)),reachOf=(u,h)=>lerp(side(-10.2,h)-.0015,1.62,pow(u,1.35)),X_=u=>-10.198-1.232*u;grid('paint',n+1,5,(i,j)=>{const h=low(i/n);return[X_(i/n),h,reachOf(i/n,h)*j/4]},{d:.6,flip:true});grid('paint',n+1,6,(i,j)=>{const u=i/n,h=lerp(low(u),.425,j/5);return[X_(u),h,reachOf(u,h)]},{d:.9,flip:true})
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
 // Swimming ladder. The after curve of the platform is well inside the hinges at the sides,
 // so sit the plates fully on the teak. Both stiles and their sockets follow the same rake.
 const Z=1.17,w=.22,sides=[Z-w,Z+w],O1={twin:false,air:true},hinge=-11.49,pin=PAD+.034,rakeOut=.22
 const X=h=>-11.735+(h-pin)*rakeOut,stepY=i=>PAD-.016-.225*i
 const leg=z=>bent([[hinge,pin,z],[X(pin),pin,z],[X(stepY(5)-.061),stepY(5)-.061,z]],.077)
 for(const z of sides){
  rod('steel',leg(z),.018,{...O1,d:.8,thin:.018})
  stand([hinge,PAD,z],[1,0,0],[0,1,0],[0,0,1],()=>{
   block('steel',outline([[-.054,-.037,.012],[.054,-.037,.012],[.054,.037,.012],[-.054,.037,.012]]),0,.008,{r:.003,...O1,d:1.2})
   for(const e of[-1,1])for(const f of[-.040,.040])turned('satin',[f,.008,e*.025],[0,1,0],[[.0055,0],[.005,.0025],[0,.003]],{...O1,sides:8})
  })
  rod('steel',[[hinge,pin,z-.043],[hinge,pin,z+.043]],.013,{...O1,ends:true,d:.8})
  for(const e of[-1,1]){
   const centre=z+e*.026
   block('satin',outline([[hinge-.027,centre-.006,.003],[hinge+.027,centre-.006,.003],[hinge+.027,centre+.006,.003],[hinge-.027,centre+.006,.003]]),PAD+.006,pin+.014,{r:.002,...O1,d:1})
  }
 }
 // Rounded teak treads with the grain running across the boat. A pair of turned
 // collars grips each tread, with a soft shoulder where it meets the stainless tube.
 const collar=[[.018,-.038],[.021,-.035],[.024,-.030],[.024,.030],[.021,.035],[.018,.038]]
 const step=h=>{
  const x=X(h),a=Z-w+.015,b=Z+w-.015
  block('varnish',outline([[x-.055,a,.013],[x+.055,a,.013],[x+.055,b,.013],[x-.055,b,.013]]),h-.016,h+.016,
   {r:.006,foot:.005,...O1,bottom:'varnish',grain:(x_,z)=>[.5+(x_-x)*7,z],d:1.2})
  for(const z of sides)turned('satin',[x,h,z],[rakeOut,1,0],collar,{...O1,sides:fine>.7?14:8,d:.8})
 }
 for(const i of[1,2,3])step(stepY(i))
 // The grab rails sweep aft above the hinge so there is a grip within reach of the water.
 for(const z of[Z-.315,Z+.315]){
  const a=[-11.06,PAD,z],b=[-11.47,PAD,z]
  foot(y,a,[0,1,0],1.05,O1);foot(y,b,[0,1,0],1.05,O1)
  const loop=bent([a,[-11.06,.69,z,.10],[-11.18,1.29,z,.17],[-11.64,1.17,z,.155],[-11.47,.675,z,.10],b],.15)
  rod('steel',loop,.019,{...O1,d:.9,thin:.019})
 }
 const lid=outline([[-11.40,Z-.215,.03],[-10.88,Z-.215,.03],[-10.88,Z+.215,.03],[-11.40,Z+.215,.03]]);wire('gap',lid.map(p=>[p[0],PAD+.0008,p[1]]),.0032,{...O1,loop:true});block('steel',outline([[-10.99,Z-.036,.012],[-10.93,Z-.036,.012],[-10.93,Z+.036,.012],[-10.99,Z+.036,.012]]),PAD-.002,PAD+.0025,{r:.001,...O1})
 // The two lower rungs share the submerged tread’s lighting for now. Keep separate
 // chart IDs so the next hull bake can light each one independently.
 y.begin('lowerSteps');step(stepY(4));step(stepY(5))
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
function channels(len,deep,pitch,fine){const n=round(len/pitch),p=len/n,k=fine?6:3,o=[],h=deep/2;for(let i=0;i<n;i++)for(let j=0;j<k+(i===n-1?1:0);j++){const u=j/k,x=-len/2+p*(i+u),e=.0115,f=pow(sin(PI*u),.62);const e_=.02,g=(pow(sin(PI*min(1,u+e_)),.62)-pow(sin(PI*max(0,u-e_)),.62))/(p*2*e_)*e,q=unit([-g,0,1]);const edge=clamp((len/2-abs(x))/.045),c=.045*(1-sqrt(max(0,1-(1-edge)**2))),bx=edge<1?sign(x)*(1-edge):0,bz=sqrt(max(0,1-bx*bx));o.push([x,h-e*(1-f)-c,q[0]*bz+bx,q[2]*bz,x,h-c,bx,bz])}
 const R=min(.060,h*.92),back=[];for(let i=0;i<=5;i++){const w=i/5*PI/2;back.push([len/2-R+cos(w)*R,-h+R-sin(w)*R,cos(w),-sin(w)])}for(let i=5;i>=0;i--){const w=i/5*PI/2;back.push([-len/2+R-cos(w)*R,-h+R-sin(w)*R,-cos(w),-sin(w)])}o.push(...back.map(q=>[...q,...q]));const l=o.map(q=>{const s=hypot(q[2],q[3])||1;return[q[0],q[1],q[2]/s,q[3]/s,...q.slice(4)]});l.push([...l[0]]);return l}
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
 for(const[x,z]of[[-6.38,.13],[-6.10,-.16]])turned('rose',[x,1.835,z],[0,1,0],[[.039,0],[0,.0005]],{twin:false,air:true,sides:18});turned('white',[-6.02,1.769,.16],[0,1,0],[[.030,0],[.038,.003],[.074,.030],[.092,.058],[.088,.059],[.066,.032],[0,.018]],{twin:false,air:true,sides:24})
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
 grid('gel',2,4,(i,j)=>[-4.462,lerp(DECK-.02,1.32,i),lerp(1.90,2.045,j/3)],{d:.8,flip:true})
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
 const nose=fine>.7?[0,.0035,.010,.022,.040]:[0,.008,.040],under=d=>-.030-.020*(1-pow(1-clamp(d/.04),2.2));grid('gel',line.length,nose.length,face(nose,under),{d:.8,flip:true})
 const slope=[.040,.30],fall=d=>lerp(-.050,-LINING,clamp((d-.04)/.26));grid('gel',line.length,2,face(slope,fall),{d:.9,flip:true});wire('led',line.filter(p=>p[0]<-3.4).map(p=>{const[x,z]=put(p,.292);return[x,roofAt(x,z)-LINING-.0035,z]}),.0055)
 const flat=fine>.7?[.30,.55,.9,1.4,9]:[.30,.8,9];grid('cream',line.length,flat.length,face(flat,()=>-LINING),{d:.55,flip:true})
 // Two panes let into the top of it, mirroring the sky
 for(const[a,b,h]of[[-3.62,-.92,1.30],[-.72,1.62,1.22]]){
  const l=outline([[a,0],[a,h,.16],[b,h-(a>-2?.10:0),.16],[b,0]],{open:true}),c=[(a+b)/2,0],rows=[1,.985,.8,.5,.2,.02];const m=l.length,dense=[];for(let i=0;i<m-1;i++){const k=max(1,ceil(hypot(l[i+1][0]-l[i][0],l[i+1][1]-l[i][1])/.35));for(let j=0;j<k;j++)dense.push([lerp(l[i][0],l[i+1][0],j/k),lerp(l[i][1],l[i+1][1],j/k)])}dense.push([l[m-1][0],l[m-1][1]])
  grid('pane',dense.length,rows.length,(i,j)=>{const x=c[0]+(dense[i][0]-c[0])*rows[j],z=dense[i][1]*rows[j];return[x,roofAt(x,z)+(j?.004:-.003),z]},{d:.5});wire('gap',dense.map(p=>[p[0]+(p[0]-c[0])*.004,roofAt(p[0],p[1])+.001,p[1]*1.004]),.005)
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
 rod('steel',bent([[9.70,2.128,0],[10.44,2.128,0],[10.488,1.86,0]],.12,.16),.0165,{twin:false,ends:true,d:1})
 {const T_=[10.262,1.455,0],R=[10.492,1.905,0],W=[10.455,1.800,.158],blade=(o,flip)=>grid('steel',fine>.7?9:5,fine>.7?7:4,(i,j)=>{const m=fine>.7?8:4,n=fine>.7?6:3,u=pow(i/m,.8),v=j/n,p=plus(plus(T_,less(R,T_),u*(1-v)),less(W,T_),u*v),s=.030*sin(PI*u)*sin(PI*v*.9);return[p[0]+s*.8+o,p[1]-s*.5-o*.6,p[2]+sin(PI*u)*v*.030]},{flip,d:1.4});blade(0,false);blade(-.011,true)}
 // Polished plate down the stem, where the anchor comes up against it
 const V=span(fine>.7?10:6,u=>lerp(1.02,1.985,u)),broad=h=>.012+.105*pow(smooth(h,1.02,1.99),1.5);grid('steel',5,V.length,(i,j)=>out(10.1995-broad(V[j])*(1-i/4),V[j],.003),{d:.9})
 // The light on the bow, green on this side and red on the other: off, as they are at anchor
 {const p=hold(5.35),q=[5.35,topline(5.35)-.055,side(5.35,topline(5.35)-.055)],f=facing(5.35,topline(5.35)-.055);y.stand(plus(q,f,-.002),[1,0,0],f,cross([1,0,0],f),()=>{block('steel',outline([[-.050,-.022,.020],[.050,-.022,.020],[.050,.022,.020],[-.050,.022,.020]]),0,.010,{r:.004,d:1.2});block('pane',outline([[-.036,-.013,.012],[.036,-.013,.012],[.036,.013,.012],[-.036,.013,.012]]),.004,.013,{r:.003,d:1.2})})}
}
// Air for the engines: a slot in her quarter with blades across it, and the small round outlets above the waterline
function vents(y){
 const{fine,grid,wire,turned,outline}=y,f=(a,b,d)=>out(-7.86+a,1.437+a*.050+b,d),line=outline([[-.66,-.040,.0395],[.66,-.040,.0395],[.66,.040,.0395],[-.66,.040,.0395]],{step:fine>.7?.20:.4}),dense=[];for(let i=0;i<line.length-1;i++){const p=line[i],q=line[i+1],k=max(1,ceil(hypot(q[0]-p[0],q[1]-p[1])/.09));for(let j=0;j<k;j++)dense.push([lerp(p[0],q[0],j/k),lerp(p[1],q[1],j/k)])}dense.push([...dense[0]])
 grid('gap',fine>.7?26:14,3,(i,j)=>{const n=fine>.7?25:13,a=-.655*cos(PI*i/n),e=.655-abs(a),h=e>.038?.038:sqrt(max(0,.038**2-(.038-e)**2));return f(a,h*(j-1),.0030)},{d:.8});wire('steel',dense.map(p=>f(p[0],p[1],.0050)),.0065,{loop:true})
 for(const h of[-.0165,.0085])grid('ink',fine>.7?22:12,2,(i,j)=>{const a=lerp(-.622,.622,i/(fine>.7?21:11));return f(a,h+j*.011,j?.0060:.0110)},{d:.8})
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
 return{low,hollow,light:new URL('./moonrise/boat/light'+(low?'-s':'')+'.webp?v=5',import.meta.url).href,async build(pause=()=>{}){
  const y=yard(low?.5:1),kinds=new Map();for(const[n,f]of PARTS){if(hollow&&n==='room')continue;y.begin(n);f(y,hollow);await pause()}
  for(const s of y.sheets){const k=s.look.kind;if(!kinds.has(k))kinds.set(k,[]);kinds.get(k).push(s)}const out=[];for(const[k,l]of kinds){out.push(joined(k,l));await pause()}return out
 }}
}
// where each sheet lies in the picture of light, written by tools/boat-hull/pack.py: x, y, wide, high, turned
const CHARTS={"topsides":[2,925,896,52,0,2,23,898,10,1,29,23,892,3,1,16,23,894,9,1,36,23,864,18,1,171,248,59,26,0,854,23,574,3,1,861,23,571,3,1,58,165,176,12,1,413,861,13,3,1,169,448,13,3,1,313,232,50,3,0,832,23,620,3,1,839,23,616,3,1,608,388,191,10,0,220,453,12,3,1,1012,976,10,3,0,36,901,714,3,0],"capping":[2,2,1020,17,0,439,813,4,2,0,325,427,3,2,1,933,796,86,27,1,772,23,315,33,1,902,23,673,27,1,409,416,194,9,0],"stern":[831,666,220,11,1,584,233,102,139,1,58,878,256,5,0,420,339,122,3,0,58,861,212,6,0,606,429,113,156,1,171,192,52,63,1,614,68,73,24,1,58,820,298,18,0,926,886,53,101,0,556,495,25,98,0,642,142,66,2,0,0,0,0,0,0,374,633,231,18,0,718,796,29,90,1,983,896,25,87,0,862,668,60,2,1,0,0,0,0,0,594,342,205,18,0,601,148,27,79,0,718,829,25,87,1,635,663,61,2,1,0,0,0,0,0,697,663,216,17,1,420,289,32,77,1,0,0,0,0,0,933,431,361,75,1,74,165,175,93,1,588,68,161,2,1,255,350,38,2,1,232,427,17,5,0,279,425,22,2,0,831,918,11,3,0,0,0,0,0,0,367,23,283,38,1,642,123,68,15,0,854,601,320,4,1,412,23,321,4,1,420,68,164,37,0,291,431,8,15,0,609,559,200,4,0,594,372,202,4,0,367,310,283,38,1,616,663,68,15,1,910,700,320,4,1,902,700,321,4,1,420,109,164,37,0,303,436,8,15,1,609,567,200,4,0,594,380,202,4,0,412,663,147,15,1,580,744,32,57,1,171,278,45,21,0,546,591,5,2,0,351,208,8,2,0,807,915,5,2,1,175,486,8,2,1,327,165,45,20,1,277,490,5,2,0,562,789,8,2,0,286,494,5,2,1,862,911,8,2,1,313,239,50,3,0,242,400,22,7,1,544,529,13,4,1,176,448,12,4,1,313,246,50,3,0,305,416,22,7,0,312,460,12,4,1,184,458,12,4,0,568,325,9,12,1,248,444,9,12,1,887,319,133,7,1,120,472,8,10,1,212,466,10,4,1,292,496,2,5,1,327,222,36,2,0,331,425,16,5,0,132,496,5,8,1,243,457,5,8,1,347,328,24,5,1,594,68,76,6,1,564,382,23,2,0,358,491,9,5,1,635,728,2,3,0,806,901,2,3,0,29,919,2,3,1,346,501,2,3,1,259,482,5,4,0,232,471,8,3,1,868,919,4,2,0,220,479,8,3,0,232,483,4,2,0,604,68,76,6,1,412,814,23,2,0,194,478,9,5,0,353,504,2,3,1,360,504,2,3,1,309,504,2,3,1,300,507,2,3,1,268,488,5,4,0,207,480,8,3,0,240,483,4,2,0,287,472,8,3,1,219,486,4,2,0,576,808,59,4,0,242,372,7,24,0,336,377,7,24,1,305,476,6,5,0,294,480,6,5,0,234,262,59,4,0,336,388,7,24,1,88,147,7,24,1,315,480,6,5,0,325,480,6,5,0,297,262,59,4,1,831,890,7,24,0,336,328,7,24,0,304,485,6,5,0,314,489,6,5,0,227,449,9,12,1,204,453,9,12,1,964,796,86,7,1,264,444,9,12,1,280,450,9,12,1,718,869,86,7,0,862,852,55,2,1,832,647,15,2,1,324,489,5,6,1],"decks":[58,666,350,150,0,1013,354,319,6,1,607,416,98,9,0,120,344,11,38,1,2,981,879,37,0,36,891,773,6,0,609,550,200,5,0],"cockpit":[879,457,381,17,1,718,663,129,90,1,539,883,204,4,0,0,0,0,0,0,120,597,257,32,0,420,325,7,77,1,918,700,290,4,1,887,23,292,4,1,88,23,120,28,1,357,399,18,6,1,783,402,144,4,1,688,663,146,4,1,409,429,193,28,0,747,281,54,6,1,590,655,217,4,0,367,655,219,4,0,421,23,347,34,0,420,61,165,3,0,868,559,356,4,1,381,597,209,32,0,763,61,97,3,1,318,878,217,4,0,209,372,29,29,0,155,383,29,29,0,153,416,28,28,0,120,440,28,28,0,305,328,27,27,0,305,359,27,27,0,274,861,133,6,0,501,289,77,32,0,580,663,77,32,1,313,253,45,2,0,576,789,15,60,1,120,365,31,15,0,336,356,9,20,1,209,405,9,20,1,188,383,5,11,1,169,465,5,11,1,188,396,17,29,0],"gates":[714,123,18,2,1,208,434,17,2,0,280,444,6,2,0,261,318,7,3,1,156,359,20,2,1,975,873,8,4,1,688,813,7,3,1,787,631,20,2,1,239,466,8,4,0,839,643,18,2,1,616,735,18,2,0,335,463,6,2,1,341,454,15,2,1,249,474,6,4,0],"cabin":[36,908,666,8,0,868,23,532,7,1,148,488,8,8,0,0,0,0,0,0,0,0,0,0,0,58,842,359,15,0,641,663,175,22,1,918,994,103,24,0,727,182,95,30,1,983,796,96,15,1,795,575,73,14,1,562,663,115,14,1,409,546,143,18,0,766,402,144,13,1,706,908,103,3,0,162,486,5,9,1,347,464,14,2,0,347,470,14,2,0,336,370,27,3,0],"posts":[501,325,8,63,1,315,165,8,63,0],"roof":[933,23,404,76,1,846,23,590,4,1,813,23,639,15,1,0,0,0,0,0,58,348,305,58,1,409,495,88,47,0,409,382,151,2,0,676,148,78,42,1,409,591,133,2,0,420,150,161,65,0,885,981,41,2,1],"mast":[642,75,44,71,1,217,318,40,28,0,213,350,18,38,1,791,402,133,8,1,305,197,63,4,1,238,206,63,4,0,268,282,24,43,0,88,158,23,2,0,585,562,26,5,1,162,344,5,10,0,0,0,0,0,0,134,472,8,10,1,259,474,6,4,0,361,318,48,2,1],"bow":[296,460,9,12,1,1013,23,327,6,1,926,700,182,3,1,184,466,8,10,1,322,455,14,4,0,314,498,2,4,1,167,474,8,10,1,233,405,18,4,1,322,498,2,4,1,148,476,8,10,1,253,423,22,4,0,330,499,2,4,1,198,466,8,10,1,297,371,23,4,1,301,501,2,4,1,120,484,8,10,1,261,389,23,4,0,292,502,2,4,1,134,484,8,10,1,289,371,24,4,1,338,501,2,4,1,983,987,36,2,0,305,427,16,5,0,227,462,5,8,1,255,457,5,8,1,261,371,24,5,0,203,358,34,2,1,325,434,16,5,0,267,457,5,8,1,279,463,5,8,1,261,380,23,5,0,813,666,255,14,1,420,219,160,66,0,0,0,0,0,0,421,842,272,32,0,244,165,67,28,0,846,617,304,4,1,58,657,305,4,0,58,23,137,26,1,305,284,30,53,1,409,461,171,30,0,891,981,7,33,0,594,364,203,4,0,803,342,204,4,1,162,358,21,37,1,120,359,32,2,0,718,858,87,7,0,546,339,44,2,0,754,901,48,2,0,296,325,42,5,1,253,431,9,15,1,747,880,59,6,0,351,165,39,12,1,501,529,39,12,0,305,318,6,52,1,357,421,18,2,1,220,471,8,4,0,152,461,13,2,0,895,309,6,3,1],"vents":[238,197,63,5,0,594,148,81,3,1,234,270,59,2,0,234,276,59,2,0,320,472,4,11,1,296,450,3,6,0,335,473,4,11,0,287,484,3,6,0,343,476,4,11,1,294,489,3,6,1,358,476,4,11,0,304,494,3,6,1,343,484,4,11,1,249,482,3,6,1],"room":[120,23,241,138,0,120,633,250,17,0,594,575,197,52,0,409,388,195,24,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1012,677,295,10,1,727,61,117,32,1,608,402,154,10,0,501,495,30,48,1,876,842,79,18,1,594,561,11,5,0,1002,796,96,3,1,763,162,97,3,1,632,148,79,18,1,152,467,11,5,0,592,461,96,3,1,585,461,97,3,1,654,148,79,18,1,320,463,11,5,0,599,461,96,3,1,706,915,97,3,0,667,663,157,17,1,709,416,4,53,1,236,871,173,3,0,58,871,174,3,0,609,631,174,19,0,721,61,83,2,1,409,568,141,19,0,862,598,66,2,1,305,390,22,22,0,253,397,22,22,0,279,399,22,22,0,331,399,22,22,0,589,61,128,3,0,220,282,44,25,0,667,824,25,10,0,360,820,277,18,0,541,663,123,17,1,895,23,282,3,1,447,795,125,18,0,152,448,13,9,0,0,0,0,0,0,322,443,15,8,0,891,1018,3,7,1,229,436,15,9,0,160,495,3,7,1,208,440,15,9,0,144,500,3,7,1,303,448,15,8,0,132,505,3,7,1,185,445,15,9,0,120,506,3,7,1,272,431,15,9,0,294,473,3,7,1,351,445,11,15,0,120,384,24,29,1,727,281,57,16,1,269,480,6,4,0,975,796,73,3,1,761,263,75,3,1,261,329,38,30,1,351,425,16,2,1,218,311,42,3,0,171,303,43,3,0,120,412,24,29,1,305,264,57,16,0,279,480,6,4,1,642,68,73,3,0,562,782,75,3,0,171,324,38,30,0,345,434,16,2,1,171,317,42,3,0,171,310,43,3,0,409,348,180,30,0,171,165,23,69,1,879,23,430,4,1,447,663,90,128,0,431,663,146,12,1,238,214,10,62,1,862,732,56,2,1,209,418,19,12,0,0,0,0,0,0,0,0,0,0,0,862,792,56,2,1,185,429,19,12,0,0,0,0,0,0,0,0,0,0,0,327,214,36,4,0,251,466,8,4,0,263,466,8,4,0,275,472,8,4,0,181,478,9,8,0,238,228,60,30,0],"stubs":[791,539,6,8,1,120,496,6,8,1,334,489,6,5,1,343,492,6,5,0,239,474,6,5,0],"lowerSteps":[297,262,59,4,1,831,890,7,24,0,336,328,7,24,0,304,485,6,5,0,314,489,6,5,0,297,262,59,4,1,831,890,7,24,0,336,328,7,24,0,304,485,6,5,0,314,489,6,5,0]}
