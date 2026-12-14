// A local approximation to sky visibility in the rectangular coastal rooms.
// The HDR includes open sky in all directions. Reduce that ambient term
// behind the facade, leaving direct sunlight, fire and emissive lamps alone.
const applied=new WeakMap()
const fragment=`
  {
  vec3 roomP = cameraPosition - (vec4(vViewPosition,0.0)*viewMatrix).xyz;
  float inward = -roomP.z;
  float side = roomDimensions.x - abs(roomP.x);
  float back = roomDimensions.y - inward;
  float ceiling = roomDimensions.z - roomP.y;
  float inside = smoothstep(-.04,.54,inward)
    *smoothstep(-.075,.02,min(side,back))
    *smoothstep(-.045,.035,min(ceiling,roomP.y+.07));
  inside *= roomDimensions.w;
  float windowLight = 1./(1.+.087*inward*inward);
  float edge = min(min(side,back),min(ceiling,roomP.y));
  float corner = 1.-smoothstep(.015,.43,edge);
  float visibility = mix(.43, .91, windowLight) * (1.-.14*corner);
  float bounce = (1.-windowLight) * (1.-smoothstep(.04,1.65,roomP.y));
  vec3 skylight = mix(vec3(1.),vec3(1.045,1.,.92),bounce);
  reflectedLight.indirectDiffuse *= mix(vec3(1.),skylight*visibility,inside);
  reflectedLight.indirectSpecular *= mix(1.,.71+.26*windowLight,inside);
  }
`
export function roomLight(root,state){
  const size=[state.width*.5,state.length,state.height,state.cut?0:1]
  const seen=new Set()
  root.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh)return
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      if(!m?.isMeshStandardMaterial||m.transparent||seen.has(m))continue
      seen.add(m)
      const old=applied.get(m)
      if(old){old.value=size;continue}
      const dimensions={value:size}
      applied.set(m,dimensions)
      const previous=m.onBeforeCompile
      const key=m.customProgramCacheKey()
      m.customProgramCacheKey=()=>key+'-coastal-light-1'
      m.onBeforeCompile=function(shader,renderer){
        previous.call(this,shader,renderer)
        if(!shader.fragmentShader.includes('#include <aomap_fragment>'))return
        shader.uniforms.roomDimensions=dimensions
        shader.fragmentShader='uniform vec4 roomDimensions;\n'+shader.fragmentShader.replace('#include <aomap_fragment>','#include <aomap_fragment>\n'+fragment)
      }
      m.needsUpdate=true
    }
  })
}
