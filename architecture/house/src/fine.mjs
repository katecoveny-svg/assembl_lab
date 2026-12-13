// Fine surface character for painted plaster, timber and fabric whites.
// World-space value noise, so it needs no UVs: a soft broad tone, a fine
// speckle that fades out before it can shimmer, a small roughness change
// and gentle darkening where a curved surface turns away from the eye.
export function fine(material,{tone,broad=.035,speck=.03,rough=.08,edge=.12,scale=1}={},inPlace=false){
  const m=inPlace?material:material.clone()
  if(tone)m.color.set(tone)
  const prior=inPlace?m.onBeforeCompile:null,base=prior?prior.toString():''
  m.onBeforeCompile=(shader,renderer)=>{
    prior?.call(m,shader,renderer)
    shader.vertexShader='varying vec3 vFinePos;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec4 finePoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        finePoint=instanceMatrix*finePoint;
      #endif
      vFinePos=(modelMatrix*finePoint).xyz;`)
    shader.fragmentShader=`varying vec3 vFinePos;
      float fineHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float fineNoise(vec3 x){
        vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(mix(fineHash(i),fineHash(i+vec3(1,0,0)),f.x),mix(fineHash(i+vec3(0,1,0)),fineHash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(fineHash(i+vec3(0,0,1)),fineHash(i+vec3(1,0,1)),f.x),mix(fineHash(i+vec3(0,1,1)),fineHash(i+1.),f.x),f.y),f.z);
      }
      `+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 fineP=vFinePos*${(scale).toFixed(3)};
        float fineBroad=fineNoise(fineP*3.1)*.55+fineNoise(fineP*11.)*.45;
        float fineDust=fineNoise(fineP*140.);
        fineDust=mix(fineDust,.5,clamp(length(fwidth(fineP))*140.-.35,0.,1.));
        diffuseColor.rgb*=1.+(fineBroad-.5)*${broad.toFixed(3)}+(fineDust-.5)*${speck.toFixed(3)};`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+(fineBroad-.5)*${rough.toFixed(3)},.04,1.);`)
      .replace('#include <opaque_fragment>',`outgoingLight*=1.-${edge.toFixed(3)}*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.6);
        #include <opaque_fragment>`)
  }
  m.customProgramCacheKey=()=>base+`fine${broad}${speck}${rough}${edge}${scale}`
  m.needsUpdate=true
  return m
}
