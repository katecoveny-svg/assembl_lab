// The basin is surrounded by nested folds of granite. All distances are
// metres. Each fold has its own silhouette, catchments and exposed spurs.
const TAU=2*Math.PI
const mix=(a,b,t)=>a+(b-a)*t
const sat=x=>Math.min(1,Math.max(0,x))
function smooth(x){x=sat(x);return x*x*(3-2*x)}
function hash(i,j) {
  let h=Math.imul(i,113693809)+Math.imul(j,154458517)
  h=Math.imul(h^(h>>>13),1274126177)
  return ((h^(h>>>16))>>>0)/4294967296
}
function noise(x,y,mask=65535) {
  const i=Math.floor(x),j=Math.floor(y),f=smooth(x-i),g=smooth(y-j)
  return mix(mix(hash(i&mask,j&mask),hash(i+1&mask,j&mask),f),
             mix(hash(i&mask,j+1&mask),hash(i+1&mask,j+1&mask),f),g)
}
function broken(x,y) {
  return noise(x,y)+.5*noise(2.17*x,2.17*y)+.26*noise(x*4.4,y*4.4)+.11*noise(9.81*x,9.81*y)-.935
}

function cirrusMap(T) {
  const size=192,data=new Uint8Array(size*size*4)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=i/size,v=j/size,k=4*(j*size+i)
    const n=f=>noise(u*f,v*f,f-1)
    const a=n(4),b=n(8),c=n(16),d=n(32),e=n(64),f=n(128)
    data[k]=255*(.43*a+.26*b+.16*c+.09*d+.04*e+.02*f)
    data[k+1]=255*(.42*c+.29*d+.19*e+.1*f)
    data[k+2]=255*(.53*e+.47*f)
    data[k+3]=255*hash(i,j)
  }
  const tex=new T.DataTexture(data,size,size)
  tex.wrapT=tex.wrapS=T.RepeatWrapping
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}

// A small periodic relief field stores gradients, local sky visibility and
// weathering. The same rock is sampled along and across drainage at two scales.
// Mipmapping filters the relief with distance without blurring the silhouette.
function reliefMap(T) {
  const n=256,field=new Float32Array(n*n),data=new Uint8Array(4*n*n)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=i/n,y=j/n
    const u=x+.092*noise(x*4,y*4,3)+.026*noise(x*16,y*16,15)
    const v=y+.098*noise(x*4+2,y*4+3,3)
    // Long joint sets end in small talus fans, with diagonal cross fractures.
    const r=1-Math.abs(2*noise(u*8,v*8,7)-1)
    const a=1-Math.abs(2*noise((u+.5*v)*16,v*16,15)-1)
    const b=1-Math.abs(2*noise(u*32,v*32,31)-1)
    const c=1-Math.abs(2*noise((u+v)*64,v*64,63)-1)
    const height=r*(1+.36*a)+.35*a+.29*b+.15*c+.06*noise(x*128,y*128,127)
    field[i+n*j]=height
    data[4*(i+n*j)+3]=255*sat(height*.47)
  }
  const h=(x,y)=>field[(x&255)+n*(y&255)]
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const p=4*(i+j*n)
    const u=(h(i-1,j)-h(i+1,j))*1.85,v=(h(i,j-1)-h(i,j+1))*1.7
    data[p]=255*sat(.5+.5*u);data[p+1]=255*sat(.5+.5*v)
    const sky=4*h(i,j)-h(i-5,j)-h(i+5,j)-h(i,j+6)-h(i,j-6)
    data[p+2]=255*sat(.76+.27*sky)
  }
  const tex=new T.DataTexture(data,n,n)
  tex.wrapT=tex.wrapS=T.RepeatWrapping
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}

const output=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
const atmosphere=`
 uniform float dusk,clock;
 uniform vec3 sun;
 uniform sampler2D noiseField;
 varying vec3 world;
 vec3 pair(vec3 a,vec3 b){return mix(a,b,dusk);}
 float sat(float x){return clamp(x,0.,1.);}
 vec3 haze(float warm){
   return pair(mix(vec3(1.23,1.36,1.51),vec3(2.25,1.85,1.41),warm),
               mix(vec3(.91,.35,.238),vec3(1.93,.54,.174),warm));
 }`
