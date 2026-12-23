// The opening: a clear night on still water, in metres, Y up. You begin just inside a sea cave and look out at the real
// sky over the Hauraki Gulf. Stars leave their places and set the word assembl. As you scroll they go home, and you
// glide out over the water to the yacht.
// Real: the stars (HYG catalogue, see ../tools/night/sky.mjs) and the stone (scanned). Drawn live: everything else.
// Light is kept linear and unclipped until the last pass, so lamps and stars bloom the way they do in a lens.
import * as T from 'three'

const tau=Math.PI*2
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const lerp=(a,b,k)=>a+(b-a)*k
const base=new URL('./',import.meta.url).pathname,stamp='?v=1'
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
 return {tex,rand}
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
const flat=()=>{const m=new T.DataTexture(new Uint8Array([128,128,128,128]),1,1);m.needsUpdate=true;return m}
// One grey picture, height above brightness, becomes slopes and tone for the stone.
async function relief(url){
 const image=new Image();image.src=url;await image.decode()
 const n=image.width,c=document.createElement('canvas');c.width=n;c.height=n*2
 const paper=c.getContext('2d',{willReadFrequently:true});paper.drawImage(image,0,0)
 const px=paper.getImageData(0,0,n,n*2).data,out=new Uint8Array(n*n*4),at=(x,y)=>px[(((y+n)%n)*n+(x+n)%n)*4],strength=n/340
 for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
  out[i]=Math.max(0,Math.min(255,128+(at(x+1,y)-at(x-1,y))*strength))
  out[i+1]=Math.max(0,Math.min(255,128+(at(x,y+1)-at(x,y-1))*strength))
  out[i+2]=px[((y+n)*n+x)*4];out[i+3]=at(x,y)
 }
 const m=new T.DataTexture(out,n,n);m.wrapS=m.wrapT=T.RepeatWrapping
 m.magFilter=T.LinearFilter;m.minFilter=T.LinearMipmapLinearFilter;m.anisotropy=4;m.generateMipmaps=m.needsUpdate=true
 return m
}
const place=`
 varying vec3 P;varying vec2 st;
 void main(){st=uv;P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`
// Ink overhead, a breath of airglow on the horizon. Shared by the sky and by the haze over far water.
const night=`
 vec3 night(float h){
  h=max(h,0.);
  return mix(vec3(.0058,.0105,.0215),vec3(.0013,.0023,.0060),pow(clamp(h*1.3,0.,1.),.5))+vec3(.0050,.0105,.0185)*exp(-h*15.);
 }`
const skyShader=night+`
 varying vec3 P;uniform sampler2D band;
 void main(){
  vec3 r=normalize(P-cameraPosition);
  float az=atan(r.x,-r.z)*57.29578,alt=asin(clamp(r.y,-1.,1.))*57.29578;
  vec3 b=texture2D(band,vec2((az+110.)/220.,clamp(alt/90.,.002,.998))).rgb;b*=b;
  gl_FragColor=vec4(night(r.y)+b*vec3(.62,.86,1.30)*.036*(1.-exp(-max(r.y,0.)*7.)),1.);
 }`
const starVertex=`
 attribute vec2 info;attribute vec3 seed;
 uniform float clock,scale;varying vec3 tint,look;
 void main(){
  vec3 d=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+d*3000.,1.);
  // Magnitude to light, squeezed a little because a screen cannot hold the whole range. Low stars dim and flicker more.
  float flux=pow(10.,-.4*(info.x-1.6)),thick=exp(-max(d.y,0.)*11.);
  float beat=sin(clock*(1.7+2.6*seed.y)+seed.x*80.)*.6+sin(clock*(3.1+3.3*seed.x)+seed.z*50.)*.4;
  float t=clamp(info.y,-.3,1.7);
  vec3 sky=t<.35?mix(vec3(.62,.77,1.),vec3(1.,.98,.95),(t+.3)/.65):mix(vec3(1.,.98,.95),vec3(1.,.72,.46),(t-.35)/1.35);
  tint=sky*1.55*pow(flux,.56)*(1.-.72*thick)*(1.+beat*(.05+.22*thick));
  float ray=smoothstep(2.6,.2,info.x),core=scale*(.62+.34*pow(min(flux,3.),.4));
  gl_PointSize=max(core*7.,scale*ray*40.);
  look=vec3(gl_PointSize,core,ray);
 }`
