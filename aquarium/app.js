// /aquarium/ · runs Kate's aquarium (tank.js) with light, food, pause and camera controls.
// WebGL 2 by default (three.js WebGPURenderer with forceWebGL, antialias on): WebGPU on iPhones dropped whole frames
// elsewhere in the lab, so it is opt-in here with ?webgpu. Reduced motion and no WebGL 2 get a still instead.
const QS = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches && !QS.has('motion');
const saving = navigator.connection?.saveData && !QS.has('motion');
function hasGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch { return false; }
}
const coarse = matchMedia('(pointer: coarse)').matches;
const phone = () => Math.min(innerWidth, innerHeight) < 600 || (coarse && Math.min(screen.width, screen.height) < 820);
if (QS.has('clean')) root.classList.add('clean');
const AQ = (window.__aq = { ready: false, err: null, info: () => ({ ready: AQ.ready, err: AQ.err }) });

// the three lights (day is a stop brighter at the glass): Kate's day and dusk, and a moonlight beside them
const LIGHTS = {
  day:  { key: 3.2, keyCol: 0xfffaf0, hemi: 0.45, env: 0.78, sun: 0xfffaf0, dusk: 0, moon: 0, led: 0xfff8ec, bg: 0xdfe8ea, exp: 1.05 },
  dusk: { key: 1.9, keyCol: 0xaad4ff, hemi: 0.42, env: 0.50, sun: 0x99ccff, dusk: 1, moon: 0, led: 0x9fb4c8, bg: 0x0a1016, exp: 1.0 },
  moon: { key: 1.25, keyCol: 0x9db4ff, hemi: 0.26, env: 0.30, sun: 0x5f7fd0, dusk: 1, moon: 1, led: 0x1a2030, bg: 0x04060b, exp: 1.08 },
};

if (root.classList.contains('quiet')) Object.assign(LIGHTS.day, { exp: 1.24, hemi: 0.62 });

function note(text, withGo) {
  $('loading').hidden = true;
  // The template is inert until a still is actually needed.
  if (!$('still')) $('stage').prepend($('still-template').content.cloneNode(true));
  $('note-text').textContent = text;
  $('note-go').hidden = !withGo;
  $('note').hidden = false;
  $('hint').hidden = true;
  for (const b of document.querySelectorAll('.bar button')) b.disabled = true;
}

if (QS.has('still') || ((reduced || saving) && !QS.has('capture'))) {
  note(QS.has('still') ? 'Still view of the aquarium.' : saving ? 'Data Saver is on. This is a still of the aquarium.' : 'Your device asks for less motion, so this is a still of the aquarium.', true);
  $('note-go').addEventListener('click', () => { $('note').hidden = true; $('hint').hidden = false; for (const b of document.querySelectorAll('.bar button')) b.disabled = false; start(reduced).catch(fail); }, { once: true });
} else start(false).catch(fail);

function fail(e) {
  $('loading').hidden = true;
  console.error(e);
  AQ.err = String(e && e.message || e);
  root.classList.remove('live');
  note('The live aquarium could not start on this device, so you are seeing a still of it.', false);
}

