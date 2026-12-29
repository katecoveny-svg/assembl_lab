// The water, lying at the height the tide tables give. Close in you look through it to the sand; further out it holds the sky and the island.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,vec4,float,uniform,texture,mix,smoothstep,max,min,pow,exp,dot,normalize,reflect,clamp,positionWorld,cameraPosition,length,abs,log2,exp2,floor,sqrt,cos,sin,Discard} from 'three/tsl'
import {FIELD} from './beach.js'

// One octave of waves crossing at every angle a breeze allows, eight to a side, and it tiles. The slope of the surface is in the first two
// numbers and the same waves a quarter of a turn on in the other two, so mixing them by the clock makes every wave travel. (As on the front page.)
function octave(N=128){
 const d=new Float32Array(N*N*4),turn=Array.from({length:N},(_,i)=>[Math.cos(2*Math.PI*i/N),Math.sin(2*Math.PI*i/N)]),at=n=>((n%N)+N)%N
 let seed=20261,all=0;const any=()=>(seed=seed*48271%2147483647)/2147483647
 for(let x=-11;x<=11;x++)for(let y=-11;y<=11;y++){
  const k=Math.hypot(x,y),along=x/k;if(k<5.4||k>11.2||along<-.35)continue
  const a=Math.sqrt(-Math.log(1e-6+any()))*(along+.35)**1.1/k,phase=2*Math.PI*any(),c=Math.cos(phase)*a,s=Math.sin(phase)*a,X=x/k,Y=y/k;all+=a*a/2
  for(let j=0;j<N;j++){const[p,q]=turn[at(y*j)],u=c*p-s*q,v=s*p+c*q;for(let i=0;i<N;i++){const[e,f]=turn[at(x*i)],re=u*e-v*f,im=v*e+u*f,o=(j*N+i)*4;d[o]+=X*re;d[o+1]+=Y*re;d[o+2]+=X*im;d[o+3]+=Y*im}}
 }
 const h=new Uint16Array(d.length),even=1/Math.sqrt(all);for(let i=0;i<d.length;i++)h[i]=T.DataUtils.toHalfFloat(d[i]*even)
 const t=new T.DataTexture(h,N,N,T.RGBAFormat,T.HalfFloatType);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t
}
const SIZES=[[12.4,2.35,.016],[6.3,1.5,.021],[3.1,2.8,.027],[1.52,1.9,.034],[.74,3.15,.040],[.36,1.2,.042],[.17,2.45,.036]]

