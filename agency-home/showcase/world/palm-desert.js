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
   return pair(mix(vec3(1.22,1.38,1.45),vec3(2.25,1.85,1.41),warm),
               mix(vec3(.786,.32,.32),vec3(1.93,.54,.174),warm));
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
   vec3 blue=pair(vec3(.027,.289,.557),vec3(.026,.056,.173));
   vec3 shade=pair(vec3(.128,.61,.79),vec3(.216,.174,.382));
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
   float veil=smoothstep(.515,.72,mass)*smoothstep(.045,.197,height);
   vec3 ice=pair(vec3(2.,2.02,2.04),vec3(.62,.218,.181));
   gradient=mix(gradient,ice+glow*aim*aim*.62,veil*.65);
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
 uniform sampler2D granite;
 varying vec3 vFacet,vStone;
 varying vec2 vBed;
 void main(){
   vec3 ray=world-cameraPosition;
   float distanceToEye=length(ray);
   vec3 geometric=normalize(cross(dFdx(world),dFdy(world)));
   vec3 normal=normalize(vFacet);
   if(dot(normal,ray)>0.)normal=-normal;
   vec3 n=normalize(mix(normal,geometric,.48));
   vec2 bed=vec2(vBed.x-.48*vBed.y,vBed.y+.48*vBed.x);
   vec2 q=bed*.011;
   vec2 grain=texture2D(noiseField,q+vec2(.16,.43)).rg;
   vec3 joint=texture2D(granite,bed*.045+grain*.18).rgb;
   vec3 chips=texture2D(granite,bed*.161).rgb;
   float cleavage=grain.x*.54+grain.y*.32+vStone.y*.14;
   float exposed=smoothstep(.28,.76,cleavage);
   vec3 warm=mix(vec3(.138,.086,.066),vec3(.367,.26,.19),exposed);
   float speckle=texture2D(noiseField,q*1.34).a;
   vec3 mineral=mix(warm,joint*.91,.56)*(.57+1.22*chips.r+.21*speckle);
   vec3 tint=mix(vec3(.062,.041,.031),mineral,smoothstep(.04,.6,vStone.x));
   vec3 light=pair(vec3(.89,.69,.534),vec3(.42,.177,.118));
   vec3 ambient=pair(vec3(.28,.325,.41),vec3(.077,.11,.169));
   float direct=sat(dot(n,sun)+.092*(grain.y-.5));
   float cavity=.25+.75*smoothstep(.18,.94,vStone.x);
   // Diffuse bounce remains in the ravines. The softened horizon term
   // removes direct light where a buttress stands between sun and valley.
   float visibility=smoothstep(-.18,.29,dot(normal,sun)-.67*(1.-vStone.x));
   vec3 color=tint*cavity*(ambient+light*direct*visibility);
   float warmSide=pow(sat(dot(normalize(ray),sun)),4.);
   float layer=vStone.z;
   vec3 dust=pair(vec3(.318,.216,.162),vec3(.223,.092,.087));
   vec3 air=pair(vec3(.237,.283,.399),vec3(.081,.071,.143));
   float low=1.-smoothstep(2.,135.,world.y);
   float haze=sat(.09+.55*layer+.087*low+.076*distanceToEye/1200.);
   vec3 colourOfAir=mix(air,dust,(1.-layer)*.61+.26*low+.085*warmSide);
   color=mix(color,colourOfAir,haze);
   color+=pair(vec3(.138,.089,.061),vec3(.123,.046,.022))*warmSide;
   gl_FragColor=vec4(color,1.);
`+output

// Shoulder heights in angular space leave a saddle over the low point
// of the butterfly roof and a second, wider pass beyond the pool.
const peaks=[
 [-180,.206],[-162,.245],[-145,.158],[-130,.295],[-109,.219],[-88,.304],
 [-73,.241],[-60,.342],[-52,.303],[-46,.36],[-39,.324],[-31,.273],
 [-22,.312],[-13,.234],[-3,.213],[9,.146],[19,.195],[34,.237],[47,.31],
 [66,.234],[78,.25],[92,.121],[109,.176],[129,.277],[150,.155],[165,.231],[180,.206]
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
  const pos=[],uv=[],stone=[],tri=[]
  function belt(cols,rows,foot,width,scale,seed) {
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const index=pos.length/3
      const a=i/cols*TAU-Math.PI,t=j/rows
      const dx=Math.sin(a),dz=-Math.cos(a)
      const w=broken(dx*3.28+seed,dz*3.28)
      const theta=a+.038*Math.sin(7*a+seed)*(1-t)+.021*w*(1-t)
      const x=Math.sin(theta),z=-Math.cos(theta)
      const u=seed+Math.sin(theta)*6.37,v=Math.cos(theta)*6.37
      const radial=.51+.53*t
      const high=broken(radial*(u-seed)+seed,radial*v)
      const ridge=broken(u*.83+seed,v*.83)
      const drift=broken((u-seed)*radial*2+seed,v*radial*2)
      const fault=noise(x*16*radial+drift+seed,z*16*radial+t)
      const fold=1-Math.abs(2*fault-1)
      const ravine=1-Math.abs(2*noise(3.82*u*radial+.88*t,3.82*v*radial+drift)-1)
      const chip=broken(u*8.74*radial+drift,v*8.74*radial+2.1*t)
      const rib=.54*fold+.32*ravine+.14*chip
      const base=foot+width*.17*w
      const radius=base+width*(t+.076*(.5-rib)+.018*chip)
      const slope=seed===17?grade(a):seed===7?.196+.112*ridge:.168+.14*ridge
      const peak=slope*(foot+width)*scale
      const h=Math.pow(t,.98)*peak*(1+.135*high+.189*(rib-.44)+.081*chip+.16*ridge)
      const y=h-4.6+(.25+2.18*seed/28)*hash(i%cols,j)
      pos.push(x*radius,y,z*radius)
      uv.push((a+Math.PI)*(foot+width*.82),t*width*.24+y*.81)
      stone.push(sat(.155+.91*rib),sat(chip+.5),seed===7?1:seed===17?.5:0)
      if(i<cols&&j<rows){
        const next=index+cols+1
        tri.push(index,index+1,next,next,index+1,next+1)
      }
    }
  }
  belt(low?284:488,low?4:6,941,415,.89,7)
  belt(low?426:692,low?11:17,395,445,.858,17)
  belt(low?219:374,low?8:13,124,233,.662,28)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('geology',new T.Float32BufferAttribute(stone,3))
  g.setIndex(tri);g.computeVertexNormals()
  return g
}

const outside=(x,z)=>Math.hypot(Math.max(0,Math.abs(x)-10),Math.max(0,z-11,-8-z))
function elevation(x,z){
  const d=outside(x,z)
  if(d<2.4)return -.025
  return -.025+smooth((d-2.4)*.25)*Math.min(7,.06*d)*(.5+broken(x*.101,z*.101))
}
function basin(T,low,gravel,rock){
  const pos=[],uv=[],col=[],tri=[]
  const apron=[.03,.33,1,1.7,2.4,4,6,8,11,15,19,24,31,43,60,81,106,190,355,565]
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
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(tri);g.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({map:gravel,roughness:.94,vertexColors:true})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.stone={value:rock}
    shader.fragmentShader='uniform sampler2D stone;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 sand=texture2D(map,vMapUv*.74).rgb;
      vec3 dirt=texture2D(stone,vMapUv*.047).rgb;
      vec3 trail=texture2D(map,vMapUv*.21+vec2(.38,.66)).rgb;
      vec3 mineral=texture2D(stone,vMapUv*.192).rgb;
      float crust=smoothstep(.12,.43,mineral.r*.65+dirt.r*.35);
      vec3 grit=mix(sand,trail,.28+crust*.22);
      diffuseColor.rgb*=grit*(.48+.74*dirt.r+.43*mineral.r);

    `)
  }
  const mesh=new T.Mesh(g,mat)
  mesh.name='Decomposed granite and sand';mesh.receiveShadow=true
  return mesh
}

