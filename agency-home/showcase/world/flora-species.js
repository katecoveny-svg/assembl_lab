// The plants themselves, for world/flora-real.js. Each species builds its geometry at three levels of detail
// (0 near, 1 mid, 2 far) from the same seed, so a plant keeps its shape as it steps between them.
//
// A level is { solid, card }: `solid` is plain geometry (wood, stalks, the dark heart of a crown); `card` is geometry
// whose fine outline comes from tex/flora-atlas.webp (leaf rosettes, stamen brushes, fern pinnae). The far level may be
// `card` only, so a far plant is one draw.
//
// Sources for shape and colour: NZ Plant Conservation Network species pages and Landcare Research's Flora of NZ
// descriptions (measurements), and the lab flora kit's notes (flora/docs). No photographs are stored or traced.
// The branching method is space colonisation (Runions et al. 2007) with pipe-model radii, as in the lab flora kit.

// ---------------------------------------------------------------- small maths
function rng(seed) {
  let a = (seed >>> 0) || 1;
  return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** smooth 3D gradient noise in about [-1, 1], seeded */
function noise3(seed) {
  const P = new Uint8Array(512), r = rng(seed), p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  const G = new Float32Array(256 * 3);
  for (let i = 0; i < 256; i++) { const z = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - z * z); G[i * 3] = s * Math.cos(a); G[i * 3 + 1] = s * Math.sin(a); G[i * 3 + 2] = z; }
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10), l = (a, b, t) => a + (b - a) * t;
  const grad = (h, x, y, z) => { const i = (h & 255) * 3; return G[i] * x + G[i + 1] * y + G[i + 2] * z; };
  return function (x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
    const xi = X & 255, yi = Y & 255, zi = Z & 255, u = fade(x), v = fade(y), w = fade(z);
    const A = P[xi] + yi, AA = P[A] + zi, AB = P[A + 1] + zi, B = P[xi + 1] + yi, BA = P[B] + zi, BB = P[B + 1] + zi;
    return 1.8 * l(l(l(grad(P[AA], x, y, z), grad(P[BA], x - 1, y, z), u), l(grad(P[AB], x, y - 1, z), grad(P[BB], x - 1, y - 1, z), u), v),
      l(l(grad(P[AA + 1], x, y, z - 1), grad(P[BA + 1], x - 1, y, z - 1), u), l(grad(P[AB + 1], x, y - 1, z - 1), grad(P[BB + 1], x - 1, y - 1, z - 1), u), v), w);
  };
}
const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]), norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  perp: (a) => v3.norm(v3.cross(a, Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])),
  rot: (v, k, ang) => { const c = Math.cos(ang), s = Math.sin(ang), d = v3.dot(k, v), x = v3.cross(k, v); return [v[0] * c + x[0] * s + k[0] * d * (1 - c), v[1] * c + x[1] * s + k[1] * d * (1 - c), v[2] * c + x[2] * s + k[2] * d * (1 - c)]; },
};
/** sRGB hex -> linear [r, g, b] */
function lin(hex) { return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); }
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mulc = (a, s) => [a[0] * s, a[1] * s, a[2] * s];

// ---------------------------------------------------------------- geometry accumulation
// Per vertex: position, normal, uv, colour of the upper face, colour of the lower face, aP = (flex, occlusion, light
// through, kind) and lift (metres this vertex rises per unit of trunk stretch). Kinds (aP.w): 0..1 a blade with that
// much sheen, lit on whichever face is seen; -1 wood (bark); 2 a crown part in two tones (the lower colour where the
// atlas is brightest: anthers); 3 a crown part (lit by the crown's own form, upper or lower colour by the face seen).
export class Geo {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.und = []; this.ap = []; this.lift = []; this.idx = []; }
  get count() { return this.pos.length / 3; }
  get tris() { return this.idx.length / 3; }
  v(p, n, u, w, c, c2, ap, lift = 0) {
    this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.uv.push(u, w); this.col.push(c[0], c[1], c[2]); this.und.push(c2[0], c2[1], c2[2]);
    this.ap.push(ap[0], ap[1], ap[2], ap[3]); this.lift.push(lift);
    return this.count - 1;
  }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
}
// atlas cells in pixels (x, y, w, h) of the 1024 px atlas -> uv rectangle (the image is flipped on load, so v runs up)
const ATLAS = 1024;
const cell = (x, y, w, h, inset = 1.5) => [(x + inset) / ATLAS, 1 - (y + h - inset) / ATLAS, (x + w - inset) / ATLAS, 1 - (y + inset) / ATLAS];
const CELL = {
  pinnaA: cell(0, 0, 512, 128), pinnaB: cell(512, 0, 512, 128), frondTip: cell(0, 128, 512, 128), pinnaDead: cell(512, 128, 512, 128), frond: cell(0, 256, 512, 256),
  rosetteA: cell(512, 256, 256, 256), rosetteB: cell(768, 256, 256, 256), sprayA: cell(0, 512, 256, 256), sprayB: cell(256, 512, 256, 256),
  brushTop: cell(512, 512, 256, 256), brushSideA: cell(768, 512, 256, 128), brushSideB: cell(768, 640, 256, 128), solid: [1006 / ATLAS, 1 - 1018 / ATLAS, 1018 / ATLAS, 1 - 1006 / ATLAS],
};

