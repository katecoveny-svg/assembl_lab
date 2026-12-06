// Real 3D Sculpted Dahlia, Wildflower & Aotearoa Coastal Meadow (ZERO flat crossed alpha-card cutouts!).
// Every dahlia, cosmos, poppy, delphinium spire and forget-me-not is built from real 3D cupped petal geometry
// with botanical phyllotaxis, lush green foliage anchors, and vertex-colour shading.
// Opaque instanced geometry (no alpha-test discard overhead) = smoother 60fps on desktop and mobile GPUs!
import * as THREE from '../pavilion/vendor/three.webgpu.min.js';

const { Fn, vec3, float, sin, mix, clamp, smoothstep, dot, pow, normalize, positionLocal, positionWorld, cameraPosition, time, attribute, max } = THREE.TSL;

// Balanced editorial garden palette — rich jewel tones & soft pastels anchored in deep emerald-olive foliage
const SPECIES = [
  // Real 3D multi-tier sculpted Dahlias
  { id: 'dahlia-burgundy', kind: 'dahlia', colA: '#7a0c28', colB: '#c9264d', centre: '#2e040e', stem: '#294d20', h: [0.44, 0.70], r: 0.056, blooms: 2, leaves: 4 },
  { id: 'dahlia-blush',    kind: 'dahlia', colA: '#d98f7c', colB: '#f6d8cb', centre: '#9c4e3e', stem: '#2f5424', h: [0.42, 0.68], r: 0.054, blooms: 2, leaves: 4 },
  { id: 'dahlia-berry',    kind: 'dahlia', colA: '#9e1c62', colB: '#e364a2', centre: '#420926', stem: '#2a5022', h: [0.42, 0.66], r: 0.052, blooms: 2, leaves: 4 },
  { id: 'dahlia-apricot',  kind: 'dahlia', colA: '#cf741d', colB: '#f4bc58', centre: '#7a310a', stem: '#315826', h: [0.40, 0.64], r: 0.050, blooms: 2, leaves: 4 },
  // Real 3D cupped Wildflowers
  { id: 'cosmos-blush',    kind: 'cosmos', colA: '#df78a8', colB: '#f9c8de', centre: '#eab82c', stem: '#335f27', h: [0.46, 0.78], r: 0.040, blooms: 3, leaves: 3 },
  { id: 'cosmos-white',    kind: 'cosmos', colA: '#ded9cc', colB: '#faf8f2', centre: '#e8b428', stem: '#366329', h: [0.40, 0.68], r: 0.036, blooms: 3, leaves: 3 },
  { id: 'poppy-scarlet',   kind: 'poppy',  colA: '#b81d18', colB: '#eb4930', centre: '#1a1214', stem: '#335c26', h: [0.36, 0.60], r: 0.042, blooms: 2, leaves: 3 },
  { id: 'delphinium',      kind: 'spire',  colA: '#3d3c9e', colB: '#8584e8', centre: '#d8d8ff', stem: '#2c5222', h: [0.56, 0.90], r: 0.032, blooms: 1, leaves: 3 },
  // Aotearoa Coastal Companions & Foliage Anchors
  { id: 'hebe-lavender',   kind: 'spire',  colA: '#7052a6', colB: '#b99fe6', centre: '#ede4fa', stem: '#2b5023', h: [0.34, 0.54], r: 0.026, blooms: 2, leaves: 4 },
  { id: 'rengarenga',      kind: 'spray',  colA: '#e2ded2', colB: '#fcfaf4', centre: '#e2bd4a', stem: '#335f26', h: [0.34, 0.52], r: 0.022, blooms: 4, leaves: 5 },
  { id: 'forgetmenot',     kind: 'spray',  colA: '#4379cc', colB: '#88b6f5', centre: '#f2d862', stem: '#366229', h: [0.18, 0.30], r: 0.018, blooms: 4, leaves: 3 },
  { id: 'foliage-sedge',   kind: 'sedge',  colA: '#2a4f20', colB: '#6a8f3e', centre: '#9c6832', stem: '#355c25', h: [0.28, 0.48], r: 0.040, blooms: 0, leaves: 7 }
];

