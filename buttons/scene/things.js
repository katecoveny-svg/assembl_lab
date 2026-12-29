// The nine things on the board. Each is one shape built from code, its own material and its own way of moving, and each is drawn into the two
// overhead pictures the light is worked out from, so whatever one does the others feel it. Lengths are in cells; a cell is about 90 mm.
import * as T from 'three/webgpu'
import {Fn,Loop,Discard,vec2,vec3,vec4,float,uniform,uniformArray,attribute,varying,texture,max,min,mix,smoothstep,dot,normalize,length,abs,pow,exp,sin,cos,atan,clamp,fract,floor,select,reflect,refract,cross,sign,step,int,positionGeometry,normalGeometry,cameraPosition,instanceIndex,dFdx,dFdy} from 'three/tsl'
import {U,TAU,C,at,RED,GREEN,GROOVE,board,rbox,capsule,ring,loft,turned,made,join,bend,swell,unrolled,lerp,sat,smooth,Spring} from './kit.js'
export const eye=P=>cameraPosition.sub(P).normalize()
/** What lies under the film, and under the flower. */
export const FILM=vec3(.30,.105,.165),BED=vec3(.46,.20,.235)
/** The card under the film: fine lines, so that you can see each bubble bend them. World x and z. */
export const card=p=>{const u=p.x.sub(at.wrap.x).add(p.y.sub(at.wrap.y)).mul(15.5),k=abs(fract(u).sub(.5)),w=max(length(vec2(dFdx(u),dFdy(u))),.02);return mix(FILM,vec3(.80,.62,.60),smoothstep(w,w.negate(),k.sub(.10)))}
const spin=(v,a)=>{const c=cos(a),s=sin(a);return vec2(v.x.mul(c).sub(v.y.mul(s)),v.x.mul(s).add(v.y.mul(c)))}
/** The ring going out over the board lifts whatever it passes under. */
const lifted=name=>{const w=U.wave,d=length(at[name].sub(w.xy)).sub(w.z);return w.w.mul(d.mul(d).mul(-20).exp())}

/** Shape `g`, moved by `move(p)` in its own cell, drawn three times: for the eye, as a height, and as the light leaving it. */
function thing(L,scene,g,{name,move=p=>p,paint,colour,glow=null,clear=null,seen=true,above=true,more={},count=1,bent=true}){
 const o=at[name],up=lifted(name),here=p=>{const q=move(p).toVar();return vec3(q.x.add(o.x),q.y.add(up),q.z.add(o.y))}
 const world=Fn(()=>here(positionGeometry))(),P=varying(world),q=varying(positionGeometry)
 const N=normalize(varying(bent?Fn(()=>{const n=normalGeometry.normalize().toVar(),t=normalize(cross(select(abs(n.y).greaterThan(.9),vec3(1,0,0),vec3(0,1,0)),n)).toVar(),b=cross(n,t).toVar(),e=.003,a=move(positionGeometry).toVar(),u=move(positionGeometry.add(t.mul(e))).sub(a),v=move(positionGeometry.add(b.mul(e))).sub(a);return normalize(cross(u,v))})():normalGeometry))
 const add=(to,colorNode,map=false)=>{const m=new T.MeshBasicNodeMaterial(more);m.positionNode=world;/* (the pictures from above hold heights below nought, which a colour may not) */if(map)m.fragmentNode=colorNode;else m.colorNode=colorNode;m.fog=false;m.toneMapped=false;const k=count>1?new T.InstancedMesh(g,m,count):new T.Mesh(g,m);k.frustumCulled=false;to.add(k);return k}
 const mesh=seen?add(scene,paint({P,N,V:eye(P),q})):null
 if(above){add(L.tops,vec4(P.y,clear?clear({P,q}):P.y,0,1),true);add(L.shades,Fn(()=>vec4(L.thrown(P,N,colour({P,N,q}),glow?glow({P,q}):null),P.y))(),true)}
 return mesh
}

