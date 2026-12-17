import * as T from 'three'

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

export function environment(canvas){
 const low=matchMedia('(pointer:coarse)').matches||innerWidth<780
 const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(44,innerWidth/innerHeight,.045,1800)
 scene.background=new T.Color(0xc3d8e0);scene.fog=new T.FogExp2(0xc6d7dc,.009)
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.shadowMap.autoUpdate=false
 const sun=new T.DirectionalLight(0xffe2be,3)
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-13,right:13,top:12,bottom:-12,near:.5,far:65})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.mapSize.setScalar(low?1024:2048)
 sun.shadow.bias=-.00019;sun.shadow.normalBias=.017;sun.shadow.radius=2.2
 const hemi=new T.HemisphereLight(0xe4f2ff,0xf2c39a,.72)
 scene.add(sun,sun.target,hemi)
 const assets='/agency-home/pavilion/assets/',textures=new Map(),loader=new T.TextureLoader(),requests=[]
 let dirty=true
 function shadow(){dirty=true;renderer.shadowMap.needsUpdate=true}
 function tex(file,x=1,y=1,linear=false){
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
 const night=new T.Color(0x526285),sunset=new T.Color(0xffaa64)
 function light(evening){
  sun.position.set(-26,20-evening*17.2,12)
  sun.color.set(0xffe3be).lerp(sunset,evening)
  sun.intensity=3.25-evening*2.65
  scene.environmentIntensity=.8-.66*evening
  hemi.color.set(0xdcecff).lerp(night,evening)
  hemi.intensity=.71-.39*evening
  scene.fog.color.set(0xc6d7dc).lerp(night,evening)
  renderer.toneMappingExposure=1+.14*evening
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
 return {T,sun,renderer,scene,camera,low,reduced,shadow,tex,assets,resize,dispose,light,ready:()=>Promise.all(requests),dirty:()=>{const d=dirty;dirty=false;return d}}
}
