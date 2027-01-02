// Small things, as the few numbers that describe them. A mug is an outline spun round; a handle is a line with a thickness; a book is two
// boards, a rounded back and a block of pages. grow() turns those numbers into a surface that is never further from the real shape than it is
// told: a tenth of a millimetre on a computer, a quarter on a phone. So a thing has as many faces as it needs, and none to spare.
//
// Light is traced at a few crossings on each surface (tools/house-on-the-water/near), and read smoothly in between. The light tracer and the
// browser both read this file, so the light always belongs to the shape it lies on. Nothing here needs three.js or knows about the house.
//
// form: {op, at:[12 numbers: three rows of a turn and a place], skin, tone, ...what the op needs}. Metres, z up.

const {sin,cos,abs,min,max,PI,hypot,round,ceil,floor,acos}=Math
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=hypot(...a)||1;return a.map(x=>x/l)},lerp=(a,b,t)=>a+(b-a)*t
const mixed=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t)),hold=(x,a,b)=>min(b,max(a,x)),ease=t=>t*t*(3-2*t),steps=(n,a=0,b=n)=>Array.from({length:n+1},(_,i)=>lerp(a,b,i/n))

// A smooth line through every point (each piece takes as long as it is, so a short lip beside a long side stays a lip), still sharp where it turns a real corner, and even there with a small round on it, because nothing that
// has been made by hand or by machine has an edge with no width.
// spun: an outline for the wheel, where a belly or a shoulder is a curve however fast it turns, and only a foot, a rim or a flat top has a corner.
function line(P,{corner=62,soft=.0012,each=12,closed=false,spun=false}={}){
 P=P.filter((p,i)=>!i||hypot(...p.map((x,k)=>x-P[i-1][k]))>1e-7);const n=P.length,D=[],T=[]
 const way=i=>{const a=P[i],b=P[i+1],l=hypot(...b.map((x,k)=>x-a[k]))||1;return b.map((x,k)=>(x-a[k])/l)},long=i=>hypot(...P[i+1].map((x,k)=>x-P[i][k]))
 const sharp=P.map((_,i)=>{if(closed)return false;if(i===0||i===n-1)return true;const a=way(i-1),b=way(i);const t=acos(hold(a.reduce((s,x,k)=>s+x*b[k],0),-1,1))*180/PI;return t>corner&&(!spun||t>150||min(abs(a[1]),abs(b[1]))<.3)})
 const get=i=>closed?P[((i%(n-1))+n-1)%(n-1)]:P[i],cut=i=>i>0&&i<n-1&&sharp[i]?min(soft,long(i-1)*.4,long(i)*.4):0
 for(let i=0;i<n-1;i++){
  const a=P[i],b=P[i+1],before=closed||!sharp[i]?get(i-1):a.map((x,k)=>2*x-b[k]),after=closed||!sharp[i+1]?get(i+2):b.map((x,k)=>2*x-a[k]),l=long(i),s0=cut(i)/l,s1=1-cut(i+1)/l,m=sharp[i]&&sharp[i+1]?1:each
  const gap=(p,q)=>Math.sqrt(hypot(...p.map((x,k)=>x-q[k])))||1e-4,d0=gap(a,before),d1=gap(a,b),d2=gap(after,b),ma=a.map((_,k)=>((a[k]-before[k])/d0-(b[k]-before[k])/(d0+d1)+(b[k]-a[k])/d1)*d1),mb=a.map((_,k)=>((b[k]-a[k])/d1-(after[k]-a[k])/(d1+d2)+(after[k]-b[k])/d2)*d1)
  for(let j=0;j<=m;j++){if(j===m&&!cut(i+1)&&i<n-2)continue;const t=lerp(s0,s1,j/m),t2=t*t,t3=t2*t;D.push(a.map((_,k)=>(2*t3-3*t2+1)*a[k]+(t3-2*t2+t)*ma[k]+(3*t2-2*t3)*b[k]+(t3-t2)*mb[k]));T.push(i+t)}
  if(cut(i+1)){const p=D.at(-1),c=P[i+2],r=cut(i+1)/long(i+1),e=b.map((x,k)=>lerp(x,c[k],r));for(const t of[.17,.33,.5,.67,.83]){D.push(p.map((x,k)=>(1-t)*(1-t)*x+2*t*(1-t)*b[k]+t*t*e[k]));T.push(i+1)}}
 }
 const L=[0];for(let i=1;i<D.length;i++)L.push(L[i-1]+hypot(...D[i].map((x,k)=>x-D[i-1][k])))
 return {D,L,T,run:L.at(-1)}
}
// Where a line has to have a point, so that straight pieces between them never leave it by more than `off`.
function marks({D,L},off,far=1){
 const m=[0];let a=0
 for(let i=2;i<D.length;i++){
  const p=D[a],q=D[i],l=hypot(...q.map((x,k)=>x-p[k]))||1,u=q.map((x,k)=>(x-p[k])/l);let worst=0
  for(let j=a+1;j<i;j++){const e=D[j].map((x,k)=>x-p[k]),s=e.reduce((t,x,k)=>t+x*u[k],0);worst=max(worst,hypot(...e.map((x,k)=>x-u[k]*s)))}
  if(worst>off||L[i]-L[a]>far){m.push(L[i-1]);a=i-1}
 }
 m.push(L.at(-1));return m
}
const on=({D,L,T},s)=>{let a=0,b=L.length-1;while(b-a>1){const c=(a+b)>>1;L[c]<=s?a=c:b=c}const t=hold((s-L[a])/((L[b]-L[a])||1),0,1);return {p:mixed(D[a],D[b],t),t:lerp(T[a],T[b],t),a,b,k:t}}
const along=(m,x)=>{const i=hold(floor(x),0,m.length-2);return lerp(m[i],m[i+1],x-i)},back=(m,s)=>{let i=0;while(i<m.length-2&&s>m[i+1])i++;return i+hold((s-m[i])/((m[i+1]-m[i])||1),0,1)}
// How many sides something round needs, for its flat sides never to cut more than `off` into it.
const sides=(r,off,least=6)=>max(least,2*ceil(PI/acos(1-min(.5,off/max(r,1e-5)))/2))