/** a flat card: centre c, unit axes ax (across) and ay (up the card), half sizes hw and hh; its front faces ax x ay */
function card(G, c, ax, ay, hw, hh, uvr, n, colT, colU, ap, lift = 0, flipU = false) {
  const [u0, v0, u1, v1] = uvr, ua = flipU ? u1 : u0, ub = flipU ? u0 : u1;
  const P = (sx, sy) => [c[0] + ax[0] * hw * sx + ay[0] * hh * sy, c[1] + ax[1] * hw * sx + ay[1] * hh * sy, c[2] + ax[2] * hw * sx + ay[2] * hh * sy];
  const a = G.v(P(-1, -1), n, ua, v0, colT, colU, ap, lift), b = G.v(P(1, -1), n, ub, v0, colT, colU, ap, lift);
  const cc = G.v(P(1, 1), n, ub, v1, colT, colU, ap, lift), d = G.v(P(-1, 1), n, ua, v1, colT, colU, ap, lift);
  G.quad(a, b, cc, d);
}

/**
 * a tube along points with radii (parallel-transport frames, no twisting). uv.x runs `rep` times round, uv.y is the
 * running length divided by vScale. col(i) the colour at ring i, ap(i) its aP, lift(i) its lift.
 */
function tube(G, pts, radii, radial, col, ap, lift, o = {}) {
  const n = pts.length; if (n < 2) return;
  const T = [];
  for (let i = 0; i < n; i++) T.push(v3.norm(v3.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])));
  let N = v3.perp(T[0]);
  const base = G.count, vS = o.vScale || 0.6;
  let len = o.startLen || 0;
  const rep = o.rep || 1;
  for (let i = 0; i < n; i++) {
    if (i > 0) {
      len += v3.len(v3.sub(pts[i], pts[i - 1]));
      const ax = v3.cross(T[i - 1], T[i]), s = v3.len(ax);
      if (s > 1e-6) N = v3.rot(N, v3.mul(ax, 1 / s), Math.asin(Math.min(1, s)));
      N = v3.norm(v3.sub(N, v3.mul(T[i], v3.dot(N, T[i]))));
    }
    const B = v3.cross(T[i], N), r = radii[i], c = col(i), a = ap(i), lf = lift ? lift(i) : 0;
    for (let j = 0; j <= radial; j++) {
      const an = (j / radial) * Math.PI * 2, ca = Math.cos(an), sa = Math.sin(an);
      const nn = [N[0] * ca + B[0] * sa, N[1] * ca + B[1] * sa, N[2] * ca + B[2] * sa];
      // a slightly lumpy section on thick wood, so trunks are not perfect pipes
      const lump = o.lumpy ? 1 + o.lumpy * Math.sin(an * 3 + len * 2.1 + (o.seed || 0)) * Math.min(1, r / 0.12) + o.lumpy * 0.6 * Math.sin(an * 5 - len * 3.3) * Math.min(1, r / 0.12) : 1;
      G.v(v3.add(pts[i], v3.mul(nn, r * lump)), nn, (j / radial) * rep, len / vS, c, c, a, lf);
    }
  }
  const row = radial + 1;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < radial; j++) { const a = base + i * row + j, c = a + row; G.idx.push(a, a + 1, c, a + 1, c + 1, c); }
  if (o.cap) {
    const tip = v3.add(pts[n - 1], v3.mul(T[n - 1], radii[n - 1] * 1.5));
    const t = G.v(tip, T[n - 1], 0.5, (len + radii[n - 1]) / vS, col(n - 1), col(n - 1), ap(n - 1), lift ? lift(n - 1) : 0), last = base + (n - 1) * row;
    for (let j = 0; j < radial; j++) G.idx.push(last + j, last + j + 1, t);
  }
}

