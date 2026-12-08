// The horizon: a drawn Aotearoa shoreline in silhouette. Nothing here is surveyed. It is a stylised north-east
// facing beach: still water out to low ranges, bush behind, and tī kōuka (cabbage trees), ponga (silver tree ferns)
// and harakeke (flax) in the foreground. From Tāmaki Makaurau the far skyline also carries a low shield-volcano
// outline in the manner of Rangitoto. Everything is built as flat triangles in (azimuth, altitude) degrees and
// wrapped onto the sky, so it stays crisp at any zoom.
// Local frame: x east, y north, z up.

const DEG = Math.PI / 180;
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// 1D value noise, periodic over 360°
function ridgeNoise(seed, cells) {
  const r = rng(seed), v = Array.from({ length: cells }, () => r());
  return az => { const x = ((az % 360) + 360) % 360 / 360 * cells, i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return v[i % cells] * (1 - s) + v[(i + 1) % cells] * s; };
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const dAz = (a, b) => ((a - b + 540) % 360) - 180;

class Tris {
  constructor() { this.v = []; }
  tri(a, b, c) { for (const p of [a, b, c]) { const az = p[0] * DEG, al = Math.max(-89, Math.min(89, p[1])) * DEG, ca = Math.cos(al); this.v.push(Math.sin(az) * ca, Math.cos(az) * ca, Math.sin(al)); } }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  /** a tapered ribbon along a polyline of [az, alt] points; w0, w1 are widths in degrees */
  ribbon(pts, w0, w1) {
    let prevL = null, prevR = null;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
      let tx = q[0] - o[0], ty = q[1] - o[1]; const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L;
      const w = (w0 + (w1 - w0) * (i / (pts.length - 1))) / 2;
      const l = [p[0] - ty * w, p[1] + tx * w], r = [p[0] + ty * w, p[1] - tx * w];
      if (prevL) this.quad(prevL, prevR, r, l);
      prevL = l; prevR = r;
    }
  }
  /** a blade: a thin triangle from a base point, length len, at angle a (degrees from east, anticlockwise), drooping by bend */
  blade(base, a, len, w, bend = 0) {
    const ca = Math.cos(a * DEG), sa = Math.sin(a * DEG);
    const mid = [base[0] + ca * len * 0.55, base[1] + sa * len * 0.55];
    const tip = [base[0] + ca * len, base[1] + sa * len - bend * len];
    const px = -sa * w / 2, py = ca * w / 2;
    this.quad([base[0] - px, base[1] - py], [base[0] + px, base[1] + py], [mid[0] + px * 0.6, mid[1] + py * 0.6], [mid[0] - px * 0.6, mid[1] - py * 0.6]);
    this.tri([mid[0] - px * 0.6, mid[1] - py * 0.6], [mid[0] + px * 0.6, mid[1] + py * 0.6], tip);
  }
  array() { return new Float32Array(this.v); }
}
const bez = (p0, p1, p2, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]; });

