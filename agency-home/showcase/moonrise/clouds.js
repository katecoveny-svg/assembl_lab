// Clouds with real volume. Towers are grown from rising thermals, turned into one distance field, lit by marching towards the
// moon through that field, and then drawn into a wide picture of the sky, a strip at a time so no frame carries the cost.
// Method and growth after Phenomena's cloudscape by pradeepxkapoor (MIT), rewritten here in TSL for moonlight.
import * as T from 'three/webgpu'
import {Fn,If,Loop,Break,Continue,vec2,vec3,vec4,ivec3,uvec2,uvec3,float,int,uint,uniform,uniformArray,texture,texture3D,textureStore,instanceIndex,mix,smoothstep,exp,max,min,pow,sin,cos,abs,floor,fract,dot,normalize,length,sqrt,clamp,hash,atan,select} from 'three/tsl'

const LO=[-34,0,-50],HI=[34,8.5,-7],WIDE=2.2,HIGH=.62,BEND=.62
function grow(rnd,{x,z,base,top,radius,turrets=9,buds=6,least=.20}){
 const out=[],H=top-base
 const bud=(a,b,c,r,depth)=>{out.push([a,b,c,r]);if(depth)for(let i=0;i<buds;i++){const t=rnd()*6.283,el=-.2+1.15*rnd(),q=Math.sqrt(Math.max(0,1-el*el)),k=r*(.32+.24*rnd()),d=r*(.8+.12*rnd());if(k>=least)bud(a+Math.cos(t)*q*d,b+el*d,c+Math.sin(t)*q*d,k,depth-1)}}
 for(let j=0;j<turrets;j++){
  const d=j?.35+.65*Math.sqrt(j/turrets):0,a=j*2.4+rnd()*.8,h=H*(j?Math.max(.16,(1-.78*d**1.3)*(.7+.45*rnd())):1),r0=Math.min(radius*(.46-.1*d)*(.85+.3*rnd()),h*.55),n=Math.max(1,Math.ceil((h-r0*1.2)/(r0*.62))+1)
  for(let i=0;i<n;i++){const s=n>1?i/(n-1):0,y=r0*.3+(h-r0*1.25)*s,r=r0*(1.12-.32*s)*(.88+.24*rnd()),k=r0*.32;bud(x+Math.cos(a)*d*radius+(rnd()-.5)*k,base+y,z+Math.sin(a)*d*radius+(rnd()-.5)*k,r,2)}
 }
 return out.filter(b=>!out.some(c=>c[3]>b[3]&&Math.hypot(b[0]-c[0],b[1]-c[1],b[2]-c[2])+b[3]*.55<c[3]))
}
// azimuth from straight ahead (degrees, right is positive), distance, base, top, radius (km)
const SKY=[[22,29,1.3,5.7,4.4],[31,33,1.3,4.6,4.2],[12,36,1.3,4.4,4.4],[17,21,1.3,2.5,2.2],[3,42,1.3,3.9,4.6],[-6,33,1.3,2.7,3.0],[-14,43,1.3,4.5,4.8],[-24,36,1.3,4.9,4.6],[-33,29,1.3,3.7,3.6],[-19,25,1.3,2.2,2.0],[-43,34,1.3,4.6,4.4],[41,28,1.3,4.0,3.8],[50,34,1.3,4.8,4.4],[-54,30,1.3,3.9,3.8],[7,27,1.3,2.0,1.7]]