// Star dust. It rests in the Milky Way, writes the word, then flows out over the sea and draws the lines of the yacht.
const dustVertex=`
 attribute vec4 word,ship,seed;attribute vec2 mark;
 uniform vec2 viewport,pointer;uniform vec3 mooring;
 uniform float clock,scale,gather,flow,front,built,below,bead,energy,yaw;
 varying vec3 tint,look;
 float ease(float x){x=clamp(x,0.,1.);return x*x*x*(x*(x*6.-15.)+10.);}
 void main(){
  float along=word.w,core=step(seed.z,.6),wide=step(.92,seed.z);
  float due=(gather-along*.62-.14*seed.x)/.26,k=ease(due);
  float f=ease(flow*1.75-along*.30-seed.y*.42);
  k*=1.-f*(1.-built);
  // In the word: a tight thread, a halo of loose specks, and all of it breathing very slightly.
  vec3 air=vec3(sin(clock*.43+seed.x*40.+along*5.),sin(clock*.51+seed.y*40.+along*7.),0.)*(1.-core)*mix(.0022,.011,wide);
  vec3 d=normalize(mix(position,word.xyz+air,k)+sin(k*3.14159)*vec3(-.05*seed.w,.05+.09*seed.y,0.));
  vec3 q=cameraPosition+d*60.;
  // On the yacht: local metres, turned to its heading.
  float c=cos(yaw),n=sin(yaw);
  vec3 s=mooring+vec3(ship.x*c-ship.z*n,ship.y,ship.x*n+ship.z*c)+vec3(0.,.05*sin(clock*.9+ship.x*.6),0.);
  float g=f*built,swing=sin(g*3.14159);
  q=mix(q,s,g)+swing*vec3(3.*(seed.w-.5)+1.5*sin(g*9.+seed.x*6.),-2.6*seed.y-.6*sin(g*7.+along*6.),4.*(seed.x-.5));
  if(g>.02)q.y=max(q.y,.04);
  vec4 clip=projectionMatrix*viewMatrix*vec4(q,1.);
  float pin=smoothstep(.93,1.,k)*(1.-smoothstep(0.,.08,g))*(1.-below);
  clip=mix(clip,vec4(mark+air.xy*2.,-.9,1.),pin);
  vec2 off=clip.xy/clip.w-pointer;off.x*=viewport.x/viewport.y;
  clip.xy+=normalize(off+1e-4)*exp(-dot(off,off)*30.)*k*(1.-g)*(.02+.05*seed.w)*clip.w;
  gl_Position=clip;
  float beat=.5+.5*sin(clock*(.9+2.2*seed.y)+seed.x*70.);
  float landed=exp(-max(0.,due-1.)*2.6)*step(1.,due);
  // Ice at one end of the word, pearl in the middle, a little rose at the other. The yacht is ice with its lamps in gold.
  vec3 hue=mix(vec3(.38,.80,1.),vec3(.84,.94,1.),smoothstep(0.,.42,along+.22*(seed.w-.5)));
  hue=mix(hue,vec3(1.,.72,.80),smoothstep(.55,1.05,along+.3*(seed.w-.5))*.75);
  // 0 ice, 1 lamp gold, 2 teal, 3 blue, 4 plum, 5 white, 6 the faint bark of the branch.
  float n6=ship.w;
  vec3 lines=n6<.5?vec3(.45,.80,1.):n6<1.5?vec3(1.,.74,.42):n6<2.5?vec3(.08,.92,.80):n6<3.5?vec3(.16,.50,1.):n6<4.5?vec3(.66,.42,1.):n6<5.5?vec3(1.25,1.28,1.35):vec3(.10,.15,.22);
  float gem=step(.972,seed.w)*core;
  float inWord=mix(mix(.42,.34,wide)*(.55+.45*beat),.40,core)*(1.+landed*1.5+energy*2.)+gem*1.5;
  float ahead=ship.x-front,burn=exp(-abs(ahead)*1.1);
  float inShip=(.34+.25*beat+gem*1.4+2.2*burn)*smoothstep(-.5,.25,ahead);
  float rest=.075+.05*beat;
  float bright=mix(mix(rest,inWord,k),inShip,g)+(swing*.30+sin(k*3.14159)*.25)*(.4+.6*beat);
  tint=mix(mix(vec3(.80,.90,1.),hue,k),lines,g)*bright;
  float size=scale*mix(.52+.30*seed.y,.66+gem*.5,max(k,g))*mix(1.,bead,k*(1.-g));
  float ray=gem*max(k*(1.-g),g*.6);
  gl_PointSize=max(size*7.,scale*ray*42.*bead);
  look=vec3(gl_PointSize,size,ray);
 }`
const starShader=`
 varying vec3 tint,look;
 void main(){
  vec2 p=(gl_PointCoord-.5)*look.x;float r=dot(p,p),s=look.y;
  vec3 c=tint*exp(-r/(2.*s*s*.72));
  float len=look.x*.115,thin=max(.45,s*.42);
  vec2 a=abs(p);
  c+=tint*look.z*.42*(exp(-a.y/thin-a.x/len)+exp(-a.x/thin-a.y/len))*(1.-smoothstep(.36,.5,max(a.x,a.y)/look.x));
  gl_FragColor=vec4(c,1.);
 }`
