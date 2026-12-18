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
  const size=128,data=new Uint8Array(size*size*4)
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
    const a=1-Math.abs(2*noise((u-v)*16,v*16,15)-1)
    const b=1-Math.abs(2*noise(u*32,v*32,31)-1)
    const c=1-Math.abs(2*noise((u+v)*64,v*64,63)-1)
    const height=r*(1+.24*a)+.34*a+.31*b+.185*c+.141*noise(x*128,y*128,127)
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
   gradient=mix(gradient,ice+glow*aim*aim*.62,veil*.285);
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
   vec3 normal=normalize(vFacet);
   if(dot(normal,ray)>0.)normal=-normal;
   // Project fractures into the local tangent plane of the rock, so every
   // buttress changes with the sun and reads equally well from a reflection.
   vec3 tangent=normalize(vec3(-world.z,0.,world.x));
   vec3 uphill=normalize(cross(normal,tangent));
   if(uphill.y<0.)uphill=-uphill;
   // A consistent rock scale in metres. Weathering follows the fall line.
   // Distant scree fades into the deposit tone before it can shimmer.
   vec2 warp=texture2D(noiseField,vBed*.002).rg-.5;
   vec2 bed=vec2(vBed.x-.31*vBed.y,vBed.y)+warp*18.;
   vec4 face=texture2D(relief,bed*vec2(.003,.0017),-.55);
   vec4 scree=texture2D(relief,(bed+bed.yx*vec2(.52,-.15625))*vec2(.016,.0114),-.93);
   float layer=vStone.z;
   // Incised drainage splits exposed slopes into shaded and sunlit ribs.
   vec2 gorge=vec2(bed.x+.34*bed.y+9.*(face.a-.51),bed.y);
   vec3 chip=texture2D(noiseField,gorge*vec2(.00484,.0022),-.37).rgb;
   vec2 drainage=texture2D(noiseField,gorge*vec2(.00197,.00054)).rg;
   float rib=drainage.x*.56+drainage.y*.23+chip.r*.21;
   float groove=smoothstep(.29,.63,rib);
   vec2 slope=(face.rg-.5)*1.51+(scree.rg-.5)*(1.26-.23*layer);
   slope.x+=.63*(groove-.5);
   vec3 n=normalize(normal+slope.x*tangent+slope.y*uphill);
   vec3 joint=texture2D(granite,bed*.0061,-.42).rgb;
   float warm=smoothstep(.15,.79,vStone.y+.21*warp.x+.44*(face.a-.5));
   vec3 tint=mix(vec3(.119,.107,.099),vec3(.365,.235,.146),warm);
   tint*=.29+joint*2.96;
   tint*=.41+.84*smoothstep(.27,.81,face.a*.43+scree.a*.57);
   tint*=mix(.51,1.32,groove)*mix(.54,1.49,smoothstep(.26,.74,chip.b));
   float occlusion=(.27+.73*vStone.x)*(.34+.66*face.b)*(.55+.45*scree.b);
   vec3 irradiance=pair(vec3(1.99,1.74,1.41),vec3(1.19,.336,.14));
   vec3 ambient=pair(vec3(.19,.262,.411),vec3(.079,.108,.184));
   // The sun reaches the outcrops first. Beneath each shelf, short
   // vertical fractures lose the direct light but keep the blue skylight.
   float exposed=smoothstep(.28,.77,groove*.24+vStone.x*.40+face.a*.36);
   float direct=sat(dot(n,sun))*mix(.29,1.05,exposed);
   float spill=smoothstep(.08,.42,dot(normal,sun)-.51*(1.-vStone.x)+.26*(groove-.5));
   vec3 color=tint*(ambient*occlusion+irradiance*direct*spill*mix(.34,1.,occlusion));
   // Fine pale dust hangs in the lower valley. The far ridge stays cool
   // even where the sun catches a spur, with a warmer horizon towards sunset.
   float toward=pow(sat(dot(ray,sun)/distanceToEye),4.);
   vec3 air=pair(vec3(.191,.294,.443),vec3(.113,.088,.181));
   vec3 dust=pair(vec3(.65,.552,.437),vec3(.298,.104,.069));
   float low=exp(-max(0.,world.y)*.0125);
   float optical=distanceToEye*.00029+.32*layer*layer+.28*low+.024*layer;
   vec3 sky=mix(air,dust,.52*low*(1.-layer*.45)+.17*toward+.025);
   color=mix(color,sky,1.-exp(-optical));
   color+=pair(vec3(.061,.052,.039),vec3(.117,.055,.033))*toward;
   gl_FragColor=vec4(color,1.);
