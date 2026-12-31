// Bend instanced sprays and the axes of their fronds in the same world-space
// field. Ground and woody trunks stay anchored. No CPU rebuild per frame.
export function breeze(nodes,nearFade=false){
  const clock={value:0},strength={value:0}
  const touched=new Set()
  for(const mesh of nodes){
    if(!mesh.isInstancedMesh||mesh.material.userData.anchored||touched.has(mesh.material))continue
    const mat=mesh.material
    touched.add(mat)
    if(nearFade)mat.alphaToCoverage=true
    const original=mat.onBeforeCompile,key=mat.customProgramCacheKey()
    mat.customProgramCacheKey=()=>key+(nearFade?'-bank-depth-canopy2':'')+'-coastal-wind'+(mat.userData.shoot?'-tips':'')
    mat.onBeforeCompile=function(shader,renderer){
      original.call(this,shader,renderer)
      // Dissolve foliage immediately around the lens as the orbit enters a
      // canopy. Keep solid geometry elsewhere and leave the depth pass alone.
      if(nearFade){
        const multisampled=renderer.getContext().getContextAttributes()?.antialias
        const declaration='varying float lensRange; varying float lensDepth; varying float crownLight;\n'
        shader.vertexShader=declaration+shader.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\n lensRange=length(mvPosition.xyz);'+
          'vec4 grovePoint=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n grovePoint=instanceMatrix*grovePoint;\n#endif\n'+
          'vec3 groveP=(modelMatrix*grovePoint).xyz;'+
          'float gap=sin(dot(groveP.xz,vec2(1.27,.84))+.37*groveP.y)*sin(dot(groveP.xz,vec2(-.72,1.62)));'+
          // A sphere around the lens cuts a visible circular hole through
          // a stand. Fade by distance along the viewing axis instead, with
          // a slight world-anchored offset so sprays thin at different depths.
          'lensDepth=-mvPosition.z+.14*gap;'+
          'crownLight=.58+.42*smoothstep(-.55,4.6,groveP.y)+.21*gap;')
        // A browser can decline MSAA. In that case an opaque material
        // ignores alpha, so resolve partial coverage explicitly, only in
        // the shallow transition band. Keep the foliage map's own cutout.
        shader.fragmentShader=declaration+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
          #include <clipping_planes_fragment>
          if(lensDepth<1.25) discard;`).replace('#include <alphatest_fragment>',`
          #include <alphatest_fragment>
          float cover=smoothstep(1.25,2.65,lensDepth);
          ${multisampled?'diffuseColor.a*=cover;':`
          if(cover<1.){
            float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
            if(cover<=noise) discard;
          }`}

          // Layer the shaded understorey, leaving the upper crowns open
          // to light. Broad patches follow each swaying spray in space.
          float forestDepth=smoothstep(6.,29.,lensRange);
          float greenLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(greenLuma),.09+.29*forestDepth);
          diffuseColor.rgb*=crownLight*mix(vec3(1.,1.,1.),vec3(.86,.96,1.13),forestDepth);`)
      }
      shader.uniforms.windClock=clock
      shader.uniforms.windPower=strength
      shader.vertexShader='uniform float windClock; uniform float windPower;\n'+shader.vertexShader.replace('#include <begin_vertex>',nearFade?`
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          // Shared low-frequency gusts pass through neighbouring crowns.
          // Shorter ripples lag down a frond, without detaching the root.
          vec3 foot=instanceMatrix[3].xyz;
          vec3 span=mat3(instanceMatrix)*position;
          float reach=length(span);
          float bend=smoothstep(.04,1.94,reach);
          float travel=dot(foot.xz+span.xz*.23,vec2(.53,.27));
          float wave=windClock*1.47-travel-.37*reach+.15*foot.y;
          float gust=.74+.26*sin(.68*windClock-.46*travel);
          float sweep=.026+.104*sin(wave)+.048*sin(wave*1.63+.43*foot.z);
          float ripple=.019*sin(4.38*windClock-1.93*travel+dot(span,vec3(1.6,2.3,.8)));
          float curl=.026*sin(wave*.81+span.z);
          vec3 drift=vec3(sweep+ripple,curl-1.13*sweep*sweep+.53*ripple,.31*sweep+.68*curl);
          drift*=windPower*gust*bend;
          // The axes have distinct scales on the fern crowns. Undo each
          // separately to keep the amplitude in metres, even on tilted sites.
          mat3 basis=mat3(instanceMatrix);
          vec3 scale2=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
          transformed+=transpose(basis)*drift/max(vec3(.0001),scale2);
        #endif
      `:`
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 origin=instanceMatrix[3].xyz;
          vec3 tip=(instanceMatrix*vec4(position,0.)).xyz;
          float phase=windClock*1.57+dot(origin.xz+tip.xz,vec2(.58,.32));
          float gust=.65+.35*sin(.47*windClock+origin.z*.33);
          float lever=smoothstep(.04,2.15,length(tip));
          float swing=${mat.userData.shoot?'(.28*uv.y*uv.y) * ':''}windPower*lever*gust*(.095*sin(phase)+.04*sin(phase*1.7+tip.z));
          // Broad branches lag the gust, while small leaf tips twist quickly.
          float flick=windPower*gust*lever*.009*sin(4.47*phase+11.1*tip.y+origin.x);
          vec3 drift=vec3(swing,.24*swing*sin(3.*phase)+flick,.33*swing+.48*flick);
          transformed+=transpose(mat3(instanceMatrix))*drift/
            max(.04,dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz));
        #endif
      `)
    }
  }
  return (time,mode)=>{
    clock.value=time
    strength.value=time===0||mode==='Still'?0:mode==='Gusts'?1.64:.82
  }
}
