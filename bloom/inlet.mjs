// A pair of schist spits between the garden and the navigable lake. Each
// plant sits on a sampled stone cap. Both the eye and the lake's mirrored
// camera see the same vertices, including the open spaces between blades.
export function inlet(T,add,hour,wind,rock,grass,level){
 const {sin,cos,pow,abs,min,max,PI}=Math
 let seed=811
 const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 // Fill short strips directly in GPU format. The banks have disjoint
 // roots, so each can be culled without clipping a crown at a boundary.
 const capacity=65535
 const xyz=new Float32Array(3*capacity),colour=new Float32Array(3*capacity)
 const surface=new Float32Array(2*capacity),tris=new Uint16Array(6*capacity)
 let vertices=0,elements=0
 function tri(a,b,c){
   tris[elements++]=a;tris[elements++]=b;tris[elements++]=c
 }
 function section(){
   if(!vertices)return
   if(vertices>capacity||elements>tris.length)throw Error('Inlet section too large')
   const g=new T.BufferGeometry()
   for(const [key,data,size] of [['position',xyz,3],['pigment',colour,3],['habit',surface,2]])
     g.setAttribute(key,new T.BufferAttribute(data.slice(0,vertices*size),size))
   g.setIndex(new T.BufferAttribute(tris.slice(0,elements),1))
   g.computeVertexNormals();g.computeBoundingSphere()
   g.boundingSphere.radius+=.15
   add(g,mat,'Schist and sedge inlet',2)
   vertices=elements=0
 }
 function vertex(x,y,z,c,g,k,b=0){
   const v=vertices++,offset=3*v
   xyz[offset]=x;xyz[offset+1]=y;xyz[offset+2]=z
   colour[offset]=c[0]*g;colour[offset+1]=c[1]*g;colour[offset+2]=c[2]*g
   surface[2*v]=k;surface[2*v+1]=b
   return v
 }
 const stone=[[.26,.238,.188],[.158,.163,.149],[.174,.167,.145],[.224,.203,.166],[.118,.136,.141]]
 // Fracture planes dip together, but the outline of each layer breaks
 // independently. The dark band follows the actual water level.
 function slab(x,z,size,rise,angle,exposure){
   const a=cos(angle),b=sin(angle),width=size*(1.14+r()*.49),depth=size*(.51+.43*r())
   const tone=stone[Math.floor(r()*stone.length)],n=7,first=vertices
   const crack=.18*r(),edge=.11*r(),y=level+rise
   for(let i=0;i<n;i++){
     const t=2*PI*(i+r()*.39)/n,lon=cos(t),lat=sin(t),m=.78+.32*r()
     const u=lon*width*m,v=lat*depth*m
     for(let j=0;j<3;j++){
       const scale=[1.05,.935,.68][j]*(.85+.28*r()),dx=u*scale,dz=v*scale
       const X=a*dx-b*dz,Z=b*dx+a*dz
       const h=j===0?-size*.88:rise+size*(j===1?-.29+.13*r():edge-.11*r())+.17*X-.08*Z-crack*abs(v)
       vertex(x+X,level+h,z+Z,tone,(.44+.24*j+.24*r())*exposure,0)
     }
     const q=first+i*3,next=first+((i+1)%n)*3
     for(let j=0;j<2;j++){tri(q+j,q+j+1,next+j);tri(q+j+1,next+j+1,next+j)}
     tri(q+2,first+3*n,next+2)
   }
   vertex(x,y+size*.077,z,tone,exposure,0)
   return y
 }
 // Seed stems and folded ribbons share the wind of the garden.
 function sedge(x,y,z,h,dry){
   const old=[.24,.145,.048],light=dry?[.37,.303,.111]:[.235,.276,.063],deep=[.047,.086,.031]
   const phase=r()*6.28,spread=.64+r()*.48
   for(let i=0;i<115;i++){
     const t=(i+.38*r())/115,a=i*2.39996+phase+r()*.63,dx=cos(a),dz=sin(a)
     const reed=i<3
     const length=h*(.62+.52*r())*(reed?1.24:1),bend=(.18+2.37*t)*spread
     const width=h*(reed?.0026:.006+r()*.009)
     const dye=reed?light:r()<.24?old:r()<.57?light:deep,gain=.49+.63*r()
     let X=x+dx*h*.126*t,Y=y-h*.13,Z=z+dz*h*.126*t
     const N=reed?3:5,base=vertices
     for(let j=0;j<=N;j++){
       const u=j/N
       if(j){
         const tilt=reed?.22*t+.14*dx+.2*u:.17+t*.46+bend*(u-.5/N)**1.45
         X+=length/N*(sin(tilt)*dx+.15*u*u)
         Z+=length/N*sin(tilt)*dz
         Y+=length/N*cos(tilt)
       }
       const ridge=gain*(.24+1.11*u),w=width*(reed?1-.54*u:(1-u)**.64)
       for(let k=-1;k<=1;k+=2)
         vertex(X-k*w*dz,Y+.51*k*w*sin(7*u+a),Z+k*w*dx,dye,ridge*(1+.21*k),1,h*u*u)
       const v=base+2*j
       if(j){tri(v-2,v,v-1);tri(v-1,v,v+1)}
     }
     if(reed){
       const o=vertices
       for(let j=0;j<6;j++){
         const len=h*(.034+.045*r()),u=j/6
         vertex(X,Y,Z,old,.82,2,h)
         vertex(X+.011*h,Y+len*.43,Z+.009*h,light,1.46,2,h)
         vertex(X+dx*len*.55,Y+len,Z+dz*len*.55,light,1.85,2,h)
         tri(o+j*3,o+j*3+1,o+j*3+2)
         Y+=h*.019;X+=h*.006
       }
     }
   }
 }
 // Interleaved shrubs on the projecting spur. The centreline of each
 // lateral carries the next fork. Leaf pairs share that fork's local axis.
 function shrub(x,y,z,h){
   const V=T.Vector3
   const foot=new V(x,y-.057,z),up=new V(0,1,0)
   const gold=[.248,.277,.061],dark=[.043,.101,.033],mid=[.104,.178,.045]
   const bark=[.085,.065,.039]
   function shoot(a,b,width,young){
     const d=b.clone().sub(a),u=d.clone().cross(up).normalize(),v=d.clone().cross(u).normalize()
     const first=vertices
     for(let j=0;j<3;j++){
       const t=j*2*PI/3,side=u.clone().multiplyScalar(cos(t)).addScaledVector(v,sin(t))
       const A=a.clone().addScaledVector(side,width),B=b.clone().addScaledVector(side,.56*width)
       vertex(A.x,A.y,A.z,bark,.54+.23*j,3)
       vertex(B.x,B.y,B.z,bark,.69+.23*j,3)
       const i=first+j*2,k=first+(j+1)%3*2
       tri(i,i+1,k);tri(k,i+1,k+1)
     }
     if(!young)return
     for(let j=0;j<10;j++){
       const f=.07+j*.1,at=a.clone().lerp(b,f),angle=2.41*j+r()*.55
       const side=u.clone().multiplyScalar(cos(angle)).addScaledVector(v,sin(angle))
       const along=d.clone().normalize().multiplyScalar(.38+.54*r()).add(side).normalize()
       const edge=along.clone().cross(up).normalize(),size=h*(.05+.063*r())
       const m=at.clone().addScaledVector(along,size*.48)
       const tip=at.clone().addScaledVector(along,size)
       tip.y-=size*(.07+.21*r())
       const k=vertices,lit=.38+.72*(at.y-foot.y)/h
       const tint=r()<.068?gold:r()<.44?mid:dark
       vertex(at.x,at.y,at.z,tint,lit*.62,4,f*h*.12)
       for(const s of [-1,1]){
         const p=m.clone().addScaledVector(edge,s*.237*size)
         vertex(p.x,p.y+.069*size*s,p.z,tint,lit*(1+s*.19),4,(f+.1)*h*.12)
       }
       vertex(tip.x,tip.y,tip.z,tint,lit*1.32,4,(f+.24)*h*.12)
       tri(k,k+1,k+2);tri(k+1,k+3,k+2)
     }
   }
   const offset=r()*6.28
   for(let n=0;n<7;n++){
     const t=offset+n*2.4,f=(n+.43)/7
     const elbow=foot.clone().add(new V(h*cos(t)*(.14+.16*f),h*(.46-.27*f),h*f*.43*sin(t)))
     shoot(foot,elbow,h*.016)
     for(let j=0;j<4;j++){
       const a=t+.57*(j-1.5)+.23*r(),L=h*(.23+.16*r())
       const tip=elbow.clone().add(new V(L*cos(a)*(.49+.69*f),L*(1.26-.73*f),L*sin(a)))
       shoot(elbow,tip,h*.009,true)
       for(let q=0;q<2;q++){
         const B=a+(q?1:-1)*r()*1.16
         const bud=tip.clone().add(new V(L*cos(B)*.58,L*(.25+.51*r()),L*sin(B)*.61))
         shoot(tip,bud,h*.005,true)
       }
     }
   }
 }
 function point(x,z,dx,dz,n,scale){
   for(let i=0;i<n;i++){
     if(vertices>30000)section()
     const t=i/n,side=sin(i*7.38)
     const X=x+dx*t+.24*side,Z=z+dz*t+.19*sin(i*5)
     const s=scale*(.76+.31*r())*(1-.54*t)
     const h=s*(.36+.4*r())-.063
     const y=slab(X,Z,s,h,.28+.52*r(),.76)
     if(t<.95){
       sedge(X,y,Z,s*(1.28+.48*r()),i%3!==0)
       if((i%3===1||i%4===0)&&t<.83)shrub(X-.06,y,Z,s*(1.35+.46*r()))
     }
     for(let k=0;k<14;k++){
       const a=k*2.4,d=s*(.67+r()*1.08),w=s*(.16+.62*r())*(1.11-d/s*.34)
       const v=slab(X+cos(a)*d,Z+sin(a)*d,w,w*(.36+.24*r())-.042,.42+r()*.35,.79+r()*.43)
       if(k%4===1&&w>.16&&v>level+.03)sedge(X+cos(a)*d,v,Z+sin(a)*d,w*1.92,k!==5)
     }
   }
 }
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{hour,seconds:wind,rock:{value:rock},grass:{value:grass}},
   vertexShader:`attribute vec3 pigment;attribute vec2 habit;
     varying vec3 p,n,dye;varying float kind;uniform float seconds;
     void main(){
       p=position;n=normal;dye=pigment;kind=habit.x;
       p.x+=habit.y*(.039*sin(2.5*p.z+1.49*seconds)+.018*sin(p.x*4.2+p.y*2.9+2.5*seconds));
       gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
     }`,
   fragmentShader:`varying vec3 p,n,dye;varying float kind;
     uniform sampler2D rock,grass;uniform float hour;
     void main(){
       if(p.y<-.622)discard;
       vec3 L=hour>.5&&hour<1.5?normalize(vec3(-.99,.42,.33)):normalize(vec3(.76,.89,-.43));
       vec3 N=normalize(n);
       vec3 c=dye;
       if(kind<.5){
         vec3 w=pow(abs(N),vec3(3.));w/=max(.001,w.x+w.y+w.z);
         vec3 q=p*vec3(1.24,1.94,1.45);
         vec3 seam=texture2D(rock,q.zy).rgb*w.x+texture2D(rock,q.xz).rgb*w.y+texture2D(rock,q.xy).rgb*w.z;
         float cut=dot(seam,vec3(1.9,2.85,.9));
         vec3 moss=texture2D(grass,p.xz*1.31+.4*p.y).rgb;
         float lichen=smoothstep(.15,.27,moss.g)*smoothstep(-.58,-.27,p.y)*max(N.y,0.);
         float dry=smoothstep(-.618,-.516,p.y+.014*cut);
         c=mix(c,c*vec3(.68,.85,.37),lichen)*(.25+cut*1.08);
         c*=vec3(.271,.302,.351)+.69*max(0.,dot(N,L));
         c*=mix(.46,1.,dry);
         c+=pow(max(0.,dot(N,normalize(L+normalize(cameraPosition-p)))),24.)*(1.-dry)*.15;
       }else{
         c*=.49+.74*abs(dot(N,L))+.23*max(0.,N.y);
         c+=kind>1.5&&kind<2.5?vec3(.097,.081,.034):vec3(.004,.006,.001);
       }
       if(hour>.5)c*=hour<1.5?vec3(1.17,.76,.41):vec3(.11,.22,.35);
       gl_FragColor=vec4(c,1.);
       #include <colorspace_fragment>
     }`})
 point(-7.03,-8.15,6.32,-5.12,13,1.14)
 section()
 point(6.54,-10.37,-5.85,1.77,10,.712)
 // Loose wet stones and shoals below the grassy ledges.
 for(let i=0;i<62;i++){
   const side=i%3===0?1:-1,dist=r()**1.42
   const x=side*(.62+dist*3.14),z=(side<0?-13.7:-8.6)-r()*1.54+.59*dist
   const w=(.042+.26*r()**2)*(.65+.55*dist)
   slab(x,z,w,w*r()*.52-.026,.44+.38*r(),.74+r()*.48)
 }
 section()
}
