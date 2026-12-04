import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
// Light shafts in screen space (bright sky through leaves and eaves, smeared back toward the sun), a soft bloom,
// then a film grade: lifted warm blacks, vignette, a little grain.
export function createPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, lowQ: boolean) {
  const size = renderer.getSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: lowQ ? 0 : 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const shafts = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uSunUV: { value: new THREE.Vector2(0.5, 0.5) }, uOn: { value: 1 }, uCol: { value: new THREE.Color(1, 0.75, 0.5) }, uSteps: { value: lowQ ? 24 : 48 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uSunUV; uniform float uOn; uniform vec3 uCol; uniform int uSteps; varying vec2 vUv;
    void main(){
      vec4 base = texture2D(tDiffuse, vUv);
      vec2 d = (uSunUV - vUv); float L = length(d);
      vec3 acc = vec3(0.); float w = 1.;
      vec2 st = d / float(uSteps) * 0.85;
      vec2 p = vUv + st * fract(sin(dot(vUv, vec2(12.9898,78.233)))*43758.5453);
      for (int i=0;i<64;i++){ if (i>=uSteps) break; vec3 c = texture2D(tDiffuse, p).rgb; float lum = dot(c, vec3(0.3,0.59,0.11)); acc += max(c - 1.0, 0.) * w + c*smoothstep(1.2,2.5,lum)*0.0; w *= 0.965; p += st; }
      acc /= float(uSteps);
      gl_FragColor = vec4(base.rgb + acc * uCol * 0.9 * uOn * smoothstep(1.3, 0.0, L), base.a);
    }`,
  });
  composer.addPass(shafts);
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.22, 0.5, 2.2);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: 0.35 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; uniform float uVig; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
      c = c*0.96 + vec3(0.018,0.012,0.016);
      vec2 q = vUv-0.5; c *= 1.0 - uVig*dot(q,q)*1.6;
      float n = fract(sin(dot(vUv*vec2(1920.,1080.)+uTime, vec2(12.9898,78.233)))*43758.5453);
      c += (n-0.5)*0.018;
      gl_FragColor = vec4(c,1.); }`,
  });
  composer.addPass(grade);
  return { composer, shafts, grade, bloom };
}