// ---- 1. the jelly: a set jelly the colour of pōhutukawa, the size of four ----
function jelly(L,scene,low){
 const poke=uniform(new T.Vector4(0,0,0,.36)),pose=uniform(new T.Vector4(0,0,0,0)),ringing=uniform(new T.Vector4(0,0,0,9)),H0=.53
 const n_=low?84:176,foot=swell(.765,n_),rows=[[swell(.70,n_),0],[swell(.735,n_),.018],[swell(.757,n_),.045],[foot,.085]],M_=low?30:72;for(let i=1;i<M_;i++){const f=Math.cos(i/M_*Math.PI/2),y=.085+(H0-.085)*Math.pow(1-f**2.35,.52);rows.push([foot.map(([x,z])=>[x*f,z*f]),y])}
 const g=loft(rows,{dish:()=>0,caps:2})
 const move=p=>{
  const h=clamp(p.y.div(H0),0,1).toVar(),w=h.mul(h).mul(float(3).sub(h.mul(2))).mul(.55).add(h.mul(.45)).toVar(),d=p.xz.sub(poke.xy).toVar(),r2=dot(d,d).toVar(),dent=poke.z.mul(exp(r2.negate().div(poke.w.mul(poke.w)))).toVar(),r=r2.add(.0009).sqrt().toVar()
  const ripple=sin(r.mul(17).sub(ringing.w.mul(27))).mul(exp(r.mul(-1.5).sub(ringing.w.mul(4.2)))).mul(ringing.z).mul(smoothstep(0,.12,ringing.w.mul(1.9).sub(r).add(.1)))
  const y=p.y.mul(float(1).sub(pose.x)).sub(dent.mul(w)).add(ripple.mul(w)).toVar(),belly=sin(h.mul(2.6).add(.25)).toVar()
  const out=p.xz.mul(pose.x.mul(.62).mul(belly).add(1)).add(p.xz.mul(vec2(pose.w,pose.w.negate())).mul(w)).add(d.div(r).mul(dent).mul(belly).mul(.42)).add(pose.yz.mul(w)).add(d.div(r).mul(ripple).mul(w).mul(.5))
  return vec3(out.x,y.max(0),out.y)
 }
 const paint=({P,N,V})=>Fn(()=>{
  const R=refract(V.negate(),N,float(1/1.35)).toVar(),floor_=float(-.055),far=min(P.y.sub(floor_).div(max(R.y.negate(),.16)),1.3).toVar(),n=low?4:7,s=U.sun,acc=vec3(0).toVar()
  // light going in on the sun's side, colouring as it goes, and scattering a little towards us from all the way along
  const hub=at.jelly,away=s.xz.div(max(length(s.xz),.05)).negate(),gather=X=>{const u=dot(X.xz.sub(hub),away).div(.70);return smoothstep(-1.0,1.05,u).mul(1.75).add(.18)}
  for(let i=0;i<n;i++){const u=(i+.5)/n,t=far.mul(u).toVar(),X=P.add(R.mul(t)).toVar(),top=L.H(X.xz.add(s.xz.mul(.10)),low?2:3).r,over=max(top.sub(X.y),0).toVar(),day=L.beam(X).mul(exp(RED.mul(over.div(max(s.y,.4)).mul(-.8)))).mul(gather(X)).mul(.62),amb=L.sky(vec3(0,1,0),float(1)).mul(exp(RED.mul(over.mul(-.7)))).mul(.62),own=U.jelly.mul(exp(length(X.sub(vec3(hub.x,.12,hub.y))).mul(-4.4))).mul(3.4)
   acc.addAssign(day.add(amb).add(own).mul(exp(RED.mul(t.mul(-.62)))).mul(far.div(n)))}
  const milk=vec3(1.0,.34,.33),body=acc.mul(milk).mul(.95).toVar()
  // the plaster under it, seen through it, with the sun gathered on the side away from the window
  const Q=P.add(R.mul(far)).toVar(),under=max(L.H(Q.xz,low?2:3).r.add(.055),0),deep=L.beam(Q).mul(exp(RED.mul(under.div(max(s.y,.4)).mul(-.72)))).mul(s.y).mul(gather(Q)).mul(smoothstep(.0,.16,under).mul(.5).add(.5)).add(L.sky(vec3(0,1,0),float(1)).mul(exp(RED.mul(under.mul(-.6)))).mul(.7)).add(U.jelly.mul(exp(length(Q.xz.sub(hub)).mul(-2.6))).mul(.5)).mul(vec3(.86,.83,.80))
  body.addAssign(deep.mul(exp(RED.mul(far.mul(-.60)))).mul(1.05))
  // and off the top of it, the window
  const refl=reflect(V.negate(),N).toVar(),F=L.fresnel(N,V),sun=L.sunAt(P,N),shine=L.mirror(P,refl,float(.09)).mul(F).mul(1.25).add(L.beam(P).mul(sun).mul(L.ggx(N,V,s,float(.12))).mul(F).mul(2.6))
  return vec4(body.mul(float(1).sub(F)).add(shine),1)
 })()
 thing(L,scene,g,{name:'jelly',move,paint,colour:()=>vec3(.86,.16,.19),glow:({P})=>U.jelly.mul(vec3(1.0,.42,.30)).mul(exp(length(P.xz.sub(at.jelly)).mul(-1.6))).mul(1.7),clear:()=>float(-.05)})
 const squash=new Spring(3.1,.13),dent=new Spring(5.2,.24),sx=new Spring(2.7,.10),sz=new Spring(2.7,.10),egg=new Spring(3.6,.09);let q=[0,0],held=false,since=9,amp=0
 return {name:'jelly',half:.80,round:.44,top:.44,held:()=>held,
  hover(v){if(!held)squash.to=v?-.035:0},
  down(x,z){held=true;q=[sat(x,-.62,.62),sat(z,-.62,.62)];dent.to=.27;squash.to=.13;sx.to=-q[0]*.05;sz.to=-q[1]*.05;amp=.012;since=0;return 'squelch'},
  move(x,z){const nx=sat(x,-.66,.66),nz=sat(z,-.66,.66);sx.to=(nx-q[0])*.55;sz.to=(nz-q[1])*.55;sx.to=sat(sx.to,-.24,.24);sz.to=sat(sz.to,-.24,.24);q[0]+=(nx-q[0])*.10;q[1]+=(nz-q[1])*.10},
  up(){held=false;const k=dent.x;dent.to=0;squash.to=0;sx.to=sz.to=0;squash.kick(-k*6.5);egg.kick((Math.abs(q[0])-Math.abs(q[1]))*k*6+(Math.random()-.5)*.5);amp=.030*sat(k*5);since=0;return 'boing'},
  knock(k=1){squash.kick(1.6*k);egg.kick((Math.random()-.5)*2*k);sx.kick((Math.random()-.5)*.9*k)},
  step(dt){since+=dt;const s=squash.step(dt),d=dent.step(dt);poke.value.set(q[0],q[1],Math.max(d,-.10),.33);pose.value.set(sat(s,-.24,.34),sx.step(dt),sz.step(dt),sat(egg.step(dt),-.12,.12));ringing.value.set(0,0,amp,since);return held||since<1.6||![squash,dent,sx,sz,egg].every(s=>s.still)}}
}

// ---- 2. the key: a deep lacquered key that lands with a thock ----
function key(L,scene,low){
 const pose=uniform(new T.Vector4(0,0,0,0)),T0=.30,rows=[],n=low?72:104;for(const y of[-.16,.0,.10])rows.push([ring(.375-(y+.16)*.09,.105,n),y])
 for(let i=0;i<=7;i++){const a=i/7*Math.PI/2,k=.052*(1-Math.cos(a));rows.push([ring(.342-k,.105-k*.5,n),T0-.052+.052*Math.sin(a)])}
 const g=loft(rows,{dish:(x,z)=>-.030*(1-(x*x+z*z)/.085),caps:low?14:30}),move=p=>vec3(p.x,p.y.sub(pose.x).add(p.x.mul(pose.y)).add(p.z.mul(pose.z)),p.z)
 const ink=vec3(.15,.016,.064)
 const mark=q=>smoothstep(.0045,-.0045,abs(length(q.xz).sub(.055)).sub(.012)).mul(step(.2,q.y))
 thing(L,scene,g,{name:'key',move,colour:()=>vec3(.10,.022,.05),glow:({q})=>vec3(1.6,.55,.62).mul(mark(q)).mul(float(1).sub(U.day)).mul(.4),
  paint:({P,N,V,q})=>Fn(()=>{const m=mark(q),deep=smoothstep(-.05,.12,P.y);return vec4(L.lit({P,N,V,colour:mix(ink,vec3(.86,.62,.66),m),rough:mix(float(.42),float(.28),m),metal:m.mul(.0),coat:float(1),ao:deep,glow:vec3(2.6,.9,1.0).mul(m).mul(float(1).sub(U.day))}),1)})()})
 const go=new Spring(7.5,.30),tx=new Spring(8,.3),tz=new Spring(8,.3);let held=false
 return {name:'key',half:.40,round:.12,top:.28,held:()=>held,hover(v){if(!held)go.to=v?-.018:0},
  down(x,z){held=true;go.to=.165;go.kick(1.2);tx.to=sat(x,-.35,.35)*-.16;tz.to=sat(z,-.35,.35)*-.16;return 'thock'},move(x,z){if(held){tx.to=sat(x,-.35,.35)*-.16;tz.to=sat(z,-.35,.35)*-.16}},
  up(){held=false;go.to=0;tx.to=tz.to=0;return 'thock-up'},knock(k=1){go.kick(2.6*k)},
  step(dt){pose.value.set(Math.min(go.step(dt),.185),tx.step(dt),tz.step(dt),0);return held||![go,tx,tz].every(s=>s.still)}}
}

