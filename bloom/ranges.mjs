import {inlet} from './inlet.mjs'
// Elevations sampled around Aoraki from LINZ terrain via Mapzen. See terrain.html.
// The viewpoint is composed, compressing depth in the high country to fit the
// garden's metres and near/far ratio. The shore and lake are designed here.
const level=-.62,cols=705,rows=117
const {sin,cos,abs,min,max,pow}=Math
const smooth=(a,b,x)=>{const u=min(1,max(0,(x-a)/(b-a)));return u*u*(3-2*u)}
const noise=`
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float n2(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float cloud(vec2 p){
  mat2 r=mat2(1.63,1.19,-1.19,1.63);
  float c=n2(p)*.53; p=r*p;
  c+=n2(p)*.27;p=r*p;
  c+=n2(p)*.135;p=r*p;
  return c+n2(p)*.065;
}
vec3 linearRGB(vec3 v){return pow(max(v,vec3(0.)),vec3(2.2));}
vec3 grade(vec3 v,float hour){
  if(hour<.5)return v;
  if(hour<1.5)return v*vec3(1.11,.89,.73)+vec3(.035,.014,.02);
  return v*vec3(.42,.57,.78);
}
`
const landFragment=`
uniform sampler2D rock,grass;
uniform float hour;
varying vec3 p,n;
varying vec2 field;
${noise}
void main(){
 vec3 N=normalize(n);
 vec3 sun=hour>.5&&hour<1.5?normalize(vec3(-1.,.41,.23)):normalize(vec3(.93,.72,.54));
 float depth=length(p-cameraPosition);
 vec2 uv=vec2(p.x+.43*p.z,p.y-.37*p.z);
 // Break up repetition with two independent projections on the slope.
 uv+=.54*sin(p.zy*.49+p.xx*.22)+.78*cos(p.xz*.22);
 // Use slope-dependent projections. Steep faces otherwise smear in
 // the direction of the depth axis, especially on the foreground ridge.
 vec3 tr=pow(abs(N),vec3(3.));
 tr/=max(.001,tr.x+tr.y+tr.z);
 vec3 q=p*.152+.077*sin(.67*p.yzx+.47*p.zxy);
 vec3 mineral=tr.x*texture2D(rock,q.zy).rgb+tr.y*texture2D(rock,q.xz).rgb+tr.z*texture2D(rock,q.xy).rgb;
 // Bands of fractured greywacke, snow in gullies and exposed bedrock.
 vec2 seam=vec2(p.x-.28*p.z-.26*p.y,p.y-.47*p.z+.27*p.x);
 seam+=.39*sin(p.yz*1.34+p.zx*.28)+.125*sin(p.xy*2.08);
 float fault=cloud(seam*vec2(1.28,.55)+mineral.gb*.82);
 vec3 grain=texture2D(rock,vec2(.53*p.x-.72*p.y,.55*p.z+.38*p.y+.14*p.x)).rgb;
 float detail=clamp(dot(mineral+grain,vec3(.86,1.25,.46))-.89,-.55,.55);
 float strata=n2(seam*vec2(1.3,5.3)+fault*2.)-.5;
 float cut=.215*(fault-.5)+.136*detail+.067*strata;
 float slope=clamp(N.y+cut,0.,1.);
 float height=field.x+570.*cut;
 float scatter=clamp(field.y,.08,1.);
 float key=clamp(1.26*dot(sun,N)-.19+cut*1.38,0.,1.)*scatter;
 vec3 colour;
 if(height>1050.){
   float alpine=smoothstep(1140.,1590.,height);
   float ice=smoothstep(1400.,2370.,height);
   float snow=smoothstep(.772,.86,slope*.46+ice*.67+cut*.53);
   float dust=smoothstep(.58,.82,slope*.48+ice*.56+.42*cut);
   vec3 stone=mix(vec3(.126,.167,.216),vec3(.443,.438,.42),key);
   stone+=.68*cut;
   vec3 glacier=mix(vec3(.422,.552,.715),vec3(1.047,1.028,1.009),smoothstep(.05,.79,key+.11*scatter));
   glacier+=.20*cut;
   vec3 greywacke=mix(stone,glacier,.28*dust+.72*snow);
   vec3 tussock=mix(vec3(.123,.166,.169),vec3(.60,.465,.281),key)+.47*cut;
   colour=mix(tussock,greywacke,alpine);
 }else{
   vec3 leaf=texture2D(grass,p.xz*.19+uv*.23).rgb;
   float crowns=cloud(uv*3.+p.xz*.57);
   float warm=clamp((height-730.)/380.+fault-.3,0.,1.);
   vec3 grove=mix(vec3(.072,.131,.112),vec3(.33,.369,.191),key*(.43+crowns));
   grove+=.34*(crowns-.52)+.21*leaf;
   vec3 grassland=mix(vec3(.214,.223,.14),vec3(.67,.55,.3),key)+.13*(fault-.5);
   colour=mix(grove,grassland,smoothstep(.53,1.,warm)*.83);
   colour=mix(vec3(.261,.278,.265)+mineral*.8,colour,smoothstep(-.613,-.44,p.y));
   colour*=.74+.26*smoothstep(-.62,.0,p.y);
 }
 float veil=1.-exp(-.00338*max(0.,depth-13.));
 veil+=.221*smoothstep(39.,144.,depth)*(1.-smoothstep(1.,21.,p.y));
 colour=mix(colour,vec3(.659,.761,.829),veil);
 gl_FragColor=vec4(linearRGB(grade(colour,hour)),1.);
 #include <colorspace_fragment>
}`
const landVertex=`
attribute vec2 terrain;
varying vec3 p,n;
varying vec2 field;
void main(){
 p=position;n=normal;field=terrain;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
// Draw a view-dependent reflection of the actual hills in a small offscreen
// scene. A breeze moves the normal field, never the shoreline or mountains.
const waterFragment=`
varying vec3 p;
varying vec4 clipPoint;
uniform float seconds,hour;
uniform sampler2D mirror;
${noise}
void main(){
 vec3 V=normalize(cameraPosition-p);
 vec2 st=clipPoint.xy/clipPoint.w*.5+.5;
 float depth=length(cameraPosition-p),t=seconds;
 vec2 q=p.xz*vec2(2.5,16.);
 float a=n2(q+vec2(t*1.23,t*2.5))-.5;
 float b=n2(q*1.79+vec2(-t*.8,t*3.))-.5;
 float c=n2(q*vec2(.18,.085)+vec2(.1,-.13)*t);
 float wind=.42+.72*c;
 float wave=wind*(a+.54*b);
 vec2 movement=vec2(a*.009,wave*.017)*(1.1-.36*smoothstep(16.,44.,depth));
 vec3 reflected=texture2D(mirror,clamp(st+movement,.001,.999)).rgb;
 float grazing=.04+.76*pow(1.-clamp(abs(V.y+wave*.12),0.,1.),5.);
 vec3 lake=mix(vec3(.017,.116,.149),vec3(.060,.209,.307),smoothstep(10.,38.,depth));
 lake*=.93+.23*c+.28*wave;
 vec3 colour=mix(linearRGB(grade(sqrt(lake),hour)),reflected,grazing);
 float spark=pow(max(0.,dot(reflect(-V,normalize(vec3(.065*a,1.,.14*wave))),normalize(vec3(.46,.18,-.85)))),188.);
 colour+=vec3(.54,.48,.37)*spark*max(0.,wave+.11);
 gl_FragColor=vec4(colour,1.);
 #include <colorspace_fragment>
}`

export async function elevation(){
 if(typeof DecompressionStream==='function'){
   try{
     const compressed=await fetch(new URL('./relief-v2.bin',import.meta.url))
     if(!compressed.ok)throw Error('Terrain '+compressed.status)
     const stream=compressed.body.pipeThrough(new DecompressionStream('gzip'))
     const planes=new Uint8Array(await new Response(stream).arrayBuffer())
     const n=cols*rows,grid=new Uint16Array(n)
     if(planes.length!==n*3)throw Error('Invalid height count')
     let h=0
     for(let i=0;i<n;i++){
       h=(h+planes[i]+(planes[n+i]<<8))&2047
       grid[i]=h|(planes[2*n+i]<<11)
     }
     return grid
   }catch{ /* Retry with the original uncompressed elevation grid. */ }
 }
 const r=await fetch(new URL('./tiritiri-v1.bin',import.meta.url))
 if(!r.ok)throw Error('Terrain '+r.status)
 const data=await r.arrayBuffer()
 if(data.byteLength!==cols*rows*2)throw Error('Elevation grid length')
 return new Uint16Array(data)
}

export function ranges(T,scene,data,wind,compact,rock,grass){
 const hour={value:0},mirrorScene=new T.Scene()
 let seed=461
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 function add(geometry,material,name,order=6){
   const o=new T.Mesh(geometry,material)
   o.name=name;o.userData.landscape=true;o.renderOrder=order
   scene.add(o)
   const other=o.clone()
   other.scale.y=-1;other.position.y=level*2
   mirrorScene.add(other)
   return o
 }
 inlet(T,add,hour,wind,rock,grass,level)
 const sky=new T.ShaderMaterial({side:T.DoubleSide,depthWrite:false,uniforms:{hour,seconds:wind},
 vertexShader:`varying vec3 dir;void main(){
  dir=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(mat3(modelMatrix)*position+cameraPosition,1.);
 }`,fragmentShader:`varying vec3 dir;uniform float hour,seconds;
 ${noise}
 void main(){
  vec3 ray=normalize(dir);
  float alt=max(0.,ray.y);
  vec3 colour=mix(vec3(.84,.872,.876),vec3(.19,.44,.655),smoothstep(.01,.76,pow(alt,.73)));
  vec2 uv=ray.xz/(alt+.043)*vec2(1.37,1.81);
  uv.x+=.003*seconds;
  float scud=cloud(uv+cloud(uv*.41)*.73);
  float wisps=cloud(uv*vec2(1.,1.85)+15.);
  float vapour=smoothstep(.51,.79,scud*.84+.24*wisps);
  colour=mix(colour,vec3(.968,.963,.937),.84*vapour);
  colour+=.13*pow(max(0.,dot(ray,normalize(vec3(.73,.46,-.58)))),7.);
  gl_FragColor=vec4(linearRGB(grade(colour,hour)),1.);
  #include <colorspace_fragment>
 }`})
 add(new T.SphereGeometry(251,32,16),sky,'High cloud',10).frustumCulled=false
 // A fixed mesh in three dimensions. The real contours are sampled more
 // densely near the opening sight line. Every valley has an independent depth.
 const terrainMat=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:landVertex,fragmentShader:landFragment,
  uniforms:{hour,rock:{value:rock},grass:{value:grass}}})
 const step=compact?2:1
 const xyz=[],field=[],index=[],fans=[]
 const stride=(cols-1)/step+1
 function pt(i,j,x,y,z,h,s){
   xyz.push(x,y,z);field.push(h,s)
   if(i&&j){
     const k=xyz.length/3-1
     index.push(k-stride-1,k-stride,k-1,k-1,k-stride,k)
   }
 }
 for(let j=0;j<rows;j+=step){
   const r=43+427*pow(j/(rows-1),1.26),d=38+.41*r
   for(let i=0;i<cols;i+=step){
     const u=2*i/(cols-1)-1,a=2.31*(.48*u+.52*u**3)
     const packed=data[j*cols+i],h=2*(packed&2047),shade=(packed>>>11)/31
     const y=level+max(.12,(h-690)/55*.704)*(.42+.65*smooth(65,240,r))*smooth(43,91,r)
     pt(i,j,d*sin(a),y-(j?0:1),3.5-d*cos(a),h,shade)
   }
 }
 function surface(name){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
   g.setAttribute('terrain',new T.Float32BufferAttribute(field,2))
   g.setIndex(index.slice());g.computeVertexNormals()
   // Keep shared normals at the joins. Order the triangles by azimuth so
   // both mirrors and the camera can skip entire columns behind the eye.
   const count=stride-1,perColumn=index.length/count,angles=[]
   for(let col=0;col<=count;col++){
     angles.push(Math.atan2(xyz[col*3],3.5-xyz[col*3+2]))
     for(let k=0;col<count&&k<perColumn;k+=6){
       const start=k*count+6*col
       for(let u=0;u<6;u++)g.index.array[col*perColumn+k+u]=index[start+u]
     }
   }
   fans.push({g,angles,perColumn})
   add(g,terrainMat,name)
   xyz.length=field.length=index.length=0
 }
 surface('Aoraki • sampled high country')
 // Two unequal headlands overlap the opening to the valley. Crown positions
 // use the very same ground function as the foreshore below them.
 function bank(a,t){
   const shoulder=.52+.34*sin(a*4.1+1.75)+.16*cos(a*7.6-2.8)
   const arms=smooth(.18,1.1,abs(a))
   const edge=50-17*arms-5*cos(a*6)+2*sin(a*15)+.43*sin(a*66)
   const d=edge+t*(27+6*shoulder)
   const summit=(2.2+7.6*arms)*(1.12-.76*shoulder)+1.62*sin(a*8.4+1.56)+.29*cos(a*18)
   const ridge=max(.75,summit)+.16*sin(a*43+t*6.1)+.11*sin(a*103-t*9.2)+.095*cos(a*165+t*29)
   const y=level+ridge*pow(max(0,sin(t*3.14)),.79)-.38*(1.-smooth(0,.097,t))-.48*smooth(.7,1,t)
   return [sin(a)*d,y,3.5-cos(a)*d]
 }
 for(let j=0;j<=24;j++){
   for(let i=0;i<stride;i++){
     const a=4.62*(i/(stride-1)-.5),t=j/24
     pt(i,j,...bank(a,t),665+113*sin(a*9+t*6),.83)
   }
 }
 surface('Beech headlands')
 // Clusters of wind-swept beech follow the coves. Each tier carries the
 // illumination of the upper crown down to the shaded edge of its skirt.
 // Keep clusters contiguous by bearing so the mirrors omit off-camera trees.
 const positions=[],shade=[],triangles=[],bearings=[],offsets=[]
 function crown(x,y,z,r,aspect,hue,phase){
   const start=positions.length/3
   const lean=r*.31*sin(phase*3.31)
   for(let tier=0;tier<2;tier++)for(let j=0;j<6;j++){
     const theta=phase+j*Math.PI/3+tier*.29,u=cos(theta),v=sin(theta)
     const spread=r*(.78+.45*random())*(tier?.704:1)
     const height=tier?.69+.4*random():-.29+.33*random()
     positions.push(x+spread*u+tier*lean*.54,y+aspect*r*height,z+spread*v)
     shade.push(hue,(tier?.53:.18)+.27*u+.14*v+.13*random())
     const a=start+j,b=start+(j+1)%6
     if(tier)triangles.push(a,a+6,b,b,a+6,b+6,a+6,start+12,b+6)
     else triangles.push(a,b,start+13)
   }
   positions.push(x+lean,y+r*aspect*1.108,z+.09*r,x,y-r*.87,z)
   shade.push(hue,.97,hue,.03)
 }
 // A closer wooded point projects into the lake below the eastern ridge.
 // Build it in world coordinates, with a separate crest and irregular
 // waterline. Step around the inlet and the second cove opens behind it.
 function headland(u,v){
   const x=2.4+u*30+.32*sin(v*8+3*u)+.14*sin(v*38+u)
   const crest=1.07+3.98*u+.49*sin(u*12)+.21*sin(34*u)+.12*sin(122*u+v*12)
   const edge=-22.1+u*4.5-1.9*sin(u*6.41)-1.47*cos(14.8*u)+.48*sin(31*u)+.29*sin(106*u)
   const z=edge-v*(6.6+12.47*u)
   const dome=pow(max(0,sin(v*3.14159)),.83)*smooth(-.01,.27,u)
   const y=level-.23+(crest+.4*sin(6*v+u*45)+.13*sin(73*v+u*117))*dome
   return [x,y,z]
 }
 const promontory=[],attributes=[],indices=[]
 const n=compact?97:152,m=compact?19:26
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   const u=i/n,v=j/m,k=promontory.length/3
   promontory.push(...headland(u,v))
   attributes.push(697+87*sin(27*u+v*17),.53+.29*sin(u*34+v*11))
   if(i&&j)indices.push(k-n-2,k-n-1,k-1,k-1,k-n-1,k)
 }
 const shoulder=new T.BufferGeometry()
 shoulder.setAttribute('position',new T.Float32BufferAttribute(promontory,3))
 shoulder.setAttribute('terrain',new T.Float32BufferAttribute(attributes,2))
 shoulder.setIndex(indices)
 shoulder.computeVertexNormals()
 add(shoulder,terrainMat,'Eastern point',4)
 // Wind and shade break up the silhouette. Place the denser groups
 // in the sheltered hollows and feather out the windward edge.
 const near=compact?875:1480
 for(let i=0;i<near;i++){
   const u=random()**1.58,v=.067+.84*random()**1.6
   const [x,y,z]=headland(u,v)
   if(y<level+.057)continue
   const shade=.64+.13*sin(x*1.2+z)+.16*random()
   const R=(.127+.268*random()**2.3)*(.79+.34*shade)
   const aspect=.74+random()**2*.76
   crown(x,y,z,R,aspect,shade,i*.845)
   if(R>.226){
     const a=2.4*i
     crown(x+.81*R*sin(a),y+.09*R,z+.69*R*cos(a),.63*R,aspect*.96,shade*.9,a)
     for(let j=0;j<3;j++){
       const angle=a+2.13*j
       crown(x+.55*R*sin(angle),y+aspect*R*(.79+.11*sin(angle)),z+.5*R*cos(angle),R*(.22+.22*random()),1.1,shade+.078,angle)
     }
   }
 }
 function woodland(){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   g.setAttribute('shade',new T.Float32BufferAttribute(shade,2))
   g.setIndex(triangles)
   positions.length=shade.length=triangles.length=0
   return g
 }
 const thicket=woodland()
 const groups=compact?1450:2510
 for(let i=0;i<groups;i++){
   const angle=4.62*((i+random())/groups-.5)
   const t=.03+.56*random()**1.41
   const [x,y,z]=bank(angle,t)
   if(y<level+.095)continue
   const cover=.65+.21*sin(8*angle+17*t)+.14*sin(38*angle+3*t)
   const height=.64+random()**2.6*.92+.19*cover
   const r=(.25+.44*random()**1.7)*(.67+.54*cover)
   const hue=.24*random()+.4+.33*cover
   bearings.push(angle)
   offsets.push(triangles.length)
   crown(x,y,z,r,height,hue,i*.21)
   if(r>.41){
     const turn=i*2.39996
     crown(x+r*.66*sin(turn),y-r*.095,z+r*.66*cos(turn),r*.78,height*.92,hue+.06,i)
   }
 }
 offsets.push(triangles.length)
 const leaves=woodland()
 const forest=add(leaves,new T.ShaderMaterial({side:T.DoubleSide,uniforms:{hour},
  vertexShader:`attribute vec2 shade;varying vec2 l;varying vec3 p;void main(){
   l=shade;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,fragmentShader:`varying vec2 l;varying vec3 p;uniform float hour;
  ${noise}
  void main(){
   vec2 sampleAt=vec2(p.x+.66*p.z,p.y-.34*p.z);
   float clump=n2(sampleAt*7.2);
   float grain=n2(sampleAt*31.5);
   float groups=n2(vec2(.71*p.x-.48*p.z,.56*p.y+.4*p.z));
   float light=clamp((l.y-.17)*.82+clump*.83+grain*.58-.562+.31*(groups-.5),0.,1.);
   light*=.64+.36*smoothstep(-.61,-.17,p.y);
   vec3 tip=mix(vec3(.303,.379,.221),vec3(.521,.486,.28),smoothstep(.64,.98,l.x));
   vec3 c=mix(vec3(.091,.143,.115),tip,light*(.16+.91*l.x));
   c=mix(c,vec3(.555,.653,.714),smoothstep(9.,83.,distance(p,cameraPosition))*.44);
   gl_FragColor=vec4(linearRGB(grade(c,hour)),1.);
   #include <colorspace_fragment>
  }`}), 'Beech woodland',5)
 add(thicket,forest.material,'Eastern beech woodland',5)
 const target=new T.WebGLRenderTarget(compact?320:512,compact?198:308)
 const plane=new T.PlaneGeometry(164,164).rotateX(-Math.PI/2)
 const lake=new T.Mesh(plane,new T.ShaderMaterial({uniforms:{mirror:{value:target.texture},seconds:wind,hour},
   vertexShader:`varying vec3 p;varying vec4 clipPoint;void main(){
    p=(modelMatrix*vec4(position,1.)).xyz;
    clipPoint=projectionMatrix*viewMatrix*vec4(p,1.);gl_Position=clipPoint;
   }`,fragmentShader:waterFragment}))
 lake.position.y=level;lake.renderOrder=8;lake.layers.set(1)
 lake.name='Alpine lake';lake.userData.landscape=true;lake.userData.noReflect=true
 scene.add(lake)
 const view=new T.Matrix4(),proj=new T.Matrix4()
 let old=-1
 // Queue program links while the CPU grows the trees and understorey.
 hour.prepare=(renderer,camera)=>{
   const previous=renderer.getRenderTarget()
   try{
     renderer.setRenderTarget(target)
     renderer.compile(mirrorScene,camera)
     renderer.getContext().flush()
   }finally{renderer.setRenderTarget(previous)}
 }
 hour.update=(renderer,camera)=>{
   if(hour.value===old&&view.equals(camera.matrixWorld)&&proj.equals(camera.projectionMatrix))return
   // The rig has no roll. Project its two widest corner rays to the
   // horizontal plane. Allow for the eye offset from the fan's origin
   // using a conservative inner radius (24 m) plus a border column.
   const m=camera.matrixWorld.elements,lens=camera.projectionMatrix.elements
   const yaw=Math.atan2(-m[8],m[10]),eye=Math.hypot(camera.position.x,camera.position.z-3.5)
   const front=Math.hypot(m[8],m[10])-abs(m[9])/lens[5]
   const half=front>0?Math.atan2(1/lens[0],front)+Math.asin(min(1,eye/24)):Math.PI
   for(const {g,angles,perColumn} of fans){
     let left=0,right=angles.length-1
     if(abs(yaw)+half<Math.PI){
       while(left+2<right&&angles[left+2]<yaw-half)left++
       while(right-2>left&&angles[right-2]>yaw+half)right--
     }
     g.setDrawRange(left*perColumn,(right-left)*perColumn)
   }
   let start=0,end=bearings.length
   if(abs(yaw)+half<Math.PI){
     while(start<end&&bearings[start]<yaw-half-.075)start++
     while(end>start&&bearings[end-1]>yaw+half+.075)end--
   }
   leaves.setDrawRange(offsets[start],offsets[end]-offsets[start])
   // Water is below the horizon in this roll-free camera. Leave a
   // generous UV margin for wind displacement and bilinear filtering.
   const horizon=m[5]>.01?.5+.5*lens[5]*m[9]/m[5]:1
   target.scissorTest=true
   target.scissor.set(0,0,target.width,Math.max(1,min(target.height,Math.ceil((horizon+.04)*target.height)+2)))
   const previous=renderer.getRenderTarget()
   try{
     renderer.setRenderTarget(target)
     renderer.render(mirrorScene,camera)
   }finally{renderer.setRenderTarget(previous)}
   old=hour.value;view.copy(camera.matrixWorld);proj.copy(camera.projectionMatrix)
 }
 hour.reset=()=>{old=-1}
 hour.dispose=()=>target.dispose()
 return hour
}