const caveVertex=`
 varying vec3 P,face;
 void main(){face=normal;P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`
const caveShader=`
 varying vec3 P,face;
 uniform sampler2D rock;uniform float lamp,energy;uniform vec3 beam;
 // Scanned stone laid on from three sides. rg: slope, b: brightness, a: height.
 vec4 stone(float s,vec3 k,inout vec3 bend){
  vec4 a=texture2D(rock,P.zy*s),b=texture2D(rock,P.xz*s+.37),c=texture2D(rock,P.xy*s+.71);
  bend+=vec3(0.,a.g-.5,a.r-.5)*k.x+vec3(b.r-.5,0.,b.g-.5)*k.y+vec3(c.r-.5,c.g-.5,0.)*k.z;
  return a*k.x+b*k.y+c*k.z;
 }
 void main(){
  if(P.y<0.&&(cameraPosition.y>0.||P.y<-.6))discard;
  vec3 V=normalize(cameraPosition-P),N=normalize(face);if(dot(N,V)<0.)N=-N;
  vec3 k=pow(abs(N),vec3(4.));k/=k.x+k.y+k.z;
  vec3 bend=vec3(0.);
  vec4 near=stone(.31,k,bend);
  #ifdef FINE
  vec3 slow=vec3(0.);vec4 wide=stone(.083,k,slow);bend+=slow*.8;
  #else
  vec4 wide=near;
  #endif
  N=normalize(N-bend*2.3);
  float hollow=mix(.25,1.25,near.a)*mix(.5,1.2,wide.a);
  vec3 body=vec3(.075,.084,.100)*(.35+1.35*near.b)*(.55+.9*wide.b);
  // Night sky through the mouth, then the word itself, a long way off and raking across the relief.
  vec3 M=vec3(-.3,4.2,-9.)-P;float m2=dot(M,M);M/=sqrt(m2);
  vec3 c=body*hollow*vec3(.09,.16,.30)*(max(0.,dot(N,M))*.9+.10)*7./(1.+m2*.050);
  float power=lamp*(1.+energy)*smoothstep(24.,-4.,P.z);
  c+=body*hollow*vec3(.60,.78,1.)*(max(0.,dot(N,beam))*1.5+.05)*power;
  float wet=smoothstep(.40,.75,wide.b*.5+near.a*.5);
  c+=vec3(.62,.80,1.)*pow(max(0.,dot(N,normalize(beam+V))),38.)*wet*(power*.34+.012);
  gl_FragColor=vec4(c,1.);
 }`
