// Two birds side by side, for /manu/compare/: one WebGL context, two viewports (left and right
// halves of the canvas, or top and bottom when the stage is tall). Each half is its own little
// scene: the manu library's bird on its own twig and sprig, lit like the field guide.
//
// Real scale: both halves share one millimetres-to-pixels ratio and one perch line, so the
// difference in length on screen is the difference in life (every model is the same length in
// model units, LM, so a bird's camera is pulled back by its real length). Same size: each half
// fits its own bird. The birds, twigs and sprigs are the library's (Feather engine by Theo
// Tillberg, MIT; Aotearoa species and flora by assembl); nothing about them changes here.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createBird, type BirdHandle } from '../engine/bird';
import { NZ_SPECIES } from '../engine/nz/species';
import { MEASURED } from '../engine/nz/measured';
import { LM, STAGE } from '../engine/nz/shell';
import { createCanvasSeal } from '../engine/env/seal';
import { createBranch, GRIP_X, loadBranch, perchFrames } from '../engine/env/branch';
import { dressBranch, type FloraKind } from '../engine/nz/flora';

export interface PairFrame { top: number; bottom: number }

/** where the twig's top sits in each half, from the top */
const PERCH = 0.66;

interface Side {
  scene: THREE.Scene;
  spin: THREE.Group;
  holder: THREE.Group;
  camera: THREE.OrthographicCamera;
  key: THREE.DirectionalLight;
  twigs: Map<FloraKind, { group: THREE.Object3D; contact: ReturnType<typeof perchFrames> }>;
  bird: BirdHandle | null;
  id: string;
  /** the bird's box in holder space, sampled once per bird */
  box: THREE.Box3;
}

