// The light in the Ridge House. It was followed through these very shapes ahead of time (light-tools/): daylight, the last of the sun, and
// the lamps, each until it had bounced itself out. Flat surfaces keep theirs in a picture, everything small or soft at its corners.
// The page only has to look it up, so there are no lights and no shadow passes to pay for indoors.
import {mirrorFloor,mirrorGlsl} from './floor.mjs?v=bay21'

export function followed({T,renderer,scene,phone,dusk}){
 const floor=mirrorFloor({T,renderer,scene,level:3.2,share:phone?.38:.5})
 const base=new URL('./light/',import.meta.url).href,KEY='?v=2'
 const one=(r=0,g=0,b=0)=>{const t=new T.DataTexture(new Uint8Array([r,g,b,255]),1,1);t.needsUpdate=true;return t}
 const u={dayPic:{value:one()},duskPic:{value:one()},lampPic:{value:one()},picMost:{value:new T.Vector3(1,1,1)},cornerMost:{value:new T.Vector3(1,1,1)},twilight:{value:+dusk},lampLevel:{value:0},
  roomA:{value:null},roomB:{value:null},probed:{value:0},roomGain:{value:1}}
 const lit=[],file=n=>fetch(base+n+KEY).then(r=>{if(!r.ok)throw Error(n);return r})
 const picture=async n=>{
  const t=await new T.TextureLoader().loadAsync(base+n+'.avif'+KEY).catch(()=>new T.TextureLoader().loadAsync(base+n+'.webp'+KEY))
  t.colorSpace=T.NoColorSpace;t.flipY=false;t.generateMipmaps=false;t.minFilter=t.magFilter=T.LinearFilter;renderer.initTexture(t);return t
 }
 const start=Promise.all([file('house.json').then(r=>r.json()),file('corners.pack').then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())]),had={}
 const mood=async d=>{const n=d?'dusk':'day';had[n]??=picture(n);u[n+'Pic'].value=await had[n]}
 const only=d=>{const n=d?'day':'dusk';had[n]?.then(t=>{u[n+'Pic'].value=one();t.dispose()});delete had[n]}
 const ready=Promise.all([start,mood(dusk),picture('lamp').then(t=>{u.lampPic.value=t})])
 // Where each corner looks for its light. Twelve numbers: for a flat face, where it is in the picture; otherwise the light itself.
 async function dress(meshes){
  const [meta,buffer]=await start,all=new Uint8Array(buffer),n=meta.corners;let first=0
  u.picMost.value.set(...meta.picture);u.cornerMost.value.set(...meta.corner)
  // Each column is kept as the step from one corner to the next.
  const wide=new Uint8Array(n*12);for(let k=0,q=0;k<12;k++)for(let i=0,j=k,v=0;i<n;i++,j+=12)wide[j]=v=v+all[q++]&255
  for(const [i,m] of meshes.entries()){
   const count=m.geometry.attributes.position.count,want=meta.meshes[i];if(!want||want[1]!==count)throw Error('The light was made for another house: '+m.name+' '+count+' '+want)
   const b=new T.InterleavedBuffer(wide.subarray(first*12,(first+count)*12),12);for(const [k,name] of ['la','lb','lc'].entries())m.geometry.setAttribute(name,new T.InterleavedBufferAttribute(b,4,4*k,true))
   first+=count
  }
  if(first!==n)throw Error('The light was made for another house')
 }
 let dressed=null
 const vertex=`attribute vec4 la,lb,lc; varying vec4 vLa,vLb,vLc; varying vec3 vPlace;\n`
 const common=`
  varying vec4 vLa,vLb,vLc; varying vec3 vPlace;
  uniform sampler2D dayPic,duskPic,lampPic; uniform vec3 picMost,cornerMost; uniform float twilight,lampLevel,roomGain;
  vec3 opened(sampler2D t,vec2 at){return pow(textureLod(t,at,0.).rgb,vec3(1./.375));}
  // All the light that lands here, whichever way it came.
  vec3 came(vec3 place){
   vec4 b=clamp(vLb,0.,1.);vec3 e;
   if(b.a>.5){
    vec2 at=vec2(dot(vLa.xy,vec2(65280.,255.)),dot(vLa.zw,vec2(65280.,255.)))/65535.;
    vec3 outside=twilight<=0.?opened(dayPic,at)*picMost.x:twilight>=1.?opened(duskPic,at)*picMost.y:mix(opened(dayPic,at)*picMost.x,opened(duskPic,at)*picMost.y,twilight);
    e=outside+opened(lampPic,at)*picMost.z*lampLevel;
   }else{
    vec3 a=clamp(vLa.rgb,0.,1.),c=clamp(vLc.rgb,0.,1.);
    e=mix(a*a*cornerMost.x,b.rgb*b.rgb*cornerMost.y,twilight)+c*c*cornerMost.z*lampLevel;
   }
   // A room is many times dimmer than the day outside its window. An eye takes both in at once, and so does this: indoors is lifted, the
   // sun on the floor much less than the corners.
   vec3 r=rooms(place);float k=max(r.x,max(r.y,r.z))*(roomGain-1.);
   return e*(1.+k)/(1.+k*dot(e,vec3(.3,.6,.1))*.42);
  }
 `
 // What a surface mirrors indoors is the room it stands in: a small picture taken from the middle of it, read as if the room were a box.
 const mirrored=`
  uniform sampler2D roomA,roomB; uniform float probed;
  // The three parts of the house you can stand in: living level, bedroom floor, wine cellar.
  vec3 rooms(vec3 p){
   float up=step(6.1,p.y),down=step(p.y,3.05);
   return vec3((1.-up)*(1.-down)*smoothstep(2.95,2.80,p.z)*step(-9.3,p.x)*step(p.x,10.4)*step(-3.4,p.z)*step(p.y,5.95),
    up*smoothstep(3.42,3.25,p.z)*step(-10.4,p.x)*step(p.x,-1.55)*step(-3.4,p.z)*step(p.y,9.2),down*step(2.8,p.x)*step(p.x,8.5)*step(-2.8,p.z)*step(p.z,2.1)*step(.6,p.y));
  }
  vec3 inBox(vec3 p,vec3 r,vec3 lo,vec3 hi,vec3 c){vec3 t=max((lo-p)/r,(hi-p)/r);return p+r*max(min(min(t.x,t.y),t.z),.02)-c;}
  vec3 mirrored(vec3 p,vec3 r,float rough){
   r+=vec3(1e-5);
   #ifdef ENVMAP_TYPE_CUBE_UV
   vec3 sky=textureCubeUV(envMap,envMapRotation*r,rough).rgb*envMapIntensity;
   vec3 in_=rooms(p);float low=in_.x,high=in_.y;
   vec3 indoors=vec3(0.);
   if(low>0.)indoors=textureCubeUV(roomA,inBox(p,r,vec3(-9.15,3.2,-3.2),vec3(10.2,5.8,2.77),vec3(-1.2,4.5,.35)),rough).rgb;
   else if(high>0.)indoors=textureCubeUV(roomB,inBox(p,r,vec3(-10.1,6.24,-3.2),vec3(-1.7,9.15,3.24),vec3(-5.4,7.7,.4)),rough).rgb;
   return mix(sky,indoors,(low+high)*probed);
   #else
   return vec3(0.);
   #endif
  }
 `
 function light(m,surfaceOf='',{cloth=false,floor:ground=false,boards=false,detail=''}={}){
  m.customProgramCacheKey=()=>'ridge-followed-3 '+m.name+(m.map?' map':'')
  m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,u,ground?floor.u:{})
   s.vertexShader=(boards?'attribute vec4 edge; varying vec4 vEdge;\n':'')+vertex+s.vertexShader.replace('#include <project_vertex>',(boards?'#include <project_vertex>\nvEdge=edge;':'#include <project_vertex>')+'\nvLa=la;vLb=lb;vLc=lc;vPlace=(modelMatrix*vec4(transformed,1.)).xyz;')
   s.fragmentShader=s.fragmentShader
    .replace('void main() {',(boards?'varying vec4 vEdge;\n':'')+mirrored+common+detail+(ground?mirrorGlsl:'')+'\nvoid main() {\nvec3 place=vPlace;')
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     vec3 across=nonPerturbedNormal*mat3(viewMatrix);
     ${surfaceOf}`)
    .replace('#include <lights_fragment_begin>',`
     vec3 geometryPosition=-vViewPosition,geometryNormal=normal,geometryViewDir=normalize(vViewPosition),geometryClearcoatNormal=vec3(0.);
     vec3 lands=came(place);float much=dot(lands,vec3(.3,.6,.1));
     reflectedLight.indirectDiffuse+=lands*material.diffuseColor;
     vec3 bounce=inverseTransformDirection(normalize(mix(reflect(-geometryViewDir,normal),normal,material.roughness*material.roughness)),viewMatrix);
     float dim=mix(.22,1.,smoothstep(0.,.16,much));
     vec3 shows=mirrored(place,bounce,material.roughness),sheen=EnvironmentBRDF(geometryNormal,geometryViewDir,material.specularColor,material.specularF90,material.roughness);
     ${ground?`if(under.w>0.&&across.y>.98&&abs(place.y-3.2)<.012){
      // A sealer over the concrete: nearly nothing looking straight down, a great deal looking along it.
      vec4 g=underfoot(place,material.roughness);float low_=1.-clamp(dot(geometryNormal,geometryViewDir),0.,1.);shows=mix(shows,g.rgb,g.a);dim=mix(dim,1.,g.a);sheen=mix(sheen,vec3(.06+.80*pow(low_,3.6)),g.a);
      reflectedLight.indirectDiffuse*=1.-sheen*g.a;}`:''}
     reflectedLight.indirectSpecular+=shows*sheen*dim${cloth?'*.35':''};
     ${cloth?'float nap=pow(1.-clamp(abs(dot(geometryNormal,geometryViewDir)),0.,1.),3.);reflectedLight.indirectDiffuse+=lands*(material.diffuseColor*.35+.012)*nap;':''}`)
    .replace('#include <lights_fragment_maps>','').replace('#include <lights_fragment_end>','').replace('#include <aomap_fragment>','')
  }
  lit.push(m)
 }
 // How far in the eye is: outside, on the threshold, or in one of the rooms.
 const soft=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)}
 function eye(p){
  const living=p.y>3&&p.y<6.1?soft(4.6,2.6,p.z):0,bed=p.y>=6.1&&p.y<9.3?soft(5,3.1,p.z):0,cellar=p.y<=3?soft(3.4,1.9,p.z)*soft(2.2,3,p.x):0,k=Math.max(living,bed,cellar),t=u.twilight.value
  u.roomGain.value=1+((1-t)*(.5+2.5*k)+t*(.8+.1*k))
 }
 // The two small pictures of the rooms, taken again whenever the light outside or the lamps change.
 const cubes=[0,1].map(()=>new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType,generateMipmaps:false})),eyes=cubes.map((c,i)=>{const e=new T.CubeCamera(.05,400,c);e.position.set(...(i?[-5.4,7.7,.4]:[-1.2,4.5,.35]));return e})
 let maker=null,kept=[null,null]
 function probe(){
  maker??=new T.PMREMGenerator(renderer);const map=renderer.shadowMap.needsUpdate;renderer.shadowMap.needsUpdate=false
  for(let pass=0;pass<(u.probed.value?1:2);pass++)for(const [i,e] of eyes.entries()){e.update(renderer,scene);const r=maker.fromCubemap(cubes[i].texture);kept[i]?.dispose();kept[i]=r;u[i?'roomB':'roomA'].value=r.texture;if(i)u.probed.value=1}
  renderer.shadowMap.needsUpdate=map
 }
 // The floor's own picture of the room, for as long as someone is standing in it.
 let heavy=null
 function reflect(camera){
  const p=camera.position,here=p.y>3.4&&p.y<6.1&&p.z<4.4&&p.x>-9.6&&p.x<10.7
  if(!here){floor.off();return}
  if(!heavy){heavy=[];scene.traverse(o=>{if(o.isMesh&&(o.name==='polished'||o.parent?.name.startsWith('Ridge vegetation')&&!/sky|cloud|gulf|sea|headlands|horizon/i.test(o.name)))heavy.push(o)})}
  floor.draw(camera,heavy)
 }
 return {u,mirrored,lit:light,ready,mood,only,probe,eye,reflect,dress(m){dressed=dress(m);dressed.catch(()=>{})},settle:()=>Promise.all([ready,dressed]),
  dispose(){floor.dispose();for(const c of cubes)c.dispose();for(const k of kept)k?.dispose();maker?.dispose();for(const k of ['dayPic','duskPic','lampPic'])u[k].value.dispose()}}
}