const water=night+`
 varying vec3 P;
 uniform sampler2D reflected,waves,grain;
 uniform vec2 viewport;uniform vec4 taps[5];uniform vec3 mooring;
 uniform float clock,yaw,underway,lit;
 float bell(float x){return exp(-x*x);}
 void main(){
  vec2 pix=gl_FragCoord.xy/viewport,p=P.xz;
  vec3 V=cameraPosition-P;float dist=length(V);V/=dist;
  // Wind waves at three scales over a slow swell. A quiet night, with patches of breeze.
  float t=clock;
  float gust=texture2D(grain,p*.0021+vec2(t*.0011,-t*.0007)).r*.6+texture2D(grain,p*.0063-vec2(t*.002,t*.0011)).g*.4;
  float wind=.34+.62*smoothstep(.36,.68,gust);
  vec2 a=texture2D(waves,p/31.+vec2(.011,.019)*t).xy;
  vec2 b=texture2D(waves,mat2(.86,.5,-.5,.86)*p/11.3+vec2(-.026,.041)*t).xy;
  vec2 c=texture2D(waves,mat2(.64,-.77,.77,.64)*p/3.7+vec2(.05,.083)*t).xy;
  vec2 d=texture2D(waves,mat2(.95,.3,-.3,.95)*p/1.13+vec2(-.11,.16)*t).xy;
  float far=smoothstep(20.,190.,dist);
  vec2 slope=.026*a+wind*(.040*b+.036*c+.020*d*(1.-far));
  slope+=.008*vec2(cos(dot(p,vec2(.21,.43))-t*1.1),cos(dot(p,vec2(-.33,.52))-t*1.27));
  float rough=.03+wind*.075*far,ring=0.;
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
  // The sky, the cave and the boat from below the surface, drawn out upright where the ripples are too small to see.
  vec2 uv=vec2(pix.x,1.-pix.y)+vec2(-slope.x*.34,slope.y*.55)*(1.-.45*far);
  float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),smear=.007+.24*rough*far;
  vec3 R=vec3(0.);
  for(int i=0;i<6;i++){
   float s=(float(i)+jit)/6.;
   R+=texture2D(reflected,clamp(uv+vec2((jit-.5)*.0016,(s*s*2.4-.5)*smear),.002,.998)).rgb*(1.3-.6*s);
  }
  R/=6.;
  // Deep water at night is nearly black. The yacht's underwater lamps are what colour it.
  vec2 q=p-mooring.xz,hull=vec2(dot(q,vec2(cos(yaw),sin(yaw))),dot(q,vec2(-sin(yaw),cos(yaw))));
  vec2 under=max(abs(hull+slope*9.)-vec2(8.6,1.3),0.);
  float glow=exp(-length(under*vec2(1.,.8))*.42)*(.62+.38*smoothstep(-6.,9.,-hull.x));
  float net=1.+2.2*max(0.,c.x*c.y)+.35*d.x;
  vec3 body=vec3(.0006,.0017,.0036)+vec3(.010,.26,.42)*glow*glow*lit*mix(1.,net,.45);
  vec3 col=mix(body,R,F);
  // Hull contact, bow wave and wake.
  float lace=texture2D(grain,p*.031+vec2(0.,t*.012)).r*.6+texture2D(grain,p*.09).g*.4,foam=0.;
  float ringed=length(hull/vec2(10.35,2.8))+.05*(b.x+c.y)*.4;
  float afloat=min(1.,lit*2.);foam+=afloat*bell((ringed-1.01)*24.)*(.10+.2*lace);
  float aft=-hull.x-7.5,along=smoothstep(-1.,3.,aft)*(1.-smoothstep(4.,46.,aft));
  float edge=abs(hull.y)-2.1-.19*aft+.5*b.x;
  foam+=afloat*min(underway,1.)*along*(bell(edge/(.42+.045*max(aft,0.)))*(.35+.9*lace)+.42*bell(hull.y/(1.9+.07*max(aft,0.)))*smoothstep(.36,.6,lace));
  foam+=ring*.06;
  col=mix(col,vec3(.030,.055,.085)+vec3(.02,.20,.30)*glow*lit,clamp(foam,0.,.9));
  col=mix(col,night(0.),1.-exp(-.0009*max(0.,dist-90.)));
  gl_FragColor=vec4(col,1.);
 }`
