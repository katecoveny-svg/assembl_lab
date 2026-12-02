// assembl configurator kit: motion.
// Tweens, the camera move to the part being edited, and the dissolve that carries one PBR set into the next.
// Every function takes { reduced } and, when it is true, lands on the end state at once (prefers-reduced-motion).
import * as THREE from 'three';

// ?slowmo=6 on the page address stretches every transition six times (for demos, and for catching a still mid-way)
const SLOW = typeof location !== 'undefined' ? Math.max(1, Number(new URLSearchParams(location.search).get('slowmo')) || 1) : 1;

export const ease = {
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  outQuint: (t) => 1 - Math.pow(1 - t, 5),
};

/**
 * tween({ duration, ease, onUpdate(k), reduced }) -> { promise, cancel() }
 * k runs 0 -> 1 through the easing. Cancelling stops where it is and resolves the promise with false.
 */
export function tween({ duration = 500, easing = ease.inOutCubic, onUpdate, reduced = false }) {
  let raf = 0, done = false, resolveFn;
  const promise = new Promise((r) => (resolveFn = r));
  if (reduced || duration <= 0) { onUpdate(1); done = true; resolveFn(true); return { promise, cancel() {} }; }
  duration *= SLOW;
  const t0 = performance.now();
  const step = (now) => {
    if (done) return;
    const t = Math.min(1, (now - t0) / duration);
    onUpdate(easing(t));
    if (t < 1) raf = requestAnimationFrame(step);
    else { done = true; resolveFn(true); }
  };
  raf = requestAnimationFrame(step);
  return { promise, cancel() { if (!done) { done = true; cancelAnimationFrame(raf); resolveFn(false); } } };
}

/** a colour tween helper: lerps a THREE.Color (or a uniform's .value) from where it is to `to` */
export function tweenColor(color, to, opts) {
  const from = color.clone(), target = new THREE.Color(to);
  return tween({ ...opts, onUpdate: (k) => color.copy(from).lerp(target, k) });
}

let cameraMove = null;
/**
 * flyTo(stage, { position:[x,y,z], target:[x,y,z] }, { duration, reduced })
 * Eases the camera and the orbit target together, so the part being edited comes to the middle of the stage.
 * A drag on the stage cancels the move (the person is in charge).
 */
export function flyTo(stage, preset, { duration = 1100, reduced = false } = {}) {
  const { camera, controls } = stage;
  cameraMove?.cancel();
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  const p1 = new THREE.Vector3(...preset.position), t1 = new THREE.Vector3(...preset.target);
  // travel on an arc around the target rather than through it: lerp direction and distance separately
  const d0 = p0.clone().sub(t0), d1 = p1.clone().sub(t1);
  const r0 = d0.length(), r1 = d1.length();
  d0.normalize(); d1.normalize();
  const dir = new THREE.Vector3(), tgt = new THREE.Vector3();
  const move = tween({
    duration, reduced, easing: ease.inOutCubic,
    onUpdate: (k) => {
      tgt.copy(t0).lerp(t1, k);
      dir.copy(d0).lerp(d1, k).normalize();
      camera.position.copy(tgt).addScaledVector(dir, r0 + (r1 - r0) * k);
      controls.target.copy(tgt);
      controls.update();
    },
  });
  const stop = () => move.cancel();
  controls.addEventListener('start', stop, { once: true });
  move.promise.then(() => controls.removeEventListener('start', stop));
  cameraMove = move;
  return move.promise;
}

// ---------------------------------------------------------------------------------------------------------------
// Dissolve: the new material is drawn over the old one on the same geometry and eats in along a soft, noisy front
// with a thin warm edge. When the front has crossed, the new material simply becomes the mesh's material.

const DISSOLVE_KEY = '__cfgDissolve';

