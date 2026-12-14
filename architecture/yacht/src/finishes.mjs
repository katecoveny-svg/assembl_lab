import * as T from 'three'

// The optional finish sheet supplies broad grain, slubs and inclusions.
// Keep the procedural detail maps and palette active during load or offline.
let atlas
const ready={value:0}
function grain(shader,kind){
  if(!atlas&&typeof Image!=='undefined'){
    atlas=new T.TextureLoader().load(new URL('../../../shared/design/finishes.webp',import.meta.url).href,
      ()=>{ready.value=1})
    atlas.anisotropy=4
  }
  shader.uniforms.yardSheet={value:atlas??null}
  shader.uniforms.yardReady=ready
  const offset={oak:'.007,.507',linen:'.007,.007',stone:'.507,.507'}[kind]
  shader.fragmentShader=`
    uniform sampler2D yardSheet;
    uniform float yardReady;
    float grainLight(vec2 uv){
      vec2 mirrored=1.-abs(fract(uv*.5)*2.-1.);
      vec3 texel=texture2D(yardSheet,mirrored*.486+vec2(${offset})).rgb;
      float luma=dot(texel,vec3(.29,.59,.12));
      float tone=clamp((luma-${kind==='stone'?'.78':'.61'})*1.68+1.,.45,1.42);
      return mix(1.,tone,yardReady);
    }
  `+shader.fragmentShader
}

export function surfaceDetail(m,kind){
  m.customProgramCacheKey=()=>'yacht-'+kind
  m.onBeforeCompile=sh=>{
    grain(sh,kind)
    sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      diffuseColor.rgb*=grainLight(vMapUv*${kind==='linen'?'.42':'.85'});
    `)
  }
  return m
}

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
    const broad=5*Math.cos(5*bend)+4*Math.sin(3*bend+Math.sin(u+v))
    const fibre=8*Math.cos(43*bend+Math.sin(12*v))+4*Math.sin(79*bend)
    const pore=Math.pow(.5+.5*Math.sin(37*bend+Math.cos(4*v)),9)*16
    const value=218+broad+fibre-pore+6*Math.sin(5701*u+137*v)
    // Don't wrap bright fibres to black in the unsigned texture buffer.
    for(let k=0;k<3;k++)data[i+k]=Math.min(255,Math.round(value))
  }
  texture.needsUpdate=true
  texture.anisotropy=4
  material.bumpScale=.00072
  material.roughness=.51
  return surfaceDetail(material,'oak')
}

// A soft contact term, not a light bake. Track the seating run, table and
// chair feet as the user changes beam/length. Only darken the cabin floor.
export function cabinContact(teak,length,beam){
  const k=length/20.4,b=beam/5.5
  teak.customProgramCacheKey=()=>`cabin-${length}-${beam}`
  teak.onBeforeCompile=sh=>{
    grain(sh,'oak')
    sh.vertexShader='varying vec3 deckPoint;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      deckPoint=(modelMatrix*vec4(position,1.)).xyz;
    `)
    sh.fragmentShader='varying vec3 deckPoint;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      // Caulking follows each deck across its full beam. Derivatives filter
      // fine seams as the camera pulls out to the exterior view.
      vec2 deckUV=deckPoint.xz;
      float board=deckUV.y/.116;
      float row=floor(board);
      float id=fract(sin(row*92.67+.157)*874.33);
      float joint=deckUV.x+3.28*id;
      float gap=(.5-abs(fract(board)-.5))*.116;
      float endGap=(.5-abs(fract(joint/3.28)-.5))*3.28;
      float aa=max(.0004,fwidth(deckUV.y));
      float ab=max(.0004,fwidth(deckUV.x));
      float seam=(1.-smoothstep(.0007,.0027+aa,gap))*min(1.,.0038/aa);
      float endSeam=(1.-smoothstep(.0005,.0018+ab,endGap))*min(1.,.0029/ab);
      bool upper=abs(deckPoint.y-3.799)<.006;
      bool lower=abs(deckPoint.y-1.546)<.006;
      float grainMask=grainLight((lower||upper)?vec2(joint*.55,deckUV.y*1.12+id):vMapUv);
      float plank=grainMask*(.86+.235*id)*(1.-.79*max(seam,endSeam));
      diffuseColor.rgb*=(lower||upper)?plank:grainMask;
      if(upper){
        vec2 p=vec2(deckPoint.x,abs(deckPoint.z));
        float foot=1.-smoothstep(.18,.39,length(p-vec2(-.903,.543)));
        vec2 pad=max(abs(p-vec2(-3.36,1.075))-vec2(1.445,.32),vec2(0.));
        diffuseColor.rgb*=1.-.63*max(foot,1.-smoothstep(0.,.38,length(pad)));
      }
    `).replace('#include <color_fragment>',`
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
