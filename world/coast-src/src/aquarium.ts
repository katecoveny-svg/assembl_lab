import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FLOOR } from './terrain';
import { rng } from './flora';
// The aquarium wall: an 11 m reef tank set into the back wall. Fish are CC0 models from Nachat's aquarium
// (cda-social.github.io/aquarium); they school by boids and swim by a wave run down the body in the vertex shader.
const F = FLOOR;
export const TANK = { x0: -12, x1: -1, y0: F + 0.35, y1: F + 2.95, z0: -48.15, z1: -46.95 };
export function buildTankShell(uniforms: Record<string, THREE.IUniform>) {
  const g = new THREE.Group(); const T = TANK;
  // the water volume: lit from above, bluer with depth and distance (back panel)
  const back = new THREE.Mesh(new THREE.PlaneGeometry(T.x1 - T.x0, T.y1 - T.y0), new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uTime; varying vec2 vUv;
    void main(){ vec3 top = vec3(0.18,0.62,0.70), bot = vec3(0.02,0.16,0.24);
      vec3 c = mix(bot, top, pow(vUv.y, 1.6));
      float rays = 0.0; for (int i=0;i<5;i++){ float fi=float(i); rays += smoothstep(0.035,0.0,abs(fract(vUv.x*1.6 + vUv.y*0.18*(fi-2.) + fi*0.37 + sin(uTime*0.2+fi)*0.03)-0.5)) * vUv.y; }
      c += vec3(0.25,0.45,0.45)*rays*0.35;
      gl_FragColor = vec4(c*1.1,1.);
      #include <colorspace_fragment>
    }`,
  }));
  back.position.set((T.x0 + T.x1) / 2, (T.y0 + T.y1) / 2, T.z0 + 0.01); g.add(back);
  // sand + stones + kelp ribbons
  const sand = new THREE.Mesh(new THREE.BoxGeometry(T.x1 - T.x0, 0.18, T.z1 - T.z0), new THREE.MeshStandardMaterial({ color: 0xd9c7a3, roughness: 1, emissive: 0x2a3a3a }));
  sand.position.set((T.x0 + T.x1) / 2, T.y0 + 0.09, (T.z0 + T.z1) / 2); g.add(sand);
  const r = rng(5);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x5f6a66, roughness: 0.9, emissive: 0x0d2226 });
  for (let i = 0; i < 16; i++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1 + r() * 0.22, 1), stoneMat); s.scale.y = 0.6; s.position.set(T.x0 + 0.3 + r() * (T.x1 - T.x0 - 0.6), T.y0 + 0.2, T.z0 + 0.2 + r() * 0.5); g.add(s); }
  const kelpMat = new THREE.MeshStandardMaterial({ color: 0x5f7a2a, roughness: 0.7, side: THREE.DoubleSide, emissive: 0x10240c });
  kelpMat.onBeforeCompile = (s) => { s.uniforms.uTime = uniforms.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\n float hh = position.y + 1.2; transformed.x += sin(uTime*0.9 + hh*2.2 + instanceMatrix[3].x*3.) * 0.08 * hh*hh; transformed.z += cos(uTime*0.7 + hh*1.7) * 0.03*hh;'); };
  const kg = new THREE.PlaneGeometry(0.09, 2.4, 1, 16);
  const kelp = new THREE.InstancedMesh(kg, kelpMat, 40); const m = new THREE.Matrix4();
  for (let i = 0; i < 40; i++) { const h = 0.5 + r() * 0.5; m.compose(new THREE.Vector3(T.x0 + 0.2 + r() * (T.x1 - T.x0 - 0.4), T.y0 + 0.18 + 1.2 * h, T.z0 + 0.15 + r() * 0.35), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * 3, 0)), new THREE.Vector3(1, h, 1)); kelp.setMatrixAt(i, m); }
  g.add(kelp);
  // front glass: a faint reflection and a bronze frame
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(T.x1 - T.x0, T.y1 - T.y0), new THREE.MeshStandardMaterial({ color: 0x9fd8dc, transparent: true, opacity: 0.08, roughness: 0.02, metalness: 0.9, depthWrite: false }));
  glass.position.set((T.x0 + T.x1) / 2, (T.y0 + T.y1) / 2, T.z1); g.add(glass);
  const fr = new THREE.MeshStandardMaterial({ color: 0x2e2722, metalness: 0.8, roughness: 0.35 });
  const bar = (w: number, h: number, x: number, y: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), fr); b.position.set(x, y, T.z1 + 0.02); g.add(b); };
  bar(T.x1 - T.x0 + 0.2, 0.1, (T.x0 + T.x1) / 2, T.y0 - 0.05); bar(T.x1 - T.x0 + 0.2, 0.1, (T.x0 + T.x1) / 2, T.y1 + 0.05); bar(0.1, T.y1 - T.y0 + 0.2, T.x0 - 0.05, (T.y0 + T.y1) / 2); bar(0.1, T.y1 - T.y0 + 0.2, T.x1 + 0.05, (T.y0 + T.y1) / 2);
  // tank glow onto the room
  const l = new THREE.RectAreaLight ? null : null; void l;
  const p1 = new THREE.PointLight(0x5fc8d0, 3.5, 6, 1.5); p1.position.set(-6.5, F + 1.6, -45.6); g.add(p1);
  return g;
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