// ---------------------------------------------------------------- tree skeletons (space colonisation)
// Attraction points fill the crown's outer shell; wood grows toward them from the stems, so the branching is shaped
// by the crown rather than by fixed angles. Returns nodes { p, parent, children, w (pipe weight), path } and chains.
function grow(o) {
  const R = rng(o.seed), N = noise3(o.seed ^ 0x9e37), step = o.step, inf2 = o.influence * o.influence, kill2 = o.kill * o.kill;
  const nodes = [];
  const add = (p, parent) => { const n = { p, parent, children: [], w: 0, path: 0 }; if (parent >= 0) { nodes[parent].children.push(nodes.length); n.path = nodes[parent].path + v3.len(v3.sub(p, nodes[parent].p)); } nodes.push(n); return nodes.length - 1; };
  const roots = [];
  for (const t of o.trunks) {
    let i = add(t.base, -1), p = t.base, d = v3.norm(t.dir);
    roots.push(i);
    const segs = Math.max(2, Math.round(t.len / step));
    for (let k = 0; k < segs; k++) {
      const w = [N(p[0] * 0.6, p[1] * 0.6, p[2] * 0.6 + 7), N(p[0] * 0.6 + 3, p[1] * 0.6, p[2] * 0.6) * 0.5, N(p[0] * 0.6, p[1] * 0.6 + 11, p[2] * 0.6)];
      d = v3.norm(v3.add(d, v3.mul(w, t.wobble ?? 0.25)));
      if (t.bend) d = v3.norm(v3.add(d, v3.mul(t.bend, 1 / segs)));
      p = v3.add(p, v3.mul(d, step)); i = add(p, i);
    }
  }
  let pts = o.points.map((p) => ({ p, best: -1, d2: Infinity })), fresh = [...nodes.keys()];
  for (let iter = 0; iter < (o.iterations || 200) && pts.length && nodes.length < o.maxNodes; iter++) {
    const pull = new Map(), keep = [];
    for (const a of pts) {
      const p = a.p;
      for (const i of fresh) { const q = nodes[i].p, dx = p[0] - q[0], dy = p[1] - q[1], dz = p[2] - q[2], d2 = dx * dx + dy * dy + dz * dz; if (d2 < a.d2) { a.d2 = d2; a.best = i; } }
      if (a.d2 < kill2) continue;
      keep.push(a);
      if (a.d2 < inf2) { const q = nodes[a.best].p, d = v3.norm(v3.sub(p, q)), s = pull.get(a.best); if (s) { s[0] += d[0]; s[1] += d[1]; s[2] += d[2]; } else pull.set(a.best, [d[0], d[1], d[2]]); }
    }
    pts = keep; fresh = [];
    if (!pull.size) break;
    for (const [i, a] of pull) {
      const n = nodes[i];
      let d = v3.norm(a);
      if (o.tropism) d = v3.norm(v3.add(d, o.tropism(n.p, d)));
      if (n.parent >= 0) { const pd = v3.norm(v3.sub(n.p, nodes[n.parent].p)); d = v3.norm(v3.add(d, v3.mul(pd, o.persist ?? 0.35))); }
      d = v3.norm(v3.add(d, [(R() - 0.5) * 0.14, (R() - 0.5) * 0.14, (R() - 0.5) * 0.14]));
      const np = v3.add(n.p, v3.mul(d, step));
      if (n.children.some((c) => v3.len(v3.sub(nodes[c].p, np)) < step * 0.3)) continue;
      fresh.push(add(np, i));
    }
    if (!fresh.length) break;
  }
  // pipe model: a parent's section carries the sum of its children's
  const order = [...nodes.keys()].sort((a, b) => nodes[b].path - nodes[a].path), e = o.pipeExp;
  for (const i of order) { const n = nodes[i]; if (!n.children.length) n.w = 1; else { let s = 0; for (const c of n.children) s += Math.pow(nodes[c].w, e); n.w = Math.pow(s, 1 / e); } }
  // smoothing on single-child runs, then gnarl: bends that grow with the limb's thickness
  for (let pass = 0; pass < 2; pass++) {
    const np = nodes.map((n) => n.p);
    for (let i = 0; i < nodes.length; i++) { const n = nodes[i]; if (n.parent < 0 || n.children.length !== 1) continue; np[i] = v3.lerp(n.p, v3.mul(v3.add(nodes[n.parent].p, nodes[n.children[0]].p), 0.5), 0.5); }
    nodes.forEach((n, i) => (n.p = np[i]));
  }
  const wMax = Math.max(...roots.map((r) => nodes[r].w));
  const g = Math.log(o.trunkRadius / o.tipRadius) / Math.log(Math.max(2, wMax));
  for (const n of nodes) n.r = o.tipRadius * Math.pow(n.w, g);
  if (o.gnarl) for (const n of nodes) {
    if (n.parent < 0) continue;
    const f = o.gnarl.amount * Math.min(1, n.r / o.gnarl.refRadius) * Math.min(1, n.path / 1.2), s = o.gnarl.scale;
    n.p = v3.add(n.p, v3.mul([N(n.p[0] * s, n.p[1] * s, n.p[2] * s + 31), N(n.p[0] * s + 17, n.p[1] * s, n.p[2] * s) * 0.6, N(n.p[0] * s, n.p[1] * s + 5, n.p[2] * s)], f));
  }
  // chains: each fork continues along its thickest child; the others start new chains from the fork
  const chains = [];
  for (const r of roots) {
    const stack = [r];
    while (stack.length) {
      let i = stack.pop();
      const chain = nodes[i].parent >= 0 ? [nodes[i].parent, i] : [i];
      for (;;) { const ch = nodes[i].children; if (!ch.length) break; let best = ch[0]; for (const c of ch) if (nodes[c].r > nodes[best].r) best = c; for (const c of ch) if (c !== best) stack.push(c); chain.push(best); i = best; }
      chains.push(chain);
    }
  }
  const maxPath = Math.max(...nodes.map((n) => n.path));
  for (const n of nodes) n.flex = n.path / maxPath;
  return { nodes, chains, roots, tips: nodes.filter((n) => !n.children.length) };
}

