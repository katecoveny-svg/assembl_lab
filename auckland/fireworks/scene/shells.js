// Fireworks. Every star's place is worked out from the moment its shell broke: thrown out, held back by the air, pulled down and carried off by
// the wind. Nothing is stored from one frame to the next, so any moment of a show can be drawn by itself. Each star is a ribbon that follows its
// own way back in time, so a trail bends where the star slowed and fell.
import * as T from 'three/webgpu'
import {Fn,If,float,int,uint,vec2,vec3,vec4,uniform,uniformArray,varyingProperty,attribute,instanceIndex,cameraProjectionMatrix,cameraViewMatrix,hash,mix,smoothstep,step,max,min,pow,exp,sqrt,sin,cos,floor,fract,clamp,length,normalize,cross,abs,select,texture} from 'three/tsl'

const K=6
// what a slot holds: where and when it broke, two colours with how far it reaches and how long it burns, how it flies, and how it is drawn
export const BALL=0,RING=1,PALM=2,FLOWER=3,CLIMB=4,SPLIT=5

function ribbon(SEG){
 const p=[],ix=[],cols=SEG+2;for(let i=0;i<cols;i++){const cap=i===cols-1?1:0,s=cap?1:i/SEG;p.push(s,-1,cap,s,1,cap)}
 for(let i=0;i<cols-1;i++){const a=i*2;ix.push(a,a+2,a+3,a,a+3,a+1)}
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.instanceCount=0;return g
}
const added=()=>{const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor});m.fog=false;return m}

/** The light of a ribbon: a hot head, a trail that thins and cools behind it, and grains that run down it. */
const burn=(ink,at,more,clock)=>Fn(()=>{
 const back=clamp(float(1).sub(at.x.div(max(at.z,.001))),0,1),side=clamp(abs(at.y).div(max(more.x,.05)),0,8),behind=step(0,at.x)
 const taper=clamp(more.y,0,1),glitter=clamp(more.z,0,1)
 const index=floor(more.w.mul(8059)).add(8706)
 const grain=hash(floor(at.x.div(1.27)).add(index).toUint())
 const twinkle=hash(floor(at.x.div(2.6)).add(index).add(floor(clock.mul(11)).mul(39)).toUint())
 const gaps=grain.mul(grain).mul(twinkle.mul(1.36).add(.64)).toVar()
 const track=mix(float(.79).add(gaps.mul(.58)),float(.12).add(gaps.mul(2.6)),glitter)
 const dist=side.mul(side)
 const filament=exp(dist.mul(-3.6)).mul(track).add(exp(dist.mul(-.92)).mul(.14))
 const trail=behind.mul(filament).mul(pow(back,1.02)).mul(taper)
 const r=length(vec2(at.x,at.y)).div(max(at.w,.3)),core=exp(r.mul(r).mul(-1.92)),hot=core.mul(core),top=max(ink.r,max(ink.g,ink.b))
 const roll=mix(vec3(1,.58,.25),vec3(1),smoothstep(.15,.97,back))
 const veil=exp(r.mul(r).mul(-.54)).mul(.11)
 return vec4(ink.mul(roll.mul(trail.mul(.75)).add(core.mul(1.05)).add(veil)).add(vec3(1,.94,.84).mul(hot).mul(top).mul(.56)),0)
})()

