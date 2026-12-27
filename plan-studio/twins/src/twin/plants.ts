import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Native planting for the twins, built as geometry (no alpha cut-outs, so they path-trace and
// cast true shadows): harakeke, nīkau, whekī / ponga tree ferns, ground ferns, tussock,
// tī kōuka and small-leaved shrubs. Each species has a few seeded variants; placements are
// instanced. Forms follow the plants' habit at maturity; sizes are typical, not surveyed.

type V3 = THREE.Vector3;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** a builder that collects triangles with per-vertex colour */
class Geo {
  pos: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  vert(p: V3, c: THREE.Color) {
    this.pos.push(p.x, p.y, p.z);
    this.col.push(c.r, c.g, c.b);
    return this.pos.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) {
    this.idx.push(a, b, c);
  }
  /** a ribbon along a polyline: widths per point, `side` the across direction per point, optional V-fold */
  ribbon(pts: V3[], side: V3[], widths: number[], colour: (t: number, edge: number) => THREE.Color, fold = 0, foldDir?: V3[]) {
    const n = pts.length;
    const rows: number[][] = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const w = widths[i] / 2;
      const s = side[i];
      const f = foldDir ? foldDir[i].clone().multiplyScalar(fold * w) : V();
      const l = this.vert(pts[i].clone().addScaledVector(s, -w).add(f), colour(t, 1));
      const m = this.vert(pts[i].clone(), colour(t, 0));
      const r = this.vert(pts[i].clone().addScaledVector(s, w).add(f), colour(t, 1));
      rows.push([l, m, r]);
    }
    for (let i = 0; i < n - 1; i++) {
      const [a0, b0, c0] = rows[i];
      const [a1, b1, c1] = rows[i + 1];
      this.tri(a0, a1, b0);
      this.tri(b0, a1, b1);
      this.tri(b0, b1, c0);
      this.tri(c0, b1, c1);
    }
  }
  /** a tapered tube along a polyline (trunks, stems) */
  tube(pts: V3[], radii: number[], seg: number, colour: (t: number, a: number) => THREE.Color) {
    const n = pts.length;
    const base = this.pos.length / 3;
    let prevN = V(1, 0, 0);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const d = (i < n - 1 ? pts[i + 1].clone().sub(pts[i]) : pts[i].clone().sub(pts[i - 1])).normalize();
      let nn = prevN.clone().sub(d.clone().multiplyScalar(prevN.dot(d)));
      if (nn.lengthSq() < 1e-6) nn = Math.abs(d.y) < 0.9 ? V(0, 1, 0).cross(d) : V(1, 0, 0).cross(d);
      nn.normalize();
      prevN = nn;
      const b = d.clone().cross(nn).normalize();
      for (let k = 0; k <= seg; k++) {
        const a = (k / seg) * Math.PI * 2;
        const p = pts[i].clone().addScaledVector(nn, Math.cos(a) * radii[i]).addScaledVector(b, Math.sin(a) * radii[i]);
        this.vert(p, colour(t, a));
      }
    }
    for (let i = 0; i < n - 1; i++) {
      for (let k = 0; k < seg; k++) {
        const a = base + i * (seg + 1) + k;
        const c = a + seg + 1;
        this.tri(a, c, a + 1);
        this.tri(a + 1, c, c + 1);
      }
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}

const C = (hex: number, k = 1) => new THREE.Color(hex).multiplyScalar(k);
/** a curve that leaves a base in direction `dir` (unit, horizontal part) at elevation `up`, arching down under `droop` */
function arch(base: V3, dir: V3, len: number, up: number, droop: number, n: number) {
  const pts: V3[] = [];
  const h = dir.clone().setY(0).normalize();
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const s = t * len;
    const y = Math.sin(up) * s - droop * s * s;
    const x = Math.cos(up) * s;
    pts.push(base.clone().addScaledVector(h, x).add(V(0, y, 0)));
  }
  return pts;
}
function sides(pts: V3[], fallback = V(0, 1, 0)) {
  return pts.map((p, i) => {
    const d = (i < pts.length - 1 ? pts[i + 1].clone().sub(p) : p.clone().sub(pts[i - 1])).normalize();
    let s = d.clone().cross(fallback);
    if (s.lengthSq() < 1e-6) s = V(1, 0, 0);
    return s.normalize();
  });
}