export function cumulus(renderer,moon,low){
 let seed=77;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647
 const blobs=SKY.flatMap(([a,d,base,top,radius])=>grow(rnd,{x:Math.sin(a*Math.PI/180)*d,z:-Math.cos(a*Math.PI/180)*d,base,top,radius,turrets:low?7:9,buds:low?4:6,least:low?.36:.27}))
 const N=low?48:64,F=low?[208,40,128]:[320,56,200],G=F.map(x=>x>>1),W=low?1536:3072,H=low?384:768
 const store3=(w,h,d,type=T.HalfFloatType,wrap=T.ClampToEdgeWrapping)=>{const t=new T.Storage3DTexture(w,h,d);t.format=T.RGBAFormat;t.type=type;t.wrapS=t.wrapT=t.wrapR=wrap;t.magFilter=t.minFilter=T.LinearFilter;t.generateMipmaps=false;return t}
 const grain=store3(N,N,N,T.UnsignedByteType,T.RepeatWrapping),field=store3(...F),light=store3(...G)
 const pages=[0,1].map(()=>{const t=new T.StorageTexture(W,H);t.type=T.HalfFloatType;t.magFilter=t.minFilter=T.LinearFilter;t.generateMipmaps=false;return t})
 const lo=vec3(...LO),span=vec3(...HI.map((x,i)=>x-LO[i])),drift=uniform(0),strip=uniform(0),k=uniform(2),aim=uniform(new T.Vector3(0,.2,-1)),spin=uniform(0),slab0=uniform(0),SL=8
 const at3=(w,h)=>{const i=instanceIndex;return uvec3(i.mod(uint(w)),i.div(uint(w)).mod(uint(h)),i.div(uint(w*h)))}

 // Billowing noise: round bumps meeting in creases at three sizes, and a soft fourth channel.
 const pick=(c,n,s)=>{const w=c.add(n*4).mod(int(n)),q=uint(w.x.add(w.y.mul(n)).add(w.z.mul(n*n)).add(s*7919));return q}
 const bump=(p,n,s)=>{const q=p.mul(n),i=floor(q),f=fract(q),m=float(9).toVar()
  Loop(27,({i:j})=>{const o=vec3(float(j.mod(3)).sub(1),float(j.div(3).mod(3)).sub(1),float(j.div(9)).sub(1)),e=pick(ivec3(i.add(o)),n,s).toVar(),r=o.add(vec3(hash(e),hash(e.add(40009)),hash(e.add(80021)))).sub(f);m.assign(min(m,dot(r,r)))})
  return clamp(float(1).sub(m),0,1)}
 const soft=(p,n,s)=>{const q=p.mul(n),i=floor(q),f=fract(q),u=f.mul(f).mul(f.mul(-2).add(3)),c=(x,y,z)=>hash(pick(ivec3(i.add(vec3(x,y,z))),n,s))
  return mix(mix(mix(c(0,0,0),c(1,0,0),u.x),mix(c(0,1,0),c(1,1,0),u.x),u.y),mix(mix(c(0,0,1),c(1,0,1),u.x),mix(c(0,1,1),c(1,1,1),u.x),u.y),u.z)}
 const makeGrain=Fn(()=>{const g=at3(N,N),p=vec3(g).add(.5).div(N)
  const f=soft(p,4,51).mul(.5).add(soft(p,8,61).mul(.28)).add(soft(p,16,71).mul(.15)).add(soft(p,32,81).mul(.07))
  textureStore(grain,g,vec4(bump(p,4,11),bump(p,8,23),bump(p,16,37),f)).toWriteOnly()})().compute(N*N*N)
 const tex=(p,l=0)=>texture3D(grain,p).level(l)

 const list=uniformArray(blobs.map(b=>new T.Vector4(...b)),'vec4')
 const makeField=Fn(()=>{const g0=at3(F[0],F[1]),g=uvec3(g0.x,g0.y,g0.z.add(uint(slab0))),p=lo.add(vec3(g).add(.5).div(vec3(...F)).mul(span)),a=tex(p.div(5.3)),e=tex(p.div(11.7).add(.37))
  const q=p.add(vec3(a.a,e.a,e.g).sub(vec3(.5,.5,.6)).mul(vec3(.95,.55,.95))),d=float(99).toVar(),K=.30
  Loop(blobs.length,({i})=>{const b=list.element(i),x=length(q.sub(b.xyz)).sub(b.w),h=max(float(K).sub(abs(d.sub(x))),0).div(K);d.assign(min(d,x).sub(h.mul(h).mul(K*.25)))})
  // Flat bases, where the air cools enough to condense.
  const base=float(1.35).sub(e.a.sub(.5).mul(.12)).sub(p.y),h=max(float(.22).sub(abs(d.sub(base))),0).div(.22);d.assign(max(d,base).add(h.mul(h).mul(.055)))
  d.subAssign(a.r.sub(.62).mul(.46).add(a.g.sub(.62).mul(.34)).add(a.b.sub(.62).mul(.16)).add(e.g.sub(.62).mul(.42)).mul(smoothstep(1.6,.6,abs(d))))
  textureStore(field,g,vec4(d,0,0,1)).toWriteOnly()})().compute(F[0]*F[1]*F[2]/SL)
 const inside=p=>p.sub(lo).div(span),far=p=>texture3D(field,inside(p)).level(0).r
 const thick=(p,d,first,n,rise)=>{const t=float(0).toVar(),dt=float(first).toVar(),s=float(0).toVar()
  Loop(n,()=>{t.addAssign(dt);const u=inside(p.add(d.mul(t)));If(u.y.greaterThan(1).or(u.x.lessThan(0)).or(u.x.greaterThan(1)).or(u.z.lessThan(0)).or(u.z.greaterThan(1)),()=>{Break()});s.addAssign(smoothstep(.03,-.10,texture3D(field,u).level(0).r).mul(dt));dt.mulAssign(rise)});return s.mul(42)}
 const makeLight=Fn(()=>{const g0=at3(G[0],G[1]),g=uvec3(g0.x,g0.y,g0.z.add(uint(slab0))),p=lo.add(vec3(g).add(.5).div(vec3(...G)).mul(span)),sun=thick(p,aim,.10,14,1.28)
  const v=exp(thick(p,vec3(0,1,0),.15,6,1.6).mul(-.09)).mul(.5).add(exp(thick(p,vec3(.7,.6,.35),.2,5,1.7).mul(-.09)).mul(.25)).add(exp(thick(p,vec3(-.7,.6,.35),.2,5,1.7).mul(-.09)).mul(.25))
  textureStore(light,g,vec4(sun,v,0,1)).toWriteOnly()})().compute(G[0]*G[1]*G[2]/(SL/2))

 const hg=(c,g)=>{const q=g.mul(g);return float(1).sub(q).div(pow(max(float(1).add(q).sub(g.mul(c).mul(2)),.0001),1.5)).mul(1/12.566)}
 // Light that has bounced once, twice, many times: each order spreads wider and is absorbed less (Wrenninge).
 const scatter=(od,c)=>{let s=float(0),a=1,b=1,j=1;for(let i=0;i<4;i++){s=s.add(exp(od.mul(-a)).mul(b).mul(mix(hg(c,float(.80*j)),hg(c,float(-.22*j)),.30)));a*=.42;b*=.55;j*=.55}return s}
 const steps=low?70:120,tiles=low?48:96,tile=W/tiles
 const render=pages.map(page=>Fn(()=>{
  const x=uint(strip.mul(tile)).add(instanceIndex.mod(uint(tile))),y=instanceIndex.div(uint(tile)),uv=vec2(float(x).add(.5).div(W),float(y).add(.5).div(H))
  const az=uv.x.sub(.5).mul(WIDE),dy=pow(uv.y,1/BEND).mul(HIGH),flat=sqrt(float(1).sub(dy.mul(dy))),d=vec3(sin(az).mul(flat),dy,cos(az).negate().mul(flat)).toVar(),o=vec3(drift,0,0)
  const inv=vec3(1).div(d.add(vec3(1e-5))),a=lo.sub(o).mul(inv),b=lo.add(span).sub(o).mul(inv),near=min(a,b),away=max(a,b),t=max(max(near.x,near.y),max(near.z,0)).toVar(),end=min(away.x,min(away.y,away.z))
  const c=dot(d,aim),jitter=hash(x.add(y.mul(uint(W)))),L=vec3(0).toVar(),Tr=float(1).toVar(),fp=float(WIDE/W),dist=float(0).toVar(),mass=float(0).toVar()
  t.addAssign(jitter.mul(.03))
  Loop(steps,()=>{
   If(t.greaterThanEqual(end).or(Tr.lessThan(.01)),()=>{Break()})
   const p=o.add(d.mul(t)),f=far(p).toVar(),st=max(float(.014),t.mul(fp).mul(1.15)).toVar()
   If(f.greaterThan(.26),()=>{t.addAssign(max(f.sub(.19).mul(.85),st))}).Else(()=>{
    // Billows too small for the volume are carved in as the eye gets close to the surface.
    const n1=tex(p.div(1.13)),w=tex(p.zxy.div(3.9).add(.2)).a,wisp=smoothstep(.46,.66,w).mul(.85),r=f.sub(n1.r.sub(.62).mul(.22).add(n1.g.sub(.62).mul(.17)).add(n1.b.sub(.62).mul(.10))).add(n1.a.sub(.45).mul(.22).mul(wisp)).toVar()
    If(r.lessThan(.10),()=>{const n2=tex(p.yzx.div(.29).add(n1.a.mul(.35)));r.subAssign(n2.r.sub(.62).mul(.055).add(n2.g.sub(.62).mul(.036)).add(n2.b.sub(.62).mul(.02)))})
    If(r.greaterThanEqual(0),()=>{t.addAssign(max(r.mul(.7),st))}).Else(()=>{
     const rho=smoothstep(0,mix(float(.036),float(.22),wisp),r.negate()).mul(mix(float(1),float(.45),wisp)),s=rho.mul(42),dt=st.mul(Tr.oneMinus().mul(2.5).add(1))
     const l=texture3D(light,inside(p.add(aim.mul(.16)))).level(0),od=l.r.add(smoothstep(.02,-.10,far(p.add(aim.mul(.05))).sub(.02)).mul(1.1)).add(smoothstep(0,-.12,r.add(.02)).mul(.7))
     const powder=float(1).sub(exp(max(od,s.mul(.045)).mul(-1.6)).mul(c.mul(-.5).add(.5)).mul(.5)),slab=float(.075).div(od.mul(.10).add(1)).mul(float(1).sub(exp(od.mul(-.6)).mul(.7)))
     const lit=scatter(od,c).mul(powder).add(hg(c,float(.93)).mul(exp(od.mul(-1.1))).mul(.30)).add(slab)
     const S=vec3(.60,.76,1).mul(lit).mul(k).add(vec3(.0060,.0150,.0400).mul(l.g.mul(sqrt(l.g)).mul(1.3)))
     const e=exp(s.mul(dt).negate()),q=Tr.mul(e.oneMinus());L.addAssign(S.mul(q));dist.addAssign(t.mul(q));mass.addAssign(q);Tr.mulAssign(e);t.addAssign(dt)
    })
   })
  })
  // Sea air softens the far ones into the sky.
  const reach=dist.div(max(mass,.0001)),clear=exp(reach.mul(-.017)).mul(smoothstep(.006,.05,dy)),cover=Tr.oneMinus().mul(clear)
  textureStore(page,uvec2(x,y),vec4(L.mul(clear),cover)).toWriteOnly()
 })().compute(tile*H))

 const A=texture(pages[0]),B=texture(pages[1]),fade=uniform(0),shown=uniform(0)
 // Clouds in a direction: their light, and how much of the sky they hide.
 const seen=Fn(([d])=>{const u=vec2(atan(d.x,d.z.negate()).sub(spin).div(WIDE).add(.5),pow(clamp(d.y.div(HIGH),.0001,1),BEND)),edge=smoothstep(0,.06,u.x).mul(smoothstep(1,.94,u.x)).mul(smoothstep(1,.90,u.y));return mix(A.sample(u).level(0),B.sample(u).level(0),fade).mul(edge).mul(shown)})
 // The same clouds as rough water sees them: spread out, with no hard bright rims to glitter.
 const soft2=Fn(([d])=>{const s=vec4(0).toVar();for(const[a,b]of[[0,.02],[.03,.055],[-.03,.055],[.015,.10],[-.015,.10]]){const q=seen(normalize(d.add(vec3(a,b,0))));s.addAssign(vec4(min(q.rgb,vec3(.10)),q.a).mul(.2))}return s})
 let made=0,turn=0,part=0,passes=0,hold=0
 return {seen,calm:soft2,shown,fade,strength:k,count:blobs.length,
  // One strip a frame. When a new picture is whole it fades in over the old one, so the clouds never jump.
  step(dt,all=false){
   if(all&&passes)return
   while(made<=SL*1.5){
    if(made===0)renderer.compute(makeGrain)
    else if(made<=SL){slab0.value=(made-1)*F[2]/SL;renderer.compute(makeField)}
    else{slab0.value=(made-1-SL)*G[2]/(SL/2);renderer.compute(makeLight)}
    made++;if(!all)return
   }
   if(passes&&low)return void(shown.value=Math.min(1,shown.value+dt*.8))
   if(passes)shown.value=Math.min(1,shown.value+dt*.8)
   if(hold>0){hold-=dt;const g=turn?1:0;fade.value+=(g-fade.value)*Math.min(1,dt*1.4);if(hold>0)return;fade.value=g;turn^=1}
   if(part===0)drift.value+=passes?.012:0
   const n=all?tiles:passes?1:3
   for(let i=0;i<n&&part<tiles;i++){strip.value=part++;renderer.compute(render[turn])}
   if(part>=tiles){part=0;passes++;if(passes===1){fade.value=turn;turn^=1}else hold=4}
   if(all)shown.value=1
  },
  // The tallest tower always stands in front of the moon, whatever shape the screen is.
  relight(){const m=moon.value,home=.319,turned=Math.atan2(m.x,-m.z)-home,flat=Math.hypot(m.x,m.z);if(passes&&Math.abs(m.y-aim.value.y)<.02&&Math.abs(turned-spin.value)<.02)return
   spin.value=turned;aim.value.set(Math.sin(home)*flat,m.y,-Math.cos(home)*flat);made=Math.min(made,SL+1);part=0;if(passes){passes=0;turn=0;hold=0;fade.value=1}},
  dispose(){for(const t of[grain,field,light,...pages])t.dispose()}}
}