// Every op gives patches: {nu, nv: how many steps between crossings of light, each way; row(u) -> (v) -> point; us(off), vs(off): where to put
// points so that it looks right; tone(u,v); map(u,v): two numbers the finish can use; skin; round: v runs all the way round; out: false turns it inside out}.
const OPS={
 // An outline [out from the middle, up] spun round. tones: one for every point of it. wob: how far from round it is.
 lathe({prof,tones,tone,soft,wob=0}){
  const l=line(prof,{soft,spun:true}),R=max(...prof.map(p=>p[0])),m=marks(l,max(.003,R*.08),max(.022,R*.42)),nv=R<.012?4:R<.05?8:R<.09?12:16
  const area=prof.reduce((s,a,i)=>{const b=prof[(i+1)%prof.length];return s+a[0]*b[1]-b[0]*a[1]},0)
  const shade=t=>{if(!tones)return tone;const i=min(floor(t),tones.length-2),f=t-i;return mixed(tones[i],tones[i+1],tones[i].some((x,k)=>abs(x-tones[i+1][k])>.03)?ease(hold((f-.5)*5+.5,0,1)):f)}
  return [{nu:m.length-1,nv,round:true,out:area<0,row(u){const [r,z]=on(l,along(m,u)).p;return v=>{const a=v/nv*2*PI,q=max(0,r)*(1+wob*sin(a*3+z*40));return [q*cos(a),q*sin(a),z]}},us:off=>marks(l,off,tones?.008:1).map(s=>back(m,s)),vs:off=>{const n=sides(R,off,8);return steps(n,0,nv)},tone:u=>shade(on(l,along(m,u)).t),map:(u,v)=>[along(m,u),v/nv*2*PI*R]}]
 },
 // A line with a thickness, its ends rounded over. flat: how much thinner it is one way than the other.
 tube({path,r,tone,closed=false,ends=true,flat=1}){
  const l=line(path,{corner:70,closed,soft:.004}),R=Array.isArray(r)?r:[r,r],big=max(...R),m=marks(l,max(.012,big*2),.16),run=l.run,thick=s=>along(R,hold(s/run,0,1)*(R.length-1)),nv=big<.0045?3:big<.016?4:8
  // Carry a frame along it without letting it twist.
  const F=[],N=l.D.length,way=i=>unit(sub(closed&&i===N-1?l.D[1]:l.D[min(N-1,i+1)],closed&&i===0?l.D[N-2]:l.D[max(0,i-1)]));let w=null
  for(let i=0;i<N;i++){const t=way(i);let a=w?sub(w,t.map(x=>x*dot(w,t))):cross(t,abs(t[2])<.95?[0,0,1]:[1,0,0]);a=unit(a);w=a;F.push([a,cross(t,a),t])}
  if(closed){const a=F[0][0],b=F[N-1],an=Math.atan2(dot(a,b[1]),dot(a,b[0]));for(let i=0;i<N;i++){const k=an*l.L[i]/run,[x,y,t]=F[i];F[i]=[add(x.map(q=>q*cos(k)),y,sin(k)),add(y.map(q=>q*cos(k)),x,-sin(k)),t]}}
  const cap=ends&&!closed?1:0,n=m.length-1+2*cap
  return [{nu:n,nv,round:true,out:false,row(u){
   let s,k=1,push=0;if(cap&&u<1){const q=(1-u)*PI/2;s=0;k=cos(q);push=-sin(q)}else if(cap&&u>n-1){const q=(u-n+1)*PI/2;s=run;k=cos(q);push=sin(q)}else s=along(m,u-cap)
   const {p,a:i,b:j,k:t}=on(l,s),[a,b,d]=F[i].map((x,e)=>unit(mixed(x,F[j][e],t))),q=thick(s),c=add(p,d,push*q);k=max(k,.02)
   return v=>{const w=v/nv*2*PI;return add(add(c,a,q*k*cos(w)),b,q*k*sin(w)*flat)}
  },us:off=>{const q=marks(l,off*1.5,R.length>2?run/(R.length-1):1).map(s=>back(m,s)+cap),e=cap?[.35,.7]:[];return [...(cap?[0,...e]:[]),...q,...e.map(x=>n-x).reverse(),...(cap?[n]:[])]},vs:off=>steps(sides(big,off,big<.003?5:8),0,nv),tone:()=>tone,map:(u,v)=>[along(m,hold(u-cap,0,m.length-1)),v/nv*2*PI*big]}]
 },
 // A block with its edges rounded over. size: whole widths. r: the round.
 block({size,r=.001,tone}){
  const h=size.map(x=>x/2);r=min(max(r,.0007),...h.map(x=>x*.9));const out=[]
  for(let d=0;d<3;d++)for(const g of[-1,1]){
   const a=(d+1)%3,b=(d+2)%3,nu=max(1,round(size[a]/.16)),nv=max(1,round(size[b]/.16)),at=(x,n,k)=>lerp(-h[k],h[k],x/n),where=(n,k)=>()=>[0,.3,1].map(e=>e*r/size[k]*n).concat([1,.3,0].map(e=>n-e*r/size[k]*n)).concat(steps(n).slice(1,-1)).sort((x,y)=>x-y)
   out.push({nu,nv,out:g>0,row:u=>v=>{const q=[0,0,0];q[a]=at(u,nu,a);q[b]=at(v,nv,b);q[d]=g*h[d];const c=q.map((x,i)=>hold(x,r-h[i],h[i]-r)),e=sub(q,c),l=hypot(...e)||1;return add(c,e,r/l)},us:where(nu,a),vs:where(nv,b),tone:()=>tone,map:(u,v)=>[at(u,nu,a)+h[a],at(v,nv,b)+h[b]]})
  }return out
 },
 // A book, standing on its foot with its back towards -y. size: how thick, how deep, how tall. hard: boards and a groove beside them; otherwise
 // a soft cover. open: whether its foot and its front can be seen too.
 book({size:[w,d,h],tone,page=[.60,.54,.44],hard=true,open=true,lit=1}){
  const t=hard?min(.0026,w*.16):.0005,lip=hard?.003:.0004,bow=min(hard?.0065:.0022,w*.24),groove=hard?min(.0011,t*.5):0,x=w/2,S=[]
  // Round the outside, seen from above: one board, the groove, the back, the groove, the other board.
  const side=g=>[[g*x,d],[g*x,bow+.016],[g*(x-groove*.25),bow+.0105],[g*(x-groove),bow+.0075],[g*(x-groove*.35),bow+.0040]].filter(([,y])=>y<=d)
  S.push(...side(-1));for(const a of[-.90,-.55,0,.55,.90])S.push([a*(x-groove*.3),bow*abs(a)**2.5]);S.push(...side(1).reverse())
  const l=line(S,{corner:80,soft:.0005,each:5}),run=l.run,mid=run/2,turn=d+w*.1,few=[0,(mid-w/2-.012)*.55,mid-w/2-.006,mid,mid+w/2+.006,run-(mid-w/2-.012)*.55,run],m=few.slice(0,-1).flatMap((a,i)=>steps(lit,a,few[i+1]).slice(0,-1)).concat(run),nz=3*lit,e=min(.0008,t*.45)
  // k: how far in from the outside, as it goes over the end of the boards
  const rim=s=>{const a=on(l,max(0,s-.0008)).p,b=on(l,min(run,s+.0008)).p,q=unit([b[0]-a[0],b[1]-a[1],0]),{p}=on(l,s);return k=>[p[0]-q[1]*k,p[1]+q[0]*k]},over=z=>{const a=min(z,h-z);return a>=e?0:e-Math.sqrt(max(0,e*e-(e-a)**2))}
  const S_=off=>marks(l,max(off,.00012)).map(s=>back(m,s)),rise=off=>[0,e*.3,e,...steps(nz,0,h).slice(1,-1),h-e,h-e*.3,h].map(z=>z/h*nz),out=[]
  out.push({nu:6*lit,nv:nz,out:true,row(u){const r=rim(along(m,u));return v=>{const z=v/nz*h,[a,b]=r(over(z));return [a,b,z]}},us:off=>lit>1?[...new Set([...S_(off),...steps(6*lit)])].sort((a,b)=>a-b):S_(off),vs:rise,tone:()=>tone,map:(u,v)=>[along(m,u)-mid,v/nz*h]})
  const dark=tone.map(c=>c*.94),none=()=>[9,0]
  // The ends of the boards and of the back, as thick as the card they are made of.
  const m2=[0,mid,run];for(const[z,g]of open?[[h,1],[0,-1]]:[[h,1]])out.push({nu:2,nv:1,out:g>0,row(u){const r=rim(along(m2,u));return v=>{const[a,b]=r(lerp(e,t,v));return [a,b,z]}},us:off=>marks(l,max(off,.00012)).map(s=>back(m2,s)),vs:()=>[0,1],tone:()=>dark,map:none})
  if(open)for(const g of[-1,1])out.push({nu:1,nv:1,out:g>0,row:u=>v=>[g*(x-t*u),d,v*h],us:()=>[0,1],vs:()=>[0,1],tone:()=>dark,map:none})
  // Inside the boards, where they stand proud of the pages.
  if(hard)for(const g of[-1,1])for(const[z0,z1]of open?[[h-lip,h],[0,lip]]:[[h-lip,h]])out.push({nu:1,nv:1,out:g<0,row:u=>v=>[g*(x-t),lerp(bow+.004,d,u),lerp(z0,z1,v)],us:()=>[0,1],vs:()=>[0,1],tone:()=>page,map:none})
  if(hard&&open)for(const g of[-1,1])out.push({nu:1,nv:1,out:g<0,row:u=>v=>[g*(x-t),lerp(d-lip-.004,d,u),v*h],us:()=>[0,1],vs:()=>[0,1],tone:()=>page,map:none})
  // The pages: a block that is hollow down the front, as round as the back is.
  const px=x-t-.0002,hollow=hard?bow*.45:0,front=a=>d-lip-hollow*(1-a*a),arc=()=>steps(4,0,2)
  for(const[z,g]of open?[[h-lip,1],[lip,-1]]:[[h-lip,1]])out.push({skin:'pages',nu:2,nv:2,out:g>0,row:u=>v=>{const a=u-1,y0=bow*abs(a)**2.5+t*.9;return [a*px,lerp(y0,front(a),v/2),z]},us:arc,vs:()=>[0,1,2],tone:()=>page,map:(u,v)=>[(u-1)*px,v/2*d]})
  if(open)out.push({skin:'pages',nu:2,nv:2,out:false,row:u=>v=>[(u-1)*px,front(u-1),lerp(lip,h-lip,v/2)],us:arc,vs:()=>[0,1,2],tone:()=>page,map:(u,v)=>[(u-1)*px,v/2*h]})
  return out
 },
 // A heart-shaped leaf, folded a little along its middle, its tip drawn down, with a slow wave along its edge. Both sides. long: from stalk to tip.
 heart({long:L,tone,under=[1.12,1.15,1.2],fold=.3,curl=.12,wave=.02,seed=0}){
  const A=[0,10,26,48,76,104,128,148,166,180],B=[1,.865,.715,.600,.545,.490,.415,.325,.19,.05],p=k=>k<0?B[1]:B[hold(k,0,9)]
  const far=a=>{a=abs(a)*180;let i=0;while(i<8&&a>A[i+1])i++;const t=(a-A[i])/(A[i+1]-A[i]),q=i?p(i-1):2*p(0)-p(1);return .5*(2*p(i)+(p(i+1)-q)*t+(2*q-5*p(i)+4*p(i+1)-p(i+2))*t*t+(3*p(i)-q-3*p(i+1)+p(i+2))*t*t*t)}
  const row=u=>v=>{const q=u/2,a=v/4-1,r=far(a)*q,x=r*sin(a*PI),y=r*cos(a*PI),b=abs(x);return [x*L,y*L,(b*Math.tan(fold)*(1-b*.55)-curl*max(0,y-.15)**2*1.5-.10*max(0,-y)*b*4+wave*q*q*sin(a*17+seed*6.3)*(.4+b*1.6)+.018*sin(y*9+seed*3)*b)*L]}
  // More of them near the tip, which is where the outline turns most.
  const vs=off=>{const n=max(7,min(10,ceil(Math.sqrt(L/off)*.46))),h=steps(n,0,1).map(t=>t**1.35);return [...h.slice(1).reverse().map(t=>4-4*t),...h.map(t=>4+4*t)]}
  return [1,-1].map(g=>({nu:2,nv:8,out:g<0,row(u){const r=row(u);return v=>{const p=r(v);p[2]+=g*.00022;return p}},us:off=>off<.0002?[0,.5,1,1.5,2]:[0,.8,1.5,2],vs,tone(u,v){const q=row(u)(v),k=lerp(1.1,.93,hold(hypot(q[0],q[1])/L,0,1));return tone.map((c,i)=>c*k*(g<0?under[i]:1))},map(u,v){const q=row(u)(v);return [q[0]/L+.5,q[1]/L+.25]},side:g}))
 },
 // A magazine lying open: two soft blocks of pages that dip where they are stapled, one corner not quite flat.
 pages({w,h,tone,rise=.0125}){
  const z=u=>.0024+rise*sin(PI*max(0,u)**.62)*(1-.35*u)+.0015*(1-u),lift=(u,b)=>.0032*hold((u-.72)/.28,0,1)**2*hold((b+.1)/.6,0,1),U=u=>(u/5)**1.3,out=[],us=()=>steps(20,0,5),vs=()=>steps(8,0,3)
  for(const g of[-1,1]){
   out.push({skin:g<0?'photo':'story',nu:5,nv:3,out:g>0,row(u){const a=U(u),s=z(a);return v=>{const b=v/3-.5;return [g*a*w,b*h,s+lift(a,b*g)]}},us,vs,tone:()=>tone,map:(u,v)=>[U(u),v/3]})
   out.push({skin:'pages',nu:1,nv:3,out:g<0,row:u=>v=>[g*w*(1-.0016*(1-u)),(v/3-.5)*h,lerp(0,z(1)+lift(1,(v/3-.5)*g),u)],us:()=>[0,1],vs,tone:()=>tone,map:(u,v)=>[u*.004,v/3*h]})
   for(const e of[-1,1])out.push({skin:'pages',nu:5,nv:1,out:(e>0)!==(g>0),row(u){const a=U(u),s=z(a)+lift(a,e*g*.5);return v=>[g*a*w,e*h/2,s*v]},us,vs:()=>[0,1],tone:()=>tone,map:(u,v)=>[v*.004,U(u)*w]})
  }return out
 }
}