// --- species ------------------------------------------------------------------------------------
export function harakeke(seed: number, size = 1, detail = false) {
  const R = rng(seed);
  const g = new Geo();
  const leaves = 28 + Math.floor(R() * 14);
  for (let i = 0; i < leaves; i++) {
    const a = R() * Math.PI * 2;
    const angle=detail?(i%4)*Math.PI/2+(a-Math.PI)*.27:a;
    const dir = V(Math.cos(angle), 0, Math.sin(angle));
    const len = (1.0 + R() * 1.0) * size;
    const up = 1.0 + R() * 0.45;
    const base = V((R() - 0.5) * 0.25 * size, 0, (R() - 0.5) * 0.25 * size);
    const pts = arch(base, dir, len, up, 0.18 + R() * 0.25, 12);
    const sd = sides(pts);
    const w = pts.map((_, k) => 0.07 * size * (1 - (k / 11) * 0.85));
    const fold = pts.map(() => V(0, 0.35, 0));
    const tone = 0.75 + 0.35 * R();
    g.ribbon(pts, sd, w, (t, e) => (e ? C(0x6b4a2a, 0.8) : C(detail && i%4===0?0x756040:0x4f6b2c, tone * (0.85 + 0.25 * t))), 1, fold);
  }
  if(detail)for(let i=0;i<3;i++){
    const a=i*2.3,h=size*(1.2+R()*.5),x=.26*Math.cos(a),z=.26*Math.sin(a);
    g.tube([V(0,0,0),V(x*.55,h*.6,z*.55),V(x,h,z)],[.012,.009,.004],5,()=>C(0x5a392b));
    for(let j=0;j<6;j++){const py=h*(.65+.061*j),pj=V(x*.8,py,z*.8),tip=pj.clone().add(V(.075*Math.cos(a+j*2),.04,.075*Math.sin(a+j*2)));g.tube([pj,tip],[.013,.006],4,()=>C(0x74503c));}
  }
  return g.build();
}

export function nikau(seed: number, height = 5) {
  const R = rng(seed);
  const g = new Geo();
  const lean = V((R() - 0.5) * 0.25, 0, (R() - 0.5) * 0.25);
  const trunk: V3[] = [];
  const tn = 14;
  for (let i = 0; i < tn; i++) {
    const t = i / (tn - 1);
    trunk.push(V(lean.x * t * height * 0.15, t * height, lean.z * t * height * 0.15));
  }
  // ringed grey-green trunk
  g.tube(trunk, trunk.map((_, i) => 0.14 - 0.03 * (i / (tn - 1))), 10, (t) => {
    const ring = Math.abs(Math.sin(t * height * 9.0)) > 0.92 ? 0.7 : 1;
    return C(0x7d7f6a, ring * (0.95 + 0.1 * t));
  });
  // bulging crownshaft
  const top = trunk[tn - 1];
  const cs = [0, 0.15, 0.4, 0.65, 0.8].map((s) => top.clone().add(V(0, s, 0)));
  g.tube(cs, [0.12, 0.17, 0.17, 0.13, 0.07], 12, () => C(0x5e7a3b, 1.1));
  // fronds: a shuttlecock crown, rising then arching
  const crown = top.clone().add(V(0, 0.8, 0));
  const fronds = 9 + Math.floor(R() * 3);
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + R() * 0.3;
    const dir = V(Math.cos(a), 0, Math.sin(a));
    const len = 2.4 + R() * 0.8;
    const rach = arch(crown, dir, len, 1.15 - R() * 0.25, 0.32 + R() * 0.12, 18);
    g.tube(rach, rach.map((_, k) => 0.025 * (1 - k / 18)), 4, () => C(0x627543));
    const sd = sides(rach);
    // pinnae either side, angled upward into a V
    for (let k = 2; k < rach.length - 1; k++) {
      const t = k / (rach.length - 1);
      const plen = (0.75 - 0.45 * Math.abs(t - 0.45)) * (1 - t * 0.35);
      for (const s of [-1, 1]) {
        const out = sd[k].clone().multiplyScalar(s).add(V(0, 0.55, 0)).normalize();
        const tip = rach[k].clone().addScaledVector(out, plen).add(V(0, -0.12 * plen, 0));
        const mid = rach[k].clone().lerp(tip, 0.5).add(V(0, 0.05, 0));
        const along = rach[k + 1].clone().sub(rach[k]).normalize();
        g.ribbon([rach[k], mid, tip], [along, along, along], [0.045, 0.04, 0.005], () => C(0x3f6a2a, 0.9 + 0.2 * R()));
      }
    }
  }
  return g.build();
}

