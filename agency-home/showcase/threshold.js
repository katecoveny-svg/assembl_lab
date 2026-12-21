// An imagined Northland inlet. All distances in metres. Coordinates are Y-up.
// One lens for the landscape, a second mirrored at the surface of the inlet.
import {causticGLSL} from '/shared/rendering/focus.mjs'
import * as T from 'three'
import {offsets,relief} from '/architecture/yacht/src/bay-grid.mjs'

const tau=Math.PI*2
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const lerp=(a,b,k)=>a+(b-a)*k
function field(){
 let seed=719
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const n=256,bytes=new Uint8Array(n*n*4)
 for(let i=0;i<bytes.length;i++)bytes[i]=rand()*256
 const tex=new T.DataTexture(bytes,n,n)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.magFilter=T.LinearFilter
 tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=tex.needsUpdate=true
 function noise(x,z){
  const i=Math.floor(x),k=Math.floor(z),u=smooth(x-i),v=smooth(z-k)
  const pick=(a,b)=>bytes[4*((a&255)+n*(b&255))]/255
  return lerp(lerp(pick(i,k),pick(i+1,k),u),lerp(pick(i,k+1),pick(i+1,k+1),u),v)
 }
 return {tex,rand,noise}
}
// Approximate the concentration of rays on a shallow bed. Splat a
// periodic wave field once, then shear two samples with local surface flow.
function lensMap(){
 const n=256,nn=n*n,density=new Float32Array(nn),pixels=new Uint8Array(nn)
 const sine=new Float32Array(512)
 for(let i=0;i<512;++i)sine[i]=Math.sin(i*tau/512)
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){
  const a=sine[(5*x+3*y)&511],b=sine[(2*x-7*y)&511]
  const c=sine[(9*x-3*y)&511],d=sine[(7*x+11*y)&511]
  const e=sine[(13*x-8*y)&511],f=sine[(3*x+13*y)&511]
  const u=x*.5+5.1*a+1.36*b+2.82*c+1.07*d+1.41*e+.32*f
  const v=y*.5+3.06*a-4.76*b-.94*c+1.68*d-.87*e+1.39*f
  const i=Math.floor(u),j=Math.floor(v),du=u-i,dv=v-j
  const lo=(j&255)*n,hi=((j+1)&255)*n
  density[lo+(i&255)]+=(1-du)*(1-dv)
  density[hi+(i&255)]+=(1-du)*dv
  density[lo+((i+1)&255)]+=du*(1-dv)
  density[hi+((i+1)&255)]+=du*dv
 }
 for(let i=0;i<nn;i++)pixels[i]=Math.round(255*smooth((density[i]-3.3)/13))
 const map=new T.DataTexture(pixels,n,n,T.RedFormat)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=map.needsUpdate=true
 return map
}
const vertex=`
 varying vec3 P;
 void main(){
  P=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 }`
const common=`
 varying vec3 P;
 uniform sampler2D grain;
 uniform sampler2D lens;
 float caustics(vec2 p,vec2 bend,float t){
   vec2 q=p*.21+bend;
   float u=texture2D(lens,q+vec2(.019,-.014)*t).r;
   float v=texture2D(lens,mat2(.91,.82,-.82,.91)*q+vec2(.021,.017)*t).r;
   return (.72*u+.53*v+.78*u*v);
 }
 uniform float clock,energy;
 uniform vec2 viewport;
 const float PI=3.14159265;
 vec4 rnd(vec2 p){return texture2D(grain,(p+.5)/256.);}
 float n(vec2 p){return rnd(p).r;}
 float fb(vec2 p){
  mat2 m=mat2(1.62,1.23,-1.23,1.62);
  float a=.52*n(p);
  p=m*p+6.;a+=.26*n(p);
  p=m*p-8.;a+=.145*n(p);
  return a+.075*n(m*p);
 }
 float sq(float x){return x*x;}
 float bell(float x){return exp(-x*x);}
 vec3 haze(float day){
  return mix(vec3(.79,.427,.55),vec3(.939,.701,.549),day);
 }
 float flecks(vec2 x,float cut){
  vec4 s=rnd(floor(x*1.)+vec2(.0));
  float r=length((fract(x)-s.yz*.66-.17)*4.);
  return smoothstep(cut,1.,s.x)*bell(r*(1.5-.8*s.w));
 }
`
const sky=`
 void main(){
  vec3 ray=normalize(P-cameraPosition);
  vec2 st=ray.xy/max(.01,-ray.z);
  float h=max(0.,ray.y);
  float t=clock*.009;
  // Amber light beneath the cloud shelf. Use a darker mineral violet
  // only high in the sky, leaving room for the green rim of the islands.
  vec3 high=mix(vec3(.068,.074,.116),vec3(.329,.316,.373),exp(-h*3.7));
  vec3 c=mix(high,vec3(.998,.64,.434),exp(-h*6.3));
  vec2 wind=(ray.xz+vec2(.03,.04))/(.115+h)*vec2(1.12,1.64);
  float plume=fb(wind*1.19+vec2(t,0.));
  float cirrus=fb(wind*vec2(2.2,3.7)+plume*1.29-vec2(t,0.));
  float clouds=smoothstep(.325,.76,.49*plume+.51*cirrus);
  float veil=fb(wind*vec2(6.8,11.)+.81*cirrus-vec2(.0,t*1.8));
  vec2 delta=st-vec2(.059,.096);
  float sd=length(delta);
  float gold=exp(-sd*2.95);
  float breaks=smoothstep(.44,.72,veil+.32*(cirrus-.51));
  float lining=bell((clouds-.49)*3.8)*breaks;
  c+=vec3(.359,.279,.253)*clouds*(.39+.58*exp(-h*4.));
  c+=vec3(.281,.168,.108)*lining*(.17+.83*gold);
  c+=vec3(.103,.073,.091)*breaks*smoothstep(.01,.29,h);
  c+=vec3(1.,.626,.423)*(.82*exp(-sd*13.)+.172*gold);
  c+=vec3(.17,.094,.053)*exp(-h*36.);
  vec3 hi=max(c-.68,vec3(0.));
  c=min(c,.68)+.32*(1.-exp(-hi*3.12));
  c+=vec3(1.,.78,.53)*(1.-smoothstep(.0108,.0123,sd));
  gl_FragColor=vec4(c,1.);
 }`

