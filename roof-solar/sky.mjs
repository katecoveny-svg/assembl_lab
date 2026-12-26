// roof-solar · the sky, made in code: it follows the sun the page has worked out for the day and hour. Clouds are for the eye only;
// the sums use average weather, never these.
import * as THREE from "three";

export function openSky() {
  const uniforms = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uClouds: { value: 1 } };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: "varying vec3 vD; void main(){ vD = (modelMatrix * vec4(position, 0.)).xyz; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * vD, 1.); gl_Position = p.xyww; }",
    fragmentShader: `varying vec3 vD; uniform vec3 uSun; uniform float uClouds;
      float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0., a = .5; for(int i = 0; i < 6; i++){ s += a * n2(p); p = mat2(1.62,1.18,-1.18,1.62) * p + 3.7; a *= .5; } return s; }
      ${SKY_GLSL}
      void main(){
        vec3 d = normalize(vD), c = skyAt(d, uSun);
        float up = max(d.y, 0.);
        if (uClouds > .5 && up > .004) {
          vec2 p = d.xz / (up + .10); vec2 drift = vec2(fbm(p * .55 + 9.), fbm(p * .55 + 21.)) - .5;
          float veil = fbm(p * vec2(.95, 1.9) + drift * 1.7), heap = fbm(p * 1.55 + drift * .8 + 40.);
          float lit = fbm(p * 1.55 + drift * .8 + 40. + normalize(uSun.xz + 1e-4) * .22);
          float dens = max(smoothstep(.50, .80, veil) * .50, smoothstep(.50, .70, heap) * .92) * smoothstep(.01, .16, up);
          float day = smoothstep(-.08, .22, uSun.y), low = exp(-pow(max(uSun.y, 0.) / .17, 2.));
          vec3 bright = mix(vec3(1.02, 1.0, .98), vec3(1.20, .74, .50), low) * mix(.06, 1., day), under = mix(vec3(.60, .67, .77), vec3(.50, .40, .46), low) * mix(.10, 1., day);
          c = mix(c, mix(under, bright, clamp(.62 + (heap - lit) * 5., 0., 1.)), dens);
        }
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), m); o.frustumCulled = false; o.renderOrder = -10; o.name = "Sky"; return o;
}
/** blue overhead, pale at the horizon, warm on the sun's side when it is low */
const SKY_GLSL = `vec3 skyAt(vec3 d, vec3 sun){
  float up = max(d.y, 0.), day = smoothstep(-.10, .24, sun.y), low = exp(-pow(max(sun.y, 0.) / .17, 2.)) * smoothstep(-.14, .0, sun.y), side = .5 + .5 * dot(normalize(d.xz + 1e-5), normalize(sun.xz + 1e-5));
  vec3 top = mix(vec3(.010, .018, .050), vec3(.060, .185, .50), day), rim = mix(vec3(.035, .045, .090), vec3(.60, .74, .87), day);
  rim = mix(rim, vec3(1.05, .56, .30), low * (.18 + .62 * side * side)); top = mix(top, vec3(.20, .22, .42), low * .55);
  vec3 c = mix(rim, top, 1. - exp(-up * 3.4)); float s = max(dot(d, sun), 0.);
  return c + (mix(vec3(1., .95, .84), vec3(1.2, .62, .30), low) * (pow(s, 900.) * 9. + pow(s, 60.) * .30 + pow(s, 7.) * .10)) * smoothstep(-.04, .03, sun.y);
}`;
/** the colour the far ground fades to, the same sums as the horizon above */
export function haze(sunY, out = new THREE.Color()) {
  const st = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, day = st(-0.1, 0.24, sunY), low = Math.exp(-((Math.max(sunY, 0) / 0.17) ** 2)) * st(-0.14, 0, sunY);
  return out.setRGB(...[0, 1, 2].map((i) => mix(mix([0.035, 0.045, 0.09][i], [0.6, 0.74, 0.87][i], day), [1.05, 0.56, 0.3][i], low * 0.3)));
}
