// The Waitematā, on a still evening: deep green water that holds the sky and the city, broken up by ripples. (The waves are the beach's, from Waitematā tides.)
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,vec4,float,uniform,texture,mix,smoothstep,max,pow,exp,dot,normalize,reflect,clamp,positionWorld,cameraPosition,length,abs,log2,sqrt,screenUV,Discard} from 'three/tsl'

// One octave of waves crossing at every angle a breeze allows, eight to a side, and it tiles. The slope of the surface is in the first two
// numbers and the same waves a quarter of a turn on in the other two, so mixing them by the clock makes every wave travel.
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
const SIZES=[[46,.9,.012],[21,1.55,.015],[9.6,.55,.020],[4.3,2.2,.026],[1.9,1.2,.030],[.8,2.7,.034]]
export const SEA=-.55

export function water(scene,sky,shade,noise,glass){
 const pixel=uniform(.001),breeze=uniform(.62),scatter=uniform(new T.Color(.016,.058,.056)),clock=uniform(0),ripples=octave(),turns=SIZES.map(()=>uniform(new T.Vector2(1,0))),mirrored=uniform(1)
 // whatever stands on the water is drawn once more from underneath, and broken up by the waves in front of it
 const mirror=(lean,far,rough)=>Fn(()=>{const base=vec2(screenUV.x,screenUV.y.oneMinus()),push=lean.mul(vec2(.24,.95)).mul(clamp(float(90).div(far),.05,.9)),reach=rough.mul(.30).add(.0012),lod=clamp(log2(rough.mul(52).add(1)),0,4);let c=vec4(0);for(const[o,k]of[[-1,.18],[-.35,.32],[.35,.32],[1,.18]])c=c.add(texture(glass.texture,base.add(push).add(vec2(0,reach.mul(o)))).level(lod).mul(k));return c.mul(mirrored)})()
 function slope(p,foot){
  let s=vec2(0),lost=float(.0004)
  const gust=smoothstep(.34,.66,texture(noise,p.div(620).add(clock.mul(.0006))).level(1).r).mul(1.0).add(.35)
  SIZES.forEach(([l,way,a],i)=>{
   const c=Math.cos(way),z=Math.sin(way),S=8*l,q=vec2(p.x.mul(c).add(p.y.mul(z)),p.y.mul(c).sub(p.x.mul(z))).div(S).add(i*.37)
   const t=texture(ripples,q).level(max(log2(foot.mul(128/S)),0)),g=t.xy.mul(turns[i].x).add(t.zw.mul(turns[i].y)),see=smoothstep(l*.5,l*.14,foot),steep=i>1?gust.mul(a):float(a)
   s=s.add(vec2(g.x.mul(c).sub(g.y.mul(z)),g.x.mul(z).add(g.y.mul(c))).mul(steep).mul(see));lost=lost.add(see.oneMinus().mul(a*a).mul(i>1?gust.mul(gust):1))
  })
  return {s:s.mul(breeze),lost:lost.mul(breeze.mul(breeze))}
 }
 const m=new T.MeshBasicNodeMaterial();m.fog=false;m.side=T.DoubleSide
 m.colorNode=Fn(()=>{
  const view=cameraPosition.sub(positionWorld),far=length(view),v=view.div(far).toVar(),graze=max(v.y,.004),p=vec2(positionWorld.x,positionWorld.z.negate()).toVar()
  const foot=far.mul(pixel).div(pow(graze,.72)),{s,lost}=slope(p,foot),sl=s.toVar(),rough=lost.toVar()
  const n=normalize(vec3(sl.x.negate(),1,sl.y)).toVar(),facing=max(dot(n,v),.02),F=float(.02).add(float(.98).mul(pow(float(1).sub(facing),float(5).mul(exp(sqrt(rough).mul(-2.7))))).div(float(1).add(sqrt(rough).mul(3.2)))).toVar()
  const r=reflect(v.negate(),n).toVar();r.y.assign(abs(r.y).add(sqrt(rough).mul(.35)));r.assign(normalize(r))
  const lod=clamp(log2(sqrt(rough).mul(90).add(1)),0,5),above=sky.look(r,lod).toVar()
  if(sky.harbourView)above.assign(sky.harbourView({base:vec2(screenUV.x,screenUV.y.oneMinus()),glass:glass.texture,mirrorOn:mirrored,above,view:v,slope:sl,spread:sqrt(rough),range:far}))
  else {const g_=mirror(sl,far,sqrt(rough)).toVar();above.assign(above.mul(g_.a.min(1).oneMinus()).add(g_.rgb))}
  const sun=shade.sunAt(vec3(positionWorld.x,SEA,positionWorld.z),.4).toVar(),day=sky.flat.add(sky.sunlight.mul(max(sky.sun.y,0)).mul(sun)),deep=texture(noise,p.div(900)).r.mul(.7).add(.65),body=scatter.mul(deep).mul(day)
  // the sun on the water: every facet that leans the right way
  const hv=normalize(v.add(sky.sun)),need=vec2(hv.x.div(hv.y).negate(),hv.z.div(hv.y)),off=need.sub(sl),v2=rough.mul(1.0).add(.0007),flash=exp(dot(off,off).div(v2.mul(-2))).div(v2.mul(6.283)).mul(F.mul(.25)).div(max(facing.mul(pow(hv.y,4)),.03)).min(18)
  let c=mix(body,above,F).add(sky.sunlight.mul(flash).mul(sun).mul(smoothstep(0,.03,sky.sun.y)));if(sky.glints)c=c.add(sky.glints({v,slope:sl,rough,facing}))
  const haze=sky.air(vec3(v.x.negate(),.02,v.z.negate()));return mix(c,haze,float(1).sub(exp(far.mul(sky.clear.mul(1.15)).negate())))
 })()
 const rings=56,spokes=128,pos=[0,0,0],index=[];for(let i=1;i<=rings;i++){const r=20*(70000/20)**((i-1)/(rings-1));for(let j=0;j<spokes;j++){const a=j/spokes*2*Math.PI;pos.push(Math.sin(a)*r,0,-Math.cos(a)*r)}}
 for(let j=0;j<spokes;j++)index.push(0,1+(j+1)%spokes,1+j);for(let i=0;i<rings-1;i++)for(let j=0;j<spokes;j++){const a=1+i*spokes+j,b=1+i*spokes+(j+1)%spokes;index.push(a,b,a+spokes,a+spokes,b,b+spokes)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(index)
 const mesh=new T.Mesh(g,m);mesh.position.y=SEA;mesh.frustumCulled=false;mesh.renderOrder=2;scene.add(mesh)
 return {mesh,pixel,breeze,scatter,clock,mirrored,step(t){clock.value=t;SIZES.forEach(([l],i)=>{const w=t*Math.sqrt(9.81*2*Math.PI/l);turns[i].value.set(Math.cos(w),Math.sin(w))})}}
}
