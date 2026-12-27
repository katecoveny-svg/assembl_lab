// The sky over the city and the light that comes out of it. Three photographs of real skies (Poly Haven, CC0), each laid out with its own sun in
// the middle, so as the sun goes round the sky goes round with it. Light and cloud are kept apart, so nothing bands. (As on the beach in Waitematā tides.)
import * as T from 'three/webgpu'
import {Fn,uniformTexture,vec2,vec3,float,uniform,uniformArray,texture,mix,exp2,max,pow,log,sqrt,atan,asin,clamp,dot,fract} from 'three/tsl'
const K=.9,SK=Math.sinh(K),BW=128,BH=32,half=T.DataUtils.toHalfFloat,RAD=Math.PI/180

export async function sky(base,name,small,issue=''){
 const [picture,light]=await Promise.all([new T.TextureLoader().loadAsync(base+name+(small?'-s':'')+'.webp'+issue),fetch(base+name+'.bin'+issue).then(r=>r.ok?r.arrayBuffer():Promise.reject(new Error(name+' '+r.status)))])
 picture.colorSpace=T.NoColorSpace;picture.wrapS=T.RepeatWrapping;picture.generateMipmaps=true;picture.minFilter=T.LinearMipmapLinearFilter;picture.flipY=false;picture.needsUpdate=true
 const q=new Uint16Array(light),lum=new Float32Array(BW*BH*3),h=new Uint16Array(BW*BH*4)
 for(let i=0;i<BW*BH;i++){for(let k=0;k<3;k++)h[i*4+k]=half(lum[i*3+k]=(q[i*3+k]/65535)**2*8);h[i*4+3]=15360}
 const body=new T.DataTexture(h,BW,BH,T.RGBAFormat,T.HalfFloatType);body.wrapS=T.RepeatWrapping;body.magFilter=body.minFilter=T.LinearFilter;body.needsUpdate=true
 return {name,picture,body,lum,dispose(){picture.dispose();body.dispose()}}
}

// How much light falls on a surface facing each way, as nine numbers a colour: enough for anything that is not a mirror.
const shape=(x,y,z)=>[.282095,.488603*y,.488603*z,.488603*x,1.092548*x*y,1.092548*y*z,.315392*(3*z*z-1),1.092548*x*z,.546274*(x*x-y*y)],KEEP=[Math.PI,2.094395,2.094395,2.094395,.785398,.785398,.785398,.785398,.785398]
function gather(lum,yaw){
 const c=Array.from({length:9},()=>[0,0,0])
 for(let j=0;j<BH;j++){
  const v=1-(j+.5)/BH,e=(v<.8?v/.8*45:45+(v-.8)/.2*45)*RAD,de=(v<.8?45/.8:45/.2)/BH*RAD
  for(let i=0;i<BW;i++){const s=(i+.5)/BW*2-1,phi=Math.PI*Math.sinh(K*s)/SK+yaw,dp=Math.PI*K*Math.cosh(K*s)/SK*2/BW,w=Math.cos(e)*de*dp,b=shape(Math.sin(phi)*Math.cos(e),Math.sin(e),-Math.cos(phi)*Math.cos(e)),o=(j*BW+i)*3
   for(let n=0;n<9;n++)for(let k=0;k<3;k++)c[n][k]+=lum[o+k]*b[n]*w*KEEP[n]/Math.PI}
 }
 return c
}

