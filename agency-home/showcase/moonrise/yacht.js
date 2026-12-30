// The boat, finished in the evening's own light. Her shapes come from boat.js. Light was traced over them once under five soft lights and once under her
// own lamps (tools/boat-hull); here the five are mixed in the colours the sky really has on that side of her, so she can lie or turn as she likes. What is
// polished mirrors the sky and the water themselves, as far as the rest of her does not stand in the way.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,vec4,float,uniform,attribute,texture,varying,positionGeometry,positionLocal,positionWorld,normalLocal,normalGeometry,normalWorld,modelWorldMatrix,cameraPosition,cameraProjectionMatrix,screenSize,normalize,reflect,length,max,min,dot,abs,pow,exp,mix,step,smoothstep,clamp,cos,sin,sqrt,log2,fract,floor,fwidth} from 'three/tsl'

const RANGE=.62,LAMP=10,WARM=[1,.655,.36]
// The evening as those five lights: which colour each would need for their sum to come closest to the sky as it is, seen from the way she lies.
function reading(air){
 const{data,width:W,height:H}=air.image,half=T.DataUtils.fromHalfFloat,S=[]
 for(let j=H/2;j<H;j+=8)for(let i=0;i<W;i+=8){const c=[0,0,0];for(let y=0;y<8;y+=2)for(let x=0;x<8;x+=2)for(let k=0;k<3;k++)c[k]+=half(data[((j+y)*W+i+x)*4+k])/16;const a=((i+4)/W-.5)*2*Math.PI,b=((j+4)/H-.5)*Math.PI;S.push([Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b),Math.cos(b),...c])}
 return turn=>{
  const c=Math.cos(turn),s=Math.sin(turn),M=Array.from({length:5},()=>new Float64Array(8))
  for(const[X,Y,Z,A,r,g,b]of S){const x=X*c-Z*s,z=X*s+Z*c,B=[Y*Y,Math.max(x,0)**2,Math.max(-x,0)**2,Math.max(z,0)**2,Math.max(-z,0)**2];for(let i=0;i<5;i++){const w=B[i]*A,m=M[i];for(let j=0;j<5;j++)m[j]+=w*B[j];m[5]+=w*r;m[6]+=w*g;m[7]+=w*b}}
  for(let i=0;i<5;i++){let p=i;for(let j=i+1;j<5;j++)if(Math.abs(M[j][i])>Math.abs(M[p][i]))p=j;[M[i],M[p]]=[M[p],M[i]];for(let j=0;j<5;j++)if(j!==i){const f=M[j][i]/M[i][i];for(let k=i;k<8;k++)M[j][k]-=f*M[i][k]}}
  return M.map((m,i)=>[5,6,7].map(k=>Math.max(0,m[k]/m[i])))
 }
}

