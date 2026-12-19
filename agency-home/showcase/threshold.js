// An imagined Northland inlet. All distances in metres. Coordinates are Y-up.
// One lens for the landscape, a second mirrored at the surface of the inlet.
import * as T from 'three'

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
const vertex=`
 varying vec3 P;
 void main(){
  P=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 }`
const common=`
 varying vec3 P;
 uniform sampler2D grain;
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
  return mix(vec3(.79,.427,.55),vec3(1.,.797,.715),day);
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
  float day=1.;
  vec2 st=ray.xy/max(.01,-ray.z);
  float h=max(0.,ray.y);
  float t=clock*.003;
  vec2 q=st*vec2(1.,1.12);
  float horizon=exp(-h*6.4);
  vec3 twilight=mix(vec3(.115,.055,.161),vec3(.347,.171,.322),exp(-h*3.4));
  vec3 high=mix(twilight,vec3(.139,.335,.51),day);
  vec3 c=mix(high,haze(day),horizon);
  vec2 wind=(ray.xz+vec2(.03,.04))/(.13+h)*vec2(1.,1.7);
  float plume=fb(wind*.9+vec2(t,0.));
  float cirrus=fb(wind*vec2(2.,3.)+plume*2.-vec2(t,0.));
  float clouds=smoothstep(.31,.79,.41*plume+.59*cirrus);
  c+=clouds*mix(vec3(.31,.13,.161),vec3(.31,.24,.167),day)*(.46+.54*exp(-h*4.));
  vec2 delta=st-vec2(.059,.108);
  float sd=length(delta);
  vec3 sun=vec3(1.,.69,.37)*(.45*exp(-sd*14.)+.23*exp(-sd*4.5));
  // Shoulder roll-off preserves the peach cloud edges on narrow screens.
  c+=sun*day;
  vec3 hi=max(c-.66,vec3(0.));
  c=mix(c,min(c,.66)+.34*(1.-exp(-hi*2.94)),day);
  c+=vec3(.98,.62,.35)*(1.-smoothstep(.015,.016,sd))*day;
  c+=vec3(.3,.085,.091)*bell((h-.095)*9.)*(1.-day);
  gl_FragColor=vec4(c,1.);
 }`

