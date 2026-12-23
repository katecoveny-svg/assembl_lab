// A New Zealand cove in summer, in metres, Y up. The land, the flowering branches and their light were path traced
// ahead of time from scanned rock and trees (see cove/README.md); the browser only has to place them in depth.
// The water, its reflections, the wake and the yacht are drawn live.
import * as T from 'three'

const tau=Math.PI*2
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const lerp=(a,b,k)=>a+(b-a)*k
const base='/showcase/cove/',stamp='?v=1'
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
 varying vec3 P;uniform sampler2D map;uniform float clock;
 void main(){
  vec3 r=normalize(P-cameraPosition);
  float lon=atan(r.x,-r.z)/3.14159265*180.,lat=asin(r.y)/3.14159265*180.;
  vec2 q=vec2((lon+100.+clock*.012)/200.,(max(lat,0.)+2.)/72.);
  vec3 c=texture2D(map,q).rgb;
  c=mix(c,vec3(.73,.83,.92),.55*exp(-max(lat,0.)*.34));
  gl_FragColor=vec4(c,1.);
 }`
const land=`
 varying vec3 P;varying vec2 st;uniform sampler2D map;
 void main(){
  if(P.y<-.03)discard;
  vec4 c=texture2D(map,st);
  if(c.a<.012)discard;
  gl_FragColor=c;
 }`
const water=`
 varying vec3 P;varying vec2 st;
 uniform sampler2D reflected,waves,bed,lens,sand,grain;
 uniform vec2 viewport;uniform vec4 taps[5];uniform vec3 mooring;
 uniform float clock,yaw,underway,fine;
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
  // Below: sunlit sand seen through clear water. Red goes first, then green.
  float deep=pow(texture2D(bed,vec2((p.x+340.)/680.,1.-(60.-p.y)/540.)).r,2.)*26.;
  vec3 ray=refract(-V,N,.752);
  float down=max(-ray.y,.32);
  vec2 floorAt=p+ray.xz/down*min(deep,9.);
  float sun=.8+.26*smoothstep(.34,.62,texture2D(grain,p*.00083+vec2(t*.0007,.3)).b);
  vec3 grains=lin(texture2D(sand,floorAt/7.3).rgb);
  float clear=exp(-deep*.2);
  vec3 bottom=vec3(.86,.79,.63)*mix(1.,.62+1.35*grains.g,clear);
  float weed=smoothstep(.56,.7,texture2D(grain,floorAt*.0112).g*.62+texture2D(grain,floorAt*.041).r*.38);
  bottom=mix(bottom,vec3(.13,.15,.085),weed*.5*smoothstep(1.6,3.4,deep)*(1.-.55*smoothstep(5.,10.,deep)));
  float near=1.-smoothstep(16.,70.,dist);
  bottom*=.8+near*exp(-deep*.13)*1.05*focus(floorAt,t);
  float path=deep*(1.+1./down);
  vec3 through=exp(-vec3(.36,.062,.047)*path);
  vec3 body=vec3(.004,.105,.15)*(1.-exp(-.2*path));
  vec3 under=(bottom*through*.86+body)*sun;
  // Wave backs catch a little more of the light scattered inside the water.
  under*=1.+1.7*dot(slope,vec2(.3,-.8));
  vec3 col=mix(under,R,F);
  // The shoreline: a thin wash that comes and goes.
  float wash=deep+.16*sin(t*.7+p.x*.13+3.*gust)+.12*(c.x+d.x)*.5;
  float lace=texture2D(grain,p*.031+vec2(0.,t*.012)).r*.6+texture2D(grain,p*.09).g*.4;
  float foam=smoothstep(.62,.12,wash)*smoothstep(.3,.62,lace+.35*smoothstep(.35,.0,wash));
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
  col+=vec3(.9,.97,1.)*glint*.8;
  vec3 air=vec3(.52,.68,.80);
  col=mix(col,air,1.-exp(-.00042*max(0.,dist-90.)));
  gl_FragColor=vec4(pow(max(col,0.),vec3(1./2.2)),1.);
 }`
const branch=`
 varying vec2 st;varying vec3 P;uniform sampler2D map,grain;uniform float clock,show;
 void main(){
  vec2 q=st+(texture2D(grain,st*vec2(.21,.1)+clock*vec2(.011,.007)).rg-.5)*.0042;
  vec4 c=texture2D(map,q);
  if(c.a*show<.012)discard;
  gl_FragColor=vec4(c.rgb,c.a*show);
 }`
export function cove(canvas,low){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:!low||devicePixelRatio<1.5,powerPreference:'high-performance'})
 let failed=false,h=1,w=1
 renderer.debug.onShaderError=(gl,program,vert,frag)=>{
  failed=true;console.error(gl.getShaderInfoLog(vert),gl.getShaderInfoLog(frag),gl.getProgramInfoLog(program))
 }
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(54,1,.08,4200)
 const mirrored=cam.clone(),mirror=new T.WebGLRenderTarget(1,1)
 const {tex}=field(),viewport=new T.Vector2()
 const taps=Array.from({length:5},()=>new T.Vector4(0,0,-10,0))
 const berth=new T.Vector3(26,0,-90)
 let vessel,mirrorStamp=-1,tip=0,seen='',cursor=0
 const blank=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1);blank.needsUpdate=true
 const loader=new T.TextureLoader(),size=low?'-m':''
 const arrive=()=>{mirrorStamp=-1;canvas.dispatchEvent(new Event('mineral'))}
 const owned=[]
 let waiting=0
 function picture(name,set){
  waiting++
  const map=loader.load(base+name+stamp,()=>{waiting--;arrive()},undefined,()=>{waiting--;failed=name.startsWith('near')||name.startsWith('sky')||failed})
  map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
  set?.(map);owned.push(map);return map
 }
 const lens=lensMap(),slopes=waves()
 const uniforms={waves:{value:slopes},lens:{value:lens},grain:{value:tex},reflected:{value:mirror.texture},viewport:{value:viewport},
  bed:{value:picture('bed.webp',m=>{m.generateMipmaps=false;m.minFilter=T.LinearFilter})},sand:{value:picture('sand.webp',m=>{m.wrapS=m.wrapT=T.RepeatWrapping})},
  taps:{value:taps},mooring:{value:berth.clone()},yaw:{value:0},underway:{value:0},clock:{value:0},fine:{value:1}}
 const dome=new T.Mesh(new T.SphereGeometry(3600,48,24),new T.ShaderMaterial({vertexShader:place,fragmentShader:skyShader,side:T.BackSide,depthWrite:false,
  uniforms:{clock:uniforms.clock,map:{value:picture('sky'+size+'.webp',m=>{m.generateMipmaps=false;m.minFilter=T.LinearFilter})}}}))
 dome.renderOrder=-3;dome.frustumCulled=false;scene.add(dome)
 // A plate is the traced picture pushed back out to the distance it was seen at, so it shifts as you glide past.
 const eye=[8,4.2,-24]
 function plate(info,name,order){
  const {cols,rows,lon,lat,far}=info,pos=[],uv=[],faces=[]
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const u=i/(cols-1),v=j/(rows-1),a=lerp(lon[0],lon[1],u)*Math.PI/180,b=lerp(lat[1],lat[0],v)*Math.PI/180
   const r=info.depth?info.depth[j*cols+i]/20:far
   pos.push(eye[0]+r*Math.sin(a)*Math.cos(b),eye[1]+r*Math.sin(b),eye[2]-r*Math.cos(a)*Math.cos(b));uv.push(u,1-v)
   if(i&&j){const k=j*cols+i;faces.push(k-cols-1,k-1,k,k-cols-1,k,k-cols)}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(faces)
  const mesh=new T.Mesh(g,new T.ShaderMaterial({vertexShader:place,fragmentShader:land,uniforms:{map:{value:picture(name,m=>{m.premultiplyAlpha=true})}},
   transparent:true,premultipliedAlpha:true,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}))
  mesh.renderOrder=order;mesh.frustumCulled=false;scene.add(mesh);return mesh
 }
 const ready=fetch(base+'plates.json'+stamp).then(r=>r.json()).then(async info=>{
  const depth=new Uint16Array(await (await fetch(base+'near.bin'+stamp)).arrayBuffer())
  plate(info.far,'far'+size+'.webp',-2);plate({...info.near,depth},'near'+size+'.webp',-1);arrive()
 }).catch(()=>{failed=true})
 const lake=new T.Mesh(new T.PlaneGeometry(6400,6400).rotateX(-Math.PI/2),new T.ShaderMaterial({vertexShader:place,fragmentShader:water,uniforms}))
 lake.renderOrder=1;scene.add(lake)
 const boughs=new T.Group();scene.add(boughs)
 for(const [name,d,order] of [['left',5.6,6],['right',6.2,7]]){
  const tall=2*d*Math.tan(32*Math.PI/180)
  const m=new T.Mesh(new T.PlaneGeometry(tall*2.2,tall,36,16),new T.ShaderMaterial({
   vertexShader:`varying vec3 P;varying vec2 st;uniform float clock;
    void main(){st=uv;vec3 q=position;float s=clock*.9;
     q.x+=.022*sin(s+q.y*.9+q.x*.35)+.009*sin(s*2.3+q.x*1.7);q.y+=.016*sin(s*1.21+q.x*.8)+.007*sin(s*2.9+q.x*2.3);
     P=(modelMatrix*vec4(q,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
   fragmentShader:branch,uniforms:{clock:uniforms.clock,grain:{value:tex},show:{value:1},map:{value:picture(name+size+'.webp',m=>{m.premultiplyAlpha=true})}},
   transparent:true,depthWrite:false,premultipliedAlpha:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}))
  m.position.z=-d;m.userData.d=d;m.renderOrder=order;m.frustumCulled=false;boughs.add(m)
 }
 const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),0)
 function resize(width,height,quality=1){
  w=width;h=height
  const dpr=Math.min(Math.max(quality>=.91?1:quality,devicePixelRatio*quality*Math.min(2,window.visualViewport?.scale||1)),low?2.2:2,Math.sqrt((low?1500000:3920000)/(w*h)))
  renderer.setDrawingBufferSize(w,h,dpr);renderer.getDrawingBufferSize(viewport)
  const ratio=low?.5:.6
  mirror.setSize(Math.round(viewport.x*ratio),Math.round(viewport.y*ratio));mirrorStamp=-1
 }
 function disturb(u,v,amount){
  ray.setFromCamera(new T.Vector2(2*u-1,1-2*v),cam)
  const p=ray.ray.intersectPlane(plane,new T.Vector3())
  if(p&&p.distanceTo(cam.position)<60)taps[cursor++%5].set(p.x,p.z,uniforms.clock.value,amount)
 }
 function moor(factory){vessel??=factory(scene,renderer,low,berth);mirrorStamp=-1}
 function depart(){vessel?.dispose();vessel=null}
 function draw(t,p,dx,dy,glow,progress=-1,orbit=0,elevation=0,paint=0,arrival=0){
  const aspect=w/h,portrait=aspect<=1,ratio=2*Math.tan(cam.fov*Math.PI/360)
  const start=18,side=portrait?0:-6.5
  const travel=smooth(p/.83),approach=smooth((p-.44)/.56),pass=smooth((progress+.18)/.51),skim=smooth((progress-.22)/.28)
  const distance=portrait?Math.max(26,23.8/aspect):Math.max(24,38/aspect)
  const approachZ=start+(arrival*.03+.006*Math.sin(t*.44))*start
  const z=lerp(lerp(approachZ,-15,travel),berth.z+distance+7-9*pass-8*skim,approach)
  const run=smooth((p-.3)/.61),angle=.182+.246*run+.275*approach-.49*pass+orbit+.012*Math.sin(t*.29)
  const height=lerp(lerp(2.83+dy*.6,1.7,smooth(p*1.8)),4.6+pass*3.3+elevation*12,approach)
  const slide=lerp(side+dx*1.7,.12,smooth(p*1.5))+.45*Math.sin(travel*Math.PI*2)
  cam.position.set(lerp(slide,berth.x,smooth((p-.52)/.389)),lerp(height,1.05,skim)+Math.sin(t*.7)*.03,z)
  cam.aspect=aspect
  const horizon=lerp(portrait?.45:.475,portrait?.378:.48,smooth(p*1.6))
  const line=lerp(horizon,(portrait?.344:.461)-(height-2.34)/Math.max(12,z-berth.z)/ratio,approach)
  const off=(.5-line+.02*arrival)*(1-skim),pan=portrait?0:-.145*approach*(1-skim)
  cam.rotation.x=-1.488*skim
  cam.setViewOffset(w,h,pan*w,off*h,w,h);cam.updateMatrixWorld()
  mirrored.copy(cam);mirrored.position.y=-cam.position.y;mirrored.rotation.x=-cam.rotation.x
  mirrored.setViewOffset(w,h,pan*w,-off*h,w,h)
  boughs.position.set(portrait?-1.5:side,2.83,start)
  boughs.visible=z>start-6.4
  for(const m of boughs.children)m.material.uniforms.show.value=clamp((z-(start-m.userData.d)-.5)/1.3)
  uniforms.yaw.value=angle
  const away=1-run,anchor=uniforms.mooring.value.copy(berth),reach=portrait?74:118
  anchor.x-=away*reach;anchor.z-=reach*away*(.3-.135*away)
  uniforms.underway.value=4*run*away
  vessel?.update(t,angle,paint,anchor,p>.2&&skim<.93)
  uniforms.clock.value=t
  const key=[orbit,elevation,paint,p+progress].join()
  if(skim<.9&&(seen!==key||mirrorStamp<0||t-mirrorStamp>(low?.1:.06))){
   seen=key
   const floor=Math.floor(mirror.height*Math.max(0,line-.13-2*skim))
   mirror.scissor.set(0,floor,mirror.width,mirror.height-floor);mirror.scissorTest=floor>0
   lake.visible=false;const shown=boughs.visible;boughs.visible=false;renderer.setRenderTarget(mirror)
   const needsShadow=renderer.shadowMap.needsUpdate;renderer.shadowMap.needsUpdate=false
   vessel?.reflect(true);renderer.render(scene,mirrored);vessel?.reflect(false)
   renderer.shadowMap.needsUpdate=needsShadow;renderer.setRenderTarget(null)
   lake.visible=true;boughs.visible=shown;mirrorStamp=t;tip=p+progress
  }
  renderer.render(scene,cam)
  if(failed)throw new Error('Cove unavailable')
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
  slopes.dispose();lens.dispose();tex.dispose();mirror.dispose();blank.dispose();renderer.dispose()
 }
 return {draw,resize,disturb,dispose,moor,depart,renderer,surface,ready,get settled(){return waiting===0}}
}
