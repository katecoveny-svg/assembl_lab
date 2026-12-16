// An illustrative intertidal section, not a chart or a surveyed coastline.
// Local metres, +Y up from chart datum. The lens faces bearing 28° at yaw 0.
// Water and shelf heights are separate inputs and keep the same vertical scale.
import {islands,projectIslands} from '../waitemata-tides/rangitoto.js'
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
function smooth(a,b,x){const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)}
function hash(x,z){
  let h=Math.imul(x,1597334677)^Math.imul(z,3812015801)
  h=Math.imul(h^(h>>>16),0x45d9f3b)
  return ((h^(h>>>16))>>>0)/4294967296
}
function noise(x,z){
  const i=Math.floor(x),j=Math.floor(z),a=smooth(0,1,x-i),b=smooth(0,1,z-j)
  return (1-b)*((1-a)*hash(i,j)+a*hash(i+1,j))+b*((1-a)*hash(i,j+1)+a*hash(i+1,j+1))
}

// Jointed basalt. Vary each block's crown and cut a groove where its
// distance from a seed matches the adjacent block. All detail is stable
// when the level or camera changes.
function relief(x,z){
  const grain=noise(x*13.2,z*13.2)-.5,flake=noise(x*5.3,z*5.3)-.5
  const field=noise(41+x*.81,z*.81)-.5,broad=noise(12+x*.39,z*.39)-.5
  const u=x+.19*z+.47*field+.09*flake+.028*grain
  const v=z-.12*x+.72*broad+.108*flake-.036*grain
  const X=(u+.22*v)*.72+3.27,Z=(v-.09*u)*1.35+.31,I=Math.floor(X),J=Math.floor(Z)
  let first=1e3,second=1e3,seed=0
  for(let j=J-1;j<=J+1;j++)for(let i=I-1;i<=I+1;i++){
    const dx=i+.1+.8*hash(i,j)-X,dz=j+.1+.8*hash(j+5,i+2)-Z
    const d=dx*dx+dz*dz
    if(d<first){second=first;first=d;seed=hash(i+208,j-17)}
    else if(d<second)second=d
  }
  const edge=Math.sqrt(second)-Math.sqrt(first)
  const split=1-smooth(.005,.09,edge),rounded=smooth(.01,.49,edge)
  const radial=(Math.abs(u/3.48)**2.7+Math.abs(v/2.37)**2.7)**(1/2.7)
  const limit=radial+.173*(seed-.5)+.21*broad+.08*field
  const top=1-smooth(.82,1.16,limit)
  const rim=smooth(.68,1.18,limit)
  const shelf=(1-smooth(.82,1.39,limit))*(1-split*.14*rim)
  // Jagged foreshore outcrops at either side of a flooded channel.
  const ridge=(cx,cz,a,b)=>Math.max(0,1-((u-cx)/a)**2-((v-cz)/b)**2)
  const mass=Math.max(ridge(-5.8,.7,2.8,3.3),ridge(5.62,2.3,2.2,3.38),
    .65*ridge(-4.85,-3.38,2.45,1.68),.57*ridge(3.92,-3.05,2.32,1.83),
    .63*ridge(-2.78,4.9,2.6,1.55),.32*ridge(1,5.7,2.54,1.21))
  const beach=-1.23+.34*broad+.11*field+.02*grain-.18*Math.max(0,-z-3)
  const blocks=.31*rounded+.96*seed+.81*field+.292*flake+.111*grain-.21*split
  const ledge=beach+mass**.56*(1.89+blocks)*(1-.68*smooth(1.96,4.37,z))+.25*smooth(.0,.29,mass)
  const terrace=beach+Math.max(0,1.54-limit)*1.33*(1.13+blocks)
  const base=Math.max(-2.95,ledge,terrace)
  const notch=Math.abs(u*.37+v*.89-.73+.125*field+.036*flake)
  const fracture=1-smooth(.008,.086,notch)
  const relief=smooth(.07,.4,radial)*(.018*(seed-.5)+.025*field+.013*flake+.015*grain-.06*split-.076*fracture)
  // Pin the central reading to the selected value. Break up the stone
  // outside that reference patch without shifting the chart datum.
  const offset=base*(1-shelf)+relief*shelf*smooth(.12,.34,Math.abs(x)+Math.abs(z))+rim*shelf*(.55*blocks-.47)
  const rock=Math.max(top,smooth(.004,.07,mass),1-smooth(1.25,1.59,limit))
  return [offset,shelf,rock,(1-(.53*split+.28*fracture)*rock)*(.79+.21*rounded)]
}

