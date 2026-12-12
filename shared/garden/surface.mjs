import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import {random} from './random.mjs'

// A repeating procedural grain, no external texture requests.
export function material(color, timber=false) {
  const canvas=document.createElement('canvas'), rand=random(200)
  canvas.width=canvas.height=512
  const c=canvas.getContext('2d')
  c.fillStyle=color
  c.fillRect(0,0,512,512)
  for(let i=0;i<50000;i++) {
    c.fillStyle=rand()<.5?'#ffffff17':'#140e0719'
    c.fillRect(rand()*512,rand()*512,timber?80*rand():2,rand()*2)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  return new T.MeshStandardMaterial({map,roughness:.76})
}

export function daylight(scene) {
  scene.background=new T.Color(0xb7def6)
  scene.fog=new T.FogExp2(0xdff1ff,.023)
  const sun=new T.DirectionalLight(0xffedd0,2.4)
  sun.position.set(6,12,6)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:.1,far:45})
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.018
  scene.add(sun,new T.HemisphereLight(0xf4fbff,0xffdebb,1.65))
  return sun
}

export function poolSurface(geometry, depth) {
  const water=new Reflector(geometry,{textureWidth:768,textureHeight:768,multisample:0})
  const mat=water.material
  mat.transparent=true
  mat.depthWrite=false
  mat.uniforms.time={value:0}
  mat.uniforms.depth={value:depth}
  mat.vertexShader='varying vec2 ground;\n'+mat.vertexShader.replace('vUv =','ground = position.xy; vUv =')
  mat.fragmentShader='uniform float time,depth; varying vec2 ground;\n'+mat.fragmentShader.replace(
    'vec4 base = texture2DProj( tDiffuse, vUv );',`
    vec2 p=ground;
    float a=sin(16.*p.x+8.*p.y+time)*cos(10.*p.y-time);
    float b=cos(23.*p.y+3.*p.x-time)*sin(13.*p.x+time);
    vec2 uv=vUv.xy/vUv.w+vec2(a,b)*.005;
    vec3 reflected=texture2D(tDiffuse,uv).rgb;
    float light=pow(max(0.,1.-abs(a+b)),12.);
    vec3 basin=mix(vec3(.10,.65,.60),vec3(.008,.22,.28),1.-exp(-depth*.58));
    vec4 base=vec4(mix(basin,reflected,.41)+light*.14,1.);
    `).replace('vec4( blendOverlay( base.rgb, color ), 1.0 )','vec4(base.rgb,.78)')
  return water
}