// ---- 3. the dial: turned metal with a cut edge, twenty-four stops. It carries the sun round ----
function dial(L,scene,low){
 const pose=uniform(new T.Vector4(0,0,0,0)),cut=[...bend(.352,.012,.012,-90,0,2),[.364,.05],...bend(.352,.05,.012,0,90,2),...bend(.332,.075,.010,-90,0,2),[.342,.20],...bend(.318,.206,.024,0,90,6),[.300,.232],[.296,.227],[.29,.226],[.2,.2235],[.1,.222],[.0005,.2215]],side=new Set;cut.forEach(([r,y],j)=>{if(r>.3405&&y>.078&&y<.205)side.add(j)})
 // the grip needs rows of its own to be cut into
 const prof=[];cut.forEach((c,j)=>{prof.push(c);if(j&&0);});const g=turned(prof,low?384:720,(t,j)=>side.has(j)?1-.030*Math.abs(Math.sin(t*36)):1)
 const move=p=>{const xz=spin(p.xz,pose.x);return vec3(xz.x,p.y.sub(pose.y),xz.y)},line=q=>smoothstep(.004,-.004,rbox(q.xz.sub(vec2(0,-.205)),vec2(.0135,.062),.0135)).mul(step(.2,q.y))
 thing(L,scene,g,{name:'dial',move,colour:()=>vec3(.62,.58,.56),
  paint:({P,N,V,q})=>Fn(()=>{
   const m=line(q).toVar(),face=smoothstep(.2205,.2215,q.y).mul(smoothstep(.297,.293,length(q.xz))).toVar(),rad=normalize(vec3(P.x.sub(at.dial.x),0,P.z.sub(at.dial.y)).add(vec3(1e-5,0,0))).toVar(),tang=vec3(rad.z.negate(),0,rad.x).toVar()
   // fine rings left by the lathe stretch what is seen in them across the rings
   const fine=sin(length(q.xz).mul(1500)).mul(.012).add(sin(length(q.xz).mul(613)).mul(.010)),a=normalize(cross(cross(tang,V),tang)),n=normalize(mix(N,normalize(mix(N,a,.62)).add(rad.mul(fine)),face.mul(float(1).sub(m)))).toVar()
   const h=normalize(V.add(U.sun)),th=dot(tang,h),streak=pow(max(float(1).sub(th.mul(th)),0).sqrt(),float(150)).mul(smoothstep(.0,.5,dot(N,h))).mul(face),sun=L.sunAt(P,N).toVar()
   const c=L.lit({P,N:n,V,colour:mix(vec3(.80,.76,.745),vec3(.80,.30,.36),m),rough:mix(mix(float(.22),float(.30),face),float(.35),m),metal:float(1).sub(m),ao:smoothstep(-.03,.08,P.y).mul(.5).add(.5)}).toVar()
   c.addAssign(L.beam(P).mul(sun).mul(streak).mul(vec3(.80,.76,.74)).mul(.55).mul(float(1).sub(m)));return vec4(c,1)})()})
 const turn=new Spring(9,.42),press=new Spring(9,.4);let held=false,stop=0,last=0,from=0;const STOPS=24
 return {name:'dial',half:.40,round:.40,top:.23,held:()=>held,get stop(){return stop},hover(v){press.to=held?.012:v?-.012:0},
  down(x,z){held=true;press.to=.014;last=Math.atan2(z,x);from=stop*TAU/STOPS;return 'tick'},
  move(x,z){const a=Math.atan2(z,x);let d=a-last;d-=Math.round(d/TAU)*TAU;if(Math.hypot(x,z)<.05)d=0;last=a;from+=d;return this.set(Math.round(from/(TAU/STOPS)))},
  up(){held=false;press.to=0;return null},turn(n){return this.set(stop+n)},set(n){if(n===stop)return null;const way=Math.sign(n-stop);stop=n;turn.to=n*TAU/STOPS;turn.kick(way*2);return 'detent'},knock(k=1){return this.turn(1)},
  start(n){stop=n;turn.to=turn.x=n*TAU/STOPS},get angle(){return turn.x},
  step(dt){pose.value.set(turn.step(dt),press.step(dt),0,0);return held||!turn.still||!press.still}}
}

// ---- 4. the switch: a heavy bat in a turned collar. It puts the day out ----
function toggle(L,scene,low){
 const pose=uniform(0),n=low?40:72,collar=turned([[.30,-.03],[.30,.012],...bend(.288,.018,.012,0,90,3),[.215,.030],...bend(.205,.052,.012,-90,-10,2),[.205,.10],...bend(.19,.105,.014,0,90,4),[.150,.119],...bend(.145,.108,.012,90,180,3),[.125,.05],[.0,.045]].map(([r,y])=>[r,y]),n*2,(t,j)=>1);collar.userData.part=0
 const bat=turned([[.0,.0],[.052,.0],[.052,.10],[.058,.20],[.072,.34],[.086,.42],...bend(.0,.445,.090,12,90,10)],n);bat.userData.part=1
 const ball=turned(bend(0,.058,.105,-60,80,12),n);ball.userData.part=2
 const g=join([collar,ball,bat]),part=attribute('part','float'),which=varying(part),c=cos(pose),s=sin(pose)
 const move=p0=>{const p=p0.mul(1.22),y=p.y.sub(.07),r=vec3(p.x,y.mul(c).sub(p.z.mul(s)).add(.07),y.mul(s).add(p.z.mul(c)));return mix(p,r,step(.5,part))}
 thing(L,scene,g,{name:'toggle',move,colour:()=>mix(vec3(.55,.52,.5),vec3(.74,.70,.68),step(.5,which)),
  paint:({P,N,V,q})=>Fn(()=>{const w=step(.5,which),tip=smoothstep(.334,.346,q.y).mul(step(1.5,which).mul(0).add(step(.5,which))).mul(step(.15,q.y)),bed=smoothstep(.06,.11,q.y).max(w).mul(.7).add(.3)
   return vec4(L.lit({P,N,V,colour:mix(mix(vec3(.74,.70,.685),vec3(.86,.83,.81),w),vec3(.80,.66,.62),tip.mul(0)),rough:mix(float(.24),float(.07),w),metal:float(1),ao:mix(bed,float(1),w)}),1)})()})
 const tilt=new Spring(6.4,.34,-.52);tilt.to=-.52;let on=true
 return {name:'toggle',half:.38,round:.38,top:.36,held:()=>false,get on(){return on},hover(v){if(tilt.still||Math.abs(tilt.x-tilt.to)<.1)tilt.to=(on?-.52:.52)*(v?.93:1)},
  down(){return this.flip()},flip(v=!on){on=v;tilt.to=on?-.52:.52;tilt.kick(on?-9:9);return on?'switch-on':'switch-off'},up(){return null},knock(k=1){tilt.kick((on?1:-1)*3*k)},
  step(dt){pose.value=sat(tilt.step(dt),-.60,.60);return !tilt.still}}
}

