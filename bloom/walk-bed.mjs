// Coordinates and stem anchors match the painter. Each specimen stays planted
// in world space as the viewer walks around it.
import {rng,tau} from './meadow.mjs'
const {sin,cos,min,max,abs}=Math
const regions=[
 [4,0,365,330,.507],[387,2,378,328,.46],[777,0,364,331,.475],[1145,0,391,333,.465],
 [0,334,363,335,.54],[368,335,397,333,.51],[769,335,381,335,.46],[1158,335,378,335,.446],
 [0,674,360,350,.48],[367,677,372,347,.51],[741,708,402,302,.5],[1148,702,388,316,.5]
]
const species={daisy:0,hebe:1,poppy:2,flax:3,lupin:4,fern:5,grass:6,chatham:7}
const ratios=[.75,.7,.76,.72,.59,1.13,1.04,.95,.91,.97,1.36,1.18]
const sizes=[.89,.87,1,.97,1,.89,.9,.88,.93,.88,1,1]

const vertex=`
attribute vec3 tint;
attribute float flex;
uniform float seconds;
varying vec3 tone;
varying vec2 coord;
varying float distanceToEye;
void main(){
  vec3 p=position;
  float breeze=seconds*1.53-p.x*2.23-p.z*1.37;
  float gust=sin(breeze)+.37*sin(1.84*breeze+3.25*p.z);
  p.x+=flex*gust;
  p.z+=flex*.38*sin(breeze*1.13);
  tone=tint;
  coord=uv;
  distanceToEye=length(cameraPosition-p);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const fragment=`
