// The nine things on the board. Each is one shape built from code, its own material and its own way of moving, and each is drawn from the sun
// and from above as well as for the eye, so whatever one does the others feel it. Lengths are in cells; a cell is about 90 mm.
import * as T from 'three/webgpu'
import {Fn,If,Loop,Break,Discard,vec2,vec3,vec4,float,uniform,uniformArray,attribute,varying,texture,max,min,mix,smoothstep,dot,normalize,length,abs,pow,exp,sin,cos,atan,clamp,fract,floor,select,reflect,refract,cross,sign,step,sqrt,int,positionGeometry,normalGeometry,cameraPosition,instanceIndex,dFdx,dFdy} from 'three/tsl'
import {U,TAU,C,at,RED,GREEN,GROOVE,rbox,capsule,ring,swell,loft,turned,made,join,bend,lerp,sat,smooth,Spring} from './kit.js'
const PI=Math.PI
export const eye=P=>cameraPosition.sub(P).normalize()
const spin=(v,a)=>{const c=cos(a),s=sin(a);return vec2(v.x.mul(c).sub(v.y.mul(s)),v.x.mul(s).add(v.y.mul(c)))}
/** The ring going out over the board lifts whatever it passes under. */
const lifted=name=>{const w=U.wave,d=length(at[name].sub(w.xy)).sub(w.z);return w.w.mul(d.mul(d).mul(-20).exp())}

/** Shape `g`, moved by `move(p)` in its own cell, drawn three times: for the eye, from the sun, and as the light leaving it upwards. */
function thing(L,scene,g,{name,move=p=>p,paint,colour,glow=null,seen=true,above=true,cast=true,more={},bent=true}){
 const o=at[name],up=lifted(name),here=p=>{const q=move(p).toVar();return vec3(q.x.add(o.x),q.y.add(up),q.z.add(o.y))}
 const world=Fn(()=>here(positionGeometry))(),P=varying(world),q=varying(positionGeometry)
 const N=normalize(varying(bent?Fn(()=>{const n=normalGeometry.normalize().toVar(),t=normalize(cross(select(abs(n.y).greaterThan(.9),vec3(1,0,0),vec3(0,1,0)),n)).toVar(),b=cross(n,t).toVar(),e=.003,a=move(positionGeometry).toVar(),u=move(positionGeometry.add(t.mul(e))).sub(a),v=move(positionGeometry.add(b.mul(e))).sub(a);return normalize(cross(u,v))})():normalGeometry))
 const add=(to,node,map)=>{const m=new T.MeshBasicNodeMaterial(more);m.positionNode=world;if(map)m.fragmentNode=node;else m.colorNode=node;m.fog=false;m.toneMapped=false;const k=new T.Mesh(g,m);k.frustumCulled=false;to.add(k);return k}
 const mesh=seen?add(scene,paint({P,N,V:eye(P),q,up})):null
 if(cast)add(L.scenes.cast,vec4(P.y,0,0,1),true)
 if(above)add(L.scenes.tops,Fn(()=>vec4(L.plain(P,N,colour({P,N,q}),glow?glow({P,q}):null),P.y))(),true)
 return mesh
}
/** Where sunlight lands once it has been through (or off) something clear. `trace` gives, for a corner of the shape, the place on the board, what is left of the light, and where the ray came in. */
function rays(L,g,trace){
 const r=trace(),m=new T.MeshBasicNodeMaterial({blending:T.AdditiveBlending,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide});m.fog=false;m.toneMapped=false
 const land=varying(r.left),from=varying(vec2(dot(r.from,L.sx),dot(r.from,L.sy)));m.positionNode=vec3(r.to.x,0,r.to.y)
 m.fragmentNode=Fn(()=>{const a=dFdx(from),b=dFdy(from),k=abs(a.x.mul(b.y).sub(a.y.mul(b.x))).div(L.rayTexel.x.mul(L.rayTexel.y));return vec4(land.mul(min(k,40)),1)})()
 const k=new T.Mesh(g,m);k.frustumCulled=false;L.scenes.rays.add(k);return k
}