function shore(T,N){
  const stride=N+1,cell=24/N,count=stride*stride
  const pos=new Float32Array(count*3),form=new Float32Array(count*3),slope=new Float32Array(count*4)
  const index=new Uint32Array(N*N*6),data=new Uint8Array(count*4)
  let p=0
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
    const x=i*cell-12,z=j*cell-12,k=j*stride+i
    const [y,f,rock,occlusion]=relief(x,z)
    pos.set([x,y,z],k*3);form.set([f,rock,occlusion],k*3)
    data[k*4]=clamp(Math.round((y+3)*42.5),0,255)
    data[k*4+1]=Math.round(255*f);data[k*4+2]=Math.round(255*rock);data[k*4+3]=255
    if(i&&j){
      index[p++]=k-stride-1;index[p++]=k-1;index[p++]=k
      index[p++]=k;index[p++]=k-stride;index[p++]=k-stride-1
    }
  }
  // Two slopes are sufficient to relight the changing section in the
  // vertex shader. No mesh allocation or normal rebuild on slider input.
  for(let j=1;j<N;j++)for(let i=1;i<N;i++){
    const k=j*stride+i,s=.5/cell
    slope.set([(pos[3*k+4]-pos[3*k-2])*s,(pos[3*(k+stride)+1]-pos[3*(k-stride)+1])*s,
      (form[3*k+3]-form[3*k-3])*s,(form[3*(k+stride)]-form[3*(k-stride)])*s],4*k)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('profile',new T.BufferAttribute(form,3))
  geo.setAttribute('slope',new T.BufferAttribute(slope,4))
  geo.setIndex(new T.BufferAttribute(index,1))
  const field=new T.DataTexture(data,stride,stride)
  field.magFilter=field.minFilter=T.LinearFilter
  field.needsUpdate=true
  return {geo,field}
}

// Periodic short-wave normals, prefiltered for oblique angles by mipmaps.
// Different wavelengths, rotations and currents break up the long bands.
function windTexture(T){
  const N=256, pixels=new Uint8Array(N*N*4)
  const mask=N-1, h=new Float32Array(N*N)
  for(let cells=8;cells<=128;cells*=2){
    const m=cells-1, gain=8/cells
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const u=x*cells/N,v=y*cells/N,i=Math.floor(u),j=Math.floor(v)
      const a=smooth(0,1,u-i),b=smooth(0,1,v-j)
      h[y*N+x]+=gain*((1-b)*((1-a)*hash(i,j)+a*hash((i+1)&m,j))
                      +b*((1-a)*hash(i,(j+1)&m)+a*hash((i+1)&m,(j+1)&m)))
    }
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=y*N+x
    pixels[i*4]=clamp(128+420*(h[y*N+((x+1)&mask)]-h[y*N+((x-1)&mask)]),0,255)
    pixels[i*4+1]=clamp(128+420*(h[((y+1)&mask)*N+x]-h[((y-1)&mask)*N+x]),0,255)
    pixels[i*4+2]=clamp(135*h[i],0,255);pixels[i*4+3]=255
  }
  const map=new T.DataTexture(pixels,N,N)
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4
  map.needsUpdate=true
  return map
}

