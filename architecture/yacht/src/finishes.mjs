// Shared studio caches these materials for this stage. Rework only the maps
// handed to this yacht; no global changes to other architecture tools.
export function veneer(material){
  if(material.userData.veneered)return material
  material.userData.veneered=true
  const texture=material.map
  const {data,width,height}=texture.image
  const tau=2*Math.PI
  for(let row=0;row<height;row++)for(let col=0;col<width;col++){
    const i=(row*width+col)*4
    const v=row/height*tau,u=col/width*tau
    const bend=v+.021*Math.sin(u+Math.sin(6*v))+.006*Math.sin(3*u-12*v)
    const broad=13*Math.cos(5*bend)+7*Math.sin(3*bend+Math.sin(u+v))
    const fibre=8*Math.cos(43*bend+Math.sin(12*v))+4*Math.sin(79*bend)
    const pore=Math.pow(.5+.5*Math.sin(37*bend+Math.cos(4*v)),9)*16
    const value=218+broad+fibre-pore+6*Math.sin(5701*u+137*v)
    // Don't wrap bright fibres to black in the unsigned texture buffer.
    for(let k=0;k<3;k++)data[i+k]=Math.min(255,Math.round(value))
  }
  texture.needsUpdate=true
  texture.anisotropy=4
  material.bumpScale=.0018
  material.roughness=.51
  return material
}

// A soft contact term, not a light bake. Track the seating run, table and
// chair feet as the user changes beam/length. Only darken the cabin floor.
export function cabinContact(teak,length,beam){
  const k=length/20.4,b=beam/5.5
  teak.customProgramCacheKey=()=>`cabin-${length}-${beam}`
  teak.onBeforeCompile=sh=>{
    sh.vertexShader='varying vec3 deckPoint;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      deckPoint=(modelMatrix*vec4(position,1.)).xyz;
    `)
    sh.fragmentShader='varying vec3 deckPoint;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(abs(deckPoint.y-1.546)<.009){
        vec2 p=vec2(deckPoint.x,abs(deckPoint.z));
        vec2 sofa=max(abs(p-vec2(${(-1.77*k).toFixed(4)},${(.49+.83*b).toFixed(4)}))-vec2(${(1.9*k).toFixed(4)},${(.37*b).toFixed(4)}),vec2(0.));
        float base=1.-smoothstep(0.,.35,length(sofa));
        float table=1.-smoothstep(.64,1.48,length((p-vec2(${(-1.78*k).toFixed(4)},0.))/vec2(.56,.34)));
        float feet=1.-smoothstep(.21,.44,length(p-vec2(1.49,.8)));
        diffuseColor.rgb*=1.-.68*max(base,max(table,feet));
      }
    `)
  }
  teak.needsUpdate=true
}
