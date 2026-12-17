// Bake the broad sky occlusion once per layout. The posts, roof, joinery
// and dining setting each get one channel so the construction can reverse.
// The tight contacts under individual feet are part of the furniture.
function shelterMap(T,low,d,p,spec){
 const n=!p?1:low?128:256
 const pixels=new Uint8Array(n*n*4)
 const dx=(d.x1-d.x0)/n,dz=(d.z1-d.z0)/n
 function shade(channel,x,z,width,depth,radius,strength){
  const a=width*.5,b=depth*.5,rr=radius*radius
  const i0=Math.max(0,Math.floor((x-a-radius-d.x0)/dx)),i1=Math.min(n,Math.ceil((x+a+radius-d.x0)/dx))
  const j0=Math.max(0,Math.floor((z-b-radius-d.z0)/dz)),j1=Math.min(n,Math.ceil((z+b+radius-d.z0)/dz))
  for(let j=j0;j<j1;j++){
   const v=Math.max(0,Math.abs(d.z0+(j+.5)*dz-z)-b)
   for(let i=i0;i<i1;i++){
    const u=Math.max(0,Math.abs(d.x0+(i+.5)*dx-x)-a)
    const f=Math.max(0,1-(v*v+u*u)/rr)
    const k=4*(j*n+i)+channel
    pixels[k]+=Math.round((255-pixels[k])*strength*f*f*f)
   }
  }
 }
 if(p&&spec){
  const {x,z}=p,{width:w,depth:h,seats}=spec
  // The roof is open over the western pergola. Its shadow stays diffuse
  // and spatially separate from the sharp, moving sunlight cast by slats.
  shade(1,x+.29,z,Math.max(.6,w-2.7),h-1.68,2.38,.32)
  for(const a of [p.x0+.143,p.x1-.143])for(const b of [p.z0+.154,p.z1-.154]){
   shade(0,a,b,.162,.172,.33,.30)
   shade(0,a,b,.178,.21,.104,.36)
  }
  const wall=p.z0+.023-(h<3.6?.32:0),bench=Math.min(4.25,Math.max(2.44,w*.565))
  shade(2,x,wall,w-.3,.072,.7,.27)
  shade(2,x,wall+.368,bench-.16,.54,.69,.31)
  shade(2,x,wall+.368,bench,.59,.17,.43)
  if(w>5.2&&h>=4)shade(2,p.x0+.337,p.z1-.638,.24,.24,.38,.32)
  const count=Math.ceil(seats/2),length=Math.min(w-1.6,Math.max(1.26,count*.63+.14))
  const centre=z+(h<4.2?.1:0)
  shade(3,x,centre,length-.28,.58,.95,.36)
  for(let i=0;i<seats;i++){
   const near=i%2===0,row=near?count:seats-count
   const pitch=Math.min(.675,(length-.14)/row)
   const u=x+(Math.floor(i/2)-(row-1)*.5)*pitch
   const v=centre+(near?1:-1)*(.687+.039*Math.sin(i*3.8))
   shade(3,u,v,.23,.21,.47,.29)
   for(const side of [-1,1])for(const leg of [-1,1])
    shade(3,u+side*.222,v+leg*.224,0,0,.156,.19)
  }
 }
 const map=new T.DataTexture(pixels,n,n,T.RGBAFormat)
 map.magFilter=T.LinearFilter
 map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true
 map.needsUpdate=true
 return map
}