// ---- 1. the jelly: cherry, clear, the size of four ----
function jelly(L,scene,low){
 const poke=uniform(new T.Vector4(0,0,0,.36)),pose=uniform(new T.Vector4(0,0,0,0)),ringing=uniform(new T.Vector4(0,0,0,9)),H0=.53,Y0=.205,R0=.79,PA=2.5,PB=1.92,IN=.17,IOR=1.37
 // at rest: a circle at its crown that swells towards a square at its waist, and curves in again under it, which is where the light gets out
 const M=low?34:88,n_=low?104:240,power=s=>lerp(3.5,2,s**1.4),rows=[];const NB=low?9:20;for(let i=0;i<NB;i++){const y=Y0*(1-Math.cos(i/NB*PI/2)),b=1-y/Y0;rows.push([swell(R0*(1-IN*b**2.2),n_,3.5),y])}for(let i=0;i<M;i++){const f=Math.cos(i/M*PI/2),s=Math.pow(1-f**PA,1/PB);rows.push([swell(R0*f,n_,power(s)),Y0+(H0-Y0)*s])}
 const g=loft(rows,{dish:()=>0,caps:2})
 // and as it is now: leaned on, squashed, ringing
 const bent=p=>{
  const h=clamp(p.y.div(H0),0,1).toVar(),w=h.mul(h).mul(float(3).sub(h.mul(2))).mul(.55).add(h.mul(.45)).toVar(),d=p.xz.sub(poke.xy).toVar(),r2=dot(d,d).toVar(),dent=poke.z.mul(exp(r2.negate().div(poke.w.mul(poke.w)))).toVar(),r=r2.add(.0009).sqrt().toVar()
  const ripple=sin(r.mul(17).sub(ringing.w.mul(27))).mul(exp(r.mul(-1.5).sub(ringing.w.mul(4.2)))).mul(ringing.z).mul(smoothstep(0,.12,ringing.w.mul(1.9).sub(r).add(.1)))
  const y=p.y.mul(float(1).sub(pose.x)).sub(dent.mul(w)).add(ripple.mul(w)).toVar(),belly=sin(h.mul(2.6).add(.25)).toVar()
  const out=p.xz.mul(pose.x.mul(.62).mul(belly).add(1)).add(p.xz.mul(vec2(pose.w,pose.w.negate())).mul(w)).add(d.div(r).mul(dent).mul(belly).mul(.42)).add(pose.yz.mul(w)).add(d.div(r).mul(ripple).mul(w).mul(.5))
  return vec3(out.x,y.max(0),out.y)
 },move=p=>bent(vec3(p.x.mul(U.wide.x),p.y,p.z.mul(U.wide.y)))
 // is a place inside it (below nought) or out
 const field=Fn(([X])=>{const p=X.toVar();for(let i=0;i<2;i++)p.assign(X.sub(bent(p).sub(p)));const s=clamp(p.y.sub(Y0).div(H0-Y0),0,1).toVar(),n=mix(float(3.5),float(2),pow(s,1.4)).toVar(),b=clamp(float(1).sub(p.y.div(Y0)),0,1),a=max(abs(p.xz).div(U.wide),1e-4).toVar();return pow(pow(a.x,n).add(pow(a.y,n)),float(1).div(n)).sub(pow(max(float(1).sub(pow(s,PB)),0),1/PA).mul(R0).mul(float(1).sub(pow(b,2.2).mul(IN)))).add(max(p.y.sub(H0),0).mul(3))})
 const slope=Fn(([X])=>{const e=.006,c=field(X).toVar();return normalize(vec3(field(X.add(vec3(e,0,0))).sub(c),field(X.add(vec3(0,e,0))).sub(c),field(X.add(vec3(0,0,e))).sub(c)))})
 const leave=n=>Fn(([X,D,far])=>{const a=float(0).toVar(),b=far.toVar(),out=float(0).toVar();Loop(n,({i})=>{const t=float(i).add(1).div(n).mul(far).toVar();If(field(X.add(D.mul(t))).greaterThan(0),()=>{b.assign(t);out.assign(1);Break()});a.assign(t)});Loop(5,()=>{const m=a.add(b).mul(.5).toVar();If(field(X.add(D.mul(m))).greaterThan(0),()=>{b.assign(m)}).Else(()=>{a.assign(m)})});return select(out.greaterThan(.5),b,float(-1))})
 const seek=leave(low?8:14),hub=at.jelly
 rays(L,g,()=>{
  const r=Fn(()=>{
   const n=normalGeometry.normalize().toVar(),t=normalize(cross(select(abs(n.y).greaterThan(.9),vec3(1,0,0),vec3(0,1,0)),n)).toVar(),b=cross(n,t).toVar(),e=.004,X=move(positionGeometry).toVar(),N=normalize(cross(move(positionGeometry.add(t.mul(e))).sub(X),move(positionGeometry.add(b.mul(e))).sub(X))).toVar(),S=U.sun,nl=dot(N,S).toVar()
   const D=refract(S.negate(),normalize(N.add(S.mul(max(float(.02).sub(nl),0)))),float(1/IOR)).toVar(),far=X.y.div(max(D.y.negate(),.1)).toVar(),t1=seek(X,D,far).toVar(),Q=X.add(D.mul(far)).toVar(),len=far.toVar()
   If(t1.greaterThan(0),()=>{const Y=X.add(D.mul(t1)).toVar(),n2=slope(Y).toVar(),O=refract(D,n2.negate(),float(IOR)).toVar();If(dot(O,O).lessThan(.01),()=>{const R=reflect(D,n2).toVar(),f2=min(Y.y.div(max(R.y.negate(),.12)),1.6);Q.assign(Y.add(R.mul(f2)));len.assign(t1.add(f2))}).Else(()=>{Q.assign(Y.add(O.mul(min(Y.y.div(max(O.y.negate(),.05)),2.5))));len.assign(t1)})})
   const F=pow(float(1).sub(clamp(nl,0,1)),5).mul(.97).add(.03);return vec4(Q.x.add(hub.x),Q.z.add(hub.y),len,smoothstep(0,.06,nl).mul(float(1).sub(F)))})().toVar()
  return {to:r.xy,left:exp(RED.mul(r.z).negate()).mul(r.w).mul(.80),from:move(positionGeometry)}})
 const paint=({P,N:N0,V,up})=>Fn(()=>{
  const X=vec3(P.x.sub(hub.x),P.y.sub(up),P.z.sub(hub.y)).toVar(),N=N0.toVar(),D=refract(V.negate(),N,float(1/IOR)).toVar(),far=min(X.y.div(max(D.y.negate(),.1)),2).toVar(),t1=seek(X,D,far).toVar(),S=U.sun,col=vec3(0).toVar(),len=far.toVar()
  // the stone under it, wet and dark, with whatever light has come down through the jelly
  const beneath=Q=>{const p=vec3(Q.x.add(hub.x),0,Q.z.add(hub.y)).toVar();return vec3(.66,.52,.42).mul(L.beam(p).mul(L.thrown(p,low?2:3).mul(.72).add(L.thrown(p,low?3:4.6).mul(.28)).min(2.2)).add(L.open(vec3(0,1,0)).mul(.95).mul(exp(RED.mul(-.36)))).add(U.jelly.mul(1.5).mul(exp(dot(Q.xz,Q.xz).mul(-2.2))))).div(PI)}
  If(t1.lessThan(0),()=>{col.assign(beneath(X.add(D.mul(far))))}).Else(()=>{
   len.assign(t1);const Y=X.add(D.mul(t1)).toVar(),n2=slope(Y).toVar(),O=refract(D,n2.negate(),float(IOR)).toVar(),R=reflect(D,n2).toVar(),f2=min(Y.y.div(max(R.y.negate(),.14)),1.3).toVar(),back=beneath(Y.add(R.mul(f2))).mul(exp(RED.mul(f2.negate()))).toVar(),F=select(dot(O,O).lessThan(.01),float(1),pow(float(1).sub(clamp(dot(O,n2),0,1)),5).mul(.97).add(.03)).toVar()
   const W=vec3(Y.x.add(hub.x),Y.y,Y.z.add(hub.y)).toVar(),down=L.K(W.xz.add(O.xz.mul(min(Y.y.add(.01).div(max(O.y.negate(),.04)),1.6))),1.2).rgb,over=L.outside(W,normalize(vec3(O.x,max(O.y,.02),O.z)),float(.05));col.assign(mix(mix(down,over,smoothstep(-.02,.06,O.y)),back,F))})
  col.mulAssign(exp(RED.mul(len.negate())))
  // a trace of cloud in it: sunlight that turned towards us on the way
  const n=low?3:5,body=vec3(0).toVar();for(let i=0;i<n;i++){const t=len.mul((i+.5)/n).toVar(),Z=X.add(D.mul(t)).toVar(),top=max(L.K(Z.xz.add(hub),1).a.sub(Z.y),0).toVar(),lamp=U.jelly.mul(exp(length(Z.sub(vec3(0,.10,0))).mul(-3.2))).mul(3);body.addAssign(U.beam.mul(L.leaf(P)).mul(exp(RED.mul(top.div(max(S.y,.4)).mul(-.8)))).add(L.open(vec3(0,1,0)).mul(exp(RED.mul(top.mul(-.6)))).mul(.8)).add(lamp).mul(exp(RED.mul(t.negate()))).mul(len.div(n)))}
  col.addAssign(body.mul(vec3(.120,.036,.044)))
  const F=L.fresnel(N,V,.030).toVar(),refl=reflect(V.negate(),N),b=L.beam(P).mul(smoothstep(.0,.1,dot(N,S)));return vec4(col.mul(float(1).sub(F)).add(L.mirror(P,refl,float(.03)).mul(F)).add(b.mul(L.glint(N,V,float(.10))).mul(.045)),1)
 })()
 thing(L,scene,g,{name:'jelly',move,paint,colour:()=>vec3(.62,.035,.055),glow:({P})=>U.jelly.mul(vec3(1.0,.42,.30)).mul(exp(length(P.xz.sub(at.jelly)).mul(-1.6))).mul(.9).add(U.beam.mul(vec3(.20,.006,.012)))})
 const squash=new Spring(3.1,.13),dent=new Spring(5.2,.24),sx=new Spring(2.7,.10),sz=new Spring(2.7,.10),egg=new Spring(3.6,.09);let q=[0,0],held=false,since=9,amp=0
 return {name:'jelly',get half(){return [.80*U.wide.value.x,.80*U.wide.value.y]},round:.44,top:.44,held:()=>held,
  hover(v){if(!held)squash.to=v?-.035:0},
  down(x,z){const w=U.wide.value;held=true;q=[sat(x,-.62*w.x,.62*w.x),sat(z,-.62*w.y,.62*w.y)];dent.to=.27;squash.to=.13;sx.to=-q[0]*.05;sz.to=-q[1]*.05;amp=.012;since=0;return 'squelch'},
  move(x,z){const w=U.wide.value,nx=sat(x,-.66*w.x,.66*w.x),nz=sat(z,-.66*w.y,.66*w.y);sx.to=(nx-q[0])*.55;sz.to=(nz-q[1])*.55;sx.to=sat(sx.to,-.24,.24);sz.to=sat(sz.to,-.24,.24);q[0]+=(nx-q[0])*.10;q[1]+=(nz-q[1])*.10},
  up(){held=false;const k=dent.x;dent.to=0;squash.to=0;sx.to=sz.to=0;squash.kick(-k*6.5);egg.kick((Math.abs(q[0])-Math.abs(q[1]))*k*6+(Math.random()-.5)*.5);amp=.030*sat(k*5);since=0;return 'boing'},
  knock(k=1){squash.kick(1.6*k);egg.kick((Math.random()-.5)*2*k);sx.kick((Math.random()-.5)*.9*k)},
  step(dt){since+=dt;const s=squash.step(dt),d=dent.step(dt);sx.step(dt);sz.step(dt);egg.step(dt);const on=since<1.6||![squash,dent,sx,sz,egg].map(s=>s.rest()).every(Boolean);poke.value.set(q[0],q[1],Math.max(d,-.10),.33);pose.value.set(sat(squash.x,-.24,.34),sx.x,sz.x,sat(egg.x,-.12,.12));ringing.value.set(0,0,since<1.6?amp:0,since);return on}}
}

// ---- 2. the key: a deep lacquered key that lands with a thock ----
function key(L,scene,low,noise){
 const pose=uniform(new T.Vector4(0,0,0,0)),T0=.275,F_=.050,rows=[],n=low?96:192;for(const y of[-.17,-.06,.05,.14,T0-F_-.008])rows.push([ring(.378-(y+.17)*.115,.092,n),y])
 const h1=.378-(T0-F_+.17)*.115;for(let i=0;i<=10;i++){const a=i/10*PI/2,k=F_*(1-Math.cos(a));rows.push([ring(h1-k,.090-k*.62,n),T0-F_+F_*Math.sin(a)])}
 const g=loft(rows,{dish:(x,z)=>-.034*(1-(x*x+z*z)/.080),caps:low?16:34}),move=p=>vec3(p.x,p.y.sub(pose.x).add(p.x.mul(pose.y)).add(p.z.mul(pose.z)),p.z)
 const mark=q=>smoothstep(.0028,-.0028,abs(length(q.xz).sub(.056)).sub(.0125)).mul(step(.2,q.y))
 thing(L,scene,g,{name:'key',move,colour:()=>vec3(.095,.012,.040),glow:({q})=>vec3(1.6,.55,.62).mul(mark(q)).mul(float(1).sub(U.day)).mul(.4),
  paint:({P,N,V,q})=>Fn(()=>{const m=mark(q).toVar(),e=.012,f=p=>texture(noise,p.mul(1.15)).g,p=q.xz.add(vec2(q.y.mul(.7),q.y)),w=vec3(f(p.add(vec2(e,0))).sub(f(p.sub(vec2(e,0)))),0,f(p.add(vec2(0,e))).sub(f(p.sub(vec2(0,e))))).mul(.0085),n=normalize(N.add(w)).toVar(),deep=smoothstep(-.14,.06,P.y).mul(.75).add(.25)
   return vec4(L.lit({P,N,V,colour:mix(vec3(.085,.0085,.036),vec3(.80,.52,.55),m),rough:mix(float(.36),float(.42),m),coat:float(1),coatN:n,ao:deep,glow:vec3(2.6,.9,1.0).mul(m).mul(float(1).sub(U.day))}),1)})()})
 const go=new Spring(7.5,.30),tx=new Spring(8,.3),tz=new Spring(8,.3);let held=false
 return {name:'key',half:.40,round:.12,top:.26,held:()=>held,hover(v){if(!held)go.to=v?-.018:0},
  down(x,z){held=true;go.to=.150;go.kick(1.2);tx.to=sat(x,-.35,.35)*-.16;tz.to=sat(z,-.35,.35)*-.16;return 'thock'},move(x,z){if(held){tx.to=sat(x,-.35,.35)*-.16;tz.to=sat(z,-.35,.35)*-.16}},
  up(){held=false;go.to=0;tx.to=tz.to=0;return 'thock-up'},knock(k=1){go.kick(2.6*k)},
  step(dt){for(const s of[go,tx,tz])s.step(dt);const on=![go,tx,tz].map(s=>s.rest()).every(Boolean);pose.value.set(Math.min(go.x,.168),tx.x,tz.x,0);return on}}
}

