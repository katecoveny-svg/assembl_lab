// Indirect diffuse light in the fixed room, evaluated at the fragment's
// position. No UV atlas or camera image. A normal offset keeps probes out
// of the surface, including the furniture, when looking along the floor.
import * as T from 'three'
const X=128,Y=32,Z=80
const chunk=/* glsl */`
{
  vec3 point = cameraPosition - (vec4(vViewPosition,0.)*viewMatrix).xyz;
  vec3 N = normalize((vec4(normal,0.)*viewMatrix).xyz);
  vec3 p = point + .091*N;
  vec3 ijk = (p+vec3(7.,0.,8.))/vec3(14.,3.,8.);
  float blend = roomLights.x*(1.-smoothstep(-.16,.22,point.z));
  vec4 probes = texture(roomGrid,ijk);
  float centre = clamp(probes.r*1.78-.13,.24,1.12);
  float bounce = dot(probes.ba,roomLights.yz);
  vec3 toSea=normalize(vec3(clamp(point.x,-4.1,4.1)-point.x,1.86-point.y,.3-point.z));
  float facing=.47+.53*max(0.,dot(N,toSea));
  float diffuse=.64+.78*facing*probes.g;
  vec3 secondary = min(1.32,centre*diffuse)*vec3(.98,1.,1.02)
    + bounce*vec3(1.10,.67,.38);
  vec3 R=reflect(normalize(point-cameraPosition),N);
  float span=-point.z/max(.024,R.z);
  vec2 opening=point.xy+R.xy*span;
  float w=max(.025,material.roughness*span*.39);
  float window=1.-smoothstep(-w,w,max(abs(opening.x)-6.7,abs(opening.y-1.42)-1.43));
  float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
  float glaze=(1.-material.roughness)*(1.-material.roughness);
  vec3 F=material.specularColor+grazing*(1.-material.specularColor);
  vec3 reflected=window*step(.0,R.z)*glaze*roomLights.w*vec3(.8,.95,1.)*F;
  reflectedLight.indirectDiffuse *= mix(vec3(1.),secondary,blend);
  reflectedLight.indirectSpecular += blend*reflected*centre;
}
`
function grid(bytes,x,y,z){
  const t=new T.Data3DTexture(bytes,x,y,z)
  t.minFilter=t.magFilter=T.LinearFilter
  t.needsUpdate=true
  return t
}
export function lighting(scene,invalidate){
  const roomGrid={value:grid(new Uint8Array([149,88,0,0]),1,1,1)}
  const roomLights={value:new T.Vector4(0,0,0,0)}
  let active=false
  const registered=new WeakSet()
  function apply(m){
    if(!m?.isMeshStandardMaterial||m.transparent||registered.has(m))return
    registered.add(m)
    const compose=m.onBeforeCompile,key=m.customProgramCacheKey()
    m.customProgramCacheKey=()=>key+'-coastal-irradiance'
    m.onBeforeCompile=function(shader,renderer){
      compose.call(this,shader,renderer)
      const target='#include <aomap_fragment>'
      if(!shader.fragmentShader.includes(target))return
      Object.assign(shader.uniforms,{roomGrid,roomLights})
      shader.fragmentShader='uniform highp sampler3D roomGrid;\nuniform vec4 roomLights;\n'
        +shader.fragmentShader.replace(target,target+'\n'+chunk)
    }
  }
  scene.traverse(o=>apply(o.material))
  // The daylight grid refines an already navigable room. Slow or unsupported
  // decoders, data-saving clients and interrupted downloads use direct light.
  async function load(){
    if(!globalThis.DecompressionStream||navigator.connection?.saveData)return
    const controller=new AbortController()
    const cutoff=setTimeout(()=>controller.abort(),20000)
    let bytes
    try{
      const response=await fetch(new URL('./daylight.bin',import.meta.url),{priority:'low',signal:controller.signal})
      if(!response.ok||!response.body)return
      const stream=response.body.pipeThrough(new DecompressionStream('deflate'))
      bytes=new Uint8Array(await new Response(stream).arrayBuffer())
    }finally{clearTimeout(cutoff)}
    if(bytes.length!==X*Y*Z*4)return
    const old=roomGrid.value
    roomGrid.value=grid(bytes,X,Y,Z)
    old.dispose();active=true
    performance.mark('coastal-irradiance')
    invalidate()
  }
  const ready=load().catch(()=>{})
  function update(s,slab){
    apply(slab)
    const i=s.light
    roomLights.value.set(active&&!s.mode?1:0,i===0?1.13:0,i===1?1.63:0,[1.45,.46,.91][i])
  }
  update.ready=ready
  return update
}
