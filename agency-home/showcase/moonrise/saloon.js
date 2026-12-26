// The boat's saloon, fitted out like one: built in, edged and tied down. Modelled in code at real sizes, and lit once by tracing the evening and
// its own lamps through it with the hull, the deck and the roof in place. Here it is drawn with that light, and mirrors what is outside.
// Made by tools/boat-saloon. It belongs to the boat: everything is measured from her, x forward, y up from the waterline, z to starboard.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,float,uniform,attribute,texture,positionLocal,positionWorld,normalWorld,normalLocal,cameraPosition,normalize,reflect,max,min,dot,pow,mix,smoothstep,abs,sin,cos,step,varying,length,dFdx,dFdy} from 'three/tsl'
import {unfold} from './fold.js'

export async function fitout(base,low,issue=''){
 const get=async n=>{const r=await fetch(base+n+issue);if(!r.ok)throw new Error(n);return r}
 const [meta,bytes,light]=await Promise.all([get('saloon.json').then(r=>r.json()),get('saloon.pack').then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),new T.TextureLoader().loadAsync(base+'saloon'+(low?'-s':'')+'.webp'+issue)])
 unfold(bytes,meta.fold);return {meta,bytes,light}
}
export async function saloon(boat,sky,{meta,bytes,light},pause=()=>{}){
 const root=new T.Group(),used=[light],glow=uniform(1.3),fabric=uniform(new T.Color(1,1,1)),clock=sky.clock
 light.colorSpace=T.NoColorSpace;light.flipY=false;light.generateMipmaps=false;light.minFilter=T.LinearFilter
 const p=positionLocal,v=normalize(cameraPosition.sub(positionWorld)),n=normalWorld,facing=max(dot(n,v),0)
 // Two pictures, one above the other: what the evening gives, and what her lamps give.
 const at=attribute('uv','vec2'),open=(row,range)=>pow(texture(light,vec2(at.x,at.y.add(row).mul(.5))).rgb,vec3(2/.75)).mul(range)
 const calm=c=>mix(c,vec3(dot(c,vec3(.36,.50,.14))),.10),warm=open(1,meta.light[1]).toVar(),mapped=open(0,meta.light[0]).add(calm(warm).mul(glow))
 const sq=(k,m)=>{const a=attribute(k,'vec4').rgb;return a.mul(a).mul(m)},held=varying(sq('sky',meta.corner[0]).add(calm(sq('lamp',meta.corner[1])).mul(glow)))
 const noise=q=>texture(sky.noise,q),tint=attribute('col','vec4').rgb.mul(255/184),base=tint.mul(tint),fin=attribute('fin','vec4'),rough=fin.x,metal=fin.y,own=fin.w
 // What a polished thing in here mirrors: the evening, wherever a pane or the open doors lie that way, and the room itself everywhere else.
 const back=reflect(v.negate(),n),turn=boat.turn,b=vec3(back.x.mul(cos(turn)).sub(back.z.mul(sin(turn))),back.y,back.x.mul(sin(turn)).add(back.z.mul(cos(turn))))
 const mirrored=lit=>Fn(()=>{
  const soft=rough.mul(rough).mul(1.1).add(.012).toVar(),within=(x,a,z,s)=>smoothstep(a.sub(s),a.add(s),x).mul(smoothstep(z.add(s),z.sub(s),x))
  const side=float(1.86).mul(b.z.sign()).sub(p.z).div(b.z.abs().max(.001).mul(b.z.sign())).toVar(),sy=p.y.add(b.y.mul(side)).toVar(),sx=p.x.add(b.x.mul(side)),ss=soft.mul(side.max(.2).min(4)).toVar()
  const pane=within(sy,float(1.78),float(3.27),ss).mul(within(sx,sy.sub(1.73).mul(.994).sub(4.44),sy.sub(1.73).mul(-1.868).add(4.45),ss))
  const aft=float(-4.36).sub(p.x).div(b.x.min(-.001)).toVar(),ay=p.y.add(b.y.mul(aft)),az=p.z.add(b.z.mul(aft)),as=soft.mul(aft.max(.2).min(5)),doors=step(b.x,-.001).mul(within(ay,float(1.50),float(3.22),as)).mul(within(az,float(-1.34),float(1.84),as))
  const fore=float(2.6).sub(p.x).div(b.x.max(.001)).toVar(),fy=p.y.add(b.y.mul(fore)),fz=p.z.add(b.z.mul(fore)),fs=soft.mul(fore.max(.2).min(6)),screen=step(.001,b.x).mul(within(fy,float(2.12),float(3.26),fs)).mul(within(fz,float(-1.7),float(1.7),fs))
  const out=max(max(pane,doors),screen).clamp(0,1).mul(max(smoothstep(3.402,3.392,p.y),step(p.x,-4.30))),far=sky.seen(normalize(vec3(back.x,abs(back.y).add(.035),back.z)),2.2)
  return mix(lit.mul(.46).add(vec3(.030,.021,.014).mul(metal.mul(2.2).add(1)).mul(glow)),far.mul(.86),out)
 })()
 const surface=(kind,lit)=>{
  let c=base
  if(kind==='wood'){
   // Grain runs along the boards underfoot and overhead, and up and down the joinery.
   const flat=smoothstep(.5,.8,abs(normalLocal.y)),a=mix(p.y,p.x,flat),q=mix(p.x.add(p.z),p.z,flat),g=noise(vec2(a.mul(.13).add(own.mul(7.3)),q.mul(2.1).add(own))).r.mul(.55).add(noise(vec2(a.mul(.37).add(own.mul(3.1)),q.mul(7.3))).g.mul(.45))
   c=c.mul(g.sub(.5).mul(.66).add(1))
  }else if(kind==='cloth'){
   // Linen: threads of uneven thickness both ways. The rug (marked where a metal would be) is looped wool. Both catch a little light at
   // the edge of every shape.
   // Only the fine part of the noise is used, so no pattern can be seen repeating, and up close the weave itself shows.
   const N=abs(normalLocal),lies=step(max(N.x,N.z),N.y),aq=mix(mix(p.xy,p.zy,step(N.z,N.x)),p.xz,lies).toVar(),a=aq.x,q=aq.y,span=max(length(dFdx(p)),length(dFdy(p))).toVar(),fine=(u,most,l)=>{const at=span.mul(512*.30*most).max(1).log2();return texture(sky.noise,u).level(at).r.sub(texture(sky.noise,u).level(at.max(l)).r)}
   const step_=float(Math.PI*2/.0056),near=smoothstep(.62,.22,span.div(.0028)),threads=sin(a.mul(step_).add(sin(q.mul(31)).mul(.6))).mul(sin(q.mul(step_).add(sin(a.mul(27)).mul(.6)))).mul(near).mul(.10)
   const linen=fine(vec2(a.mul(1.3).add(q.mul(.21)),q.mul(23.7)),23.7,4.6).add(fine(vec2(a.mul(22.9),q.mul(1.2).sub(a.mul(.17))),22.9,4.6)).mul(1.25).add(threads).add(noise(aq.mul(2.3)).r.sub(.5).mul(.12)),loops=fine(vec2(p.x.mul(5.3).add(p.z.mul(.7)),p.z.mul(4.9).sub(p.x.mul(.6))),5.3,5.2).mul(1.5).add(noise(p.xz.mul(1.7)).r.sub(.5).mul(.20));c=mix(c,c.mul(fabric),fin.z)
   c=c.mul(mix(linen,loops,metal).add(1)).mul(pow(float(1).sub(facing),2.6).mul(.36).add(.95))
  }else if(kind==='plain'){
   // Travertine: soft beds of colour, and here and there a pit.
   const bed=noise(vec2(p.x.mul(.42).add(p.z.mul(.16)),p.z.mul(1.5).add(p.y))).r.mul(.6).add(noise(vec2(p.x.mul(1.9),p.z.mul(4.1))).g.mul(.4)),pit=smoothstep(.76,.84,noise(vec2(p.x.mul(5.1),p.z.mul(8.3))).b);c=mix(c,c.mul(bed.sub(.5).mul(.62).add(1)).mul(mix(float(1),float(.78),pit)),fin.z)
  }
  if(kind==='hide'){
   // Hide: a fine pebble in the grain, and softer where it is sat on.
   const N=abs(normalLocal),a=mix(mix(p.xy,p.zy,step(N.z,N.x)),p.xz,step(max(N.x,N.z),N.y)),grain=noise(a.mul(vec2(7.3,6.9))).g.sub(.5).mul(.16).add(noise(a.mul(.9)).r.sub(.5).mul(.14));c=c.mul(grain.add(1))
  }
  const F=pow(float(1).sub(facing),5),shine=float(1).sub(rough),gloss=shine.mul(shine).mul(1.25).add(.05)
  if(kind==='cloth')return c.mul(lit)
  const spec=mix(vec3(F.mul(.96).add(.04)).mul(gloss),base.mul(1.25).add(F.mul(.4)),metal)
  return c.mul(metal.mul(-.86).add(1)).mul(lit).add(mirrored(lit).mul(spec))
 }
 const made=new Map(),look=(kind,charted)=>{
  const k=kind+charted;if(made.has(k))return made.get(k)
  const m=new T.MeshBasicNodeMaterial({side:kind==='leaf'||kind==='cloth'&&!charted?T.DoubleSide:T.FrontSide});m.fog=false
  if(kind==='glow'){
   // Opal glass has a shape: brightest where it faces you.
   const g=attribute('col','vec4'),e=g.rgb.mul(g.rgb).mul(g.rgb).mul(32);m.side=T.DoubleSide;m.colorNode=e.mul(mix(float(1),pow(abs(dot(n,v)),.7).mul(.5).add(.55).mul(glow),g.a))
  }else m.colorNode=surface(kind,charted?mapped:held)
  made.set(k,m);used.push(m);return m
 }
 for(const f of meta.parts){
  await pause()
  const g=new T.BufferGeometry(),take=(o,C,n)=>new C(bytes,o,n),q=take(f.pos,Int16Array,f.count*4),xyz=new Float32Array(f.count*3)
  for(let i=0;i<f.count;i++)for(let k=0;k<3;k++)xyz[i*3+k]=q[i*4+k]*meta.scale+meta.origin[k]
  g.setAttribute('position',new T.BufferAttribute(xyz,3));g.setAttribute('normal',new T.BufferAttribute(take(f.nor,Int8Array,f.count*4),4,true));g.setAttribute('col',new T.BufferAttribute(take(f.col,Uint8Array,f.count*4),4,true))
  if(f.fin!==undefined)g.setAttribute('fin',new T.BufferAttribute(take(f.fin,Uint8Array,f.count*4),4,true))
  if(f.uv!==undefined)g.setAttribute('uv',new T.BufferAttribute(take(f.uv,Uint16Array,f.count*2),2,true))
  if(f.sky!==undefined)for(const k of['sky','lamp'])g.setAttribute(k,new T.BufferAttribute(take(f[k],Uint8Array,f.count*4),4,true))
  g.setIndex(new T.BufferAttribute(take(f.idx,f.wide?Uint32Array:Uint16Array,f.index),1))
  root.add(new T.Mesh(g,look(f.kind,f.uv!==undefined)));used.push(g)
 }
 boat.root.add(root)
 return {root,glow,covers:null,
  // New covers for the sofa, changed over about half a second.
  dress(r,g,b){this.covers=new T.Color(r,g,b)},settle(dt){if(this.covers)fabric.value.lerp(this.covers,1-Math.exp(-dt*7))},
  dispose(){boat.root.remove(root);for(const x of used)x.dispose()}}
}
