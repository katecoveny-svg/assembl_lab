// The sea. On WebGPU the swell is a real spectrum, transformed on the graphics card every frame (Tessendorf's method, after
// Poseidon by owenyuwono, MIT, see ocean/LICENSE). On a phone, and without WebGPU, the same water is one octave of real
// waves, worked out once and laid over itself at seven sizes: it lies nearly flat here, and a phone would have to build more than a hundred small
// programs before it could show any of the other.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,float,uniform,texture,mix,smoothstep,exp,dot,max,log2,pow,sqrt,abs,normalize,reflect,attribute,cameraPosition,positionWorld,varying,screenUV,sin,cos,length,clamp,Loop,uniformArray} from 'three/tsl'
import {Ocean} from './ocean/Ocean.js'

const wind={N:256,cascades:3,lengthScales:[210,37,7.3],boundaryFactor:6,g:9.81,depth:300,lambda:1.0,chopFalloff:3,chopFloor:.4,chopLean:.25,foamDecay:1,foamSpread:0,
 local:{scale:.20,windSpeed:4.4,windDirection:62,fetch:52000,spreadBlend:.72,swell:.25,peakEnhancement:3.0,shortWavesFade:.012,tailFalloff:.5,tailFloor:.6},
 swell:{scale:.035,windCoupling:0,windSpeed:7,windDirection:98,fetch:120000,spreadBlend:.9,swell:.7,peakEnhancement:3.3,shortWavesFade:.5,tailFalloff:1.2,tailFloor:.2}}

