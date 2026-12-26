import * as T from 'three'
import {grid,heights} from './waitemata-grid.mjs'

// Horizontally and vertically compressed together. Local distances between
// landmarks are consistent. Yacht scale and placement are illustrative.
const E=1763142,N=5921476,scale=.042
const turn=-1.126
const c=Math.cos(turn),s=Math.sin(turn)
export function harbourPoint(east,north,height=0){
  const x=east-E,z=N-north
  return [(x*c-z*s)*scale,height*scale,(x*s+z*c)*scale]
}
const [e0,n0,columns,rows,step]=grid
const values=Uint8Array.from(atob(heights),x=>x.charCodeAt(0))
const land=(i)=>values[i]>0
const level=(i)=>land(i)?(values[i]-1)*2:-18

export function harbourGeometry(){
  const points=new Float32Array(values.length*3),tints=new Float32Array(values.length*3)
  const indices=[]
  for(let i=0;i<rows;i++)for(let j=0;j<columns;j++){
    const k=i*columns+j,x=e0+j*step,n=n0-i*step,h=level(k)
    const p=harbourPoint(x,n,land(k)?Math.max(.12,h):h)
    points.set(p,k*3)
    // A directional tint gives the bare-earth model visual texture without
    // treating invented woodland/urban textures as observed land coverage.
    const east=level(Math.min(j+1,columns-1)+i*columns)
    const west=level(Math.max(j-1,0)+i*columns)
    const south=level(j+Math.min(i+1,rows-1)*columns)
    const north=level(j+Math.max(i-1,0)*columns)
    const rough=Math.sin(j*2.81+i*.83)*Math.cos(i*1.71-j*.72)
    const ridge=Math.max(-.3,Math.min(.32,((east-west)*.65+(south-north)*.38)/65))
    const tint=.82+ridge+rough*.14
    const cliff=.25*Math.max(0,Math.min(1,(Math.abs(east-west)+Math.abs(south-north)-10)/45))
    const shore=Math.max(0,Math.min(1,(11-h)/11))*.48
    tints.set([(.117+shore*.15+cliff)*tint,(.169+shore*.119+cliff*.76)*tint,(.105+shore*.113+cliff*.49)*tint],k*3)
    if(j&&i){
      const a=k-columns-1,b=k-columns,d=k-1
      // A single wet corner is allowed so profiles recede into the water
      // instead of exposing broken tiles at the coastline.
      if(+land(a)+land(d)+land(b)>=2)indices.push(a,d,b)
      if(+land(b)+land(d)+land(k)>=2)indices.push(b,d,k)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(points,3))
  geometry.setAttribute('color',new T.BufferAttribute(tints,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function waitemataHarbour(add,night,warm,eve){
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  material.onBeforeCompile=shader=>{
    if(eve)Object.assign(shader.uniforms,eve.uniforms)
    shader.vertexShader='varying vec3 harbourPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      harbourPoint=position;
    `)
    shader.fragmentShader=`
      ${eve?eve.glsl:''}
      varying vec3 harbourPoint;
      float bankHash(vec2 st){vec3 p=fract(st.xyx*.1017);p+=dot(p,p.yzx+31.41);return fract((p.x+p.y)*p.z);}
      float bankGrain(vec2 st){vec2 g=floor(st),v=fract(st);v=v*v*(3.-2.*v);return mix(mix(bankHash(g),bankHash(g+vec2(1,0)),v.x),mix(bankHash(g+vec2(0,1)),bankHash(g+vec2(1,1)),v.x),v.y);}
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 bank=harbourPoint.xz+harbourPoint.y*vec2(.65,.41);
      float grain=bankGrain(bank*1.41)*.57+bankGrain(bank*5.78)*.43;
      float fine=1.-smoothstep(90.,350.,length(cameraPosition-harbourPoint));
      diffuseColor.rgb*=1.+(grain-.5)*(.36+.29*fine);
      diffuseColor.rgb*=${eve?(night?'vec3(.17,.20,.32)':'vec3(.50,.45,.52)'):night?'vec3(.108,.22,.34)':warm?'vec3(.89,.79,.70)':'vec3(1.,1.04,.99)'};
      ${eve?`vec3 way=harbourPoint-cameraPosition;
      diffuseColor.rgb=mix(diffuseColor.rgb,duskShown(duskTap(duskTurn(normalize(way)),1.6,4.)*.5)${night?'*'+eve.blue:''},(1.-exp(-max(0.,length(way)-55.)*.0034))*(.80+.16*exp(-.3*max(0.,harbourPoint.y))));`:''}
    `)
  }
  material.customProgramCacheKey=()=>(eve?'evening-':'')+(night?'waitemata-blue':warm?'waitemata-warm':'waitemata-day')
  const coast=add(harbourGeometry(),material)
  coast.castShadow=coast.receiveShadow=false
}
