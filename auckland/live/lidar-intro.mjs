// assembl lab · Auckland live: the LiDAR look. Before the photo city appears, the same ground (LINZ DEM heights) and the
// same buildings are drawn as fine laser-style points over deep plum, the way the lab's LiDAR flight looks. Then the
// points thin out and the photo city fades up underneath. Points are sampled from the meshes already in the scene, so
// they sit exactly where the photo city will be; nothing extra is downloaded.
import * as T from 'three';

const PLUM = new T.Color('#240B21');

// Random points on the triangles of a mesh (world space). Area-weighted, so dense towers and wide flat ground both read.
function samplePoints(mesh, count, kind) {
  const g = mesh.geometry, pos = g.attributes.position, idx = g.index;
  mesh.updateMatrixWorld();
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  if (!triCount) return { p: new Float32Array(0), k: new Float32Array(0) };
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), ab = new T.Vector3(), ac = new T.Vector3();
  const areas = new Float32Array(triCount); let total = 0;
  const vi = (t, j) => (idx ? idx.getX(t * 3 + j) : t * 3 + j);
  for (let t = 0; t < triCount; t++) {
    a.fromBufferAttribute(pos, vi(t, 0)); b.fromBufferAttribute(pos, vi(t, 1)); c.fromBufferAttribute(pos, vi(t, 2));
    total += ab.subVectors(b, a).cross(ac.subVectors(c, a)).length() * 0.5; areas[t] = total;
  }
  const p = new Float32Array(count * 3), k = new Float32Array(count);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < count; i++) {
    const r = rnd() * total; let lo = 0, hi = triCount - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (areas[m] < r) lo = m + 1; else hi = m; }
    a.fromBufferAttribute(pos, vi(lo, 0)); b.fromBufferAttribute(pos, vi(lo, 1)); c.fromBufferAttribute(pos, vi(lo, 2));
    let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const x = a.x + (b.x - a.x) * u + (c.x - a.x) * v, y = a.y + (b.y - a.y) * u + (c.y - a.y) * v, z = a.z + (b.z - a.z) * u + (c.z - a.z) * v;
    ab.set(x, y, z).applyMatrix4(mesh.matrixWorld);
    p[i * 3] = ab.x; p[i * 3 + 1] = ab.y; p[i * 3 + 2] = ab.z; k[i] = kind + rnd() * 0.5;
  }
  return { p, k };
}

export function createLidarIntro({ scene, camera, ground, buildings, phone = false }) {
  const parts = [samplePoints(ground, phone ? 90000 : 180000, 0), samplePoints(buildings, phone ? 110000 : 240000, 1)];
  const n = parts.reduce((s, x) => s + x.k.length, 0), P = new Float32Array(n * 3), K = new Float32Array(n);
  let o = 0; for (const x of parts) { P.set(x.p, o * 3); K.set(x.k, o); o += x.k.length; }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('kind', new T.BufferAttribute(K, 1));
  const uniforms = { uMix: { value: 0 }, uDpr: { value: Math.min(devicePixelRatio || 1, 2) }, uTime: { value: 0 } };
  const mat = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
    vertexShader: `attribute float kind; uniform float uMix; uniform float uDpr; uniform float uTime; varying float vA; varying vec3 vC;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
        float d = -mv.z; float isB = step(1.0, kind); float r = fract(kind);
        // points thin out at random as the photo city arrives: each one leaves at its own moment
        float leave = smoothstep(r * 0.8, r * 0.8 + 0.2, uMix);
        float h = clamp(position.y / 160.0, 0.0, 1.0);
        vC = mix(vec3(0.57,0.42,0.44), mix(vec3(0.96,0.94,0.95), vec3(1.0,0.86,0.9), h), isB); // dusty rose ground, chalk towers
        vA = (1.0 - leave) * mix(0.75, 0.95, isB) * clamp(2400.0 / d, 0.35, 1.0);
        gl_PointSize = clamp(1.7 * uDpr * (900.0 / d), 1.0 * uDpr, 2.6 * uDpr);
      }`,
    fragmentShader: `varying float vA; varying vec3 vC; void main(){ vec2 q = gl_PointCoord - .5; if (dot(q,q) > .25) discard; gl_FragColor = vec4(vC * vA, vA); }`,
  });
  const points = new T.Points(geo, mat); points.frustumCulled = false; points.renderOrder = 20; points.name = 'lidar_look_points_from_LINZ_DEM_and_buildings';
  // a plum veil between the photo city and the points; it lifts as uMix goes 0 → 1
  const veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { uA: { value: 1 }, uC: { value: PLUM } }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform float uA; uniform vec3 uC; void main(){ gl_FragColor = vec4(uC, uA); }',
  }));
  veil.frustumCulled = false; veil.renderOrder = 19; veil.name = 'lidar_look_veil';
  scene.add(veil, points);

  let mix = 0, anim = null;
  function set(m) {
    mix = Math.min(1, Math.max(0, m)); uniforms.uMix.value = mix;
    veil.material.uniforms.uA.value = 1 - smooth(Math.min(1, mix * 1.25));
    points.visible = mix < 0.999; veil.visible = veil.material.uniforms.uA.value > 0.001;
  }
  const smooth = (t) => t * t * (3 - 2 * t);
  set(0);
  return {
    set, get mix() { return mix; },
    // cross-fade over `ms`, starting after `delay`
    play({ delay = 900, ms = 2600 } = {}) { anim = { t0: performance.now() + delay, ms }; },
    tick(now) { uniforms.uTime.value = now / 1000; if (anim) { const k = (now - anim.t0) / anim.ms; if (k >= 0) set(k); if (k >= 1) anim = null; } },
    get done() { return mix >= 0.999 && !anim; },
    dispose() { scene.remove(points, veil); geo.dispose(); mat.dispose(); veil.geometry.dispose(); veil.material.dispose(); },
  };
}
