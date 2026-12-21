// Geometry is shared by a species and growth habit. Keep the lighting in
// linear space until the last step, including when drawing into the pond.
import {rng,tau} from './meadow.mjs?v=bed1'
import {foliage} from './fronds.mjs?v=fern1'
import {blossom} from './petals.mjs?v=fern1'
const {sin,cos,min,max,abs}=Math
const heights={daisy:.87,hebe:1,poppy:.91,flax:.94,lupin:.89,fern:.84,grass:.98,chatham:.75}
const botanicalVertex=`
attribute vec3 detail;
uniform float seconds;
varying vec3 tone,shape,axis,eye;
void main(){
  mat3 frame=mat3(instanceMatrix);
  vec3 root=instanceMatrix[3].xyz;
  vec3 plant=frame*position;
  // Squared stem displacement pins the crown to the soil. Individual
  // laminae respond to much smaller eddies, in phase with the stem.
  float gust=seconds*1.65-dot(root.xz,vec2(2.23,1.37));
  float flutter=sin(3.37*gust+dot(plant,vec3(4.,8.,5.)));
  float bend=plant.y*position.y;
  vec3 p=root+plant;
  p.x+=bend*(.033*sin(gust)+.013*sin(1.84*gust+3.25*root.z)+.005*flutter);
  p.z+=bend*.013*cos(gust*1.13);
  p.y+=bend*.006*flutter;
  // Inverse transpose for an orthogonal rotation with nonuniform scale.
  axis=frame*(normal/vec3(dot(frame[0],frame[0]),dot(frame[1],frame[1]),dot(frame[2],frame[2])));
  eye=cameraPosition-p;
  shape=detail;
  tone=color*instanceColor*(.43+.65*smoothstep(0.,.71,position.y));
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const botanicalFragment=`
uniform vec3 sun;
varying vec3 tone,shape,axis,eye;
void main(){
  float transmission=1.;
  /* receive canopy */
  float dist=length(eye);
  if(dist<.19&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>smoothstep(.07,.19,dist))discard;

  vec3 v=normalize(eye);
  vec3 n=normalize(axis);
  if(dot(n,v)<0.)n=-n;

  float petal=step(2.5,shape.z);
  float blade=1.-step(1.5,shape.z);
  float u=abs(shape.x), t=shape.y;
  float line=max(fwidth(u),.001);
  // The midrib, secondary veins and fine grooves share the local frame
  // of the blade. Fade individual striae below their projected pixel size.
  float vein=1.-smoothstep(.015,.061+line,u);
  float tissue=1.-smoothstep(.13,.63,line);
  float phase=(t-.121*u-.04*u*u)*88.+.7*sin(14.*shape.x+8.*t);
  float branch=pow(max(0.,cos(phase)),10.)*(1.-u*.57);
  float fibre=sin(93.*shape.x+3.*sin(t*9.))*sin(t*74.+shape.x*58.);
  float striae=sin(36.*u+3.*t);
  float leaf=.29*vein-.11*u+.12*branch+.075*fibre-.07*cos(phase);
  float relief=blade*leaf+petal*(.099*striae-.057*vein);
  n=normalize(n+tissue*(blade*(.095*sin(phase)+.045*fibre)+.073*petal*striae)*vec3(.53,.39,.58));
  float nl=dot(n,sun);
  vec3 base=tone*(1.+tissue*relief);
  // Avoid a uniform, bleached plane where an entire inflorescence
  // faces the sun. The ray bases sit under the central florets.
  base*=1.-petal*(.115+.24*(1.-t)*(1.-t));
  float up=.5+.5*n.y;
  vec3 ambient=mix(vec3(.19,.235,.20),vec3(.50,.60,.72),up);
  vec3 key=vec3(1.62,1.4,1.04)*transmission;
  float back=max(0.,-nl);
  float glow=pow(max(0.,dot(-v,sun)),4.);
  vec3 through=mix(vec3(1.12,1.01,.68),vec3(1.),petal)*back*(.48+1.03*glow);
  float wax=mix(.122,.021,petal);
  float shine=pow(max(0.,dot(n,normalize(sun+v))),29.)*wax;
  float edge=pow(1.-max(0.,dot(v,n)),4.);
  vec3 lit=base*(ambient+key*(max(0.,nl)+through))+
     key*(shine+.022*edge)*smoothstep(-.1,.22,nl)+.009*edge*up;
  // Soft shoulder retains very fine relief in sunlit white ray florets.
  vec3 excess=max(lit-.59,vec3(0.));
  lit=min(lit,vec3(.59))+excess/(1.+excess*2.05);
  lit=mix(lit,vec3(.47,.54,.60),smoothstep(3.,12.,dist)*.077);
  gl_FragColor=vec4(lit,1.);
  #include <colorspace_fragment>
}`
const vertex=`
attribute vec3 tint;
attribute float flex;
uniform float seconds;
varying vec3 tone;
void main(){
  vec3 p=position;
  float breeze=seconds*1.53-p.x*2.23-p.z*1.37;
  p.x+=flex*(sin(breeze)+.37*sin(1.84*breeze+3.25*p.z));
  p.z+=flex*.38*sin(breeze*1.13);
  tone=tint;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const fragment=`
varying vec3 tone;
void main(){
  gl_FragColor=vec4(tone,1.);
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
   get count(){return faces.length},
   build(T){
     const geo=new T.BufferGeometry()
     for(const [name,data,n] of [['position',xyz,3],['uv',uv,2],['tint',rgb,3],['flex',flex,1]])
       geo.setAttribute(name,new T.Float32BufferAttribute(data,n))
     geo.setIndex(faces)
     return geo
   }
 }
}
export function plantBeds(T,scene,model,compact=false){
 const blades=batch(),meshes=[],groups=new Map(),batches=[]
 const {height}=model
 const seconds={value:0}
 function plant(kind,x,y,z,h,seed){
   const herb=kind==='fern'||kind==='grass'
   const form=seed%(herb?4:3)
   const key=kind+form
   if(!groups.has(key))groups.set(key,{kind,form,herb,items:[]})
   groups.get(key).items.push({x,y,z,h,seed})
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
     const width=(head?.002:.0026+.0061*r())*(.64+h)
     const c=light*(.65+.64*r())
     const dry=head||r()<.14
     const red=(dry?.32:.054+.065*bronze)*c,green=(dry?.25:.117+.05*bronze)*c,blue=(dry?.106:.028)*c
     const lean=(r()-.5)*.83,wx=cos(a+lean+1.57),wz=sin(a+lean+1.57)
     const segments=head?6:compact?3:4
     for(let j=0;j<=segments;j++){
       const t=j/segments,seed=head&&j===5
       const X=ox+nx*run*(head?.5:1)*t**1.4,Z=oz+nz*run*(head?.5:1)*t**1.4
       const Y=y+rise*(t-droop*t*t)
       const w=seed?.003:width*(1-t*.98)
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
   if(!Object.hasOwn(heights,p.kind))continue
   const h=p.h*(p.painted?1:heights[p.kind])
   plant(p.kind,p.x,p.y,p.z,h,p.seed)
   if(p.afloat){pad(p,h);continue}
   const r=rng(p.seed)
   if(r()<.69)tussock(p.x+.042,p.z+.033,h*(.24+.26*r()),r,false)
   if(!p.painted)for(let j=0;j<3;j++){
     const a=r()*tau,reach=h*(.16+.54*r())
     const x=p.x+reach*cos(a),z=p.z+reach*sin(a),y=height(x,z)
     if(y<.012)continue
     const size=h*(.19+.39*r())
     if(j===1&&r()<.24)plant('grass',x,y-.009,z,size,Math.floor(r()*100000))
     else tussock(x,z,size,r,j===2)
   }
 }
 // No artificial plants on an empty canvas. Naturalise only the common
 // water margin. Leave sight lines and the path open in the foreground.
 if(model.spring||model.planted.some(p=>!p.painted)){
   const r=rng(89103)
   for(let j=0;j<1250;j++){
     const x=r()*6-3,z=r()*4.45-2.18,y=height(x,z)
     if(y<-.026||y>.082||sin(4*x-3*z)+cos(5*z)<-.51)continue
     const h=(.078+.32*r())*(z>1.2?.58:1)
     tussock(x,z,h,r,true)
   }
   const near=rng(4267)
   for(let j=0;j<345;j++){
     const x=near()*8-4,z=near()*6.1-3.3,y=height(x,z)
     if(y<.054||abs(x)<1.24&&z>1.9)continue
     const h=.105+.29*near()**2
     if(sin(2.7*x+.78*z)+cos(3.2*z-x)<-.33||z< -2.36&&abs(x)<1)continue
     if(j%8===0&&model.spring)plant(['daisy','grass','fern','chatham'][j%17%4],x,y-.016,z,h*1.47,Math.floor(1e5*near()))
     else tussock(x,z,h,near,false)
   }
   // A coarse layer of real grass links the bed to the tree line.
   const far=rng(4758)
   for(let j=0;j<304;j++){
     const x=far()*16-8,z=far()*7.5-5.5
     if(abs(x)<3.06&&z>-2.52||abs(x)<1.14&&z>-4.1)continue
     const y=height(x,z)
     if(y<.035)continue
     const h=(.31+.64*far()+.17*sin(x*1.9+z*2))*(.56+.48*min(1,abs(x)*.32))
     if(j%5===0)plant(j%15===0?'flax':'grass',x,y-.025,z,h,Math.floor(1e5*far()))
     else tussock(x,z,h,far,true)
   }
 }
 if(groups.size){
   const material=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,
     vertexShader:botanicalVertex,fragmentShader:botanicalFragment,
     uniforms:{seconds,botanical:{value:true},sun:{value:new T.Vector3(model.hour===1?-9:7,model.hour===1?4.8:8,-5).normalize()}}
   })
   const matrix=new T.Matrix4(),stretch=new T.Vector3(),tint=new T.Color()
   for(const {kind,form,herb,items} of groups.values()){
     const geometry=(herb?foliage:blossom)(T,kind,form,compact)
     const mesh=new T.InstancedMesh(geometry,material,items.length)
     mesh.name=kind+' · '+(form+1)
     for(let i=0;i<items.length;i++){
       const {x,y,z,h,seed}=items[i]
       const width=h*(herb?.98:1.06)
       matrix.makeRotationY(seed*2.399963)
       matrix.scale(stretch.set(width*(1+.19*sin(seed)),h,width*(1+.21*sin(7*seed))))
       mesh.setMatrixAt(i,matrix.setPosition(x,y,z))
       const warmth=.15*sin(seed*1.19),tone=.94+.11*cos(seed*3.79)
       mesh.setColorAt(i,tint.setRGB(tone+warmth,tone,tone-.8*warmth))
     }
     // The initial sun pass includes every plant, even behind the eye.
     // Keep its full source buffers. Later views compact the visible set
     // into the existing allocation without generating smaller plant forms.
     const spheres=items.map((_,i)=>{
       mesh.getMatrixAt(i,matrix)
       return geometry.boundingSphere.clone().applyMatrix4(matrix)
     })
     mesh.computeBoundingSphere()
     batches.push({mesh,spheres,matrices:mesh.instanceMatrix.array.slice(),colours:mesh.instanceColor.array.slice()})
     meshes.push(mesh);scene.add(mesh)
   }
 }
 if(blades.count){
   const mesh=new T.Mesh(blades.build(T),new T.ShaderMaterial({
     vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,uniforms:{seconds,plants:{value:true}}
   }))
   mesh.userData.noReflect=true
   meshes.push(mesh);scene.add(mesh)
 }
 const planes=new T.Frustum(),projection=new T.Matrix4(),cast=new T.Sphere()
 function frame(camera){
   const clip=projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   planes.setFromProjectionMatrix(clip)
   for(const {mesh,spheres,matrices,colours} of batches){
     let n=0
     for(let i=0;i<spheres.length;i++){
       const s=spheres[i]
       if(!planes.intersectsSphere(s)){
         // A flower outside the frame can still be visible on the pond.
         cast.copy(s)
         cast.center.y=-s.center.y
         if(!planes.intersectsSphere(cast))continue
       }
       mesh.instanceMatrix.array.set(matrices.subarray(i*16,i*16+16),n*16)
       mesh.instanceColor.array.set(colours.subarray(i*3,i*3+3),n*3)
       n++
     }
     mesh.visible=n!==0
     mesh.count=n
     mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
   }
 }
 return {frame,update(t){seconds.value=t},dispose(){
   const materials=new Set()
   for(const mesh of meshes){
     scene.remove(mesh)
     mesh.dispose?.()
     mesh.geometry.dispose()
     materials.add(mesh.material)
   }
   materials.forEach(m=>m.dispose())
 }}
}