export function treeFern(seed: number, height = 3, silver = true) {
  const R = rng(seed);
  const g = new Geo();
  // a trunk of matted roots, wider at the foot, ringed with the stubs of old fronds towards the top
  const h3 = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + seed * 9.7) * 43758.5453; return v - Math.floor(v); };
  const tn = Math.max(14, Math.ceil(height / 0.055)), seg = 16;
  const bend = V((R() - 0.5) * 0.4, 0, (R() - 0.5) * 0.4);
  const trunk: V3[] = [];
  for (let i = 0; i < tn; i++) {
    const t = i / (tn - 1);
    trunk.push(V(bend.x * t * t, t * height, bend.z * t * t));
  }
  g.tube(trunk, trunk.map((_, i) => { const t = i / (tn - 1); return (0.115 + 0.075 * Math.exp((-t * height) / 0.45) - 0.02 * t) * (0.9 + 0.2 * h3(i, 5)); }), seg, (t, a) => {
    const i = Math.round(t * (tn - 1)), k = Math.round((a / (Math.PI * 2)) * seg) % seg, run = h3(k, Math.floor(i / 4)), fine = h3(k * 1.9, i);
    return C(0x4a3526, 0.34 + 0.5 * run + 0.42 * fine);
  });
  for (let j = 0; j < 46; j++) {
    const t = 0.34 + 0.65 * (j / 46), p = trunk[Math.min(tn - 1, Math.round(t * (tn - 1)))], a = j * 2.39996, o = V(Math.cos(a), 0, Math.sin(a)), foot = p.clone().addScaledVector(o, 0.085);
    g.tube([foot, foot.clone().addScaledVector(o, 0.05).add(V(0, 0.075 + 0.05 * R(), 0))], [0.013, 0.007], 4, () => C(0x3a2a1e, 0.7 + 0.6 * R()));
  }
  // last year's fronds hang brown against it
  for (let j = 0; j < 6; j++) {
    const a = j * 1.13 + R(), o = V(Math.cos(a), 0, Math.sin(a)), L = 0.8 + R() * 0.5, top = trunk[tn - 1].clone().add(V(0, -0.05, 0)), rach = [0, 0.3, 0.65, 1].map((u) => top.clone().addScaledVector(o, 0.1 + 0.2 * Math.sin(u * 1.9)).add(V(0, -L * u, 0)));
    g.tube(rach, [0.012, 0.009, 0.006, 0.003], 4, () => C(0x5c4028));
    for (let k = 1; k <= 9; k++) for (const s of [-1, 1]) { const u = k / 10, at = rach[0].clone().lerp(rach[3], u).addScaledVector(o, 0.1 * Math.sin(u * 3.1)), w = V(-o.z * s, -0.5, o.x * s).normalize().multiplyScalar(0.2 * Math.sin(Math.PI * Math.min(1, u + 0.12))), pts = [at, at.clone().add(w)]; g.ribbon(pts, sides(pts), [0.018, 0.004], () => C(0x7a5a38, 0.7 + 0.5 * R())); }
  }
  const crown = trunk[tn - 1].clone().add(V(0, 0.1, 0));
  const fronds = 10 + Math.floor(R() * 5);
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + R() * 0.4;
    const dir = V(Math.cos(a), 0, Math.sin(a));
    const len = 2.0 + R() * 0.7;
    const rach = arch(crown, dir, len, 0.65 + R() * 0.25, 0.28 + R() * 0.1, 16);
    g.tube(rach, rach.map((_, k) => 0.02 * (1 - k / 16)), 4, () => C(0x4a5a2a));
    const sd = sides(rach);
    for (let k = 1; k < rach.length - 1; k++) {
      const t = k / (rach.length - 1);
      const plen = 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.08));
      for (const s of [-1, 1]) {
        const out = sd[k].clone().multiplyScalar(s).add(V(0, -0.1, 0)).normalize();
        const tip = rach[k].clone().addScaledVector(out, plen).add(V(0, -0.08 * plen, 0));
        const along = rach[k + 1].clone().sub(rach[k]).normalize();
        // pinnules as a toothed ribbon
        const pts = [0, 0.33, 0.66, 1].map((u) => rach[k].clone().lerp(tip, u).add(V(0, -0.04 * Math.sin(u * Math.PI), 0)));
        g.ribbon(pts, pts.map(() => along), [0.09, 0.1, 0.07, 0.01], (_t, e) => (e && silver ? C(0x8a9a78) : C(0x3c5e26, 0.85 + 0.25 * R())));
      }
    }
  }
  return g.build();
}