function scree(T,low,rock){
  let seed=118128
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const faces=[new T.TetrahedronGeometry(1),new T.IcosahedronGeometry(1),new T.IcosahedronGeometry(1,1)]
  const vertices=[],normals=[],uv=[],tints=[]
  const p=new T.Vector3(),v=[p.clone(),p.clone(),p.clone()]
  const e1=p.clone(),e2=p.clone(),n=p.clone()
  function cobble(x,z,r){
    if(outside(x,z)<r*1.1)return
    const ground=elevation(x,z)-r*.12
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

export function desert({T,group,low,tex}){
  const rock=tex('rock_face_03.webp'),gravel=tex('sandy_gravel.webp')
  const field=cirrusMap(T)
  const uniforms={dusk:{value:0},clock:{value:0},sun:{value:new T.Vector3(16,20,12).normalize()},
    noiseField:{value:field},granite:{value:rock}}
  const sky=new T.Mesh(new T.SphereGeometry(1570,32,16),
    new T.ShaderMaterial({uniforms,vertexShader:skyVertex,fragmentShader:skyFragment,
      side:T.BackSide,depthWrite:false}))
  sky.name='High cirrus';sky.frustumCulled=false;sky.renderOrder=20
  const range=new T.Mesh(mountains(T,low),
    new T.ShaderMaterial({uniforms,vertexShader:rockVertex,fragmentShader:rockFragment,side:T.DoubleSide}))
  range.name='Ribbed granite ridges'
  group.add(sky,range,basin(T,low,gravel,rock),scree(T,low,rock))
  return {
    update(t,evening=0){
      uniforms.clock.value=t
      uniforms.dusk.value=evening
      uniforms.sun.value.set(16,20-18*evening,12).normalize()
    },
    dispose(){field.dispose()}
  }
}
