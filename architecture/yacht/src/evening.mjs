// The evening on the front pages, for this studio's own renderer: the same clouds and light, and the true line of the far shore
// (agency-home/showcase/moonrise/dusk.js). It stands behind the boat, and is what her paint, her glass and the water mirror.
import * as T from 'three'

const base='/agency-home/showcase/moonrise/sky/',issue='?r=dusk13',K=2,SK=Math.sinh(K),OCEAN=[.004,.010,.014]
// Where the sun has gone down, as the exterior view sees it: behind the boat, a little to the right.
const west=new T.Vector3(-.21,.055,-.976).normalize()
const face=Math.atan2(west.x,-west.z)-18*Math.PI/180

let asked=null
export const evening=()=>asked??=load().catch(e=>{asked=null;throw e})

async function load(){
  const bytes=async n=>{const r=await fetch(base+n+issue);if(!r.ok)throw new Error(n);return r.arrayBuffer()}
  const [cloud,line,broad]=await Promise.all([new T.TextureLoader().loadAsync(base+'dusk.webp'+issue),bytes('land.bin'),bytes('dusk.bin')])
  const land=new Uint16Array(line),light=new Uint16Array(broad),half=T.DataUtils.toHalfFloat
  Object.assign(cloud,{colorSpace:T.NoColorSpace,flipY:false,wrapS:T.RepeatWrapping,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,needsUpdate:true})
  const table=(data,w,h)=>{const t=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType);t.wrapS=T.RepeatWrapping;t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t}
  // The light itself is a small picture in 16 bits. The large one only says how much brighter or darker the cloud is than that.
  const W=256,H=64,lum=new Uint16Array(W*H*4)
  for(let i=0;i<W*H;i++){for(let k=0;k<3;k++)lum[i*4+k]=half((light[i*3+k]/65535)**2*32);lum[i*4+3]=half(1)}
  const shore=new Uint16Array(land.length);for(let i=0;i<land.length;i++)shore[i]=half(land[i]/65535*8-1)
  const uniforms={duskCloud:{value:cloud},duskLight:{value:table(lum,W,H)},duskShore:{value:table(shore,land.length/4,1)},duskFace:{value:face},duskHills:{value:1}}
  return {uniforms,glsl,blue,west,around:around(cloud.image,light,land),dome:night=>dome(uniforms,night),shore:()=>farShore(uniforms)}
}

const glsl=`
uniform sampler2D duskCloud,duskLight,duskShore;uniform float duskFace,duskHills;
float duskTurn(vec3 d){float a=atan(d.x,-d.z)-duskFace+9.42477796;return a-floor(a/6.28318531)*6.28318531-3.14159265;}
float duskLift(vec3 d){return asin(clamp(d.y,-1.,1.))*57.2957795;}
vec3 duskTap(float phi,float el,float lod){
  float x=phi*${(SK/Math.PI).toFixed(7)},s=log(abs(x)+sqrt(x*x+1.))*.5*(x<0.?-1.:1.),e=max(el,.12);
  vec2 at=vec2(s*.5+.5,1.-(e<45.?e/45.*.8:(e-45.)/45.*.2+.8));
  return textureLod(duskLight,at,0.).rgb*exp2((textureLod(duskCloud,at,lod).rgb-.5)*4.);
}
// Three lines of land, the nearest darkest, with evening haze lying along the water in front of each.
vec3 duskLand(vec3 c,float phi,float el,float soft){
  if(duskHills<.5)return c;
  vec3 h=textureLod(duskShore,vec2(phi/6.28318531+.5,.5),0.).rgb,haze=duskTap(phi,1.6,4.)*.55;float far=exp(-2.6*max(el,0.));
  c=mix(c,mix(vec3(.128,.120,.160),haze,far*.42),smoothstep(h.b+soft,h.b-soft,el));
  c=mix(c,mix(vec3(.060,.064,.092),haze,far*.34),smoothstep(h.g+soft,h.g-soft,el));
  return mix(c,mix(vec3(.036,.042,.056),haze,far*.16),smoothstep(h.r+soft,h.r-soft,el));
}
// The front pages' film curve, turned round through this studio's own, so an evening is the same colour in both.
vec3 duskShown(vec3 light){
  vec3 x=light*1.12;float peak=max(x.r,max(x.g,x.b));if(peak>.62)x*=(1.-.1444/(peak-.24))/peak;
  x=min(x,vec3(.965));peak=max(x.r,max(x.g,x.b));if(peak>.76)x*=(.0576/(1.-peak)+.52)/peak;
  float low=min(x.r,min(x.g,x.b));return x+(low<.04?sqrt(max(low,0.)*.16)-low:.04);
}
// lod: how rough the thing that mirrors it is.
vec3 duskSeen(vec3 d,float lod){float phi=duskTurn(d),el=duskLift(d);return duskShown(duskLand(duskTap(phi,el,lod),phi,el,.05+.12*lod));}
`
// After the sun has gone, what is left of it is blue.
const blue='vec3(.21,.26,.43)'