// ---- 5. liquid metal: a pool that rises to meet you and rings when it is touched ----
function metal(L,scene,low){
 const n=low?64:96,h=new Float32Array(n*n),v=new Float32Array(n*n),out=new Uint16Array(n*n*4),half=T.DataUtils.toHalfFloat,R=.385,map=new T.DataTexture(out,n,n,T.RGBAFormat,T.HalfFloatType);map.minFilter=map.magFilter=T.LinearFilter;map.wrapS=map.wrapT=T.ClampToEdgeWrapping;map.needsUpdate=true
 const mask=new Uint8Array(n*n),edge=new Float32Array(n*n),X=i=>(i+.5)/n*2-1;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const r=Math.hypot(X(i),X(j));mask[j*n+i]=r<.985?1:0;edge[j*n+i]=smooth(1,.80,r)}
 const rows=[],k=low?72:112;for(let i=0;i<=8;i++){const a=i/8*Math.PI/2;rows.push([ring(R-.05*(1-Math.sin(a))*.0-.045*(1-Math.sin(a)),1,k),-.085+.0*a+.078*(1-Math.cos(a))])}
 const flat=[];{const p=[],ix=[],M=low?26:44;for(let j=0;j<=M;j++){const f=j/M;for(let i=0;i<k;i++){const t=i/k*TAU,r=R*Math.sin(f*Math.PI/2);p.push(Math.cos(t)*r,0,Math.sin(t)*r)}}for(let j=0;j<M;j++)for(let i=0;i<k;i++){const a=j*k+i,b=j*k+(i+1)%k,c=a+k,d=b+k;ix.push(a,b,c,b,d,c)}flat.push(made(p,ix))}
 const g=flat[0],field=p=>texture(map,p.xz.div(R*2).add(.5)).level(0),dome=r=>pow(max(float(1).sub(pow(min(r.div(R),1),2.6)),0),.62)
 const move=p=>{const r=length(p.xz);return vec3(p.x,dome(r).mul(.082).sub(.072).add(field(p).r.mul(smoothstep(R,R-.05,r))),p.z)}
 thing(L,scene,g,{name:'metal',move,colour:()=>vec3(.74,.71,.70),
  paint:({P,N,V,q})=>Fn(()=>{const r=length(q.xz).toVar(),e=1/n*R*2,hh=p=>move(vec3(p.x,0,p.y)).y,dx=hh(q.xz.add(vec2(e,0))).sub(hh(q.xz.sub(vec2(e,0)))).div(2*e),dz=hh(q.xz.add(vec2(0,e))).sub(hh(q.xz.sub(vec2(0,e)))).div(2*e),fine=normalize(vec3(dx.negate(),1,dz.negate())),M=normalize(mix(fine,N,smoothstep(R-.03,R-.012,r)))
   return vec4(L.lit({P,N:M,V,colour:vec3(.90,.875,.865),rough:float(.035),metal:float(1),ao:smoothstep(-.075,-.02,P.y).mul(.6).add(.4)}),1)})()})
 let held=false,over=false,px=0,pz=0,lx=0,lz=0,calm=0,pull=0
 const push=(x,z,amount,wide)=>{const s=wide*n/2,ci=(x/R+1)*n/2,cj=(z/R+1)*n/2,m=Math.ceil(s*2.4);for(let j=Math.max(0,cj-m|0);j<Math.min(n,cj+m);j++)for(let i=Math.max(0,ci-m|0);i<Math.min(n,ci+m);i++){const d=((i-ci)**2+(j-cj)**2)/(s*s);v[j*n+i]+=amount*Math.exp(-d)*edge[j*n+i]}}
 return {name:'metal',half:.40,round:.40,top:0,held:()=>held,hover(v,x,z){over=v;if(v){px=x;pz=z}},
  down(x,z){held=true;px=lx=x;pz=lz=z;push(x,z,-1.9,.26);calm=0;return 'plop'},move(x,z){const d=Math.hypot(x-lx,z-lz);px=x;pz=z;if(d>.02){push(x,z,-Math.min(1.3,d*14),.20);lx=x;lz=z}calm=0},
  up(){held=false;push(px,pz,1.5,.24);calm=0;return 'plop-up'},knock(k=1){push(0,0,-1.7*k,.4);calm=0},
  step(dt){
   pull+=((over&&!held?1:0)-pull)*Math.min(1,dt*6);if(calm>1.4&&pull<.01&&!held)return false;const steps=4,q=Math.min(dt,.033)/steps,c2=(low?26:26)**2*(n/96)**2
   for(let s=0;s<steps;s++){
    if(pull>.01)push(px,pz,2.6*pull*q*8,.24);if(held)push(px,pz,-5.5*q*6,.22);let sum=0,cnt=0;for(let i=0;i<n*n;i++)if(mask[i]){sum+=h[i];cnt++}const mean=sum/cnt
    for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){const a=j*n+i;if(!mask[a])continue;const c=h[a],l=mask[a-1]?h[a-1]:c,r=mask[a+1]?h[a+1]:c,u=mask[a-n]?h[a-n]:c,d=mask[a+n]?h[a+n]:c;v[a]+=((l+r+u+d-4*c)*c2-(c)*34-mean*60)*q}
    const f=Math.exp(-q*1.9);for(let i=0;i<n*n;i++)if(mask[i]){v[i]*=f;h[i]=sat(h[i]+v[i]*q,-.075,.11)}}
   let big=0;for(let i=0;i<n*n;i++){const a=Math.abs(v[i]);if(a>big)big=a}if(big<.012)calm+=dt;else calm=0
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*n+i;let x=h[a];if(!mask[a]){const f=.96/Math.hypot(X(i),X(j)),ii=sat(Math.round((X(i)*f+1)*n/2-.5),0,n-1),jj=sat(Math.round((X(j)*f+1)*n/2-.5),0,n-1);x=h[jj*n+ii]}out[a*4]=half(x)}map.needsUpdate=true;return true}}
}

