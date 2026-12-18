// A west-facing ridge above a fictional Hauraki Gulf inlet. Metres. The
// platforms are part of the slope, so roots, buttresses and stones all
// meet the same surface, even from the uphill side.
const {PI,sin,cos,abs,min,max,pow,hypot,floor}=Math
const tau=PI*2,sea=-15
function ease(x){x=max(0,min(1,x));return x*x*(3-2*x)}
export function height(x,z){
 const r=hypot(x,z)
 const d=max(abs(x)-10.1,abs(z)-3.7)
 const undulation=.42*sin(.62*x+.23*z)+.33*cos(.74*z-.5*x)+.16*sin(1.49*x+1.67*z)
 const slope=1.9-.32*z-.114*x-.32*max(0,-z-4)
 const hillside=slope+ease(d/5)*(undulation+1.4*sin(x*.16-.6)*cos(z*.1))
 const bluff=min(hillside,2.96+max(0,d)*.56)
 const well=max(2.68-x,x-8.39,abs(z)-3.64,0)
 const platform=min(bluff,.21+well*1.7)
 return platform-(23+max(0,platform))*ease((r+3.4*sin(x*.32)+sin(z*.44)*5-19)/29)
}

export function landscape({T,scene,low,tex}){
 const group=new T.Group()
 group.name='Ridge vegetation and coast';scene.add(group)
 const V=(...a)=>new T.Vector3(...a),up=V(0,1,0)
 const at=(x,z)=>V(x,height(x,z),z)
 const offset=(p,a,d,y)=>V(p.x+d*cos(a),p.y+y,p.z+d*sin(a))
 const dusk={value:0}
 let seed=140918
 const R=(a=0,b=1)=>a+(b-a)*((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const choose=a=>a[floor(R(0,a.length))]
 const asset=file=>'/agency-home/pavilion/assets/'+file+'.webp'
 const colors=new Map()
 function color(hex){
  if(!colors.has(hex))colors.set(hex,new T.Color(hex))
  return colors.get(hex)
 }
 function draw(name,g,m,cast=false,receive=false){
  const node=new T.Mesh(g,m)
  node.name=name;node.castShadow=cast;node.receiveShadow=receive;group.add(node)
  return node
 }
 function batch(){
  const p=[],uv=[],c=[],index=[]
  function put(q,hex,k=1,u=0,v=0){
   const n=p.length/3,l=color(hex)
   p.push(q.x,q.y,q.z);c.push(l.r*k,l.g*k,l.b*k);uv.push(u,v);return n
  }
  function quad(a,b,d,e){index.push(a,d,b,b,d,e)}
  function geo(){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(p,3))
   g.setAttribute('color',new T.Float32BufferAttribute(c,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.setIndex(index);g.computeVertexNormals()
   return g
  }
  return {put,quad,geo,index}
 }
 // One small, seamless noise field for cirrus, the cloud banks, gulf
 // ripples and haze. No colour plate is used behind the building.
 const pixels=new Uint8Array(128*128)
 for(let i=0;i<pixels.length;i++)pixels[i]=R(0,256)
 function field(data,n){
  const t=new T.DataTexture(data,n,n,T.RedFormat)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=t.needsUpdate=true
  return t
 }
 const air=field(pixels,128)
 const atmos={air:{value:air},dusk}
 const vertexShader=`
 varying vec3 w;
 void main(){
  w=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }`
 function weather(name,geometry,main){
  const mat=new T.ShaderMaterial({vertexShader,uniforms:atmos,side:T.DoubleSide,
   fragmentShader:`
   varying vec3 w;
   uniform sampler2D air;
   uniform float dusk;
   float noiseAt(vec2 p){return texture2D(air,(p+.5)/128.).r;}
   float cloud(vec2 p){
    return .47*noiseAt(p)+.25*noiseAt(p*2.07)+.15*noiseAt(p*4.27)+.084*noiseAt(p*8.66)+.046*noiseAt(p*17.4);
   }
   void main(){
    vec3 d=normalize(w-cameraPosition);
    vec3 col;
    ${main}
    gl_FragColor=vec4(pow(max(col,vec3(0.)),vec3(2.2)),1.);
    #include <colorspace_fragment>
   }`})
  return draw(name,geometry,mat)
 }
 const sky=weather('High cloud and afterglow',new T.SphereGeometry(1380,24,12),`
   float h=max(.0,d.y);
   float light=pow(max(0.,dot(d,normalize(vec3(.25,.16,-1.)))),14.);
   vec2 p=d.xz*vec2(1.64,1.52)/(h+.18)+vec2(42.24,7.3);
   vec2 off=vec2(noiseAt(p*.78),noiseAt(p*.67+5.))-.5;
   p+=off*.78;
   float a=cloud(p),b=cloud(p*vec2(2.7,1.75)+vec2(28.,1.));
   float density=.48*a+.38*b+.14*cloud(5.1*p);
   float cover=smoothstep(.45,.59,density)*smoothstep(.0,.055,h);
   float facing=clamp((density-cloud(p+vec2(-.043,.087)))*3.2+.61-1.7*(density-.53),0.,1.);
   vec3 warm=mix(vec3(.816,.698,.768),vec3(.334,.281,.585),1.-exp(-2.37*h));
   warm+=light*vec3(.127,.106,.068);
   vec3 day=mix(vec3(.803,.875,.92),vec3(.19,.49,.75),1.-exp(-4.7*h));
   vec3 rose=mix(vec3(.514,.364,.468),vec3(.81,.626,.687),facing)+light*vec3(.073,.06,.06);
   vec3 white=mix(vec3(.586,.678,.774),vec3(1.,.977,.936),facing);
   col=mix(mix(day,warm,dusk),mix(white,rose,dusk),cover*.89);
   float core=max(0.,dot(d,normalize(vec3(18.,22.-17.*dusk,27.))));
   col+=vec3(.79,.64,.37)*(pow(core,220.)*.33+smoothstep(.99995,.99999,core))*(1.-.82*cover);
 `)
 sky.material.depthWrite=false;sky.renderOrder=50;sky.frustumCulled=false
 const tide=weather('Sheltered gulf',new T.PlaneGeometry(1720,1720).rotateX(-PI/2),`
   float distanceToShore=length(w.xz);
   vec2 q=w.xz*vec2(.39,.84);
   float chop=cloud(q*.37)+.4*noiseAt(q);
   float swell=.67*noiseAt(q*vec2(.044,.31))+.33*noiseAt(q*vec2(.11,.52));
   float tide=.4*noiseAt(q*.061)+.31*noiseAt(q*.263)+.29*chop;
   // Wind streaks, capillary ripples and grazing highlights retain
   // detail close to shore while the distant channel stays calm.
   vec2 wind=vec2(.53*q.x+.041*q.y,2.35*q.y-.137*q.x);
   float chopA=texture2D(air,(wind+vec2(.6,2.3)*swell)/128.,-.95).r;
   float chopB=texture2D(air,(wind*vec2(1.87,1.41)-chopA*.71)/128.,-1.2).r;
   float ripples=.61*chopA+.39*chopB;
   float fleck=smoothstep(.72,.91,ripples)*smoothstep(.34,.71,swell);
   float grazing=1.-smoothstep(.0,.48,-d.y);
   vec3 day=mix(vec3(.14,.465,.52),vec3(.46,.614,.752),grazing);
   vec3 night=mix(vec3(.151,.181,.268),vec3(.724,.56,.602),grazing);
   float shimmer=pow(max(0.,dot(normalize(d.xz),vec2(.24,-.97))),42.);
   col=mix(day,night,dusk)+.22*(tide-.52)+.115*(swell-.5)+.2*shimmer*smoothstep(.6,.93,chop);
   float breeze=1.-smoothstep(132.,330.,distanceToShore);
   col+=breeze*(.215*(ripples-.5)+vec3(.63,.62,.532)*fleck*(1.-.68*dusk));
   col=mix(col,mix(vec3(.764,.827,.878),vec3(.805,.664,.719),dusk),.57*smoothstep(132.,810.,distanceToShore));
 `)
 tide.position.y=sea
 // Independent irregular ridges leave navigable channels between headlands.
 const land=batch()
 function island(a,radius,span,alt,phase){
  const n=low?60:84,m=low?5:6
  for(let i=0;i<=n;i++){
   const t=i/n,angle=a+(t-.5)*span
   const k=pow(max(0,sin(PI*t)),.54)
   const lobe=.84+.14*sin(phase+13*t)+.051*sin(31*t)+.025*sin(76*t)+.017*sin(131*t+phase)
   const length=radius*(1+.095*sin(phase+11*t)+.025*cos(22*t))
   for(let j=0;j<=m;j++){
    const v=j/m,rad=length*(.81+.37*v)
    const lift=(alt+1.7)*k*lobe*pow(sin(PI*v),.63)-1.7
    const y=sea+lift+R(-.59,.59)+.39*sin(160*t+phase)
    const shade=min(1.4,.68+.14*cos(t*47+phase)+.107*sin(33*t+14*v)+.14*v+R(0,.25))
    const n=land.put(V(sin(angle)*rad,y,-cos(angle)*rad),0xffffff,shade)
    if(i&&j)land.quad(n-m-2,n-1,n-m-1,n)
   }
  }
 }
 ;[[.23,570,1.62,31,2.1],[-.71,320,1.06,28,4.9],[.84,266,.97,22,3.3],[.48,382,.47,14,7],
  [1.32,153,.61,21,3.8],[2.2,360,1.31,30,4.73],[2.79,560,.95,29,1.63],
  [3.54,282,.95,31,1.91],[4.72,282,1.13,32,2.38],[5.21,165,.76,27,2.62]].forEach(a=>island(...a))
 const islandNode=weather('Offshore headlands',land.geo(),`
   float f=cloud(w.xz*.12+w.y*.15);
   // The tree canopy follows the coastline in bearing and elevation so
   // a steep return slope cannot stretch the foliage into stripes.
   vec2 treePlane=vec2(275.*atan(w.x+.37*w.z,w.z-.37*w.x),w.y+.031*length(w.xz));
   float crown=texture2D(air,treePlane*.011,-.58).r+.53*texture2D(air,treePlane*.018,-.7).r;
   vec2 slope=treePlane*vec2(.64,.34);
   float dapple=noiseAt(slope)+.61*noiseAt(slope*2.52);
   float surf=1.-smoothstep(-15.,-14.4,w.y);
   float edge=1.-smoothstep(-15.,-13.91,w.y);
   float l=length(w.xz);
   float haze=smoothstep(84.,690.,l);
   vec3 day=mix(vec3(.161,.269,.246),vec3(.66,.763,.84),haze);
   vec3 night=mix(vec3(.204,.153,.213),vec3(.689,.543,.628),haze);
   vec3 brush=mix(vec3(.014,.043,-.059),vec3(.03,-.008,-.035),dusk);
   col=mix(day,night,dusk)+(.17*(f-.5)+.18*(crown-.72)+.11*(dapple-.79)+.26*(shade-.9)+.075*surf-.11*edge)*(1.-.87*haze);
   col+=brush*(1.-haze)*smoothstep(.28,.57,f);
 `)
 islandNode.material.vertexShader='attribute vec3 color; varying float shade;'+vertexShader.replace('w=','shade=color.r;w=')
 islandNode.material.fragmentShader='varying float shade;'+islandNode.material.fragmentShader

 const wood=batch(),canopy=batch(),grass=batch(),ferns=batch(),rocks=batch()
 const coverSize=256,cover=new Uint8Array(coverSize**2).fill(255)
 function contact(x,z,r,k=.78){
  const size=coverSize/48,u=x*size+128,v=z*size+128,w=r*size
  for(let i=max(0,floor(u-w));i<min(256,u+w);i++)for(let j=max(0,floor(v-w));j<min(256,v+w);j++){
   const f=((i-u)**2+(j-v)**2)/(w*w)
   if(f<1)cover[i+j*256]*=1-k*(1-f)**2
  }
 }
 // Twisted, fluted bole sections and gently curving roots. Keep the
 // cross section perpendicular to each limb all the way out to its forks.
 function limb(a,b,r,s,bend,detail=1,tint=0xcebdb0){
  const axis=b.clone().sub(a),len=axis.length()
  const u=V().crossVectors(axis,abs(axis.y)>.92*len?V(0,0,1):up).normalize()
  const v=V().crossVectors(axis,u).normalize(),phase=R(0,tau)
  const sides=detail===1?4:detail===2?6:low?8:11
  const mid=V(R(-bend,bend),R(-bend*.34,bend*.34),R(-bend,bend))
  for(let j=0;j<=detail;j++){
   const f=j/detail
   const center=a.clone().lerp(b,f).addScaledVector(mid,sin(f*PI))
   const width=s+(r-s)*pow(1-f,1.22)
   for(let i=0;i<=sides;i++){
    const q=i/sides*tau
    const groove=1+.12*sin(4*q+phase+f)+.064*cos(7*q+f*4)
    const p=center.clone().addScaledVector(u,width*groove*cos(q)).addScaledVector(v,width*groove*sin(q))
    const idx=wood.put(p,tint,(groove-.12)*(.8+.2*f),i/sides*max(1,r*6|0),f*len*.82)
    if(i&&j)wood.quad(idx-sides-2,idx-sides-1,idx-1,idx)
   }
  }
 }
 function spray(p,a,h,w,value,tint=0xe0dfbf){
  const base=V(cos(a),h,sin(a)).normalize(),side=V(-sin(a),0,cos(a)).applyAxisAngle(base,R(-1.35,1.35))
  const u=R()>.5?.502:.002,v=R()>.5?.502:.002
  const lean=V().crossVectors(base,side)
  const steps=low||w>.75?1:2
  for(let j=0;j<=steps;j++){
   const f=j/steps,m=p.clone().addScaledVector(base,w*f).addScaledVector(lean,.13*w*sin(PI*f))
   const span=w*(.4+.125*f)
   const i=canopy.put(m.clone().addScaledVector(side,-span),tint,value*(.45+.72*f),u,v+.496*f)
   canopy.put(m.addScaledVector(side,span),tint,value*(.42+.67*f),u+.496,v+.496*f)
   if(j)canopy.quad(i-2,i-1,i,i+1)
  }
 }
 const palette=[0xfdedc2,0xe5dcb8,0xcfcaaf,0x9ea996,0xdedebb]
 function crown(p,w,n,level,tint=choose(palette)){
  for(let i=0;i<n;i++){
   const a=i*2.39996,d=R(0,.42),z=R(-.15,.36)
   const b=offset(p,a,d*w*.69,w*z*.68)
   spray(b,a,R(-.53,1.31),w*R(.7,1.12),level*(.77+z)*R(.79,1.19),tint)
  }
 }
 function tree(x,z,h,w,lean,hero=false){
  seed=abs((x*47387+z*86314)|0)
  const base=at(x,z)
  contact(x,z,2.3*w,.82)
  const root=base.clone().addScaledVector(up,-.61*w)
  const fork=base.clone().add(V(lean*.32,h*.335,-.13))
  limb(root,fork,.52*w,.248*w,.23*w,5)
  if(hero)for(let k=0;k<10;k++){
   const a=k*tau/10,p=offset(base,a,R(.82,1.82),0)
   p.y=height(p.x,p.z)-.12
   limb(offset(base,a,.22,.52),p,.226*w,.022,.21,4)
  }
  const arms=hero?6:4
  for(let j=0;j<arms;j++){
   const heading=tau*j/arms+R(-.27,.27)
   const start=fork.clone().lerp(base,R(.02,.59))
   const q=offset(fork,heading,w*R(.7,1.91),h*R(.151,.37));q.x+=lean*.55
   if(hero){
    const mid=start.clone().lerp(q,.47).add(V(R(-.57,.57),R(-.49,.41),R(-.36,.36)))
    if(x>0){mid.x+=(j%2===0?.64:-.32);q.x+=.72*cos(heading)}
    limb(start,mid,.225*w,.159*w,.16*w,4)
    limb(mid,q,.174*w,.087*w,.29*w,4)
   }else limb(start,q,.198*w,.092*w,.32*w,3)
   const forks=hero?5:3
   for(let k=0;k<forks;k++){
    const a=heading+R(-1.36,1.36),tip=offset(q,a,R(.71,2.37)*w,h*R(.103,.252))
    const elbow=q.clone().lerp(start,R(0,.042))
    limb(elbow,tip,.115*w,.031*w,.32*w,hero?3:2)
    const twigs=hero?7:4
    for(let m=0;m<twigs;m++){
     const az=a+m*2.4,b=offset(tip,az,R(.34,1.36)*w,R(.18,1.39)*w)
     limb(tip,b,.038*w,.008,.11,1)
     crown(b,R(.72,1.28)*w,hero?low?10:13:low?8:10, .54+.41*(b.y-base.y)/h)
    }
   }
  }
 }
 tree(-13.12,.51,10.38,1.18,-.26,true)
 tree(12.78,.12,9.76,1.045,.7,true)
 for(const [x,z,h,w] of [[-15,-7,9,1.13],[-17,5,7,1.12],[-18,12,9,1.07],[15,-6,7,1.07],[19,5,9,1.26],[18,13,12,1.26],
  [-9,-15,6,.86],[-1.34,-19,4.41,.62],[-20,-16,7,.85],[19,-17,6,1],[11,17,5.5,.88],[-13,21,6,.86],[-5,23,5,.78],[3,23,6,.85]])
   tree(x,z,h,w,R(-1.2,1.2))
 // Arching, keeled harakeke, toetoe and tī kōuka leaves. The lower
 // leaves droop furthest. Each plant turns independently on its slope.
 function straps(p,h,kind){
  const cabbage=kind===2,rush=kind===0,leafCount=(low?10:14)*(cabbage?3:1)
  const phase=R(0,tau),fan=R(0,tau)
  const palette=cabbage?[0x7e8039,0x5c6922,0x899231]:rush?[0xc2ab67,0x80783d,0x938641]:[0x5a631f,0x7d782b,0x657036,0x484920]
  const m=rush?2:low?3:4
  for(let i=0;i<leafCount;i++){
   const f=(i+.35)/leafCount
   const a=rush||cabbage?i*2.4+phase:fan+i*PI+R(-.49,.49)
   const l=h*R(.72,1.13),w=l*R(.017,.041)*(rush?.39:cabbage?.6:1)
   const pigment=f>.86&&R()>.55?0x926839:choose(palette)
   const dx=cos(a),dz=sin(a)
   const q=p.clone()
   for(let j=0;j<=m;j++){
    const t=j/m,angle=(.11+f*.95)+t*f*(cabbage?2.26:rush?1.67:1.21)
    if(j){q.x+=dx*l/m*sin(angle);q.z+=dz*l/m*sin(angle);q.y+=l/m*cos(angle)}
    const r=w*(1-t**2.23)+.00034
    const light=.32+.69*t
    const n=grass.put(V(q.x-dz*r,q.y,q.z+dx*r),pigment,light*.81,0,t)
    grass.put(V(q.x+dz*r,q.y+.39*r,q.z-dx*r),pigment,light,1,t)
    if(j)grass.quad(n-2,n-1,n,n+1)
   }
  }
 }
 function flax(x,z,h,rush=false){
  const p=at(x,z);p.y-=.047
  contact(x,z,h*.92,.75)
  straps(p,h,rush?0:1)
 }
 function cabbage(x,z,h){
  const p=at(x,z);p.y-=.19
  const fork=offset(p,R(0,tau),.38,h*.67)
  limb(p,fork,.137,.076,.12,4)
  for(let i=0;i<3;i++){
   const q=offset(fork,i*2.4,.42,R(.21,.44)*h)
   limb(fork,q,.088,.062,.12,3)
   straps(q,R(.68,.93),2)
  }
  contact(x,z,.97)
 }
 function fern(x,z,h,s){
  const p=at(x,z);p.y-=.145
  const tip=offset(p,R(0,tau),.12,h+.145)
  contact(x,z,s*1.24,.83)
  limb(p,tip,.148,.092,.13,5,0x68523c)
  const n=low?11:16,m=low?6:9
  for(let i=0;i<n;i++){
   const f=i/n,a=i*2.4,r=R(.85,1.13)*s,tone=choose([0x869c33,0x9baf47,0x819349,0x687434])
   const q=tip.clone()
   for(let j=0;j<=m;j++){
    const t=j/m,angle=.23+f*.95+t*(.67+f*1.82)
    if(j){q.x+=cos(a)*r/m*sin(angle);q.z+=sin(a)*r/m*sin(angle);q.y+=r/m*cos(angle)}
    const w=.157*r*(.49+.51*ease(t*5))
    const idx=ferns.put(V(q.x-w*sin(a),q.y-.21*w,q.z+w*cos(a)),tone,.7+.58*t,.005+.485*t,.504)
    ferns.put(q,tone,.8+.6*t,.005+.485*t,.625)
    ferns.put(V(q.x+w*sin(a),q.y-.23*w,q.z-w*cos(a)),tone,.75+.48*t,.005+.485*t,.746)
    if(j){ferns.quad(idx-3,idx-2,idx,idx+1);ferns.quad(idx-2,idx-1,idx+1,idx+2)}
   }
  }
 }
 function stone(x,z,r){
  const p=at(x,z),c=choose([0x7b746a,0x948370,0x5a524a,0xaba699])
  const axis=R(.65,1.22),n=low?4:5
  contact(x,z,1.52*r,.73)
  for(let j=0;j<4;j++){
   for(let i=0;i<=n;i++){
    const a=i*tau/n,d=r*[.84,1,.63,.017][j]*(i===0||i===n?1:R(.82,1.19))
    const q=offset(p,a,d,r*axis*[-.78,0,.36,.53][j])
    q.z+=(q.z-z)*(axis-1)
    const id=rocks.put(q,c,.5+.2*j,q.x+q.y*.35,q.z)
    if(i&&j)rocks.quad(id-n-2,id-n-1,id-1,id)
   }
  }
 }
 seed=4815
 for(let k=0;k<(low?156:264);k++){
  const x=R(-26,26),z=R(-24,23)
  if(abs(x)<11.35&&z<13&&z>-9)continue
  if(z<-8&&x>-4&&x<8&&R()>.32)continue
  const w=R(.85,2.37)
  const p=at(x,z)
  p.y+=w*.26;contact(x,z,w)
  crown(p,w,low?12:22,.76)
 }
 for(const [x,z,h,s] of [[-8.55,6.7,.78,1.76],[-10.34,5.3,1.45,1.38],[-12.1,-4.81,1.78,1.64],[10.7,4.44,.75,1.77],[13.32,-1.81,2.1,1.86],
  [-5.53,11,1.16,1.63],[6.3,11.4,1.62,1.82],[4.12,-7.64,.35,1.05],[-7,-8.32,1,1.43],[13.52,7.2,2.2,1.49],[-14.15,9.2,3.87,1.96]])fern(x,z,h,s)
 for(const [x,z,h] of [[-11.88,5.4,3.17],[10.92,5.16,2.74],[-5.11,8.74,1.66],[13.67,-7.38,3.68],[-19,6.7,4.42],[9.45,-10,3.3]])cabbage(x,z,h)
 for(let k=0;k<(low?98:163);k++){
  const x=R(-13,13),z=R(3.78,11.95)
  const close=z<6.46&&x>-8&&x<8.71
  const w=close?R(.13,.52):R(.22,1.15)
  if(k%3===0){
   const p=at(x,z)
   contact(x,z,w,.8)
   crown(p,w,low?8:14,.96,choose([0xf7ca85,0xecf096,0xd5f8b2]))
  }else flax(x,z,w,k%3===1)
  stone(x+R(-.15,.26),z+R(-.22,.3),R(.06,close?.18:.43))
 }
 for(let k=0;k<(low?68:108);k++){
  const x=R(-16,16),z=R(-11,3.8)
  if(z>-4.75&&abs(x)<10.51)continue
  flax(x,z,R(.37,1.56),k%3===0)
  if(k%2===0)stone(x-.32,z,.41)
 }
 for(let k=0;k<18;k++){
  const x=R(-2.23,2.33),z=R(1.94,3.72)
  flax(x,z,R(.26,.58),k%5===0)
 }
 for(const [x,z,s] of [[-7.28,8.12,1.42],[-9.19,8.67,1.14],[8.02,8.05,1.51],[-6.81,8.83,1.48],[9.37,6.9,.98]]){
  for(let j=0;j<8;j++)flax(x+R(-.58,.58),z+R(-.34,.34),s*R(.72,1.2))
 }
 for(let j=0;j<(low?80:125);j++){
  const x=R(-11,11),z=R(4.3,9.16)
  const s=R(.11,.42)
  const p=at(x,z)
  if(x<2&&x>-.3&&z<6.4)continue
  if(j%3===0)crown(p,s,14,1.4,0xf0eca2)
  else flax(x,z,s,true)
 }
 const vegetation={side:T.DoubleSide,vertexColors:true,roughness:.91}
 function standard(name,batch,options,cast=true){
  return draw(name,batch.geo(),new T.MeshStandardMaterial({...vegetation,...options}),cast,true)
 }
 const trunk=standard('Coastal pōhutukawa • branches and buttresses',wood,{map:tex(asset('pohutukawa-bark')),
   normalMap:tex(asset('pohutukawa-bark-n'),1,1,true),normalScale:new T.Vector2(.81,.81)})
 const leaves=standard('Branch sprays • pōhutukawa and coastal scrub',canopy,{map:tex(asset('pohutukawa-sprays')),alphaTest:.41,alphaToCoverage:false})
 const frond=standard('Ponga • arching fronds',ferns,{map:tex('/agency-home/showcase/tex/flora-atlas.webp',1,1,true),alphaTest:.32,alphaToCoverage:false})
 const grassNode=standard('Harakeke, tī kōuka and tussocks',grass,{})
 standard('Greywacke',rocks,{map:tex(asset('rock_face_03'))})
 for(const m of [leaves,frond,grassNode,trunk]){
  m.material.customProgramCacheKey=()=>'ridge-understory'
  m.material.onBeforeCompile=s=>{
   s.uniforms.twilight=dusk
   s.fragmentShader='uniform float twilight;\n'+s.fragmentShader.replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    vec3 keyLight=normalize(mat3(viewMatrix)*vec3(18.,22.-17.*twilight,27.));
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.85,.81,.42)*max(0.,-dot(keyLight,normal))*(1.-.93*twilight);
    float ambient=.6+.38*normal.y;
    reflectedLight.indirectDiffuse+=vec3(.01,.0049,.011)*twilight*ambient;
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.36,.24,.32)*(.23+.71*twilight)*ambient;

   `)
  }
 }
 const ao=field(cover,coverSize),scrubMap=tex(asset('aerial_grass_rock'))
 ao.wrapS=ao.wrapT=T.ClampToEdgeWrapping
 const terrain=batch()
 const n=low?66:88
 function coord(i){
  const a=(i-n*.5)/(n*.5)
  return 19*a+35*pow(a,11)
 }
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
  const x=coord(i),z=coord(j)
  const q=at(x,z)
  const k=terrain.put(q,0xffffff,1,x*.35,z*.35)
  if(i&&j)terrain.quad(k-n-2,k-n-1,k-1,k)
 }
 const soil=standard('Mulch, weathered clay and native ground cover',terrain,{map:tex(asset('chips-color'))},false)
 soil.material.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{cover:{value:ao},scrub:{value:scrubMap},air:{value:air},dusk})
  s.vertexShader='varying vec3 site;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsite=position;')
  s.fragmentShader='varying vec3 site; uniform sampler2D cover,scrub,air; uniform float dusk;\n'+s.fragmentShader
   .replace('#include <map_fragment>',`
    vec2 p=site.xz;
    vec3 chips=texture2D(map,vMapUv).rgb;
    vec3 heath=texture2D(scrub,p*.088).rgb;
    float bank=texture2D(air,p*.0048).r;
    float rock=texture2D(air,p*.038).r;
    float turf=smoothstep(.38,.91,.65*bank+.39*rock+.57*smoothstep(7.,14.,length(p*vec2(.8,1.))));
    float shade=texture2D(cover,p/48.+.5).r;
    float shelter=1.-smoothstep(-.45,1.4,max(abs(p.x)-9.5,abs(p.y)-3.53));
    float shadowFoot=(1.-smoothstep(-.1,.92,abs(p.x-5.5)-2.94))*(1.-smoothstep(3.4,4.45,abs(p.y)));
    vec3 soil=chips*vec3(1.11,.76,.61)*(.62+rock*.77);
    float grit=texture2D(air,p*.27).r;
    soil*=.53+.65*grit;
    soil*=1.-.44*exp(-1.33*abs(p.y-3.64))*step(abs(p.x),9.3);
    diffuseColor.rgb*=mix(soil,heath*.62,turf)*(.31+.69*shade)*(1.-.71*shelter)*(1.-.77*shadowFoot);
   `).replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    float pool=exp(-.43*dot(p-vec2(.11,1.03),p-vec2(.11,1.03)))+.59*exp(-.29*dot(p-vec2(4.03,3.78),p-vec2(4.03,3.78)));
    reflectedLight.indirectDiffuse+=dusk*diffuseColor.rgb*vec3(1.61,.62,.28)*pool+vec3(.0056,.0026,.0084)*dusk;
   `)
 }
 return {update(evening=0){dusk.value=evening},dispose(){ao.dispose();air.dispose()}}
}