// ---- 3. the dial: spun aluminium with a cut edge, twenty-four stops. It carries the sun round ----
function dial(L,scene,low,noise){
 const pose=uniform(new T.Vector4(0,0,0,0)),TOP=.262,R1=.362,cut=[[.352,-.040],[.352,-.004],[.375,.002],...bend(.369,.010,.007,-60,60,3),[.369,.046],[.3665,.0495],[.350,.052],[.350,.064],[.3595,.066],[R1,.0695],[R1,.110],[R1,.150],[R1,.190],[R1,.2235],[.3600,.2262],[.3565,.2275],[.3245,TOP-.0025],[.3225,TOP-.0008],[.3200,TOP],[.30,TOP-.0004],[.25,TOP-.0012],[.18,TOP-.0022],[.10,TOP-.003],[.030,TOP-.0034],[.022,TOP-.0036],[.012,TOP-.0075],[.0004,TOP-.009]],side=new Set;cut.forEach(([r,y],j)=>{if(r===R1)side.add(j)})
 // a coarse straight grip: flat on top, a sharp little valley between
 const NF=78,g=turned(cut,low?NF*6:NF*12,(t,j)=>{if(!side.has(j))return 1;const k=Math.abs(((t/TAU*NF)%1+1)%1-.5)*2;return 1-.040*smooth(.50,1,k)})
 const move=p=>{const xz=spin(p.xz,pose.x);return vec3(xz.x,p.y.sub(pose.y),xz.y)},line=q=>smoothstep(.0025,-.0025,rbox(q.xz.sub(vec2(0,-.236)),vec2(.0105,.060),.0104)).mul(step(.25,q.y))
 thing(L,scene,g,{name:'dial',move,colour:()=>vec3(.60,.58,.57),
  paint:({P,N,V,q})=>Fn(()=>{
   const m=line(q).toVar(),r=length(q.xz).toVar(),face=smoothstep(TOP-.0100,TOP-.0060,q.y).mul(smoothstep(.3215,.3190,r)).mul(smoothstep(.026,.032,r)).mul(float(1).sub(m)).toVar(),d=P.xz.sub(at.dial),rad=normalize(vec3(d.x,0,d.y).add(vec3(1e-5,0,0))).toVar()
   const cutface=smoothstep(.2268,.2282,q.y).mul(smoothstep(.3185,.3215,r)),nv=clamp(dot(N,V),.02,1).toVar(),alu=vec3(.86,.855,.85)
   // the lathe leaves fine rings, and each ring is a tiny mirror that leans in and out: what is seen in them is drawn out along the radius
   const fine=texture(noise,vec2(r.mul(5.1),.37)).b.sub(.5).add(texture(noise,vec2(r.mul(1.7),.71)).b.sub(.5).mul(.8)).toVar(),got=vec3(0).toVar(),all=float(0).toVar(),n=low?7:13
   If(face.greaterThan(.01),()=>{Loop(n,({i})=>{const k=float(i).add(.5).div(n).mul(2).sub(1).toVar(),w=exp(k.mul(k).mul(-2.6)),h=normalize(N.add(rad.mul(k.mul(.52).add(fine.mul(.06))))),R=reflect(V.negate(),h);got.addAssign(L.outside(P,normalize(vec3(R.x,max(R.y,.015),R.z)),float(.16)).mul(w));all.addAssign(w)})})
   const S=U.sun,h=normalize(V.add(S)),T_=cross(vec3(0,1,0),rad),th=dot(T_,h),hr=dot(rad,h),streak=exp(th.mul(th).div(.0016).negate()).mul(exp(hr.sub(fine.mul(.05)).mul(hr.sub(fine.mul(.05))).div(.075).negate())).mul(1.9)
   const sun=L.sunny(P,N).toVar(),E=L.around(P,N).toVar(),turned_=got.div(all.max(.001)).mul(alu).mul(fine.mul(.35).add(1)).add(L.beam(P).mul(sun).mul(streak).mul(alu).mul(max(dot(N,S),0))).add(E.mul(alu).mul(.045))
   const rest=L.lit({P,N,V,colour:mix(mix(vec3(.80,.79,.785),alu,cutface),vec3(.60,.035,.070),m),rough:mix(mix(float(.27),float(.10),cutface),float(.30),m),metal:float(1).sub(m),coat:m,ao:smoothstep(-.05,.10,P.y).mul(.55).add(.45)});return vec4(mix(rest,turned_,face),1)})()})
 const turn=new Spring(9,.42),press=new Spring(9,.4);let held=false,stop=0,last=0,from=0;const STOPS=24
 return {name:'dial',half:.40,round:.40,top:.25,held:()=>held,get stop(){return stop},hover(v){press.to=held?.012:v?-.012:0},
  down(x,z){held=true;press.to=.014;last=Math.atan2(z,x);from=stop*TAU/STOPS;return 'tick'},
  move(x,z){const a=Math.atan2(z,x);let d=a-last;d-=Math.round(d/TAU)*TAU;if(Math.hypot(x,z)<.05)d=0;last=a;from+=d;return this.set(Math.round(from/(TAU/STOPS)))},
  up(){held=false;press.to=0;return null},turn(n){return this.set(stop+n)},set(n){if(n===stop)return null;const way=Math.sign(n-stop);stop=n;turn.to=n*TAU/STOPS;turn.kick(way*2);return 'detent'},knock(k=1){return this.turn(1)},
  start(n){stop=n;turn.to=turn.x=n*TAU/STOPS},get angle(){return turn.x},
  step(dt){turn.step(dt);press.step(dt);const on=![turn,press].map(s=>s.rest()).every(Boolean);pose.value.set(turn.x,press.x,0,0);return on}}
}