/** Puts one ribbon corner on the screen. `where` gives a star's place at an age. */
function lay(where,{age,back,size,res,lens,dot_}){
 const s=attribute('position','vec3'),pv=cameraProjectionMatrix.mul(cameraViewMatrix),clip=p=>pv.mul(vec4(p,1)),scr=c=>c.xy.div(c.w).mul(res).mul(.5)
 const cH=clip(where(age)).toVar(),cT=clip(where(age.sub(back))).toVar(),sH=scr(cH).toVar(),sT=scr(cT).toVar(),len=max(length(sH.sub(sT)),.001).toVar()
 const u=clamp(s.x,0,1),ts=age.sub(back.mul(u.oneMinus())).toVar(),dt=max(back.div(12),.004),c0=clip(where(ts)).toVar(),fore=step(.5,u),c1=clip(where(ts.add(mix(dt,dt.negate(),fore)))).toVar()
 const p0=scr(c0).toVar(),p1=scr(c1).toVar(),d0=mix(p1.sub(p0),p0.sub(p1),fore).toVar()
 const raw=size.mul(lens).div(max(cH.w,1)).mul(.5).toVar(),lo=dot_.mul(.8),w=clamp(raw,lo,dot_.mul(2.6)).toVar(),small=min(float(1),pow(clamp(raw.div(lo),0,1),1.2)).toVar()
 // a star that is hardly moving has no trail, so its ribbon reaches back far enough to hold a whole round point
 // (and one direction for all its corners: the path's own would be nothing but rounding)
 const moving=clamp(len.sub(w).div(w.mul(3)),0,1).toVar(),dl=length(d0),dir=select(dl.greaterThan(.0005).and(moving.greaterThan(.98)),d0.div(max(dl,.0005)),normalize(sH.sub(sT).add(vec2(0,.0001)))).toVar(),nrm=vec2(dir.y.negate(),dir.x)
 const tail=select(u.lessThan(.001),w.mul(2.6).mul(moving.oneMinus()),float(0)).toVar()
 const taper=w.mul(u.mul(u).mul(.74).add(.26)).toVar(),hw=mix(w.mul(2.6),select(s.z.greaterThan(.5).or(u.greaterThan(.999)),w.mul(2.6),max(taper.mul(1.7),w.mul(.9).mul(u))),moving).toVar()
 const p=p0.add(nrm.mul(s.y).mul(hw)).add(dir.mul(s.z.mul(w).mul(2.6).sub(tail))),cw=mix(cT.w,cH.w,u).toVar(),z=c0.z.div(c0.w)
 return {ok:cH.w.greaterThan(2).and(cT.w.greaterThan(2)),place:vec4(p.div(res.mul(.5)).mul(cw),z.mul(cw),cw),at:vec4(u.oneMinus().mul(len).sub(s.z.mul(w).mul(2.6)).add(tail),s.y.mul(hw),len,w.mul(.95)),taper,moving,small,spread:float(.52).add(float(.95).div(len.div(w.mul(11)).add(1))),u}
}

