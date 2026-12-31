// A west-facing ridge above a fictional Hauraki Gulf inlet. Metres. The
// platforms are part of the slope, so roots, buttresses and stones all
// meet the same surface, even from the uphill side.
import {heavensGlsl} from './heavens.mjs?v=bay23'
import {water,seaUniforms,seaGlsl} from './water.mjs?v=bay23'
import {garden} from './air.mjs?v=bay23'
const {PI,sin,cos,abs,min,max,pow,hypot,floor}=Math
const tau=PI*2,sea=-15
function ease(x){x=max(0,min(1,x));return x*x*(3-2*x)}
// The clear opening of the stacked living sliders is x = -1.94 to +.55.
// One straight flight from the living threshold to a level garden terrace.
// Keep the existing top run and bronze rails aligned with the same centres.
export const entryX=-.52,entryZ=9.85
const track=()=>entryX
const pitch=.28,rise=.183,steps=12,rest=1.24,neck=3.5+rest-.5*pitch
const landing=neck+(steps-.5)*pitch
export function entryGrade(z){
 return 3.2-rise*min(steps,max(0,(z-neck)/pitch))
}
export function height(x,z){
 const r=hypot(x,z)
 const d=max(abs(x)-10.1,abs(z)-3.7)
 const undulation=.42*sin(.62*x+.23*z)+.33*cos(.74*z-.5*x)+.16*sin(1.49*x+1.67*z)
 const slope=1.9-.32*z-.114*x-.32*max(0,-z-4)
 const hillside=slope+ease(d/5)*(undulation+1.4*sin(x*.16-.6)*cos(z*.1))
 const bluff=min(hillside,2.96+max(0,d)*.56)
 // Read the grade across the section, retaining the original bay below it.
 const spanX=ease((x+15.3)/5)*(1-ease((x-11.3)/6))
 const strength=spanX*(1-ease((abs(z)-3.7)/5.24))
 const h=x< -1.62?2.78-.076*(x+9.15):x<2.91?1.57-.102*(x+1.62):.552-.101*(x-2.91)
 const shelf=min(h,.585+max(0,2.76-x,x-8.42,abs(z)-3.64)*1.95)
 const platform=bluff+(shelf-bluff)*strength
 const raw=platform-(23+max(0,platform))*ease((r+3.4*sin(x*.32)+sin(z*.44)*5-19)/29)
 const dx=abs(x-track(z))
 // Ease the shelf into the bush beyond the lower landing. Leave enough
 // soil cover below the last riser even on the coarser phone grid.
 const apron=ease((z-3.42)/1.34)*ease((15.5-z)/5.6)*(1-ease((dx-1.11)/2.8))
 const cut=.257-.22*ease((z-landing-.09)/1.09)
 const grade=entryGrade(z)-cut-.17*ease((dx-.74)/1.14)
 return raw+(min(grade,2.87+max(0,z-3.5)*.44)-raw)*apron
}

