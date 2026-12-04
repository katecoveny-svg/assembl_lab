import * as THREE from 'three';
// Golden hour to dusk. The same sky function lights the sky dome, the sea's reflections and the haze.
export const SKY_GLSL = /* glsl */ `
uniform vec3 uSun; uniform float uDusk; uniform float uTime;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm2(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n2(p); p=p*2.03+vec2(1.7,9.2); a*=.5;} return s; }
vec3 hazeCol(vec3 d){
  float s = max(dot(normalize(vec3(d.x,0.,d.z)), normalize(vec3(uSun.x,0.,uSun.z))), 0.);
  vec3 gold = mix(vec3(1.0,0.60,0.30), vec3(0.98,0.45,0.34), uDusk);
  vec3 away = mix(vec3(0.78,0.66,0.62), vec3(0.46,0.34,0.44), uDusk);
  return mix(away, gold, pow(s, 1.6));
}
vec3 skyCol(vec3 d){
  d = normalize(d);
  float y = max(d.y, 0.0);
  vec3 zen = mix(vec3(0.16,0.30,0.56), vec3(0.10,0.10,0.26), uDusk);
  vec3 hz = hazeCol(d);
  vec3 c = mix(hz, zen, pow(y, 0.55));
  float sd = max(dot(d, uSun), 0.);
  c += mix(vec3(1.0,0.62,0.30), vec3(1.0,0.38,0.22), uDusk) * (pow(sd, 6.0)*0.35 + pow(sd, 64.0)*0.6);
  c += vec3(1.0,0.85,0.6) * smoothstep(0.99955, 0.99975, sd) * 5.0 * (1.0 - uDusk*0.6);
  // high cirrus, lit warm from below near the sun
  if (d.y > 0.0) {
    vec2 uv = d.xz / (d.y + 0.08) * 0.9;
    float cl = fbm2(uv * vec2(0.7, 2.4) + vec2(uTime*0.004, 0.));
    cl = smoothstep(0.48, 0.85, cl) * smoothstep(0.0, 0.18, d.y);
    vec3 cc = mix(vec3(1.0,0.78,0.62), vec3(0.98,0.55,0.55), uDusk) * (0.75 + 1.2*pow(sd,4.0));
    c = mix(c, cc, cl * 0.55);
  }
  if (d.y < 0.0) c = mix(hz, vec3(0.12,0.18,0.22), smoothstep(0.0, -0.3, d.y));
  return c;
}
`;
export function createSky(uniforms: Record<string, THREE.IUniform>) {
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }`,
    fragmentShader: SKY_GLSL + `varying vec3 vD; void main(){ gl_FragColor = vec4(skyCol(vD), 1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return mesh;
}
