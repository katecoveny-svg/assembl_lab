// The ground the house stands on: stone-coloured garden walls and the beds behind them. What grows there is in grove.js.
import * as T from 'three/webgpu'
import {vec2,vec3,float,uniform,attribute,texture,positionWorld,positionGeometry,dot,mix,smoothstep,uv,varying,vertexStage} from 'three/tsl'
import {unfold} from './fold.js'
import {seedlings,grove} from './grove.js'

const read=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(u);return r}
const pack=u=>read(u).then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
const picture=u=>new T.TextureLoader().loadAsync(u).then(t=>{t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.wrapS=t.wrapT=T.RepeatWrapping;return t})
// The walls and the beds come first, a small file of their own: they are all a phone sees from the water.
export async function plot(base,issue=''){
 const [meta,bytes,soil]=await Promise.all([read(base+'ground.json'+issue).then(r=>r.json()),pack(base+'ground.pack'+issue),picture(base+'floor.webp'+issue)])
 unfold(bytes,meta.fold);return {meta,bytes,soil}
}
// Then everything that grows in them. A phone takes the small things from a smaller sheet.
export const nursery=(base,issue)=>seedlings(base,issue,matchMedia('(pointer:coarse)').matches||innerWidth<780)
// pause: a chance to hand the page back, so that planting it never holds the page up.
export async function garden(scene,sky,scan,{meta,bytes,soil},{low=false,calm=false,pause=()=>{}}={}){
 const root=new T.Group(),put=o=>{o.visible=false;root.add(o)},used=[soil],below=uniform(0),lamps=uniform(1),spin=uniform(0),pixel=uniform(.001),groups=[]
 const dry=positionWorld.y.greaterThan(.012).or(below.lessThan(.5)),noise=p=>texture(sky.noise,p),WARM=vec3(1,.70,.42)
 // The light that gets down to the soil between the plants, as a picture from above. It comes with them; until then the soil has its own.
 const blank=new T.DataTexture(new Uint8Array([90,90,100,0]),1,1);blank.needsUpdate=true;used.push(blank)
 const floor={map:texture(blank),area:uniform(new T.Vector4(0,0,1,1)),range:uniform(new T.Vector4(1,1,1,1)),on:uniform(0)}
 for(const e of meta.solids){
  await pause()
  const at=(o,C,n)=>new C(bytes,o,n),g=new T.BufferGeometry(),p=at(e.pos,Int16Array,e.n*4),q=new Float32Array(e.n*3);for(let i=0;i<e.n;i++)for(let k=0;k<3;k++)q[i*3+k]=p[i*4+k]/500
  g.setAttribute('position',new T.BufferAttribute(q,3));g.setAttribute('normal',new T.BufferAttribute(at(e.nor,Int8Array,e.n*4),4,true));g.setAttribute('sky',new T.BufferAttribute(at(e.sky,Uint8Array,e.n*4),4,true));g.setAttribute('lamp',new T.BufferAttribute(at(e.lamp,Uint8Array,e.n*4),4,true));g.setAttribute('uv',new T.BufferAttribute(at(e.uv,Uint16Array,e.n*2),2,true));g.setIndex(new T.BufferAttribute(at(e.idx,e.wide?Uint32Array:Uint16Array,e.t),1))
  const m=new T.MeshBasicNodeMaterial();m.fog=false;m.maskNode=dry
  const s=attribute('sky','vec4'),l=attribute('lamp','vec4').rgb,light=vertexStage(s.rgb.mul(s.rgb).mul(meta.sky).add(l.mul(l).mul(meta.lamp).mul(lamps)))
  const map=uv().mul(uniform(new T.Vector2(...e.uv1))).add(uniform(new T.Vector2(...e.uv0)))
  if(e.name==='walls'){
   // Smooth concrete: faint clouding, pinholes, and a darker line where the water has been.
   const w=positionWorld,n=noise(map.mul(vec2(.23,.31))).r.mul(.55).add(noise(map.mul(1.35)).g.mul(.3)).add(noise(map.mul(5.1)).b.mul(.15))
   m.colorNode=vec3(.33,.325,.315).mul(s.a.mul(2)).mul(n.sub(.5).mul(.55).add(1)).mul(scan.wall(map,.8)).mul(mix(float(.45),float(1),smoothstep(.02,.16,w.y))).mul(light)
  }else{
   // The floor of the beds: fallen leaves and small green growth, broken up so the picture never repeats at a glance.
   const a=texture(soil,map.mul(.86)).rgb,b=texture(soil,map.yx.mul(.53).add(.37)).rgb,k=smoothstep(.42,.58,noise(map.mul(.11)).r)
   let c=mix(a,b,k).mul(noise(map.mul(.07)).g.mul(.7).add(.65))
   // Bark and leaf litter, not lawn.
   c=mix(c,vec3(1.16,.92,.70).mul(dot(c,vec3(.33,.45,.22))),.70).mul(1.5)
   // Down at the water the leaves give way to wet stones and sand.
   const y=positionWorld.y.add(noise(map.mul(.21)).b.sub(.5).mul(.16)),stone=noise(map.mul(2.3)).r.mul(.55).add(noise(map.mul(6.1)).g.mul(.45));c=mix(c,vec3(.27,.235,.195).mul(stone.mul(1.5).add(.25)).mul(mix(float(.42),float(1),smoothstep(.02,.12,y))),smoothstep(.34,.20,y))
   // Down between the plants it is dark, and so is the ring round the foot of every trunk.
   const P=varying(positionGeometry),A=floor.area,where=vec2(P.x.sub(A.x).mul(A.z),P.z.negate().sub(A.y).mul(A.w)),v=floor.map.sample(where).toVar(),on=smoothstep(0,.03,where.x).mul(smoothstep(0,.03,where.x.oneMinus())).mul(smoothstep(0,.04,where.y)).mul(smoothstep(0,.04,where.y.oneMinus())).mul(floor.on),under=v.mul(v).mul(floor.range)
   m.colorNode=c.mul(mix(light,under.rgb.add(WARM.mul(under.a).mul(lamps)),on))
  }
  const o=new T.Mesh(g,m);o.frustumCulled=false;put(o);used.push(g,m)
 }
 root.visible=false;scene.add(root)
 return {root,below,lamps,pixel,share:1,plant:young=>grove(young,{sky,clock:sky.clock,lamps,spin,pixel,low,calm,below,put,used,pause,groups,floor}),
  place(p,t){root.position.copy(p);root.rotation.y=t;spin.value=t;root.updateMatrixWorld(true)},
  // The water's mirror needs only half the leaves. moonrise.js asks for the view with all of them (1) and for the mirror with half (.5).
  thin(k){for(const f of groups)f(k<.75)},
  dispose(){scene.remove(root);for(const x of used)x.dispose()}}
}
