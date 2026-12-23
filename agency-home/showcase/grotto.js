// A grotto at dusk, in metres, Y up. You begin inside, where glow-worm lights gather into the word assembl. As you
// leave, the lights stream out under the lip of the cave and lead you over dark water to the yacht.
// The cave is real geometry. Its stone was scanned and its light path traced ahead of time in Blender (see
// grotto/README.md), so the browser only has to show it. Water, reflections, glow and yacht are drawn live.
import * as T from 'three'

const tau=Math.PI*2
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const lerp=(a,b,k)=>a+(b-a)*k
const base=new URL('./grotto/',import.meta.url).pathname,stamp='?v=2'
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
// Wind waves: a tileable patch of slopes from ninety directional waves, sampled at three scales.
function waves(){
 const n=256,out=new Float32Array(n*n*4),half=new Uint16Array(n*n*4)
 let seed=41;const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const sine=new Float32Array(1024);for(let i=0;i<1024;i++)sine[i]=Math.sin(i*tau/1024)
 for(let w=0;w<90;w++){
  const k=2+34*rand()**1.7,a=(rand()+rand()+rand()-1.5)*1.25+1.1
  const u=Math.round(k*Math.cos(a)),v=Math.round(k*Math.sin(a)),kk=Math.hypot(u,v)
  if(kk<1.5)continue
  const amp=1/kk**.62,phase=Math.floor(rand()*1024)
  for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
   const s=sine[((u*x+v*y)*4+phase)&1023]*amp
   out[i]+=s*u/kk;out[i+1]+=s*v/kk;out[i+2]+=sine[((u*x+v*y)*4+phase+256)&1023]*amp/kk*6
  }
 }
 let e=0;for(let i=0;i<out.length;i+=4)e+=out[i]**2+out[i+1]**2
 const scale=1/Math.sqrt(e/(n*n))
 for(let i=0;i<out.length;i+=4){
  half[i]=T.DataUtils.toHalfFloat(out[i]*scale);half[i+1]=T.DataUtils.toHalfFloat(out[i+1]*scale)
  half[i+2]=T.DataUtils.toHalfFloat(out[i+2]*scale);half[i+3]=T.DataUtils.toHalfFloat(1)
 }
 const map=new T.DataTexture(half,n,n,T.RGBAFormat,T.HalfFloatType)
 map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=map.needsUpdate=true
 return map
}
const place=`
 varying vec3 P;varying vec2 st;
 void main(){st=uv;P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`
const skyShader=`
 varying vec3 P;uniform sampler2D map;uniform float turn;
 void main(){
  vec3 r=normalize(P-cameraPosition);
  float lon=atan(r.x,-r.z)/3.14159265*180.,lat=asin(r.y)/3.14159265*180.;
  gl_FragColor=vec4(texture2D(map,vec2((lon+turn+100.)/200.,(max(lat,0.)+2.)/72.)).rgb,1.);
 }`
const islands=`
 varying vec3 P;varying vec2 st;uniform sampler2D map;uniform float air,sunward;
 void main(){
  if(P.y<-.4)discard;
  vec4 c=texture2D(map,st);c.a*=1.-smoothstep(.95,.985,st.y);if(c.a<.02)discard;
  vec3 r=normalize(P-cameraPosition);
  vec3 haze=mix(vec3(.105,.165,.215),vec3(.60,.50,.375),exp(-abs(r.x/max(-r.z,.1)-sunward)*2.7));
  float foot=1.-smoothstep(0.,60.,P.y);
  vec3 col=mix(c.rgb*vec3(.10,.17,.19)+vec3(.012,.03,.04),haze,min(.94,air+.26*foot));
  gl_FragColor=vec4(col*c.a,c.a);
 }`
const caveVertex=`
 attribute float lit;varying vec3 P;varying vec2 st;varying float worm;
 void main(){st=uv;worm=lit;P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`
