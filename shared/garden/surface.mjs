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
  scene.fog=new T.FogExp2(0xfff8e6,.027)
  const sun=new T.DirectionalLight(0xffedd3,3.25)
  sun.position.set(-8,10,4)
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
    void main(){
      vec3 n=normalize(dir);
      vec3 sky=mix(vec3(1.,.95,.81),vec3(.19,.54,.95),smoothstep(-.12,.62,n.y));
      gl_FragColor=vec4(sky+vec3(.8,.55,.3)*pow(max(dot(n,normalize(vec3(-.9,.55,-.2))),0.),9.),1.);
      #include <colorspace_fragment>
    }`
  }))
  scene.add(sky,sun,new T.HemisphereLight(0xe6f3ff,0xf7d7ac,1.65))
  return sun
}
export function poolSurface(geometry,depth){
  const water=new Reflector(geometry,{textureWidth:1024,textureHeight:1024,multisample:0,clipBias:.002})
  const m=water.material
  m.transparent=true
  m.depthWrite=false
  m.uniforms.time={value:0}
  m.uniforms.depth={value:depth}
  m.vertexShader='varying vec3 world;\n'+m.vertexShader.replace('vUv =','world=(modelMatrix*vec4(position,1.)).xyz; vUv =')
  m.fragmentShader=`
    uniform float time,depth;
    varying vec3 world;
    float swell(vec2 p){
      return .4*sin(dot(p,vec2(12.,17.))+time)+.25*sin(27.*p.x-10.*p.y-time*1.3)
        +.25*sin(32.*p.y+sin(p.x*12.+time))+.1*sin(63.*p.x+22.*p.y+time);
    }
    `+m.fragmentShader.replace('vec4 base = texture2DProj( tDiffuse, vUv );',`
      vec2 p=world.xz;
      vec2 waves=vec2(swell(p),swell(p.yx+2.5));
      vec3 eye=normalize(cameraPosition-world);
      float fresnel=.18+.77*pow(1.-max(eye.y,0.),2.);
      vec3 reflected=texture2D(tDiffuse,vUv.xy/vUv.w+waves*vec2(.004,.016)).rgb;
      float caustic=pow(max(0.,1.-abs(swell(p*1.7+waves*.09))),9.);
      vec3 tint=mix(vec3(.10,.78,.68),vec3(.003,.27,.29),1.-exp(-depth*.66));
      vec4 base=vec4(mix(tint+caustic*.25,reflected,fresnel),.56+.43*fresnel);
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
