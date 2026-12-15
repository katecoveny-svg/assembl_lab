// Shore rock for the inlet: broken, weathered boulders instead of smooth blobs. Each shape starts from the lab's sculpted
// boulder (nz-planting-studio/studio-src/src/engine/gardenProps.js createSculptedBoulder: a merged icosahedron, so the
// normals are smooth) and is then broken like real coastal rock: several fracture planes slice it into flat faces with
// hard-ish edges, ridged noise cuts joints and cracks along them, finer noise roughens every face, and the underside
// is flattened so it sits on the bed instead of balancing on a point. Shading comes from the inlet's stone material
// (CC0 limestone and mossy rock, wet band, caustics under water), so rock above and below the waterline matches the banks.
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';
import { mergeVertices, toCreasedNormals } from '/pavilion/vendor/BufferGeometryUtils.js';

function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// 3D value noise and its fractal sums
function h3(x, y, z) { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); }
function vn3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let xf = x - xi, yf = y - yi, zf = z - zi;
  xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf); zf = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => h3(xi + dx, yi + dy, zi + dz);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), xf), l(c(0, 1, 0), c(1, 1, 0), xf), yf), l(l(c(0, 0, 1), c(1, 0, 1), xf), l(c(0, 1, 1), c(1, 1, 1), xf), yf), zf) * 2 - 1;
}
const fbm3 = (x, y, z, o) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * vn3(x, y, z); x *= 2.07; y *= 2.07; z *= 2.07; a *= 0.5; } return s; };
const ridged3 = (x, y, z, o) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(vn3(x, y, z))); x *= 2.11; y *= 2.11; z *= 2.11; a *= 0.5; } return s; };

// one rock shape, unit size (about 1 m across before the instance scale), base near y = -0.35
export function makeRockGeometry(seed, detail = 4) {
  const R = rng(seed);
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const pos = g.attributes.position, v = new THREE.Vector3();
  // fracture planes: a few big cleavage faces (one roughly on top, the rest round the sides)
  const planes = [];
  const nPlanes = 8 + Math.floor(R() * 4);
  for (let i = 0; i < nPlanes; i++) {
    const top = i === 0, th = R() * Math.PI * 2, el = top ? 1.25 + R() * 0.25 : (R() - 0.35) * 0.9;
    const n = new THREE.Vector3(Math.cos(th) * Math.cos(el), Math.sin(el), Math.sin(th) * Math.cos(el)).normalize();
    planes.push({ n, d: (top ? 0.42 : 0.5) + R() * 0.24, k: 0.92 + R() * 0.08 });
  }
  const sx = 1.0 + R() * 0.45, sy = 0.55 + R() * 0.3, sz = 0.8 + R() * 0.35, ox = R() * 50, oz = R() * 50;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // lumpy mass first (as the lab boulder), stretched into a flatter, longer stone
    const lump = 1 + 0.16 * fbm3(v.x * 1.3 + ox, v.y * 1.3, v.z * 1.3 + oz, 3);
    v.multiplyScalar(lump); v.set(v.x * sx, v.y * sy, v.z * sz);
    // break it along the fracture planes: points past a plane are pulled back onto it, leaving a flat face
    for (const P of planes) { const s = v.dot(P.n) - P.d; if (s > 0) v.addScaledVector(P.n, -s * P.k); }
    // joints and cracks (ridged noise), then fine surface roughness
    const cr = ridged3(v.x * 2.6 + ox, v.y * 3.2, v.z * 2.6 + oz, 3);
    const fine = fbm3(v.x * 7.5 + oz, v.y * 7.5, v.z * 7.5 + ox, 3);
    const len = v.length() || 1;
    v.multiplyScalar(1 + (0.055 * fine - 0.05 * Math.pow(Math.max(0, cr - 0.62), 1.5) * 4) / len);
    // Near the landing, break the silhouette where two beds intersect.
    // This moves shared vertices before generating crease normals.
    if (detail >= 5) {
      const seam = v.y + .27 * v.x - .14 * v.z + .037 * fine;
      const chip = Math.max(0,1 - Math.abs(seam-.095) / .096);
      v.x *= 1 - .117 * chip;
      v.z *= 1 - .08 * chip;
      v.y += .052 * (cr - .62) + .039 * fine;
    }
    // flat underside, so it beds into the sand and rock below
    if (v.y < -0.32 * sy) v.y = -0.32 * sy + (v.y + 0.32 * sy) * 0.18;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  // smooth across the rounded parts, crisp where a fracture face meets the next (over about 38 degrees)
  g = toCreasedNormals(g, detail>=5 ? .51 : .66);
  g.computeBoundingSphere();
  return g;
}