// ---- 6. bubble wrap: nineteen bubbles. When the last one goes they all come back ----
function wrap(L,scene,low){
 const S=.196,spots=[];for(let r=-2;r<=2;r++){const n=5-Math.abs(r)%2-(Math.abs(r)===2?0:0);for(let i=0;i<n;i++)spots.push([(i-(n-1)/2)*S*.93,r*S*.815])}
 const N=spots.length,air=uniformArray(spots.map(([x,z],i)=>new T.Vector4(x,z,1,0))),n=low?84:150,p=[],ix=[];for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)p.push((i/n-.5)*.92,0,(j/n-.5)*.92);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;ix.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2)}
 const g=made(p,ix),rad=.088
 // the nearest bubble, how full it is, and where we are on it
 const bubble=xz=>{const row=clamp(floor(xz.y.div(S*.815).add(2.5)),0,4).toVar(),odd=row.sub(floor(row.div(2)).mul(2)),count=float(5).sub(odd),col=clamp(floor(xz.x.div(S*.93).add(count.mul(.5))),0,count.sub(1)),k=row.mul(5).sub(floor(row.add(0).div(2)).mul(1)).add(col);return air.element(int(k.add(.5)))}
 const height=xz=>{const b=bubble(xz).toVar(),d=xz.sub(b.xy).toVar(),r=length(d).toVar(),t=min(r.div(rad),1).toVar(),dome=pow(max(float(1).sub(pow(t,3.2)),0),.50).mul(.066).mul(b.z.max(0)),a=atan(d.y,d.x),gone=float(1).sub(b.z).max(0),crease=sin(a.mul(5).add(b.w.mul(9))).mul(sin(r.mul(66).add(b.w.mul(5)))).mul(.0075).add(sin(a.mul(3).sub(r.mul(40)).add(b.w)).mul(.006)).mul(smoothstep(1,.7,t)).mul(gone).mul(smoothstep(0,.2,t))
  return dome.add(crease).add(.004).add(smoothstep(.12,.0,r.sub(rad)).mul(0))}
 const move=p=>vec3(p.x,height(p.xz).sub(.024),p.z)
 thing(L,scene,g,{name:'wrap',move,colour:()=>vec3(.80,.77,.755),clear:()=>float(-.024),
  paint:({P,N,V,q})=>Fn(()=>{
   const e=.0022,h0=height(q.xz),dx=height(q.xz.add(vec2(e,0))).sub(height(q.xz.sub(vec2(e,0)))).div(2*e),dz=height(q.xz.add(vec2(0,e))).sub(height(q.xz.sub(vec2(0,e)))).div(2*e),M=normalize(vec3(dx.negate(),1,dz.negate())).toVar(),edge=smoothstep(.0,.012,float(.46).sub(max(abs(q.x),abs(q.z))))
   // two thin skins with the plaster behind them, bent a little
   const back=reflect(V.negate(),M).toVar(),F=L.fresnel(M,V,.055).toVar(),bend_=P.xz.sub(M.xz.mul(h0).mul(.95)).sub(V.xz.div(max(V.y,.3)).mul(h0.mul(.55).add(.006))),floor_=vec3(bend_.x,-.03,bend_.y),under=card(bend_).mul(L.beam(floor_).mul(L.sunAt(floor_,vec3(0,1,0))).mul(U.sun.y).add(L.around(floor_,vec3(0,1,0)))),rim=smoothstep(.45,1.,length(M.xz)).mul(.34)
   const c=under.mul(float(1).sub(F)).mul(float(1).sub(rim)).add(L.mirror(P,back,float(.055)).mul(F).mul(1.7)).add(L.beam(P).mul(L.ggx(M,V,U.sun,float(.10))).mul(.10).mul(max(dot(M,U.sun),0)).mul(3)).toVar()
   const inside=reflect(V.negate(),normalize(vec3(M.x.negate(),M.y,M.z.negate())));c.addAssign(L.sky(inside,float(.12)).mul(.030).mul(smoothstep(.05,.4,length(M.xz))))
   return vec4(c,1)})()})
 const st=spots.map(()=>({s:new Spring(7,.28,1),gone:false,seed:Math.random()}));st.forEach(b=>b.s.to=1);let held=false,back=-1,left=N,under=-1
 const near=(x,z)=>{let b=-1,d=.12;spots.forEach(([X,Z],i)=>{const k=Math.hypot(x-X,z-Z);if(k<d){d=k;b=i}});return b}
 const pop=i=>{const b=st[i];if(b.gone)return null;b.gone=true;b.s.to=0;b.s.kick(-16);b.seed=Math.random();if(!--left)back=0;return 'pop'}
 return {name:'wrap',half:.45,round:.11,top:.05,held:()=>held,get left(){return left},hover(v,x,z){const i=v&&!held?near(x,z):-1;if(i!==under){if(under>=0&&!st[under].gone)st[under].s.to=1;under=i;if(i>=0&&!st[i].gone)st[i].s.to=1.13}},
  down(x,z){held=true;const i=near(x,z);if(i<0)return 'film';return pop(i)??'film'},move(x,z){const i=near(x,z);return i<0?null:pop(i)},up(){held=false;return null},next(){const i=st.findIndex(b=>!b.gone);return i<0?null:pop(i)},
  knock(){st.forEach(b=>!b.gone&&b.s.kick(4))},
  step(dt,say){let on=held;if(back>=0){const was=back;back+=dt;st.forEach((b,i)=>{const t=.75+i*.045;if(was<t&&back>=t){b.gone=false;b.s.to=1;b.s.kick(5);say('fill',.5)}});if(back>.75+N*.045){back=-1;left=st.filter(b=>!b.gone).length}on=true}
   st.forEach((b,i)=>{if(!b.s.still){b.s.step(dt);on=true}air.array[i].set(spots[i][0],spots[i][1],b.s.x,b.seed)});return on}}
}