const caveShader=`
 varying vec3 P;varying vec2 st;varying float worm;
 uniform sampler2D map,lens,grain;uniform float clock,energy,lamp;uniform vec3 lampA,lampB;
 float focus(vec2 p,float t){
  float u=texture2D(lens,p*.115+vec2(.019,-.014)*t).r;
  float v=texture2D(lens,mat2(.91,.42,-.42,.91)*p*.142+vec2(-.021,.017)*t).r;
  return u*.5+v*.4+2.4*u*v;
 }
 void main(){
  if(P.y<0.&&(cameraPosition.y>0.||P.y<-.6))discard;
  vec3 c=texture2D(map,st).rgb;c=pow(c,vec3(2.2));
  // Fine grain keeps the stone crisp when you pass close to it.
  float g=texture2D(grain,st*vec2(31.,27.)).r*.55+texture2D(grain,st*vec2(83.,71.)).g*.45;
  c*=(.62+.80*g)*mix(.55,1.,smoothstep(-5.,5.,P.z));
  // Light thrown up off the ripples, running over the lower walls.
  float reach=exp(-max(P.y,0.)*.24)*smoothstep(17.,-2.,P.z);
  float web=focus(vec2(P.z*1.1+P.x*.5,P.y*1.35+P.x*.2)*1.25,clock*1.15);
  c+=c*vec3(.62,1.12,1.)*web*reach*.55;
  // Glow-worm light on the stone round each colony.
  float breathe=.82+.18*sin(clock*.7+P.x*.5+P.z*.3);
  c+=(c*3.+vec3(.0002,.0016,.0014))*vec3(.22,.95,.74)*worm*(.8+energy*1.4)*breathe;
  // The word is a lamp too. It lights the rock nearest it and dies as the lights leave.
  vec3 ab=lampB-lampA;float along=clamp(dot(P-lampA,ab)/max(dot(ab,ab),.001),0.,1.);
  vec3 off=P-lampA-ab*along;
  c+=c*vec3(.50,1.,.88)*lamp*(5.2+energy*3.)/(1.+dot(off,off)*.24);
  gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.);
 }`
const wormVertex=`
 attribute vec3 seed;attribute vec4 word;attribute vec2 mark;
 uniform vec2 viewport,pointer;uniform float clock,energy,pointScale,gather,leave,below,outside,bead;
 varying vec3 tint;varying vec2 radii;varying float set;
 void main(){
  // Each light leaves its place on the roof, swings down over the water and settles into a letter.
  float k=word.w*smoothstep(0.,1.,clamp(gather*1.5-seed.x*.5,0.,1.));
  // On the way out it lets go again and joins a stream of lights running low over the sea towards the boat.
  float go=word.w*smoothstep(0.,1.,clamp(leave*1.7-seed.y*.7,0.,1.));
  vec3 rest=position,goal=word.xyz;
  float run=fract(seed.x*7.31+clock*.006);
  vec3 stream=vec3(mix(-.6,23.,run*run)+(seed.z-.5)*mix(2.6,21.,run)+.5*sin(clock*.31+seed.y*30.),
   .16+2.1*seed.y*seed.y*mix(1.,1.7,run)+.12*sin(clock*.7+seed.x*40.),mix(5.,-104.,run)+.6*cos(clock*.27+seed.z*30.));
  vec3 q=mix(rest,goal,k);
  float fly=sin(k*3.14159);
  float turn=clock*1.1+seed.y*6.28+k*5.;
  q+=fly*vec3(cos(turn)*(1.1+1.6*seed.z),-1.3*seed.x+.7*sin(turn*.8),sin(turn)*(1.+1.4*seed.y));
  q=mix(q,stream,go);q+=sin(go*3.14159)*vec3(.9*(seed.z-.5),.5*seed.x,0.);
  vec4 clip=projectionMatrix*viewMatrix*vec4(q,1.);
  // Settled lights are pinned to the picture, so the word stays exactly on its drawing.
  float D=6.4,pin=smoothstep(.72,1.,k)*(1.-smoothstep(0.,.12,go))*(1.-below);
  clip=mix(clip,vec4(mark*D,projectionMatrix[3][2]-projectionMatrix[2][2]*D,D),pin);
  vec2 d=clip.xy/clip.w-pointer;d.x*=viewport.x/viewport.y;
  float push=exp(-dot(d,d)*30.)*k*(1.-go);
  clip.xy+=normalize(d+1e-4)*push*.05*clip.w;
  if(word.w<.5&&outside>.5)clip=vec4(2.,2.,2.,1.);
  gl_Position=clip;
  float nearLight=clamp(11./max(2.,clip.w),.42,2.1);
  float sweep=pow(.5+.5*sin(q.x*.8+q.z*.35-clock*1.5),8.);
  float pulse=.8+.2*sin(clock*(.87+.63*seed.y)+seed.x*28.)+.45*sweep;
  float flash=pow(max(0.,cos(clock*(.76+.43*seed.y)+seed.y*37.)),17.);
  float hero=pow(seed.z,6.),still=k*(1.-go);
  float core=(.62+.3*seed.y+.8*hero+.2*flash)*sqrt(nearLight)*pointScale;
  core=mix(core,(.60+.55*seed.y+1.25*hero+.9*flash*step(.4,seed.z))*pointScale*bead,still);
  core=clamp(core,.55,3.4);
  gl_PointSize=clamp(core*(8.+9.*max(hero,still*flash*step(.4,seed.z)*.7)),5.,54.);
  hero=max(hero,still*flash*step(.4,seed.z)*.7);radii=vec2(gl_PointSize/core,hero);
  tint=mix(vec3(.30,.86,.92),vec3(.34,1.,.80),seed.x);
  tint=mix(tint,vec3(.94,1.,.97),.4*hero+.3*sweep+.42*still);
  set=still;
  tint*=pulse*(.5+.6*seed.y+.4*hero+.5*flash+energy+.45*still)*min(1.,1.28*nearLight)*(1.+.6*fly);
 }`
