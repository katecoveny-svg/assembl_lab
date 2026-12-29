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
 teak:{kind:'teak',col:[.40,.245,.135],r:.55,m:0},cloth:{kind:'cloth',col:[.60,.555,.485],r:.95,m:0},welt:{kind:'cloth',col:[.235,.200,.175],r:.95,m:0},rose:{kind:'cloth',col:[.46,.225,.215],r:.98,m:0},hide:{kind:'cloth',col:[.34,.17,.095],r:.55,m:0},
 glass:{kind:'glass',col:[.05,.055,.06],r:.01,m:0},led:{kind:'solid',col:[1,.62,.32],r:.5,m:0,glow:5},lamp:{kind:'solid',col:[1,.74,.50],r:.5,m:0,glow:9},screen:{kind:'solid',col:[.10,.28,.36],r:.1,m:0,glow:.9}}

// ---- the yard: every piece is a sheet of points, with the way each faces, how the grain of its material runs, and its own place in the picture of light
function yard(fine){
 const sheets=[];let frame=null
 // Pieces can be made where it is easy and then stood where they belong.
 const stand=(o,x,y,z,act)=>{const was=frame;frame={o,x,y,z};try{act()}finally{frame=was}}
 const tilted=(o,turn,lean,act)=>{const c=cos(turn),s=sin(turn),a=cos(lean),b=sin(lean);stand(o,[c*a,b,-s*a],[-c*b,a,s*b],[s,0,c],act)}
 function put(look,P,N,G,U,I,w,h,o){
  if(frame){const{o:q,x,y,z}=frame;for(let i=0;i<P.length;i+=3){const a=P[i],b=P[i+1],c=P[i+2],d=N[i],e=N[i+1],f=N[i+2];for(let k=0;k<3;k++){P[i+k]=q[k]+x[k]*a+y[k]*b+z[k]*c;N[i+k]=x[k]*d+y[k]*e+z[k]*f}}}
  const twin=o.twin!==false;if(twin)for(let i=0;i<P.length;i+=3)if(abs(P[i+2])<1e-4){P[i+2]=0;const l=hypot(N[i],N[i+1])||1;N[i]/=l;N[i+1]/=l;N[i+2]=0}
  sheets.push({look:typeof look==='string'?LOOK[look]:look,P,N,G,U,I,w,h,d:o.d||1,twin,thin:o.thin||0,tag:o.tag||''})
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
  put(look,P,N,G,U,I,u[nu-1],v[nv-1],o)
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
 function block(look,line,y0,y1,{r=.012,foot=0,top=look,bottom=null,open=false,slope=null,shift=null,skirt=0,...o}={}){
  const n=fine>.7?4:2,up=[],S=slope||(()=>0),M=shift||((x,y,z)=>[x,y,z]);if(foot)for(let i=0;i<=n;i++){const a=i/n*PI/2;up.push([foot-foot*sin(a),y0+foot-foot*cos(a)])}else up.push([skirt,y0])
  if(skirt)up.push([0,y0+skirt]);if(r)for(let i=0;i<=n;i++){const a=i/n*PI/2;up.push([r-r*cos(a),y1-r+r*sin(a)])}else up.push([0,y1])
  grid(look,line.length,up.length,(i,j)=>{const p=line[i],[d,y]=up[j],x=p[0]-p[2]*d,z=p[1]-p[3]*d;return M(x,y+S(x,z),z)},{...o,wrap:false,...faced(line,open)})
  if(top){const l=shut(inset(line,r),open),q=l.map(([x,z])=>M(x,y1+S(x,z),z));cap(top,q.map(p=>[p[0],p[2]]),shift?(x,z)=>{let b=0,e=1e9;q.forEach((p,i)=>{const d=hypot(p[0]-x,p[2]-z);if(d<e){e=d;b=i}});return q[b][1]}:(x,z)=>y1+S(x,z),o)}
  if(bottom){const l=shut(inset(line,foot||skirt),open);cap(bottom,l,(x,z)=>y0+S(x,z),{...o,under:true})}
 }
 // Which way round a sheet has to be wound so that it faces out of its outline.
 const faced=line=>{const m=line.length>>1,a=line[m-1],b=line[m];let k=m;while(k<line.length-1&&hypot(line[k][0]-line[k-1][0],line[k][1]-line[k-1][1])<1e-6)k++;const p=line[k-1],q=line[k],t=[q[0]-p[0],q[1]-p[1]],n=[p[2]+q[2],p[3]+q[3]];return{flip:-t[1]*n[0]+t[0]*n[1]<0}}
 // Foam under a tight cover: straight sides, a welted edge, and a top that rises a little from every seam.
 function cushion(look,line,y0,h,{r=.028,crown=.016,open=false,welt='welt',slope=null,low=true,...o}={}){
  const S=slope||(()=>0),n=fine>.7?4:2,up=[],b=min(.012,r*.5);for(let i=0;i<=1;i++)up.push([b*(1-i),y0+b*i]);for(let i=0;i<=n;i++){const a=i/n*PI/2;up.push([r-r*cos(a),y0+h-r+r*sin(a)])}
  const half=min(...[0,1].map(k=>(max(...line.map(p=>p[k]))-min(...line.map(p=>p[k])))*(open&&k?1:.5))),far=min(half*.86,.30);for(const d of fine>.7?[.05,.09,.15,.22,.30]:[.09,.2])if(d<far)up.push([d,y0+h+crown*(1-pow(1-(d-r)/(far-r),2.2))]);up.push([far,y0+h+crown])
  // Round the corners the inside of the cover would fold over itself, so it is drawn in towards the middle instead.
  const cx=(max(...line.map(p=>p[0]))+min(...line.map(p=>p[0])))/2,cz=open?0:(max(...line.map(p=>p[1]))+min(...line.map(p=>p[1])))/2,hx=(max(...line.map(p=>p[0]))-min(...line.map(p=>p[0])))/2,hz=open?max(...line.map(p=>p[1])):(max(...line.map(p=>p[1]))-min(...line.map(p=>p[1])))/2
  const at=(p,d)=>d<=r?[p[0]-p[2]*d,p[1]-p[3]*d]:[cx+(p[0]-p[2]*r-cx)*(hx-d)/(hx-r),cz+(p[1]-p[3]*r-cz)*(hz-d)/(hz-r)]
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
 return {sheets,fine,grid,cap,outline,inset,shut,block,cushion,carry,along,rod,wire,bent,turned,stand,tilted,arc}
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
 const W=span(fine>.7?14:8,u=>-11.28+1.08*u);grid('paint',W.length,6,(i,j)=>skin(W[i],lerp(.46,topline(W[i]),j/5)),{d:1.2,normal:(i,j)=>facing(W[i],lerp(.46,topline(W[i]),j/5))})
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