/** adds the dissolve uniforms to a MeshStandardMaterial / MeshPhysicalMaterial (keeps any onBeforeCompile it had) */
export function makeDissolvable(material) {
  if (material.userData[DISSOLVE_KEY]) return material.userData[DISSOLVE_KEY];
  const u = {
    uCfgProgress: { value: 1 },
    uCfgOrigin: { value: new THREE.Vector3() },
    uCfgDir: { value: new THREE.Vector3(1, 0, 0) },
    uCfgSpan: { value: 1 },
    uCfgEdge: { value: new THREE.Color(1.0, 0.86, 0.74) },
  };
  material.userData[DISSOLVE_KEY] = u;
  const prev = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey;
  material.onBeforeCompile = function (shader, renderer) {
    prev.call(this, shader, renderer);
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCfgWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvCfgWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vCfgWorld;
uniform float uCfgProgress; uniform vec3 uCfgOrigin; uniform vec3 uCfgDir; uniform float uCfgSpan; uniform vec3 uCfgEdge;
float cfgHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float cfgNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(cfgHash(i), cfgHash(i + vec3(1,0,0)), f.x), mix(cfgHash(i + vec3(0,1,0)), cfgHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(cfgHash(i + vec3(0,0,1)), cfgHash(i + vec3(1,0,1)), f.x), mix(cfgHash(i + vec3(0,1,1)), cfgHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float cfgFront(){ float sweep = clamp(dot(vCfgWorld - uCfgOrigin, uCfgDir) / max(uCfgSpan, 1e-3), 0.0, 1.0);
  float n = cfgNoise(vCfgWorld * 3.1) * 0.6 + cfgNoise(vCfgWorld * 9.0) * 0.4; return sweep * 0.72 + n * 0.28; }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
float cfgP = uCfgProgress * 1.12 - 0.06; float cfgT = cfgFront();
if (uCfgProgress < 0.999 && cfgT > cfgP) discard;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (uCfgProgress < 0.999) totalEmissiveRadiance += uCfgEdge * smoothstep(0.045, 0.0, cfgP - cfgT) * 1.6;`);
  };
  material.customProgramCacheKey = function () { return prevKey.call(this) + '|cfgDissolve'; };
  material.needsUpdate = true;
  return u;
}

/**
 * dissolveTo(meshes, material, { duration, reduced, dir }) -> Promise
 * Carries every mesh in `meshes` from its current material to `material`. A change that arrives mid-way finishes the
 * running one first, so rapid clicking never leaves a mesh half-dressed.
 */
export function dissolveTo(meshes, material, { duration = 520, reduced = false, dir = [1, 0, 0.35] } = {}) {
  meshes = meshes.filter(Boolean);
  for (const m of meshes) m.userData.__cfgFinish?.();
  if (reduced || duration <= 0) {
    for (const m of meshes) m.material = material;
    return Promise.resolve(true);
  }
  const u = makeDissolvable(material);
  const box = new THREE.Box3();
  for (const m of meshes) box.expandByObject(m);
  const d = new THREE.Vector3(...dir).normalize();
  // project the box corners on the sweep direction to find where the front starts and how far it travels
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 8; i++) {
    const c = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
    const s = c.dot(d); lo = Math.min(lo, s); hi = Math.max(hi, s);
  }
  u.uCfgOrigin.value.copy(d).multiplyScalar(lo);
  u.uCfgDir.value.copy(d);
  u.uCfgSpan.value = Math.max(0.01, hi - lo);
  u.uCfgProgress.value = 0;

  const overlays = meshes.map((m) => {
    const o = new THREE.Mesh(m.geometry, material);
    o.castShadow = false; o.receiveShadow = m.receiveShadow; o.renderOrder = m.renderOrder + 1;
    o.userData.cfgOverlay = true;
    m.add(o);
    return o;
  });
  material.depthFunc = THREE.LessEqualDepth;

  let finished = false;
  const finish = () => {
    if (finished) return; finished = true;
    u.uCfgProgress.value = 1;
    meshes.forEach((m, i) => { m.remove(overlays[i]); m.material = material; delete m.userData.__cfgFinish; });
  };
  for (const m of meshes) m.userData.__cfgFinish = () => { run.cancel(); finish(); };
  const run = tween({ duration, easing: ease.inOutCubic, onUpdate: (k) => (u.uCfgProgress.value = k) });
  return run.promise.then(() => { finish(); return true; });
}