// ---- 4. the switch: a heavy bat in a threaded collar. It puts the day out ----
function toggle(L,scene,low,noise){
 const pose=uniform(0),n=low?64:128,PIV=.118
 const plate=turned([[.340,-.004],[.340,.010],...bend(.332,.010,.008,0,90,4),[.20,.018],[.10,.018]],n);plate.userData.part=0
 // the nut: six sides, its corners turned off
 const N6=low?96:180,ap=.228,hex=i=>{const t=i/N6*TAU,k=((t+PI/6)%(PI/3)+PI/3)%(PI/3)-PI/6,r=ap/Math.cos(k);return [t,Math.min(r,ap*1.128)]},nut=(()=>{const rows=[.019,.024,.05,.084].map((y,j)=>Array.from({length:N6},(_,i)=>{const[t,r]=hex(i),q=j?r:r-.004;return [Math.cos(t)*q,Math.min(y,.104-Math.max(0,r-ap*.985)*.62),Math.sin(t)*q]}));rows.push(Array.from({length:N6},(_,i)=>{const[t,r]=hex(i);return [Math.cos(t)*r,.104-Math.max(0,r-ap*.985)*.62,Math.sin(t)*r]}));for(const r0 of[ap*.982,ap*.955,.170])rows.push(Array.from({length:N6},(_,i)=>{const t=i/N6*TAU;return [Math.cos(t)*r0,.104,Math.sin(t)*r0]}))
  const p=[],ix=[];for(const r of rows)for(const v of r)p.push(...v);for(let j=0;j<rows.length-1;j++)for(let i=0;i<N6;i++){const a=j*N6+i,b=j*N6+(i+1)%N6;ix.push(a,a+N6,b,b,a+N6,b+N6)}const flat=made(p,ix).toNonIndexed();flat.computeVertexNormals();flat.setIndex([...Array(flat.attributes.position.count).keys()]);return flat})();nut.userData.part=0
 const thread=[[.162,.09]];for(let i=0;i<5;i++){const y=.108+i*.0135;thread.push([.166,y],[.166,y+.003],[.158,y+.0068],[.158,y+.0098])}thread.push([.164,.178],...bend(.158,.180,.006,0,90,4),[.140,.186],...bend(.138,.178,.008,90,160,3),[.112,.150],[.108,.10],[.09,.07],[.0004,.066]);const collar=turned(thread,n);collar.userData.part=2
 const bat=turned([[.0004,-.055],[.034,-.050],[.060,-.032],[.071,-.004],[.066,.022],[.052,.044],[.043,.066],[.0415,.10],[.0440,.17],[.0500,.25],[.0585,.33],[.0665,.395],[.0705,.430],...bend(0,.446,.0715,-8,90,12).map(([r,y])=>[Math.max(r,.0004),y])],n);bat.userData.part=1
 const g=join([plate,nut,collar,bat]),part=attribute('part','float'),which=varying(part),c=cos(pose),s=sin(pose),isBat=float(1).sub(step(.5,abs(which.sub(1))))
 const move=p=>{const y=p.y,r=vec3(p.x,y.mul(c).sub(p.z.mul(s)).add(PIV),y.mul(s).add(p.z.mul(c)));return mix(p,r,float(1).sub(step(.5,abs(part.sub(1)))))}
 thing(L,scene,g,{name:'toggle',move,colour:()=>mix(vec3(.50,.47,.44),vec3(.66,.62,.58),isBat),
  paint:({P,N,V,q})=>Fn(()=>{const sc=texture(noise,q.xz.mul(vec2(2.2,2.2))).b.sub(.5).mul(.05),bed=smoothstep(.07,.17,q.y).mul(.72).add(.28),inner=smoothstep(.150,.135,length(q.xz)).mul(step(1.5,which)),ao=mix(mix(float(1),bed,inner),smoothstep(-.06,.10,q.y).mul(.7).add(.3),isBat)
   return vec4(L.lit({P,N,V,colour:mix(vec3(.78,.735,.68),vec3(.82,.785,.745),isBat),rough:mix(float(.17),float(.055),isBat).add(sc.mul(isBat.oneMinus())),metal:float(1),ao}),1)})()})
 const tilt=new Spring(6.4,.34,-.42);tilt.to=-.42;let on=true
 return {name:'toggle',half:.38,round:.38,top:.36,held:()=>false,get on(){return on},hover(v){if(tilt.still||Math.abs(tilt.x-tilt.to)<.1)tilt.to=(on?-.42:.42)*(v?.92:1)},
  down(){return this.flip()},flip(v=!on){on=v;tilt.to=on?-.42:.42;tilt.kick(on?-8:8);return on?'switch-on':'switch-off'},up(){return null},knock(k=1){tilt.kick((on?1:-1)*3*k)},
  step(dt){tilt.step(dt);const go=!tilt.rest();pose.value=sat(tilt.x,-.50,.50);return go}}
}

// ---- 5. liquid metal: a pool that rises to meet you and rings when it is touched ----
function metal(L,scene,low){
 const n=low?64:96,h=new Float32Array(n*n),v=new Float32Array(n*n),out=new Uint16Array(n*n*4),half=T.DataUtils.toHalfFloat,R=.404,map=new T.DataTexture(out,n,n,T.RGBAFormat,T.HalfFloatType);map.minFilter=map.magFilter=T.LinearFilter;map.wrapS=map.wrapT=T.ClampToEdgeWrapping;map.needsUpdate=true
 const mask=new Uint8Array(n*n),edge=new Float32Array(n*n),X=i=>(i+.5)/n*2-1;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const r=Math.hypot(X(i),X(j));mask[j*n+i]=r<.985?1:0;edge[j*n+i]=smooth(1,.80,r)}
 const k=low?96:160,g=(()=>{const p=[],ix=[],M=low?32:64;for(let j=0;j<=M;j++){const f=j/M;for(let i=0;i<k;i++){const t=i/k*TAU,r=R*Math.sin(f*PI/2);p.push(Math.cos(t)*r,0,Math.sin(t)*r)}}for(let j=0;j<M;j++)for(let i=0;i<k;i++){const a=j*k+i,b=j*k+(i+1)%k,c=a+k,d=b+k;ix.push(a,b,c,b,d,c)}return made(p,ix)})()
 // four neighbours each way, blended smoothly: the least step in it would show in a mirror
 const field=p=>{const u=p.div(R*2).add(.5).mul(n).sub(.5).toVar(),i=floor(u).toVar(),f=u.sub(i).toVar(),w0=f.oneMinus().pow(3).div(6).toVar(),w1=f.mul(f).mul(f.sub(2)).mul(.5).add(2/3).toVar(),w3=f.mul(f).mul(f).div(6).toVar(),w2=vec2(1).sub(w0).sub(w1).sub(w3).toVar(),g0=w0.add(w1).toVar(),g1=w2.add(w3).toVar(),a=i.sub(.5).add(w1.div(g0)).toVar(),b=i.add(1.5).add(w3.div(g1)).toVar(),t=(x,y)=>texture(map,vec2(x,y).div(n)).level(0);return t(a.x,a.y).mul(g0.x).add(t(b.x,a.y).mul(g1.x)).mul(g0.y).add(t(a.x,b.y).mul(g0.x).add(t(b.x,b.y).mul(g1.x)).mul(g1.y))}
 const dome=r=>pow(max(float(1).sub(pow(min(r.div(R),.9999),3.0)),0),.5).mul(.092).sub(.078)
 const move=p=>{const r=length(p.xz);return vec3(p.x,dome(r).add(texture(map,p.xz.div(R*2).add(.5)).level(0).r.mul(smoothstep(R,R-.05,r))),p.z)}
 thing(L,scene,g,{name:'metal',move,colour:()=>vec3(.60,.59,.585),
  paint:({P,N,V,q})=>Fn(()=>{const r=length(q.xz).toVar(),e=.004,up=field(q.xz).toVar(),in_=smoothstep(R,R-.05,r),d=dome(r.add(e)).sub(dome(max(r.sub(e),0))).div(e*2),way=q.xz.div(max(r,1e-4)),fine=normalize(vec3(way.x.mul(d).add(up.g.mul(in_)).negate(),1,way.y.mul(d).add(up.b.mul(in_)).negate())),M=normalize(mix(fine,N,smoothstep(R-.012,R-.004,r))).toVar()
   return vec4(L.lit({P,N:M,V,colour:vec3(.83,.825,.82),rough:float(.018),metal:float(1),ao:smoothstep(-.080,-.03,P.y).mul(.7).add(.3)}),1)})()})
 let held=false,over=false,px=0,pz=0,lx=0,lz=0,calm=9,pull=0
 const push=(x,z,amount,wide)=>{const s=wide*n/2,ci=(x/R+1)*n/2,cj=(z/R+1)*n/2,m=Math.ceil(s*2.4);for(let j=Math.max(0,cj-m|0);j<Math.min(n,cj+m);j++)for(let i=Math.max(0,ci-m|0);i<Math.min(n,ci+m);i++){const d=((i-ci)**2+(j-cj)**2)/(s*s);v[j*n+i]+=amount*Math.exp(-d)*edge[j*n+i]}}
 return {name:'metal',half:.40,round:.40,top:0,held:()=>held,hover(v,x,z){if(v&&(!over||Math.hypot(x-px,z-pz)>.002))calm=Math.min(calm,.2);over=v;if(v){px=x;pz=z}},
  down(x,z){held=true;px=lx=x;pz=lz=z;push(x,z,-1.9,.26);calm=0;return 'plop'},move(x,z){const d=Math.hypot(x-lx,z-lz);px=x;pz=z;if(d>.02){push(x,z,-Math.min(1.3,d*14),.20);lx=x;lz=z}calm=0},
  up(){held=false;push(px,pz,1.5,.24);calm=0;return 'plop-up'},knock(k=1){push(0,0,-1.7*k,.4);calm=0},
  step(dt){
   pull+=((over&&!held?1:0)-pull)*Math.min(1,dt*6);if(calm>.8&&(over||pull<.01)){return false}const steps=4,q=Math.min(dt,.033)/steps,c2=26**2*(n/96)**2
   for(let s=0;s<steps;s++){
    if(pull>.01)push(px,pz,2.6*pull*q*8,.24);if(held)push(px,pz,-5.5*q*6,.22);let sum=0,cnt=0;for(let i=0;i<n*n;i++)if(mask[i]){sum+=h[i];cnt++}const mean=sum/cnt
    for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){const a=j*n+i;if(!mask[a])continue;const c=h[a],l=mask[a-1]?h[a-1]:c,r=mask[a+1]?h[a+1]:c,u=mask[a-n]?h[a-n]:c,d=mask[a+n]?h[a+n]:c;v[a]+=((l+r+u+d-4*c)*c2-(c)*34-mean*60)*q}
    const f=Math.exp(-q*1.9);for(let i=0;i<n*n;i++)if(mask[i]){v[i]*=f;h[i]=sat(h[i]+v[i]*q,-.055,.11)}}
   let big=0;for(let i=0;i<n*n;i++){const a=Math.abs(v[i]);if(a>big)big=a}if(big<.012)calm+=dt;else calm=0
   const H=(i,j)=>{let a=j*n+i;if(!mask[a]){const f=.96/Math.hypot(X(i),X(j)),ii=sat(Math.round((X(i)*f+1)*n/2-.5),0,n-1),jj=sat(Math.round((X(j)*f+1)*n/2-.5),0,n-1);a=jj*n+ii}return h[a]},w=n/(R*4)
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=(j*n+i)*4;out[a]=half(H(i,j));out[a+1]=half((H(Math.min(i+1,n-1),j)-H(Math.max(i-1,0),j))*w);out[a+2]=half((H(i,Math.min(j+1,n-1))-H(i,Math.max(j-1,0)))*w)}map.needsUpdate=true;return true}}
}

