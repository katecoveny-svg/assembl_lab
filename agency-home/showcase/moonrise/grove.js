// The garden: every plant grown at its real size and lit by light that was traced to it, leaf by leaf (tools/house-on-the-water/garden).
// A leaf comes as three points, a width and a keel, and its triangles are made here, so a whole head of a cabbage tree is a few kilobytes. Small
// things (a pōhutukawa twig, a brush of stamens, a plume, the leaflet of a fern) are leaves of the same kind with a piece of the sheet laid on
// them, each drawn beforehand from a model of the real thing. For each there is how much evening and how much lamplight falls on it from above and
// from below. What falls on the far side comes through, which is what makes a crown glow at its edges.
import * as T from 'three/webgpu'
import {Fn,bool,vec2,vec3,vec4,float,int,ivec2,uniform,attribute,texture,textureLoad,positionGeometry,normalGeometry,cameraPosition,normalize,max,min,dot,mix,smoothstep,sin,cos,pow,abs,uv,length,clamp,instanceIndex,cross,varying,vertexStage,reflect,sign,sqrt,modelWorldMatrix,fract,floor as whole,fwidth,screenCoordinate} from 'three/tsl'
import {unfold} from './fold.js'

const read=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(u);return r}
const picture=(u,flat,wrap=1)=>new T.TextureLoader().loadAsync(u).then(t=>{t.colorSpace=flat?T.NoColorSpace:T.SRGBColorSpace;t.flipY=false;t.anisotropy=wrap?8:4;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;if(wrap)t.wrapS=t.wrapT=T.RepeatWrapping;return t})
const BARKS=['tk','pt','nk','ns']
export async function seedlings(base,issue,low){
 const s=low?'-s':'',[meta,bytes,sheet,lie,...barks]=await Promise.all([read(base+'grove.json'+issue).then(r=>r.json()),read(base+'grove.pack'+issue).then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),picture(base+'sheet'+s+'.webp'+issue,0,0),picture(base+'sheet'+s+'-lie.webp'+issue,1,0),...BARKS.flatMap(n=>[picture(base+'bark-'+n+s+'.webp'+issue),picture(base+'bark-'+n+s+'-lie.webp'+issue,1)])])
 unfold(bytes,meta.fold);return {meta,bytes,sheet,lie,barks:Object.fromEntries(BARKS.map((n,i)=>[n,barks.slice(i*2,i*2+2)]))}
}
// How wide a leaf is along its length: share of its full width at the foot, where it is widest, how it runs out to the tip (blades.py).
// How much a camera set for this evening lifts the planting.
const LIFT=1.62
const PROFILE=[[.50,.40,1.9],[.42,.30,1.5],[.45,.22,2.6],[.80,.30,2.6],[.55,.45,2],[.85,.10,1.3],[1,.02,.42]],CARD=10
const wide=(k,t)=>{const[a,m,p]=PROFILE[k],x=Math.min(1,t/m),d=Math.max(0,(t-m)/(1-m));return (a+(1-a)*x*x*(3-2*x))*Math.max(0,1-d**p)}
// One shape: all its leaves as two long edges, with a point at the end unless it is a piece of the sheet. Every other leaf comes first, so half of
// them can be drawn on their own.
function leaves(e,bytes,seg,meta,card){
 const n=e.n,per=seg*2+(card?2:1),V=n*per,pts=new Int16Array(bytes,e.pts,n*9),side=new Int8Array(bytes,e.side,n*6),look=new Uint8Array(bytes,e.look,n*6),part=e.part===undefined?null:new Uint8Array(bytes,e.part,n),k=e.k/32767
 const pos=new Float32Array(V*3),nor=new Int8Array(V*4),flat=new Int8Array(V*4),leaf=new Float32Array(V*4),tint=new Uint8Array(V*4),spot=card?new Float32Array(V*2):null,idx=new (V>65535?Uint32Array:Uint16Array)(n*(2*seg-(card?0:1))*3),[SW,SH]=meta.sheet
 let v=0
 for(let i=0;i<n;i++){
  const p=pts.subarray(i*9,i*9+9),s=side.subarray(i*6,i*6+6),l=look.subarray(i*6,i*6+6),w=l[0]/255*e.w,dead=l[2]===1?255:0,cut=card?meta.tiles[l[2]-CARD]:null
  for(let j=0;j<=seg;j++){
   const t=j/seg,a=(1-t)*(1-t),b=2*t*(1-t),c=t*t,P=[],D=[],S=[]
   for(let q=0;q<3;q++){P[q]=(a*p[q]+b*p[3+q]+c*p[6+q])*k;D[q]=2*(1-t)*(p[3+q]-p[q])+2*t*(p[6+q]-p[3+q]);S[q]=s[q]*(1-t)+s[3+q]*t}
   const d=Math.hypot(...D)||1,sd=(S[0]*D[0]+S[1]*D[1]+S[2]*D[2])/d/d;for(let q=0;q<3;q++)S[q]-=D[q]*sd;const m=Math.hypot(...S)||1;for(let q=0;q<3;q++){S[q]/=m;D[q]/=d}
   const N=[S[1]*D[2]-S[2]*D[1],S[2]*D[0]-S[0]*D[2],S[0]*D[1]-S[1]*D[0]],h=card?w:w*wide(l[2],t)
   for(const x of card||j<seg?[-1,1]:[0]){
    for(let q=0;q<3;q++){pos[v*3+q]=P[q]+S[q]*h*x;nor[v*4+q]=N[q]*127;flat[v*4+q]=S[q]*127}
    flat[v*4+3]=l[1]>>1;leaf.set([part?part[i]:i,t,x,h],v*4);tint.set([l[3],l[4],l[5],dead],v*4);if(card){spot[v*2]=(cut[0]+(x*.5+.5)*cut[2])/SW;spot[v*2+1]=(cut[1]+(1-t)*cut[3])/SH}v++
   }
  }
 }
 let o=0;for(const odd of[0,1])for(let i=odd;i<n;i+=2)for(let j=0,a=i*per;j<seg;j++,a+=2){const two=card||j<seg-1;idx.set(two?[a,a+1,a+3,a,a+3,a+2]:[a,a+1,a+2],o);o+=two?6:3}
 const g=new T.BufferGeometry(),put=(n,a,z,norm)=>g.setAttribute(n,new T.BufferAttribute(a,z,norm))
 put('position',pos,3);put('normal',nor,4,true);put('across',flat,4,true);put('leaf',leaf,4);put('tint',tint,4,true);if(card)put('uv',spot,2);g.setIndex(new T.BufferAttribute(idx,1));return {g,half:Math.ceil(n/2)*(2*seg-(card?0:1))*3,all:idx.length}
}
// Shape the existing pōhutukawa in metres, once, while unpacking the garden.
// Apply the same continuous field to the wood and its sprig origins. The low fork
// stays put while the spreading limbs rise in separate tiers above it.
function habit(a,i){
 const x=a[i],y=a[i+1],z=a[i+2],h=Math.max(0,Math.min(1,(y-1.35)/3.4)),bend=h*h*(3-2*h)
 const lobe=Math.sin(x*1.18+z*.52+.4*Math.sin(z*1.7)),fan=Math.cos(z*1.08-x*.48+y*.26)
 const seaside=x<0?1:.62
 a[i]+=bend*seaside*(.29*fan-.24*lobe)
 a[i+1]+=bend*seaside*(.49*lobe+.34*fan+.16*Math.sin(x*2.31-z*.79))+.16*h
 a[i+2]+=bend*seaside*(.31*lobe+.28*fan)
}
// Cut back in the hollows, preserve full sprays on the ridges. Use the baked
// sky samples to separate the cool interior from the tips open to the sunset.
// The original atlas, traced lamp channels and underlying pack stay intact.
function sprays(e,where,light){
 const clamp=v=>Math.min(1,Math.max(v,0)),ease=v=>{v=clamp(v);return v*v*(3-2*v)}
 for(let j=0;j<e.count;j++){
  const i=(e.first+j)*8,x=where[i],y=where[i+1],z=where[i+2],start=(e.from+j*e.parts*2)*4
  const ledge=.52*Math.sin(1.28*x+.56*z-.75*y)+.32*Math.sin(.98*z-1.18*y)+.16*Math.sin(2.5*z+1.45*x)
  const tuft=ease(.46+ledge*1.24),salt=.5+.5*Math.sin(x*46.51+y*9.7+z*33.8)
  const fork=x<0?ease((x+20.8)*.65)*ease((-14.3-x)*.68)*ease((5.25-y+.55*ledge)*.58):0
  const size=(.76+.32*tuft+.10*salt)*(1-(.36+.13*salt)*fork)
  where[i+3]*=size
  habit(where,i)
  for(let a=start;a<start+8*e.parts;a+=8){
   const open=ease((light[a+1]+light[a+5]-64)/97)
   // Flowers along adjacent lit ridges catch a flush of light together.
   const flower=e.part!==undefined&&a===start+8*(e.parts-1)
   const flush=flower?.58+.51*ease(.45+.78*Math.sin(1.94*x+.86*z-1.03*y)+.43*ledge)+.13*salt:1
   const lift=(.72+.28*open+.22*tuft+.08*salt)*flush,edge=open*tuft
   for(let b=a;b<a+8;b+=4){
    const lightAt=(n,k)=>Math.min(255,Math.round(light[b+n]*lift*k))
    light[b]=lightAt(0,.91+.12*edge);light[b+1]=lightAt(1,1.015);light[b+2]=lightAt(2,1.08-.11*edge)
   }
  }
 }
}
// The three faces of one brush share a centre and a light sample. Gather
// adjacent brushes on the same tip into a fan, leaving dark foliage between
// fans. Give the long side faces a lit rim and a shaded base, using the
// existing atlas. Local coordinates follow the sprig's own outward axis.
function seatFlowers(g,e,seg){
 if(e.part===undefined)return
 const {position,leaf,tint}=g.attributes,per=2*(seg+1),a=position.array
 const centres=[],tips=[]
 for(let first=(e.parts-1)*per;first+3*per<=position.count;first+=3*per){
  const middle=first+2*Math.floor(seg/2)
  const c=[0,1,2].map(axis=>(a[middle*3+axis]+a[(middle+1)*3+axis])*.5)
  centres.push(c)
  if(!tips.some(p=>Math.hypot(...c.map((v,j)=>v-p[j]))<e.k*.61))tips.push(c)
 }
 for(let b=0;b<centres.length;b++){
  const first=(e.parts-1+3*b)*per,c=centres[b]
  let tip=tips[0],dist=Infinity
  for(const p of tips){
   const d=(c[0]-p[0])**2+(c[1]-p[1])**2+(c[2]-p[2])**2
   if(d<dist){dist=d;tip=p}
  }
  const size=(centres.length===1?.82:1.04)+.2*Math.sin(first*4.13+e.n)
  const tone=.90+.17*Math.cos(b*2.32+e.n)
  for(let j=first;j<first+3*per;j++){
   const top=j<first+per,t=leaf.array[j*4+1]
   for(let axis=0;axis<3;axis++){
    const k=j*3+axis
    a[k]=tip[axis]*.54+c[axis]*.34+(a[k]-c[axis])*size*(axis===2?1.12:1.05)
   }
   leaf.array[j*4+3]*=size
   tint.array[j*4+1]=Math.min(255,Math.round(tint.array[j*4+1]*tone*(top?1.06:.51+1.05*t)))
  }
 }
}
// Each flat flower face needs only its four corners at either quality. Keep the
// curved twigs and both even/odd ranges used for the half-density reflection.
function flatFlowers(mesh,e,seg){
 if(e.part===undefined||seg!==2)return
 const {g}=mesh,per=2*(seg+1),out=g.index.array
 let n=0
 for(const odd of [0,1]){
  for(let i=odd;i<e.n;i+=2){
   const a=i*per
   if(i<e.parts-1){out.set([a,a+1,a+3,a,a+3,a+2,a+2,a+3,a+5,a+2,a+5,a+4],n);n+=12}
   else{out.set([a,a+1,a+5,a,a+5,a+4],n);n+=6}
  }
  if(!odd)mesh.half=n
 }
 mesh.all=n
 g.setIndex(new T.BufferAttribute(out.subarray(0,n),1))
}
// Tī kōuka. Each fan keeps its own stem attachment and traced light samples.
// The central spears stand up. Older blades arch and fall in uneven sectors,
// with shorter, weathered remnants among the long hanging leaves.
// Shape the nine shared fans once, before building their normals. Skip litter.
function tiFan(e,bytes){
 const look=new Uint8Array(bytes,e.look,e.n*6)
 for(let i=2;i<look.length;i+=6)if(look[i]===0)return true
 return false
}
function leanTi(e,where){
 // A little lean about the local z axis and different crown sizes per limb.
 for(let i=e.first*8;i<(e.first+e.count)*8;i+=8){
  const seed=where[i]*5.63-where[i+2]*3.9+where[i+1]*4.11
  const a=.055*Math.sin(seed),s=Math.sin(a),c=Math.cos(a)
  const x=where[i+4],y=where[i+5],z=where[i+6],w=where[i+7]
  where[i+3]*=.94+.11*Math.cos(seed*1.61)
  where[i+4]=c*x+s*y;where[i+5]=c*y-s*x
  where[i+6]=c*z+s*w;where[i+7]=c*w-s*z
 }
}
function tiKouka(e,bytes,seg,meta){
 const n=e.n,src=new Uint8Array(bytes,e.look,6*n)
 // Temporary local copy, with enough range for the longest arch. Leave the
 // packed asset unmodified, including when the renderer is restarted.
 const tmp=new ArrayBuffer(30*n),p=new Int16Array(bytes,e.pts,9*n)
 const q=new Int16Array(tmp,0,9*n),look=new Uint8Array(tmp,24*n,6*n)
 new Uint8Array(tmp,18*n,6*n).set(new Uint8Array(bytes,e.side,6*n));look.set(src)
 const unit=e.k/32767
 for(let i=0;i<n;i++){
  const j=i*9,b=i*6,dead=look[b+2]===1
  const dx=p[j+6]-p[j],dy=p[j+7]-p[j+1],dz=p[j+8]-p[j+2]
  const phi=Math.atan2(dz,dx),seed=e.first*1.71+i*13.07
  const fan=.63*Math.sin(2*phi+e.first)+.37*Math.cos(3*phi-e.first)
  const age=Math.min(1,Math.max(0,1-dy*unit*1.32))
  const reach=dead?.76+.27*fan+.20*Math.sin(seed):1+.13*fan+.09*Math.sin(seed)
  const fall=dead?0:Math.hypot(dx,dz)*age*(.24+.13*Math.cos(seed*3.7)+.12*fan)
  const breadth=reach*(dead?.78:1+.10*age)
  for(let a=0;a<3;a++){
   const base=p[j+a],along=a===1?reach:breadth
   q[j+a]=Math.round(base/1.45)
   q[j+3+a]=Math.round((base+(p[j+3+a]-base)*along+(a===1?.20*fall:0))/1.45)
   q[j+6+a]=Math.round((base+(p[j+6+a]-base)*along-(a===1?fall:0))/1.45)
  }
  look[b]=Math.round(look[b]*(dead?.80:.90+.07*fan))
 }
 return leaves({...e,pts:0,side:18*n,look:24*n,k:e.k*1.45},tmp,seg,meta,false)
}
// Everything handed in here belongs to the garden: its clock, its lamps, how big a point of the picture is at a metre, the soil's light. calm: each
// frame is added to the ones before it. below: 1 while the water's mirror is being drawn.
export async function grove({meta,bytes,sheet,lie,barks},{sky,clock,lamps,spin,pixel,low,calm,below:under,put,used,pause,groups,floor}){
 const at=(o,C,n)=>new C(bytes,o,n),num=(x,type)=>uniform(x,type),tint=c=>uniform(new T.Vector3(...c)),WARM=vec3(1,.70,.42)
 const turned=v=>{const c=cos(spin),s=sin(spin);return vec3(v.x.mul(c).sub(v.z.mul(s)),v.y,v.x.mul(s).add(v.z.mul(c)))},out=v=>{const c=cos(spin),s=sin(spin);return vec3(v.x.mul(c).add(v.z.mul(s)),v.y,v.z.mul(c).sub(v.x.mul(s)))}
 const turn=(q,v)=>v.add(cross(q.xyz,cross(q.xyz,v).add(v.mul(q.w))).mul(2))
 // Where the evening is brightest from here: low, round to the right and behind.
 const KEY=normalize(vec3(.42,.60,-.68))
 used.push(sheet,lie,...Object.values(barks).flat())
 // --- leaves ------------------------------------------------------------------------------------------------------------------------------------
 let total=0,lit=0;for(const k of meta.kinds)for(const e of k.shapes){e.first=total;total+=e.count;e.from=lit;lit+=e.count*e.parts*k.spans*2}
 const W=1024,where=new Float32Array(1024*Math.ceil(total*2/256)),light=new Uint8Array(W*Math.ceil(lit/W)*4)
 for(const k of meta.kinds)for(const e of k.shapes){
  const p=at(e.at,Uint16Array,e.count*4),q=at(e.turn,Int16Array,e.count*4)
  for(let i=0;i<e.count;i++){const o=(e.first+i)*8;for(let a=0;a<3;a++)where[o+a]=meta.lo[a]+p[i*4+a]/65535*meta.size[a];where[o+3]=p[i*4+3]/65535*8;for(let a=0;a<4;a++)where[o+4+a]=q[i*4+a]/32767}
  light.set(at(e.light,Uint8Array,e.count*e.parts*k.spans*8),e.from*4)
  if(k.name==='po')sprays(e,where,light)
  if(k.name==='tk'&&tiFan(e,bytes))leanTi(e,where)
 }
 const places=new T.DataTexture(where,256,where.length/1024,T.RGBAFormat,T.FloatType),shone=new T.DataTexture(light,W,light.length/W/4,T.RGBAFormat,T.UnsignedByteType);for(const t of[places,shone]){t.needsUpdate=true;used.push(t)}
 const pick=(t,i,w)=>textureLoad(t,ivec2(i.mod(w),i.div(w)))
 // There are only two leaf shaders, whatever the plant: what differs from one to the next is numbers that come with it. So every shape is ready as
 // soon as the first is, and a phone has two to build.
 const own_=(n,v)=>uniform(v).onObjectUpdate(({object})=>object.userData[n]),v3=()=>new T.Vector3(),v4=()=>new T.Vector4(),SUN=normalize(vec3(.514,.080,-.854))
 const turnOf=uniform(0).onFrameUpdate(({frameId})=>calm?frameId%1024:0),fine=calm?1:0
 // Broad, travelling gusts and a shorter wave along each branch. Both passes
 // read the scene clock, so the reflection, the wood and the shoots agree.
 const breeze=(p,tree)=>{
  const height=smoothstep(1.4,7.7,p.y),phase=p.x.mul(.56).add(p.z.mul(.34)).sub(p.y.mul(.29))
  const slow=sin(clock.mul(.93).sub(phase)),fast=sin(clock.mul(1.81).sub(phase.mul(1.67)).add(p.z.mul(.68)))
  const bend=slow.mul(.074).add(fast.mul(.028)).mul(height).mul(tree)
  return vec3(bend,bend.mul(-.18),bend.mul(.48))
 }
 const dress=card=>{
  const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide});m.fog=false;used.push(m)
  const W0=own_('where',v4()),W1=own_('ways',v4()),young=own_('young',v4()),grown=own_('grown',v4()),old=own_('old',v3()),gone=own_('dead',v3()),passes=own_('through',v3()),u=own_('under',v4())
  const i=int(instanceIndex).add(int(W0.y)),k=i.add(int(W0.x)).mul(2),A=pick(places,k,256).toVar(),Q=pick(places,k.add(1),256).toVar(),leaf=attribute('leaf','vec4'),t=leaf.y,look=attribute('tint','vec4'),flat=attribute('across','vec4')
  // Its light: traced at one place along it or at two, above and below.
  const two=int(W1.x),L=i.mul(int(W0.z)).add(int(leaf.x)).mul(two.add(1).mul(2)).add(int(W0.w)),shine=q=>{const v=pick(shone,L.add(q),W);return v.mul(v)},range=vec4(vec3(meta.sky*LIFT),meta.lamp*1.15),both=a=>{const v=mix(shine(a),shine(a.add(two)),t).mul(range);return v.rgb.add(WARM.mul(v.a).mul(lamps))}
  const above=vertexStage(both(int(0))).toVar(),below=vertexStage(both(two.add(1))).toVar()
  // A calm evening: each plant sways a little as one, and every leaf trembles towards its tip.
  const own=fract(leaf.x.mul(.61803).add(A.x.mul(.37)).add(look.r.mul(3.1)).add(look.g.mul(5.7))),ph=A.x.mul(.31).add(A.z.mul(.27)),gust=sin(clock.mul(.74).add(ph)).mul(.6).add(sin(clock.mul(1.63).add(ph.mul(2.7))).mul(.4)),shiver=sin(clock.mul(own.mul(1.7).add(1.9)).add(own.mul(40)))
  const n0=turn(Q,normalGeometry),s0=turn(Q,flat.xyz),rel=turn(Q,positionGeometry).mul(A.w),stir=(card?length(rel).mul(.8).min(1.6):t.mul(t)).mul(W1.z),far=length(cameraPosition.sub(modelWorldMatrix.mul(vec4(A.xyz,1)).xyz)),thin=max(far.mul(pixel).mul(.34).sub(leaf.w.mul(A.w)),0).mul(t.lessThan(.999).select(1,0))
  let P=A.xyz.add(rel).add(s0.mul(leaf.z).mul(thin)).add(vec3(gust,shiver.mul(.55),gust.mul(.6)).mul(stir)).add(n0.mul(shiver.mul(stir).mul(.7)))
  let facing=n0,side=s0
  if(card){
   const tree=own_('crown',0)
   // Tilt an entire spray about its attachment, including its stamens. A small
   // rotation changes the view of the silvery undersides without pulsing opacity.
   const wave=sin(clock.mul(2.23).sub(A.x.mul(1.51)).add(A.y.mul(.98)).sub(A.z.mul(.74)))
   const tilt=wave.mul(.063).add(gust.mul(.066)).mul(tree)
   const axis=vec3(-.38,.17,.91).mul(tilt)
   P=P.add(breeze(A.xyz,tree)).add(cross(axis,rel))
   facing=n0.add(cross(axis,n0));side=s0.add(cross(axis,s0))
  }
  m.positionNode=P
  const N=varying(facing),S=varying(side),x=varying(leaf.z),V=varying(turned(normalize(cameraPosition.sub(modelWorldMatrix.mul(vec4(P,1)).xyz)))),dead=look.a,tone=look.g.mul(2)
  // Light comes through a leaf, and most of all when the sun stands behind it.
  const pass=vertexStage(passes.mul(mix(young.w,grown.w,dead)).mul(pow(max(dot(turned(normalize(cameraPosition.sub(modelWorldMatrix.mul(vec4(A.xyz,1)).xyz))).negate(),SUN),0),7).mul(1.9).add(1)))
  // Leaves shine: the sky behind you lies along them, soft, and most where you look along the leaf.
  const v0=normalize(cameraPosition.sub(modelWorldMatrix.mul(vec4(A.xyz.add(rel),1)).xyz)),nw=out(facing),back=reflect(v0.negate(),nw.mul(sign(dot(nw,v0)))),gleam=vertexStage(min(sky.air(normalize(vec3(back.x,abs(back.y).add(.03),back.z)),4),vec3(1.25)).mul(back.y.lessThan(0).select(float(.35),float(1))).mul(mix(float(1),float(.25),dead)))
  // Grasses and the like are lit as a clump, from the sky and from the ground, and each leaf of them takes its share by the way it faces.
  const share=n=>mix(below,above,n.y.mul(.5).add(.5)),clump=W1.y
  if(card){
   const p=uv(),tex=texture(sheet,p).bias(num(fine*-.5)).toVar(),r=texture(lie,p)
   // Fine things are partly see-through, as they are to a camera. Where a point is drawn several times over, how much of it they cover is shared out
   // among those. Where it is drawn once and frames are added together instead (steady.js), a point is either there or not, by a grain that is
   // different every frame, and the frames add up to the same soft edge. Each leaf has a grain of its own, so what one leaves open the next one behind
   // it closes: with one grain for all, every layer opened at the same point and the sky shone through the crown. The water's mirror gets no grain.
   const cover=tex.a.sub(.5).mul(clamp(float(1).div(max(fwidth(tex.a),.01)),1.12,6)).add(.53).clamp(0,1).toVar(),grain=fract(fract(dot(whole(screenCoordinate.xy),vec2(.06711056,.00583715))).mul(52.9829189).add(turnOf.mul(.61803399)).add(varying(own))),firm=cover.mul(1.25).min(1)
   m.opacityNode=firm.add(grain.sub(.5).mul(.25).mul(firm.oneMinus().mul(4).min(1)).mul(under.oneMinus())).clamp(0,1);m.alphaToCoverage=true
   m.maskNode=Fn((none,{renderer})=>renderer.currentSamples>0?bool(true):cover.greaterThan(mix(grain.mul(.97).add(.015),float(.5),under)))()
   const lx=r.r.mul(2).sub(1),ly=r.g.mul(2).sub(1),D=cross(N,S),n=normalize(N.mul(sqrt(max(float(1).sub(lx.mul(lx)).sub(ly.mul(ly)),.05))).add(S.mul(lx)).add(D.mul(ly))),f0=dot(N,V),up=f0.greaterThan(0),face=up.select(float(1),float(-1)),red=smoothstep(.02,.10,tex.r.sub(tex.g.mul(1.6)))
   const near=mix(up.select(above,below),share(n.mul(face)),clump),through=mix(up.select(below,above),share(n.mul(face).negate()),clump)
   // A brush of stamens passes light from one to the next, so it glows deeper than any one of them.
   const body=vertexStage(mix(mix(grown.xyz,young.xyz,look.r),old,look.b).mul(tone)),base=tex.rgb.mul(mix(body,vec3(1.69,1.04,1.29).mul(varying(tone)),red)),shown=mix(base,u.xyz.mul(varying(tone)).mul(r.b.mul(.6).add(.5)),up.select(float(0),u.w.mul(float(1).sub(red))))
   const turnd=dot(n.sub(N),KEY).mul(face).mul(.62).add(1).max(.35),f=dot(n,V).abs(),seen=clamp(dot(near,vec3(.3,.5,.2)).mul(4.2),0,1)
   m.colorNode=vec4(clamp(shown.mul(near.mul(turnd)).add(base.mul(pass).mul(through)).add(gleam.mul(pow(float(1).sub(f).max(0),4).mul(.30).add(1)).mul(W1.w).mul(float(1).sub(red)).mul(seen)),vec3(0),vec3(6)),1)
  }else{
   // Colours: young or grown, dry at the end, dead at the bottom of the head.
   const dry=clamp(look.b.add(smoothstep(.72,1,t).mul(look.b.mul(.9).add(own.mul(.42)))),0,1),live=mix(grown.xyz,young.xyz,look.r),body=vertexStage(mix(live,mix(old,gone,dead),dry).mul(tone).mul(smoothstep(0,.20,t).mul(.45).add(.55)))
   const fold=clamp(x.mul(2.4),-1,1).mul(varying(flat.w).mul(2.3)),n=normalize(N.sub(S.mul(fold))),f=dot(n,V),up=f.greaterThan(0),face=up.select(float(1),float(-1)),near=mix(up.select(above,below),share(n.mul(face)),clump),through=mix(up.select(below,above),share(n.mul(face).negate()),clump)
   // The two halves of a folded leaf lie differently to the light.
   const half=dot(S,KEY).mul(fold).mul(up.select(float(-.55),float(.55))).add(1).max(.35)
   // Ribs along the leaf, too fine to see from the water and there when you look closely.
   const rib=texture(sky.noise,vec2(x.mul(.19).add(varying(own)),varying(t).mul(.42).add(varying(own).mul(7)))).g.sub(.5).mul(.55).add(1),seen=clamp(dot(near,vec3(.3,.5,.2)).mul(4.2),0,1).mul(varying(smoothstep(0,.35,t)).mul(.8).add(.2)),edge=pow(float(1).sub(abs(f)).max(0),4)
   m.colorNode=clamp(body.mul(rib).mul(near.mul(half).add(through.mul(pass))).add(gleam.mul(edge.mul(.42).add(W1.w)).mul(seen)),vec3(0),vec3(6))
  }
  return m
 }
 const plain=dress(0),cut=dress(1)
 for(const k of meta.kinds){
  const c=k.palette,seg=low&&!k.card?Math.max(3,k.seg-2):k.seg,[tr,tg,tb,tl,td]=c.through
  const same={kind:k.name,crown:k.name==='po'?1:0,ways:new T.Vector4(k.spans-1,k.up?1:0,k.stir??(k.card?.012:.016),k.gloss??(k.card?.04:.045)),young:new T.Vector4(...c.young,tl),grown:new T.Vector4(...c.grown,td),old:new T.Vector3(...c.old),dead:new T.Vector3(...c.dead),through:new T.Vector3(tr,tg,tb),under:new T.Vector4(...c.under??[0,0,0,0])}
  for(const e of k.shapes){
   await pause()
   const mesh=k.name==='tk'&&tiFan(e,bytes)?tiKouka(e,bytes,seg,meta):leaves(e,bytes,seg,meta,k.card)
   if(same.crown){seatFlowers(mesh.g,e,seg);flatFlowers(mesh,e,seg)}
   const {g,half,all}=mesh
   // What stands on the left of the house and what stands on the right are drawn apart, so whatever is out of sight costs nothing.
   for(const[from,count]of[[0,e.left],[e.left,e.count-e.left]]){
    if(!count)continue
    const geo=from?g.clone():g;if(from){geo.index=g.index;for(const a in g.attributes)geo.setAttribute(a,g.attributes[a])}
    const o=new T.Mesh(geo,k.card?cut:plain),box=new T.Box3();for(let q=from;q<from+count;q++){const z=(e.first+q)*8,r=e.k*where[z+3]*1.8+(same.crown?.16:0);box.expandByPoint(new T.Vector3(where[z]-r,where[z+1]-r,where[z+2]-r));box.expandByPoint(new T.Vector3(where[z]+r,where[z+1]+r,where[z+2]+r))}
    o.count=count;geo.boundingSphere=box.getBoundingSphere(new T.Sphere());Object.assign(o.userData,same,{where:new T.Vector4(e.first,from,e.parts,e.from)});put(o);used.push(geo)
    // The mirror in the water ripples: half the leaves do for it, and what is low behind the wall never shows in it.
    let on=false;groups.push(k.low?mirror=>{if(on||=o.visible)o.visible=!mirror}:mirror=>geo.setDrawRange(0,mirror?half:all))
   }
  }
 }
 // --- bark ---------------------------------------------------------------------------------------------------------------------------------------
 // One shader for all of it as well: which bark it is comes with the trunk.
 const m=new T.MeshBasicNodeMaterial();m.fog=false;used.push(m)
 m.positionNode=positionGeometry.add(breeze(positionGeometry,own_('crown',0)))
 const skin=(n,at,b)=>texture(barks.tk[n],at).onObjectUpdate(({object})=>object.userData.bark[n]).bias(num(b)),O=own_('lay',v4()),tone_=own_('tone',v4())
 const map=uv().mul(O.zw).add(O.xy),r=skin(1,map,fine*-.4),N=normalize(varying(normalGeometry)),along=normalize(varying(attribute('up','vec4').xyz)),round=cross(along,N),slope=r.rg.mul(2).sub(1).mul(tone_.w)
 const n=normalize(N.add(round.mul(slope.x)).add(along.mul(slope.y))),day_=varying(attribute('sky','vec4').rgb),d=varying(attribute('dir','vec4').xyz).mul(3),l=varying(attribute('lamp','vec4')),deep=r.b.mul(.62).add(.55)
 // The low lamps rake up the bark: their light is worked out here against every ridge of it.
 const day=day_.mul(day_).mul(meta.sky*1.18).mul(max(dot(d,n.sub(N)).add(1),.12)),lampd=WARM.mul(l.w.mul(l.w).mul(meta.lamp*1.2)).mul(max(dot(n,normalize(l.xyz.add(vec3(0,1e-4,0)))),0)).mul(lamps)
 m.colorNode=clamp(skin(0,map,fine*-.4).rgb.mul(tone_.xyz).mul(day.add(lampd)).mul(deep),vec3(0),vec3(6))
 for(const e of meta.wood){
  await pause()
  const g=new T.BufferGeometry(),p=at(e.pos,Int16Array,e.n*4),q=new Float32Array(e.n*3);for(let i=0;i<e.n;i++)for(let a=0;a<3;a++)q[i*3+a]=p[i*4+a]/500
  if(e.name==='pt')for(let i=0;i<e.n;i++)habit(q,i*3)
  g.setAttribute('position',new T.BufferAttribute(q,3));for(const[n,C]of[['nor',Int8Array],['up',Int8Array],['sky',Uint8Array],['dir',Int8Array],['lamp',Int8Array]])g.setAttribute(n==='nor'?'normal':n,new T.BufferAttribute(at(e[n],C,e.n*4),4,true));g.setAttribute('uv',new T.BufferAttribute(at(e.uv,Uint16Array,e.n*2),2,true));g.setIndex(new T.BufferAttribute(e.wide?at(e.idx,Uint32Array,e.t):Uint32Array.from(at(e.idx,Uint16Array,e.t)),1))
  const o=new T.Mesh(g,m);Object.assign(o.userData,{kind:'stem_'+e.name,crown:e.name==='pt'?1:0,bark:barks[e.name==='pf'?'pt':e.name],lay:new T.Vector4(...e.uv0,...e.uv1),tone:new T.Vector4(...e.name==='pt'?[1.27,1.19,1.13]:e.name==='pf'?[.34,.27,.21]:[1,1,1],{ns:.5,nk:.9}[e.name]??1.15)});g.computeBoundingSphere();if(e.name==='pt')g.boundingSphere.radius+=.14;put(o);used.push(g)
 }
 // --- the soil under it all ------------------------------------------------------------------------------------------------------------------------
 {const f=meta.floor,t=new T.DataTexture(at(f.at,Uint8Array,f.w*f.h*4).slice(),f.w,f.h,T.RGBAFormat,T.UnsignedByteType);t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;floor.map.value=t;floor.area.value.set(f.x[0],f.y[0],1/(f.x[1]-f.x[0]),1/(f.y[1]-f.y[0]));floor.range.value.set(meta.sky,meta.sky,meta.sky,meta.lamp);floor.on.value=1;used.push(t)}
}
