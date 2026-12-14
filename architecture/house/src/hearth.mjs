import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// The fire pit's wood fire. Layered flame tongues are drawn by a shader (a
// teardrop body broken up by rising noise, hot pale core to orange and deep
// red tips, soft additive edges) and turned to face the camera. A glowing
// ember bed, charred logs with glowing undersides and a few rising sparks
// share one irregular flicker with the warm light on the deck. Four draws and one light.
const flickerAt=t=>.86+.07*Math.sin(t*7.3+Math.sin(t*2.1)*1.7)+.05*Math.sin(t*13.7+1.3)+.04*Math.sin(t*23.1+Math.sin(t*5.7)*2)
const noiseGLSL=`
  float fireHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float fireNoise(vec3 x){
    vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
    float n=mix(mix(mix(fireHash(i),fireHash(i+vec3(1,0,0)),f.x),mix(fireHash(i+vec3(0,1,0)),fireHash(i+vec3(1,1,0)),f.x),f.y),
                mix(mix(fireHash(i+vec3(0,0,1)),fireHash(i+vec3(1,0,1)),f.x),mix(fireHash(i+vec3(0,1,1)),fireHash(i+1.),f.x),f.y),f.z);
    return n*2.-1.;
  }`
export function hearth({add,root},x,z,{day=false,enclosed=false,level=1}={}){
  const clock={value:0},flick={value:1}
  const y0=enclosed?.314:.665
  const light=new T.PointLight(0xff9a4a,day?2.6:6,day?3.6:6.2,1.7)
  light.intensity*=level
  light.position.set(x,y0+.42,z+(enclosed?.29:0))
  root.add(light)
  // Charred logs, crossing in the bowl, with heat glowing through cracks underneath.
  const logs=[]
  let seed=4117
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(let i=0;i<7;i++){
    const a=i*2.4+.3,len=.5+.12*rnd(),r=.042+.014*rnd()
    const c=new T.CylinderGeometry(r*.9,r,len,12,6)
    const p=c.attributes.position
    for(let k=0;k<p.count;k++){
      const ang=Math.atan2(p.getZ(k),p.getX(k)),s=1+.08*Math.sin(ang*5+p.getY(k)*9)+.04*Math.sin(ang*11-p.getY(k)*17)
      p.setXYZ(k,p.getX(k)*s,p.getY(k),p.getZ(k)*s)
    }
    c.computeVertexNormals()
    // Local char coordinates: metres along the log and around its girth.
    const uv=new Float32Array(p.count*2)
    for(let k=0;k<p.count;k++){uv[k*2]=p.getY(k)+i*1.7;uv[k*2+1]=(Math.atan2(p.getZ(k),p.getX(k))+Math.PI)*r}
    c.setAttribute('charUV',new T.BufferAttribute(uv,2))
    c.rotateZ(Math.PI/2-.32)
    c.rotateY(a)
    c.translate(x+.12*Math.cos(a),y0+.05+.04*(i%3),z+.12*Math.sin(a))
    logs.push(c)
  }
  for(let i=0;i<40;i++){
    // Rounded charcoal lumps rather than faceted pebbles.
    const c=new T.IcosahedronGeometry(.018+rnd()*.024,1)
    c.scale(1,.55+rnd()*.3,1)
    const a=rnd()*6.28,d=Math.sqrt(rnd())*.36
    c.translate(x+d*Math.cos(a),y0+.012,z+d*Math.sin(a))
    c.setAttribute('charUV',new T.BufferAttribute(new Float32Array(c.attributes.position.count*2).fill(-100),2))
    logs.push(c.index?c.toNonIndexed():c)
  }
  // Deeply charred: near-black alligator checking with a faint sheen, glowing
  // orange in the cracks towards the heart of the fire, and only small flecks
  // of pale ash on the upper faces. Little cool sky reflection.
  const woodMat=new T.MeshStandardMaterial({color:0x1d1714,roughness:.7,metalness:0,envMapIntensity:.25})
  woodMat.onBeforeCompile=shader=>{
    shader.uniforms.flick=flick
    shader.uniforms.fireCentre={value:new T.Vector3(x,y0,z)}
    shader.vertexShader='attribute vec2 charUV; varying vec2 vCharUV; varying vec3 vFirePos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vFirePos=(modelMatrix*vec4(transformed,1.)).xyz; vCharUV=charUV;')
    shader.fragmentShader='uniform float flick; uniform vec3 fireCentre; varying vec3 vFirePos; varying vec2 vCharUV;\n'+noiseGLSL+'\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 worldNormal=normalize((vec4(vNormal,0.)*viewMatrix).xyz);
        float charCrack,scale;
        if(vCharUV.x<-50.){
          // Charcoal lumps: an irregular crack network.
          charCrack=1.-smoothstep(0.,.08,abs(fireNoise(vFirePos*45.)));
          scale=fireNoise(vFirePos*20.)*.5+.5;
        }else{
          // Alligator checking: staggered blocks along the grain, split by fine cracks.
          vec2 q=vCharUV+vec2(.012,.008)*vec2(fireNoise(vec3(vCharUV*23.,1.)),fireNoise(vec3(vCharUV*19.,5.)));
          float row=floor(q.y/.019+.35*fireNoise(vec3(q*6.,4.2)));
          float len=.022+.026*fireHash(vec3(row,1.,9.));
          vec2 cell=vec2(q.x/len+fract(row*.618)+.6*fireNoise(vec3(q*9.,1.7)),q.y/.019+.35*fireNoise(vec3(q*6.,4.2)));
          vec2 f=fract(cell);
          float d=min(min(f.x,1.-f.x)*len*(.6+.8*fireHash(vec3(floor(cell),7.))),min(f.y,1.-f.y)*.019);
          float w=.0012+.0009*(fireNoise(vec3(vCharUV*30.,2.))*.5+.5);
          charCrack=1.-smoothstep(w*.45,w,d);
          scale=fireHash(vec3(floor(cell),3.));
        }
        float ash=smoothstep(.62,.86,fireNoise(vFirePos*21.+7.)*.5+.5)*smoothstep(.35,.9,worldNormal.y)*(1.-charCrack);
        vec3 charred=mix(vec3(.009,.0075,.0065),vec3(.022,.018,.015),scale)*(1.-.6*charCrack);
        diffuseColor.rgb=mix(charred,vec3(.3,.29,.28),ash*.55);`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float low=clamp(smoothstep(fireCentre.y+.075,fireCentre.y,vFirePos.y)*.7+smoothstep(-.1,-.75,worldNormal.y)*.65,0.,1.);
        float near=1.-smoothstep(.1,.42,length(vFirePos.xz-fireCentre.xz));
        float heat=clamp(low*.95+near*low*.4+near*.08,0.,1.);
        totalEmissiveRadiance+=vec3(2.1,.5,.07)*charCrack*heat*flick+vec3(.6,.13,.02)*low*near*flick*.35;`)
  }
  woodMat.customProgramCacheKey=()=>'fire-wood-charred'
  const wood=add(mergeGeometries(logs.map(g=>g.index?g.toNonIndexed():g),false),woodMat)
  wood.castShadow=false
  // The ember bed breathes heat between the logs.
  const bedMat=new T.ShaderMaterial({
    uniforms:{clock,flick},
    vertexShader:'varying vec2 vBed; void main(){vBed=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform float clock,flick; varying vec2 vBed;\n'+noiseGLSL+`
      void main(){
        vec2 p=vBed*13.;
        float n=fireNoise(vec3(p,clock*.45))*.5+.5,n2=fireNoise(vec3(p*2.7,clock*1.1+4.))*.5+.5;
        float edge=1.-smoothstep(.22,.4,length(vBed));
        float heat=smoothstep(.42,.88,n*.7+n2*.3)*edge*flick;
        vec3 c=mix(vec3(.045,.03,.025),vec3(1.5,.38,.05),heat)+vec3(2.,.95,.25)*pow(heat,3.);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const bedGeo=new T.CircleGeometry(.4,40)
  bedGeo.rotateX(-Math.PI/2)
  const bed=add(bedGeo,bedMat,x,y0,z)
  bed.castShadow=false
  // Flame tongues: one merged mesh of upright quads that turns to the camera.
  const lay=[[-.2,.05,.24,.42],[-.08,.02,.32,.62],[.07,.04,.3,.56],[.2,.06,.22,.38],[0,.08,.38,.5],[-.14,.1,.2,.33],[.14,.1,.21,.36],[.02,-.04,.26,.46]]
  const tongues=lay.map(([dx,dz,w,h],i)=>{
    const q=new T.PlaneGeometry(w,h)
    q.translate(dx,h/2,dz)
    q.setAttribute('seed',new T.BufferAttribute(new Float32Array(q.attributes.position.count).fill((i*.6180339+.13)%1),1))
    return q
  })
  const flameMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    uniforms:{clock,flick},
    vertexShader:'attribute float seed; varying vec2 vUv; varying float vSeed; void main(){vUv=uv; vSeed=seed; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform float clock,flick; varying vec2 vUv; varying float vSeed;\n'+noiseGLSL+`
      void main(){
        float y=vUv.y,s=vSeed,t=clock*(.9+s*.4);
        float n1=fireNoise(vec3(vUv.x*2.6+s*13.1,y*2.1-t*2.3,s*7.));
        float n2=fireNoise(vec3(vUv.x*5.4+s*3.7,y*4.5-t*3.9,s*3.+5.));
        float n3=fireNoise(vec3(vUv.x*11.+s*9.,y*9.-t*6.1,s*2.+9.));
        float sway=smoothstep(.04,.9,y);
        float xx=vUv.x-.5+(n1*.15+n2*.06)*sway;
        float w=pow(1.-y,.8)*.36*(smoothstep(0.,.2,y)*.4+.6);
        float d=abs(xx)/max(w,.002);
        float breakup=((n2*.5+.5)*.5+n3*.14)*y;
        float body=1.-smoothstep(.45,1.,d+breakup);
        float vfade=smoothstep(0.,.06,y)*(1.-smoothstep(.55,.97,y+n1*.2));
        float shape=body*vfade;
        float temp=clamp(shape*(1.-d*.5)*(1.05-y*.65)*flick,0.,1.);
        vec3 c1=mix(vec3(.5,.05,.008),vec3(1.,.28,.03),smoothstep(.06,.36,temp));
        vec3 c2=mix(c1,vec3(1.,.62,.17),smoothstep(.32,.66,temp));
        vec3 c3=mix(c2,vec3(1.,.92,.72),smoothstep(.66,.95,temp));
        gl_FragColor=vec4(c3*shape*(temp*1.5+.35)*1.7,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const flames=add(mergeGeometries(tongues,false),flameMat,x,y0+.02,z)
  flames.castShadow=flames.receiveShadow=false
  flames.renderOrder=6
  flames.frustumCulled=false
  flames.onBeforeRender=(renderer,scene,camera)=>{
    flames.rotation.y=Math.atan2(camera.position.x-x,camera.position.z-z)
    flames.updateMatrixWorld()
    flames.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse,flames.matrixWorld)
  }
  if(enclosed){
    const base=light.intensity
    return t=>{
      clock.value=t
      flick.value=flickerAt(t)
      light.intensity=base*(flick.value/.86)**2
    }
  }
  // A few sparks lifting off the fire.
  const count=18,motes=new Float32Array(count*3),dust=new T.BufferGeometry()
  dust.setAttribute('position',new T.BufferAttribute(motes,3))
  const sparks=new T.Points(dust,new T.PointsMaterial({size:.018,color:0xffb04a,transparent:true,opacity:.9,depthWrite:false,blending:T.AdditiveBlending}))
  sparks.position.set(x,y0+.08,z)
  sparks.frustumCulled=false
  root.add(sparks)
  const base=light.intensity
  return t=>{
    const f=flickerAt(t)
    clock.value=t
    flick.value=f
    light.intensity=base*(f/.86)**2
    for(let i=0;i<count;i++){
      const life=(i*.372+t*(.32+.11*Math.sin(i)))%1
      dust.attributes.position.setXYZ(i,.16*Math.sin(i*14+life*2.3)+.12*life*life*Math.cos(i),life*(.9+.6*Math.cos(7*i)**2),.14*Math.cos(i*3+life*1.7))
    }
    dust.attributes.position.needsUpdate=true
  }
}
