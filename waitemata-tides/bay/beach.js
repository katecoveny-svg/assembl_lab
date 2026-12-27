// Cheltenham Beach, Devonport: the real sand, from LINZ's survey of 2016 to 2018 (one height a metre, flown near the bottom of a spring
// tide) and aerial photographs of 2015 to 2017. Heights are above Auckland chart datum, the same zero as the tide tables, so the water can simply be
// put at the height the tables give. x runs along the beach to the right, f straight out towards Rangitoto, both in metres.
import * as T from 'three/webgpu'
import {Fn,If,vec2,vec3,vec4,float,uniform,texture,mix,smoothstep,max,min,pow,exp,exp2,dot,normalize,reflect,clamp,positionWorld,cameraPosition,length,abs,fwidth,sin,screenUV} from 'three/tsl'
export const FIELD={w:768,h:512,x:-384,f:-48},half=T.DataUtils.toHalfFloat

async function unpack(r){
 // The file is a gzip. A server may already have opened it on the way.
 const b=new Uint8Array(await r.arrayBuffer());if(b[0]!==31||b[1]!==139)return b
 return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}
export async function survey(base,issue=''){
 const b=await unpack(await fetch(base+'beach.bin'+issue).then(r=>r.ok?r:Promise.reject(new Error('beach '+r.status)))),v=new DataView(b.buffer,b.byteOffset),W=v.getUint16(0,true),H=v.getUint16(2,true),n=W*H
 if(W!==FIELD.w||H!==FIELD.h||b.length!==4+4*n)throw new Error('The beach did not arrive whole')
 const back=at=>{const o=new Int32Array(n);for(let i=0;i<n;i++){const c=b[at+i]|b[at+n+i]<<8,r=c>>>1^-(c&1),x=i%W,y=i/W|0;o[i]=r+(y?x?o[i-1]+o[i-W]-o[i-W-1]:o[i-W]:x?o[i-1]:0)}return o}
 const q=back(4),p=back(4+2*n),height=new Float32Array(n),pool=new Float32Array(n);for(let i=0;i<n;i++){height[i]=q[i]/100-8;pool[i]=p[i]/200}
 return {height,pool}
}
export async function surfaces(base,names,issue=''){
 return Object.fromEntries(await Promise.all(names.map(async n=>{const t=await new T.TextureLoader().loadAsync(base+n+'.webp'+issue),photo=n==='flat'||n==='near';t.colorSpace=photo?T.SRGBColorSpace:T.NoColorSpace;t.flipY=false;t.wrapS=t.wrapT=photo?T.ClampToEdgeWrapping:T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=8;t.needsUpdate=true;return [n,t]})))
}