const skyVertex=`
 varying vec3 world;
 void main(){
   world=(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`
const skyFragment=atmosphere+`
 void main(){
   vec3 ray=normalize(world-cameraPosition);
   float height=max(.001,ray.y);
   float aim=sat(dot(ray,sun));
   float toward=pow(sat(dot(ray.xz,normalize(sun.xz))),4.);
   float thickness=1.-exp(-pow(height,.87)*4.8);
   vec3 blue=pair(vec3(.018,.161,.436),vec3(.026,.056,.173));
   vec3 shade=pair(vec3(.1,.408,.763),vec3(.153,.134,.271));
   vec3 gradient=mix(haze(toward),shade,thickness);
   gradient=mix(gradient,blue,1.-exp(-height*3.9));
   vec3 glow=pair(vec3(1.,.843,.582),vec3(1.,.44,.153));
   gradient+=glow*(.69*pow(aim,11.)+3.1*pow(aim,185.));
   // A high, wind-stretched layer, with finer cross-grain ice streaks.
   vec2 uv=vec2(ray.x-.36*ray.z,ray.z+.36*ray.x)*vec2(.09,.172)/(height+.07);
   uv+=vec2(.123+.00059*clock,.37);
   vec2 drift=texture2D(noiseField,uv*.64).rg-.5;
   vec2 high=texture2D(noiseField,uv+drift*.105).rg;
   vec2 fine=texture2D(noiseField,uv*vec2(1.13,3.11)+drift*.096).rg;
   float mass=.57*high.x+.21*fine.x+.13*high.y+.09*fine.y;
   float veil=smoothstep(.517,.76,mass)*smoothstep(.045,.197,height);
   vec3 ice=pair(vec3(2.,2.02,2.04),vec3(.62,.218,.181));
   gradient=mix(gradient,ice+glow*aim*aim*.62,veil*.48);
   gradient+=glow*(22.*smoothstep(.999977,.999994,aim));
   gl_FragColor=vec4(gradient,1.);
`+output

const rockVertex=`
 attribute vec3 geology;
 varying vec3 world,vFacet,vStone;
 varying vec2 vBed;
 void main(){
   vBed=uv;vFacet=normal;vStone=geology;
   world=(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`
