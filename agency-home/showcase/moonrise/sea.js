// The sea. On WebGPU the swell is a real spectrum, transformed on the graphics card every frame (Tessendorf's method, after
// Poseidon by owenyuwono, MIT, see ocean/LICENSE). Without WebGPU the same water is made from a handful of moving waves.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,float,uniform,texture,mix,smoothstep,exp,dot,max,min,pow,sqrt,abs,normalize,reflect,attribute,cameraPosition,positionWorld,varying,screenUV,sin,cos,length,clamp,fract,Loop,uniformArray,transformNormalToView} from 'three/tsl'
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

export function water(renderer,sky,mirror,low,around=false){
 const real=!!renderer.backend.isWebGPUBackend
 let ocean=null
 if(real){ocean=new Ocean(renderer,{...wind,N:low?128:256,cascades:low?2:3,lengthScales:low?[90,11]:wind.lengthScales})}
 const eye=uniform(new T.Vector2()),clock=uniform(0),heft=uniform(1),glint=uniform(1),dive=uniform(0),spill=uniform(new T.Color(0,0,0)),shown=uniform(1),calm=uniform(0),limit=uniform(1e4),still=uniform(0)
 const taps=uniformArray(Array.from({length:5},()=>new T.Vector4(0,0,-99,0)),'vec4')
 // A hand on the water: rings that run out from where it was touched.
 const rings=Fn(([p])=>{
  const s=vec2(0).toVar()
  Loop(5,({i})=>{const a=taps.element(i),d=p.sub(a.xy),r=length(d),age=clock.sub(a.z),front=age.mul(2.1),w=r.sub(front)
   s.addAssign(d.div(r.add(.05)).mul(cos(w.mul(7))).mul(exp(w.mul(w).mul(-1.6))).mul(exp(age.mul(-.75))).mul(a.w).mul(.16))})
  return s
 })
 const waves=[[.86,.5,11.7],[-.35,.93,7.9],[.62,-.78,5.3],[.97,.22,3.1],[-.70,.71,1.9],[.2,.98,1.13],[-.95,.3,.67],[.55,.83,.41],[.8,-.6,.27]]
 function lift(p,span){
  if(real){
   let y=vec3(0)
   ocean.cascades.forEach((c,i)=>{y=y.add(texture(c.displacement,p.div(c.lengthScale)).level(0).xyz.mul(smoothstep(c.lengthScale/12,c.lengthScale/60,span)))})
   return y
  }
  let y=float(0);for(const[x,z,l]of waves.slice(0,5)){const k=2*Math.PI/l;y=y.add(sin(p.x.mul(x*k).add(p.y.mul(z*k)).add(clock.mul(Math.sqrt(9.81*k)))).mul(l*.0042).mul(smoothstep(l*.5,l*.12,span)))}
  return vec3(0,y,0)
 }
 // Slope of the surface, and how much of the roughness this pixel is too coarse to show.
 function slope(p,foot){
  let s=vec2(0),lost=float(.00045)
  if(real)ocean.cascades.forEach((c,i)=>{
   const d=texture(c.derivatives,p.div(c.lengthScale));s=s.add(d.xy.div(d.zw.add(1).max(.4)));lost=lost.add(smoothstep(c.lengthScale/c.N*1.5,c.lengthScale/8,foot).mul([.0010,.0024,.0040][i]))
  })
  else for(const[x,z,l]of waves){
   const k=2*Math.PI/l,see=smoothstep(l*.45,l*.12,foot),a=.026
   s=s.add(vec2(x,z).mul(cos(p.x.mul(x*k).add(p.y.mul(z*k)).add(clock.mul(Math.sqrt(9.81*k)))).mul(a).mul(see)));lost=lost.add(float(1).sub(see).mul(a*a*.5))
  }
  return {s,lost}
 }
 const at=attribute('position','vec3'),flat=vec2(sin(at.x),cos(at.x).negate()).mul(at.y).add(eye),moved=lift(flat,at.z.mul(1.6)).mul(heft)
 const rest=varying(flat,'rest'),tall=varying(moved.y,'tall')
 const m=new T.MeshBasicNodeMaterial();m.fog=false;m.toneMapped=true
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
  const soft=clamp(float(5.2).sub(far.mul(.105)),1.6,4.6).mul(calm.mul(-.62).add(1)).mul(still.mul(-.75).add(1)),image=vec3(0).toVar(),cover=float(0).toVar()
  for(const[o,w]of[[-1,.18],[-.35,.32],[.35,.32],[1,.18]]){const t=texture(mirror,base.add(push).add(vec2(0,reach.mul(o)))).level(real?soft:0).toVar();image.addAssign(t.rgb.mul(w));cover.addAssign(t.a.mul(w))}
  // Water beyond everything that stands on it has only the sky to show.
  const open_=smoothstep(limit,limit.add(9),far).oneMinus();image.mulAssign(open_);cover.assign(cover.mul(open_).min(1))
  const calmer=mix(smoothstep(4,22,far).mul(.45).add(.42),float(.97),calm),mirrored=above.mul(cover.mul(calmer).oneMinus()).add(image.mul(calmer))
  // Moonlight on every facet that happens to face it.
  const l=sky.moon,h=normalize(v.add(l)),want=h.xz.negate().div(h.y),gap=want.sub(sl),disc=sky.size.mul(.5).mul(sky.size.mul(.5)),wide=rough.add(disc)
  const spark=disc.div(wide).mul(exp(dot(gap,gap).div(wide.mul(-2)))).mul(float(.02).add(float(.98).mul(pow(float(1).sub(max(dot(v,h),0)),5))))
  const path=vec3(1,1.03,1.08).mul(spark).mul(17).mul(glint)
  // Light through the backs of the waves.
  const back=pow(max(dot(normalize(l.xz),normalize(v.xz).negate()),0),4),swell=smoothstep(-.12,.26,tall)
  const deep=mix(vec3(.0016,.0100,.036).add(vec3(.012,.030,.040).mul(sky.dawn)).add(vec3(.003,.070,.105).mul(swell).mul(back.mul(.75).add(.25)).mul(.5)),vec3(.0045,.0120,.0160),still)
  const c=mix(deep.add(vec3(.004,.115,.175).mul(dive).mul(clamp(sl.x.mul(1.6).add(sl.y.mul(1.2)).add(.8),.35,1.7))),mirrored,f).add(path).add(spill.mul(.02)).toVar()
  const horizon=sky.dusk?sky.air(normalize(vec3(v.x.negate(),.018,v.z.negate())),4):sky.air(normalize(vec3(v.x.negate(),.012,v.z.negate())))
  return mix(c,horizon,float(1).sub(exp(far.mul(-.00052))).mul(.9)).mul(shown)
 })()
 // The same waves, for the pass that gathers bounced light.
 m.normalNode=Fn(()=>{const view=cameraPosition.sub(positionWorld),far=length(view),q=slope(rest,far.mul(pixel).div(sqrt(max(view.y.div(far),.004)))).s.mul(heft);return transformNormalToView(normalize(vec3(q.x.negate(),1,q.y.negate())))})()
 const mesh=new T.Mesh(around?grid(low?120:220,low?220:480,Math.PI):grid(low?150:260,low?110:240,1.06),m);mesh.frustumCulled=false
 let cursor=0
 return {mesh,dive,eye,clock,pixel,heft,calm,still,limit,glint,taps,real,
  async start(){if(ocean)for(const c of ocean.cascades){renderer.compute(c.kInitial);renderer.compute(c.kConjugate)}},
  step(t,dt){clock.value=t;if(ocean)ocean.evolve(t,dt)},
  touch(x,z,amount){taps.array[cursor++%5].set(x,z,clock.value,amount)}}
}
