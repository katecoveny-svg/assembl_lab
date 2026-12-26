// The sky over the house, made in code. Sunlight is scattered through real air, and three sheets of cloud stand in it at their real
// heights, each lit by what is left of the sun after its long way in (tools/house-on-the-water/sky). That takes minutes to work out, so
// it is kept as a picture; the clouds in it are carried along here, near ones faster than far ones, over a glow that stays where it is.
// It is behind everything and mirrored in everything. In front of it stands the land you would really see from here: Rangitoto and the
// shores of the gulf, as high as they are, from open height data (LINZ).
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,vec4,float,uniform,texture,mix,smoothstep,exp,max,min,pow,log,sqrt,atan,asin,clamp,fwidth,normalize,sin,exp2,length} from 'three/tsl'
const K=2,SK=Math.sinh(K),FRAY=.04,WISP=1.7,CRISP=1.18
export async function firmament(base,low,issue=''){
 const file=n=>fetch(base+n+issue).then(r=>r.ok?r.arrayBuffer():Promise.reject(r.status)),[picture,land,light]=await Promise.all([new T.TextureLoader().loadAsync(base+'dusk.webp'+issue),file('land.bin'),file('dusk.bin')])
 return {picture,land:new Uint16Array(land),light:new Uint16Array(light)}
}
export function dusk({picture,land,light},noise,clock){
 const face=uniform(0),wind=uniform(new T.Vector3())
 picture.colorSpace=T.NoColorSpace;picture.wrapS=T.RepeatWrapping;picture.wrapT=T.ClampToEdgeWrapping;picture.generateMipmaps=true;picture.minFilter=T.LinearMipmapLinearFilter;picture.magFilter=T.LinearFilter;picture.anisotropy=1;picture.flipY=false;picture.needsUpdate=true
 // The light itself is a small picture in 16 bits; the large one only says how much brighter or darker the cloud is than that.
 const BW=256,BH=64,lum=new Uint16Array(BW*BH*4);for(let i=0;i<BW*BH;i++){for(let k=0;k<3;k++)lum[i*4+k]=T.DataUtils.toHalfFloat((light[i*3+k]/65535)**2*32);lum[i*4+3]=15360}
 const body=new T.DataTexture(lum,BW,BH,T.RGBAFormat,T.HalfFloatType);body.wrapS=T.RepeatWrapping;body.magFilter=body.minFilter=T.LinearFilter;body.needsUpdate=true
 const n=land.length/4,v=new Uint16Array(n*4);for(let i=0;i<n;i++)for(let k=0;k<3;k++)v[i*4+k]=T.DataUtils.toHalfFloat(land[i*4+k]/65535*8-1)
 const line=new T.DataTexture(v,n,1,T.RGBAFormat,T.HalfFloatType);line.wrapS=T.RepeatWrapping;line.magFilter=line.minFilter=T.LinearFilter;line.needsUpdate=true
 const turn=d=>{const a=atan(d.x,d.z.negate()).sub(face).add(Math.PI*3);return a.sub(a.div(Math.PI*2).floor().mul(Math.PI*2)).sub(Math.PI)}
 const lift=d=>asin(clamp(d.y,-1,1)).mul(180/Math.PI)
 const abs1=x=>x.abs(),sign1=x=>x.lessThan(0).select(float(-1),float(1))
 const spot=(phi,el)=>{const x=phi.mul(SK/Math.PI),s=log(abs1(x).add(sqrt(x.mul(x).add(1)))).div(K).mul(sign1(x)),e=max(el,.12),t=e.lessThan(45).select(e.div(45).mul(.8),e.sub(45).div(45).mul(.2).add(.8));return vec2(s.mul(.5).add(.5),float(1).sub(t))}
 // Where the cloud now in direction d stood when the picture was made: on a flat sheet overhead, a little way upwind.
 const upwind=d=>normalize(d.add(wind.mul(max(d.y,0))))
 const tap=(phi,el,lod,from)=>{const at=spot(phi,el).toVar(),to=from?spot(turn(from),lift(from)).toVar():at;return texture(body,at).level(0).rgb.mul(exp2(texture(picture,to).level(lod).rgb.sub(.5).mul(4)))}
 const air=(d,lod=0)=>Fn(()=>tap(turn(d),lift(d),float(lod),upwind(d).toVar()))()
 // Three lines of land, the nearest darkest, with evening haze lying along the water in front of each.
 const shoreline=(c,phi,el,soft)=>{
  const h=texture(line,vec2(phi.div(Math.PI*2).add(.5),.5)).level(0).rgb,haze=tap(phi,float(1.6),float(4)),far=exp(max(el,0).mul(-2.6)),grit=texture(noise,vec2(phi.mul(9),.37)).level(0).g.sub(.5).mul(.05)
  const out=c.toVar(),put=(top,tone,mist)=>{out.assign(mix(out,mix(tone,haze.mul(.55),far.mul(mist)),smoothstep(top.add(soft),top.sub(soft),el)))}
  put(h.b,vec3(.128,.120,.160),.42);put(h.g.add(grit.mul(.7)),vec3(.060,.064,.092),.34);put(h.r.add(grit),vec3(.036,.042,.056),.16)
  return out
 }
 // Looked at straight on, the cloud is finer than its picture: wisps and frayed edges, carried along with it, as small as the screen can show.
 // Low down, where a cloud is seen from the side, they would only be scratches.
 const whole=Fn(([d])=>{
  const phi=turn(d),el=lift(d),from=upwind(d).toVar(),q=from.xz.div(max(from.y,.05)).mul(1.3).toVar(),l=max(length(fwidth(q)).mul(512),1).log2().toVar()
  const wisp=texture(noise,q).level(l).rgb.sub(texture(noise,q).level(max(l,float(4.6))).rgb).mul(smoothstep(3,17,el)).toVar(),to=normalize(from.add(vec3(wisp.r,wisp.g,wisp.b).mul(FRAY))).toVar()
  const c=texture(picture,spot(turn(to),lift(to))).rgb.sub(.5).mul(4).toVar(),there=smoothstep(.02,.5,abs1(c.r.add(c.g).mul(.5)))
  const lit=texture(body,spot(phi,el)).level(0).rgb.mul(exp2(c.mul(CRISP).add(wisp.g.mul(WISP).mul(there.mul(.8).add(.2)))))
  return shoreline(lit,phi,el,max(fwidth(el),.012))
 })
 const seen=(d,lod=1)=>Fn(()=>{const phi=turn(d),el=lift(d);return shoreline(tap(phi,el,float(lod),upwind(d).toVar()),phi,el,float(.05))})()
 return {face,air,whole,seen,line,picture,
  // Out of the right and the distance, slowly: the wind drops, turns and comes back over ten minutes, so the cloud is never drawn thin.
  blow(seconds){const far=.55*Math.sin(seconds*Math.PI/300),s=Math.sin(face.value),c=Math.cos(face.value);wind.value.set((c*.86+s*.5)*far,0,(s*.86-c*.5)*far)},
  // The same sky as a small picture of everything around, for paint and chrome: water below, land at its edge.
  around(){
   const w=512,h=256,cw=1024,ch=256,c=document.createElement('canvas');c.width=cw;c.height=ch;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(picture.image,0,0,cw,ch);const px=x.getImageData(0,0,cw,ch).data,half=T.DataUtils.toHalfFloat,o=new Uint16Array(w*h*4)
   const at=(phi,el)=>{phi=((phi+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;const s=Math.asinh(phi*SK/Math.PI)/K,e=Math.max(el,.3),t=e<45?e/45*.8:.8+(e-45)/45*.2,i=Math.min(cw-1,Math.max(0,(s*.5+.5)*cw|0)),j=Math.min(ch-1,Math.max(0,(1-t)*ch|0)),k=(j*cw+i)*4;const bi=Math.min(BW-1,(s*.5+.5)*BW|0),bj=Math.min(BH-1,Math.max(0,(1-t)*BH|0)),bk=(bj*BW+Math.max(0,bi))*3;return [0,1,2].map(q=>(light[bk+q]/65535)**2*32*2**((px[k+q]/255-.5)*4))}
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const a=((i+.5)/w-.5)*Math.PI*2,b=((j+.5)/h-.5)*Math.PI,X=Math.cos(a)*Math.cos(b),Y=Math.sin(b),Z=Math.sin(a)*Math.cos(b),phi=Math.atan2(X,-Z)-face.value,el=Math.asin(Y)*180/Math.PI,k=(j*w+i)*4,q=at(phi,Math.abs(el))
    const n_=land.length/4,m=((Math.floor((phi/(2*Math.PI)+.5)*n_)%n_)+n_)%n_,top=land[m*4+1]/65535*8-1,hill=el>0&&el<top
    const f=el<0?.05+.95*(1-Math.min(1,-Y))**4:1;for(let r=0;r<3;r++)o[k+r]=half(hill?[.06,.064,.09][r]:el<0?q[r]*f*.85+[.004,.010,.014][r]:q[r]);o[k+3]=half(1)
   }
   const map=new T.DataTexture(o,w,h,T.RGBAFormat,T.HalfFloatType);map.mapping=T.EquirectangularReflectionMapping;map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;return map
  }}
}
