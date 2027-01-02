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
  float span=max(.001,-point.z)/max(.024,R.z);
  vec2 opening=point.xy+R.xy*span;
  float w=max(.025,material.roughness*span*.28);
  float window=1.-smoothstep(-w,w,max(abs(opening.x)-6.7,abs(opening.y-1.42)-1.43));
  float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
  float glaze=(1.-material.roughness)*(1.-material.roughness);
  vec3 F=material.specularColor+grazing*(1.-material.specularColor);
  vec3 reflected=window*step(.0,R.z)*glaze*roomLights.w*vec3(.8,.95,1.)*F*centre;
  #ifdef COASTAL_METAL
    // Box-project the reflected ray onto the actual bounds of the room.
    // Keep the large sources visible in polished fittings when the reflected
    // direction misses the opening. Convolve narrow details by roughness.
    vec3 limit=mix(vec3(-6.9,.0,-7.31),vec3(6.88,2.95,.02),step(vec3(.0),R));
    vec3 dist=abs(limit-point)/max(abs(R),vec3(.0001));
    float depth=min(min(dist.x,dist.y),dist.z);
    vec3 hit=point+depth*R;
    float blur=max(.004,depth*material.roughness*.24);
    float high=smoothstep(2.95-blur,2.95+blur,hit.y)*2.;
    float low=2.*(1.-smoothstep(-blur,blur,hit.y));
    float nearWall=1.-smoothstep(-7.31,-7.31+blur,hit.z);
    vec3 timber=vec3(.30,.234,.187);
    vec3 lining=mix(vec3(.49,.449,.409),timber,nearWall);
    lining=mix(lining,timber*.63,high);
    lining=mix(lining,timber*1.23,low);
    float lit=.56+.51*smoothstep(-6.,-.65,hit.z);
    float strip=1.-smoothstep(.025,.039+blur,abs(hit.y-1.61));
    vec3 reflectedRoom=lining*lit+vec3(1.,.78,.48)*strip*nearWall*.74;
    float posts=min(min(abs(opening.x-.15),abs(opening.x-3.81)),abs(opening.x+3.15));
    float post=(1.-smoothstep(.018,.038+w*.62,posts))*.23/(w+.23);
    float sky=smoothstep(.68-w*.45,1.18+w*.45,opening.y);
    vec3 outside=mix(vec3(.59,.50,.39),vec3(1.28,1.57,1.85),sky);
    vec3 radiance=mix(reflectedRoom,outside*(1.-.89*post),window*step(.0,R.z));
    // Preserve a diffuse lobe on satin metals as the sharp lobe broadens.
    reflected=F*roomLights.w*(radiance*(.29+.72*glaze)+.072*(1.-glaze));
  #endif
  #ifdef COASTAL_GALLERY
    // Local contact within the probe spacing at the frame and console.
    // Evaluate in wall coordinates so a paint stroke keeps the same relief.
    vec2 centreline=point.zy+vec2(2.9,-1.59);
    vec2 edge=max(abs(centreline)-vec2(1.114,.655),vec2(0.));
    vec2 console=max(abs(point.zy+vec2(2.9,-.285))-vec2(1.96,.261),vec2(0.));
    float frame=length(edge);
    float corners=min(min(2.98-point.y,point.y-.116),point.z+7.89);
    float ao=1.-.27*exp(-frame*14.)-.22*exp(-frame*64.)
        -.44*exp(-length(console)*8.)-.29*exp(-max(corners,.0)*6.7);
    reflectedLight.indirectDiffuse*=max(.28,ao);
  #endif
  #ifdef COASTAL_DAYLIGHT
    // The grid is only 11 cm across each cell. Keep its baked occlusion,
    // but recover the direction and angular extent of the open glazed wall.
    // The same point and normal drive daylight, bounce and contact as the
    // camera moves. No screen-space blur, extra render targets or samples.
    float day=step(1.,roomLights.w)*blend;
    float aperture=smoothstep(-7.75,.7,point.z);
    float face=clamp(dot(N,toSea),-1.,1.);
    float openingLight=.66+.41*aperture+.36*face;
    float occlusion=smoothstep(.18,.89,probes.r);
    vec3 cool=vec3(.86,.98,1.12);
    vec3 floorBounce=vec3(1.02,.86,.73);
    vec3 hue=mix(floorBounce,cool,clamp(.58+.29*N.y+.21*face,.0,1.));
    vec3 indirect=secondary*hue*max(.48,openingLight)*(.67+.43*occlusion);
    indirect+=cool*max(.0,face)*probes.g*.54;
    // Sunlight reflected off the oak has a short fall-off above the floor.
    indirect+=floorBounce*(.12*(1.-max(.0,N.y))*occlusion/(1.+point.y*point.y*3.));
    secondary=mix(secondary,indirect,day);
    #ifndef COASTAL_METAL
      // A reflected view across the sill has warm terrace boards below
      // the horizon and cooler sky above it. Blur by the material lobe,
      // preserving the real light break at the sliding panel mullions.
      float mullion=min(min(abs(opening.x-.15),abs(opening.x-3.81)),abs(opening.x+3.15));
      float sight=1.-.75*(1.-smoothstep(.026,.053+w,mullion))*.16/(w+.16);
      float horizon=smoothstep(.05-w,1.56+w,opening.y);
      vec3 source=mix(vec3(1.16,.93,.67),vec3(.91,1.19,1.48),horizon);
      reflected*=mix(vec3(1.),source*sight*(.82+1.07*occlusion),day);
    #endif
    #ifdef COASTAL_OAK_FLOOR
      // Small changes of tone across the individual 184 mm boards.
      float board=floor((point.x+7.)*(76./14.));
      float grade=.98+.049*sin(13.23*board)+.034*sin(3.87*board);
      reflectedLight.directDiffuse*=mix(1.,grade,day);
      secondary*=mix(1.,grade,day);
      // Block reflected window light where an object actually meets the floor.
      reflected*=mix(1.,.10+.90*occlusion,day);
    #endif
    #ifdef COASTAL_FABRIC
      // Fibres scatter against the window at the turning edge of a cushion.
      float thread=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      reflected+=cool*day*thread*thread*(.016+.08*aperture)*(.65+.35*face)*occlusion;
    #endif
    #ifdef COASTAL_GALLERY
      // Soft reflected daylight from the opening at the end of the wall.
      secondary*=mix(vec3(1.),mix(vec3(.94,.94,.93),vec3(1.33,1.41,1.47),aperture),day);
    #endif
  #endif
  // A rounded edge thinner than a point of the screen would catch the whole window in one
  // pixel and nothing in the next: a dashed white line. Spread it over what it covers.
  float turning=length(fwidth(normalize(vNormal)));
  reflectedLight.indirectDiffuse *= mix(vec3(1.),secondary,blend);
  reflectedLight.indirectSpecular += (1.-smoothstep(-.03,.37,point.z))*reflected;
  reflectedLight.indirectSpecular /= 1.+24.*turning*turning;
}
`
function grid(bytes,x,y,z){
  const t=new T.Data3DTexture(bytes,x,y,z)
  t.minFilter=t.magFilter=T.LinearFilter
  t.needsUpdate=true
  return t
}
export function lighting(scene,invalidate,embedded=false){
  const roomGrid={value:grid(new Uint8Array([149,88,0,0]),1,1,1)}
  const roomLights={value:new T.Vector4(0,0,0,0)}
  let active=false
  const registered=new WeakSet()
  function apply(m){
    if(!m?.isMeshStandardMaterial||m.transparent||registered.has(m))return
    registered.add(m)
    const compose=m.onBeforeCompile,key=m.customProgramCacheKey()
    const metal=m.metalness>.19
    const gallery=m.userData.gallery
    const floor=m.userData.spec===1
    const fabric=m.isMeshPhysicalMaterial&&(m.bumpMap||m.userData.cloth)&&m.sheen>0
    const detail=embedded?'#define COASTAL_DAYLIGHT\n'
      +(floor?'#define COASTAL_OAK_FLOOR\n':'')+(fabric?'#define COASTAL_FABRIC\n':''):''
    m.customProgramCacheKey=()=>key+'-coastal-irradiance'+(metal?'-metal':'')+(gallery?'-gallery':'')+detail
    m.onBeforeCompile=function(shader,renderer){
      compose.call(this,shader,renderer)
      const target='#include <aomap_fragment>'
      if(!shader.fragmentShader.includes(target))return
      Object.assign(shader.uniforms,{roomGrid,roomLights})
      // Keep the fine woven and scanned grain a fraction of a mip level
      // longer. The texture remains filtered, including at grazing angles.
      if(embedded&&m.map){
        const colour=T.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )','texture2D( map, vMapUv, -.32 )')
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',colour)
      }
      shader.fragmentShader=detail+(metal?'#define COASTAL_METAL\n':'')+(gallery?'#define COASTAL_GALLERY\n':'')+'uniform highp sampler3D roomGrid;\nuniform vec4 roomLights;\n'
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
    roomLights.value.set(active&&!s.mode?1:0,i===0?1.13:0,i===1?1.63:0,s.mode?0:[1.45,.46,.91][i])
  }
  update.ready=ready
  return update
}
