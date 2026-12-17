// Estimate local sky visibility from the finished architecture. Rasterise
// opaque triangles once in metres, then read widening neighbourhoods from
// the mip chain. No screen-space passes or per-frame geometry uploads.
function occupancy(T,nodes,centre,size,n){
 const ny=Math.ceil(n*5.6/size), scale=n/size, layer=n*ny
 const voxels=new Uint8Array(n*layer)
 const ox=n*.5-centre.x*scale, oz=n*.5-centre.z*scale
 const {min,max,abs,ceil}=Math
 const instance=new T.Matrix4(),world=new T.Matrix4()
 function fill(attr,index,matrix){
  const a=attr.array,idx=index?.array,e=matrix.elements
  const count=idx?idx.length:attr.count
  const xyz=new Float32Array(a.length)
  for(let k=0;k<a.length;k+=3){
   const x=a[k],y=a[k+1],z=a[k+2]
   xyz[k]=(x*e[0]+y*e[4]+z*e[8]+e[12])*scale+ox
   xyz[k+1]=(x*e[1]+y*e[5]+z*e[9]+e[13])*scale
   xyz[k+2]=(x*e[2]+y*e[6]+z*e[10]+e[14])*scale+oz
  }
  for(let i=0;i<count;i+=3){
   let a=idx?idx[i]*3:i*3,b=idx?idx[i+1]*3:a+3,c=idx?idx[i+2]*3:a+6
   if(max(xyz[a+1],xyz[b+1],xyz[c+1])<.024*scale)continue
   // Start slices along the shorter of the two edges, particularly
   // important on the long slender battens of the canopy.
   const ab=max(abs(xyz[b]-xyz[a]),abs(xyz[b+1]-xyz[a+1]),abs(xyz[b+2]-xyz[a+2]))
   const ac=max(abs(xyz[c]-xyz[a]),abs(xyz[c+1]-xyz[a+1]),abs(xyz[c+2]-xyz[a+2]))
   const bc=max(abs(xyz[c]-xyz[b]),abs(xyz[c+1]-xyz[b+1]),abs(xyz[c+2]-xyz[b+2]))
   if(bc<ab&&bc<ac){const j=a;a=c;c=j}
   else if(ac<ab){const j=c;c=b;b=j}
   const x=xyz[a],y=xyz[a+1],z=xyz[a+2]
   const dx=xyz[b]-x,dy=xyz[b+1]-y,dz=xyz[b+2]-z
   const ex=xyz[c]-x,ey=xyz[c+1]-y,ez=xyz[c+2]-z
   const rows=max(1,ceil(max(ab,ac,bc)*1.1))
   const span=max(abs(dx),abs(dy),abs(dz))*1.1
   for(let j=0;j<=rows;j++){
    const u=j/rows,l=max(1,ceil(span*(1-u))),step=(1-u)/l
    const ax=x+u*ex,ay=y+u*ey,az=z+u*ez
    for(let k=0;k<=l;k++){
     const v=k*step,X=ax+dx*v,Y=ay+dy*v,Z=az+dz*v
     if(X>=0&&Y>=0&&Z>=0&&X<n&&Y<ny&&Z<n)
      voxels[(X|0)+(Y|0)*n+(Z|0)*layer]=255
    }
   }
  }
 }
 for(const root of nodes){
  root.updateMatrixWorld(true)
  root.traverse(o=>{
   const p=o.geometry?.attributes.position
   if(!o.isMesh||!p||o.material?.transparent||!o.material?.isMeshStandardMaterial||p.isInterleavedBufferAttribute)return
   if(o.isInstancedMesh){
    for(let i=0;i<o.count;i++){
     o.getMatrixAt(i,instance)
     fill(p,o.geometry.index,world.multiplyMatrices(o.matrixWorld,instance))
    }
   }else fill(p,o.geometry.index,o.matrixWorld)
  })
 }
 const tex=new T.Data3DTexture(voxels,n,ny,n)
 tex.format=T.RedFormat
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.generateMipmaps=true;tex.needsUpdate=true
 return {tex,uv:new T.Vector3(1/n,1/ny,1/n),scale:new T.Vector4(ox,0,oz,scale)}
}