// ---- 7. wool: merino you can stroke. It lies the way you leave it, for a while ----
function wool(L,scene,low){
 const SH=low?22:40,M=32,comb=new Float32Array(M*M*3),out=new Uint16Array(M*M*4),half=T.DataUtils.toHalfFloat,map=new T.DataTexture(out,M,M,T.RGBAFormat,T.HalfFloatType);map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true
 // one tuft per spot: how long it is, and which way its curl starts
 const n=256,d=new Uint8Array(n*n*4),pts=[];let s=5;const R=()=>(s=s*16807%2147483647)/2147483647,g_=62;for(let j=0;j<g_;j++)for(let i=0;i<g_;i++)pts.push([(i+.5+(R()-.5)*.8)/g_,(j+.5+(R()-.5)*.8)/g_,.62+R()*.38,R()])
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=(x+.5)/n,v=(y+.5)/n,ci=Math.floor(u*g_),cj=Math.floor(v*g_);let best=9,b=null;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const q=pts[((cj+j+g_)%g_)*g_+(ci+i+g_)%g_];let dx=Math.abs(q[0]-u),dy=Math.abs(q[1]-v);dx=Math.min(dx,1-dx);dy=Math.min(dy,1-dy);const k=Math.hypot(dx,dy)*g_;if(k<best){best=k;b=q}}const o=(y*n+x)*4;d[o]=255*sat(1-best/.80);d[o+1]=255*b[2];d[o+2]=255*b[3];d[o+3]=255}
 const tuft=new T.DataTexture(d,n,n,T.RGBAFormat);tuft.wrapS=tuft.wrapT=T.RepeatWrapping;tuft.magFilter=T.LinearFilter;tuft.minFilter=T.LinearMipmapLinearFilter;tuft.generateMipmaps=true;tuft.anisotropy=4;tuft.needsUpdate=true
 const rows=[[ring(.335,.16,low?64:96),-.06]];for(let i=0;i<=8;i++){const a=i/8*Math.PI/2,k=.13*(1-Math.cos(a));rows.push([ring(.372-k,.19-k*.7,low?64:96),-.03+.155*Math.sin(a)])}
 const k_=low?64:96,g=unrolled(loft(rows,{dish:(x,z)=>.026*(1-(x*x+z*z)/.06),caps:12}),k_),skin=varying(attribute('skin','vec2')),long=.13
 const f=float(instanceIndex).add(1).div(SH),way=p=>texture(map,p.xz.div(.84).add(.5)).level(0)
 const move=p=>{const w=way(p).toVar(),n_=normalGeometry,lie=min(length(w.xy),1),up=float(1).sub(lie.mul(.52)).mul(float(1).sub(w.z.mul(.72))),h=f.mul(long).mul(up);return vec3(p.x.add(n_.x.mul(h)).add(w.x.mul(f.mul(f)).mul(.105)),p.y.sub(w.z.mul(.035)).add(n_.y.mul(h)).add(n_.y.oneMinus().mul(f).mul(f).mul(-.012)),p.z.add(n_.z.mul(h)).add(w.y.mul(f.mul(f)).mul(.105)))}
 const F=varying(f)
 // what light there is here, worked out at the corners: it changes slowly over something this soft
 const shed=varying(Fn(()=>{const p=move(positionGeometry).toVar(),w=way(positionGeometry).toVar(),P=vec3(p.x.add(at.wool.x),p.y,p.z.add(at.wool.y)).toVar(),n=normalize(mix(normalGeometry,vec3(0,1,0),.25).add(vec3(w.x,0,w.y).mul(.35))).toVar()
  return L.beam(P).mul(L.sunAt(P,vec3(0,1,0),true)).mul(max(dot(n,U.sun).mul(.62).add(.38),0)).mul(.86).add(L.around(P,n).mul(1.12))})())
 thing(L,scene,g,{name:'wool',move,above:false,count:SH,bent:false,
  paint:({P,N,V,q})=>Fn(()=>{
   // crimp: every tuft winds as it goes up
   const uv_=skin.mul(1.62).toVar(),t0=texture(tuft,uv_).level(0).toVar(),turn=t0.b.mul(TAU).add(F.mul(8.5)),t=texture(tuft,uv_.add(vec2(cos(turn),sin(turn)).mul(F.mul(.0050)))).toVar()
   Discard(t.r.lessThan(F.mul(.60).add(.12)).or(t.g.lessThan(F.mul(.98))).and(F.greaterThan(.04)))
   const root=pow(F,1.25).mul(.84).add(.16),tone=mix(vec3(.82,.64,.62),vec3(.95,.84,.815),t.g.mul(.5).add(F.mul(.5))),rim=pow(float(1).sub(max(dot(N,V),0)),3).mul(.35)
   return vec4(tone.mul(shed).mul(root).mul(rim.add(1)),1)})()})
 // what the light sees of it: one soft cushion as high as the wool stands
 const solid=p=>{const w=way(p).toVar(),up=float(1).sub(min(length(w.xy),1).mul(.52)).mul(float(1).sub(w.z.mul(.72)));return p.add(normalGeometry.mul(up.mul(long*.72))).sub(vec3(0,w.z.mul(.035),0))}
 thing(L,scene,g,{name:'wool',move:solid,seen:false,paint:null,colour:()=>vec3(.86,.70,.68)})
 let held=false,lx=0,lz=0,quiet=0
 const stroke=(x,z,vx,vz,down)=>{for(let j=0;j<M;j++)for(let i=0;i<M;i++){const X=((i+.5)/M-.5)*.84,Z=((j+.5)/M-.5)*.84,k=Math.exp(-((X-x)**2+(Z-z)**2)/.0135);if(k<.01)continue;const a=(j*M+i)*3,l=Math.hypot(vx,vz);if(l>0){const q=Math.min(1,k*l*26);comb[a]+=(vx/l-comb[a])*q;comb[a+1]+=(vz/l-comb[a+1])*q}comb[a+2]=Math.max(comb[a+2],k*down)}}
 return {name:'wool',half:.44,round:.2,top:.18,held:()=>held,hover(v,x,z,vx=0,vz=0){if(v&&Math.hypot(vx,vz)>.002){stroke(x,z,vx,vz,.18);quiet=0;return 'brush'}},
  down(x,z){held=true;lx=x;lz=z;stroke(x,z,0,0,.9);quiet=0;return 'soft'},move(x,z){const vx=x-lx,vz=z-lz;if(Math.hypot(vx,vz)<.004)return null;stroke(x,z,vx,vz,.8);lx=x;lz=z;quiet=0;return 'brush'},up(){held=false;return null},knock(){for(let i=0;i<M*M;i++){comb[i*3]*=.4;comb[i*3+1]*=.4}quiet=0},
  step(dt){if(quiet>9)return false;quiet+=dt;const a=Math.exp(-dt*.42),b=Math.exp(-dt*(held?.6:3.4));for(let i=0;i<M*M;i++){comb[i*3]*=a;comb[i*3+1]*=a;comb[i*3+2]*=b;const e=1;out[i*4]=half(comb[i*3]*e);out[i*4+1]=half(comb[i*3+1]*e);out[i*4+2]=half(comb[i*3+2]*e)}map.needsUpdate=true;return true}}
}