const rockFragment=atmosphere+`
 uniform sampler2D granite,relief;
 varying vec3 vFacet,vStone;
 varying vec2 vBed;
 void main(){
   vec3 ray=world-cameraPosition;
   float distanceToEye=length(ray);
   vec3 geometric=normalize(cross(dFdx(world),dFdy(world)));
   vec3 normal=normalize(vFacet);
   if(dot(normal,ray)>0.)normal=-normal;
   // Project fractures into the local tangent plane of the rock, so every
   // buttress changes with the sun and reads equally well from a reflection.
   vec3 tangent=normalize(vec3(-world.z,0.,world.x));
   vec3 uphill=normalize(cross(normal,tangent));
   if(uphill.y<0.)uphill=-uphill;
   vec2 warp=texture2D(noiseField,vBed*.002).rg-.5;
   vec2 bed=vec2(vBed.x-.15*vBed.y,vBed.y);
   vec4 face=texture2D(relief,bed*vec2(.006,.0029)+warp*.14);
   vec4 scree=texture2D(relief,(bed+vBed.yx*vec2(.21,-.12))*vec2(.039,.025)+warp*.14);
   vec2 slope=(face.rg-.5)*1.39+(scree.rg-.5)*1.15;
   vec3 n=normalize(mix(normal,geometric,.21)+slope.x*tangent+slope.y*uphill);
   vec3 joint=texture2D(granite,bed*.013+warp*.19).rgb;
   float ledge=.54*face.a+.26*scree.a+.20*vStone.y;
   float warm=smoothstep(.26,.74,ledge+.31*warp.x);
   vec3 tint=mix(vec3(.107,.081,.069),vec3(.414,.277,.183),warm);
   tint*=.6+joint*1.48;
   float shelf=smoothstep(.48,.92,n.y);
   float scrub=smoothstep(.475,.68,texture2D(noiseField,vBed*.053).r+.49*warp.y);
   tint=mix(tint,vec3(.085,.091,.042),scrub*shelf*.75);
   float occlusion=(.28+.72*vStone.x)*(.21+.79*face.b)*(.64+.36*scree.b);
   vec3 irradiance=pair(vec3(1.62,1.35,1.069),vec3(1.57,.424,.145));
   vec3 ambient=pair(vec3(.257,.324,.498),vec3(.093,.119,.207));
   float direct=sat(dot(n,sun));
   float spill=smoothstep(-.16,.19,dot(normal,sun)-.47*(1.-vStone.x));
   tint*=.40+.75*smoothstep(.19,.8,scree.a*.54+face.a*.29+vStone.y*.17);
   vec3 color=tint*(ambient*occlusion+irradiance*direct*spill*mix(.24,1.,occlusion));
   float toward=pow(sat(dot(normalize(ray),sun)),4.);
   float layer=vStone.z;
   vec3 dust=pair(vec3(.301,.204,.144),vec3(.326,.119,.067));
   vec3 air=pair(vec3(.166,.226,.352),vec3(.055,.071,.151));
   float low=1.-smoothstep(2.,162.,world.y);
   float optical=distanceToEye*.000503+.117*layer+.185*low;
   float haze=1.-exp(-optical);
   vec3 atmosphereColor=mix(air,dust,sat(.52*low*(1.-layer)+.073+.21*toward));
   color=mix(color,atmosphereColor,haze);
   color+=pair(vec3(.073,.051,.029),vec3(.198,.07,.028))*toward;
   gl_FragColor=vec4(color,1.);
`+output

// Shoulder heights in angular space leave a saddle over the low point
// of the butterfly roof and a second, wider pass beyond the pool.
const peaks=[
 [-180,.163],[-173,.182],[-169,.158],[-164,.117],[-158,.165],[-155,.193],[-146,.273],[-135,.281],[-130,.295],[-109,.219],[-88,.304],
 [-73,.241],[-60,.342],[-52,.303],[-46,.36],[-39,.324],[-31,.273],
 [-22,.312],[-13,.234],[-3,.213],[9,.146],[19,.195],[34,.237],[47,.31],
 [66,.234],[78,.25],[92,.121],[109,.176],[129,.277],[150,.161],[158,.184],[162,.224],[166,.239],[171,.216],[174,.217],[180,.163]
]
function grade(theta) {
  const x=theta*360/TAU
  for(let i=1;i<peaks.length;i++){
    if(x>peaks[i][0])continue
    const [lo,a]=peaks[i-1],[hi,b]=peaks[i]
    return mix(a,b,(x-lo)/(hi-lo))
  }
  return peaks[0][1]
}

