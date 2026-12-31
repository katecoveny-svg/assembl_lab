// Midnight over the harbour. The city's own light stays as it is; the sky is a dark one, warmed low down by the town and lit from inside by whatever is
// bursting, and the same light falls on every wall, roof, tree and hull, and on the undersides of the cloud.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,vec4,float,uniform,uniformArray,texture,mix,smoothstep,min,max,pow,exp,sqrt,dot,normalize,length,clamp,positionWorld,cameraPosition,attribute,varying,uv,sin,cos,fract,floor,instanceIndex,hash,uint,cameraProjectionMatrix,cameraViewMatrix} from 'three/tsl'
export const LIGHTS=5
const NEAR=330*330

export function midnight({sky,noise}){
 const at=uniformArray(Array.from({length:LIGHTS},()=>new T.Vector4(0,300,0,1)),'vec4'),ink=uniformArray(Array.from({length:LIGHTS},()=>new T.Vector4()),'vec4'),own=uniform(.20),cloudy=uniform(.57),clock=uniform(0),town=uniform(new T.Vector3(-150,0,300)),shine=uniform(.016),was=sky.all
 /** Light from the bursts on a surface. */
 const flash=(P,N)=>{let s=vec3(0);for(let i=0;i<LIGHTS;i++){const L=at.element(i).xyz.sub(P),d2=dot(L,L),l=L.div(sqrt(d2));s=s.add(ink.element(i).rgb.mul(max(dot(N,l),0).mul(.90).add(.10)).mul(float(NEAR*.47).div(d2.add(NEAR*.82))))}return s.div(s.mul(.72).add(1)).mul(.78)}
 sky.all=N=>was(N).mul(own).add(flash(positionWorld,N))
 const toTown=()=>normalize(town.sub(cameraPosition).mul(vec3(1,0,1)))
 const low=(d,y)=>{const f=dot(normalize(vec3(d.x,.0001,d.z)),toTown()).mul(.5).add(.5);return vec3(.025,.016,.024).mul(exp(y.mul(-10)).mul(f.mul(f).mul(.72).add(.28))).add(vec3(.002,.0075,.024).mul(exp(y.mul(-3.6))))}
 sky.look=(d,lod=0)=>Fn(()=>{
  const y=max(d.y,0).toVar(),base=mix(vec3(.00076,.0032,.0142),vec3(.00012,.00052,.0021),pow(y,.45)).add(low(d,y)).toVar()
  // thin cloud, a kilometre up, drifting; seen edge on it closes up
  const q=vec2(d.x,d.z).div(y.add(.085)).toVar(),drift=vec2(clock.mul(.0011),clock.mul(.0004)),a=texture(noise,q.mul(.055).add(drift)).level(float(lod)).r,b=texture(noise,q.mul(.19).add(drift.mul(1.7)).add(.37)).level(float(lod)).g,c=a.mul(.70).add(b.mul(.36)),cover=smoothstep(.49,.74,c).mul(smoothstep(.015,.12,y)).mul(cloudy).toVar()
  const P=cameraPosition.add(d.mul(float(950).div(y.add(.05)))),R=float(620*620);let lit=vec3(.012,.016,.031).add(low(d,y).mul(.55)),air=vec3(0)
  for(let i=0;i<LIGHTS;i++){
   const L=at.element(i).xyz,D=L.sub(P),I=ink.element(i).rgb,dir=normalize(L.sub(cameraPosition)),g=float(.0022).div(float(1.0022).sub(dot(d,dir)))
   lit=lit.add(I.mul(R.div(dot(D,D).add(R))).mul(.074));air=air.add(I.mul(g).mul(.022))
  }
  base.assign(mix(base,lit.mul(c.mul(1.1).add(.25)),cover.mul(.8)));return base.add(air)
 })()
 sky.air=d=>low(d,float(.02)).mul(.62).add(vec3(.001,.004,.013))
 // and on the water: every facet that leans the right way throws a burst back at you
 sky.glints=({v,slope,rough,facing})=>{let s=vec3(0);const p=positionWorld.xz,far=length(cameraPosition.sub(positionWorld)),chop=texture(noise,p.div(vec2(31,13)).add(vec2(clock.mul(.013),clock.mul(.021)))).r.mul(texture(noise,p.div(vec2(11,5.3)).sub(vec2(clock.mul(.031),clock.mul(.017)))).g).mul(4),broken=mix(float(1),smoothstep(.55,1.55,chop).mul(2.1),smoothstep(12,60,far));for(let i=0;i<LIGHTS;i++){const l=normalize(at.element(i).xyz.sub(positionWorld)),hv=normalize(v.add(l)),need=vec2(hv.x.div(hv.y).negate(),hv.z.div(hv.y)),off=need.sub(slope),w=rough.mul(1.15).add(.0011),f=exp(dot(off,off).div(w.mul(-2))).div(w.mul(6.283)),F=float(.02).add(pow(float(1).sub(max(dot(hv,v),0)),5).mul(.98));s=s.add(ink.element(i).rgb.mul(f.mul(F).mul(.25).div(max(facing.mul(pow(hv.y,4)),.05)).min(9)).mul(shine))}return s.mul(broken)}
 // A four-tap trace of the actual under-harbour render. Resolve slopes relative to
 // the viewer so turning across the harbour also turns the reflected wave facets.
 sky.harbourView=({base,glass,mirrorOn,above,view,slope,spread,range})=>{
  const along=slope.y.mul(view.z).sub(slope.x.mul(view.x)).toVar()
  const across=slope.x.mul(view.z).add(slope.y.mul(view.x)).negate().toVar()
  const resolved=mix(float(1),float(.24),smoothstep(85,490,range))
  const sway=across.mul(view.y.mul(.92).add(.075)).mul(resolved)
  const lift=along.mul(-1.96).mul(resolved)
  const centre=base.add(vec2(sway,lift)).toVar()
  const radius=spread.mul(.57).add(.0011).toVar(),blur=clamp(spread.mul(31),.18,2.35)
  const sample=(at,lod)=>texture(glass,clamp(at,.001,.999)).level(lod)
  const wing=vec2(sway.mul(.12),radius).toVar()
  const front=sample(centre,blur).mul(.52)
    .add(sample(centre.add(wing),blur.add(.35)).mul(.24))
    .add(sample(centre.sub(wing),blur.add(.35)).mul(.24)).mul(mirrorOn).toVar()
  // A fourth, wider lobe brings bright quay lights along the wave crests.
  // Use the projected waterline, never a fixed screen row or fake light map.
  const horizon=cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(view.x.negate(),0,view.z.negate(),0))).toVar()
  const height=clamp(horizon.y.div(max(horizon.w,.001)).mul(.5).add(.5).sub(base.y),0,.42)
  const crest=smoothstep(-.026,.032,along).toVar()
  const ray=base.add(vec2(sway.mul(.61),height.mul(crest.mul(.57).add(.27)).add(lift.mul(.28))))
  const streak=sample(ray,blur.add(.12)).rgb.toVar()
  const bright=smoothstep(.045,.41,max(streak.r,max(streak.g,streak.b)))
  const close=smoothstep(9,150,cameraPosition.y).oneMinus()
  const light=streak.mul(bright.mul(close).mul(mirrorOn).mul(.64))
  const water=above.mul(vec3(.56,.83,1.07)).add(vec3(.00035,.0016,.0036))
  return water.mul(front.a.min(1).oneMinus()).add(front.rgb.mul(vec3(1.08,1.11,1.14))).add(light)
 }
 return {at,ink,own,cloudy,clock,flash,shine}
}