// ---- 8. the bead: green glass in a groove. Let it go and it rolls. It warms the light and cools it ----
function bead(L,scene,low){
 const pose=uniform(new T.Vector4(0,0,0,0)),r=.124,g=new T.SphereGeometry(r,low?40:72,low?28:48),rest=GROOVE.r-GROOVE.deep
 const mid=()=>vec3(at.bead.x.add(pose.x),pose.y,at.bead.y),move=p=>vec3(p.x.add(pose.x),p.y.add(pose.y),p.z)
 thing(L,scene,g,{name:'bead',move,colour:()=>vec3(.30,.62,.46),glow:()=>U.bead,clear:({q})=>float(-.09),
  paint:({P,N,V})=>Fn(()=>{
   // in through the near side, across, and out through the far side: what you see is the board, upside down
   const c=mid(),n=normalize(P.sub(c)).toVar(),a=refract(V.negate(),n,float(1/1.52)).toVar(),len=dot(a,n).mul(-2*r).toVar(),Q=P.add(a.mul(len)).toVar(),n2=normalize(c.sub(Q)).toVar(),out=refract(a,n2,float(1.52)).toVar(),o=select(dot(out,out).lessThan(.01),reflect(a,n2),out).toVar(),F=L.fresnel(n,V).toVar()
   const down=max(Q.y.add(.09),.0).div(max(o.y.negate(),.05)),hit=Q.xz.add(o.xz.mul(min(down,1.6))),board_=L.K(hit,1.2).rgb,sky_=L.sky(vec3(o.x,max(o.y,.02),o.z).normalize(),float(.04)),seen=mix(sky_,board_,smoothstep(.05,-.05,o.y))
   // three ribbons, twisted along the way it rolls, met by walking across the inside
   const ca=cos(pose.z),sa=sin(pose.z),K_=low?7:14,body=vec3(0).toVar(),thru=float(1).toVar(),inside=L.beam(c).mul(L.sunAt(c.add(vec3(0,r,0)),vec3(0,1,0))).mul(.75).add(L.around(c.add(vec3(0,r*.6,0)),n).mul(.8)).add(U.bead.mul(1.3)).toVar()
   for(let i=0;i<K_;i++){const X=P.add(a.mul(len.mul((i+.5)/K_))).sub(c).div(r).toVar(),y=vec3(X.x.mul(ca).add(X.y.mul(sa)),X.y.mul(ca).sub(X.x.mul(sa)),X.z).toVar(),l=length(y.xy).toVar(),turn=atan(y.y,y.x).add(y.z.mul(2.6)).add(l.mul(1.1)),k=turn.mul(3/TAU),fr=fract(k),which_=floor(k),sheet=smoothstep(.20,.05,abs(fr.sub(.5))).mul(smoothstep(.80,.66,length(y))).mul(smoothstep(.0,.10,l)),tint=mix(mix(vec3(.05,.42,.27),vec3(.92,.90,.84),step(.5,fract(which_.mul(.3334).add(.1)))),vec3(.02,.24,.20),step(.62,fract(which_.mul(.3334).add(.1)))),d=sheet.mul(6.2/K_).min(.95)
    body.addAssign(tint.mul(inside).mul(y.y.mul(.18).add(.86)).mul(thru).mul(d));thru.mulAssign(float(1).sub(d))}
   const focus=pow(max(dot(normalize(Q.sub(c)),U.sun.negate()),0),float(26)).mul(.9),clear_=seen.add(L.beam(Q).mul(focus)).mul(exp(GREEN.mul(len.mul(-.62)))).add(U.bead.mul(.35)),R=reflect(V.negate(),n)
   return vec4(body.add(clear_.mul(thru)).mul(float(1).sub(F)).add(L.mirror(P,R,float(.03)).mul(F)).add(L.beam(P).mul(L.sunAt(P,n)).mul(L.ggx(n,V,U.sun,float(.09))).mul(F).mul(2.6)),1)})()})
 let x=0,v=0,held=false,grab=0,lift=new Spring(6,.3);const END=GROOVE.half+.005
 return {name:'bead',half:.46,round:.16,top:.05,held:()=>held,get at(){return (x/END+1)/2},hover(v_){if(!held)lift.to=v_?.012:0},start(k){x=(k*2-1)*END},
  down(X){held=true;grab=Math.abs(X-x)<.17?X-x:0;lift.to=.022;if(!grab)v=(X-x)*6;return 'glass'},move(X){const to=sat(X-grab,-END,END),was=x;this.want=to;v=(to-x)*30;return null},up(){held=false;lift.to=0;this.want=null;return null},nudge(d){v+=d;return null},knock(k=1){v+=(x>0?-1:1)*1.35*k},want:null,
  step(dt,say){const n=4,h=dt/n;let on=held;for(let i=0;i<n;i++){if(held&&this.want!=null)v=(this.want-x)*26;x+=v*h;v*=Math.exp(-h*(held?0:.85));if(Math.abs(x)>END){x=Math.sign(x)*END;if(Math.abs(v)>.12)say('clink',sat(Math.abs(v)/2.2,.15,1));v*=-.62}}
   const roll=Math.abs(v);if(roll<.006&&!held)v=0;lift.step(dt);pose.value.set(x,rest+Math.max(lift.x,0),-x/r,0);U.beadAt.value.set(at.bead.value.x+x,rest,at.bead.value.y);this.rolling=roll;return on||roll>0||!lift.still}}
}

// ---- 9. hold it and it assembls: a mānuka flower, petal by petal ----
function bloom(L,scene,low){
 const PET=5,state=uniformArray(Array.from({length:PET+1},()=>new T.Vector4(0,0,0,0))),n=low?30:48
 const petal=()=>{const p=[],ix=[],M=low?10:16;for(let j=0;j<=M;j++){const f=j/M;for(let i=0;i<n;i++){const t=i/n*TAU,c=Math.cos(t),s=Math.sin(t),w=1-.42*Math.max(0,-c)**1.5,R=.143*(1+.028*Math.sin(t*7+1)+.018*Math.sin(t*4))*f,x=c*R*(c<0?1.02:1),z=s*R*w;p.push(x,.0,z)}}
  for(let j=0;j<M;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;ix.push(a,b,c,b,d,c)}
  // cupped, with a thickness you can see at the edge
  const m=p.length/3,q=p.slice();for(let i=0;i<m;i++){const x=p[i*3],z=p[i*3+2],r=Math.hypot(x,z)/.143,y=.020*r*r*1.5-.010*Math.cos(z*70)*r*(.4+.6*sat(x/.1+.5))+.012;p[i*3+1]=y;q[i*3+1]=y-.012*(1-r**6)-.002}
  const P=[...p,...q],I=[...ix];for(let i=0;i<ix.length;i+=3)I.push(ix[i]+m,ix[i+2]+m,ix[i+1]+m);const o=M*n;for(let i=0;i<n;i++){const a=o+i,b=o+(i+1)%n;I.push(a,b,a+m,b,b+m,a+m)}return made(P,I)}
 const parts=[];for(let k=0;k<PET;k++){const g=petal();g.userData.part=k;parts.push(g)}
 // the middle: a dark dome with a ring of stamens round it
 const heart=turned([...bend(0,.0,.060,0,90,8)].map(([r,y])=>[r,y*.62]),low?28:44);heart.userData.part=5;parts.push(heart);for(let i=0;i<(low?16:26);i++){const a=(i+.3*Math.sin(i*7))/(low?16:26)*TAU,r=.082+.010*Math.sin(i*5.3),s=new T.SphereGeometry(.0092,8,6);s.translate(Math.cos(a)*r,.044+.006*Math.sin(i*3.1),Math.sin(a)*r);s.userData.part=6;parts.push(s);const t=new T.CylinderGeometry(.0022,.0028,.05,5,1);t.translate(0,.025,0);t.rotateZ(-.62);t.translate(.052,0,0);t.rotateY(-a);t.userData.part=7;parts.push(t)}
 const g=join(parts),part=attribute('part','float'),which=varying(part)
 const move=p1=>{const k=min(part,float(PET)),s=state.element(int(k.add(.5))).toVar(),p=mix(vec3(p1.x.add(.143).mul(s.w).sub(.143),p1.y.mul(s.w),p1.z.mul(s.w)),p1,step(4.5,part)).toVar(),a=k.mul(TAU/PET).add(-TAU/4),c=cos(a),z=sin(a),tilt=s.y,ct=cos(tilt),st=sin(tilt),x0=p.x.add(.143),y1=p.y.mul(ct).add(x0.mul(st)),x1=x0.mul(ct).sub(p.y.mul(st)),r=x1.sub(.143).add(.196).add(s.x),leaf=vec3(r.mul(c).sub(p.z.mul(z)),y1.add(s.z).add(k.mod(2).mul(.004)),r.mul(z).add(p.z.mul(c)))
  return mix(leaf,vec3(p.x.mul(s.w),p.y.mul(s.w).add(s.z),p.z.mul(s.w)),step(4.5,part))}
 const tone=q=>{const r=length(q.xz.add(vec2(.143,0))),pale=mix(vec3(.80,.36,.44),vec3(.955,.90,.885),smoothstep(.06,.17,r));return select(which.lessThan(4.5),pale,select(which.lessThan(5.5),vec3(.30,.05,.10),select(which.lessThan(6.5),vec3(.62,.16,.20),vec3(.93,.80,.78))))}
 thing(L,scene,g,{name:'bloom',move,colour:({q})=>tone(q),
  paint:({P,N,V,q})=>Fn(()=>{const n=select(dot(N,V).lessThan(0),N.negate(),N).toVar(),leaf=step(which,4.5),vein=sin(q.z.mul(210).add(sin(q.x.mul(40)).mul(.6))).mul(.018).mul(leaf).mul(smoothstep(-.12,.0,q.x)),c=tone(q).mul(vein.add(1)),back=L.beam(P).mul(max(dot(n,U.sun.negate()),0)).mul(c).mul(leaf).mul(.55)
   return vec4(L.lit({P,N:n,V,colour:c,rough:mix(float(.36),float(.46),leaf),coat:mix(float(.8),float(.12),leaf),soft:.18,glow:back.add(U.jelly.mul(0))}),1)})(),more:{side:T.DoubleSide}})
 const sp=Array.from({length:PET},(_,k)=>({x:new Spring(5.4,.38,1),done:false}));sp.forEach(s=>s.x.to=1);const mid=new Spring(6,.3,0);let held=false,t=0,done=0,rest=0,alone=0
 const REST={out:.115,tilt:1.16}
 const place=()=>{for(let k=0;k<PET;k++){const e=Math.max(sp[k].x.x,-.12);state.array[k].set(REST.out*e,REST.tilt*e+.05,.012+.085*Math.max(0,e*(1-e))*4-.012*e,lerp(1.10,.84,sat(e,-.2,1)))}state.array[PET].set(0,0,-.05+.052*Math.min(1.15,mid.x),Math.max(.62,.62+.38*mid.x))};place()
 return {name:'bloom',half:.42,round:.42,top:.08,held:()=>held,get done(){return done>PET},hover(v){if(!held&&done===0)sp.forEach(s=>s.x.to=v?.90:1)},
  down(){held=true;alone=0;if(done>PET){mid.kick(5);return 'again'}t=Math.max(t,done*.17);return 'soft'},move(){},up(){held=false;return null},knock(k=1){if(done>PET)mid.kick(3*k)},
  step(dt,say){let on=held;if(done>PET&&!held&&(alone+=dt)>40){done=PET;mid.to=0;t=0}if(held&&done<=PET){t+=dt;while(done<=PET&&t>=.10+done*.17){if(done<PET){sp[done].x.to=0;sp[done].x.kick(-7);say('lock',.75+done*.06)}else{mid.to=1;mid.kick(6);say('home',1)}done++}}
   if(!held&&done>0&&done<=PET){rest+=dt;on=true;if(rest>.22){rest=0;done--;t=done*.17;sp[done].x.to=1}}else rest=0
   for(let k=0;k<PET;k++){const s=sp[k].x;if(!s.still){s.step(dt);on=true}}if(!mid.still){mid.step(dt);on=true}place();return on}}
}