export function groundFern(seed: number, size = 0.8) {
  const R = rng(seed);
  const g = new Geo();
  const fronds = 7 + Math.floor(R() * 5);
  for (let f = 0; f < fronds; f++) {
    const a = R() * Math.PI * 2;
    const dir = V(Math.cos(a), 0, Math.sin(a));
    const len = size * (0.7 + R() * 0.5);
    const rach = arch(V(), dir, len, 0.9 + R() * 0.4, 0.5 / size, 10);
    const sd = sides(rach);
    for (let k = 1; k < rach.length - 1; k++) {
      const t = k / (rach.length - 1);
      const plen = 0.16 * size * Math.sin(Math.PI * Math.min(1, t + 0.1));
      for (const s of [-1, 1]) {
        const tip = rach[k].clone().addScaledVector(sd[k], s * plen).add(V(0, -0.02, 0));
        const along = rach[k + 1].clone().sub(rach[k]).normalize();
        g.ribbon([rach[k], tip], [along, along], [0.05 * size, 0.01], () => C(0x4e7a2e, 0.85 + 0.3 * R()));
      }
    }
  }
  return g.build();
}

export function tussock(seed: number, size = 0.7, golden = false, detail = false) {
  const R = rng(seed);
  const g = new Geo();
  const n = 70 + Math.floor(R() * 40);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2;
    const dir = V(Math.cos(a), 0, Math.sin(a));
    const len = size * (0.6 + R() * 0.6);
    const pts = arch(V((R() - 0.5) * 0.12, 0, (R() - 0.5) * 0.12), dir, len, 1.15 + R() * 0.3, 0.9 / size, 6);
    const tone = golden ? C(0xb59a57, 0.8 + 0.35 * R()) : C(0x7a8a4a, 0.7 + 0.4 * R());
    g.ribbon(pts, sides(pts), pts.map((_, k) => 0.012 * (1 - k / 6)), () => tone);
  }
  if(detail)for(let j=0;j<8;j++){const a=j*2.399,h=size*(.8+R()*.68),end=V(Math.cos(a)*.17,h,Math.sin(a)*.17);g.tube([V(0,0,0),end],[.004,.002],3,()=>C(0xa18452));const cap=end.clone().add(V(.028,.11,.015));g.tube([end,cap],[.009,.003],5,()=>C(0xb3a171));}
  return g.build();
}

