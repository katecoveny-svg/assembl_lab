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
    mat.customProgramCacheKey=()=>key+(nearFade?'-clear-view-soft':'')+'-coastal-wind'+(mat.userData.shoot?'-tips':'')
    mat.onBeforeCompile=function(shader,renderer){
      original.call(this,shader,renderer)
      // Dissolve foliage immediately around the lens as the orbit enters a
      // canopy. Keep solid geometry elsewhere and leave the depth pass alone.
      if(nearFade){
        const declaration='varying float lensRange;\n'
        shader.vertexShader=declaration+shader.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\n lensRange=length(mvPosition.xyz);')
        // A soft coverage fade (alpha to coverage under MSAA) instead of a
        // screen-door dither, so near leaves thin out without a dotted pattern.
        shader.fragmentShader=declaration+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
          #include <clipping_planes_fragment>
          if(lensRange<1.25) discard;`).replace('#include <alphatest_fragment>',`
          #include <alphatest_fragment>
          diffuseColor.a*=smoothstep(1.25,2.65,lensRange);`)
      }
      shader.uniforms.windClock=clock
      shader.uniforms.windPower=strength
      shader.vertexShader='uniform float windClock; uniform float windPower;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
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
