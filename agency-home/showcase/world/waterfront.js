// The water's edge as architecture: the jetty, its concrete landing and the path up to the lawn, in the pavilion's
// language (dark timber, weathered hardwood, board-formed concrete, a little stainless, warm low light).
//
// Everything here is one mesh and one material (one draw, plus one each in the water's mirror and the shadow pass):
//   - decking: individual hardwood boards with gaps, each with its own grain offset, tone and tiny tilt, fixed with
//     two stainless screws at every joist; fascia boards on the edges and the end
//   - structure you can see from the water: joists, bearers bolted to round timber piles, piles to the seabed with
//     metal caps, darker and greener toward the tide line
//   - a boarding ladder with hoop handrails, two horn cleats, a slatted bench on the outer piles
//   - a warm LED strip tucked under each edge (soft by day, brighter toward dusk)
//   - a board-formed concrete landing level with the deck (the lawn is at deck height here, so there are no steps to
//     climb: the landing bridges the beach), large concrete pavers set in the lawn, then timber boards up the path,
//     with low square bollard lights that throw their light down
// Timber grain and concrete come from textures the page already ships (/pavilion/assets: cedar, charred,
// concrete_wall_006); they are used as grain (brightness) only, the colour is set here.
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';
const { Fn, attribute, varying, vec3, float, mix, smoothstep, step, texture, uv, positionWorld, normalWorld, dot, fract, abs, mx_noise_float } = THREE.TSL;

const lin = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
const mulc = (c, s) => [c[0] * s, c[1] * s, c[2] * s];
// material ids (aM.x): 0 weathered hardwood (cedar grain), 1 dark timber (charred grain), 2 concrete, 3 plain (metal), 4 light
const DECK = 0, DARK = 1, CONC = 2, PLAIN = 3, LIGHT = 4;

class Geo {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.am = []; this.idx = []; }
  get count() { return this.pos.length / 3; }
  v(p, n, u, w, c, m) { this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.uv.push(u, w); this.col.push(c[0], c[1], c[2]); this.am.push(m[0], m[1], m[2]); return this.count - 1; }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
}
let seed = 20261;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/**
 * a box with its long (grain) axis along unit vector U, its other horizontal axis along V, and Y up.
 * c: centre; h: half sizes [along U, up, along V]; col: tint; m: [material id, roughness, metalness];
 * grain: metres of timber one texture repeat covers along the grain.
 */
