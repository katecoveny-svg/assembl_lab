// The inlet between the cave and the garden: the cliff the cave opens out of, the hill over it, the banks, the water
// (black mirror inside the cave, dawn-lit outside), dawn mist and the jetty at the garden bank.
// Written for the showcase. The water shading follows the house scene's garden water (hero/scene.js rideWater) and
// the cliff stone the lab cave's limestone; both read the time-of-day rig.
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';
const {
  Fn, uniform, float, vec2, vec3, positionWorld, positionLocal, normalWorld, cameraPosition, mix, max, min, clamp, smoothstep, exp, pow,
  length, normalize, dot, reflect, sin, cos, abs, mx_noise_float, mx_noise_vec3, time, texture, uv
} = THREE.TSL;

export const WL = -0.56;          // water level of the inlet (the house scene's garden water)
export const ZC = 80;             // the cave group's origin: cave space z = 8 (the mouth) lands at world z = 72
export const MOUTH_Z = 72;
// path of the stone stepping pads in the house garden (hero/scene.js), so the jetty lines up with them
export const pathX = (z) => 0.35 + Math.sin(z * 0.16) * 0.72;
// half-width of the open water channel at world z (narrow at the garden, wide where the yacht lies, narrow at the cave)
export const channelW = (z) => {
  const t = Math.min(1, Math.max(0, (z - 27) / 10)), u = Math.min(1, Math.max(0, (z - 58) / 12));
  return 12 + 18 * t * t * (3 - 2 * t) - 14 * u * u * (3 - 2 * u) + 1.6 * Math.sin(z * 0.21);
};

function hash(x, z) { const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return n - Math.floor(n); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z); let xf = x - xi, zf = z - zi; xf = xf * xf * (3 - 2 * xf); zf = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return (a + (b - a) * xf + (c - a) * zf + (a - b - c + d) * xf * zf) * 2 - 1;
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const fbm2 = (x, z, o = 4) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, z); x *= 2.03; z *= 2.03; a *= 0.5; } return s; };

