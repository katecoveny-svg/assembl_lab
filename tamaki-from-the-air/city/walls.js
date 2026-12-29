// What the buildings are faced with. The laser gives their shapes but not their windows, so those are ours: storeys, bays, glass, balconies and
// brick by the kind of building and how tall it is. Every pattern is averaged over what a pixel covers, so nothing shimmers however far off it is.
import * as T from 'three/webgpu'
import {Fn,If,vec2,vec3,vec4,float,uniform,uniformArray,mix,smoothstep,step,max,min,pow,exp,dot,cross,normalize,reflect,clamp,floor,fract,fwidth,sin,abs,length,select,attribute,positionLocal,positionWorld,cameraPosition,dFdx,dFdy,varying,texture,sign,sqrt,hash} from 'three/tsl'
const C=h=>{const c=new T.Color(h);return new T.Vector3(c.r,c.g,c.b)}
// storey, bay, and the part of the bay that is window / the part of the storey that is window, how glassy, how many lit of an evening
const KIND=[[2.8,3.4,.30,.72,.34,.80,.05,.34],[4.4,6,.12,.88,.26,.70,.10,.16],[3.5,2.9,.23,.77,.24,.80,.12,.22],[3.7,1.5,.045,.955,.30,.87,.30,.26],[3.9,1.5,.04,.96,.05,.965,.75,.24],[3.1,3.9,.07,.93,.12,.90,.28,.32],[5.4,3.5,.36,.64,.18,.80,.05,.10],[4.3,3.4,.30,.70,.20,.80,.08,.34]]
const FACE=[['#e6e2d8','#d8d2c4','#c9cfcf','#b9b1a0','#e9e6df','#a3adab'],['#cfcabf','#b9b5ac','#9d9b96','#dcd8ce','#b0a493','#c3c9c7'],['#c2bbae','#d1c4a7','#94705c','#b3a998','#d8d4ca','#9b9994'],['#cbc6bb','#aba79e','#d6d2c8','#938d84','#bdb19c','#b4bbbc'],['#6d7880','#7d7a73','#56626b','#8b959b','#676057','#76848a'],['#dedbd3','#cfcbc1','#b4b1a9','#e4e1da','#9b9a96','#c6c0b0'],['#ddd3bd','#d0c5ad','#c8bca4','#ddd3bd','#d0c5ad','#c8bca4'],['#b08d68','#a98562','#b89672','#b08d68','#a98562','#b89672'],['#a29e96','#98948c','#7b756b','#a29e96','#a29e96','#a29e96']]
const GLASS=['#9fb4bd','#a9bab6','#8ba0b0','#b4b9bc','#b3a48f','#9ab3ac'],BOX=['#7e3227','#8f4a2c','#2f4a6b','#5f6b72','#a9a69e','#2d5a4b','#a88432','#6b2b2f','#3c5f86','#8a8d8f'],HULL=['#1f2c3f','#3c4650','#d2d0ca']

// where each silo's middle is, so that its walls are lit as the round things they are
const SILO=[[-1064.59,-1193.16],[-1087.07,-1153.37],[-1089.69,-1146.39],[-1094.58,-1155.79],[-1082.30,-1143.74],[-1079.56,-1150.94],[-1097.08,-1149.04]]

