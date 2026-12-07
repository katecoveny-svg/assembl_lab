// assembl lab · Auckland fireworks: the show. A made-up five-minute programme (NOT the official one), built once from a
// seed so play, pause and scrub always land on the same picture. Pure JS: no DOM, no three.js.
//
// Everything is a particle with a closed-form path, so the vertex shader can place it for any time t without a
// simulation step:  p(t) = origin + (v0 - vt) * (1 - e^(-k a)) / k + vt * a,   vt = wind + (0, -g * grav / k, 0),
// a = t - birth. k is air drag (1/s); burst stars have high drag, which is why a shell opens fast and then hangs.
//
// Two particle classes: STARS (drawn with a short trail of earlier positions) and DUST (single points: the glitter a
// willow leaves behind, comet tails, crackle, the fall from the tower). Stride 22 floats, see FIELDS.
import { TOWER } from './spots.mjs';

export const DURATION = 300;      // seconds
export const MIDNIGHT = 10;       // the countdown runs 0..10 s
export const CHUNK = 6;           // particles are grouped by birth time so only the live groups are drawn
export const STRIDE = 22;
export const FIELDS = { origin: 0, vel: 3, time: 6, col1: 8, col2: 11, phys: 14, kind: 18, parent: 20 };
export const KIND = { star: 0, glitter: 1, strobe: 2, ember: 3, flash: 4, comet: 5 };
const G = 9.81;

// pyrotechnic colours, saturated linear RGB (strontium crimson, sodium gold, barium emerald, violet, titanium silver)
export const COL = {
  white: [1.0, 0.96, 0.88], silver: [0.84, 0.92, 1.0], gold: [1.0, 0.68, 0.14], amber: [1.0, 0.46, 0.08], char: [0.95, 0.30, 0.05],
  red: [1.0, 0.05, 0.09], green: [0.06, 1.0, 0.34], blue: [0.12, 0.36, 1.0], purple: [0.58, 0.10, 1.0], pink: [1.0, 0.14, 0.48],
  aqua: [0.08, 0.92, 0.86], lemon: [1.0, 0.92, 0.18], orange: [1.0, 0.34, 0.05], rose: [0.95, 0.32, 0.46],
};
const mul = (c, s) => [c[0] * s, c[1] * s, c[2] * s];

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

class Bank { // growable Float32 store for one chunk of one class
  constructor() { this.a = new Float32Array(STRIDE * 1024); this.n = 0; this.maxLife = 0; }
  push(o, v, birth, life, c1, c2, drag, grav, size, trail, kind, seed, pAge = 0, pDrag = 1) {
    if ((this.n + 1) * STRIDE > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; }
    const a = this.a, i = this.n++ * STRIDE;
    a[i] = o[0]; a[i + 1] = o[1]; a[i + 2] = o[2]; a[i + 3] = v[0]; a[i + 4] = v[1]; a[i + 5] = v[2]; a[i + 6] = birth; a[i + 7] = life;
    a[i + 8] = c1[0]; a[i + 9] = c1[1]; a[i + 10] = c1[2]; a[i + 11] = c2[0]; a[i + 12] = c2[1]; a[i + 13] = c2[2];
    a[i + 14] = drag; a[i + 15] = grav; a[i + 16] = size; a[i + 17] = trail; a[i + 18] = kind; a[i + 19] = seed; a[i + 20] = pAge; a[i + 21] = pDrag;
    if (life > this.maxLife) this.maxLife = life;
  }
}

// where a particle is `age` seconds after birth, in still air (wind is added in the shader)
export function pathAt(o, v, drag, grav, age) {
  const e = (1 - Math.exp(-drag * age)) / drag, vy = -G * grav / drag;
  return [o[0] + v[0] * e, o[1] + (v[1] - vy) * e + vy * age, o[2] + v[2] * e];
}
function sphere(r) { const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u); return [s * Math.cos(a), u, s * Math.sin(a)]; }
// even points on a sphere (Fibonacci), jittered a little: real shells are packed, not random
function fib(i, n, r, jitter = 0.32) { const y = 1 - 2 * (i + 0.5) / n, s = Math.sqrt(1 - y * y), a = i * 2.39996323 + (r() - 0.5) * jitter; return [s * Math.cos(a), y, s * Math.sin(a)]; }

/**
 * Build the show.
 * @param {{ barges?: boolean, density?: number, seed?: number }} o  density scales star counts (1 desktop, about 0.5 phones)
 */