const wormShader=`
 varying vec3 tint;varying vec2 radii;varying float set;
 void main(){
  vec2 d=(gl_PointCoord-.5)*radii.x;float r=dot(d,d);
  float pin=1.-smoothstep(.09,1.45,r);
  vec3 c=tint*(.26*exp(-.42*r)*(1.-.6*set)+(.035+.083*radii.y)*exp(-.075*r)*(1.-.62*set));
  vec2 spike=exp(-abs(d)*vec2(7.,8.));
  c+=tint*max(spike.x,spike.y)*exp(-r*.077)*radii.y*.5;
  c+=pin*(tint*1.76+vec3(.62)*tint.g);
  gl_FragColor=vec4(c,1.);
 }`
const water=`
 varying vec3 P;varying vec2 st;
 uniform sampler2D reflected,waves,lens,sand,grain;
 uniform vec3 sunAt;
 uniform vec2 viewport;uniform vec4 taps[5];uniform vec3 mooring;
 uniform float clock,yaw,underway,fine,lamp;
 float bell(float x){return exp(-x*x);}
 vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
 float focus(vec2 p,float t){
  float u=texture2D(lens,p*.115+vec2(.019,-.014)*t).r;
  float v=texture2D(lens,mat2(.91,.42,-.42,.91)*p*.142+vec2(-.021,.017)*t).r;
  return u*.5+v*.4+2.4*u*v;
 }
 void main(){
  vec2 pix=gl_FragCoord.xy/viewport,p=P.xz;
  vec3 V=cameraPosition-P;float dist=length(V);V/=dist;
  // Three octaves of wind waves over a slow swell. Slopes that a pixel can no longer hold become roughness.
  float t=clock;
  float gust=texture2D(grain,p*.0021+vec2(t*.0011,-t*.0007)).r*.6+texture2D(grain,p*.0063-vec2(t*.002,t*.0011)).g*.4;
  float wind=.62+.76*smoothstep(.33,.68,gust);
  vec2 a=texture2D(waves,p/31.+vec2(.011,.019)*t).xy;
  vec2 b=texture2D(waves,mat2(.86,.5,-.5,.86)*p/11.3+vec2(-.026,.041)*t).xy;
  vec2 c=texture2D(waves,mat2(.64,-.77,.77,.64)*p/3.7+vec2(.05,.083)*t).xy;
  vec2 d=texture2D(waves,mat2(.95,.3,-.3,.95)*p/1.13+vec2(-.11,.16)*t).xy;
  float far=smoothstep(20.,190.,dist);
  vec2 slope=.034*a+wind*(.045*b+.04*c+.026*d*(1.-far));
  slope+=.011*vec2(cos(dot(p,vec2(.21,.43))-t*1.1),cos(dot(p,vec2(-.33,.52))-t*1.27));
  float rough=.012+wind*.075*far+.02;
  float ring=0.;
  for(int i=0;i<5;i++){
   float age=clock-taps[i].z;
   if(age>0.&&age<4.){
    vec2 q=p-taps[i].xy;float r=length(q),e=r-age*2.4;
    float w=sin(e*9.)*bell(e*1.1)*exp(-age*1.1)*taps[i].w;
    slope+=q/max(r,.05)*w*.17;ring+=abs(w);
   }
  }
  vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
  float facing=max(dot(N,V),.015);
  float F=.02+.98*pow(1.-facing,5.*exp(-2.69*rough))/(1.+22.7*pow(rough,1.5));
  // Reflection: the same land, sky and boat from below the surface, smeared upright where the chop is unresolved.
  vec2 uv=vec2(pix.x,1.-pix.y)+vec2(-slope.x*.34,slope.y*.55)*(1.-.45*far);
  vec3 R=vec3(0.);
  float smear=.006+.034*rough*8.*far;
  R+=lin(texture2D(reflected,clamp(uv,.002,.998)).rgb)*.4;
  R+=lin(texture2D(reflected,clamp(uv+vec2(.0014,smear),.002,.998)).rgb)*.35;
  R+=lin(texture2D(reflected,clamp(uv+vec2(-.0014,smear*2.4),.002,.998)).rgb)*.25;
  // Below: sunlight comes in under the lip of the cave and turns the whole pool turquoise. Red goes first, then green.
  float inside=smoothstep(-9.,15.,p.y),shoal=texture2D(grain,p*.0061).r*.6+texture2D(grain,p*.017).g*.4;
  float deep=mix(mix(3.4,9.5,smoothstep(-6.,-70.,p.y)),2.3,inside)+2.6*(shoal-.5);
  vec3 ray=refract(-V,N,.752);
  float down=max(-ray.y,.32);
  vec2 floorAt=p+ray.xz/down*min(deep,9.);
  vec3 grains=lin(texture2D(sand,floorAt/7.3).rgb);
  float near=1.-smoothstep(16.,70.,dist);
  float day=mix(1.,.085,smoothstep(-6.,17.,p.y));
  float dusk=.085;
  vec3 bottom=vec3(.62,.74,.62)*mix(1.,.62+1.35*grains.g,exp(-deep*.2));
  bottom*=.8+near*exp(-deep*.13)*1.15*focus(floorAt,t);
  float path=deep*(1.+1./down);
  vec3 through=exp(-vec3(.36,.062,.047)*path);
  vec3 body=vec3(.0022,.0145,.0185)*(1.-exp(-.2*path));
  vec3 under=bottom*through*.86*day*dusk+body;
  float grotto=smoothstep(17.,-1.,p.y)*smoothstep(-34.,-3.,p.y);
  under+=vec3(.0008,.012,.0105)*grotto*(.45+1.1*focus(floorAt*.8,t*.8))*(.75+.5*shoal)*(1.+2.2*lamp);
  under*=1.+1.7*dot(slope,vec2(.3,-.8));
  vec3 col=mix(under,R,F);
  float lace=texture2D(grain,p*.031+vec2(0.,t*.012)).r*.6+texture2D(grain,p*.09).g*.4;
  float foam=0.,sun=.17;
  // The low sun, scattered into a path of glints wherever a wave faces it. The cave walls block it.
  vec3 H=normalize(V+sunAt);vec2 want=vec2(-H.x,-H.z)/max(H.y,.05);
  float open=smoothstep(.10,.34,dot(R,vec3(.3,.6,.1)));
  float spread=.0016+.012*far*far+.0009;
  vec2 miss=want-slope*1.55;
  float path2=exp(-dot(miss,miss)/(2.*spread))*open;
  col+=vec3(1.,.74,.44)*path2*(1.4+3.*far)*F*.62;
  // Hull contact, bow wave and wake.
  vec2 q=p-mooring.xz,hull=vec2(dot(q,vec2(cos(yaw),sin(yaw))),dot(q,vec2(-sin(yaw),cos(yaw))));
  float ringed=length(hull/vec2(10.35,2.8))+.05*(b.x+c.y)*.4;
  col*=mix(1.,.5+.5*smoothstep(.82,1.5,ringed),.85);
  foam+=bell((ringed-1.01)*24.)*(.16+.3*lace);
  float aft=-hull.x-7.5,along=smoothstep(-1.,3.,aft)*(1.-smoothstep(4.,46.,aft));
  float edge=abs(hull.y)-2.1-.19*aft+.5*b.x;
  foam+=min(underway,1.)*along*(bell(edge/(.42+.045*max(aft,0.)))*(.35+.9*lace)+.42*bell(hull.y/(1.9+.07*max(aft,0.)))*smoothstep(.36,.6,lace));
  foam+=ring*.1;
  col=mix(col,vec3(.93,.96,.97)*sun,clamp(foam,0.,.94));
  // Glints where a facet turns to the bright cloud.
  float glint=pow(max(0.,d.x*.32+c.y*.3-.52),2.)*(1.-far)*wind;
  col+=vec3(.55,.72,.80)*glint*.10;
  vec3 air=mix(vec3(.012,.026,.040),vec3(.30,.205,.110),exp(-abs(-V.x/max(V.z,.1)+sunAt.x/sunAt.z)*2.7));
  col=mix(col,air,1.-exp(-.0011*max(0.,dist-70.)));
  gl_FragColor=vec4(pow(max(col,0.),vec3(1./2.2)),1.);
 }`