/** tī kōuka: a pale corky stem that wanders a little, forks once into heads of long narrow leaves, each with its skirt of dead ones */
export function cabbageTree(seed: number, height = 4) {
  const R = rng(seed), g = new Geo();
  // bark in small blocks: fissures run up it and cross it, darker, greyer to the light
  const h3 = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + seed * 17.3) * 43758.5453; return v - Math.floor(v); };
  const bark = (rings: number, seg: number) => (t: number, a: number) => { const i = Math.round(t * (rings - 1)), k = Math.round((a / (Math.PI * 2)) * seg) % seg, n = h3(k, i), crack = h3(k * 1.7, Math.floor(i / 2)) < 0.24 || h3(Math.floor(k / 2) + 9, i * 1.3) < 0.13 ? 0.52 : 1; return C(0x84776a, (0.72 + 0.42 * n) * crack); };
  const limb = (ctrl: V3[], r0: number, r1: number, seg: number, foot = 0) => {
    const c = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal'), n = Math.max(6, Math.ceil(c.getLength() / 0.085)), pts = c.getSpacedPoints(n);
    g.tube(pts, pts.map((_, i) => { const t = i / n; return (r0 + (r1 - r0) * t) * (1 + foot * Math.exp(-t * 9)) * (0.965 + 0.07 * h3(i, 3)); }), seg, bark(n + 1, seg));
  };
  const lean = R() * Math.PI * 2, lx = Math.cos(lean) * 0.12 * height * 0.3, lz = Math.sin(lean) * 0.12 * height * 0.3, fork = V(lx, 0.55 * height, lz);
  limb([V(0, -0.25, 0), V(lx * 0.1, 0.16 * height, lz * 0.1 + 0.03), V(lx * 0.45 + 0.04, 0.36 * height, lz * 0.45), fork, fork.clone().add(V(lx * 0.12, 0.1, lz * 0.12))], 0.125, 0.088, 15, 0.6);
  const heads: { p: V3; d: V3 }[] = [], nb = 2 + Math.floor(R() * 2), a0 = R() * Math.PI * 2;
  for (let b = 0; b < nb; b++) {
    const a = a0 + (b / nb) * Math.PI * 2 + (R() - 0.5) * 0.7, L = height * (0.22 + R() * 0.12), ox = Math.cos(a), oz = Math.sin(a), out = L * (0.42 + R() * 0.2);
    const end = fork.clone().add(V(ox * out, L, oz * out));
    limb([fork.clone().add(V(0, -0.24, 0)), fork.clone().add(V(ox * 0.03, 0.02, oz * 0.03)), fork.clone().add(V(ox * out * 0.55, L * 0.36, oz * out * 0.55)), end], 0.08, 0.055, 12);
    heads.push({ p: end, d: V(ox * 0.28, 1, oz * 0.28).normalize() });
  }
  for (const { p: h, d: ax } of heads) {
    const e1 = ax.clone().cross(V(1, 0, 0)).normalize(), e2 = ax.clone().cross(e1);
    for (let i = 0; i < 96; i++) {
      const y = 1 - (i / 95) * 1.42, ph = i * 2.39996 + R() * 0.2, sr = Math.sqrt(Math.max(0, 1 - Math.min(1, y * y))), dir = ax.clone().multiplyScalar(Math.max(-0.42, y)).addScaledVector(e1, Math.cos(ph) * sr).addScaledVector(e2, Math.sin(ph) * sr).normalize();
      const len = 0.56 + R() * 0.32, sag = y > 0.55 ? 0.12 + R() * 0.12 : 0.3 + R() * 0.25 + (0.55 - y) * 0.2;
      const pts = [0, 0.3, 0.62, 0.85, 1].map((t) => h.clone().addScaledVector(dir, t * len).add(V(0, -sag * t * t * len, 0)));
      const tone = 0.8 + 0.42 * R(); g.ribbon(pts, sides(pts), [0.018, 0.026, 0.022, 0.012, 0.002], (t: number) => C(0x6d8040, tone * (0.72 + 0.36 * t)));
    }
    for (let i = 0; i < 26; i++) {
      const ph = i * 2.39996, dir = V(Math.cos(ph) * 0.42, -0.9, Math.sin(ph) * 0.42).normalize(), len = 0.42 + R() * 0.3, at = h.clone().add(V(0, -0.03 - R() * 0.16, 0)), pts = [0, 0.5, 1].map((t) => at.clone().addScaledVector(dir, t * len).add(V(Math.cos(ph) * -0.08 * t * t, 0, Math.sin(ph) * -0.08 * t * t)));
      const tone = 0.7 + 0.5 * R(); g.ribbon(pts, sides(pts), [0.016, 0.018, 0.003], () => C(0x9a7f56, tone));
    }
  }
  return g.build();
}

