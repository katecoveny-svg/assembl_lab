import {rng} from './meadow.mjs'
const {sin,cos,abs,max,min}=Math

// Extend the distant ridgeline beyond the frame. The ground, reflected bank,
// visitors and all planted beds are independent of this distant environment.
export function clearing(T,scene,image) {
 const coord=[],uv=[],idx=[]
 for(let i=0;i<=144;i++){
   const a=(i/144-.5)*5.44
   for(const v of [-.65,1.97]){
     coord.push(32*sin(a),1.39+32*((v-.5)*1.12-.143),4.58-32*cos(a))
     uv.push(.575+a/(1.94+.98*Math.max(0,abs(a)-.48)),v)
   }
   if(i){const k=2*i;idx.push(k-2,k,k-1,k,k+1,k-1)}
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(coord,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx)
 image.wrapS=image.wrapT=T.MirroredRepeatWrapping
 const sky=new T.Mesh(g,new T.MeshBasicMaterial({map:image,side:T.DoubleSide}))
 // Opaque stems, gravel and soil can depth-reject the background.
 sky.renderOrder=9
 sky.name='Southern Alps'
 scene.add(sky)
}

// Both surfaces share one GPU program and the existing sRGB clearing.
// The slate sample is the sunlit outcrop at the bottom right of that image.
function bankMaterial(T,image,rock,hour){
 return new T.ShaderMaterial({
   uniforms:{forest:{value:image},slate:{value:rock},
     keyDirection:{value:new T.Vector3(hour===1?-9:7,hour===1?4.8:8,-5).normalize()}},
   vertexShader:`attribute vec3 tint;
   varying vec3 samplePoint,n,base;
   void main(){
     samplePoint=position;n=normal;base=tint;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
   fragmentShader:`varying vec3 samplePoint,n,base;
   uniform sampler2D forest;
   uniform bool slate;
   uniform vec3 keyDirection;
   const vec3 lum=vec3(.24,.61,.15);
   vec2 fold(vec2 p){return abs(fract(p*.5)*2.-1.);}
   vec3 moss(vec2 p){
     return texture2D(forest,vec2(.246,.042)+vec2(.49,.244)*fold(p)).rgb;
   }
   // Finest submerged aggregate. Use the two closest grains to round
   // the crown and darken their joint. The detail fades below pixel size.
   vec3 gravel(vec2 p,float width,float seed){
     vec2 q=mat2(.82,.57,-.57,.82)*p*vec2(40.,57.);
     q+=.46*sin(p.yx*13.+p*6.)+.077*seed;
     vec2 origin=floor(q),f=fract(q),slope=vec2(0.);
     float best=5.,nextBest=5.,tone=0.;
     for(int j=0;j<4;j++){
       vec2 id=vec2(j%2,j/2);
       vec3 v=fract((origin+id).xyx*vec3(.1031,.1030,.0973));
       v+=dot(v,v.yzx+33.33);
       vec3 rand3=fract((v.xxy+v.yzz)*v.zyx);
       vec2 delta=f-id+.72*(rand3.xy-.5);
       float d=dot(delta,delta);
       if(d<best){nextBest=best;best=d;slope=delta;tone=rand3.z;}
       else nextBest=min(nextBest,d);
     }
     float rim=smoothstep(0.,.24+width*3.,nextBest-best);
     float value=(.58+.83*tone)*(.48+.74*rim)*(.99+dot(slope,vec2(.14,-.62)));
     vec3 tint=mix(vec3(.108,.129,.147),vec3(.237,.2,.148),fract(tone*5.42));
     return mix(tint*value,vec3(.153,.148,.132),smoothstep(.004,.017,width));
   }
   void main(){
     vec2 p=samplePoint.xz;
     float h=samplePoint.y;
     vec3 normalDir=normalize(n);
     float sun=max(dot(normalDir,keyDirection),0.);
     vec2 uvRock=p+h*vec2(.73,1.52);
     vec2 q=fold(uvRock*vec2(7.,9.));
     vec3 chip=texture2D(forest,vec2(.945,.112)+vec2(.05,.080)*q).rgb;
     float grit=clamp(dot(chip,lum)*5.,.23,2.75);
     vec3 grass=moss(p*vec2(.31,.46)+.053*sin(p.yx*3.));
     vec3 fibre=moss(mat2(.82,.55,-.55,.82)*uvRock*vec2(.88,1.47));
     float fleck=clamp(dot(fibre,lum)*5.3,.14,2.3);
     float tide=h+.009*(grit-1.)+.013*(fleck-.86);
     float wet=1.-smoothstep(.003,.035,tide);
     vec3 ground;
     if(slate){
       // Layers follow the local dip of the schist. Leave the submerged
       // aggregate bright enough for the water's own depth absorption.
       float seam=dot(samplePoint,vec3(34.,177.,-22.))+1.35*grit+.64*fleck;
       float quartz=smoothstep(.89,.985,sin(seam))*clamp(fleck-.58,0.,.76);
       float lichen=smoothstep(.014,.069,h)*smoothstep(.7,1.35,fleck)*max(normalDir.y,0.);
       vec3 stone=mix(base,base*vec3(.68,.89,.36),lichen);
       stone*=.44+.48*grit+.18*fleck;
       stone+=quartz*vec3(.13,.12,.095);
       ground=stone*(.53+.66*sun)*mix(1.,.62,wet*smoothstep(-.09,-.003,h));
       vec3 eye=normalize(cameraPosition-samplePoint);
       vec3 halfWay=normalize(eye+keyDirection);
       float sheen=pow(max(0.,dot(normalDir,halfWay)),39.);
       ground+=vec3(.074,.092,.112)*sheen*wet*grit;
     }else{
       vec3 turf=mix(grass,fibre,.32)*vec3(.73,.84,.82)*(.79+.24*grit);
       vec3 loam=vec3(.098,.073,.045)*(.32+.44*grit+.29*fleck);
       vec3 dry=mix(loam,turf,smoothstep(.032,.103,tide+.02*(fleck-.65)));
       float width=length(fwidth(p));
       float shore=1.-smoothstep(-.019,.047,tide);
       vec3 stream=vec3(.153,.148,.132);
       if(shore>0.&&width<.017){
         vec2 grade=normalDir.xz/max(normalDir.y,.32);
         vec2 grainUV=p-.27*h*grade;
         float silt=smoothstep(.38,1.5,2.*grass.g+.7*fleck);
         stream=mix(gravel(grainUV,width,grit),stream*vec3(.82,.74,.69),silt*.77);
       }
       stream*=mix(.79,1.15,smoothstep(-.3,-.016,h))*(.63+.26*grit+.14*fleck);
       ground=mix(dry,stream,shore)*(.60+.62*sun)*base.r;
       ground*=1.-.36*wet*smoothstep(-.073,-.003,h);
       float fade=smoothstep(4.25,8.05,max(-p.y,abs(p.x)*.68));
       vec3 d=samplePoint-cameraPosition;
       float k=max(length(d.xz),.001);
       vec2 farRay=d.xz/k;
       vec2 eyeOffset=cameraPosition.xz-vec2(0.,4.58);
       float a=dot(eyeOffset,farRay);
       float dist=sqrt(1024.+a*a-dot(eyeOffset,eyeOffset))-a;
       vec2 hit=eyeOffset+dist*farRay;
       float arc=atan(hit.x,-hit.y);
       vec2 field=vec2(.575+arc/(1.94+.98*max(0.,abs(arc)-.48)),.5+((cameraPosition.y+d.y*dist/k-1.39)/32.+.143)/1.12);
       ground=mix(ground,texture2D(forest,field).rgb,fade);
     }
     gl_FragColor=vec4(ground,1.);
     #include <colorspace_fragment>
   }`
 })
}

// Use the original nonuniform terrain grid and diagonal. Build it directly
// in the upload buffers, without creating a throwaway flat plane or UVs.
export function makeBank(T,scene,model,image,compact){
 const nx=compact?176:248,nz=compact?105:155,stride=nx+1,count=stride*(nz+1)
 const bank=new T.BufferGeometry(),coords=new Float32Array(count*3)
 const indices=new Uint16Array(6*nx*nz),shade=new Uint8Array(count*3).fill(255)
 const xAxis=new Float64Array(stride),zAxis=new Float64Array(nz+1)
 for(let i=0;i<=nx;i++){
   const u=Math.fround(2*i/nx-1)
   xAxis[i]=6.4*u+5.9*u**3
 }
 let k=0
 for(let j=0;j<=nz;j++){
   const v=Math.fround(1-2*j/nz)
   const z=zAxis[j]=-4.95*v-(v>0?3.2:1.2)*v**3
   for(let i=0;i<=nx;i++){
     const x=xAxis[i],a=j*stride+i,b=a+stride
     coords[a*3]=x;coords[a*3+1]=model.height(x,z);coords[a*3+2]=z
     if(i===nx||j===nz)continue
     indices[k++]=a;indices[k++]=b;indices[k++]=a+1
     indices[k++]=b;indices[k++]=b+1;indices[k++]=a+1
   }
 }
 bank.setIndex(new T.BufferAttribute(indices,1))
 bank.setAttribute('position',new T.BufferAttribute(coords,3))
 bank.setAttribute('tint',new T.BufferAttribute(shade,3,true))
 bank.computeVertexNormals()
 const soil=new T.Mesh(bank,bankMaterial(T,image,false,model.hour))
 soil.renderOrder=8
 soil.name='Moss and shingle';soil.userData.noReflect=true
 scene.add(soil)
 function cell(axis,p){
   let a=0,b=axis.length-1
   while(b-a>1){
     const mid=(a+b)>>1
     if(axis[mid]>p)b=mid
     else a=mid
   }
   return a
 }
 // Bake soft contact at the roots and beneath the heavier stones. Use
 // the darkest neighbour so clumped planting never crushes the shadows.
 function contact(x,z,r,strength){
   const lower=cell(zAxis,z-r),left=cell(xAxis,x-r)
   for(let j=lower;j<=nz&&zAxis[j]<z+r;j++){
     for(let i=left;i<=nx&&xAxis[i]<x+r;i++){
       const t=1.-((xAxis[i]-x)**2+(zAxis[j]-z)**2)/(r*r)
       if(t<=0)continue
       const index=3*(j*stride+i)
       shade[index]=min(shade[index],255*(1-strength*t*t))
     }
   }
 }
 for(const root of model.planted)if(!root.afloat)
   contact(root.x,root.z,min(.29,.07+.19*root.h),.53)
 if(!model.pools.some(p=>!p.dry))return

 // Sample actual rendered triangles, including the user's off-centre pools.
 // This keeps even small chips seated on a steep or coarse mobile bank.
 const cells=[]
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
   const a=j*stride+i,b=a+stride
   if(min(coords[a*3+1],coords[b*3+1],coords[a*3+4],coords[b*3+4])<.021)
     cells.push(a)
 }
 if(!cells.length)return
 const rand=rng(2294),xyz=[],col=[],faces=[]
 const cobble=[[.67,-.76],[1,.18],[.68,.82]]
 const slab=[[.68,-.96],[.95,-.21],[1,.52],[.84,.85],[.56,.97]]
 function stone(x,y,z,r){
   const large=r>.064,layers=large?slab:cobble,segs=large?13:7
   const a=large?.43*sin(3.2*x+z)+.82*rand()-.4:rand()*6.28,c=cos(a),s=sin(a)
   const rx=r*(1.03+rand()*.61),rz=r*(.51+.49*rand()),ry=r*(.32+.4*rand())
   const tilt=rand()*.61-.305,dip=rand()*.48-.24
   const warm=rand(),shade=.57+.8*rand()
   const red=.16+.095*warm,green=.176+.023*warm,blue=.186-.067*warm
   const first=xyz.length/3
   // Carry each fractured edge through all rings, tapering the lip.
   for(let i=0;i<segs;i++){
     const theta=(i+.44*rand())*6.283185/segs
     const X=cos(theta),Z=sin(theta),edge=.81+.30*rand()
     const u=Math.sign(X)*abs(X)**.78*edge,v=Math.sign(Z)*abs(Z)**.78*edge
     for(let j=0;j<layers.length;j++){
       const [scale,level]=layers[j],f=scale*(.95+.1*rand())
       const dx=rx*(u*f+.085*level),dz=rz*v*f
       const dy=ry*(level+tilt*u*f+dip*v*f+.12*rand()-.21)
       xyz.push(x+dx*c-dz*s,y+dy,z+dz*c+dx*s)
       const light=shade*(.53+.47*level)*(.89+.22*rand())
       col.push(red*light,green*light,blue*light)
       if(j){
         const a=first+i*layers.length+j-1,b=first+((i+1)%segs)*layers.length+j-1
         faces.push(a,a+1,b,b,a+1,b+1)
       }
     }
   }
   const cap=xyz.length/3
   xyz.push(x+.085*rx*c,y+.9*ry,z+.085*rx*s)
   col.push(red*shade,green*shade,blue*shade)
   for(let i=0;i<segs;i++){
     const l=layers.length,a=first+i*l,b=first+((i+1)%segs)*l
     faces.push(a+l-1,cap,b+l-1)
     if(i>0&&i<segs-1)faces.push(first,a,b)
   }
   if(large)contact(x,z,rx*1.5,.68)
 }
 const spots=min(compact?1190:2350,Math.ceil(cells.length*.92))
 for(let j=0;j<spots;j++){
   const a=cells[Math.floor(rand()*cells.length)],b=a+stride
   const u=rand(),v=rand(),i=a%stride,row=Math.floor(a/stride)
   const x=xAxis[i]+u*(xAxis[i+1]-xAxis[i]),z=zAxis[row]+v*(zAxis[row+1]-zAxis[row])
   const y=u+v<=1?
     coords[a*3+1]*(1-u-v)+coords[a*3+4]*u+coords[b*3+1]*v:
     coords[b*3+4]*(u+v-1)+coords[b*3+1]*(1-u)+coords[a*3+4]*(1-v)
   if(y>.041)continue
   const drift=cos(3.9*x+5.1*z)+sin(6.2*x-3.3*z)+.46*sin(14*z-17.4*x)
   if(rand()>.61+.29*drift-(y<-.23?.23:0))continue
   const ledge=y>-.083&&drift>.42&&rand()<.12
   stone(x,y,z,ledge?.067+.127*rand()**2:.012+rand()**2*.051)
 }
 if(!xyz.length)return
 const stones=new T.BufferGeometry()
 stones.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 stones.setAttribute('tint',new T.Float32BufferAttribute(col,3))
 stones.setIndex(faces)
 stones.computeVertexNormals()
 const scatter=new T.Mesh(stones,bankMaterial(T,image,true,model.hour))
 scatter.name='Schist gravel'
 scene.add(scatter)
}
