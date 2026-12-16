// One time-of-day rig for the whole journey. Seven keys on a 0..6 scale:
//   0 pre-dawn · 1 dawn · 2 morning · 3 midday · 4 golden hour · 5 dusk · 6 night
// Built on the house scene's own Morning / Golden Hour / Dusk values (hero/scene.js MOODS, handed over by house-kit.js);
// the other keys are set here. Everything that lights the world reads this: the house world copies it into its own
// mood each frame (HOST.rig.fill), the cave, water, cliffs and stars read the TSL uniforms below.
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';
const { uniform } = THREE.TSL;

const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const C = (h) => new THREE.Color(h);
const L = (r, g, b) => new THREE.Color(r, g, b);   // linear values, as scene.js uses for the sky

// Sun path for the day: east is world -x (the sky frame is turned to match), the sun swings through the north (-z).
const KEYS = [
  { name: 'predawn', sun: V(-0.62, -0.10, -0.78), sunCol: C(0xffa46a), sunInt: 0.0, hemiSky: C(0x182b44), hemiGnd: C(0x0a0d12), hemiInt: 0.16, rimCol: C(0x5a789c), rimInt: 0.05,
    fog: C(0x162230), fogD: 0.006, exp: 1.0, skyH: L(0.42, 0.28, 0.20), skyM: L(0.06, 0.12, 0.22), skyZ: L(0.015, 0.03, 0.08), haze: L(0.24, 0.22, 0.24), cldW: L(0.42, 0.28, 0.22), cldS: L(0.05, 0.07, 0.12), dusk: 0.9, stars: 0.35 },
  { name: 'dawn', sun: V(-0.57, 0.05, -0.82), sunCol: C(0xffb478), sunInt: 1.55, hemiSky: C(0x88a8cc), hemiGnd: C(0x3a322a), hemiInt: 0.52, rimCol: C(0xffcaa0), rimInt: 0.45,
    fog: C(0xc8b4a2), fogD: 0.0020, exp: 1.0, skyH: L(1.0, 0.68, 0.44), skyM: L(0.36, 0.52, 0.72), skyZ: L(0.11, 0.22, 0.44), haze: L(0.84, 0.70, 0.58), cldW: L(1.0, 0.80, 0.60), cldS: L(0.38, 0.42, 0.50), dusk: 0.25, stars: 0.0 },
  null,   // 2 morning: scene.js MOODS.morning
  { name: 'midday', sun: V(-0.18, 0.92, -0.34), sunCol: C(0xfff4e3), sunInt: 3.16, hemiSky: C(0xb4d1ef), hemiGnd: C(0x817563), hemiInt: 1.04, rimCol: C(0xd1e6fb), rimInt: 0.42,
    fog: C(0xc8d9e6), fogD: 0.00105, exp: 1.0, skyH: L(0.90, 0.92, 0.92), skyM: L(0.30, 0.58, 0.92), skyZ: L(0.10, 0.34, 0.76), haze: L(0.84, 0.89, 0.94), cldW: L(1.0, 1.0, 0.98), cldS: L(0.58, 0.62, 0.70), dusk: 0.0, stars: 0.0 },
  null,   // 4 golden: scene.js MOODS.golden
  null,   // 5 dusk: scene.js MOODS.dusk
  { name: 'night', sun: V(-0.6, -0.42, -0.68), sunCol: C(0x7090b8), sunInt: 0.0, hemiSky: C(0x182c4c), hemiGnd: C(0x090c12), hemiInt: 0.22, rimCol: C(0x4c6890), rimInt: 0.16,
    fog: C(0x08101c), fogD: 0.0014, exp: 1.12, skyH: L(0.022, 0.045, 0.092), skyM: L(0.008, 0.020, 0.052), skyZ: L(0.002, 0.006, 0.022), haze: L(0.02, 0.036, 0.072), cldW: L(0.035, 0.052, 0.088), cldS: L(0.008, 0.012, 0.026), dusk: 1.6, stars: 1.0 },   // dusk past 1 darkens the harbour (scene.js water) and lifts the house lights
];

const fromMood = (m, name, extra) => ({ name, sun: m.sun.clone(), sunCol: m.sunCol.clone(), sunInt: m.sunInt, hemiSky: m.hemiSky.clone(), hemiGnd: m.hemiGnd.clone(), hemiInt: m.hemiInt,
  rimCol: m.rimCol.clone(), rimInt: m.rimInt, fog: m.fog.clone(), exp: m.exp, skyH: m.skyH.clone(), skyM: m.skyM.clone(), skyZ: m.skyZ.clone(), haze: m.haze.clone(),
  cldW: m.cldW.clone(), cldS: m.cldS.clone(), dusk: m.dusk, ...extra });