export async function moored(scene,sky,hull,pause=()=>{},brush=false){
 const air=sky.around(),root=new T.Group(),used=[air],{low,hollow}=hull
 const picture=(k=0)=>new T.TextureLoader().loadAsync(hull.light+(k?'&again='+k:'')).catch(e=>{if(k>2)throw e;return new Promise(r=>setTimeout(r,1500*(k+1))).then(()=>picture(k+1))})
 const [sheets,light]=await Promise.all([hull.build(pause),picture()]);light.colorSpace=T.NoColorSpace;light.flipY=false;light.generateMipmaps=false;light.minFilter=light.magFilter=T.LinearFilter;light.needsUpdate=true;used.push(light)
 const hide=uniform(-1e4),way=uniform(new T.Vector2(1,0)),band=uniform(.55),turn=uniform(0),at=uniform(new T.Vector3()),below=uniform(0),aboard=uniform(0),glow=uniform(1)
 // Built along a direction the trip chooses (way: along her deck, and up), and dry below the waterline when the sea is looking at it.
 const p=positionWorld,built=p.x.sub(at.x).mul(cos(turn)).sub(p.z.sub(at.z).mul(sin(turn))).mul(way.x).add(p.y.mul(way.y)),mask=built.lessThan(hide).and(p.y.greaterThan(.01).or(below.lessThan(.5)))
 const edge=vec3(...sky.seam).mul(smoothstep(band,0,hide.sub(built)))
 // --- the evening, mixed for the way she lies
 const evening=Array.from({length:5},()=>uniform(new T.Vector3())),mixed=reading(air);let lain=1e9
 const settleLight=()=>{if(Math.abs(turn.value-lain)<.02)return;lain=turn.value;mixed(lain).forEach((c,i)=>evening[i].value.fromArray(c))}
 // Read at a place that is really on the piece: along the edge of anything thin, the middle of a pixel can lie beside it.
 const L=varying(attribute('light','vec2')).setInterpolation('perspective','centroid'),fin=attribute('fin','vec4'),tint=attribute('col','vec4').rgb,base=tint.mul(tint),grain=attribute('grain','vec2'),q=positionLocal
 const lit=()=>{
  const a=texture(light,vec2(L.x,L.y.mul(.5))).rgb,b=texture(light,vec2(L.x,L.y.mul(.5).add(.5))).rgb,s=step(0,q.z),A=a.mul(a).mul(RANGE).toVar(),B=b.mul(b).mul(RANGE).toVar()
  const four=vec4(A.y,A.z,mix(B.y,B.x,s),mix(B.x,B.y,s)).toVar(),lamps=b.z.mul(b.z).mul(b.z).mul(LAMP).mul(glow)
  return{above:A.x,four,all:evening[0].mul(A.x).add(evening[1].mul(four.x)).add(evening[2].mul(four.y)).add(evening[3].mul(four.z)).add(evening[4].mul(four.w)).add(vec3(...WARM).mul(lamps)).toVar()}
 }
 const v=normalize(cameraPosition.sub(p)),bow=d=>vec3(d.x.mul(cos(turn)).sub(d.z.mul(sin(turn))),d.y,d.x.mul(sin(turn)).add(d.z.mul(cos(turn))))
 const quarters=d=>vec4(max(d.x,0),max(d.x.negate(),0),max(d.z,0),max(d.z.negate(),0)).pow(2)
 // The sea sends back less of the sky the more steeply you look into it.
 const onSea=y=>mix(float(1),pow(float(1).sub(abs(y)),4.4).mul(.80).add(.035),smoothstep(.02,-.02,y))
 const soft=d=>{const w=quarters(d);return evening[0].mul(d.y.mul(d.y)).add(evening[1].mul(w.x)).add(evening[2].mul(w.y)).add(evening[3].mul(w.z)).add(evening[4].mul(w.w)).mul(onSea(d.y))}
 // How much of each of the five an open surface would get; what is missing here is hidden behind some other part of her.
 const seen=(E,n,d)=>{const y=n.y,a=vec4(n.x,n.x.negate(),n.z,n.z.negate()),open=a.mul(a.mul(.0805).add(y.mul(.0703)).add(.1578)).add(y.mul(y.mul(-.0065).add(.0565)).add(.0787)),top=y.mul(y.mul(.1258).add(.2435)).add(.1305),V=E.four.div(max(open,.03)).min(1),t=E.above.div(max(top,.03)).min(1);return clamp(dot(quarters(d),V).add(d.y.mul(d.y).mul(t)),0,1)}
 const leaves=d=>hollow?float(0):smoothstep(.02,.34,d.z.negate().add(d.x.mul(-.45))).mul(smoothstep(.36,.16,abs(d.y))).mul(.92)
 const far=(d,lod)=>{
  // Ripples between her and the horizon break up what the water shows of it.
  const under=smoothstep(.01,-.03,d.y),k=min(q.y.max(.05).div(max(d.y.negate(),.02)),30),w=texture(sky.noise,p.xz.add(d.xz.mul(k)).mul(vec2(.11,.23)).add(vec2(sky.clock.mul(.012),sky.clock.mul(-.007)))).rg.sub(.5),e=normalize(vec3(d.x.add(w.x.mul(under).mul(.12)),abs(d.y.add(w.y.mul(under).mul(.16))).add(.012),d.z))
  return mix(sky.seen(e,lod),evening[3].mul(vec3(.14,.17,.10)).add(vec3(.012,.013,.008)),leaves(d)).mul(onSea(d.y)).add(vec3(.0040,.0105,.0140).mul(under))
 }
 // How soft a reflection is: by the finish, and never finer than one step of the picture (the sky keeps some 2,600 points to a radian).
 const sharp=(d,rough)=>max(rough.mul(12).add(2.3),log2(max(length(fwidth(d)),1e-5).mul(2600)))
 const schlick=(f0,facing)=>pow(float(1).sub(facing),5).mul(float(1).sub(f0)).add(f0)
 // Anything thinner than the picture can show is drawn just thick enough to be there at all, and that much fainter.
 const lens=float(1.10).div(cameraProjectionMatrix.element(1).element(1).mul(screenSize.y)),reach=length(cameraPosition.sub(modelWorldMatrix.mul(vec4(positionGeometry,1)).xyz)),thin=fin.w.mul(.0255),shape=positionGeometry.add(normalGeometry.mul(max(lens.mul(reach).sub(thin),0).mul(step(.00005,thin))))
 const line_=varying(step(.00005,thin)),true_=varying(clamp(thin.div(max(lens.mul(reach),1e-6)),0,1))
 // --- paint. A new colour runs along her from where she was touched, wet at its edge (brush).
 const was=uniform(new T.Color()),now=uniform(new T.Color()),front=uniform(99),tap=uniform(new T.Vector3()),run=length(q.sub(tap))
 const paint=Fn(()=>{
  const n=normalize(normalWorld).toVar(),facing=max(abs(dot(n,v)),0).toVar(),E=lit(),r=reflect(v.negate(),n).toVar(),d=bow(r).toVar(),open=seen(E,normalize(bow(n)),d).toVar(),y=q.y,aa=fwidth(y).max(.0004)
  let c=vec3(now);if(brush)c=mix(c,vec3(was),smoothstep(front.sub(.5),front,run))
  // Boot top: dark below the waterline, a line of the hull's own colour, and a stripe
  const l=dot(c,vec3(.3,.5,.2)),stripe=mix(vec3(.58,.52,.45),vec3(.030,.010,.024),smoothstep(.10,.30,l)),cut=(a)=>smoothstep(aa.negate(),aa,y.sub(a)),dark=cut(.060).oneMinus(),line=cut(.082).mul(cut(.128).oneMinus())
  c=mix(mix(mix(c,stripe,line),vec3(.012,.011,.014),dark),vec3(.010),line_.mul(true_)).toVar()
  // Mica under a clear coat: a little of the light comes straight back, the rest is the colour itself.
  const back=soft(d).mul(open).add(E.all.mul(open.oneMinus()).mul(.5)),mirror=mix(E.all.mul(.42),far(r,sharp(r,float(.045))),open),wet=schlick(float(.050),facing)
  const out=c.mul(E.all).mul(.86).add(c.mul(.7).add(.02).mul(back).mul(.24).mul(line.max(dark).oneMinus())).add(mirror.mul(wet))
  return brush?out.add(mix(c,vec3(1),.55).mul(pow(max(float(1).sub(abs(run.sub(front)).mul(2.4)),0),2)).mul(.55)).add(edge):out.add(edge)
 })
 // --- everything moulded, polished, rubber or alight
 const solid=Fn(()=>{
  const n=normalize(normalWorld).toVar(),facing=max(dot(n,v),0).toVar(),E=lit(),r=reflect(v.negate(),n).toVar(),d=bow(r).toVar(),rough=fin.x,metal=fin.y,open=seen(E,normalize(bow(n)),d).toVar()
  const dim=step(dot(base,vec3(1)),.06).mul(line_).mul(true_.oneMinus()),glowing=mix(float(1),true_,line_)
  const mirror=mix(E.all.mul(mix(float(.42),float(.60),metal)),mix(far(r,sharp(r,rough)),mix(soft(d),E.all.mul(1.25).add(.03),line_),max(smoothstep(.22,.42,rough),line_.mul(smoothstep(.9,.35,true_)))),open),gloss=float(1).sub(rough),spec=mix(vec3(schlick(float(.045),facing).mul(gloss).mul(gloss)),base.mul(1.04).add(pow(float(1).sub(facing),5).mul(.25)),metal)
  return mix(base,vec3(.62,.60,.56),dim).mul(E.all).mul(metal.mul(-1).add(1)).add(mirror.mul(spec)).add(base.mul(fin.z.mul(255/16)).mul(glow.mul(.94).add(.06)).mul(glowing)).add(edge)
 })
 // --- teak: planks with black seams between them, each its own piece of wood; varnished where a hand goes
 const teak=Fn(()=>{
  const n=normalize(normalWorld).toVar(),facing=max(dot(n,v),0).toVar(),E=lit(),r=reflect(v.negate(),n).toVar(),d=bow(r).toVar(),plain=fin.y,open=seen(E,normalize(bow(n)),d).toVar()
  const plank=floor(grain.x),x=fract(grain.x),own=fract(sin(plank.mul(12.9898).add(4.1)).mul(43758.5453)),w=fwidth(grain.x).max(1e-4),near=min(x,x.oneMinus()),seam=mix(clamp(float(.046).sub(near).div(w).add(.5),0,1),float(.092),smoothstep(.30,.75,w)).mul(plain.oneMinus()).toVar()
  // Now and then one plank ends and the next begins.
  const along=grain.y.mul(.42).add(own.mul(7.3)),wl=fwidth(along).max(1e-5),butt=clamp(float(.0010).sub(min(fract(along),fract(along).oneMinus())).div(wl).add(.5),0,1).mul(smoothstep(.02,.004,wl)).mul(plain.oneMinus())
  const streak=texture(sky.noise,vec2(grain.y.mul(.21).add(own.mul(3.7)),grain.x.mul(.37).add(own))).r,fine=texture(sky.noise,vec2(grain.y.mul(.9).add(own.mul(9.1)),grain.x.mul(2.9))).g,tone=own.sub(.5).mul(.30).add(streak.sub(.5).mul(.55)).add(fine.sub(.5).mul(.32)).add(1)
  const c=mix(mix(base,base.mul(vec3(1.10,.98,.86)),streak),base,.3).mul(tone),wood=mix(c,vec3(.010,.010,.011),max(seam,butt)).toVar()
  const polish=mix(soft(d),far(r,sharp(r,fin.x)),plain),sheen=mix(pow(float(1).sub(facing),4).mul(.30).add(.018).mul(seam.mul(.7).oneMinus()),schlick(float(.05),facing),plain)
  return wood.mul(E.all).add(mix(E.all.mul(.4),polish,open).mul(sheen)).add(edge)
 })
 // --- covers: a tight outdoor weave, softer at the edge of every shape
 const dye=uniform(new T.Color(1,1,1)),aim=new T.Color(1,1,1);let changing=false
 const cloth=Fn(()=>{
  const n=normalize(normalWorld),facing=max(dot(n,v),0),E=lit(),t=grain.mul(560),far_=smoothstep(.9,.25,max(fwidth(t.x),fwidth(t.y))),weave=sin(t.x).mul(sin(t.y)).mul(.10).add(sin(t.x.add(t.y).mul(.5)).mul(.03)).mul(far_).mul(fin.y.oneMinus())
  const slub=texture(sky.noise,grain.mul(vec2(3.1,.7))).g.sub(.5).mul(.10).add(texture(sky.noise,grain.mul(.23)).r.sub(.5).mul(.09)),c=base.mul(mix(vec3(dye),vec3(1),fin.y)).mul(weave.add(slub).add(1))
  return c.mul(E.all).mul(pow(float(1).sub(facing),2.6).mul(.34).add(.96)).add(edge)
 })
 // --- glass: smoked from outside, clear once you are aboard. What it mirrors is laid over what is behind it.
 const pane=()=>{const n=normalize(normalWorld),facing=abs(dot(n,v)),f=schlick(float(.075),facing);return{n,facing,f}}
 const through=Fn(()=>{const{f,facing}=pane();return mix(float(1).sub(float(.60).mul(f.oneMinus())),pow(facing.oneMinus(),4).mul(.42).add(.035),aboard)})
 const glass=Fn(()=>{const{n,f}=pane(),r=reflect(v.negate(),n.mul(dot(n,v).sign())).toVar();return far(r,sharp(r,float(.02))).mul(f).add(vec3(.0030,.0034,.0040)).div(through().max(.03)).add(edge)})
 const made={paint,solid,teak,cloth,glass},painted=[]
 for(const s of sheets){
  await pause()
  const g=new T.BufferGeometry();for(const[k,[a,n,whole]]of Object.entries(s.attributes))g.setAttribute(k,new T.BufferAttribute(a,n,!!whole));g.setIndex(new T.BufferAttribute(s.index,1))
  const m=new T.MeshBasicNodeMaterial({side:s.kind==='paint'||s.kind==='glass'?T.DoubleSide:T.FrontSide});m.fog=false;m.maskNode=mask;m.colorNode=made[s.kind]()
  if(s.kind==='glass'){m.transparent=true;m.opacity=.5;m.opacityNode=through();m.depthWrite=false}else if(s.kind!=='teak')m.positionNode=shape
  if(s.kind==='paint')painted.push(m);const o=new T.Mesh(g,m);o.matrixAutoUpdate=false;if(s.kind==='glass')o.renderOrder=2;root.add(o);used.push(g,m)
 }
 root.visible=false;scene.add(root)
 return {root,air,hide,way,band,turn,at,below,aboard,paint:painted,painted,
  colour(hex){was.value.setHex(hex);now.value.setHex(hex);front.value=99},
  sweep(hex,x,y,z){was.value.copy(now.value);now.value.setHex(hex);tap.value.set(x,y,z);front.value=0},get wet(){return front.value<26},
  // Her lamps, as the pages that dim them know them: a thing with an intensity, and what it is when they are full on.
  lamps:[[{set intensity(x){glow.value=x},get intensity(){return glow.value}},1]],
  // New covers, changed over about half a second.
  dress(hex){aim.set(hex);changing=true},settle(dt){settleLight();if(front.value<26)front.value+=dt*(5+front.value*1.5);if(changing)dye.value.lerp(aim,1-Math.exp(-dt*7))},
  dispose(){scene.remove(root);for(const x of used)x.dispose()}}
}