function dome(uniforms,night){
  const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms,
    vertexShader:'varying vec3 where;void main(){vec4 w=modelMatrix*vec4(position,1.);where=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:glsl+`varying vec3 where;void main(){
      vec3 d=normalize(where);float phi=duskTurn(d),el=duskLift(d);
      gl_FragColor=vec4(duskShown(duskLand(duskTap(phi,el,0.),phi,el,max(fwidth(el),.012)))${night?'*'+blue:''},1.);
    }`})
  const o=new T.Mesh(new T.SphereGeometry(700,48,32),m)
  // Nearer things are drawn first, so the sky is only worked out where it shows.
  o.name='Evening';o.renderOrder=100;o.frustumCulled=false;o.raycast=()=>{};return o
}

// The same three lines of land on a clear afternoon.
function farShore(uniforms){
  const m=new T.ShaderMaterial({side:T.BackSide,transparent:true,depthWrite:false,fog:false,uniforms,
    vertexShader:'varying vec3 where;void main(){vec4 w=modelMatrix*vec4(position,1.);where=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:glsl+`varying vec3 where;void main(){
      vec3 d=normalize(where);float phi=duskTurn(d),el=duskLift(d),soft=max(fwidth(el),.012);
      vec3 h=textureLod(duskShore,vec2(phi/6.28318531+.5,.5),0.).rgb,haze=vec3(.60,.73,.80);
      float top=max(h.r,max(h.g,h.b)),far=exp(-1.4*max(el,0.));if(el>top+soft)discard;
      vec3 c=mix(vec3(.30,.42,.52),haze,.40+.30*far);
      c=mix(c,mix(vec3(.13,.23,.27),haze,.22+.30*far),smoothstep(h.g+soft,h.g-soft,el));
      c=mix(c,mix(vec3(.06,.13,.12),haze,.12+.18*far),smoothstep(h.r+soft,h.r-soft,el));
      gl_FragColor=vec4(c,smoothstep(top+soft,top-soft,el));
    }`})
  const o=new T.Mesh(new T.SphereGeometry(700,96,48),m);o.name='Far shore';o.frustumCulled=false;o.raycast=()=>{};return o
}

// The same evening as a small picture of everything around, for paint and chrome: water below, land at its edge.
function around(image,light,land){
  const w=512,h=256,cw=1024,ch=256,BW=256,BH=64,c=document.createElement('canvas');c.width=cw;c.height=ch
  const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(image,0,0,cw,ch)
  const px=x.getImageData(0,0,cw,ch).data,half=T.DataUtils.toHalfFloat,o=new Uint16Array(w*h*4),clip=(v,n)=>Math.min(n-1,Math.max(0,v|0)),n=land.length/4
  const at=(phi,el)=>{
    phi=((phi+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI
    const s=Math.asinh(phi*SK/Math.PI)/K*.5+.5,e=Math.max(el,.3),t=e<45?e/45*.8:.8+(e-45)/45*.2,k=(clip((1-t)*ch,ch)*cw+clip(s*cw,cw))*4,b=(clip((1-t)*BH,BH)*BW+clip(s*BW,BW))*3
    return [0,1,2].map(q=>(light[b+q]/65535)**2*32*2**((px[k+q]/255-.5)*4))
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const a=((i+.5)/w-.5)*Math.PI*2,b=((j+.5)/h-.5)*Math.PI,X=Math.cos(a)*Math.cos(b),Y=Math.sin(b),Z=Math.sin(a)*Math.cos(b)
    const phi=Math.atan2(X,-Z)-face,el=Math.asin(Y)*180/Math.PI,k=(j*w+i)*4,q=at(phi,Math.abs(el)),m=((Math.floor((phi/(2*Math.PI)+.5)*n)%n)+n)%n
    const hill=el>0&&el<land[m*4+1]/65535*8-1,f=el<0?.05+.95*(1-Math.min(1,-Y))**4:1
    for(let r=0;r<3;r++)o[k+r]=half(hill?[.06,.064,.09][r]:el<0?q[r]*f*.85+OCEAN[r]:q[r]);o[k+3]=half(1)
  }
  const map=new T.DataTexture(o,w,h,T.RGBAFormat,T.HalfFloatType);map.mapping=T.EquirectangularReflectionMapping;map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;return map
}