export function all(L,scene,low,only){const F={jelly,toggle,dial,key,metal,wrap,wool,bead,bloom},o={};for(const n of Object.keys(F))if(!only||only.includes(n))o[n]=F[n](L,scene,low);return o}

/** The board itself. */
export function ground(L,scene,low,noise,wide){
 const mk=(w,d,s,to,color)=>{const nx=Math.round(w/s),nz=Math.round(d/s),g=new T.PlaneGeometry(w,d,nx,nz).rotateX(-Math.PI/2),m=new T.MeshBasicNodeMaterial();m.fog=false;m.toneMapped=false;const p=positionGeometry,h=Fn(()=>vec3(p.x,board(p.xz),p.z))();m.positionNode=h;if(to===scene)m.colorNode=color(varying(h));else m.fragmentNode=color(varying(h));const k=new T.Mesh(g,m);k.frustumCulled=false;to.add(k);return k}
 const slope=(p,e=.005)=>Fn(()=>{const a=p.sub(vec2(e*.33)).toVar(),h=board(a).toVar();return normalize(vec3(h.sub(board(a.add(vec2(e,0)))),e,h.sub(board(a.add(vec2(0,e))))))})()
 const plaster=vec3(.885,.872,.855),floors=(P,fine)=>{const a=smoothstep(.0,-.014,rbox(P.xz.sub(at.wrap),.455,.11)),b=smoothstep(.0,-.014,length(P.xz.sub(at.bloom)).sub(.44));return mix(mix(plaster,fine?card(P.xz):FILM.mul(.8).add(vec3(.80,.62,.60).mul(.2)),a),BED,b)}
 const open_=varying(L.bare())
 const paint=P=>Fn(()=>{const a=texture(noise,P.xz.mul(.62)),b=texture(noise,P.xz.mul(2.9)),e=.0035,f=p=>texture(noise,p.mul(2.9)).a.mul(.5).add(texture(noise,p.mul(1.3)).b),bump=vec3(f(P.xz.sub(vec2(e,0))).sub(f(P.xz.add(vec2(e,0)))),0,f(P.xz.sub(vec2(0,e))).sub(f(P.xz.add(vec2(0,e))))).mul(.055),N=normalize(slope(P.xz).add(bump)),tone=floors(P,true).mul(a.g.sub(.5).mul(.045).add(1)).mul(b.a.sub(.5).mul(.03).add(1))
  // light the bead leaves along its groove at night
  const g=P.xz.sub(at.bead),run=smoothstep(.02,-.02,capsule(g,GROOVE.half,GROOVE.r-.05)),past=smoothstep(.05,-.05,P.x.sub(U.beadAt.x)),glow=U.bead.mul(run).mul(past.mul(.9).add(.1)).mul(1.3)
  // (what falls here was worked out from above: see floorAt)
  const here=L.floorAt(P.xz,open_),V=eye(P),nl=max(dot(N,U.sun),0).toVar(),ray=L.beam(P).mul(here.sun).toVar(),F=L.fresnel(N,V,.03)
  return vec4(tone.mul(ray.mul(nl).add(here.sky)).add(ray.mul(nl).mul(L.ggx(N,V,U.sun,float(.58))).mul(F).mul(2.4)).add(here.sky.mul(F).mul(.5)).add(glow),1)})()
 const far=g=>{const m=new T.MeshBasicNodeMaterial();m.fog=false;const P=varying(positionGeometry);m.colorNode=paint(P);const k=new T.Mesh(g,m);k.frustumCulled=false;scene.add(k)}
 mk(9,6.6,low?.028:.0155,scene,paint);/* and further out, where it is only flat */for(const k of[-1,1]){const g=new T.PlaneGeometry(30,12).rotateX(-Math.PI/2);g.translate(0,0,k*9.3);far(g)}for(const k of[-1,1]){const g=new T.PlaneGeometry(12,6.6).rotateX(-Math.PI/2);g.translate(k*10.5,0,0);far(g)}
 const big=5.6;mk(big,big,.022,L.tops,P=>vec4(P.y,P.y,0,1));mk(big,big,.04,L.shades,P=>Fn(()=>vec4(L.thrown(P,slope(P.xz,.012),floors(P),U.bead.mul(smoothstep(.02,-.02,capsule(P.xz.sub(at.bead),GROOVE.half,GROOVE.r-.05))).mul(smoothstep(.05,-.05,P.x.sub(U.beadAt.x)))),P.y))())
}
