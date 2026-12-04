import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FLOOR } from './terrain';
import { rng } from './flora';
// The aquarium wall: an 11 m reef tank set into the back wall. Fish are CC0 models from Nachat's aquarium
// (cda-social.github.io/aquarium); they school by boids and swim by a wave run down the body in the vertex shader.
const F = FLOOR;
export const TANK = { x0: -12, x1: -1, y0: F + 0.35, y1: F + 2.95, z0: -48.15, z1: -46.95 };
// The aquarium is Nachat's own tank (cda-social.github.io/aquarium, CC0 models, textures and code): his built
// tetra-tank page runs unchanged in a same-origin frame, and each picture it draws is copied onto the wall here.
export function buildTankShell(_uniforms: Record<string, THREE.IUniform>, base: string, wantNow: boolean) {
  const g = new THREE.Group(); const T = TANK;
  const cv = document.createElement('canvas'); cv.width = 1100; cv.height = 340;
  const cx = cv.getContext('2d')!; cx.fillStyle = '#06121c'; cx.fillRect(0, 0, cv.width, cv.height);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  // crop his tank's own frame off: the middle of his picture fills our glass
  tex.repeat.set(0.86, 0.80); tex.offset.set(0.07, 0.12);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(T.x1 - T.x0, T.y1 - T.y0), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.25, 1.25, 1.25) }));
  screen.position.set((T.x0 + T.x1) / 2, (T.y0 + T.y1) / 2, T.z1 - 0.02); g.add(screen);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(T.x1 - T.x0, T.y1 - T.y0), new THREE.MeshStandardMaterial({ color: 0x9fb8c0, transparent: true, opacity: 0.06, roughness: 0.02, metalness: 0.9, depthWrite: false }));
  glass.position.set((T.x0 + T.x1) / 2, (T.y0 + T.y1) / 2, T.z1); g.add(glass);
  const fr = new THREE.MeshStandardMaterial({ color: 0x2e2722, metalness: 0.8, roughness: 0.35 });
  const bar = (w: number, h: number, x: number, y: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), fr); b.position.set(x, y, T.z1 + 0.02); g.add(b); };
  bar(T.x1 - T.x0 + 0.2, 0.1, (T.x0 + T.x1) / 2, T.y0 - 0.05); bar(T.x1 - T.x0 + 0.2, 0.1, (T.x0 + T.x1) / 2, T.y1 + 0.05); bar(0.1, T.y1 - T.y0 + 0.2, T.x0 - 0.05, (T.y0 + T.y1) / 2); bar(0.1, T.y1 - T.y0 + 0.2, T.x1 + 0.05, (T.y0 + T.y1) / 2);
  const p1 = new THREE.PointLight(0x3f7fb0, 2.5, 6, 1.5); p1.position.set(-6.5, F + 1.6, -45.6); g.add(p1);
  let frames = 0; let started = false; let frameEl: HTMLIFrameElement | null = null;
  function start() {
    if (started) return; started = true;
    const fr2 = document.createElement('iframe');
    fr2.src = base + 'vendor/nachat/tetra-tank.html';
    fr2.title = 'aquarium'; fr2.setAttribute('aria-hidden', 'true'); fr2.tabIndex = -1;
    Object.assign(fr2.style, { position: 'fixed', left: '0', top: '0', width: cv.width + 'px', height: cv.height + 'px', border: '0', zIndex: '-1', pointerEvents: 'none' });
    document.body.appendChild(fr2); frameEl = fr2;
    const hook = () => {
      const aq = (fr2.contentWindow as any)?.__aq;
      if (!aq || !aq.composer) { setTimeout(hook, 200); return; }
      const orig = aq.composer.render.bind(aq.composer);
      aq.composer.render = (dt: number) => { orig(dt); cx.drawImage(aq.renderer.domElement, 0, 0, cv.width, cv.height); tex.needsUpdate = true; frames++; };
    };
    hook();
  }
  if (wantNow) start();
  return { group: g, start, frames: () => frames, stop: () => { frameEl?.remove(); frameEl = null; } };
}
type School = { mesh: THREE.InstancedMesh; pos: THREE.Vector3[]; vel: THREE.Vector3[]; size: number; speed: number; axisLen: number };
export async function loadFish(uniforms: Record<string, THREE.IUniform>, lowQ: boolean, base: string) {
  const loader = new GLTFLoader();
  const spec: [string, number, number, number][] = [['cardinal_lo', lowQ ? 40 : 90, 0.16, 0.55], ['discus_blue_lo', lowQ ? 8 : 14, 0.34, 0.32], ['discus_red_lo', lowQ ? 8 : 14, 0.34, 0.32], ['madai_lo', lowQ ? 4 : 7, 0.55, 0.42]];
  const schools: School[] = [];
  const group = new THREE.Group();
  const r = rng(9);
  await Promise.all(spec.map(async ([name, n, size, speed]) => {
    const gltf = await loader.loadAsync(`${base}fish/${name}.glb`);
    let src: THREE.Mesh | null = null; gltf.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh && !src) src = o as THREE.Mesh; });
    if (!src) return;
    const s = src as THREE.Mesh;
    const geo = s.geometry.clone(); s.updateWorldMatrix(true, false); geo.applyMatrix4(s.matrixWorld);
    geo.computeBoundingBox(); const bb = geo.boundingBox!; const ext = bb.getSize(new THREE.Vector3());
    // put the body's long axis on +x, centred, unit length
    const ctr = bb.getCenter(new THREE.Vector3()); geo.translate(-ctr.x, -ctr.y, -ctr.z);
    if (ext.z > ext.x) geo.rotateY(Math.PI / 2);
    geo.computeBoundingBox(); const L = geo.boundingBox!.getSize(new THREE.Vector3()).x; geo.scale(1 / L, 1 / L, 1 / L);
    const mat = (s.material as THREE.MeshStandardMaterial).clone();
    mat.emissive = new THREE.Color(0xffffff); mat.emissiveMap = mat.map; mat.emissiveIntensity = 0.35; mat.roughness = 0.45;
    mat.onBeforeCompile = (sh) => { sh.uniforms.uTime = uniforms.uTime; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph = instanceMatrix[3].x*7.1 + instanceMatrix[3].y*3.3;
      float tailw = smoothstep(0.25, -0.5, position.x);
      transformed.z += sin(uTime*9.0 + ph - position.x*6.0) * 0.07 * (0.15 + tailw);`); };
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    mesh.frustumCulled = false;
    const pos: THREE.Vector3[] = [], vel: THREE.Vector3[] = [];
    const T = TANK;
    for (let i = 0; i < n; i++) {
      pos.push(new THREE.Vector3(T.x0 + 0.6 + r() * (T.x1 - T.x0 - 1.2), T.y0 + 0.5 + r() * (T.y1 - T.y0 - 0.9), T.z0 + 0.3 + r() * 0.6));
      vel.push(new THREE.Vector3(r() < 0.5 ? -1 : 1, (r() - 0.5) * 0.2, 0).multiplyScalar(speed));
    }
    // keep the same species close: cardinals in a tight school, start them together
    if (name.startsWith('cardinal')) { const c0 = pos[0].clone(); pos.forEach((p) => p.lerp(c0, 0.6)); vel.forEach((v) => v.set(speed, 0, 0)); }
    schools.push({ mesh, pos, vel, size, speed, axisLen: ext.x });
    group.add(mesh);
  }));
  const tmp = new THREE.Vector3(), coh = new THREE.Vector3(), ali = new THREE.Vector3(), sep = new THREE.Vector3();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
  function step(dt: number, t: number) {
    dt = Math.min(dt, 0.05);
    const T = TANK;
    for (const S of schools) {
      const n = S.pos.length;
      for (let i = 0; i < n; i++) {
        const p = S.pos[i], v = S.vel[i];
        coh.set(0, 0, 0); ali.set(0, 0, 0); sep.set(0, 0, 0); let c = 0;
        for (let j = 0; j < n; j++) { if (j === i) continue; tmp.subVectors(S.pos[j], p); const d = tmp.length(); if (d < 1.2) { coh.add(S.pos[j]); ali.add(S.vel[j]); c++; if (d < S.size * 1.3) sep.addScaledVector(tmp, -1 / Math.max(d, 0.02)); } }
        if (c) { coh.multiplyScalar(1 / c).sub(p); ali.multiplyScalar(1 / c).sub(v); v.addScaledVector(coh, 0.9 * dt).addScaledVector(ali, 1.2 * dt); }
        v.addScaledVector(sep, 0.5 * dt);
        // wander + walls
        v.x += Math.sin(t * 0.3 + i) * 0.08 * dt; v.y += Math.sin(t * 0.5 + i * 2.1) * 0.12 * dt;
        const mg = 0.45;
        if (p.x < T.x0 + mg) v.x += (T.x0 + mg - p.x) * 3 * dt; if (p.x > T.x1 - mg) v.x -= (p.x - T.x1 + mg) * 3 * dt;
        if (p.y < T.y0 + 0.4) v.y += 2 * dt; if (p.y > T.y1 - 0.25) v.y -= 2 * dt;
        if (p.z < T.z0 + 0.18) v.z += 2 * dt; if (p.z > T.z1 - 0.16) v.z -= 2 * dt;
        v.y *= 0.98; v.z *= 0.96;
        const sp = v.length(); v.multiplyScalar(THREE.MathUtils.lerp(sp, S.speed, 0.05) / Math.max(sp, 1e-4));
        p.addScaledVector(v, dt);
        p.z = THREE.MathUtils.clamp(p.z, T.z0 + 0.1, T.z1 - 0.1);
        tmp.copy(v).normalize(); tmp.y *= 0.5; tmp.normalize();
        q.setFromUnitVectors(X, tmp);
        sc.setScalar(S.size * (0.85 + (i % 5) * 0.06));
        m.compose(p, q, sc); S.mesh.setMatrixAt(i, m);
      }
      S.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  // warm up so the schools have formed by the time anyone sees them
  for (let i = 0; i < 200; i++) step(0.05, i * 0.05);
  return { group, step };
}
