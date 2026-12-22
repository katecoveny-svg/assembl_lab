// Geometry is shared by a species and growth habit. Keep the lighting in
// linear space until the last step, including when drawing into the pond.
import {rng,tau} from './meadow.mjs?v=bed1'
import {foliage} from './fronds.mjs?v=forest2'
import {blossom} from './petals.mjs?v=forest2'
const {sin,cos,min,max,abs}=Math
const heights={daisy:.94,hebe:.9,poppy:.91,flax:.86,lupin:.89,fern:.79,grass:.81,chatham:.81}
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
  float crest=smoothstep(.018,.68,position.y);
  float crown=.93+.07*cos(root.x*3.9+root.z*1.37)+.06*sin(root.z*4.31-root.x);
  tone=color*instanceColor*(.39+.74*crest)*crown;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const botanicalFragment=`
uniform vec3 sun,daylight;
varying vec3 tone,shape,axis,eye;
void main(){
  float transmission=1.;
  /* receive canopy */
  float dist=length(eye);
  vec3 v=normalize(eye);
  vec3 n=normalize(axis);
  if(dot(n,v)<0.)n=-n;
  float id=shape.z;
  float u=abs(shape.x), t=shape.y;
  float fern=step(8.5,id);
  float leaf=1.-step(1.5,id)+fern;
  float grass=step(4.5,id)*(1.-step(6.5,id));
  float petal=step(2.5,id)*(1.-grass-fern);
  float ray=step(6.5,id)*(1.-step(7.5,id));
  float blue=step(7.5,id)-fern;
  float line=max(fwidth(shape.x),.0001);
  float tissue=1.-smoothstep(.17,.80,line);
  vec3 base=tone;
  if(tissue>.001){
    // The sign and spacing of the veins follow each petal or leaf, even
    // where a ray cups or twists away from its neighbour.
    float vein=1.-smoothstep(.011,.043+line,u);
    float rib=sin(shape.x*9.2+1.24*t);
    float ridge=sin(28.*shape.x+rib+1.7*sin(3.*t));
    float phase=71.*(t-.157*u-.09*u*u)+.7*sin(17.*shape.x+8.*t);
    float secondary=pow(max(0.,cos(phase)),9.)*(1.-u*.48);
    float fibre=ridge*sin(6.*shape.x-63.*t)*(1.-smoothstep(.024,.12,line));
    float channels=.27*vein-.11*u+.24*secondary-.071*sin(phase)+.12*fibre;
    channels+=fern*(.083*ridge+.106*secondary+.15*vein);
    float pollen=.105*cos(117.*t)*sin(81.*shape.x);
    // Parallel, ivory fibres stay aligned with the local petal cup.
    // Let the rim transmit light, and the scar at the base hold shadow.
    float pleat=.094*rib+.078*ridge-.081*vein+.083*fibre+.12*u*u;
    base+=ray*tissue*max(0.,ridge)*vec3(.037,.031,.023);
    float relief=leaf*channels+petal*mix(pleat,pollen,step(3.5,id)*(1.-step(4.5,id)));
    relief+=grass*(.17*vein+.135*ridge+.068*fibre-.115*u);
    n=normalize(n+vec3(.55,.43,.69)*tissue*(
       leaf*(.107*sin(phase)+.057*fibre)+.103*petal*ridge+.113*grass*rib));
    base*=1.+tissue*relief;
    base+=leaf*vein*tissue*vec3(.013,.017,.003);
    base*=1.-blue*tissue*(.21*(1.-t)+.18*vein);
  }
  float nl=dot(n,sun);
  float up=.5+.5*n.y;
  vec3 ambient=mix(vec3(.209,.224,.176),vec3(.47,.595,.784),up);
  vec3 key=vec3(1.77,1.46,1.01)*transmission;
  float back=max(0.,-nl);
  float glow=pow(max(0.,dot(-v,sun)),4.);
  vec3 through=mix(vec3(1.24,1.12,.64),vec3(1.),petal)*back*(.60+.91*glow+.19*grass);
  float wax=mix(.066,.018,petal)*(1.-.68*grass);
  float shine=pow(max(0.,dot(n,normalize(sun+v))),30.)*wax;
  float edge=pow(max(0.,1.-max(0.,dot(v,n))),4.)*(1.-.56*grass);
  // The centre shades the base of each ray. Preserve the cool underside
  // and warm paper-thin edge without clipping the ivory in full sun.
  base*=1.-petal*(.056+.31*(1.-t)*(1.-t));
  base*=mix(vec3(1.),vec3(.85,.84,.87)*mix(vec3(1.02,.77,.45),vec3(1.),smoothstep(.0,.47,t)),ray);
  base*=mix(vec3(1.),vec3(.80,.965,1.16),leaf);
  // Reflected sky cools the waxy undersides. Older tips stay warm.
  base*=1.+leaf*vec3(-.042,.007,.054)*(1.-t);
  vec3 lit=base*(ambient+key*(max(0.,nl)+through))+
     key*(shine+.026*edge)*smoothstep(-.1,.22,nl)+.009*edge*up;
  vec3 excess=max(lit-.54,vec3(0.));
  lit=min(lit,vec3(.54))+excess/(1.+excess*1.91);
  lit=mix(lit,vec3(.47,.54,.60),smoothstep(3.,12.,dist)*.077);
  gl_FragColor=vec4(lit*daylight,1.);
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
 // Write directly to the attribute backing stores. Linear colours and small
 // bending weights keep their shadow detail in normalized 16-bit channels.
 let capacity=8192,vertices=0,indices=0
 // Keep all blades on one material and one draw. Sort whole plants into
 // narrow bands after generation so camera travel need only change the
 // visible index range. Every blade keeps the original seeded vertices.
 const bands=Array.from({length:24},()=>({runs:[]}))
 let last
 function begin(x){
   if(last){last.end=indices;last.limit=vertices}
   last={start:indices,base:vertices}
   bands[max(0,min(bands.length-1,Math.floor(12+1.5*x)))].runs.push(last)
 }
 let xyz=new Float32Array(capacity*3),rgb=new Uint16Array(capacity*3)
 let flex=new Uint16Array(capacity),faces=new Uint16Array(capacity*3)
 function grow(data,length,Type=data.constructor){
   const next=new Type(length)
   next.set(data)
   return next
 }
 return {
   point(x,y,z,u,v,r,g,b,f){
     if(vertices===capacity){
       capacity*=2
       xyz=grow(xyz,capacity*3)
       rgb=grow(rgb,capacity*3)
       flex=grow(flex,capacity)
     }
     const i=vertices*3
     xyz[i]=x;xyz[i+1]=y;xyz[i+2]=z
     rgb[i]=r*65535+.5;rgb[i+1]=g*65535+.5;rgb[i+2]=b*65535+.5
     flex[vertices]=f*65535+.5
     return vertices++
   },
   face(a,b,c,d,e,f){
     const wide=vertices>65535&&faces.BYTES_PER_ELEMENT===2
     if(wide||indices+6>faces.length)
       faces=grow(faces,Math.max(capacity*3,indices+6),wide?Uint32Array:faces.constructor)
     faces[indices++]=a;faces[indices++]=b;faces[indices++]=c
     if(d!==undefined){faces[indices++]=d;faces[indices++]=e;faces[indices++]=f}
   },
   begin,
   get count(){return indices},
   frame(geo,planes){
     let start=indices,end=0
     for(const b of bands)if(b.end>b.start&&planes.intersectsBox(b.bounds)){
       if(start===indices)start=b.start
       end=b.end
     }
     geo.setDrawRange(start,max(0,end-start))
   },
   build(T){
     const geo=new T.BufferGeometry()
     geo.setAttribute('position',new T.BufferAttribute(xyz.subarray(0,vertices*3),3))
     geo.setAttribute('tint',new T.BufferAttribute(rgb.subarray(0,vertices*3),3,true))
     geo.setAttribute('flex',new T.BufferAttribute(flex.subarray(0,vertices),1,true))
     last.end=indices;last.limit=vertices
     const sorted=new faces.constructor(indices)
     const v=new T.Vector3()
     let at=0
     for(const b of bands){
       b.start=at
       b.bounds=new T.Box3()
       for(const run of b.runs){
         for(let i=run.base;i<run.limit;i++)b.bounds.expandByPoint(v.fromArray(xyz,i*3))
         sorted.set(faces.subarray(run.start,run.end),at)
         at+=run.end-run.start
       }
       b.end=at
       // Sample the exact drawn surface, allowing for maximum gust
       // displacement so the outer awns stay visible at screen edges.
       b.bounds.expandByScalar(.19)
       b.runs.length=0
     }
     geo.setIndex(new T.BufferAttribute(sorted,1))
     faces=null
     return geo
   }
 }
}
export function plantBeds(T,scene,model,compact=false){
 const blades=batch(),meshes=[],groups=new Map(),batches=[]
 const height=model.bankHeight??model.height
 // Damp meadow, exposed shoulder and shaded root zones share a
 // continuous pattern. The planted or painted specimens keep every
 // original root. Only the secondary grass recedes towards the pond.
 function cover(x,z){
   const roll=.22*sin(2.8*x-1.79*z)+.19*cos(3.1*z+x)+.105*sin(7.7*x+3.3*z)
   return max(.04,min(.98,.49+roll))
 }
 const seconds={value:0}
 function plant(kind,x,y,z,h,seed){
   const herb=kind==='fern'||kind==='grass'
   const form=seed%(herb?4:3)
   const key=kind+form
   if(!groups.has(key))groups.set(key,{kind,form,herb,items:[]})
   groups.get(key).items.push({x,y,z,h,seed})
 }
 // Low sedges in the gaps between stones. A local seed keeps the next
 // planting in place when the shape or detail of this tuft changes.
 function tussock(x,z,h,source,dense){
   const r=rng(source()*4294967296)
   const ground=height(x,z)
   if(ground<-.019)return
   const shore=1-min(1,max(0,ground)*12)
   h*=1-.36*shore
   const crown=.006+h*.061
   if(model.ledges)for(const rock of model.ledges){
     const dx=x-rock.x,dz=z-rock.z
     const margin=.012+crown+.038*h
     const reach=max(rock.rx,rock.rz)*1.13+margin
     if(abs(dx)>reach||abs(dz)>reach)continue
     const u=(dx*rock.c+dz*rock.s)/(rock.rx*1.13+margin)
     const v=(dz*rock.c-dx*rock.s)/(rock.rz*1.13+margin)
     if(u*u+v*v<=1)return
   }
   blades.begin(x)
   const count=(dense?(compact?12:16):(compact?6:9))
   const drift=cover(x-.16,z+.32)
   const bronze=(.45*r()+.55*drift)*(1-.52*shore),sun=.73+.34*r()
   const seedHead=dense&&h>.174&&drift>.58
   const start=tau*r(),sweep=.19*(r()-.33)+.16*(drift-.36),curl=.62+.33*r()
   const strength=.042+.028*r()
   for(let i=0;i<count;i++){
     const age=(i+r())/count,a=start+i*2.39996+.88*r()
     const nx=cos(a),nz=sin(a),radius=(.21+.79*age)*crown
     const ox=x+nx*radius,oz=z+nz*radius
     const length=h*(.58+.57*r())*(1-.26*age*age)
     const run=length*(.099+.34*r()+.48*age)
     const bend=min(.91,.11+age*curl),twist=(r()-.5)*.88
     const w=(.00112+.0023*r())*(.66+min(.98,h))*(1-.24*age)
     const dry=r()<.066+age*bronze*.37,light=sun*(.66+.53*r())
     const red=(dry?.30:.041+.098*bronze)*light
     const green=(dry?.218:.11+.061*bronze)*light
     const blue=(dry?.088:.026+.014*bronze)*light
     const fade=.035+r()*(dry?.22:.47),roll=.46+.54*r(),glint=.095+.19*r()
     const n=(compact?3:4)+(age>.61?1:0)
     let prev
     // Stagger the curve in two directions. Leaves start almost upright,
     // then roll, turn and fall back under their own weight towards the tip.
     for(let j=0;j<=n;j++){
       const t=j/n,q=t*t,d=run*(.18*t+.82*q)
       const bow=length*twist*q*(t-.62)
       const X=ox+nx*d-nz*bow+length*sweep*q,Z=oz+nz*d+nx*bow
       const Y=ground-.009+length*(t-bend*q)
       const f=length*q*strength
       const gain=.22+.92*t*(1.53-.53*t),straw=fade*q*q
       const R=gain*(red+straw*.33),G=gain*(green+straw*.22),B=gain*(blue+straw*.094)
       if(j===n){
         const tip=blades.point(X,Y,Z,0,0,R,G,B,f)
         blades.face(prev,prev+1,tip)
         // Ripening seed on only the most sheltered clumps. Each pair
         // hangs off a narrow culm attached at the tip of the inner shoot.
         if(seedHead&&i===0){
           const L=h*(.21+.15*bronze),dx=nx*.43+sweep,dz=nz*.32
           const W=.003+.022*L
           const husk=(t,w,d,g)=>blades.point(X+L*dx*t+w*nz+nx*d,Y+L*t,
             Z+L*dz*t-w*nx+nz*d,0,0,.43*g,.32*g,.14*g,f*(1+.22*t))
           const a=husk(0,-W*.39,0,.71)
           husk(0,W*.39,0,.81)
           husk(1,0,0,1.24)
           blades.face(a,a+1,a+2)
           for(let k=0;k<5;k++){
             const t=.12+.146*k,s=k%2?1:-1
             const l=1.16-.094*k
             const q=husk(t,0,0,.52)
             husk(t+.09,W*s*1.1,W*.75,.78)
             husk(t+.115,W*s*1.94,-W*.38,1.1)
             husk(t+.27*l,W*s*2.42,-W*.59,1.27)
             blades.face(q,q+1,q+2,q+2,q+1,q+3)
           }
         }
         break
       }
       const width=w*(1-t*(.41+.59*t))
       const turn=twist*(1.56*t-.37),flat=roll-.28*q
       const wx=width*(nx*turn-nz*flat),wz=width*(nz*turn+nx*flat)
       const wy=width*turn*(1-2*t)
       const rim=glint*(.54+.46*t)
       const next=blades.point(X-wx,Y-wy,Z-wz,0,0,R*(1-rim),G*(1-rim),B*(1-rim),f)
       blades.point(X+wx,Y+wy,Z+wz,0,0,R*(1+rim),G*(1+rim),B*(1+rim),f)
       if(j)blades.face(prev,prev+1,next,prev+1,next+1,next)
       prev=next
     }
   }
 }
 function pad(p,h){
   blades.begin(p.x)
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
   const shelter=.45*sin(p.x*5.1+2.4*p.z)+.55*cos(6.13*p.z-p.x*2.38)
   const h=p.h*(p.painted?1:heights[p.kind]*(1+.104*shelter))
   plant(p.kind,p.x,p.y,p.z,h,p.seed)
   if(p.afloat){pad(p,h);continue}
   const r=rng(p.seed)
   if(r()<.34)tussock(p.x+.042,p.z+.033,h*(.18+.16*r()),r,false)
   if(!p.painted)for(let j=0;j<2;j++){
     const a=r()*tau,reach=h*(.16+.54*r())
     const x=p.x+reach*cos(a),z=p.z+reach*sin(a),y=height(x,z)
     if(y<.018)continue
     const group=cover(x,z)
     if(group<.31)continue
     const size=h*(.13+.17*r()+.21*group)
     tussock(x,z,size,r,group>.76)
   }
 }
 // No artificial plants on an empty canvas. Naturalise only the common
 // water margin. Leave sight lines and the path open in the foreground.
 if(model.spring||model.planted.some(p=>!p.painted)){
   const r=rng(89103)
   for(let j=0;j<1250;j++){
     const x=r()*6-3,z=r()*4.45-2.18,y=height(x,z)
     if(y<-.008||y>.087||cover(x,z)<.42)continue
     const h=(.073+.24*r())*(z>1.2?.56:1)
     tussock(x,z,h,r,true)
   }
   const near=rng(4267)
   for(let j=0;j<345;j++){
     const x=near()*8-4,z=near()*6.1-3.3,y=height(x,z)
     if(y<.054||abs(x)<1.24&&z>1.9)continue
     const h=.105+.29*near()**2
     if(cover(x,z)<.35||z< -2.36&&abs(x)<1)continue
     if(j%8===0&&model.spring)plant(['daisy','grass','fern','chatham'][j%17%4],x,y-.016,z,h*1.47,Math.floor(1e5*near()))
     else tussock(x,z,h,near,false)
   }
   // Short snow tussock fans in distinct colonies. The central opening
   // reveals the falling ground between the flower garden and the lake.
   const drift=rng(12346)
   for(let patch=0;patch<58;patch++){
     const cx=(drift()-.5)*16.6,cz=-3.55-drift()*2.81
     const spread=.31+.68*drift()
     const colour=.16+.21*drift(),size=.31+.37*drift()
     const shelter=.43+.57*min(1,abs(cx-.44)*.53)
     for(let i=0;i<6;i++){
       const theta=i*2.4+drift(),radius=spread*Math.sqrt(i/6)
       const x=cx+radius*cos(theta),z=cz+radius*.58*sin(theta),ground=height(x,z)
       if(ground<-.36||ground>.48||z>-3.13)continue
       const swell=.37+.72*cover(x,z),h=size*swell*shelter*(.83+.36*drift())
       blades.begin(x)
       const yaw=.071+.23*sin(1.7*z+x)
       for(let j=0;j<(compact?8:12);j++){
         const a=2.4*j+.71*drift(),s=(j+drift())/(compact?8:12)
         const dx=h*cos(a),dz=h*sin(a)
         const rise=h*(.71+.41*drift()),run=.13+.57*s,w=h*(.006+.012*drift())
         const red=colour*(.57+.42*drift()),green=.055+red*.72,blue=.017+.31*red
         const ux=sin(a)*w,uz=cos(a)*w
         const b=blades.point(x+.08*dx-ux,ground-.053,z+.08*dz+uz,0,0,.027,.046,.016,0)
         blades.point(x+.08*dx+ux,ground-.053,z+.08*dz-uz,0,0,.047,.068,.019,0)
         for(let n=1;n<=2;n++){
           const t=n*.337,d=.087+run*t*t
           const u=x+dx*d+yaw*h*t*t,v=z+dz*d
           const y=ground+rise*(t-.75*t**3*s*s)
           const thin=1.-t*.62,shade=.35+.76*t
           const j=blades.point(u-ux*thin,y,v+uz*thin,0,0,red*.74*shade,green*.75*shade,blue*.71*shade,h*t*t*.053)
           blades.point(u+ux*thin,y,v-uz*thin,0,0,red*shade,green*shade,blue*shade,h*t*t*.053)
           blades.face(j-2,j-1,j+1,j-2,j+1,j)
         }
         blades.point(x+dx*(.087+run)+yaw*h,ground+rise*(1.-.75*s*s),z+dz*(.087+run),
           0,0,red*1.32,green*1.28,blue*1.46,h*.053)
         blades.face(b+4,b+5,b+6)
       }
     }
   }
   // Low drifts continue across the outer banks. Keep tall flower stems
   // in the specimen groups instead of scattering random flax at the edge.
   const far=rng(4758)
   for(let j=0;j<284;j++){
     const x=far()*16-8,z=far()*7.5-5.5
     if(abs(x)<3.06&&z>-2.52||abs(x)<1.44&&z>-4.1)continue
     const y=height(x,z),group=cover(x,z)
     if(y<.012||group<.33)continue
     const h=(.26+.48*far())*(.47+.48*min(1,abs(x)*.32))*(.34+.88*group)
     if(j%8===0)plant('grass',x,y-.025,z,h,Math.floor(1e5*far()))
     else tussock(x,z,h,far,true)
   }
 }
 if(groups.size){
   const material=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,
     vertexShader:botanicalVertex,fragmentShader:botanicalFragment,
     uniforms:{seconds,daylight:{value:new T.Vector3(...[[1.12,1.09,1.02],[1.14,.68,.43],[.13,.205,.36]][model.hour??0])},botanical:{value:true},sun:{value:new T.Vector3(model.hour===1?-9:7,model.hour===1?4.8:8,-5).normalize()}}
   })
   const matrix=new T.Matrix4(),stretch=new T.Vector3(),tint=new T.Color()
   for(const {kind,form,herb,items} of groups.values()){
     const geometry=(herb?foliage:blossom)(T,kind,form,compact)
     const mesh=new T.InstancedMesh(geometry,material,items.length)
     mesh.name=kind+' · '+(form+1)
     for(let i=0;i<items.length;i++){
       const {x,y,z,h,seed}=items[i]
       const width=h*(herb?.91:kind==='flax'?.94:1.045)
       matrix.makeRotationY(seed*2.399963)
       matrix.scale(stretch.set(width*(1+.19*sin(seed)),h,width*(1+.21*sin(7*seed))))
       mesh.setMatrixAt(i,matrix.setPosition(x,y,z))
       const drift=sin(3.19*x+1.51*z)*cos(2.96*z-1.3*x)
       const warmth=.063*sin(seed*1.19)+.084*drift,tone=.967+.104*cos(seed*3.79)+.058*drift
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
     batches.push({mesh,spheres,kind,form,close:new Uint8Array(items.length),matrices:mesh.instanceMatrix.array.slice(),colours:mesh.instanceColor.array.slice()})
     meshes.push(mesh);scene.add(mesh)
   }
 }
 let grasses
 if(blades.count){
   grasses=blades.build(T)
   const mesh=new T.Mesh(grasses,new T.ShaderMaterial({
     vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,uniforms:{seconds,plants:{value:true}}
   }))
   mesh.userData.noReflect=true
   meshes.push(mesh);scene.add(mesh)
 }
 // Keep the reflected and directly visible sets separate. A mirrored flower
 // may be below the screen even when its crown fills the view from the bank.
 const pools=model.pools.filter(p=>!p.dry)
 function reachesWater(eye,sphere){
   const c=sphere.center,r=sphere.radius+.055
   const dy=eye.y+c.y
   if(dy<=r)return true
   const f=eye.y/dy,dx=c.x-eye.x,dz=c.z-eye.z
   const x=eye.x+f*dx,z=eye.z+f*dz
   const pad=r*eye.y/(dy-r)+.28
   const sx=pad*(1+abs(dx)/dy),sz=pad*(1+abs(dz)/dy)
   for(const pool of pools){
     if(abs(pool.x-x)<=pool.rx+sx&&abs(pool.z-z)<=pool.rz+sz)return true
   }
   return false
 }
 const mirror=new T.Group()
 mirror.visible=false
 mirror.userData.reflectionOnly=true
 if(batches.length&&pools.length)scene.add(mirror)
 const planes=new T.Frustum(),projection=new T.Matrix4(),cast=new T.Sphere()
 function companion(batch,reflected){
   const {mesh,kind,form,spheres}=batch
   const g=reflected?mesh.geometry:
     (kind==='fern'?foliage:blossom)(T,kind,form,compact,true)
   const instance=new T.InstancedMesh(g,mesh.material,spheres.length)
   instance.name=mesh.name+(reflected?' · reflection':' · near')
   instance.frustumCulled=false
   instance.userData.noReflect=!reflected
   instance.instanceColor=new T.InstancedBufferAttribute(new Float32Array(spheres.length*3),3)
   instance.count=0
   const group=reflected?mirror:scene
   group.add(instance)
   meshes.push(instance)
   return instance
 }
 function append(mesh,b,i){
   mesh.instanceMatrix.array.set(b.matrices.subarray(i*16,i*16+16),mesh.count*16)
   mesh.instanceColor.array.set(b.colours.subarray(i*3,i*3+3),mesh.count*3)
   mesh.count++
 }
 function frame(camera){
   const clip=projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   planes.setFromProjectionMatrix(clip)
   if(grasses)blades.frame(grasses,planes)
   for(const batch of batches){
     const {mesh,spheres,kind}=batch
     mesh.count=0
     mesh.userData.noReflect=true
     if(batch.near)batch.near.count=0
     if(batch.reflected)batch.reflected.count=0
     const fine=kind==='fern'||kind==='daisy'||kind==='chatham'||kind==='hebe'
     for(let i=0;i<spheres.length;i++){
       const s=spheres[i]
       if(planes.intersectsSphere(s)){
         const d=s.center.distanceToSquared(camera.position)
         // Keep a little hysteresis at the transition. Only build the
         // extra template when a nearby specimen is actually visible.
         const limit=kind==='fern'?10.5:kind==='hebe'?9:kind==='chatham'?22:18
         const close=fine&&d<limit*(batch.close[i]?1.18:1)*s.radius*s.radius
         batch.close[i]=+close
         if(close)batch.near??=companion(batch,false)
         append(close?batch.near:mesh,batch,i)
       }
       if(mirror.parent){
         cast.copy(s)
         cast.center.y=-s.center.y
         if(planes.intersectsSphere(cast)&&reachesWater(camera.position,s)){
           batch.reflected??=companion(batch,true)
           append(batch.reflected,batch,i)
         }
       }
     }
     for(const m of [mesh,batch.near,batch.reflected])if(m){
       m.visible=m.count>0
       if(m.visible)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
     }
   }
 }
 return {frame,update(t){seconds.value=t},dispose(){
   const materials=new Set(),geometries=new Set()
   scene.remove(mirror)
   for(const mesh of meshes){
     mesh.removeFromParent()
     mesh.dispose?.()
     geometries.add(mesh.geometry)
     materials.add(mesh.material)
   }
   for(const resource of [...materials,...geometries])resource.dispose()
 }}
}