export function buildInlet({ rig, cave, low = false, loadTex }) {
  const group = new THREE.Group(); group.name = 'inlet';
  const ru = rig.u;

  // ---------- stone (cliff, banks, hill): pale limestone with moss on the flats, lit by the rig ----------
  const stone = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0.0 });
  stone.colorNode = Fn(() => {
    const p = positionWorld, n = normalWorld;
    const f01 = (v) => v.mul(0.5).add(0.5);
    const strata = sin(p.y.mul(3.1).add(f01(mx_noise_float(p.mul(0.25))).mul(7.0))).mul(0.5).add(0.5);
    let lime = mix(vec3(0.36, 0.34, 0.31), vec3(0.58, 0.55, 0.49), mix(0.5, strata, 0.5));
    lime = lime.mul(f01(mx_noise_float(p.mul(0.9))).mul(0.45).add(0.72));
    const flat = smoothstep(0.55, 0.85, n.y), mossN = f01(mx_noise_float(p.mul(0.35)));
    const moss = mix(vec3(0.05, 0.11, 0.035), vec3(0.13, 0.2, 0.06), f01(mx_noise_float(p.mul(2.2))));
    const bush = mix(vec3(0.035, 0.075, 0.03), vec3(0.08, 0.13, 0.05), mossN);
    let col = mix(lime, moss, flat.mul(smoothstep(0.3, 0.6, mossN)).mul(0.9));
    col = mix(col, bush, smoothstep(0.62, 0.9, n.y).mul(smoothstep(2.0, 5.0, p.y)));
    const wet = smoothstep(WL + 0.9, WL - 0.1, p.y);
    return mix(col, vec3(0.05, 0.05, 0.045), wet.mul(0.8));
  })();

  // ---------- the cliff face around the cave mouth, in cave space (it joins the tunnel's first ring) ----------
  {
    const NT = low ? 48 : 80, NR = low ? 18 : 30, F0 = cave.frame(0.0);
    const TH0 = -0.35, TH1 = Math.PI + 0.35;
    const pos = [], idx = [];
    const ctr = new THREE.Vector3(0, 2.0, F0.c.z);
    for (let j = 0; j <= NT; j++) {
      const th = TH0 + (TH1 - TH0) * j / NT, inner = cave.surface(0.0, th, F0);
      // outward to a broad cliff outline: wide along the water, high over the roof
      const dx = Math.cos(th), dy = Math.sin(th);
      const ex = dx === 0 ? 1e9 : 46 / Math.abs(dx), ey = dy > 0 ? 24 / dy : dy < 0 ? 3.2 / -dy : 1e9;
      const reach = Math.min(ex, ey);
      const outer = new THREE.Vector3(ctr.x + dx * reach, ctr.y + dy * reach, F0.c.z);
      for (let i = 0; i <= NR; i++) {
        const r = Math.pow(i / NR, 1.35), p = inner.clone().lerp(outer, r);
        // the face leans back as it rises, bulges and fractures; it stays on the tunnel ring at r = 0
        const k = Math.min(1, r * 3);
        p.z += k * (1.6 * fbm2(p.x * 0.18, p.y * 0.22, 4) + 0.7 * fbm2(p.x * 0.7, p.y * 0.8, 3) - Math.max(0, p.y - 4) * 0.22 + 0.8);
        p.x += k * 0.6 * fbm2(p.y * 0.3, p.z * 0.3, 2);
        pos.push(p.x, p.y, p.z);
      }
    }
    for (let j = 0; j < NT; j++) for (let i = 0; i < NR; i++) { const a = j * (NR + 1) + i, b = a + NR + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const cliff = new THREE.Mesh(g, stone); cliff.name = 'cliff'; cliff.receiveShadow = true;
    // the hill over the cave: from the cliff top back over the tunnel (cave space z from +10 down to -140)
    const NX = low ? 40 : 64, NZ = low ? 40 : 70, hp = [], hi = [];
    for (let iz = 0; iz <= NZ; iz++) {
      const z = 12 - 152 * iz / NZ;
      for (let ix = 0; ix <= NX; ix++) {
        const x = -70 + 140 * ix / NX;
        const ridge = 21 + 6 * fbm2(x * 0.03, z * 0.03, 4) + 2.2 * fbm2(x * 0.11, z * 0.11, 3) - Math.max(0, Math.abs(x) - 44) * 0.55;
        const lip = z > 6 ? (z - 6) * 3.0 : 0;   // drops behind the cliff face so it never shows in front of it
        hp.push(x, ridge - lip, z);
      }
    }
    for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) { const a = iz * (NX + 1) + ix, b = a + NX + 1; hi.push(a, a + 1, b, b, a + 1, b + 1); }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hg.setIndex(hi); hg.computeVertexNormals();
    const hill = new THREE.Mesh(hg, stone); hill.name = 'hill';
    cave.group.add(cliff, hill);
  }

  // ---------- the banks either side of the inlet (world space) ----------
  {
    const NX = low ? 70 : 120, NZ = low ? 30 : 48, pos = [], idx = [];
    const X0 = -120, X1 = 120, Z0 = 24, Z1 = 76;
    for (let iz = 0; iz <= NZ; iz++) {
      const z = Z0 + (Z1 - Z0) * iz / NZ, W = channelW(z);
      for (let ix = 0; ix <= NX; ix++) {
        // denser near the channel edge
        const u = ix / NX * 2 - 1, x = Math.sign(u) * (Math.pow(Math.abs(u), 1.6)) * X1;
        const ax = Math.abs(x);
        const bankUp = sstep(W - 2, W + 9, ax);
        let y = -3.2 + bankUp * (8.2 + 5.5 * fbm2(x * 0.05, z * 0.05, 4) + 1.6 * fbm2(x * 0.2, z * 0.2, 3));
        y -= Math.max(0, ax - 78) * 0.35;                                         // falls away to the coast far out
        y -= (1 - sstep(25, 34, z)) * (ax > 13 ? 7 : 0) * (1 - sstep(13, 18, ax) * 0);   // tucks under the garden's headland
        if (z > 70) y += sstep(70, 76, z) * 10;                               // rises into the cliff wall
        pos.push(x, y, z);
      }
    }
    for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) { const a = iz * (NX + 1) + ix, b = a + NX + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const banks = new THREE.Mesh(g, stone); banks.name = 'banks'; banks.receiveShadow = true;
    group.add(banks);
  }

  // ---------- water ----------
  const normTex = loadTex('harbour-water-normals.jpg', 1, 1, false);
  normTex.wrapS = normTex.wrapT = THREE.RepeatWrapping;
  const uCave = uniform(1);   // 1 while the camera is in the cave: the inlet water nearest the mouth darkens with it
  const waterCol = (inside) => Fn(() => {
    const p = positionWorld;
    const nm = texture(normTex, p.xz.mul(0.09).add(vec2(time.mul(0.012), time.mul(0.008)))).rgb.add(texture(normTex, p.xz.mul(0.21).sub(vec2(time.mul(0.009), time.mul(0.015)))).rgb).sub(1.0);
    const N = normalize(vec3(nm.x.mul(inside ? 0.05 : 0.14), 1.0, nm.y.mul(inside ? 0.05 : 0.14)));
    const V = normalize(cameraPosition.sub(p));
    const F = float(0.03).add(float(0.97).mul(pow(float(1.0).sub(max(dot(N, V), 0.0)), 4.2)));
    const R = reflect(V.negate(), N);
    const sky = mix(mix(ru.skyH, ru.skyM, clamp(R.y.mul(2.6), 0.0, 1.0)), ru.skyZ, clamp(R.y.sub(0.4).mul(1.4), 0.0, 0.7));
    const H = normalize(ru.sunDir.add(V));
    const spec = pow(max(dot(N, H), 0.0), 180.0).mul(2.2).mul(ru.day).add(pow(max(dot(N, H), 0.0), 24.0).mul(0.08).mul(ru.day));
    const deep = mix(vec3(0.012, 0.05, 0.06), vec3(0.03, 0.12, 0.12), ru.day);
    const lit = mix(deep, sky, clamp(F.mul(0.85), 0.08, 0.86)).add(ru.sunCol.mul(spec));
    if (inside) return vec3(0.0);   // the cave water itself is a black mirror: what shows is the mirrored cave under it
    const nearMouth = smoothstep(MOUTH_Z - 16, MOUTH_Z - 1, p.z);
    return mix(lit, lit.mul(0.25), nearMouth.mul(uCave).mul(0.7));
  })();
  // inside: drawn before the mirrored cave, without depth, so the mirror shows "under" it
  const caveWaterMat = new THREE.MeshBasicNodeMaterial({ fog: false, depthWrite: false, transparent: false });
  caveWaterMat.colorNode = waterCol(true);
  const cwGeo = new THREE.PlaneGeometry(70, 150); cwGeo.rotateX(-Math.PI / 2);
  const caveWater = new THREE.Mesh(cwGeo, caveWaterMat); caveWater.position.set(0, WL, MOUTH_Z + 1 + 75); caveWater.renderOrder = -3; caveWater.name = 'caveWater';
  group.add(caveWater);
  // outside: one channel-shaped sheet from the garden bank to the cliff (its edges tuck under the banks)
  {
    const NZ = 60, pos = [], idx = [];
    for (let i = 0; i <= NZ; i++) {
      const z = 25 + (MOUTH_Z + 1.2 - 25) * i / NZ, W = channelW(z) + 6;
      pos.push(-W, 0, z, W, 0, z);
    }
    for (let i = 0; i < NZ; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.MeshBasicNodeMaterial(); m.colorNode = waterCol(false);
    const water = new THREE.Mesh(g, m); water.position.y = WL; water.name = 'inletWater';
    group.add(water);
  }

  // ---------- dawn mist: soft standing sheets over the water, facing along the inlet ----------
  const uMist = uniform(1);
  {
    const mistMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
    mistMat.colorNode = ru.haze.mul(1.05);
    mistMat.opacityNode = Fn(() => {
      const p = positionWorld, q = uv();
      const n = mx_noise_float(vec3(p.x.mul(0.08).add(time.mul(0.02)), p.y.mul(0.25), p.z.mul(0.05))).mul(0.5).add(0.5);
      const band = smoothstep(0.0, 0.35, q.y).mul(smoothstep(1.0, 0.3, q.y)).mul(smoothstep(0.0, 0.3, q.x)).mul(smoothstep(1.0, 0.7, q.x));
      const dc = length(cameraPosition.sub(p));
      return band.mul(n.mul(n)).mul(smoothstep(3.0, 14.0, dc)).mul(0.2).mul(uMist);
    })();
    const sheets = low ? 6 : 10;
    for (let i = 0; i < sheets; i++) {
      const z = 33 + i * (26 / sheets) + (hash(i, 3) - 0.5) * 3, W = channelW(z) + 10;
      const g = new THREE.PlaneGeometry(W * 2, 4.5 + hash(i, 7) * 3);
      const m = new THREE.Mesh(g, mistMat); m.position.set((hash(i, 9) - 0.5) * 6, WL + 1.6 + hash(i, 11) * 0.6, z); m.renderOrder = 2;
      group.add(m);
    }
  }

  // ---------- the jetty at the garden bank, on the line of the stepping pads ----------
  {
    const jx = pathX(27.0), j = new THREE.Group(); j.name = 'jetty';
    const planks = loadTex('brown_planks_08.webp', 1, 6, true);
    const deckMat = new THREE.MeshStandardMaterial({ map: planks, color: 0xb59a7c, roughness: 0.82 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.9 });
    const L = 8.4, Wd = 1.9, Y = WL + 0.78, z0 = 26.4;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(Wd, 0.1, L), deckMat); deck.position.set(jx, Y, z0 + L / 2); deck.castShadow = deck.receiveShadow = true; j.add(deck);
    for (let k = 0; k <= 4; k++) for (const s of [-1, 1]) {
      const z = z0 + 0.4 + k * (L - 0.8) / 4, tall = k === 4, h = tall ? 3.3 : 2.75, pile = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, h, 10), postMat);
      pile.position.set(jx + s * (Wd / 2 + 0.05), Y - 2.75 / 2 + (tall ? 0.55 / 2 + 0.28 : 0.02), z); pile.castShadow = true; j.add(pile);
    }
    const bearer = new THREE.Mesh(new THREE.BoxGeometry(Wd + 0.3, 0.14, 0.16), postMat);
    for (let k = 0; k <= 4; k++) { const b = bearer.clone(); b.position.set(jx, Y - 0.12, z0 + 0.4 + k * (L - 0.8) / 4); j.add(b); }
    group.add(j);
    group.userData.jetty = { x: jx, y: Y + 0.05, z0, z1: z0 + L };
  }

  return {
    group, stone, uCave, uMist,
    update({ camWorld, inCave }) {
      uCave.value = inCave;
    },
  };
}
