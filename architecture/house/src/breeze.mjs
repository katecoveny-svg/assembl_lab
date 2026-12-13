// Bend instanced sprays and the axes of their fronds in the same world-space
// field. Ground and woody trunks stay anchored. No CPU rebuild per frame.
export function breeze(nodes){
  const clock={value:0},strength={value:0}
  const touched=new Set()
  for(const mesh of nodes){
    if(!mesh.isInstancedMesh||mesh.material.userData.anchored||touched.has(mesh.material))continue
    const mat=mesh.material
    touched.add(mat)
    const original=mat.onBeforeCompile,key=mat.customProgramCacheKey()
    mat.customProgramCacheKey=()=>key+'-coastal-wind'+(mat.userData.shoot?'-tips':'')
    mat.onBeforeCompile=function(shader,renderer){
      original.call(this,shader,renderer)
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
          vec3 drift=vec3(swing,.24*swing*sin(3.*phase),.33*swing);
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