`+output

// Shoulder heights in angular space leave a saddle over the low point
// of the butterfly roof and a second, wider pass beyond the pool.
const peaks=[
 [-180,.163],[-173,.182],[-169,.158],[-164,.117],[-158,.165],[-155,.193],[-146,.263],[-135,.251],[-130,.283],[-109,.201],[-88,.304],
 [-73,.241],[-60,.342],[-52,.303],[-46,.339],[-39,.281],[-31,.273],
 [-22,.312],[-13,.234],[-3,.213],[9,.146],[19,.195],[34,.237],[47,.31],
 [66,.234],[78,.25],[92,.121],[109,.176],[129,.277],[150,.161],[158,.184],[162,.224],[166,.239],[171,.191],[174,.203],[180,.163]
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
  function belt(cols,rows,foot,width,seed) {
    // Every horizontal frequency is periodic in 1 km. Match an integer
    // number of periods and weld the shading normals at the 360° join.
    const circumference=1000*Math.round(TAU*(foot+width*.82)/1000)
    // Cache the watershed along each azimuth. Each catchment slopes
    // laterally into the valley according to the local direction of dip.
    const layer=seed===7?1:seed===17?.5:0
    const outline=Array.from({length:cols+1},(_,i)=>{
      const a=i/cols*TAU-Math.PI
      const x=Math.sin(a),z=-Math.cos(a)
      const lift=broken(2.94*x+seed,z*2.94)
      const fold=broken(x*8.53+seed,z*8.53)
      // Long fans of pale silt separate the principal range from the
      // foreground gravel on the southern side of the site.
      const pass=1-.38*Math.pow(Math.max(0,-x*.97+z*.243),9)-.32*Math.pow(Math.max(0,x*.71-z*.704),6)
      const slope=seed===7?.011+grade(a)*.83+.059*lift
        :seed===17?.147+.11*lift+.054*fold
        :.071+.11*lift+.048*fold
      // Leave a lower gap through the western foothills and an open
      // alluvial fan to the south. The distant divide remains in view.
      const valley=layer===1?1:1-.48*Math.pow(Math.max(0,-z*.54-x*.84),12)-.59*Math.pow(Math.max(0,z*.99+x*.14),16)
      const peak=(foot+width)*pass*valley*Math.max(.018,slope)*(seed===17?.87:seed===7?.86:.84)
      const drift=.141*Math.sin(a*3.0+seed)+.05*lift+.037*fold
      return {a,peak,drift,lift,fold}
    })
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const index=pos.length/3
      if(i===0)seam.push([index,index+cols])
      const t=j/rows
      const {a,peak,drift,lift,fold}=outline[i]
      const theta=a+.65*drift*(1-t)
      const x=Math.sin(theta),z=-Math.cos(theta)
      // The 64 angular units wrap exactly at the last column. Split
      // the larger ridges into diagonal tributaries, fine near the crest.
      const u=64*i/cols+drift*t*3.6+fold*.44+noise(32*i/cols+seed,t*2.3,31)*.49
      const spur=1-Math.abs(2*noise(u*.5,t*.79+seed,31)-1)
      const gully=1-Math.abs(2*noise(2*u+.86*spur,t*2.31+seed,127)-1)
      const ravine=1-Math.abs(2*noise(4*u+gully,t*3.68+seed,255)-1)
      const chip=noise(u*8+spur,t*7.1+seed,511)-.5
      const rib=.54*spur+.31*gully+.15*ravine
      const radius=foot+width*(t+.185*lift+.096*(.5-rib))
      const h=Math.pow(t,1.32)*peak*(1+(1.03-.69*t)*(rib-.51)+.055*chip+.164*fold)
      const y=h-3+(1.3+.026*peak*t)*(hash(i%cols,j)-.5)
      pos.push(x*radius,y,z*radius)
      uv.push(i/cols*circumference,t*width*.135+y*.84)
      stone.push(sat(.04+1.28*rib),sat(.51+.31*chip+.61*fold-.31*layer),layer)
      if(i<cols&&j<rows){
        const next=index+cols+1
        tri.push(index,index+1,next,next,index+1,next+1)
      }
    }
  }
  // Nearest first, so hidden fragments on further belts fail depth.
  belt(low?416:576,low?7:10,108,226,28)
  belt(low?576:864,low?9:13,346,475,17)
  belt(low?640:960,low?5:8,775,527,7)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('geology',new T.Uint8BufferAttribute(stone.map(x=>Math.round(x*255)),3,true))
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
  // Windblown hummocks open out into overlapping alluvial fans.
  const gravel=broken(x*.151,z*.113)
  const wash=broken(x*.045+7,z*.06+8)
  const fan=broken(x*.021,z*.019)
  const berm=.34*gravel+Math.min(2.4,.085*d)*(.38+wash)
  const ridge=smooth((d-24)/82)*(1.59+5.13*fan+1.13*wash)
  return -.025+smooth((d-2.4)*.24)*(berm+smooth((d-11)/78)*(1.9+4.5*fan)+ridge)
}
// Shade the undersides and lee of stones and scrub even beyond the
// architectural shadow map. Encoded linearly and sampled only by the soil.
function groundContact(T){
  const n=512,data=new Uint8Array(n*n).fill(255)
  function mark(x,z,size,strength){
    const u=3*x+n*.5-.5,v=3*z+n*.5-.5
    const r=Math.max(1,size*3)
    for(let j=Math.max(0,Math.floor(v-r));j<=Math.min(n-1,v+r);j++)
      for(let i=Math.max(0,Math.floor(u-r));i<=Math.min(n-1,u+r);i++){
        const q=((u-i)**2+(v-j)**2)/(r*r)
        if(q<1)data[i+n*j]=Math.max(31,data[i+n*j]*(1-strength*(1-q)*(1-q)))
      }
  }
  const map=new T.DataTexture(data,n,n,T.RedFormat)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return {mark,map}
}
// The same optical depth applies to branches and to the ground they grow on.
const basinAir=`
  vec3 basinHaze(vec3 color, float range){
    vec3 dust=mix(vec3(.336,.254,.19),vec3(.113,.067,.091),dusk);
    return mix(color,dust,.58*smoothstep(18.,116.,range));
  }`
function basin(T,gravel,rock,field,contact,uniforms){
  const pos=[],uv=[],col=[],tri=[]
  const apron=[.03,.52,1.7,2.4,3.2,4,5.1,6.3,7.6,9,11,13,15,18,22,26,31,38,47,60,76,95,155,225,355]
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
    shader.uniforms.dusk=uniforms.dusk
    shader.fragmentShader='uniform float dusk; uniform sampler2D stone,field,localOcclusion;\n'+basinAir+'\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 sand=texture2D(map,vMapUv*.74).rgb;
      vec3 dirt=texture2D(stone,vMapUv*.047).rgb;
      float small=texture2D(field,vMapUv*.395).a;
      float gritShadow=smoothstep(.11,.78,small);
      vec3 trail=texture2D(map,vMapUv*.21+vec2(.38,.66)).rgb;
      vec3 mineral=texture2D(stone,vMapUv*.192).rgb;
      float crust=smoothstep(.12,.43,mineral.r*.65+dirt.r*.35);
      vec3 grit=mix(sand,trail,.28+crust*.22);
      vec3 detail=texture2D(field,vMapUv*.014).rgb;
      vec3 brush=texture2D(field,vMapUv*.115).rgb;
      float range=length(vMapUv);
      float fleck=smoothstep(.31,.73,brush.b*.53+detail.r*.21+.26*detail.b);
      float stains=smoothstep(.25,.75,detail.r*.55+brush.r*.45);
      float scrub=smoothstep(.515,.606,detail.g*.34+brush.r*.31+brush.b*.35);
      vec3 desert=grit*(.18+1.09*dirt.r+.68*mineral.r)*mix(.78,1.18,fleck);
      desert*=mix(vec3(.74,.58,.47),vec3(1.27,1.08,.89),stains);
      float cover=smoothstep(14.,38.,range);
      vec3 wash=texture2D(field,vMapUv*.0021).rgb;
      vec3 loam=mix(vec3(.189,.125,.091),vec3(.427,.324,.235),smoothstep(.28,.71,wash.r));
      desert=mix(desert,loam,cover*.45);
      desert=mix(desert,vec3(.078,.085,.042),scrub*cover*.77);
      float washEdge=smoothstep(.44,.63,wash.g*.48+detail.g*.52);
      desert*=1.-.27*cover*washEdge;
      desert*=(1.-.36*cover)*(.79+.39*gritShadow);
      // Wind carries gravel out of shallow channels. A second scale of
      // small chips gives way to darker, broken bands in the distance.
      vec4 grit2=texture2D(field,vMapUv*.124,-.28);
      float mixSand=smoothstep(.33,.57,grit2.r);
      desert*=mix(.92,1.06,mixSand);
      desert*=1.-.38*smoothstep(.586,.82,grit2.a)*mixSand;
      desert=mix(desert,vec3(.093,.081,.047),cover*.66*smoothstep(.48,.64,grit2.b));
      float occlusion=texture2D(localOcclusion,vMapUv*(3./512.)+.5).r;
      float contact=mix(occlusion,1.,smoothstep(78.,84.,range));
      diffuseColor.rgb*=desert*contact;
    `).replace('#include <opaque_fragment>',`
      outgoingLight=basinHaze(outgoingLight,range)*mix(1.,contact,.075*dusk);
      #include <opaque_fragment>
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
    const tint=.46+rand()*.53,w=rand()*12,lean=(rand()-.5)*.36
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
        p.copy(q).normalize().lerp(n,.57).normalize()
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
  for(let j=0;j<(low?63:151);j++)fall(.05+rand()**1.46*5.8,.037+.088*rand())
  for(const g of faces)g.dispose()
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('normal',new T.Int8BufferAttribute(normals.map(x=>Math.round(x*127)),3,true))
  g.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  const mat=new T.MeshStandardMaterial({map:rock,vertexColors:true,roughness:.87})
  const mesh=new T.Mesh(g,mat)
  mesh.name='Granite fragments';mesh.receiveShadow=mesh.castShadow=true
  return mesh
}

// Three kinds of woody shoot and a bunchgrass. Red records leaf exposure
// and green the outline. The mip chain averages both, keeping the finest
// silver tips attached to their stems. No downloaded vegetation textures.
function twigs(T,low) {
  const n=low?128:256,w=n*2,rg=new Uint8Array(2*w*w)
  let seed=129137
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let kind=0;kind<4;kind++){
    const u=kind%2*n,v=(kind>>1)*n
    function twig(x,y,X,Y,r,level,leaf=false){
      // Taper a capsule from the base or round both ends for a leaf.
      const dx=X-x,dy=Y-y,inv=1/Math.max(.001,dx*dx+dy*dy)
      const x0=Math.max(3,Math.floor(Math.min(x,X)-r-1)),x1=Math.min(n-4,Math.ceil(Math.max(x,X)+r+1))
      const y0=Math.max(3,Math.floor(Math.min(y,Y)-r-1)),y1=Math.min(n-4,Math.ceil(Math.max(y,Y)+r+1))
      for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
        const t=sat(((i-x)*dx+(j-y)*dy)*inv)
        const a=x-i+t*dx,b=y-j+t*dy
        const reach=leaf?4*t*(1-t):1-.47*t
        const cover=sat(.5+r*reach-Math.sqrt(a*a+b*b))
        if(cover<=0)continue
        const k=((i+u)+(j+v)*w)*2
        rg[k]=Math.min(255,rg[k]*(1-cover)+cover*level*(.78+.37*t))
        rg[k+1]+=(255-rg[k+1])*cover
      }
    }
    const scale=n/256
    if(kind===3){
      for(let j=0;j<89;j++){
        const lean=(rnd()-.5)*.896,rise=(.37+.54*rnd())*(1-2.13*lean*lean)
        const bright=97+119*rnd(),arch=.16+.44*rnd()
        let x=n*(.5+lean*.27),y=3
        for(let k=1;k<=7;k++){
          const f=k/7
          const X=n*(.5+lean*(.27+.73*f)),Y=n*rise*f*(1+arch*(1-f))
          twig(x,y,X,Y,scale*(1.56-f),bright*(.58+.63*f))
          x=X;y=Y
        }
        if(j%3===0)twig(x,y,x+lean*n*.087,y+n*.068,1.57*scale,243,true)
      }
      continue
    }
    const stems=[6,5,7][kind]
    for(let j=0;j<stems;j++){
      let x=n*.5,y=3
      const lean=(j/(stems-1)-.5)*.62+.064*(rnd()-.5)
      const rise=(.72+rnd()*.165-1.09*lean*lean)*n
      const bright=108+84*rnd()
      for(let k=1;k<=10;k++){
        const t=k/10
        const X=n*(.5+lean*(1-(1-t)**1.33)+.043*(rnd()-.5)),Y=rise*t
        twig(x,y,X,Y,(2.14-1.32*t)*scale,45+39*t)
        x=X;y=Y
        if(k<=2)continue
        for(let side=-1;side<=1;side+=2){
          const dist=(.046+.079*rnd())*(1-.61*t*t)
          const s=n*side*dist,h=n*Math.min(.93-y/n,.028+.126*rnd())
          let x1=x,y1=y
          for(let m=1;m<=6;m++){
            const a=m/6
            const x2=x+s*(a+.19*a*(1-a)),y2=y+h*a
            twig(x1,y1,x2,y2,scale*.93,88)
            const length=scale*(5+rnd()*10),tint=(.58+t*.46)*bright*(.69+.75*rnd())
            const angle=(m%2?1:-1)*(.29+rnd()*.84)+side*.34
            twig(x2,y2,x2+length*Math.sin(angle),y2+length*Math.cos(angle),scale*(.81+1.49*rnd()),tint,true)
            if(m===6)twig(x2,y2,x2+side*length*.38,y2+length*.86,scale*1.57,tint*1.26,true)
            x1=x2;y1=y2
          }
        }
      }
    }
  }
  const tex=new T.DataTexture(rg,w,w,T.RGFormat)
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}

// Open, spreading creosote and silvery saltbush. Each stem fan has its own
// lean, height and azimuth. They stay fixed in the land as the eye turns.
function scrubBelt(T,low,contact,uniforms){
  let seed=4917341
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const pos=[],col=[],tri=[],uv=[]
  function crown(x,z,r,tone,grass=false){
    const d=outside(x,z)
    if(d<(grass?.9:2.79))return
    const distance=smooth((d-7)/23)
    const burial=r*(.19+.137*distance)
    const y=contact.surface(x,z)-burial
    const h=r*(.69+.64*rand()),a=rand()*TAU,near=d<8
    const n=grass?(near?3:2):near?(low?6:8):d<28?5:4
    contact.mark(x,z,r*1.64,.65)
    contact.mark(x-h*.37,z-h*.28,r*1.14,.72)
    contact.mark(x-h*.69,z-h*.56,r*1.29,.57)
    const rows=near&&!grass?2:1
    for(let j=0;j<n;j++){
      const b=a+j*2.39996+.31*rand()
      const dx=Math.cos(b),dz=Math.sin(b),tile=grass?3:Math.floor(rand()*2+rand()*.97)
      const u=tile%2,v=tile>>1
      const reach=rand()
      const height=h*(j===0?1.23:.55+.59*rand())*(1.16-.27*reach)*(1-.21*distance*reach)
      const span=r*(1.06+rand()*.72)*(1+.23*distance)
      const lean=j===0?.054:r*(.32+.46*reach)
      const twist=(rand()-.5)*1.39
      const gain=.52+.55*rand()
      if(near)contact.mark(x+dx*lean*.72-height*.54,z+dz*lean*.72-height*.4,r*.52,.43)
      for(let k=0;k<=rows;k++){
        const t=k/rows,f=lean*(.4+t*(.89-.29*t))
        const i=pos.length/3,angle=b+twist*(t-.27)
        for(let s=0;s<=1;s++){
          const side=(s-.5)*span
          const X=x+dx*f+Math.sin(angle)*side,Z=z+dz*f-Math.cos(angle)*side
          const ground=contact.surface(X,Z)
          const base=Math.min(y,ground-burial)
          const tip=Math.max(y+height,ground+.11*r)
          pos.push(X,mix(base,tip,t),Z)
          uv.push((u+s)*.5,(v+t)*.5)
          col.push(dx*gain,dz*gain,tone,t)
        }
        if(k)tri.push(i-2,i-1,i,i,i-1,i+1)
      }
    }
  }
  // Denser drifts follow shallow washes, separated by bare, stony ground.
  for(let i=0;i<(low?216:324);i++){
    const a=rand()*TAU,d=13+rand()**1.33*75
    const x=d*Math.cos(a),z=d*Math.sin(a),r=(.23+.68*rand())*(.82+d*.009)
    const tone=rand(),num=2+Math.floor(3*rand())
    for(let j=0;j<num;j++){
      crown(x+r*3.7*(rand()-.5),z+r*2.8*(rand()-.5),r*(.49+.68*rand()),tone)
    }
  }
  // Small nurseries along the outer edge of the courtyard. Keep gaps
  // between mature shrubs and let the smaller plants spill downslope.
  for(let i=0;i<26;i++){
    const a=i*2.39996323,dx=Math.cos(a),dz=Math.sin(a)
    const r=16+rand()*9,scale=.85+rand()*.96
    for(let j=0;j<5;j++){
      const b=a+j*2.4,spread=j*.96
      crown(dx*r+spread*Math.cos(b),dz*r+spread*Math.sin(b),scale*(1-.16*j),.18+rand()*.53)
    }
  }
  // Dense ribbons of smaller golden grasses at wash edges and palm bases.
  for(let i=0;i<(low?73:128);i++){
    const a=i*2.39996323,d=i<16?38+14*Math.sin(i*41):14+rand()**1.56*36
    const x=d*Math.cos(a),z=d*Math.sin(a)
    for(let j=0;j<3;j++){
      const size=(.21+rand()*.31)*(.64+.025*d)
      crown(x+3.7*(rand()-.5),z+2.8*(rand()-.5),size,.76+.24*rand(),true)
    }
  }
  // Fringing saltbush sprawls along shallow drainages. A patch sends
  // low shoots out from one woody stool, in the local plane of the soil.
  for(let i=0;i<(low?164:234);i++){
    const a=TAU*rand(),d=25+rand()*55
    const x=d*Math.cos(a),z=d*Math.sin(a)
    const wet=noise(x*.068+6,z*.051)
    if(wet<.27)continue
    const axis=TAU*rand(),size=(.69+.76*rand())*(.8+.42*wet),tone=.17+.61*rand()
    const shoots=2+Math.floor(rand()*4)
    for(let j=0;j<shoots;j++){
      const turn=axis+j*2.39996
      const dx=Math.cos(turn),dz=Math.sin(turn)
      const offset=j===0?0:size*rand()*1.28
      const X=x+dx*offset,Z=z+dz*offset
      const width=size*(1.11+rand()*.99),height=size*(.66+rand()*.67)/(1+.42*offset)
      const angle=turn+.83*rand()
      const u=rand()<.5?0:1,v=rand()<.44?1:0
      const i0=pos.length/3
      const cant=.46*(hash(i,j)-.5)
      contact.mark(X,Z,width*.61,.56)
      contact.mark(X-.42*height,Z-.34*height,width*.49,.43)
      for(let k=0;k<4;k++){
        const t=k>>1,side=(k%2-.5)*width
        const px=X+side*Math.sin(angle)+dx*height*t*.32
        const pz=Z-side*Math.cos(angle)+dz*height*t*.32
        const h=contact.surface(px,pz)
        pos.push(px,h+height*(t*(1.+cant*side/width)-.365),pz)
        uv.push(.5*(u+k%2),.5*(v+t))
        col.push(dx,dz,tone,t)
      }
      tri.push(i0,i0+1,i0+2,i0+2,i0+1,i0+3)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Uint16BufferAttribute(uv.map(x=>Math.round(x*65535)),2,true))
  g.setAttribute('shoot',new T.Int8BufferAttribute(col.map(x=>Math.max(-127,Math.min(127,Math.round(x*127)))),4,true))
  g.setIndex(tri)
  const mat=new T.ShaderMaterial({uniforms,
    side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute vec4 shoot;
      varying vec3 world;
      varying vec2 sprig;
      varying vec4 c;
      uniform float clock;
      void main(){
        sprig=uv;c=shoot;world=position;
        float breeze=sin(.61*position.x+.27*position.z+1.36*clock);
        world.xz+=vec2(.013,.007)*breeze*c.w*c.w;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:atmosphere+basinAir+`
      uniform sampler2D twigMap;
      varying vec2 sprig;
      varying vec4 c;
      void main(){
        vec2 twig=texture2D(twigMap,sprig,-.27).rg;
        // Mip averaging thins the fine leaflets to nothing at pool distance.
        // Recover the canopy while retaining the holes between branches.
        float coverage=smoothstep(.65,3.6,length(fwidth(sprig)*vec2(textureSize(twigMap,0))));
        if(twig.g<mix(.31,.106,coverage))discard;
        float shine=twig.r/twig.g;
        vec3 tone=mix(vec3(.113,.146,.095),vec3(.291,.214,.088),c.z*c.z);
        vec3 bark=vec3(.132,.082,.046);
        vec3 tint=mix(bark,tone,smoothstep(.29,.54,shine));
        vec3 light=pair(vec3(1.5,1.34,.96),vec3(.338,.109,.037));
        vec3 diffuse=pair(vec3(.32,.44,.53),vec3(.102,.085,.137));
        float exposure=clamp(.42+dot(c.xy,sun.xz)*.56+sun.y*.35,.09,1.);
        vec3 bush=tint*(diffuse+light*exposure)*(.28+1.61*shine*shine)*(.41+.59*c.w);
        float range=length(world.xz);
        // Sky exposure brightens the tips while the lower stalks shelter
        // each other. Share the terrain's distance haze, particularly at dusk.
        float distant=smoothstep(15.,48.,range);
        float shelter=smoothstep(.3,.81,c.w);
        bush*=mix(1.,.31+.53*shelter,distant);
        bush=mix(bush,vec3(.112,.093,.063),distant*(1.-dusk)*.21);
        gl_FragColor=vec4(basinHaze(bush,range),1.);
    `+output})
  const mesh=new T.Mesh(g,mat)
  mesh.name='Creosote scrub'
  return mesh
}

export function desert({T,group,low,tex,sun}){
  const rock=tex('rock_face_03.webp'),gravel=tex('sandy_gravel.webp')
  const field=cirrusMap(T),relief=reliefMap(T),contact=groundContact(T)
  const twigMap=twigs(T,low)
  const uniforms={twigMap:{value:twigMap},dusk:{value:0},clock:{value:0},sun:{value:new T.Vector3(16,20,12).normalize()},
    noiseField:{value:field},granite:{value:rock},relief:{value:relief}}
  const sky=new T.Mesh(new T.SphereGeometry(1570,22,12),
    new T.ShaderMaterial({uniforms,vertexShader:skyVertex,fragmentShader:skyFragment,
      side:T.BackSide,depthWrite:false}))
  sky.name='High cirrus';sky.frustumCulled=false;sky.renderOrder=20
  const range=new T.Mesh(mountains(T,low),
    new T.ShaderMaterial({uniforms,vertexShader:rockVertex,fragmentShader:rockFragment,side:T.DoubleSide}))
  range.name='Ribbed granite ridges';range.renderOrder=19
  group.add(sky,range,basin(T,gravel,rock,field,contact,uniforms),scree(T,low,rock,contact),scrubBelt(T,low,contact,uniforms))
  return {
    update(t,evening=0){
      uniforms.clock.value=t
      uniforms.dusk.value=evening
      uniforms.sun.value.copy(sun.position).normalize()
    },
    dispose(){twigMap.dispose();field.dispose();relief.dispose();contact.map.dispose()}
  }
}
