import * as T from 'three'

// Small finishing touches for the Tent House. Presentation only.

// Per-board colour for decking: each board takes its own weathering, a slight
// change of tone from end to end, and darker end grain. Boards run along x.
export function tintBoards(boards,seed=7){
  let s=seed
  const rnd=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)
  for(const g of boards){
    const p=g.attributes.position,n=g.attributes.normal
    const bright=.84+.22*rnd(),warmth=(rnd()-.5)*.09
    const ends=[1+.07*(rnd()-.5),1+.07*(rnd()-.5)]
    let lo=Infinity,hi=-Infinity
    for(let i=0;i<p.count;i++){lo=Math.min(lo,p.getX(i));hi=Math.max(hi,p.getX(i))}
    const c=new Float32Array(p.count*3)
    for(let i=0;i<p.count;i++){
      const t=hi>lo?(p.getX(i)-lo)/(hi-lo):0
      const grain=Math.abs(n.getX(i))>.5?.66:1
      const v=bright*(ends[0]+(ends[1]-ends[0])*t)*grain
      c[i*3]=v*(1+warmth)
      c[i*3+1]=v
      c[i*3+2]=v*(1-warmth*1.3)
    }
    g.setAttribute('color',new T.BufferAttribute(c,3))
  }
}

// A fine, straight world-space grain for black-stained timber joinery, so the
// dark kitchen core reads as stained veneer instead of flat paint.
export function stainedGrain(material,{strength=.2}={}){
  const m=material.clone()
  m.color.set(0x23211f)
  m.roughness=.56
  m.envMapIntensity=.6
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vGrainPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vGrainPos=(modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader=`varying vec3 vGrainPos;
      float grainHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float grainNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(grainHash(i),grainHash(i+vec2(1,0)),f.x),mix(grainHash(i+vec2(0,1)),grainHash(i+1.),f.x),f.y);}
      `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float across=vGrainPos.x*1.3+vGrainPos.z;
        float wobble=grainNoise(vec2(across*6.,vGrainPos.y*.8))*1.4;
        float lines=pow(.5+.5*sin((across*95.+wobble*6.)),4.);
        float fleck=grainNoise(vec2(across*420.,vGrainPos.y*14.));
        fleck=mix(fleck,.5,clamp(length(fwidth(vGrainPos))*180.-.4,0.,1.));
        diffuseColor.rgb*=1.+${strength.toFixed(3)}*(lines-.35)+.12*(fleck-.5);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.08*(lines-.4),.05,1.);`)
  }
  m.customProgramCacheKey=()=>'stained-grain'+strength
  return m
}

// Honed basalt: dark grey with fine pale and dark grains, no marble veins.
let basaltMap
export function honedBasalt(stone){
  if(!basaltMap){
    const n=256,bytes=new Uint8Array(n*n*4)
    let s=4243
    const rnd=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const r=rnd()
      const cloud=14*Math.sin(x*.049+Math.sin(y*.0245)*2)*Math.cos(y*.0245+x*.0123)+6*Math.sin(x*.196+y*.147)
      const v=r>.988?250:r<.025?140:206+cloud+18*(rnd()-.5)
      bytes.set([v,v,v,255],4*(y*n+x))
    }
    basaltMap=new T.DataTexture(bytes,n,n)
    basaltMap.wrapS=basaltMap.wrapT=T.RepeatWrapping
    basaltMap.repeat.set(2,2)
    basaltMap.magFilter=T.LinearFilter
    basaltMap.minFilter=T.LinearMipmapLinearFilter
    basaltMap.generateMipmaps=true
    basaltMap.anisotropy=4
    basaltMap.needsUpdate=true
  }
  stone.map=stone.bumpMap=basaltMap
  // Metres. Honing leaves a fine relief, well below a millimetre.
  stone.bumpScale=.00035
  stone.color.set(0x62615d)
  stone.roughness=.46
  stone.needsUpdate=true
}

// A sculptural stoneware floor vessel in place of the potted plant by the sofa.
export function floorVessel({add,room,finish},x,z){
  const clay=finish('#b7a58e')
  const body=[[0,0],[.12,0],[.17,.06],[.205,.2],[.2,.33],[.15,.44],[.085,.52],[.07,.58],[.078,.6],[0,.59]]
  const vessel=add(new T.LatheGeometry(body.map(([r,y])=>new T.Vector2(r,y)),56),clay,x,0,z)
  vessel.name='Stoneware floor vessel'
  room.shade(x,0,z,.72,.72,.8)
  return vessel
}
