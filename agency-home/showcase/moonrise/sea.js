// The sea on a still evening: a flat sheet with small ripples running over it. They are forty waves from the length of a finger to the length of a car,
// no one of them a round number of another, so the surface never repeats, and each is worked out exactly as finely as the point it falls on can show. What
// is too fine to show still counts: it is what draws a reflection out downwards and gathers it into fine lines towards the horizon.
// A phone has one octave of real waves instead, worked out once and laid over itself at seven sizes, which is less work for each point.
import * as T from 'three/webgpu'
import {Fn,If,vec2,vec3,vec4,float,uniform,texture,mix,smoothstep,exp,dot,max,min,log2,pow,sqrt,abs,normalize,reflect,attribute,cameraPosition,cameraViewMatrix,cameraProjectionMatrix,positionWorld,varying,screenUV,sin,cos,length,clamp,Loop,uniformArray,dFdx,dFdy} from 'three/tsl'

function grid(rings,spokes,spread){
 const at=new Float32Array((rings+1)*(spokes+1)*3),index=[]
 for(let i=0,k=0;i<=rings;i++)for(let j=0;j<=spokes;j++,k+=3){const u=i/rings;at[k]=(j/spokes*2-1)*spread;at[k+1]=.3*(5200/.3)**u;at[k+2]=.3*(5200/.3)**(u)*Math.log(5200/.3)/rings}
 for(let i=0;i<rings;i++)for(let j=0;j<spokes;j++){const a=i*(spokes+1)+j,b=a+spokes+1;index.push(a,a+1,b,b,a+1,b+1)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(at,3));g.setIndex(index);return g
}

// How steep the waves of each length are on such an evening: length in metres, slope (one in so many is 1/that).
const STEEP=[[.07,.0075],[.13,.0110],[.25,.0115],[.5,.0092],[1,.0066],[2,.0050],[4,.0038],[9,.0024]],WAVES=40,LONG=15
function breeze(){
 let seed=48271;const any=()=>(seed=seed*48271%2147483647)/2147483647,steep=l=>{let i=0;while(i<STEEP.length-2&&l>STEEP[i+1][0])i++;const[a,p]=STEEP[i],[b,q]=STEEP[i+1],t=Math.log(l/a)/Math.log(b/a);return p*(q/p)**t}
 // From the longest to the shortest. Each stands for its share of an octave.
 return Array.from({length:WAVES},(_,i)=>{
  const l=9*(.07/9)**((i+.2+.6*any())/WAVES),k=2*Math.PI/l,turn=.62+(any()+any()+any()-1.5)*(1.1+.9*Math.min(1,.4/l)),share=Math.log2(9/.07)/WAVES
  return {k:[k*Math.cos(turn),k*Math.sin(turn)],a:steep(l)*Math.sqrt(2*share)/k*(.8+.4*any()),speed:Math.sqrt(9.81*k+7.4e-5*k**3),from:2*Math.PI*any()}
 })
}