async function start(startPaused) {
  if (!hasGL()) return note('This device could not start WebGL 2, so you are seeing a still of the aquarium.', false);
  $('still')?.remove();
  $('loading').hidden = false;
  // Keep still views free of renderer, shader and simulation downloads.
  const [THREE, { OrbitControls }, tank] = await Promise.all([
    import('three/webgpu'), import('/aquarium/vendor/OrbitControls.js'),
    import('/aquarium/tank.js?v=stone3'), import('three/tsl')
  ]);
  const {
    TANK, STATE, uTime, uRippleCenter, uRippleTime, uSunTint, uDuskMix, uMoonMix, clampVal, getSubstrateHeight,
    createStudioEnvironment, buildTankAndStudio, buildSubstrate, buildHardscape, buildAquaticFlora,
    buildWaterAndParticles, buildFishSystem
  } = tank;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(LIGHTS.day.bg);
  const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.02, 25);
  const renderer = new THREE.WebGPURenderer({ antialias: true, powerPreference: 'high-performance', forceWebGL: !QS.has('webgpu') });
  let PR;
  function fitBuffer() {
    const mobile = phone();
    // the screen's own ratio up to two; 5.3 million pixels is 1440 x 900 at that
    const native = Math.min(devicePixelRatio || 1, 2);
    const cap = mobile ? 1250000 : 5300000;
    PR = QS.has('capture') || QS.has('clean') ? native :
      Math.min(native, Math.sqrt(cap / Math.max(1, innerWidth * innerHeight)));
    renderer.setDrawingBufferSize(innerWidth, innerHeight, PR);
    if (AQ.budget) AQ.budget.pixelRatio = PR;
  }
  fitBuffer();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = LIGHTS.day.exp;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  $('stage').prepend(renderer.domElement);
  await renderer.init();
  const backend = renderer.backend && renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2';

  scene.environment = createStudioEnvironment(renderer);
  scene.environmentIntensity = LIGHTS.day.env;
  const keyLight = new THREE.DirectionalLight(LIGHTS.day.keyCol, LIGHTS.day.key);
  keyLight.position.set(-0.48, 1.58, 0.64);
  keyLight.castShadow = true;
  // CPU-backed WebGL has no dedicated raster hardware. Use the existing
  // compact planting budget and a smaller shadow atlas there, while
  // retaining all fish and controls.
  const gl = backend === 'webgl2' ? renderer.getContext() : null;
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  const cpu = !!info && /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) && !/[?&]full\b/.test(location.search);   // ?full: everything, however slow (for the stills)
  const sm = cpu ? 512 : phone() ? 1024 : 2048;
  keyLight.shadow.mapSize.set(sm, sm);
  Object.assign(keyLight.shadow.camera, { near: 0.3, far: 3.2, left: -0.75, right: 0.75, top: 0.75, bottom: -0.75 });
  keyLight.shadow.bias = -0.0004;
  // Only foliage casts moving shadows, swaying by millimetres. Keep the
  // static key projection and refresh it on the simulation clock.
  keyLight.shadow.autoUpdate = false;
  let lastShadow = -Infinity;
  scene.add(keyLight);
  const hemiLight = new THREE.HemisphereLight(0xdaf0f4, 0x162b2c, LIGHTS.day.hemi);
  scene.add(hemiLight);

  const studio = buildTankAndStudio(scene);
  buildSubstrate(scene);
  const hardscape = new THREE.Group();
  buildHardscape(hardscape, phone() || cpu);
  scene.add(hardscape);
  hardscape.updateMatrixWorld(true);  // Direct links can request tracking before the first render.
  buildAquaticFlora(scene,phone() || cpu);
  const { waterMesh, updateParticles } = buildWaterAndParticles(scene);
  const fish = buildFishSystem(scene);
  updateParticles(STATE.elapsed);
  const food = buildFood(scene, THREE, TANK, getSubstrateHeight);

  // ---------------------------------------------------------------- camera: the tank fills the frame, calm drift on phones
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.06, minDistance: 0.19, maxDistance: 3.2, maxPolarAngle: Math.PI * 0.53, enablePan: false });
  const home = { pos: new THREE.Vector3(), target: new THREE.Vector3() }, close = root.classList.contains('quiet');
  function frameHome() {
    const aspect = innerWidth / innerHeight;
    const v = THREE.MathUtils.degToRad(camera.fov) / 2, h = Math.atan(Math.tan(v) * aspect);
    // the front glass (z = D/2) is what must fit: 92 % of the width on wide screens, the tank's height on tall ones
    const byW = (TANK.W / 2) / 0.92 / Math.tan(h);
    const byH = (TANK.H / 2 + 0.03) / (aspect < 0.9 ? 0.9 : 0.74) / Math.tan(v);
    // the calm frame puts you at the glass: the water fills the screen, with no wall, stand or lamp round it
    const near = Math.min(TANK.W * 0.485 / Math.tan(h), TANK.W * 0.5 / Math.tan(h) - TANK.D, TANK.H * 0.47 / Math.tan(v));
    const d = close ? near * 0.9 : aspect < 0.9 ? Math.max(byH, 0.62) : Math.max(byW, byH);
    home.target.set(0, TANK.H * (close ? 0.545 : 0.5), 0);
    home.pos.set(0, TANK.H * (close ? 0.55 : 0.56), TANK.D / 2 + d);
  }
  frameHome();
  camera.position.copy(home.pos); controls.target.copy(home.target); controls.update();
  const views = [...document.querySelectorAll('button[data-view]')];
  const aim = new THREE.Vector3(), eye = new THREE.Vector3();
  let view = 'tank', subject = null, lastCheck = -Infinity, lastSubject = null;
  const sight = new THREE.Raycaster(), heading = new THREE.Vector3();
  const ahead = new THREE.Vector3(), probe = new THREE.Vector3();
  const angles = [[.035,.045],[.04,.138],[.128,.155],[-.1,.14],[.03,-.094]];
  let angle = 0, holdUntil = 0;
  function followEye(target, i, out) {
    const [x,y] = angles[i];
    // Test an eye position the orbit controls can actually reach, even near the glass.
    const px = clampVal(target.x + x, -.575, .575);
    const pz = Math.max(.29, target.z + Math.max(.24,.17/camera.aspect));
    const low = Math.max(.12, target.y - .09 * Math.hypot(px-target.x, pz-target.z));
    return out.set(px, clampVal(target.y+y,low,.445), pz);
  }
  // Check the predicted sight line at 6 Hz. Hold a clear angle through each pass
  // behind the arch, then ease back towards a near-level view.
  function track(now) {
    if (lastSubject !== subject) {
      lastSubject=subject; lastCheck=-Infinity; angle=0; holdUntil=0;
    }
    if (lastCheck === -Infinity || (!paused && now-lastCheck >= 160)) {
      lastCheck=now;
      ahead.copy(subject.pos).addScaledVector(subject.vel,paused ? 0 : .18);
      function clear(i) {
        followEye(ahead,i,probe);
        heading.subVectors(ahead,probe);
        sight.far=heading.length();
        sight.set(probe,heading.normalize());
        return !sight.intersectObject(hardscape,true).length;
      }
      if (!clear(angle)) {
        const best=angles.findIndex((_,i)=>i!==angle && clear(i));
        if (best>=0) { angle=best;holdUntil=now+850; }
      } else if (angle!==0 && now>holdUntil && clear(0)) angle=0;
    }
    followEye(subject.pos,angle,eye);
  }
  let dirty = true;
  function chooseView(name) {
    dirty = true;
    view = name;
    for (const b of views) b.setAttribute('aria-pressed', String(b.dataset.view === view));
  }
  for (const button of views) button.addEventListener('click', () => chooseView(button.dataset.view));
  if (views.some(b => b.dataset.view === QS.get('view'))) chooseView(QS.get('view'));
  let steering = false;
  controls.addEventListener('change', () => { dirty = true; if (steering && view !== 'free') { subject = null; chooseView('free'); } });
  controls.addEventListener('start', () => { steering = true; });
  controls.addEventListener('end', () => { steering = false; });

  // ---------------------------------------------------------------- light
  const cur = { ...LIGHTS.day }, from = { ...LIGHTS.day };
  let to = LIGHTS.day, lt = 1;
  const cA = new THREE.Color(), cB = new THREE.Color();
  const lerpHex = (a, b, t, out) => out.copy(cA.setHex(a)).lerp(cB.setHex(b), t);
  function setLight(name) {
    if (!LIGHTS[name]) return;
    Object.assign(from, cur); to = LIGHTS[name]; lt = 0; STATE.light = name; root.dataset.light = name;
    STATE.dusk = name !== 'day';
    for (const b of document.querySelectorAll('[data-light]')) if (b.tagName === 'BUTTON') b.setAttribute('aria-checked', String(b.dataset.light === name));
  }
  function stepLight(dt) {
    if (lt >= 1) return;
    lt = Math.min(1, lt + dt / 1.4);
    const t = lt * lt * (3 - 2 * lt);
    for (const k of ['key', 'hemi', 'env', 'dusk', 'moon', 'exp']) cur[k] = from[k] + (to[k] - from[k]) * t;
    keyLight.intensity = cur.key; hemiLight.intensity = cur.hemi; scene.environmentIntensity = cur.env;
    uDuskMix.value = cur.dusk; uMoonMix.value = cur.moon; renderer.toneMappingExposure = cur.exp;
    lerpHex(from.keyCol, to.keyCol, t, keyLight.color);
    lerpHex(from.sun, to.sun, t, uSunTint.value);
    lerpHex(from.led, to.led, t, studio.ledMat.color);
    lerpHex(from.bg, to.bg, t, scene.background);
  }
  // remember the colours mid-transition as hex, so a second press starts from where the light is now
  const snap = () => { cur.keyCol = keyLight.color.getHex(); cur.sun = uSunTint.value.getHex(); cur.led = studio.ledMat.color.getHex(); cur.bg = scene.background.getHex(); };
  for (const b of document.querySelectorAll('button[data-light]')) b.addEventListener('click', () => { snap(); setLight(b.dataset.light); });

  // ---------------------------------------------------------------- pause
  let paused = false;
  function setPaused(v) {
    dirty = true;
    paused = v;
    lastCheck = -Infinity;
    const b = $('pause');
    b.setAttribute('aria-pressed', String(v));
    b.setAttribute('aria-label', v ? 'Play' : 'Pause');
    b.querySelector('.ico').className = 'ico ' + (v ? 'ico-play' : 'ico-pause');
    b.querySelector('.lbl').textContent = v ? 'Play' : 'Pause';
  }
  $('pause').addEventListener('click', () => setPaused(!paused));

  // ---------------------------------------------------------------- feed: flakes land on the water, sink, and the school comes up for them
  const ripple = (x, z) => { dirty = true; uRippleCenter.value.set(clampVal(x, -0.53, 0.53), clampVal(z, -0.20, 0.20)); uRippleTime.value = STATE.elapsed; };
  function feed(x = (Math.random() - 0.5) * 0.6, z = 0.02 + (Math.random() - 0.5) * 0.12) {
    food.drop(x, z);
    ripple(x, z);
    fish.attractor.pos.set(clampVal(x, -0.5, 0.5), TANK.WATER_Y - 0.06, clampVal(z, -0.18, 0.18));
    fish.attractor.strength = 1.0;
    if (paused) setPaused(false);
  }
  $('feed').addEventListener('click', () => feed());
  // Kate's tap: a ripple where you touch the water, and the school comes to look
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let down = { x: 0, y: 0 };
  renderer.domElement.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    // Pick the actual fish under the pointer. Keep taps on open water for feeding cues.
    const picked = ray.intersectObject(fish.schoolGroup,true)[0];
    if (picked) {
      const obstacle = ray.intersectObject(hardscape,true)[0];
      if (obstacle && obstacle.distance < picked.distance) return;
      const chosen = picked.instanceId == null ? fish.boids.find(b => b.mesh === picked.object.parent) : fish.boids[picked.instanceId];
      if (chosen) {
        subject = chosen;
        chooseView('shoal');
        return;
      }
    }
    if (close) { // anywhere in the water: they come to your finger, and the food follows
      const p = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.04), new THREE.Vector3());
      if (!p || Math.abs(p.x) > TANK.W / 2) return;
      feed(p.x, 0.04); fish.attractor.pos.set(clampVal(p.x, -0.5, 0.5), clampVal(p.y, 0.14, 0.40), 0.06); fish.attractor.strength = 1.4;
      return;
    }
    const hit = ray.intersectObject(waterMesh, false)[0];
    if (!hit) return;
    ripple(hit.point.x, hit.point.z);
    fish.attractor.pos.set(clampVal(hit.point.x, -0.5, 0.5), 0.33, clampVal(hit.point.z, -0.18, 0.18));
    fish.attractor.strength = 1.0;
  });
  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    if (e.key === ' ' && e.target === document.body) { e.preventDefault(); setPaused(!paused); }
    else if (e.key === 'f' || e.key === 'F') feed();
  });

  addEventListener('resize', () => {
    dirty = true;
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    fitBuffer();
    lastCheck = -Infinity;
    frameHome();
  });

  // ---------------------------------------------------------------- loop
  let last = performance.now(), first = true, frames = 0;
  const drift = new THREE.Vector3();
  function frame(now) {
    const raw = Math.min((now - last) / 1000, 0.5), dt = Math.min(raw, 0.05);
    last = now;
    if (document.hidden) return;
    if (!paused) {
      STATE.elapsed += dt;
      uTime.value = STATE.elapsed;
      updateParticles(STATE.elapsed);
      food.update(dt, fish);
      fish.updateBoids(dt);
    }
    if (lt < 1) dirty = true;
    stepLight(raw);   // the light change takes 1.4 s of real time, however slow the frames
    // Manual inspection stays where the user left it until they choose another view.
    if (view !== 'free' && !steering) {
      if (view === 'shoal') {
        // Track the nearest visible tetra to the front of the tank at selection.
        if (!subject || !fish.boids.includes(subject)) {
          subject = fish.boids.reduce((best, b) => b.pos.z > best.pos.z ? b : best);
        }
        aim.copy(subject.pos);
        track(now);
      } else if (view === 'arch') {
        subject = null;
        aim.set(.211,.194,.119);
        eye.set(.133,.207,.119+Math.max(.54,.42/camera.aspect));
      } else {
        subject = null;
        const sway = paused || reduced || QS.has('clean') ? 0 : camera.aspect < .9
          ? Math.sin(STATE.elapsed * .05) * TANK.W * .26 : Math.sin(STATE.elapsed * .04) * .03;
        drift.set(sway,0,0);
        aim.copy(home.target).addScaledVector(drift,.92);
        eye.copy(home.pos).add(drift);
      }
      // Do not let the fish integration time cap slow a camera transition.
      if (camera.position.distanceToSquared(eye) > 1e-9 || controls.target.distanceToSquared(aim) > 1e-9) dirty = true;
      const k = reduced || first ? 1 : 1 - Math.exp(-Math.min(raw,.24) * (view === 'shoal' ? 8 : 4));
      camera.position.lerp(eye,k);
      controls.target.lerp(aim,k);
    }
    controls.update();
    // OrbitControls damping emits change events. Keep lighting, camera
    // changes and explicit QA stepping live even when swimming is paused.
    if (paused && !dirty && frames >= 3) return;
    dirty = false;
    if (STATE.elapsed - lastShadow >= .125 || (paused && STATE.elapsed !== lastShadow)) {
      keyLight.shadow.needsUpdate = true;
      lastShadow = STATE.elapsed;
    }
    renderer.render(scene, camera);
    frames++;
    if (first) {
      first = false;
      root.classList.add('live');
      AQ.ready = true;
      setTimeout(() => $('hint').classList.add('gone'), 6500);
    }
    if (frames === 3) {
      const info = renderer.info.render;
      AQ.budget = { calls: info.drawCalls ?? info.calls, triangles: info.triangles, pixelRatio: PR, shadowMap: sm };
    }
  }
  renderer.setAnimationLoop(frame);
  if (startPaused) setPaused(true);

  AQ.info = () => ({ ready: AQ.ready, err: AQ.err, backend, view, light: STATE.light || 'day', paused, fish: fish.boids.length, food: food.count(), budget: AQ.budget, frames });
  AQ.setLight = (n) => { snap(); setLight(n); lt = 0.999; };
  AQ.feed = feed;
  // the triangles each part hands the GPU (instances counted), for the frame-budget notes
  AQ.inst = () => { const out = []; scene.traverseVisible((o) => { if (o.isInstancedMesh) { const g = o.geometry; out.push([o.material.name || o.material.type, Math.round((g.index ? g.index.count : g.attributes.position.count) / 3), o.count]); } }); return out; };
  AQ.probe = () => { const rows = {}; scene.traverseVisible((o) => { if (!o.isMesh || !o.geometry) return; const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); const k = (o.isInstancedMesh ? 'inst:' : '') + g.type + ':' + (o.material.type || ''); rows[k] = rows[k] || [0, 0]; rows[k][0] += Math.round(n); rows[k][1]++; }); return Object.entries(rows).sort((a, b) => b[1][0] - a[1][0]).slice(0, 18); };
  AQ.pause = setPaused;
  AQ.advance = (sec) => { dirty = true; lastCheck = -Infinity; for (let i = 0; i < Math.round(sec * 30); i++) { STATE.elapsed += 1 / 30; uTime.value = STATE.elapsed; food.update(1 / 30, fish); fish.updateBoids(1 / 30); updateParticles(STATE.elapsed); } };
}

