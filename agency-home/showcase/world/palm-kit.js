import * as T from '/assets/vendor/three/three.module.min.js'

// The same studio daylight probe used elsewhere in the Lab. Keep a single
// equirectangular source and let Three produce the rough reflection levels.
function radiance(buffer){
 const input=new Uint8Array(buffer)
 const header=new TextDecoder().decode(input.subarray(0,180)).match(/-Y (\d+) \+X (\d+)\n/)
 if(!header)throw Error('Unsupported daylight probe')
 const h=+header[1],w=+header[2]
 let i=header.index+header[0].length
 if(w!==512||h!==256)throw Error('Unexpected daylight probe size')
 const scan=new Uint8Array(w*4),out=new Uint16Array(w*h*4)
 for(let y=0;y<h;y++){
  if(input[i++]!==2||input[i++]!==2||256*input[i++]+input[i++]!==w)throw Error('Bad HDR row')
  for(let c=0;c<4;c++){
   let j=c*w
   while(j<(c+1)*w){
    const tag=input[i++]
    if(!tag)throw Error('Bad HDR run')
    if(tag>128){const n=tag-128;scan.fill(input[i++],j,j+n);j+=n}
    else{scan.set(input.subarray(i,i+tag),j);i+=tag;j+=tag}
   }
  }
  for(let x=0;x<w;x++){
   const offset=((h-y-1)*w+x)*4, gain=Math.pow(2,scan[3*w+x]-136)
   for(let c=0;c<3;c++)out[offset+c]=T.DataUtils.toHalfFloat(Math.min(35,scan[c*w+x]*gain))
   out[offset+3]=15360
  }
 }
 const probe=new T.DataTexture(out,w,h,T.RGBAFormat,T.HalfFloatType)
 probe.minFilter=probe.magFilter=T.LinearFilter
 probe.mapping=T.EquirectangularReflectionMapping;probe.needsUpdate=true
 return probe
}

export { RoundedBoxGeometry } from '/assets/vendor/three/addons/geometries/RoundedBoxGeometry.js'
export { mergeGeometries } from '/assets/vendor/three/addons/utils/BufferGeometryUtils.js'
import {pool} from '/showrooms/grounds/pool.mjs?v=sun3'

export function environment({canvas,low,reduced,coast=false}){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(53,innerWidth/innerHeight,.045,1800)
 scene.background=new T.Color(0xc3d8e0);scene.fog=new T.FogExp2(0xe7c79f,coast?.009:.0012)
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.shadowMap.autoUpdate=false
 const sun=new T.DirectionalLight(0xffe2be,3)
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:.5,far:65})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.mapSize.setScalar(low?1536:2048)
 sun.shadow.bias=-.00019;sun.shadow.normalBias=.017;sun.shadow.radius=2.2
 const hemi=new T.HemisphereLight(0xe4f2ff,0xf2c39a,.72)
 scene.add(sun,sun.target,hemi)
 const assets=new URL('../../pavilion/assets/',import.meta.url).pathname,textures=new Map(),loader=new T.TextureLoader(),requests=[]
 let dirty=true
 function shadow(){dirty=true;renderer.shadowMap.needsUpdate=true}
 function tex(file,x=1,y=1,linear=false){
  file=file.replace('/agency-home/showcase/',new URL('../',import.meta.url).pathname)
  const key=[file,x,y,linear].join('|')
  if(textures.has(key))return textures.get(key)
  const url=file.startsWith('/')?file:assets+file
  let texture
  requests.push(new Promise(resolve=>{
   texture=loader.load(url,()=>{shadow();resolve()},undefined,()=>{console.warn('Material unavailable',url);resolve()})
  }))
  texture.name=file
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(x,y)
  if(!linear)texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=Math.min(low?4:8,renderer.capabilities.getMaxAnisotropy())
  textures.set(key,texture)
  return texture
 }
 requests.push(fetch(assets+'pavilion-daylight-512.hdr').then(r=>r.arrayBuffer()).then(data=>{
  scene.environment=radiance(data);scene.environmentRotation.y=.7;shadow()
 }).catch(()=>{hemi.intensity=1.3;shadow()}))
 const night=new T.Color(0x534557),sunset=new T.Color(0xff9c59)
 const blueHour=new T.Color(0x847997),bounce=new T.Color(0xd29d82)
 function light(evening){
  if(!coast){
   // Rake light through the open pavilion. The mountain shader, pool and
   // cached shadow map all follow this same physical direction.
   sun.position.set(11,13.55-11.3*evening,16.5)
   sun.color.set(0xffd697).lerp(sunset,evening)
   sun.intensity=5.06-4.4*evening
   scene.environmentIntensity=.63-.465*evening
   hemi.color.set(0xb7d7ff).lerp(blueHour,evening)
   hemi.groundColor.set(0xffc89f).lerp(bounce,evening)
   hemi.intensity=.72-.30*evening
   scene.fog.color.set(0xf3ccaa).lerp(night,evening)
   renderer.toneMappingExposure=1.05+.19*evening
   shadow()
   return
  }
  sun.position.set(-26,20-evening*17.2,12)
  sun.color.set(0xffebcd).lerp(sunset,evening)
  sun.intensity=3.25-evening*2.65
  scene.environmentIntensity=.84-.665*evening
  hemi.color.set(0xdcecff).lerp(night,evening)
  hemi.intensity=.71-.39*evening
  scene.fog.color.set(0xc6d7dc).lerp(night,evening)
  renderer.toneMappingExposure=1+.22*evening
  shadow()
 }
 light(0)
 function resize(w,h,scale){
  const ratio=scale??Math.min(devicePixelRatio||1,low?1.85:1.75,Math.sqrt((low?1050000:2420000)/(w*h)))
  renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false)
  camera.aspect=w/h;camera.updateProjectionMatrix()
  shadow()
 }
 function dispose(){
  scene.environment?.dispose();sun.shadow.dispose()
  textures.forEach(tex=>tex.dispose());renderer.dispose()
 }
 const swatch=new T.Color(0xe86732)
 return {swatch,T,sun,renderer,scene,camera,low,reduced,shadow,tex,assets,resize,dispose,light,ready:()=>Promise.all(requests),dirty:()=>{const d=dirty;dirty=false;return d}}
}

