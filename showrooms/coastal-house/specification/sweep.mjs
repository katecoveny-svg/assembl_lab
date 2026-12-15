import * as T from 'three'

// The brush is a short path in metres on the actual room mesh. Opaque
// objects in front of a stroke keep their depth and their own materials.
// Fixed-size uniforms avoid canvas copies or a new texture per gesture.
export const capacity=20
const clamp=(v,low,high)=>Math.min(high,Math.max(low,v))
const world=`
varying vec3 paintPoint;
uniform vec4 strokes[20];
uniform int marks;
uniform vec3 pigment;
uniform float grainRatio, chalkRelief, satin;
#ifdef USE_MAP
  uniform sampler2D paintColour;
  uniform sampler2D paintRoughness;
  uniform sampler2D paintNormal;
  uniform vec2 reliefScale;
#endif

float paintWeight(){
  if(marks==0)return 0.;
  vec3 p=paintPoint;
  vec4 a=strokes[0];
  float dst=length(p-a.xyz)/max(.001,a.w);
  for(int i=1;i<20;i++){
    if(i>=marks) break;
    vec4 b=strokes[i];
    vec3 segment=b.xyz-a.xyz;
    float w=clamp(dot(p-a.xyz,segment)/max(.0000001,dot(segment,segment)),0.,1.);
    dst=min(dst,length(p-(a.xyz+w*segment))/max(.001,mix(a.w,b.w,w)));
    a=b;
  }
  // Fine broken edge, anchored to the substrate even when the brush
  // moves. The interior is the unmodified, selected finish under light.
  float tooth=sin(dot(p,vec3(63.,132.,47.))) * sin(dot(p,vec3(151.,-36.,106.)));
  return 1.-smoothstep(.82,1.03,dst+.041*tooth);
}
`
function attach(m){
  const vars={marks:{value:0},strokes:{value:Array.from({length:capacity},()=>new T.Vector4())},
    pigment:{value:new T.Color()},grainRatio:{value:1},chalkRelief:{value:1},satin:{value:.85},
    paintColour:{value:null},paintRoughness:{value:null},paintNormal:{value:null},reliefScale:{value:new T.Vector2()}}
  const previous=m.onBeforeCompile
  m.customProgramCacheKey=()=>'atelier:surface:1'
  m.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer)
    Object.assign(shader.uniforms,vars)
    shader.vertexShader='varying vec3 paintPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      paintPoint=(modelMatrix * vec4(transformed,1.)).xyz;
      #include <project_vertex>`)
    const normals=T.ShaderChunk.normal_fragment_maps
      .replace('mapN.xy *= normalScale;',`mapN.xy *= normalScale;
        if(weightOfPaint>0.){
          vec3 secondN=texture2D(paintNormal,vNormalMapUv*grainRatio).xyz*2.-1.;
          secondN.xy*=reliefScale;
          mapN=mix(mapN,secondN,weightOfPaint);
        }`)
      .replace('dHdxy_fwd()','dHdxy_fwd()*mix(1.,chalkRelief,weightOfPaint)')
    shader.fragmentShader=world+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float weightOfPaint=paintWeight();
        if(weightOfPaint>0.){
          vec3 applied=pigment;
          #ifdef USE_MAP
            applied*=texture2D(paintColour,vMapUv*grainRatio).rgb;
          #endif
          diffuseColor.rgb=mix(diffuseColor.rgb,applied,weightOfPaint);
        }`).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        if(weightOfPaint>0.){
          float alternate=satin;
          #ifdef USE_ROUGHNESSMAP
            alternate*=texture2D(paintRoughness,vRoughnessMapUv*grainRatio).g;
          #endif
          roughnessFactor=mix(roughnessFactor,alternate,weightOfPaint);
        }`).replace('#include <normal_fragment_maps>',normals)
  }
  return vars
}

// Retain a fast-moving tip and the bends in a long stroke. Discard the
// least significant interior point, measured against adjacent segments.
export function simplify(path){
  if(path.length<=capacity)return
  const segment=new T.Vector3(),delta=new T.Vector3()
  let best=1,min=Infinity
  for(let j=1;j<path.length-1;j++){
    const a=path[j-1],b=path[j],c=path[j+1]
    segment.subVectors(c,a);delta.subVectors(b,a)
    const t=clamp(segment.dot(delta)/Math.max(segment.lengthSq(),1e-10),0,1)
    const score=delta.addScaledVector(segment,-t).lengthSq()+.0009*segment.lengthSq()+
      .1*(b.w-a.w-(c.w-a.w)*t)**2
    if(score<min){min=score;best=j}
  }
  path.splice(best,1)
}
export function brushField(){
  const materials=new Map(),path=[]
  let target=-1,choice=-1
  function add(m,id){
    const list=materials.get(id)||[]
    list.push({m,vars:attach(m)})
    materials.set(id,list)
  }
  function clear(){
    if(!path.length)return false
    for(const {vars} of materials.get(target))vars.marks.value=0
    path.length=0
    target=choice=-1
    return true
  }
  function touch(hit,id,j,sample,diameter){
    const list=materials.get(id)
    if(!hit||hit.object.userData.target!==id||!list||!Number.isFinite(diameter))return 0
    if(target!==id||choice!==j){
      clear()
      target=id;choice=j
      for(const {m,vars:v} of list){
        const p=sample(m,id,j)
        v.pigment.value.copy(p.colour)
        v.satin.value=p.roughness
        if(id===0)v.chalkRelief.value=p.bump/m.bumpScale
        else{
          v.grainRatio.value=p.ratio
          v.paintColour.value=p.source.map
          v.paintNormal.value=p.source.normalMap
          v.paintRoughness.value=p.source.roughnessMap
          v.reliefScale.value.copy(p.source.normalScale)
        }
      }
    }
    const {point:p,distance:d}=hit
    const r=clamp(d*diameter*.5,.035,.52)
    const last=path.at(-1)
    if(last&&p.distanceToSquared(last)<(.055*r)**2)return path.length
    path.push(new T.Vector4(p.x,p.y,p.z,r))
    simplify(path)
    for(const {vars} of list){
      path.forEach((p,i)=>vars.strokes.value[i].copy(p))
      vars.marks.value=path.length
    }
    return path.length
  }
  return {add,touch,clear}
}