function build3DFlowerGeometry(sp, rand) {
  const pos = [], col = [], idx = [];
  const stemC = new THREE.Color(sp.stem);
  const leafDark = stemC.clone().multiplyScalar(0.84);
  const leafTip = stemC.clone().lerp(new THREE.Color('#6f9640'), 0.46);
  const cA = new THREE.Color(sp.colA), cB = new THREE.Color(sp.colB), cC = new THREE.Color(sp.centre);

  // kind: 0 = foliage/stem, 1 = petal/bloom
  const addV = (x, y, z, c, k) => { pos.push(x, y, z); col.push(c.r, c.g, c.b, k); return pos.length / 3 - 1; };

  // Helper: add a curved 3D cupped petal oriented in local flower space (origin, forward dir, up dir, length, width, cup)
  const addPetal = (cx, cy, cz, fwd, side, up, len, wid, cup, baseCol, tipCol, droop = 0.0) => {
    const p0x = cx, p0y = cy, p0z = cz;
    const mid = 0.52;
    const mLift = cup * len, tLift = (cup * 0.45 - droop) * len;
    const mx = cx + fwd.x * len * mid + up.x * mLift;
    const my = cy + fwd.y * len * mid + up.y * mLift;
    const mz = cz + fwd.z * len * mid + up.z * mLift;
    const tx = cx + fwd.x * len + up.x * tLift;
    const ty = cy + fwd.y * len + up.y * tLift;
    const tz = cz + fwd.z * len + up.z * tLift;
    const hw = wid * 0.5, cupEdge = cup * len * 0.45;
    const i0 = addV(p0x, p0y, p0z, baseCol, 1);
    const i1 = addV(mx - side.x * hw + up.x * cupEdge, my - side.y * hw + up.y * cupEdge, mz - side.z * hw + up.z * cupEdge, tipCol, 1);
    const i2 = addV(mx + side.x * hw + up.x * cupEdge, my + side.y * hw + up.y * cupEdge, mz + side.z * hw + up.z * cupEdge, tipCol, 1);
    const i3 = addV(tx, ty, tz, tipCol, 1);
    idx.push(i0, i1, i3, i0, i3, i2);
  };

  // Helper: add a slender curved stem from (0,0,0) to (ex, ey, ez)
  const addStem = (ex, ey, ez, r0) => {
    const segs = 3, base = pos.length / 3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs, bx = ex * t + Math.sin(t * Math.PI) * ex * 0.14, by = ey * t, bz = ez * t + Math.sin(t * Math.PI) * ez * 0.14;
      const r = r0 * (1 - t * 0.45);
      for (let k = 0; k < 3; k++) {
        const a = k * 2.094;
        addV(bx + Math.cos(a) * r, by, bz + Math.sin(a) * r, stemC, 0);
      }
    }
    for (let s = 0; s < segs; s++) for (let k = 0; k < 3; k++) {
      const a = base + s * 3 + k, b = base + s * 3 + (k + 1) % 3;
      idx.push(a, b, a + 3, b, b + 3, a + 3);
    }
  };

  // Lush basal arching green leaves (visual botanical anchor beneath every bloom)
  const leafCount = sp.leaves || 4;
  for (let l = 0; l < leafCount; l++) {
    const yaw = (l / leafCount) * Math.PI * 2 + (rand() - 0.5) * 0.55;
    const isSedge = sp.kind === 'sedge';
    const L = isSedge ? (0.85 + rand() * 0.35) : (0.42 + rand() * 0.24);
    const W = isSedge ? 0.032 : (sp.kind === 'dahlia' ? 0.068 : 0.048);
    const base = pos.length / 3;
    const cTipUse = isSedge && rand() < 0.35 ? cC : leafTip;
    for (let s = 0; s <= 3; s++) {
      const t = s / 3;
      const out = Math.sin(t * 1.42) * L * (isSedge ? 0.92 : 0.78);
      const up = t * L * (isSedge ? 0.72 : 0.62) - t * t * L * (isSedge ? 0.38 : 0.26);
      const cx = Math.cos(yaw) * out, cz = Math.sin(yaw) * out;
      const w = W * Math.sin(Math.PI * (0.12 + t * 0.86));
      const px = -Math.sin(yaw) * w, pz = Math.cos(yaw) * w;
      const lc = s === 0 ? leafDark : s === 1 ? stemC : cTipUse;
      addV(cx + px, up, cz + pz, lc, 0);
      addV(cx - px, up, cz - pz, lc, 0);
    }
    for (let s = 0; s < 3; s++) { const a = base + s * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }

  // Helper: build an oriented 3D blossom frame facing mostly upward + slight organic tilt
  const makeBloomFrame = (tiltX, tiltZ) => {
    const up = new THREE.Vector3(tiltX, 1, tiltZ).normalize();
    const ref = Math.abs(up.x) < 0.8 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    const tU = new THREE.Vector3().crossVectors(up, ref).normalize();
    const tV = new THREE.Vector3().crossVectors(up, tU).normalize();
    return { up, tU, tV };
  };

  // Scale radius relative to unit height so instance scaling keeps blooms at exact real botanical size!
  const unitR = sp.r / Math.max(0.30, (sp.h[0] + sp.h[1]) * 0.5);

  if (sp.kind === 'dahlia') {
    for (let bI = 0; bI < sp.blooms; bI++) {
      const bx = bI === 0 ? 0.04 : (rand() - 0.5) * 0.24;
      const bz = bI === 0 ? 0.02 : (rand() - 0.5) * 0.24;
      const by = 0.94 - bI * 0.14;
      const br = unitR * (1 - bI * 0.14);
      addStem(bx, by - br * 0.15, bz, 0.011);
      const { up, tU, tV } = makeBloomFrame((rand() - 0.5) * 0.55 + bx * 1.1, (rand() - 0.5) * 0.55 + bz * 1.1);
      // 3 concentric sculpted 3D petal tiers (outer recurved, mid cupped, inner tight heart)
      const tiers = [
        { n: 10, len: br * 1.05, wid: br * 0.48, elev: 0.14, cup: 0.10, droop: 0.18, c0: cA, c1: cB, dy: 0.0 },
        { n: 8,  len: br * 0.78, wid: br * 0.42, elev: 0.48, cup: 0.22, droop: 0.02, c0: cA.clone().lerp(cC, 0.28), c1: cA.clone().lerp(cB, 0.72), dy: br * 0.14 },
        { n: 6,  len: br * 0.48, wid: br * 0.34, elev: 0.88, cup: 0.32, droop: -0.10, c0: cC, c1: cA.clone().lerp(cB, 0.35), dy: br * 0.24 }
      ];
      for (let ti = 0; ti < tiers.length; ti++) {
        const T = tiers[ti];
        for (let p = 0; p < T.n; p++) {
          const a = (p / T.n) * Math.PI * 2 + ti * 0.34;
          const rad = tU.clone().multiplyScalar(Math.cos(a)).addScaledVector(tV, Math.sin(a));
          const fwd = rad.clone().addScaledVector(up, T.elev).normalize();
          const side = new THREE.Vector3().crossVectors(up, rad).normalize();
          const pUp = new THREE.Vector3().crossVectors(side, fwd).normalize();
          addPetal(bx + up.x * T.dy, by + up.y * T.dy, bz + up.z * T.dy, fwd, side, pUp, T.len, T.wid, T.cup, T.c0, T.c1, T.droop);
        }
      }
      // Velvety dark centre heart bud (small 4-sided pyramid cap)
      const hTop = addV(bx + up.x * br * 0.36, by + up.y * br * 0.36, bz + up.z * br * 0.36, cC, 1);
      const hr = br * 0.18, hBase = [];
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        const rV = tU.clone().multiplyScalar(Math.cos(a) * hr).addScaledVector(tV, Math.sin(a) * hr);
        hBase.push(addV(bx + up.x * br * 0.24 + rV.x, by + up.y * br * 0.24 + rV.y, bz + up.z * br * 0.24 + rV.z, cC, 1));
      }
      for (let k = 0; k < 5; k++) idx.push(hTop, hBase[k], hBase[(k + 1) % 5]);
    }
  } else if (sp.kind === 'cosmos' || sp.kind === 'poppy') {
    const isPoppy = sp.kind === 'poppy';
    for (let bI = 0; bI < sp.blooms; bI++) {
      const bx = (rand() - 0.5) * 0.28, bz = (rand() - 0.5) * 0.28, by = 0.94 - bI * 0.12;
      const br = unitR * (0.9 + rand() * 0.22);
      addStem(bx, by - br * 0.1, bz, 0.008);
      const { up, tU, tV } = makeBloomFrame((rand() - 0.5) * 0.65, (rand() - 0.5) * 0.65);
      const nP = isPoppy ? 5 : 8;
      for (let p = 0; p < nP; p++) {
        const a = (p / nP) * Math.PI * 2 + (isPoppy ? 0.2 : 0);
        const rad = tU.clone().multiplyScalar(Math.cos(a)).addScaledVector(tV, Math.sin(a));
        const fwd = rad.clone().addScaledVector(up, isPoppy ? 0.65 : 0.22).normalize();
        const side = new THREE.Vector3().crossVectors(up, rad).normalize();
        const pUp = new THREE.Vector3().crossVectors(side, fwd).normalize();
        addPetal(bx, by, bz, fwd, side, pUp, br, br * (isPoppy ? 0.85 : 0.44), isPoppy ? 0.28 : 0.10, cA, cB, isPoppy ? -0.05 : 0.06);
      }
      // Raised pollen cushion
      const cr = br * (isPoppy ? 0.26 : 0.24);
      const cTop = addV(bx + up.x * cr * 0.65, by + up.y * cr * 0.65, bz + up.z * cr * 0.65, cC, 1);
      const cRing = [];
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        const rV = tU.clone().multiplyScalar(Math.cos(a) * cr).addScaledVector(tV, Math.sin(a) * cr);
        cRing.push(addV(bx + up.x * cr * 0.15 + rV.x, by + up.y * cr * 0.15 + rV.y, bz + up.z * cr * 0.15 + rV.z, cC, 1));
      }
      for (let k = 0; k < 5; k++) idx.push(cTop, cRing[k], cRing[(k + 1) % 5]);
    }
  } else if (sp.kind === 'spire') {
    for (let sI = 0; sI < sp.blooms; sI++) {
      const ox = sI === 0 ? 0.02 : (rand() - 0.5) * 0.18, oz = sI === 0 ? 0.02 : (rand() - 0.5) * 0.18;
      const topY = 0.98 - sI * 0.14;
      addStem(ox, topY, oz, 0.009);
      // 16 spiralling 3D florets tapering up the spike
      for (let f = 0; f < 16; f++) {
        const ft = f / 15, fy = topY * (0.48 + ft * 0.50);
        const a = f * 2.39996;
        const fLen = unitR * (1.15 - ft * 0.55), fWid = fLen * 0.72;
        const rad = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
        const fwd = rad.clone().add(new THREE.Vector3(0, 0.35 + ft * 0.45, 0)).normalize();
        const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
        const pUp = new THREE.Vector3().crossVectors(side, fwd).normalize();
        const fc = cA.clone().lerp(cB, ft * 0.75 + 0.15);
        addPetal(ox * (fy / topY), fy, oz * (fy / topY), fwd, side, pUp, fLen, fWid, 0.20, cA, fc, 0.04);
      }
    }
  } else if (sp.kind === 'spray') {
    for (let bI = 0; bI < sp.blooms; bI++) {
      const bx = (rand() - 0.5) * 0.34, bz = (rand() - 0.5) * 0.34, by = 0.76 + rand() * 0.22;
      const br = unitR * (0.85 + rand() * 0.3);
      addStem(bx, by, bz, 0.006);
      const { up, tU, tV } = makeBloomFrame((rand() - 0.5) * 0.5, (rand() - 0.5) * 0.5);
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        const rad = tU.clone().multiplyScalar(Math.cos(a)).addScaledVector(tV, Math.sin(a));
        const fwd = rad.clone().addScaledVector(up, 0.25).normalize();
        const side = new THREE.Vector3().crossVectors(up, rad).normalize();
        const pUp = new THREE.Vector3().crossVectors(side, fwd).normalize();
        addPetal(bx, by, bz, fwd, side, pUp, br, br * 0.55, 0.10, cC, cB, 0.02);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aPart', new THREE.Float32BufferAttribute(col, 4));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // Soften normals slightly upward so blooms shade like velvety sunlit petals rather than sharp facets
  const n = geo.attributes.normal;
  for (let i = 0; i < n.count; i++) {
    const nx = n.getX(i) * 0.68, ny = n.getY(i) * 0.55 + 0.45, nz = n.getZ(i) * 0.68;
    const il = 1 / Math.hypot(nx, ny, nz);
    n.setXYZ(i, nx * il, ny * il, nz * il);
  }
  return geo;
}

function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function vnoise(x, z) { const s = Math.sin(x * 0.61 + Math.sin(z * 0.37) * 1.7) + Math.sin(z * 0.53 + Math.cos(x * 0.29) * 2.1) + Math.sin((x + z) * 0.23) * 0.8; return s / 3.6; }

export function buildMeadow({ region, groundFn, keep, count = 16000, sunDir, seed = 7 }) {
  const rand = mulberry(seed), group = new THREE.Group();
  const buckets = SPECIES.map(() => []);
  const sunU = sunDir ? vec3(sunDir.x, sunDir.y, sunDir.z) : vec3(0.6, 0.35, 0.4);
  const pathCenter = (z) => 0.35 + Math.sin(z * 0.16) * 0.72;

  // Painterly Chelsea/Waiheke planting drift map: generous lush green foliage cushion + natural drifts of
  // burgundy, blush, berry & apricot 3D dahlias, delicate pink/white cosmos, indigo delphiniums & coastal natives
  const drift = (x, z) => {
    const along = z * 0.19 + vnoise(x * 0.34, z * 0.34) * 1.8, side = Math.abs(x - pathCenter(z));
    if (side < 2.9) {
      const r = (vnoise(x * 0.92 + 9, z * 0.92) + 1) / 2;
      if (r < 0.22) return 11; // lush green/bronze foliage cushion framing the path
      if (r < 0.36) return 10; // sky-blue Chatham forget-me-nots
      if (r < 0.49) return 4;  // delicate blush cosmos
      if (r < 0.61) return 1;  // soft café-au-lait peach dahlia
      if (r < 0.73) return 0;  // velvet burgundy dahlia
      if (r < 0.84) return 2;  // berry-rose dahlia
      if (r < 0.92) return 9;  // creamy rengarenga star sprays
      return 5;                // crisp white cosmos
    }
    const band = Math.floor(along + side * 0.24 + 60) % 12;
    return [0, 11, 7, 1, 4, 2, 11, 8, 3, 6, 9, 5][band];
  };

  let placed = 0, tries = 0;
  while (placed < count && tries < count * 5) {
    tries++;
    const x = region.x0 + rand() * (region.x1 - region.x0), z = region.z0 + rand() * (region.z1 - region.z0);
    if (!keep(x, z)) continue;
    if (z > 8.4) {
      const edge = Math.abs(x - pathCenter(z)) - 1.15;
      if (edge < 0.85 && rand() > Math.max(0.08, edge / 0.85)) continue;
    }
    let si = drift(x + (rand() - 0.5) * 3.0, z + (rand() - 0.5) * 3.0);
    const r2 = rand();
    if (r2 < 0.24) si = 11;      // lush botanical greenery weaves through every drift so blooms breathe naturally!
    else if (r2 < 0.32) si = 10; // low sky-blue forget-me-not understorey
    else if (r2 < 0.39) si = 4;  // airy blush cosmos
    else if (r2 < 0.44) si = 6;  // occasional scarlet poppy flecks
    buckets[si].push(x, z); placed++;
  }

  const meshes = [];
  SPECIES.forEach((sp, si) => {
    const pts = buckets[si], n = pts.length / 2; if (!n) return;
    const geo = build3DFlowerGeometry(sp, mulberry(seed + si * 31));
    const inst = new Float32Array(n * 4);
    const mesh = new THREE.InstancedMesh(geo, null, n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const x = pts[i * 2], z = pts[i * 2 + 1];
      const verge = z > 8.4 ? Math.min(1, Math.max(0.58, (Math.abs(x - pathCenter(z)) - 0.9) / 2.1)) : 1.0;
      const h = (sp.h[0] + rand() * (sp.h[1] - sp.h[0])) * verge;
      e.set((rand() - 0.5) * 0.24, rand() * 6.283, (rand() - 0.5) * 0.24); q.setFromEuler(e);
      sc.set(h * (0.85 + rand() * 0.32), h, h * (0.85 + rand() * 0.32));
      m.compose(p.set(x, groundFn(x, z) - 0.025, z), q, sc); mesh.setMatrixAt(i, m);
      inst[i * 4] = x; inst[i * 4 + 1] = z; inst[i * 4 + 2] = rand(); inst[i * 4 + 3] = rand() * 2 - 1;
    }
    geo.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4));
    const aInst = attribute('aInst', 'vec4'), aPart = attribute('aPart', 'vec4');
    // Opaque PBR material: zero alpha-test discard overhead on mobile GPUs!
    const mat = new THREE.MeshStandardNodeMaterial({ roughness: sp.kind === 'dahlia' ? 0.66 : 0.78, metalness: 0.0, side: THREE.DoubleSide });
    mat.positionNode = Fn(() => {
      const y = positionLocal.y, ph = aInst.z.mul(6.283);
      const gust = sin(time.mul(0.85).sub(aInst.x.mul(0.32)).sub(aInst.y.mul(0.20))).mul(0.5).add(0.5);
      const sway = sin(time.mul(1.85).add(ph)).mul(0.028).add(gust.mul(0.048)).mul(y.mul(y));
      const d = positionWorld.sub(cameraPosition).length();
      const fade = float(1).sub(smoothstep(float(44), float(60), d));
      return vec3(positionLocal.x.add(sway), y.mul(max(fade, float(0.001))), positionLocal.z.add(sway.mul(0.6)));
    })();
    mat.colorNode = Fn(() => {
      const isBloom = aPart.w;
      const jitter = aInst.w.mul(0.08);
      const baseAO = mix(float(0.56), float(1.0), smoothstep(float(0.0), float(0.52), positionLocal.y));
      const tint = vec3(float(1).add(jitter), float(1).add(jitter.mul(0.4)), float(1).sub(jitter));
      return mix(aPart.xyz.mul(baseAO), aPart.xyz.mul(tint), isBloom);
    })();
    // Velvety sunlit petal translucency when backlit by the golden-hour sun
    mat.emissiveNode = Fn(() => {
      const vDir = normalize(cameraPosition.sub(positionWorld));
      const back = pow(clamp(dot(vDir, sunU.negate()), 0.0, 1.0), float(2.6));
      return aPart.xyz.mul(aPart.w).mul(back.mul(0.16).add(0.025));
    })();
    mesh.material = mat;
    mesh.frustumCulled = false; mesh.receiveShadow = true;
    group.add(mesh); meshes.push(mesh);
  });
  return { group, meshes, count: placed };
}
