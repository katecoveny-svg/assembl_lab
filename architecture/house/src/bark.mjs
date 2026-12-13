import * as T from 'three'

// Round, smoothly bending trunks and limbs. Each chain of points becomes one
// centripetal Catmull-Rom tube, so joints bend instead of kinking, and a
// world-space bark shader adds vertical furrows and lichen tone without UVs.
export function barkTubes(chains,{tint=[.15,.128,.095],seed=1}={}){
  const xyz=[],rgb=[],idx=[]
  const n=new T.Vector3(),b=new T.Vector3(),p=new T.Vector3(),v=new T.Vector3()
  chains.forEach(([points,radii,sides=10,perSpan=5],c)=>{
    if(points.length<2)return
    const curve=new T.CatmullRomCurve3(points,false,'centripetal')
    const steps=perSpan*(points.length-1)
    const frames=curve.computeFrenetFrames(steps,false)
    const start=xyz.length/3
    for(let i=0;i<=steps;i++){
      const u=i/steps,span=Math.min(points.length-2,Math.floor(u*(points.length-1))),f=u*(points.length-1)-span
      const r=(radii[span]+(radii[span+1]-radii[span])*f)*(1+.05*Math.sin(u*17+c*3.1+seed))
      curve.getPointAt(u,p)
      for(let k=0;k<=sides;k++){
        const a=k/sides*Math.PI*2
        n.copy(frames.normals[i]).multiplyScalar(Math.cos(a))
        b.copy(frames.binormals[i]).multiplyScalar(Math.sin(a))
        v.copy(n).add(b)
        const ridge=1+.07*Math.sin(a*7+c)*(radii[0]>.03?1:0)
        xyz.push(p.x+v.x*r*ridge,p.y+v.y*r*ridge,p.z+v.z*r*ridge)
        const shade=.84+.16*Math.sin(a*3+c*1.7)+.1*Math.sin(u*9+c)
        rgb.push(tint[0]*shade,tint[1]*shade,tint[2]*shade)
        if(i&&k){
          const q=start+i*(sides+1)+k
          idx.push(q-sides-2,q-1,q-sides-1,q-sides-1,q-1,q)
        }
      }
    }
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function barkMaterial({color=0xffffff,furrow=38,stretch=5,lichen=.16}={}){
  const m=new T.MeshStandardMaterial({color,vertexColors:true,roughness:.96,metalness:0,side:T.DoubleSide})
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vBarkPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vBarkPos=(modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader=`varying vec3 vBarkPos;
      float barkHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float barkNoise(vec3 x){
        vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(mix(barkHash(i),barkHash(i+vec3(1,0,0)),f.x),mix(barkHash(i+vec3(0,1,0)),barkHash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(barkHash(i+vec3(0,0,1)),barkHash(i+vec3(1,0,1)),f.x),mix(barkHash(i+vec3(0,1,1)),barkHash(i+1.),f.x),f.y),f.z);
      }
      `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec3 bp=vBarkPos*vec3(${furrow.toFixed(1)},${stretch.toFixed(1)},${furrow.toFixed(1)});
        float furrows=barkNoise(bp)*.6+barkNoise(bp*2.3)*.4;
        float fade=clamp(length(fwidth(bp))*.5,0.,1.);
        furrows=mix(furrows,.5,fade);
        float lichenPatch=barkNoise(vBarkPos*vec3(2.6,1.1,2.6));
        diffuseColor.rgb*=.58+.78*smoothstep(.18,.82,furrows);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.35,1.42,1.15)+vec3(.02,.025,.012),smoothstep(.62,.86,lichenPatch)*${lichen.toFixed(2)});`)
  }
  m.customProgramCacheKey=()=>'bark'+furrow+stretch+lichen
  return m
}

// Join limbs that share an end point into chains, then build smooth tubes.
// Limbs are [from, to, fromRadius, toRadius] as in shared/garden/woodland.mjs.
export function barkFramework(add,limbs){
  const chains=[]
  let chain=null
  for(const [p,q,r0,r1] of limbs){
    if(chain&&chain[0].at(-1)===p){
      chain[1][chain[1].length-1]=(chain[1].at(-1)+r0)/2
      chain[0].push(q)
      chain[1].push(r1)
    }else{
      const big=r0>.06,mid=r0>.025
      chain=[[p,q],[r0,r1],big?12:mid?8:5,big?6:mid?4:2]
      chains.push(chain)
    }
  }
  if(chains.length)add(barkTubes(chains),barkMaterial())
}
