// The living room and the table: the sofa and its cushions, the throw, the rug, two easy chairs, six at the table, and three hundred and
// fifty books. Modelled in code at real sizes, the upholstery stuffed by a cloth simulation, and lit by tracing the evening and the lamps
// through the finished house. They belong to the house and are measured from it. Made by tools/house-on-the-water/lounge.
import * as T from 'three/webgpu'
import {Fn,uniform,vec2,vec3,float,attribute,texture,positionGeometry,positionWorld,normalWorld,normalLocal,cameraPosition,normalize,max,dot,pow,mix,smoothstep,abs,step,varying,length,fract,dFdx,dFdy} from 'three/tsl'
import {unfold} from './fold.js'
import {close,travertine} from './weave.js'
import {work} from './shape.js'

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
 const slab={map:new T.Texture(),on:uniform(0),range:uniform(new T.Vector2(1,1)),at:uniform(new T.Vector4(0,0,1,0))};{const t=slab.map;t.colorSpace=T.NoColorSpace;t.flipY=false;t.generateMipmaps=false;t.minFilter=T.LinearFilter;used.push(t)}
 // Most of the light in the room comes down from the lamp over the sofa, some from the globes beside it and from the ceiling. What leans towards
 // them is brighter, so cloth has threads and leather has a grain that stand up.
 const from=(x,y,z,k)=>{const d=vec3(x,y,z).sub(p),l=length(d);return d.div(l.mul(l).mul(l).max(.05)).mul(k)},way=varying(normalize(from(2.1,2.95,-1.45,1).add(from(-1.44,2.79,-2.84,.30)).add(from(-1.2,2.35,-2.67,.18)).add(from(7,2.9,-.53,.6)).add(vec3(0,.10,.03)))),flat=normalize(normalLocal)
 const leans=(kind,pull)=>{const K=scan.lean(kind,p,flat);return dot(K,way).sub(dot(flat,way)).mul(pull).add(1).clamp(kind==='boucle'?.58:.35,1.6)}
 const surface=(kind,lit,corded)=>{
  // The cord sewn into a seam sits half inside the cushion, where hardly any light was found for it. It is the same cloth, so it is lit nearly as brightly.
  if(corded)lit=lit.mul(1.7).add(vec3(.05,.036,.024).mul(about))
  if(kind==='boucle'||kind==='wool'||kind==='linen'||kind==='loop'){
   // The fuzz on cloth catches a little light at the edge of every shape.
   const c=(kind==='boucle'?base.mul(fabric):base).mul(scan.face(kind,p,normalLocal)).mul(pow(float(1).sub(facing),2.6).mul(.36).add(.95)).mul(leans(kind,kind==='loop'?.6:kind==='boucle'?.78:1));return c.mul(lit).add(hearth(c))
  }
  const F=pow(float(1).sub(facing),5)
  if(kind==='hide'){
   // Leather: a fine pebble, and softer and lighter where it has been sat on.
   const {broad,at}=close(sky.noise,p,normalLocal),skin=scan.face('hide',p,normalLocal),grain=skin.sub(1),worn=broad(at.mul(1.15)),c=base.mul(vec3(.90,.80,.72)).mul(skin).mul(worn.mul(.30).add(1)).mul(leans('hide',.9))
   return c.mul(lit).add(mirrored(lit,.54).mul(F.mul(.46).add(.036)).mul(grain.mul(1.4).add(worn.mul(.6)).add(1).max(.2))).add(hearth(c))
  }
  if(kind==='stone'){
   const stone=travertine(sky.noise,p,normalLocal)
   const disc=p.xz.sub(slab.at.xy),on=slab.on.mul(step(.5,normalLocal.y)).mul(step(length(disc),slab.at.z.mul(.955))).mul(step(abs(p.y.sub(slab.at.w)),.004)),tu=disc.x.div(slab.at.z).mul(.5).add(.5),tv=disc.y.div(slab.at.z).mul(.5).add(.5).clamp(.002,.998),pic=k=>pow(texture(slab.map,vec2(tu,tv.add(k).mul(.5))).level(0).rgb,vec3(2/.75))
   const lit_=slow?lit:mix(lit,up.under(pic(0).mul(slab.range.x)).add(calm(pic(1).mul(slab.range.y)).mul(glow)),on)
   const c=base.mul(stone.tone)
   return c.mul(lit_).add(mirrored(lit_,.26).mul(F.mul(.85).add(.04)).mul(stone.sheen)).add(hearth(c))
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
 const later=[],made=new Map(),look=(kind,charted)=>{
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
  // The foot of the stone table is turned, so the light on it changes slowly all the way round: what was left of the grain of the trace is smoothed out.
  if(f.kind==='stone'&&f.sky!==undefined){
   const at=new Map(),who=new Uint32Array(f.count);let m=0;for(let i=0;i<f.count;i++){const k=q[i*4]+','+q[i*4+1]+','+q[i*4+2];let j=at.get(k);if(j===undefined)at.set(k,j=m++);who[i]=j}
   const ix=take(f.idx,f.wide?Uint32Array:Uint16Array,f.index),low=new Uint8Array(m);for(let i=0;i<f.count;i++)if(xyz[i*3+1]<1.405)low[who[i]]=1
   for(const k of['sky','lamp']){const a=g.getAttribute(k);if(!a)continue;let v=new Float32Array(m*3),n=new Float32Array(m);for(let i=0;i<f.count;i++){n[who[i]]++;for(let c=0;c<3;c++)v[who[i]*3+c]+=a.array[i*4+c]}for(let j=0;j<m;j++)for(let c=0;c<3;c++)v[j*3+c]/=n[j]
    for(let r=0;r<14;r++){const s=new Float32Array(m*3),w=new Float32Array(m);for(let i=0;i<ix.length;i++){const x=who[ix[i]],y=who[ix[i%3===2?i-2:i+1]];for(const[b,d]of[[x,y],[y,x]])if(low[b]){w[b]++;for(let c=0;c<3;c++)s[b*3+c]+=v[d*3+c]}}for(let j=0;j<m;j++)if(w[j])for(let c=0;c<3;c++)v[j*3+c]=v[j*3+c]*.4+s[j*3+c]/w[j]*.6}
    const out=a.array.slice();for(let i=0;i<f.count;i++)for(let c=0;c<3;c++)out[i*4+c]=Math.round(v[who[i]*3+c]);g.setAttribute(k,new T.BufferAttribute(out,4,true))}
  }
  if(f.uv!==undefined)g.setAttribute('uv',new T.BufferAttribute(take(f.uv,Uint16Array,f.count*2),2,true))
  g.setIndex(new T.BufferAttribute(take(f.idx,f.wide?Uint32Array:Uint16Array,f.index),1))
  slow?.dress(g,'lounge',f);const o=new T.Mesh(g,look(f.kind,f.uv!==undefined));o.name='lounge:'+(f.in?'i':'')+f.pos;o.userData.kind=f.kind;put(o);used.push(g)
  // The sofa, its cushions and the chairs' are drawn plainly until the rooms are in. Then they are divided again (soft.js).
  if(f.uv!==undefined&&(f.kind==='boucle'||f.kind==='wool'||f.kind==='linen'||f.kind==='hide'))later.push(async()=>{const l={};for(const[k,w]of[['col',4],['fin',4],['uv',2]])l[k]=[g.getAttribute(k).array,w];const d=await work('soft',{args:[q.slice(),4,g.index.array.slice(),Object.fromEntries(Object.entries(l).map(([k,[a,w]])=>[k,[a.slice(),w]])),meta.scale,meta.origin,{cord:f.kind==='hide'?0:.0030,calm:f.kind==='wool'}]}),G=new T.BufferGeometry();G.setAttribute('position',new T.BufferAttribute(d.pos,3));G.setAttribute('normal',new T.BufferAttribute(d.nor,4,true));for(const[k,w]of[['col',4],['fin',4],['uv',2]])G.setAttribute(k,new T.BufferAttribute(d.look[k],w,true));G.setIndex(new T.BufferAttribute(d.index,1));used.push(G);return ()=>{o.geometry=G}})
 }}
 // The top of the coffee table has a picture of its own light, with every shadow on it (near/light.py).
 return {add,async refine(){const all=[];for(const f of later.splice(0)){all.push(await f());await pause()}return ()=>{for(const f of all)f()}},top({top,slate:s}){slab.map.image=top;slab.map.needsUpdate=true;slab.range.value.set(...s.range);slab.at.value.set(s.about[0],-s.about[1],s.about[2],s.about[3]);slab.on.value=1}}
}