// Independent ridges have irregular coastlines, steep flanks, hanging gullies
// and fractured tops. The CPU bakes the large-scale form once, not per draw.
function landscape(noise,low){
 const pos=[],faces=[],shade=[]
 // Overlapping headlands, low offshore islands and a navigable channel.
 const banks=[
  [-260,[[-.56,.42,32],[.57,.38,27],[-.22,.169,14]]],
  [-151,[[-.39,.23,18],[.29,.136,12],[.57,.39,25]]],
  [-93,[[-.57,.32,21],[-.103,.073,6.4],[.134,.038,2.4],[.41,.23,13]]],
  [-62,[[-.51,.22,11],[.58,.34,14]]],
  [-33,[[-.52,.26,9],[.63,.31,8]]]
 ]
 for(const [i,[z,lobes]] of banks.entries()){
  const nx=low?301:485,ny=low?30:48
  const base=pos.length/3
  for(let a=0;a<=nx;a++){
   const t=a/nx*2-1
   const x=t*(20-z)*1.38
   const u=x/(20-z)
   let height=-1
   for(const [centre,width,peak] of lobes){
    const d=Math.abs(u-centre)/width
    height=Math.max(height,peak*Math.pow(Math.max(0,1-d*d),1.32)-.55)
   }
   const scar=noise(u*14,i+3)+.47*noise(u*33,i+19)+.22*noise(u*113,i+9)
   const top=height*(.85+.32*(scar-.7))+.52*(noise(x*2,i)-.5)
   const shore=noise(x*.071,i*40.21)
   for(let b=0;b<=ny;b++){
    const v=b/ny,y=-1.2+(Math.max(-1,top)+1.2)*v
    const shear=x+y*.15+.7*Math.sin(y*.23+t*17)+3*noise(t*11,y*.033)
    const valley=Math.abs(noise(shear*.17,y*.05)-.5)+.43*Math.abs(noise(shear*.46,y*.19)-.5)
    const rock=valley*6+noise(shear*1.21,y*.81)*.6
    pos.push(x+.21*noise(y,x),y,z+shore*7+rock-5*v+4*noise(t*11,i+v*.6))
    shade.push(i,valley,top)
    const k=base+a*(ny+1)+b
    if(b<ny&&a<nx)faces.push(k,k+ny+1,k+1,k+1,k+ny+1,k+ny+2)
   }
  }
 }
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
  if(P.y<0.) discard;
  vec3 dir=normalize(P-cameraPosition);
  float day=1.,band=hill.x;
  vec3 normal=normalize(N);
  vec2 q=vec2(P.x+.18*P.z+P.y*.17,P.y);
  float crag=fb(q*vec2(.27,.11));
  float strata=fb(q*vec2(.87,.49)+crag*3.);
  float ravine=smoothstep(.06,.62,hill.y+.28*(strata-.5));
  float light=max(0.,dot(normal,normalize(vec3(-sign(P.x),.38,-.6))));
  float faceted=(.23*crag+.76*strata)*(.33+light)*(.35+ravine);
  vec3 stone=mix(vec3(.089,.039,.123),vec3(.055,.143,.135),day);
  stone*=.5+faceted*1.18;
  float leaf=fb(q*vec2(2.8,3.7)+crag*2.);
  float canopy=smoothstep(.29,.77,.48*leaf+.52*strata);
  vec3 bush=mix(vec3(.027,.092,.088),vec3(.26,.34,.17),canopy);
  bush*=.6+light*.76+.32*crag;
  float shore=smoothstep(.1,.88,P.y+.78*(leaf-.54));
  vec3 sand=mix(vec3(.68,.56,.39),vec3(.16,.144,.12),smoothstep(.12,.51,crag));
  vec3 surface=mix(sand,bush,shore);
  float air=.58*exp(-band*.64)+.12*exp(-P.y*.43);
  vec3 c=mix(surface,vec3(.62,.763,.827),air);
  c+=vec3(1.,.733,.58)*.31*exp(-length(dir.xy-vec2(.059,.108))*6.);
  gl_FragColor=vec4(c,1.);
 }`
const water=`
 uniform sampler2D reflected;
 uniform vec4 taps[5];
 void main(){
  vec2 pix=gl_FragCoord.xy/viewport;
  vec2 p=P.xz;
  float time=clock*.26;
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
  vec2 tilt=(swell*.029+chop*.029+fine*.012+swellLine*.004)*(1.+run*.48)*fade+vec2(.023,.086)*ripple;
  vec2 uv=vec2(pix.x,1.-pix.y)+tilt*vec2(.47,1.);
  vec3 color=texture2D(reflected,clamp(uv,.002,.998)).rgb;
  vec3 deep=mix(vec3(.007,.043,.084),vec3(.019,.35,.39),run);
  float caustic=abs(swell.r+.56*chop.y+.11*sin(p.y*6.+clock));
  deep+=vec3(.042,.129,.139)*bell(caustic*14.)*fade*(.15+run*.7);
  float fresnel=.43+.57*pow(1.-clamp(eye.y+tilt.y,0.,1.),3.);
  color=mix(deep,color,fresnel);
  // The distant water lies beyond the opening and catches its light.
  vec3 farLight=haze(1.);
  color=mix(color,farLight,smoothstep(52.,235.,distanceToEye)*.63);
  float path=bell((eye.x+.059+tilt.y*1.32)*13.);
  float glimmers=pow(max(0.,.47+chop.x*.76+fine.y*.56),9.);
  color+=vec3(1.,.67,.58)*path*glimmers*3.2*fade;
  float plankton=0.;
  if(abs(ripple)>.015){
   plankton=flecks((p+swell*.01)*9.,.43)*4.+flecks((p+chop*.02)*20.,.71)*6.;
  }
  color+=vec3(.47,.8,1.)*(abs(ripple)*(.5+glimmers+plankton)+.055*glimmers);
  color+=vec3(.026,.055,.062)*max(.0,swell.x+chop.y+fine.x);
  gl_FragColor=vec4(color,1.);
 }`
export function threshold(canvas,low){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false,powerPreference:'high-performance'})
 let failed=false
 renderer.debug.onShaderError=(_gl,program,vert,frag)=>{
  failed=true;console.error(_gl.getShaderInfoLog(vert),_gl.getShaderInfoLog(frag),_gl.getProgramInfoLog(program))
 }
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(54,1,.045,1340)
 const mirrored=cam.clone(),mirror=new T.WebGLRenderTarget(1,1)
 const {tex,rand,noise}=field()
 const viewport=new T.Vector2()
 const taps=Array.from({length:5},()=>new T.Vector4(0,0,-10,0))
 const uniforms={clock:{value:0},grain:{value:tex},reflected:{value:mirror.texture},viewport:{value:viewport},energy:{value:0},taps:{value:taps}}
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
 const across=low?244:344,depth=low?139:186
 const pos=[],faces=[],uv=[],lights=[],seeds=[]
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
   if(i*j)faces.push(k-across-2,k-1,k,k-across-2,k,k-across-1)
   if(j&&i&&y>1.6&&z>-.6&&z<21){
    const cluster=noise(u*.44,z*.59)*.66+noise(u*.99,z*1.2)*.34
    const count=Math.max(0,cluster-.386)*4.2*(low?1.54:1)
    for(let n=0;n<Math.floor(count+rand());n++){
     const b=rand(),c=rand()*b,length=.025+.2*rand()**5
     for(let l=0;l<3;l++)lights.push((1-b)*pos[k*3+l]+(b-c)*pos[(k-1)*3+l]+c*pos[(k-across-2)*3+l]-(l===1?length:0))
     seeds.push(rand(),rand(),rand())
    }
   }
  }
 }
 const shell=new T.BufferGeometry()
 shell.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 shell.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 shell.setIndex(faces);shell.computeVertexNormals()
 const stone=new T.TextureLoader().load('/pavilion/assets/rock_face_03.webp',()=>{mirrorStamp=-1;canvas.dispatchEvent(new Event('mineral'))})
 stone.wrapS=stone.wrapT=T.RepeatWrapping
 uniforms.stone={value:stone}
 add(shell,`
  uniform sampler2D stone;
  varying vec2 path;
  varying vec3 norm;
  void main(){
   if(P.y<0.)discard;
   vec3 N=normalize(norm);
   vec3 V=normalize(cameraPosition-P);
   if(dot(N,V)<0.)N=-N;
   float coarse=texture2D(stone,path).r;
   float detail=texture2D(stone,path*3.29+coarse*.13).g;
   float grit=.24+coarse*1.18+detail*.61;
   float rim=pow(1.-abs(dot(N,V)),2.);
   float key=max(0.,dot(N,normalize(vec3(.1,-.25,-1.))));
   float edge=exp(-max(P.z,0.)*.57);
   float pool=fb(path*3.);
   vec3 col=vec3(.012,.026,.063)+vec3(.029,.102,.157)*pool*(.25+rim);
   col+=vec3(.425,.335,.269)*edge*(.12+key*.52+rim*.18);
   col+=vec3(.04,.098,.136)*exp(-P.y*.7);
   float wet=exp(-P.y*.67);
   col+=vec3(.085,.24,.29)*wet*pow(rim,2.)*(.5+fb(P.xz*2.+clock*.14));
   col+=vec3(.13,.19,.23)*pow(rim,4.)*smoothstep(.38,.7,detail);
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
 scene.add(new T.LineSegments(silk,new T.LineBasicMaterial({color:0x86d5f1,transparent:true,opacity:.115,depthWrite:false})))
 const swarm=new T.BufferGeometry()
 swarm.setAttribute('position',new T.Float32BufferAttribute(lights,3))
 swarm.setAttribute('seed',new T.Float32BufferAttribute(seeds,3))
 const glowworms=new T.Points(swarm,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`
 attribute vec3 seed;
 uniform vec2 viewport;
 uniform float clock,energy;
 varying vec3 tint;
 void main(){
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  float pulse=.8+.2*sin(clock*(.56+seed.y)+seed.x*28.);
  float size=viewport.y*(.14+.49*pow(seed.z,4.))/max(2.,gl_Position.w);
  gl_PointSize=clamp(size,4.,58.);
  tint=mix(vec3(.12,.44,1.),vec3(.28,1.,.83),seed.x)*pulse*(.78+seed.y+energy)*smoothstep(.5,5.,size);
 }`,fragmentShader:`
 varying vec3 tint;
 void main(){
  vec2 d=gl_PointCoord-.5;
  float r=dot(d,d);
  gl_FragColor=vec4(tint*(2.4*exp(-r*730.)+.38*exp(-r*83.)+.11*exp(-r*17.)),1.);
 }`}))
 scene.add(glowworms)
 let w,h,cursor=0,tip=0,mirrorStamp=-1
 const ray=new T.Raycaster(),waterPlane=new T.Plane(new T.Vector3(0,1,0),0)
 function resize(width,height){
  w=width;h=height
  const dpr=Math.min(devicePixelRatio,low?1.8:1.58,Math.sqrt((low?780000:1850000)/(w*h)))
  renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)
  renderer.getDrawingBufferSize(viewport)
  mirror.setSize(Math.round(viewport.x*.62),Math.round(viewport.y*.57))
  mirrorStamp=-1
 }
 function disturb(u,v,amount){
  ray.setFromCamera(new T.Vector2(2*u-1,1-2*v),cam)
  const p=ray.ray.intersectPlane(waterPlane,new T.Vector3())
  if(p&&Math.abs(p.z)<40)taps[cursor++%5].set(p.x,p.z,uniforms.clock.value,amount)
 }
 function draw(t,p,dx,dy,glow){
  const aspect=w/h,portrait=aspect<1,ratio=2*Math.tan(cam.fov*Math.PI/360)
  const r=Math.min(portrait?.212:.324,aspect*(portrait?.374:.232))
  // Advance through z=0 and beyond the outer lip at z=-4. Keep
  // the eye just above the surface as the field of view opens up.
  const travel=smooth(p/.94)
  const start=5.82/(r*ratio)
  const z=lerp(start,-14,travel)
  const x=portrait?.5:.706,y=portrait?.29:.419
  const bob=Math.sin(t*.86)*.036
  const side=(.5-x)*start*ratio*aspect
  cam.position.set(lerp(side+dx*1.92,.12,smooth(p*1.65))+.43*Math.sin(travel*Math.PI*2),lerp(2.83+dy*.82,1.35,smooth(p*1.85))+bob,z)
  cam.aspect=aspect
  const horizon=lerp(y+3.27/(start*ratio),portrait?.372:.471,smooth(p*1.23))
  cam.setViewOffset(w,h,0,(.5-horizon)*h,w,h)
  cam.updateMatrixWorld()
  mirrored.copy(cam);mirrored.position.y=-cam.position.y
  mirrored.setViewOffset(w,h,0,(horizon-.5)*h,w,h)
  uniforms.clock.value=t;uniforms.energy.value=glow
  if(mirrorStamp<0||t-mirrorStamp>.042||tip!==p){
   lake.visible=false;renderer.setRenderTarget(mirror);renderer.render(scene,mirrored)
   renderer.setRenderTarget(null);lake.visible=true;mirrorStamp=t;tip=p
  }
  renderer.render(scene,cam)
  if(failed)throw new Error('Landscape shader unavailable')
 }
 function dispose(){
  scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
  stone.dispose();tex.dispose();mirror.dispose();renderer.dispose()
 }
 return {draw,resize,disturb,dispose}
}