// The continuous terrazzo walk wraps around an open pool shell.
export function court(ctx){
 const {group,tex,low}=ctx
 const basin=pool({...ctx,layout:{pool:{x:-1,z:5.2,x0:-5.7,x1:3.7,z0:3.1,z1:7.3}},
  plan:{pool:{length:9.4,width:4.2,depth:1.52}}})
 // This enclosed courtyard shelters the pool from wind. Attenuate only
 // the ambient swells before the shared shader adds the three touch wakes.
 const water=basin.surface.material
 const sheltered=source=>source.replace(/(for\(int i=0;i<3;i\+\+\)\{\s*float t=clock-wakes)/,'v*=.39;\n    $1')
 water.vertexShader=sheltered(water.vertexShader)
 water.fragmentShader=sheltered(water.fragmentShader)
  // Bunch refracted sunlight beneath each passing crest. Match the
  // speed, phase and decay of the shared surface displacement. At rest
  // the uniform branches skip this calculation for the whole pool.
  .replace('float direct=diffuse*lit',`
    for(int j=0;j<3;j++){
     float age=clock-wakes[j].z;
     if(age>0. && age<5.){
      float ray=length(entry.xz-wakes[j].xy)-1.24*age;
      float amp=exp(-5.8*ray*ray-.62*age)*smoothstep(0.,.12,age);
      float crest=amp*sin(19.*ray);
      lace+=min(1.,d)*.43*crest/(1.-.55*crest);
     }
    }
    lace=max(-.9,lace);
    float direct=diffuse*lit`)
  .replace('clamp(st,.001,.999),.24','clamp(st,.001,.999),-.35')
  .replace('vec3(.782,.226,.184)','vec3(.682,.231,.254)')
  .replace('vec3(.006,.086,.127)','vec3(.009,.085,.094)')
  .replace('vec3(.002,.035,.071)','vec3(.004,.031,.049)')
 // A planar reflection is sampled in world space. Reuse its original
 // projection through small camera movements on mobile. Changing light,
 // zoom, fabric, size or a substantial move must re-render immediately.
 const {surface}=basin
 const reflect=surface.onBeforeRender
 const eye=new T.Vector3(),orientation=new T.Quaternion(),lens=new T.Matrix4(),fabric=new T.Color()
 let stale=true,lastTime=-1,lastDusk=-1
 function invalidate(){stale=true;basin.invalidate()}
 if(low)surface.onBeforeRender=(renderer,scene,camera)=>{
  const t=water.uniforms.clock.value,e=water.uniforms.evening.value
  if(!stale&&e===lastDusk&&fabric.equals(ctx.swatch)&&!renderer.shadowMap.needsUpdate&&
    t>=lastTime&&t-lastTime<.08&&lens.equals(camera.projectionMatrix)&&
    eye.distanceToSquared(camera.position)<.0004&&
    Math.abs(orientation.dot(camera.quaternion))>.999985)return
  reflect(renderer,scene,camera)
  stale=false;lastDusk=e;lastTime=t;fabric.copy(ctx.swatch)
  eye.copy(camera.position);orientation.copy(camera.quaternion);lens.copy(camera.projectionMatrix)
 }
 const area=(x0,x1,z0,z1,inside=false)=>{
  const w=x1-x0,d=z1-z0
  const tiling=inside?1.15:1.45
  const n=Math.ceil(w/tiling),m=Math.ceil(d/tiling)
  const rock=tile[+inside]
  const mesh=new T.InstancedMesh(slab,rock,n*m)
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
   const x=x0+(i+.5)*w/n,z=z0+(j+.5)*d/m
   const v=.935+.065*Math.sin(x*40+z*113)
   const mat=new T.Matrix4().makeScale(w/n-.004,.145,d/m-.004).setPosition(x,-.0725,z)
   mesh.setMatrixAt(i*m+j,mat)
   mesh.setColorAt(i*m+j,new T.Color(v,v*.995,v*.98))
  }
  mesh.receiveShadow=true;group.add(mesh)
  const fill=new T.Mesh(slab,joint)
  fill.position.set((x0+x1)/2,-.083,(z0+z1)/2)
  fill.scale.set(w,.15,d);fill.receiveShadow=true;group.add(fill)
 }
 const tile=[false,true].map(inside=>{
  const material=new T.MeshStandardMaterial({
   color:inside?0xe9e1dc:0xefe9de,roughness:inside?.39:.62,
   map:tex('/architecture/house/materials/Travertine009-diff.webp',1,1),
   normalMap:tex('/agency-home/showcase/tex/limestone-nrm.webp',1,1,true),
   normalScale:new T.Vector2(.32,.32)
  })
  material.onBeforeCompile=shader=>{
   shader.uniforms.patioDusk=water.uniforms.evening
   shader.vertexShader='varying vec2 pFloor, seam;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
     #include <uv_vertex>
     pFloor=(instanceMatrix*vec4(position,1.)).xz;
     seam=position.xz;
     vec2 cutOffset=fract(instanceColor.r*vec2(43.41,92.08));
     vMapUv=pFloor*vec2(.32,.42)+cutOffset;
     vNormalMapUv=pFloor*.83+cutOffset;
   `)
   shader.fragmentShader='uniform float patioDusk;varying vec2 pFloor, seam;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',`
     vec3 vein=texture2D(map,vMapUv).rgb;
     vec3 crossCut=texture2D(map,vMapUv.yx*1.46).rgb;
     diffuseColor.rgb*=mix(vein,crossCut,.17)*vec3(.971,1.032,1.13);
     vec2 footprint=max(vec2(.0001),fwidth(seam));
     vec2 edge=(1.-smoothstep(vec2(0.),.006+footprint,.5-abs(seam)))*min(vec2(1.),.004/footprint);
     diffuseColor.rgb*=1.-.32*max(edge.x,edge.y);
     float inset=smoothstep(-1.25,1.,-pFloor.y)*smoothstep(-8.8,-7.9,-abs(pFloor.x));
     float gap=min(8.49-abs(pFloor.x),pFloor.y+7.);
     float contact=mix(1.,.61+.39*smoothstep(.0,.55,gap),inset);
     float ledge=length(max(abs(pFloor-vec2(-1.,5.2))-vec2(4.98,2.38),0.));
     // Reflected light from the pool falls away over the travertine.
     float falloff=max(0.,1.-ledge*.64);
     totalEmissiveRadiance+=vein*vec3(.002,.021,.026)*falloff*falloff*patioDusk;
     diffuseColor.rgb*=contact*(1.-.095*inset)*mix(.62,1.,smoothstep(0.,.077,ledge));`)
   // The honed tile catches light at its cut edge. Vary the polish
   // with the mineral grain, fading the bevel out below one pixel.
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     roughnessFactor=clamp(roughnessFactor+.29*(.48-vein.g)+.13*max(edge.x,edge.y),.27,.89);
   `).replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     vec2 bevel=sign(seam)*edge;
     normal=normalize(normal+mat3(viewMatrix)*vec3(bevel.x,0.,bevel.y)*.36);
   `)
  }
  return material
 })
 const slab=new T.BoxGeometry(1,1,1),joint=new T.MeshStandardMaterial({color:0x847664,roughness:.88})
 area(-10,10,-8,0,true)
 area(-10,10,0,3.1)
 area(-10,-5.7,3.1,7.3)
 area(3.7,10,3.1,7.3)
 area(-10,10,7.3,11)
 return {surface,ripple:basin.ripple,invalidate,
  update(t,e){basin.update(t,1,e)},dispose:basin.dispose}
}