// instanced shore rock along both banks of the inlet: shoreline stones half in the water, submerged reef stones in the
// shallows. Several shapes, each one draw call.
export function buildShoreRock({ stone, low = false, wl, channelW, bankHeight, zFrom = 30.5, zTo = 67.5 }) {
  const group = new THREE.Group(); group.name = 'inletShoreRock';
  const NSHAPE = low ? 3 : 5, detail = low ? 3 : 4;
  const shapes = Array.from({ length: NSHAPE }, (_, i) => makeRockGeometry(101 + i * 37, detail));
  const lists = shapes.map(() => []);
  const R = rng(313);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3();
  const put = (x, y, z, s, flat = 1, tilt = 0.3) => {
    q.setFromEuler(e.set((R() - 0.5) * tilt, R() * Math.PI * 2, (R() - 0.5) * tilt));
    // A water level isn't a rock footing. Always seat the centre in the bed.
    // The broad base remains embedded even under a tilted, asymmetric rock.
    const bed = bankHeight(x, z);
    const edge = bankHeight(x - Math.sign(x) * s * .42, z);
    if (bed - edge > s * .42) return;
    y = Math.min(y, bed - .11 * s, edge + .05 * s);
    m4.compose(pv.set(x, y, z), q, sv.set(s * (0.85 + R() * 0.4), s * flat * (0.75 + R() * 0.4), s * (0.85 + R() * 0.4)));
    lists[Math.floor(R() * NSHAPE)].push(m4.clone());
  };
  // The landing and lower bay (through z 35.4) have their own hand-placed
  // placements in garden-arrival. Keep a clear path to the jetty.
  const stepZ = low ? 3.4 : 2.1;
  for (let z = Math.max(zFrom, 36.6); z <= zTo; z += stepZ) {
    const W = channelW(z);
    for (const side of [-1, 1]) {
      // shoreline stone breaking the bank-to-water seam, bedded at the waterline
      // Find the actual contour on this bank. channelW measures the channel
      // floor and sits several metres offshore in the middle of the inlet.
      const jitter = R() - 0.5, bz = z + (R() - 0.5) * 1.4;
      const s = 0.23 + R() ** 2 * 0.68;
      let lo = 1.8, hi = W + 10;
      const level = wl + jitter * Math.min(0.85, s * 0.52);
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2;
        if (bankHeight(side * mid, bz) > level) hi = mid;
        else lo = mid;
      }
      const bx = side * (lo + hi) / 2;
      if (R() > .27) put(bx, bankHeight(bx, bz), bz, s, .74, .12);
      // a smaller stone tucked against it now and then, so they read as a scatter, not a row
      if (R() > 0.45) { const ax = bx - side * (0.6 + R() * 0.9), az = bz + (R() - 0.5) * 1.6, as = s * (0.3 + R() * 0.3); put(ax, wl - 0.12 + (R() - 0.5) * 0.2, az, as); }
      // submerged reef stone in the shallows: catches the caustics and shows the depth
      if (R() > 0.35) {
        const rx = bx - side * (0.62 + R() * 1.56), rz = z + (R() - 0.5) * 1.6;
        const rs = 0.22 + R() * 0.52;
        put(rx, Math.min(wl - 0.35, bankHeight(rx, rz) + 0.12 * rs), rz, rs, 0.8, 0.2);
      }
    }
  }
  shapes.forEach((geo, i) => {
    const L = lists[i]; if (!L.length) return;
    const mesh = new THREE.InstancedMesh(geo, stone, L.length);
    L.forEach((mm, k) => mesh.setMatrixAt(k, mm));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = !low; mesh.receiveShadow = true; mesh.frustumCulled = false;
    mesh.name = 'inletShoreRock' + i;
    group.add(mesh);
  });
  return group;
}