export function shells(scene,{low=false}={}){
 const SLOTS=low?60:84,PER=low?176:232,SEG=low?7:12,raw=Array.from({length:SLOTS*K},()=>new T.Vector4()),data=uniformArray(raw,'vec4'),until=new Float64Array(SLOTS).fill(-1e9)
 for(let i=0;i<SLOTS;i++)raw[i*K].w=-1e6
 const clock=uniform(0),res=uniform(new T.Vector2(1,1)),lens=uniform(800),dot_=uniform(1),wind=uniform(new T.Vector3()),gain=uniform(1)
 const ink=varyingProperty('vec3','fwInk'),at=varyingProperty('vec4','fwAt'),more=varyingProperty('vec4','fwMore'),m=added()
 m.vertexNode=Fn(()=>{
  const one=instanceIndex.toVar(),i=float(one.mod(uint(PER))).toVar(),o=int(one.div(uint(PER))).mul(K).toVar(),A=data.element(o).toVar(),out=vec4(2,2,2,1).toVar(),n=data.element(o.add(5)).x.toVar(),t=clock.sub(A.w).toVar()
  ink.assign(vec3(0));at.assign(vec4(0,0,1,1));more.assign(vec4(1,0,0,0))
  If(t.greaterThan(0).and(t.lessThan(9)).and(i.lessThan(n)),()=>{
   const B=data.element(o.add(1)).toVar(),C=data.element(o.add(2)).toVar(),D=data.element(o.add(3)).toVar(),E=data.element(o.add(4)).toVar(),F=data.element(o.add(5)).toVar(),kind=D.x
   const seed=uint(E.w).mul(uint(9973)).add(uint(i).mul(uint(16))).toVar(),r=k=>hash(seed.add(uint(k))),r1=r(1).toVar(),r2=r(2).toVar(),r3=r(3).toVar(),r4=r(4).toVar()
   const born=float(0).toVar(),from=A.xyz.toVar(),go=r1.mul(.38).add(.704).toVar(),life=C.w.mul(r2.mul(.48).add(.615)).toVar(),drift=E.xyz.toVar(),lead=float(0).toVar(),part=float(1).toVar()
   const sphere=(j,c)=>{const y=j.add(.5).div(c).mul(-2).add(1),a=j.mul(2.399963),q=sqrt(max(y.mul(y).oneMinus(),0));return vec3(q.mul(cos(a)),y,q.mul(sin(a)))}
   const dir=normalize(sphere(i,n).add(vec3(r2,r3,r4).sub(.5).mul(.16))).toVar(),late=vec3(0).toVar(),cut=float(1e3).toVar()
   If(kind.sub(RING).abs().lessThan(.5),()=>{
    const a=i.div(n).mul(6.28318),x=cos(a),y=sin(a),p=vec3(x,y.mul(cos(F.z)),y.mul(sin(F.z)));dir.assign(vec3(p.x.mul(cos(E.w)).add(p.z.mul(sin(E.w))),p.y,p.z.mul(cos(E.w)).sub(p.x.mul(sin(E.w)))));go.assign(r1.mul(.04).add(.98))
   })
   If(kind.sub(PALM).abs().lessThan(.5),()=>{
    const arms=float(13),arm=i.mod(arms),j=floor(i.div(arms)),d=sphere(arm.add(fract(E.w.mul(.618))),arms.add(1));dir.assign(normalize(vec3(d.x,d.y.mul(.8).add(.28),d.z).add(vec3(r2,r3,r4).sub(.5).mul(.035))));go.assign(float(1).sub(j.mul(.042)).sub(r1.mul(.03)))
   })
   If(kind.sub(FLOWER).abs().lessThan(.5),()=>{
    // a brush of needles, up and out, as the flower stands on its branch
    const y=i.add(.5).div(n).mul(1.12).sub(.14),a=i.mul(2.399963),q=sqrt(max(y.mul(y).oneMinus(),0));dir.assign(normalize(vec3(q.mul(cos(a)),y,q.mul(sin(a))).add(vec3(r2,r3,r4).sub(.5).mul(.10))));go.assign(r1.mul(.28).add(.77))
   })
   If(kind.sub(SPLIT).abs().lessThan(.5),()=>{
    const j=floor(i.div(4)),q=i.mod(4).mul(1.5708).add(hash(uint(j).add(uint(E.w))).mul(6.28)),d=sphere(j,floor(n.div(4)));dir.assign(d);go.assign(1);cut.assign(F.z)
    const side=normalize(cross(d,vec3(.21,.93,.3))),up=cross(d,side);late.assign(side.mul(cos(q)).add(up.mul(sin(q))).mul(46));part.assign(select(t.lessThan(F.z),float(.32),float(1)))
   })
   // what comes off a shell on its way up: the shell itself, and the sparks it leaves
   const climb=kind.sub(CLIMB).abs().lessThan(.5),rise=max(C.w,.01),way=b=>{const u=clamp(b.div(rise),0,1).oneMinus();return A.xyz.add(E.xyz.mul(u.mul(u)))}
   If(climb,()=>{
    drift.assign(vec3(0))
    If(i.lessThan(.5),()=>{lead.assign(1);life.assign(rise)}).Else(()=>{born.assign(i.div(n).mul(rise));from.assign(way(born));dir.assign(normalize(vec3(r1,r2,r3).sub(.5)));go.assign(r4.mul(.10).add(.01));life.assign(r1.mul(.55).add(.25))})
   })
   const age=t.sub(born).toVar()
   If(age.greaterThan(0).and(age.lessThan(life)),()=>{
    // Different star sizes lose speed and fall at slightly different rates.
    const k_=D.y.mul(r4.mul(.26).add(.88)).toVar()
    const gust=r4.sub(.5).mul(1.45).mul(F.w)
    const vt=wind.add(vec3(gust,D.z.mul(-9.81).mul(r3.mul(.32).add(.87)).div(k_),gust.mul(-.6))).toVar(),v0=dir.mul(go).mul(B.w).mul(k_).add(drift).sub(vt).toVar(),ease=a=>float(1).sub(exp(k_.mul(a).negate())).div(k_)
    const where=a=>{const p=from.add(v0.mul(ease(a))).add(vt.mul(a)).add(late.mul(ease(max(a.sub(cut),0))));return select(lead.greaterThan(.5),way(a),p)}
    const x=age.div(life).toVar(),reach=select(lead.greaterThan(.5),float(.34),D.w),back=min(age.mul(.94),min(reach,select(age.greaterThan(cut),age.sub(cut).add(.03),float(1e3)))).toVar()
    const L=lay(where,{age,back,size:F.y.mul(lead.mul(.7).add(1)).mul(r2.mul(.58).add(.62)),res,lens,dot_})
    If(L.ok,()=>{
     const tip=kind.sub(FLOWER).abs().lessThan(.5),turn=select(tip,smoothstep(.80,.97,L.u),smoothstep(.17,.76,x.add(r4.sub(.5).mul(.20)))),c=mix(B.rgb,C.rgb,turn).toVar()
     const fade=float(1).sub(x.mul(x).mul(x)).mul(smoothstep(0,.05,age)).toVar();fade.mulAssign(exp(age.mul(-8)).mul(.78).add(1))
     fade.mulAssign(r3.mul(1.03).add(.46)).mulAssign(hash(seed.add(uint(floor(clock.mul(13))))).mul(.3).add(.85))
     // the last of a glittering shell goes out in winks
     const wink=step(.62,hash(seed.add(uint(floor(clock.mul(13).add(r4.mul(9)))).mul(uint(31))))).mul(2.42);fade.mulAssign(mix(float(1),wink,smoothstep(.45,.72,x).mul(clamp(F.w,0,1)).mul(select(climb,float(0),float(1)))))
     fade.mulAssign(select(climb,select(lead.greaterThan(.5),float(1.1),float(.42)),float(1)))
     ink.assign(c.mul(fade).mul(L.small).mul(L.spread).mul(part).mul(gain));at.assign(L.at);more.assign(vec4(L.taper,L.moving,F.w.max(select(climb,float(.8),float(0))),r2));out.assign(L.place)
    })
   })
  })
  return out
 })()
 m.fragmentNode=burn(ink,at,more,clock)
 const g=ribbon(SEG),mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=30;scene.add(mesh)
 let seed=1,top=0
 /** Puts a shell in the sky. Gives back its slot. */
 function put({kind=BALL,p,at,a,b=a,reach=90,life=2.2,k=2.2,g:pull=.8,trail=.2,drift=[0,0,0],n=232,size=2.4,turn=0,glitter=0}){
  let s=-1;for(let i=0;i<SLOTS;i++)if(until[i]<Math.min(at,clock.value)){s=i;break}
  if(s<0){s=0;for(let i=1;i<SLOTS;i++)if(until[i]<until[s])s=i}
  const o=s*K;until[s]=at+(kind===CLIMB?life+1:life*1.1)+.1;raw[o].set(...p,at);raw[o+1].set(...a,reach);raw[o+2].set(...b,life);raw[o+3].set(kind,k,pull,trail);raw[o+4].set(...drift,seed=seed%60000+1);raw[o+5].set(Math.min(PER,Math.round(n*(low?.80:1))),size,turn,glitter);return s
 }
 return {mesh,clock,res,lens,dot:dot_,wind,gain,put,PER,
  step(t){clock.value=t;top=0;for(let i=0;i<SLOTS;i++)if(until[i]>t)top=i+1;g.instanceCount=top*PER;mesh.visible=top>0},
  get alive(){let n=0;for(const u of until)if(u>clock.value)n++;return n},clear(){until.fill(-1e9);for(let i=0;i<SLOTS;i++)raw[i*K].w=-1e6},
  dispose(){mesh.removeFromParent();g.dispose();m.dispose()}}
}