export function facade({sky,shade,photo,lamp,noise,night,rise,low}){
 const chosen=uniform(-1),more_=uniform(0),picked=uniform(0)
 const kind=uniformArray(KIND.map(k=>new T.Vector4(...k.slice(0,4)))),more=uniformArray(KIND.map(k=>new T.Vector4(...k.slice(4)))),face=uniformArray(FACE.flatMap(f=>f.map(C)),'vec3'),glass=uniformArray(GLASS.map(C),'vec3'),box=uniformArray(BOX.map(C),'vec3'),hull=uniformArray(HULL.map(C),'vec3'),silo=uniformArray(SILO.map(p=>new T.Vector2(...p)))
 const wall=attribute('wall','vec4'),mark=attribute('mark','vec4'),m=new T.MeshBasicNodeMaterial();m.fog=false
 // each building comes up out of its own footprint, in turn
 const last=mark.w.mul(255).add(.5).floor(),roof_=step(127.5,last),turn=last.sub(roof_.mul(128)).div(127),tall=wall.y.mul(3276.7),up=clamp(rise.sub(turn).div(.24),0,1),grown=float(1).sub(pow(float(1).sub(up),3))
 const mine=wall.w.mul(32767).sub(chosen).abs().lessThan(.5).select(float(1),float(0)),whole=wall.z.mul(3276.7).max(1),reach=mine.mul(more_),stand=positionLocal.add(vec3(0,tall.max(0).div(whole).mul(reach),0)).sub(vec3(0,tall.mul(float(1).sub(grown)),0))
 m.positionNode=stand
 const f1=varying(wall),f2=varying(mark),fr=varying(roof_),fm=varying(mine)
 // how much of a pixel's width lies between a and b of each repeat
 const share=(x,w,a,b)=>{const d=b.sub(a),F=t=>floor(t).mul(d).add(clamp(fract(t).sub(a),0,d));return F(x.add(w.mul(.5))).sub(F(x.sub(w.mul(.5)))).div(w)}
 const rnd=(a,b)=>fract(sin(a.mul(127.1).add(b.mul(311.7))).mul(43758.5453))
 m.colorNode=Fn(()=>{
  const P=positionWorld,view=cameraPosition.sub(P),far=length(view),v=view.div(far).toVar(),g=normalize(cross(dFdx(P),dFdy(P))),N=g.mul(sign(dot(g,v))).toVar(),roof=fr.greaterThan(.5)
  const u=f1.x.mul(3276.7),H0=f1.z.mul(3276.7).max(1),H=H0.add(fm.mul(more_)),h=f1.y.mul(3276.7).mul(H.div(H0)),seed=f1.w.mul(32767).add(.5).floor(),see=f2.x,style=f2.y.mul(255).add(.5).floor(),tint=f2.z.mul(255).add(.5).floor()
  const round_=style.greaterThan(10.5).and(roof.not());If(round_,()=>{const to=vec2(0,1).toVar(),near_=float(1e9).toVar();for(let i=0;i<SILO.length;i++){const d=P.xz.sub(silo.element(i)),l=dot(d,d);If(l.lessThan(near_),()=>{near_.assign(l);to.assign(d)})}const o=normalize(to);N.assign(normalize(mix(N,vec3(o.x,0,o.y),.92)))})
  const out=P.add(N.mul(vec3(1,0,1)).mul(shade.cell*1.3)),sun=max(dot(N,sky.sun),0).mul(shade.sunAt(out,.5)).toVar(),speck=texture(noise,vec2(u.add(P.x),h.add(P.z)).div(23)).r.sub(.5)
  const own=vec3(0).toVar(),shine=vec3(0).toVar(),glow=vec3(0).toVar()
  // light from the whole sky, as much of it as the survey says gets here, and light thrown up from the street and across from the other side
  const round=sky.all(N).mul(see.mul(1.12).add(.04)).add(shade.thrown(P.add(N.mul(vec3(12,0,12))),2.2).mul(roof.select(float(.06),float(.46)))).add(shade.thrown(P.add(N.mul(vec3(22,0,22))),3.6).mul(see.oneMinus()).mul(.34)).toVar()
  If(roof,()=>{
   const flat=face.element(style.min(8).mul(6).add(tint.mod(6)).toInt()),shot=photo(P.xz).min(.52),low_=smoothstep(46,24,H).max(step(7.5,style))
   own.assign(mix(mix(vec3(.30,.295,.285),flat,.30).mul(speck.mul(.5).add(.92)),shot,low_))
  }).Else(()=>{
   const s=style.min(7).toInt(),K=kind.element(s),M=more.element(s),own1=fract(seed.mul(.3819)),own2=fract(seed.mul(.7548)),bay=K.y.mul(own1.mul(.55).add(.80)),floor_=K.x.mul(own2.mul(.14).add(.94)),x=u.div(bay).add(seed.mul(.37).fract()),y=h.div(floor_),wx=max(fwidth(u).div(bay),.004),wy=max(fwidth(h).div(floor_),.004)
   const near=smoothstep(.95,.30,max(wx,wy)),cx=floor(x),cy=floor(y),r1=rnd(cx.add(seed.mul(.013)),cy),r2=rnd(cx.add(seed.mul(.029)).add(17),cy.add(5)),r3=rnd(cx.add(41),cy.add(seed.mul(.017)))
   const open=smoothstep(H,H.sub(1.1),h).mul(step(.3,h)),trim=own2.sub(.5).mul(.14).mul(M.z.lessThan(.2).select(float(1),float(0))),za=K.z.sub(trim),zb=K.w.add(trim),win=share(x,wx,za,zb).mul(share(y,wy,M.x,M.y)).mul(open).toVar(),edge=share(x,wx,za.sub(.035),zb.add(.035)).mul(share(y,wy,M.x.sub(.03),M.y.add(.03))).mul(open).sub(win).max(0)
   const skin=face.element(style.min(8).mul(6).add(tint.mod(6)).toInt()).mul(speck.mul(.34).add(1)).toVar(),towers=style.equal(4),flats=style.equal(5)
   // floor slabs and rails on the flats, spandrels between the floors of an office
   const slab=share(y,wy,float(.90),float(1)),rail=share(y,wy,float(.02),float(.34));skin.assign(flats.select(mix(skin.mul(.62),vec3(.60,.59,.57),slab),skin))
   // shops along the foot
   const shop=smoothstep(4.3,4.0,h).mul(step(.5,style)).mul(step(style,7.5)).mul(step(9,H));win.assign(mix(win,share(u.div(4.6),fwidth(u).div(4.6).max(.004),float(.06),float(.94)).mul(smoothstep(.5,.7,h)).mul(smoothstep(3.5,3.3,h)),shop))
   const G=glass.element(tint.mod(6).toInt()),coat=mix(float(.11),float(.46),M.z)
   // each pane leans a hair's breadth its own way, which is why a glass front never mirrors in one piece
   const side=normalize(cross(vec3(0,1,0),N)),n=normalize(N.add(side.mul(r1.sub(.5).mul(.013).mul(near))).add(vec3(0,1,0).mul(r2.sub(.5).mul(.010).mul(near)))),c=max(dot(n,v),.02),fres=coat.add(float(1).sub(coat).mul(pow(float(1).sub(c),5))).toVar()
   const r=reflect(v.negate(),n).toVar(),seen=sky.look(normalize(vec3(r.x,max(r.y,.02),r.z)),1.5).toVar()
   // what stands across the road, in the glass
   const across=shade.thrown(P.add(r.mul(vec3(46,0,46))),2.6).mul(.85).add(sky.air(vec3(r.x,.03,r.z)).mul(.10)).toVar(),hid=smoothstep(see.oneMinus().mul(.9).add(.02),see.oneMinus().mul(.9).sub(.10),r.y).toVar()
   if(!low){hid.assign(0);let t=9;for(let i=0;i<7;i++){const q=P.add(N.mul(3)).add(r.mul(t)),d=shade.top(q).sub(q.y);hid.assign(max(hid,smoothstep(-1.5,2.5,d).mul(i<1?.7:1)));t*=1.72}hid.assign(max(hid,smoothstep(.02,-.05,r.y)))}
   seen.assign(mix(seen,across,hid).mul(mix(vec3(1),G.mul(1.5),M.z.mul(.6))))
   const blind=step(.62,r3).mul(step(r2.mul(.8).add(.1),fract(y))),room=mix(vec3(.036,.040,.044),vec3(.20,.19,.175),mix(float(.13),blind.mul(.42),near).mul(M.z.mul(-.75).add(1))).mul(mix(vec3(1),G.mul(1.6),M.z.mul(.6)))
   // the sun caught in a pane
   const catch_=pow(max(dot(r,sky.sun),0),900).mul(shade.sunAt(out,.5)).mul(near.mul(.75).add(.25))
   shine.assign(seen.mul(fres).add(sky.sunlight.mul(catch_.mul(14).mul(fres.mul(1.6).add(.04)))).mul(win))
   own.assign(mix(skin.mul(edge.mul(-.45).add(1)),room,win))
   // stone: columns with the shade between them, and the glass drum above
   const hall=style.sub(6).abs().lessThan(.5),hs=u.div(3.6),hw=fwidth(u).div(3.6).max(.004),gap_=share(hs,hw,float(.40),float(1)).mul(smoothstep(2.6,2.8,h)).mul(smoothstep(14.6,14.3,h)),ph=clamp(fract(hs).div(.40).mul(2).sub(1),-1,1),stand_=smoothstep(.5,.12,hw),bow=normalize(N.mul(sqrt(max(float(1).sub(ph.mul(ph)),.05))).add(side.mul(ph)))
   own.assign(hall.select(mix(skin.mul(mix(float(1),float(.24),gap_)).mul(share(h,fwidth(h).max(.02),float(0),float(1)).mul(0).add(1)),vec3(.05,.065,.07),smoothstep(18.9,19.3,h)),own));shine.assign(hall.select(seen.mul(.16).mul(smoothstep(18.9,19.3,h)),shine));glow.assign(vec3(0))
   sun.assign(hall.and(h.lessThan(18.9)).select(mix(sun,mix(max(dot(bow,sky.sun),0).mul(shade.sunAt(out,.5)),sun,gap_),stand_.mul(smoothstep(2.6,2.8,h)).mul(smoothstep(14.6,14.3,h))),sun))
   // a window sits back in its wall, so its head is in shade
   sun.mulAssign(mix(float(1),smoothstep(.98,.72,fract(y)).mul(.55).add(.45),near.mul(win).mul(towers.select(float(0),float(1))).mul(.8).mul(hall.select(float(0),float(1)))))
   const home=flats.select(float(1),float(0)).max(step(style,.5)),crew=rnd(cy.add(3),seed.mul(.071)),keen=rnd(seed.mul(.031),float(9)),busy=mix(step(.80,crew).mul(1.9).add(.12),float(.62).add(keen.mul(.7)),home).mul(keen.mul(.8).add(.55)),share_=M.w.mul(mix(float(.012),float(.95),night)).mul(busy).add(shop.mul(mix(float(.10),float(.55),night))).min(.9)
   // the lit part of a window: a curtain half drawn, a lamp in one corner, a ceiling brighter than the floor
   const part=share(x,wx,za,mix(za,zb,r3.mul(.75).add(.32).min(1))).mul(share(y,wy,M.x,M.y)).mul(open),lit_=mix(win.mul(.72),mix(part,win,home.oneMinus().mul(.7)),near),on=mix(share_,step(share_.oneMinus(),r1),near),bright=mix(float(.72),pow(r2,2.1).mul(1.25).add(.10),near),hue=r3.mul(near).add(near.oneMinus().mul(.45)),warm=mix(mix(vec3(1,.55,.25),vec3(1,.74,.45),hue),vec3(.92,.90,.80),home.oneMinus().mul(step(.55,hue)).mul(.75)),fall=mix(float(.8),smoothstep(M.x.sub(.25),M.y,fract(y)).mul(.75).add(.38),near)
   glow.assign(warm.mul(on).mul(bright).mul(fall).mul(mix(lit_,win,shop)).mul(mix(float(.34),float(1.0),night)))
   // decks, stacks and ships
   const crate=vec2(floor(u.div(12.3).add(seed.mul(.11))),floor(h.div(2.62))),which=box.element(rnd(crate.x.add(seed),crate.y.add(3)).mul(9.99).toInt()),rib=share(u.div(.28),fwidth(u).div(.28).max(.01),float(0),float(.5)).sub(.5).mul(.24).add(1),gap=share(u.div(12.3).add(seed.mul(.11)),fwidth(u).div(12.3).max(.002),float(.012),float(.988)).mul(share(h.div(2.62),fwidth(h).div(2.62).max(.004),float(.03),float(.985)))
   const stack=which.mul(rib).mul(gap.mul(.8).add(.2)),paint=hull.element(tint.min(2).toInt()),deckline=smoothstep(8.6,8.4,h),big=step(tint,1.5),ship=mix(mix(paint,vec3(.72,.71,.69).mul(share(h.div(2.7),fwidth(h).div(2.7).max(.004),float(.35),float(.72)).mul(share(u.div(1.9),fwidth(u).div(1.9).max(.01),float(.1),float(.9))).mul(-.72).add(1)),step(2.8,h).mul(big.oneMinus())),stack,big.mul(deckline.oneMinus())),foot=mix(vec3(.24,.05,.035),ship,smoothstep(.9,1.2,h).max(big.oneMinus()))
   const other=style.greaterThan(8.5);own.assign(other.select(style.greaterThan(9.5).select(foot,stack),own));If(style.greaterThan(7.5),()=>{shine.assign(vec3(0));glow.assign(vec3(0));If(style.lessThan(8.5),()=>{own.assign(face.element(int48(tint)).mul(speck.mul(.3).add(1)))})
    // concrete poured a ring at a time, weathered down from the top, with a rim round it
    If(round_,()=>{const py=fwidth(h).div(1.22).max(.004),px=fwidth(u).div(.92).max(.01),ring_=share(h.div(1.22),py,float(0),float(.07)),board=share(u.div(.92),px,float(0),float(.06)),run_=texture(noise,vec2(u.div(6.1),h.div(170).add(seed.mul(.017)))).r,fine=texture(noise,vec2(u.div(1.7),h.div(60))).r,from=h.div(H),stain=smoothstep(.46,.74,run_.mul(.7).add(fine.mul(.3))).mul(from.mul(.75).add(.25)),each=rnd(floor(h.div(1.22)),seed.mul(.013)).sub(.5),rim=smoothstep(H.sub(1.35),H.sub(1.25),h),under=smoothstep(H.sub(2.6),H.sub(1.35),h).mul(rim.oneMinus())
     own.assign(vec3(.505,.478,.425).mul(speck.mul(.22).add(1)).mul(each.mul(.10).add(1)).mul(ring_.mul(-.26).add(1)).mul(board.mul(-.07).add(1)).mul(stain.mul(-.36).add(1)).mul(rim.mul(.10).add(1)).mul(under.mul(-.34).add(1)).mul(smoothstep(-.5,3.2,h).mul(.22).add(.78)))})})
  })
  // the chosen building is touched with rose, and any floors that were added to it more so
  own.assign(mix(own,vec3(.46,.205,.245),fm.mul(picked).mul(mix(float(.14),float(.62),smoothstep(H0.sub(.15),H0.add(.15),h).mul(step(.5,more_))))))
  const street=lamp(P.add(N.mul(vec3(7,0,7))),2.2).mul(exp(h.max(0).div(-7.5))).mul(roof.select(float(0),float(1.8)))
  const c=own.mul(sky.sunlight.mul(sun).add(round).add(street)).add(shine).add(glow),haze=sky.air(vec3(v.x.negate(),.02,v.z.negate()))
  return mix(c,haze,float(1).sub(exp(far.mul(sky.clear).negate())))
 })()
 function int48(t){return t.min(2).add(48).toInt()}
 // the same buildings as heights, for the shadows
 const flat=new T.MeshBasicNodeMaterial();flat.fog=false;flat.side=T.DoubleSide;flat.positionNode=stand;flat.colorNode=vec4(positionWorld.y,0,0,1)
 return {look:m,flat,chosen,more:more_,picked}
}