/** tī kōuka, the cabbage tree: a slender trunk forking into a few arms, each ending in a tuft of sword leaves */
function tiKouka(T, az, base, H, r) {
  const lean = (r() - 0.5) * 0.12 * H, forkAt = 0.5 + r() * 0.14;
  const fork = [az + lean * forkAt, base + H * forkAt];
  T.ribbon(bez([az, base - 0.6], [az + lean * 0.2, base + H * 0.25], fork, 8), H * 0.05, H * 0.032);
  const arms = 2 + Math.floor(r() * 3);
  for (let k = 0; k < arms; k++) {
    const spread = (k / (arms - 1 || 1) - 0.5) * H * (0.34 + r() * 0.12) + (r() - 0.5) * H * 0.05;
    const top = [fork[0] + spread, base + H * (0.8 + r() * 0.2) - Math.abs(spread) * 0.25];
    T.ribbon(bez(fork, [fork[0] + spread * 0.25, fork[1] + (top[1] - fork[1]) * 0.6], top, 7), H * 0.03, H * 0.02);
    const R = H * (0.13 + r() * 0.04), blades = 54;
    for (let j = 0; j < blades; j++) {
      const a = -70 + (j / blades) * 320 + (r() - 0.5) * 9;        // most of a full circle, a gap straight down for the arm
      const up = Math.sin(a * DEG);
      const len = R * (up > -0.2 ? 0.8 + r() * 0.35 : 0.55 + r() * 0.3);
      T.blade([top[0] + (r() - 0.5) * R * 0.1, top[1] + (r() - 0.5) * R * 0.1], a, len, R * 0.085, up < 0.25 ? 0.18 + r() * 0.2 : r() * 0.08);
    }
  }
}
/** ponga, the silver tree fern: a stout trunk and a crown of arching, feathered fronds */
function ponga(T, az, base, H, r) {
  const top = [az + (r() - 0.5) * H * 0.06, base + H * 0.6];
  T.ribbon(bez([az, base - 0.6], [az, base + H * 0.3], top, 6), H * 0.075, H * 0.05);
  const fronds = 15, Lf = H * 0.5;
  for (let k = 0; k < fronds; k++) {
    const phi = (-12 + (k / (fronds - 1)) * 204 + (r() - 0.5) * 10) * DEG, c = Math.cos(phi), s = Math.sin(phi);
    const len = Lf * (0.8 + r() * 0.3);
    const p1 = [top[0] + c * len * 0.5, top[1] + (s * 0.9 + 0.25) * len * 0.5];
    const p2 = [p1[0] + c * len * 0.52, p1[1] - (0.42 + 0.3 * Math.abs(c) + r() * 0.12) * len * 0.5 + s * len * 0.12];
    const spine = bez(top, p1, p2, 30);
    T.ribbon(spine, H * 0.012, H * 0.003);
    for (let i = 2; i < spine.length - 1; i++) {
      const t = i / (spine.length - 1), a = spine[i - 1], b = spine[i + 1];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L;
      const pl = len * 0.2 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.7)), 0.8) * (0.85 + r() * 0.3), w = L * 0.42;
      for (const side of [-1, 1]) {
        // pinnae lean towards the tip and hang a little
        const nx = -ty * side + tx * 0.35, ny = tx * side + ty * 0.35 - 0.12;
        T.tri([spine[i][0] - tx * w, spine[i][1] - ty * w], [spine[i][0] + tx * w, spine[i][1] + ty * w], [spine[i][0] + nx * pl, spine[i][1] + ny * pl]);
      }
    }
  }
}
/** harakeke, flax: a fan of long blades from the ground, with tall kōrari (flower stalks) */
function harakeke(T, az, base, H, r) {
  const blades = 20 + Math.floor(r() * 8);
  for (let j = 0; j < blades; j++) {
    const a = 28 + (j / (blades - 1)) * 124 + (r() - 0.5) * 8, out = Math.abs(a - 90) / 62;
    const len = H * (0.62 + r() * 0.38) * (1 - out * 0.18);
    T.blade([az + (r() - 0.5) * H * 0.12, base - 0.4], a, len, H * 0.06, out * (0.12 + r() * 0.25));
  }
  const stalks = 1 + Math.floor(r() * 3);
  for (let k = 0; k < stalks; k++) {
    const a = (72 + r() * 36) * DEG, len = H * (1.25 + r() * 0.35), b0 = [az + (r() - 0.5) * H * 0.1, base];
    const tip = [b0[0] + Math.cos(a) * len, b0[1] + Math.sin(a) * len];
    T.ribbon([b0, tip], H * 0.016, H * 0.008);
    for (let i = 0; i < 9; i++) {
      const t = 0.62 + i * 0.04, p = [b0[0] + (tip[0] - b0[0]) * t, b0[1] + (tip[1] - b0[1]) * t], side = i % 2 ? 1 : -1;
      T.blade(p, a / DEG + side * 52, H * 0.085, H * 0.03, 0);
    }
  }
}

/**
 * Build the horizon. Returns arrays of xyz triangles: far, mid, near (plain typed arrays, no three.js here).
 * opts.rangitoto: draw the shield-volcano outline on the far skyline (Tāmaki Makaurau).
 */