export async function openPair(canvas: HTMLCanvasElement, opts: { perchUrl: string; framing?: () => PairFrame; onLayout?: (l: PairLayout) => void }) {
  const stage = canvas.parentElement!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 700 ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.11;
  renderer.setScissorTest(true);
  // two renders a frame: count both
  renderer.info.autoReset = false;
  const env = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  const reflections = generator.fromScene(env, 0.04);
  env.dispose();
  generator.dispose();
  const narrow = innerWidth < 650;

  // one perch model, fetched once; each side gets its own copy, dressed with that bird's sprig
  const perchSrc = await loadBranch(opts.perchUrl).catch(() => null);
  function makeTwig(kind: FloraKind) {
    const g = perchSrc ? perchSrc.group.clone(true) : createBranch().group;
    dressBranch(g, kind);
    return { group: g, contact: perchFrames(g) };
  }

  function makeSide(): Side {
    const scene = new THREE.Scene();
    scene.environment = reflections.texture;
    scene.environmentIntensity = 0.78;
    const sky = new THREE.HemisphereLight(0xfff8eb, 0x777467, 0.85);
    const key = new THREE.DirectionalLight(0xfff1d5, 1.65);
    const rim = new THREE.DirectionalLight(0xdbe8ff, 1);
    key.position.set(-2.5, 3.6, 3.2);
    rim.position.set(3, 2, -3);
    key.castShadow = true;
    key.shadow.mapSize.setScalar(narrow ? 512 : 1024);
    Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, bottom: -1.6, top: 1.6, near: 0.2, far: 12 });
    key.shadow.bias = -0.001;
    key.shadow.normalBias = 0.016;
    key.color.setRGB(1, 0.91, 0.75);
    scene.add(sky, key, rim, createCanvasSeal());
    const spin = new THREE.Group();
    const holder = new THREE.Group();
    spin.add(holder);
    scene.add(spin);
    return { scene, spin, holder, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 30), key, twigs: new Map(), bird: null, id: '', box: new THREE.Box3() };
  }
  const sides: [Side, Side] = [makeSide(), makeSide()];

  // the field guide's three-quarter view: bill to screen right, a little from above
  const home = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.06, 1.06, 0, 'YXZ'));
  const spinQ = home.clone();
  const q = new THREE.Quaternion();
  const worldY = new THREE.Vector3(0, 1, 0);
  const worldX = new THREE.Vector3(1, 0, 0);
  let real = true, paused = reduced.matches, visible = true, frame = 0, last = 0, turn = 0, vx = 0, vy = 0, resetTurn = false;
  let width = 1, height = 1;
  const pointers = new Map<number, THREE.Vector2>();

  function setBird(side: Side, id: string, flora: FloraKind) {
    const species = NZ_SPECIES[id];
    if (!species) throw Error('Unknown bird ' + id);
    if (side.bird) {
      side.holder.remove(side.bird.root);
      side.bird.dispose();
      side.bird = null;
    }
    for (const t of side.twigs.values()) t.group.visible = false;
    let twig = side.twigs.get(flora);
    if (!twig) {
      twig = makeTwig(flora);
      side.twigs.set(flora, twig);
      side.holder.add(twig.group);
    }
    twig.group.visible = true;
    const bird = createBird({ species: { ...species, plumage: { density: narrow ? 0.85 : 0.62, fuzzLayers: narrow ? 2 : 4 } } });
    if (narrow) bird.feathers.contour.castShadow = false;
    bird.root.position.x = GRIP_X;
    bird.layer<any>('hop').home = GRIP_X;
    bird.setPerch(twig.contact, [GRIP_X, GRIP_X]);
    bird.mind.quiet = true;
    bird.mind.pinGaze = [18, 6, 0];
    side.holder.add(bird.root);
    bird.update(0);
    // the bird's box, in holder space (the same sampling as the field guide)
    side.spin.quaternion.identity();
    side.spin.updateMatrixWorld(true);
    bird.root.updateMatrixWorld(true);
    const inv = side.holder.matrixWorld.clone().invert();
    const pt = new THREE.Vector3();
    side.box.makeEmpty();
    bird.root.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      const mx = inv.clone().multiply(m.matrixWorld);
      const pos = m.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 19) side.box.expandByPoint(m.getVertexPosition(i, pt).applyMatrix4(mx));
    });
    side.bird = bird;
    side.id = id;
    wake();
  }

  // --- layout: which half is which, and the cameras ------------------------------------------
  const centre = new THREE.Vector3();
  const size = new THREE.Vector3();
  let layout: PairLayout = { vertical: false, rects: [], pxPerMm: [0, 0] };
  function place() {
    const f = opts.framing?.() ?? { top: 0, bottom: 0 };
    const usableH = Math.max(80, height - f.top - f.bottom);
    // side by side unless the stage is much taller than it is wide
    const vertical = width / usableH < 0.62;
    const rects = vertical
      ? [{ x: 0, y: f.top, w: width, h: usableH / 2 }, { x: 0, y: f.top + usableH / 2, w: width, h: usableH / 2 }]
      : [{ x: 0, y: f.top, w: width / 2, h: usableH }, { x: width / 2, y: f.top, w: width / 2, h: usableH }];
    // the longer bird sets the scale; in real scale the other shares its mm-to-px ratio
    // (each bird's millimetres per model unit: its length over its own stage size)
    const lens = sides.map((s) => (MEASURED[s.id]?.length ?? 300) / (STAGE[s.id] ?? 1));
    const longest = Math.max(...lens);
    // how many px per model unit fit each bird in its half, with room round it
    const fit = sides.map((s, i) => {
      s.box.getSize(size);
      const r = rects[i];
      // turn-safe: the widest the bird can be about its own centre, so a turn never pushes the bill out
      const across = Math.hypot(size.x, size.z) * 1.04;
      // above the perch line (68% down the half) the head; below it the tail
      const up = Math.max(0.05, s.box.max.y);
      const down = Math.max(0.01, -s.box.min.y);
      return Math.min((r.w * 0.9) / across, (r.h * PERCH * 0.9) / up, (r.h * (1 - PERCH) * 0.86) / down);
    });
    const pxu: number[] = real ? (() => {
      // the longest bird at its fit, the other at the same mm scale (both fit, the shorter one more so)
      const iL = lens[0] >= lens[1] ? 0 : 1;
      const base = Math.min(fit[iL], fit[1 - iL] * (longest / lens[1 - iL]));
      return lens.map((l) => (base * l) / longest);
    })() : (() => { const m = Math.min(fit[0], fit[1]); return [m, m]; })();
    sides.forEach((s, i) => {
      const r = rects[i];
      s.box.getCenter(centre);
      const k = pxu[i];
      const halfW = r.w / 2 / k;
      const halfH = r.h / 2 / k;
      // one perch line for both halves: the twig's top (y = 0 at the grip) sits PERCH of the way down
      const perchFromCentre = r.h * (PERCH - 0.5);
      const cy = perchFromCentre / k;
      const cx = centre.x;
      s.camera.left = cx - halfW;
      s.camera.right = cx + halfW;
      s.camera.top = cy + halfH;
      s.camera.bottom = cy - halfH;
      s.camera.position.set(0, 0, 6);
      s.camera.lookAt(0, 0, 0);
      s.camera.updateProjectionMatrix();
    });
    layout = { vertical, rects, pxPerMm: pxu.map((k, i) => (k * LM) / lens[i]) };
    opts.onLayout?.(layout);
  }

  function rotate(y: number, x: number) {
    spinQ.premultiply(q.setFromAxisAngle(worldY, y)).premultiply(q.setFromAxisAngle(worldX, x));
  }
  function measure() {
    width = Math.max(1, stage.clientWidth);
    height = Math.max(1, stage.clientHeight);
    renderer.setSize(width, height, false);
    place();
    wake();
  }
  function wake() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function draw(now: number) {
    frame = 0;
    if (!visible || document.hidden || !sides[0].bird || !sides[1].bird) return;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000) || 0.016);
    last = now;
    const blend = reduced.matches ? 1 : 1 - Math.exp(-dt * 8);
    if (resetTurn) {
      spinQ.slerp(home, blend);
      if (spinQ.angleTo(home) < 0.001) resetTurn = false;
    }
    if (!pointers.size) {
      const step = turn * blend;
      turn -= step;
      rotate(step + vx * dt, vy * dt);
      vx *= Math.exp(-dt * 6);
      vy *= Math.exp(-dt * 6);
    }
    renderer.info.reset();
    renderer.setClearColor(0x000000, 0);
    renderer.setScissor(0, 0, width, height);
    renderer.setViewport(0, 0, width, height);
    renderer.clear();
    for (const s of sides) {
      if (!paused && !reduced.matches) s.bird!.update(dt);
      s.spin.quaternion.copy(spinQ);
      // the twig and bird turn about the bird, not the twig's origin
      s.box.getCenter(centre);
      s.holder.position.set(-centre.x, 0, -centre.z);
      s.spin.position.set(centre.x, 0, centre.z);
    }
    sides.forEach((s, i) => {
      const r = layout.rects[i];
      if (!r) return;
      // WebGL counts y from the bottom
      const y = height - r.y - r.h;
      renderer.setScissor(r.x, y, r.w, r.h);
      renderer.setViewport(r.x, y, r.w, r.h);
      renderer.render(s.scene, s.camera);
    });
    if ((!paused && !reduced.matches) || resetTurn || Math.abs(turn) > 1e-5 || Math.abs(vx) + Math.abs(vy) > 0.002) wake();
  }

  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    resetTurn = false;
    turn = vx = vy = 0;
    pointers.set(e.pointerId, new THREE.Vector2(e.clientX, e.clientY));
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.set(e.clientX, e.clientY);
    const k = Math.PI / Math.max(240, Math.min(width, height) * 0.72);
    // turn about the upright only: the two perch lines stay level, so the lengths stay comparable
    rotate(dx * k, 0);
    vx = reduced.matches ? 0 : THREE.MathUtils.clamp(dx * k * 13, -1.8, 1.8);
    vy = 0;
    wake();
  });
  const release = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    wake();
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === 'ArrowLeft') rotate(-0.18, 0);
    else if (k === 'ArrowRight') rotate(0.18, 0);
    else if (k === '0') resetTurn = true;
    else return;
    e.preventDefault();
    wake();
  });
  new ResizeObserver(measure).observe(stage);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) wake();
  }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  reduced.addEventListener('change', wake);

  return {
    /** put a bird on one side (0 left/top, 1 right/bottom) */
    set(i: 0 | 1, id: string, flora: FloraKind) {
      setBird(sides[i], id, flora);
      place();
      wake();
    },
    measure,
    real(on: boolean) {
      real = on;
      place();
      wake();
    },
    turn(n: number) {
      if (reduced.matches) rotate(n, 0);
      else turn += n;
      wake();
    },
    reset() {
      turn = vx = vy = 0;
      resetTurn = true;
      wake();
    },
    pause(on: boolean) {
      paused = on;
      wake();
    },
    get layout() {
      return layout;
    },
    get state() {
      return { birds: sides.map((s) => s.id), real, paused, width, height, pxPerMm: layout.pxPerMm, vertical: layout.vertical, draws: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    },
  };
}

export interface PairLayout {
  vertical: boolean;
  rects: { x: number; y: number; w: number; h: number }[];
  /** CSS px per real millimetre, per side (equal in real scale) */
  pxPerMm: number[];
}