// Each survey line describes x, crest height and shoreline displacement
// in metres. Erode each bank in world space, then add a broken bush line.
// All banks and canopy clusters share one static indexed draw.
function landscape(noise,low){
 const pos=[],faces=[],shade=[]
 // A low, asymmetric canopy. Anchor the skirt inside the underlying bank.
 function crown(x,y,z,r){
  const k=pos.length/3,phase=noise(x*2.1,z*1.2)
  const lift=r*(.39+.31*phase),lean=(phase-.68)*r*.6
  pos.push(x+lean,y+lift,z+.08*r)
  shade.push(1,0,1)
  for(let j=0;j<7;j++){
   const t=j*tau/7+.44*x,tip=noise(x+j,z)
   pos.push(x+r*(.6+.33*tip)*Math.cos(t),y+lift*(.28+.49*tip),z+r*(.49+.14*tip)*Math.sin(t))
   shade.push(1,0,.34+.37*tip)
   const a=k+1+j,b=k+1+(j+1)%7
   faces.push(k,b,a,k+8,a,b)
  }
  pos.push(x,y-r*1.35,z)
  shade.push(1,0,.01)
 }
 function bank(z,depth,knots){
  const rows=low?22:32
  const stride=rows+1
  const west=knots[0][0],width=knots[knots.length-1][0]-west
  const nx=Math.ceil(width/(low?.55:.37))
  let segment=0
  const base=pos.length/3,trees=[]
  for(let i=0;i<=nx;i++){
   const x=west+i*width/nx
   while(knots[segment+1][0]<x)segment++
   const a=knots[segment],b=knots[segment+1]
   const t=(x-a[0])/(b[0]-a[0])
   const blend=.71*t+.29*smooth(t)
   const h=lerp(a[1],b[1],blend),shore=lerp(a[2],b[2],blend)
   const bluff=smooth((noise(.086*x,z)-.28)*2.8)
   const beach=smooth((noise(x*.052,z*.21)-.38)*3.6)*(1-bluff)
   for(let j=0;j<=rows;j++){
    const v=j/rows
    const pz=z+shore+1.65*(noise(.32*x,z)-.5)-depth*v*(.79+.45*noise(x*.04,z))
    const px=x+.29*(noise(x,pz)-.5)
    const fold=noise(.2*px+.063*pz,.127*pz)
    const shape=Math.pow(Math.sin(Math.PI*v),.76-.39*bluff+.58*beach)
    const bush=smooth((.68*noise(px*.102,pz*.09)+.32*fold-.31)*4)
    const relief=h*(.93+.19*fold)+.58*(noise(.53*px,pz*.62)-.5)+.21*(noise(px*2,pz*2)-.5)
    const y=-.38+shape*(.38+relief+.21*(noise(px*4.3,pz*3.1)-.5))
    pos.push(px,y,pz)
    shade.push(bush,beach,0)
    const k=base+i*stride+j
    if(i*j)faces.push(k-stride-1,k-1,k,k-stride-1,k,k-stride)
    if(bush>.49&&y>1.24&&v<.74&&noise(x*3.2,pz*4.17)>(low?.75:.805)){
     trees.push([px,y,pz,.21+.57*noise(px*1.74,pz)])
    }
   }
  }
  for(const tree of trees)crown(...tree)
 }
 // Northland Regional Council 2018–20 LiDAR via LINZ, CC BY 4.0.
 // Use the marine terrain grid for the outer islands. Rotate the
 // viewing axis and compress distance to frame this fictional anchorage.
 const bytes=atob(relief),n=offsets.length,indices=new Int32Array(n*n).fill(-1)
 const a=-132*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
 for(let i=0,k=0;i<bytes.length;i+=2){
  const height=bytes.charCodeAt(i),cover=bytes.charCodeAt(i+1)
  if(!height){k+=cover;continue}
  const x=offsets[k%n],z=offsets[Math.floor(k/n)]
  const X=15+(x*c-z*s)*.197,Z=-50+(x*s+z*c)*.197
  if(Z < -126 && Math.abs(X)<-Z*1.83+60){
   indices[k]=pos.length/3
   pos.push(X,(height*1.05+cover*.69)*.197+.64*(noise(X*.83,Z*.58)-.5),Z)
   shade.push(smooth((cover-.6)/5),smooth((4-height)/3),0)
  }
  k++
 }
 function corner(k){
  if(indices[k]>=0)return indices[k]
  const x=offsets[k%n],z=offsets[Math.floor(k/n)]
  indices[k]=pos.length/3
  pos.push(15+(x*c-z*s)*.197,-.54,-50+(x*s+z*c)*.197)
  shade.push(0,0,0)
  return indices[k]
 }
 const above=k=>indices[k]>=0&&pos[3*indices[k]+1]>0
 for(let j=1;j<n;j++)for(let i=1;i<n;i++){
  const k=j*n+i
  if(!above(k)&&!above(k-1)&&!above(k-n)&&!above(k-n-1))continue
  const u=corner(k-n-1),v=corner(k-1),w=corner(k-n),r=corner(k)
  faces.push(u,v,w,w,v,r)
 }
 bank(-73,21,[[-104,0,0],[-78,7,3],[-55,8,-1],[-43,4.1,-4],[-28,3.9,2],[-24,2.7,3],[-22,.53,3],[-17,0,0]])
 bank(-62,16,[[49,0,0],[58,2,3],[62,4,4],[70,4.8,0],[77,3.9,-5],[86,6,-3],[118,0,0]])
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('ridge',new T.Float32BufferAttribute(shade,3))
 geo.setIndex(faces);geo.computeVertexNormals()
 return geo
}
const rockVert='attribute vec3 ridge; varying vec3 hill,N;\n'+vertex.replace('P=(model','hill=ridge;N=normal;P=(model')
const rock=`
 varying vec3 hill,N;
 void main(){
  if(P.y<0.)discard;
  vec3 normal=normalize(N);
  float dist=length(cameraPosition-P);
  // Cross-slope sampling. The old planar projection collapsed into long
  // diagonal streaks on slopes parallel to its projection axis.
  vec2 q=vec2(P.x-sign(P.x)*P.z*.31,P.y*1.36-.08*P.z);
  vec2 secondary=vec2(P.z-.36*P.x,1.23*P.y+.09*P.x);
  float fold=fb(P.xz*.18);
  vec2 bend=rnd(q*1.42+fold*2.).gb-.5;
  float twig=fb(q*vec2(1.62,1.83)+bend*.86+fold*1.27);
  vec2 patches=secondary*vec2(1.21,3.12)+twig+fold;
  vec3 leaf=rnd(patches+q*.83).rgb;
  vec2 tips=q*vec2(7.43,5.61)+leaf.gb*1.28;
  vec4 fleck=rnd(tips);
  float light=clamp(.28+dot(normal,normalize(vec3(-sign(P.x)*.78,.41,-.36)))*.72,0.,1.);
  float bush=smoothstep(.08,.68,hill.x+.36*(fold-.5)+.24*(twig-.5));
  float contour=.52*twig+.26*leaf.r+.22*fleck.b;
  float scatter=smoothstep(.33,.69,contour);
  float sunward=smoothstep(.015,.36,contour-rnd(tips+vec2(-.69,.7)).b*.49-.18);
  float broken=clamp(.33*hill.z+.5*scatter+.35*sunward,0.,1.);
  vec3 shade=mix(vec3(.057,.092,.096),vec3(.182,.217,.141),broken);
  vec3 grass=mix(vec3(.105,.139,.108),vec3(.39,.331,.175),fold);
  vec3 col=mix(grass,shade,bush);
  col*=.65+.42*light+.24*(fold-.5)+.33*(leaf.g-.5)+.22*(fleck.b-.5);
  col+=vec3(.097,.081,.043)*smoothstep(.39,.92,sunward)*(.4+.6*light);
  float strand=.135+.21*hill.y+.17*(twig-.46);
  float cliff=.32+.48*(1.-normal.y)+.33*fold;
  float layers=rnd(vec2(q.x*2.4,9.1*P.y+.59*q.x)+bend).g;
  vec3 basalt=mix(vec3(.086,.098,.096),vec3(.378,.301,.22),(.51*twig+.49*layers)*(.56+.72*light));
  vec3 sand=vec3(.629,.515,.409)*(.53+.38*light+.21*twig);
  float bay=smoothstep(.08,.8,hill.y+.35*(twig-.4));
  col=mix(mix(basalt,sand,bay),col,smoothstep(-.07,.22,P.y-mix(cliff,strand,bay)+.19*(leaf.b-.45)));
  col+=vec3(.24,.27,.27)*exp(-P.y*12.)*(.13+twig);
  // Warm mist at the waterline, cool aerial perspective between ridges.
  float fog=1.-exp(-.0031*max(0.,dist-33.));
  vec3 air=mix(vec3(.393,.365,.379),vec3(.709,.551,.462),smoothstep(188.,421.,dist));
  col=mix(col,air,fog);
  col+=vec3(.138,.107,.068)*exp(-P.y*.56)*fog;
  col*=1.-.31*exp(-P.y*5.)*(1.-fog);
  gl_FragColor=vec4(col,1.);
 }`