// Saw-cut the terrace in world metres. Short boards on the pool edge
// terminate against the coping. The top plane doubles as the datum.
export function deck({T,layout,plan,group,tex,low}){
 const d=layout.deck,p=layout.pool,timber=plan.paving==='timber'
 const tileX=timber?3.6:1.20,tileZ=timber?.154:.6
 const gap=timber?.0045:.0035
 const blocks=[]
 let seed=18
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function piece(l,r,b,t){
  if(r-l<gap*2||t-b<gap*2)return
  blocks.push({x:(l+r)*.5,z:(b+t)*.5,w:r-l-gap,h:t-b-gap,shade:(timber?.66:.87)+rand()*(timber?.32:.13),at:.12*rand()+.67*(b-d.z0)/(d.z1-d.z0)})
 }
 for(let z=d.z0,row=0;z<d.z1;z+=tileZ,row++)for(let x=d.x0-(timber?row%4*.87:0);x<d.x1;x+=tileX){
  const l=Math.max(x,d.x0),r=Math.min(x+tileX,d.x1),b=z,t=Math.min(z+tileZ,d.z1)
  if(!p||l>=p.x1||r<=p.x0||b>=p.z1||t<=p.z0){piece(l,r,b,t);continue}
  piece(l,p.x0,b,t);piece(p.x1,r,b,t)
  if(b<p.z0)piece(Math.max(l,p.x0),Math.min(r,p.x1),b,p.z0)
  if(t>p.z1)piece(Math.max(l,p.x0),Math.min(r,p.x1),p.z1,t)
 }
 const geo=new T.BoxGeometry()
 const occlusion=shelterMap(T,low,d,layout.pavilion,plan.pavilion)
 const amount=new T.Vector4()
 const lip=p?new T.Vector4(p.x,p.z,(p.x1-p.x0)*.5+.28,(p.z1-p.z0)*.5+.28):new T.Vector4()
 const reveal={value:0}
 const mat=new T.MeshStandardMaterial({
  color:timber?0xb99066:0xe3e5e4,roughness:timber?.66:.46,
  map:tex(timber?'brown_planks_08.webp':'/architecture/house/materials/Travertine009-diff.webp',timber?.26:.42,timber?.85:.42),
  normalMap:timber?tex('brown_planks_08-n.webp',.51,.51,true):tex('/agency-home/showcase/tex/limestone-nrm.webp',1,1,true),
  normalScale:new T.Vector2(timber?.34:.38,timber?.34:.38)
 })
 mat.onBeforeCompile=shader=>{
  shader.uniforms.shadeMap={value:occlusion}
  shader.uniforms.shadeAmount={value:amount}
  shader.uniforms.copingBox={value:lip}
  shader.uniforms.copingRise=reveal
  shader.uniforms.terrace={value:new T.Vector4(d.x0,d.z0,1/(d.x1-d.x0),1/(d.z1-d.z0))}
  shader.vertexShader='varying vec2 pavingPoint, pavingEdge;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   vec3 board=(instanceMatrix*vec4(position,1.)).xyz;
   pavingPoint=board.xz;
   pavingEdge=position.xz;
   vec2 planeUv = abs(normal.y)>.7 ? board.xz : vec2(board.x+board.z,board.y);
   vMapUv=(mapTransform*vec3(planeUv,1.)).xy + vec2(instanceColor.r*17.,instanceColor.g*26.);
   vNormalMapUv=(normalMapTransform*vec3(planeUv,1.)).xy+vec2(instanceColor.r*17.,instanceColor.g*26.);
  `)
  if(!timber)shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec3 bedding=texture2D(map,vMapUv).rgb;
   vec3 mineral=texture2D(map,vMapUv.yx*1.62).rgb;
   diffuseColor.rgb*=mix(bedding,mineral,.45)*vec3(.92,1.065,1.29);
  `)
  // The 41 mm coping is too fine to resolve in the small texture. Use
  // exact distance from its perimeter, including around outside corners.
  shader.fragmentShader=`
   varying vec2 pavingPoint,pavingEdge;
   uniform sampler2D shadeMap;
   uniform vec4 terrace,shadeAmount,copingBox;
   uniform float copingRise;
  `+shader.fragmentShader.replace('#include <aomap_fragment>',`
   #include <aomap_fragment>
   // Footprints below a pixel are area-filtered to keep terrace joints
   // steady when moving the eye along the paving.
   vec2 wall=.5-abs(pavingEdge);
   vec2 pixel=max(fwidth(pavingEdge),vec2(.00001));
   vec2 joint=(1.-smoothstep(vec2(0.),vec2(.0045,.007)+pixel,wall))*min(vec2(1.),vec2(.004,.006)/pixel);
   float edgeShade=1.-.255*max(joint.x,joint.y);
   reflectedLight.directDiffuse*=edgeShade;
   reflectedLight.indirectDiffuse*=edgeShade;
   vec4 sky=1.-shadeAmount*texture2D(shadeMap,(pavingPoint-terrace.xy)*terrace.zw);
   vec2 edge=max(abs(pavingPoint-copingBox.xy)-copingBox.zw,0.);
   float rim=copingRise/(1.+dot(edge,edge)*970.);
   float access=max(.14,sky.r*sky.g*sky.b*sky.a*(1.-rim));
   reflectedLight.indirectDiffuse*=access;
   reflectedLight.indirectSpecular*=mix(.22,1.,access);
   reflectedLight.directDiffuse*=1.-.31*rim;
  `)
 }
 mat.customProgramCacheKey=()=>timber?'boards':'stone'
 const mesh=new T.InstancedMesh(geo,mat,blocks.length)
 mesh.receiveShadow=mesh.castShadow=true;mesh.frustumCulled=false;group.add(mesh)
 const matrix=new T.Matrix4(),tint=new T.Color()
 for(let i=0;i<blocks.length;i++){
  const b=blocks[i]
  mesh.setColorAt(i,tint.setScalar(b.shade))
 }
 const grout=new T.MeshStandardMaterial({color:timber?0x392c22:0x6e665a,roughness:.93})
 const bed=new T.Group()
 group.add(bed)
 function slab(x0,x1,z0,z1){
  if(x1<=x0||z1<=z0)return
  const m=new T.Mesh(new T.BoxGeometry(x1-x0,.14,z1-z0),grout)
  m.position.set((x0+x1)/2,-.122,(z0+z1)/2)
  m.receiveShadow=true;bed.add(m)
 }
 if(p){
  slab(d.x0,p.x0,d.z0,d.z1);slab(p.x1,d.x1,d.z0,d.z1)
  slab(p.x0,p.x1,d.z0,p.z0);slab(p.x0,p.x1,p.z1,d.z1)
 }else slab(d.x0,d.x1,d.z0,d.z1)
 let last
 return {dispose(){occlusion.dispose()},update(t,b,evening,progress=1){
  const stage=(a,c)=>T.MathUtils.smoothstep(progress,a,c)
  amount.set(stage(.22,.33),stage(.39,.55),stage(.49,.64),stage(.66,.8))
  reveal.value=p?.57*stage(.38,.52):0
  if(last===b)return
  last=b;bed.position.y=-.18*(1-Math.min(1,b*5))
  for(let i=0;i<blocks.length;i++){
   const q=blocks[i],f=Math.min(1,Math.max(0,(b-q.at)*5))
   const rise=1-(1-f)**3
   matrix.makeScale(q.w,.061,q.h*rise).setPosition(q.x,-.0305-.093*(1-rise),q.z)
   mesh.setMatrixAt(i,matrix)
  }
  mesh.instanceMatrix.needsUpdate=true
 }}
}
