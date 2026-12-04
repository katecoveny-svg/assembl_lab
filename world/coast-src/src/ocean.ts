import * as THREE from 'three';
import { SKY_GLSL } from './sky';
import { HM } from './terrain';
// Gerstner sea: eight waves summed in the vertex shader (the analytic normal goes with them), fine ripples as a
// normal detail in the fragment shader, sky reflection by Fresnel, the sun's glitter, shallow water over sand,
// and foam where the swell meets the beach.
export function createOcean(uniforms: Record<string, THREE.IUniform>, hmTex: THREE.Texture, lowQ: boolean) {
  const seg = lowQ ? 220 : 420;
  const g = new THREE.PlaneGeometry(1, 1, seg, seg);
  g.rotateX(-Math.PI / 2);
  // radial-ish distribution: dense near the camera's path, coarse far away
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, v = p.getZ(i) * 2;
    const f = (t: number) => Math.sign(t) * Math.pow(Math.abs(t), 2.2) * 2600;
    p.setXYZ(i, f(u), 0, f(v) + 60);
  }
  g.computeBoundingSphere();
  const U = { ...uniforms, uHM: { value: hmTex }, uHMr: { value: new THREE.Vector3(HM.x0, HM.z0, HM.size) } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */ `
uniform float uTime; uniform sampler2D uHM; uniform vec3 uHMr;
varying vec3 vW; varying vec3 vN; varying float vDepth; varying float vCrest;
float groundAt(vec2 xz){ vec2 uv = (xz - uHMr.xy)/uHMr.z; if (uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) return -30.; return texture2D(uHM, uv).r; }
void main(){
  vec3 p = position;
  float depth = -groundAt(p.xz);
  float att = smoothstep(-0.5, 7.0, depth);
  vec3 o = vec3(0.); vec3 N = vec3(0.,1.,0.); vec3 T = vec3(1.,0.,0.), B = vec3(0.,0.,1.);
  float crest = 0.;
  // dir, wavelength, steepness
  vec4 W[8];
  W[0]=vec4(normalize(vec2(-0.25,-1.)),58.,0.11); W[1]=vec4(normalize(vec2(0.35,-1.)),37.,0.10);
  W[2]=vec4(normalize(vec2(-0.6,-0.8)),23.,0.09); W[3]=vec4(normalize(vec2(0.8,-0.6)),14.,0.08);
  W[4]=vec4(normalize(vec2(-0.1,-1.)),9.,0.07);  W[5]=vec4(normalize(vec2(0.55,-0.83)),6.3,0.06);
  W[6]=vec4(normalize(vec2(-0.9,-0.4)),4.1,0.05); W[7]=vec4(normalize(vec2(0.2,-0.98)),2.7,0.04);
  for(int i=0;i<8;i++){
    vec2 d = W[i].xy; float L = W[i].z; float k = 6.28318/L; float c = sqrt(9.8/k);
    float a = W[i].w/k * att;
    float f = k*(dot(d,p.xz) - c*uTime);
    o.x += d.x*a*cos(f); o.z += d.y*a*cos(f); o.y += a*sin(f);
    float wa = k*a; float s = sin(f), co = cos(f);
    N.x -= d.x*wa*co; N.z -= d.y*wa*co; N.y -= W[i].w*att*s;
    crest += max(s,0.)*W[i].w;
  }
  // shoaling: the swell steepens and lifts as the sand comes up
  o.y *= 1.0 + 0.8*smoothstep(6.,1.,depth)*step(0.,depth);
  p += o;
  vN = normalize(N); vDepth = depth; vCrest = crest;
  vec4 w = modelMatrix*vec4(p,1.); vW = w.xyz;
  gl_Position = projectionMatrix*viewMatrix*w;
}`,
    fragmentShader: SKY_GLSL + /* glsl */ `
uniform sampler2D uHM; uniform vec3 uHMr; uniform float uFogD;
varying vec3 vW; varying vec3 vN; varying float vDepth; varying float vCrest;
vec2 ripple(vec2 p, float t){
  vec2 g = vec2(0.);
  g += vec2(0.8,0.6)*cos(dot(p,vec2(0.8,0.6))*1.9 - t*2.6)*0.5;
  g += vec2(-0.5,0.86)*cos(dot(p,vec2(-0.5,0.86))*2.7 - t*3.1)*0.35;
  g += vec2(0.97,-0.25)*cos(dot(p,vec2(0.97,-0.25))*4.3 - t*3.9)*0.22;
  g += vec2(-0.9,-0.43)*cos(dot(p,vec2(-0.9,-0.43))*6.1 - t*4.7)*0.15;
  g += vec2(0.3,-0.95)*cos(dot(p,vec2(0.3,-0.95))*9.3 - t*5.8)*0.1;
  return g;
}
void main(){
  vec3 V = cameraPosition - vW; float dist = length(V); V/=dist;
  vec2 r = ripple(vW.xz*0.9, uTime) + ripple(vW.xz*2.3 + 7., uTime*1.3)*0.5;
  float fade = exp(-dist*0.004);
  vec3 N = normalize(vN + vec3(r.x,0.,r.y)*0.16*fade);
  float fres = 0.02 + 0.98*pow(1.0 - max(dot(N,V),0.), 5.0);
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  vec3 refl = skyCol(R);
  // body colour: deep water scatters a dark teal, more toward the sun
  float sunUp = max(uSun.y, 0.);
  vec3 deep = mix(vec3(0.02,0.075,0.10), vec3(0.02,0.04,0.07), uDusk);
  vec3 scat = vec3(0.04,0.20,0.20) * (0.3 + 0.7*pow(max(dot(V, -uSun),0.)*0.5+0.5, 3.)) * (0.4+0.6*smoothstep(0.,0.6,vCrest));
  vec3 body = deep + scat*(1.-uDusk*0.6);
  // shallow water over sand
  float sh = smoothstep(5.0, 0.0, vDepth);
  body = mix(body, mix(vec3(0.20,0.42,0.38), vec3(0.62,0.54,0.40), smoothstep(1.4,0.,vDepth)) * (0.9 - uDusk*0.5), sh);
  vec3 col = mix(body, refl, fres);
  // the sun's glitter
  float g = pow(max(dot(R, uSun), 0.), 900.0) * 60.0 + pow(max(dot(R, uSun), 0.), 90.0) * 1.4;
  col += vec3(1.0,0.80,0.55) * g * (1.0 - uDusk*0.7) * smoothstep(-0.02,0.05,uSun.y);
  // foam: swash bands running up the sand, crest foam out to sea
  float swash = smoothstep(1.3, 0.1, vDepth) * smoothstep(0.35, 0.8, n2(vW.xz*vec2(0.35,1.2) + vec2(0.,uTime*0.6)) + 0.4*sin(vDepth*6. + uTime*1.6));
  float cap = smoothstep(0.62, 0.9, vCrest + 0.25*n2(vW.xz*0.5)) * 0.35;
  float foam = clamp(swash + cap, 0., 1.);
  col = mix(col, mix(vec3(0.95,0.90,0.84), vec3(0.6,0.55,0.6), uDusk) * (0.6+0.5*sunUp*3.), foam*0.85);
  // haze
  float fog = 1.0 - exp(-dist*uFogD);
  col = mix(col, hazeCol(-V)*0.9, fog*0.85);
  float edge = smoothstep(-0.15, 0.25, vDepth);
  gl_FragColor = vec4(col, edge);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    transparent: true,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}