// ---- 6. bubble wrap, on a rose card. When the last one goes they all come back ----
function wrap(L,scene,low,noise){
 const S=.196,spots=[];for(let r=-2;r<=2;r++){const n=5-Math.abs(r)%2;for(let i=0;i<n;i++)spots.push([(i-(n-1)/2)*S*.93,r*S*.815])}
 const N=spots.length,air=uniformArray(spots.map(([x,z],i)=>new T.Vector4(x,z,1,i*.37%1))),n=low?110:230,W_=.445,p=[],ix=[];for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)p.push((i/n*2-1)*W_,0,(j/n*2-1)*W_);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;ix.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2)}
 const g=made(p,ix),rad=.0865,FLOOR=-.034
 // the nearest bubble: where it is, how full, and a number of its own
 const inRow=(xz,row)=>{const odd=row.sub(floor(row.div(2)).mul(2)),count=float(5).sub(odd),col=clamp(floor(xz.x.div(S*.93).add(count.mul(.5))),0,count.sub(1));return air.element(int(row.mul(5).sub(floor(row.div(2))).add(col).add(.5)))}
 const bubble=xz=>{const r=clamp(floor(xz.y.div(S*.815).add(2)),0,3).toVar(),a=inRow(xz,r).toVar(),b=inRow(xz,r.add(1)).toVar(),da=xz.sub(a.xy),db=xz.sub(b.xy);return select(dot(da,da).lessThan(dot(db,db)),a,b)}
 // a dome of film, never quite round, pulled into small creases where it meets the sheet; a popped one is a crumple
 const height=xz=>{const b=bubble(xz).toVar(),d=xz.sub(b.xy).toVar(),r=length(d).toVar(),a=atan(d.y,d.x).toVar(),own=b.w.mul(17).toVar(),R=float(rad).mul(sin(a.mul(2).add(own)).mul(.022).add(sin(a.mul(3).sub(own.mul(2))).mul(.018)).add(1)).toVar(),t=r.div(R).toVar(),full=b.z.max(0).toVar(),gone=float(1).sub(b.z).clamp(0,1).toVar()
  const dome=pow(max(float(1).sub(pow(min(t,1),3.4)),0),.52).mul(.064).mul(full).mul(sin(a.add(own)).mul(t).mul(.05).add(1)),pull=exp(t.sub(1.02).mul(t.sub(1.02)).mul(-46)).mul(sin(a.mul(9).add(own.mul(3))).mul(.55).add(sin(a.mul(5).sub(own)).mul(.45))).mul(.0030).mul(full.mul(.75).add(.25)),film=texture(noise,xz.mul(.62)).r.sub(.5).mul(.012).add(abs(texture(noise,xz.mul(.40).add(.3)).r.sub(.5)).mul(.014)).mul(smoothstep(.9,1.25,t).mul(.85).add(.15))
  const crumple=texture(noise,xz.mul(2.1).add(own)).r.sub(.45).abs().mul(.050).add(sin(a.mul(5).add(b.w.mul(9))).mul(sin(r.mul(60).add(own))).mul(.0055)).mul(smoothstep(1.02,.75,t)).mul(gone);return dome.add(pull).add(film).add(crumple).add(.005)}
 const edge=q=>max(abs(q.x),abs(q.z)),move=p=>vec3(p.x,height(p.xz).mul(smoothstep(W_,W_-.010,edge(p))).add(FLOOR+.002),p.z)
 thing(L,scene,g,{name:'wrap',move,above:false,cast:false,
  paint:({P,N,V,q})=>Fn(()=>{
   const e=.0022,h0=height(q.xz).toVar(),grad=p=>vec2(height(p.add(vec2(e,0))).sub(height(p.sub(vec2(e,0)))),height(p.add(vec2(0,e))).sub(height(p.sub(vec2(0,e))))).div(e*2),d=grad(q.xz).toVar(),M=normalize(vec3(d.x.negate(),1,d.y.negate())).toVar(),nv=clamp(dot(M,V),.02,1).toVar(),S=U.sun
   // the card under it, with the thin shadow of each rim on it and the light its far side gathers
   const at_=P.xz.sub(V.xz.div(max(V.y,.3)).mul(h0)).toVar(),o=at_.sub(at.wrap).toVar(),s=grad(o.add(S.xz.div(S.y).mul(.030))).toVar(),steep=clamp(length(s).mul(.30),0,1).toVar(),card=L.B(at_).rgb.mul(float(1).sub(steep.mul(steep).mul(.42)).add(smoothstep(.15,.7,steep).mul(smoothstep(1,.7,steep)).mul(.22)))
   // two skins: the near one, and the far one seen through it
   const F=float(.075).add(pow(nv.oneMinus(),4).mul(.80)).toVar(),R=reflect(V.negate(),M),M2=normalize(vec3(M.x.mul(-.75),M.y,M.z.mul(-.75))),R2=reflect(V.negate(),M2),thin=exp(float(-.050).div(nv)),b=L.beam(P).mul(L.sunny(P,vec3(0,1,0))).toVar(),in_=smoothstep(.02,.35,length(M.xz))
   const c=card.mul(float(1).sub(F).mul(float(1).sub(F.mul(.6)))).mul(thin).add(L.mirror(P,R,float(.035)).mul(F)).add(L.outside(P,vec3(R2.x,max(R2.y,.02),R2.z),float(.09)).mul(.055).mul(in_)).add(L.open(M).mul(.0085)).add(b.mul(L.glint(M,V,float(.10)).mul(.060).add(L.glint(M2,V,float(.14)).mul(.030).mul(in_)))).toVar()
   return vec4(c,1)})()})
 const st=spots.map((_,i)=>({s:new Spring(7,.28,1),gone:false,seed:i*.37%1}));st.forEach(b=>b.s.to=1);let held=false,back=-1,left=N,under=-1
 const near=(x,z)=>{let b=-1,d=.12;spots.forEach(([X,Z],i)=>{const k=Math.hypot(x-X,z-Z);if(k<d){d=k;b=i}});return b}
 const pop=i=>{const b=st[i];if(b.gone)return null;b.gone=true;b.s.to=0;b.s.kick(-16);b.seed=Math.random();if(!--left)back=0;return 'pop'}
 return {name:'wrap',half:.45,round:.11,top:.05,held:()=>held,get left(){return left},hover(v,x,z){const i=v&&!held?near(x,z):-1;if(i!==under){if(under>=0&&!st[under].gone)st[under].s.to=1;under=i;if(i>=0&&!st[i].gone)st[i].s.to=1.13}},
  down(x,z){held=true;const i=near(x,z);if(i<0)return 'film';return pop(i)??'film'},move(x,z){const i=near(x,z);return i<0?null:pop(i)},up(){held=false;return null},next(){const i=st.findIndex(b=>!b.gone);return i<0?null:pop(i)},
  knock(){st.forEach(b=>!b.gone&&b.s.kick(4))},
  step(dt,say){let on=false;if(back>=0){const was=back;back+=dt;st.forEach((b,i)=>{const t=.75+i*.045;if(was<t&&back>=t){b.gone=false;b.s.to=1;b.s.kick(5);say('fill',.5)}});if(back>.75+N*.045){back=-1;left=st.filter(b=>!b.gone).length}on=true}
   st.forEach((b,i)=>{if(!b.s.rest()){b.s.step(dt);on=true}air.array[i].set(spots[i][0],spots[i][1],b.s.x,b.seed)});return on}}
}