export function landscape({T,scene,renderer,low,tex,heaven}){
 const group=new T.Group()
 group.name='Ridge vegetation and coast';scene.add(group)
 const V=(...a)=>new T.Vector3(...a),up=V(0,1,0)
 const at=(x,z)=>V(x,height(x,z),z)
 const offset=(p,a,d,y)=>V(p.x+d*cos(a),p.y+y,p.z+d*sin(a))
 const elapsed={value:0}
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
 function batch(verge=false){
  const p=[],uv=[],c=[],index=[]
  function put(q,hex,k=1,u=0,v=0){
   const n=p.length/3,l=color(hex)
   // Gently turn the outer leaves away from the handrail, including
   // the extra six centimetres of tip motion at full gust.
   let x=q.x
   if(verge&&q.z>3.31&&q.z<9.22){
    const dx=x-entryX
    if(abs(dx)<1.14)x=entryX+(dx<0?-1:1)*(.876+.264*(abs(dx)/1.14)**4)
   }
   p.push(x,q.y,q.z);c.push(l.r*k,l.g*k,l.b*k);uv.push(u,v);return n
  }
  function quad(a,b,d,e){index.push(a,d,b,b,d,e)}
  function geo(normals=true){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(p,3))
   g.setAttribute('color',new T.Float32BufferAttribute(c,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.setIndex(index);if(normals)g.computeVertexNormals()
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
 const air_=field(pixels,128)
 // The sky and the land across the water (heavens.mjs), and the sea between them and the garden (water.mjs).
 const boats=[[38,91,.28,1.05,0xfff5e5],[-66,119,.44,.88,0x385769],[-48,139,.17,.76,0xf7eee0]]
 const outlook=seaUniforms({T,heaven,elapsed,boats})
 const dome=new T.Mesh(new T.SphereGeometry(1600,48,24),new T.ShaderMaterial({uniforms:outlook,side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);}',
  fragmentShader:'varying vec3 w;'+heavensGlsl+seaGlsl+`
   void main(){
    vec3 d=normalize(w),c;
    if(d.y<-.0004)c=seaIn(cameraPosition,d);
    else{
      float far;vec4 land=landIn(cameraPosition,d,0.,far);
      // Move the photographed clouds on a high plane. Hold the sun and
      // the skyline still, and leave the measured coast ray untouched.
      float wind=elapsed*.041;
      vec2 breeze=vec2(sin(wind),.66*(1.-cos(wind)))*.056;
      float drift=smoothstep(.014,.26,d.y)*(1.-smoothstep(.85,.99,dot(d,sunWay)));
      vec3 sky=normalize(vec3(d.x,max(d.y,.001),d.z)-vec3(breeze.x,0.,breeze.y)*drift);
      c=mix(skyIn(sky,1.),land.rgb,land.a);
     }
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`}))
 dome.name='Sky and far shore';dome.frustumCulled=false;dome.renderOrder=50;group.add(dome)
 const tide=water({T,uniforms:outlook});tide.position.y=sea;group.add(tide)
 // The hills that used to be drawn here took their shapes from the same run of numbers. Skip as many, so every plant stays where it was.
 for(let i=0;i<10*(low?61*6:85*7)*2;i++)R()

 // Moored yachts give the open water scale. Deck, topsides, cabin lights,
 // shrouds and spars share one small indexed mesh. Distances in metres.
 const flotilla=batch()
 function mooring(x,z,bearing,scale,hull){
  const position=(a,b,h)=>V(x+scale*(a*cos(bearing)-b*sin(bearing)),sea+h*scale,z+scale*(b*cos(bearing)+a*sin(bearing)))
  const white=0xf5f3e4,blue=0x204763
  function face(a,b,c,d,tint){
   const n=flotilla.put(a,tint)
   flotilla.put(b,tint);flotilla.put(c,tint);flotilla.put(d,tint)
   flotilla.quad(n,n+1,n+2,n+3)
  }
  function rod(a,b,r,c){
   const u=b.clone().sub(a).normalize(),v=V().crossVectors(u,abs(u.y)>.96?V(1,0,0):up).normalize().multiplyScalar(r)
   const q=V().crossVectors(u,v)
   for(const side of [v,q])face(a.clone().sub(side),a.clone().add(side),b.clone().sub(side),b.clone().add(side),c)
  }
  const marks=[[-4.5,1.11,.95],[-3.67,1.43,.88],[-1.33,1.69,.88],[1.09,1.52,.93],[3.62,.85,1.12],[5.03,.037,1.33]]
  for(let i=1;i<marks.length;i++){
   const [a,b,c]=marks[i-1],[d,e,f]=marks[i]
   for(const s of [-1,1]){
    const u=position(a,s*b,c),v=position(d,s*e,f)
    face(u,v,position(a*.88,b*s*.76,.08),position(d*.88,e*s*.76,.08),hull)
    face(position(a*.88,b*s*.76,.08),position(d*.88,e*s*.76,.08),position(a*.82,b*s*.62,-.07),position(d*.82,e*s*.62,-.07),blue)
    face(u,v,position(a,0,c),position(d,0,f),white)
   }
  }
  for(const s of [-1,1]){
   face(position(-2.64,s*1.07,.87),position(2.06,s*1.07,.89),position(-2.41,s*.91,1.61),position(1.17,s*.91,1.51),white)
   face(position(-2.27,s*1.04,1.12),position(1.14,s*1.04,1.12),position(-2.21,s*1,1.46),position(.84,s*1,1.41),blue)
  }
  face(position(-2.41,.91,1.61),position(-2.41,-.91,1.61),position(1.17,.91,1.51),position(1.17,-.91,1.51),white)
  const tip=position(.48,0,12.8)
  rod(position(.48,0,1.2),tip,.087,white)
  rod(position(-3.59,0,2.62),position(.48,0,2.62),.17,blue)
  rod(position(.48,-1.04,7.82),position(.48,1.04,7.82),.045,white)
  rod(tip,position(-4.46,0,.95),.025,white);rod(tip,position(4.83,0,1.21),.03,white)
 }
 for(const b of boats)mooring(...b)
 const yachts=draw('At anchor',flotilla.geo(),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.5}))
 const wood=batch(),canopy=batch(true),grass=batch(true),ferns=batch(true),rocks=batch()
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
  const sides=low&&detail===2&&r<.11?4:r<.04&&detail===2?4:detail===1?(low&&r<.05?3:4):detail===2?(low?5:6):low?8:11
  const mid=V(R(-bend,bend),R(-bend*.34,bend*.34),R(-bend,bend))
  const point=f=>a.clone().lerp(b,f).addScaledVector(mid,sin(f*PI))
  for(let j=0;j<=detail;j++){
   const f=j/detail
   const center=point(f)
   const width=s+(r-s)*pow(1-f,1.22)
   for(let i=0;i<=sides;i++){
    const q=i/sides*tau
    const groove=1+.12*sin(4*q+phase+f)+.064*cos(7*q+f*4)
    const p=center.clone().addScaledVector(u,width*groove*cos(q)).addScaledVector(v,width*groove*sin(q))
    const idx=wood.put(p,tint,(groove-.12)*(.8+.2*f),i/sides*max(1,r*6|0),f*len*.82)
    if(i&&j)wood.quad(idx-sides-2,idx-sides-1,idx-1,idx)
   }
  }
  // Interpolate the segment that was actually tessellated, even when
  // the parent limb bends away from the line between its end points.
  if(detail<3)return
  return t=>{
   const f=t*detail,i=min(detail-1,floor(f))
   return point(i/detail).lerp(point((i+1)/detail),f-i)
  }
 }
 function spray(p,a,h,w,value,tint=0xe0dfbf){
  const base=V(cos(a),h,sin(a)).normalize(),side=V(-sin(a),0,cos(a)).applyAxisAngle(base,R(-1.35,1.35))
  // Which quarter of which sheet: a pōhutukawa's own, more of them in flower towards the light, or one kind of shrub for the whole bush.
  let col=+(R()>.5),row=+(R()>.5)
  if(species<0){const luck=abs(sin(p.x*12.9+p.y*78.2+p.z*37.7)*43758.5)%1;if(col&&row){if(h<-.35)col=0}else if(h>.05&&luck<.24)col=row=1}
  else [col,row]=[[3,1],[3,0],[col*(1-row),row],[2,1]][species]
  const u=.0008+.25*col,v=.002+.5*row
  const lean=V().crossVectors(base,side)
  // Cull the innermost, overlapping sprays on distant trees. Consume
  // the same random samples so the rest of the garden stays in place.
  if(p.z>3.32&&p.z<17.89&&abs(p.x-entryX)<.91+1.12*w)return
  if(low&&w>.4&&(abs(p.x)>14||p.z>16||p.z<-9)&&value<.813)return
  const steps=low||w>.82?1:2
  for(let j=0;j<=steps;j++){
   const f=j/steps,m=p.clone().addScaledVector(base,w*f).addScaledVector(lean,.13*w*sin(PI*f))
   const span=w*(.343+.128*f)
   const i=canopy.put(m.clone().addScaledVector(side,-span),tint,value*(.45+.72*f),u,v+.496*f)
   canopy.put(m.addScaledVector(side,span),tint,value*(.42+.67*f),u+.2484,v+.496*f)
   if(j)canopy.quad(i-2,i-1,i,i+1)
  }
 }
 const leafJoints=[]
 let species=0,grove=0
 const planted=f=>(...a)=>{grove++;species=-1;f(...a);grove--;species=0}
 const palette=[0xfde9ab,0xe5e2af,0xcfcaaf,0x9ea996,0xdedebb]
 function crown(p,w,n,level,tint=choose(palette)){
  if(!grove)species=floor(4*(abs(sin(p.x*3.7+p.z*9.1)*7919.3)%1))
  for(let i=0;i<n;i++){
   const a=i*2.39996+.41*p.x+.76*p.z,d=R(0,.42),z=R(-.15,.36)
   const b=offset(p,a,d*w*.32,w*z*.34)
   const fall=p.y>3?.27*sin(p.x*.86+p.z*.38)+.13:0
   spray(b,a,R(-.65,1.07)-fall,w*R(.66,1.17),level*(.88+z)*R(.77,1.18),tint)
  }
 }
 const tree=planted(function(x,z,h,w,lean){
  seed=abs((x*47387+z*86314)|0)
  const base=at(x,z)
  contact(x,z,2.3*w,.82)
  const root=base.clone().addScaledVector(up,-.87*w)
  const fork=base.clone().add(V(lean*.59,h*.275,-.13))
  const stem=limb(root,fork,.45*w,.201*w,.48*w,6,0xbca99a)
  const arms=4
  for(let j=0;j<arms;j++){
   const heading=tau*j/arms+R(-.27,.27)
   const start=stem(R(.52,.98))
   const q=offset(fork,heading,w*R(.7,1.91),h*R(.151,.37));q.x+=lean*.55
   const support=limb(start,q,.198*w,.092*w,.33*w,low?4:6,0xb8a692)
   leafJoints.push([q,heading,1.48*w],[support(.61),heading-.33,1.31*w])
   const forks=low&&(abs(x)>16||z>14||z< -10)?2:3
   for(let k=0;k<forks;k++){
    const a=heading+R(-1.36,1.36),tip=offset(q,a,R(.71,2.37)*w,h*R(.103,.252))
    leafJoints.push([tip,a,1.38*w])
    const elbow=support(R(.77,1))
    limb(elbow,tip,.104*w,.029*w,.29*w,low?2:4)
    const twigs=forks===2?3:4
    for(let m=0;m<twigs;m++){
     const az=a+m*2.4,b=offset(tip,az,R(.26,1.02)*w,R(.18,1.09)*w)
     limb(tip,b,.032*w,.005,.136,low?1:2)
     if(m===1)spray(tip,az,-.3,w,.83)
     crown(b,R(.72,1.28)*w,low?(forks===2?7:8):10, .54+.41*(b.y-base.y)/h)
    }
   }
  }
 })
 // Two old trees grown in opposite directions under prevailing winds.
 // Each line traces a limb from the crook out to a clump of finer twigs.
 // The left bole forks low. The right bole has a longer, leaning leader.
 const veteran=planted(function(x,z,right){
  seed=right?783:5379
  const p=at(x,z)
  const here=([u,h,v])=>p.clone().add(V(u,h,v))
  contact(x,z,3.41,.91)
  const trunk=right?[[0,-.72,0,.66],[.14,.42,.04,.53],[.56,2.27,.18,.349],[.4,3.27,.43,.286],[-.04,4.56,.36,.241],[-.29,6.08,.28,.172],[-.19,7.52,.46,.097]]
    :[[0,-.68,0,.69],[.08,.66,.14,.58],[-.14,1.71,.4,.46],[-.37,3.42,.27,.313],[-.23,4.64,-.03,.236],[.04,6.3,-.27,.161],[.43,7.31,-.27,.097]]
  // Sweep the entire scaffold along one spline. Transport the section
  // frame instead of restarting bark and normals at every crook.
  function branch(path,tint){
   const pts=path.map(here),n=(pts.length-1)*(low?4:7),segments=low?8:12
   const curve=new T.CatmullRomCurve3(pts),rings=curve.computeFrenetFrames(n,false)
   let arc=0,last=pts[0]
   const phase=R(0,tau)
   for(let j=0;j<=n;j++){
    const u=j/n,q=curve.getPointAt(u),t=curve.getUtoTmapping(u)*(pts.length-1)
    const k=min(pts.length-2,floor(t)),v=t-k
    const radius=path[k][3]*(1-v)+path[k+1][3]*v
    const collar=1+.15*pow(1-u,9)+.063*cos(2*PI*t)
    arc+=q.distanceTo(last);last=q
    for(let i=0;i<=segments;i++){
     const a=tau*i/segments,groove=1+.083*sin(4*a+phase+.63*t)+.052*cos(7*a+.39*t)
     const r=radius*groove*collar
     const surf=q.clone().addScaledVector(rings.normals[j],cos(a)*r).addScaledVector(rings.binormals[j],sin(a)*r)
     const id=wood.put(surf,tint,groove*(.66+.2*u),i/segments*(path.length>5?3:1),arc*.76)
     if(i&&j)wood.quad(id-segments-2,id-segments-1,id-1,id)
    }
   }
  }
  branch(trunk,0xcebcaf)
  lowerBoughs.push([here(trunk[3]),right?1.28:1.75,2.16],
   [here(trunk[4]),right?2.38:.97,1.81])
  for(let k=0;k<9;k++){
   const a=k*2.4
   const end=offset(p,a,R(1.12,2.44),0)
   end.y=height(end.x,end.z)-.12
   const knee=offset(p,a,R(.56,.92),.064)
   knee.y=height(knee.x,knee.z)+.08
   limb(offset(p,a,.25,1.21),knee,.29,.189,.123,4)
   limb(knee,end,.196,.049,.24,4)
  }
  const arms=right?[
   [2,[1.67,4.14,-.08,.231],[1.54,5.18,-.61,.187],[2.18,6.79,-1,.089]],
   [3,[-.64,3.97,-.43,.191],[-1.25,4.28,-.65,.14],[-2.02,5.84,-1.19,.071]],
   [4,[.36,5.1,1.46,.146],[1.32,6.04,2.14,.112],[1.46,7.21,2.34,.073]],
   [5,[-.42,6.76,.53,.111],[-1.37,7.2,.72,.097],[-1.75,7.66,.9,.063]],
   [6,[.41,8.04,.44,.087],[.48,8.81,.16,.062]],
   [5,[-.46,7.08,-1.44,.099],[.27,8.43,-1.76,.07]]
  ]:[
   [1,[-.82,2.47,.57,.264],[-1.64,3.64,.81,.199],[-1.94,5.56,1.16,.081]],
   [2,[.4,2.61,.69,.242],[.79,4.98,1.28,.199],[1.69,6.36,1.46,.109]],
   [3,[-1.03,4.99,-.48,.171],[-.91,6.72,-1.24,.141],[-1.54,7.34,-2.11,.064]],
   [4,[1.17,5.49,-.77,.157],[1.68,6.01,-1.42,.112],[2.72,6.96,-1.78,.081]],
   [5,[-.69,7.38,.42,.11],[-.81,8.64,1.05,.075]],
   [6,[.93,8.06,.09,.082],[.72,8.93,-.17,.063]]
  ]
  for(const [start,...path] of arms){
   for(const point of path.slice(1))leafJoints.push([here(point),start,1.43])
   branch([[...trunk[start].slice(0,3),path[0][3]*1.26],...path],0xe8ddd3)
   for(let j=0;j<6;j++){
    const base=here(path[path.length-(j===0?2:1)])
    const az=j*2.4+start
    const elbow=offset(base,az,R(.27,1.15),R(.25,.74))
    const tip=offset(elbow,az+R(-.78,.78),R(.3,1.21),R(.22,.96))
    limb(base,elbow,.074,.048,.154,low?2:3)
    limb(elbow,tip,.054,.024,.145,low?2:3)
    for(let k=0;k<5;k++){
     const q=offset(tip,az+k*2.4,R(.17,.82),R(-.23,.63))
     limb(tip,q,.025,.006,.08);tips.push(q)
     crown(q,R(.64,1.21),low?9:11,R(.81,1.42))
    }
   }
  }
 })
 // Low, wind-pruned limbs break the bare zone below each crown.
 // Work outwards from existing forks. Each pair of tips shares a parent.
 const lowerBoughs=[],tips=[]
 const branchFans=planted(function(p,heading,length){
  const knee=offset(p,heading,length*.53,-.18)
  const crook=offset(knee,heading+.34,length*.42,.31)
  limb(p,knee,.147,.091,.23,3,0xaa9984)
  limb(knee,crook,.101,.061,.158,3,0xc2ae93)
  for(let i=0;i<5;i++){
   const a=heading+(i-2)*.61
   const base=i===0?knee:crook
   const q=offset(base,a,R(.53,1.18),R(-.07,.69))
   limb(base,q,.057,.024,.127,2,0xb6a695)
   for(let j=0;j<4;j++){
    const b=a+.97*j-1.13,end=offset(q,b,R(.32,.87),R(-.41,.74))
    limb(q,end,.024,.006,.061)
    crown(end,R(.48,.87),low?6:9,R(.9,1.47))
    spray(end,b,-1.44,R(.36,.76),.99,0xd0d5b7)
   }
  }
 })
 veteran(-13.12,.51,false)
 veteran(12.78,.12,true)
 for(const [x,z,h,w] of [[-15,-7,9,1.13],[-17,5,7,1.12],[-19,10.8,9.26,1.11],[15,-6,7,1.07],[18.4,4.6,8.34,1.23],[20.9,11.4,9.37,1.04],
  [-11.75,-15,5.38,.91],[-20,-16,7,.85],[19,-17,6,1],[12.8,18,6.3,.9],[-13,21,6,.86],[-5,23,5,.78],[3,23,6,.85]])
   tree(x,z,h,w,R(-1.2,1.2))
 // Arching, keeled harakeke, toetoe and tī kōuka leaves. The lower
 // leaves droop furthest. Each plant turns independently on its slope.
 function straps(p,h,kind){
  const cabbage=kind===2,rush=kind===0,leafCount=(low?10:14)*(cabbage?3:1)
  const phase=R(0,tau),fan=R(0,tau)
  const palette=cabbage?[0x849749,0x607e35,0x8b9e4d]:rush?[0xc2ab67,0x80783d,0x938641]:[0x567235,0x788c3c,0x51743d,0x3c562e]
  const distant=abs(p.x)>11||p.z>13||p.z< -5
  const nearFan=!rush&&p.z>5&&p.z<12&&abs(p.x)<8.4
  const m=nearFan?(low?7:9):rush?2:low?(distant&&h<.95?2:distant?3:4):5
  for(let i=0;i<leafCount;i++){
   const f=(i+.35)/leafCount
   const a=rush||cabbage?i*2.4+phase:fan+i*PI+R(-.49,.49)
   const l=h*R(.72,1.13),w=l*R(.017,.041)*(rush?.39:cabbage?.6:1)
   const pigment=f>.86&&R()>.55?0x926839:choose(palette)
   const dx=cos(a),dz=sin(a)
   const q=p.clone()
   const keeled=!rush&&!cabbage&&l>.78&&p.z>3.7&&p.z<12&&abs(p.x)<10&&(!low||i%3===1)
   const curl=sin(phase+i*2.4),twist=cos(a+phase+i*.57)
   for(let j=0;j<=m;j++){
    const t=j/m,angle=(.11+f*.95)+t*f*(cabbage?2.26:rush?1.67:1.21)+.29*curl*t*t
    if(j){q.x+=dx*l/m*sin(angle);q.z+=dz*l/m*sin(angle);q.y+=l/m*cos(angle)}
    // Rotate the cross-section about the local tangent. Older tips
    // curl out of the fan and show the paler underside to the sun.
    const r=w*(1-t**2.67)+.00034
    const roll=twist*(.22+t*t*1.13),rise=sin(roll),breadth=cos(roll)
    const ca=cos(angle),sa=sin(angle),sweep=l*curl*.068*t*t
    const middle=V(q.x-dz*sweep,q.y,q.z+dx*sweep)
    const across=V(-dz*breadth+dx*ca*rise,-sa*rise,dx*breadth+dz*ca*rise)
    // Weathering follows leaf age. A dry tip turns back on the oldest outer blades.
    const taper=nearFan&&f>.54?max(0,t-.69+.088*twist):0
    middle.y-=taper*taper*l*1.64
    const light=(.325+.87*t)*(.94+.18*curl)
    const tone=nearFan&&f>.63&&t>.91-.13*curl?0xa17a43:pigment
    // Collapse the sub-millimetre tip to a point on phones.
    if(low&&j===m&&!keeled){
     const n=grass.put(middle,tone,light,.5,1)
     grass.index.push(n-2,n-1,n)
     continue
    }
    const n=grass.put(middle.clone().addScaledVector(across,-r),tone,light*.85,0,t)
    if(keeled){
     const keel=V(dx*ca*breadth+dz*rise,-sa*breadth,dz*ca*breadth-dx*rise)
     grass.put(middle.clone().addScaledVector(keel,r*(.59-.46*t)),tone,light*.73,.5,t)
    }
    grass.put(middle.addScaledVector(across,r),tone,light,1,t)
    if(j&&keeled){
     grass.quad(n-3,n-2,n,n+1);grass.quad(n-2,n-1,n+1,n+2)
    }else if(j)grass.quad(n-2,n-1,n,n+1)
   }
  }
 }
 function flax(x,z,h,rush=false){
  if(z>2.5&&z<18&&abs(x-track(z))<1.02+.45*h)return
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
  const phase=R(0,tau)
  const tip=offset(p,phase,.12+.11*h,h+.145)
  contact(x,z,s*1.24,.83)
  limb(p,tip,h>.5?.129:.067,.079,.109,5,0x786353)
  const close=z>4&&z<12&&abs(x)<11&&s>1
  const n=s<.74?(low?6:9):low?12:17,m=close?(low?9:11):s<.74?4:low?(h<1||abs(x)>13?4:6):8
  for(let i=0;i<n;i++){
   const f=i/n,a=i*2.39996+phase,r=R(.83,1.18)*s,tone=choose([0x729047,0x849f54,0x578045,0x597949])
   const q=tip.clone()
   const roll=.48*sin(a*2.7),old=f>.85
   for(let j=0;j<=m;j++){
    const t=j/m,angle=.41+f*1.03+t*(.94+f*1.12)+.11*cos(phase+i)
    const heading=a+roll*t*t
    if(j){q.x+=cos(heading)*r/m*sin(angle);q.z+=sin(heading)*r/m*sin(angle);q.y+=r/m*cos(angle)}
    const width=r*(.154+.024*cos(3*a)),tilt=roll*t+.19*sin(t*6.+a)
    const tint=old?0x796a44:f<.18?0x90a74b:tone
    const k=(.56+.65*t)*(1.23-.54*f)*(.96+.14*sin(a+5*t))
    const idx=ferns.put(V(q.x-width*sin(heading),q.y-(.3+tilt)*width,q.z+width*cos(heading)),tint,k,t,.005)
    ferns.put(q,tint,k*1.13,t,.5)
    ferns.put(V(q.x+width*sin(heading),q.y-(.3-tilt)*width,q.z-width*cos(heading)),tint,k*.92,t,.995)
    if(j){ferns.quad(idx-3,idx-2,idx,idx+1);ferns.quad(idx-2,idx-1,idx+1,idx+2)}
   }
  }
 }
 function stone(x,z,r){
  if(z>2.7&&abs(x-track(z))<.905+r)return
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
 for(let k=0;k<(low?120:210);k++){
  const x=R(-26,26),z=R(-24,23)
  if(abs(x)<11.35&&z<13&&z>-9)continue
  if(z<-8&&x>-5&&x<9)continue
  const w=R(.85,2.37)
  const p=at(x,z)
  p.y+=w*.26;contact(x,z,w)
  crown(p,w,low?12:22,.76)
 }
 for(const [x,z,h,s] of [[-8.55,6.7,.78,1.76],[-10.34,5.3,1.45,1.38],[-12.1,-4.81,1.78,1.64],[10.7,4.44,.75,1.77],[13.32,-1.81,2.1,1.86],
  [-5.53,11,1.16,1.63],[6.3,11.4,1.62,1.82],[4.12,-7.64,.35,1.05],[-7,-8.32,1,1.43],[13.52,7.2,2.2,1.49],[-14.15,9.2,3.87,1.96]])fern(x,z,h,s)
 for(const [x,z,h] of [[-11.88,5.4,3.17],[10.92,5.16,2.74],[-5.11,8.74,1.66],[13.67,-7.38,3.68],[-19,6.7,4.42],[9.45,-10,3.3]])cabbage(x,z,h)
 for(let k=0;k<(low?50:88);k++){
  const x=R(-13,13),z=R(3.78,11.95)
  const close=z<6.46&&x>-8&&x<8.71
  const w=close?R(.13,.52):R(.22,1.15)
  if(abs(x-track(z))<.82+w*.7)continue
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
  // Keep the first few treads and the clear approach free of flax.
  const hand=x<track(z)?-1:1
  flax(track(z)+hand*max(1.41,abs(x-track(z))),z,R(.26,.58),k%5===0)
 }
 for(const [x,z,s] of [[-7.28,8.12,1.42],[-9.19,8.67,1.14],[8.02,8.05,1.51],[-6.81,8.83,1.48],[9.37,6.9,.98]]){
  for(let j=0;j<8;j++)flax(x+R(-.58,.58),z+R(-.34,.34),s*R(.72,1.2))
 }
 for(let j=0;j<(low?27:45);j++){
  const x=R(-11,11),z=R(4.3,9.16)
  const s=R(.11,.42)
  const p=at(x,z)
  if(abs(x-track(z))<1.17)continue
  if(j%3===0)crown(p,s,14,1.4,0xf0eca2)
  else flax(x,z,s,true)
 }
 // Create fine native grass swards in overlapping drifts, with the outer
 // leaves rolling over and catching much more sky than the sheathed bases.
 const meadow=batch(true),flowers=batch(true)
 function sedge(x,z,s,tint,plumes=false){
  const root=at(x,z)
  root.y-=.04
  const n=low&&(abs(x)>4.2||z>12)?6:low?9:15
  const base=R(0,tau),lean=R(-.24,.18)
  contact(x,z,s*.62,.59)
  for(let k=0;k<n;k++){
   const t=(k+.5)/n,a=base+2.4*k,c=cos(a),d=sin(a)
   const h=s*R(.79,1.27),w=h*R(.011,.031),reach=h*(.069+.78*t)
   const ox=root.x+c*.086*h,oz=root.z+d*.086*h,y=root.y
   const j=meadow.put(V(ox-w*d,y,oz+w*c),tint,.23,0,0)
   meadow.put(V(ox+w*d,y,oz-w*c),tint,.31,1,0)
   const X=ox+c*reach*.31+h*lean*.24,Z=oz+d*reach*.31
   const mid=y+.62*h*(1-.26*t)
   meadow.put(V(X-w*d,mid,Z+w*c),tint,.83,0,.51)
   meadow.put(V(X+w*d,mid+.009,Z-w*c),tint,1,1,.51)
   meadow.put(V(ox+c*reach+h*lean,y+h*(1.01-.87*t*t+.09*sin(a)),oz+d*reach),tint,1.39,.5,1)
   meadow.index.push(j,j+1,j+2,j+1,j+3,j+2,j+2,j+3,j+4)
  }
  if(plumes)for(let j=0;j<3;j++){
   const a=base+j*2.4,tip=offset(root,a,.38*s,s*R(1.21,1.76))
   const top=offset(tip,a,.157*s,.264*s)
   limb(root,tip,.007,.004,.01,1,0xc99e56)
   const ivory=choose([0xf7e9bd,0xe7c58d,0xe8cea3])
   const stem=flowers.put(offset(tip,a+1.57,.004,0),ivory,.72)
   flowers.put(offset(tip,a-1.57,.004,0),ivory,.72)
   flowers.put(top,ivory,1)
   flowers.index.push(stem,stem+1,stem+2)
   // Feathery panicles droop to leeward, with fine secondary awns.
   // Share root and crown along one stem instead of faceted spearheads.
   for(let i=0;i<4;i++){
    const p=tip.clone().lerp(top,i*.24),r=s*R(.041,.10)
    for(let k=0;k<(low?2:4);k++){
     const ang=a+2.4*(i+k*.45),extent=r*(1-.14*i)
     const b=offset(p,ang,extent*.54,s*.096)
     const e=offset(b,ang,extent*.69,s*(.045+.052*sin(ang)))
     e.x+=s*.068
     const w=s*(.011+.004*cos(ang))
     const n=flowers.put(p,ivory,.62,0,0)
     flowers.put(offset(b,ang+1.57,w,0),ivory,1,.5,.6)
     flowers.put(offset(b,ang-1.57,w,0),ivory,1.19,1,.6)
     flowers.put(e,ivory,1.48,.5,1)
     flowers.index.push(n,n+1,n+2,n+1,n+3,n+2)
    }
   }
  }
 }
 // A flower or a seed capsule: a narrow neck, a full middle and a mouth that closes to a point, bending a little as it goes.
 function spear(base,tip,hex,w){
  const axis=tip.clone().sub(base),len=axis.length(),sides=low?5:7,rings=low?[[.0,.34],[.30,.86],[.62,1],[.90,.42]]:[[.0,.30],[.16,.58],[.38,.95],[.62,1.02],[.82,.66],[.95,.24]]
  const a=V().crossVectors(axis,abs(axis.y)>.9*len?V(1,0,0):up).normalize(),b=V().crossVectors(axis,a).normalize(),bow=len*.10
  let last=-1
  for(const [t,r] of rings){
   const c=base.clone().lerp(tip,t).addScaledVector(a,bow*sin(PI*t));let start=0
   for(let i=0;i<=sides;i++){
    const q=tau*i/sides,k=w*r*(1+.10*cos(3*q)),n=flowers.put(c.clone().addScaledVector(a,k*cos(q)).addScaledVector(b,k*sin(q)),hex,.62+.52*t+.10*cos(3*q),.5,.2)
    if(i&&last>=0)flowers.quad(last+i-1,last+i,n-1,n)
    if(!i)start=n
   }
   last=start
  }
  const end=flowers.put(tip,hex,1.18,.5,.2);for(let i=0;i<sides;i++)flowers.index.push(last+i,last+i+1,end)
 }
 // Kōrari, with opposing tiers of tubular red flowers on a dark scape.
 function blooms(x,z,size){
  const p=at(x,z),a=R(0,tau)
  const mid=offset(p,a,size*.16,size*.95)
  const tip=offset(mid,a+.38,size*.183,size*.69)
  limb(p,mid,.019,.014,.037,2,0x914438)
  limb(mid,tip,.014,.009,.012,2,0xb85236)
  for(let j=0;j<6;j++){
   const b=mid.clone().lerp(tip,.15*j)
   const angle=a+j*PI+.42*j
   const end=offset(b,angle,size*(.18-.017*j),size*(.065+.019*j))
   limb(b,end,.008,.006,.012,1,0x903722)
   for(let k=0;k<5;k++){
    const q=b.clone().lerp(end,.45+.132*k)
    const c=choose([0xe3411f,0xed5518,0xbe2115,0xff9730])
    const t=offset(q,angle+k*2.4,.038*size,size*R(.047,.091))
    spear(q,t,c,.013*size)
   }
  }
 }
 // Leave a narrow, winding gap to the steps and gather plants by species
 // and exposure, with small drifts of coastal daisies at the bed edges.
 seed=4067
 const grasses=[0x52683b,0xb8a46a,0x81994e,0x6c8442,0x687a44,0xa67941,0x879360]
 for(let j=0;j<(low?70:91);j++){
  const x=R(-12.6,12.6),z=R(4.45,9.72)
  const tint=choose(grasses),h=R(.37,.97)
  for(let i=0;i<(low?8:10);i++){
   const ox=x+R(-1.23,1.23),oz=z+R(-.594,.594)
   if(oz<4.08||abs(ox-track(oz))<1.21)continue
   const size=h*R(.68,1.13)*(.58+.62*ease((oz-3.5)/4))
   sedge(ox,oz,size,tint,i===0&&size>.52&&j%2===0)
  }
 }
 for(const [x,z,s] of [[-8.04,6.36,1.35],[-5.85,5.31,1.13],[-3.16,7.37,1.31],[-2.14,4.53,.88],
   [2.56,6.42,1.08],[5.14,7.15,1.42],[7.84,6.88,1.43],[9.25,4.55,1.15],[10.13,6.74,1.58],[-5.92,9.41,1.45]]){
  for(let j=0;j<4;j++)flax(x+R(-.34,.34),z+R(-.25,.25),s*R(.81,1.24))
  blooms(x,z,s)
 }
 for(const [x,z,s] of [[-6.83,5.57,1.15],[-4.75,7.66,1.19],[-3.72,4.92,.67],[-2.04,7.25,.89],[1.8,5.62,.9],[4.02,7.52,1.12],[7.34,5.23,.68],[10.2,7.42,1.54]]){
  fern(x,z,.1*s,s)
  for(let i=0;i<4;i++){
   const p=at(x+R(-.66,.66),z+R(-.49,.49))
   crown(p,s*R(.44,.93),17,1.67,0xc2f2a8)
  }
 }
 for(let i=0;i<16;i++){
  const x=R(-10.7,10.7),z=R(5.01,8.92)
  if(abs(x-track(z))<1.42)continue
  const s=R(.44,.79)
  const p=at(x,z)
  crown(p,s,22,1.38,0xc7f7ad)
  for(let j=0;j<(low?7:14);j++){
   const q=offset(p,j*2.4,s*R(.1,.7),R(.41,.89)*s)
   const a=R(0,tau)
   const l=offset(q,a,.063,.14)
   limb(p,q,.007,.005,0,1,0x7c942c)
   spear(q,l,choose([0xfdecda,0xfff9e6,0xd8b9db,0xe6ccd0]),.024)
  }
 }
 seed=93813
 // Continue the ground layer down the bluff. Leave the central access
 // track uncovered and soften its edges with wider clumps near the trees.
 for(let i=0;i<(low?70:135);i++){
  const x=R(-11.1,11.1),z=R(9.68,19.02)
  if(abs(x-track(z))<1.73)continue
  const p=at(x,z)
  const s=R(.56,1.61)
  crown(p,s,low?8:12,1.22,choose([0xe4f2cb,0xafc183,0xa1d791]))
  contact(x,z,s)
  if(i%3===0)flax(x-.15,z+.11,s*R(.88,1.14))
  if(i%4===0)sedge(x+.24,z+.17,s*.78,choose(grasses))
 }
 for(const [x,z,h] of [[-6.6,12.1,1.44],[5.27,14.5,1.13],[1.95,13.2,.92],[-3.36,16.25,1.57]])
  fern(x,z,h*.53,h)
 // Layer low, curved coastal groundcover beneath the flax. Each tuft
 // contributes to the existing meadow batch and ground contact field.
 const pathSeed=seed
 seed=715406
 function cushion(x,z,size,tint){
  const p=at(x,z)
  p.y-=.026
  contact(x,z,size*.82,.52)
  const count=low?7:11,phase=R(0,tau)
  for(let j=0;j<count;j++){
   const t=(j+.5)/count,a=phase+2.39996*j
   const extent=size*(.21+.79*t),h=size*(.98-.6*t)*R(.77,1.08)
   const mid=offset(p,a,extent*.49,h*.79),tip=offset(p,a,extent,h)
   const side=a+PI*.5,wide=size*R(.076,.128)
   const start=meadow.put(p,tint,.22,.5,0)
   meadow.put(offset(mid,side,-wide,-.031*size),tint,.72,0,.48)
   meadow.put(mid,tint,.92,.5,.48)
   meadow.put(offset(mid,side,wide,-.056*size),tint,.67,1,.48)
   meadow.put(tip,tint,1.18,.5,1)
   meadow.index.push(start,start+1,start+2,start,start+2,start+3,
    start+1,start+4,start+2,start+2,start+4,start+3)
  }
 }
 const tones=[0x93ab62,0x749461,0xb9bc72,0x978e46,0x90a474]
 for(const [cx,cz,len,width,size] of [
  [-7.1,4.52,2.2,.87,.48],[-3.59,4.68,1.6,.84,.39],
  [-2.36,5.68,1.27,.94,.44],[2.23,4.96,.58,.95,.38],
  [3.92,5.91,1.55,.98,.49],[7.4,4.99,1.87,.91,.52],
  [-2.81,8.34,1.24,1.6,.39],[2.97,8.48,1.29,1.53,.41]]){
  const tint=choose(tones)
  for(let j=0;j<(low?14:24);j++){
   const angle=j*2.39996,r=R(.1,1),x=cx+len*r*cos(angle),z=cz+width*r*sin(angle)
   if(z<3.88||abs(x-track(z))<1.4)continue
   const h=R(.61,1.22)*size
   if(j%4===1)sedge(x,z,h*1.48,choose(grasses),j===5)
   else cushion(x,z,h,tint)
  }
 }
 for(const hand of [-1,1])for(let i=0;i<(low?24:38);i++){
  const z=3.95+7.24*i/(low?24:38)+R(-.09,.09)
  const width=R(.14,.31),x=track(z)+hand*(.82+width+R(0,.2))
  cushion(x,z,width,choose(tones))
  if(i%3===0)sedge(x+.23*hand,z,width*1.67,choose(grasses))
 }
 // Broadleaf pockets under the eave, kept behind the tread clearance.
 // Dark cores use the existing branch atlas. Folded leaf pairs along
 // the outer shoots break the outline and catch the low sun.
 function thicket(x,z,r,colour){
  const base=at(x,z)
  base.y-=.045
  contact(x,z,r*1.2,.85)
  const count=low?5:9
  for(let i=0;i<count;i++){
   const a=i*2.4+x,t=(i+.5)/count
   const end=offset(base,a,t*.82*r,r*(.85-.48*t*t)*R(.81,1.08))
   const inner=base.clone().lerp(end,.63)
   crown(inner,r*R(.33,.52),low?5:7,.96,colour)
   const lateral=V(-sin(a),0,cos(a))
   const n=flowers.put(inner.clone().addScaledVector(lateral,-.006),0x625435,.8)
   flowers.put(inner.clone().addScaledVector(lateral,.006),0x625435,.8)
   flowers.put(end,0x706040,1)
   flowers.index.push(n,n+1,n+2)
   for(let j=0;j<4;j++){
    const root=inner.clone().lerp(end,.34+.22*j)
    const az=a+1.56*j
    for(const side of [-1,1]){
     const l=R(.081,.16)*(.62+.46*r),w=l*.24
     const tip=offset(root,az,l*side,R(.13,.69)*l)
     const hub=root.clone().lerp(tip,.56)
     const b=flowers.put(root,colour,.34,0,0)
     flowers.put(offset(hub,az+PI/2,w,.008),colour,.73,0,.6)
     flowers.put(offset(hub,az+PI/2,-w,-.006),colour,.66,1,.6)
     flowers.put(tip,colour,1.04,.5,1)
     flowers.index.push(b,b+1,b+2,b+2,b+1,b+3)
    }
   }
  }
 }
 seed=32517
 for(const [x,z,r] of [
  [-6.42,4.39,.94],[-5.48,4.35,.79],[-4.81,4.21,1.08],[-4.03,4.05,.91],
  [-3.23,3.9,.74],[-2.62,4.21,.79],[-1.94,3.52,.83],[.98,3.94,.61],
  [1.37,3.67,.53],[-2.21,5.25,.59],[1.93,3.37,.57],[2.21,4.21,.78],
  [2.58,4.72,.52],[3.18,5.33,.79],[4.21,5.65,.76],[5.37,5.55,.68],
  [-2.77,7.39,.56],[-3.49,7.02,.83],[2.88,7.14,.74],[3.84,7.92,.69],
  [5.98,8.45,.74],[6.63,8.53,.69],[7.14,8.57,.92],[-8.1,6.16,1.04]
 ]){
  thicket(x,z,r,choose([0x75944f,0x56783e,0x68854b,0x89a45a]))
  for(let i=0;i<3;i++){
   const u=x+R(-.36,.36),v=z+R(.09,.51)
   if(abs(u-track(v))>1.13)cushion(u,v,r*R(.38,.69),choose(tones))
  }
 }
 for(const [x,z,r] of [[-3.52,4.83,1.25],[-2.43,4.17,.88],[2.83,5.28,.83],[4.83,6.39,.95],[-2.17,5.18,.65]])
  fern(x,z,r*.24,r)
 seed=325159
 for(const args of lowerBoughs)branchFans(...args)
 // The exposed bank behind the western tree needs a second storey of
 // foliage. Stagger the group up the bank and leave gaps between crowns.
 for(const [x,z,h,r] of [[-11.94,6.36,2.51,1.83],[-10.77,7.12,1.49,1.54],[-9.26,5.06,.56,1.36],[11.62,6.64,1.88,1.83],[9.17,6.26,.69,1.24]])
  fern(x,z,h,r)
 for(let i=0;i<32;i++){
  const x=-10.94-R(.21,4.65),z=R(-1.21,7.64)
  const root=at(x,z),r=R(.51,1.47)
  crown(offset(root,i,.08,r*.43),r,low?7:11,1.14,choose(palette))
  contact(x,z,r)
 }
 // Wind-shaped limbs with hanging tufts, rather than more radial
 // sprays on the outside of the old tree crowns.
 seed=20912
 const coastalArm=planted(function(start,bearing,len){
  const elbow=offset(start,bearing,len*.54,-len*.136)
  const tip=offset(elbow,bearing+.43,len*.53,len*.228)
  const branch=limb(start,elbow,.202,.13,.32,4,0xac9278)
  const outer=limb(elbow,tip,.14,.043,.18,4,0xb8a89b)
  for(let i=0;i<7;i++){
   const p=i<2?branch(.65+.29*i):outer((i-1)*.2)
   const a=bearing+(i%2?1:-1)*R(.42,1.29)
   const fork=offset(p,a,len*R(.13,.3),R(.24,.89))
   limb(p,fork,.069,.024,.11,2)
   for(let k=0;k<3;k++){
    const q=offset(fork,a+k*2.4,R(.29,.78),R(-.31,.73))
    limb(fork,q,.027,.004,.05)
    crown(q,R(.79,1.32),low?7:11,R(.81,1.24),choose(palette))
    spray(q,a,-1.29,R(.46,.98),.95,0xb2bf91)
   }
  }
 })
 for(const [index,bearing,len] of [[0,1.33,4.26],[1,.85,3.48],[2,2.07,3.92],[3,1.41,4.55]])
  coastalArm(lowerBoughs[index][0],bearing,len)
 // Layer the shady bank with young trees, ferns and pockets of leaf litter.
 for(const [x,z,h,w] of [[-9.2,6.04,3.02,1.8],[-6.47,6.18,1.63,1.51],[7.69,7.13,2.34,1.82],
   [-3.71,8.87,1.72,1.57],[2.67,9.41,1.13,1.43],[-4.17,11.43,1.43,1.38],[1.58,5.84,.62,.98]])
  fern(x,z,h,w)
 seed=77311
 for(let i=0;i<(low?24:44);i++){
  const x=R(-16,-10.8),z=R(-6,5.73),size=R(.56,1.93),p=at(x,z)
  p.y+=size*.38
  contact(x,z,size,.84)
  crown(p,size,low?7:12,1.05,choose(palette))
 }
 // Glossy broadleaf shoots. A shared central fold splits the midrib
 // from the outer edge. Roll and tip droop increase with leaf age.
 function broadleaf(x,z,h){
  const root=at(x,z),phase=R(0,tau)
  root.y-=.05
  contact(x,z,h,.81)
  for(let j=0;j<(low?3:5);j++){
   const a=phase+j*2.4,end=offset(root,a,h*R(.15,.48),h*R(.54,1.18))
   limb(root,end,h*.018,.003,0,1,0x8a7546)
   for(let i=0;i<7;i++){
    const f=i/7,base=root.clone().lerp(end,.37+.63*f)
    const angle=a+i*2.4,dx=cos(angle),dz=sin(angle)
    const l=h*R(.37,.61)*(1-.26*f),w=l*R(.15,.23)
    const shade=choose(f>.7?[0x829341,0x95a848,0x778d48]:[0x385935,0x456c31,0x587340,0x41663b])
    const arch=R(.14,.34),twist=R(-.68,.68),drop=.48*f-.21+R(-.15,.13)
    for(let k=0;k<=4;k++){
     const t=k/4,r=w*pow(sin(PI*t),.78),bend=.17*l*t*t*sin(i*2.4)
     const q=V(base.x+dx*t*l-bend*dz,base.y+l*(drop*t+arch*sin(PI*t)),base.z+dz*t*l+bend*dx)
     const light=.46+.77*t
     const n=meadow.put(offset(q,angle+PI/2,-r,-r*(.38+t*twist)),shade,.83*light,0,t)
     meadow.put(q,shade,1.15*light,.5,t)
     meadow.put(offset(q,angle+PI/2,r,r*(t*twist-.38)),shade,.73*light,1,t)
     if(k){
      meadow.quad(n-3,n-2,n,n+1);meadow.quad(n-2,n-1,n+1,n+2)
     }
    }
   }
  }
 }
 for(const [x,z,h] of [[-2.17,4.69,.89],[1.06,4.74,.66],[-2.06,6.39,.68],[1.53,6.18,1.04],
  [-2.42,8.46,.91],[.99,8.05,.63],[-2.36,9.13,.64],[1.21,10.11,.85],[-3.41,6.1,1.04],[3.63,8.12,.78]])
  broadleaf(x,z,h)
 // Short fern colonies emerge from the bank at different heights.
 for(let i=0;i<(low?15:27);i++){
  const z=R(4.1,12.6),x=entryX+(i%2?1:-1)*R(1.51,2.75),r=R(.28,.67)
  fern(x,z,.087,r)
 }
 // Nīkau along the hollow. A ring-scarred stem swells into a smooth
 // crownshaft. Each pinna leaves the rachis at a different inclination.
 // Reuse the strap-leaf batch so a grove costs no extra draw calls.
 seed=870361
 function nikau(x,z,h,len,lean){
   const foot=at(x,z);foot.y-=.13
   const crown=foot.clone().add(V(lean,h,.1))
   const axis=crown.clone().sub(foot).normalize()
   const right=V().crossVectors(axis,V(0,0,1)).normalize(),away=V().crossVectors(axis,right)
   const sides=low?8:12
   let prev=-1
   function collar(t,r,c,k){
     const p=foot.clone().lerp(crown,t),first=prev
     for(let i=0;i<=sides;i++){
       const a=tau*i/sides
       const q=p.clone().addScaledVector(right,r*cos(a)).addScaledVector(away,r*sin(a))
       const idx=flowers.put(q,c,k*(.961+.043*sin(3*a+8*t)),2+i/sides,p.y)
       if(i===0)prev=idx
       else if(first>=0)flowers.quad(first+i-1,first+i,idx-1,idx)
     }
   }
   const n=Math.ceil((h-.63)/.158),shaft=(h-.63)/h
   for(let j=0;j<n;j++){
     const t=j/n*shaft,r=.108+.039*(1-t)**6+.007*cos(j*.5)
     collar(t,r,0x73654c,.76)
     collar(t+.11*shaft/n,r+.003,0xd6c9a7,.79)
     collar(t+.92*shaft/n,r,0x89916b,.95)
   }
   collar(shaft,.11,0x64723a,.65);collar(shaft+.22/h,.182,0x748541,1)
   collar(1-.105/h,.149,0x8e9b55,1.19);collar(1,.077,0x728846,.89)
   const pinnae=low?23:36
   const count=low?10:14
   for(let j=0;j<count;j++){
     const f=j/count,a=j*2.4+x,dir=V(cos(a),0,sin(a)),side=V(-sin(a),0,cos(a))
     const length=len*R(.81,1.14),tint=choose([0x748934,0x5a772d,0x8c9c3f,0x4a703a,0x839348])
     const joint=t=>crown.clone().addScaledVector(dir,length*(t*(.08+.887*f)+t*t*.17))
       .addScaledVector(up,length*(t*(1.11-.42*f)-t*t*(.184+.633*f))-.18*f)
     let old=joint(0)
     for(let i=1;i<=6;i++){
       const end=joint(i/6)
       limb(old,end,.03-.004*i,.027-.004*i,0,1,0xb6bc61)
       old=end
     }
     for(const sign of [-1,1])for(let k=0;k<pinnae;k++){
       const t=.164+.817*(k+.19*sign+.144*sin(.62*k+j))/pinnae,l=length*(.061+.185*sin(t*PI))*R(.84,1.08)
       const p=joint(t),d=side.clone().multiplyScalar(sign*R(.59,.86)).addScaledVector(dir,.19+.56*t)
       d.y=(.23+.65*(1-f)+.22*sin(22*t+j))*.81
       const tip=p.clone().addScaledVector(d,l)
       tip.y-=l*(.18+.32*f+.091*cos(k*.68+j))
       const q=p.clone().lerp(tip,.48);q.y+=l*.12
       const w=(low?.016:.010)*length*(1.14-.35*t+.13*sin(5*k))
       const k0=.74+.62*(1-f)+.14*cos(k*21.3)+.11*sin(k*.57+j)
       const id=grass.put(p,tint,.63*k0,.5,0)
       grass.put(q.clone().addScaledVector(dir,-w),tint,k0,0,.55)
       grass.put(q.clone().addScaledVector(dir,w),tint,k0*.84,1,.55)
       grass.put(tip,tint,k0*1.22,.5,1)
       grass.index.push(id,id+1,id+2,id+1,id+3,id+2)
     }
   }
   contact(x,z,len*.54)
 }
 for(const [x,z,h,s,l] of [[11.94,3.63,3.88,2.06,.43],[10.99,4.92,2.97,1.54,.08],
   [13.53,4.62,4.34,1.75,.91],[-11.68,4.91,3.79,1.75,-.5],[-8.18,8.87,2.45,1.66,-.34],
   [6.61,10.3,2.19,1.48,.36]])nikau(x,z,h,s,l)
 // Sunlit harakeke fans interlock, with mahogany capsules carried on
 // two alternating ranks of short branches above the leaves.
 for(const [x,z,h] of [[-5.14,7.31,1.35],[5.02,9.81,1.67],[3.71,11.51,1.47],[-4.19,12.1,1.54],
   [2.2,8.04,1.04],[8.26,6.54,1.36],[-7.66,5.36,1.61],[-3.2,9.39,1.22],[4.86,7.2,1.6]]){
   for(let j=0;j<5;j++)flax(x+R(-.39,.39),z+R(-.42,.42),h*R(.71,1.18))
   for(let j=0;j<2;j++){
     const a=R(0,tau),root=at(x,z),neck=offset(root,a,.185,h*.93)
     const tip=offset(neck,a+.3,R(.08,.36),h*R(.68,1.08))
     limb(root,neck,.022,.014,.068,3,0x685037);limb(neck,tip,.014,.006,0,2,0x43372c)
     for(let k=0;k<8;k++){
       const f=k*.121,start=neck.clone().lerp(tip,f),bearing=a+k*3.07
       const end=offset(start,bearing,(1.15-f)*.253,.108)
       limb(start,end,.008,.003,0,1,0x442c21)
       for(let i=1;i<=5;i++){
         const p=start.clone().lerp(end,.145*i+.21)
         spear(p,offset(p,bearing+i*.68,.057,R(.056,.119)),choose([0x4e3228,0x845131,0x312d21]),.012)
       }
     }
   }
 }
 // Spent kōrari. Alternate loose paired seed stems above the green fans,
 // with a few papery leaves lying back into the older foliage at the base.
 const seedBefore=seed
 seed=1903
 for(const [x,z,h] of [[-4.63,8.94,1.88],[-4.19,8.71,1.51],[-3.92,8.43,1.17],[6.04,8.36,1.42]]){
   const p=at(x,z),a=R(.4,2.8)
   for(let i=0;i<4;i++)flax(x+R(-.27,.28),z+R(-.21,.26),h*R(.87,1.15))
   let start=p
   for(let i=0;i<10;i++){
     const t=(i+1)*.1,q=offset(p,a,h*(.049*t+.11*t*t),h*2.03*t)
     limb(start,q,.022-.0019*i,.020-.0019*i,.003,1,0x412b1d)
     if(i>=4){
       const az=a+.26*i+PI*i
       const b=offset(q,az,h*(.123-.012*(i-4)),.086+.04*sin(i))
       limb(q,b,.009,.004,0,1,0x44291e)
       for(let j=0;j<5;j++){
         const u=q.clone().lerp(b,.25+.186*j)
         const v=offset(u,az+.57*sin(j*13.4),.013+.012*j,.068+R(-.024,.055))
         spear(u,v,choose([0x261b15,0x58402a,0x2e2119]),.012)
       }
     }
     start=q
   }
 }
 for(const [x,z,h] of [[-5.38,8.08,1.58],[-4.49,7.69,1.38],[-5.13,8.3,1.64],[-5.52,7.94,1.07],[-5.87,8.16,1.33]]){
   const fan=at(x,z);fan.y-=.07
   straps(fan,h,1)
   contact(x,z,.6*h,.59)
 }
 fern(-5.48,7.51,1.13,1.48)
 fern(-4.14,7.14,.59,1.17)
 seed=seedBefore
 // Fine scarlet brushes at outer nodes, concentrated in irregular
 // pockets on the sunny face. The fork carries the weight, not the wind.
 for(const p of tips){
   if(p.z<.06||p.x>17||p.x< -17||R()>.54+.33*cos(.73*p.x+1.8*p.y-.57*p.z))continue
   const a=R(.41,2.61),q=offset(p,a,R(.31,.62),R(.12,.43))
   limb(p,q,.019,.006,.022,1)
   for(let i=0;i<4;i++)spray(q,i*1.56,.14,.31,1.14,0xc2c28a)
   for(let i=0;i<4;i++){
     const centre=offset(q,i*2.4,R(.026,.127),R(.018,.094))
     const red=choose([0xf2121b,0xb40718,0xfa1a21,0xce0016])
     for(let k=0;k<(low?7:13);k++){
       const ang=k*2.4,h=R(.23,1.44),radius=R(.067,.131)
       const pt=offset(centre,ang,1.14*radius*cos(h),radius*sin(h))
       const id=flowers.put(centre,0x8c1710,.58)
       flowers.put(offset(pt,ang+1.57,.016,-.025),red,2.37)
       flowers.put(offset(pt,ang-1.57,.014,-.019),red,2.96)
       flowers.put(pt,0xff782a,2.15)
       flowers.index.push(id,id+1,id+2,id+1,id+3,id+2)
     }
   }
 }
 // Pools of fern on the high bank and small ponga beneath the bridge.
 for(const [x,z,h,r] of [[-9.93,7.4,2.16,2.06],[-12.22,7.31,3.18,2.37],[9.9,9.6,2.46,2.06],
   [8.7,6.16,1.68,1.66],[.61,.92,.43,.82],[-.94,1.53,.36,.65],[2.03,.47,.48,.89],[-6.18,11.52,1.16,1.69]])
   fern(x,z,h,r)
 // Layered broadleaf grove in the light wells, seen from inside the lounge.
 seed=3177
 for(const [x,z,h,r] of [[-7.29,-6.31,1.41,1.95],[-5.42,-7.63,1.93,1.72],[-3.58,-6.52,1.19,1.91],[-8.03,-8.91,2.35,2.19]])
   fern(x,z,h,r)
 for(let j=0;j<23;j++){
   const x=R(-10,-2.1),z=R(-10.3,-7.74),root=at(x,z)
   crown(offset(root,j,.1,R(.79,1.65)),R(1.23,2.11),low?9:14,1.14,choose(palette))
 }
 // The flight ends at a terrace. The path curves past the existing lights.
 // Run a fringe of pūrei along each side, with taller clumps on the outside
 // of each bend. Keep the basal plants in the existing moving blade batch.
 const bend=z=>entryX+.57*ease((z-9.06)/3.4)-1.17*ease((z-12.46)/5.3)
 seed=12357
 for(const hand of [-1,1])for(let i=0;i<16;i++){
  const z=9.37+.57*i+R(-.13,.13),tint=choose(grasses)
  const x=bend(z)+hand*(.74+R(-.04,.15))
  for(let j=0;j<(low?3:5);j++){
   const r=R(0,.39),ox=x+hand*r,oz=z+R(-.26,.26),s=R(.22,.36)+.58*r
   if(j===0)cushion(ox,oz,s,choose(tones))
   else sedge(ox,oz,s,tint,j===1&&i%5===1)
  }
 }
 seed=pathSeed
 const vegetation={side:T.DoubleSide,vertexColors:true,roughness:.91}
 // Everything in the garden is lit by the air it stands in, the sun, and the shaded lights beside the steps (air.mjs).
 const air=garden({T,renderer,heaven,low,posts:Array.from({length:6},(_,i)=>{const z=4.035+2.16*i;return V(-1.404,height(-1.404,z)+.47,z)})})
 function standard(name,batch,options,how,cast=true){
  return draw(name,batch.geo(),air.dress(new T.MeshStandardMaterial({...vegetation,...options}),{key:name.split(' ')[0],...how}),cast,true)
 }
 // A natural stone stair on the bank reaches the living sliders.
 // Use separate faces for the sawn tread, 5 mm arris and plumb riser.
 // Sharing their normals makes the flat stone read as a rounded cushion.
 const path=batch(),insets=batch()
 function stepSlab(y,back,depth,first=false,last=false){
  const stone=choose([0xe4ddd0,0xebdfce,0xdacdbd,0xf0e4d2])
  const left=entryX-.81,right=entryX+.81,front=back+depth,lip=front-.005
  // The bank drops away under the bridge. Carry only that abutment
  // down to the lower shelf. Elsewhere the cheeks follow the slope.
  const base=y-(first?1.94:.56)
  function strip(a,b,ka,c,d,kb){
   // Unfold the stone across the nose, preserving texel scale on the face.
   const vertex=(x,z,h,k)=>path.put(V(x,h,z),stone,k,x*.59,(z+y-h)*.57)
   path.quad(vertex(left,a,b,ka),vertex(right,a,b,ka),
             vertex(left,c,d,kb),vertex(right,c,d,kb))
  }
  strip(back,y,first ? .97 : .73,back+.027,y,.98)
  strip(back+.027,y,.98,lip,y,1)
  strip(lip,y,1,front,y-.005,1)
  strip(front,y-.005,.94,front,y-.042,.86)
  strip(front,y-.042,.73,front,last?base:y-rise,last ? .42 : .60)
  if(first)strip(back,base,.42,back,y-.325,.66)
  // Adjacent stones butt together without overlapping side faces.
  for(const x of [left,right]){
   const side=(z,h,k)=>path.put(V(x,h,z),stone,k,z*.57,h*.59)
   const a=side(back,y,.93),b=side(lip,y,.93),c=side(front,y-.005,.91)
   const d=side(front,y-.042,.84),e=side(back,y-.042,.84)
   const g=side(back,base,.33),h=side(front,base,.33)
   if(x===left){
    path.quad(a,b,e,d);path.index.push(b,d,c);path.quad(e,d,g,h)
   }else{
    path.quad(b,a,d,e);path.index.push(c,d,b);path.quad(d,e,h,g)
   }
  }
 }
 function bollard(x,z){
  const y=height(x,z),n=7
  for(let k=0;k<4;k++){
   const tint=k===2?0xffcb80:0x46322b
   const side=k===2?insets:path
   for(let i=0;i<=n;i++){
    const a=tau*i/n,w=k===2?.042:.045
    for(let j=0;j<2;j++){
     const r=k===3&&j?.002:w
     const h=[[-.14,.416],[.453,.508],[.415,.455],[.508,.509]][k][j]
     const id=side.put(V(x+r*cos(a),y+h,z+r*sin(a)),tint,1,.2,.6)
     if(i&&j)side.quad(id-3,id-2,id-1,id)
    }
   }
  }
  contact(x,z,.22)
 }
 stepSlab(3.2,3.5,rest,true)
 for(let j=1;j<steps;j++)stepSlab(3.2-j*rise,3.5+rest+(j-1)*pitch,pitch)
 stepSlab(3.2-steps*rise,landing,rest,false,true)
 // Preserve the original seeded planting stream after removing two flights.
 for(let i=0;i<24;i++)R()
 // The existing lights continue down the planted bank beyond the landing.
 for(let i=0;i<6;i++)bollard(entryX-.884,4.035+2.16*i)
 standard('Split limestone garden steps',path,{map:tex(asset('studio-limestone')),roughness:.76})
 const stepLights=draw('Shielded path lights',insets.geo(),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 // How plants move: in step with whatever grows beside them, still at the root, most at the tip.
 const wind=much=>`
    float phase=elapsed*1.68-dot(position.xz,vec2(.59,.32)),gust=.71+.27*sin(phase*.35+position.y*.46);
    transformed+=gust*(sin(phase)+.28*cos(2.81*phase+position.y*1.85))*(${much})*vec3(1.,-.27,.42);`
 // The colour in a picture of leaves, a little of the hue each bush was given, and darker the further in it is.
 const leafy=(lift,extra='')=>`
    float depth_=dot(vColor,vec3(.3,.6,.1));
    diffuseColor.rgb*=mix(vec3(1.),vColor/max(depth_,.001),.20)*clamp(pow(depth_*${lift.toFixed(2)},.55),.40,1.32)*1.28;${extra}
    // Near to, a leaf has a clean edge. Far off it is smaller than a pixel, and covers only its share of one, a different share for each spray.
    vec2 grain_=vMapUv*vec2(textureSize(map,0));float far_=max(0.,.5*log2(max(dot(dFdx(grain_),dFdx(grain_)),dot(dFdy(grain_),dFdy(grain_)))));
    float edge_=clamp((diffuseColor.a-.45)/max(fwidth(diffuseColor.a),.001)+.5,0.,1.),luck_=fract(52.9829189*fract(dot(gl_FragCoord.xy+floor(vMapUv*37.)*7.+floor(gl_FragCoord.z*9000.),vec2(.06711056,.00583715))));
    diffuseColor.a=mix(edge_,clamp(diffuseColor.a*(1.+.10*far_)+(luck_-.5)*.28,0.,1.),smoothstep(.3,1.8,far_));
    if(diffuseColor.a<.12)discard;`
 const own=file=>new URL('./planting/'+file+'.webp?v=1',import.meta.url).href
 const leafPicture=tex(own(low?'leaves-small':'leaves')),leafFaces=tex(own('leaves-faces'),1,1,true),frondPicture=tex(own(low?'fronds-small':'fronds')),frondFaces=tex(own('fronds-faces'),1,1,true)
 for(const t of [leafPicture,leafFaces,frondPicture,frondFaces])t.wrapS=t.wrapT=T.ClampToEdgeWrapping
 const cutout={map:leafPicture,normalMap:leafFaces,alphaTest:.42,alphaToCoverage:true,roughness:.50,normalScale:new T.Vector2(1.35,1.35)}
 standard('Coastal pōhutukawa • branches and buttresses',wood,{map:tex(asset('pohutukawa-bark')),
   normalMap:tex(asset('pohutukawa-bark-n'),1,1,true),normalScale:new T.Vector2(.81,.81)},{colour:`
    #include <color_fragment>
    float seams=sin(root.x*5.+root.y*.86+sin(root.z*8.2))*cos(root.y*4.4+root.z*13.),grain=texture2D(map,vMapUv*3.7).r;
    float moss=smoothstep(.51,.96,seams+.57*grain+.19*normalize(vNormal).y);
    diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.80,.78,.76),vec3(.060,.082,.030)*(.39+grain*1.8),moss*.75);`})
 standard('Branch sprays • pōhutukawa and coastal scrub',canopy,cutout,{sharp:.8,gloss:.45,uniforms:{elapsed},wave:wind('fract(uv.y*2.)*.018'),
  thin:'diffuseColor.rgb*vec3(.56,.68,.26)',colour:leafy(1.25,`
    // The undersides are pale, with a fine felt on them.
    if(!gl_FrontFacing)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.150,.165,.128)*(.35+7.*diffuseColor.g),.20);`)})
 standard('Ponga • arching fronds',ferns,{map:frondPicture,normalMap:frondFaces,alphaTest:.36,alphaToCoverage:true,roughness:.60,normalScale:new T.Vector2(1.3,1.3)},{sharp:.7,gloss:.40,uniforms:{elapsed},wave:wind('uv.x*uv.x*.059'),
  thin:'diffuseColor.rgb*(gl_FrontFacing?vec3(.62,.78,.36):vec3(.12,.17,.05))',colour:leafy(4.3,`
    // Ponga is silver underneath.
    if(!gl_FrontFacing)diffuseColor.rgb=vec3(.27,.29,.215)*(.34+4.4*diffuseColor.g);`)})
 const blade=`
    #include <color_fragment>
    float u=vLeaf.x,line=abs(u-.5),dp=min(1.,fwidth(u));
    float spine=1.-smoothstep(.008,.055+dp,line),edge=smoothstep(.45-dp,.497,line);
    float vein=abs(fract(vLeaf.y*13.-line*3.)-.5),ribs=(1.-smoothstep(.018,.094,vein))*(1.-smoothstep(.025,.41,fwidth(vLeaf.y)*13.));
    float strands=(.1*sin(u*76.)+.058*sin(u*178.))*(1.-smoothstep(.01,.1,dp)),old_=smoothstep(.72,1.,vLeaf.y);
    diffuseColor.rgb*=1.+strands+ribs*.081+spine*.37+edge*vec3(.59,.28,.06);
    diffuseColor.rgb*=mix(vec3(.91,.98,.91),vec3(1.23,1.14,.84),old_)*.62;`
 standard('Harakeke and tī kōuka',grass,{roughness:.44},{gloss:.6,uniforms:{elapsed},wave:wind('uv.y*uv.y*.046'),colour:blade,thin:'diffuseColor.rgb*vec3(.50,.62,.24)'})
 standard('Pūrei and copper tussock',meadow,{roughness:.60},{gloss:.42,uniforms:{elapsed},wave:wind('uv.y*uv.y*.046'),colour:blade,thin:'diffuseColor.rgb*vec3(.62,.66,.34)'})
 standard('Toetoe, kōrari and hebe',flowers,{roughness:.68},{uniforms:{elapsed},wave:wind('.018'),colour:`
    #include <color_fragment>
    diffuseColor.rgb=min(diffuseColor.rgb*.62,vec3(.8));
    if(vLeaf.x>1.99){float r_=vLeaf.x*6.2832,fine_=1.-smoothstep(.2,1.2,fwidth(vLeaf.x)*110.);diffuseColor.rgb*=.90+.13*sin(r_*5.+vLeaf.y*1.7)+fine_*.10*sin(r_*17.+2.*sin(vLeaf.y*3.))+.07*sin(vLeaf.y*23.+3.*sin(r_*2.));}`,thin:'diffuseColor.rgb*.45'})
 standard('Greywacke',rocks,{map:tex(asset('rock_face_03'))})
 const n=low?66:88
 function coord(i){
  const a=(i-n*.5)/(n*.5)
  return 19*a+35*pow(a,11)
 }
 // Lay the understory on the same triangles that the renderer draws.
 const knots=Array.from({length:n+1},(_,i)=>coord(i))
 const bed=knots.map(x=>knots.map(z=>height(x,z)))
 function left(v){
  let i=0,j=n
  while(j>i+1){
   const mid=(i+j)>>1
   if(knots[mid]<=v)i=mid
   else j=mid
  }
  return i
 }
 function groundAt(x,z){
  const i=left(x),j=left(z)
  const u=(x-knots[i])/(knots[i+1]-knots[i]),v=(z-knots[j])/(knots[j+1]-knots[j])
  const b=bed[i+1][j],c=bed[i][j+1]
  if(u+v<1)return bed[i][j]*(1-u-v)+b*u+c*v
  return bed[i+1][j+1]*(u+v-1)+b*(1-v)+c*(1-u)
 }
 // The entire bank is visible at orbit distance. Build a second canopy at
 // the scale of shrubs, with dense branchlets on the exposed edges. Their
 // roots are in metres in the terrain mesh, independent of the camera.
 const scrubSeed=seed
 seed=2970986302
 const bank=batch(),paletteBank=[0x7b9149,0x5a8451,0x728a58,0x557046,0x859544,0x68794b]
 // Share one lightweight cutout pass for the distant foliage. Light is
 // evaluated at the root, shoulder and tip, with shade down in the crown.
 function tuft(root,a,w,h,spread,cell,tint,k,sideTilt){
  const side=V(-sin(a),sideTilt,cos(a)).normalize()
  const u=(cell>3?0:.5)+(cell%2)*.25+.125,v=(cell>3?cell<6:cell>1)?.002:.502
  const end=offset(root,a,spread,h)
  const w0=.69*w,w1=1.04*w
  const start=bank.put(root.clone().addScaledVector(side,-w0),tint,k*.115,u-.1236,v)
  bank.put(root.clone().addScaledVector(side,w0),tint,k*.18,u+.1236,v)
  bank.put(end.clone().addScaledVector(side,-w1),tint,k*.97,u-.1236,v+.496)
  bank.put(end.addScaledVector(side,w1),tint,k*1.19,u+.1236,v+.496)
  bank.quad(start,start+1,start+2,start+3)
 }
 function shrub(x,z,r,h,blade,k){
  const root=V(x,groundAt(x,z),z),a=R(0,tau)
  root.y-=min(h*.24,.21)
  const tint=blade?choose([0x81944c,0x978657,0x82974b,0x63783b]):choose(paletteBank)
  const cell=blade?2:choose([0,1,3])
  const count=blade?3:low?5:7
  for(let j=0;j<count;j++){
   const f=(j+.5)/count,az=a+j*2.39996
   const light=k*(.79+.24*cos(az-.9))*R(.78,1.12)
   tuft(root,az,r*R(.69,1.08),h*(1.45-.65*f)*R(.79,1.2),r*(.23+1.24*f),cell,tint,light,R(-.52,.52))
  }
  contact(x,z,r*1.61,.84)
 }
 // Open glades allow the long view over the bay. Plant up to the flank
 // of the approach without letting foliage grow into the stair or windows.
 for(let j=0;j<42;j++)for(let i=0;i<63;i++){
  const x=(i-31)*.92+R(-.46,.46),z=(j-12)*.91+R(-.45,.45)
  const d=abs(x-track(z)),edge=max(abs(x)-10.35,abs(z)-3.82)
  if(edge<.61||d<1.8||height(x,z)<-13.9)continue
  if(z<-4.3&&abs(x)<10.6)continue
  if(z<-4&&abs(x)>19&&R()>.35)continue
  if(abs(x)<9.26&&z<8.7&&R()>.18)continue
  const exposed=sin(x*.72-z*.41+.38*sin(x*1.91))+cos(.41*x+z*.79)+.75*sin(z*1.8+x*.99)
  const leafy=ease((exposed+1.43)/2.88)
  const scale=R(.69,1.33)*(.71+.39*leafy)
  const radius=min(d*.32,edge*.65,scale*1.08)
  const y=max(.42,1.13+.48*sin(z*.49-x*.24))*scale
  const short=leafy<.21||R()<.23||edge<1.9
  shrub(x,z,radius,short?.74*radius:min(y,1.91*radius),short,R(.81,1.3))
 }
 // A low ground layer between the larger fern and flax crowns.
 // Keep the stair and the undercroft open right down to grade.
 for(let j=0;j<132;j++){
  const x=R(-9.6,9.6),z=R(4.82,9.8)
  if(abs(x-track(z))<1.9)continue
  const r=R(.26,.62)
  shrub(x,z,r,r*R(.67,1.08),false,R(.59,.97))
 }
 // On the steep faces, trail out over the lip instead of planting
 // vertical tufts along parallel contours. Anchor each one to its triangle.
 for(let j=0;j<32;j++)for(let i=0;i<54;i++){
  const x=i-26.5+R(-.47,.47),z=j-9+R(-.42,.42)
  if(abs(x)<13&&z<17)continue
  const y=groundAt(x,z)
  if(y<-12.6)continue
  const dx=groundAt(x-.5,z)-groundAt(x+.5,z),dz=groundAt(x,z-.5)-groundAt(x,z+.5)
  if(dx*dx+dz*dz<.69)continue
  const a=Math.atan2(dz,dx),rs=R(.56,1.28),p=V(x,y-.08,z)
  const hue=choose(paletteBank)
  for(let k=0;k<3;k++){
   tuft(p,a+R(-1,1),rs*R(.61,1.09),rs*R(-1.56,-.64),rs*.77,k%2,hue,R(.55,.96),R(-.28,.28))
  }
 }
 // Asymmetric infill on the leeward side of a fork. Stems originate
 // directly on the parent branch so the tree holds up from the reverse.
 for(const [p,a,w] of leafJoints){
  const count=low?5:7
  for(let j=0;j<count;j++){
   // Offset successive sprays along each fork, with a shorter windward face.
   const b=a+j*2.39996+.29*sin(j*3.7+p.z),outer=w*R(.72,1.25)*(1.-.17*cos(b-.61))
   tuft(p,b,outer*.59,R(-.21,1.33)*outer,outer*R(.47,1.11),4+(j*3+floor(abs(p.x*7.3+p.y*3.1)))%4,
    choose([0x668149,0x4e724a,0x60845a,0x718a4b]),R(.65,1.24),R(-.9,.9))
  }
 }
 // Fill the old lower stair clearing. Seat every shrub on the actual
 // terrain triangles, particularly where the path crosses the steeper bank.
 seed=8292
 for(const hand of [-1,1])for(let i=0;i<21;i++){
  const z=9.58+.45*i+R(-.16,.16),x=bend(z)
  const edge=1.88-hand*(x-entryX)
  for(let d=R(.89,1.1);d<edge;d+=R(.37,.56)){
   const r=min((d-.46)*.52,R(.32,.69))
   shrub(x+hand*d,z+R(-.16,.16),r,r*R(.78,1.56),R()<.37,R(.76,1.11))
  }
 }
 standard('Coastal canopy • shaded crowns, scrub and grass',bank,cutout,{key:'bank',sharp:.8,gloss:.45,uniforms:{elapsed},wave:`
    float wave=dot(position.xz,vec2(.48,.61))-elapsed*1.61,tip=smoothstep(.014,.465,mod(uv.y,.5));
    transformed.xz+=tip*vec2(.037,.014)*(sin(wave)+.39*sin(2.63*wave+position.y));`,thin:'diffuseColor.rgb*vec3(.58,.70,.28)',colour:leafy(4.6)},!low)
 seed=scrubSeed
 const ao=field(cover,coverSize),scrubMap=tex(asset('aerial_grass_rock'))
 ao.wrapS=ao.wrapT=T.ClampToEdgeWrapping
 const terrain=batch()
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
  const x=coord(i),z=coord(j)
  const q=V(x,bed[i][j],z)
  const k=terrain.put(q,0xffffff,1,x*.35,z*.35)
  if(i&&j)terrain.quad(k-n-2,k-n-1,k-1,k)
 }
 const stoneFace=tex(asset('rock_face_03'))
 const soil=standard('Mulch, weathered clay and native ground cover',terrain,{map:tex(asset('chips-color'))},{shade:'near_',
  uniforms:{cover:{value:ao},stoneFace:{value:stoneFace},scrub:{value:scrubMap},airy:{value:air_}},before:'uniform sampler2D cover,stoneFace,scrub,airy;',colour:`
    #include <color_fragment>
    vec2 p=root.xz;
    vec3 chips=texture2D(map,vMapUv).rgb*(.30+2.4*dot(texture2D(map,vMapUv*3.7+.31).rgb,vec3(.3,.6,.1)));
    // Compressing the old overhead map down a bluff stretched it into streaks.
    vec3 axis=abs(normalize(cross(dFdx(root),dFdy(root))));
    vec2 slopeUV=vec2(p.x+.65*p.y,root.y-.26*p.y+.19*p.x);
    vec3 rockFace=texture2D(stoneFace,slopeUV*vec2(.146,.215)).rgb;
    float bluff=1.-smoothstep(.54,.91,axis.y);
    vec3 heath=texture2D(scrub,p*.123+root.y*.023).rgb;
    float bank=texture2D(airy,p*.0048).r,rock=texture2D(airy,p*.038).r,grit=texture2D(airy,p*.27).r;
    float turf=smoothstep(.22,.76,.63*bank+.37*rock+.31*smoothstep(3.7,7.,abs(p.y)))*smoothstep(.49,1.12,abs(p.x+.52));
    // close under plants and stones, less of the air's light gets in than the air itself knows
    float near_=.34+.66*texture2D(cover,p/48.+.5).r;
    vec3 soil=mix(chips,vec3(dot(chips,vec3(.3,.6,.1))),.35)*vec3(.92,.76,.60)*(.55+rock*.70);
    float moss=smoothstep(.39,.66,.31*bank+.21*rock+.34*grit+.14*(1.-near_));
    soil=mix(soil,heath*vec3(.46,.70,.36),.78*moss)*(.56+.59*grit);
    float outer=smoothstep(.7,2.8,max(abs(p.x)-9.68,p.y-3.26)),lichen=smoothstep(.31,.69,rock*.43+bank*.22+grit*.35);
    vec3 face=rockFace*mix(vec3(.52,.50,.44),vec3(.30,.40,.20),lichen);
    vec3 ground=mix(soil,heath*vec3(.50,.72,.46),max(turf,outer*.94))*mix(1.,.51+.41*grit,outer);
    // Weathered shell gravel follows the bend in the planted border. Grain
    // breaks up both edges, with the same dappled contact shade as the bank.
    float bendX=-.52+.57*smoothstep(9.06,12.46,p.y)-1.17*smoothstep(12.46,17.76,p.y);
    float access=smoothstep(8.79,9.06,p.y)*(1.-smoothstep(17.5,19.,p.y));
    float trackD=abs(p.x-bendX)+.16*(grit-.5)+.095*(rock-.5);
    float pathMask=access*(1.-smoothstep(.38,.58,trackD));
    vec3 gravel=vec3(.37,.319,.244)*(.54+.56*grit+.41*dot(chips,vec3(.3,.6,.1)));
    ground=mix(ground,gravel,pathMask);
    diffuseColor.rgb=mix(ground*.62,face,bluff*outer*.83);`},false)
 // Shade the distant gulf only in gaps between the building, bank and trees.
 soil.renderOrder=-1;tide.renderOrder=30
 return {group,outlook,air,ready:air.ready,update(evening=0){stepLights.material.color.setScalar(.36+3.54*evening)},tick(seconds){elapsed.value=seconds},dispose(){air.dispose();ao.dispose();air_.dispose();outlook.waveTile.value.dispose()}}
}