// One repeatable, filtered sample for microscopic variations in gloss.
// All colour work stays in linear light, before the shared tone mapper.
function poreMap(T){
 const d=new Uint8Array(128*128*4)
 let seed=319
 for(let i=0;i<d.length;i++)d[i]=(seed=Math.imul(seed,1664525)+1013904223>>>0)>>>24
 const t=new T.DataTexture(d,128,128)
 t.wrapT=t.wrapS=T.RepeatWrapping
 t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true
 return t
}
const declarations=`
uniform highp sampler3D roomField;
uniform vec4 cellOrigin;
uniform vec3 cellUV;
uniform vec4 roomBounds;
uniform float roomAmount;
uniform sampler2D poreMap;
`
const ambient=`{
 vec3 occN=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
 vec3 cell=worldFinish*cellOrigin.w+cellOrigin.xyz;
 vec3 roomUV=cell*cellUV;
 vec3 inside=min(roomUV,1.-roomUV);
 float mask=roomAmount*smoothstep(0.,.039,min(inside.x,inside.z));
 float nearShade=textureLod(roomField,(cell+occN*1.25)*cellUV,.42).r;
 float midShade=textureLod(roomField,(cell+occN*2.62)*cellUV,1.78).r;
 float farShade=textureLod(roomField,(cell+occN*5.2)*cellUV,3.03).r;
 float shadowing=mask*min(.64,.43*nearShade+.69*midShade+.85*farShade);
 vec2 roomEdge=roomBounds.zw-abs(worldFinish.xz-roomBounds.xy);
 float cover=smoothstep(-1.0,1.9,min(roomEdge.x,roomEdge.y))*mask;
 cover*=1.-smoothstep(2.88,3.27,worldFinish.y)*smoothstep(.25,.9,occN.y);
 float ceiling=mix(.94,1.,smoothstep(-.7,.3,occN.y));
 vec3 skyAccess=(1.-shadowing)*mix(vec3(1.),vec3(.73,.705,.68)*ceiling,cover);
 reflectedLight.indirectDiffuse*=skyAccess;
 reflectedLight.indirectSpecular*=mix(vec3(1.),skyAccess,.66);
 reflectedLight.directDiffuse*=1.-shadowing*.16;
 reflectedLight.directSpecular*=1.-shadowing*.26;}
`
const types={
 wood:`
   vec4 grain=texture2D(poreMap,vMapUv*vec2(1.7,5.5))-.5;
   float streak=clamp(dot(diffuseColor.rgb,vec3(.26,.67,.07))-.25,-.25,.5);
   diffuseColor.rgb*=1.+.08*grain.x+.15*streak;
   roughnessFactor=clamp(roughnessFactor+.17*grain.y-.18*streak,.29,.83);
 `,
 stone:`
   vec3 grainPoint=worldFinish*4.6;
   vec4 pits=texture2D(poreMap,grainPoint.xz+grainPoint.y*vec2(.59,.71))-.5;
   float bite=max(0.,pits.r-.19);
   roughnessFactor=clamp(roughnessFactor+.19*pits.g+.5*bite,.24,.87);
   diffuseColor.rgb*=1.-.55*bite+.067*pits.b;
 `,
 alloy:`
   vec2 brushed=vec2((worldFinish.x+worldFinish.z)*1.6,worldFinish.y*13.);
   float scuff=texture2D(poreMap,brushed).r-.5;
   roughnessFactor=clamp(roughnessFactor+.2*scuff,.17,.87);
 `
}
function surfaceType(mat){
 const name=mat.map?.name||mat.map?.image?.src||''
 if(/veneer|cedar|charred|planks|deck\.webp/.test(name))return 'wood'
 if(/Travertine|limestone|concrete/.test(name))return 'stone'
 return mat.metalness>.42?'alloy':'plain'
}
export function daylight({T,low}){
 const pores=poreMap(T),field={value:null},bounds={value:new T.Vector4()},amount={value:1}
 const size={value:null},offset={value:null},seen=new WeakSet()
 function install(mat){
  if(!mat?.isMeshStandardMaterial||seen.has(mat)||mat.transparent)return
  seen.add(mat)
  const kind=surfaceType(mat),before=mat.onBeforeCompile
  const key=mat.customProgramCacheKey()+'-visibility-1-'+kind
  mat.customProgramCacheKey=()=>key
  mat.onBeforeCompile=function(shader,renderer){
   before.call(this,shader,renderer)
   Object.assign(shader.uniforms,{roomField:field,roomBounds:bounds,cellOrigin:offset,cellUV:size,roomAmount:amount,poreMap:{value:pores}})
   shader.fragmentShader=declarations+shader.fragmentShader
    .replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     vec3 worldFinish=cameraPosition-vViewPosition*mat3(viewMatrix);
     ${types[kind]||''}`)
    .replace('#include <aomap_fragment>','#include <aomap_fragment>\n'+ambient)
  }
  mat.needsUpdate=true
 }
 return {
  bake(objects,floors,pavilion,desert=false){
   const p=pavilion||{x:0,z:0,x0:0,x1:0,z0:0,z1:0}
   const width=p.x1-p.x0,depth=p.z1-p.z0
   bounds.value.set(p.x,p.z,width*.5,depth*.5)
   const n=desert?(low?160:240):(low?128:192)
   const grid=occupancy(T,objects,desert?{x:0,z:1.3}:p,desert?20:Math.max(width+2.6,depth+3,8),n)
   field.value?.dispose()
   field.value=grid.tex;size.value=grid.uv;offset.value=grid.scale
   for(const root of [...objects,...floors])root.traverse(o=>install(o.material))
  },
  progress(q){amount.value=T.MathUtils.smoothstep(q,.65,.90)},
  dispose(){field.value?.dispose();pores.dispose()}
 }
}
