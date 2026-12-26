import * as T from 'three'
import {offsets as d,relief} from './bay-grid.mjs'

// Local origin seaward of Urupukapuka. The horizontal grid is finer close to
// the yacht. Slope, vegetation colour and subsurface shoreline are illustrative.
const turn=-1.48,c=Math.cos(turn),s=Math.sin(turn),scale=.116
const n=d.length,heights=new Uint8Array(n*n),cover=new Uint8Array(n*n)
const bytes=atob(relief)
for(let i=0,k=0;i<bytes.length;i+=2){
  const h=bytes.charCodeAt(i),v=bytes.charCodeAt(i+1)
  if(h){heights[k]=h;cover[k++]=v}else k+=v
}
const limit=x=>Math.min(1,Math.max(0,x))
function contours(){
  // Only allocate vertices that belong to a shore or land triangle.
  const indices=[],points=[],tints=[],lookup=new Int32Array(n*n).fill(-1)
  const vertex=k=>{
    if(lookup[k]>=0)return lookup[k]
    const i=Math.floor(k/n),j=k%n,x=d[j],z=d[i]
    const h=heights[k],v=cover[k]
    const grad=(a,b,dist)=>(heights[b]-heights[a])/dist
    const dx=j&&j<n-1?grad(k-1,k+1,d[j+1]-d[j-1]):0
    const dz=i&&i<n-1?grad(k-n,k+n,d[i+1]-d[i-1]):0
    const cliff=limit((Math.hypot(dx,dz)-.38)*1.7)
    const strand=h?limit((4-h)/3)*(1-cliff):0
    const tree=limit((v-.6)*.21)
    const luma=.39+.9*limit(.46+dx*1.69+dz*.58)
    const height=h?h*1.23+v*.91:-3
    const u=points.length/3
    points.push((x*c-z*s)*scale,height*scale,(x*s+z*c)*scale)
    // Bake fine-scale contrasts from the DSM minus bare earth. Not a
    // land-cover survey: tall returns can also be structures or outliers.
    tints.push(luma*(.124-.104*tree+.32*strand+.015*cliff),
               luma*(.171-.102*tree+.22*strand-.018*cliff),
               luma*(.046-.007*tree+.131*strand+.037*cliff))
    return lookup[k]=u
  }
  const tri=(a,b,c)=>{
    if(heights[a]||heights[b]||heights[c])indices.push(vertex(a),vertex(b),vertex(c))
  }
  for(let i=1;i<n;i++)for(let j=1;j<n;j++){
    const k=i*n+j
    tri(k-n-1,k-1,k-n)
    tri(k-n,k-1,k)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  g.setIndex(indices)
  return g
}
let terrain,profile
// Reduce the terrain around the mooring to a 512-byte elevation strip.
// Stored as sin(elevation), referenced to the centre of the cabin. This
// is a far-field approximation and does not include nearby vessels.
export function skyline(){
  if(profile)return profile
  terrain??=contours()
  const n=512,h=new Uint8Array(n),p=terrain.attributes.position
  for(let k=0;k<p.count;k++){
    const x=p.getX(k),y=p.getY(k)-2.4,z=p.getZ(k)
    if(y<=0)continue
    const i=Math.floor(n*(.5+Math.atan2(z,x)/(2*Math.PI)))%n
    h[i]=Math.max(h[i],Math.min(255,Math.round(510*y/Math.hypot(x,y,z))))
  }
  // Bridge one-bin gaps where the distant survey is coarsely sampled.
  const out=h.map((y,i)=>Math.max(y,Math.min(h[(i+n-1)%n],h[(i+1)%n])))
  profile=new T.DataTexture(out,n,1,T.RedFormat)
  profile.wrapS=T.RepeatWrapping
  profile.magFilter=profile.minFilter=T.LinearFilter
  profile.needsUpdate=true
  return profile
}
export function bayOfIslands(add,night,warm,eve){
  terrain??=contours()
  const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  m.onBeforeCompile=sh=>{
    if(eve)Object.assign(sh.uniforms,eve.uniforms)
    sh.vertexShader='varying vec3 coast;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      coast=position;
    `)
    sh.fragmentShader=`
      ${eve?eve.glsl:''}
      varying vec3 coast;
      float brush(vec2 uv){
        vec2 q=floor(uv),p=fract(uv);p=p*p*(3.-2.*p);
        vec4 a=mod(q.x+q.y*173.+vec4(0.,1.,173.,174.),8191.);
        vec4 b=fract(sin(a*.8345)*12819.87);
        return mix(mix(b.x,b.y,p.x),mix(b.z,b.w,p.x),p.y);
      }
    `+sh.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float dist=length(coast-cameraPosition);
      vec2 p=coast.xz+vec2(.63,.94)*coast.y;
      float patchwork=brush(p*.88);
      float foliage=brush(p*4.2+patchwork)+.58*brush(p*9.7);
      float grain=(patchwork-.5)*.67+(foliage-.79)*.88;
      float edge=brush(p*5.4+vec2(0.,.65))-.5;
      grain+=.5*edge+.42*(brush(p*17.)-.5);
      // Sample in a second plane to avoid streaks down the shoreline.
      // Wet rock darkens toward the tide line below broken belts of scrub.
      vec2 wall=vec2(dot(coast.xz,vec2(.82,-.57)),coast.y);
      float strata=brush(wall*vec2(2.18,5.21)+patchwork*.51);
      float tidal=1.-smoothstep(.06,.46,coast.y+edge*.26);
      float stone=1.-smoothstep(.26,1.12,coast.y+grain*.69);
      vec3 rock=mix(vec3(.059,.057,.051),vec3(.25,.203,.136),strata);
      float detail=1.-smoothstep(85.,220.,dist);
      diffuseColor.rgb=mix(diffuseColor.rgb,rock,stone*.67*detail);
      diffuseColor.rgb*=max(.22,1.+grain*detail)*(1.-tidal*.62);
      diffuseColor.rgb*=.75+.45*smoothstep(.16,.85,patchwork);
      diffuseColor.rgb*=${eve?(night?'vec3(.17,.20,.32)':'vec3(.56,.48,.52)'):night?'vec3(.08,.17,.31)':warm?'vec3(1.12,.92,.70)':'vec3(1.,1.03,.97)'};
      // With the sun behind them, the hills are dark, and further off they take the colour of the sky low down.
      vec3 mist=${eve?`duskShown(duskTap(duskTurn(normalize(coast-cameraPosition)),1.6,4.)*.5)${night?'*'+eve.blue:''}`:night?'vec3(.044,.075,.14)':warm?'vec3(.55,.416,.361)':'vec3(.42,.635,.75)'};
      float veil=(1.-exp(-max(0.,dist-55.)*${eve?'.0046':'.0032'}))*(.81+.17*exp(-.46*max(0.,coast.y)));
      diffuseColor.rgb=mix(diffuseColor.rgb,mist,veil);
      diffuseColor.rgb+=vec3(.18,.19,.175)*smoothstep(.42,.68,foliage*.48+edge*.71)*(1.-smoothstep(.009,.075,coast.y))*${night?'.13':eve?'.3':'1.'};
    `)
  }
  m.customProgramCacheKey=()=>(eve?'evening-':'')+(night?'bay-blue':warm?'bay-gold':'bay-day')
  // The shared studio disposes each mesh on a finish change. Keep the
  // immutable source geometry, hand over a disposable shallow view.
  const g=new T.BufferGeometry()
  g.setIndex(terrain.index)
  for(const [key,attr] of Object.entries(terrain.attributes))g.setAttribute(key,attr)
  const islands=add(g,m)
  islands.castShadow=islands.receiveShadow=false
}