function box(G, c, U, V, h, col, m, grain = 1.3, sideShade = 0.62) {
  const Y = [0, 1, 0], ou = rnd() * 7, ov = rnd() * 7, k = 1 / grain;
  if (U[2] * V[0] - U[0] * V[2] > 0) V = [-V[0], 0, -V[2]];        // keep U x V pointing down, so every face winds outward
  const P = (a, b, d) => [c[0] + U[0] * a + V[0] * d, c[1] + b, c[2] + U[2] * a + V[2] * d];
  const face = (n, pts, uvs, shade) => { const cc = mulc(col, shade); const i = pts.map((p, q) => G.v(p, n, uvs[q][0], uvs[q][1], cc, m)); G.quad(i[0], i[1], i[2], i[3]); };
  const [hu, hy, hv] = h, neg = (a) => [-a[0], -a[1], -a[2]];
  // top and bottom: grain along U
  face(Y, [P(-hu, hy, hv), P(hu, hy, hv), P(hu, hy, -hv), P(-hu, hy, -hv)], [[ou - hu * k, ov + hv * k], [ou + hu * k, ov + hv * k], [ou + hu * k, ov - hv * k], [ou - hu * k, ov - hv * k]], 1);
  face(neg(Y), [P(-hu, -hy, -hv), P(hu, -hy, -hv), P(hu, -hy, hv), P(-hu, -hy, hv)], [[ou - hu * k, ov], [ou + hu * k, ov], [ou + hu * k, ov + 2 * hv * k], [ou - hu * k, ov + 2 * hv * k]], sideShade * 0.8);
  // long sides (facing +V and -V): grain along U
  face(V, [P(-hu, -hy, hv), P(hu, -hy, hv), P(hu, hy, hv), P(-hu, hy, hv)], [[ou - hu * k, ov + 0.3], [ou + hu * k, ov + 0.3], [ou + hu * k, ov + 0.3 + 2 * hy * k], [ou - hu * k, ov + 0.3 + 2 * hy * k]], sideShade);
  face(neg(V), [P(hu, -hy, -hv), P(-hu, -hy, -hv), P(-hu, hy, -hv), P(hu, hy, -hv)], [[ou + hu * k, ov + 0.6], [ou - hu * k, ov + 0.6], [ou - hu * k, ov + 0.6 + 2 * hy * k], [ou + hu * k, ov + 0.6 + 2 * hy * k]], sideShade);
  // ends (end grain: a small patch of the texture, darker)
  face(U, [P(hu, -hy, hv), P(hu, -hy, -hv), P(hu, hy, -hv), P(hu, hy, hv)], [[ou, ov], [ou + 0.03, ov], [ou + 0.03, ov + 0.03], [ou, ov + 0.03]], sideShade * 0.85);
  face(neg(U), [P(-hu, -hy, -hv), P(-hu, -hy, hv), P(-hu, hy, hv), P(-hu, hy, -hv)], [[ou, ov], [ou + 0.03, ov], [ou + 0.03, ov + 0.03], [ou, ov + 0.03]], sideShade * 0.85);
}
/** an upright cylinder (a pile): grain runs up it; col(y) gives the tint at height y */
function pile(G, x, z, y0, y1, r0, r1, sides, col, m, rings = 6) {
  const base = G.count, tw = rnd() * 6.28, ou = rnd() * 5;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, y = y0 + (y1 - y0) * t, r = r0 + (r1 - r0) * t, c = col(y);
    for (let j = 0; j <= sides; j++) { const a = tw + (j / sides) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); G.v([x + ca * r, y, z + sa * r], [ca, 0, sa], ou + y / 1.3, (j / sides) * 0.55, c, m); }
  }
  const row = sides + 1;
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const a = base + i * row + j, c = a + row; G.idx.push(a, c, a + 1, a + 1, c, c + 1); }
}
/** a flat disc facing up (pile tops, caps, screw heads) */
function disc(G, x, y, z, r, sides, col, m) {
  const c = G.v([x, y, z], [0, 1, 0], 0.5, 0.5, col, m), first = G.count;
  for (let j = 0; j < sides; j++) { const a = (j / sides) * Math.PI * 2; G.v([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [0, 1, 0], 0.5 + Math.cos(a) * 0.02, 0.5 + Math.sin(a) * 0.02, col, m); }
  for (let j = 0; j < sides; j++) G.idx.push(c, first + ((j + 1) % sides), first + j);
}
/** a round tube along a list of points (ladder rails, cleat horns) */
function tube(G, pts, r, sides, col, m) {
  const n = pts.length, base = G.count, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let N = null;
  for (let i = 0; i < n; i++) {
    const T = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
    if (!N) N = norm(cross(T, Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    N = norm(sub(N, [T[0] * (N[0] * T[0] + N[1] * T[1] + N[2] * T[2]), T[1] * (N[0] * T[0] + N[1] * T[1] + N[2] * T[2]), T[2] * (N[0] * T[0] + N[1] * T[1] + N[2] * T[2])]));
    const B = cross(N, T);
    for (let j = 0; j <= sides; j++) { const a = (j / sides) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), nn = [N[0] * ca + B[0] * sa, N[1] * ca + B[1] * sa, N[2] * ca + B[2] * sa]; G.v([pts[i][0] + nn[0] * r, pts[i][1] + nn[1] * r, pts[i][2] + nn[2] * r], nn, j / sides, i / n, col, m); }
  }
  const row = sides + 1;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const a = base + i * row + j, c = a + row; G.idx.push(a, c, a + 1, a + 1, c, c + 1); }
}

/**
 * groundFn(x, z): the land's height; rig: the time-of-day rig; wl: water level; pathX(z): the lawn path's line.
 * Returns a Group holding the one mesh.
 */
export function buildWaterfront({ groundFn, rig, wl, pathX, low = false }) {
  seed = 20261;
  const G = new Geo();
  const DT = wl + 0.36;                                  // deck top
  // the jetty's own frame: origin where the deck meets the landing, +z out to sea along the camera's line
  const O = [pathX(32.6) - 0.04, 32.6], A = (() => { const dx = -0.5, dz = 6.8, l = Math.hypot(dx, dz); return [dx / l, dz / l]; })(), X = [A[1], -A[0]];
  const W = (lx, y, lz) => [O[0] + X[0] * lx + A[0] * lz, y, O[1] + X[1] * lx + A[1] * lz];
  const Ux = [X[0], 0, X[1]], Uz = [A[0], 0, A[1]];
  const LEN = 6.8, HW = 1.1;                             // deck length and half width (2.2 m wide)

  const C = {
    deck: lin(0x8b7b69), deckWarm: lin(0x917a63), deckGrey: lin(0x88807a), dark: lin(0x3a2f28), pileTop: lin(0x4a3c31), tide: lin(0x2a2f22), weed: lin(0x3c4a2a), shell: lin(0x8a877c),
    steel: lin(0xb9bcbc), cap: lin(0x5a5e5c), conc: lin(0xa9a69d), bronze: lin(0x2b2622), lamp: lin(0xffc98a),
  };
  const M = { deck: [DECK, 0.78, 0], dark: [DARK, 0.86, 0], conc: [CONC, 0.9, 0], steel: [PLAIN, 0.32, 0.9], cap: [PLAIN, 0.5, 0.75], bronze: [PLAIN, 0.45, 0.7], light: [LIGHT, 0.4, 0] };

  // ---- decking boards across the jetty, 140 x 32 mm with 6 mm gaps
  const BW = 0.14, GAP = 0.006, joistX = [-0.92, -0.31, 0.31, 0.92];
  for (let z = BW / 2 + 0.004; z < LEN - BW / 2; z += BW + GAP) {
    const tone = rnd(), col = mulc(tone < 0.33 ? C.deckWarm : tone < 0.66 ? C.deck : C.deckGrey, 0.9 + 0.2 * rnd());
    const over = (rnd() - 0.5) * 0.008, dy = (rnd() - 0.5) * 0.003;
    box(G, W(over, DT - 0.016 + dy, z), Ux, Uz, [HW + 0.012, 0.016, BW / 2], col, M.deck, 1.5);
    if (!low) for (const jx of joistX) for (const dz of [-0.035, 0.035]) disc(G, ...W(jx + (rnd() - 0.5) * 0.004, DT + dy + 0.0012, z + dz), 0.0048, 6, C.steel, M.steel);
  }
  // fascia boards down both edges and across the end; joists and bearers beneath
  for (const s of [-1, 1]) box(G, W(s * (HW + 0.034), DT - 0.115, LEN / 2), Uz, Ux, [LEN / 2 + 0.02, 0.095, 0.02], mulc(C.deck, 0.82), M.deck, 1.5, 0.9);
  box(G, W(0, DT - 0.115, LEN + 0.02), Ux, Uz, [HW + 0.054, 0.095, 0.02], mulc(C.deck, 0.8), M.deck, 1.5, 0.9);
  for (const jx of joistX) box(G, W(jx, DT - 0.127, LEN / 2), Uz, Ux, [LEN / 2, 0.095, 0.0225], C.dark, M.dark, 1.2);
  const pileZ = [0.75, 2.75, 4.75, 6.45];
  for (const pz of pileZ) for (const dz of [-0.07, 0.07]) box(G, W(0, DT - 0.32, pz + dz), Ux, Uz, [HW + 0.3, 0.095, 0.0225], C.dark, M.dark, 1.2);

  // ---- piles: round hardwood to the seabed, metal-capped, stained toward the tide line
  const pileCol = (y) => {
    const h = y - wl;
    if (h > 0.5) return mulc(C.pileTop, 0.95 + 0.1 * rnd());
    if (h > 0.12) return mulc(C.pileTop, 0.6 + 0.35 * (h - 0.12) / 0.38);          // damp
    if (h > -0.12) return [C.shell[0] * 0.55, C.shell[1] * 0.55, C.shell[2] * 0.5];   // the pale shell band at the tide line
    return h > -0.7 ? C.weed : C.tide;
  };
  const piles = [];
  pileZ.forEach((pz, i) => { for (const s of [-1, 1]) piles.push([s * (HW + 0.2), pz, i === pileZ.length - 1 ? 0.78 : i === 0 ? 0.0 : 0.42]); });
  for (const [lx, lz, up] of piles) {
    const p = W(lx, 0, lz), bed = Math.min(groundFn(p[0], p[2]), wl - 0.3) - 0.25, top = up > 0 ? DT + up : DT - 0.02;
    pile(G, p[0], p[2], bed, top, 0.125, 0.11, low ? 8 : 12, pileCol, M.dark, 7);
    if (up > 0) {
      pile(G, p[0], p[2], top, top + 0.045, 0.122, 0.118, low ? 8 : 12, () => C.cap, M.cap, 1);
      disc(G, p[0], top + 0.045, p[2], 0.118, low ? 8 : 12, C.cap, M.cap);
    }
    // bolt heads where the bearers clamp the pile
    for (const dz of [-0.095, 0.095]) { const q = W(lx - Math.sign(lx) * 0.0, DT - 0.32, lz + dz); disc(G, q[0], q[1] + 0.097, q[2], 0.016, 6, C.steel, M.steel); }
  }

  // ---- warm LED strip under each edge, facing down and out
  for (const s of [-1, 1]) box(G, W(s * (HW + 0.004), DT - 0.222, LEN / 2), Uz, Ux, [LEN / 2 - 0.1, 0.006, 0.012], C.lamp, M.light, 1, 1);

  // ---- boarding ladder on the left near the end: two stainless rails hooped over the edge, four rungs
  {
    const lz0 = LEN - 1.25, ex = -(HW + 0.075);
    for (const dz of [0, 0.42]) {
      const pts = [];
      pts.push(W(ex + 0.42, DT, lz0 + dz));
      for (let i = 0; i <= 8; i++) { const a = Math.PI * (i / 8); pts.push(W(ex + 0.21 + Math.cos(a) * 0.21, DT + 0.62 + Math.sin(a) * 0.21, lz0 + dz)); }
      pts.push(W(ex, wl - 0.95, lz0 + dz));
      tube(G, pts, 0.017, low ? 5 : 8, C.steel, M.steel);
    }
    for (let k = 0; k < 4; k++) { const y = DT - 0.24 - k * 0.27; tube(G, [W(ex, y, lz0), W(ex, y, lz0 + 0.42)], 0.014, low ? 5 : 7, C.steel, M.steel); }
  }
  // ---- two horn cleats on the edge boards
  for (const [lx, lz] of [[HW - 0.13, LEN - 0.9], [HW - 0.13, 3.6]]) {
    for (const dz of [-0.045, 0.045]) pile(G, ...((p) => [p[0], p[2]])(W(lx, 0, lz + dz)), DT, DT + 0.045, 0.014, 0.011, 6, () => C.steel, M.steel, 1);
    tube(G, [W(lx, DT + 0.05, lz - 0.13), W(lx, DT + 0.052, lz - 0.07), W(lx, DT + 0.052, lz + 0.07), W(lx, DT + 0.05, lz + 0.13)], 0.011, 6, C.steel, M.steel);
  }
  // ---- a slatted bench between the outer right-hand piles (dark battens, as the house)
  if (!low) {
    const bz = (pileZ[2] + pileZ[3]) / 2, bx = HW - 0.3, by = DT + 0.43;
    for (let k = 0; k < 5; k++) box(G, W(bx - 0.19 + k * 0.095, by, bz), Uz, Ux, [0.78, 0.019, 0.04], C.dark, M.dark, 1.2, 0.8);
    for (const dz of [-0.6, 0.6]) { box(G, W(bx, by - 0.2, bz + dz), Ux, Uz, [0.2, 0.18, 0.022], C.dark, M.dark, 1.2); }
  }

  // ---- the landing: board-formed concrete, level with the deck, bridging the beach to the lawn (a shadow gap under
  // its edge), then two large pavers in the lawn and the timber boards of the path
  {
    const z0 = -2.3, z1 = -0.012, hw = 1.42;
    box(G, W(0, DT - 0.07, (z0 + z1) / 2), Ux, Uz, [hw, 0.07, (z1 - z0) / 2], C.conc, M.conc, 1.6, 0.92);
    // saw-cut joints across the slab and a dark threshold where the boards meet it
    for (const jz of [-0.78, -1.54]) box(G, W(0, DT + 0.0004, jz), Ux, Uz, [hw, 0.0006, 0.004], mulc(C.conc, 0.35), M.conc, 1.6, 1);
    box(G, W(0, DT + 0.001, -0.03), Ux, Uz, [HW + 0.03, 0.0015, 0.02], C.bronze, M.bronze, 1, 1);
    // the wall under it, set back 70 mm so the slab floats; it stands on the beach
    const wy0 = wl - 0.5;
    box(G, W(0, (DT - 0.14 + wy0) / 2, (z0 + z1) / 2 - 0.02), Ux, Uz, [hw - 0.07, (DT - 0.14 - wy0) / 2, (z1 - z0) / 2 - 0.09], mulc(C.conc, 0.86), M.conc, 1.6, 0.92);
    for (const [zc, d, hw2] of [[-3.25, 0.8, 1.2], [-4.2, 0.8, 1.2]]) {
      const p = W(0, 0, zc), gy = Math.max(DT - 0.09, ...[[0, 0], [-hw2, -d / 2], [hw2, -d / 2], [-hw2, d / 2], [hw2, d / 2]].map(([ax, az]) => { const q = W(ax, 0, zc + az); return groundFn(q[0], q[2]); })) + 0.035;
      box(G, [p[0], gy - 0.03, p[2]], Ux, Uz, [hw2, 0.045, d / 2], mulc(C.conc, 0.97), M.conc, 1.6, 0.9);
    }
  }
  // the path boards up through the garden (three boards to each step of the path)
  for (let z = 27.3; z >= 23.4; z -= 0.78) {
    const x = pathX(z), y = groundFn(x, z);
    const yaw = Math.atan2(pathX(z - 0.5) - pathX(z + 0.5), -1.0) + (rnd() - 0.5) * 0.03, U = [Math.cos(yaw), 0, -Math.sin(yaw)], V = [Math.sin(yaw), 0, Math.cos(yaw)];
    for (let k = -1; k <= 1; k++) box(G, [x + V[0] * k * 0.146, y + 0.028, z + V[2] * k * 0.146], U, V, [0.82, 0.03, 0.07], mulc(k ? C.deck : C.deckWarm, 0.84 + 0.28 * rnd()), M.deck, 1.5);
  }
  // Honed stepping stones from the timber walk to the lawn. Sample all
  // four corners on the curved path. Each stone sits on a recessed bed
  // that extends into the swale rather than hovering at the low edge.
  for (let i=0; i<17; i++) {
    const z=22.63-i*.697, x=pathX(z);
    const yaw=Math.atan(pathX(z+.5)-pathX(z-.5));
    const U=[Math.cos(yaw),0,-Math.sin(yaw)], V=[Math.sin(yaw),0,Math.cos(yaw)];
    const hw=.683, hd=.262;
    const samples=[groundFn(x,z)];
    for (const a of [-hw,hw]) for(const b of [-hd,hd]) {
      samples.push(groundFn(x+a*U[0]+b*V[0],z+a*U[2]+b*V[2]));
    }
    const y=Math.max(...samples)+.018, floor=Math.min(...samples)-.12;
    box(G,[x,(y+floor)/2-.024,z],U,V,[hw-.022,(y-floor)/2,hd-.015],mulc(C.conc,.47),M.conc,1.25,.84);
    box(G,[x,y-.019,z],U,V,[hw,.019,hd],mulc(C.conc,.87+.105*rnd()),M.conc,1.25,.82);
  }
  // ---- low square bollard lights beside the landing and the path: dark bronze, a slot of warm light facing down the path
  const bollards = [[-1.62, -0.35], [1.62, -0.35], [-1.45, -3.7], [1.45, -3.7]].map(([lx, lz]) => W(lx, 0, lz)).concat([[pathX(26.1) - 1.05, 0, 26.1], [pathX(24.2) + 1.05, 0, 24.2]]);
  for (const [s,z] of [[-1,21],[1,18.3],[-1,15.5],[1,12.7]]) bollards.push([pathX(z)+s*.855,0,z]);
  for (const b of bollards) {
    const gy = Math.max(groundFn(b[0], b[2]), wl + 0.05), h = 0.46;
    box(G, [b[0], gy + h / 2, b[2]], Ux, Uz, [0.045, h / 2, 0.045], C.bronze, M.bronze, 1, 1);
    box(G, [b[0], gy + h - 0.075, b[2]], Ux, Uz, [0.047, 0.012, 0.047], C.lamp, M.light, 1, 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(G.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(G.nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(G.uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(G.col, 3));
  geo.setAttribute('aM', new THREE.Float32BufferAttribute(G.am, 3));
  geo.setIndex(G.count > 65535 ? new THREE.Uint32BufferAttribute(G.idx, 1) : new THREE.Uint16BufferAttribute(G.idx, 1));
  geo.computeBoundingSphere();

  // ---- one material: grain from three textures the page already ships, picked by the vertex's material id
  const TL = new THREE.TextureLoader(), load = (n) => { const t = TL.load('/pavilion/assets/' + n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const cedar = load('cedar.webp'), charred = load('charred.webp'), conc = load('concrete_wall_006.webp');
  const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0 });
  mat.name = 'waterfront';
  const aM = attribute('aM', 'vec3'), vM = varying(aM), vC = varying(attribute('color', 'vec3'));
  const lum = (c) => dot(c, vec3(0.2126, 0.7152, 0.0722));
  const id = vM.x, w0 = float(1.0).sub(step(0.5, id)), w1 = step(0.5, id).mul(float(1.0).sub(step(1.5, id))), w2 = step(1.5, id).mul(float(1.0).sub(step(2.5, id))), isLight = step(3.5, id);
  mat.colorNode = Fn(() => {
    const q = uv();
    // grain as brightness about 1 (cedar mean 0.30, charred 0.034, concrete 0.087 in linear light)
    const g0 = lum(texture(cedar, q).rgb).div(0.3), g1 = lum(texture(charred, q).rgb).div(0.034), g2 = lum(texture(conc, q).rgb).div(0.087);
    // weathering on the hardwood: silvered where the sun and salt reach, a little green in the damp
    const wea = mx_noise_float(positionWorld.mul(vec3(1.7, 3.0, 1.7))).mul(0.5).add(0.5);
    const deckC = mix(vC, vec3(lum(vC)).mul(vec3(1.02, 1.0, 0.97)), wea.mul(0.45)).mul(mix(float(1.0), g0, 0.85));
    // board-formed concrete: the marks of the formwork boards on the faces, fine pitting from the texture
    const seam = smoothstep(0.03, 0.0, abs(fract(positionWorld.y.div(0.145)).sub(0.5))).mul(float(1.0).sub(abs(normalWorld.y)));
    const concC = vC.mul(mix(float(1.0), g2, 0.95)).mul(float(1.0).sub(seam.mul(0.25)));
    let c = deckC.mul(w0).add(vC.mul(mix(float(1.0), g1, 0.8)).mul(w1)).add(concC.mul(w2)).add(vC.mul(step(2.5, id)));
    // wet and darker toward the tide line (timber and concrete, not the lights)
    const wet = smoothstep(wl + 0.3, wl + 0.02, positionWorld.y).mul(float(1.0).sub(isLight));
    c = mix(c, c.mul(0.5), wet);
    return c;
  })();
  mat.roughnessNode = mix(vM.y, float(0.3), smoothstep(wl + 0.3, wl + 0.02, positionWorld.y).mul(0.7));
  mat.metalnessNode = vM.z;
  mat.emissiveNode = vC.mul(isLight).mul(float(0.9).add(rig.u.dusk.mul(3.2)).add(float(1.0).sub(rig.u.day).mul(2.0)));

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'waterfront-jetty'; mesh.castShadow = !low; mesh.receiveShadow = true; mesh.frustumCulled = false;
  const group = new THREE.Group(); group.name = 'waterfront'; group.add(mesh);
  return { group, tris: G.idx.length / 3, deckTop: DT };
}