// ---- 7. wool: a tuft of merino you can stroke, every fibre its own. It lies the way you leave it, for a while ----
function wool(L,scene,low){
 const M=32,comb=new Float32Array(M*M*3),out=new Uint16Array(M*M*4),half=T.DataUtils.toHalfFloat,map=new T.DataTexture(out,M,M,T.RGBAFormat,T.HalfFloatType);map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true
 const COUNT=low?14000:92000,SEG=low?6:10,W_=.388,CR=.15,LONG=.150,BASE=-.080;let s=5;const R=()=>(s=s*16807%2147483647)/2147483647
 // the skin it grows from: a low cushion, round at its edges
 const skin=(x,z)=>{const a=Math.abs(x)-W_+CR,b=Math.abs(z)-W_+CR,d=-(Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0)-CR),k=sat(1-d/.13);return BASE+.082*Math.sqrt(1-k*k)},inside=(x,z)=>{const a=Math.abs(x)-W_+CR,b=Math.abs(z)-W_+CR;return Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0)-CR<-.002}
 // it grows in locks, as a fleece does: each lock has its own wave and leans its own way, a little like the ones beside it
 const G=low?13:16,CELL=W_*2.06/G,locks=[];for(let j=0;j<G;j++)for(let i=0;i<G;i++){const x=(i+.5+(j%2-.5)*.45+(R()-.5)*.75-G/2)*CELL,z=(j+.5+(R()-.5)*.75-G/2)*CELL,a=Math.sin(x*9+1)*1.3+Math.cos(z*8-x*4)*1.5+(R()-.5)*1.9;locks.push([x,z,a,.80+R()*.30])}
 const grid=(x,z)=>{let b=0,d=9;const ci=Math.floor(x/CELL+G/2),cj=Math.floor(z/CELL+G/2);for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const a=(cj+j)*G+ci+i;if(ci+i<0||ci+i>=G||cj+j<0||cj+j>=G)continue;const k=Math.hypot(locks[a][0]-x,locks[a][1]-z);if(k<d){d=k;b=a}}return locks[b]}
 const root=new Float32Array(COUNT*4),nor=new Float32Array(COUNT*4),lock=new Float32Array(COUNT*4);for(let i=0;i<COUNT;){const x=(R()*2-1)*W_,z=(R()*2-1)*W_;if(!inside(x,z))continue;const y=skin(x,z),e=.004,nx=(skin(x-e,z)-skin(x+e,z))/(2*e),nz=(skin(x,z-e)-skin(x,z+e))/(2*e),l=Math.hypot(nx,1,nz),k=grid(x+(R()-.5)*.012,z+(R()-.5)*.012),stray=R()<.10?1:0;root.set([x,y,z,LONG*k[3]*(.62+R()*.44)],i*4);nor.set([nx/l,1/l,nz/l,R()],i*4);lock.set([k[0],k[1],k[2],stray?.25:.85+R()*.15],i*4);i++}
 const p=[],ix=[];for(let j=0;j<=SEG;j++)for(const x of[-1,1])p.push(x,j/SEG,0);for(let j=0;j<SEG;j++){const a=j*2;ix.push(a,a+1,a+2,a+2,a+1,a+3)}
 const g=new T.InstancedBufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.setAttribute('root',new T.InstancedBufferAttribute(root,4));g.setAttribute('grow',new T.InstancedBufferAttribute(nor,4));g.setAttribute('lock',new T.InstancedBufferAttribute(lock,4));g.instanceCount=COUNT
 const at_=at.wool,up=lifted('wool'),side=positionGeometry.x,t0=positionGeometry.y,ro=attribute('root','vec4'),gr=attribute('grow','vec4'),lo=attribute('lock','vec4'),way=p=>texture(map,p.div(.90).add(.5)).level(0)
 // where a fibre is, t of the way along it
 const along=(t,w)=>{const lie=min(length(w.xy),1),l=ro.w.mul(float(1).sub(w.z.mul(.60))),n=normalize(gr.xyz.add(vec3(w.x,lie.mul(-.30).sub(w.z.mul(.15)),w.y).mul(1.05))),own=gr.w.mul(TAU),a=lo.z,dir=vec3(cos(a),0,sin(a)),off=vec3(sin(a).negate(),0,cos(a)),t2=t.mul(t)
  const wave_=sin(t.mul(11.5).add(a.mul(2.7)).add(gr.w.mul(.9))).mul(t).mul(.0085).mul(lo.w),bow=t2.mul(.052).mul(float(1).sub(lie.mul(.6)))
  return vec3(ro.x,ro.y.sub(w.z.mul(.030)),ro.z).add(n.mul(l.mul(t).mul(float(1).sub(t.mul(.10))))).add(vec3(lo.x.sub(ro.x),0,lo.y.sub(ro.z)).mul(pow(t,1.4).mul(.50).mul(lo.w))).add(dir.mul(bow)).add(off.mul(wave_)).add(vec3(cos(own),sin(own.mul(3)).mul(.5),sin(own)).mul(t.mul(mix(float(.034),float(.0105),lo.w)))).add(vec3(sin(t.mul(21).add(own.mul(5))),0,cos(t.mul(17).add(own.mul(3)))).mul(t.mul(.0019))).sub(vec3(0,t2.mul(float(1).sub(gr.y)).mul(l).mul(.45),0))}
 const wide=low?.0046:.00195,build=(fat=1)=>Fn(()=>{const w=way(ro.xz).toVar(),a=along(t0,w).toVar(),b=along(t0.add(.05),w).sub(along(t0.sub(.05),w)).normalize().toVar(),P=vec3(a.x.add(at_.x),a.y.add(up),a.z.add(at_.y)).toVar(),x=normalize(cross(b,cameraPosition.sub(P)));return P.add(x.mul(side).mul(wide*fat).mul(float(1).sub(pow(t0,3).mul(.78))))})()
 const P=varying(build()),t=varying(t0),tang=varying(Fn(()=>{const w=way(ro.xz).toVar();return along(t0.add(.05),w).sub(along(t0.sub(.05),w)).normalize()})()),own=varying(gr.w),lockTone=varying(sin(lo.z.mul(37)).mul(.5).add(.5))
 // the light that reaches it, worked out along each fibre: it changes slowly over something this soft
 const shed=varying(Fn(()=>{const w=way(ro.xz).toVar(),a=along(t0,w).toVar(),X=vec3(a.x.add(at_.x),a.y.add(up),a.z.add(at_.y)).toVar(),n=normalize(gr.xyz.add(vec3(0,.35,0)));return L.open(n).mul(clamp(L.shed(vec3(X.x,0,X.z)).g.div(L.open(vec3(0,1,0)).g).mul(1.5),.35,1)).add(L.lamps(X,n))})()),sunlit=varying(Fn(()=>{const w=way(ro.xz).toVar(),a=along(t0,w).toVar(),X=vec3(a.x.add(at_.x),a.y.add(up),a.z.add(at_.y)).toVar();return L.beam(X).mul(L.quick(X,.10)).mul(max(dot(gr.xyz,U.sun).mul(.8).add(.35),0))})())
 const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide});m.fog=false;m.toneMapped=false;m.positionNode=build()
 m.colorNode=Fn(()=>{const V=eye(P),S=U.sun,T_=normalize(tang).toVar(),deep=pow(t,1.15).mul(.86).add(.14).toVar(),sunIn=pow(t,1.7).mul(.93).add(.07),ts=dot(T_,S),tv=dot(T_,V),diff=sqrt(max(float(1).sub(ts.mul(ts)),0)),h=normalize(V.add(S)),th=dot(T_,h),shine=pow(max(float(1).sub(th.mul(th)),0),30),through=pow(clamp(dot(V,S).negate().mul(.5).add(.5),0,1),2.0)
  const tone=mix(vec3(.74,.56,.43),vec3(.945,.885,.81),pow(t,.7)).mul(own.mul(.16).add(.88)).mul(lockTone.mul(.10).add(.95)).toVar();return vec4(tone.mul(sunlit.mul(sunIn).mul(diff.mul(.80).add(through.mul(.9))).add(shed.mul(deep))).div(PI).add(sunlit.mul(sunIn).mul(shine).mul(.030)),1)})()
 const k=new T.Mesh(g,m);k.frustumCulled=false;scene.add(k)
 {const c=new T.MeshBasicNodeMaterial({side:T.DoubleSide});c.fog=false;c.toneMapped=false;{const at=build(low?2:3.4);c.positionNode=at;c.fragmentNode=vec4(varying(at).y,0,0,1)};const few=new T.InstancedBufferGeometry;for(const k in g.attributes)few.setAttribute(k,g.attributes[k]);few.setIndex(g.index);few.instanceCount=Math.round(COUNT*(low?.5:.22));const o=new T.Mesh(few,c);o.frustumCulled=false;L.scenes.cast.add(o)}
 // what its neighbours see of it: one soft cushion as high as the wool stands
 {const rows=[],n=low?64:112;for(const[d,f]of[[0,0],[.03,.42],[.07,.70],[.12,.92],[.17,1]])rows.push([ring(W_+.045-d*.9,CR+.03-d*.5,n),BASE+.02+.185*f]);const c=loft(rows,{dish:()=>0,caps:6});thing(L,scene,c,{name:'wool',seen:false,cast:false,move:p=>{const w=way(p.xz);return vec3(p.x,p.y.sub(w.z.mul(.09).add(min(length(w.xy),1).mul(.045)).mul(smoothstep(0,.1,p.y))),p.z)},colour:()=>vec3(.66,.56,.47)})}
 let held=false,lx=0,lz=0,quiet=9
 const stroke=(x,z,vx,vz,down)=>{for(let j=0;j<M;j++)for(let i=0;i<M;i++){const X=((i+.5)/M-.5)*.90,Z=((j+.5)/M-.5)*.90,k=Math.exp(-((X-x)**2+(Z-z)**2)/.0125);if(k<.01)continue;const a=(j*M+i)*3,l=Math.hypot(vx,vz);if(l>0){const q=Math.min(1,k*l*26);comb[a]+=(vx/l-comb[a])*q;comb[a+1]+=(vz/l-comb[a+1])*q}comb[a+2]=Math.max(comb[a+2],k*down)}}
 return {name:'wool',half:.44,round:.2,top:.14,held:()=>held,hover(v,x,z,vx=0,vz=0){if(v&&Math.hypot(vx,vz)>.002){stroke(x,z,vx,vz,.18);quiet=0;return 'brush'}},
  down(x,z){held=true;lx=x;lz=z;stroke(x,z,0,0,.9);quiet=0;return 'soft'},move(x,z){const vx=x-lx,vz=z-lz;if(Math.hypot(vx,vz)<.004)return null;stroke(x,z,vx,vz,.8);lx=x;lz=z;quiet=0;return 'brush'},up(){held=false;quiet=0;return null},knock(){for(let i=0;i<M*M;i++){comb[i*3]*=.4;comb[i*3+1]*=.4}quiet=0},
  step(dt){if(quiet>=9)return false;quiet+=dt;const a=Math.exp(-dt*.42),b=Math.exp(-dt*(held?.6:3.4));let big=0;for(let i=0;i<M*M;i++){comb[i*3]*=a;comb[i*3+1]*=a;comb[i*3+2]*=b;big=Math.max(big,Math.abs(comb[i*3]),Math.abs(comb[i*3+1]),comb[i*3+2]);out[i*4]=half(comb[i*3]);out[i*4+1]=half(comb[i*3+1]);out[i*4+2]=half(comb[i*3+2])}if(big<.004)quiet=9;map.needsUpdate=true;return true}}
}