/** one broad leaf: an oval card (tip, two shoulders, base) facing n */
function leaf(g: Geo, c: V3, n: V3, along: V3, l: number, tone: THREE.Color, rim: THREE.Color) {
  const side = n.clone().cross(along).normalize();
  const tip = c.clone().addScaledVector(along, l);
  const base = c.clone().addScaledVector(along, -l * 0.55);
  const s1 = c.clone().addScaledVector(along, l * 0.15).addScaledVector(side, l * 0.38).addScaledVector(n, l * 0.06);
  const s2 = c.clone().addScaledVector(along, l * 0.15).addScaledVector(side, -l * 0.38).addScaledVector(n, l * 0.06);
  const i0 = g.vert(base, tone);
  const i1 = g.vert(s1, rim);
  const i2 = g.vert(tip, rim);
  const i3 = g.vert(s2, rim);
  g.tri(i0, i1, i2);
  g.tri(i0, i2, i3);
}

/** a broadleaf shrub (coprosma, hebe, kawakawa): leaves filling a few overlapping lobes, darker inside */
export function shrub(seed: number, size = 0.9, hex = 0x3f5f2a) {
  const R = rng(seed);
  const g = new Geo();
  const lobes: { c: V3; r: number }[] = [];
  const nl = 3 + Math.floor(R() * 3);
  for (let i = 0; i < nl; i++) {
    const a = R() * Math.PI * 2;
    const d = i === 0 ? 0 : size * (0.18 + 0.2 * R());
    const r = size * (i === 0 ? 0.48 : 0.3 + 0.14 * R());
    lobes.push({ c: V(Math.cos(a) * d, r * 0.85 + size * 0.05 + (i === 0 ? 0 : R() * size * 0.2), Math.sin(a) * d), r });
  }
  const n = Math.round(1100 * size * size + 200);
  const base = C(hex);
  for (let i = 0; i < n; i++) {
    const lb = lobes[Math.floor(R() * lobes.length)];
    const u = R() * Math.PI * 2;
    const v = Math.acos(1 - 2 * R());
    const depth = Math.pow(R(), 0.25);
    const dir = V(Math.cos(u) * Math.sin(v), Math.cos(v) * 0.85, Math.sin(u) * Math.sin(v));
    const c = lb.c.clone().addScaledVector(dir, lb.r * depth);
    if (c.y < 0.03) continue;
    const out = dir.clone().normalize();
    const nrm = out.multiplyScalar(0.6).add(V(0, 0.55, 0)).add(V(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.7)).normalize();
    const along = V(R() - 0.5, 0.2, R() - 0.5).cross(nrm).normalize();
    const l = size * 0.045 * (0.75 + 0.5 * R());
    const lit = 0.45 + 0.55 * depth * (0.75 + 0.25 * (c.y / (size * 1.2)));
    const tone = base.clone().multiplyScalar(lit * (0.85 + 0.3 * R()));
    leaf(g, c, nrm, along, l, tone, tone.clone().multiplyScalar(1.08));
  }
  for (let i = 0; i < 7; i++) {
    const a = R() * Math.PI * 2;
    g.tube([V(), V(Math.cos(a) * 0.18 * size, size * 0.45, Math.sin(a) * 0.18 * size)], [0.022, 0.012], 5, () => C(0x4b3b2b));
  }
  return g.build();
}

