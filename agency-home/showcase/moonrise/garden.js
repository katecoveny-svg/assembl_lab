// The ground the house stands on: stone-coloured garden walls, trees in flower, low bushes and rushes. Every leaf is a small folded
// shape placed where a branch ends, and every cluster of leaves carries the light that was traced to it through the rest of the tree:
// how much, what colour and from which side. That is what makes a crown read as a crown, dark inside and lit at its edges.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,vec4,float,int,ivec2,uniform,attribute,texture,textureLoad,positionWorld,positionLocal,cameraPosition,normalize,max,min,dot,mix,smoothstep,exp,sin,cos,pow,abs,uv,length,clamp,instanceIndex,cross,hash,varying,vertexStage,reflect,fract,modelWorldMatrix,normalGeometry,positionGeometry,frontFacing,dFdx,dFdy} from 'three/tsl'
import {unfold} from './fold.js'
import {seedlings,grove} from './grove.js'

const read=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(u);return r}
const pack=u=>read(u).then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
const picture=(u,wrap)=>new T.TextureLoader().loadAsync(u).then(t=>{t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;if(wrap)t.wrapS=t.wrapT=T.RepeatWrapping;return t})
// The walls and the beds come first, a small file of their own: they are all a phone sees from the water.
export async function plot(base,issue=''){
 const [meta,bytes,soil]=await Promise.all([read(base+'garden.json'+issue).then(r=>r.json()),pack(base+'ground.pack'+issue),picture(base+'floor.webp'+issue,1)])
 unfold(bytes,meta.fold);return {meta,bytes,soil}
}
// Then everything that grows in them.
export async function nursery(base,issue,plotted){
 const [bytes,young,flower,pf,nk,tk]=await Promise.all([pack(base+'garden.pack'+issue),seedlings(base,issue),picture(base+'flower.webp'+issue),...['ponga','nikau','cabbage'].map(n=>picture(base+n+'.webp'+issue,1))])
 unfold(bytes,(await plotted).meta.near);return {bytes,young,flower,skins:{pf,nk,tk}}
}
// What grove.js draws instead of what is in garden.pack.
const GROWN=new Set(['tk','tkf'])
// pause: a chance to hand the page back, so that planting it never holds the page up.
export async function garden(scene,sky,scan,{meta,bytes,soil},{low=false,pause=()=>{}}={}){
 const root=new T.Group(),put=o=>{o.visible=false;root.add(o)},used=[soil],clock=sky.clock,below=uniform(0),lamps=uniform(1),spin=uniform(0),pixel=uniform(.001),plants=[],groups=[]
 const dry=positionWorld.y.greaterThan(.012).or(below.lessThan(.5)),WARM=vec3(1,.74,.46)
 const eyeward=Fn(()=>{const v=normalize(cameraPosition.sub(positionWorld)),c=cos(spin),s=sin(spin);return vec3(v.x.mul(c).sub(v.z.mul(s)),v.y,v.x.mul(s).add(v.z.mul(c)))})
 const noise=p=>texture(sky.noise,p)
 // --- walls, ground and trunks: their light sits at their corners -------------------------------------------------------
 const solid=async(e,bytes,skins)=>{
  await pause()
  const at=(o,C,n)=>new C(bytes,o,n),g=new T.BufferGeometry(),p=at(e.pos,Int16Array,e.n*4),q=new Float32Array(e.n*3);for(let i=0;i<e.n;i++)for(let k=0;k<3;k++)q[i*3+k]=p[i*4+k]/500
  g.setAttribute('position',new T.BufferAttribute(q,3));g.setAttribute('normal',new T.BufferAttribute(at(e.nor,Int8Array,e.n*4),4,true));g.setAttribute('sky',new T.BufferAttribute(at(e.sky,Uint8Array,e.n*4),4,true));g.setAttribute('lamp',new T.BufferAttribute(at(e.lamp,Uint8Array,e.n*4),4,true));g.setAttribute('uv',new T.BufferAttribute(at(e.uv,Uint16Array,e.n*2),2,true));g.setIndex(new T.BufferAttribute(at(e.idx,e.wide?Uint32Array:Uint16Array,e.t),1))
  const m=new T.MeshBasicNodeMaterial();m.fog=false;if(!e.in)m.maskNode=dry
  const s=attribute('sky','vec4'),l=attribute('lamp','vec4').rgb,light=vertexStage(s.rgb.mul(s.rgb).mul(meta.sky).add(l.mul(l).mul(meta.lamp).mul(lamps)))
  const map=uv().mul(uniform(new T.Vector2(...e.uv1))).add(uniform(new T.Vector2(...e.uv0)))
  let c
  if(e.name==='walls'){
   // Smooth concrete: faint clouding, pinholes, and a darker line where the water has been.
   const w=positionWorld,n=noise(map.mul(vec2(.23,.31))).r.mul(.55).add(noise(map.mul(1.35)).g.mul(.3)).add(noise(map.mul(5.1)).b.mul(.15))
   c=vec3(.33,.325,.315).mul(s.a.mul(2)).mul(n.sub(.5).mul(.55).add(1)).mul(scan.wall(map,.8)).mul(mix(float(.45),float(1),smoothstep(.02,.16,w.y)))
  }else if(e.name.startsWith('stem_')){
   // Tī kōuka: deep corky bark. Nīkau: ringed where old fronds fell, under a smooth green shaft drawn with fine lines. Ponga: matted fibre.
   const kind=e.name.slice(5)
   if(kind==='shaft'){const line=noise(map.mul(vec2(2.4,.05))).g.sub(.5);c=mix(vec3(.150,.205,.070),vec3(.255,.300,.120),smoothstep(.1,1.2,map.y.mul(1.6))).mul(line.mul(.5).add(1))}
   else c=texture(skins[kind==='pt'?'tk':kind],map.mul(uniform(new T.Vector2(...{tk:[1,1.7],nk:[1,2],pf:[1,2.1],pt:[1,1.25]}[kind])))).rgb.mul(uniform(new T.Vector3(...(kind==='pt'?[.86,.78,.70]:[1.1,1.1,1.1]))))
  }else{
   // The floor of the beds: fallen leaves and small green growth, broken up so the picture never repeats at a glance.
   const a=texture(soil,map.mul(.86)).rgb,b=texture(soil,map.yx.mul(.53).add(.37)).rgb,k=smoothstep(.42,.58,noise(map.mul(.11)).r)
   c=mix(a,b,k).mul(noise(map.mul(.07)).g.mul(.7).add(.65))
   // Bark and leaf litter, not lawn.
   c=mix(c,vec3(1.16,.92,.70).mul(dot(c,vec3(.33,.45,.22))),.70).mul(1.5)
   // Down at the water the leaves give way to wet stones and sand.
   const y=positionWorld.y.add(noise(map.mul(.21)).b.sub(.5).mul(.16)),stone=noise(map.mul(2.3)).r.mul(.55).add(noise(map.mul(6.1)).g.mul(.45));c=mix(c,vec3(.27,.235,.195).mul(stone.mul(1.5).add(.25)).mul(mix(float(.42),float(1),smoothstep(.02,.12,y))),smoothstep(.34,.20,y))
  }
  m.colorNode=c.mul(light)
  const o=new T.Mesh(g,m);o.frustumCulled=false;put(o);used.push(g,m)
 }
 for(const e of meta.solids)if(!e.in)await solid(e,bytes)
 // --- plants: one shape, many places -----------------------------------------------------------------------------------
 async function plant({bytes,young,flower,skins}){
 await grove(young,{sky,clock,lamps,spin,pixel,low,put,used,pause,groups})
 const at=(o,C,n)=>new C(bytes,o,n);used.push(flower,...Object.values(skins))
 for(const e of meta.solids)if(e.in&&!GROWN.has(e.name.slice(5)))await solid(e,bytes,skins)
 const total=meta.shapes.reduce((s,e)=>s+e.count,0),each=6,W=each*170,rows=Math.ceil(total*each/W),store=new Float32Array(W*rows*4);let cursor=0
 const table=new T.DataTexture(store,W,rows,T.RGBAFormat,T.FloatType);used.push(table)
 for(const e of meta.shapes){
  await pause();e.first=cursor;const b=new DataView(bytes,e.at,e.count*28)
  for(let i=0;i<e.count;i++,cursor++){
   const o=i*28,k=cursor*each*4,u16=n=>b.getUint16(o+n,true)/65535,i8=n=>b.getInt8(o+n)/127,u8=n=>b.getUint8(o+n)/255
   for(let a=0;a<3;a++)store[k+a]=meta.lo[a]+u16(a*2)*meta.size[a];store[k+3]=u16(6)*8
   for(let a=0;a<4;a++)store[k+4+a]=i8(8+a)
   const S=[0,1,2].map(a=>u8(12+a)**2*meta.sky),L=u8(15)**2*meta.lamp
   store.set([...S,L],k+8)
   for(let d=0;d<3;d++){for(let a=0;a<3;a++)store[k+12+d*4+a]=i8(16+d*3+a)*3*S[a];store[k+15+d*4]=i8(25+d)*3*L}
  }
 }
 table.needsUpdate=true
 const turn=(q,v)=>v.add(cross(q.xyz,cross(q.xyz,v).add(v.mul(q.w))).mul(2))
 // What differs between one plant and the next is only numbers, and those are handed to the shader. So thirty kinds of plant share five shaders,
 // and a phone has five to build before it can show them.
 const num=(x,type)=>uniform(x,type)
 for(const e of meta.shapes){
  if(GROWN.has(e.name))continue
  await pause()
  const reed=e.name.startsWith('reed'),kind=reed?'reed':e.name.split('_')[0],own_=!!e.col,fine=e.side!==undefined,low_=reed||['hk','rr','cx','tt','mt','fn'].includes(kind),g=new T.BufferGeometry(),p=at(e.pos,Int16Array,e.n*4),q=new Float32Array(e.n*3);for(let i=0;i<e.n;i++)for(let k=0;k<3;k++)q[i*3+k]=p[i*4+k]/32767*e.k
  g.setAttribute('position',new T.BufferAttribute(q,3));g.setAttribute('normal',new T.BufferAttribute(at(e.nor,Int8Array,e.n*4),4,true));g.setAttribute('uv',new T.BufferAttribute(at(e.uv,Float32Array,e.n*2),2));if(own_)g.setAttribute('col',new T.BufferAttribute(at(e.col,Uint8Array,e.n*4),4,true));if(fine)g.setAttribute('side',new T.BufferAttribute(at(e.side,Int8Array,e.n*4),4,true));g.setIndex(new T.BufferAttribute(at(e.idx,Uint16Array,e.t),1))
  const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide});m.fog=false
  const nth=instanceIndex.add(num(e.first,'uint')),id=int(nth),tap=n=>{const k=id.mul(each).add(n);return textureLoad(table,ivec2(k.mod(W),k.div(W)))}
  const A=tap(0).toVar(),Q=tap(1).toVar(),L0=tap(2).toVar(),LX=tap(3).toVar(),LY=tap(4).toVar(),LZ=tap(5).toVar()
  const own=hash(nth),n0=normalize(turn(Q,normalGeometry))
  // Air moving through: the whole branch leans a little, each sprig trembles on its own.
  const size=A.w,rel=turn(Q,positionGeometry).mul(size),ph=A.x.mul(.31).add(A.z.mul(.27)),reachUp=smoothstep(.5,6,A.y).mul(.05),gust=sin(clock.mul(.74).add(ph)).mul(.6).add(sin(clock.mul(1.63).add(ph.mul(2.7))).mul(.4))
  // Low plants bend more the higher up them you go, and sprigs in a tree the further out they reach.
  const tip=positionGeometry.y.max(0).pow2().mul(num(low_?{hk:.018,tt:.026,cx:.16,rr:.10,fn:.07,mt:.0}[kind]??.10:0)).add(length(rel).mul(num(low_?0:kind==='po'||kind==='cb'?.10:own_?kind==='pfs'?0:.028:.16))),shiver=sin(clock.mul(2.9).add(own.mul(40))).mul(tip).mul(.35)
  let place=A.xyz.add(rel).add(vec3(gust.mul(reachUp.add(tip.mul(.5))).add(shiver),shiver.mul(.3),gust.mul(reachUp.add(tip.mul(.3))).mul(.6)))
  // A rush is thinner than a pixel from across the water, so its width never falls below most of one.
  if(fine){const far=length(cameraPosition.sub(modelWorldMatrix.mul(vec4(A.xyz,1)).xyz)),wide=max(far.mul(pixel).mul(.42).sub(num(reed?.0030:.0022).mul(size)),0);place=place.add(turn(Q,attribute('side','vec4').xyz).mul(wide))}
  m.positionNode=place
  const light=n=>{const d=vec4(1,n.mul(2/3));return vec4(max(L0.x.add(LX.x.mul(d.y)).add(LY.x.mul(d.z)).add(LZ.x.mul(d.w)),L0.x.mul(.12)),max(L0.y.add(LX.y.mul(d.y)).add(LY.y.mul(d.z)).add(LZ.y.mul(d.w)),L0.y.mul(.12)),max(L0.z.add(LX.z.mul(d.y)).add(LY.z.mul(d.z)).add(LZ.z.mul(d.w)),L0.z.mul(.12)),max(L0.w.add(LX.w.mul(d.y)).add(LY.w.mul(d.z)).add(LZ.w.mul(d.w)),L0.w.mul(.12)))}
  const glow=v=>v.rgb.add(WARM.mul(min(v.a,1.55)).mul(lamps))
  // Seen from far off, the shine along a leaf's edge would be a scatter of white specks: it dies away as a leaf becomes smaller than a point.
  const gloss=vertexStage(smoothstep(.055,.016,length(cameraPosition.sub(modelWorldMatrix.mul(vec4(A.xyz,1)).xyz)).mul(pixel)).mul(.8).add(.2))
  const front=vertexStage(glow(light(n0))),back=vertexStage(glow(light(n0.negate()))),N=normalize(varying(n0)),pick=varying(own),see=eyeward(),toward=dot(N,see),near=toward.greaterThan(0).select(front,back),through=toward.greaterThan(0).select(back,front)
  if(kind==='flower'){
   // From across the water a whole spray is a few points of light. Its picture is never read smaller than it can still be seen in, or the
   // flowers would thin out to nothing and leave the tree bare.
   const px=uv().mul(vec2(512,256)),t=texture(flower,uv()).level(max(length(dFdx(px)),length(dFdy(px))).max(1).log2().min(4.7));m.colorNode=t.rgb.mul(near.mul(1.0).add(through.mul(.6))).mul(mix(float(.8),float(1.25),pick));m.opacityNode=t.a;m.alphaTest=.34
  }else if(reed){
   const h=uv().x,k=uv().y,tone=fract(k.div(10)).mul(10),dryness=k.div(10).floor().div(9),c=mix(vec3(.115,.135,.055),vec3(.30,.205,.090),dryness).mul(tone).mul(h.mul(.95).add(.28)),shade=smoothstep(-.05,.55,h).mul(.85).add(.15)
   m.colorNode=c.mul(near.mul(.7).add(through.mul(.5))).mul(shade).add(near.mul(pow(max(float(1).sub(abs(toward)),1e-4),4)).mul(.05).mul(h))
  }else if(own_){
   // Leaves modelled one by one: their colour, and how deep in the clump they sit, come with the shape. Ponga is silver underneath.
   // The evening is lilac, and lilac light on a green leaf comes back grey: ferns and moss are given back the green the eye would keep.
   const lush=['pf','pfk','fn','mt'].includes(kind)?[.93,1.13,.66]:[1,1,1],q=attribute('col','vec4'),c0=q.rgb.mul(q.rgb).mul(mix(float(.86),float(1.18),pick)).mul(uniform(new T.Vector3(...lush))),under=kind==='pf'?[.215,.275,.155,.50]:kind==='po'?[.205,.232,.178,.46]:[0,0,0,0],c=mix(c0,uniform(new T.Vector3(...under.slice(0,3))),toward.lessThan(0).select(num(under[3]),float(0))),deep=q.a.mul(q.a.mul(.5).add(.5))
   m.colorNode=c.mul(near.mul(.95).add(vec3(1.25,1.15,.65).mul(through).mul(fine?1.0:.55))).add(near.min(vec3(.75)).mul(pow(max(float(1).sub(abs(toward)),1e-4),5).mul(.45).mul(gloss).add(num(kind==='nk'||kind==='tk'?.045:kind==='mt'||kind==='po'||kind==='cb'?.05:.03)))).mul(deep)
  }else m.colorNode=vec3(.075,.060,.048).mul(near)
  m.colorNode=clamp(m.colorNode,vec3(0),vec3(6))
  const o=new T.Mesh(g,m);o.count=e.count;o.frustumCulled=false;o.userData.all=e.count;o.userData.kind=kind;put(o);plants.push(o);used.push(g,m)
 }
 }
 root.visible=false;scene.add(root)
 return {root,plant,below,lamps,pixel,plants,share:low?.55:1,
  place(p,t){root.position.copy(p);root.rotation.y=t;spin.value=t;root.updateMatrixWorld(true)},
  // In the water a tree needs half its leaves. On a slow machine it can spare some in the air as well.
  thin(k){for(const f of groups)f(k<.6*(low?.55:1));for(const o of plants)o.count=Math.ceil(o.userData.all*(['nk','nkf','pf','pfd','pfk','pfs','tk','tkf','branch'].includes(o.userData.kind)&&k>.4?1:['reed','hk','tt','cx','rr','fn'].includes(o.userData.kind)?Math.min(1,k*(low?1.25:1)):k))},
  dispose(){scene.remove(root);for(const x of used)x.dispose()}}
}
