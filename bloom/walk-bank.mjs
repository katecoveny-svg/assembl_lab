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

// Keep fine samples across the waterline but space them further apart
// towards the back of the clearing. Ground and water share one height field.
export function makeBank(T,scene,model,image,compact){
 const {height}=model
 const nx=compact?176:248,nz=compact?105:155
 const bank=new T.PlaneGeometry(1,1,nx,nz)
 const pos=bank.attributes.position
 for(let i=0;i<pos.count;i++){
   const u=pos.getX(i)*2,v=pos.getY(i)*2
   const x=6.4*u+5.9*u**3,z=-4.95*v-(v>0?3.2:1.2)*v**3
   pos.setXYZ(i,x,height(x,z),z)
 }
 bank.computeVertexNormals()
 // A moss swatch from the clearing and its smaller scale break-up use
 // different axes so that the grain turns around the uneven shore.
 const material=new T.ShaderMaterial({
   uniforms:{forest:{value:image}},
   vertexShader:`varying vec3 samplePoint,n;
   void main(){
     samplePoint=position;n=normal;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
   fragmentShader:`varying vec3 samplePoint,n;uniform sampler2D forest;
   vec3 moss(vec2 p){
      vec2 q=abs(fract(p*.5)*2.-1.);
      return texture2D(forest,vec2(.246,.042)+vec2(.49,.244)*q).rgb;
   }
   void main(){
     vec2 p=samplePoint.xz;
     float h=samplePoint.y;
     float sun=clamp(.75+dot(normalize(n),vec3(.39,.13,-.26)),.23,1.);
     vec3 grass=moss(p*vec2(.31,.46)+.04*sin(p.yx*3.));
     vec3 speck=moss(mat2(.82,.55,-.55,.82)*p*vec2(.59,1.19));
     float b=dot(grass+speck,vec3(.22,.55,.23));
     vec3 loam=vec3(.096,.077,.054)*(.27+2.75*b);
     vec3 turf=mix(grass,speck,.33)*vec3(.66,.79,.8);
     vec3 bed=vec3(.082,.092,.078)*(.25+b*2.5);
     vec3 ground=mix(bed,mix(loam,turf,smoothstep(.02,.12,h+b*.05)),smoothstep(-.068,.016,h));
     float leaf=sin(4.*p.y+3.*p.x+sin(p.x*7.))+sin(3.3*p.x-1.2*p.y);
     ground*=sun*(.84+.23*leaf)*mix(.58,1.14,smoothstep(.02,.31,h));
     float fade=smoothstep(4.25,8.05,max(-p.y,abs(p.x)*.68));
     vec3 d=samplePoint-cameraPosition;
     float k=length(d.xz);
     vec2 farRay=d.xz/k;
     vec2 eyeOffset=cameraPosition.xz-vec2(0.,4.58);
     float a=dot(eyeOffset,farRay);
     float dist=sqrt(1024.+a*a-dot(eyeOffset,eyeOffset))-a;
     vec2 hit=eyeOffset+dist*farRay;
     float arc=atan(hit.x,-hit.y);
     vec2 field=vec2(.575+arc/(1.94+.98*max(0.,abs(arc)-.48)),.5+((cameraPosition.y+d.y*dist/k-1.39)/32.+.143)/1.12);
     ground=mix(ground,texture2D(forest,field).rgb,fade);
     gl_FragColor=vec4(ground,1.);
     #include <colorspace_fragment>
   }`
 })
 const soil=new T.Mesh(bank,material)
 soil.renderOrder=8
 soil.name='Moss and shingle';soil.userData.noReflect=true
 scene.add(soil)
 if(!model.pools.some(p=>!p.dry))return
 const rand=rng(2294),rock=new T.IcosahedronGeometry(1,0)
 const xyz=[],col=[],indices=[],P=rock.attributes.position,c=new T.Color()
 // Schist is vertex-coloured without UV seams or flat normals. Reuse each
 // of its twelve corners across the five faces that meet there.
 const corners=[],faces=[],lookup=new Map()
 for(let i=0;i<P.count;i++){
   const key=[P.getX(i),P.getY(i),P.getZ(i)].join(',')
   if(!lookup.has(key)){lookup.set(key,corners.length);corners.push(i)}
   faces.push(lookup.get(key))
 }
 rock.dispose()
 function stone(x,y,z,r){
   const a=rand()*6.28,skew=rand()*.46-.23
   const sx=r*(.94+.78*rand()),sy=r*(.33+.57*rand()),sz=r*(.61+.45*rand())
   const l=rand(),shade=(.45+.79*rand())*(y<0?.75:1)
   c.setRGB(.15+.11*l,.153+.072*l,.145+.037*l)
   const moss=y>-.033&&rand()<.36
   const offset=xyz.length/3
   for(const face of faces)indices.push(offset+face)
   for(const j of corners){
     const u=P.getX(j),v=P.getY(j),w=P.getZ(j)
     const n=.93+.19*sin(9*u+5*v+7.3*w+3*a),dx=u*n*sx,dz=w*n*sz
     const yy=sy*(v*n+u*skew)
     xyz.push(x+dx*cos(a)-dz*sin(a),y+yy-.15*sy,z+dz*cos(a)+dx*sin(a))
     const light=shade*max(.055,.3+.59*v+.24*(u*cos(a)-w*sin(a)))
     const coat=moss&&v>.4
     col.push(c.r*light*(coat?.43:1),c.g*light*(coat?.65:1),c.b*light*(coat?.18:1))
   }
 }
 const spots=compact?4800:10300
 for(let i=0;i<spots;i++){
   const x=rand()*5.7-2.85,z=rand()*4.3-2.05,y=height(x,z)
   if(y>.052||y<-.29&&rand()<.78)continue
   if(y>-.027&&cos(4*x+5*z)+sin(7*x-3*z)<-.29)continue
   stone(x,y,z,.008+rand()**3*(y<-.096?.042:.063))
 }
 for(let j=0;j<160;j++){
   const x=rand()*5-2.5,z=rand()*3.8-1.82,y=height(x,z)
   if(y>.07||y<-.053||cos(3.7*x+6*z)+sin(4*x-3*z)<.15)continue
   stone(x,y-.01,z,.047+.145*rand()**2)
 }
 if(!xyz.length)return
 const stones=new T.BufferGeometry()
 stones.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 stones.setAttribute('color',new T.Float32BufferAttribute(col,3))
 stones.setIndex(indices)
 const scatter=new T.Mesh(stones,new T.MeshBasicMaterial({vertexColors:true}))
 scatter.userData.noReflect=true;scatter.name='Schist gravel'
 scene.add(scatter)
}
