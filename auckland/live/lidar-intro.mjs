// assembl lab · Auckland live: the LiDAR look. Before the photo city appears, the same ground (LINZ DEM heights) and the
// same buildings are drawn as fine laser-style points over deep plum, the way the lab's LiDAR flight looks. Then the
// points thin out and the photo city fades up underneath. Points are sampled from the meshes already in the scene, so
// they sit exactly where the photo city will be; nothing extra is downloaded.
import * as T from 'three';

const PLUM = new T.Color('#240B21');

// Real LINZ LiDAR: the lab flight's surface-height grids (/landing/*-h.bin, LINZ Auckland Part 1 2024 1 m DSM resampled,
// CC BY 4.0). Rows run north to south, columns west to east; values are delta-coded decimetres (+5 m offset).
const WORLD_E = 1759296, WORLD_N = 5920704; // Auckland Live's world origin in NZTM (x = E - E0, z = N0 - N)
async function gunzip(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
export function decodeGrid(bytes, w, h) {
  const d = new Int16Array(bytes.buffer, bytes.byteOffset, w * h), out = new Float32Array(w * h);
  for (let j = 0; j < h; j++) { let v = 0; for (let i = 0; i < w; i++) { v += d[j * w + i]; out[j * w + i] = v / 10 - 5; } }
  return out;
}
async function lidarPoints(meta, name, step, skipInside) {
  const g = meta.grids[name], hgt = decodeGrid(await gunzip(`/landing/${name}-h.bin`), g.w, g.h);
  const P = [], K = []; let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let j = 0; j < g.h; j += step) for (let i = 0; i < g.w; i += step) {
    const E = g.west + (i + rnd()) * g.cell, N = g.north - (j + rnd()) * g.cell, y = hgt[j * g.w + i];
    if (y < meta.sea + 0.4) { if (rnd() > 0.04) continue; } // sea: a faint scatter only, like real returns off water
    if (skipInside && E > skipInside.west && E < skipInside.east && N > skipInside.south && N < skipInside.north) continue;
    P.push(E - WORLD_E, Math.max(0, y), WORLD_N - N); K.push(Math.min(0.99, Math.max(0, y) / 180) + rnd() * 0.001 + (y > 9 ? 1 : 0));
  }
  return { p: new Float32Array(P), k: new Float32Array(K) };
}

export function createLidarIntro({ scene, camera, ground, buildings, phone = false }) {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(3), 3)); geo.setAttribute('kind', new T.BufferAttribute(new Float32Array(1), 1)); geo.setDrawRange(0, 0);
  // points arrive when the LiDAR grids have downloaded (about 2 MB, shared with the lab home); the veil shows until then
  (async () => {
    const meta = await (await fetch('/landing/meta.json')).json();
    const ct = meta.grids.ct;
    const parts = [await lidarPoints(meta, 'ov', phone ? 2 : 1, ct), await lidarPoints(meta, 'ct', phone ? 2 : 1, null)];
    const n = parts.reduce((s, x) => s + x.k.length, 0), P = new Float32Array(n * 3), K = new Float32Array(n);
    let o = 0; for (const x of parts) { P.set(x.p, o * 3); K.set(x.k, o); o += x.k.length; }
    geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('kind', new T.BufferAttribute(K, 1));
    geo.setDrawRange(0, Infinity); loaded = n;
  })().catch((e) => console.warn('LiDAR points unavailable:', e));
  let loaded = 0;
  const uniforms = { uMix: { value: 0 }, uDpr: { value: Math.min(devicePixelRatio || 1, 2) }, uTime: { value: 0 } };
  const mat = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
    vertexShader: `attribute float kind; uniform float uMix; uniform float uDpr; uniform float uTime; varying float vA; varying vec3 vC;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
        float d = -mv.z; float isB = step(1.0, kind); float r = fract(sin(dot(position.xz, vec2(12.9898, 78.233))) * 43758.5453);
        // points thin out at random as the photo city arrives: each one leaves at its own moment
        float leave = smoothstep(r * 0.8, r * 0.8 + 0.2, uMix);
        float h = clamp(fract(kind) * 1.4, 0.0, 1.0);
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
    get loaded() { return loaded; },
    get done() { return mix >= 0.999 && !anim; },
    dispose() { scene.remove(points, veil); geo.dispose(); mat.dispose(); veil.geometry.dispose(); veil.material.dispose(); },
  };
}