// One octave of waves crossing at every angle a breeze allows, eight to a side, and it tiles. The slope of the surface is in the first two numbers and
// the same waves a quarter of a turn on in the other two, so mixing them by the clock makes every wave travel.
function octave(N=128){
 const d=new Float32Array(N*N*4),turn=Array.from({length:N},(_,i)=>[Math.cos(2*Math.PI*i/N),Math.sin(2*Math.PI*i/N)]),at=n=>((n%N)+N)%N
 let seed=20261,all=0;const any=()=>(seed=seed*48271%2147483647)/2147483647
 for(let x=-11;x<=11;x++)for(let y=-11;y<=11;y++){
  const k=Math.hypot(x,y),along=x/k;if(k<5.4||k>11.2||along<-.35)continue
  const a=Math.sqrt(-Math.log(1e-6+any()))*(along+.35)**1.1/k,phase=2*Math.PI*any(),c=Math.cos(phase)*a,s=Math.sin(phase)*a,X=x/k,Y=y/k;all+=a*a/2
  for(let j=0;j<N;j++){
   const[p,q]=turn[at(y*j)],u=c*p-s*q,v=s*p+c*q
   for(let i=0;i<N;i++){const[e,f]=turn[at(x*i)],re=u*e-v*f,im=v*e+u*f,o=(j*N+i)*4;d[o]+=X*re;d[o+1]+=Y*re;d[o+2]+=X*im;d[o+3]+=Y*im}
  }
 }
 const h=new Uint16Array(d.length),even=1/Math.sqrt(all);for(let i=0;i<d.length;i++)h[i]=T.DataUtils.toHalfFloat(d[i]*even)
 const t=new T.DataTexture(h,N,N,T.RGBAFormat,T.HalfFloatType);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t
}
// How long the waves of each size are, which way they run, and how steep they are.
const SIZES=[[12.4,.35,.018],[6.3,-.5,.024],[3.1,.8,.031],[1.52,-.1,.040],[.74,1.15,.050],[.36,-.8,.054],[.17,.45,.048]]