// Fallback copies of scene.js MOODS (journey values), used until the house world hands over its own
const MOODS_FALLBACK = {
  morning: { sun: V(0.46, 0.58, 0.67), sunCol: C(0xfff4e0), sunInt: 3.15, hemiSky: C(0xaed4ff), hemiGnd: C(0x645b48), hemiInt: 0.92, rimCol: C(0xdceeff), rimInt: 0.65, fog: C(0xd6e2ec), exp: 1.06,
    skyH: L(0.96, 0.93, 0.88), skyM: L(0.32, 0.62, 0.94), skyZ: L(0.12, 0.38, 0.78), haze: L(0.86, 0.90, 0.94), cldW: L(1.0, 0.98, 0.95), cldS: L(0.54, 0.60, 0.68), dusk: 0 },
  golden: { sun: V(0.76, 0.34, -0.55), sunCol: C(0xffcf96), sunInt: 3.45, hemiSky: C(0x99bfe8), hemiGnd: C(0x5c4732), hemiInt: 0.78, rimCol: C(0xffe4c2), rimInt: 0.78, fog: C(0xdecbb5), exp: 1.02,
    skyH: L(1.0, 0.84, 0.62), skyM: L(0.34, 0.58, 0.88), skyZ: L(0.11, 0.33, 0.70), haze: L(0.92, 0.85, 0.76), cldW: L(1.0, 0.93, 0.82), cldS: L(0.42, 0.42, 0.52), dusk: 0 },
  dusk: { sun: V(0.84, 0.09, -0.53), sunCol: C(0xff9b4a), sunInt: 1.25, hemiSky: C(0x2e4e72), hemiGnd: C(0x1a1c22), hemiInt: 0.46, rimCol: C(0x5c7ea0), rimInt: 0.38, fog: C(0x101c28), exp: 1.06,
    skyH: L(0.95, 0.56, 0.22), skyM: L(0.07, 0.16, 0.28), skyZ: L(0.015, 0.035, 0.095), haze: L(0.38, 0.32, 0.26), cldW: L(1.0, 0.72, 0.38), cldS: L(0.08, 0.12, 0.18), dusk: 1 },
};

export function createRig() {
  const keys = KEYS.slice();
  const setMoods = (M) => {
    // the morning sun comes from the east (-x) in this world; the scene's golden and dusk keep their own direction
    keys[2] = fromMood(M.morning, 'morning', { sun: V(-0.72, 0.53, -0.22), fogD: 0.00124, stars: 0 });
    keys[4] = fromMood(M.golden, 'golden', { fogD: 0.0016, stars: 0 });
    keys[5] = fromMood(M.dusk, 'dusk', { fogD: 0.0021, stars: 0.12, exp: 1.1 });
    // Shape indirect light on the undersides of timber, hulls and leaves.
    // Grade cloned keys only, keeping the standalone studios unchanged.
    keys[2].hemiGnd.lerp(C(0x948675),.32);
    keys[4].hemiGnd.lerp(C(0xb29173),.29);
    keys[4].hemiSky.lerp(C(0xc8d7ea),.17);
    keys[5].hemiGnd.lerp(C(0x534237),.18);
    keys[5].hemiSky.lerp(C(0x688aae),.19);
  };
  setMoods(MOODS_FALLBACK);

  const cur = fromMood(MOODS_FALLBACK.golden, 'cur', { fogD: 0.002, stars: 0 });
  const u = {
    sunDir: uniform(new THREE.Vector3(0, 1, 0)), sunCol: uniform(new THREE.Color()), skyH: uniform(new THREE.Color()), skyM: uniform(new THREE.Color()),
    skyZ: uniform(new THREE.Color()), haze: uniform(new THREE.Color()), fog: uniform(new THREE.Color()), stars: uniform(0), dusk: uniform(0), day: uniform(1),
  };
  const sm = (t) => t * t * (3 - 2 * t);
  let tod = 3;
  function set(t) {
    tod = Math.max(0, Math.min(6, t));
    const i = Math.min(5, Math.floor(tod)), f = sm(tod - i), a = keys[i], b = keys[i + 1];
    cur.sun.copy(a.sun).lerp(b.sun, f).normalize();
    for (const k of ['sunCol', 'hemiSky', 'hemiGnd', 'rimCol', 'fog', 'skyH', 'skyM', 'skyZ', 'haze', 'cldW', 'cldS']) cur[k].copy(a[k]).lerp(b[k], f);
    for (const k of ['sunInt', 'hemiInt', 'rimInt', 'exp', 'dusk', 'stars', 'fogD']) cur[k] = a[k] + (b[k] - a[k]) * f;
    u.sunDir.value.copy(cur.sun); u.sunCol.value.copy(cur.sunCol); u.skyH.value.copy(cur.skyH); u.skyM.value.copy(cur.skyM); u.skyZ.value.copy(cur.skyZ);
    u.haze.value.copy(cur.haze); u.fog.value.copy(cur.fog); u.stars.value = cur.stars; u.dusk.value = cur.dusk;
    u.day.value = Math.max(0, Math.min(1, cur.sunInt / 1.5));
  }
  // house-kit.js calls this every frame instead of easing toward a mood button
  function fill(m) {
    m.sun.copy(cur.sun); m.sunCol.copy(cur.sunCol); m.sunInt = cur.sunInt; m.hemiSky.copy(cur.hemiSky); m.hemiGnd.copy(cur.hemiGnd); m.hemiInt = cur.hemiInt;
    m.rimCol.copy(cur.rimCol); m.rimInt = cur.rimInt; m.fog.copy(cur.fog); m.exp = cur.exp; m.skyH.copy(cur.skyH); m.skyM.copy(cur.skyM); m.skyZ.copy(cur.skyZ);
    m.haze.copy(cur.haze); m.cldW.copy(cur.cldW); m.cldS.copy(cur.cldS); m.dusk = cur.dusk;
  }
  function apply(scene, renderer, expMul = 1) {
    if (scene.fog) { scene.fog.color.copy(cur.fog); scene.fog.density = cur.fogD; }
    renderer.toneMappingExposure = cur.exp * expMul;
  }
  return { set, fill, apply, setMoods, cur, u, get tod() { return tod; }, keyName: (t) => keys[Math.round(Math.max(0, Math.min(6, t)))].name };
}