const common=/* glsl */`
uniform float shelf,level,clock,day,dusk;
uniform vec3 sun;
uniform sampler2D field;
uniform float span;
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 q){
 vec3 p=fract(vec3(q.xyx)*vec3(.1031,.11369,.13787));
 p+=dot(p,p.yzx+19.19);
 return fract((p.x+p.y)*p.z);
}
float noise(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
}
float heightAt(vec2 p){
 vec2 Y=texture2D(field,.5+p*span).rg;
 return Y.x*6.-3.+shelf*Y.y;
}
vec3 keyColour(){
 return mix(vec3(1.02,.63,.34),vec3(1.02,.954,.839),smoothstep(.025,.7,sun.y));
}
vec3 skyLight(vec3 d){
 float h=sat(d.y),face=pow(sat(dot(d,sun)),4.);
 vec3 horizon=mix(vec3(.186,.268,.345),vec3(.799,.846,.852),day);
 horizon=mix(horizon,vec3(.982,.623,.39),dusk*(.25+.75*face));
 vec3 upper=mix(vec3(.048,.085,.145),vec3(.158,.391,.606),day);
 return mix(horizon,upper,1.-exp(-4.1*h));
}
float swell(vec2 p){
 return .028*sin(dot(p,vec2(1.31,1.12))-clock*2.31)
       +.017*sin(dot(p,vec2(-.97,2.33))-clock*3.12)
       +.011*sin(dot(p,vec2(3.25,.69))+clock*3.47);
}
`

const rockVS=/* glsl */`
uniform float shelf;
attribute vec3 profile;
attribute vec4 slope;
varying vec3 w,n,body;
void main(){
 w=position;
 w.y+=shelf*profile.x;
 body=profile;
 vec2 grad=slope.xy+shelf*slope.zw;
 n=normalize(vec3(-grad.x,1.,-grad.y));
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`

const rockFS=common+/* glsl */`
varying vec3 w,n,body;
uniform sampler2D atlas;
uniform float photo;
vec3 tile(vec2 p,vec2 origin){
 vec2 t=1.-abs(mod(p,2.)-1.);
 return texture2D(atlas,origin+.016+.468*t).rgb;
}
float caustic(vec2 p){
 // Opposing travelling ridges, advected by a longer wave.
 float a=sin(p.x*3.6+p.y*2.1+clock*.72)+.53*sin(p.y*5.1-clock*.74);
 float b=sin(p.y*3.4-p.x*2.8-clock*.59)+.47*sin(p.x*5.9+clock*.77);
 float c=length(vec2(a,b))-.81+.11*sin(a*2.7+b*2.);
 return exp(-17.*abs(c));
}
void main(){
 vec3 N=normalize(n);
 vec3 V=normalize(cameraPosition-w);
 vec3 f=normalize(cross(dFdx(w),dFdy(w)));
 if(f.y<0.)f=-f;
 N=normalize(mix(N,f,.24));
 float water=level+swell(w.xz);
 float depth=water-w.y;
 float wet=smoothstep(-.27,.018,depth);
 float algae=noise(w.xz*1.76+vec2(w.y*3.,2.14));
 vec3 mud=vec3(w.x,w.y-shelf,w.z);
 vec3 u=mud*1.057+.035*algae;
 vec3 weight=pow(abs(N),vec3(5.));weight/=dot(weight,vec3(1.));
 vec3 textureRock=weight.x*tile(u.zy,vec2(0.))+weight.y*tile(u.xz,vec2(0.))+weight.z*tile(u.xy,vec2(0.));
 vec2 p=mud.xz+mud.y*vec2(.825,-.72);
 vec3 shell=tile(p*1.35+.032*algae,vec2(.5));
 vec3 sand=tile(p*1.12,vec2(.5,0.));
 float fine=noise(p*108.);
 float lum=dot(textureRock,vec3(.28,.64,.08));
 lum=mix(.24+fine*.23,lum,photo);
 vec3 basalt=vec3(.147,.146,.139)+vec3(.72,.695,.667)*lum;
 basalt*=mix(vec3(.75,.8,.88),vec3(1.07,1.01,.94),algae);
 float band=1.-smoothstep(1.6,3.2,w.y+.45*algae);
 float tideBand=smoothstep(.2,.77,algae)*band;
 basalt=mix(basalt,shell,photo*tideBand*.82);
 // Encrusting organisms follow the intertidal band, fixed to the rock
 // while the instantaneous waterline travels above and below it.
 float shellValue=dot(shell,vec3(.29,.6,.11));
 float crust=smoothstep(.53,.86,shellValue)*tideBand;
 basalt=mix(basalt,vec3(.87,.805,.665),crust*.76);
 float stain=smoothstep(.54,.96,algae)*band*(1.-N.y*.51);
 basalt*=mix(vec3(1.),vec3(.855,.872,.603),stain);
 float salt=1.-smoothstep(.016,.087,abs(depth+.17+.088*(fine-.5)));
 basalt+=vec3(.06,.046,.027)*salt;
 basalt*=1.-wet*.33;
 vec3 beach=mix(vec3(.67,.59,.46),sand,photo*.68);
 vec3 colour=mix(beach,basalt,body.y);
 vec3 bump=vec3(dFdx(lum),0.,dFdy(lum));
 N=normalize(N+clamp(bump,vec3(-.24),vec3(.24))*body.y*.8);
 float visibility=1.;
 for(int i=0;i<6;i++){
   float r=float(i)+1.,dist=.072*r*r;
   float occluder=heightAt(w.xz+sun.xz*dist)-w.y-sun.y*dist;
   visibility=min(visibility,1.-smoothstep(.028,.12+dist*.11,occluder));
 }
 float lit=max(0.,dot(sun,N))*visibility;
 float direct=smoothstep(-.02,.135,sun.y);
 vec3 fill=mix(vec3(.38,.48,.60),vec3(.608,.698,.763),day)*(.72+.28*N.y);
 colour*=body.z*(fill+keyColour()*lit*direct*.83);
 float grain=pow(sat(dot(N,normalize(V+sun))),mix(9.,82.,wet));
 float grazing=pow(1.-sat(dot(N,V)),3.);
 colour+=direct*grain*keyColour()*visibility*(.067+.35*wet);
 colour+=wet*(.024+.23*grazing)*skyLight(reflect(-V,N));
 if(depth>0.){
   float tidal=caustic(w.xz+sun.xz*depth*.55);
   colour*=1.+direct*lit*tidal*.91*exp(-.27*depth);
 }
 gl_FragColor=vec4(colour,1.);
}`

