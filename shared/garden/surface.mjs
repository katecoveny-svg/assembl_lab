import {causticGLSL} from '../rendering/focus.mjs'
import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {random} from './random.mjs'

export function material(color,timber=false){
  const n=256,bytes=new Uint8Array(n*n*4),rand=random(200)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const t=y+Math.sin(x*.04+y*.03)*1.5+Math.cos(x*.024)*.8
    const grain=timber?Math.sin(t*1.47)*18+Math.sin(t*3.9)*14:Math.sin(x*.13+Math.sin(y*.07))*6
    const v=216+grain+rand()*35-17
    bytes.set([v,v,v,255],4*(y*n+x))
  }
  const map=new T.DataTexture(bytes,n,n)
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.needsUpdate=true
  return new T.MeshStandardMaterial({color,map,bumpMap:map,bumpScale:timber?.003:.012,roughness:.76})
}
export function daylight(scene){
  scene.fog=new T.FogExp2(0xcbe1ee,.024)
  const sun=new T.DirectionalLight(0xfff6eb,3.75)
  sun.position.set(6,10,4)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:.1,far:40})
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.009
  sun.shadow.bias=-.00013
  const sky=new T.Mesh(new T.SphereGeometry(70,40,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;
    void main(){dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;
    float hashCloud(vec2 p){
      vec3 q=fract(p.xyx*vec3(.124,.118,.097));
      q+=dot(q,q.yzx+23.81);
      return fract((q.x+q.z)*q.y);
    }
    float cloudLayer(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hashCloud(i),hashCloud(i+vec2(1,0)),f.x),
                 mix(hashCloud(i+vec2(0,1)),hashCloud(i+1.),f.x),f.y);
    }
    float vapour(vec2 p){
      float f=0.,weight=.54;
      for(int i=0;i<6;i++){
        f+=cloudLayer(p)*weight;
        p=mat2(1.68,1.23,-1.23,1.68)*p+21.;
        weight*=.49;
      }
      return f;
    }
    void main(){
      vec3 n=normalize(dir);
      vec3 sky=mix(vec3(.86,.95,1.),vec3(.018,.32,.79),smoothstep(-.075,.4,n.y));
      vec2 p=n.xz*1.85/(max(n.y,.01)+.12);
      float cover=vapour(p);
      float sunlit=clamp((cover-vapour(p+vec2(.04,.14)))*3.+.65,0.,1.);
      vec3 clouds=mix(vec3(.49,.65,.76),vec3(1.16),sunlit);
      sky=mix(sky,clouds,smoothstep(.51,.65,cover)*smoothstep(.03,.13,n.y));
      gl_FragColor=vec4(sky+vec3(.37,.33,.25)*pow(max(dot(n,normalize(vec3(.84,1.,.12))),0.),13.),1.);
      #include <colorspace_fragment>
    }`
  }))
  scene.add(sky,sun,new T.HemisphereLight(0xd9f1ff,0xd0e0ef,1.10))
  return sun
}
// Refract the eye ray through the animated normal, then intersect it with
// the editable basin and shelf. All lengths are in metres.
// Keep projection independent of the built-in Reflector shader text. The
// addon's camera, clip plane and texture matrix are still managed by Three.
export function reflectionProgram(m,body){
  m.vertexShader=`
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 world;
    void main(){
      world=(modelMatrix*vec4(position,1.)).xyz;
      vUv=textureMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`
  m.fragmentShader=`
    uniform sampler2D tDiffuse;
    varying vec4 vUv;
    varying vec3 world;
    ${body}
      gl_FragColor=base;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
}
// Sunlight focused by ripples, solved forwards: rays through a periodic wave field are gathered where they land, so the
// bright lines come out thin and joined, as they do on a real pool floor. Made once and shared.
let lens=null
function lensMap(){
  if(lens)return lens
  const n=256,turn=Math.PI*2,density=new Float32Array(n*n),pixels=new Uint8Array(n*n),sine=new Float32Array(512)
  for(let i=0;i<512;i++)sine[i]=Math.sin(i*turn/512)
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    const a=sine[(5*x+3*y)&511],b=sine[(2*x-7*y)&511],c=sine[(9*x-3*y)&511]
    const d=sine[(7*x+11*y)&511],e=sine[(13*x-8*y)&511],f=sine[(3*x+13*y)&511]
    const u=x*.5+5.1*a+1.36*b+2.82*c+1.07*d+1.41*e+.32*f,v=y*.5+3.06*a-4.76*b-.94*c+1.68*d-.87*e+1.39*f
    const i=Math.floor(u),j=Math.floor(v),du=u-i,dv=v-j,lo=(j&255)*n,hi=((j+1)&255)*n
    density[lo+(i&255)]+=(1-du)*(1-dv);density[hi+(i&255)]+=(1-du)*dv
    density[lo+((i+1)&255)]+=du*(1-dv);density[hi+((i+1)&255)]+=du*dv
  }
  for(let i=0;i<pixels.length;i++){
    const k=Math.max(0,Math.min(1,(density[i]-3.1)/15))
    pixels[i]=Math.round(255*k*k*(3-2*k))
  }
  lens=new T.DataTexture(pixels,n,n,T.RedFormat)
  lens.wrapS=lens.wrapT=T.RepeatWrapping
  lens.magFilter=T.LinearFilter;lens.minFilter=T.LinearMipmapLinearFilter
  lens.anisotropy=4;lens.generateMipmaps=lens.needsUpdate=true
  return lens
}
const basinGLSL=`
  #ifdef COURTYARD
  uniform sampler2D lens;
  float web(vec2 p,float t){
    float a=texture2D(lens,p*.36+vec2(.019,-.014)*t+.012*sin(p.yx*2.1+t*.4)).r;
    float b=texture2D(lens,mat2(.91,.42,-.42,.91)*p*.47+vec2(-.021,.017)*t).r;
    return a*.55+b*.45+2.1*a*b;
  }
  #endif
  ${causticGLSL({quality:"mobile"})}
  uniform vec2 centre,halfSize;
  uniform float shelf,shapeKind,poolLights;
  uniform vec3 awning;
  float tileHash(vec2 uv){
    vec3 p=fract(vec3(uv.xyx)*vec3(.123,.105,.117));
    p+=dot(p,p.yzx+33.3);
    return fract((p.x+p.y)*p.z);
  }
  float rayBox(vec3 start,vec3 ray,vec3 hi) {
    vec3 t=(hi-start)/ray;
    return min(t.x,min(t.y,t.z));
  }
  vec3 submerged(vec3 eye,vec2 waves){
    vec3 N=normalize(vec3(waves.x*.074,1.,waves.y*.071));
    vec3 r=refract(-eye,N,.75019);
    r.xz+=vec2(.00001);
    vec3 start=vec3(world.x-centre.x,0.,world.z-centre.y);
    vec2 farEdge=sign(r.xz)*halfSize;
    float t=rayBox(start,r,vec3(farEdge.x,-depth,farEdge.y));
    if(shapeKind==1.){
      vec2 u=start.xz/halfSize,v=r.xz/halfSize;
      float b=dot(u,v),a=dot(v,v);
      t=min(t,(sqrt(max(0.,b*b+a*(1.-dot(u,u))))-b)/max(a,.00000001));
    }else{
      if(shapeKind==2.){
        vec2 corner=(vec2(.3*halfSize.x,0.)-start.xz)/r.xz;
        if(corner.x>0.&&r.x>0.&&start.z+r.z*corner.x>0.)t=min(t,corner.x);
        if(corner.y>0.&&r.z>0.&&start.x+r.x*corner.y>.3*halfSize.x)t=min(t,corner.y);
      }
      float shallow=-.28/r.y;
      if(shelf>0.&&shallow<t){
        float edge=shelf-halfSize.x;
        if(start.x+r.x*shallow<edge)t=shallow;
        else if(r.x<0.)t=min(t,(edge-start.x)/r.x);
      }
    }
    vec3 q=start+t*r;
    bool wall=q.y>-.9999*depth&&abs(q.y+.28)>.0001;
    vec2 uv=wall?vec2(q.x+q.z,q.y):q.xz;
    // Advect the refracted sunlight across the floor and sidewalls.
    // Trace back to the water surface. One light field continues over the
    // shelf, riser and floor. Darken the parts shadowed by the coping.
    vec3 towards=-refract(-sunward,vec3(0.,1.,0.),.75019);
    vec2 entry=q.xz-q.y*towards.xz/max(.01,towards.y);
    vec2 rim=halfSize-abs(entry);
    float edgeDistance=min(rim.x,rim.y);
    if(shapeKind==1.)edgeDistance=(1.-length(entry/halfSize))*min(halfSize.x,halfSize.y);
    if(shapeKind==2.)edgeDistance=min(edgeDistance,max(.3*halfSize.x-entry.x,-entry.y));
    float light=smoothstep(-.04,.08,edgeDistance)*daylightFactor*(1.-.84*rain);
    if(awning.z>.0){
      // Continue the underwater ray above the surface into the parasol plane.
      vec2 air=centre+entry+2.5*sunward.xz/max(.1,sunward.y);
      vec2 delta=vec2(abs(air.x)-awning.y,air.y-awning.x);
      float radius=length(delta);
      float spread=.08-.09*q.y;
      light*=.24+.76*smoothstep(1.45-spread,1.45+spread,radius);
    }
    // Evaluate one refracted footprint at the actual submerged receiver.
    // Retain the host masks for the rim, shelter, rain and evening light.
    float footprint=length(fwidth(entry));
    #ifdef COURTYARD
    float focusAt=web(entry,time);
    float gain=.86+2.5*focusAt*smoothstep(.02,.4,-q.y);
    #else
    float gain=awFocus(q,footprint,sunward,time*.67,1.+.23*rain);
    #endif
    float band=clamp(gain-1.,-1.,1.);
    float lace=.26*light*max(0.,gain-1.);
    // Fine grain within a tile. Fade it before it becomes subpixel.
    float grain=fract(sin(dot(floor(uv*295.),vec2(41.,7.)))*277.9)-.5;
    vec2 clearance=halfSize-abs(q.xz);
    float edge=min(clearance.x,clearance.y);
    float bounce=wall?smoothstep(.0,.22,depth+q.y):smoothstep(0.,.25,edge);
    if(shapeKind==1.&&!wall)bounce=smoothstep(0.,.21,(1.-length(q.xz/halfSize))*min(halfSize.x,halfSize.y));
    float shade=.59+.41*bounce;
    if(wall)shade*=.71+.29*smoothstep(.0,.17,-q.y);
    if(shelf>0.&&shapeKind!=1.&&q.y<-.29&&!wall)shade*=.59+.41*smoothstep(.0,.18,q.x-shelf+halfSize.x);
    vec2 grout=abs(fract(uv/pitch)-.5);
    float seam=(.5-max(grout.x,grout.y))*pitch;
    float px=length(fwidth(uv))*.38;
    float line=1.-smoothstep(.0013-px,.002+px,seam);
    float bevel=exp(-abs(seam-.0027)*464.);
    vec2 cell=floor(uv/pitch);
    float variation=tileHash(cell)-.5;
    float detail=1.-smoothstep(.15,.6,length(fwidth(uv))/pitch);
    vec3 tile=lining*(wall?.89:1.)*(1.+variation*.26*detail);
    tile*=1.+vec3(.18,.004,-.10)*(tileHash(cell+19.)-.5)*detail;
    tile*=1.+(.23*light*bevel-.37*line)*detail;
    tile*=1.-.13*grain*grain*detail;
    if(wall&&q.y>-.086)tile*=vec3(.31,.64,.71);
    tile+=vec3(.15,.17,.15)*light*exp(-abs(q.y+.017+.009*waves.x)*96.);
    tile*=shade*(.55+.42*light+.04*band);
    tile+=grain*.082*(1.-smoothstep(.001,.006,length(fwidth(uv))))*tile;
    tile+=.088*exp(-abs(q.y+.09)*55.)*light;
    if(shelf>0.&&shapeKind!=1.&&abs(q.y+.28)<.0001){
      float lip=abs(shelf-halfSize.x-q.x);
      tile+=vec3(.21,.24,.22)*(1.-smoothstep(.01,.034,lip));
    }
    tile+=mix(.26,1.,sqrt(lining.g))*lace*vec3(.75,1.05,.92)*(wall?.39:1.04);
    if(poolLights>.0){
      // A pair of recessed lights on the long, uninterrupted wall.
      float offset=shapeKind==1.?.8660254:1.;
      vec3 fixture=vec3(halfSize.x*.5,-min(.19,depth*.45),-halfSize.y*offset);
      vec3 delta=vec3(abs(q.x),q.y,q.z)-fixture;
      float radius=length(delta);
      float softPool=1./(1.+2.9*radius*radius);
      float ring=1.-smoothstep(.039,.067,radius);
      float scatter=.82+.18*sin(12.*q.x+8.*q.z+5.*waves.x+time);
      #ifdef COURTYARD
      // The lamps shine up through the same ripples and throw their own moving web.
      float woven=web(q.xz+q.y*.4+vec2(3.1,1.7),time*.8);
      tile=tile*(.30+1.15*softPool)+poolLights*(vec3(.16,.70,.86)*softPool*(1.02+.34*scatter+1.5*woven)+vec3(.02,.10,.13)*woven+ring*vec3(3.,4.,4.));
      #else
      tile=tile*.27+poolLights*(vec3(.20,.82,1.)*softPool*(1.3+.58*scatter)+ring*vec3(3.,4.,4.));
      #endif
    }
    #ifdef COURTYARD
    // Shallows retain the selected lining. At depth, loss of red precedes
    // green and blue. The dusk fittings already contribute scattered light.
    vec3 through=exp(-max(t,0.)*vec3(.74,.185,.125));
    return mix(vec3(.030,.165,.185)*(.36+.64*daylightFactor),tile,through);
    #else
    vec3 through=exp(-t*vec3(1.48,.485,.34));
    return mix(vec3(.015,.192,.232)*(.45+.55*daylightFactor)*(1.-.39*rain),tile,through);
    #endif
  }
`
export function poolSurface(geometry,state,{courtyard=false}={}){
  const {x,z,length,width,depth,shelf,shape}=state
  const water=new Reflector(geometry,{textureWidth:1024,textureHeight:1024,multisample:0,clipBias:.002})
  const m=water.material
  // The courtyard resolves transmission in its shader. Write the actual
  // surface depth so nearby contact shade and focus see the waterline.
  m.transparent=!courtyard
  m.depthWrite=courtyard
  if(courtyard){m.defines={...m.defines,COURTYARD:1};m.uniforms.lens={value:lensMap()}}
  m.uniforms.time={value:0}
  m.uniforms.rain={value:0}
  m.uniforms.daylightFactor={value:1}
  m.uniforms.poolLights={value:0}
  m.uniforms.sunward={value:new T.Vector3(-.88,.46,-.23).normalize()}
  m.uniforms.depth={value:depth}
  m.uniforms.awning={value:new T.Vector3(0,0,0)}
  m.uniforms.lining={value:new T.Color(({Lagoon:0xa3fefb,Porcelain:0xf2f1db,Basalt:0x365361,Cobalt:0x407ad1})[state.lining]??0xa3fefb)}
  m.uniforms.pitch={value:state.lining==='Porcelain'?.3:.055}
  m.uniforms.centre={value:new T.Vector2(x,z)}
  m.uniforms.halfSize={value:new T.Vector2(length/2,width/2)}
  m.uniforms.shelf={value:shelf}
  m.uniforms.shapeKind={value:['Rectangle','Oval','L'].indexOf(shape)}
  reflectionProgram(m,`
    uniform float time,depth,pitch,rain,daylightFactor;
    uniform vec3 sunward;
    uniform vec3 lining;
    #ifdef COURTYARD
      uniform mat4 textureMatrix;
    #else
      vec2 offsetAt(vec2 cell){
        vec3 n=fract(vec3(cell.xyx)*vec3(.1031,.103,.0973));
        n+=dot(n,n.yzx+33.33);
        return .5+.4*sin(time+6.28*fract((n.xx+n.yz)*n.zy));
      }
      float focusBands(vec2 p){
        vec2 nearest=vec2(9.);
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
          vec2 delta=vec2(float(i),float(j));
          vec2 dir=delta+offsetAt(floor(p)+delta)-fract(p);
          float d=dot(dir,dir);
          nearest=vec2(min(nearest.x,d),min(max(nearest.x,d),nearest.y));
        }
        float edge=sqrt(nearest.y)-sqrt(nearest.x);
        return exp(-16.*edge)+.26*exp(-4.*edge);
      }
    #endif
    ${basinGLSL}
    float swell(vec2 p){
      return .4*sin(dot(p,vec2(12.,17.))+time)+.25*sin(27.*p.x-10.*p.y-time*1.3)
        +.25*sin(32.*p.y+sin(p.x*12.+time))+.1*sin(63.*p.x+22.*p.y+time);
    }
    void main(){
      vec2 p=world.xz;
      p+=.025*sin(p.yx*5.7+time);
      vec2 waves=vec2(swell(p),swell(p.yx+2.5))+.23*vec2(swell(p*2.51),swell(p.yx*2.19));
      waves+=.13*sin(p.yx*6.34+time*1.2);
      if(rain>.01){
        vec2 cell=floor(p*3.);
        vec2 v=fract(p*3.)-.5;
        float age=fract(time*1.9+fract(sin(dot(cell,vec2(21.7,19.6)))*332.));
        float d=length(v)-age*.48;
        waves+=rain*v*sin(d*95.)*exp(-14.*abs(d))*(1.-age)*6.;
      }
      // Long cross swell transports shorter wind ripples. Fade capillary
      // highlights before their wavelength falls below a pixel.
      vec2 crest=vec2(.866,.5);
      float phase=dot(p,crest)*7.9+time*1.37;
      float gust=.56+.44*sin(phase+sin(4.*p.y-1.6*time));
      waves+=.29*crest*cos(phase)+.13*vec2(-crest.y,crest.x)*sin(dot(p,vec2(-8.,4.))-time);
      float attenuation=1.-smoothstep(.005,.027,length(fwidth(p)));
      waves+=gust*attenuation*.128*sin(158.*p.yx+8.*waves+4.1*time);
      #ifdef COURTYARD
      // Calm the ripple field along the pool walls, including the L return.
      vec2 local=world.xz-centre;
      vec2 clearance=halfSize-abs(local);
      float rim=min(clearance.x,clearance.y);
      if(shapeKind==1.)rim=(1.-length(local/halfSize))*min(halfSize.x,halfSize.y);
      if(shapeKind==2.)rim=min(rim,max(.3*halfSize.x-local.x,-local.y));
      waves*=mix(.18,.83,smoothstep(.0,.27,rim));
      #endif
      vec3 eye=normalize(cameraPosition-world);
      vec3 N=normalize(vec3(waves.x*.074,1.,waves.y*.071));
      float fresnel=.024+.976*pow(1.-clamp(dot(N,eye),0.,1.),4.65);
      #ifdef COURTYARD
      // Express the reflected ray deviation in the reflector's own basis.
      // This keeps the glints aligned with the ripples as the camera orbits.
      vec3 ray=reflect(-eye,N);
      vec3 bend=ray-vec3(-eye.x,eye.y,-eye.z);
      vec4 shift=textureMatrix*vec4(bend.x,-bend.z,bend.y,0.);
      vec4 projected=vUv+shift*min(1.68,vUv.w*.52);
      vec2 reflectedUV=clamp(projected.xy/max(.001,projected.w),.001,.999);
      #else
      vec2 reflectedUV=clamp(vUv.xy/vUv.w+waves*vec2(.014,.033),.001,.999);
      #endif
      vec3 reflected=texture2D(tDiffuse,reflectedUV).rgb;
      float sunDisc=max(0.,dot(reflect(-eye,N),sunward));
      float spark=.18*pow(sunDisc,66.)+1.45*pow(sunDisc,1070.);
      vec3 tint=submerged(eye,waves);
      #ifdef COURTYARD
      vec3 sunlight=mix(vec3(1.12,.77,.48),vec3(1.,.97,.88),smoothstep(.18,.78,sunward.y));
      float rimShade=.76+.24*smoothstep(.01,.21,rim);
      vec4 base=vec4(mix(tint*rimShade,reflected,fresnel)+sunlight*spark*daylightFactor*rimShade,1.);
      #else
      vec4 base=vec4(mix(tint,reflected,fresnel)+.65*spark*daylightFactor*(1.-rain),.983);
      #endif
    `)
  return water
}

// Refresh each reflection once per viewpoint, even as ripples animate.
// Nested virtual cameras must never request another reflection.
export function cacheMirror(mesh,mainCamera){
  const reflect=mesh.onBeforeRender
  let pending=true
  mesh.userData.invalidate=()=>{pending=true}
  mesh.onBeforeRender=function(renderer,scene,camera){
    if(!pending||camera!==mainCamera)return
    pending=false
    reflect.call(this,renderer,scene,camera)
  }
}
export function glazing(width,height){
  const pane=new Reflector(new T.PlaneGeometry(width,height),{textureWidth:768,textureHeight:768,multisample:0})
  pane.material.transparent=true
  pane.material.depthWrite=false
  reflectionProgram(pane.material,`
    void main(){
      vec3 col=texture2DProj(tDiffuse,vUv).rgb;
      float angle=1.-abs(normalize(cameraPosition-world).z);
      vec4 base=vec4(col*vec3(.54,.68,.72)+vec3(.007,.013,.019),.36+.45*pow(angle,3.));
  `)
  pane.position.set(0,height/2,-4.985)
  pane.renderOrder=-1
  return pane
}
