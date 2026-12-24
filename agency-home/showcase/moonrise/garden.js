// The ground the house stands on: stone-coloured garden walls, trees in flower, low bushes and rushes. Every leaf is a small folded
// shape placed where a branch ends, and every cluster of leaves carries the light that was traced to it through the rest of the tree:
// how much, what colour and from which side. That is what makes a crown read as a crown, dark inside and lit at its edges.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,vec4,float,int,ivec2,uniform,attribute,texture,textureLoad,positionWorld,positionLocal,cameraPosition,normalize,max,min,dot,mix,smoothstep,exp,sin,cos,pow,abs,uv,length,clamp,instanceIndex,cross,hash,varying,vertexStage,reflect,fract,modelWorldMatrix,normalGeometry,positionGeometry,frontFacing} from 'three/tsl'
import {unfold} from './fold.js'

const read=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(u);return r}
export async function nursery(base,low,issue=''){
 const load=(n,srgb)=>new T.TextureLoader().loadAsync(base+n+issue).then(t=>{t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.flipY=false;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;return t})
 const [meta,bytes,leaf,bark,flower,floor,ponga,nikau,cabbage]=await Promise.all([read(base+'garden.json'+issue).then(r=>r.json()),read(base+'garden.pack'+issue).then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),load('leaf.webp',true),load('bark.webp',true),load('flower.webp',true),load('floor.webp',true),load('ponga.webp',true),load('nikau.webp',true),load('cabbage.webp',true)])
 unfold(bytes,meta.fold)
 for(const t of [bark,floor,ponga,nikau,cabbage])t.wrapS=t.wrapT=T.RepeatWrapping
 return {meta,bytes,leaf,bark,flower,skins:{soil:floor,pf:ponga,nk:nikau,tk:cabbage}}
}
export function garden(scene,sky,{meta,bytes,leaf,bark,flower,skins},{low=false,growing=false}={}){
 const root=new T.Group(),used=[leaf,bark,flower,...Object.values(skins)],clock=sky.clock,below=uniform(0),lamps=uniform(1),spin=uniform(0),pixel=uniform(.001),grow=uniform(1),plants=[]
 const at=(o,C,n)=>new C(bytes,o,n),dry=positionWorld.y.greaterThan(.012).or(below.lessThan(.5)),WARM=vec3(1,.74,.46)
 const eyeward=Fn(()=>{const v=normalize(cameraPosition.sub(positionWorld)),c=cos(spin),s=sin(spin);return vec3(v.x.mul(c).sub(v.z.mul(s)),v.y,v.x.mul(s).add(v.z.mul(c)))})
 const noise=p=>texture(sky.noise,p)
 // Where each plant stands, found from the foot of its trunk, so it can grow from there. The nearest to the water come up first.
 const feet=[]
 if(growing)for(const e of meta.solids){
  if(e.name!=='trunk'&&!e.name.startsWith('stem_'))continue
  const p=at(e.pos,Int16Array,e.n*4),kind=e.name==='trunk'?'leaf':e.name==='stem_shaft'?'nk':e.name.slice(5);if(e.name==='stem_shaft')continue
  for(let i=0;i<e.n;i++){const x=p[i*4]/500,y=p[i*4+1]/500,z=p[i*4+2]/500;if(y>.72)continue;const f=feet.find(f=>f.kind===kind&&Math.hypot(f.x/f.n-x,f.z/f.n-z)<1.1);if(f){f.x+=x;f.z+=z;f.n++}else feet.push({kind,x,z,n:1})}
 }
 for(const f of feet){f.x/=f.n;f.z/=f.n}
 const late=(x,z)=>Math.min(1,Math.hypot(x-34,z-11)/58),foot=(kind,x,z,y=1e3)=>{let best=null,d=y<1.7?-1:y<1e2?7:1e9;for(const f of feet)if(f.kind===kind){const q=Math.hypot(f.x-x,f.z-z);if(q<d){d=q;best=f}}return best?[best.x,.42,best.z,late(best.x,best.z)]:[x,.42,z,late(x,z)]}
 const risen=w=>smoothstep(w.mul(.5),w.mul(.5).add(.5),grow)
 // --- walls, ground and trunks: their light sits at their corners -------------------------------------------------------
 for(const e of meta.solids){
  const g=new T.BufferGeometry(),p=at(e.pos,Int16Array,e.n*4),q=new Float32Array(e.n*3);for(let i=0;i<e.n;i++)for(let k=0;k<3;k++)q[i*3+k]=p[i*4+k]/500
  g.setAttribute('position',new T.BufferAttribute(q,3));g.setAttribute('normal',new T.BufferAttribute(at(e.nor,Int8Array,e.n*4),4,true));g.setAttribute('sky',new T.BufferAttribute(at(e.sky,Uint8Array,e.n*4),4,true));g.setAttribute('lamp',new T.BufferAttribute(at(e.lamp,Uint8Array,e.n*4),4,true));g.setAttribute('uv',new T.BufferAttribute(at(e.uv,Uint16Array,e.n*2),2,true));g.setIndex(new T.BufferAttribute(at(e.idx,e.wide?Uint32Array:Uint16Array,e.t),1))
  const m=new T.MeshBasicNodeMaterial();m.fog=false;m.maskNode=dry
  const s=attribute('sky','vec4'),l=attribute('lamp','vec4').rgb,light=vertexStage(s.rgb.mul(s.rgb).mul(meta.sky).add(l.mul(l).mul(meta.lamp).mul(lamps)))
  const map=uv().mul(vec2(...e.uv1)).add(vec2(...e.uv0))
  let c
  if(e.name==='trunk')c=texture(bark,map).rgb.mul(.95)
  else if(e.name==='walls'){
   // Smooth concrete: faint clouding, pinholes, and a darker line where the water has been.
   const w=positionWorld,n=noise(map.mul(vec2(.23,.31))).r.mul(.55).add(noise(map.mul(1.35)).g.mul(.3)).add(noise(map.mul(5.1)).b.mul(.15))
   c=vec3(.33,.325,.315).mul(s.a.mul(2)).mul(n.sub(.5).mul(.55).add(1)).mul(mix(float(.45),float(1),smoothstep(.02,.16,w.y)))
  }else if(e.name.startsWith('stem_')){
   // Tī kōuka: deep corky bark. Nīkau: ringed where old fronds fell, under a smooth green shaft drawn with fine lines. Ponga: matted fibre.
   const kind=e.name.slice(5)
   if(kind==='shaft'){const line=noise(map.mul(vec2(2.4,.05))).g.sub(.5);c=mix(vec3(.150,.205,.070),vec3(.255,.300,.120),smoothstep(.1,1.2,map.y.mul(1.6))).mul(line.mul(.5).add(1))}
   else c=texture(skins[kind],map.mul(vec2(...{tk:[1,1.7],nk:[1,2],pf:[1,2.1]}[kind]))).rgb.mul(1.1)
  }else{
   // The floor of the beds: fallen leaves and small green growth, broken up so the picture never repeats at a glance.
   const a=texture(skins.soil,map.mul(.86)).rgb,b=texture(skins.soil,map.yx.mul(.53).add(.37)).rgb,k=smoothstep(.42,.58,noise(map.mul(.11)).r)
   c=mix(a,b,k).mul(noise(map.mul(.07)).g.mul(.7).add(.65))
  }
  m.colorNode=c.mul(light)
  if(growing&&(e.name==='trunk'||e.name.startsWith('stem_'))){
   const kind=e.name==='trunk'?'leaf':e.name==='stem_shaft'?'nk':e.name.slice(5),b=new Float32Array(e.n*4);for(let i=0;i<e.n;i++)b.set(foot(kind,q[i*3],q[i*3+2]),i*4)
   g.setAttribute('foot',new T.BufferAttribute(b,4));const f=attribute('foot','vec4');m.positionNode=f.xyz.add(positionGeometry.sub(f.xyz).mul(risen(f.w)))
  }
  const o=new T.Mesh(g,m);o.frustumCulled=false;root.add(o);used.push(g,m)
 }
 // --- plants: one shape, many places -----------------------------------------------------------------------------------
 const total=meta.shapes.reduce((s,e)=>s+e.count,0),each=growing?7:6,W=each*170,rows=Math.ceil(total*each/W),store=new Float32Array(W*rows*4);let cursor=0
 const table=new T.DataTexture(store,W,rows,T.RGBAFormat,T.FloatType);used.push(table)
 for(const e of meta.shapes){
  e.first=cursor;const b=new DataView(bytes,e.at,e.count*28)
  for(let i=0;i<e.count;i++,cursor++){
   const o=i*28,k=cursor*each*4,u16=n=>b.getUint16(o+n,true)/65535,i8=n=>b.getInt8(o+n)/127,u8=n=>b.getUint8(o+n)/255
   for(let a=0;a<3;a++)store[k+a]=meta.lo[a]+u16(a*2)*meta.size[a];store[k+3]=u16(6)*8
   for(let a=0;a<4;a++)store[k+4+a]=i8(8+a)
   const S=[0,1,2].map(a=>u8(12+a)**2*meta.sky),L=u8(15)**2*meta.lamp
   store.set([...S,L],k+8)
   for(let d=0;d<3;d++){for(let a=0;a<3;a++)store[k+12+d*4+a]=i8(16+d*3+a)*3*S[a];store[k+15+d*4]=i8(25+d)*3*L}
   if(growing){const n=e.name.startsWith('reed')?'reed':e.name.split('_')[0];store.set(foot({leaf:'leaf',branch:'leaf',flower:'leaf',nkf:'nk',tkf:'tk',pfd:'pf',pfk:'pf',pfs:'pf'}[n]??n,store[k],store[k+2],store[k+1]),k+24)}
  }
 }
 table.needsUpdate=true
 const turn=(q,v)=>v.add(cross(q.xyz,cross(q.xyz,v).add(v.mul(q.w))).mul(2))
 for(const e of meta.shapes){
  const reed=e.name.startsWith('reed'),kind=reed?'reed':e.name.split('_')[0],own_=!!e.col,fine=e.side!==undefined,low_=reed||['hk','rr','cx','tt','mt','fn'].includes(kind),g=new T.BufferGeometry(),p=at(e.pos,Int16Array,e.n*4),q=new Float32Array(e.n*3);for(let i=0;i<e.n;i++)for(let k=0;k<3;k++)q[i*3+k]=p[i*4+k]/32767*e.k
  g.setAttribute('position',new T.BufferAttribute(q,3));g.setAttribute('normal',new T.BufferAttribute(at(e.nor,Int8Array,e.n*4),4,true));g.setAttribute('uv',new T.BufferAttribute(at(e.uv,Float32Array,e.n*2),2));if(own_)g.setAttribute('col',new T.BufferAttribute(at(e.col,Uint8Array,e.n*4),4,true));if(fine)g.setAttribute('side',new T.BufferAttribute(at(e.side,Int8Array,e.n*4),4,true));g.setIndex(new T.BufferAttribute(at(e.idx,Uint16Array,e.t),1))
  const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide});m.fog=false;m.maskNode=dry
  const id=int(instanceIndex).add(e.first),tap=n=>{const k=id.mul(each).add(n);return textureLoad(table,ivec2(k.mod(W),k.div(W)))}
  const A=tap(0).toVar(),Q=tap(1).toVar(),L0=tap(2).toVar(),LX=tap(3).toVar(),LY=tap(4).toVar(),LZ=tap(5).toVar()
  const own=hash(instanceIndex.add(e.first)),n0=normalize(turn(Q,normalGeometry))
  // Air moving through: the whole branch leans a little, each sprig trembles on its own.
  const size=A.w,rel=turn(Q,positionGeometry).mul(size),ph=A.x.mul(.31).add(A.z.mul(.27)),reachUp=smoothstep(.5,6,A.y).mul(.05),gust=sin(clock.mul(.74).add(ph)).mul(.6).add(sin(clock.mul(1.63).add(ph.mul(2.7))).mul(.4))
  const tip=low_?positionGeometry.y.max(0).pow2().mul({hk:.018,tt:.026,cx:.16,rr:.10,fn:.07,mt:.0}[kind]??.10):length(rel).mul(own_?kind==='pfs'?0:.028:.16),shiver=sin(clock.mul(2.9).add(own.mul(40))).mul(tip).mul(.35)
  // Growing: a plant comes up from its foot, and its leaves open once the branches are there to hold them.
  const F=growing?tap(6).toVar():null,up=growing?risen(F.w).toVar():null,root_=growing?(low_?A.xyz:F.xyz.add(A.xyz.sub(F.xyz).mul(up))):A.xyz,open_=growing?(low_?up:smoothstep(.30,1,up)):float(1)
  let place=root_.add(growing?rel.mul(open_):rel).add(vec3(gust.mul(reachUp.add(tip.mul(.5))).add(shiver),shiver.mul(.3),gust.mul(reachUp.add(tip.mul(.3))).mul(.6)))
  // A rush is thinner than a pixel from across the water, so its width never falls below most of one.
  if(fine){const far=length(cameraPosition.sub(modelWorldMatrix.mul(vec4(A.xyz,1)).xyz)),wide=max(far.mul(pixel).mul(.42).sub(float(reed?.0030:.0022).mul(size)),0);place=place.add(turn(Q,attribute('side','vec4').xyz).mul(growing?wide.mul(open_):wide))}
  m.positionNode=place
  const light=n=>{const d=vec4(1,n.mul(2/3));return vec4(max(L0.x.add(LX.x.mul(d.y)).add(LY.x.mul(d.z)).add(LZ.x.mul(d.w)),L0.x.mul(.12)),max(L0.y.add(LX.y.mul(d.y)).add(LY.y.mul(d.z)).add(LZ.y.mul(d.w)),L0.y.mul(.12)),max(L0.z.add(LX.z.mul(d.y)).add(LY.z.mul(d.z)).add(LZ.z.mul(d.w)),L0.z.mul(.12)),max(L0.w.add(LX.w.mul(d.y)).add(LY.w.mul(d.z)).add(LZ.w.mul(d.w)),L0.w.mul(.12)))}
  const glow=v=>v.rgb.add(WARM.mul(min(v.a,1.55)).mul(lamps))
  const front=vertexStage(glow(light(n0))),back=vertexStage(glow(light(n0.negate()))),N=normalize(varying(n0)),pick=varying(own),see=eyeward(),toward=dot(N,see),near=toward.greaterThan(0).select(front,back),through=toward.greaterThan(0).select(back,front)
  if(kind==='leaf'){
   const t=texture(leaf,uv()).rgb,tw=uv().x.lessThan(-.5),c=t.mul(mix(float(.42),float(.86),pick)).mul(e.name==='leaf_d'?vec3(1.62,1.60,1.75):1),shine=pow(max(float(1).sub(abs(toward)),1e-4),5).mul(.55).add(.035)
   m.colorNode=tw.select(vec3(.075,.060,.048).mul(near),c.mul(near).mul(.92).add(c.mul(vec3(1.35,1.2,.62)).mul(through).mul(.70)).add(near.min(vec3(.75)).mul(shine)))
  }else if(kind==='flower'){
   const t=texture(flower,uv());m.colorNode=t.rgb.mul(near.mul(1.0).add(through.mul(.6))).mul(mix(float(.8),float(1.25),pick));m.opacityNode=t.a;m.alphaTest=.34
  }else if(reed){
   const h=uv().x,k=uv().y,tone=fract(k.div(10)).mul(10),dryness=k.div(10).floor().div(9),c=mix(vec3(.115,.135,.055),vec3(.30,.205,.090),dryness).mul(tone).mul(h.mul(.95).add(.28)),shade=smoothstep(-.05,.55,h).mul(.85).add(.15)
   m.colorNode=c.mul(near.mul(.7).add(through.mul(.5))).mul(shade).add(near.mul(pow(max(float(1).sub(abs(toward)),1e-4),4)).mul(.05).mul(h))
  }else if(own_){
   // Leaves modelled one by one: their colour, and how deep in the clump they sit, come with the shape. Ponga is silver underneath.
   const q=attribute('col','vec4'),c0=q.rgb.mul(q.rgb).mul(mix(float(.86),float(1.18),pick)),c=kind==='pf'?mix(c0,vec3(.30,.335,.285),toward.lessThan(0).select(float(.72),float(0))):c0,deep=q.a.mul(q.a.mul(.5).add(.5))
   m.colorNode=c.mul(near.mul(.95).add(vec3(1.25,1.15,.65).mul(through).mul(fine?1.0:.55))).add(near.min(vec3(.75)).mul(pow(max(float(1).sub(abs(toward)),1e-4),5).mul(.45).add(kind==='nk'||kind==='tk'?.045:kind==='mt'?.05:.03))).mul(deep)
  }else m.colorNode=vec3(.075,.060,.048).mul(near)
  m.colorNode=clamp(m.colorNode,vec3(0),vec3(6))
  const o=new T.Mesh(g,m);o.count=e.count;o.frustumCulled=false;o.userData.all=e.count;o.userData.kind=kind;root.add(o);plants.push(o);used.push(g,m)
 }
 root.visible=false;scene.add(root)
 return {root,below,lamps,pixel,grow,plants,share:low?.55:1,
  place(p,t){root.position.copy(p);root.rotation.y=t;spin.value=t;root.updateMatrixWorld(true)},
  // In the water a tree needs half its leaves. On a slow machine it can spare some in the air as well.
  thin(k){for(const o of plants)o.count=Math.ceil(o.userData.all*(['nk','nkf','pf','pfd','pfk','pfs','tk','tkf','branch'].includes(o.userData.kind)&&k>.4?1:['reed','hk','tt','cx','rr','fn'].includes(o.userData.kind)?Math.min(1,k*(low?1.25:1)):k))},
  dispose(){scene.remove(root);for(const x of used)x.dispose()}}
}