export function buildShow({ barges = true, density = 1, seed = 20261231 } = {}) {
  const r = rng(seed), stars = [], dust = [], bursts = [], sounds = [], smoke = [];
  const bank = (set, t) => { const i = Math.max(0, Math.floor(t / CHUNK)); return set[i] || (set[i] = new Bank()); };
  const N = (n) => Math.max(4, Math.round(n * density));
  const base = TOWER.ground, tx = TOWER.x, tz = TOWER.z;
  const star = (o, v, t, life, c1, c2, drag, grav, size, trail, kind = KIND.star, pAge = 0, pDrag = 1) => bank(stars, t).push(o, v, t, life, c1, c2, drag, grav, size, trail, kind, r(), pAge, pDrag);
  const mote = (o, v, t, life, c1, c2, drag, grav, size, kind = KIND.ember, pAge = 0, pDrag = 1) => bank(dust, t).push(o, v, t, life, c1, c2, drag, grav, size, 0, kind, r(), pAge, pDrag);
  const flash = (o, t, c, power) => { bank(dust, t).push(o, [0, 0, 0], t, 0.11, mul(c, 1.25 * power), mul(c, 0.45), 1, 0, 14 * Math.sqrt(power), 0, KIND.flash, r()); bursts.push({ t, x: o[0], y: o[1], z: o[2], c, power }); };
  const puff = (o, t, size, n = 2) => { for (let i = 0; i < n; i++) smoke.push({ t: t + r() * 0.4, x: o[0] + (r() - 0.5) * size, y: o[1] + (r() - 0.5) * size * 0.6, z: o[2] + (r() - 0.5) * size, size: size * (0.75 + r() * 0.65), life: 28 + r() * 24, seed: r() }); };
  const sound = (kind, t, o, size) => sounds.push({ kind, t, x: o[0], y: o[1], z: o[2], size });

  // a tail of dust along a moving particle's path
  function tail(o, v, t, life, drag, grav, col, every, size, hang = 0.85, kind = KIND.ember, from = 0) {
    for (let a = from + r() * every; a < life; a += every * (0.6 + r() * 0.8)) {
      const p = pathAt(o, v, drag, grav, a), j = sphere(r);
      mote(p, [j[0] * 1.4, j[1] * 1.4 - 1, j[2] * 1.4], t + a, hang * (0.5 + r()), mul(col, 0.65 + r() * 0.45), mul(COL.char, 0.18), 1.6, 0.35, size, kind, a, drag);
    }
  }

  // ------------------------------------------------------------------------------------------ aerial shells
  // style: peony | chrys | willow | kamuro | ring | crackle | strobe | palm | crossette | pistil | brocade
  function shell(t, o, style, c, R = 100, opt = {}) {
    if (t >= DURATION - 1.2) return;
    const c2 = opt.c2 || c, big = R / 100;
    flash(o, t, style === 'willow' || style === 'kamuro' || style === 'brocade' ? COL.gold : c, 0.45 + big * 0.6);
    puff(o, t, R * 0.58, style === 'kamuro' ? 3 : 2); sound('boom', t, o, big);
    const drag = 1.15, v0 = R * drag;
    if (style === 'peony' || style === 'chrys' || style === 'pistil') {
      const n = N(style === 'chrys' ? 145 * big : 170 * big), life = 2.7 + big * 0.85;
      for (let i = 0; i < n; i++) {
        const d = fib(i, n, r), s = v0 * (0.96 + r() * 0.08);
        star(o, [d[0] * s, d[1] * s, d[2] * s], t, life * (0.86 + r() * 0.2), mul(c, 3.1), mul(c2, opt.fadeTo ?? 1.15), drag, 0.55, 2.0, style === 'chrys' ? 0.032 : 0.020);
      }
      if (style === 'pistil') { const m = N(60); for (let i = 0; i < m; i++) { const d = fib(i, m, r), s = v0 * 0.42; star(o, [d[0] * s, d[1] * s, d[2] * s], t, life * 0.78, mul(opt.core || COL.silver, 3.2), mul(opt.core || COL.silver, 1.0), drag, 0.5, 1.6, 0.015); } }
    } else if (style === 'willow' || style === 'kamuro' || style === 'brocade') {
      const kam = style === 'kamuro', n = N(kam ? 140 * big : 100 * big), life = kam ? 6.0 : 4.6, col = kam ? COL.gold : style === 'brocade' ? COL.amber : COL.gold;
      for (let i = 0; i < n; i++) {
        const d = fib(i, n, r), s = v0 * (0.92 + r() * 0.12), v = [d[0] * s, d[1] * s, d[2] * s], lf = life * (0.75 + r() * 0.3);
        star(o, v, t, lf, mul(col, 2.5), mul(COL.char, 0.55), drag * 0.92, 0.42, 1.6, 0.036, KIND.comet);
        tail(o, v, t, lf, drag * 0.92, 0.42, col, kam ? 0.18 : 0.22, 1.1, kam ? 2.2 : 1.5, KIND.glitter, 0.22);
      }
    } else if (style === 'ring') {
      // tilt ring face-on / three-quarter towards the harbour viewer so it always reads as a crisp ring of separate stars
      const n = N(58 * big), tilt = opt.tilt ?? (1.12 + r() * 0.38), yaw = opt.yaw ?? ((r() - 0.5) * 0.75);
      const ct = Math.cos(tilt), stl = Math.sin(tilt), cy = Math.cos(yaw), sy = Math.sin(yaw);
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.2832, x = Math.cos(a), z = Math.sin(a), y = z * stl, z2 = z * ct, s = v0 * (0.99 + r() * 0.02);
        star(o, [(x * cy - z2 * sy) * s, y * s, (x * sy + z2 * cy) * s], t, 2.8 + big * 0.6, mul(c, 3.3), mul(c2, 1.25), drag, 0.48, 1.8, 0.016);
      }
      const m = N(24); for (let i = 0; i < m; i++) { const d = fib(i, m, r), s = v0 * 0.28; star(o, [d[0] * s, d[1] * s, d[2] * s], t, 1.9, mul(opt.core || COL.silver, 2.8), mul(COL.gold, 0.9), drag, 0.48, 1.4, 0.014); }
    } else if (style === 'crackle') {
      const n = N(105 * big), life = 2.0 + big * 0.5;
      for (let i = 0; i < n; i++) {
        const d = fib(i, n, r), s = v0 * (0.9 + r() * 0.16), v = [d[0] * s, d[1] * s, d[2] * s], lf = life * (0.8 + r() * 0.3);
        star(o, v, t, lf, mul(c, 2.6), mul(COL.amber, 0.8), drag, 0.5, 1.7, 0.020);
        const p = pathAt(o, v, drag, 0.5, lf), k = 4;
        for (let j = 0; j < k; j++) { const e = sphere(r), es = 14 + r() * 22; mote(p, [e[0] * es, e[1] * es, e[2] * es], t + lf + r() * 0.45, 0.18 + r() * 0.28, mul(COL.silver, 3.6), mul(COL.gold, 1.2), 5, 0.4, 1.4, KIND.glitter, lf, drag); }
      }
      if (t + life < DURATION - 0.2) sound('crackle', t + life, o, big);
    } else if (style === 'strobe') {
      const n = N(90 * big);
      for (let i = 0; i < n; i++) { const d = fib(i, n, r), s = v0 * (0.55 + r() * 0.5); star(o, [d[0] * s, d[1] * s, d[2] * s], t, 4.4 + r() * 2.0, mul(c, 3.2), mul(c, 2.2), drag * 1.25, 0.16, 1.7, 0, KIND.strobe); }
    } else if (style === 'palm') {
      const n = Math.max(8, Math.round(12 * Math.sqrt(density)));
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.2832 + r() * 0.2, el = 0.25 + r() * 0.5, s = v0 * 1.05, v = [Math.cos(a) * Math.cos(el) * s, Math.sin(el) * s, Math.sin(a) * Math.cos(el) * s];
        star(o, v, t, 3.4, mul(COL.gold, 3.2), mul(COL.amber, 1.1), drag * 0.9, 0.6, 2.3, 0.030, KIND.comet);
        tail(o, v, t, 3.4, drag * 0.9, 0.6, COL.gold, 0.04, 1.3, 1.4, KIND.glitter);
      }
    } else if (style === 'crossette') {
      const n = N(26 * big), split = 1.05;
      for (let i = 0; i < n; i++) {
        const d = fib(i, n, r, 1), s = v0 * 0.95, v = [d[0] * s, d[1] * s, d[2] * s];
        star(o, v, t, split, mul(c, 3.2), mul(c, 2.2), drag, 0.5, 2.0, 0.026, KIND.comet);
        const p = pathAt(o, v, drag, 0.5, split), q = sphere(r);
        const ax = [d[1] * q[2] - d[2] * q[1], d[2] * q[0] - d[0] * q[2], d[0] * q[1] - d[1] * q[0]], al = Math.hypot(...ax) || 1, bx = [d[1] * ax[2] - d[2] * ax[1], d[2] * ax[0] - d[0] * ax[2], d[0] * ax[1] - d[1] * ax[0]].map((x) => x / al);
        for (const [sa, sb] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const e = 46; star(p, [(ax[0] / al * sa + bx[0] * sb) * e, (ax[1] / al * sa + bx[1] * sb) * e, (ax[2] / al * sa + bx[2] * sb) * e], t + split, 1.3, mul(c2, 3.1), mul(c2, 0.9), 1.6, 0.5, 1.7, 0.022, KIND.star, split, drag); }
      }
      if (t + split < DURATION - 0.2) sound('crackle', t + split, o, 0.5);
    }
  }

  // a shell lifted from a barge: thump, a dim rising tail, then the break. `t` is the break time.
  function lifted(t, from, to, style, c, R, opt) {
    if (t >= DURATION - 1.2) return;
    const rise = 2.5 + (to[1] - from[1]) / 260, t0 = Math.max(0.2, t - rise), drag = 0.28;
    const dur = t - t0, e = (1 - Math.exp(-drag * dur)) / drag, vy = -G / drag, v = [(to[0] - from[0]) / e, (to[1] - from[1] - vy * dur) / e + vy, (to[2] - from[2]) / e];
    star(from, v, t0, dur, mul(COL.amber, 1.5), mul(COL.char, 0.8), drag, 1, 1.6, 0.022, KIND.comet);
    tail(from, v, t0, dur, drag, 1, COL.amber, 0.08, 1.0, 0.45);
    sound('lift', t0, from, R / 100); puff(from, t0, 14, 1);
    shell(t, to, style, c, R, opt);
  }

  // ------------------------------------------------------------------------------------------ Sky Tower effects
  const LEVELS = { pod: [190, 15], deck: [222, 9], crown: [236, 5.5], mast1: [262, 2], mast2: [290, 1.6], mast3: [314, 1], tip: [327, 0.6] };
  const at = (level, az) => { const [h, rad] = LEVELS[level]; return [tx + Math.sin(az) * rad, base + h, tz - Math.cos(az) * rad]; };

  // comets fired outward from one level, all round the tower: the Sky Tower's signature
  function ringShot(t, level, { n = 16, speed = 95, elev = 0.12, c = COL.silver, phase = 0, sweep = 0, life = 1.85, breakC = null, glit = false, lift = 0.42 } = {}) {
    if (t >= DURATION - 1.5) return;
    for (let i = 0; i < n; i++) {
      const az = phase + i / n * 6.2832, ti = t + sweep * i / n, o = at(level, az), el = elev + (i % 2 ? lift : 0), ce = Math.cos(el), s = speed * 1.3 * (0.96 + r() * 0.08);
      const v = [Math.sin(az) * ce * s, Math.sin(el) * s, -Math.cos(az) * ce * s], drag = 0.75;
      star(o, v, ti, life, mul(c, 2.6), mul(c, 1.25), drag, 0.7, 2.2, 0.024, KIND.comet);
      tail(o, v, ti, life, drag, 0.7, glit ? COL.silver : c, 0.075 / Math.max(0.5, Math.min(1, density)), 1.15, glit ? 1.2 : 0.65, glit ? KIND.glitter : KIND.ember);
      if (breakC) {
        const p = pathAt(o, v, drag, 0.7, life), m = N(22);
        for (let j = 0; j < m; j++) { const d = fib(j, m, r), bs = 50; star(p, [d[0] * bs, d[1] * bs, d[2] * bs], ti + life, 1.3, mul(breakC, 2.4), mul(breakC, 0.9), 1.5, 0.5, 1.5, 0.020, KIND.star, life, drag); }
        if (i % 4 === 0 && ti + life < DURATION - 0.5) { bursts.push({ t: ti + life, x: p[0], y: p[1], z: p[2], c: breakC, power: 0.25 }); }
      }
    }
    const o = at(level, 0); o[0] = tx; o[2] = tz;
    bursts.push({ t, x: tx, y: o[1], z: tz, c, power: 0.35 + n / 60 }); puff(o, t, 26, 1); sound('volley', t, o, 0.5 + n / 40);
    if (breakC && t + life < DURATION - 0.2) sound('crackle', t + life, o, 0.7);
  }
  // a fan of comets up and out from the mast, in the plane facing `az`
  function fan(t, level, az, { n = 7, spread = 1.9, speed = 150, c = COL.gold, stagger = 0 } = {}) {
    if (t >= DURATION - 1.5) return;
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * spread, o = at(level, az), s = speed * (0.95 + r() * 0.1), ti = t + stagger * i;
      const v = [Math.sin(a) * Math.cos(az) * s, Math.cos(a) * s, Math.sin(a) * Math.sin(az) * s], drag = 0.6;
      star(o, v, ti, 2.2, mul(c, 3.0), mul(c, 1.25), drag, 0.8, 2.3, 0.024, KIND.comet);
      tail(o, v, ti, 2.2, drag, 0.8, c, 0.065 / Math.max(0.5, Math.min(1, density)), 1.15, 0.85);
    }
    const o = at(level, az); bursts.push({ t, x: o[0], y: o[1], z: o[2], c, power: 0.4 }); puff(o, t, 18, 1); sound('volley', t, o, 0.6);
  }
  // a mine: a cone of stars straight up from the crown or the mast tip
  function mine(t, level, c, { n = 160, speed = 175, cone = 0.5, c2 = null } = {}) {
    if (t >= DURATION - 1.5) return;
    const o = at(level, 0); o[0] = tx; o[2] = tz; const m = N(n);
    for (let i = 0; i < m; i++) {
      const a = r() * 6.2832, el = Math.sqrt(r()) * cone, s = speed * (0.45 + r() * 0.6);
      star(o, [Math.sin(el) * Math.cos(a) * s, Math.cos(el) * s, Math.sin(el) * Math.sin(a) * s], t, 1.8 + r() * 1.0, mul(c, 3.2), mul(c2 || c, 1.0), 0.95, 0.75, 2.1, 0.022);
    }
    flash(o, t, c, 0.7); puff(o, t, 30, 2); sound('boom', t, o, 0.8);
  }
  // gold falling from the pod all round, for `dur` seconds
  function waterfall(t, dur, level = 'pod', c = COL.gold) {
    const per = 340 * Math.min(1, density);
    for (let i = 0; i < per * dur; i++) {
      const az = r() * 6.2832, ti = t + r() * dur, o = at(level, az), out = 3 + r() * 9;
      mote(o, [Math.sin(az) * out, 2 + r() * 5, -Math.cos(az) * out], ti, 3.2 + r() * 2.2, mul(c, 2.2 + r() * 2.2), mul(COL.char, 0.45), 0.55, 1, 1.25, r() < 0.5 ? KIND.glitter : KIND.ember);
    }
    for (let s = 0; s < dur; s += 0.5) if (t + s < DURATION - 0.5) bursts.push({ t: t + s, x: tx, y: base + LEVELS[level][0] - 20, z: tz, c, power: 0.3 });
    for (let s = 0; s < dur; s += 1.5) puff([tx, base + LEVELS[level][0] - 30, tz], t + s, 34, 1);
    sound('crackle', t, at(level, 0), 1); if (t + dur * 0.5 < DURATION - 0.2) sound('crackle', t + dur * 0.5, at(level, 0), 1);
  }
  // strobing points on the mast and the pods
  function sparkle(t, dur, c = COL.silver) {
    const n = N(240);
    for (let i = 0; i < n; i++) { const lv = ['pod', 'deck', 'crown', 'mast1', 'mast2', 'mast3'][i % 6], o = at(lv, r() * 6.2832); o[1] += (r() - 0.5) * 16; star(o, [0, 0, 0], t + r() * dur * 0.4, dur * (0.5 + r() * 0.5), mul(c, 2.8), mul(c, 2.0), 1, 0.004, 1.6, 0, KIND.strobe); }
  }
  // a shell thrown up from the mast tip
  function towerShell(t, style, c, R = 64, up = 115, opt) { const o = [tx + (r() - 0.5) * 75, base + 328 + up * 0.9 + r() * 55, tz + (r() - 0.5) * 75]; shell(t, o, style, c, R * 1.35, opt); }

  // ------------------------------------------------------------------------------------------ barges (imagined)
  // Three barges on the Waitematā north of the wharves. Not part of the real New Year show; an option in the page.
  const BARGES = [[-2330, 3, -1010], [-1840, 3, -1090], [-1330, 3, -1050]];
  const above = (b, h, spread = 75) => [BARGES[b][0] + (r() - 0.5) * spread, h, BARGES[b][2] + (r() - 0.5) * spread];
  const harbour = (t, b, style, c, R = 100, h = 250, opt) => { if (barges) lifted(t, BARGES[b], above(b, h + r() * 55), style, c, R, opt); };

  // ------------------------------------------------------------------------------------------ the programme
  const pick = (a) => a[Math.floor(r() * a.length)];
  const PALETTE = [[COL.red, COL.gold], [COL.green, COL.silver], [COL.purple, COL.silver], [COL.gold, COL.red], [COL.silver, COL.purple], [COL.red, COL.silver], [COL.green, COL.gold]];

  // countdown: one ring a second, climbing the tower, 10 down to 1 (exact 10 bursts before MIDNIGHT)
  const climb = ['pod', 'pod', 'deck', 'pod', 'deck', 'crown', 'deck', 'crown', 'mast1', 'mast2'];
  for (let i = 0; i < 10; i++) ringShot(i + 0.02, climb[i], { n: 10 + i, speed: 66 + i * 5, c: i % 2 ? COL.silver : COL.gold, phase: i * 0.4, life: 1.25, elev: 0.1 + i * 0.03 });

  // midnight opening salvo
  const midnight = (t, c1 = COL.gold, c2 = COL.silver) => {
    ringShot(t, 'pod', { n: 26, speed: 118, c: c1, breakC: c2, life: 1.75, glit: true }); ringShot(t + 0.08, 'deck', { n: 20, speed: 105, c: c2, elev: 0.38, phase: 0.14 });
    ringShot(t + 0.15, 'crown', { n: 16, speed: 96, c: c1, elev: 0.75, phase: 0.2 }); mine(t + 0.12, 'tip', c2, { n: 190, speed: 155 });
  };
  midnight(MIDNIGHT);
  for (let b = 0; b < 3; b++) harbour(MIDNIGHT + 0.4 + b * 0.25, b, 'kamuro', COL.gold, 130, 295);
  towerShell(MIDNIGHT + 1.1, 'pistil', COL.red, 80, 125, { core: COL.gold });

  // act 1 (12.8..62 s): gold, silver & crimson — continuous overlapping 3–5 shells + tower comets/fans bridging every gap
  let t = 12.8, step = 0;
  while (t < 61.5) {
    const k = step++ % 6;
    if (k === 0) { ringShot(t, 'pod', { n: 20, speed: 102, c: COL.gold, sweep: 1.3, glit: true }); fan(t + 1.2, 'mast1', 0.4, { c: COL.silver, n: 7 }); }
    else if (k === 1) { fan(t, 'mast1', 0.2, { c: COL.silver, n: 8 }); fan(t + 0.4, 'mast2', 1.77, { c: COL.gold, n: 8 }); ringShot(t + 1.3, 'deck', { n: 14, speed: 92, c: COL.gold, elev: 0.32 }); }
    else if (k === 2) { ringShot(t, 'deck', { n: 18, speed: 94, c: COL.silver, elev: 0.42, sweep: -1.2, breakC: COL.gold }); fan(t + 1.35, 'mast3', 0.8, { c: COL.red, n: 7 }); }
    else if (k === 3) { mine(t, 'crown', COL.gold, { c2: COL.silver }); towerShell(t + 0.8, 'chrys', COL.silver, 68); ringShot(t + 1.5, 'pod', { n: 16, speed: 90, c: COL.red, elev: 0.2 }); }
    else if (k === 4) { ringShot(t, 'pod', { n: 14, speed: 88, c: COL.silver }); ringShot(t + 0.45, 'deck', { n: 14, speed: 90, c: COL.gold, elev: 0.32, phase: 0.22 }); ringShot(t + 0.9, 'crown', { n: 14, speed: 92, c: COL.silver, elev: 0.6 }); }
    else { fan(t, 'mast2', 1.0, { n: 9, spread: 2.3, c: COL.gold, stagger: 0.06 }); towerShell(t + 0.7, 'brocade', COL.gold, 72); ringShot(t + 1.4, 'deck', { n: 14, speed: 95, c: COL.silver, glit: true }); }
    harbour(t + 0.2, k % 3, pick(['chrys', 'peony', 'brocade']), pick([COL.gold, COL.silver, COL.red]), 96 + r() * 28, 240);
    harbour(t + 0.9, (k + 1) % 3, pick(['pistil', 'chrys', 'ring']), pick([COL.silver, COL.gold]), 92 + r() * 26, 270, { core: COL.gold });
    harbour(t + 1.6, (k + 2) % 3, pick(['peony', 'crackle', 'palm']), pick([COL.gold, COL.red, COL.silver]), 88 + r() * 26, 225);
    towerShell(t + 1.85, pick(['peony', 'chrys', 'pistil']), pick([COL.gold, COL.silver, COL.red]), 62, 100, { core: COL.silver });
    t += 2.55;
  }

  // act 2 (62..122 s): rich colour (crimson, emerald, violet, gold, silver) with crisp rings & overlapping volleys
  t = 62.0; step = 0;
  while (t < 121.2) {
    const [c, d] = PALETTE[Math.floor((t - 62) / 6) % PALETTE.length], k = step++ % 5;
    if (k === 0) { ringShot(t, 'pod', { n: 20, speed: 104, c, breakC: d }); fan(t + 1.15, 'mast2', t, { c: d, n: 7 }); }
    else if (k === 1) { ringShot(t, 'deck', { n: 12, speed: 92, c: d, elev: 0.3, sweep: 0.9 }); ringShot(t + 0.3, 'deck', { n: 12, speed: 92, c, elev: 0.3, sweep: -0.9, phase: 0.26 }); }
    else if (k === 2) { mine(t, 'tip', c, { c2: d, speed: 145 }); towerShell(t + 0.75, 'ring', c, 70, 110, { core: d }); fan(t + 1.35, 'mast1', 0.5, { c: d, n: 7 }); }
    else if (k === 3) { fan(t, 'mast1', t, { c, n: 8 }); fan(t + 0.25, 'mast2', t + 1.57, { c: d, n: 8 }); ringShot(t + 1.25, 'crown', { n: 14, speed: 96, c, elev: 0.55 }); }
    else { ringShot(t, 'crown', { n: 18, speed: 108, c, elev: 0.75 }); towerShell(t + 0.7, 'pistil', c, 72, 130, { core: d }); }
    harbour(t + 0.15, k % 3, pick(['peony', 'pistil', 'ring', 'chrys']), c, 100 + r() * 30, 255, { core: d, c2: c });
    harbour(t + 0.85, (k + 1) % 3, pick(['ring', 'peony', 'pistil']), d, 92 + r() * 28, 235, { core: COL.silver, c2: c });
    harbour(t + 1.55, (k + 2) % 3, pick(['chrys', 'crossette', 'peony']), pick([c, d]), 95 + r() * 28, 275, { c2: d });
    if (k === 2) harbour(t + 1.9, 1, 'strobe', COL.silver, 105, 305);
    towerShell(t + 1.75, pick(['peony', 'ring']), d, 60, 95, { c2: c, core: COL.silver });
    t += 2.35;
  }

  // act 3 (122..182 s): golden willows, kamuros, palms & falling gold waterfalls bridged by fans & comets
  waterfall(123, 22); waterfall(154, 20, 'deck');
  t = 122.4; step = 0;
  while (t < 181.2) {
    const k = step++ % 4;
    if (k === 0) { towerShell(t, 'willow', COL.gold, 80, 130); fan(t + 1.2, 'mast2', t * 0.5, { n: 7, spread: 1.8, c: COL.gold, speed: 140 }); }
    else if (k === 1) { fan(t, 'mast3', t * 0.7, { n: 7, spread: 1.5, c: COL.gold, speed: 138 }); towerShell(t + 0.9, 'kamuro', COL.gold, 84, 150); ringShot(t + 1.6, 'deck', { n: 14, speed: 86, c: COL.gold, glit: true }); }
    else if (k === 2) { ringShot(t, 'crown', { n: 14, speed: 78, c: COL.gold, elev: 0.85, glit: true, life: 2.1 }); towerShell(t + 1.1, 'brocade', COL.amber, 76, 125); }
    else { towerShell(t, 'palm', COL.gold, 84, 125); fan(t + 1.1, 'mast1', t, { n: 8, spread: 2.0, c: COL.silver, speed: 142 }); }
    harbour(t + 0.3, k % 3, pick(['willow', 'kamuro', 'palm']), COL.gold, 108 + r() * 34, 270);
    harbour(t + 1.1, (k + 1) % 3, pick(['brocade', 'willow', 'chrys']), pick([COL.gold, COL.red]), 102 + r() * 28, 245);
    harbour(t + 1.9, (k + 2) % 3, pick(['willow', 'crackle', 'pistil']), COL.gold, 98 + r() * 28, 295, { core: COL.silver });
    t += 2.65;
  }

  // act 4 (182..242 s): crackle, strobe, emerald/violet/crimson crossettes & crossing comets
  sparkle(182.5, 11); sparkle(212, 10, COL.silver);
  t = 182.0; step = 0;
  while (t < 241.2) {
    const k = step++ % 6, c = pick([COL.red, COL.green, COL.purple, COL.gold, COL.silver, COL.pink]);
    if (k === 0) { ringShot(t, 'pod', { n: 22, speed: 108, c: COL.silver, breakC: c, glit: true }); fan(t + 1.1, 'mast1', 0.6, { c, n: 7 }); }
    else if (k === 1) { towerShell(t, 'crackle', COL.gold, 74, 115); ringShot(t + 1.0, 'deck', { n: 14, speed: 94, c, elev: 0.35 }); }
    else if (k === 2) { ringShot(t, 'deck', { n: 16, speed: 96, c, elev: 0.25, sweep: 0.8 }); ringShot(t + 0.8, 'crown', { n: 16, speed: 96, c: COL.silver, elev: 0.6, sweep: -0.8 }); }
    else if (k === 3) { towerShell(t, 'strobe', COL.silver, 76, 130); mine(t + 0.35, 'crown', c); fan(t + 1.2, 'mast3', 1.2, { c: COL.gold, n: 7 }); }
    else if (k === 4) { fan(t, 'mast1', 0, { n: 9, spread: 2.5, c, stagger: 0.05 }); fan(t + 0.15, 'mast1', 1.57, { n: 9, spread: 2.5, c: COL.silver, stagger: 0.05 }); }
    else { towerShell(t, 'crossette', c, 80, 125, { c2: COL.silver }); ringShot(t + 1.1, 'pod', { n: 16, speed: 98, c: COL.gold, glit: true }); }
    harbour(t + 0.2, k % 3, pick(['crackle', 'crossette', 'strobe', 'ring']), c, 100 + r() * 28, 250, { c2: COL.silver, core: COL.silver });
    harbour(t + 0.9, (k + 1) % 3, pick(['peony', 'pistil', 'crackle']), pick([COL.gold, c]), 98 + r() * 28, 280, { core: COL.silver });
    harbour(t + 1.6, (k + 2) % 3, pick(['strobe', 'crossette', 'ring', 'peony']), pick([COL.silver, c]), 94 + r() * 26, 230, { c2: COL.gold });
    t += 2.25;
  }

  // finale (242..298 s): relentless escalating wall of colour & gold that fills the frame
  t = 242;
  while (t < 283.5) {
    const p = (t - 242) / 41.5, gap = 1.95 - p * 1.25, [c, d] = PALETTE[Math.floor(t * 1.3) % PALETTE.length];
    ringShot(t, pick(['pod', 'deck', 'crown']), { n: 18 + Math.round(p * 10), speed: 102 + p * 22, c: pick([c, COL.silver, COL.gold]), elev: r() * 0.7, breakC: r() < 0.55 ? d : null, glit: r() < 0.55 });
    if (r() < 0.8) fan(t + gap * 0.28, pick(['mast1', 'mast2', 'mast3']), r() * 6.28, { c: pick([COL.gold, COL.silver, d]), n: 7 + Math.round(p * 4), spread: 2.2 });
    if (r() < 0.75 + p * 0.25) towerShell(t + gap * 0.45, pick(['peony', 'chrys', 'pistil', 'crackle', 'ring']), pick([c, d, COL.gold]), 66 + r() * 22, 100 + r() * 65, { core: COL.silver });
    if (r() < 0.45) mine(t + gap * 0.65, 'tip', pick([COL.silver, COL.gold, c]));
    for (let b = 0; b < 3; b++) if (r() < 0.72 + p * 0.28) harbour(t + r() * gap, b, pick(['peony', 'chrys', 'pistil', 'ring', 'crackle', 'brocade']), pick([c, d, COL.gold, COL.silver]), 98 + r() * 44, 230 + r() * 65, { core: COL.silver, c2: d });
    t += gap;
  }
  // peak finale wall (283.5..296 s) — frame-filling gold, crimson, emerald, violet, silver
  waterfall(283.5, 11, 'pod', COL.gold);
  for (let i = 0; i < 6; i++) {
    const tt = 284.2 + i * 0.85, [c, d] = PALETTE[i % PALETTE.length];
    midnight(tt, i % 2 ? COL.silver : COL.gold, i % 2 ? COL.gold : COL.silver);
    for (let b = 0; b < 3; b++) {
      harbour(tt + 0.15 + r() * 0.25, b, i % 2 ? 'kamuro' : 'chrys', i % 2 ? COL.gold : c, 138, 285);
      harbour(tt + 0.45 + r() * 0.25, b, i % 2 ? 'strobe' : 'pistil', i % 2 ? COL.silver : d, 118, 240, { core: COL.gold });
      harbour(tt + 0.65 + r() * 0.15, b, 'willow', COL.gold, 126, 310);
    }
    towerShell(tt + 0.3, 'kamuro', COL.gold, 94, 155);
    towerShell(tt + 0.6, 'pistil', c, 86, 135, { core: COL.silver });
  }
  towerShell(290.4, 'pistil', COL.silver, 102, 175, { core: COL.gold });
  sparkle(289.5, 8.5, COL.silver);

  // ------------------------------------------------------------------------------------------ pack
  const pack = (set) => set.map((b, i) => b && b.n ? { t0: i * CHUNK, t1: (i + 1) * CHUNK + b.maxLife, count: b.n, data: b.a.subarray(0, b.n * STRIDE) } : null).filter(Boolean);
  bursts.sort((a, b) => a.t - b.t); sounds.sort((a, b) => a.t - b.t); smoke.sort((a, b) => a.t - b.t);
  const S = pack(stars), D = pack(dust);
  return { duration: DURATION, midnight: MIDNIGHT, stars: S, dust: D, bursts, sounds, smoke, barges: barges ? BARGES : [],
    counts: { stars: S.reduce((s, c) => s + c.count, 0), dust: D.reduce((s, c) => s + c.count, 0), bursts: bursts.length, sounds: sounds.length, smoke: smoke.length } };
}

// How many particles are alive at time t (for the tests and the readout)
export function aliveAt(show, t) {
  let n = 0;
  for (const set of [show.stars, show.dust]) for (const c of set) { if (t < c.t0 || t > c.t1) continue; for (let i = 0; i < c.count; i++) { const b = c.data[i * STRIDE + 6], l = c.data[i * STRIDE + 7]; if (t >= b && t <= b + l) n++; } }
  return n;
}