export function water(scene,sky,noise,sand,mirror){
 const pixel=uniform(.001),breeze=uniform(.42),scatter=uniform(new T.Color(.021,.078,.104)),deep=uniform(8),silver=uniform(0),ripples=octave(),turns=SIZES.map(()=>uniform(new T.Vector2(1,0))),{level,clock}=sand
 function slope(p,foot,calm){
  let s=vec2(0),lost=float(.0004)
  const gust=smoothstep(.36,.64,texture(noise,p.div(83)).level(2).r).mul(.9).add(.45)
  SIZES.forEach(([l,way,a],i)=>{
   const c=Math.cos(way),z=Math.sin(way),S=8*l,q=vec2(p.x.mul(c).add(p.y.mul(z)),p.y.mul(c).sub(p.x.mul(z))).div(S).add(i*.37)
   const t=texture(ripples,q).level(max(log2(foot.mul(128/S)),0)),g=t.xy.mul(turns[i].x).add(t.zw.mul(turns[i].y)),see=smoothstep(l*.5,l*.14,foot),steep=(i>2?gust.mul(a):float(a)).mul(i<3?calm:float(1))
   s=s.add(vec2(g.x.mul(c).sub(g.y.mul(z)),g.x.mul(z).add(g.y.mul(c))).mul(steep).mul(see));lost=lost.add(see.oneMinus().mul(a*a).mul(i<3?calm.mul(calm):gust.mul(gust)))
  })
  return {s:s.mul(breeze),lost:lost.mul(breeze.mul(breeze))}
 }
 const m=new T.MeshBasicNodeMaterial();m.fog=false;m.depthFunc=T.AlwaysDepth
 m.colorNode=Fn(()=>{
  const view=cameraPosition.sub(positionWorld),far=length(view),v=view.div(far).toVar(),graze=max(v.y,.004),p=vec2(positionWorld.x,positionWorld.z.negate()).toVar()
  const inside=p.x.abs().lessThan(383).and(p.y.lessThan(462)),h=sand.bed(p,far).toVar(),bank=length(h.zw),depth=level.add(sand.lap(p,bank)).sub(h.x).toVar()
  const mark=sand.rule(p).mul(inside.select(float(1),float(0))).toVar();depth.assign(inside.select(depth,deep));Discard(depth.lessThanEqual(.0005))
  const foot=far.mul(pixel).div(pow(graze,.72)),{s,lost}=slope(p,foot,smoothstep(.03,.9,depth).mul(.85).add(.15)),still=smoothstep(.0,.35,depth).mul(.75).add(.25),sl=s.mul(still).toVar(),rough=lost.mul(still).toVar()
  const n=normalize(vec3(sl.x.negate(),1,sl.y)).toVar(),facing=max(dot(n,v),.02),F=float(.02).add(float(.98).mul(pow(float(1).sub(facing),float(5).mul(exp(sqrt(rough).mul(-2.7))))).div(float(1).add(sqrt(rough).mul(3.2)))).toVar()
  const r=reflect(v.negate(),n).toVar();r.y.assign(abs(r.y).add(sqrt(rough).mul(.35)));r.assign(normalize(r))
  const lod=clamp(log2(sqrt(rough).mul(90).add(1)),0,5),above=sky.look(r,lod).toVar(),l=sky.far(r,clamp(log2(sqrt(rough).mul(1300).add(1)),0,5.5)).toVar()
  above.assign(mix(above,l.rgb,l.a))
  const g_=mirror(sl,far,sqrt(rough)).toVar();above.assign(above.mul(g_.a.oneMinus()).add(g_.rgb))
  // down through it: bent towards the vertical, dimmed by the way there and back
  const bent=length(v.xz).div(1.333),tan=bent.div(sqrt(max(float(1).sub(bent.mul(bent)),.1))),way=normalize(v.xz.add(1e-5)),reach=min(depth,float(6))
  const q=p.sub(vec2(way.x,way.y.negate()).mul(tan).mul(reach)).add(sl.mul(vec2(-1,1)).mul(reach).mul(.6)),path=depth.mul(float(1).div(max(sqrt(max(float(1).sub(bent.mul(bent)),.1)),.2)).add(1.1))
  const sunken=sand.photo(q,clamp(log2(reach.mul(1.2).add(foot.mul(2.6)).add(.4)),0,6)).mul(inside.select(float(1.04),float(.60)))
  const day=sky.all(vec3(0,1,0)).add(sky.sunlight.mul(max(sky.sun.y,0))).toVar()
  // sunlight gathered into a net on the sand
  const w=q.div(2.4),net=texture(noise,w.add(vec2(clock.mul(.021),clock.mul(.013)))).g.sub(texture(noise,w.mul(1.31).sub(vec2(clock.mul(.017),clock.mul(-.019))).add(.37)).g).abs(),caustic=pow(float(1).sub(net.mul(4.4).min(1)),3).mul(.85).sub(.22).mul(smoothstep(.05,.35,depth)).mul(exp(depth.mul(-.6))).mul(smoothstep(.12,.45,sky.sun.y)).mul(smoothstep(.13,.03,foot))
  const T_=exp(vec3(.43,.104,.074).mul(path).negate()),body=sunken.mul(day.add(sky.sunlight.mul(max(sky.sun.y,0)).mul(caustic))).mul(T_).add(scatter.mul(day).mul(T_.oneMinus())).toVar()
  // the sun on the water: every facet that leans the right way
  const hv=normalize(v.add(sky.sun)),need=vec2(hv.x.div(hv.y).negate(),hv.z.div(hv.y)),off=need.sub(sl),v2=rough.mul(1.0).add(.0007),flash=exp(dot(off,off).div(v2.mul(-2))).div(v2.mul(6.283)).mul(F.mul(.25)).div(max(facing.mul(pow(hv.y,4)),.03)).min(26)
  // The ripples too small to see are drawn as wavelets a few pixels long, however far off, and each one shines only while it leans the right
  // way: thick down the middle, thinning out to the sides. By the moon the eye is wide open, so there the path is silver and never solid white.
  const tile=exp2(floor(log2(foot))).mul(46),C=cos(clock.mul(2.3)),S=sin(clock.mul(2.3)),wave=q=>{const t=texture(ripples,q).level(.2);return t.xy.mul(C).add(t.zw.mul(S))}
  const a=wave(p.div(tile)),b=wave(vec2(p.y,p.x.negate()).div(tile.mul(1.37)).add(.31)),near=off.sub(vec2(a.x.sub(b.y),a.y.add(b.x)).mul(sqrt(v2)))
  const lane=exp(dot(near,near).div(v2.mul(-.27))).mul(mix(float(16),float(5.8),silver)).add(exp(dot(off,off).div(v2.mul(-3))).mul(mix(flash.mul(.22),smoothstep(30,900,far).mul(2.1).add(.95),silver)))
  const c=mix(body,above,F).add(sky.sunlight.mul(lane).mul(smoothstep(0,.03,sky.sun.y))).toVar()
  // where it runs out on the sand there is a thread of foam, and nothing else: it is a quiet beach
  const lace=texture(noise,p.mul(vec2(.9,1.7)).add(vec2(clock.mul(.02),0))).r,thread=smoothstep(max(float(.034),foot.mul(bank).mul(1.6)),.003,depth).mul(smoothstep(.36,.66,lace)).mul(smoothstep(.012,.05,bank)).mul(smoothstep(.5,.08,foot))
  c.assign(mix(c,vec3(.86,.88,.88).mul(day).mul(.9),thread.mul(.55).mul(smoothstep(140,20,far))))
  c.assign(sand.ruled(c,mark.mul(vec2(exp(depth.mul(-.35)),1))))
  const haze=sky.air(vec3(v.x.negate(),.02,v.z.negate()));return mix(c,haze,float(1).sub(exp(far.mul(sky.clear.mul(2.2)).negate())))
 })()
 // a wide flat sheet, finer near by
 const rings=48,spokes=96,pos=[0,0,0],index=[];for(let i=1;i<=rings;i++){const r=1.5*(5200/1.5)**((i-1)/(rings-1));for(let j=0;j<spokes;j++){const a=j/spokes*2*Math.PI;pos.push(Math.sin(a)*r,0,-Math.cos(a)*r)}}
 for(let j=0;j<spokes;j++)index.push(0,1+(j+1)%spokes,1+j);for(let i=0;i<rings-1;i++)for(let j=0;j<spokes;j++){const a=1+i*spokes+j,b=1+i*spokes+(j+1)%spokes;index.push(a,b,a+spokes,a+spokes,b,b+spokes)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(index)
 m.side=T.DoubleSide;const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=1;scene.add(mesh)
 return {mesh,pixel,breeze,scatter,deep,silver,step(t){SIZES.forEach(([l],i)=>{const w=t*Math.sqrt(9.81*2*Math.PI/l);turns[i].value.set(Math.cos(w),Math.sin(w))})}}
}