/** a clipped hedge (griselinia, pittosporum, karo) of length L along +x: a dark core with leaves over its faces */
export function hedge(seed: number, L: number, h = 1.6, w = 0.8, hex = 0x3d6a2a) {
  const R = rng(seed);
  const g = new Geo();
  const base = C(hex);
  // core, so the leaf cover never shows daylight through it
  const core = C(hex, 0.32);
  const corners = [
    [-0.02, 0.05, -w / 2 + 0.07],
    [L + 0.02, 0.05, -w / 2 + 0.07],
    [L + 0.02, h - 0.07, -w / 2 + 0.07],
    [-0.02, h - 0.07, -w / 2 + 0.07],
    [-0.02, 0.05, w / 2 - 0.07],
    [L + 0.02, 0.05, w / 2 - 0.07],
    [L + 0.02, h - 0.07, w / 2 - 0.07],
    [-0.02, h - 0.07, w / 2 - 0.07],
  ].map(([x, y, z]) => g.vert(V(x, y, z), core));
  const quad = (a: number, b: number, c: number, d: number) => {
    g.tri(corners[a], corners[b], corners[c]);
    g.tri(corners[a], corners[c], corners[d]);
  };
  quad(0, 3, 2, 1);
  quad(4, 5, 6, 7);
  quad(3, 7, 6, 2);
  quad(0, 4, 7, 3);
  quad(1, 2, 6, 5);
  const faces: { o: V3; a: V3; b: V3; n: V3; area: number }[] = [
    { o: V(0, 0, -w / 2), a: V(L, 0, 0), b: V(0, h, 0), n: V(0, 0, -1), area: L * h },
    { o: V(0, 0, w / 2), a: V(L, 0, 0), b: V(0, h, 0), n: V(0, 0, 1), area: L * h },
    { o: V(0, h, -w / 2), a: V(L, 0, 0), b: V(0, 0, w), n: V(0, 1, 0), area: L * w },
    { o: V(0, 0, -w / 2), a: V(0, 0, w), b: V(0, h, 0), n: V(-1, 0, 0), area: w * h },
    { o: V(L, 0, -w / 2), a: V(0, 0, w), b: V(0, h, 0), n: V(1, 0, 0), area: w * h },
  ];
  for (const f of faces) {
    const n = Math.round(f.area * 260);
    for (let i = 0; i < n; i++) {
      const s = R();
      const t = R();
      const c = f.o.clone().addScaledVector(f.a, s).addScaledVector(f.b, t).addScaledVector(f.n, (R() - 0.7) * 0.07);
      // rounded top edges: pull corners in a little
      if (f.n.y === 0 && c.y > h - 0.12) c.addScaledVector(f.n, -(c.y - (h - 0.12)) * 0.6);
      const nrm = f.n.clone().multiplyScalar(0.7).add(V(R() - 0.5, R() - 0.3, R() - 0.5).multiplyScalar(0.8)).normalize();
      const along = V(R() - 0.5, R() - 0.5, R() - 0.5).cross(nrm).normalize();
      const lit = (0.7 + 0.3 * Math.min(1, c.y / h)) * (f.n.y > 0 ? 1.1 : 1) * (0.82 + 0.3 * R());
      const tone = base.clone().multiplyScalar(lit);
      leaf(g, c, nrm, along, 0.045 * (0.8 + 0.4 * R()), tone, tone.clone().multiplyScalar(1.08));
    }
  }
  return g.build();
}