function mountains(T,low){
  const pos=[],uv=[],stone=[],tri=[],seam=[]
  function belt(cols,rows,foot,width,scale,seed) {
    // Every horizontal frequency is periodic in 1 km. Match an integer
    // number of periods and weld the shading normals at the 360° join.
    const circumference=1000*Math.round(TAU*(foot+width*.82)/1000)
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const index=pos.length/3
      if(i===0)seam.push([index,index+cols])
      const a=i/cols*TAU-Math.PI,t=j/rows
      const dx=Math.sin(a),dz=-Math.cos(a)
      // Vary the watershed independently of the horizon. A ridge that
      // feeds a drainage fan remains traceable down the whole elevation.
      const w=broken(dx*3.28+seed,dz*3.28)
      const theta=a+(.043*Math.sin(a*5+seed)+.014*w)*(1-t)
      const x=Math.sin(theta),z=-Math.cos(theta)
      const u=x+seed,v=z
      const ridge=broken(x*5.2+seed,z*5.2)
      const drift=noise(x*9+seed,z*9+t*2.12)
      const fault=(freq,angle,offset)=>{
        const a=theta+angle*t+.047*drift+.083*ridge*(.36+t)
        const d=noise(Math.cos(a)*freq+seed+offset+t*.7,Math.sin(a)*freq+t*.47)
        return 1-Math.abs(2*d-1)
      }
      const spur=fault(8.2,.121,3)
      const gully=fault(28.7,.044,27)
      const ravine=fault(63,.022,15)
      const chip=broken(u*54.74+drift,v*54.74+2.1*t)
      const rib=.47*spur+.34*gully+.19*ravine
      const base=foot+width*.129*w
      const radius=base+width*(t+.163*(.5-rib)+.024*chip)
      const slope=seed===17?grade(a):seed===7?.203+.104*ridge:.151+.146*ridge
      const peak=slope*(foot+width)*scale
      const h=Math.pow(t,1.23)*peak*(1+(.355-.186*smooth((t-.74)*3.85))*(rib-.51)+.091*chip+.197*ridge)
      const y=h-4+(.25+2.18*seed/28)*hash(i%cols,j)
      pos.push(x*radius,y,z*radius)
      uv.push(i/cols*circumference,t*width*.36+y*.37)
      stone.push(sat(.02+1.1*rib),sat(chip+.5),seed===7?1:seed===17?.5:0)
      if(i<cols&&j<rows){
        const next=index+cols+1
        tri.push(index,index+1,next,next,index+1,next+1)
      }
    }
  }
  belt(low?416:568,low?3:5,941,415,.933,7)
  belt(low?584:904,low?10:15,392,440,.927,17)
  belt(low?340:552,low?8:12,106,216,.585,28)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('geology',new T.Float32BufferAttribute(stone,3))
  g.setIndex(tri);g.computeVertexNormals()
  const normals=g.attributes.normal,left=new T.Vector3(),right=new T.Vector3()
  for(const [a,b] of seam){
    left.fromBufferAttribute(normals,a).add(right.fromBufferAttribute(normals,b)).normalize()
    normals.setXYZ(a,left.x,left.y,left.z);normals.setXYZ(b,left.x,left.y,left.z)
  }
  return g
}

