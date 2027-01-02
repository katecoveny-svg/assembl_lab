// The house on the water. Modelled in code at real sizes, lit once by tracing light through every room (direct light, bounce
// light, colour bleeding), and drawn here with that light, live reflections and moving air.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,vec4,float,uniform,attribute,texture,positionLocal,positionWorld,normalWorld,normalLocal,cameraPosition,normalize,reflect,max,dot,pow,mix,smoothstep,abs,sin,cos,step,varying,exp,length,positionGeometry,dFdx,dFdy,faceDirection,modelWorldMatrix} from 'three/tsl'
import {unfold} from './fold.js'
import {fires,charred} from './fire.js'
import {furnish,lounge} from './lounge.js'
import {gather,nearby} from './near.js'
import {hire,dismiss} from './shape.js'
import {travertine} from './weave.js'
import {raising} from './raise.js'

const read=async(base,name)=>{const r=await fetch(base+name);if(!r.ok)throw new Error(name);return r}
const open=r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
const picture=n=>new T.TextureLoader().loadAsync(n)
// What shows from the water comes first: the house, and the sofa, the chairs and the books behind its glass, which come as a set with a light
// picture of their own. drawn: the floor plan as well, to lay on the deck before the house goes up.
// single: the lamps come one at a time, in files of their own (slow-light/), so the picture of them all together stays where it is.
export async function survey(base,low,issue='',drawn=false,single=false){
 const json=n=>read(base,n+'.json'+issue).then(r=>r.json()),light=n=>picture(base+n+(low?'-s':'')+'.webp'+issue)
 const [meta,bytes,table,day,lamp,things,plan]=await Promise.all([json('house'),read(base,'house.pack'+issue).then(open),json('table'),single?null:light('sky'),single?null:light('lamp'),furnish(base,low||single,issue),drawn?picture(base+'plan.webp'+issue):null])
 unfold(bytes,meta.fold)
 return {meta,bytes,table,day,lamp,things,plan}
}
// What lies about in the rooms has files of its own, and so has the table laid for dinner. They follow (tools/house-on-the-water/parcel.py).
// close: the small things made finely as well (near.js). If they can't be had, the plain ones simply stay.
export async function contents(base,issue,surveyed,low=false,close=false){
 if(close)hire(new URL('../shape.min.js'+issue,new URL(base,location.href)))
 const pack=n=>read(base,n+'.pack'+issue).then(open),[small,inside,set,more,cloth,flames]=await Promise.all([close?gather(base,low,issue).catch(e=>{console.warn('The small things stay plain',e);return null}):null,pack('house-in'),pack('table'),pack('lounge-in'),picture(base+'table.webp'+issue),picture(base+(low?'flame-s':'flame')+'.webp'+issue)])
 const {meta,table,things}=await surveyed;unfold(inside,meta.near);unfold(set,table.fold);unfold(more,things.meta.near)
 return {inside,set,more,cloth,flames,small}
}
// pause: a chance to hand the page back, so that building it never holds the page up.
// slow: the lamps one at a time, their light still on its way through the rooms (slow-light/src/lamps.js). Without it they are all on, as one picture.
export async function dwelling(scene,sky,scan,{meta,bytes,table,day,lamp,things,plan},low,pause=()=>{},slow=null){
 let cloth=null
 const ready=[],root=new T.Group(),used=[],put=o=>{o.visible=false;root.add(o)},laid=uniform(0),below=uniform(0),glow=uniform(1),spin=uniform(0),fabric=uniform(new T.Color(...things.meta.fabric)),clock=sky.clock
 const keep=t=>{t.colorSpace=T.NoColorSpace;t.flipY=false;t.generateMipmaps=false;t.minFilter=T.LinearFilter;used.push(t);return t}
 if(day)keep(day);if(lamp)keep(lamp)
 const about=slow?slow.about:glow
 // p is where a point belongs once the house is up. Until then it may still be on its way there (raise.js).
 const up=raising(plan,below),p=up.place,w=positionWorld,v=normalize(cameraPosition.sub(w)),facing=max(dot(normalWorld,v),0)
 // Light was traced twice: once from the evening sky, once from the lamps and the fire, so the lamps can come on by themselves.
 const open=(t,range)=>pow(texture(t,attribute('uv','vec2')).rgb,vec3(2/.75)).mul(range),warm=slow?null:open(lamp,meta.light.lamp).toVar(),mapped=slow?slow.flat(p):up.under(open(day,meta.light.sky)).add(mix(warm,vec3(dot(warm,vec3(.36,.50,.14))),.20).mul(glow))
 const noise=(at)=>texture(sky.noise,at)
 // Soft things carry their light at their corners.
 const lampAt=attribute('lamp','vec4').rgb,skyAt=attribute('sky','vec4').rgb,warmAt=lampAt.mul(lampAt).mul(meta.corner?.lamp||1),held=slow?varying(skyAt.mul(skyAt).mul(meta.corner?.sky||1)).mul(slow.dusk).add(slow.corner(p)):varying(up.under(skyAt.mul(skyAt).mul(meta.corner?.sky||1)).add(mix(warmAt,vec3(dot(warmAt,vec3(.36,.50,.14))),.20).mul(glow)))
 const inside=step(abs(p.x),9.45).mul(step(abs(p.z.add(.4)),3.95)).mul(step(p.y,4.21)).add(step(abs(p.x.sub(5.7)),5.35).mul(step(abs(p.z.sub(.6)),4.30)).mul(step(4.71,p.y)).mul(step(p.y,7.74))).min(1)
 // A floor under the roof mirrors the room beside it, not the sky behind the house.
 const roofed=step(abs(p.x),12.3).mul(step(p.z,6.3)).mul(step(p.y,4.3)).mul(max(smoothstep(.4,.8,normalLocal.y),step(4.13,p.y).mul(smoothstep(-.4,-.8,normalLocal.y)))),open_=smoothstep(.4,.8,normalLocal.y).mul(-.55).add(1)
 const back=reflect(v.negate(),normalWorld),night=sky.seen(normalize(vec3(back.x,abs(back.y).add(.002),back.z)),1.5)
 const backL=vec3(back.x.mul(cos(spin)).sub(back.z.mul(sin(spin))),back.y,back.x.mul(sin(spin)).add(back.z.mul(cos(spin))))
 const tone=attribute('tone','vec4').rgb.mul(255/128)
 // Every board is cut from a different part of the tree. a: along it, b: across it.
 const grain=(a,b,sharp)=>scan.oak(b.add(tone.r.mul(68.3)).add(tone.b.mul(21.7)),a.add(tone.g.mul(43.1)).add(tone.r.mul(9.3)),sharp).mul(noise(vec2(a.mul(.11).add(tone.r.mul(7.3)),b.mul(1.9))).r.sub(.5).mul(.5).add(1))
 const flicker=float(1).add(sin(clock.mul(11.3)).mul(.05)).add(sin(clock.mul(7.1).add(1.3)).mul(.07)).add(sin(clock.mul(23.7)).mul(.03))
 // The fires, breathing on everything near them.
 const hearth=c=>c.mul(vec3(1,.36,.09)).mul(flicker.sub(.9)).mul(exp(length(p.sub(vec3(-9.4,1.9,5.05))).mul(-.55)).mul(2.2).add(exp(length(p.sub(vec3(-3.1,1.8,-.45))).mul(-.95)).mul(1.5))).mul(glow)
 // The bar of light over the table, as anything polished on it would mirror it.
 const TOP=table.top,over=float(2.915).sub(p.y).div(max(backL.y,.02)),barX=abs(p.x.add(backL.x.mul(over)).sub(7)).sub(1.05),barZ=abs(p.z.add(backL.z.mul(over)).add(.53)).sub(.026)
 const bar=blur=>smoothstep(blur,0,barX).mul(smoothstep(blur,0,barZ)).mul(step(.02,backL.y)).mul(slow?float(0):glow)
 // Light on the table top, before it is laid and after: four pictures in one.
 const [TW,TH,BH]=table.picture,tu=p.x.sub(TOP[0]).div(TOP[1]-TOP[0]).clamp(0,1),tv=p.z.negate().sub(TOP[2]).div(TOP[3]-TOP[2]),row=(top,tall,x0,wide)=>pow(texture(cloth,vec2(tu.mul(wide-1/TW).add(x0+.5/TW),tv.clamp(.5/tall,1-.5/tall).mul(tall).add(top).div(TH*2+BH))).rgb,vec3(2/.75))
 const full=smoothstep(.05,.95,laid)
 const tabled=Fn(()=>{const s=mix(row(TH*2,BH,0,.25),row(0,TH,0,1),full).mul(table.light[0]),l=mix(row(TH*2,BH,.25,.25),row(TH,TH,0,1),full).mul(table.light[1]).toVar();return slow?s.mul(slow.dusk).add(slow.top(p,tu,tv)):s.add(mix(l,vec3(dot(l,vec3(.36,.50,.14))),.20).mul(glow))})()
 // Candles: where each flame stands, how tall it is, and when it is lit.
 const flames=table.flames,burn=i=>smoothstep(flames[i][4],flames[i][4]+.12,laid.mul(table.span)),gutter=i=>float(1).add(sin(clock.mul(9.1+i*1.3).add(i*2.1)).mul(.06)).add(sin(clock.mul(17.3-i*1.7).add(i)).mul(.05))
 const byCandle=Fn(()=>{const s=vec3(0).toVar();for(const[i,[x,y,z,h]]of flames.entries()){const d=length(p.sub(vec3(x,y+h*.4,z)));s.addAssign(vec3(1,.43,.13).mul(exp(d.mul(-7)).mul(.9)).mul(gutter(i).sub(.62)).mul(burn(i)))}return s})()
 // What differs between two finishes of one kind is only numbers, and those are handed to the shader. So a kind is built once, however many
 // finishes it has: every shader costs a phone a tenth of a second or more before anything can be seen.
 const falling=()=>{const mid=attribute('mid','vec4').div(1000),t=laid.mul(table.span).sub(mid.w).div(.30).clamp(0,1),fall=t.oneMinus();return mid.xyz.add(positionGeometry.sub(mid.xyz).mul(smoothstep(0,.34,t))).add(vec3(0,fall.mul(fall).mul(.26),0))}
 const num=x=>uniform(x),tint=c=>uniform(new T.Vector3(...c))
 const build=async(f,from)=>{
  await pause()
  const lit=f.name==='tabletop'||f.name==='runner'?tabled:f.corner?held:f.name==='walnut'&&!slow?
   // The underside of a shelf, beside its strip of light, is the brightest wood in the house. Seen almost edge on it is thinner than a point of the
   // screen, and would be a row of white dashes.
   mix(mapped,mapped.min(vec3(.30,.20,.13)),step(normalLocal.y,-.5).mul(smoothstep(.10,.03,facing)).mul(step(p.z,-3.9))):mapped
  const at=(o,C,n)=>new C(from,o,n),g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(Float32Array.from(at(f.pos,Int16Array,f.count*4).filter((_,i)=>i%4<3),(x,i)=>f.set?x*table.scale+table.origin[i%3]:x*meta.scale),3))
  g.setAttribute('normal',new T.BufferAttribute(at(f.nor,Int8Array,f.count*4),4,true))
  g.setAttribute('tone',new T.BufferAttribute(at(f.tone,Uint8Array,f.count*4),4,true))
  if(f.corner)for(const n of slow?['sky']:['sky','lamp'])g.setAttribute(n,new T.BufferAttribute(at(f[n],Uint8Array,f.count*4),4,true));else if(f.uv!==undefined)g.setAttribute('uv',new T.BufferAttribute(at(f.uv,Uint16Array,f.count*2),2,true))
  g.setIndex(new T.BufferAttribute(at(f.idx,f.wide?Uint32Array:Uint16Array,f.index),1));slow?.dress(g,f.set?'table':'house',f)
  const m=new T.MeshBasicNodeMaterial({side:f.name==='curtain'?T.DoubleSide:T.FrontSide});m.fog=false;const part=f.set?up.rooms:up.piece(attribute('tone','vec4').w.mul(255/40));m.positionNode=part.at(positionGeometry);m.maskNode=part.shown
  if(f.name==='glass'){
   const F=float(.040).add(float(.960).mul(pow(float(1).sub(abs(dot(normalWorld,v))),5)))
   m.transparent=true;m.depthWrite=false;m.side=T.DoubleSide;m.colorNode=night;m.opacityNode=F
   // The front pane of the end wall stands open: the way out to the far deck.
   m.maskNode=part.shown.and(p.x.lessThan(9.3).or(p.z.greaterThan(3.54)).or(p.z.lessThan(.99)).or(p.y.greaterThan(4.2)))
  }else if(f.name==='core')m.colorNode=vec3(.0022,.0024,.0030)
  else if(f.glow){
   // Opal glass and paper glow, but they still have a shape: brightest where they face you.
   // The strips under the bookshelves light the wall and the books. They are let into the wood, so only someone looking up from below sees them.
   if(f.name==='led'){const d=cameraPosition.sub(p);m.maskNode=part.shown.and(p.z.lessThan(-4.2).and(abs(p.x.sub(1.2)).lessThan(3.5)).and(d.y.greaterThan(length(d).mul(-.10))).not())}
   const[r,gr,b,e]=f.glow,face=abs(dot(normalWorld,v)),form=f.name==='shade'?mix(float(.34),float(1),pow(face,.9)).mul(1.32):num(Math.min(3.6,e**.62));let c=tint([r,gr,b]).mul(form)
   if(f.name==='shade'){
    // The lamp over the sofa has a spun metal shade: enamel outside, taking the light of the room, and only its inside is bright.
    // The plain one has few faces, so its curve is worked out from where a point is: the few flat faces it is drawn with never show.
    const fine=step(tone.b,.75),round=normalize(mix(vec3(p.x.sub(2.1).div(.185**2),p.y.sub(2.985).max(.004).div(.195**2),p.z.add(1.45).div(.185**2)),normalLocal.mul(30),fine)),lie=abs(dot(normalize(modelWorldMatrix.mul(vec4(round,0)).xyz),v))
    const over=step(abs(p.x.sub(2.1)),.4).mul(step(abs(p.z.add(1.45)),.4)).mul(step(p.y,3.3)),outside=mix(max(faceDirection,0),step(.5,tone.r),fine),room_=vec3(.30,.205,.128).mul(slow?about.mul(.8).add(.1):float(1)).mul(round.y.mul(.22).add(.62)).add(vec3(.34,.24,.15).mul(pow(float(1).sub(lie),3)).mul(fine.mul(-.72).add(1))).add(vec3(.95,.62,.36).mul(smoothstep(3.004,2.986,p.y)))
    c=mix(c,mix(vec3(1.9,1.28,.76),room_,outside),over)
   }
   if(f.name==='shade'&&!slow){
    // Paper with a bulb inside it: brightest and whitest across its middle, warmer towards its ends, its fibres and the hoops it is stretched over showing through.
    const on=step(abs(p.x.sub(5.02)),.3).mul(step(abs(p.z.add(3.78)),.3)).mul(step(p.y,1.9)),y=p.y.sub(1.175).div(.56),near_=smoothstep(.62,.0,abs(y.sub(.5))),t=y.mul(12),hoop=abs(t.sub(t.add(.5).floor())),e_=max(length(dFdx(p)),length(dFdy(p))).div(.0467)
    const fibre=noise(vec2(p.x.add(p.z).mul(2.3),p.y.mul(7.9))).b.sub(.5).mul(.20).add(noise(vec2(p.x.sub(p.z).mul(9.1),p.y.mul(3.7))).g.sub(.5).mul(.14)).add(1),wire=smoothstep(float(.030).add(e_),float(.018),hoop).mul(.52).oneMinus(),slack=smoothstep(.0,.30,hoop).mul(.16).add(.88)
    c=mix(c,mix(vec3(1.02,.60,.28),vec3(1.42,1.05,.70),near_).mul(near_.mul(.9).add(.62)).mul(face.mul(.35).add(.68)).mul(fibre).mul(wire).mul(slack),on)
   }
   // One lamp at a time: whatever is off is opal glass or enamel, lit by the room it hangs in.
   if(slow){const L=slow.shine(p),paper=step(abs(p.x.sub(5.02)),.3).mul(step(abs(p.z.add(3.78)),.3)).mul(step(p.y,1.9)).mul(num(f.name==='shade'?1:0))
    // Paper with a bulb inside it: brightest across its middle, and warm.
    c=mix(c,vec3(1,.66,.36).mul(smoothstep(.36,.02,abs(p.y.sub(1.42))).mul(1.7).add(.72)).mul(face.mul(.4).add(.6)),paper)
    m.colorNode=mix(vec3(.70,.64,.55).mul(slow.air(p)).mul(mix(float(.42),float(1),pow(face,.8))).mul(num(f.name==='shade'?1:f.name==='bulb'?.4:.16)),c,L)}
   else m.colorNode=c.mul(glow).add(up.under(vec3(.040,.034,.036)).mul(vec3(.74,.69,.60)).mul(glow.oneMinus()).mul(num(f.name==='shade'||f.name==='bulb'?1:0)));m.side=T.DoubleSide
  }else if(f.name==='d_crystal'){
   // Thin glass: almost nothing where you look through it, bright along its edges, and the lamp above it in one clean line.
   const rim=pow(float(1).sub(abs(dot(normalWorld,v))),2.4);m.transparent=true;m.depthWrite=false;m.side=T.DoubleSide;m.blending=T.CustomBlending;m.blendSrc=T.OneFactor;m.blendDst=T.OneMinusSrcAlphaFactor
   const room=vec3(.34,.215,.125).mul(about),seen=mix(room,night,smoothstep(-.2,.7,backL.x))
   m.colorNode=seen.mul(rim.mul(.44).add(.035)).add(vec3(1,.70,.42).mul(bar(float(.05))).mul(2.6)).add(byCandle.mul(rim.mul(.8).add(.05)));m.opacityNode=rim.mul(.34).add(.03)
  }else{
   const k=f.like||f.name,slab=k==='stone'&&travertine(sky.noise,p,normalLocal),base=tint(f.color),wood=['oak','deck','cedar','walnut'].includes(k)
   let c=base.mul(tone)
   if(wood){
    // Boards that stand up have their grain running up them.
    // A thick top shows its boards from the side too.
    const flat=smoothstep(.5,.9,abs(normalLocal.y)),lies=max(flat,num(k==='walnut'||k==='cedar'?1:0).oneMinus()),top=f.name==='tabletop'
    c=c.mul(grain(top?mix(p.x.add(p.z),p.x,flat):mix(p.y,p.x,lies),top?mix(p.y,p.z,flat):mix(p.x.add(p.z),p.z,lies),num({oak:1.05,deck:1.1,cedar:1.2,walnut:1.7}[k])))
   }else if(k==='concrete'||k==='boardmark'||k==='concrete_dark'||k==='render'){
    // Cast against sawn boards: their print, the stains of the pour, and here and there a bubble of air.
    const n=noise(vec2(p.x.add(p.z.mul(.7)),p.y.add(p.z.mul(.3))).mul(.33)).r;c=c.mul(n.sub(.5).mul(num(k==='render'?.12:.36)).add(1)).mul(mix(float(1),scan.face('cast',p,normalLocal),num({boardmark:1,render:.3}[k]??.75)))
    // The joints between the blocks are deep in shade, whatever the picture says about the few millimetres of block you see inside them.
    if(slow&&k==='boardmark'){const fire=step(-3.51,p.x).mul(step(p.x,-2.703)).mul(step(1.54,p.y)).mul(step(p.y,2.32)).mul(step(abs(p.z.add(.45)),.835)),joint=step(abs(p.y.sub(1.3).div(.25).add(.5).fract().sub(.5)),.030);c=c.mul(mix(float(1),float(.10),joint.mul(float(1).sub(fire))))}
   }else if(k==='bluestone'){
    const n=noise(p.xz.mul(vec2(.41,.63)).add(tone.r.mul(5))).r.mul(.5).add(noise(p.xz.mul(1.9)).g.mul(.3)).add(noise(p.xz.mul(7.3)).b.mul(.2));c=c.mul(n.sub(.5).mul(.55).add(1)).mul(scan.wall(p.xz.add(tone.rg.mul(vec2(31.7,17.9))),.55))
   }else if(k==='ceramic'||k==='clay'||k==='bisque'){
    // Thrown on a wheel: faint rings, and a speckle in the glaze.
    const ring=noise(vec2(p.x.add(p.z).mul(.35),p.y.mul(5.3))).g.sub(.5),fleck=noise(vec2(p.x.add(p.z.mul(.8)),p.y).mul(9.7)).b;c=c.mul(ring.mul(float(.26).mul(float(1).sub(abs(normalLocal.y)))).add(1)).mul(mix(float(1),float(.72),smoothstep(.70,.80,fleck)))
   }else if(['linen_white','linen_blue','linen_rust','cloth'].includes(k)){
    // Cloth: the threads show up close, and the fuzz on it brightens towards the edge of every shape.
    c=c.mul(scan.face(k==='cloth'?'wool':'linen',p,normalLocal)).mul(pow(float(1).sub(facing),2.6).mul(.42).add(.94))
    if(k==='cloth'){
     // The tubs on the bottom shelf are woven: rush, over and under.
     const tub=step(abs(p.z.add(4.15)),.17).mul(step(p.y,1.44)).mul(step(1.145,p.y)).mul(step(abs(p.x.sub(1.2)),3.4)),row=p.y.div(.0135),turn=row.floor().mod(2).mul(Math.PI),over=sin(p.x.add(p.z).mul(Math.PI/.017).add(turn)).mul(.5).add(.5),cord=sin(row.fract().mul(Math.PI))
     c=mix(c,c.mul(over.mul(.55).add(.45)).mul(cord.mul(.65).add(.45)).mul(noise(vec2(p.x.add(p.z).mul(3.1),row.floor().mul(.37))).g.mul(.8).add(.75)),tub)
    }
   }else if(k==='print'&&!f.set){
    // The magazine left open on the coffee table: a photograph across one page, a story on the other.
    const dx=p.x.sub(1.135),dy=p.z.negate().sub(.045),C=Math.cos(.2269),S=Math.sin(.2269),X=dx.mul(C).sub(dy.mul(S)),u=X.abs().div(.205),q=dx.mul(S).add(dy.mul(C)).div(.275).add(.5),px=max(length(dFdx(p)),length(dFdy(p))).div(.2)
    const on=step(abs(p.y.sub(1.472)),.014).mul(step(u,1)).mul(step(abs(q.sub(.5)),.5)).mul(step(.4,normalLocal.y)),block=(a,b,e,g)=>smoothstep(px.negate(),px,u.sub(a)).mul(smoothstep(px.negate(),px,float(b).sub(u))).mul(smoothstep(px.negate(),px,q.sub(e))).mul(smoothstep(px.negate(),px,float(g).sub(q)))
    const over=(y,t)=>smoothstep(px,px.negate(),q.sub(y)).mul(t),far=noise(vec2(u.mul(.21).add(.3),.17)).r,near=noise(vec2(u.mul(.33).add(.6),.71)).g
    let shot=mix(vec3(.66,.36,.22),vec3(.34,.27,.36),smoothstep(.38,.98,q));shot=mix(shot,vec3(.90,.60,.40),smoothstep(.062,.05,length(vec2(u.sub(.44),q.sub(.56).mul(1.34)))));shot=mix(shot,vec3(.30,.17,.19).mul(noise(vec2(u.mul(.6),q.mul(9))).b.mul(.7).add(.65)),over(.42,1));shot=mix(shot,vec3(.115,.065,.095),over(far.sub(.5).mul(.42).add(.475),1).mul(step(.42,q)));shot=mix(shot,vec3(.040,.026,.040),over(near.sub(.5).mul(.5).add(.13),1))
    const paper=vec3(.66,.63,.57),words=(row,size)=>smoothstep(.34,.44,noise(vec2(u.mul(size),q.mul(275).div(4.6).floor().mul(.37).add(row))).b),lines=smoothstep(.30,.42,abs(q.mul(275).div(4.6).fract().sub(.5)).oneMinus().sub(.42).div(.5)).mul(words(.2,1.7)).mul(max(block(.10,.47,.09,.50),block(.54,.91,.09,.72)))
    const head=max(block(.10,.78,.855,.90).mul(smoothstep(.30,.36,noise(vec2(u.mul(.9),.33)).g)),block(.10,.60,.785,.83).mul(smoothstep(.30,.36,noise(vec2(u.mul(.9),.77)).g)))
    const story=mix(mix(mix(paper,vec3(.10,.085,.095),lines.mul(.72)),vec3(.035,.025,.035),head.mul(.92)),mix(vec3(.24,.25,.13),vec3(.50,.46,.34),smoothstep(.54,.72,q)),block(.10,.47,.545,.72))
    const page=mix(story,mix(paper,shot,block(.0,.965,.028,.972)),step(X,0)).mul(smoothstep(0,.10,u).mul(.30).add(.70));c=mix(c,page,on)
   }else if(k==='canvas')c=c.mul(mix(float(1),scan.face('linen',p.mul(1.7),normalLocal),.16)).mul(noise(p.xy.mul(vec2(.83,4.7))).g.sub(.5).mul(.16).add(noise(p.xy.mul(vec2(2.9,1.1))).r.sub(.5).mul(.10)).add(1))   // painted on linen: its weave, and the sweep of the brush
   else if(k==='stone')c=c.mul(slab.tone)
   else if(!['black','bronze','curtain','log'].includes(k))c=c.mul(noise(p.xz.add(p.y).mul(.5)).b.sub(.5).mul(num(k==='stone'?.5:0)).add(1))
   // The shadow gap round the big painting is as dark as a gap is.
   const gap=k==='black'?step(p.z,-4.24).mul(step(abs(p.x.sub(7)),1.42)).mul(step(1.7,p.y)).mul(step(p.y,3.6)):float(0)
   const F=pow(float(1).sub(facing),5),shine=1-f.rough,metal=num(f.metal?1:0)
   // What a surface mirrors: warm rooms indoors, the night sea outdoors.
   const mirror=k==='bluestone'?mix(sky.seen(normalize(vec3(back.x,abs(back.y).add(.002),back.z)),4),lit.mul(.25).add(vec3(.10,.065,.04).mul(about)),0):mix(night,lit.mul(.55).add(night.mul(.12)),max(inside,roofed))
   // Honed stone at the water's edge has a soft shine, and near the house what it mirrors is the house.
   const wall=max(p.z.sub(6.6),.01).div(max(backL.z.negate(),.001)),hitY=p.y.add(backL.y.mul(wall)),hitX=p.x.add(backL.x.mul(wall)),blocked=k==='bluestone'?step(backL.z,-.001).mul(smoothstep(4.9,4.2,hitY)).mul(smoothstep(18.5,8.5,abs(hitX))):float(0)
   const seenIn=k==='bluestone'?mix(mirror,lit.mul(.20).add(vec3(.09,.058,.036).mul(about)),blocked):mirror
   let out=c.mul(num(1-f.metal*.8)).mul(lit).add(seenIn.mul(mix(vec3(F.mul(.9).add(.04)),mix(base.mul(1.4),vec3(1),F),metal)).mul(num((shine*shine*1.5+.08)*(wood?.35:.8))).mul(k==='bluestone'?smoothstep(.52,.70,tone.r).mul(.58):open_).mul(wood?mix(float(1),smoothstep(.3,.6,tone.r),num(k==='walnut'?0:1)):slab?slab.sheen:gap.mul(-.9).add(1)))
   // What is polished on the table mirrors the lamp over it, and every candle near it.
   if(f.set)out=out.add(c.mul(byCandle)).add(vec3(1,.70,.42).mul(bar(num(.03+f.rough*.5))).mul(mix(vec3(F.mul(.8).add(.05)),base.mul(2.2),metal)).mul(num(f.rough<.6?3.2/(1+f.rough*9):0)))
   // Wax glows from inside, near its flame.
   if(f.name==='d_wax'){const s=flames.reduce((s,[x,y,z],i)=>s.add(exp(length(p.sub(vec3(x,y,z))).mul(-34)).mul(gutter(i)).mul(burn(i))),float(0));out=out.add(vec3(1,.50,.20).mul(s).mul(1.5))}
   out=out.add(hearth(c))
   if(k==='log'){const L=charred(sky,p,normalLocal);out=L.ash.mul(L.light).add(L.glow).mul(glow)}
   // Inside the firebox the concrete is smoked, darker towards the top and the back.
   if(k==='boardmark'||k==='black'){const box=step(-3.51,p.x).mul(step(p.x,-2.703)).mul(step(1.551,p.y)).mul(step(p.y,2.31)).mul(step(abs(p.z.add(.45)),.83)),smoke=noise(vec2(p.x.mul(.9),p.y.mul(.6).add(p.z))).g.mul(.30).add(.36).sub(smoothstep(1.7,2.3,p.y).mul(.16)).sub(smoothstep(-2.8,-3.5,p.x).mul(.10));out=mix(out,out.mul(smoke).mul(vec3(1,.80,.62)).mul(flicker.mul(.9).add(.1)),box)}
   // Seen from above, the roof is long-run steel: standing seams from back to front, and the evening lying soft across it.
   if(k==='bronze'){
    const top=step(.9,normalLocal.y).mul(step(4.3,p.y)),rib=abs(p.x.div(.46).fract().sub(.5)),line=smoothstep(.055,.02,rib),day=vec3(.41,.41,.55),wear=noise(p.xz.mul(vec2(.9,.12))).g.sub(.5).mul(.22).add(1)
    const steel=vec3(.085,.088,.096).mul(wear).mul(line.mul(.45).add(1)).mul(day).add(sky.seen(normalize(vec3(back.x,abs(back.y).add(.002),back.z)),4).mul(F.mul(.75).add(.085)).mul(line.mul(.30).add(1)))
    out=mix(out,steel,top)
   }
   if(k==='curtain'){
    // Linen lets some light through and goes darker down in the folds.
    const turn=abs(normalWorld.x.mul(.38).add(normalWorld.z.mul(.92)));out=out.mul(mix(float(.60),float(1.12),smoothstep(.15,.95,turn))).mul(scan.face('linen',p,normalLocal).sub(1).mul(1.4).add(1))
    const hang=smoothstep(4.13,1.1,p.y).mul(p.y.lessThan(4.4).select(1,.5)),breath=sin(clock.mul(.55).add(p.x.mul(.9)).add(p.z)).mul(.5).add(sin(clock.mul(.91).add(p.x.mul(2.3))).mul(.3)).add(.3)
    m.positionNode=part.at(positionGeometry.add(vec3(sin(clock.mul(.7).add(p.y.mul(1.6)).add(p.x)).mul(.018),0,breath.mul(.085)).mul(hang)))
   }
   // On the bare deck lies the drawing the house comes up from.
   if(plan&&wood)out=mix(out,up.drawing(out),num(k==='deck'||k==='oak'?1:0))
   m.colorNode=out
  }
  if(f.mid!==undefined){
   // Each piece comes down from just above its place and is set down there.
   g.setAttribute('mid',new T.BufferAttribute(at(f.mid,Int16Array,f.count*4),4))
   m.positionNode=part.at(falling())
  }
  const o=new T.Mesh(g,m);o.name=(f.set?'table':'house')+':'+(f.in?'i':'')+f.pos;o.userData.finish=f.name;o.renderOrder=f.name==='glass'?3:f.name==='d_crystal'?2:0;put(o);used.push(g,m)
 }
 for(const f of meta.finishes)if(!f.in)await build(f,bytes)
 if(plan){
  // Under where the walls will stand the slab is closed over, so the bare deck has no gaps in it.
  const g=new T.PlaneGeometry(19.28,8.36).rotateX(-Math.PI/2).translate(0,1.081,-.52),m=new T.MeshBasicNodeMaterial();g.setAttribute('tone',new T.BufferAttribute(new Uint8Array(16).fill(128),4,true));m.fog=false;m.maskNode=up.bare;m.colorNode=up.drawing(up.under(vec3(0)).mul(vec3(.20,.125,.082)).mul(grain(p.x,p.z,1)));put(new T.Mesh(g,m));used.push(g,m)
 }
 const suite=lounge(put,used,sky,things,{up,glow,fabric,back,local:backL,hearth,scan,about,slow},pause);await suite.add(things.bytes)
 // The rest of what is in the rooms, and the fire.
 async function fill({inside,set,more,cloth:c,flames:film,small}){
  cloth=keep(c)
  for(const f of meta.finishes)if(f.in)await build(f,inside)
  for(const f of table.finishes)await build({...f,set:1},set)
  await suite.add(more,1);await pause()
  if(small&&!slow){const n=await nearby(put,used,sky,small,{up,glow,hearth,scan,about,spin,standing:root.children.slice(),set:{candle:byCandle,bar,fall:falling}},low,pause),soft=await suite.refine();dismiss();ready.push(()=>{n.clear(root.children);suite.top(small);soft()})}
  for(const o of fires(sky,{lit:up.lit,glow,low,flames:keep(film)})){put(o);used.push(o.geometry,o.material)}
  // The island is a cupboard, not a box of air: without this you see the lit floor behind it through the gaps between its boards.
  if(slow){const g=new T.BoxGeometry(3.15,.88,.955).translate(-6.95,1.541,.391),m=new T.MeshBasicNodeMaterial();m.colorNode=vec3(.0022,.0024,.0030);put(new T.Mesh(g,m));used.push(g,m)}
  candles()
 }
 // The candle flames: a bright body on a dark wick, leaning a little in the air of the room, and the glow round each.
 function candles(){
  const at=[],mid=[],idx=[],R=.115
  for(const[i,[x,y,z,h,lit]]of flames.entries()){for(const[a,b]of[[-1,-1],[1,-1],[1,1],[-1,1]]){at.push(a*R,b*R,i);mid.push(x,y,z,h)}const k=i*4;idx.push(k,k+1,k+2,k,k+2,k+3)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(at,3));g.setAttribute('foot',new T.Float32BufferAttribute(mid,4));g.setIndex(idx)
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});m.fog=false;m.maskNode=up.lit
  const q=positionGeometry,foot=attribute('foot','vec4'),aside=uniform(0),X=varying(q.x),Y=varying(q.y.add(foot.w.mul(.5))),h=varying(foot.w),n=varying(q.z)
  m.positionNode=foot.xyz.add(vec3(q.x.mul(cos(aside)),q.y.add(foot.w.mul(.5)),q.x.mul(sin(aside)).negate()))
  const lit=flames.reduce((s,_,i)=>s.add(burn(i).mul(gutter(i)).mul(step(abs(n.sub(i)),.5))),float(0)).toVar()
  const y=Y.div(h.mul(lit.mul(.25).add(.80))),sway=sin(clock.mul(2.3).add(n.mul(1.9))).mul(.10).add(sin(clock.mul(5.9).add(n)).mul(.05)).mul(y.max(0).mul(y.max(0))),x=X.div(h).sub(sway.mul(.5))
  // A flame is widest a third of the way up and comes to a point.
  const wide=pow(y.clamp(0,1),.55).mul(pow(y.oneMinus().clamp(0,1),.85)).mul(.36),body=smoothstep(wide,wide.mul(.35),abs(x)).mul(step(0,y)).mul(step(y,1)),core=smoothstep(wide.mul(.75),0,abs(x)).mul(smoothstep(.04,.30,y)).mul(smoothstep(1,.55,y))
  const halo=exp(length(vec2(X,Y.sub(h.mul(.45)))).mul(-46)).mul(.17).mul(smoothstep(R,R*.55,length(vec2(X,Y.sub(h.mul(.5))))))
  m.colorNode=vec3(1,.47,.12).mul(body).mul(smoothstep(0,.22,y).mul(.85).add(.15)).mul(1.5).add(vec3(1,.80,.46).mul(core).mul(3.1)).add(vec3(1,.50,.18).mul(halo)).mul(lit).mul(glow)
  const o=new T.Mesh(g,m);o.renderOrder=4;o.frustumCulled=false;o.userData.aside=aside;put(o);used.push(g,m)
 }
 root.visible=false;scene.add(root)
 return {root,below,glow,spin,laid,fill,covers:null,
  // What the small things take the place of goes out in the same frame as they come in.
  swap(){for(const f of ready.splice(0))f()},raise(t){glow.value=up.to(t)},
  dress(r,g,b){this.covers=new T.Color(r,g,b)},settle(dt){if(this.covers)fabric.value.lerp(this.covers,1-Math.exp(-dt*7))},
  face(camera){const a=Math.atan2(camera.position.x-root.position.x,camera.position.z-root.position.z)-root.rotation.y;for(const o of root.children){if(o.userData.flame)o.rotation.y=a;if(o.userData.aside)o.userData.aside.value=a}},
  dispose(){scene.remove(root);plan?.dispose();for(const x of used)x.dispose()}}
}