// ---- 8. the marble: jade glass in a channel. Let it go and it rolls. It warms the light and cools it ----
function bead(L,scene,low){
 const pose=uniform(new T.Vector4(0,0,0,0)),r=.150,IOR=1.52,g=new T.SphereGeometry(r,low?56:96,low?36:64),rest=r-GROOVE.deep
 const mid=()=>vec3(at.bead.x.add(pose.x),pose.y,at.bead.y),move=p=>vec3(p.x.add(pose.x),p.y.add(pose.y),p.z)
 rays(L,g,()=>{const n=normalGeometry.normalize(),S=U.sun,nl=dot(n,S),c=mid(),v=Fn(()=>{const X=c.add(n.mul(r)).toVar(),D=refract(S.negate(),normalize(n.add(S.mul(max(float(.02).sub(nl),0)))),float(1/IOR)).toVar(),len=max(dot(D,n).mul(-2*r),0).toVar(),Q=X.add(D.mul(len)).toVar(),n2=normalize(Q.sub(c)),O=refract(D,n2.negate(),float(IOR)).toVar(),f=min(Q.y.add(GROOVE.deep*.80).max(0).div(max(O.y.negate(),.08)),1.4),F=pow(float(1).sub(clamp(nl,0,1)),5).mul(.96).add(.04);const E=Q.add(O.mul(f));return vec4(E.x,E.z,len,smoothstep(0,.08,nl).mul(float(1).sub(F)).mul(.92))})().toVar();return {to:v.xy,left:exp(GREEN.mul(v.z).mul(-1.15)).mul(v.w),from:c.add(n.mul(r))}})
 thing(L,scene,g,{name:'bead',move,colour:()=>vec3(.14,.42,.27),glow:()=>U.bead.mul(.5),
  paint:({P,N,V})=>Fn(()=>{
   // in through the near side, across, and out through the far side: what you see is the board, upside down
   const c=mid(),n=normalize(P.sub(c)).toVar(),D=refract(V.negate(),n,float(1/IOR)).toVar(),len=dot(D,n).mul(-2*r).toVar(),Q=P.add(D.mul(len)).toVar(),n2=normalize(Q.sub(c)).toVar(),O=refract(D,n2.negate(),float(IOR)).toVar(),F=L.fresnel(n,V,.043).toVar()
   const f=min(max(Q.y.add(GROOVE.deep*.80),.004).div(max(O.y.negate(),.04)),1.6),low_=L.B(Q.xz.add(O.xz.mul(f)),1).rgb,high=L.outside(P,normalize(vec3(O.x,max(O.y,.01),O.z)),float(.03)),seen=mix(high,low_,smoothstep(.03,-.03,O.y)).toVar()
   // four vanes of coloured glass, twisted along the way it rolls, met by walking across the inside
   const ca=cos(pose.z),sa=sin(pose.z),K_=low?12:28,body=vec3(0).toVar(),thru=float(1).toVar(),S=U.sun,inside=L.beam(c).mul(L.quick(c.add(vec3(0,r,0)),.05)).toVar(),room=L.open(vec3(0,1,0)).toVar()
   Loop(K_,({i})=>{const X=P.add(D.mul(len.mul(float(i).add(.5).div(K_)))).sub(c).div(r).toVar(),y=vec3(X.x.mul(ca).add(X.y.mul(sa)),X.y.mul(ca).sub(X.x.mul(sa)),X.z).toVar(),l=length(y.xy).toVar(),turn=atan(y.y,y.x).add(y.z.mul(1.9)).add(sin(l.mul(3.2)).mul(.55)),k=turn.mul(3/TAU),fr=fract(k),which=floor(k).add(3).toVar(),odd=fract(which.mul(.5)).mul(2),thick=abs(fr.sub(.5)).mul(l).mul(TAU/3),sheet=smoothstep(.044,.026,thick).mul(smoothstep(.76,.66,l.add(y.z.abs().mul(.22)))).mul(smoothstep(.02,.10,l)),stripe=smoothstep(.30,.36,l).mul(smoothstep(.52,.46,l)),tint=mix(mix(vec3(.93,.90,.82),vec3(.05,.40,.25),stripe),mix(vec3(.03,.30,.19),vec3(.62,.07,.13),stripe),odd),d=sheet.mul(11/K_).min(.92)
    body.addAssign(tint.mul(inside.mul(dot(normalize(X.add(1e-4)),S).mul(.30).add(.55)).add(room.mul(X.y.mul(.22).add(.55)))).div(PI).mul(thru).mul(d).mul(exp(GREEN.mul(length(X.sub(D.mul(-1).mul(.0)).sub(P.sub(c).div(r))).mul(r*-.9)))));thru.mulAssign(float(1).sub(d))})
   // (and at night a small light of its own)
   const clear_=seen.mul(exp(GREEN.mul(len.mul(-1.0)))).mul(float(1).sub(F)).add(U.bead.mul(len.div(2*r)).mul(.85)),R=reflect(V.negate(),n),b=L.beam(P).mul(L.sunny(P,n));body.addAssign(U.bead.mul(.35).mul(float(1).sub(thru)))
   // sunlight gathered on the far side of the glass, seen from inside
   const focus=pow(max(dot(n2,S.negate()),0),30).mul(1.5)
   return vec4(body.add(clear_.mul(thru)).add(L.beam(c).mul(focus).mul(vec3(.35,.95,.55)).mul(thru).mul(.16)).add(L.mirror(P,R,float(.02)).mul(F)).add(b.mul(L.glint(n,V,float(.07))).mul(.06)),1)})()})
 let x=0,v=0,held=false,grab=0,lift=new Spring(6,.3);const END=()=>U.run.value+.004
 return {name:'bead',get half(){return [U.run.value+.17,.20]},round:.17,top:.08,held:()=>held,get at(){return (x/END()+1)/2},hover(v_){if(!held)lift.to=v_?.012:0},start(k){x=(k*2-1)*END()},laid(){const k=sat(this.last??.42);x=(k*2-1)*END();v=0},
  down(X){held=true;grab=Math.abs(X-x)<.20?X-x:0;lift.to=.022;if(!grab)v=(X-x)*6;return 'glass'},move(X){const to=sat(X-grab,-END(),END()),was=x;this.want=to;v=(to-x)*30;return null},up(){held=false;lift.to=0;this.want=null;return null},nudge(d){v+=d;return null},knock(k=1){v+=(x>0?-1:1)*1.35*k},want:null,
  step(dt,say){const n=4,h=dt/n,E=END();for(let i=0;i<n;i++){if(held&&this.want!=null)v=(this.want-x)*26;x+=v*h;v*=Math.exp(-h*(held?0:.85));if(Math.abs(x)>E){x=Math.sign(x)*E;if(Math.abs(v)>.12)say('clink',sat(Math.abs(v)/2.2,.15,1));v*=-.62}}
   const roll=Math.abs(v);if(roll<.006)v=0;lift.step(dt);const on=roll>=.006||!lift.rest();pose.value.set(x,rest+Math.max(lift.x,0),-x/r,0);U.beadAt.value.set(at.bead.value.x+x,rest,at.bead.value.y);this.rolling=roll;this.last=(x/E+1)/2;return on}}
}