const lensVS=/* glsl */`
varying vec3 ray;
varying vec2 uv0;
uniform mat4 rays;
void main(){
 uv0=position.xy*.5+.5;
 ray=(rays*vec4(position.xy,-1.,1.)).xyz;
 gl_Position=vec4(position.xy,0.,1.);
}`

const lensFS=common+/* glsl */`
varying vec3 ray;
varying vec2 uv0;
uniform sampler2D stone,depthMap,capillary;
uniform vec3 eye;
uniform vec2 clip,screen;
uniform mat4 world;
float distanceAt(vec2 q){
 float z=texture2D(depthMap,q).r;
 return clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
}
uniform sampler2D reliefMap;
vec3 projectCoast(vec3 d,vec3 sky){
  // Local forward is 28 degrees east of true north. The map has no
  // simulated bumps or image-space displacement along the skyline.
  float b=atan(d.x,-d.z)+.48869219;
  float v=d.y/max(.001,length(d.xz));
  if(b<-.08||b>1.||v<-.005||v>.05)return sky;
  vec4 q=texture2D(reliefMap,vec2((b+.08)/1.08,max(0.,v)*20.));
  if(q.a<.001)return sky;
  vec2 slopes=(q.rg/q.a-.5)*2.;
  float metres=q.b/q.a*16000.;
  // Gentle local relief contrast, leaving the elevations untouched.
  vec3 n=normalize(vec3(slopes.x*2.4,sqrt(max(.04,1.-dot(slopes,slopes))),slopes.y*2.4));
  vec3 L=vec3(.882948*sun.x-.469472*sun.z,sun.y,.469472*sun.x+.882948*sun.z);
  float key=max(0.,dot(n,L))*smoothstep(-.047,.16,L.y);
  float pasture=smoothstep(8100.,9500.,metres)*smoothstep(.44,.59,b);
  vec2 ground=vec2(b*metres,v*metres);
  float cover=.5*noise(ground*.057)+.3*noise(ground*.25)+.2*noise(ground*.013);
  vec3 fern=mix(vec3(.049,.146,.137),vec3(.22,.303,.15),pasture);
  float flank=.53+.86*key+.34*cover+.12*n.y;
  vec3 land=fern*flank*mix(.38,1.,day);
  land+=vec3(.05,.09,.115)*day;
  land+=vec3(.3,.145,.065)*key*dusk;
  float air=sat((metres-1900.)/19400.+.025*(1.-cover)+.075*exp(-v*180.));
  vec3 haze=mix(vec3(.083,.153,.221),vec3(.58,.747,.826),day);
  haze=mix(haze,vec3(.89,.656,.52),dusk*.56);
  return mix(sky,mix(land,haze,air),smoothstep(.03,.97,q.a));
}
vec3 horizon(vec3 d){
 vec3 col=skyLight(d);
 float h=max(d.y,0.),face=sat(dot(d,sun)),light=smoothstep(-.024,.028,sun.y);
 vec2 uv=d.xz/(h+.14)*vec2(1.07,2.13)+clock*vec2(.0032,.0014);
 mat2 gust=mat2(.80,-.60,.60,.80);
 uv=gust*uv*1.44;
 float cloud=.48*noise(uv)+.26*noise(gust*uv*2.18)+.15*noise(uv*4.66)+.08*noise(gust*uv*11.)+.03*noise(uv*22.);
 float cover=smoothstep(.43,.74,cloud)*smoothstep(.0,.105,h);
 vec3 vapour=mix(vec3(.135,.197,.248),vec3(.988,.952,.907),day);
 vapour*=mix(1.,.73,smoothstep(.53,.77,cloud));
 vapour=mix(vapour,vec3(1.,.658,.457),dusk*.53);
 col=mix(col,vapour,cover);
 col+=keyColour()*(.087*pow(face,6.)+.26*pow(face,72.)+1.8*smoothstep(.99990,.99998,face))*light*(1.-cover*.83);
 return projectCoast(d,col);
}
// Directional gravity waves with distance-filtered capillary detail.
vec2 ripple(vec2 p,vec2 dir,float k,float amp,float size){
 return dir*(k*amp*cos(k*dot(p,dir)-clock*sqrt(9.81*k))*(1.-smoothstep(.8,3.6,size*k)));
}
vec3 surf(vec3 d,float path){
 float rayDown=-d.y;
 float reach=(eye.y-level)/max(.0001,rayDown);
 vec2 p=eye.xz+d.xz*reach;
 float swellY=swell(p)*(1.-smoothstep(25.,73.,reach));
 reach=(eye.y-level-swellY)/max(.0001,rayDown);
 p=eye.xz+d.xz*reach;
 vec3 raw=texture2D(stone,uv0).rgb;
 if(path<reach&&path<120.)return raw;
 float column=(path-reach)*rayDown;

 float footprint=reach/(screen.y*max(.018,rayDown));
 vec2 shift=vec2(.22,-.16)*clock;
 float small=noise(p*4.73+shift);
 vec2 wind=vec2(noise(p*vec2(.63,1.29)+shift),noise(p*vec2(2.89,.89)-shift))-.5;
 vec3 ripples=texture2D(capillary,p*vec2(.094,.193)-shift*.19).rgb;
 vec2 tiny=texture2D(capillary,mat2(.327,-.152,.11,.322)*p+shift*.42).rg;
 vec2 chop=texture2D(capillary,p*vec2(.023,.048)+shift*.067).rg;
 vec2 drift=shift*.32;
 vec2 bends=vec2(noise(p*.18+drift),noise(p*.126+38.-drift));
 vec2 a=p+wind*.174+vec2(noise(p*.43),noise(p*.31+38.))*.61+bends*1.65;
 vec2 slope=ripple(a,vec2(.76,.65),1.73,.028,footprint)
           +ripple(a,vec2(-.384,.923),2.52,.017,footprint)
           +ripple(a,vec2(-.979,-.208),3.32,.011,footprint)
           +ripple(a,vec2(.283,.959),6.31,.0046,footprint)
           +ripple(a,vec2(.55,-.835),12.88,.0027,footprint);
 slope+=.163*(ripples.xy-.502)+.109*(tiny-.502)+.148*(chop-.502);
 // Average unresolved chop towards the horizon, keeping only wind streaks.
 float distant=smoothstep(27.,134.,reach);
 vec2 fineSwell=textureLod(capillary,p*vec2(.013,.026)-drift*.22,clamp(log2(max(.125,footprint*1.3)),0.,5.)).rg;
 slope+=.086*(fineSwell-.502)*smoothstep(9.,22.,reach);
 slope*=mix(1.,.47,distant);
 slope+=wind*.083*(1.-smoothstep(.21,.95,footprint));
 slope+=vec2(small-.5,noise(p*7.19-shift)-.5)*.097*(1.-smoothstep(.04,.22,footprint));
 vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
 vec3 refl=reflect(d,N);
 float ndv=sat(dot(N,-d));
 float fresnel=.024+mix(.87,.51,distant)*pow(1.-ndv,4.6);
 vec3 sky=projectCoast(refl,skyLight(refl));
 float radius=max(abs(p.x),abs(p.y));
 float shelfEdge=level+swellY-heightAt(p);
 // Darken the reflection where the reflected ray meets the rock shoulder.
 if(radius<11.&&level<shelf+.58){
   float hit=0.;
   for(int i=1;i<=6;i++){
     float t=.12*float(i*i);
     vec2 q=p+refl.xz*t;
     float cover=heightAt(q)-level-refl.y*t;
     hit=max(hit,smoothstep(.0,.13,cover)*(1.-.082*t));
   }
   sky=mix(sky,vec3(.126,.137,.126)*(.53+.47*day),hit);
 }
 // Refract the real colour/depth pass. Reject samples that would pull
 // a dry silhouette through the waterline.
 vec2 bend=vec2(dot(N,world[0].xyz),dot(N,world[2].xyz));
 vec2 border=min(uv0,1.-uv0);
 float room=smoothstep(.0,.067,min(border.x,border.y));
 vec2 refractUV=uv0-room*bend*vec2(screen.y/screen.x,1.)*(.008+.061*smoothstep(.0,1.4,column));
 refractUV=clamp(refractUV,.001,.999);
 float samplePath=distanceAt(refractUV)*length(ray);
 float accept=smoothstep(0.,.19,(samplePath-reach)*rayDown);
 vec3 bed=mix(raw,texture2D(stone,refractUV).rgb,accept);
 float thickness=mix(column,max(0.,(samplePath-reach)*rayDown),accept);
 float turbidity=.5*noise(p*.135)+.5*noise(p*.049);
 vec3 tint=mix(vec3(.029,.176,.212),vec3(.084,.346,.364),turbidity);
 tint*=mix(vec3(.34,.49,.57),vec3(1.),day);
 vec3 deep=mix(tint,vec3(.08,.227,.293)*(.38+.62*day),smoothstep(14.,66.,reach));
 // Light crosses the water twice. The viewing ray and refracted sun
 // have different path lengths, especially around dawn and low tide.
 float depth=max(thickness,0.);
 float travel=depth*inversesqrt(.44+.56*ndv*ndv);
 float source=depth*inversesqrt(.44+.56*max(0.,sun.y)*max(0.,sun.y));
 float turbidityScale=mix(.82,1.24,turbidity);
 vec3 transmission=exp(-turbidityScale*(travel*vec3(.248,.119,.101)+source*vec3(.165,.071,.048)));
 // Filter the warm seabed return quickly, preserving the cool shelf in shadow.
 deep*=mix(vec3(1.10,1.09,1.045),vec3(.68,.76,.90),smoothstep(.18,3.6,depth));
 vec2 hit=eye.xz+d.xz*min(path,200.);
 transmission*=1.-smoothstep(8.1,11.84,max(abs(hit.x),abs(hit.y)));
 vec3 c=mix(deep,bed,transmission);
 c+=vec3(.0,.063,.066)*smoothstep(.015,.86,travel)*exp(-.19*travel)*day;
 c=mix(c,sky,fresnel);
 float glint=sat(dot(refl,sun));
 float solar=smoothstep(-.01,.08,sun.y);
 c+=keyColour()*solar*(.044*pow(glint,14.)+.22*pow(glint,174.)+2.43*pow(glint,2048.));
 // A narrow rim of spray, feathering out as the swell runs back.
 if(radius<11.9){
   float proximity=max(shelfEdge,0.);
   float foam=noise(p*8.3+wind*1.7-shift);
   float surge=.06+.32*smoothstep(-.041,.049,swellY);
   float line=(1.-smoothstep(.0,surge,proximity))*smoothstep(.27,.76,foam*.44+small*.37+ripples.z*.28);
   float wash=(1.-smoothstep(.015,.31,column))*smoothstep(.52,.83,foam);
   float bubble=smoothstep(.5,.97,noise(p*78.+shift*1.7));
   float width=.24+.12*(small-.5)+.14*sat(.5+9.*swellY);
   float left=heightAt(p-vec2(width,0.)),right=heightAt(p+vec2(width,0.));
   float front=heightAt(p-vec2(0.,width)),back=heightAt(p+vec2(0.,width));
   float bank=smoothstep(.018,.24,abs(left-right)+abs(front-back));
   float ledge=max(max(left,right),max(front,back))-level;
   float churn=smoothstep(-.13,.34,ledge)*smoothstep(.29,.81,foam*.48+ripples.z*.36+small*.31);
   float breakUp=.38+.49*bubble+.22*tiny.x;
   float spray=sat((line*.84+wash*.65+churn*.78)*(.21+.79*bank)*breakUp);
   c=mix(c,vec3(.879,.921,.901)*(.32+.68*day),spray);
 }
 return mix(c,skyLight(d)*vec3(.581,.733,.807),smoothstep(98.,725.,reach)*.89);
}
void main(){
 vec3 d=normalize(ray);
 float path=distanceAt(uv0)*length(ray);
 vec3 colour;
 if(d.y>=-.0001)colour=path<120.?texture2D(stone,uv0).rgb:horizon(d);
 else colour=surf(d,path);
 vec2 q=uv0-.5;
 colour*=1.042-dot(q,q)*.236;
 colour=(colour-.34)*1.055+.34;
 float grain=(hash(gl_FragCoord.xy)-.5)/189.;
 gl_FragColor=vec4(colour+grain,1.);
}`