const outside=(x,z)=>Math.hypot(Math.max(0,Math.abs(x)-10),Math.max(0,z-11,-8-z))
function elevation(x,z){
  const d=outside(x,z)
  if(d<2.4)return -.025
  return -.025+smooth((d-2.4)*.25)*Math.min(2.8,.032*d)*(.43+broken(x*.064,z*.064))
}
// Shade the undersides and sunward lee of stones and scrub even beyond the
// architectural shadow map. Encoded linearly and sampled only by the soil.
function groundContact(T){
  const n=384,data=new Uint8Array(n*n).fill(255)
  function mark(x,z,size,strength){
    const u=4*x+n*.5-.5,v=4*z+n*.5-.5
    const r=Math.max(1,size*4)
    for(let j=Math.max(0,Math.floor(v-r));j<=Math.min(n-1,v+r);j++)
      for(let i=Math.max(0,Math.floor(u-r));i<=Math.min(n-1,u+r);i++){
        const q=((u-i)**2+(v-j)**2)/(r*r)
        if(q<1)data[i+n*j]*=1-strength*(1-q)*(1-q)
      }
  }
  const map=new T.DataTexture(data,n,n,T.RedFormat)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return {mark,map}
}
function basin(T,low,gravel,rock,field,contact){
  const pos=[],uv=[],col=[],tri=[]
  const apron=[.03,.33,1,1.7,2.4,4,6,8,11,15,19,24,31,43,60,81,106,190,355]
  const xx=[...apron.map(v=>-10-v).reverse(),-10,-5.98,3.98,10,...apron.map(v=>10+v)]
  const zz=[...apron.map(v=>-8-v).reverse(),-8,2.82,7.58,11,...apron.map(v=>11+v)]
  for(let j=0;j<zz.length;j++)for(let i=0;i<xx.length;i++){
    const x=xx[i],z=zz[j],n=pos.length/3
    pos.push(x,elevation(x,z),z);uv.push(x,z)
    const shade=(.56+.44*smooth(outside(x,z)*1.25))*(.87+.19*noise(.241*x,.241*z))
    col.push(shade,shade*.94,shade*.86)
    if(i+1===xx.length||j+1===zz.length||x===-5.98&&z===2.82)continue
    const next=n+xx.length
    tri.push(n,next,n+1,n+1,next,next+1)
  }
  // Sample the actual triangles; a height function alone leaves objects
  // suspended when it varies faster than the coarse outer terrain grid.
  contact.surface=(x,z)=>{
    const i=xx.findIndex(v=>v>x)-1,j=zz.findIndex(v=>v>z)-1
    const a=(x-xx[i])/(xx[i+1]-xx[i]),b=(z-zz[j])/(zz[j+1]-zz[j])
    const n=(j*xx.length+i)*3+1,s=n+3*xx.length
    return a+b<1?pos[n]*(1-a-b)+pos[n+3]*a+pos[s]*b:
      pos[s+3]*(a+b-1)+pos[n+3]*(1-b)+pos[s]*(1-a)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(tri);g.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({map:gravel,roughness:.94,vertexColors:true})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.stone={value:rock}
    shader.uniforms.field={value:field}
    shader.uniforms.localOcclusion={value:contact.map}
    shader.fragmentShader='uniform sampler2D stone,field,localOcclusion;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 sand=texture2D(map,vMapUv*.74).rgb;
      vec3 dirt=texture2D(stone,vMapUv*.047).rgb;
      float small=texture2D(field,vMapUv*.395).a;
      float gritShadow=smoothstep(.05,.79,small);
      vec3 trail=texture2D(map,vMapUv*.21+vec2(.38,.66)).rgb;
      vec3 mineral=texture2D(stone,vMapUv*.192).rgb;
      float crust=smoothstep(.12,.43,mineral.r*.65+dirt.r*.35);
      vec3 grit=mix(sand,trail,.28+crust*.22);
      vec3 detail=texture2D(field,vMapUv*.014).rgb;
      vec3 brush=texture2D(field,vMapUv*.115).rgb;
      float range=length(vMapUv);
      float fleck=smoothstep(.31,.73,brush.b*.53+detail.r*.21+.26*detail.b);
      float gritShade=mix(.62,1.29,fleck);
      float stains=smoothstep(.25,.75,detail.r*.55+brush.r*.45);
      float scrub=smoothstep(.53,.64,detail.g*.24+brush.r*.48+brush.b*.28);
      vec3 desert=grit*(.22+1.23*dirt.r+.72*mineral.r)*gritShade;
      desert*=mix(vec3(.64,.46,.37),vec3(1.34,1.15,.97),stains);
      float cover=smoothstep(12.,26.,range);
      desert=mix(desert,vec3(.052,.059,.019),scrub*cover*.83);
      desert*=(1.-.48*cover)*(.76+.43*gritShadow);
      float occlusion=texture2D(localOcclusion,vMapUv/96.+.5).r;
      diffuseColor.rgb*=desert*mix(occlusion,1.,smoothstep(43.,47.,range));


    `)
  }
  const mesh=new T.Mesh(g,mat)
  mesh.name='Decomposed granite and sand';mesh.receiveShadow=true
  return mesh
}

function scree(T,low,rock,contact){
  let seed=118128
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const faces=[new T.TetrahedronGeometry(1),new T.IcosahedronGeometry(1),new T.IcosahedronGeometry(1,1)]
  const vertices=[],normals=[],uv=[],tints=[]
  const p=new T.Vector3(),v=[p.clone(),p.clone(),p.clone()]
  const e1=p.clone(),e2=p.clone(),n=p.clone()
  function cobble(x,z,r){
    if(outside(x,z)<r*1.1)return
    const ground=contact.surface(x,z)-r*.088
    if(r>.09){
      contact.mark(x,z,r*1.42,.89)
      contact.mark(x-r*.43,z-r*.39,r*1.22,.62)
    }
    const shape=faces[r<.088?0:r<.71?1:2].attributes.position
    const angle=rand()*TAU,s=Math.sin(angle),c=Math.cos(angle)
    const width=r*(.57+rand()*.38),height=r*(.33+rand()*.56)
    const tint=.59+rand()*.61,w=rand()*12,lean=(rand()-.5)*.36
    for(let i=0;i<shape.count;i+=3){
      for(let j=0;j<3;j++){
        p.fromBufferAttribute(shape,i+j)
        const f=.81+.33*noise(w+p.x*3.62,p.z*2.35+p.y*.36)
        const a=p.x*f*r,b=p.z*f*width
        v[j].set(c*a-s*b,Math.min(height*.68,p.y*f*height)+lean*a,c*b+s*a)
      }
      e1.subVectors(v[1],v[0]);e2.subVectors(v[2],v[0])
      n.crossVectors(e1,e2).normalize()
      for(const q of v){
        p.copy(q).normalize().lerp(n,.72).normalize()
        vertices.push(x+q.x,ground+q.y,z+q.z)
        normals.push(p.x,p.y,p.z)
        uv.push(w+q.x*.41+q.y*.23,w+q.z*.44-q.y*.31)
        const ao=tint*(.32+.68*smooth(q.y/height+.15))
        tints.push(ao,ao*.92,ao*.89)
      }
    }
  }
  function fall(distance,r){
    const a=rand()*TAU
    const m=(10+distance)/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)))
    const x=m*Math.cos(a),z=m*Math.sin(a)+1.5
    cobble(x,z,r)
    for(let i=0;i<4;i++)cobble(x+(rand()-.5)*2.7*r,z+(rand()-.5)*2.7*r,r*(.14+.47*rand()))
  }
  for(let j=0;j<(low?19:33);j++)fall(1.3+rand()*3.9,.24+rand()*.91)
  for(let j=0;j<(low?14:34);j++)fall(7+rand()**2*40,.9+rand()**2*2.4)
  for(let j=0;j<(low?72:176);j++)fall(.05+rand()**1.46*5.8,.037+.088*rand())
  for(const g of faces)g.dispose()
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  const mat=new T.MeshStandardMaterial({map:rock,vertexColors:true,roughness:.87})
  const mesh=new T.Mesh(g,mat)
  mesh.name='Granite fragments';mesh.receiveShadow=mesh.castShadow=true
  return mesh
}

// Low clumps of saltbush and creosote on the alluvial fans. Every crown is
// volumetric. Weathering breaks the edge of the canopy at fragment scale.
function scrubBelt(T,low,contact,uniforms){
  let seed=4917341
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const pos=[],col=[],tri=[],center=[]
  function crown(x,z,r,tone){
    if(outside(x,z)<3.75)return
    const y=contact.surface(x,z)-r*.045
    const h=r*(.52+.64*rand()),a=rand()*TAU,n=5
    const index=pos.length/3
    pos.push(x,y+h,z)
    col.push(tone,1,1);center.push(x,y+h*.48,z,r)
    contact.mark(x,z,r*1.62,.96)
    contact.mark(x-r*.65,z-r*.42,r*1.91,.69)
    for(let j=0;j<n;j++){
      const angle=a+j*TAU/n
      const dx=r*Math.sin(angle),dz=r*Math.cos(angle)
      const k=.78+.36*rand()
      pos.push(x+dx*k,y+h*(.43+.31*rand()),z+dz*k,x+dx*.88,y-h*.21,z+dz*.88)
      col.push(tone,.41+.26*rand(),0,tone,.025,0)
      center.push(x,y+h*.48,z,r, x,y+h*.48,z,r)
      const p=index+1+j*2,q=index+1+(j+1)%n*2
      tri.push(index,p,q,p,p+1,q,q,p+1,q+1)
    }
  }
  for(let i=0;i<(low?141:221);i++){
    const a=rand()*TAU,d=16+rand()**1.42*57
    const x=d*Math.cos(a),z=d*Math.sin(a),r=(.22+.74*rand())*(.77+d*.014)
    const tone=rand()
    for(let j=0;j<4;j++){
      const radius=r*(.33+.71*rand())
      crown(x+r*3.7*(rand()-.5),z+r*2.9*(rand()-.5),radius,tone)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('stem',new T.Float32BufferAttribute(center,4))
  g.setAttribute('bud',new T.Float32BufferAttribute(col,3))
  g.setIndex(tri)
  const mat=new T.ShaderMaterial({uniforms,
    side:T.DoubleSide,forceSinglePass:true,
    vertexShader:'attribute vec3 bud;attribute vec4 stem;varying vec4 origin;varying vec3 c;'+skyVertex.replace('world=','c=bud;origin=stem;world='),
    fragmentShader:atmosphere+`
      varying vec3 c;
      varying vec4 origin;
      void main(){
        vec3 p=world;
        vec3 q=(p-origin.xyz)/origin.w;
        vec2 st=vec2(dot(q.xz,normalize(vec2(-origin.z,origin.x))),q.y)+origin.xz*.23;
        vec3 cluster=texture2D(noiseField,st*1.51).rgb;
        vec3 leaf=texture2D(noiseField,st*.67+q.zy*.25).gba;
        float cover=dot(cluster,vec3(.27,.14,.16))+dot(leaf,vec3(.17,.07,.19));
        vec2 radial=st-origin.xz*.23;
        float depth=dot(radial,radial)+.25*radial.y;
        float edge=.245+.43*smoothstep(.02,.81,depth)+.29*smoothstep(.63,1.,c.y);
        if(cover<edge)discard;
        vec3 light=pair(vec3(1.26,1.19,.97),vec3(.38,.218,.159));
        vec3 tone=mix(vec3(.067,.077,.036),vec3(.161,.133,.07),c.x);
        vec3 brush=light*tone*(.12+c.y*.84)*(.19+2.9*smoothstep(.35,.77,cover));
        brush*=.74+.5*sat(dot(q,sun));
        brush=mix(brush,pair(vec3(.319,.253,.193),vec3(.118,.058,.063)),.37*smoothstep(13.,76.,length(p)));
        gl_FragColor=vec4(brush,1.);
    `+output})
  const mesh=new T.Mesh(g,mat)
  mesh.name='Creosote scrub'
  return mesh
}

export function desert({T,group,low,tex}){
  const rock=tex('rock_face_03.webp'),gravel=tex('sandy_gravel.webp')
  const field=cirrusMap(T),relief=reliefMap(T),contact=groundContact(T)
  const uniforms={dusk:{value:0},clock:{value:0},sun:{value:new T.Vector3(16,20,12).normalize()},
    noiseField:{value:field},granite:{value:rock},relief:{value:relief}}
  const sky=new T.Mesh(new T.SphereGeometry(1570,32,16),
    new T.ShaderMaterial({uniforms,vertexShader:skyVertex,fragmentShader:skyFragment,
      side:T.BackSide,depthWrite:false}))
  sky.name='High cirrus';sky.frustumCulled=false;sky.renderOrder=20
  const range=new T.Mesh(mountains(T,low),
    new T.ShaderMaterial({uniforms,vertexShader:rockVertex,fragmentShader:rockFragment,side:T.DoubleSide}))
  range.name='Ribbed granite ridges'
  group.add(sky,range,basin(T,low,gravel,rock,field,contact),scree(T,low,rock,contact),scrubBelt(T,low,contact,uniforms))
  return {
    update(t,evening=0){
      uniforms.clock.value=t
      uniforms.dusk.value=evening
      uniforms.sun.value.set(16,20-18*evening,12).normalize()
    },
    dispose(){field.dispose();relief.dispose();contact.map.dispose()}
  }
}