// How far the word has got, t seconds after the sky is ready: the stars first, then the fine line just behind them.
export function writing(t){const set=Math.max(0,(t-.5)/3.6);return [set,clamp((set-.33)/.62)]}
// The lens: everything is drawn in open light, a little of it spreads, and the last step brings it down to the screen.
function optics(renderer,low){
 const make=(w,h,extra={})=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false,...extra})
 const main=make(1,1,{depthBuffer:true,samples:low?2:4}),chain=[],levels=low?5:6
 const cam=new T.Camera(),tri=new T.Mesh(new T.PlaneGeometry(2,2)),stage=new T.Scene();tri.frustumCulled=false;stage.add(tri)
 const full='varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}'
 const pass=(fragmentShader,uniforms,extra={})=>new T.ShaderMaterial({vertexShader:full,fragmentShader,uniforms,depthTest:false,depthWrite:false,...extra})
 const down=pass(`varying vec2 st;uniform sampler2D map;uniform vec2 px;uniform float first;
  vec3 s(float x,float y){return min(texture2D(map,st+px*vec2(x,y)).rgb,vec3(24.));}
  vec3 w(vec3 c){return c/mix(1.,1.+max(c.r,max(c.g,c.b)),first);}
  void main(){
   vec3 a=s(-2.,2.),b=s(0.,2.),c=s(2.,2.),d=s(-2.,0.),e=s(0.,0.),f=s(2.,0.),g=s(-2.,-2.),h=s(0.,-2.),i=s(2.,-2.);
   vec3 j=s(-1.,1.),k=s(1.,1.),l=s(-1.,-1.),m=s(1.,-1.);
   vec3 o=w((j+k+l+m)*.25)*.5+w((a+b+d+e)*.25)*.125+w((b+c+e+f)*.25)*.125+w((d+e+g+h)*.25)*.125+w((e+f+h+i)*.25)*.125;
   gl_FragColor=vec4(o,1.);
  }`,{map:{value:null},px:{value:new T.Vector2()},first:{value:0}})
 const up=pass(`varying vec2 st;uniform sampler2D map;uniform vec2 px;uniform float amount;
  vec3 s(float x,float y){return texture2D(map,st+px*vec2(x,y)).rgb;}
  void main(){gl_FragColor=vec4((s(-1.,1.)+s(1.,1.)+s(-1.,-1.)+s(1.,-1.)+2.*(s(0.,1.)+s(0.,-1.)+s(1.,0.)+s(-1.,0.))+4.*s(0.,0.))/16.*amount,1.);}`,
  {map:{value:null},px:{value:new T.Vector2()},amount:{value:1}},{blending:T.AdditiveBlending,transparent:true})
 const last=pass(`varying vec2 st;uniform sampler2D map,soft;uniform float expose;
  void main(){
   vec3 c=texture2D(map,st).rgb+texture2D(soft,st).rgb*.082;
   c*=expose;
   // Hold colour in the highlights: compress by the brightest channel, then let the hottest part run to white.
   float m=max(c.r,max(c.g,c.b)),n=1.-exp(-m);
   c*=n/max(m,1e-5);c=mix(c,vec3(n),smoothstep(1.1,5.,m)*.75);
   c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));
   gl_FragColor=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.0075,1.);
  }`,{map:{value:main.texture},soft:{value:null},expose:{value:1}})
 function run(m,to){tri.material=m;renderer.setRenderTarget(to);renderer.render(stage,cam)}
 return {main,
  resize(w,h){
   main.setSize(w,h)
   for(let i=0;i<levels;i++){const a=Math.max(2,w>>i+1),b=Math.max(2,h>>i+1);chain[i]?chain[i].setSize(a,b):chain[i]=make(a,b)}
  },
  finish(){
   const auto=renderer.autoClear;renderer.autoClear=false
   let from=main
   for(let i=0;i<levels;i++){down.uniforms.map.value=from.texture;down.uniforms.px.value.set(1/from.width,1/from.height);down.uniforms.first.value=+(i===0);run(down,chain[i]);from=chain[i]}
   for(let i=levels-1;i>0;i--){up.uniforms.map.value=chain[i].texture;up.uniforms.px.value.set(1/chain[i].width,1/chain[i].height);up.uniforms.amount.value=.86;run(up,chain[i-1])}
   last.uniforms.soft.value=chain[0].texture;run(last,null)
   renderer.autoClear=auto
  },
  dispose(){main.dispose();for(const c of chain)c.dispose();for(const m of [down,up,last])m.dispose();tri.geometry.dispose()}
 }
}
// On the homepage the dust draws the yacht once it is loaded. On the lab, `figure` names what it draws instead.
export function opening(canvas,low,figure){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false,powerPreference:'high-performance'})
 let failed=false,h=1,w=1
 renderer.debug.onShaderError=(gl,program,vert,frag)=>{
  failed=true;console.error(gl.getShaderInfoLog(vert),gl.getShaderInfoLog(frag),gl.getProgramInfoLog(program))
 }
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(54,1,.08,4200)
 const mirrored=cam.clone(),mirror=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType}),glass=optics(renderer,low)
 const {tex,rand}=field(),viewport=new T.Vector2()
 const taps=Array.from({length:5},()=>new T.Vector4(0,0,-10,0))
 const berth=new T.Vector3(17,0,-64),sweep=new T.Plane(new T.Vector3(1,0,0),1e4)
 renderer.clippingPlanes=[sweep]
 let vessel,mirrorStamp=-1,seen='',cursor=0,cave=null,stars=null,dust=null,wordFor=''
 const arrive=()=>{mirrorStamp=-1;canvas.dispatchEvent(new Event('mineral'))}
 const owned=[]
 let waiting=0
 const slopes=waves(),band=new T.TextureLoader().load(base+'night/band.webp'+stamp,arrive)
 band.generateMipmaps=false;band.minFilter=T.LinearFilter;owned.push(band)
 const uniforms={waves:{value:slopes},grain:{value:tex},reflected:{value:mirror.texture},viewport:{value:viewport},
  energy:{value:0},scale:{value:1},gather:{value:0},flow:{value:0},front:{value:-14},built:{value:0},below:{value:0},lamp:{value:0},bead:{value:1},lit:{value:0},
  beam:{value:new T.Vector3(0,.29,-.957)},pointer:{value:new T.Vector2(9,9)},
  taps:{value:taps},mooring:{value:berth.clone()},yaw:{value:0},underway:{value:0},clock:{value:0}}
 const dome=new T.Mesh(new T.SphereGeometry(3600,48,24),new T.ShaderMaterial({vertexShader:place,fragmentShader:skyShader,side:T.BackSide,depthWrite:false,uniforms:{band:{value:band}}}))
 dome.renderOrder=-3;dome.frustumCulled=false;scene.add(dome)
 const lake=new T.Mesh(new T.PlaneGeometry(7000,7000).rotateX(-Math.PI/2),new T.ShaderMaterial({vertexShader:place,fragmentShader:water,uniforms}))
 lake.renderOrder=1;scene.add(lake)
 const size=low?'-m':'',rock={value:flat()}
 const read=async name=>{const r=await fetch(base+name+stamp);if(!r.ok)throw new Error(name);return r.arrayBuffer()}
 const ready=Promise.all([read('grotto/cave.json').then(b=>JSON.parse(new TextDecoder().decode(b))),read('grotto/cave'+size+'.bin'),read('night/night.bin'),read('night/dust.bin'),figure?read('night/'+figure+'.bin').catch(()=>null):null,relief(base+'grotto/rock'+size+'.webp'+stamp).catch(e=>console.warn('Plain stone',e))]).then(([info,shell,sky,specks,shape,map])=>{
  if(map)rock.value=map
  const {cols,rows}=info[low?'phone':'desk'],n=cols*rows,xyz=new Int16Array(shell,0,n*3),pos=new Float32Array(n*3),faces=[]
  for(let i=0;i<n*3;i++)pos[i]=xyz[i]/800
  for(let j=1,k=cols;j<rows;j++)for(let i=0;i<cols;i++,k++)
   if(i&&Math.max(pos[3*k+1],pos[3*(k-1)+1],pos[3*(k-cols)+1])>-.9)faces.push(k-cols-1,k-1,k,k-cols-1,k,k-cols)
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(faces);g.computeVertexNormals()
  cave=new T.Mesh(g,new T.ShaderMaterial({vertexShader:caveVertex,fragmentShader:caveShader,defines:low?{}:{FINE:1},side:T.DoubleSide,uniforms:{rock,lamp:uniforms.lamp,energy:uniforms.energy,beam:uniforms.beam}}))
  cave.frustumCulled=false;scene.add(cave)
  // Real stars first, then the finest grain of the Milky Way.
  const view=new DataView(sky),real=Math.min(sky.byteLength/8,low?4200:1e9),grain=new Int16Array(specks),count=real+Math.min(grain.length/3,low?5000:1e9)
  const at=new Float32Array(count*3),info2=new Float32Array(count*2),seeds=new Float32Array(count*3)
  for(let i=real;i<count;i++){
   const j=i-real;for(let k=0;k<3;k++){at[i*3+k]=grain[j*3+k]/32767+(rand()-.5)*.004;seeds[i*3+k]=rand()}
   info2[i*2]=6.9+1.5*rand();info2[i*2+1]=-.2+1.1*rand()
  }
  for(let i=0;i<real;i++){
   for(let k=0;k<3;k++){at[i*3+k]=view.getInt16(i*8+k*2,true)/32767;seeds[i*3+k]=rand()}
   info2[i*2]=view.getUint8(i*8+6)/25.5-1.5;info2[i*2+1]=view.getUint8(i*8+7)/85-.5
  }
  const s=new T.BufferGeometry();s.setAttribute('position',new T.BufferAttribute(at,3));s.setAttribute('info',new T.BufferAttribute(info2,2));s.setAttribute('seed',new T.BufferAttribute(seeds,3))
  stars=new T.Points(s,new T.ShaderMaterial({uniforms,vertexShader:starVertex,fragmentShader:starShader,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  stars.frustumCulled=false;stars.renderOrder=-2;scene.add(stars)
  const homes=new Int16Array(specks),total=Math.min(homes.length/3,low?6500:1e9),rest=new Float32Array(total*3),mix=new Float32Array(total*4)
  for(let i=0;i<total*3;i++)rest[i]=homes[i]/32767
  for(let i=0;i<total*4;i++)mix[i]=rand()
  const d=new T.BufferGeometry();d.setAttribute('position',new T.BufferAttribute(rest,3));d.setAttribute('seed',new T.BufferAttribute(mix,4))
  for(const[name,n]of[['word',4],['ship',4],['mark',2]])d.setAttribute(name,new T.BufferAttribute(new Float32Array(total*n),n))
  dust=new T.Points(d,new T.ShaderMaterial({uniforms,vertexShader:dustVertex,fragmentShader:starShader,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  dust.frustumCulled=false;dust.renderOrder=6;scene.add(dust);wordFor='';if(shape)trace(shape);else draught();arrive()
 }).catch(e=>{console.error(e);failed=true})
 // The word, from the same drawing as the logo in the header. The stars that make it come from the sky around it.
 function spell(){
  const el=document.querySelector('[data-wordmark]'),svg=el?.querySelector('svg')
  if(!el||!svg||!dust)return
  let x=0,y=0;for(let e=el;e&&e!==document.body;e=e.offsetParent){x+=e.offsetLeft;y+=e.offsetTop}
  const key=[x,y,el.offsetWidth,el.offsetHeight,w,h].join()
  if(key===wordFor)return
  wordFor=key
  const lines=[]
  for(const p of svg.querySelectorAll('path')){
   if(p.getAttribute('stroke')==='none')continue
   for(const s of p.id==='word-s'?[0,28.7]:[0])lines.push([p,s,p.getTotalLength()])
  }
  const {word,mark,seed}=dust.geometry.attributes,total=lines.reduce((s,l)=>s+l[2],0)
  uniforms.bead.value=Math.max(.7,Math.min(1.1,Math.sqrt(el.offsetWidth/860)))
  pose(0,0,0,0,0,-1,0,0);cam.updateMatrixWorld()
  const v=new T.Vector3(),bell=()=>Math.sqrt(-2*Math.log(1-rand()*.9999))*Math.cos(tau*rand()),n=word.count
  // Walk the drawing once, sharing the specks out evenly, so the thread is unbroken.
  let line=0,left=lines[0][2],run=0
  for(let i=0;i<n;i++){
   while(run>left&&line<lines.length-1){run-=left;left=lines[++line][2]}
   const q=lines[line][0].getPointAtLength(run),z=seed.array[i*4+2],spread=z<.6?.13:z<.92?.95:3.4
   run+=total/n
   let u=q.x+lines[line][1]+bell()*spread,r=q.y+bell()*spread
   if(z>=.92){const trail=Math.abs(bell());u-=trail*3.2;r+=trail*1.4}
   const X=(x+u/209*el.offsetWidth)/w*2-1,Y=1-(y+(r+1)/48*el.offsetHeight)/h*2
   v.set(X,Y,.5).unproject(cam).sub(cam.position).normalize()
   word.array.set([v.x,v.y,v.z,clamp(u/209)],i*4);mark.array[i*2]=X;mark.array[i*2+1]=Y
  }
  uniforms.beam.value.set((x+el.offsetWidth/2)/w*2-1,1-(y+el.offsetHeight/2)/h*2,.5).unproject(cam).sub(cam.position).normalize()
  word.needsUpdate=mark.needsUpdate=true
 }
 // A shape made ahead of time: metres across, up and towards you, and a colour for each speck.
 function trace(shape){
  const from=new Int16Array(shape),n=from.length/4,{ship}=dust.geometry.attributes,scale=8.8/16000
  for(let i=0;i<ship.count;i++){const j=i%n*4;ship.array.set([from[j]*scale,from[j+1]*scale,-from[j+2]*scale,from[j+3]],i*4)}
  ship.needsUpdate=true;uniforms.built.value=1
 }
 // The yacht's own lines, as a naval architect would draw them, for the dust to settle on.
 function draught(){
  if(!vessel?.lines||!dust)return
  const {ship}=dust.geometry.attributes;ship.array.set(vessel.lines(ship.count,rand));ship.needsUpdate=true
  uniforms.built.value=1
 }
 const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),0)
 function resize(width,height,quality=1){
  w=width;h=height
  const dpr=Math.min(Math.max(quality>=.91?1:quality,devicePixelRatio*quality*Math.min(2,window.visualViewport?.scale||1)),low?2.2:2,Math.sqrt((low?1500000:4200000)/(w*h)))
  renderer.setDrawingBufferSize(w,h,dpr);renderer.getDrawingBufferSize(viewport);glass.resize(viewport.x,viewport.y)
  uniforms.scale.value=Math.max(.9,dpr*.86)
  const ratio=low?.5:.6
  mirror.setSize(Math.round(viewport.x*ratio),Math.round(viewport.y*ratio));mirrorStamp=-1
 }
 function point(u,v){uniforms.pointer.value.set(u==null?9:2*u-1,u==null?9:1-2*v)}
 function disturb(u,v,amount){
  ray.setFromCamera(new T.Vector2(2*u-1,1-2*v),cam)
  const p=ray.ray.intersectPlane(plane,new T.Vector3())
  if(p&&p.distanceTo(cam.position)<60)taps[cursor++%5].set(p.x,p.z,uniforms.clock.value,amount)
 }
 function moor(factory){vessel??=factory(scene,renderer,low,berth);draught();mirrorStamp=-1}
 function depart(){vessel?.dispose();vessel=null}
 let line=.5
 function pose(t,p,dx,dy,arrival,progress,orbit,elevation){
  const aspect=w/h,portrait=aspect<=1
  const travel=smooth(p/.34),approach=figure?0:smooth((p-.32)/.60),pass=smooth((progress+.18)/.51),skim=smooth((progress-.22)/.28)
  cam.fov=portrait?lerp(64,54,smooth(p/.6)):lerp(54,46,approach)
  const ratio=2*Math.tan(cam.fov*Math.PI/360),start=portrait?19:9.6,side=portrait?-.6:-.2
  const distance=portrait?Math.max(24,22/aspect):Math.max(17,31/aspect)
  const z=lerp(lerp(start+arrival*2.2+.08*Math.sin(t*.44),berth.z+(portrait?60:31),travel),berth.z+distance+7-9*pass-8*skim,approach)
  const height=lerp(lerp(2.5+dy*.6,1.9,smooth(p*3.)),3.5+pass*3.3+elevation*12,approach)
  const slide=lerp(side+dx*1.7,portrait?berth.x-9.5:.4,smooth(p*3.2))
  cam.position.set(lerp(slide,berth.x,figure?0:smooth((p-.30)/.5)),lerp(height,1.05,skim)+Math.sin(t*.7)*.03,z)
  cam.aspect=aspect
  const horizon=lerp(.40,portrait?.40:.47,smooth(p*3.))
  line=lerp(horizon,(portrait?.344:.461)-(height-2.34)/Math.max(12,z-berth.z)/ratio,approach)
  const off=(.5-line+.02*arrival)*(1-skim),pan=portrait?0:-.145*approach*(1-skim)
  cam.rotation.x=-1.488*skim
  cam.setViewOffset(w,h,pan*w,off*h,w,h);cam.updateMatrixWorld()
  mirrored.copy(cam);mirrored.position.y=-cam.position.y;mirrored.rotation.x=-cam.rotation.x
  mirrored.setViewOffset(w,h,pan*w,-off*h,w,h)
  return {portrait,approach,pass,skim,z}
 }
 function draw(t,p,dx,dy,glow,progress=-1,orbit=0,elevation=0,paint=0,arrival=0,set=2){
  spell()
  const {portrait,approach,pass,skim,z}=pose(t,p,dx,dy,arrival,progress,orbit,elevation)
  const run=smooth((p-.30)/.56),solid=clamp((p-.355)/.15),angle=.182+.246*run+.275*approach-.49*pass+orbit+.012*Math.sin(t*.29)
  if(cave)cave.visible=z>-6.4
  if(stars)stars.visible=skim<.9
  if(dust)dust.visible=!!wordFor&&p<.56
  uniforms.gather.value=set
  uniforms.flow.value=clamp((p-.035)/.25)
  const reach2=-12.5+25*solid;uniforms.front.value=vessel?reach2:-1e3
  uniforms.lamp.value=Math.min(1,set)**1.6*(1-smooth((p-.02)/.16))
  uniforms.energy.value=glow*.5
  uniforms.lit.value=vessel?smooth((solid-.3)/.7):0
  uniforms.yaw.value=figure?.05*Math.sin(t*.35):angle
  const away=1-run,anchor=uniforms.mooring.value.copy(berth),reach=portrait?9:13
  anchor.x-=away*reach;anchor.z-=reach*away*.2
  uniforms.underway.value=4*run*away
  if(figure)anchor.set(portrait?.6:1.4,portrait?13.4:10.4,portrait?-66:-62)
  vessel?.update(t,angle,paint,anchor,solid>0&&skim<.93)
  // The real boat appears behind the dust, stern to bow.
  const cx=Math.cos(angle),sx=Math.sin(angle);sweep.normal.set(-cx,0,-sx);sweep.constant=solid<1?cx*anchor.x+sx*anchor.z+reach2:1e4
  uniforms.clock.value=t
  const key=[orbit,elevation,paint,p+progress].join()
  if(skim<.9&&(seen!==key||mirrorStamp<0||t-mirrorStamp>(low?.08:.045))){
   seen=key
   const floor=Math.floor(mirror.height*Math.max(0,1-line-.16-2*skim))*0
   mirror.scissor.set(0,floor,mirror.width,mirror.height-floor);mirror.scissorTest=floor>0
   lake.visible=false;renderer.setRenderTarget(mirror)
   const shadow=renderer.shadowMap.needsUpdate,full=uniforms.scale.value;renderer.shadowMap.needsUpdate=false
   uniforms.scale.value=full*(low?.5:.6);uniforms.below.value=1
   vessel?.reflect(true);renderer.render(scene,mirrored);vessel?.reflect(false)
   uniforms.below.value=0;uniforms.scale.value=full
   renderer.shadowMap.needsUpdate=shadow;lake.visible=true;mirrorStamp=t
  }
  renderer.setRenderTarget(glass.main);renderer.render(scene,cam);glass.finish()
  if(failed)throw new Error('Opening unavailable')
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
  depart();veil.geometry.dispose();veil.material.dispose();glass.dispose()
  scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose?.()})
  for(const m of owned)m.dispose()
  rock.value.dispose();slopes.dispose();tex.dispose();mirror.dispose();renderer.dispose()
 }
 return {draw,resize,disturb,point,dispose,moor,depart,renderer,surface,ready,get settled(){return !!stars}}
}