/** Letters, written in stars: every letter breaks from its own middle, hangs, and falls. */
export function letters(scene,{low=false}={}){
 const MOST=low?1300:2600,SEG=low?5:7,to=new T.InstancedBufferAttribute(new Float32Array(MOST*4),4),mid=new T.InstancedBufferAttribute(new Float32Array(MOST*4),4);to.setUsage(T.DynamicDrawUsage);mid.setUsage(T.DynamicDrawUsage)
 const clock=uniform(0),begun=uniform(-1e6),hold=uniform(3),res=uniform(new T.Vector2(1,1)),lens=uniform(800),dot_=uniform(1),wind=uniform(new T.Vector3()),size=uniform(2),c1=uniform(new T.Vector3(3.65,2.29,.915)),c2=uniform(new T.Vector3(7,1.9,.3)),gain=uniform(1)
 const ink=varyingProperty('vec3','fwInk'),at=varyingProperty('vec4','fwAt'),more=varyingProperty('vec4','fwMore'),m=added(),g=ribbon(SEG);g.setAttribute('to',to);g.setAttribute('mid',mid)
 m.vertexNode=Fn(()=>{
  const W=attribute('to','vec4'),M=attribute('mid','vec4'),out=vec4(2,2,2,1).toVar(),age=clock.sub(begun).sub(M.w).toVar(),seed=instanceIndex.mul(uint(16)).toVar(),r=k=>hash(seed.add(uint(k))),r1=r(1).toVar(),r2=r(2).toVar(),r3=r(3).toVar(),stay=hold.sub(M.w.mul(.5)).add(r1.mul(.7)).toVar(),life=stay.add(r2.mul(1.1).add(1.5)).toVar()
  ink.assign(vec3(0));at.assign(vec4(0,0,1,1));more.assign(vec4(1,0,0,0))
  If(age.greaterThan(0).and(age.lessThan(life)),()=>{
   const vt=wind.mul(.4).add(vec3(r1.sub(.5).mul(5),-17,r2.sub(.5).mul(5))).toVar(),k=float(1.15)
   const where=a=>{const e=float(1).sub(exp(a.mul(-5.2))),f=max(a.sub(stay),0);return mix(M.xyz,W.xyz,e).add(vt.mul(f.sub(float(1).sub(exp(k.mul(f).negate())).div(k)))).add(vec3(sin(a.mul(2.1).add(r3.mul(6))),cos(a.mul(1.7).add(r1.mul(6))),0).mul(.35))}
   const falling=smoothstep(0,.6,age.sub(stay)),back=min(age.mul(.9),mix(float(.10),float(.75),falling)).toVar(),L=lay(where,{age,back,size:size.mul(r3.mul(.4).add(.8)),res,lens,dot_})
   If(L.ok,()=>{
    const x=clamp(age.sub(stay).div(life.sub(stay)),0,1),c=mix(c1,c2,smoothstep(0,.8,x)),fade=float(1).sub(x.mul(x)).mul(smoothstep(0,.06,age)).mul(exp(age.mul(-6)).mul(1.4).add(1)).toVar()
    fade.mulAssign(pow(hash(seed.add(uint(floor(clock.mul(17).add(r1.mul(8)))))),3).mul(2.6).add(.20)).mulAssign(r2.mul(r2).mul(1.3).add(.5)).mulAssign(W.w)
    ink.assign(c.mul(fade).mul(L.small).mul(L.spread).mul(gain));at.assign(L.at);more.assign(vec4(L.taper,L.moving,falling.mul(.9),r2));out.assign(L.place)
   })
  })
  return out
 })()
 m.fragmentNode=burn(ink,at,more,clock);const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=31;mesh.visible=false;scene.add(mesh);let ends=-1e9
 return {mesh,clock,res,lens,dot:dot_,wind,gain,size,most:MOST,c1,c2,
  /** stars: [x,y,z of where it hangs, x,y,z of the middle it breaks from, how long after the first] */
  write(stars,when,{stay=3}={}){
   const n=Math.min(MOST,stars.length);for(let i=0;i<n;i++){const s=stars[i];to.array.set([s[0],s[1],s[2],1],i*4);mid.array.set([s[3],s[4],s[5],s[6]],i*4)}to.needsUpdate=mid.needsUpdate=true;g.instanceCount=n;begun.value=when;hold.value=stay;ends=when+stay+4+(stars.at(-1)?.[6]??0)
  },
  step(t){clock.value=t;mesh.visible=t>=begun.value&&t<ends},dispose(){mesh.removeFromParent();g.dispose();m.dispose()}}
}