// --- planting ----------------------------------------------------------------------------------------
export type Species = 'harakeke' | 'nikau' | 'wheki' | 'ponga' | 'fern' | 'tussock' | 'carex' | 'tikouka' | 'kawakawa' | 'hebe' | 'coprosma';
const LABEL: Record<Species, string> = {
  harakeke: 'Harakeke (flax)',
  nikau: 'Nīkau',
  wheki: 'Whekī (tree fern)',
  ponga: 'Ponga (silver tree fern)',
  fern: 'Ground fern',
  tussock: 'Tussock',
  carex: 'Carex (sedge)',
  tikouka: 'Tī kōuka (cabbage tree)',
  kawakawa: 'Kawakawa',
  hebe: 'Hebe',
  coprosma: 'Coprosma',
};
function make(sp: Species, seed: number, detail=false) {
  switch (sp) {
    case 'harakeke':
      return harakeke(seed, 1, detail);
    case 'nikau':
      return nikau(seed, 4 + (seed % 3) * 0.9);
    case 'wheki':
      return treeFern(seed, 2.4 + (seed % 3) * 0.6, false);
    case 'ponga':
      return treeFern(seed, 3.0 + (seed % 3) * 0.7, true);
    case 'fern':
      return groundFern(seed, 0.8);
    case 'tussock':
      return tussock(seed, 0.75, true, detail);
    case 'carex':
      return tussock(seed, 0.55, false, detail);
    case 'tikouka':
      return cabbageTree(seed, 4);
    case 'kawakawa':
      return shrub(seed, 1.0, 0x3d6a2c);
    case 'hebe':
      return shrub(seed, 0.8, 0x4a6a3a);
    case 'coprosma':
      return shrub(seed, 0.9, 0x5a5a2c);
  }
}

let leafMat: THREE.MeshStandardMaterial | null = null;
export function plantMaterial() {
  if (!leafMat) leafMat = new THREE.MeshStandardMaterial({ name: 'native_foliage', vertexColors: true, side: THREE.DoubleSide, roughness: 0.62, metalness: 0 });
  return leafMat;
}

export interface Placement {
  sp: Species;
  x: number;
  y: number;
  z: number;
  s?: number;
  r?: number;
}

/** instance the placements: 3 variants per species, each an InstancedMesh with its name and provenance */
export function planting(list: Placement[], note: string, source = 'proposed', detail=false) {
  const g = new THREE.Group();
  g.name = 'native_planting';
  const by = new Map<Species, Placement[]>();
  for (const p of list) by.set(p.sp, [...(by.get(p.sp) ?? []), p]);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (const [sp, ps] of by) {
    const variants = [11, 23, 37].map((s) => make(sp, s + sp.length * 7,detail));
    variants.forEach((geo, vi) => {
      const mine = ps.filter((_, i) => i % variants.length === vi);
      if (!mine.length) return;
      const im = new THREE.InstancedMesh(geo, plantMaterial(), mine.length);
      mine.forEach((p, i) => {
        q.setFromAxisAngle(V(0, 1, 0), p.r ?? (i * 2.399) % (Math.PI * 2));
        const s = p.s ?? 1;
        m.compose(V(p.x, p.y, p.z), q, V(s, s, s));
        im.setMatrixAt(i, m);
      });
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = true;
      im.receiveShadow = true;
      im.name = `${sp}_${vi}`;
      im.userData = { kind: 'planting', name: LABEL[sp], source, note };
      g.add(im);
    });
  }
  return g;
}

/** merge helper for callers that want one mesh */
export function merged(list: THREE.BufferGeometry[]) {
  return mergeGeometries(list);
}