export function water(renderer,sky,mirror,low){
 const eye=uniform(new T.Vector2()),clock=uniform(0),limit=uniform(400),pixel=uniform(.001)
 const taps=uniformArray(Array.from({length:5},()=>new T.Vector4(0,0,-99,0)),'vec4')
 // A hand on the water: rings that run out from where it was touched.
 const rings=Fn(([p])=>{
  const s=vec2(0).toVar()
  Loop(5,({i})=>{const a=taps.element(i),d=p.sub(a.xy),r=length(d),age=clock.sub(a.z),front=age.mul(2.1),w=r.sub(front)
   s.addAssign(d.div(r.add(.05)).mul(cos(w.mul(7))).mul(exp(w.mul(w).mul(-1.6))).mul(exp(age.mul(-.75))).mul(a.w).mul(.16))})
  return s
 })
 const at=attribute('position','vec3'),out=vec2(sin(at.x),cos(at.x).negate()).mul(at.y),rest=varying(out.add(eye),'rest'),away=varying(out,'away')
 const m=new T.MeshBasicNodeMaterial();m.fog=false
 m.positionNode=vec3(out.x.add(eye.x),0,out.y.add(eye.y))
 const DEEP=vec3(.0045,.0120,.0160),air=(c,v,far)=>mix(c,sky.air(normalize(vec3(v.x.negate(),.018,v.z.negate())),4),float(1).sub(exp(far.mul(-.00052))).mul(.9))
 // How much of the light is mirrored, and how much goes in. A rough sheet mirrors less of it at a glance.
 const share=(facing,rough)=>float(.02).add(float(.98).mul(pow(float(1).sub(facing),float(5).mul(exp(sqrt(rough).mul(-2.7))))).div(float(1).add(sqrt(rough).mul(3.2))))
 let step=()=>{}

 if(!low){
  const list=breeze(),waves=uniformArray(list.map(w=>new T.Vector4(w.k[0],w.k[1],w.a,w.from)),'vec4')
  step=t=>{const e=eye.value;list.forEach((w,i)=>{waves.array[i].w=(w.from-w.speed*t+w.k[0]*e.x+w.k[1]*e.y)%(2*Math.PI)})}
  // p: metres from under the eye. dx, dy: how far that moves from one point of the picture to the next. look: level, towards the eye. Out come the slope
  // that shows, and how much more there is, along the look, than can be shown.
  const ripples=Fn(([p,dx,dy,look,gust])=>{
   const s=vec3(0).toVar()
   Loop(WAVES,({i})=>{
    const w=waves.element(i).toVar(),k=w.xy,u=dot(k,dx),v=dot(k,dy),small=u.mul(u).add(v.mul(v)).toVar(),a=w.z.mul(i.lessThan(LONG).select(float(1),gust)).toVar(),along=dot(k,look).mul(a).toVar()
    If(small.lessThan(45),()=>{const keep=exp(small.mul(-.085)).toVar();s.addAssign(vec3(k.mul(cos(dot(k,p).add(w.w)).mul(a).mul(keep)),along.mul(along).mul(keep.mul(keep).oneMinus()).mul(.5)))}).Else(()=>{s.z.addAssign(along.mul(along).mul(.5))})
   })
   return s
  })
  const noise=(p,size)=>texture(sky.noise,p.div(size))
  m.colorNode=Fn(()=>{
   const view=cameraPosition.sub(positionWorld),far=length(view).toVar(),v=view.div(far).toVar(),graze=max(v.y,.0035),look=normalize(v.xz).toVar(),drift=vec2(clock.mul(.34),clock.mul(.21))
   // A breeze comes in patches: glassy here, ruffled there.
   const q=rest.add(drift),puff=noise(q,331).r.mul(.45).add(noise(vec2(q.x.mul(.8).sub(q.y.mul(.6)),q.x.mul(.6).add(q.y.mul(.8))),97).g.mul(.35)).add(noise(vec2(q.x.mul(.28).add(q.y.mul(.96)),q.y.mul(.28).sub(q.x.mul(.96))),1270).b.mul(.20)),gust=smoothstep(.40,.60,puff).mul(.95).add(.30).toVar()
   const w=ripples(away,dFdx(away),dFdy(away),look,gust).toVar(),s=w.xy.add(rings(rest)).toVar(),lost=w.z.add(.0000015).toVar(),stray=sqrt(lost).toVar()
   // Of what is too fine to show, you see more of the sides that face you.
   const lean=look.mul(lost.div(graze.add(stray.mul(.8)))).toVar(),bounce=k=>{const e=s.sub(lean).add(look.mul(stray.mul(k))),r=reflect(v.negate(),normalize(vec3(e.x.negate(),1,e.y.negate()))).toVar();r.y.assign(abs(r.y).add(.0012));return normalize(r)}
   const n=normalize(vec3(s.x.sub(lean.x).negate(),1,s.y.sub(lean.y).negate())),f=share(max(dot(n,v),.02),lost)
   const mid=bounce(0).toVar(),high=bounce(-1.1).toVar(),less=bounce(1.1).toVar()
   // How far apart two neighbours look into the sky, in points of its picture.
   const jump=max(length(dFdx(mid)),length(dFdy(mid))).mul(2865).toVar(),soft=clamp(log2(max(jump.mul(.7),stray.mul(1500)).max(1)),0,5).toVar()
   const above=sky.both(bounce(-.75),bounce(.75),soft)
   // Whatever stands on the water: follow the light on from here to about where that is, and look there. Close to it the picture is still, further off
   // it is broken up more.
   const on=max(float(36).sub(far),2.2).toVar(),find=r=>{const e=cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(positionWorld.x.add(r.x.mul(on)),r.y.mul(on).negate(),positionWorld.z.add(r.z.mul(on)),1)));return e.xy.div(e.w).mul(.5).add(.5)}
   const a=find(high).toVar(),b=find(less).toVar(),c=find(mid).toVar(),span=vec2(texture(mirror).size()),reach=length(b.sub(a).mul(span)).div(3.4),spread=max(length(dFdx(c).mul(span)),length(dFdy(c).mul(span))).mul(.62),level=clamp(log2(max(max(reach,spread),1)),0,4.5).toVar()
   const image=vec3(0).toVar(),cover=float(0).toVar()
   for(const[k,g]of[[-.75,.18],[-.25,.32],[.25,.32],[.75,.18]]){const t=texture(mirror,k<0?mix(c,a,-k):mix(c,b,k)).level(level).toVar();image.addAssign(t.rgb.mul(g));cover.addAssign(t.a.mul(g))}
   // Water beyond everything that stands on it has only the sky to show.
   const open_=smoothstep(limit,limit.add(9),far).oneMinus();image.mulAssign(open_);cover.assign(cover.mul(open_).min(1))
   return air(mix(DEEP,above.mul(cover.mul(.985).oneMinus()).add(image.mul(.985)),f),v,far)
  })()
 }else{
  const ripples=octave(),turns=SIZES.map(()=>uniform(new T.Vector2(1,0))),heft=.11
  step=t=>SIZES.forEach(([l],i)=>{const w=t*Math.sqrt(9.81*2*Math.PI/l);turns[i].value.set(Math.cos(w),Math.sin(w))})
  // Slope of the surface, and how much of the roughness this pixel is too coarse to show.
  const slope=(p,foot)=>{
   // A breeze comes in patches: glassy here, ruffled there.
   let s=vec2(0),lost=float(.00045);const gust=smoothstep(.36,.64,texture(sky.noise,p.div(71)).level(3).r).mul(.9).add(.5)
   SIZES.forEach(([l,way,a],i)=>{
    const c=Math.cos(way),z=Math.sin(way),S=8*l,q=vec2(p.x.mul(c).add(p.y.mul(z)),p.y.mul(c).sub(p.x.mul(z))).div(S).add(i*.37)
    const t=texture(ripples,q).level(max(log2(foot.mul(128/S)),0)),g=t.xy.mul(turns[i].x).add(t.zw.mul(turns[i].y)),see=smoothstep(l*.5,l*.14,foot),steep=i>2?gust.mul(a):float(a)
    s=s.add(vec2(g.x.mul(c).sub(g.y.mul(z)),g.x.mul(z).add(g.y.mul(c))).mul(steep).mul(see));lost=lost.add(see.oneMinus().mul(a*a))
   })
   return {s,lost}
  }
  m.colorNode=Fn(()=>{
   const view=cameraPosition.sub(positionWorld),far=length(view),v=view.div(far),graze=max(v.y,.004),foot=far.mul(pixel).div(sqrt(graze))
   const {s,lost}=slope(rest,foot),sl=s.mul(heft).add(rings(rest)).toVar(),rough=lost.mul(heft).toVar(),n=normalize(vec3(sl.x.negate(),1,sl.y.negate())),f=share(max(dot(n,v),.02),rough)
   // The sky in the water. Rough water looks a little higher into the sky than a mirror would.
   const r=reflect(v.negate(),n).toVar();r.y.assign(abs(r.y).add(sqrt(rough).mul(.55)));const above=sky.seen(normalize(r))
   // Whatever stands on the water, broken up by the waves in front of it.
   const push=sl.mul(vec2(.20,.80)).mul(clamp(float(12).div(far),.10,.85)),base=vec2(screenUV.x,screenUV.y.oneMinus()),reach=max(sqrt(rough).mul(.35),.006),image=vec3(0).toVar(),cover=float(0).toVar()
   for(const[o,w]of[[-1,.18],[-.35,.32],[.35,.32],[1,.18]]){const t=texture(mirror,base.add(push).add(vec2(0,reach.mul(o)))).level(0).toVar();image.addAssign(t.rgb.mul(w));cover.addAssign(t.a.mul(w))}
   const open_=smoothstep(limit,limit.add(9),far).oneMinus();image.mulAssign(open_);cover.assign(cover.mul(open_).min(1))
   return air(mix(DEEP,above.mul(cover.mul(.97).oneMinus()).add(image.mul(.97)),f),v,far)
  })()
 }
 // Drawn after everything that stands in front of it, so no point of it is worked out that nobody sees.
 const mesh=new T.Mesh(grid(low?60:72,low?96:128,Math.PI),m);mesh.frustumCulled=false;mesh.renderOrder=8
 let cursor=0
 return {mesh,eye,pixel,
  async start(){},
  step(t,dt){clock.value=t;step(t)},
  touch(x,z,amount){taps.array[cursor++%5].set(x,z,clock.value,amount)}}
}