/** Small lamps: riding lights on the boats, and the lights along the wharves. Each is a point that never gets smaller than a dot. */
export function lamps(scene,list,calm=false){
 const n=list.length,a=new Float32Array(n*4),b=new Float32Array(n*4);list.forEach((l,i)=>{a.set([l.x,l.y,l.z,l.size??.5],i*4);b.set([...l.ink,l.flare?-l.flare:(l.blink??0)],i*4)})
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('lampPosSize',new T.InstancedBufferAttribute(a,4));g.setAttribute('ink',new T.InstancedBufferAttribute(b,4));g.instanceCount=n
 const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}),res=uniform(new T.Vector2(1,1)),lens=uniform(800),dot_=uniform(1),clock=uniform(0);m.fog=false
 const w=attribute('lampPosSize','vec4'),c=attribute('ink','vec4'),q=attribute('position','vec3'),clip=cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(w.xyz,1)),raw=w.w.mul(lens).div(max(clip.w,1)),px=clamp(raw,dot_.mul(1.7),dot_.mul(16)),dim=clamp(raw.div(dot_.mul(1.7)),.10,1)
 // The fourth channel is positive for blinking navigation lamps, negative
 // for a steady city source with a diffraction halo. Work in projected pixels
 // so the brightest points stay fine even in the distant harbour views.
 const flare=clamp(c.w.negate(),0,1), extent=flare.mul(4.6).add(1)
 const radius=px.mul(extent).min(dot_.mul(19))
 m.vertexNode=vec4(clip.xy.add(q.xy.mul(radius).div(res.mul(.5)).mul(clip.w)),clip.z,clip.w)
 // Slow, independent scintillation evaluated per vertex. No timers or
 // per-frame buffer changes. Keep stationary lights still in reduced motion.
 const id=float(instanceIndex), phase=id.mul(2.4)
 const blink=mix(float(1),smoothstep(.55,.9,sin(clock.mul(c.w).add(phase)).mul(.5).add(.5)),clamp(c.w,0,1))
 const beat=sin(clock.mul(1.51).add(phase)).mul(sin(clock.mul(.63).add(id.mul(.919))))
 const gleam=calm?float(1):blink.mul(flare.mul(beat.mul(.25).add(smoothstep(.57,.99,beat).mul(.61))).add(1))
 const v=varying(q.xy), k=varying(vec4(c.rgb.mul(dim).mul(gleam),flare))
 m.fragmentNode=Fn(()=>{
  const r=length(v).toVar(), window=smoothstep(0,1,r).oneMinus().toVar()
  const core=smoothstep(0,1,r.mul(k.w.mul(4.6).add(1))).oneMinus().toVar()
  const axis=min(v.x.abs(),v.y.abs())
  const rays=smoothstep(0,.081,axis).oneMinus().mul(k.w).mul(.073)
  const edge=window.mul(window).mul(k.w).mul(rays.add(.038))
  return vec4(k.rgb.mul(core.mul(core).add(edge)),0)
 })()
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=20;scene.add(mesh);return {mesh,res,lens,dot:dot_,clock,dispose(){mesh.removeFromParent();g.dispose();m.dispose()}}
}