function grid(rings,spokes,spread){
 const at=new Float32Array((rings+1)*(spokes+1)*3),index=[]
 for(let i=0,k=0;i<=rings;i++)for(let j=0;j<=spokes;j++,k+=3){const u=i/rings;at[k]=(j/spokes*2-1)*spread;at[k+1]=.3*(5200/.3)**u;at[k+2]=.3*(5200/.3)**(u)*Math.log(5200/.3)/rings}
 for(let i=0;i<rings;i++)for(let j=0;j<spokes;j++){const a=i*(spokes+1)+j,b=a+spokes+1;index.push(a,a+1,b,b,a+1,b+1)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(at,3));g.setIndex(index);return g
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
 const real=!!renderer.backend.isWebGPUBackend,ocean=real&&!low?new Ocean(renderer,wind):null
 const eye=uniform(new T.Vector2()),clock=uniform(0),heft=uniform(.11),limit=uniform(400)
 const taps=uniformArray(Array.from({length:5},()=>new T.Vector4(0,0,-99,0)),'vec4')
 // A hand on the water: rings that run out from where it was touched.
 const rings=Fn(([p])=>{
  const s=vec2(0).toVar()
  Loop(5,({i})=>{const a=taps.element(i),d=p.sub(a.xy),r=length(d),age=clock.sub(a.z),front=age.mul(2.1),w=r.sub(front)
   s.addAssign(d.div(r.add(.05)).mul(cos(w.mul(7))).mul(exp(w.mul(w).mul(-1.6))).mul(exp(age.mul(-.75))).mul(a.w).mul(.16))})
  return s
 })
 const waves=[[.86,.5,11.7],[-.35,.93,7.9],[.62,-.78,5.3],[.97,.22,3.1],[-.70,.71,1.9]]
 function lift(p,span){
  if(ocean){
   let y=vec3(0)
   ocean.cascades.forEach((c,i)=>{y=y.add(texture(c.displacement,p.div(c.lengthScale)).level(0).xyz.mul(smoothstep(c.lengthScale/12,c.lengthScale/60,span)))})
   return y
  }
  let y=float(0);for(const[x,z,l]of waves){const k=2*Math.PI/l;y=y.add(sin(p.x.mul(x*k).add(p.y.mul(z*k)).add(clock.mul(Math.sqrt(9.81*k)))).mul(l*.0042).mul(smoothstep(l*.5,l*.12,span)))}
  return vec3(0,y,0)
 }
 const ripples=ocean?null:octave(),turns=SIZES.map(()=>uniform(new T.Vector2(1,0)))
 // Slope of the surface, and how much of the roughness this pixel is too coarse to show.
 function slope(p,foot){
  let s=vec2(0),lost=float(.00045)
  if(ocean)ocean.cascades.forEach((c,i)=>{
   const d=texture(c.derivatives,p.div(c.lengthScale));s=s.add(d.xy.div(d.zw.add(1).max(.4)));lost=lost.add(smoothstep(c.lengthScale/c.N*1.5,c.lengthScale/8,foot).mul([.0010,.0024,.0040][i]))
  })
  else{
   // A breeze comes in patches: glassy here, ruffled there.
   const gust=smoothstep(.36,.64,texture(sky.noise,p.div(71)).level(3).r).mul(.9).add(.5)
   SIZES.forEach(([l,way,a],i)=>{
    const c=Math.cos(way),z=Math.sin(way),S=8*l,q=vec2(p.x.mul(c).add(p.y.mul(z)),p.y.mul(c).sub(p.x.mul(z))).div(S).add(i*.37)
    const t=texture(ripples,q).level(max(log2(foot.mul(128/S)),0)),g=t.xy.mul(turns[i].x).add(t.zw.mul(turns[i].y)),see=smoothstep(l*.5,l*.14,foot),steep=i>2?gust.mul(a):float(a)
    s=s.add(vec2(g.x.mul(c).sub(g.y.mul(z)),g.x.mul(z).add(g.y.mul(c))).mul(steep).mul(see));lost=lost.add(see.oneMinus().mul(a*a))
   })
  }
  return {s,lost}
 }
 const at=attribute('position','vec3'),flat=vec2(sin(at.x),cos(at.x).negate()).mul(at.y).add(eye),moved=lift(flat,at.z.mul(1.6)).mul(heft)
 const rest=varying(flat,'rest')
 const m=new T.MeshBasicNodeMaterial();m.fog=false
 m.positionNode=vec3(flat.x,0,flat.y).add(moved)
 const pixel=uniform(.001)
 m.colorNode=Fn(()=>{
  const view=cameraPosition.sub(positionWorld),far=length(view),v=view.div(far),graze=max(v.y,.004)
  const foot=far.mul(pixel).div(sqrt(graze))
  const {s,lost}=slope(rest,foot),sl=s.mul(heft).add(rings(rest)).toVar(),rough=lost.mul(heft).toVar()
  const n=normalize(vec3(sl.x.negate(),1,sl.y.negate())),facing=max(dot(n,v),.02)
  const f=float(.02).add(float(.98).mul(pow(float(1).sub(facing),float(5).mul(exp(sqrt(rough).mul(-2.7))))).div(float(1).add(sqrt(rough).mul(3.2))))
  // The sky in the water. Rough water looks a little higher into the sky than a mirror would.
  const r=reflect(v.negate(),n).toVar();r.y.assign(abs(r.y).add(sqrt(rough).mul(.55)))
  const above=sky.seen(normalize(r))
  // Whatever stands on the water, broken up by the waves in front of it.
  const push=sl.mul(vec2(.20,.80)).mul(clamp(float(12).div(far),.10,.85)),base=vec2(screenUV.x,screenUV.y.oneMinus()),reach=max(sqrt(rough).mul(.35),real?0:.006)
  const soft=clamp(float(5.2).sub(far.mul(.105)),1.6,4.6).mul(.38*.25),image=vec3(0).toVar(),cover=float(0).toVar()
  for(const[o,w]of[[-1,.18],[-.35,.32],[.35,.32],[1,.18]]){const t=texture(mirror,base.add(push).add(vec2(0,reach.mul(o)))).level(real?soft:0).toVar();image.addAssign(t.rgb.mul(w));cover.addAssign(t.a.mul(w))}
  // Water beyond everything that stands on it has only the sky to show.
  const open_=smoothstep(limit,limit.add(9),far).oneMinus();image.mulAssign(open_);cover.assign(cover.mul(open_).min(1))
  const calmer=.97,mirrored=above.mul(cover.mul(calmer).oneMinus()).add(image.mul(calmer))
  const c=mix(vec3(.0045,.0120,.0160),mirrored,f)
  const horizon=sky.air(normalize(vec3(v.x.negate(),.018,v.z.negate())),4)
  return mix(c,horizon,float(1).sub(exp(far.mul(-.00052))).mul(.9))
 })()
 const mesh=new T.Mesh(grid(low?120:220,low?220:480,Math.PI),m);mesh.frustumCulled=false
 let cursor=0
 return {mesh,eye,pixel,
  async start(){if(ocean)for(const c of ocean.cascades){renderer.compute(c.kInitial);renderer.compute(c.kConjugate)}},
  step(t,dt){clock.value=t;if(ocean)ocean.evolve(t,dt);else SIZES.forEach(([l],i)=>{const w=t*Math.sqrt(9.81*2*Math.PI/l);turns[i].value.set(Math.cos(w),Math.sin(w))})},
  touch(x,z,amount){taps.array[cursor++%5].set(x,z,clock.value,amount)}}
}
