import {dress} from './craft.mjs?v=atelier4'
import * as T from 'three'

const COPING=[
  // Inset/outset from the nominal water edge, height, linear stone tint.
  [-.205,.006,.52],[-.205,.036,.71],[-.179,.061,.93],
  [-.161,.064,1],[.170,.064,1],[.197,.048,.94],[.211,.019,.69],[.211,.000,.62]
]

function tangentNormal(a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
  return [dz/length,-dx/length]
}

// Both faces of a corner use the same intersection, even at the inside
// corner of the L. No overlapping blocks or sawtooth rim on the oval.
function offsetRing(ring,distance){
  return ring.map(([x,z],i)=>{
    const a=tangentNormal(ring.at(i-1),ring[i])
    const b=tangentNormal(ring[i],ring[(i+1)%ring.length])
    const scale=distance/Math.max(.35,1+a[0]*b[0]+a[1]*b[1])
    return [x+(a[0]+b[0])*scale,z+(a[1]+b[1])*scale]
  })
}

// Meter-spaced grout positions. Straight sides have a cut-stone layout;
// on curves the station runs continuously around the entire perimeter.
function stations(length,sequenceStart,period){
  const points=[0,length]
  const end=sequenceStart+length
  for(let k=Math.floor(sequenceStart/period);k*period<=end+.004;k++){
    const joint=k*period-sequenceStart
    for(const d of [-.003,0,.003]) if(joint+d>1e-6&&joint+d<length-1e-6) points.push(joint+d)
  }
  return [...new Set(points)].sort((a,b)=>a-b)
}

function section(ring,profile,curved,grout){
  const perimeter=ring.map(([x,z],i)=>{
    const [nx,nz]=ring[(i+1)%ring.length]
    return Math.hypot(nx-x,nz-z)
  })
  const total=perimeter.reduce((a,b)=>a+b,0)
  const levels=profile.map(([inset])=>offsetRing(ring,inset))
  const uvCross=[0]
  for(let j=1;j<profile.length;j++) uvCross.push(uvCross[j-1]+Math.hypot(profile[j][0]-profile[j-1][0],profile[j][1]-profile[j-1][1]))
  const vertices=[],colors=[],uvs=[]
  let travelled=0
  for(const [i,length] of perimeter.entries()){
    const next=(i+1)%ring.length
    const sequenceStart=curved?travelled:0
    const p=curved?total/Math.ceil(total/.77):length/Math.ceil(length/.77)
    const cuts=grout?stations(length,sequenceStart,p):[0,length]
    for(let k=1;k<cuts.length;k++){
      const a=cuts[k-1],b=cuts[k]
      const block=Math.floor((sequenceStart+(a+b)/2)/p)
      const tint=grout ? .95+.06*Math.sin((block+1)*2.39+(curved?0:i)*1.72) : 1
      function vertex(j,d){
        const [x,z]=levels[j][i], [rx,rz]=levels[j][next], t=d/length
        const s=(sequenceStart+d)/p
        const joint=grout?Math.min(1,Math.abs(s-Math.round(s))*p/.003):1
        const value=profile[j][2]*(.40+.60*joint)*tint
        // A tiny recess helps the joint read in glancing light without
        // physically breaking the ring or creating shadow leaks.
        vertices.push(x+(rx-x)*t,profile[j][1]-(1-joint)*.002,z+(rz-z)*t)
        uvs.push(travelled+d+block*.327,uvCross[j]+block*.573)
        colors.push(value,value,value)
      }
      for(let j=0;j<profile.length-1;j++){
        vertex(j,a);vertex(j,b);vertex(j+1,b)
        vertex(j,a);vertex(j+1,b);vertex(j+1,a)
      }
    }
    travelled+=length
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
  geometry.computeVertexNormals()
  return geometry
}

export function poolCoping(state,ring,base) {
  const stone=dress(base.clone(),'limestone')
  stone.vertexColors=true
  stone.roughness=state.stone==='Limestone' ? .86 : .72
  // Dry, honed stone catches a broader highlight than the wet inside
  // arris. Derive the damp edge from the actual moulding cross section.
  const prepare=stone.onBeforeCompile,key=stone.customProgramCacheKey()
  stone.customProgramCacheKey=()=>key+'-waterline'
  stone.onBeforeCompile=function(shader,renderer){
    prepare.call(this,shader,renderer)
    shader.vertexShader='varying vec2 vRim;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vRim=vec2(uv.x,position.y);`)
    shader.fragmentShader='varying vec2 vRim;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float tideHeight=.034+.008*sin(vRim.x*9.3)+.004*sin(vRim.x*31.);
      float wetRim=1.-smoothstep(tideHeight-.016,tideHeight+.021,vRim.y);
      diffuseColor.rgb*=1.-.21*wetRim;
      roughnessFactor=mix(roughnessFactor,.34,wetRim);`)
  }
  return {geometry:section(ring,COPING,state.shape==='Oval',true),material:stone}
}

export function poolLinerWalls(state,ring,liner) {
  const wall=liner.clone()
  wall.vertexColors=true
  // Darken the submerged wall at the tile line, leaving the basin and
  // shelf refraction to the existing water material.
  const profile=[
    [0,-state.depth-.055,.92],[0,-.126,.88],[0,-.079,.48],
    [0,-.055,.43],[0,-.040,.60],[0,.010,.79]
  ]
  return {geometry:section(ring,profile,false,false),material:wall}
}
