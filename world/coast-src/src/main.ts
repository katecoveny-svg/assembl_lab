import * as THREE from 'three';
import { buildTerrain, heightTexture, FLOOR, height } from './terrain';
import { createSky } from './sky';
import { createOcean } from './ocean';
import { buildCoastFlora, floraTime, pohutukawa, placeOnGround } from './flora';
import { buildHouse, buildFurniture } from './house';
import { buildTankShell } from './aquarium';
import { buildGrass } from './grass';
import { buildGarden } from './garden';
import { createAssembly } from './assemble';
import { tex } from './assets';
// @ts-ignore lifted JS
import { buildCoastalPohutukawa, buildRengarengaDrifts } from './herobits.js';
import { createPost } from './post';

const q = new URLSearchParams(location.search);
const stillParam = q.get('still');
const STILL = stillParam !== null ? THREE.MathUtils.clamp(parseFloat(stillParam) || 0, 0, 1) : null;
const lowQ = q.get('quality') === 'low' || (q.get('quality') !== 'high' && (matchMedia('(max-width: 700px)').matches || matchMedia('(pointer: coarse)').matches));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const BASE = import.meta.env.BASE_URL;

const canvas = document.getElementById('world') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: STILL !== null });
renderer.setPixelRatio(Math.min(devicePixelRatio, lowQ ? 1.25 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const camera0 = 0;
const camera = new THREE.PerspectiveCamera(innerWidth < innerHeight ? 62 : 46, innerWidth / innerHeight, 0.08, 6000);

const U = {
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3() }, uDusk: { value: 0 }, uFogD: { value: 0.0016 },
};
const sky = createSky(U); scene.add(sky);
const hm = heightTexture();
const ocean = createOcean(U, hm, lowQ); scene.add(ocean);
const terrain = buildTerrain(lowQ); scene.add(terrain);
scene.add(buildCoastFlora(lowQ));
const env = { value: null as THREE.Texture | null };
const houseG = buildHouse(U, env, lowQ); scene.add(houseG);
const furnG = buildFurniture(); scene.add(furnG);
const tank = buildTankShell(U, BASE, STILL !== null && STILL >= 0.55);
scene.add(tank.group);
const assembly = createAssembly(houseG, [furnG, tank.group], scene);
scene.add(buildGrass(U.uTime, lowQ));
const garden = buildGarden(lowQ); scene.add(garden.group); (window as any).__garden = garden.species;
scene.fog = new THREE.FogExp2(0xe0b496, 0.0016);

// coastal pōhutukawa: the live hero's builder (agency-home/hero/scene.js) with its bark and flowering-spray textures
const barkMat = new THREE.MeshStandardMaterial({ map: tex('pohutukawa-bark.webp'), normalMap: tex('pohutukawa-bark-n.webp', 1, 1, false), normalScale: new THREE.Vector2(1.15, 1.15), vertexColors: true, roughness: 0.94, side: THREE.DoubleSide });
const sprayTex = tex('pohutukawa-sprays.webp');
const sprayMat = new THREE.MeshStandardMaterial({ map: sprayTex, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.72, vertexColors: true });
const PERCH = new THREE.Vector3(13.4, height(14.5, -12) + 2.55, -11.0);
const KPERCH = new THREE.Vector3(0.4, height(-0.8, -28) + 1.6, -28.4);
const TREES: [number, number, number, number, number][] = [[-0.9, -28.0, 0.66, 1.2, 311], [-28, -22, 1.5, 2.0, 501], [-14, -19, 1.3, 0.9, 77], [24, -20, 1.45, 2.6, 913], [33, -14, 1.4, 1.1, 41], [-40, -12, 1.5, 0.3, 66], [48, -4, 1.4, 2.2, 15], [-55, -6, 1.6, 1.5, 29], [62, 6, 1.4, 0.8, 88], [-70, 2, 1.5, 2.9, 99], [6, -18, 1.1, 3.0, 123]];
for (const [x, z, s, ry, seed] of (lowQ ? TREES.slice(0, 8) : TREES)) {
  const t = buildCoastalPohutukawa(seed, barkMat, sprayMat, seed === 257, []);
  t.position.set(x, height(x, z) - 0.25, z); t.rotation.y = ry; t.scale.setScalar(s);
  t.traverse((o: THREE.Object3D) => { (o as THREE.Mesh).castShadow = true; (o as THREE.Mesh).receiveShadow = true; });
  scene.add(t);
}
// rengarenga drifts (the hero's builder) along the bluff top and the terrace edge
const beds: number[][] = [];
for (const [x, z, n] of [[-20, -33.5, 9], [-24, -30, 8], [16, -31, 8], [20, -28, 7], [10, -14, 8], [-8, -17, 8], [28, -24, 7], [-30, -26, 8], [12, -10, 6]]) beds.push([x, height(x, z) - 0.03, z, n]);
const reng = new THREE.Group(); buildRengarengaDrifts(reng, beds); reng.children.forEach((c) => c.scale.setScalar(1)); scene.add(reng);

// sun + sky light
const sun = new THREE.DirectionalLight(0xffd2a0, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(lowQ ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 40, bottom: -40, near: 1, far: 400 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
sun.target.position.set(2, FLOOR, -34);
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xb8c4e0, 0x5a4a3a, 0.9); scene.add(hemi);
const interiorA = new THREE.PointLight(0xffc690, 2, 12, 1.4); interiorA.position.set(-8, FLOOR + 2.9, -43); scene.add(interiorA);
const interiorB = new THREE.PointLight(0xffc690, 2, 12, 1.4); interiorB.position.set(14, FLOOR + 2.9, -43); scene.add(interiorB);

// motes: dust and pollen drifting in the low sun (garden) and in the room
const MOTES = lowQ ? 500 : 1400;
const mg = new THREE.BufferGeometry(); const mp = new Float32Array(MOTES * 3); const mr = new Float32Array(MOTES);
for (let i = 0; i < MOTES; i++) { const inside = i % 3 === 0; mp[i * 3] = inside ? -15 + Math.random() * 36 : -30 + Math.random() * 60; mp[i * 3 + 1] = inside ? FLOOR + 0.3 + Math.random() * 3 : 6 + Math.random() * 10; mp[i * 3 + 2] = inside ? -48 + Math.random() * 10 : -36 + Math.random() * 30; mr[i] = Math.random(); }
mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('aR', new THREE.BufferAttribute(mr, 1));
const motes = new THREE.Points(mg, new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime, uSun: U.uSun, uPx: { value: renderer.getPixelRatio() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `uniform float uTime; uniform float uPx; attribute float aR; varying float vA; uniform vec3 uSun;
  void main(){ vec3 p = position; p.x += sin(uTime*0.2 + aR*40.)*0.6; p.y += sin(uTime*0.13 + aR*17.)*0.4; p.z += cos(uTime*0.17 + aR*23.)*0.6;
    vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv;
    vec3 V = normalize(-(viewMatrix*vec4(p,1.)).xyz);
    float fwd = pow(max(dot(normalize((viewMatrix*vec4(uSun,0.)).xyz), -V),0.), 2.);
    vA = (0.25 + 1.4*fwd) * smoothstep(40., 2., -mv.z) * smoothstep(0.3, 1.5, -mv.z);
    gl_PointSize = min(uPx * (1.2 + aR*2.2) * 22. / -mv.z, 5.*uPx); }`,
  fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord-0.5); gl_FragColor = vec4(vec3(1.,0.86,0.65)*vA*smoothstep(0.5,0.0,d), 1.); }`,
}));
motes.frustumCulled = false; scene.add(motes);

// environment map from the sky alone, redrawn when the light changes
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene(); const envSky = createSky(U); envScene.add(envSky);
let envDusk = -1;
function refreshEnv() {
  if (Math.abs(U.uDusk.value - envDusk) < 0.08) return;
  envDusk = U.uDusk.value;
  const rt = pmrem.fromScene(envScene, 0, 1, 5000);
  if (scene.environment) scene.environment.dispose();
  scene.environment = rt.texture; env.value = rt.texture;
}

// the camera's one path
const K: [number, number[], number[]][] = [
  [0.00, [30, 3.4, 300], [-70, 9, 300]],
  [0.12, [12, 4.2, 215], [-55, 9, 175]],
  [0.24, [2, 6.0, 130], [-6, 8, 0]],
  [0.34, [6, 6.6, 40], [11, 6.5, -10]],
  [0.45, [13.4 - 0.6, 0, -11.0 + 1.2], [13.4 + 0.1, 0, -11.0]],
  [0.53, [9, 13.4, -19], [-1, 10.2, -42]],
  [0.60, [5.5, 12.3, -26.0], [-2, 10.4, -40]],
  [0.68, [4, 11.6, -33.5], [-4, 11.2, -46]],
  [0.78, [-1.5, 11.3, -41.5], [-6.5, 11.2, -48]],
  [0.87, [3, 11.4, -40.6], [9.5, 11, -43.5]],
  [1.00, [3, 15.5, -11], [0, 11.6, -42]],
];
K[4][1][1] = PERCH.y + 0.14; K[4][2][1] = PERCH.y + 0.04;
const posCurve = new THREE.CatmullRomCurve3(K.map((k) => new THREE.Vector3(...k[1])), false, 'centripetal');
const lookCurve = new THREE.CatmullRomCurve3(K.map((k) => new THREE.Vector3(...k[2])), false, 'centripetal');
// map scroll t to curve parameter u so each knot lands at its t
function tToU(t: number) { for (let i = 0; i < K.length - 1; i++) { if (t <= K[i + 1][0]) { const f = (t - K[i][0]) / (K[i + 1][0] - K[i][0]); const e = f * f * (3 - 2 * f) * 0.35 + f * 0.65; return (i + e) / (K.length - 1); } } return 1; }
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function placeCamera(t: number) {
  const u = tToU(t);
  posCurve.getPoint(u, camPos); lookCurve.getPoint(u, camLook);
  // never under the ground or the sea
  const g = height(camPos.x, camPos.z); camPos.y = Math.max(camPos.y, Math.max(g, 0) + 1.6);
  camera.position.copy(camPos); camera.lookAt(camLook);
}
function lightFor(t: number) {
  const dusk = THREE.MathUtils.smoothstep(t, 0.55, 1.0) * 0.85;
  const elev = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(7.5, 1.2, THREE.MathUtils.smoothstep(t, 0.3, 1)));
  const az = new THREE.Vector3(-0.88, 0, 0.47).normalize();
  U.uSun.value.set(az.x * Math.cos(elev), Math.sin(elev), az.z * Math.cos(elev));
  U.uDusk.value = dusk;
  sun.position.copy(sun.target.position).addScaledVector(U.uSun.value, 200);
  sun.intensity = 2.8 * (1 - dusk * 0.55);
  sun.color.setRGB(1, 0.72 - dusk * 0.12, 0.42 - dusk * 0.12); // Akella 24-nest look.ts sun colour (1, .72, .42)
  hemi.intensity = 0.85 - dusk * 0.35;
  hemi.color.setRGB(0.72 - dusk * 0.2, 0.76 - dusk * 0.3, 0.88 - dusk * 0.2);
  const inside = 2.2 + dusk * 5; interiorA.intensity = inside; interiorB.intensity = inside;
  (scene.fog as THREE.FogExp2).color.setRGB(0.88 - dusk * 0.3, 0.70 - dusk * 0.3, 0.6 - dusk * 0.15);
  (scene.fog as THREE.FogExp2).density = 0.0014 + dusk * 0.0006;
  U.uFogD.value = (scene.fog as THREE.FogExp2).density;
  renderer.toneMappingExposure = 1.05 + dusk * 0.6;
}

const post = createPost(renderer, scene, camera, lowQ);
let birds: { update: (dt: number) => void } | null = null;
let fish: { group: THREE.Group; step: (dt: number, t: number) => void } | null = null;

// UI
const rail = [...document.querySelectorAll('#rail li')];
const cap = document.getElementById('cap')!; const hero = document.getElementById('hero')!; const hint = document.getElementById('hint')!;
const CAPS: [number, string][] = [[0, 'golden hour · open water'], [0.2, 'the coast · pōhutukawa in flower, nīkau, harakeke'], [0.44, 'up the bluff · the house on the terrace'], [0.55, 'the pool · its far edge is the sea'], [0.66, 'through the glass · the aquarium wall'], [0.83, 'tidal chair · plinth table · halo light'], [0.93, 'dusk']];
function ui(t: number) {
  const ch = Math.min(3, Math.floor(t * 4 * 0.999));
  rail.forEach((li, i) => li.classList.toggle('on', i === ch));
  let c = CAPS[0][1]; for (const [k, s] of CAPS) if (t >= k) c = s; if (cap.textContent !== c) cap.textContent = c;
  hero.classList.toggle('on', t > 0.93);
  hint.style.opacity = t < 0.03 ? '1' : '0';
}

let target = STILL ?? 0, cur = target;
function readScroll() { const max = document.documentElement.scrollHeight - innerHeight; target = max > 0 ? scrollY / max : 0; }
if (STILL === null) addEventListener('scroll', readScroll, { passive: true });
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 62 : 46; camera.updateProjectionMatrix();
  post.composer.setSize(innerWidth, innerHeight);
});

const sunNdc = new THREE.Vector3();
function frame(dt: number, time: number) {
  cur = reduced || STILL !== null ? target : cur + (target - cur) * Math.min(1, dt * 4);
  U.uTime.value = time; floraTime.value = time;
  lightFor(cur); placeCamera(cur); assembly.update(cur); refreshEnv();
  birds?.update(dt); if (cur > 0.45) tank.start();
  // shafts toward the sun when it is in front of us
  sunNdc.copy(camera.position).addScaledVector(U.uSun.value, 1000).project(camera);
  const facing = sunNdc.z < 1 ? 1 : 0;
  post.shafts.uniforms.uSunUV.value.set(sunNdc.x * 0.5 + 0.5, sunNdc.y * 0.5 + 0.5);
  post.shafts.uniforms.uOn.value = facing * (1 - U.uDusk.value * 0.6);
  post.grade.uniforms.uTime.value = time % 10;
  ui(cur);
  post.composer.render(dt);
}

async function lazyLoad() {
  // the birds and the fish come after the first picture
  try {
    const { perchedBird } = await import('./birds');
    const tui = perchedBird('tui', 0.32, lowQ, 3);
    // on the hero pōhutukawa's seaward limb, right on the camera path (t ≈ 0.45)
    tui.holder.position.copy(PERCH); tui.holder.rotation.y = 0.15; scene.add(tui.holder);
    const ker = perchedBird('kereru', 0.5, lowQ, 7);
    ker.holder.position.copy(KPERCH); ker.holder.rotation.y = 0.5; scene.add(ker.holder);
    tui.bird.setAttention(camera.position); ker.bird.setAttention(camera.position);
    birds = { update: (dt) => { tui.bird.update(dt); ker.bird.update(dt); } };
  } catch (e) { console.warn('birds', e); }

}

const clock = new THREE.Timer();
let time = STILL !== null ? 12 : 0;
function loop() {
  clock.update(); const dt = Math.min(clock.getDelta(), 0.1);
  time += reduced ? dt * 0.2 : dt;
  frame(dt, time);
  requestAnimationFrame(loop);
}
(async () => {
  if (STILL !== null) {
    await lazyLoad();
    if (STILL >= 0.55) { const t0 = performance.now(); while (tank.frames() < 8 && performance.now() - t0 < 90000) await new Promise((r) => setTimeout(r, 250)); tank.stop(); }
    for (let i = 0; i < 4; i++) { time += 1 / 30; frame(1 / 30, time); }
    document.getElementById('loading')!.style.display = 'none';
    document.querySelectorAll<HTMLElement>('.hero,.rail li,.hint').forEach((e) => (e.style.transition = 'none'));
    ui(cur);
    (window as any).__ready = true; document.body.dataset.ready = '1';
    return;
  }
  frame(0, 0);
  document.getElementById('loading')!.classList.add('done');
  readScroll();
  requestAnimationFrame(loop);
  lazyLoad();
})();