function icoSphere(sub) {
  const t = (1 + Math.sqrt(5)) / 2;
  const pos = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(v3.norm);
  let idx = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  for (let s = 0; s < sub; s++) {
    const cache = new Map(), out = [];
    const mid = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (!cache.has(k)) { cache.set(k, pos.length); pos.push(v3.norm(v3.lerp(pos[a], pos[b], 0.5))); } return cache.get(k); };
    for (let i = 0; i < idx.length; i += 3) { const a = idx[i], b = idx[i + 1], c = idx[i + 2], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); out.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca); }
    idx = out;
  }
  return { pos, idx };
}

// ================================================================ pōhutukawa (Metrosideros excelsa)
// What makes it read as itself: a broad dome wider than tall, billowing in lobes, on several gnarled grey stems that
// lean out from one buttressed base; small oval leathery leaves crowded at the twig ends, dark glossy olive above and
// pale felted below; in summer crimson stamen brushes with gold anthers across the outer shell; reddish aerial roots
// under old limbs. Leaves 25-100 mm x 25-50 mm (Flora of NZ); the brushes about 60-90 mm across.
const POHU = {
  leafA: lin(0x314d2b), leafB: lin(0x3f5f35), leafC: lin(0x566f3b), felt: lin(0xaab09e), heart: lin(0x243a22),
  bark: lin(0xa8a294), barkDark: lin(0x6e685c), twig: lin(0x7d7566), root: lin(0x7a3a24), rootTip: lin(0xa15c3b),
  red0: lin(0x680b18), red1: lin(0x811822), red2: lin(0x9c1924), gold: lin(0xd6a228),
};
let pohuTree = null;
function pohutukawaTree() {
  if (pohuTree) return pohuTree;
  const seed = 61, R = rng(seed), N = noise3(seed * 7 + 3);
  // the crown: a broad flattened dome in lobes, leaning a little one way (+x), its skirt hanging lower on that side
  const A = 4.05, H = 4.62, y0 = 2.64, B = H - y0, Bd = 1.55, C = [0.59, y0, 0.1];
  const radius = (d) => {
    const by = d[1] >= 0 ? B : Bd, k = Math.sqrt((d[0] * d[0] + d[2] * d[2]) / (A * A) + (d[1] * d[1]) / (by * by));
    // Exposed outer limbs pull the crown off-axis. Alternating lobes
    // leave deep saddles through the top instead of a single round dome.
    const shoulder = .42*N(d[0]*1.75+5,d[1]*1.42,d[2]*1.68);
    const fork = .23*N(d[0]*3.71,d[1]*3+9,d[2]*3.46);
    return Math.max(.48,1+shoulder+fork)*(1+.17*d[0]-.13*d[2])/k;
  };
  const at = (d, depth = 0) => v3.add(C, v3.mul(d, radius(d) - depth));
  const normalAt = (d) => {
    const t1 = v3.perp(d), t2 = v3.cross(d, t1), p0 = at(d), p1 = at(v3.norm(v3.add(d, v3.mul(t1, 0.06)))), p2 = at(v3.norm(v3.add(d, v3.mul(t2, 0.06))));
    let n = v3.norm(v3.cross(v3.sub(p1, p0), v3.sub(p2, p0)));
    if (v3.dot(n, d) < 0) n = v3.mul(n, -1);
    return n;
  };
  // nothing grows on the underside of the dome: it is open, the limbs show from below. The skirt's edge wanders: it
  // hangs low on some sides and lifts on others to show the stems
  const lowCut = (d) => { const h = Math.hypot(d[0], d[2]) || 1; return -0.46 + 0.34 * N(d[0] / h * 1.1 + 20, 3.3, d[2] / h * 1.1); };
  const LOW_CUT = -0.8;
  const randDir = (Q = R) => { for (;;) { const d = [Q() * 2 - 1, Q() * 2 - 1, Q() * 2 - 1], l = v3.len(d); if (l > 1 || l < 0.05) continue; const u = v3.mul(d, 1 / l); if (u[1] > lowCut(u)) return u; } };

  // ---- the wood
  const points = [];
  for (let i = 0; i < 1500; i++) { const d = randDir(); points.push(v3.add(C, v3.mul(d, radius(d) * (0.5 + 0.44 * Math.pow(R(), 0.6))))); }
  const trunks = [];
  const nT = 4;
  for (let i = 0; i < nT; i++) {
    const az = (i / nT) * Math.PI * 2 + 0.5 + R() * 0.7, tilt = (22 + R() * 30) * Math.PI / 180;
    const dir = [Math.sin(tilt) * Math.cos(az) + 0.12, Math.cos(tilt), Math.sin(tilt) * Math.sin(az)];
    trunks.push({ base: [Math.cos(az) * 0.2, -0.2, Math.sin(az) * 0.2], dir, len: 1.2 + R() * 0.8, wobble: 0.34, bend: [Math.cos(az) * 0.35, -0.1, Math.sin(az) * 0.35] });
  }
  const sk = grow({ seed, trunks, points, step: 0.22, influence: 2.4, kill: 0.4, maxNodes: 5200, iterations: 220, tipRadius: 0.007, trunkRadius: 0.27, pipeExp: 2.3, persist: 0.55,
    tropism: (p) => { const out = v3.norm([p[0] - C[0], 0, p[2] - C[2]]); return v3.add(v3.mul(out, 0.22), [0, -0.06, 0]); },
    gnarl: { amount: 0.24, refRadius: 0.16, scale: 0.75 } });
  // how deep a point sits in the crown (1 at the envelope, 0 at its centre), for baked shade
  const outer = (p) => { const d = v3.sub(p, C), l = v3.len(d) || 1; return l / radius(v3.mul(d, 1 / l)); };
  pohuTree = { R, N, A, H, C, radius, at, normalAt, randDir, sk, outer, LOW_CUT, lowCut, seed };
  return pohuTree;
}