// Food flakes: small warm flakes that float a moment, sink with a little drift, and are eaten when a fish reaches them.
function buildFood(scene, THREE, TANK, getSubstrateHeight) {
  const N = 28;
  const geo = new THREE.BoxGeometry(0.0042, 0.0008, 0.0034);
  const mat = new THREE.MeshStandardNodeMaterial({ color: 0xc8743c, roughness: 0.7 });
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  const flakes = [];
  const m = new THREE.Object3D(), c = new THREE.Vector3(), tint = new THREE.Color();
  function drop(x, z) {
    flakes.length = 0;
    for (let i = 0; i < N; i++) {
      flakes.push({ x: x + (Math.random() - 0.5) * 0.07, y: TANK.WATER_Y - 0.002, z: z + (Math.random() - 0.5) * 0.05, vy: 0, wait: Math.random() * 1.2, spin: Math.random() * 6, rest: 0, alive: true, ph: Math.random() * 6 });
      mesh.setColorAt(i, tint.setHSL(0.05 + Math.random() * 0.05, 0.62, 0.38 + Math.random() * 0.16));
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  function update(dt, fish) {
    let n = 0, live = 0;
    c.set(0, 0, 0);
    for (const f of flakes) {
      if (!f.alive) continue;
      if (f.wait > 0) f.wait -= dt;
      else {
        const floor = getSubstrateHeight(f.x, f.z) + 0.004;
        if (f.y > floor) { f.vy = Math.min(f.vy + dt * 0.02, 0.018); f.y = Math.max(floor, f.y - f.vy * dt); f.x += Math.sin(f.ph + f.y * 40) * dt * 0.006; f.spin += dt * 1.6; }
        else if ((f.rest += dt) > 9) f.alive = false;
      }
      for (const b of fish.boids) if (b.pos.distanceToSquared(c.set(f.x, f.y, f.z)) < 0.00028) { f.alive = false; break; }
      if (!f.alive) continue;
      m.position.set(f.x, f.y, f.z); m.rotation.set(Math.sin(f.spin) * 0.6, f.spin, Math.cos(f.spin * 0.7) * 0.5); m.updateMatrix();
      mesh.setMatrixAt(n, m.matrix);
      n++;
      if (f.y > getSubstrateHeight(f.x, f.z) + 0.02) { live++; c.set(f.x, f.y, f.z); }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    // the school keeps coming while there is food in the water
    if (live > 0) {
      let sx = 0, sy = 0, sz = 0, k = 0;
      for (const f of flakes) if (f.alive && f.wait <= 0 && f.y > getSubstrateHeight(f.x, f.z) + 0.02) { sx += f.x; sy += f.y; sz += f.z; k++; }
      if (k) { fish.attractor.pos.set(sx / k, Math.min(sy / k, 0.40), sz / k); fish.attractor.strength = Math.max(fish.attractor.strength, 0.85); }
    }
  }
  return { drop, update, count: () => flakes.filter((f) => f.alive).length };
}