export async function ledge(T,canvas,signal){
  signal.throwIfAborted()
  const terrain=islands(T,signal).catch(()=>null)
  let image
  try{
    const response=await fetch(new URL('./reef-bed.webp',import.meta.url),{signal})
    if(response.ok)image=await createImageBitmap(await response.blob())
  }catch(e){
    if(signal.aborted)throw e
  }
  if(signal.aborted){image?.close();signal.throwIfAborted()}
  const geometry=await terrain
  if(!geometry){image?.close();throw Error('Measured island mesh unavailable')}
  if(signal.aborted){geometry.dispose();image?.close();signal.throwIfAborted()}
  const small=(canvas.clientWidth||globalThis.innerWidth||1024)<760
  const N=small?240:360
  let renderer
  try{renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'})}
  catch(error){geometry.dispose();image?.close();throw error}
  const skyline=projectIslands(T,renderer,geometry,small)
  const {geo,field}=shore(T,N),capillary=windTexture(T)
  const atlas=image?new T.Texture(image):new T.DataTexture(new Uint8Array([86,78,65,255]),1,1)
  atlas.flipY=false;atlas.anisotropy=4;atlas.needsUpdate=true
  const depth=new T.DepthTexture(1,1,T.UnsignedIntType)
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:depth})
  const land=new T.Scene(),view=new T.Scene()
  const camera=new T.PerspectiveCamera(53,1,.07,130)
  const screenCamera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const U={level:{value:1.8},shelf:{value:1.8},clock:{value:0},day:{value:1},dusk:{value:0},
    sun:{value:new T.Vector3()},screen:{value:new T.Vector2()},rays:{value:new T.Matrix4()},
    clip:{value:new T.Vector2(camera.near,camera.far)},eye:{value:camera.position},world:{value:camera.matrixWorld},
    field:{value:field},span:{value:N/(N+1)/24},atlas:{value:atlas},photo:{value:image?1:0}}
  const landMat=new T.ShaderMaterial({uniforms:U,vertexShader:rockVS,fragmentShader:rockFS})
  const lensMat=new T.ShaderMaterial({uniforms:{...U,stone:{value:target.texture},depthMap:{value:depth},capillary:{value:capillary},reliefMap:{value:skyline.texture}},
    vertexShader:lensVS,fragmentShader:lensFS,depthTest:false,depthWrite:false})
  const quad=new T.PlaneGeometry(2,2)
  const ground=new T.Mesh(geo,landMat),lens=new T.Mesh(quad,lensMat)
  ground.frustumCulled=lens.frustumCulled=false
  land.add(ground);view.add(lens)
  const free=()=>{
    signal.removeEventListener('abort',free)
    landMat.dispose();lensMat.dispose();quad.dispose();geo.dispose()
    skyline.dispose();target.dispose();field.dispose();capillary.dispose();atlas.dispose();image?.close()
    renderer.dispose()
  }
  signal.addEventListener('abort',free,{once:true})
  return function draw({time=0,height=1.85,shelf=1.8,alt=32,az=350,aspect,island=false,yaw=0,pitch=0,zoom=1}){
    if(signal.aborted)return
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!(w>0&&h>0))return
    const portrait=w<h,compact=w<760
    const ratio=Math.min(globalThis.devicePixelRatio||1,compact?1.6:1.35,Math.sqrt((compact?850000:1900000)/(w*h)))
    const W=Math.max(2,Math.round(w*ratio)),H=Math.max(2,Math.round(h*ratio))
    if(U.screen.value.x!==W||U.screen.value.y!==H){
      renderer.setSize(W,H,false);target.setSize(W,H);U.screen.value.set(W,H)
    }
    const angle=alt*Math.PI/180,bearing=(az-28)*Math.PI/180
    U.sun.value.set(Math.sin(bearing)*Math.cos(angle),Math.sin(angle),-Math.cos(bearing)*Math.cos(angle))
    U.clock.value=time;U.level.value=height;U.shelf.value=shelf
    U.day.value=.19+.81*smooth(-8,10,alt)
    U.dusk.value=smooth(-8,-1,alt)*(1-smooth(3,22,alt))
    const ratioView=Number.isFinite(aspect)&&aspect>0?aspect:W/H
    const fov=portrait?61:47
    camera.fov=fov
    const tilt=(portrait?.293:.227)+clamp(pitch,-.15,.32)
    const orbit=clamp(yaw,-.62,.62)
    const distance=Math.max(8.4,5.94/(ratioView*Math.tan(fov*Math.PI/360)))/clamp(zoom,.8,1.45)
    const wet=Math.max(0,height-shelf)
    const above=Math.max(Math.sin(tilt)*distance,1.42+wet*.29,2.05-shelf)
    camera.position.set(Math.sin(orbit)*distance*Math.cos(tilt),shelf+wet*.68+above,Math.cos(orbit)*distance*Math.cos(tilt))
    camera.lookAt(0,shelf+wet*.61,0)
    camera.setViewOffset(W,H,portrait?-W*.07:W*.03,portrait?H*.046:H*.009,W,H)
    if(island){
      // A longer lens aimed at the measured summit. Changing the field of
      // view changes both axes together. Do not stretch the mountain.
      camera.fov=clamp(360/Math.PI*Math.atan(Math.tan(.397)/ratioView)/zoom,10,61)
      const angle=-.122-2*orbit*.37
      const sight=-.135*Math.tan(camera.fov*Math.PI/360)+.4*pitch
      camera.position.set(0,height+2,-12.4)
      camera.lookAt(Math.sin(angle),camera.position.y+sight,-12.4-Math.cos(angle))
      camera.setViewOffset(W,H,0,0,W,H)
    }
    camera.updateMatrixWorld()
    U.rays.value.extractRotation(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
    renderer.setRenderTarget(target)
    try{renderer.render(land,camera)}
    finally{renderer.setRenderTarget(null)}
    renderer.render(view,screenCamera)
  }
}
