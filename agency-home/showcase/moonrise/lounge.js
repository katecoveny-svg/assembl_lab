// The living room and the table: the sofa and its cushions, the throw, the rug, two easy chairs, six at the table, and three hundred and
// fifty books. Modelled in code at real sizes, the upholstery stuffed by a cloth simulation, and lit by tracing the evening and the lamps
// through the finished house. They belong to the house and are measured from it. Made by tools/house-on-the-water/lounge.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,float,attribute,texture,positionGeometry,positionWorld,normalWorld,normalLocal,cameraPosition,normalize,max,dot,pow,mix,smoothstep,abs,step,varying,length,fract,dFdx,dFdy} from 'three/tsl'
import {unfold} from './fold.js'
import {close} from './weave.js'

export async function furnish(base,low,issue=''){
 const get=async n=>{const r=await fetch(base+n+issue);if(!r.ok)throw new Error(n);return r}
 const [meta,bytes,light]=await Promise.all([get('lounge.json').then(r=>r.json()),get('lounge.pack').then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),new T.TextureLoader().loadAsync(base+'lounge'+(low?'-s':'')+'.webp'+issue)])
 unfold(bytes,meta.fold);return {meta,bytes,light}
}
// Where the lamps are that a polished thing could mirror: place, size, and how bright.
const LAMPS=[[2.1,3.03,-1.45,.05,[132,87,47]],[2.1,2.99,-1.45,.24,[9.5,6.7,4]]]
export function lounge(put,used,sky,{meta,light},{up,glow,fabric,back,local,hearth,scan,about=glow,slow=null},pause=()=>{}){
 used.push(light);light.colorSpace=T.NoColorSpace;light.flipY=false;light.generateMipmaps=false;light.minFilter=T.LinearFilter
 const p=up.place,v=normalize(cameraPosition.sub(positionWorld)),n=normalWorld,facing=max(dot(n,v),0),noise=q=>texture(sky.noise,q)
 // Two pictures, one above the other: what the evening gives, and what the lamps give.
 const at=attribute('uv','vec2'),open=(row,range)=>pow(texture(light,vec2(at.x,at.y.add(row).mul(.5))).rgb,vec3(2/.75)).mul(range),calm=c=>mix(c,vec3(dot(c,vec3(.36,.50,.14))),.20)
 const mapped=slow?slow.cloth(p):up.under(open(0,meta.light[0])).add(calm(open(1,meta.light[1])).mul(glow)),sq=(k,m)=>{const a=attribute(k,'vec4').rgb;return a.mul(a).mul(m)},held=slow?varying(sq('sky',meta.corner[0])).mul(slow.dusk).add(slow.corner(p)):varying(up.under(sq('sky',meta.corner[0])).add(calm(sq('lamp',meta.corner[1])).mul(glow)))
 const tint=attribute('col','vec4').rgb.mul(255/184),base=tint.mul(tint),fin=attribute('fin','vec4'),own=fin.w
 // The evening through the glass along the front and at the end by the table, the lamps, and otherwise the room.
 const mirrored=(lit,rough)=>Fn(()=>{
  const soft=rough*rough*1.1+.012,within=(x,a,z,s)=>smoothstep(s.negate().add(a),s.add(a),x).mul(smoothstep(s.add(z),s.negate().add(z),x))
  const t=float(3.6).sub(p.z).div(max(local.z,.001)).toVar(),s=t.clamp(.2,6).mul(soft).toVar(),e=float(9.5).sub(p.x).div(max(local.x,.001)).toVar(),r=e.clamp(.2,6).mul(soft).toVar()
  const front=step(.001,local.z).mul(within(p.y.add(local.y.mul(t)),1.12,4.13,s)).mul(within(p.x.add(local.x.mul(t)),-9.4,9.4,s)),end=step(.001,local.x).mul(within(p.y.add(local.y.mul(e)),1.12,4.13,r)).mul(within(p.z.add(local.z.mul(e)),-4.3,3.6,r))
  const far=sky.seen(normalize(vec3(back.x,abs(back.y).add(.035),back.z)),2.2),k=2/rough**4-2,glint=vec3(0).toVar()
  for(const[x,y,z,size,c]of LAMPS){const d=vec3(x,y,z).sub(p),l=length(d);glint.addAssign(vec3(...c).mul(pow(max(dot(local,d.div(l)),0),k)).mul((k+8)/25.1*Math.PI*size*size).div(l.mul(l)))}
  return mix(lit.mul(.46).add(vec3(.030,.021,.014).mul(about)),far.mul(.86),max(front,end)).add(glint.mul(slow?slow.level(0):glow))
 })()
 const surface=(kind,lit,corded)=>{
  // The cord sewn into a seam sits half inside the cushion, where hardly any light was found for it. It is the same cloth, so it is lit nearly as brightly.
  if(corded)lit=lit.mul(1.7).add(vec3(.05,.036,.024).mul(about))
  if(kind==='boucle'||kind==='wool'||kind==='linen'||kind==='loop'){
   // The fuzz on cloth catches a little light at the edge of every shape.
   const c=(kind==='boucle'?base.mul(fabric):base).mul(scan.face(kind,p,normalLocal)).mul(pow(float(1).sub(facing),2.6).mul(.36).add(.95));return c.mul(lit).add(hearth(c))
  }
  const F=pow(float(1).sub(facing),5)
  if(kind==='hide'){
   // Leather: a fine pebble, and softer and lighter where it has been sat on.
   const {broad,at}=close(sky.noise,p,normalLocal),skin=scan.face('hide',p,normalLocal),grain=skin.sub(1),worn=broad(at.mul(1.15)),c=base.mul(vec3(.90,.80,.72)).mul(skin).mul(worn.mul(.30).add(1))
   return c.mul(lit).add(mirrored(lit,.54).mul(F.mul(.46).add(.036)).mul(grain.mul(1.4).add(worn.mul(.6)).add(1).max(.2))).add(hearth(c))
  }
  if(kind==='stone'){
   // Travertine: soft beds of colour, finer ones across them, and here and there a pit.
   const {fine}=close(sky.noise,p,normalLocal),bed=noise(vec2(p.x.mul(.42).add(p.z.mul(.16)),p.z.mul(1.5).add(p.y))).r.mul(.6).add(mix(float(.5),noise(vec2(p.x.mul(1.9),p.z.mul(4.1))).g,smoothstep(.3,.8,abs(normalLocal.y))).mul(.4)),vein=fine(vec2(p.x.mul(1.1).add(p.z.mul(.3)),p.z.mul(6.7).add(p.y.mul(3))),6.7,4.8),pit=smoothstep(.76,.84,noise(vec2(p.x.mul(5.1),p.z.mul(8.3))).b)
   const c=base.mul(bed.sub(.5).mul(.62).add(vein.mul(smoothstep(.3,.8,abs(normalLocal.y)).mul(.42).add(.10))).add(1)).mul(mix(float(1),float(.76),pit));return c.mul(lit).add(mirrored(lit,.30).mul(F.mul(.85).add(.04)).mul(mix(float(1),float(.4),pit))).add(hearth(c))
  }
  if(kind==='wood'){
   // Grain runs along each arm and leg, however it bends.
   const c=base.mul(scan.oak(fin.z.mul(.14).add(own.mul(17.3)),fin.y.mul(2).add(own.mul(31.7)),1.3))
   return c.mul(lit).add(mirrored(lit,.40).mul(F.mul(.8).add(.04)).mul(.72)).add(hearth(c))
  }
  // Books. Each knows how wide and how tall it is, and where on it this point lies: across the spine, up it, and back from it.
  const leaf=attribute('leaf','vec4'),w=fin.x.div(20),h=fin.y.div(2.5),s=leaf.x.sub(.5).mul(w).toVar(),y=leaf.y.mul(h).toVar(),deep=leaf.z,px=max(max(length(dFdx(p)),length(dFdy(p))),.00005).toVar(),r=k=>fract(own.mul(k).add(.137))
  const inside=(x,a)=>smoothstep(px.mul(.6),px.mul(-.6),abs(x).sub(a)),between=(x,a,b)=>inside(x.sub(a.add(b).mul(.5)),b.sub(a).mul(.5)),spine=step(deep,.10).mul(step(abs(normalLocal.y),.5)),lum=dot(base,vec3(.3,.6,.1))
  const ink=mix(mix(vec3(.60,.47,.26),vec3(.62,.58,.50),step(.5,r(3.7))),mix(vec3(.045,.035,.045),vec3(.24,.075,.06),step(.72,r(5.3))),step(.17,lum))
  // Lettering too small to read from here: strokes of uneven width, in words.
  const word=(u,scale)=>smoothstep(.42,.58,noise(vec2(u.mul(scale).add(own.mul(9.1)),own.mul(4.3))).b).mul(.55).add(.45),lo=h.mul(r(2.3).mul(.14).add(.24)),hi=h.mul(r(7.9).mul(.08).add(.72))
  const title=inside(s,w.mul(r(11.3).mul(.09).add(.13)).min(.0062)).mul(between(y,lo,hi)).mul(word(y,1.9)).mul(step(.12,r(1.9))),name_=inside(s,w.mul(.34)).mul(between(y,h.sub(.030),h.sub(.0255))).mul(step(.35,r(6.1))),mark=inside(s,w.mul(.13).min(.004)).mul(between(y,float(.016),float(.024))).mul(step(.3,r(8.7)))
  const band=between(y,h.mul(.80),h.mul(.90)).mul(step(.80,r(4.9))),rule=between(y,h.mul(.775),h.mul(.781)).add(between(y,h.mul(.919),h.mul(.925))).mul(step(.80,r(4.9)))
  const {fine}=close(sky.noise,p,normalLocal),cloth=fine(vec2(p.x.mul(9.1),p.y.mul(9.7)),9.4,3.4).mul(.5).add(1)
  let c=base.mul(cloth);c=mix(c,mix(base.mul(.35),base.mul(1.5).add(.05),step(lum,.10)),band.mul(spine));c=mix(c,ink,max(max(title,name_),max(mark,rule)).mul(.86).mul(spine))
  // On top: the edges of the pages between two boards.
  const pages=inside(s,w.mul(.5).sub(.0026)).mul(step(.5,normalLocal.y)).mul(smoothstep(.02,.05,deep));c=mix(c,vec3(.60,.54,.44).mul(noise(vec2(s.mul(29),own)).r.mul(.36).add(.80)),pages)
  // A spine is round, and where two books meet hardly any light gets in.
  const edge=abs(leaf.x.mul(2).sub(1)),tuck=mix(float(1),float(1).sub(pow(edge,5).mul(.62)),spine).mul(mix(float(1),smoothstep(0,.012,y).mul(.45).add(.55),step(abs(normalLocal.y),.5)))
  return c.mul(tuck).mul(lit).add(hearth(c))
 }
 const made=new Map(),look=(kind,charted)=>{
  const k=kind+charted;if(made.has(k))return made.get(k)
  const m=new T.MeshBasicNodeMaterial({side:charted||kind!=='wool'?T.FrontSide:T.DoubleSide});m.fog=false;m.positionNode=up.rooms.at(positionGeometry);m.maskNode=up.rooms.shown;m.colorNode=surface(kind,charted?mapped:held,kind==='boucle'&&!charted);made.set(k,m);used.push(m);return m
 }
 // inside: what only shows once you are in the room, which has a file of its own.
 const add=async(bytes,inside=0)=>{for(const f of meta.parts){
  if(!!f.in!=!!inside)continue
  await pause()
  const g=new T.BufferGeometry(),take=(o,C,n)=>new C(bytes,o,n),q=take(f.pos,Int16Array,f.count*4),xyz=new Float32Array(f.count*3)
  for(let i=0;i<f.count;i++)for(let k=0;k<3;k++)xyz[i*3+k]=q[i*4+k]*meta.scale+meta.origin[k]
  g.setAttribute('position',new T.BufferAttribute(xyz,3));g.setAttribute('normal',new T.BufferAttribute(take(f.nor,Int8Array,f.count*4),4,true))
  for(const k of['col','fin','sky','lamp','leaf'])if(f[k]!==undefined&&!(slow&&k==='lamp'))g.setAttribute(k,new T.BufferAttribute(take(f[k],Uint8Array,f.count*4),4,true))
  if(f.uv!==undefined)g.setAttribute('uv',new T.BufferAttribute(take(f.uv,Uint16Array,f.count*2),2,true))
  g.setIndex(new T.BufferAttribute(take(f.idx,f.wide?Uint32Array:Uint16Array,f.index),1))
  slow?.dress(g,'lounge',f);const o=new T.Mesh(g,look(f.kind,f.uv!==undefined));o.name='lounge:'+(f.in?'i':'')+f.pos;put(o);used.push(g)
 }}
 return {add}
}