uniform sampler2D plants;
varying vec3 tone;
varying vec2 coord;
varying float distanceToEye;
void main(){
  vec3 light=tone;
  #ifdef FLOWERS
    vec4 leaf=texture2D(plants,coord);
    float threshold=mix(.43,.21,smoothstep(2.,9.,distanceToEye));
    if (leaf.a<threshold) discard;
    float lum=dot(leaf.rgb,vec3(.2126,.7152,.0722));
    light*=mix(vec3(lum),leaf.rgb,.86);
  #endif
  if(distanceToEye<.56){
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    if(grain>smoothstep(.24,.56,distanceToEye))discard;
  }
  gl_FragColor=vec4(light,1.);
  #include <colorspace_fragment>
}`
function batch(){
 const xyz=[],uv=[],rgb=[],flex=[],faces=[]
 return {
   point(x,y,z,u,v,r,g,b,f){
     xyz.push(x,y,z); uv.push(u,v); rgb.push(r,g,b); flex.push(f)
     return flex.length-1
   },
   face(...idx){faces.push(...idx)},
   build(T){
     const geo=new T.BufferGeometry()
     for(const [name,data,n] of [['position',xyz,3],['uv',uv,2],['tint',rgb,3],['flex',flex,1]])
       geo.setAttribute(name,new T.Float32BufferAttribute(data,n))
     geo.setIndex(faces)
     return geo
   }
 }
}
export function plantBeds(T,scene,model,flora,compact=false){
 const flowers=batch(),blades=batch(),shadows=batch(),meshes=[]
 const {height}=model
 const seconds={value:0}
 function contact(x,z,radius){
   const anchor=shadows.point(x,height(x,z)+.008,z,0,0,0,0,0,0)
   for(let i=0;i<8;i++){
     const a=tau*i/8,u=cos(a),v=sin(a)
     const X=x+radius*u,Z=z+radius*.79*v
     shadows.point(X,height(X,Z)+.007,Z,u,v,0,0,0,0)
     shadows.face(anchor,anchor+1+i,anchor+1+(i+1)%8)
   }
 }
 // Bent panels with offset roots soften the profile at oblique angles.
 function stand(x,y,z,h,tile,seed,low=false){
   const [sx,sy,w,k,axis]=regions[tile]
   const width=h*ratios[tile]*(.9+.21*sin(seed*.83))
   const yaw=sin(seed*2.61)*.43+Math.atan2(x,4.6-z), dx=cos(yaw),dz=sin(yaw)
   const lean=sin(seed*17.11)*(tile===3?.23:.14)
   const bend=cos(seed*9.45)*.36
   const reflect=seed%2?-1:1
   const sun=.79+.11*sin(x*3+z*2)+.093*cos(3.5*z-2*x)+.078*sin(seed)
   const rows=low?1:3,cols=low?2:4
   for(let j=0;j<=rows;j++){
     const v=j/rows
     for(let i=0;i<=cols;i++){
       const u=i/cols
       const lateral=(u-axis)*width*reflect+h*lean*v
       const depth=h*(bend*(u-axis)**2-.07*v+.055*sin(seed+u*6.28)*v)
       const b=sun*(.29+.98*v**.85)*(.94+.06*sin(7*u+seed))
       const X=x+dx*lateral-dz*depth,Z=z+dz*lateral+dx*depth
       const Y=j||y<=0?y+h*(v-.032):min(y-.018,height(X,Z)-.022)
       const id=flowers.point(X,Y,Z,
         (sx+3+u*(w-6))/1536,1-(sy+3+(1-v)*(k-6))/1024,
         b*(.75+.15*sin(seed*.59)),b*(.97+.16*cos(seed)),b*(1.03+.28*sin(seed*.38)),h*v*v*(tile===6?.065:.031))
       if(i&&j)flowers.face(id-cols-2,id-1,id,id-cols-2,id,id-cols-1)
     }
   }
 }
 // Arching sedge blades and scattered pale inflorescences. The curved
 // centre line and tapered cross-section are independent for each blade.
 function tussock(x,z,h,r,dense){
   const y=height(x,z)-.008
   if(y<-.034)return
   const n=(dense?19:9)*(compact?.65:1)
   const bronze=r(),light=.64+.4*r()
   for(let i=0;i<n;i++){
     const a=i*2.4+r(),nx=cos(a),nz=sin(a),run=h*(.1+.6*r())
     const ox=x+nx*run*.22,oz=z+nz*run*.22
     const head=dense&&r()<.13
     const rise=h*(head?1.11+.22*r():.47+.68*r())
     const droop=head?.12:.15+run/h*.74
     const width=(head?.003:.004+.009*r())*(.64+h)
     const c=light*(.65+.64*r())
     const dry=head||r()<.14
     const red=(dry?.32:.054+.065*bronze)*c,green=(dry?.25:.117+.05*bronze)*c,blue=(dry?.106:.028)*c
     const lean=(r()-.5)*.83,wx=cos(a+lean+1.57),wz=sin(a+lean+1.57)
     const segments=head?6:compact?3:4
     for(let j=0;j<=segments;j++){
       const t=j/segments,seed=head&&j===5
       const X=ox+nx*run*(head?.5:1)*t**1.4,Z=oz+nz*run*(head?.5:1)*t**1.4
       const Y=y+rise*(t-droop*t*t)
       const w=seed?.0038:width*(1-t*.98)
       const brightness=(.24+t*.95)*(seed?1.57:1)
       for(const side of [-1,1]){
         const id=blades.point(X+side*wx*w,Y,Z+side*wz*w,0,0,
           red*brightness,green*brightness,blue*brightness,h*t*t*.067)
         if(j&&side===1)blades.face(id-3,id-2,id,id-3,id,id-1)
       }
     }
   }
 }
 function pad(p,h){
   const r=min(.19,h*.35)
   const anchor=blades.point(p.x,.012,p.z,0,0,.034,.071,.019,0)
   for(let j=0;j<=14;j++){
     const a=p.seed+j*.417,radius=r*(1+.06*sin(j*2))
     const id=blades.point(p.x+radius*cos(a),.014+.005*sin(3*a),p.z+radius*sin(a),0,0,.09,.147,.042,0)
     if(j)blades.face(anchor,id-1,id)
   }
 }
 for(const p of model.planted){
   const tile=p.kind==='daisy'?[8,9,0,8,9][p.seed%5]:species[p.kind]
   if(tile==null)continue
   const h=p.h*sizes[tile]*(p.painted?1:[.59,.75,.81,.84,.8,1,.84,.66,.77,1.12][tile])
   stand(p.x,p.y,p.z,h,tile,p.seed)
   if(p.afloat)pad(p,h)
   else{
     contact(p.x,p.z,h*.49)
     const r=rng(p.seed)
     if(r()<.52)tussock(p.x+.042,p.z+.033,h*(.26+.32*r()),r,false)
     // An irregular understory joins mature colonies without adding
     // extra flowers around a brush stroke or drifting onto the pond.
     if(!p.painted)for(let j=0;j<3;j++){
       const a=r()*tau, reach=h*(.19+.62*r())
       const x=p.x+reach*cos(a),z=p.z+reach*sin(a),y=height(x,z)
       if(y<.02)continue
       const size=h*(.25+.38*r())
       if(r()<.61)stand(x,y-.014,z,size,[5,6,10,9][Math.floor(r()*4)],Math.floor(r()*100000),true)
       else tussock(x,z,size,r,false)
       contact(x,z,size*.53)
     }
   }
 }
 if(model.spring){
   const r=rng(89103)
   for(let j=0;j<850;j++){
     const x=r()*6-3,z=r()*4.45-2.18,y=height(x,z)
     if(y<-.022||y>.078||sin(4*x-3*z)+cos(5*z)<-.52)continue
     const h=(.083+.28*r())*(z>1.2?.6:1)
     tussock(x,z,h,r,true)
     if(y>.01)contact(x,z,h*.46)
   }
   // Let woodland grass give way to seed heads and low flowers by the path.
   const near=rng(4267)
   for(let j=0;j<195;j++){
     const x=near()*8-4,z=near()*6.1-3.3,y=height(x,z)
     if(y<.054||Math.abs(x)<1.24&&z>1.9)continue
     const h=.118+.28*near()**2
     const patch=sin(2.7*x+.78*z)+cos(3.2*z-x)
     if(patch<-.33||z< -2.36&&abs(x)<1)continue
     if(j%4===0)stand(x,y-.025,z,h*1.4,[9,10,5,7][j%17%4],Math.floor(1e5*near()))
     else tussock(x,z,h,near,false)
     contact(x,z,h*.48)
   }
   // Lower windbreak behind the water. Vary the scale coherently instead
   // of repeating independent plants at the same height.
   for(let j=0;j<72;j++){
     const x=near()*7-3.5,z=-2.06-near()*1.54,h=.16+.23*near()+.068*sin(x*4+z)
     const y=height(x,z)
     if(y>.035)stand(x,y-.032,z,h,[5,9,6,9,1,5,8,7][j%8],Math.floor(1e5*near()),true)
   }
   const far=rng(4758)
   for(let j=0;j<(compact?88:143);j++){
     const x=far()*18-9,z=far()*10-7
     if((abs(x)<3.06&&z>-3.65)||abs(x)<1.14&&z>-5.1)continue
     const reach=(.29+.61*far()+.22*sin(x*1.9+z*2))*(.62+.48*min(1,abs(x)*.32))
     const tile=[5,6,3,10,6,1,9,11,7,5][Math.floor(far()*10)]
     for(let i=0;i<4;i++){
       const X=x+(far()-.5)*1.33,Z=z+(far()-.5)*.97
       const y=height(X,Z)
       if(y<.035||abs(X)<2.98&&Z>1.5)continue
       const h=reach*(.53+.84*far())*(tile>=10?.50:tile===7?.7:1.)
       stand(X,y-.024,Z,h,i?tile:9,Math.floor(far()*100000),true)
       contact(X,Z,h*.49)
       if(i===0&&Z>-4)tussock(X,Z,h*.79,far,true)
     }
   }
 }
 function add(data,material){
   const mesh=new T.Mesh(data.build(T),material)
   meshes.push(mesh);scene.add(mesh)
 }
 for(const data of [flowers,blades])add(data,new T.ShaderMaterial({
   vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,
   uniforms:{seconds,plants:{value:flora}},defines:data===flowers?{FLOWERS:1}:{}
 }))
 add(shadows,new T.ShaderMaterial({
   vertexShader:`varying vec2 point; void main(){
     point=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
   fragmentShader:`varying vec2 point; void main(){
     gl_FragColor=vec4(.012,.022,.012,.56*pow(max(0.,1.-length(point)),1.65));
     #include <colorspace_fragment>
   }`,
   transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
 }))
 return {update(t){seconds.value=t},dispose(){
   for(const mesh of meshes){scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose()}
 }}
}