const water=`
 ${causticGLSL({mode:"pool",quality:"mobile",waterDepth:1.65})}
 uniform sampler2D reflected,letters;
 uniform vec4 caption;
 uniform vec4 taps[5];
 uniform vec3 mooring;
 uniform float yaw,underway;
 void main(){
  vec2 pix=gl_FragCoord.xy/viewport;
  vec2 p=P.xz;
  float time=clock*.39;
  vec3 eye=normalize(cameraPosition-P);
  float distanceToEye=length(P-cameraPosition);
  vec2 swell=rnd(p*vec2(.67,1.34)+vec2(time*.56,time)).rg-.5;
  vec2 chop=rnd(p*vec2(2.4,7.4)+swell*.71+vec2(-time*1.24,time*2.)).gb-.5;
  vec2 fine=rnd(p*vec2(8.,36.)+chop*.6-vec2(-time,time*4.)).ra-.5;
  float fade=1.-smoothstep(18.,118.,distanceToEye);
  float ripple=0.;
  for(int i=0;i<5;i++){
   float age=clock-taps[i].z;
   if(age>0.&&age<4.){
    float delta=length(p-taps[i].xy)-age*2.75;
    ripple+=sin(delta*11.)*bell(delta*1.24)*exp(-age*1.1)*taps[i].w;
   }
  }
  float run=smoothstep(-7.,8.,-p.y);
  vec2 swellLine=vec2(sin(dot(p,vec2(.84,2.1))-clock*1.78),sin(dot(p,vec2(-1.7,3.35))+clock*1.54));
  vec2 tilt=(swell*.024+chop*.021+fine*.008+swellLine*.005)*(1.+run*.48)*fade+vec2(.023,.086)*ripple;
  vec2 catspaw=rnd(p*vec2(.093,.16)-vec2(time*.34,.0)).rg;
  float breeze=smoothstep(.24,.77,catspaw.x+.21*swell.y);
  tilt*=.76+.56*breeze;
  // Long oblique fetch with short wind ripples riding its shoulders.
  float roll=sin(dot(p,vec2(.6,1.38))+clock*1.13+catspaw.y);
  tilt+=vec2(.003,.006)*roll*fade;
  tilt+=fine*.009*breeze*fade;
  vec2 uv=vec2(pix.x,1.-pix.y)+tilt*vec2(.47,1.);
  vec3 color=texture2D(reflected,clamp(uv,.002,.998)).rgb;
  // The shallows slope away from the cave mouth. Trace the refracted
  // sight line to the sand so the light moves under the reflected sky.
  float incidence=clamp(eye.y+tilt.y,0.,1.);
  float fresnel=.216+.784*pow(1.-incidence,3.85);
  float shoal=smoothstep(.06,.29,incidence)*fade;
  float bath=catspaw.x*.46+.54*catspaw.y;
  vec3 deep=mix(vec3(.035,.033,.052),vec3(.014,.167,.176),run);
  vec2 ray=refract(-eye,normalize(vec3(tilt.x*2.,1.,tilt.y*1.51)),.751).xz;
  vec2 sand=p+ray*(1.78+.37*bath)+tilt*2.65;
  // Focus the sunset on the sand, without brightening the sky reflection.
  // Average distant, subpixel bands away before evaluating the wave field.
  float footprint=length(fwidth(sand));
  float caustic=0.;
  if(shoal>.002&&footprint<.12){
    vec3 bed=vec3(sand.x,-1.78-.37*bath,sand.y);
    vec3 beam=normalize(vec3(.16,.32,-.94));
    caustic=.68*max(0.,awFocus(bed,footprint,beam,clock*.57,.78)-1.);
  }
  float shallow=shoal*(.29+.71*smoothstep(.1,.8,bath));
  deep+=mix(vec3(.051,.086,.094),vec3(.036,.149,.114),run)*shallow;
  deep+=mix(vec3(.59,.373,.253),vec3(.265,.64,.463),run)*caustic*shallow*(.60-.16*run)*(.38+.69*smoothstep(.16,.66,bath));
  deep+=vec3(.026,.061,.054)*catspaw.y*run;
  color=mix(deep,color,fresnel);
  float reach=smoothstep(5.,46.,distanceToEye);
  float sandbar=smoothstep(.18,.82,catspaw.y+.17*swell.x)*reach;
  color+=vec3(.012,.088,.072)*sandbar*(1.-fresnel)*run;
  color+=vec3(.058,.043,.047)*breeze*run*fade;
  color+=vec3(.108,.132,.157)*smoothstep(.35,.68,chop.y+fine.y*.51)*breeze*fade;
  // The distant water lies beyond the opening and catches its light.
  vec3 farLight=haze(1.);
  color=mix(color,farLight,smoothstep(52.,235.,distanceToEye)*.63);
  float path=bell((eye.x+.059+tilt.y*1.32)*19.);
  float glimmers=pow(max(0.,.47+chop.x*.76+fine.y*.56),9.);
  float glitter=bell((eye.y-.096+tilt.y*3.2)*18.)*bell((eye.x+.059+tilt.x*3.)*21.);
  color+=vec3(1.,.66,.317)*(path*glimmers*3.4*fade+glitter*(.18+.81*breeze));
  // Hull contact, bow wavelets and warm sparkle over the moving surface.
  vec2 d=p-mooring.xz;
  vec2 hull=vec2(dot(d,vec2(cos(yaw),sin(yaw))),dot(d,vec2(-sin(yaw),cos(yaw))));
  float waterline=length(hull/vec2(10.35,2.8));
  float wake=waterline+.081*swell.x+.065*chop.x+.047*fine.y;
  color*=.45+.55*smoothstep(.84,1.62,wake);
  color+=vec3(.47,.76,.79)*bell((wake-1.01)*26.)*(.26+.48*fine.r);
  color+=vec3(1.,.66,.29)*pow(max(.0,1.-abs(eye.x+.059+tilt.y*1.24)*6.),3.)*smoothstep(.34,.63,chop.y+fine.x*.48)*fade;
  float rings=sin(wake*48.-clock*2.1+fine.x*2.);
  color+=vec3(.023,.037,.039)*rings*exp(-abs(wake-1.12)*4.)*smoothstep(.91,1.08,wake);
  // Two wake shoulders spread from the transom and scatter sunlight.
  float aft=-hull.x-7.5;
  float lengthwise=smoothstep(-1.,3.,aft)*(1.-smoothstep(1.,33.,aft));
  float track=abs(hull.y)-2.35-.19*aft;
  float slope=track+.24*chop.x+.29*swell.y;
  float foam=bell(slope/(.34+.043*max(0.,aft)));
  float trail=.28*bell(hull.y/(2.6+.08*max(0.,aft)))*smoothstep(.18,.65,fine.y+.3*breeze);
  color+=underway*vec3(.62,.76,.77)*lengthwise*(foam*(.37+.37*chop.y)+trail);
  float plankton=0.;
  if(abs(ripple)>.015){
   plankton=flecks((p+swell*.01)*9.,.43)*4.+flecks((p+chop*.02)*20.,.71)*6.;
  }
  color+=vec3(.47,.8,1.)*(abs(ripple)*(.5+glimmers+plankton)+.055*glimmers);
  color+=vec3(.026,.055,.062)*max(.0,swell.x+chop.y+fine.x);
  // The reflected lettering breaks up in the same waves as the sky,
  // including the ripples from a touch. The source heading stays in HTML.
  if(caption.w>.001){
   float below=caption.x-pix.y;
   vec2 ink=vec2(pix.x-.5,below)+tilt*vec2(.29,.51);
   vec2 coord=vec2(.5+ink.x/caption.y,1.-ink.y/caption.z);
   float trace=texture2D(letters,coord).a;
   float veil=1.-smoothstep(.05,.82,below/caption.z);
   color+=vec3(1.,.834,.653)*trace*veil*caption.w;
  }
  gl_FragColor=vec4(color,1.);
 }`
