import * as T from 'three'
import {random} from '../../../shared/garden/random.mjs'

// Grass 004, ambientCG. Site-sized 1.4 m repeat. The mobile pair is a
// 768 px albedo and a 512 px OpenGL tangent normal. These arrive outside
// the entry promise. A lost texture must never hold the camera or tools.
export function turf(onReady,light={value:0}){
  const ready={value:0},colour={value:null},relief={value:null}
  const loader=new T.TextureLoader()
  const load=(file,srgb)=>loader.loadAsync(new URL('../views/'+file,import.meta.url).href)
    .then(t=>{
      if(srgb)t.colorSpace=T.SRGBColorSpace
      t.wrapS=t.wrapT=T.RepeatWrapping
      t.anisotropy=4
      return t
    })
  Promise.allSettled([load('lawn.webp',true),load('lawn-gl.webp',false)]).then(([a,b])=>{
    if(a.status!=='fulfilled'){
      if(b.status==='fulfilled')b.value.dispose()
      return
    }
    colour.value=a.value
    relief.value=b.value||null
    ready.value=b.status==='fulfilled'?2:1
    onReady()
  })
  return (m,shade)=>{
    if(m.userData.lawn)return
    m.userData.lawn=true
    m.roughness=.91
    m.bumpScale=.003
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{rootShade:shade,sward:colour,relief,surveyMap:ready,lightStudy:light})
      shader.fragmentShader=`uniform sampler2D rootShade,sward,relief;
        uniform float surveyMap,lightStudy;\n`+shader.fragmentShader
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 p=vMapUv, patchUV=p*(1./1.4);
        float tuft=texture2D(map,p*.28).r;
        float mottling=texture2D(map,p*.03).r;
        float soil=texture2D(rootShade,vec2(p.x,-p.y)/20.+.5).r;
        if(surveyMap>.5){
          // Break up repeated tufts without stretching or changing scale.
          vec3 sampleA=texture2D(sward,patchUV).rgb;
          vec3 sampleB=texture2D(sward,vec2(-patchUV.y,patchUV.x)+vec2(.417,.231)).rgb;
          float weight=smoothstep(-.83,1.32,sin(1.81*p.x+.7*p.y)+.64*sin(2.14*p.y-.42*p.x));
          vec3 blade=mix(sampleA,sampleB,weight*.79);
          diffuseColor.rgb=.21*diffuseColor.rgb+blade*vec3(.95,1.04,1.13);
          diffuseColor.rgb*=clamp(.98+.57*(tuft-.83)+1.12*(mottling-.83),.77,1.11);
        }else{
          diffuseColor.rgb*=clamp(.85+2.7*(tuft-.83)+3.7*(mottling-.83),.43,1.35);
        }
        diffuseColor.rgb*=mix(vec3(.55,.42,.38),vec3(1.),soil)*soil;
        // The mown grass gives way to long grass, leaf litter and shade as it runs in under the bush.
        float ragged=texture2D(map,p*.21).r*1.6+texture2D(map,p*.057+.3).r*2.6;
        float under=smoothstep(9.6,14.6,length(p)+ragged*1.5-3.4)*step(cameraPosition.y,10.);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.34,.30,.20)+vec3(.004,.004,.001),under);
        // Green is the first colour the eye loses after sunset.
        float lost=clamp(lightStudy-1.,0.,1.);
        float grey=dot(diffuseColor.rgb,vec3(.3,.6,.1));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(grey)*vec3(.80,.86,.74),lost*.20)*(1.-.10*lost);
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        if(surveyMap>1.5){
          vec2 a=texture2D(relief,patchUV).rg*2.-1.;
          vec2 b=texture2D(relief,vec2(-patchUV.y,patchUV.x)+vec2(.417,.231)).rg*2.-1.;
          float weight=smoothstep(-.83,1.32,sin(1.81*p.x+.7*p.y)+.64*sin(2.14*p.y-.42*p.x));
          vec2 grad=mix(a,vec2(b.y,-b.x),weight*.79);
          normal=normalize(normal+mat3(viewMatrix)*vec3(grad.x,0.,-grad.y)*.68);
        }
      `)
    }
  }
}

function surface(){
  const pos=[],norm=[],rgb=[],indices=[]
  function point(x,y,z,n,c,k=1){
    const i=pos.length/3
    pos.push(x,y,z)
    norm.push(n.x,n.y,n.z)
    rgb.push(c.r*k,c.g*k,c.b*k)
    return i
  }
  function geometry(){
    const g=new T.BufferGeometry()
    for(const [name,data] of [['position',pos],['normal',norm],['color',rgb]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,3))
    g.setIndex(indices)
    g.computeBoundingSphere()
    return g
  }
  return {point,indices,geometry}
}

const foliage=()=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
const V=(...args)=>new T.Vector3(...args)

// Short cut blades only break the foreground silhouette. The grass scan
// carries the thousands of subpixel blades farther from the lens.
export function tuftedEdges(add,rectangles,y,exclude){
  const rand=random(829),{point,indices,geometry}=surface()
  for(const [l,r,f,b] of rectangles){
    const count=Math.floor((r-l)*(b-f)*40)
    for(let j=0;j<count;j++){
      const x=l+(r-l)*rand(),z=f+(b-f)*rand()
      if(exclude(x,z))continue
      const patch=Math.sin(4*x+Math.sin(6*z))+Math.sin(z*9-x*.66)
      const hue=new T.Color(patch>.38?0x879b48:patch<-.49?0x596c32:0x6d823a)
      hue.multiplyScalar(.72+rand()*.58)
      const height=.012+rand()*.034+.0034*patch
      for(let k=0;k<3;k++){
        const a=k*2.09+rand(),c=Math.cos(a),s=Math.sin(a),n=V(c*.36,.93,s*.36)
        const w=.0018+.0027*rand(),bend=.01+.024*rand(),h=height*(.46+rand()*.54)
        const i=point(x-w*s,y,z+w*c,n,hue,.26)
        point(x+w*s,y,z-w*c,n,hue,.33)
        point(x+.3*bend*c-w*s,y+.61*h,z+.3*bend*s+w*c,n,hue,.95)
        point(x+bend*c,y+h,z+bend*s,n,hue,1.6)
        indices.push(i,i+2,i+1,i+1,i+2,i+3)
      }
    }
  }
  if(!indices.length)return
  const m=add(geometry(),foliage(),0,0,0)
  m.castShadow=false
  m.userData.lowGrass=true
}
