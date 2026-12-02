// Pool water: a screen-space refraction of the pool interior with Beer–Lambert absorption by the real path length
// through the water (from the depth buffer), a Fresnel reflection of a soft studio sky, a sun glint, and caustics
// thrown on the interior below the water line. Written for this page (WebGL 2, GLSL); nothing copied.
import * as THREE from 'three';

const NOISE = /* glsl */`
float wHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wNoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(wHash(i), wHash(i + vec2(1, 0)), u.x), mix(wHash(i + vec2(0, 1)), wHash(i + vec2(1, 1)), u.x), u.y); }
float wWaves(vec2 p, float t){
  return wNoise(p * 1.3 + vec2(t * 0.21, t * 0.15)) * 0.5
       + wNoise(p * 3.1 - vec2(t * 0.27, -t * 0.19)) * 0.3
       + wNoise(p * 7.7 + vec2(-t * 0.45, t * 0.38)) * 0.2; }
`;

/** the water surface material; render the scene without the water into `target` first (see createWater) */
function waterMaterial(target) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: target.texture },
      tDepth: { value: target.depthTexture },
      uRes: { value: new THREE.Vector2(1, 1) },
      uNear: { value: 0.1 }, uFar: { value: 200 },
      uTime: { value: 0 },
      uRipple: { value: 0.055 },
      uAbsorb: { value: new THREE.Vector3(0.45, 0.09, 0.06) },
      uScatter: { value: new THREE.Color(0.05, 0.22, 0.28) },
      uScatterLight: { value: 1 },
      uSkyZenith: { value: new THREE.Color(0.80, 0.78, 0.80) },
      uSkyHorizon: { value: new THREE.Color(1.0, 0.96, 0.92) },
      uBox: { value: 1 },
      uSunDir: { value: new THREE.Vector3(-0.4, 0.8, 0.4).normalize() },
      uSunColor: { value: new THREE.Color(1, 0.95, 0.88) },
      uGlint: { value: 1 },
      uWaterY: { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec3 vWorld; varying vec3 vView;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vec4 v = viewMatrix * w; vView = v.xyz; gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */`
      #include <packing>
      uniform sampler2D tScene; uniform sampler2D tDepth; uniform vec2 uRes; uniform float uNear; uniform float uFar; uniform float uTime;
      uniform float uRipple; uniform vec3 uAbsorb; uniform vec3 uScatter; uniform float uScatterLight;
      uniform vec3 uSkyZenith; uniform vec3 uSkyHorizon; uniform float uBox; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uGlint; uniform float uWaterY;
      varying vec3 vWorld; varying vec3 vView;
      ${NOISE}
      float viewDepth(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar); }
      void main(){
        vec2 p = vWorld.xz; float e = 0.025;
        float h0 = wWaves(p, uTime), hx = wWaves(p + vec2(e, 0.0), uTime), hz = wWaves(p + vec2(0.0, e), uTime);
        vec3 n = normalize(vec3(-(hx - h0) / e * uRipple, 1.0, -(hz - h0) / e * uRipple));
        vec2 uv = gl_FragCoord.xy / uRes;
        float surf = -vView.z;
        float thick = max(viewDepth(uv) - surf, 0.0);
        // refraction: bend the lookup by the surface slope, more where the water is deeper
        vec2 ruv = uv + n.xz * 0.07 * clamp(thick, 0.0, 1.5) * (1.0 / max(surf * 0.18, 1.0));
        float sceneZ = viewDepth(ruv);
        if (sceneZ < surf) { ruv = uv; sceneZ = viewDepth(uv); }
        float path = max(sceneZ - surf, 0.0) * length(vView) / surf;   // metres of water along the view ray
        // light reaching what we see first came down through the water: add the column above that point
        vec3 hit = cameraPosition + normalize(vWorld - cameraPosition) * (sceneZ * length(vView) / surf);
        float column = clamp(uWaterY - hit.y, 0.0, 3.0);
        vec3 T = exp(-uAbsorb * (path + column * 0.8));
        vec3 refr = texture2D(tScene, ruv).rgb;
        vec3 body = refr * T + uScatter * uScatterLight * (vec3(1.0) - T);
        vec3 V = normalize(cameraPosition - vWorld);
        vec3 R = reflect(-V, n);
        float up = clamp(R.y, 0.0, 1.0);
        vec3 sky = mix(uSkyHorizon, uSkyZenith, pow(up, 0.55));
        // the overhead softbox, seen in the water as a soft bright panel
        float box = smoothstep(0.86, 0.97, dot(R, normalize(vec3(-0.25, 1.0, 0.35))));
        sky += uSkyHorizon * box * 1.4 * uBox;
        float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
        vec3 col = mix(body, sky, fres);
        float glint = pow(max(dot(R, normalize(uSunDir)), 0.0), 900.0) * 9.0 + pow(max(dot(R, normalize(uSunDir)), 0.0), 60.0) * 0.12;
        col += uSunColor * glint * uGlint;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * Patch an interior material so it shows caustics below the water line. `u` holds shared uniforms
 * (uTime, uWaterY, uCaustic) so every interior finish moves in step.
 */
export function addCaustics(material, u) {
  const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey;
  material.onBeforeCompile = function (shader, renderer) {
    prev.call(this, shader, renderer);
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPoolWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvPoolWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vPoolWorld; uniform float uTime; uniform float uWaterY; uniform float uCaustic; uniform vec3 uCausticColor;
float poolCaustic(vec2 p, float t){
  vec2 q = p * 1.35; float c = 0.0;
  for (int i = 0; i < 3; i++) {
    q += vec2(sin(q.y * 1.9 + t * 0.55 + float(i) * 1.7), cos(q.x * 1.7 - t * 0.47 + float(i) * 2.3)) * 0.42;
    c += 1.0 / (1.0 + 26.0 * abs(sin(q.x * 2.2) * sin(q.y * 2.4)));
  }
  return pow(c / 3.0, 2.6) * 2.4;
}`)
      .replace('#include <opaque_fragment>', `float poolD = uWaterY - vPoolWorld.y;
if (poolD > 0.0 && uCaustic > 0.0) {
  float cz = poolCaustic(vPoolWorld.xz + vec2(vPoolWorld.y * 0.35), uTime);
  outgoingLight += diffuseColor.rgb * uCausticColor * cz * uCaustic * exp(-poolD * 0.45) * smoothstep(0.0, 0.08, poolD);
}
#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = function () { return prevKey.call(this) + '|poolCaustic'; };
  material.needsUpdate = true;
  return material;
}

/**
 * createWater(stage) -> { mesh, material, setShape(geometry), uniforms }
 * Takes over the stage's render: the scene without water into a half-float target with depth, then the full scene
 * to the screen with the water reading that target.
 */
export function createWater(stage) {
  const { renderer, scene, camera } = stage;
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 });
  target.depthTexture = new THREE.DepthTexture(1, 1);
  target.depthTexture.type = THREE.UnsignedIntType;
  const material = waterMaterial(target);
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  mesh.renderOrder = 2; mesh.userData.noContactShadow = true;
  scene.add(mesh);
  const size = new THREE.Vector2();
  const fit = () => {
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
    material.uniforms.uRes.value.copy(size);
  };
  stage.onResize(fit); fit();
  stage.onFrame((dt, t) => { material.uniforms.uTime.value = t; });
  stage.setRender(() => {
    renderer.getDrawingBufferSize(size);
    if (size.x !== target.width || size.y !== target.height) fit();
    material.uniforms.uNear.value = camera.near; material.uniforms.uFar.value = camera.far;
    mesh.visible = false;
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera);
    mesh.visible = true;
    renderer.setRenderTarget(null); renderer.render(scene, camera);
  });
  return {
    mesh, material, uniforms: material.uniforms,
    setGeometry(g) { mesh.geometry.dispose(); mesh.geometry = g; },
  };
}