/** Smoke: what a burst leaves behind. It only shows by the light that falls on it. */
export function smoke(scene,{noise,night,low}){
 const MOST=low?48:110,a=new T.InstancedBufferAttribute(new Float32Array(MOST*4).fill(-1e6),4),b=new T.InstancedBufferAttribute(new Float32Array(MOST*4),4);a.setUsage(T.DynamicDrawUsage);b.setUsage(T.DynamicDrawUsage)
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('puff',a);g.setAttribute('kind',b);g.instanceCount=0
 const clock=uniform(0),wind=uniform(new T.Vector3()),thick=uniform(1),m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false});m.fog=false
 const p=attribute('puff','vec4'),k=attribute('kind','vec4'),q=attribute('position','vec3'),age=clock.sub(p.w),x=clamp(age.div(k.y),0,1),P=p.xyz.add(wind.mul(age)).add(vec3(sin(k.z.mul(40).add(age.mul(.2))).mul(5),age.mul(.7),0)),size=k.x.mul(sqrt(x).mul(1.7).add(.55)),turn=k.z.mul(6.28).add(age.mul(k.z.sub(.5)).mul(.05)),v0=cameraViewMatrix.mul(vec4(P,1))
 m.vertexNode=cameraProjectionMatrix.mul(vec4(v0.xy.add(q.xy.mul(size)),v0.z,1))
 let light=vec3(.023,.021,.027);for(let i=0;i<LIGHTS;i++){const D=night.at.element(i).xyz.sub(P);light=light.add(night.ink.element(i).rgb.mul(float(130*130).div(dot(D,D).add(130*130))).mul(.16))}
 // A drifting wisp gets an irregular, curling edge. Scroll two
 // frequencies of the same texture so the smoke keeps moving as it fades.
 const roll=varying(x),lit=varying(light),v=varying(vec2(q.x.mul(cos(turn)).sub(q.y.mul(sin(turn))),q.x.mul(sin(turn)).add(q.y.mul(cos(turn))))),show=varying(smoothstep(0,.06,x).mul(smoothstep(1,.22,x)).mul(k.w).mul(age.greaterThan(0).select(float(1),float(0)))),id=varying(k.z)
 m.fragmentNode=Fn(()=>{
  const uv0=vec2(id.mul(7.1),id.mul(3.7)).add(vec2(roll.mul(.12),roll.mul(-.085)))
  const w=texture(noise,v.mul(.17).add(uv0)).rg.sub(.5)
  const uv1=v.add(w.mul(roll.mul(.25).add(.33)))
  const soft=texture(noise,uv1.mul(.23).add(uv0)).b
  const high=texture(noise,uv1.mul(.78).add(uv0.mul(2.4))).r
  const r=length(uv1),n=soft.mul(.55).add(high.mul(.30)).add(w.x.mul(.34)).toVar()
  const d=smoothstep(.13,.60,n.add(float(.30).sub(r.mul(.54)))).mul(smoothstep(.99,.55,length(v)))
  return vec4(lit.mul(n.mul(.9).add(.48)),d.mul(show).mul(thick))
 })()
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=25;scene.add(mesh);let next=0,last=-1e9
 return {mesh,clock,wind,thick,
  puff(p,when,size,life=13,dense=.34){const i=next++%MOST;a.array.set([...p,when],i*4);b.array.set([size,life,Math.random(),dense],i*4);a.needsUpdate=b.needsUpdate=true;g.instanceCount=Math.min(MOST,next);last=Math.max(last,when+life)},
  step(t){clock.value=t;mesh.visible=t<last},dispose(){mesh.removeFromParent();g.dispose();m.dispose()}}
}
