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
const basinGLSL=`
  uniform vec2 centre,halfSize;
  uniform float shelf,shapeKind;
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
    vec2 p=(uv+vec2(.13,.28)*q.y)*3.65;
    p+=.16*sin(p.yx*3.15+time)+.11*sin(p*4.7+p.yx*4.-time);
    p+=.046*sin(p.yx*8.+1.5*time);
    float lace=focusBands(p)+.29*focusBands(p.yx*1.41+1.17);
    vec2 grout=abs(fract(uv*18.)-.5);
    float line=smoothstep(.463,.5,max(grout.x,grout.y));
    vec3 tile=wall?vec3(.32,.91,.94):vec3(.36,1.,1.);
    tile*=1.-line*.19*(1.-smoothstep(.006,.032,length(fwidth(uv))));
    if(wall&&q.y>-.086)tile*=vec3(.16,.62,.73);
    tile+=lace*vec3(.58,.72,.68)*(wall?.32:.86);
    vec3 through=exp(-t*vec3(2.8,.49,.33));
    return mix(vec3(.001,.31,.49),tile,through);
  }
`
export function poolSurface(geometry,state){
  const {x,z,length,width,depth,shelf,shape}=state
  const water=new Reflector(geometry,{textureWidth:1024,textureHeight:1024,multisample:0,clipBias:.002})
  const m=water.material
  m.transparent=true
  m.depthWrite=false
  m.uniforms.time={value:0}
  m.uniforms.depth={value:depth}
  m.uniforms.centre={value:new T.Vector2(x,z)}
  m.uniforms.halfSize={value:new T.Vector2(length/2,width/2)}
  m.uniforms.shelf={value:shelf}
  m.uniforms.shapeKind={value:['Rectangle','Oval','L'].indexOf(shape)}
  m.vertexShader='varying vec3 world;\n'+m.vertexShader.replace('vUv =','world=(modelMatrix*vec4(position,1.)).xyz; vUv =')
  m.fragmentShader=`
    uniform float time,depth;
    varying vec3 world;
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
    ${basinGLSL}
    float swell(vec2 p){
      return .4*sin(dot(p,vec2(12.,17.))+time)+.25*sin(27.*p.x-10.*p.y-time*1.3)
        +.25*sin(32.*p.y+sin(p.x*12.+time))+.1*sin(63.*p.x+22.*p.y+time);
    }
    `+m.fragmentShader.replace('vec4 base = texture2DProj( tDiffuse, vUv );',`
      vec2 p=world.xz;
      vec2 waves=vec2(swell(p),swell(p.yx+2.5));
      vec3 eye=normalize(cameraPosition-world);
      float fresnel=.045+.84*pow(1.-clamp(eye.y+.064*waves.x,0.,1.),3.6);
      vec3 reflected=texture2D(tDiffuse,vUv.xy/vUv.w+waves*vec2(.007,.025)).rgb;
      float spark=pow(max(0.,dot(reflect(-eye,normalize(vec3(waves.x*.19,1.,waves.y*.21))),normalize(vec3(-.88,.46,-.23)))),260.);
      vec3 tint=submerged(eye,waves);
      vec4 base=vec4(mix(tint,reflected,fresnel)+.26*spark,.95);
    `).replace('vec4( blendOverlay( base.rgb, color ), 1.0 )','base')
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
  pane.material.fragmentShader=pane.material.fragmentShader.replace(
    'vec4( blendOverlay( base.rgb, color ), 1.0 )',
    'vec4(base.rgb*vec3(.44,.60,.64)+vec3(.01,.012,.014),.46)')
  pane.position.set(0,height/2,-4.985)
  pane.renderOrder=-1
  return pane
}