// Every patch of a form as lists of points: P where, N which way it faces, C its colour, U its two numbers, I its triangles. Without `off` it is
// only the crossings that light is kept at.
export function grow(form,off){
 const M=form.at||[1,0,0,0,0,1,0,0,0,0,1,0],parts=[],e=.012
 for(const q of OPS[form.op](form)){
  const A=off?q.us(off):steps(q.nu),B=off?q.vs(off):steps(q.nv),a=A.length-1,b=B.length-1,W=b+1,n=(a+1)*W,P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3),U=new Float32Array(n*2),I=[],g=q.out===false?-1:1,v_=q.round?v=>((v%q.nv)+q.nv)%q.nv:v=>hold(v,0,q.nv)
  for(let i=0;i<=a;i++){
   const u=A[i],u0=max(0,u-e),u1=min(q.nu,u+e),here=q.row(u),less=u0<u?q.row(u0):here,more=u1>u?q.row(u1):here
   // Where the surface closes up in a point, it faces the way it does just beside it, all the way round.
   const shut=hypot(...sub(here(0),here(q.nv/2)))<1e-6&&hypot(...sub(here(q.nv*.2),here(q.nv*.7)))<1e-6,beside=shut?q.row(u<q.nu/2?u+e*2:u-e*2):here;let top=null
   if(shut){top=[0,0,0];for(let j=0;j<8;j++){const v=j/8*q.nv,d=cross(sub(beside(v),here(v)),sub(beside(v_(v+e)),beside(v)));top=add(top,d,u<q.nu/2?1:-1)}top=unit(top).map(x=>x*g)}
   for(let j=0;j<=b;j++){
    const v=B[j],o=i*W+j,p=here(v_(v)),m=top||unit(cross(sub(more(v_(v)),less(v_(v))),sub(here(v_(v+e)),here(v_(v-e))))).map(x=>x*g)
    for(let r=0;r<3;r++){P[o*3+r]=M[r*4]*p[0]+M[r*4+1]*p[1]+M[r*4+2]*p[2]+M[r*4+3];N[o*3+r]=M[r*4]*m[0]+M[r*4+1]*m[1]+M[r*4+2]*m[2]}
    C.set(q.tone(u,v),o*3);U.set(q.map(u,v),o*2)
   }
  }
  const far=(s,t)=>abs(P[s*3]-P[t*3])+abs(P[s*3+1]-P[t*3+1])+abs(P[s*3+2]-P[t*3+2])>1e-7,f=(s,t,r)=>{if(far(s,t)&&far(t,r)&&far(r,s))I.push(...g>0?[s,t,r]:[s,r,t])}
  for(let i=0;i<a;i++)for(let j=0;j<b;j++){const x=i*W+j,y=x+W;f(x,y,y+1);f(x,y+1,x+1)}
  parts.push({skin:q.skin||form.skin,P,N,C,U,I,A,B,nu:q.nu,nv:q.nv,round:!!q.round})
 }
 return parts
}
// The light at every point of a part, read smoothly from the crossings. L holds `wide` numbers for each crossing, and this part's start at `from`.
export function spread({A,B,nu,nv},L,from,wide){
 const W=nv+1,out=new Float32Array(A.length*B.length*wide),w=t=>(t+ease(t))/2;let o=0
 for(const u of A){const i=min(floor(u),nu-1),s=w(u-i);for(const v of B){const j=min(floor(v),nv-1),t=w(v-j),a=(from+i*W+j)*wide,b=a+W*wide;for(let c=0;c<wide;c++)out[o++]=lerp(lerp(L[a+c],L[a+wide+c],t),lerp(L[b+c],L[b+wide+c],t),s)}}
 return out
}