export function beach(scene,sky,noise,{height,pool},skin,low,mirror){
 const {w:W,h:H,x:X0,f:F0}=FIELD,n=W*H,d=new Uint16Array(n*4)
 const at=(x,f)=>{const a=Math.min(W-1.001,Math.max(0,x-X0-.5)),b=Math.min(H-1.001,Math.max(0,f-F0-.5)),i=a|0,j=b|0,u=a-i,v=b-j,k=j*W+i;return (height[k]*(1-u)+height[k+1]*u)*(1-v)+(height[k+W]*(1-u)+height[k+W+1]*u)*v}
 for(let j=0,i=0;j<H;j++)for(let k=0;k<W;k++,i++){
  const l=j*W+Math.max(0,k-1),r=j*W+Math.min(W-1,k+1),b=Math.max(0,j-1)*W+k,t=Math.min(H-1,j+1)*W+k
  d[i*4]=half(height[i]);d[i*4+1]=half(pool[i]);d[i*4+2]=half((height[r]-height[l])/2);d[i*4+3]=half((height[t]-height[b])/2)
 }
 const map=new T.DataTexture(d,W,H,T.RGBAFormat,T.HalfFloatType);map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
 const level=uniform(1.6),wet=uniform(2),clock=uniform(0),strand=uniform(3),lines=uniform(0),fat=uniform(1),near=skin.near?texture(skin.near):null,close=uniform(skin.near?1:0)
 const uvOf=q=>vec2(q.x.sub(X0).div(W),q.y.sub(F0).div(H))
 // The photograph sees finer than the survey does: what is paler than round about stands a finger higher.
 const photo=(q,lod=null)=>{const u=uvOf(q),a=texture(skin.flat,u);return lod===null?a.rgb:a.level(lod).rgb}
 const lum=c=>dot(c,vec3(.3,.55,.15))
 // From far off that is finer than a pixel, so it fades out.
 const bed=(q,far)=>Fn(()=>{const seen=smoothstep(170,60,far),u=uvOf(q),t=texture(map,u).level(0).toVar(),grit=texture(noise,q.div(3.1)).level(0).g.sub(.5).mul(.018),onFlat=smoothstep(1.5,1.15,t.x),fine=lum(texture(skin.flat,u).level(0).rgb).sub(lum(texture(skin.flat,u).level(4).rgb)).mul(.22).clamp(-.03,.03)
  return vec4(t.x.add(grit.add(fine).mul(onFlat).mul(seen)),t.y,t.z,t.w)})()
 // A quiet sea still breathes: each small wave runs up the sand and slides back, as far as the slope lets it.
 const lap=(q,slope)=>{const a=texture(noise,vec2(q.x.div(47),clock.mul(.011))).level(0).r.sub(.5).mul(5),b=sin(clock.mul(1.05).add(q.x.mul(.21)).add(a)).mul(.5).add(sin(clock.mul(.62).add(q.x.mul(-.13)).add(a.mul(1.7))).mul(.5));return b.mul(min(float(.035),slope.mul(.55)))}
 // Two lines drawn along the beach: how far up the next high will come, and how far out the next low will leave it. One place each for every
 // metre along, smoothed, so a line is a line and not a scribble round every bar.
 const along=new T.DataTexture(new Float32Array(W*4).fill(-999),W,1,T.RGBAFormat,T.FloatType);along.magFilter=along.minFilter=T.NearestFilter;let was=''
 function mark(high,low){
  const key=high.toFixed(2)+'|'+low.toFixed(2);if(key===was)return;was=key;const up=new Float32Array(W),out=new Float32Array(W)
  for(let i=0;i<W;i++){const x=X0+i+.5;let f=-46;while(f<462&&at(x,f)>high)f+=.5;up[i]=f;f=462;while(f>-46&&at(x,f)<=low)f-=.5;out[i]=f}
  const soft=(v,r)=>{const o=new Float32Array(W);for(let pass=0;pass<2;pass++){for(let i=0;i<W;i++){let a=0,n=0;for(let k=Math.max(0,i-r);k<=Math.min(W-1,i+r);k++){a+=v[k];n++}o[i]=a/n}v=o.slice()}return v}
  const A=soft(up,4),B=soft(out,9);for(let i=0;i<W;i++){along.image.data[i*4]=high<0?-999:A[i];along.image.data[i*4+1]=low<-5?-999:B[i]}along.needsUpdate=true
 }
 const markAt=(k,x)=>{const i=Math.min(W-1.001,Math.max(0,x-X0-.5)),j=i|0,d=along.image.data,a=d[j*4+k],b=d[j*4+4+k];return a<-900?null:a+(b-a)*(i-j)}
 const rule=q=>{const i=clamp(q.x.sub(X0).sub(.5),0,W-1.001),j=i.floor(),f=mix(texture(along,vec2(j.add(.5).div(W),.5)).level(0).xy,texture(along,vec2(j.add(1.5).div(W),.5)).level(0).xy,i.sub(j)),d=q.yy.sub(f);return vec2(smoothstep(fat.mul(1.25),fat.mul(.45),abs(d.x).div(max(fwidth(d.x),.004))),smoothstep(fat.mul(1.25),fat.mul(.45),abs(d.y).div(max(fwidth(d.y),.004)))).mul(lines)}
 const ruled=(c,k)=>mix(mix(c,vec3(.36,.10,.17),k.x.mul(.85)),vec3(1,.92,.92),k.y.mul(.9))
 // What the sand looks like at q, lit. Shared with the water, which looks down at it.
 const xs=[],fs=[];for(let x=0;x<384;x+=Math.max(low?1.4:1,x/36))xs.push(x);xs.push(384);const across=[...xs.slice(1).reverse().map(x=>-x),...xs];for(let f=-46;f<464;f+=Math.max(low?1.2:.9,(f+14)/62))fs.push(f);fs.push(464)
 const pos=[],index=[];for(const f of fs)for(const x of across)pos.push(x,at(x,f),-f)
 for(let j=0;j<fs.length-1;j++)for(let i=0;i<across.length-1;i++){const a=j*across.length+i,b=a+across.length;index.push(a,a+1,b,b,a+1,b+1)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(index)
 const m=new T.MeshBasicNodeMaterial();m.fog=false
 const detail=(t,q,size,turn)=>{const c=Math.cos(turn),s=Math.sin(turn),r=texture(t,vec2(q.x.mul(c).sub(q.y.mul(s)),q.x.mul(s).add(q.y.mul(c))).div(size)).rgb.sub(.5).toVar();return vec3(r.x,r.y.mul(c).add(r.z.mul(s)),r.z.mul(c).sub(r.y.mul(s)))}
 const sand=Fn(([q,view,far])=>{
  const h=bed(q,far).toVar(),up=h.x,slope=length(h.zw)
  const L=level.add(lap(q,slope)),pond=smoothstep(.004,.022,h.y.sub(up.sub(texture(map,uvOf(q)).level(0).x))).mul(smoothstep(1.35,1.2,up)).toVar()
  // how wet: under water just now, still draining since the last high, or dry
  const above=up.sub(L),damp=max(smoothstep(wet.add(.16),wet.sub(.10),up.add(texture(noise,q.div(19)).r.sub(.5).mul(.22))),pond).toVar(),flat=smoothstep(1.5,1.1,up)
  const edge=exp(max(above,0).div(mix(float(.055),float(.23),flat)).negate())
  // colour: the photograph, sharper near by, with the grain of real sand over it
  const c=photo(q).toVar()
  if(near){const u=vec2(q.x.add(64),q.y.add(30)).div(128),inside=smoothstep(64,52,abs(q.x)).mul(smoothstep(-13,-8,q.y)).mul(smoothstep(98,80,q.y)).mul(close);c.assign(mix(c,near.sample(clamp(u,.002,.998)).rgb,inside))}
  const rip=detail(skin.rippled,q,4.4,.06),fine=detail(skin.wet,q,2.3,.7),foot=detail(skin.dry,q,2.6,.2),grain=detail(skin.dry,q,.61,1.1)
  // The last tide wiped the beach smooth as far up as it came. Above that line people have walked.
  const dry=float(1).sub(damp),crisp=mix(float(.18),float(1),smoothstep(88,30,far)).toVar(),reached=strand.add(texture(noise,vec2(q.x.div(38),.3)).level(1).r.sub(.5).mul(.22)),trod=smoothstep(-.02,.16,up.sub(reached)).mul(dry).toVar(),flatter=smoothstep(.02,.45,sky.sun.y).mul(.65).add(.35)
  c.mulAssign(exp2(mix(rip.x.mul(1.6).add(fine.x.mul(1.5)),mix(fine.x.mul(1.2).add(grain.x.mul(.35)),foot.x.mul(1.6).add(grain.x.mul(.8)),trod),flat.oneMinus()).mul(crisp)))
  // and left a line of weed and broken shell there
  const line=smoothstep(.055,.0,abs(up.sub(reached).add(texture(noise,q.div(1.9)).g.sub(.5).mul(.12)))),heap=texture(noise,q.mul(vec2(.043,.09))).r,crumb=texture(noise,q.mul(vec2(.23,.31)).add(.17)).b.mul(.55).add(texture(noise,q.mul(vec2(.61,.83))).r.mul(.45)),shell=texture(noise,q.mul(1.37)).g.mul(.5).add(texture(noise,q.mul(.53).add(.4)).b.mul(.5))
  c.assign(mix(c,vec3(.17,.115,.075),line.mul(smoothstep(.50,.62,crumb.add(heap.sub(.5).mul(.5)))).mul(.85)));c.assign(mix(c,vec3(.80,.77,.71),line.mul(smoothstep(.62,.68,shell)).mul(.8)))
  // the photo was taken with the flat wet and the beach dry
  c.mulAssign(mix(vec3(mix(float(1),float(.60),damp)),mix(vec3(1.22,1.20,1.17),vec3(1.24,1.20,1.14),damp),flat))
  const lean=mix(rip.yz.mul(mix(float(1),float(.12),pond)).mul(.9).add(fine.yz.mul(.8)),mix(fine.yz.mul(1.1).add(grain.yz.mul(.12)),foot.yz.mul(1.05).add(grain.yz.mul(.5)),trod),flat.oneMinus()).mul(flatter)
  const nn=normalize(vec3(h.z.negate().sub(lean.x),1,h.w.add(lean.y)))
  const light=sky.all(nn).add(sky.sunlight.mul(max(dot(nn,sky.sun).add(.02),0)))
  const body=c.mul(light).toVar()
  // water lying in the hollows, and the film the sea leaves behind it, hold the sky
  const film=max(pond,edge.mul(mix(float(.55),float(.95),flat))).mul(damp).toVar(),sheen=max(film,damp.mul(mix(float(.18),float(.60),flat)))
  const calmed=normalize(vec3(lean.x.mul(-.10),1,lean.y.mul(.10))),facing=max(dot(calmed,view),.02),F=float(.02).add(float(.98).mul(pow(float(1).sub(facing),5)))
  const r=reflect(view.negate(),calmed).toVar();r.y.assign(abs(r.y).add(sheen.oneMinus().mul(.10)))
  const lod=mix(float(5),float(1),film),shown=sky.look(normalize(r),lod).toVar()
  if(sky.far){const l=sky.far(normalize(r),mix(float(3),float(.6),film).add(smoothstep(40,300,far).mul(3)));shown.assign(mix(shown,l.rgb,l.a.mul(mix(float(.75),float(1),film))))}
  const g_=mirror(lean.yz.mul(film.oneMinus().mul(.10)),far,film.oneMinus().mul(.22)).toVar(),k_=film.mul(.9).add(.1);shown.assign(shown.mul(g_.a.mul(k_).oneMinus()).add(g_.rgb.mul(k_)))
  body.assign(mix(body,shown,F.mul(sheen)))
  return vec4(body,up)
 })
 m.colorNode=Fn(()=>{
  const view=cameraPosition.sub(positionWorld),far=length(view),v=view.div(far),q=vec2(positionWorld.x,positionWorld.z.negate()).toVar(),c=vec3(0).toVar()
  // Sand with water over it is never seen from here: the water looks down at it for itself.
  If(texture(map,uvOf(q)).level(0).x.greaterThan(level.sub(.12)),()=>{
   c.assign(sand(q,v,far).rgb);c.assign(ruled(c,rule(q)))
   const haze=sky.air(vec3(v.x.negate(),.02,v.z.negate()));c.assign(mix(c,haze,float(1).sub(exp(far.mul(sky.clear).negate()))))
  })
  return c
 })()
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=0;scene.add(mesh)
 return {mesh,map,level,wet,clock,strand,at,bed,lap,photo,close,lines,fat,mark,markAt,rule,ruled}
}