export function buildLand(opts = {}) {
  const far = new Tris(), mid = new Tris(), near = new Tris();
  const n1 = ridgeNoise(11, 40), n2 = ridgeNoise(23, 90), n3 = ridgeNoise(37, 200), n4 = ridgeNoise(51, 26), n5 = ridgeNoise(67, 120);
  const seaward = az => 1 - smooth(92, 128, Math.abs(dAz(az, 52)));       // 1 over the water (north to east), 0 inland
  // a low shield volcano with a small summit cone and two shoulders, centred a little left of where Matariki rises
  const shield = az => { if (!opts.rangitoto) return 0; const x = dAz(az, 41) / 14; if (Math.abs(x) >= 1) return 0; return 1.55 * (0.6 * Math.pow(1 - Math.abs(x), 1.25) + 0.3 * Math.exp(-((x / 0.11) ** 2)) + 0.1 * Math.exp(-(((Math.abs(x) - 0.2) / 0.07) ** 2))); };
  const farH = az => 0.32 + 1.25 * n1(az) * (0.4 + 0.6 * n4(az + 40)) + 0.28 * n2(az) + 0.07 * n3(az);
  const midH = az => Math.max(0.14 + 0.72 * n4(az) * n1(az + 170) + 0.20 * n2(az + 90) + 0.06 * n3(az + 30), shield(az));
  const strip = (T, h, lo, step) => { for (let a = 0; a < 360; a += step) T.quad([a, lo], [a + step, lo], [a + step, h(a + step)], [a, h(a)]); };
  strip(far, farH, -0.4, 0.25);
  strip(mid, midH, -0.4, 0.2);
  // the near ground: kept low along the shoreline so the wide sky, Milky Way and dawn stay open
  const bush = az => 3.1 + 2.4 * n4(az + 200) + 1.0 * n2(az + 10) + 0.5 * Math.abs(Math.sin(az * 2.3)) * n3(az) + 0.3 * n5(az);
  const headland = az => 4.6 * Math.exp(-((dAz(az, 2) / 12) ** 2)) + 3.4 * Math.exp(-((dAz(az, 108) / 11) ** 2));
  const shore = az => -13.2 + 0.9 * n2(az + 60) + 0.35 * n5(az + 5);
  const nearH = az => { const s = seaward(az); const land = bush(az), sea = shore(az) + headland(az) * (0.7 + 0.5 * n2(az)); return sea * s + land * (1 - s) + (1 - s) * s * 2.2; };
  strip(near, nearH, -89, 0.2);
  // foreground plants, scaled smaller and lower around the north-east view and scattered elsewhere
  const r = rng(opts.seed || 2027);
  const stand = (fn, az, H) => fn(near, az, nearH(az) - 0.15, H, r);
  // cabbage trees on the left headland, ferns on the right, flax along the beach
  stand(tiKouka, 24.5, 11.5); stand(tiKouka, 31.5, 8.8); stand(tiKouka, 15, 13.5); stand(tiKouka, 37.5, 5.8);
  stand(ponga, 86.5, 10.5); stand(ponga, 96, 13.0); stand(ponga, 78.5, 6.4); stand(ponga, 8, 9.5);
  for (const [az, H] of [[40.5, 4.0], [46, 3.1], [63.5, 3.4], [69, 4.4], [73.5, 3.0], [56, 2.4], [33, 3.6], [82, 4.1], [90, 3.5], [20, 4.4], [102, 4.6]]) stand(harakeke, az, H);
  // inland: bush skyline with ferns and cabbage trees standing proud of it here and there
  for (let az = 132; az < 352; az += 5 + r() * 9) { const k = r(); stand(k < 0.42 ? ponga : k < 0.75 ? tiKouka : harakeke, az, k < 0.75 ? 4.8 + r() * 6.5 : 3.0 + r() * 2.4); }
  for (let az = 112; az < 130; az += 5) stand(harakeke, az + r() * 2, 3.0 + r() * 1.8);
  return { far: far.array(), mid: mid.array(), near: near.array(), nearH };
}
