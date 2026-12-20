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

  vec3 high=mix(vec3(.039,.042,.112),vec3(.127,.089,.175),exp(-h*4.1));
  vec3 c=mix(high,haze(day),horizon);
  vec2 wind=(ray.xz+vec2(.03,.04))/(.13+h)*vec2(1.,1.7);
  float plume=fb(wind*.9+vec2(t,0.));
  float cirrus=fb(wind*vec2(2.,3.)+plume*2.-vec2(t,0.));
  float clouds=smoothstep(.31,.79,.41*plume+.59*cirrus);
  c+=clouds*mix(vec3(.31,.13,.161),vec3(.218,.225,.24),day)*(.38+.54*exp(-h*4.));
  float veil=fb(wind*vec2(4.6,7.)+.8*cirrus-vec2(.0,t*3.));
  c+=vec3(.09,.10,.172)*smoothstep(.19,.7,veil)*smoothstep(.025,.38,h);
  c+=vec3(.11,.079,.115)*pow(clouds,2.)*smoothstep(.14,.39,h);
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
  [-345,[[-.74,.59,24],[-.292,.219,16],[.36,.28,16],[.64,.29,25],[.96,.4,29]]],
  [-222,[[-.35,.31,9.1],[-.22,.124,11.2],[.212,.108,4.3],[.328,.176,10.6],[.53,.27,13.2],[.74,.32,10]]],
  [-154,[[-.66,.358,12.8],[-.33,.187,7.6],[-.13,.073,3.45],[.568,.184,7.2],[.498,.128,6.1]]],
  [-120,[[-.694,.333,11.4],[-.425,.118,4.1],[.84,.19,8],[.69,.09,3.5]]],
  [-49,[[-.53,.28,6.8],[-.31,.109,2.4],[.94,.44,8.4],[.59,.144,3.7]]]
 ]
 for(const [i,[z,lobes]] of banks.entries()){
  const nx=low?610:990,ny=low?15:21
  const base=pos.length/3
  for(let a=0;a<=nx;a++){
   const t=a/nx*2-1
   const x=t*(20-z)*1.38
   const u=x/(20-z)
   let height=-1
   for(const [centre,width,peak] of lobes){
    const d=Math.abs(u-centre)/width
    height=Math.max(height,peak*Math.pow(Math.max(0,1-d*d),1.19)-.55)
   }
   const scar=noise(u*14,i+3)+.47*noise(u*33,i+19)+.22*noise(u*113,i+9)
   const top=height*(.94+.143*(scar-.7))+.28*(noise(x*2,i)-.5)+.39*(noise(x*.675,i+2)-.5)
   const shore=noise(x*.071,i*40.21)
   for(let b=0;b<=ny;b++){
    const v=b/ny,y=-1.2+(Math.max(-1,top)+1.2)*v
    const shear=x+y*.15+.7*Math.sin(y*.23+t*17)+3*noise(t*11,y*.033)
    const valley=Math.abs(noise(shear*.17,y*.05)-.5)+.43*Math.abs(noise(shear*.46,y*.19)-.5)
    const rock=valley*6+noise(shear*1.21,y*.81)*.6
    pos.push(x+.21*noise(y,x),y,z+shore*9+rock*.51-6*v+3*noise(t*11,i+v*.6))
    shade.push(i,valley,top)
    const k=base+a*(ny+1)+b
    if(a&&b&&Math.max(y,pos[(k-ny-1)*3+1])>0){
     const q=k-ny-2
     faces.push(q,q+ny+1,q+1,q+1,q+ny+1,k)
    }
   }
  }
 }
 // Low outlying islets. Each shoreline has an eroded shelf, a windward
 // rock face and a wider lee beach. The camera and reflections see the
 // same coves and the same canopy silhouette.
 function islet(cx,cz,rx,rz,h,az,seed){
  const start=pos.length/3,n=low?102:182,m=low?16:22
  const sn=Math.sin(az),cs=Math.cos(az)
  for(let i=0;i<=n;i++){
   const a=tau*i/n,dx=Math.cos(a),dz=Math.sin(a)
   const bluff=1+.154*Math.cos(3*a+seed)+.086*Math.sin(7*a+seed)
   const ledge=.76+.28*noise(seed+dx*4,dz*4)+.066*noise(dx*24,dz*24)
   const beach=Math.max(0,Math.sin(a+.7))
   for(let j=0;j<=m;j++){
    const r=1-j/m,x=r*dx*rx*bluff*ledge,z=r*dz*rz*bluff*ledge
    const u=cx+x*cs+z*sn,v=cz+z*cs-x*sn
    const ridge=.72+.33*noise(u*.2,v*.15)+.09*noise(u*1.45,v*1.45)
    const rise=(1-r)**(.61+.55*beach)
    const canopy=.44*noise(u*1.4,v*1.9)+.16*noise(u*4.1,v*3.6)-.21
    const y=-.25+rise*(h*ridge+canopy)+canopy*(1-r*r)
    pos.push(u,y,v);shade.push(2.23,.12+ridge*.23,h)
    const k=start+i*(m+1)+j
    if(i<n&&j<m)faces.push(k,k+1,k+m+1,k+1,k+m+2,k+m+1)
   }
  }
 }
 islet(-7.8,-137,14,6.7,3.84,-.22,4)
 islet(-1.3,-137,9.1,5.5,2.03,.5,7)
 islet(10.2,-139,1.98,1.7,.97,.6,9)
 islet(48.3,-116,11.7,5.6,4.84,.53,51)
 islet(38.8,-121,7,5.2,2.75,-.6,16)
 // Wind-pruned crowns in groups along the slopes. Join them to the
 // land buffer so they occlude one another and appear in the mirror too.
 const landEnd=pos.length/3
 for(let j=0;j<landEnd;j++){
  const i=3*j,x=pos[i],y=pos[i+1],z=pos[i+2],band=shade[i]
  if(y<.45||band<1.8||Math.abs(x)>150||y<shade[i+2]*.43)continue
  const density=noise(x*.16,z*.26)
  const r=noise(j*.761,band+10.41)
  if(r>(low?.18:.095)*(.42+density))continue
  const spread=(.13+.32*noise(z*4,x*3))*(.78+density*.46)
  const height=spread*(.62+.61*noise(j,58.13))
  const start=pos.length/3
  for(let a=0;a<7;a++){
   const angle=tau*a/7
   const radius=spread*(.75+.43*noise(x+a,j))
   const h=height*(.53+.29*noise(j+a,4))
   pos.push(x+radius*Math.cos(angle),y+h,z+radius*Math.sin(angle))
   shade.push(band,.24+density*.3,-1)
   const k=start+a,l=start+(a+1)%7
   faces.push(k,start+7,l,l,start+8,k)
  }
  pos.push(x+spread*.23,y+height,z,x,y-height*.84,z)
  shade.push(band,.57,-1,band,.09,-1)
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
  // Large sunlit slopes and cooler folds separated by narrow headlands.
  float crag=fb(q*vec2(.151,.092)+P.z*.043);
  float strata=fb(q*vec2(.87,.49)+crag*3.);
  float ravine=smoothstep(.06,.62,hill.y+.28*(strata-.5));
  float light=max(0.,dot(normal,normalize(vec3(-sign(P.x),.38,-.6))));
  float faceted=(.23*crag+.76*strata)*(.33+light)*(.35+ravine);
  vec3 stone=mix(vec3(.089,.039,.123),vec3(.055,.143,.135),day);
  stone*=.5+faceted*1.18;
  float leaf=n(q*vec2(2.8,3.7)+crag*2.);
  vec2 brush=q*vec2(1.4,1.7)+crag*.7;
  float crown=.64*n(brush*.83+leaf*.65)+.36*n(brush*2.7);
  float canopy=smoothstep(.30,.73,.26*leaf+.33*strata+.41*crown);
  float scatter=smoothstep(.44,.82,crown)*(.6+leaf);
  vec3 bush=mix(vec3(.023,.074,.068),vec3(.153,.243,.154),canopy);
  bush*=.63+light*.71+.27*crag;
  bush+=vec3(.049,.057,.029)*scatter;
  bush*=.74+.42*smoothstep(.0,1.2,P.y);

  vec3 sand=mix(vec3(.68,.56,.39),vec3(.16,.144,.12),smoothstep(.12,.51,crag));
  // Broken sandstone seams below the canopy and a narrow tidal shelf.
  float face=smoothstep(.53,.84,strata+.26*(crag-.43));
  float tide=smoothstep(.03,.38,P.y+.24*(leaf-.5));
  vec3 seam=mix(vec3(.154,.142,.157),vec3(.42,.381,.315),crag)*(.61+.63*light);
  float split=sin(P.y*23.+2.*q.x+strata*12.);
  seam*=.94+.085*split+.23*(leaf-.5);
  float beach=smoothstep(.36,.62,crag+.15*strata);
  float bank=smoothstep(.12,.61,P.y+.26*(leaf-.56)-face*.84-.12*beach);
  seam=mix(seam,vec3(.68,.562,.4)*(.65+.4*crag),beach*(1.-smoothstep(.17,.51,P.y)));
  float lichen=n(q*vec2(9.3,12.)+crown*3.);
  bush*=.78+.49*lichen;
  bush+=vec3(.067,.078,.034)*smoothstep(.51,.8,lichen)*smoothstep(.49,.73,crown);
  float catchLight=smoothstep(.34,.76,crag+.19*hill.y);
  float grass=smoothstep(.48,.83,crag+.15*P.y/max(1.,hill.z)-.21*leaf);
  bush=mix(bush,vec3(.31,.331,.175)*(.56+.34*light+.18*strata),grass*.79);
  bush*=.74+.4*catchLight;
  if(hill.z<0.)bush=mix(bush,vec3(.113,.174,.093),.32)*(.67+.41*max(0.,normal.y)+.27*light);
  vec3 surface=mix(mix(sand,seam,tide),bush,bank);
  surface+=vec3(.149,.174,.19)*(1.-smoothstep(.02,.15,P.y))*(.33+.66*leaf);
  float air=clamp(.71*exp(-band*.65)+.054*exp(-P.y*.38)+.027*strata,0.,.83);
  vec3 c=mix(surface,vec3(.61,.649,.711),air);
  c+=vec3(1.,.733,.58)*.31*exp(-length(dir.xy-vec2(.059,.108))*6.);
  gl_FragColor=vec4(c,1.);
 }`
const water=`
 uniform sampler2D reflected;
 uniform vec4 taps[5];
 uniform vec3 mooring;
 uniform float yaw,underway;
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
  vec2 catspaw=rnd(p*vec2(.093,.16)-vec2(time*.34,.0)).rg;
  float breeze=smoothstep(.24,.77,catspaw.x+.21*swell.y);
  tilt*=.76+.56*breeze;
  // Long oblique fetch with short wind ripples riding its shoulders.
  float roll=sin(dot(p,vec2(.6,1.38))+clock*1.13+catspaw.y);
  tilt+=vec2(.003,.006)*roll*fade;
  tilt+=fine*.012*breeze*fade;
  vec2 uv=vec2(pix.x,1.-pix.y)+tilt*vec2(.47,1.);
  vec3 color=texture2D(reflected,clamp(uv,.002,.998)).rgb;
  vec3 deep=mix(vec3(.007,.043,.084),vec3(.012,.27,.324),run);
  float caustic=abs(swell.r+.56*chop.y+.11*sin(p.y*6.+clock));
  deep+=vec3(.042,.129,.139)*bell(caustic*14.)*fade*(.15+run*.7);
  float fresnel=.35+.65*pow(1.-clamp(eye.y+tilt.y,0.,1.),3.);
  deep+=vec3(.026,.061,.054)*catspaw.y*run;
  color=mix(deep,color,fresnel);
  float reach=smoothstep(5.,46.,distanceToEye);
  float sandbar=smoothstep(.18,.82,catspaw.y+.17*swell.x)*reach;
  color+=vec3(.012,.088,.072)*sandbar*(1.-fresnel)*run;
  color+=vec3(.027,.046,.061)*breeze*run*fade;
  color+=vec3(.108,.132,.157)*smoothstep(.35,.68,chop.y+fine.y*.51)*breeze*fade;
  // The distant water lies beyond the opening and catches its light.
  vec3 farLight=haze(1.);
  color=mix(color,farLight,smoothstep(52.,235.,distanceToEye)*.63);
  float path=bell((eye.x+.059+tilt.y*1.32)*13.);
  float glimmers=pow(max(0.,.47+chop.x*.76+fine.y*.56),9.);
  float glitter=bell((eye.y-.106+tilt.y*3.2)*18.)*bell((eye.x+.059+tilt.x*3.)*21.);
  color+=vec3(1.,.801,.605)*(path*glimmers*2.6*fade+glitter*(.13+.66*breeze));
  // Hull contact, bow wavelets and warm sparkle over the moving surface.
  vec2 d=p-mooring.xz;
  vec2 hull=vec2(dot(d,vec2(cos(yaw),sin(yaw))),dot(d,vec2(-sin(yaw),cos(yaw))));
  float waterline=length(hull/vec2(10.35,2.8));
  float wake=waterline+.081*swell.x+.065*chop.x+.047*fine.y;
  color*=.45+.55*smoothstep(.84,1.62,wake);
  color+=vec3(.47,.76,.79)*bell((wake-1.01)*26.)*(.26+.48*fine.r);
  color+=vec3(.82,.74,.53)*pow(max(.0,1.-abs(eye.x+.059+tilt.y*1.24)*6.),3.)*smoothstep(.34,.63,chop.y+fine.x*.48)*fade;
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
  gl_FragColor=vec4(color,1.);
 }`
export function threshold(canvas,low){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:!low&&devicePixelRatio<1.5,powerPreference:'high-performance'})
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
 let vessel
 const uniforms={underway:{value:0},mooring:{value:berth.clone()},yaw:{value:0},clock:{value:0},grain:{value:tex},reflected:{value:mirror.texture},viewport:{value:viewport},energy:{value:0},taps:{value:taps}}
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
 stone.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
 uniforms.stone={value:stone}
 const cave=add(shell,`
  uniform sampler2D stone;
  varying vec2 path;
  varying vec3 norm;
  void main(){
   if(P.y<0.)discard;
   vec3 N=normalize(norm);
   vec3 V=normalize(cameraPosition-P);
   if(dot(N,V)<0.)N=-N;
   float coarse=texture2D(stone,path).r;
   float detail=texture2D(stone,path*4.13+coarse*.073,-.4).g;
   float ridge=texture2D(stone,path.yx*8.18+detail*.029,-.35).r;
   float grit=.124+coarse*1.18+detail*.64+ridge*.39;
   // Damp limestone ledges. Derivatives stay in the same local surface
   // frame as the texture so recesses stay put during the glide.
   vec3 tx=dFdx(P),ty=dFdy(P);
   vec3 a=cross(ty,N),b=cross(N,tx);
   float area=dot(tx,a);
   float relief=.023*coarse+.008*detail+.003*ridge;
   N=normalize(N-sign(area)*(a*dFdx(relief)+b*dFdy(relief))/max(abs(area),.0000001));
   float rim=pow(1.-abs(dot(N,V)),2.);
   float key=max(0.,dot(N,normalize(vec3(.1,-.25,-1.))));
   float edge=exp(-max(P.z,0.)*.57);
   float pool=fb(path*3.);
   vec3 col=vec3(.048,.028,.079)+vec3(.069,.066,.132)*pool*(.25+rim);
   col+=vec3(.429,.351,.314)*edge*(.12+key*.52+rim*.18);
   col+=vec3(.04,.098,.136)*exp(-P.y*.7);
   float wet=exp(-P.y*.67);
   col+=vec3(.089,.181,.246)*wet*pow(rim,2.)*(.5+fb(P.xz*2.+clock*.14));
   col+=vec3(.17,.19,.23)*pow(rim,3.)*smoothstep(.38,.7,detail);
   float salt=pow(max(.0,dot(N,normalize(V+vec3(.26,.37,-.89)))),19.);
   col+=vec3(.135,.176,.229)*salt*(.17+wet+edge);
   col+=vec3(.023,.049,.088)*smoothstep(.47,.71,pool)*rim;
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
  gl_FragColor=vec4(tint*(3.6*exp(-r*1450.)+.31*exp(-r*130.)+.072*exp(-r*24.)),1.);
 }`}))
 scene.add(glowworms)
 let w,h,cursor=0,tip=0,mirrorStamp=-1,near=false
 const ray=new T.Raycaster(),waterPlane=new T.Plane(new T.Vector3(0,1,0),0)
 function resize(width,height,quality=1){
  w=width;h=height
  const dpr=Math.min(devicePixelRatio,low?2.35:2,Math.sqrt((low?1530000:3450000)/(w*h)))*quality
  renderer.setDrawingBufferSize(w,h,dpr)
  renderer.getDrawingBufferSize(viewport)
  mirror.setSize(Math.round(viewport.x*.49),Math.round(viewport.y*.46))
  mirrorStamp=-1
 }
 function disturb(u,v,amount){
  ray.setFromCamera(new T.Vector2(2*u-1,1-2*v),cam)
  const p=ray.ray.intersectPlane(waterPlane,new T.Vector3())
  if(p&&Math.abs(p.z)<40)taps[cursor++%5].set(p.x,p.z,uniforms.clock.value,amount)
 }
 function moor(factory){
  vessel??=factory(scene,renderer,low,berth)
  mirrorStamp=-1
 }
 function depart(){
  vessel?.dispose();vessel=null
 }
 function draw(t,p,dx,dy,glow,progress=-1,orbit=0,elevation=0,paint=0){
  const aspect=w/h,portrait=aspect<1,ratio=2*Math.tan(cam.fov*Math.PI/360)
  const r=Math.min(portrait?.212:.324,aspect*(portrait?.374:.232))
  const start=5.82/(r*ratio)
  const x=portrait?.5:.706,y=portrait?.29:.419
  const bob=Math.sin(t*.86)*.032
  const side=(.5-x)*start*ratio*aspect
  const travel=smooth(p/.83)
  const approach=smooth((p-.44)/.56)
  const pass=smooth((progress+.18)/.51)
  const skim=smooth((progress-.22)/.28)
  const distance=portrait?Math.max(26,23.8/aspect):Math.max(24,38/aspect)
  const z=lerp(lerp(start,-15,travel),berth.z+distance+7-9*pass-8*skim,approach)
  const run=smooth((p-.38)/.53)
  const angle=.182+.246*run+.275*approach-.49*pass+orbit+.012*Math.sin(t*.29)
  const height=lerp(lerp(2.83+dy*.82,1.38,smooth(p*1.8)),4.6+pass*3.3+elevation*12,approach)
  const slide=lerp(side+dx*1.92,.12,smooth(p*1.93))+.45*Math.sin(travel*Math.PI*2)
  cam.position.set(lerp(slide,berth.x,smooth((p-.52)/.389)),lerp(height,1.05,skim)+bob,z)
  cave.visible=strands.visible=glowworms.visible=z> -4.1
  cam.aspect=aspect
  const horizon=lerp(y+3.27/(start*ratio),portrait?.378:.48,smooth(p*1.6))
  const line=lerp(horizon,(portrait?.344:.461)-(height-2.34)/Math.max(12,z-berth.z)/ratio,approach)
  const off=(.5-line)*(1-skim)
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
  const reach=portrait?59:98
  anchor.x-=away*reach
  anchor.z-=reach*away*(.454-.135*away)
  uniforms.underway.value=4*run*away
  vessel?.update(t,angle,paint,anchor,p>.27&&skim<.93)
  uniforms.clock.value=t;uniforms.energy.value=glow
  if(skim<.9&&(mirrorStamp<0||t-mirrorStamp>(low?.081:.047)||tip!==p+progress)){
   lake.visible=false;renderer.setRenderTarget(mirror);renderer.render(scene,mirrored)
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
  stone.dispose();tex.dispose();mirror.dispose();renderer.dispose()
 }
 return {draw,resize,disturb,dispose,moor,depart,renderer,surface}
}