function buildPohutukawa(lod) {
  const TR = pohutukawaTree(), { sk, C, at, normalAt, outer, N, lowCut } = TR, nodes = sk.nodes;
  const R = rng(900 + lod);                     // wood detail differs by level; the cards below use their own fixed stream
  const solid = new Geo(), cards = new Geo();
  const far = lod === 2, wood = far ? cards : solid;       // far: one draw, the wood rides in the cut-out material
  const KW = far ? 3 : -1;                                   // wood kind: bark near and mid, plain crown-lit colour far

  // ---- trunks and limbs (bark), thinner wood dropped with distance
  const W = [{ minR: 0.016, radial: (r) => Math.max(4, Math.min(12, Math.round(4 + r * 46))), every: (r) => (r < 0.035 ? 2 : 1) },
    { minR: 0.04, radial: (r) => Math.max(3, Math.min(7, Math.round(3 + r * 22))), every: () => 2 },
    { minR: 0.085, radial: () => 4, every: () => 3 }][lod];
  const shade = (p) => { const f = Math.min(1, outer(p)); return p[1] < 1.3 ? 0.36 + 0.2 * (1 - p[1] / 1.3) : 0.2 + 0.22 * f; };   // under the canopy the wood is in shade
  for (const ch of sk.chains) {
    let idx = ch.filter((i, k) => k === 0 || nodes[i].r >= W.minR * 0.75);
    if (idx.length < 2 || nodes[idx[1]].r < W.minR) continue;
    const ev = W.every(nodes[idx[1]].r);
    if (ev > 1) idx = idx.filter((i, k) => k === 0 || k === idx.length - 1 || k % ev === 0);
    const pts = idx.map((i) => nodes[i].p);
    const radii = idx.map((i, k) => (k === 0 ? nodes[idx[1]].r : nodes[i].r));
    for (let k = 0; k < idx.length; k++) if (pts[k][1] < 0.7) radii[k] *= 1 + 0.75 * Math.pow(Math.max(0, 0.7 - pts[k][1]) / 0.9, 1.5);   // buttressed foot
    const r0 = radii[1];
    const colAt = (k) => mulc(radii[k] > 0.05 ? POHU.bark : mixc(POHU.twig, POHU.bark, radii[k] / 0.05), 0.9 + 0.2 * R());
    tube(wood, pts, radii, W.radial(r0), far ? (k) => mulc(POHU.barkDark, 0.9) : colAt, (k) => [nodes[idx[k]].flex * 0.5, shade(pts[k]), 0, KW], null,
      { rep: Math.max(1, Math.round(r0 * 2 * Math.PI / 0.55)), vScale: 0.55, lumpy: lod === 0 ? 0.07 : 0, seed: idx[1], cap: radii[radii.length - 1] < 0.03 && lod < 2 });
  }
  if (far) for (let q = 0; q < wood.uv.length / 2; q++) { wood.uv[q * 2] = (CELL.solid[0] + CELL.solid[2]) / 2; wood.uv[q * 2 + 1] = (CELL.solid[1] + CELL.solid[3]) / 2; }

  // ---- aerial roots: brooms of fine reddish rootlets under a few old low limbs (flat ribbons; near and mid)
  if (!far) {
    const RR = rng(4242), cands = nodes.filter((n) => n.r > 0.05 && n.r < 0.16 && n.p[1] > 1.3 && n.p[1] < 2.6 && n.children.length === 1);
    const pick = cands.filter(() => RR() < 0.2).slice(0, 6);
    for (const n of pick) {
      const strands = lod === 0 ? 16 : 6, len = 0.35 + RR() * 0.6;
      for (let s = 0; s < strands; s++) {
        const a = RR() * 6.283, start = v3.add(n.p, [Math.cos(a) * n.r * 0.7, -n.r * 0.7, Math.sin(a) * n.r * 0.7]), l = len * (0.4 + RR() * 0.6), w = (lod === 0 ? 0.004 : 0.009);
        const side = [Math.cos(a + 1.57), 0, Math.sin(a + 1.57)], nn = [Math.cos(a), 0, Math.sin(a)];
        let p = start, d = [Math.cos(a) * 0.12, -1, Math.sin(a) * 0.12], prev = null;
        for (let k = 0; k <= 3; k++) {
          const c = mixc(POHU.root, POHU.rootTip, k / 3), ww = w * (1 - k / 4.5);
          const i0 = solid.v(v3.add(p, v3.mul(side, -ww)), nn, 0, 0, c, c, [0.3 + 0.2 * k, 0.6, 0.2, 0]), i1 = solid.v(v3.add(p, v3.mul(side, ww)), nn, 0, 0, c, c, [0.3 + 0.2 * k, 0.6, 0.2, 0]);
          if (prev) solid.quad(prev[0], prev[1], i1, i0);
          prev = [i0, i1];
          d = v3.norm(v3.add(d, [(RR() - 0.5) * 0.3, 0, (RR() - 0.5) * 0.3])); p = v3.add(p, v3.mul(d, l / 3));
        }
      }
    }
  }

  // ---- the dark heart of the crown: a lumpy closed dome just inside the leaves, open underneath. It is what stops
  // the sky showing through; the leaves sit on and around it.
  {
    const ico = icoSphere(far ? 2 : 3), G = far ? cards : solid, base = G.count, keep = [];
    const suv = [(CELL.solid[0] + CELL.solid[2]) / 2, (CELL.solid[1] + CELL.solid[3]) / 2];
    for (const d of ico.pos) {
      const lc = lowCut(d) + 0.1, h = Math.hypot(d[0], d[2]) || 1, k = Math.sqrt(Math.max(0, 1 - lc * lc));
      const dd = d[1] < lc ? [d[0] / h * k, lc, d[2] / h * k] : d;
      const p = at(dd, 0.5 + 0.1 * N(d[0] * 5, d[1] * 5, d[2] * 5)), n = normalAt(dd), sh = 0.8 + 0.4 * (0.5 + 0.5 * N(d[0] * 9 + 3, d[1] * 9, d[2] * 9));
      keep.push(d[1] >= lc);
      G.v(p, n, suv[0], suv[1], mulc(POHU.heart, sh), mulc(POHU.heart, sh * 0.8), [0.25, 0.55, 0, 3]);
    }
    for (let i = 0; i < ico.idx.length; i += 3) { const a = ico.idx[i], b = ico.idx[i + 1], c = ico.idx[i + 2]; if (keep[a] || keep[b] || keep[c]) G.idx.push(base + a, base + b, base + c); }
  }

  // ---- leaves: rosettes laid like shingles over the dome in three depths, with upright sprays breaking the outline;
  // a lining of rosettes under the heart so the canopy reads leafy from below
  const RC = rng(7001);
  const nLeaf = [14000, 4200, 860][lod], size = [0.125, 0.225, 0.47][lod], nLine = [1000, 320, 0][lod];
  const leafCol = (d, depthF) => {
    const m = 0.5 + 0.5 * N(d[0] * 2.3 + 11, d[1] * 2.3, d[2] * 2.3), j = RC();
    const c = mixc(mixc(POHU.leafA, POHU.leafB, m), POHU.leafC, j * j * 0.7);
    return mulc(c, (0.86 + 0.28 * RC()) * (1 - 0.18 * depthF));
  };
  const place = (inside) => {
    const d = TR.randDir(RC), layer = inside ? 3 : (RC() < 0.5 ? 0 : RC() < 0.6 ? 1 : 2);
    const depth = inside ? 0.6 + RC() * 0.12 : [RC() * 0.1 - 0.04, 0.12 + RC() * 0.14, 0.26 + RC() * 0.16][layer];
    let n = normalAt(d);
    const p = at(d, depth), up = inside ? 0.35 : [1, 0.74, 0.5][layer];
    if (inside) n = v3.mul(n, -1);
    // the skirt hangs: near the lower edge the rosettes tip outward and down
    const hang = Math.max(0, (-d[1] - 0.05) / 0.5);
    const tilt = v3.norm(v3.add(v3.add(n, [(RC() - 0.5) * 1.1, (RC() - 0.5) * 0.8 - hang * 0.5, (RC() - 0.5) * 1.1]), [0, inside ? 0 : 0.25 * (1 - hang), 0]));
    const s = size * (0.78 + 0.5 * RC()) * (inside ? 1.25 : 1);
    const ao = inside ? 0.3 : up * (0.8 + 0.2 * Math.min(1, (p[1] - 1.2) / 2.5));
    const nl = v3.norm(v3.add(v3.mul(n, 0.7), v3.mul(tilt, 0.3)));
    const flex = Math.min(1, 0.45 + 0.4 * (p[1] / TR.H));
    const cT = leafCol(d, inside ? 1.6 : layer / 2), cU = mixc(cT, POHU.felt, 0.5);
    if (!inside && layer < 2 && RC() < (layer === 0 ? 0.42 : 0.25)) {
      // an upright spray, seen from the side: it stands on the surface and breaks the silhouette
      const upv = v3.norm(v3.add(tilt, [0, 0.3, 0])), ax = v3.norm(v3.cross(upv, v3.norm([RC() - 0.5, RC() - 0.5, RC() - 0.5])));
      card(cards, v3.add(p, v3.mul(upv, s * 0.75)), ax, upv, s * 0.95, s * 0.95, RC() < 0.5 ? CELL.sprayA : CELL.sprayB, nl, cT, cT, [flex, ao, 0.22, 3], 0, RC() < 0.5);
    } else {
      const ax = v3.perp(tilt), ax2 = v3.rot(ax, tilt, RC() * 6.283), ay = v3.cross(tilt, ax2);
      card(cards, p, ax2, ay, s, s, RC() < 0.5 ? CELL.rosetteA : CELL.rosetteB, nl, cT, cU, [flex, ao, 0.22, 3], 0, RC() < 0.5);
    }
  };
  for (let i = 0; i < nLeaf; i++) place(false);
  for (let i = 0; i < nLine; i++) place(true);

  // ---- flowers: groups of stamen brushes on the outer shell, thick in some parts of the crown and thin in others
  const RF = rng(8111);
  const nFl = [1260, 445, 154][lod], fs = [.076, .114, .164][lod];
  let made = 0, guard = 0;
  while (made < nFl && guard++ < nFl * 12) {
    const d = TR.randDir(RF);
    if (d[1] < -0.25) continue;
    const patch = 0.5 + 0.5 * N(d[0] * 1.7 + 40, d[1] * 1.7 + 7, d[2] * 1.7);
    const f = Math.min(1, Math.max(0, (patch - 0.4) * 4)) * (0.3 + 0.7 * Math.min(1, Math.max(0, (d[1] + 0.15) / 0.6)));
    if (RF() > 0.014 + 0.986 * f) continue;
    const n = normalAt(d), upv = v3.norm(v3.add(n, [(RF() - 0.5) * 0.5, 0.35 + (RF() - 0.5) * 0.3, (RF() - 0.5) * 0.5]));
    const p = at(d, -0.05 - RF() * 0.05), s = fs * (0.8 + 0.45 * RF());
    const red = mulc(mixc(POHU.red0, mixc(POHU.red1, POHU.red2, RF()), 0.35 + 0.65 * RF()), 0.8 + 0.3 * RF());
    const ap = [Math.min(1, 0.5 + 0.4 * (p[1] / TR.H)), 1, 0.7, 2], nl = v3.norm(v3.add(v3.mul(n, 0.75), v3.mul(upv, 0.25)));
    const ax = v3.rot(v3.perp(upv), upv, RF() * 6.283), ay = v3.cross(upv, ax);
    card(cards, v3.add(p, v3.mul(upv, s * 0.32)), ax, ay, s, s, CELL.brushTop, nl, red, POHU.gold, ap, 0, RF() < 0.5);
    if (lod < 2) card(cards, v3.add(p, v3.mul(upv, s * 0.42)), ax, upv, s, s * 0.5, RF() < 0.5 ? CELL.brushSideA : CELL.brushSideB, nl, red, POHU.gold, ap, 0, RF() < 0.5);
    made++;
  }
  return far ? { card: cards } : { solid, card: cards };
}

export const SPECIES = {
  pohutukawa: {
    build: buildPohutukawa,
    radius: 4.6, height: 5.8,            // bounds at scale 1 (metres)
    lod: [11, 32], lodLow: [0, 12],
    // the garden's trees are young (the old ones were about 5 m across); the banks' are older and lean over the water
    sizeAt: (x, z) => (z < 27.5 ? 0.64 : .60 + .105*Math.sin(x*1.74+z*.95)),      // camera distance (to the crown's near side) where near gives way to mid, mid to far
    // the camera's path may pass under the crown but not through it or the stems
    hit: (dx, dy, dz) => (dx * dx + dz * dz < 0.9 && dy < 2.2) || (((dx - 0.45) * (dx - 0.45) + dz * dz) / (4.4 * 4.4) + ((dy - 2.95) * (dy - 2.95)) / (dy > 2.95 ? 3.0 * 3.0 : 1.75 * 1.75) < 1),
  },
};
