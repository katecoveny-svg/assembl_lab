// The small things in the rooms, made to be looked at closely: mugs, fruit, books, ivy, frames, spoons. Each arrives as the few numbers it is
// made from and is shaped here (forms.js), so there is no roughness to zoom into. Light was traced at a few points on each, standing in the
// finished house (tools/house-on-the-water/near), and everything finer than that is worked out as it is drawn: the weave of a book's cloth,
// the pits in orange peel, the rings a potter's hand left, the veins of a leaf. Those are real relief, lit from the side most of the light
// comes from. They take the place of plain versions in the house's own file, which stay until these are ready.
import * as T from 'three/webgpu'
import {Fn,If,bool,vec2,vec3,vec4,float,uniform,attribute,texture,positionWorld,positionGeometry,normalLocal,cameraPosition,normalize,reflect,max,min,dot,cross,pow,mix,clamp,smoothstep,abs,sin,cos,step,varying,length,floor,fract,sqrt,sign,dFdx,dFdy} from 'three/tsl'
import {unfold} from './fold.js'
import {SKINS} from './small.js'
import {work} from './shape.js'
import {raised} from './weave.js'

const at=Object.fromEntries(SKINS.map((n,i)=>[n,i]))

// Where the spectacles stand, how a point of their shadow lies on the glasses themselves (across, and up), which way they are turned, and how far the
// shadows of their arms lean. All of it from where they were put down (everyday.py) and where the lamp hangs.
const GLASSES=(()=>{const x=1.205,z=-.405,y=1.5386,t=24*Math.PI/180,c=Math.cos(t),s=Math.sin(t),L=[2.1-x,2.96-y,-1.45-z],kx=-L[0]/L[1],kz=-L[2]/L[1],ax=c,az=-s,det=ax*kz-az*kx;return [x,y,z,[kz/det,-kx/det,-az/det,ax/det],[c,s],.06]})()
export async function gather(base,low,issue=''){
 const r=await fetch(base+'near.pack'+issue);if(!r.ok)throw new Error('near.pack')
 const [bytes,top]=await Promise.all([new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),new T.ImageLoader().loadAsync(base+(low?'top-s':'top')+'.webp'+issue)])
 const v=new DataView(bytes),[a,b,n,size]=[0,4,8,12].map(o=>v.getUint32(o,true)),head=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,16,size)))
 const sky=bytes.slice(12+a,12+a+n*3),lamp=bytes.slice(12+b,12+b+n*3);unfold(sky,[[0,n,3,1]]);unfold(lamp,[[0,n,3,1]])
 return {...head,light:[new Uint8Array(sky),new Uint8Array(lamp)],top}
}
export async function nearby(put,used,sky,{forms,glows=[],light,sky:SM,lamp:LM,hide,laid:gone=[]},{up,glow,hearth,scan,about,spin,standing=[],slow=null,set=null},low,pause=()=>{}){
 const made=[],{made:lists,lamps}=await work('small',{forms,light,glows,off:low?.00028:.00018})
 for(const{name,lists:l,index,skins}of lists){const G=new T.BufferGeometry();for(const[n,[a,c,norm]]of Object.entries(l))G.setAttribute(n,new T.BufferAttribute(a,c,norm));G.setIndex(new T.BufferAttribute(index,1));used.push(G);made.push([name,G,skins])}
 // --- what they are made of -----------------------------------------------------------------------------------------------------------------
 const p=up.place,noise=(u,l)=>texture(sky.noise,u).level(l),N=normalize(normalLocal),vw=normalize(cameraPosition.sub(positionWorld)),turn=(v,s)=>vec3(v.x.mul(cos(spin)).sub(v.z.mul(sin(spin)).mul(s)),v.y,v.x.mul(sin(spin)).mul(s).add(v.z.mul(cos(spin)))),V=turn(vw,1)
 const col=attribute('col','vec4'),base=varying(col.rgb.mul(col.rgb)),pull=varying(col.a),kind=attribute('kind','vec4'),id=varying(kind.x),A=varying(kind.y.div(255)),B=varying(kind.z.div(255)),own=varying(kind.w.div(255)),spot=varying(attribute('spot','vec2'))
 const s4=attribute('sky','vec4'),l4=attribute('lamp','vec4'),calm=c=>mix(c,vec3(dot(c,vec3(.36,.50,.14))),.20),sq=(c,m)=>c.mul(c).mul(m)
 const lit=slow?varying(sq(s4.rgb,SM)).mul(slow.dusk).add(slow.corner(p)):varying(up.under(sq(s4.rgb,SM)).add(calm(sq(l4.rgb,LM)).mul(glow)))
 const way=varying(Fn(()=>{const q=vec2(s4.a,l4.a).mul(2).sub(1),y=float(1).sub(abs(q.x)).sub(abs(q.y)),t=max(y.negate(),0);return normalize(vec3(q.x.sub(sign(q.x).mul(t)),y,q.y.sub(sign(q.y).mul(t))))})())
 const is=n=>abs(id.sub(at[n])).lessThan(.5),h1=(a,b)=>fract(sin(a.mul(127.1).add(b.mul(311.7))).mul(43758.5453))

 // Only the finishes that are on show get built, so a phone has no more to work out than it needs. table: for what is laid on it, by candlelight.
 const colour=(used,table)=>Fn(()=>{
  let chain=null;const when=(names,f)=>{const l=names.filter(n=>used.has(n));if(!l.length)return;const on=l.slice(1).reduce((a,n)=>a.or(is(n)),is(l[0]));chain=chain?chain.ElseIf(on,f):If(on,f)}
  let lean=null
  // face: a place on whichever of the three planes it faces most. q: the same seen along one slanting line, so that it runs on round a curve without a break.
  // How much of the thing one point of the screen covers, in metres. Anything finer than that is left out, so nothing ever shimmers.
  const sx=dFdx(p).toVar(),sy=dFdy(p).toVar(),px=max(max(length(sx),length(sy)),.00002).toVar(),M=abs(N),lies=step(max(M.x,M.z),M.y),face=mix(mix(p.xy,p.zy,step(M.z,M.x)),p.xz,lies).toVar(),q=vec2(p.x.add(p.y.mul(.55)),p.z.add(p.y.mul(.83))).toVar(),seen=size=>smoothstep(size*.9,size*.25,px)
  const lod=k=>px.mul(512*k).max(1).log2(),n=(u,k)=>noise(u.mul(k),lod(k)),c=base.toVar(),high=float(0).toVar(),rough=A.toVar(),metal=float(0).toVar(),coat=float(1).toVar(),shade=float(1).toVar()
  // The same seen from all three sides and blended by which way the surface faces: nothing round ever shows a smear. w_: how much of each.
  const w3=pow(M,vec3(5)).toVar(),w_=w3.div(w3.x.add(w3.y).add(w3.z)).toVar(),n3=(k,o=0)=>{const l=lod(k),g=u=>noise(u.add(o).mul(k),l);return g(p.zy).mul(w_.x).add(g(p.xz).mul(w_.y)).add(g(p.xy).mul(w_.z))}
  const inside=(x,a)=>smoothstep(px.mul(.6),px.mul(-.6),abs(x).sub(a)),between=(x,a,b)=>inside(x.sub(a.add(b).mul(.5)),b.sub(a).mul(.5)),r=k=>fract(own.mul(k).add(.137))
  // Print too small to read from across a room, and made of something like letters once you are close: each has a stem or two and a few bars.
  // x runs along the line and y up from its foot; wide: how wide one letter is; all: capitals only, each as tall as the line.
  const W_=x=>typeof x==='number'?float(x):x,print=(x,y,size,row,wide=.56,all=false)=>{
   const X=x.div(W_(size).mul(wide)),Y=y.div(W_(size)),i=floor(X),f=fract(X),h=k=>h1(i.add(k*17.3),row.add(k*3.1).add(own.mul(91))),W=W_(size),w=px.div(W.mul(wide)).add(.085),g=px.div(W).add(.060),bar=(v,a,z)=>smoothstep(z,z.mul(.4),abs(v.sub(a)))
   const top=all?float(.94):step(.78,h(5)).mul(.34).add(.58),stems=max(bar(f,float(.18),w).mul(step(.20,h(1))),bar(f,float(.70),w).mul(step(.42,h(2)))),bars=max(max(bar(Y,float(.06),g).mul(step(.40,h(3))),bar(Y,top,g).mul(step(.36,h(4)))),bar(Y,top.mul(.52),g).mul(step(.52,h(6))))
   const box=step(.08,f).mul(step(f,.80)).mul(smoothstep(-.02,.0,Y)).mul(step(Y,top.add(.06))),some=step(all?.13:.17,h(7));return mix(box.mul(.50),max(stems,bars).mul(box),smoothstep(W.mul(.26),W.mul(.10),px)).mul(some)
  }
  when(['glaze','clay','bisque'],()=>{
   // Thrown on a wheel. Rings where the fingers were, glaze that pooled a little lower down and runs thin over an edge.
   const raw=is('glaze').select(float(0),float(1)),ring=n(vec2(p.y.mul(1).add(own.mul(3.7)),own),5.3).g.sub(.5),cloud=n3(2.1,own.mul(7.1)).r.sub(.5),grit=n3(31,own).b.sub(.5),fine=n3(83,own).g.sub(.5)
   high.assign(ring.mul(.0010).add(cloud.mul(.0008)).add(raw.mul(grit.mul(.00034).add(fine.mul(.00014)))))
   c.mulAssign(cloud.mul(raw.mul(.30).add(.16)).add(1).add(ring.mul(.10)).add(raw.mul(grit.mul(.34))))
   const fleck=smoothstep(.735,.80,n3(13,own.mul(3)).b).mul(seen(.0016));c.mulAssign(mix(float(1),mix(float(.60),float(.80),raw),fleck))
   rough.assign(mix(cloud.mul(.10).add(.24),float(.80),raw));coat.assign(mix(float(1),float(.45),raw))
  })
  when(['peel'],()=>{
   // Peel: shallow pits a millimetre and a half apart, and oil that shines between them.
   const u=face.div(.0017),i=floor(u),f=fract(u),d=float(1).toVar();for(const a of[-1,0,1])for(const b of[-1,0,1]){const o=vec2(a,b),j=i.add(o),t=vec2(h1(j.x,j.y),h1(j.y,j.x.add(7.7)));d.assign(min(d,length(o.add(t.mul(.8).add(.1)).sub(f))))}
   const pit=smoothstep(.52,.05,d).mul(seen(.0017));high.assign(pit.mul(-.00013).add(n(q,3.1).r.sub(.5).mul(.0012)));c.mulAssign(n(q.add(own),4.3).g.sub(.5).mul(.34).add(1)).mulAssign(vec3(1).sub(pit.mul(vec3(.05,.10,.14))));rough.assign(.36)
  })
  when(['board'],()=>{
   // A book. A is how thick it is and B how tall; spot is how far round from the middle of its back, and how far up.
   const w=A.div(12),h=B.div(2.5),s=spot.x,y=spot.y,back=step(abs(s),w.mul(.5)),far=step(8,s),lum=dot(base,vec3(.3,.6,.1)),cloth=step(.34,r(5.1)).mul(step(.017,w))
   // cloth: threads over and under, a little uneven. Paper: smooth, with a faint sheen.
   const t=vec2(s.mul(far.oneMinus()).add(face.x.mul(far)),y.mul(far.oneMinus()).add(face.y.mul(far))).div(.00066),over=sin(t.x.mul(6.2832)).mul(sin(t.y.mul(6.2832))),slub=n(vec2(t.x.mul(.0007),t.y.mul(.021)).add(own),1).g.sub(.5).add(n(vec2(t.x.mul(.021),t.y.mul(.0007)).add(own.mul(3)),1).r.sub(.5))
   high.assign(cloth.mul(over.mul(.000045).mul(seen(.00066)).add(slub.mul(.00012))).add(n(q.add(own),1.7).r.sub(.5).mul(.0007)));c.mulAssign(cloth.mul(over.mul(.13).mul(seen(.00066)).add(slub.mul(.34))).add(1));rough.assign(mix(r(3.3).mul(.16).add(.30),float(.86),cloth));coat.assign(mix(float(1),float(.30),cloth))
   // What is stamped or printed on its back: a title up it, a name across the top, a maker's mark at the foot, and rules between them.
   const ink=mix(mix(vec3(.60,.43,.20),vec3(.66,.61,.52),step(.55,r(3.7))),mix(vec3(.045,.035,.045),vec3(.24,.075,.06),step(.72,r(5.3))),step(.17,lum)),lo=h.mul(r(2.3).mul(.12).add(.22)),hi=h.mul(r(7.9).mul(.08).add(.72)),size=w.mul(r(11.3).mul(.14).add(.34)).clamp(.0035,.011)
   const title=print(y.sub(lo),s.negate().add(size.mul(.5)),size,own.mul(13),r(8.1).mul(.16).add(.54),true).mul(between(y,lo,hi)).mul(step(.10,r(1.9)))
   const rule=between(y,h.mul(.775),h.mul(.781)).add(between(y,h.mul(.919),h.mul(.925))).mul(step(.72,r(4.9))),band=between(y,h.mul(.80),h.mul(.90)).mul(step(.80,r(4.9))),foot=inside(s,w.mul(.14).min(.0042)).mul(between(y,float(.014),float(.0215))).mul(step(.3,r(8.7))),top_=inside(s,w.mul(.30)).mul(between(y,h.sub(.030),h.sub(.0275)).add(between(y,h.sub(.0245),h.sub(.022)))).mul(step(.35,r(6.1)))
   c.assign(mix(c,mix(base.mul(.35),base.mul(1.5).add(.05),step(lum,.10)),band.mul(back)));const on=max(max(title,rule),max(foot,top_)).mul(back).toVar();c.assign(mix(c,ink,on.mul(.90)));high.subAssign(on.mul(.00007));metal.assign(on.mul(step(lum,.17)).mul(step(r(3.7),.55)).mul(.7));rough.assign(mix(rough,float(.34),on))
   // The spectacles lie on the top one of the three on the low table. Their wires are finer than any stored light, so their shadow is worked out: where the
   // lamp over the sofa would put each ring and each arm.
   const G=p.xz.sub(vec2(GLASSES[0],GLASSES[2])),on_=step(abs(p.y.sub(GLASSES[1])),.004).mul(step(length(G),.19)),[a11,a12,a21,a22]=GLASSES[3],X=G.x.mul(a11).add(G.y.mul(a12)),H2=G.x.mul(a21).add(G.y.mul(a22)),ring=x=>abs(length(vec2(X.sub(x),H2.sub(.0222))).sub(.0222)),[c_,s_]=GLASSES[4],gx=G.x.mul(c_).sub(G.y.mul(s_)),gy=G.x.mul(s_).add(G.y.mul(c_)).negate(),arm=x=>max(abs(gx.sub(x).sub(gy.sub(.125).mul(GLASSES[5]))),max(gy.negate(),gy.sub(.125)))
   const wire=min(min(ring(-.0335),ring(.0335)),min(arm(-.0560),arm(.0560)));shade.mulAssign(smoothstep(px.add(.0030),.0004,wire).mul(on_).mul(-.42).add(1))
   // Handled at its edges and its corners.
   const worn=smoothstep(.006,0,min(y,h.sub(y))).mul(far.oneMinus()).mul(n(q,9).r).mul(.5);c.assign(mix(c,c.mul(1.25).add(.03),worn))
  })
  when(['pages'],()=>{
   // The edges of a few hundred sheets, not quite level with each other.
   const a=spot.x,leaf=n(vec2(a.mul(7.3).add(own),spot.y.mul(.11)),1).g.sub(.5),thin=n(vec2(a.mul(31).add(own.mul(3)),spot.y.mul(.23)),1).b.sub(.5);c.mulAssign(leaf.mul(.62).add(thin.mul(.55).mul(seen(.0006))).add(.96));high.assign(leaf.mul(.00022).add(thin.mul(.00010)));rough.assign(.9);coat.assign(.2)
  })
  when(['metal'],()=>{const g=n(q.add(own),3).r.sub(.5);c.mulAssign(g.mul(.12).add(1));metal.assign(B.mul(step(.05,dot(base,vec3(.34)))))
  })
  when(['wood'],()=>{const o=scan.oak(spot.y.add(own.mul(17.3)),spot.x.add(own.mul(31.7)),1.25).toVar();c.mulAssign(o);high.assign(dot(o,vec3(.3333)).sub(1).mul(.00022));rough.assign(.44)
  })
  when(['leaf'],()=>{
   // A leaf: one rib down the middle, four or five pairs that leave it and curve towards the tip, and a net of finer ones between.
   const x=abs(spot.x.sub(.5)),y=spot.y.sub(.25),b=y.sub(x.mul(.62)).sub(x.mul(x).mul(.9)),k=b.mul(5.6).add(.35),d=abs(fract(k).sub(.5)).oneMinus().sub(.5).div(5.6),e=px.mul(14),rib=smoothstep(float(.012).add(e),float(.004),x).mul(step(-.02,y)),side=smoothstep(float(.010).add(e),float(.002),abs(d)).mul(smoothstep(.0,.05,x)).mul(step(.2,k)).mul(.75),net=n(vec2(spot.x.mul(.05),spot.y.mul(.05)).add(own),9).b.sub(.5)
   const vein=max(rib,side);c.assign(mix(c,c.mul(1.55).add(vec3(.018,.026,.006)),vein.mul(.55)).mul(net.mul(.40).add(1)).mul(smoothstep(.30,.62,abs(fract(k).sub(.5)).mul(2).add(x)).mul(-.10).add(1.04)));high.assign(vein.mul(-.00035).add(net.mul(.00022)).add(sin(k.mul(6.2832)).mul(.00022)));rough.assign(.46);coat.assign(table?.45:.8)
  })
  when(['stem'],()=>{const g=n(q.add(own),9).r.sub(.5);c.mulAssign(g.mul(.5).add(1));rough.assign(.7);coat.assign(.4)
  })
  when(['soil'],()=>{const g=n(q,7).r.sub(.5),f=n(q,27).b.sub(.5);c.mulAssign(g.mul(1.1).add(f.mul(.9)).add(1).max(.2));high.assign(g.mul(.006).add(f.mul(.0022)));rough.assign(.95);coat.assign(.1)
  })
  when(['strap'],()=>{const g=scan.face('hide',p,N);c.mulAssign(g);high.assign(g.mul(.00016));rough.assign(.5)
  })
  when(['card'],()=>{
   // Printed card: smooth, its colour a little uneven, its corners gone soft and pale with being taken out and put back.
   const g=n(q.add(own),2.3).r.sub(.5),f=n(q.add(own),37).b.sub(.5);c.mulAssign(g.mul(.16).add(f.mul(.10)).add(1));high.assign(f.mul(.00004));rough.assign(.46);coat.assign(.8)
  })
  when(['felt'],()=>{c.mulAssign(n(q,13).g.sub(.5).mul(.7).add(1));rough.assign(.95);coat.assign(.1)
  })
  when(['wax'],()=>{rough.assign(.2)
  })
  when(['photo','story'],()=>{
   // The magazine left open: a photograph of an evening like this one across one page, a story on the other.
   const u=spot.x,v=spot.y,k=px.div(.2),X=u.mul(.205),Y=v.mul(.275),soft=(a,b,x)=>smoothstep(k.negate(),k,x.sub(a)).mul(smoothstep(k.negate(),k,float(b).sub(x))),block=(a,b,e,g)=>soft(a,b,u).mul(soft(e,g,v)),under=(y,t)=>smoothstep(k,k.negate(),v.sub(y)).mul(t)
   const paper=vec3(.66,.63,.57),f1=n(vec2(u.mul(.21).add(.3),.17),1).r.sub(.5),f2=n(vec2(u.mul(.33).add(.6),.71),1).g.sub(.5),f3=n(vec2(u.mul(1.9).add(.1),.37),1).b.sub(.5)
   let shot=mix(vec3(.72,.38,.22),vec3(.30,.25,.36),smoothstep(.38,.98,v));shot=mix(shot,shot.mul(1.25).add(.03),smoothstep(.55,.72,n(vec2(u.mul(.22),v.mul(.9)),1).r).mul(smoothstep(.5,.7,v)));shot=mix(shot,vec3(1.05,.72,.46),smoothstep(.050,.046,length(vec2(u.sub(.44),v.sub(.56).mul(1.34)))));const glint=smoothstep(.56,.70,n(vec2(u.mul(.5),v.mul(8)),1).b).mul(smoothstep(.20,.0,abs(u.sub(.44))))
   shot=mix(shot,vec3(.20,.12,.15).add(vec3(.8,.45,.25).mul(glint)),under(.42,1));shot=mix(shot,vec3(.13,.085,.12),under(f1.mul(.42).add(f3.mul(.02)).add(.475),1).mul(step(.42,v)));shot=mix(shot,vec3(.040,.026,.040),under(f2.mul(.5).add(f3.mul(.05)).add(.13),1))
   const row=floor(Y.div(.0044)),words=print(X.add(row.mul(.0013)),Y.sub(row.mul(.0044)).sub(.0008),.0026,row),gap=step(.18,h1(floor(X.div(.0095).add(row.mul(.37))),row.add(.7))),lines=words.mul(gap).mul(max(block(.10,.47,.09,.50),block(.54,.91,.09,.72)))
   const H=Y.sub(.2355),head=print(X.sub(.020),H,.0135,float(3)).mul(block(.10,.80,.85,.91)),sub=print(X.sub(.020),Y.sub(.2195),.0062,float(8)).mul(block(.10,.66,.79,.83)),pic=mix(mix(vec3(.24,.25,.13),vec3(.52,.47,.34),smoothstep(.54,.72,v)),vec3(.13,.14,.07),under(f2.mul(.3).add(.60),1))
   const story=mix(mix(mix(mix(paper,vec3(.10,.085,.095),lines.mul(.80)),vec3(.035,.025,.035),head.mul(.94)),vec3(.30,.10,.09),sub.mul(.8)),pic,block(.10,.47,.545,.74))
   c.assign(mix(mix(paper,shot,block(-.1,.965,.028,.972)),story,step(at.story-.5,id)).mul(smoothstep(0,.12,u).mul(.34).add(.66)));high.assign(n(vec2(u,v).mul(.3),1).r.sub(.5).mul(.0016));rough.assign(.34);coat.assign(.8)
  })
  when(['cloth'],()=>{
   // Linen: its own threads, a hem turned over at each end, and the needle's line beside it.
   const e=abs(spot.y).sub(.0915);c.mulAssign(scan.face('linen',p,N)).mulAssign(smoothstep(.0016,.0002,abs(e)).mul(seen(.003)).mul(-.34).add(1));rough.assign(.95);coat.assign(.10)
  })
  when(['berry'],()=>{const g=n(q.add(own),2.1).r.sub(.5);c.mulAssign(g.mul(.30).add(1));high.assign(g.mul(.00035));rough.assign(A)
  })
  when(['crust'],()=>{
   // A crust: darker where it is thin, blistered, and dusted with what flour stayed on it.
   const g=n3(3.1,own).r.sub(.5),b=n3(17).b.sub(.5),f=n3(41,own).g.sub(.5),dust=smoothstep(.02,.20,n3(5.3).g.sub(.5).add(f.mul(.55))).mul(smoothstep(.15,.8,N.y))
   c.mulAssign(g.mul(.75).add(b.mul(.45)).add(1).max(.3));c.assign(mix(c,vec3(.62,.54,.43),dust.mul(.42)));high.assign(g.mul(.0016).add(b.mul(.0008)).add(f.mul(.00022)));rough.assign(.62);coat.assign(.5)
  })
  when(['crumb'],()=>{
   // Inside a loaf: holes of every size, a little shiny round their edges.
   const inner=smoothstep(.16,.34,dot(base,vec3(.34))),h=smoothstep(.56,.68,n(q.add(own),11).r).add(smoothstep(.60,.70,n(q.add(own),29).g).mul(.7)).clamp(0,1).mul(inner);c.mulAssign(h.mul(-.42).add(1)).mulAssign(n(q,23).b.sub(.5).mul(.3).add(1));high.assign(h.mul(-.0011));rough.assign(.9);coat.assign(.25)
  })
  when(['label'],()=>{
   // A wine label: a mark, a name, where it is from, and the small print.
   const x=spot.x,y=spot.y,row=(at_,size,half,r,all)=>print(x.add(half).add(.001),y.sub(at_),float(size),float(r),.60,all).mul(inside(x,float(half))),dark=max(max(row(.0470,.0088,.0265,5,true),row(.0365,.0040,.0205,9,true)),max(row(.0165,.0025,.0250,21,false),row(.0125,.0025,.0215,34,false)))
   const red=max(max(between(y,float(.0420),float(.0426)),between(y,float(.0300),float(.0306))).mul(inside(x,float(.030))),smoothstep(px.add(.0003),0,abs(length(vec2(x,y.sub(.0700))).sub(.0062)).sub(.0004))),edge=between(y,float(.0030),float(.0870)).mul(inside(x,float(.0490)))
   c.mulAssign(n(q,31).b.sub(.5).mul(.10).add(1));c.assign(mix(c,vec3(.27,.075,.065),red.mul(.9)));c.assign(mix(c,vec3(.040,.030,.038),dark.mul(.92)));c.mulAssign(edge.mul(.06).add(.94));rough.assign(.55);coat.assign(.6)
  })
  // Relief: the surface leans by as much as its height changes from one point of the screen to the next.
  const K=raised(p,N,high).toVar();if(used.has('cloth'))K.assign(is('cloth').select(scan.lean('linen',p,N),K))
  // Light comes mostly from one side, so what leans that way is brighter and what leans away is darker.
  const give=dot(K,way).sub(dot(N,way)).mul(pull).mul(1.5).add(1).clamp(.5,1.6),L=lit.mul(give).toVar(),facing=max(dot(K,V),0),F=pow(float(1).sub(facing),5).mul(rough.mul(-.72).add(1)),R=reflect(V.negate(),K).toVar(),Rw=turn(R,-1)
  // What it mirrors: the evening through the glass along the front and at the end, the room, and the lamps nearest to it.
  const blur=rough.mul(rough).mul(1.1).add(.012),within=(x,a,z,s)=>smoothstep(a.sub(s),a.add(s),x).mul(smoothstep(z.add(s),z.sub(s),x)),f=v=>float(v),t=f(3.6).sub(p.z).div(max(R.z,.001)),s=t.clamp(.2,6).mul(blur),g=f(9.5).sub(p.x).div(max(R.x,.001)),s2=g.clamp(.2,6).mul(blur)
  const front=step(.001,R.z).mul(within(p.y.add(R.y.mul(t)),f(1.12),f(4.13),s)).mul(within(p.x.add(R.x.mul(t)),f(-9.4),f(9.4),s)),end=step(.001,R.x).mul(within(p.y.add(R.y.mul(g)),f(1.12),f(4.13),s2)).mul(within(p.z.add(R.z.mul(g)),f(-4.3),f(3.6),s2))
  const far=sky.seen(normalize(vec3(Rw.x,abs(Rw.y).add(.035),Rw.z)),2.2),pw=f(2).div(rough.pow(4).max(.0009)).sub(2).max(1).min(900),lamp=lit.mul(pow(max(dot(R,way),0),pw.mul(.55).add(1))).mul(pw.add(8).div(62)).mul(pull)
  const room=mix(mix(vec3(.150,.100,.064).mul(about).add(L.mul(.10)),L.mul(.46),rough),far.mul(.86),max(front,end).mul(metal.mul(-.65).add(1))).add(lamp)
  // Nothing in a room is brighter than a lamp, and one point that thinks it is would flood the lens.
  // On the table: every candle near it, and the bar of light over it as anything polished would mirror it.
  const near_=table?c.mul(table.candle).mul(shade).add(vec3(1,.70,.42).mul(table.bar(rough.mul(.5).add(.03))).mul(vec3(F.mul(.8).add(.05))).mul(coat).mul(float(3.2).div(rough.mul(9).add(1))).mul(step(rough,.6))):vec3(0)
  return clamp(c.mul(shade).mul(metal.mul(-.85).add(1)).mul(L).add(near_).add(room.mul(mix(vec3(F.mul(.80).add(.04)).mul(coat),mix(c.mul(1.5),vec3(1),F),metal)).mul(rough.mul(-.55).add(1))).add(hearth(c)),0,12)
 })()
 const all=new Set(made.filter(q=>q[0]!=='laid').flatMap(q=>q[2])),coat_=(skins,table)=>{const m=new T.MeshBasicNodeMaterial();m.fog=false;m.maskNode=up.rooms.shown;m.colorNode=colour(skins,table);m.positionNode=up.rooms.at(table?table.fall():positionGeometry);used.push(m);return m},m=coat_(all)
 for(const[name,G,skins]of made){const o=new T.Mesh(G,name==='laid'?coat_(new Set(skins),set):m);o.name='near:'+name;put(o)}
 // Lamps keep the glow they had and only get their shape again.
 for(const kind of['shade','bulb']){
  const was=standing.find(o=>o.userData.finish===kind),all=lamps.find(l=>l.kind===kind).parts;if(!was||!all.length)continue
  const n=all.reduce((s,q)=>s+q.P.length/3,0),P=new Float32Array(n*3),N=new Int8Array(n*4),C=new Uint8Array(n*4),I=[],piece=was.geometry.getAttribute('tone').array,pos=was.geometry.getAttribute('position').array;let v=0
  for(const q of all){let best=1e9,w=0;const a=[q.P[0],q.P[2],-q.P[1]];for(let i=0;i<pos.length;i+=3){const d=Math.abs(pos[i]-a[0])+Math.abs(pos[i+1]-a[1])+Math.abs(pos[i+2]-a[2]);if(d<best){best=d;w=piece[i/3*4+3]}}
   for(let i=0;i<q.P.length/3;i++){const j=i*3,o=(v+i)*3,e=(v+i)*4;P[o]=q.P[j];P[o+1]=q.P[j+2];P[o+2]=-q.P[j+1];N[e]=q.N[j]*127;N[e+1]=q.N[j+2]*127;N[e+2]=-q.N[j+1]*127;C[e]=C[e+1]=q.C[j]*128;C[e+2]=64;C[e+3]=w}for(const i of q.I)I.push(i+v);v+=q.P.length/3}
  const G=new T.BufferGeometry();G.setAttribute('position',new T.BufferAttribute(P,3));G.setAttribute('normal',new T.BufferAttribute(N,4,true));G.setAttribute('tone',new T.BufferAttribute(C,4,true));G.setIndex(I);used.push(G);const o=new T.Mesh(G,was.material);o.name='near:'+kind;put(o)
 }
 // The plain versions make way.
 return {hide,clear(meshes){
  for(const o of meshes){
   if(o.name.startsWith('table:')&&gone.includes(o.userData.finish)){o.userData.gone=true;o.visible=false;o.geometry.setDrawRange(0,0);continue}
   const k=o.name.replace(/^house:/,''),runs=o.name.startsWith('house:')&&hide[k];if(o.name.startsWith('lounge:')&&o.userData.kind==='book'){o.userData.gone=true;o.visible=false;o.geometry.setDrawRange(0,0);continue}
   if(!runs||!runs.length)continue
   const was=o.geometry.index.array,keep=new was.constructor(was.length);let i=0,n=0;for(let r=0;r<runs.length;r+=2){const to=(i+runs[r])*3;keep.set(was.subarray(i*3,to),n);n+=to-i*3;i+=runs[r]+runs[r+1]}keep.set(was.subarray(i*3),n);n+=was.length-i*3;o.geometry.setIndex(new T.BufferAttribute(keep.slice(0,n),1))
  }
 }}
}