export function grotto(canvas,low){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:!low||devicePixelRatio<1.5,powerPreference:'high-performance'})
 let failed=false,h=1,w=1
 renderer.debug.onShaderError=(gl,program,vert,frag)=>{
  failed=true;console.error(gl.getShaderInfoLog(vert),gl.getShaderInfoLog(frag),gl.getProgramInfoLog(program))
 }
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(54,1,.08,4200)
 const mirrored=cam.clone(),mirror=new T.WebGLRenderTarget(1,1)
 const {tex,rand}=field(),viewport=new T.Vector2()
 const taps=Array.from({length:5},()=>new T.Vector4(0,0,-10,0))
 const berth=new T.Vector3(26,0,-90)
 const bearing=innerWidth<innerHeight?5:14,lon=bearing*Math.PI/180,el=9*Math.PI/180
 const sunAt=new T.Vector3(Math.sin(lon)*Math.cos(el),Math.sin(el),-Math.cos(lon)*Math.cos(el))
 let vessel,mirrorStamp=-1,seen='',cursor=0,cave=null,worms=null,rows=0,cols=0,wordFor=''
 const loader=new T.TextureLoader(),size=low?'-m':''
 const arrive=()=>{mirrorStamp=-1;canvas.dispatchEvent(new Event('mineral'))}
 const owned=[]
 let waiting=0
 function picture(name,set){
  waiting++
  const map=loader.load(base+name+stamp,()=>{waiting--;arrive()},undefined,()=>{waiting--;if(/^(cave|sky)/.test(name))failed=true})
  map.anisotropy=Math.min(low?4:8,renderer.capabilities.getMaxAnisotropy())
  set?.(map);owned.push(map);return map
 }
 const lens=lensMap(),slopes=waves()
 const uniforms={waves:{value:slopes},lens:{value:lens},grain:{value:tex},reflected:{value:mirror.texture},viewport:{value:viewport},
  sand:{value:picture('sand.webp',m=>{m.wrapS=m.wrapT=T.RepeatWrapping})},sunAt:{value:sunAt},energy:{value:0},pointScale:{value:1},gather:{value:0},leave:{value:0},below:{value:0},outside:{value:0},lamp:{value:0},bead:{value:1},lampA:{value:new T.Vector3()},lampB:{value:new T.Vector3(1,0,0)},pointer:{value:new T.Vector2(9,9)},
  taps:{value:taps},mooring:{value:berth.clone()},yaw:{value:0},underway:{value:0},clock:{value:0},fine:{value:1}}
 const plain=m=>{m.generateMipmaps=false;m.minFilter=T.LinearFilter}
 const dome=new T.Mesh(new T.SphereGeometry(3600,48,24),new T.ShaderMaterial({vertexShader:place,fragmentShader:skyShader,side:T.BackSide,depthWrite:false,
  uniforms:{turn:{value:14-bearing},map:{value:picture('sky.webp',plain)}}}))
 dome.renderOrder=-3;dome.frustumCulled=false;scene.add(dome)
 // Soft islands, a long way off, in two depths of haze.
 const isles=picture('isles.webp',m=>{m.premultiplyAlpha=false})
 for(const [far,shift,air,high,order] of [[2300,-19,.56,1.5,-2],[1250,9,.24,.9,-1]]){
  const pos=[],uv=[],faces=[],n=48
  for(let j=0;j<2;j++)for(let i=0;i<n;i++){
   const u=i/(n-1),a=(lerp(-74,74,u)+shift)*Math.PI/180
   pos.push(far*Math.sin(a),(j?-1.2:10)*Math.PI/180*far*high,-far*Math.cos(a));uv.push(u,1-j)
   if(i&&j){const k=n+i;faces.push(k-n-1,k-1,k,k-n-1,k,k-n)}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(faces)
  const m=new T.Mesh(g,new T.ShaderMaterial({vertexShader:place,fragmentShader:islands,uniforms:{map:{value:isles},air:{value:air},sunward:{value:Math.tan(lon)}},side:T.DoubleSide,transparent:true,depthWrite:false,premultipliedAlpha:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}))
  m.renderOrder=order;m.frustumCulled=false;scene.add(m)
 }
 const lake=new T.Mesh(new T.PlaneGeometry(7000,7000).rotateX(-Math.PI/2),new T.ShaderMaterial({vertexShader:place,fragmentShader:water,uniforms}))
 lake.renderOrder=1;scene.add(lake)
 const stoneMap=picture('cave'+size+'.webp')
 const read=async name=>(await fetch(base+name+stamp)).arrayBuffer()
 const ready=Promise.all([fetch(base+'cave.json'+stamp).then(r=>r.json()),read('cave'+size+'.bin'),read('worms.bin')]).then(([info,shell,roof])=>{
  ({cols,rows}=info[low?'phone':'desk'])
  const n=cols*rows,xyz=new Int16Array(shell,0,n*3),lit=new Uint8Array(shell,n*6,n),pos=new Float32Array(n*3),uv=new Float32Array(n*2),light=new Float32Array(n),faces=[]
  for(let i=0;i<n*3;i++)pos[i]=xyz[i]/800
  for(let j=0,k=0;j<rows;j++)for(let i=0;i<cols;i++,k++){
   uv[2*k]=i/(cols-1);uv[2*k+1]=1-j/(rows-1);light[k]=lit[k]/255
   if(i&&j&&Math.max(pos[3*k+1],pos[3*(k-1)+1],pos[3*(k-cols)+1])>-.9)faces.push(k-cols-1,k-1,k,k-cols-1,k,k-cols)
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setAttribute('lit',new T.BufferAttribute(light,1));g.setIndex(faces)
  cave=new T.Mesh(g,new T.ShaderMaterial({vertexShader:caveVertex,fragmentShader:caveShader,side:T.DoubleSide,uniforms:{map:{value:stoneMap},lens:uniforms.lens,grain:uniforms.grain,clock:uniforms.clock,energy:uniforms.energy,lamp:uniforms.lamp,lampA:uniforms.lampA,lampB:uniforms.lampB}}))
  cave.frustumCulled=false;scene.add(cave)
  const homes=new Int16Array(roof),all=homes.length/3,count=low?Math.min(all,3000):all
  const place=new Float32Array(count*3),seeds=new Float32Array(count*3)
  for(let i=0;i<count*3;i++){place[i]=homes[i]/800;seeds[i]=rand()}
  const s=new T.BufferGeometry();s.setAttribute('position',new T.BufferAttribute(place,3));s.setAttribute('seed',new T.BufferAttribute(seeds,3));s.setAttribute('word',new T.BufferAttribute(new Float32Array(count*4),4));s.setAttribute('mark',new T.BufferAttribute(new Float32Array(count*2),2))
  worms=new T.Points(s,new T.ShaderMaterial({uniforms,vertexShader:wormVertex,fragmentShader:wormShader,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  worms.frustumCulled=false;worms.renderOrder=5;scene.add(worms);wordFor='';arrive()
 }).catch(e=>{console.error(e);failed=true})
 // The glow at the mouth: sunlight blooming and fanning out through the damp air, laid over the picture.
 const flare=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthTest:false,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
  uniforms:{at:{value:new T.Vector2()},amount:{value:0},rays:{value:0},aspect:{value:1},clock:uniforms.clock,grain:uniforms.grain},
  vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 q;uniform vec2 at;uniform float amount,rays,aspect,clock;uniform sampler2D grain;
   void main(){
    vec2 d=(q-at)*vec2(aspect,1.);float r=length(d),a=atan(d.y,d.x);
    float fan=texture2D(grain,vec2(a*.034,clock*.0014)).r*.55+texture2D(grain,vec2(a*.083+.3,-clock*.002)).g*.45;
    fan=smoothstep(.30,.80,fan);
    vec3 c=vec3(1.,.72,.46)*.13*exp(-r*2.6)+vec3(.62,.80,.78)*fan*exp(-r*1.5)*.05*rays*smoothstep(.05,.45,r);
    gl_FragColor=vec4(c*amount,1.);
   }`}))
 flare.renderOrder=20;flare.frustumCulled=false;scene.add(flare)
 // The word, from the same drawing as the logo in the header, strung with lights at an even spacing.
 function spell(){
  const el=document.querySelector('[data-wordmark]'),svg=el?.querySelector('svg')
  if(!el||!svg||!worms)return
  let x=0,y=0;for(let e=el;e&&e!==document.body;e=e.offsetParent){x+=e.offsetLeft;y+=e.offsetTop}
  const key=[x,y,el.offsetWidth,el.offsetHeight,w,h].join()
  if(key===wordFor)return
  wordFor=key
  const lines=[],mark=worms.geometry.attributes.mark
  for(const p of svg.querySelectorAll('path')){
   if(p.getAttribute('stroke')==='none')continue
   const shifts=p.id==='word-s'?[0,28.7]:[0]
   for(const s of shifts)lines.push([p,s,p.getTotalLength()])
  }
  const total=lines.reduce((s,l)=>s+l[2],0),word=worms.geometry.attributes.word,all=word.count,count=Math.min(Math.round(all*.6),Math.round(el.offsetWidth*(low?2.1:2.9)),2400)
  uniforms.bead.value=Math.max(.6,Math.min(1,Math.sqrt(el.offsetWidth/820)))
  pose(0,0,0,0,0,-1,0,0);cam.updateMatrixWorld()
  const D=6.4,o=cam.position.clone(),v=new T.Vector3()
  const pick=[...Array(all).keys()];for(let i=all-1;i>0;i--){const j=Math.floor(rand()*(i+1));[pick[i],pick[j]]=[pick[j],pick[i]]}
  word.array.fill(0)
  let line=0,left=lines[0][2],at=0
  const step=total/count
  for(let i=0;i<count;i++){
   while(at>left&&line<lines.length-1){at-=left;left=lines[++line][2]}
   const q=lines[line][0].getPointAtLength(at),u=q.x+lines[line][1]+(rand()-.5)*.8*(1+3*(i%7===0)),r=q.y+(rand()-.5)*.8*(1+3*(i%7===0))
   at+=step
   const X=(x+u/209*el.offsetWidth)/w*2-1,Y=1-(y+(r+1)/48*el.offsetHeight)/h*2
   v.set(X,Y,.5).unproject(cam).sub(o)
   v.multiplyScalar(D/-v.z).add(o)
   const k=pick[i]*4;word.array[k]=v.x;word.array[k+1]=v.y;word.array[k+2]=v.z+(rand()-.5)*.2;word.array[k+3]=1;mark.array[pick[i]*2]=X;mark.array[pick[i]*2+1]=Y
  }
  for(const[X,out]of[[x,uniforms.lampA.value],[x+el.offsetWidth,uniforms.lampB.value]]){
   out.set(X/w*2-1,1-(y+el.offsetHeight*.5)/h*2,.5).unproject(cam).sub(o);out.multiplyScalar(D/-out.z).add(o)
  }
  word.needsUpdate=mark.needsUpdate=true
 }
 const aspectOf=()=>w/h
 const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),0)
 function resize(width,height,quality=1){
  w=width;h=height
  const dpr=Math.min(Math.max(quality>=.91?1:quality,devicePixelRatio*quality*Math.min(2,window.visualViewport?.scale||1)),low?2.2:2,Math.sqrt((low?1500000:3920000)/(w*h)))
  renderer.setDrawingBufferSize(w,h,dpr);renderer.getDrawingBufferSize(viewport)
  uniforms.pointScale.value=Math.max(.93,dpr*.9)
  const ratio=low?.5:.6
  mirror.setSize(Math.round(viewport.x*ratio),Math.round(viewport.y*ratio));mirrorStamp=-1
 }
 function point(u,v){uniforms.pointer.value.set(u==null?9:2*u-1,u==null?9:1-2*v)}
 function disturb(u,v,amount){
  ray.setFromCamera(new T.Vector2(2*u-1,1-2*v),cam)
  const p=ray.ray.intersectPlane(plane,new T.Vector3())
  if(p&&p.distanceTo(cam.position)<60)taps[cursor++%5].set(p.x,p.z,uniforms.clock.value,amount)
 }
 function moor(factory){vessel??=factory(scene,renderer,low,berth);mirrorStamp=-1}
 function depart(){vessel?.dispose();vessel=null}
 let line=.5
 function pose(t,p,dx,dy,arrival,progress,orbit,elevation){
  const aspect=aspectOf(),portrait=aspect<=1
  const travel=smooth(p/.83),approach=smooth((p-.44)/.56),pass=smooth((progress+.18)/.51),skim=smooth((progress-.22)/.28)
  cam.fov=portrait?lerp(66,54,smooth(p/.6)):54
  const ratio=2*Math.tan(cam.fov*Math.PI/360),start=portrait?25:23,side=portrait?-1.2:-1
  const distance=portrait?Math.max(26,23.8/aspect):Math.max(20.5,35/aspect)
  const z=lerp(lerp(start+arrival*1.6+.1*Math.sin(t*.44),-15,travel),berth.z+distance+7-9*pass-8*skim,approach)
  const height=lerp(lerp(2.83+dy*.8,1.75,smooth(p*1.8)),4.6+pass*3.3+elevation*12,approach)
  const slide=lerp(side+dx*2.2,-.4,smooth(p*1.5))+.3*Math.sin(travel*Math.PI*2)
  cam.position.set(lerp(slide,berth.x,smooth((p-.52)/.389)),lerp(height,1.05,skim)+Math.sin(t*.7)*.03,z)
  cam.aspect=aspect
  const horizon=lerp(portrait?.56:.60,portrait?.378:.48,smooth(p*1.6))
  line=lerp(horizon,(portrait?.344:.461)-(height-2.34)/Math.max(12,z-berth.z)/ratio,approach)
  const off=(.5-line+.02*arrival)*(1-skim),pan=portrait?0:-.145*approach*(1-skim)
  cam.rotation.x=-1.488*skim
  cam.setViewOffset(w,h,pan*w,off*h,w,h);cam.updateMatrixWorld()
  mirrored.copy(cam);mirrored.position.y=-cam.position.y;mirrored.rotation.x=-cam.rotation.x
  mirrored.setViewOffset(w,h,pan*w,-off*h,w,h)
  return {portrait,approach,pass,skim,z}
 }
 const spot=new T.Vector3()
 function draw(t,p,dx,dy,glow,progress=-1,orbit=0,elevation=0,paint=0,arrival=0){
  spell()
  const {portrait,approach,pass,skim,z}=pose(t,p,dx,dy,arrival,progress,orbit,elevation)
  const run=smooth((p-.3)/.61),angle=.182+.246*run+.275*approach-.49*pass+orbit+.012*Math.sin(t*.29)
  const within=z>-6.4
  if(cave)cave.visible=within
  if(worms)worms.visible=skim<.9
  uniforms.outside.value=within?0:1
  uniforms.gather.value=(1-arrival)**1.4
  uniforms.leave.value=smooth((p-.03)/.24)
  uniforms.lamp.value=uniforms.gather.value**3*(1-smooth((p-.02)/.13))
  uniforms.energy.value=glow*.6
  uniforms.yaw.value=angle
  const away=1-run,anchor=uniforms.mooring.value.copy(berth),reach=portrait?74:118
  anchor.x-=away*reach;anchor.z-=reach*away*(.3-.135*away)
  uniforms.underway.value=4*run*away
  vessel?.update(t,angle,paint,anchor,p>.2&&skim<.93)
  uniforms.clock.value=t
  // Eyes adjusting: the light swells as you pass under the lip, then settles.
  spot.copy(sunAt).multiplyScalar(3000).add(cam.position).project(cam)
  const f=flare.material.uniforms
  f.at.value.set(spot.x,spot.y);f.aspect.value=w/h
  f.rays.value=clamp((z+8)/10)
  f.amount.value=(1-skim)*(1-.35*approach)
  const key=[orbit,elevation,paint,p+progress].join()
  if(skim<.9&&(seen!==key||mirrorStamp<0||t-mirrorStamp>(low?.08:.045))){
   seen=key
   const floor=Math.floor(mirror.height*Math.max(0,line-.13-2*skim))
   mirror.scissor.set(0,floor,mirror.width,mirror.height-floor);mirror.scissorTest=floor>0
   lake.visible=flare.visible=false;renderer.setRenderTarget(mirror)
   const needsShadow=renderer.shadowMap.needsUpdate,full=uniforms.pointScale.value;renderer.shadowMap.needsUpdate=false
   uniforms.pointScale.value=full*.62
   uniforms.below.value=1;vessel?.reflect(true);renderer.render(scene,mirrored);vessel?.reflect(false);uniforms.below.value=0
   uniforms.pointScale.value=full
   renderer.shadowMap.needsUpdate=needsShadow;renderer.setRenderTarget(null)
   lake.visible=flare.visible=true;mirrorStamp=t
  }
  renderer.render(scene,cam)
  if(failed)throw new Error('Grotto unavailable')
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
  depart();veil.geometry.dispose();veil.material.dispose()
  scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose?.()})
  for(const m of owned)m.dispose()
  slopes.dispose();lens.dispose();tex.dispose();mirror.dispose();renderer.dispose()
 }
 return {draw,resize,disturb,point,dispose,moor,depart,renderer,surface,ready,get settled(){return waiting===0&&!!cave}}
}
