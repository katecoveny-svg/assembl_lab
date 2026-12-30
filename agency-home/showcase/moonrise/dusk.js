// The sky over the house. It is a photograph of a real evening (Poly Haven, CC0: see LICENSES.txt), taken in high dynamic range, laid out for this page by
// tools/house-on-the-water/sky. The part you look at is kept at about fifty points to a degree, which is what a sharp screen can show; the rest is
// kept small. The broad light is a picture of its own in 16 bits, so it never shows a step, and the others only say how much brighter or darker, and
// what colour, everything finer is. High cloud is carried along a little faster than low cloud, slowly out and slowly back, and never bent out of shape.
// It is behind everything and mirrored in everything. In front of it stands the land you would really see from here: Rangitoto and the
// shores of the gulf, as high as they are, from open height data (LINZ).
import * as T from 'three/webgpu'
import {Fn,If,log2,vec2,vec3,vec4,float,uniform,texture,mix,smoothstep,exp,max,min,atan,asin,clamp,fwidth,normalize,exp2} from 'three/tsl'
// How much of the sky each picture holds: from left to right and from the bottom to the top, in degrees from the middle of the first view.
const WIDE={file:'wide',shore:'shore',points:50,a:[-55,62],e:[-1,33.5],fine:3.14},TALL={file:'tall',shore:'shore-tall',points:22,a:[-22,46],e:[-1,33.5],fine:2.65},SHORE={a:[-60,67],e:[-.12,3.42]},BW=256,BH=64,REACH=2.9,EASE=.55
export async function firmament(base,issue='',low=false){
 const part=low?TALL:WIDE,file=n=>fetch(base+n+issue).then(r=>r.ok?r.arrayBuffer():Promise.reject(r.status)),picture=n=>new T.TextureLoader().loadAsync(base+n+'.webp'+issue)
 const [near,round,shore,land,light]=await Promise.all([picture(part.file),picture('round'),picture(part.shore),file('land.bin'),file('glow.bin')])
 return {part,near,round,shore,land:new Uint16Array(land),light:new Uint16Array(light)}
}
export function dusk({part,near,round,shore,land,light},noise,clock){
 const face=uniform(0),wind=uniform(new T.Vector3())
 for(const t of[near,round,shore]){t.colorSpace=T.NoColorSpace;t.wrapS=t===round?T.RepeatWrapping:T.ClampToEdgeWrapping;t.wrapT=T.ClampToEdgeWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=1;t.flipY=false;t.needsUpdate=true}
 const lum=new Uint16Array(BW*BH*4);for(let i=0;i<BW*BH;i++){for(let k=0;k<3;k++)lum[i*4+k]=T.DataUtils.toHalfFloat((light[i*3+k]/65535)**2*32);lum[i*4+3]=15360}
 const body=new T.DataTexture(lum,BW,BH,T.RGBAFormat,T.HalfFloatType);body.wrapS=T.RepeatWrapping;body.magFilter=body.minFilter=T.LinearFilter;body.needsUpdate=true
 const n=land.length/4,v=new Uint16Array(n*4);for(let i=0;i<n;i++)for(let k=0;k<3;k++)v[i*4+k]=T.DataUtils.toHalfFloat(land[i*4+k]/65535*8-1)
 const line=new T.DataTexture(v,n,1,T.RGBAFormat,T.HalfFloatType);line.wrapS=T.RepeatWrapping;line.magFilter=line.minFilter=T.LinearFilter;line.needsUpdate=true
 const turn=d=>{const a=atan(d.x,d.z.negate()).sub(face).add(Math.PI*3);return a.sub(a.div(Math.PI*2).floor().mul(Math.PI*2)).sub(Math.PI)}
 const lift=d=>asin(clamp(d.y,-1,1)).mul(180/Math.PI)
 // Where a direction is in the two pictures of the whole sky, and in the large one of the part you look at.
 const all=(phi,el)=>{const e=max(el,.12);return vec2(phi.div(Math.PI*2).add(.5),float(1).sub(e.lessThan(45).select(e.div(45).mul(.8),e.sub(45).div(45).mul(.2).add(.8))))}
 const [a0,a1]=part.a,[e0,e1]=part.e,inside=(phi,el)=>vec2(phi.mul(180/Math.PI).sub(a0).div(a1-a0),float(e1).sub(el).div(e1-e0))
 const within=at=>smoothstep(0,.022,min(at.x,at.x.oneMinus())).mul(smoothstep(0,.035,at.y))
 // Where the cloud now in direction d stood when the picture was taken: on a flat sheet overhead, a little way upwind.
 const upwind=d=>normalize(d.add(wind.mul(max(d.y,0)))),open=(at,r)=>{const x=r.mul(2).sub(1);return texture(body,at).level(0).rgb.mul(exp2(x.mul(x.mul(x).mul(1-EASE).add(EASE)).mul(REACH)))}
 // lod: how soft, in halvings of what a sharp screen shows
 const tap=(d,lod)=>{const from=upwind(d).toVar(),phi=turn(from).toVar(),el=lift(from).toVar(),at=all(phi,el).toVar(),q=inside(phi,el).toVar();return open(at,mix(texture(round,at).level(max(lod.sub(part.fine),0)).rgb,texture(near,q).level(lod).rgb,within(q)))}
 const air=(d,lod=0)=>Fn(()=>{const from=upwind(d).toVar(),at=all(turn(from),lift(from)).toVar();return open(at,texture(round,at).level(float(lod)).rgb)})()
 // The land across the water: every hill at its real height, with the trees on it, the nearest darkest and evening haze lying in front of the rest
 // (tools/house-on-the-water/sky/shore.py). Off to the sides, where nobody looks for long, two plain lines of it are enough.
 const [z0,z1]=SHORE.a,[y0,y1]=SHORE.e,coast=phi=>({x:phi.mul(180/Math.PI).sub(z0).div(z1-z0).toVar(),h:texture(line,vec2(phi.div(Math.PI*2).add(.5),.5)).level(0).rgb.toVar(),haze:(at=>open(at,texture(round,at).level(3).rgb))(all(phi,float(1.6))).toVar()})
 const shoreline=(c,phi,el,soft,lod,{x,h,haze}=coast(phi))=>{
  const at=vec2(x,float(y1).sub(el).div(y1-y0)),q=texture(shore,at).level(lod).toVar(),here=smoothstep(0,.008,min(x,x.oneMinus())),low=exp(max(el,0).mul(-3.2))
  const far=q.g.mul(.86).add(low.mul(.20)).min(.94),land=mix(vec3(.040,.047,.052).mul(q.r.mul(1.35).add(.25)),haze.mul(.60),far).add(vec3(1.5,.92,.46).mul(q.b)),near_=q.a.mul(here).mul(smoothstep(y1,y1-.1,el))
  const out=c.toVar(),put=(top,tone,mist)=>{out.assign(mix(out,mix(tone,haze.mul(.60),low.mul(.2).add(mist)),smoothstep(top.add(soft),top.sub(soft),el).mul(here.oneMinus())))}
  put(h.b,vec3(.128,.120,.160),.5);put(max(h.g,h.r),vec3(.050,.055,.075),.30);return mix(out,land,near_)
 }
 // Only the lowest few degrees have land in them. The rest of the sky is spared the work.
 const LOW=y1+.15
 // Looked at straight on. finer: how much finer than the frame it is drawn in the picture is that is put together from many of them (steady.js).
 const whole=(way,finer=1)=>Fn(()=>{
  const d=way.toVar(),from=upwind(d).toVar(),phi=turn(from).toVar(),el=lift(from).toVar(),at=all(phi,el).toVar(),q=inside(phi,el).toVar(),fine=mix(texture(round,at).level(0).rgb,texture(near,q).rgb,within(q)),e=lift(d).toVar(),point=fwidth(e).toVar(),c=open(at,fine).toVar()
  If(e.lessThan(LOW),()=>{c.assign(shoreline(c,turn(d),e,max(point,.012),max(log2(point.mul(part.points*finer)),0)))})
  return c
 })()
 const seen=(way,lod=1)=>Fn(()=>{const d=way.toVar(),el=lift(d).toVar(),c=tap(d,float(lod)).toVar();If(el.lessThan(LOW),()=>{c.assign(shoreline(c,turn(d),el,float(.05),float(lod)))});return c})()
 // The same in two directions close together, half of each.
 const both=(a,b,lod)=>Fn(()=>{
  const p=a.toVar(),q=b.toVar(),e=lift(p).toVar(),f=lift(q).toVar(),c=tap(p,lod).toVar(),g=tap(q,lod).toVar()
  If(min(e,f).lessThan(LOW),()=>{const land=coast(turn(p));c.assign(shoreline(c,null,e,float(.05),lod,land));g.assign(shoreline(g,null,f,float(.05),lod,land))})
  return c.add(g).mul(.5)
 })()
 return {face,air,whole,seen,both,line,picture:near,
  // Out to the right and back over a quarter of an hour, at about the speed cloud really has.
  blow(seconds){const far=.16*Math.sin(seconds*Math.PI/450),s=Math.sin(face.value),c=Math.cos(face.value);wind.value.set((c*.94+s*.34)*far,0,(s*.94-c*.34)*far)},
  // The same sky as a small picture of everything around, for paint and chrome: water below, land at its edge.
  around(){
   const w=512,h=256,cw=1024,ch=256,c=document.createElement('canvas');c.width=cw;c.height=ch;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(round.image,0,0,cw,ch);const px=x.getImageData(0,0,cw,ch).data,half=T.DataUtils.toHalfFloat,o=new Uint16Array(w*h*4)
   const told=v=>{const y=v*2-1;return 2**(y*(EASE+(1-EASE)*y*y)*REACH)},at=(phi,el)=>{const s=(((phi/(2*Math.PI)+.5)%1)+1)%1,e=Math.max(el,.3),t=e<45?e/45*.8:.8+(e-45)/45*.2,i=Math.min(cw-1,s*cw|0),j=Math.min(ch-1,Math.max(0,(1-t)*ch|0)),k=(j*cw+i)*4,bk=(Math.min(BH-1,Math.max(0,(1-t)*BH|0))*BW+Math.min(BW-1,s*BW|0))*3;return [0,1,2].map(q=>(light[bk+q]/65535)**2*32*told(px[k+q]/255))}
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const a=((i+.5)/w-.5)*Math.PI*2,b=((j+.5)/h-.5)*Math.PI,X=Math.cos(a)*Math.cos(b),Y=Math.sin(b),Z=Math.sin(a)*Math.cos(b),phi=Math.atan2(X,-Z)-face.value,el=Math.asin(Y)*180/Math.PI,k=(j*w+i)*4,q=at(phi,Math.abs(el))
    const n_=land.length/4,m=((Math.floor((phi/(2*Math.PI)+.5)*n_)%n_)+n_)%n_,top=land[m*4+1]/65535*8-1,hill=el>0&&el<top
    const f=el<0?.05+.95*(1-Math.min(1,-Y))**4:1;for(let r=0;r<3;r++)o[k+r]=half(hill?[.06,.064,.09][r]:el<0?q[r]*f*.85+[.004,.010,.014][r]:q[r]);o[k+3]=half(1)
   }
   const map=new T.DataTexture(o,w,h,T.RGBAFormat,T.HalfFloatType);map.mapping=T.EquirectangularReflectionMapping;map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;return map
  }}
}
