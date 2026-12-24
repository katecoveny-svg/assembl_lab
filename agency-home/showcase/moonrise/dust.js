// Star dust, moved on the graphics card. It lies on the moon's path across the water, rises, and settles into a shape.
import * as T from 'three/webgpu'
import {Fn,If,vec2,vec3,vec4,float,uniform,instancedArray,instanceIndex,hash,mix,smoothstep,exp,dot,max,min,pow,sin,cos,uv,length,normalize,cameraPosition,cameraProjectionMatrix,cross,positionWorld,select,uniformArray,int} from 'three/tsl'
import {tint} from './letters.js'

export function dust(renderer,sky,count){
 const place=instancedArray(count,'vec4'),speed=instancedArray(count,'vec4'),word=instancedArray(count,'vec4'),face=instancedArray(count,'vec4'),ship=instancedArray(count,'vec4')
 const u={clock:uniform(0),dt:uniform(.016),gather:uniform(0),flow:uniform(0),yaw:uniform(0),mooring:uniform(new T.Vector3()),hand:uniform(new T.Vector4(0,0,99,0)),path:uniform(new T.Vector3(.1,0,-1)),
  size:uniform(2.4),lens:uniform(.001),bright:uniform(1),front:uniform(-1e4),fade:uniform(1),below:uniform(0),reset:uniform(1),calm:uniform(0),near:uniform(8),far:uniform(70)}
 const smooth=x=>smoothstep(0,1,x)
 const step=Fn(()=>{
  const i=instanceIndex,p=place.element(i),v=speed.element(i),w=word.element(i),f=face.element(i),s=ship.element(i)
  const a=hash(i),b=hash(i.add(77777)),c=hash(i.add(191919)),t=u.clock
  // At rest: on the water, along the light.
  const away=mix(u.near,u.far,a.mul(a)),side=b.sub(.5).add(c.sub(.5)).mul(away.mul(.12).add(.7))
  const home=vec3(u.path.x.mul(away).add(side),float(.05).add(c.mul(.05)),u.path.z.mul(away))
  // Left to right, a few specks early and a few late.
  const k=smooth(u.gather.sub(w.w.mul(.42)).sub(a.mul(a).mul(.22)).div(.36).clamp(0,1)).toVar()
  const letter=w.xyz.add(f.xyz.mul(sin(t.mul(.7).add(a.mul(40))).mul(.012)))
  const cy=cos(u.yaw),sy=sin(u.yaw),boat=vec3(cy.mul(s.x).add(sy.mul(s.z)),s.y,cy.mul(s.z).sub(sy.mul(s.x))).add(u.mooring)
  const g=smooth(u.flow.sub(b.mul(.45)).div(.55).clamp(0,1)).toVar()
  const rise=k.mul(k.oneMinus()).mul(4),cross1=g.mul(g.oneMinus()).mul(4)
  // One slow current carries every speck, so they travel as a stream.
  const q=p.xyz
  const current=vec3(sin(q.y.mul(.62).add(t.mul(.9))).add(cos(q.z.mul(.31).sub(t.mul(.5)))),sin(q.z.mul(.27).add(t.mul(.7))).add(cos(q.x.mul(.35).add(t.mul(.4)))),sin(q.x.mul(.41).sub(t.mul(.6))).add(cos(q.y.mul(.55).add(t.mul(.3)))))
  const target=mix(mix(home,letter,k),boat,g).add(current.mul(vec3(1.2,.55,1.1)).mul(rise.mul(.75).add(cross1.mul(1.25)).mul(c.mul(.8).add(.35)))).add(vec3(0,rise.mul(b.mul(1.6)).add(cross1.mul(1.4)),0)).toVar()
  // A hand passing through them.
  const d=p.xyz.sub(u.hand.xyz),near=exp(dot(d,d).mul(-.75)).mul(u.hand.w).mul(k)
  target.addAssign(normalize(d.add(vec3(0,0,.12))).mul(near.mul(.85)).add(vec3(0,0,near.mul(.6))))
  const pull=mix(float(34),float(20),max(rise,cross1)),drag=float(11.4)
  If(u.reset.greaterThan(.5),()=>{p.assign(vec4(target,k));v.assign(vec4(0))}).Else(()=>{
   const n=v.xyz.add(target.sub(p.xyz).mul(pull).mul(u.dt)).div(drag.mul(u.dt).add(1))
   v.assign(vec4(n,0));p.assign(vec4(p.xyz.add(n.mul(u.dt)),k))
  })
 })().compute(count)

 const m=new T.SpriteNodeMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending});m.fog=false
 const p=place.toAttribute(),w=word.toAttribute(),f=face.toAttribute(),s=ship.toAttribute()
 const id=hash(instanceIndex.add(5)),big=pow(hash(instanceIndex.add(311)),14),view=cameraPosition.sub(p.xyz),far=length(view)
 m.positionNode=p.xyz
 const px=u.size.mul(id.mul(.5).add(.62)).mul(big.mul(1.5).add(1)).mul(mix(float(1.15),float(.86),smoothstep(.75,1,p.w)))
 m.scaleNode=vec2(px.mul(far).mul(u.lens))
 const e=normalize(view),n=f.xyz,settled=smoothstep(.75,1,p.w),g=smooth(u.flow.sub(hash(instanceIndex.add(77777)).mul(.45)).div(.55).clamp(0,1))
 const lit=max(dot(n,normalize(vec3(-.45,.75,.62))),0),rim=pow(float(1).sub(max(dot(n,e),0)),2),thread=f.w.greaterThan(.5).and(f.w.lessThan(1.5)).select(float(1),float(0)),loose=f.w.greaterThan(1.5).select(float(1),float(0))
 const form=mix(float(.9),mix(float(.14).add(lit.mul(1.05)).add(rim.mul(.35)),float(0),u.calm).mul(thread.mul(mix(float(1.5),float(0),u.calm)).add(.62)).mul(loose.mul(-.55).add(1)).mul(smoothstep(-.05,.25,dot(n,e))),settled)
 const hue=mix(vec3(.72,.86,1),tint(w.w),smoothstep(.1,.8,p.w))
 const hues=uniformArray([[.55,.80,1],[1,.70,.42],[.12,.72,.70],[.16,.42,1],[.55,.30,.72],[1,1,1],[.42,.44,.52]].map(c=>new T.Vector3(...c)),'vec3'),plan=hues.element(int(s.w.add(.5)))
 const flash=mix(float(1),float(0),u.calm.mul(settled).mul(smooth(u.flow.mul(14)).oneMinus())).mul(pow(sin(u.clock.mul(id.mul(1.1).add(.5)).add(id.mul(90))).mul(.5).add(.5),18).mul(1.6).add(1))
 const hidden=p.y.lessThan(0).and(u.below.greaterThan(.5)).select(float(0),float(1))
 // On the water they are part of the moon's path and barely there.
 const floor=mix(float(.22),float(1),smoothstep(0,.22,p.w))
 m.colorNode=mix(hue.mul(form).mul(flash),plan.mul(.62).mul(flash),g).mul(u.bright).mul(floor).mul(hidden).mul(u.fade).mul(smoothstep(u.front.sub(.12),u.front.add(.30),p.y))
 m.opacityNode=smoothstep(.5,.0,length(uv().sub(.5)))
 const o=new T.Sprite(m);o.count=count;o.frustumCulled=false;o.renderOrder=6
 return {o,u,count,ready:()=>renderer.compileComputeAsync?.(step),step(){renderer.compute(step);u.reset.value=0},
  shape(at,nor){word.value.array.set(at);face.value.array.set(nor);word.value.needsUpdate=face.value.needsUpdate=true},
  hull(a){ship.value.array.set(a);ship.value.needsUpdate=true}}
}