export function heaven(first){
 // two slots that can hold the same sky are only kept apart if three is told not to merge them
 const pa=uniformTexture(first.picture),ba=uniformTexture(first.body),pb=uniformTexture(first.picture),bb=uniformTexture(first.body),k=uniform(0),gain=uniform(new T.Color(1,1,1)),yaw=uniform(0),coef=uniformArray(Array.from({length:9},()=>new T.Vector3()),'vec3')
 const sun=uniform(new T.Vector3(0,1,0)),sunlight=uniform(new T.Color(1,1,1)),glow=uniform(new T.Color(0,0,0)),clear=uniform(1/30000),bounce=uniform(new T.Color(.3,.27,.2)),flat=uniform(new T.Color(1,1,1))
 const turn=d=>atan(d.x,d.z.negate()),lift=d=>asin(clamp(d.y,-1,1)).mul(180/Math.PI)
 const spot=(phi,el)=>{const p=fract(phi.sub(yaw).div(2*Math.PI).add(.5)).sub(.5).mul(2*Math.PI),x=p.mul(SK/Math.PI),s=log(x.abs().add(sqrt(x.mul(x).add(1)))).div(K).mul(x.lessThan(0).select(float(-1),float(1))),e=max(el,.12),t=e.lessThan(45).select(e.div(45).mul(.8),e.sub(45).div(45).mul(.2).add(.8));return vec2(s.mul(.5).add(.5),float(1).sub(t))}
 const one=(p,b,at,lod)=>b.sample(at).level(0).rgb.mul(exp2(p.sample(at).level(lod).rgb.sub(.5).mul(4)))
 // Light round the sun itself, wherever it really is.
 const halo=d=>{const c=max(dot(d,sun),0);return glow.mul(pow(c,8).mul(.10).add(pow(c,90).mul(.5)).add(pow(c,1400).mul(2.2)))}
 const look=(d,lod=0)=>Fn(()=>{const at=spot(turn(d),lift(d)).toVar();return mix(one(pa,ba,at,float(lod)),one(pb,bb,at,float(lod)),k).mul(gain).add(halo(d))})()
 const air=d=>Fn(()=>{const at=spot(turn(d),lift(d)).toVar();return mix(ba.sample(at).level(0).rgb,bb.sample(at).level(0).rgb,k).mul(gain)})()
 const all=n=>{const x=n.x,y=n.y,z=n.z,c=i=>coef.element(i);return max(c(0).mul(.282095).add(c(1).mul(y.mul(.488603))).add(c(2).mul(z.mul(.488603))).add(c(3).mul(x.mul(.488603))).add(c(4).mul(x.mul(y).mul(1.092548))).add(c(5).mul(y.mul(z).mul(1.092548))).add(c(6).mul(z.mul(z).mul(3).sub(1).mul(.315392))).add(c(7).mul(x.mul(z).mul(1.092548))).add(c(8).mul(x.mul(x).sub(y.mul(y)).mul(.546274))),vec3(0))}
 const mixed=Array.from({length:9},()=>[0,0,0])
 return {sun,sunlight,glow,clear,bounce,gain,flat,look,air,all,turn,lift,
  // Between two skies, t of the way, with the sun at a bearing. up: how bright the whole sky is on the flat; tint: what the pictures are multiplied by.
  between(a,b,t,up,tint,calm,bearing){
   pa.value=a.picture;ba.value=a.body;pb.value=b.picture;bb.value=b.body;k.value=t;gain.value.copy(tint);yaw.value=bearing
   const A=gather(a.lum,bearing),B=gather(b.lum,bearing);for(let n=0;n<9;n++)for(let q=0;q<3;q++)mixed[n][q]=(A[n][q]*(1-t)+B[n][q]*t)*[tint.r,tint.g,tint.b][q]
   // Under a blue sky white things still look white: the eye takes most of the blue off.
   for(let n=0;n<9;n++){const l=mixed[n][0]*.3+mixed[n][1]*.55+mixed[n][2]*.15;for(let q=0;q<3;q++)mixed[n][q]+=(l*[1.03,1,.97][q]-mixed[n][q])*calm}
   const top=[0,1,2].map(q=>mixed[0][q]*.282095+mixed[1][q]*.488603-mixed[6][q]*.315392-mixed[8][q]*.546274),l=top[0]*.3+top[1]*.55+top[2]*.15,s=up/Math.max(l,1e-4)
   for(let n=0;n<9;n++)coef.array[n].set(mixed[n][0]*s,mixed[n][1]*s,mixed[n][2]*s)
   const o=top.map(x=>x*s);flat.value.setRGB(...o);return o
  }}
}
