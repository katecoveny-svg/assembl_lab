// The light in the garden. It was followed through the leaves ahead of time (light-tools/garden.py) and kept for every cell of a box of air
// round the house: how bright, how blue, from which side, and how much of the sun gets that far. Leaves, stones, steps and ground look up the
// air they stand in. The sun itself is drawn live, and shines through what is thin.
export function garden({T,renderer,heaven,low,posts}){
 const base=new URL('./light/',import.meta.url).href,KEY='?v=2',V=(...a)=>new T.Vector3(...a)
 const none=new T.Data3DTexture(new Uint8Array(16).fill(128),1,1,4);none.format=T.RGBAFormat;none.minFilter=none.magFilter=T.LinearFilter;none.unpackAlignment=1;none.needsUpdate=true
 const u={airPic:{value:none},airLo:{value:V()},airStep:{value:V(1,1,1)},airN:{value:V(1,1,1)},airMost:{value:V(.4,.15,.1)},lampLevel:{value:0},airGain:{value:1},twilight:heaven.u.twilight,posts:{value:posts}}
 const ready=fetch(base+'air.pack'+KEY).then(r=>{if(!r.ok)throw Error('air.pack');return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}).then(b=>{
  const all=new Uint8Array(b),k=all[0]+all[1]*256,q=JSON.parse(new TextDecoder().decode(all.subarray(2,2+k))),[x,y,z]=q.n,o=new Uint8Array(x*y*z*16);let i=2+k
  // kept as steps from one cell to the next: light, mood by mood, one channel after another
  for(let s=0;s<4;s++)for(let c=0;c<4;c++)for(let r=0;r<y*z;r++)for(let j=0,v=0,a=((s*z*y+r)*x)*4+c;j<x;j++,a+=4)o[a]=v=v+all[i++]&255
  const t=new T.Data3DTexture(o,x,y,z*4);t.format=T.RGBAFormat;t.minFilter=t.magFilter=T.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;renderer.initTexture(t);u.airPic.value=t
  u.airLo.value.set(...q.lo);u.airStep.value.set(...q.step);u.airN.value.set(...q.n);u.airMost.value.set(...q.most)
 })
 const vary='varying vec3 vMean,vLean,vSpot; varying vec4 vLamp; varying float vSunny;\n'
 const vertex=vary+`uniform highp sampler3D airPic; uniform vec3 airLo,airStep,airN,airMost; uniform float twilight,lampLevel,airGain;
  void breathe(vec3 p){
   vec3 g=(clamp((p-airLo)/airStep,vec3(0.),airN-1.)+.5)/vec3(airN.xy,airN.z*4.);vec4 a=vec4(0.),b=a,c=a,d=a;
   if(twilight<1.){a=textureLod(airPic,g,0.);b=textureLod(airPic,g+vec3(0.,0.,.25),0.);}
   if(twilight>0.){c=textureLod(airPic,g+vec3(0.,0.,.5),0.);d=textureLod(airPic,g+vec3(0.,0.,.75),0.);}
   vec3 A=a.rgb*a.rgb*airMost.x*(1.-twilight),C=c.rgb*c.rgb*airMost.y*twilight;float x=dot(A,vec3(.2126,.7152,.0722)),y=dot(C,vec3(.2126,.7152,.0722));
   // An eye looking into the shade opens up for it, and more so from indoors at the banks behind and beside the house (airGain). So does this. A camera would also take some of the blue out.
   float bright=max(x+y,1e-5)/(airMost.x*(1.-twilight)+airMost.y*twilight);
   vMean=(A+C)*pow(clamp(bright,.03,1.),-.34)*mix(1.32,1.80,twilight)*vec3(1.07,1.,.86);vLean=((b.xyz*255.-128.)*x+(d.xyz*255.-128.)*y)/(127.*max(x+y,1e-5))*1.6;vSunny=mix(a.w,c.w,twilight);vSpot=p;float bank=max(smoothstep(-2.2,-4.4,p.z),smoothstep(-9.6,-11.,p.x)*smoothstep(4.6,2.6,p.z));vMean*=1.+(airGain-1.)*mix(1.,.16,max(1.-bank,smoothstep(.03,.55,vSunny)));
   vLamp=vec4(vec3(clamp(p.x,-9.,9.5),4.3,1.)-p,d.w*d.w*airMost.z*lampLevel);
  }
 `
 const fragment=vary+`uniform vec3 posts[6]; uniform float twilight;
  // what lands on something facing n here, from everywhere but the sun
  vec3 airOn(vec3 n){
   vec3 e=vMean*max(1.+dot(vLean,n),.10);
   if(vLamp.w>0.)e+=1.6*vec3(1.24,.98,.69)*vLamp.w*max(.08,1.+1.9*dot(normalize(vLamp.xyz),n));
   return e;
  }
  // the shaded lights beside the steps
  vec3 postOn(vec3 n){
   if(twilight<=0.||vSpot.z<2.4||abs(vSpot.x)>4.6)return vec3(0.);
   vec3 v=posts[int(clamp(floor((vSpot.z-4.035)/2.16+.5),0.,5.))]-vSpot;float d=dot(v,v);
   return vec3(1.,.60,.29)*.105*twilight*max(0.,.12+dot(n,v)/sqrt(d+1e-4))/(d+.035)*smoothstep(5.2,1.2,d)*smoothstep(-.10,.10,v.y+.1);
  }
 `
 // thin: the colour of the light that comes through. shade: how much of the air's light reaches in here. crisp: whether the sun's shadow is looked up for every pixel
 const lit=({thin='vec3(0.)',shade='1.',gloss=1,crisp=!low}={})=>`
  vec3 geometryPosition=-vViewPosition,geometryNormal=normal,geometryViewDir=normalize(vViewPosition),geometryClearcoatNormal=vec3(0.);
  vec3 N_=normal*mat3(viewMatrix),thin=${thin};float shade_=${shade};
  reflectedLight.indirectDiffuse+=(material.diffuseColor*airOn(N_)+thin*airOn(-N_))*shade_+material.diffuseColor*postOn(N_)+thin*postOn(-N_);
  #if NUM_DIR_LIGHTS > 0
   IncidentLight directLight;getDirectionalLightInfo(directionalLights[0],directLight);float gets=vSunny;
   ${crisp?`#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    // Near the house the sun's own shadow; past its edge, what was followed.
    vec3 at_=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;float out_=smoothstep(.84,.97,2.*max(abs(at_.x-.5),abs(at_.y-.5)));DirectionalLightShadow S_=directionalLightShadows[0];
    if(out_<1.)gets=mix(getShadow(directionalShadowMap[0],S_.shadowMapSize,S_.shadowIntensity,S_.shadowBias,S_.shadowRadius,vDirectionalShadowCoord[0]),gets,out_);
   #endif`:''}
   directLight.color*=gets;
   RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
   reflectedLight.directDiffuse+=directLight.color*max(0.,-dot(geometryNormal,directLight.direction))*thin*RECIPROCAL_PI;
  #endif
  // A leaf shines with the sky it can see, and only as much of it as there is up there.
  reflectedLight.indirectSpecular+=airOn(reflect(-geometryViewDir,normal)*mat3(viewMatrix))*EnvironmentBRDF(geometryNormal,geometryViewDir,material.specularColor,material.specularF90,material.roughness)*shade_*${gloss.toFixed(2)};
 `
 // wave: how far this moves in the wind. colour: what it does to its own colour. rough: how far its shine is spread
 function dress(m,{key,wave='',colour='',before='',uniforms={},sharp=0,...how}={}){
  m.customProgramCacheKey=()=>'ridge-air-1 '+key
  m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,u,uniforms)
   s.vertexShader=(wave?'uniform float elapsed;\n':'')+'varying vec2 vLeaf;\n'+vertex+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vLeaf=uv;breathe(position);${wave}`)
   s.fragmentShader='varying vec2 vLeaf;\n'+s.fragmentShader.replace('void main() {',fragment+before+'\nvoid main() {\nvec3 root=vSpot;')
    .replace('#include <color_fragment>',colour||'#include <color_fragment>').replace('#include <alphatest_fragment>','')
    .replace('#include <map_fragment>',sharp?`diffuseColor*=texture2D(map,vMapUv,-${sharp.toFixed(1)});`:'#include <map_fragment>')
    .replace('#include <normal_fragment_maps>',sharp?`vec3 faces_=texture2D(normalMap,vNormalMapUv,-${(sharp+.4).toFixed(1)}).xyz*2.-1.;faces_.xy*=normalScale;normal=normalize(tbn*faces_);`:'#include <normal_fragment_maps>')
    .replace('#include <lights_fragment_begin>',lit(how)).replace('#include <lights_fragment_maps>','').replace('#include <lights_fragment_end>','')
  }
  return m
 }
 return {u,ready,dress,dispose(){u.airPic.value.dispose()}}
}