export function threshold(canvas,low){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:!low||devicePixelRatio<1.5,powerPreference:'high-performance'})
 let failed=false
 renderer.debug.onShaderError=(_gl,program,vert,frag)=>{
  failed=true;console.error(_gl.getShaderInfoLog(vert),_gl.getShaderInfoLog(frag),_gl.getProgramInfoLog(program))
 }
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(54,1,.045,1340)
 const mirrored=cam.clone(),mirror=new T.WebGLRenderTarget(1,1)
 const {tex,rand,noise}=field()
 const viewport=new T.Vector2()
 const taps=Array.from({length:5},()=>new T.Vector4(0,0,-10,0))
 const berth=new T.Vector3(26,0,-90)
 let vessel,reflectedOrbit,reflectedElevation,reflectedPaint
 const lens=lensMap()
 // One small glyph mask, reused for the full glide.
 const label=document.createElement('canvas')
 label.width=1024;label.height=128
 const letters=new T.CanvasTexture(label),caption=new T.Vector4(0,1,1,0)
 const message=document.querySelector('.crossing div')
 if(message)document.fonts.ready.then(()=>{
  const ctx=label.getContext('2d')
  if(!ctx)return
  ctx.font='300 108px Inlet, Instrument, sans-serif'
  ctx.textAlign='center'
  ctx.letterSpacing='-6.05px'
  ctx.fillStyle='#fff'
  ctx.fillText(message.textContent.trim(),512,97,1000)
  letters.needsUpdate=true
 })
 const uniforms={letters:{value:letters},caption:{value:caption},pointScale:{value:1},lens:{value:lens},underway:{value:0},mooring:{value:berth.clone()},yaw:{value:0},clock:{value:0},grain:{value:tex},reflected:{value:mirror.texture},viewport:{value:viewport},energy:{value:0},taps:{value:taps}}
 function add(geo,source,vs=vertex,options={}){
  const shader=new T.ShaderMaterial({vertexShader:vs,fragmentShader:common+source,uniforms,...options})
  const o=new T.Mesh(geo,shader)
  scene.add(o);return o
 }
 const dome=add(new T.SphereGeometry(830,24,16),sky,vertex,{side:T.BackSide,depthWrite:false})
 dome.renderOrder=2
 add(landscape(noise,low),rock,rockVert,{side:T.DoubleSide})
 const lake=add(new T.PlaneGeometry(1500,1500).rotateX(-Math.PI/2),water)
 lake.renderOrder=1
 // Cross sections run from the sea lip back into the cavern.
 const across=low?255:356,depth=low?152:201
 const pos=[],faces=[],uv=[],lights=[],seeds=[],rowEnd=[]
 const start=-.83,arc=Math.PI-2*start
 for(let j=0;j<=depth;j++){
  const z=-4+32*j/depth
  for(let i=0;i<=across;i++){
   const a=start+i/across*arc,u=8*a
   const grain=noise(u*.38,z*.43)+.51*noise(u*.92,z*.9)+.29*noise(u*2.6,z*2)+.14*noise(u*5,z*6)
   const ledge=noise(u*.23,z*.16)
   const flute=Math.pow(noise(u*2.32,z*.72),5)
   const r=5.96+Math.abs(z)*.38+1.67*(grain-.95)+1.7*(ledge-.5)-flute*.72
   const x=Math.cos(a)*r*1.14-.27*Math.max(0,z)
   const y=1.25+Math.sin(a)*r*1.58+.52*Math.sin(a*4+z*.23)
   pos.push(x,y,z)
   uv.push(u*.19,z*.18)
   const k=j*(across+1)+i
   // Keep the last visible row beneath the displaced reflected waterline.
   if(i*j&&Math.max(y,pos[3*(k-1)+1],pos[3*(k-across-1)+1],pos[3*(k-across-2)+1])>-.85)faces.push(k-across-2,k-1,k,k-across-2,k,k-across-1)
   if(j&&i&&y>1.6&&z>-.6&&z<21){
    const cluster=noise(u*.44,z*.59)*.66+noise(u*.99,z*1.2)*.34
    const count=Math.max(0,cluster-.448)*4.95*(low?1.67:1)
    for(let n=0;n<Math.floor(count+rand());n++){
     const b=rand(),c=rand()*b,length=.032+.185*rand()**5
     for(let l=0;l<3;l++)lights.push((1-b)*pos[k*3+l]+(b-c)*pos[(k-1)*3+l]+c*pos[(k-across-2)*3+l]-(l===1?length:0))
     seeds.push(rand(),rand(),rand())
    }
   }
  }
  rowEnd.push(faces.length)
 }
 const shell=new T.BufferGeometry()
 shell.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 shell.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 shell.setIndex(faces);shell.computeVertexNormals()
 const stone=new T.TextureLoader().load('/pavilion/assets/rock_face_03.webp',()=>{mirrorStamp=-1;canvas.dispatchEvent(new Event('mineral'))})
 stone.wrapS=stone.wrapT=T.RepeatWrapping
 stone.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
 uniforms.stone={value:stone}
 const cave=add(shell,`
  uniform sampler2D stone;
  varying vec2 path;
  varying vec3 norm;
  void main(){
   if(P.y<0. && (cameraPosition.y>0. || P.y<-.48))discard;
   vec3 N=normalize(norm);
   vec3 V=normalize(cameraPosition-P);
   if(dot(N,V)<0.)N=-N;
   float coarse=texture2D(stone,path).r;
   float detail=texture2D(stone,path*4.13+coarse*.073,-.4).g;
   float ridge=texture2D(stone,path.yx*8.18+detail*.029,-.35).r;
   float grit=.092+coarse*1.21+detail*.72+ridge*.41;
   // Damp limestone ledges. Derivatives stay in the same local surface
   // frame as the texture so recesses stay put during the glide.
   vec3 tx=dFdx(P),ty=dFdy(P);
   vec3 a=cross(ty,N),b=cross(N,tx);
   float area=dot(tx,a);
   float relief=.031*coarse+.011*detail+.003*ridge;
   N=normalize(N-sign(area)*(a*dFdx(relief)+b*dFdy(relief))/max(abs(area),.0000001));
   float rim=pow(1.-abs(dot(N,V)),2.);
   float key=max(0.,dot(N,normalize(vec3(.1,-.25,-1.))));
   float edge=exp(-max(P.z,0.)*.57);
   float pool=fb(path*3.);
   vec3 col=vec3(.023,.015,.031)+vec3(.039,.03,.052)*pool*(.38+rim);
   col+=vec3(.59,.403,.267)*edge*(.084+key*.52+rim*.17);
   float wet=exp(-max(P.y,0.)*.82);
   col+=vec3(.043,.036,.054)*wet;
   if(P.y<2.9){
    vec2 r=P.xz+vec2(.77,1.04)*P.y;
    float bounce=caustics(r,.046*(rnd(r*.53+.1*clock).rg-.5),clock);
    col+=vec3(.54,.35,.232)*bounce*wet*(.3+.7*key);
   }
   float fissure=smoothstep(.31,.68,detail+.27*(ridge-.47));
   col+=vec3(.17,.123,.133)*pow(rim,3.)*fissure;
   float salt=pow(max(.0,dot(N,normalize(V+vec3(.26,.37,-.89)))),28.);
   col+=vec3(.247,.182,.136)*salt*(.18+wet+edge);
   col+=vec3(.045,.032,.059)*smoothstep(.47,.71,pool)*rim;
   gl_FragColor=vec4(col*grit*grit,1.);
  }`,'varying vec2 path;varying vec3 norm;'+vertex.replace('P=(model','path=uv;norm=normal;P=(model'),{side:T.DoubleSide})
 // Fine hanging silk with small catches of light below the colonies.
 const threads=[]
 for(let i=0;i<lights.length;i+=12){
  const x=lights[i],y=lights[i+1],z=lights[i+2]
  if(y<3)continue
  threads.push(x,y,z,x+.008,y-.055-.26*seeds[i],z)
 }
 const silk=new T.BufferGeometry()
 silk.setAttribute('position',new T.Float32BufferAttribute(threads,3))
 const strands=new T.LineSegments(silk,new T.LineBasicMaterial({color:0x86d5f1,transparent:true,opacity:.115,depthWrite:false}))
 scene.add(strands)
 const swarm=new T.BufferGeometry()
 swarm.setAttribute('position',new T.Float32BufferAttribute(lights,3))
 swarm.setAttribute('seed',new T.Float32BufferAttribute(seeds,3))
 const glowworms=new T.Points(swarm,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`
 attribute vec3 seed;
 uniform vec2 viewport;
 uniform float clock,energy;
 uniform float pointScale;
 varying vec3 tint;
 varying vec2 radii;
 void main(){
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  float nearLight=clamp(11./max(2.,gl_Position.w),.54,2.2);
  // A travelling arc brightens one group at a time.
  float sweep=pow(.5+.5*sin(position.x*.61+position.z*.35-clock*1.46),8.);
  float pulse=.78+.22*sin(clock*(.87+.63*seed.y)+seed.x*28.)+.59*sweep;
  float flash=pow(max(0.,cos(clock*(.76+.43*seed.y)+seed.y*37.)),17.);
  float hero=pow(seed.z,5.);
  float core=clamp((.66+.31*seed.y+.87*hero+.19*flash)*sqrt(nearLight)*pointScale,.78,3.75);
  gl_PointSize=clamp(core*(8.+8.*hero),6.,43.);
  radii=vec2(gl_PointSize/core,hero);
  tint=mix(vec3(.186,.611,1.),vec3(.196,1.,.874),seed.x);
  tint=mix(tint,vec3(.97,1.,.89),.39*hero+.28*sweep);
  tint*=pulse*(.46+.62*seed.y+.36*hero+.47*flash+energy)*min(1.,1.28*nearLight);
 }`,fragmentShader:`
 varying vec3 tint;
 varying vec2 radii;
 void main(){
  vec2 d=(gl_PointCoord-.5)*radii.x;
  float r=dot(d,d);
  float pin=1.-smoothstep(.09,1.45,r);
  vec3 c=tint*(.32*exp(-.36*r)+(.054+.083*radii.y)*exp(-.063*r));
  vec2 spike=exp(-abs(d)*vec2(7.,8.));
  c+=tint*max(spike.x,spike.y)*exp(-r*.077)*radii.y*.49;
  c+=pin*(tint*1.76+vec3(.62,.62,.62)*tint.g);
  gl_FragColor=vec4(c,1.);
 }`}))
 scene.add(glowworms)
 let w,h,cursor=0,tip=0,mirrorStamp=-1,near=false
 const ray=new T.Raycaster(),waterPlane=new T.Plane(new T.Vector3(0,1,0),0)
 function resize(width,height,quality=1){
  w=width;h=height
  // Budget against the requested device density, keeping an opening
  // pixel per CSS pixel on standard displays even under adaptive load.
  const dpr=Math.min(Math.max(quality>=.91?1:quality,devicePixelRatio*quality*Math.min(2,window.visualViewport?.scale||1)),low?2.35:2,Math.sqrt((low?1650000:3920000)/(w*h)))
  renderer.setDrawingBufferSize(w,h,dpr)
  renderer.getDrawingBufferSize(viewport)
  uniforms.pointScale.value=Math.max(.93,dpr*.89)
  const ratio=low?.59:.68
  mirror.setSize(Math.round(viewport.x*ratio),Math.round(viewport.y*ratio))
  mirrorStamp=-1
 }
 function disturb(u,v,amount){
  ray.setFromCamera(new T.Vector2(2*u-1,1-2*v),cam)
  const p=ray.ray.intersectPlane(waterPlane,new T.Vector3())
  if(p&&Math.abs(p.z)<40)taps[cursor++%4].set(p.x,p.z,uniforms.clock.value,amount)
 }
 function moor(factory){
  vessel??=factory(scene,renderer,low,berth)
  mirrorStamp=-1
 }
 function depart(){
  vessel?.dispose();vessel=null
 }
 function draw(t,p,dx,dy,glow,progress=-1,orbit=0,elevation=0,paint=0,arrival=0){
  const aspect=w/h,portrait=aspect<=1,ratio=2*Math.tan(cam.fov*Math.PI/360)
  caption.w=0
  if(p>.355&&p<.638){
   const lift=smooth((p-.28)/.29),exit=smooth((p-.535)/.137)
   const em=(.84+.16*lift+.21*exit)*(portrait?Math.min(.109*aspect,.072):Math.min(.081*aspect,.12))
   caption.set((portrait?.35:.29)-em*.43,em*1024/(108*aspect),em*.93,
    .54*smooth((p-.355)/.085)*(1-smooth((p-.525)/.113)))
  }
  const r=Math.min(portrait?.212:.324,aspect*(portrait?.374:.232))
  const start=5.82/(r*ratio)
  const x=portrait?.5:.706,y=portrait?.29:.419
  const bob=Math.sin(t*.89)*.056
  const side=(.5-x)*start*ratio*aspect
  const travel=smooth(p/.83)
  const approach=smooth((p-.44)/.56)
  const pass=smooth((progress+.18)/.51)
  const skim=smooth((progress-.22)/.28)
  const distance=portrait?Math.max(26,23.8/aspect):Math.max(24,38/aspect)
  const approachZ=start+(arrival*.232+.015*Math.sin(t*.64))*start
  const z=lerp(lerp(approachZ,-15,travel),berth.z+distance+7-9*pass-8*skim,approach)
  const run=smooth((p-.38)/.53)
  const angle=.182+.246*run+.275*approach-.49*pass+orbit+.012*Math.sin(t*.29)
  const height=lerp(lerp(2.83+dy*.82,1.38,smooth(p*1.8)),4.6+pass*3.3+elevation*12,approach)
  const slide=lerp(side+dx*2.34,.12,smooth(p*1.93))+.45*Math.sin(travel*Math.PI*2)
  cam.position.set(lerp(slide,berth.x,smooth((p-.52)/.389)),lerp(height,1.05,skim)+bob,z)
  cave.visible=strands.visible=glowworms.visible=z> -4.1
  // The cave is indexed front to back. Omit all sections behind
  // the lens as the viewer passes through the entrance.
  if(cave.visible)shell.setDrawRange(0,rowEnd[Math.ceil(clamp((z+4)/32)*depth)])
  cam.aspect=aspect
  const horizon=lerp(y+3.27/(start*ratio),portrait?.378:.48,smooth(p*1.6))
  const line=lerp(horizon,(portrait?.344:.461)-(height-2.34)/Math.max(12,z-berth.z)/ratio,approach)
  const off=(.5-line+.038*arrival)*(1-skim)
  const pan=portrait?0:-.145*approach*(1-skim)
  cam.rotation.x=-1.488*skim
  cam.setViewOffset(w,h,pan*w,off*h,w,h)
  cam.updateMatrixWorld()
  mirrored.copy(cam);mirrored.position.y=-cam.position.y
  mirrored.rotation.x=-cam.rotation.x
  mirrored.setViewOffset(w,h,pan*w,-off*h,w,h)
  uniforms.yaw.value=angle
  // Bring the hull, wake and shadow round the point together. Skip the
  // boat entirely when the viewer returns to the glowworms.
  const away=1-run
  const anchor=uniforms.mooring.value.copy(berth)
  // The stem points along local +X. Follow its heading into the cove.
  const reach=portrait?68:98
  anchor.x-=away*reach
  anchor.z-=reach*away*(.454-.135*away)
  uniforms.underway.value=4*run*away
  vessel?.update(t,angle,paint,anchor,p>.27&&skim<.93)
  // Drops striking the water make expanding rings below the colonies.
  // Use the same physical ripple field as a touch, leaving four tap slots.
  if(p<.49){
   const beat=Math.floor(t/3.52)
   const impact=t%3.52
   const x=beat%2===0?1.94:-3.26
   taps[4].set(x,5.6+2.1*Math.sin(beat*2.4),t-impact+.12,.47*(1-smooth(p/.49)))
  }
  uniforms.clock.value=t;uniforms.energy.value=glow
  const changed=reflectedOrbit!==orbit||reflectedElevation!==elevation||reflectedPaint!==paint
  if(skim<.9&&(changed||mirrorStamp<0||t-mirrorStamp>(low?.081:.047)||tip!==p+progress)){
   reflectedOrbit=orbit;reflectedElevation=elevation;reflectedPaint=paint
   // Fragments below the mirrored horizon cannot reach visible water.
   // Leave room for wave distortion and unclip when tipping into the dive.
   const floor=Math.floor(mirror.height*Math.max(0,line-.115-2*skim))
   mirror.scissor.set(0,floor,mirror.width,mirror.height-floor)
   mirror.scissorTest=floor>0
   lake.visible=false;renderer.setRenderTarget(mirror)
   const full=uniforms.pointScale.value
   // Never spend a shadow update on the mirrored copy.
   const needsShadow=renderer.shadowMap.needsUpdate
   renderer.shadowMap.needsUpdate=false
   vessel?.reflect(true)
   uniforms.pointScale.value=full*.53
   renderer.render(scene,mirrored)
   vessel?.reflect(false)
   renderer.shadowMap.needsUpdate=needsShadow
   uniforms.pointScale.value=full
   renderer.setRenderTarget(null);lake.visible=true;mirrorStamp=t;tip=p+progress
  }
  renderer.render(scene,cam)
  if(failed)throw new Error('Landscape shader unavailable')
 }
 // Both cameras see the same moving underside of the surface as they cross
 // the waterline. This pass only runs within a fraction of one viewport.
 const layer=new T.Scene(),screen=new T.Camera()
 const light={grain:{value:tex},time:{value:0},drift:{value:0},amount:{value:0},aspect:{value:1}}
 const veil=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  transparent:true,depthTest:false,depthWrite:false,uniforms:light,
  vertexShader:`varying vec2 st;
   void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   varying vec2 st;
   uniform sampler2D grain;
   uniform float time,drift,amount,aspect;
   vec4 noiseAt(vec2 p){return texture2D(grain,p/256.);}
   void main(){
    vec2 uv=vec2((st.x-.385)*aspect,1.-st.y);
    float y=uv.y+.085;
    vec2 surface=vec2(uv.x*8.,2.7)/(y+.11);
    vec2 swell=noiseAt(surface*.5-time*.21).rg-.5;
    vec2 wave=noiseAt(surface+swell+time*.27).rg-.5;
    float ridges=noiseAt(surface*2.7+wave*3.+time*.15).r;
    float fold=abs(wave.x+swell.y*.56+.35*(ridges-.5));
    float glint=exp(-fold*26.)+.42*smoothstep(.48,.96,ridges);
    float angle=(uv.x+.04*drift)/(y+.22);
    float shafts=noiseAt(vec2(angle*24.+.2*time,.7*time)).x*.6+
                 noiseAt(vec2(angle*90.-.5*time,.55*time)).y*.4;
    float sun=exp(-3.1*abs(angle)-y*2.8);
    float beam=shafts*shafts*1.94;
    float falloff=exp(-abs(angle)*1.22-y*1.08);
    float rim=abs(st.x-.5)*1.82;
    vec3 c=mix(vec3(.009,.014,.073),vec3(.002,.362,.51),exp(-y*3.9));
    c+=vec3(.038,.59,.67)*beam*falloff;
    c+=vec3(.55,.85,.78)*(sun*1.18+glint*(.12+.65*sun)*exp(-y*y*9.));
    c=mix(c,vec3(.041,.021,.107),.58*rim*rim+.16*smoothstep(.55,.95,y));
    // Bands of light roll below the surface and thin to glowing threads.
    vec2 field=vec2(uv.x+.18*drift,y-.59);
    vec2 tide=noiseAt(vec2(field.x*3.-time*.27,field.y*4.+time*.17)).rg-.5;
    float ribbon=field.y+.14*sin(4.*field.x-time*.36)+.071*tide.x;
    float trail=field.y-.14*cos(field.x*3.+time*.48)+.04*tide.y-.13;
    vec2 bloom=exp(-abs(vec2(ribbon,trail))*vec2(14.,18.));
    c+=(vec3(.0,.43,.406)*bloom.x+vec3(.071,.204,.44)*bloom.y)*(.62+.81*tide.x);
    vec2 p=uv*83.+vec2(time*.12,drift*6.+time*.85);
    vec4 seed=noiseAt(floor(p)+.5);
    vec2 d=fract(p)-.22-.56*seed.rg;
    c+=vec3(.5,.87,1.)*smoothstep(.8,.99,seed.b)*exp(-dot(d,d)*190.);
    c*=vec3(.76,.82,.915)*(1.-.38*smoothstep(.19,.74,y));
    c+=vec3(.009,.014,.038);
    gl_FragColor=vec4(c,amount);
   }`
 }))
 veil.frustumCulled=false;layer.add(veil)
 function surface(target,time,amount,drift,aspect){
  light.time.value=time;light.amount.value=amount
  light.drift.value=drift;light.aspect.value=aspect
  const clear=target.autoClear
  target.autoClear=false
  try{target.render(layer,screen)}finally{target.autoClear=clear}
 }
 function dispose(){
  depart()
  veil.geometry.dispose();veil.material.dispose()
  scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
  stone.dispose();letters.dispose();lens.dispose();tex.dispose();mirror.dispose();renderer.dispose()
 }
 return {draw,resize,disturb,dispose,moor,depart,renderer,surface}
}