// ---- 9. hold it and it assembles: a mānuka flower in porcelain, petal by petal ----
function bloom(L,scene,low,noise){
 const PET=5,state=uniformArray(Array.from({length:PET+1},()=>new T.Vector4(0,0,0,0))),LEN=.262
 const petal=k=>{const NU=low?14:30,NV=low?10:22,top=[],bot=[],rnd=Math.sin(k*12.9)*.5
  for(let i=0;i<=NU;i++){const u=.5-.5*Math.cos(Math.PI*i/NU),c=(u-.54)/.46,w=.134*(1+.035*Math.sin(u*5+k))*Math.max(0,1-(2*u-1)**2)**.46*(.52+.48*smooth(-.05,.46,u))+.010*smooth(.12,0,u)
   for(let j=0;j<=NV;j++){const v=Math.sin((j/NV*2-1)*PI/2),e=Math.max(Math.abs(v),smooth(.80,1,u)),z=v*w*(1+.020*Math.sin(u*14+k*2)*Math.abs(v)),o=w/.128,x=u*LEN*(1+.010*Math.sin(v*4+k)*smooth(.6,.9,u)*o)
    const y=.052*u*u-.016*u+.055*(z/.128)**2*smooth(0,.5,u)+(.0060*Math.sin(v*7.5+rnd*4)+.0035*Math.sin(v*12+k))*smooth(.45,.9,u)*o,th=.0062*Math.sqrt(Math.max(0,1-e**5))*smooth(-.1,.25,u)+.0004;top.push(x,y+th,z);bot.push(x,y-th,z)}}
  const n=top.length/3,p=[...top,...bot],ix=[],w=NV+1;for(let i=0;i<NU;i++)for(let j=0;j<NV;j++){const a=i*w+j;ix.push(a,a+1,a+w,a+1,a+w+1,a+w,a+n,a+w+n,a+1+n,a+1+n,a+w+n,a+w+1+n)}
  const g=made(p,ix),N=g.attributes.normal,weld=(a,b)=>{const x=N.getX(a)+N.getX(b),y=N.getY(a)+N.getY(b),z=N.getZ(a)+N.getZ(b),l=Math.hypot(x,y,z)||1;for(const i of[a,b])N.setXYZ(i,x/l,y/l,z/l)};for(let i=0;i<=NU;i++)for(const j of[0,NV])weld(i*w+j,i*w+j+n);for(let j=0;j<=NV;j++)for(const i of[0,NU])weld(i*w+j,i*w+j+n);return g}
 const parts=[];for(let k=0;k<PET;k++){const g=petal(k);g.userData.part=k;parts.push(g)}
 // the middle: a low cup, a ring of stamens bowed outwards, each with its anther
 const heart=turned([[.074,-.020],[.074,.004],...bend(.066,.006,.008,0,90,4),...bend(.040,.014,.016,150,200,2).map(([r,y])=>[r+.012,y]),[.030,.006],...bend(0,-.006,.030,40,90,5).map(([r,y])=>[Math.max(r,.0004),y])],low?36:72);heart.userData.part=5;parts.push(heart)
 {const NS=low?18:30;for(let i=0;i<NS;i++){const a=(i+.35*Math.sin(i*7))/NS*TAU,tall=.050+.016*Math.sin(i*3.1),far=.040+.012*Math.sin(i*5.3),p=[],ix=[],S=low?5:8,Q=6,pt=t=>[.056+far*t*t,.004+tall*Math.sin(t*1.75)/Math.sin(1.75)*1,0];for(let j=0;j<=S;j++){const t=j/S,[x,y]=pt(t),r=.0031-.0012*t;for(let q=0;q<Q;q++){const b=q/Q*TAU;p.push(x+Math.cos(b)*r*.7,y+Math.cos(b)*r*.7,Math.sin(b)*r)}}for(let j=0;j<S;j++)for(let q=0;q<Q;q++){const A=j*Q+q,B=j*Q+(q+1)%Q;ix.push(A,B,A+Q,B,B+Q,A+Q)}const f=made(p,ix);f.rotateY(-a);f.userData.part=7;parts.push(f);const[x,y]=pt(1),b=new T.SphereGeometry(.0088,low?7:12,low?5:8);b.scale(.72,.62,1);b.rotateX(i*1.3);b.translate(x,y+.003,0);b.rotateY(-a);b.userData.part=6;parts.push(b)}}
 const g=join(parts),part=attribute('part','float'),which=varying(part)
 const move=p1=>{const k=min(part,float(PET)),s=state.element(int(k.add(.5))).toVar(),a=k.mul(TAU/PET).sub(TAU/4),tw=s.x.mul(sin(k.mul(2.4).add(.6)).mul(.32)),m=LEN*.52,p0=vec3(p1.x.sub(m),p1.y,p1.z).toVar(),p2=vec3(p0.x.mul(cos(tw)).sub(p0.z.mul(sin(tw))).add(m),p0.y.add(p0.z.mul(s.x.oneMinus().mul(.15))),p0.x.mul(sin(tw)).add(p0.z.mul(cos(tw)))).toVar(),ct=cos(s.y),st=sin(s.y),x=p2.x.mul(ct).sub(p2.y.mul(st)).add(mix(float(.046),float(.158),s.x)).toVar(),y=p2.x.mul(st).add(p2.y.mul(ct)).add(s.z),c=cos(a),z=sin(a),leaf=vec3(x.mul(c).sub(p2.z.mul(z)),y,x.mul(z).add(p2.z.mul(c)))
  return mix(leaf,vec3(p1.x.mul(s.w),p1.y.mul(s.w).add(s.z),p1.z.mul(s.w)),step(4.5,part))}
 const tone=q=>{const u=q.x.div(LEN),blush=mix(vec3(.62,.16,.235),vec3(.865,.815,.79),smoothstep(-.02,.40,u.add(abs(q.z).mul(.9))));return select(which.lessThan(4.5),blush,select(which.lessThan(5.5),mix(vec3(.17,.20,.06),vec3(.26,.025,.055),smoothstep(.024,.048,length(q.xz))),select(which.lessThan(6.5),vec3(.24,.030,.060),vec3(.80,.42,.44))))}
 thing(L,scene,g,{name:'bloom',move,colour:({q})=>tone(q),more:{side:T.DoubleSide},
  paint:({P,N,V,q})=>Fn(()=>{
   const n0=select(dot(N,V).lessThan(0),N.negate(),N).toVar(),leaf=float(1).sub(step(4.5,which)).toVar(),u=q.x.div(LEN).toVar(),fan=atan(q.z,q.x.add(.035)).toVar(),warp=texture(noise,vec2(q.x,q.z).mul(1.3)).r.sub(.5).mul(.16),lines=sin(fan.add(warp).mul(44)).mul(.62).add(sin(fan.add(warp.mul(1.4)).mul(97)).mul(.38)).toVar(),vein=lines.mul(smoothstep(.04,.22,u)).mul(smoothstep(1.02,.62,u)).mul(leaf).toVar(),across=normalize(cross(n0,normalize(vec3(P.x.sub(at.bloom.x),.02,P.z.sub(at.bloom.y))))),n=normalize(n0.add(across.mul(vein.mul(.060)))).toVar(),c=tone(q).mul(vein.mul(.030).add(1)).toVar(),S=U.sun
   // thin porcelain: the light behind it comes through, warm
   const thin=smoothstep(.0,.9,u).mul(.55).add(.25).mul(leaf),behind=L.beam(P).mul(L.sunny(P,n.negate())).mul(max(dot(n,S.negate()),0)).add(L.open(n.negate()).mul(.30)).mul(c).mul(vec3(1.0,.80,.72)).mul(thin).mul(.30).div(PI)
   return vec4(L.lit({P,N:n,V,colour:c,rough:mix(float(.42),float(.40),leaf),coat:mix(float(.35),float(.75),leaf),coatN:normalize(mix(n0,n,.35)),glow:behind}),1)})()})
 const sp=Array.from({length:PET},()=>({x:new Spring(5.4,.38,1)}));sp.forEach(s=>s.x.to=1);const mid=new Spring(6,.3,0);let held=false,t=0,done=0,rest=0,alone=0
 const place=()=>{for(let k=0;k<PET;k++){const e=Math.max(sp[k].x.x,-.10),q=sat(e,-.2,1.2);state.array[k].set(q,lerp(.30,.07,sat(q)),-.047+.105*Math.max(0,q*(1-q))*4+(1-sat(q))*(.020+(k%2)*.004),1)}const m=mid.x;state.array[PET].set(0,0,-.052+.030*Math.min(1.2,m),.90+.16*m)};place()
 return {name:'bloom',half:.42,round:.42,top:.05,held:()=>held,get done(){return done>PET},hover(v){if(!held&&done===0)sp.forEach(s=>s.x.to=v?.93:1)},
  down(){held=true;alone=0;if(done>PET){mid.kick(5);return 'again'}t=Math.max(t,done*.17);return 'soft'},move(){},up(){held=false;return null},knock(k=1){if(done>PET)mid.kick(3*k)},
  step(dt,say){let on=false;if(done>PET&&!held&&(alone+=dt)>40){done=PET;mid.to=0;t=0}if(held&&done<=PET){on=true;t+=dt;while(done<=PET&&t>=.10+done*.17){if(done<PET){sp[done].x.to=0;sp[done].x.kick(-7);say('lock',.75+done*.06)}else{mid.to=1;mid.kick(6);say('home',1)}done++}}
   if(!held&&done>0&&done<=PET){rest+=dt;on=true;if(rest>.22){rest=0;done--;t=done*.17;sp[done].x.to=1}}else rest=0
   for(let k=0;k<PET;k++){const s=sp[k].x;if(!s.rest()){s.step(dt);on=true}}if(!mid.rest()){mid.step(dt);on=true}place();return on}}
}

export function all(L,scene,low,only,noise){const F={jelly,toggle,dial,key,metal,wrap,wool,bead,bloom},o={};for(const n of Object.keys(F))if(!only||only.includes(n))o[n]=F[n](L,scene,low,noise);return o}
