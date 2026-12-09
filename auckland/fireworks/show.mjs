// assembl lab · Auckland fireworks: the show. A made-up five-minute programme (NOT the official one), built once from a
// seed so play, pause and scrub always land on the same picture. The page loops it: the end runs into the next countdown
// (see fireworks.mjs, uLoop). Pure JS: no DOM, no three.js.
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

// pyrotechnic colours, linear RGB at unit brightness (metal salts: strontium red, barium green, copper blue, sodium
// gold, titanium/magnesium white). Kept slightly dirty, the way real stars are.
export const COL = {
  white: [1.0, 0.93, 0.8], silver: [0.78, 0.88, 1.0], gold: [1.0, 0.58, 0.16], amber: [1.0, 0.44, 0.09], char: [1.0, 0.3, 0.05],
  red: [1.0, 0.05, 0.07], green: [0.05, 1.0, 0.26], blue: [0.1, 0.28, 1.0], purple: [0.5, 0.1, 1.0], pink: [1.0, 0.16, 0.5],
  aqua: [0.08, 0.86, 1.0], lemon: [1.0, 0.86, 0.2], orange: [1.0, 0.3, 0.04], rose: [0.93, 0.42, 0.5],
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
function fib(i, n, r, jitter = 0.35) { const y = 1 - 2 * (i + 0.5) / n, s = Math.sqrt(1 - y * y), a = i * 2.39996323 + (r() - 0.5) * jitter; return [s * Math.cos(a), y, s * Math.sin(a)]; }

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
  const flash = (o, t, c, power, style = null) => { bursts.push({ t, x: o[0], y: o[1], z: o[2], c, power, style }); }; // the break lights the city, the smoke and the water
  const puff = (o, t, size, n = 2) => { for (let i = 0; i < n; i++) smoke.push({ t: t + r() * 0.4, x: o[0] + (r() - 0.5) * size, y: o[1] + (r() - 0.5) * size * 0.6, z: o[2] + (r() - 0.5) * size, size: size * (0.7 + r() * 0.6), life: 26 + r() * 22, seed: r() }); };
  const sound = (kind, t, o, size) => sounds.push({ kind, t, x: o[0], y: o[1], z: o[2], size });

  // a tail of dust along a moving particle's path
  function tail(o, v, t, life, drag, grav, col, every, size, hang = 0.9, kind = KIND.ember, from = 0) {
    for (let a = from + r() * every; a < life; a += every * (0.6 + r() * 0.8)) {
      const p = pathAt(o, v, drag, grav, a), j = sphere(r);
      mote(p, [j[0] * 1.6, j[1] * 1.6 - 1, j[2] * 1.6], t + a, hang * (0.5 + r()), mul(col, 0.9 + r() * 0.6), mul(COL.char, 0.25), 1.6, 0.35, size, kind, a, drag);
    }
  }

  // ------------------------------------------------------------------------------------------ aerial shells
  // style: peony | chrys | willow | kamuro | ring | crackle | strobe | palm | crossette | pistil | brocade
  function shell(t, o, style, c, R = 100, opt = {}) {
    const c2 = opt.c2 || c, big = R / 100;
    flash(o, t, style === 'willow' || style === 'kamuro' || style === 'brocade' ? COL.gold : c, 0.5 + big * 0.7, style);
    puff(o, t, R * 0.55, style === 'kamuro' ? 3 : 2); sound('boom', t, o, big);
    const drag = 1.15, v0 = R * drag;
    if (style === 'peony' || style === 'chrys' || style === 'pistil') {
      const n = N(style === 'chrys' ? 170 * big : 210 * big), life = 2.3 + big * 0.9;
      for (let i = 0; i < n; i++) {
        const d = fib(i, n, r), s = v0 * (0.97 + r() * 0.06);
        star(o, [d[0] * s, d[1] * s, d[2] * s], t, life * (0.86 + r() * 0.2), mul(c, 6.5), mul(c2, opt.fadeTo ?? 2.2), drag, style === 'chrys' ? 0.75 : 0.55, 3.4, style === 'chrys' ? 0.07 : 0.018);
      }
      if (style === 'pistil') { const m = N(70); for (let i = 0; i < m; i++) { const d = fib(i, m, r), s = v0 * 0.42; star(o, [d[0] * s, d[1] * s, d[2] * s], t, life * 0.8, mul(opt.core || COL.white, 6), mul(opt.core || COL.white, 2), drag, 0.5, 2.4, 0.012); } }
    } else if (style === 'willow' || style === 'kamuro' || style === 'brocade') {
      const kam = style === 'kamuro', n = N(kam ? 150 * big : 105 * big), life = kam ? 6.2 : 4.6, col = kam ? COL.gold : style === 'brocade' ? COL.amber : COL.gold;
      for (let i = 0; i < n; i++) {
        const d = fib(i, n, r), s = v0 * (0.92 + r() * 0.12), v = [d[0] * s, d[1] * s, d[2] * s], lf = life * (0.75 + r() * 0.3);
        star(o, v, t, lf, mul(col, 5.5), mul(COL.char, 0.9), drag * 0.92, 0.85, 2.2, 0.085, KIND.comet);
        tail(o, v, t, lf, drag * 0.92, 0.85, col, kam ? 0.17 : 0.2, 1.5, kam ? 2.4 : 1.7, KIND.glitter, 0.25);
      }
    } else if (style === 'ring') {
      const n = N(84 * big), tilt = opt.tilt ?? 0.95 + r() * 0.3, yaw = opt.yaw ?? -0.5 + r() * 1.0, ct = Math.cos(tilt), stl = Math.sin(tilt), cy = Math.cos(yaw), sy = Math.sin(yaw);
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.2832, x = Math.cos(a), z = Math.sin(a), y = z * stl, z2 = z * ct, s = v0 * (0.99 + r() * 0.02);
        star(o, [(x * cy - z2 * sy) * s, y * s, (x * sy + z2 * cy) * s], t, 2.6 + big * 0.6, mul(c, 10), mul(c2, 2.5), drag, 0.5, 2.8, 0.05);
      }
      const m = N(34); for (let i = 0; i < m; i++) { const d = fib(i, m, r), s = v0 * 0.3; star(o, [d[0] * s, d[1] * s, d[2] * s], t, 1.9, mul(opt.core || COL.white, 9), mul(COL.gold, 1.5), drag, 0.5, 2.2, 0.02); }
    } else if (style === 'crackle') {
      const n = N(110 * big), life = 1.9 + big * 0.5;
      for (let i = 0; i < n; i++) {
        const d = fib(i, n, r), s = v0 * (0.9 + r() * 0.16), v = [d[0] * s, d[1] * s, d[2] * s], lf = life * (0.8 + r() * 0.3);
        star(o, v, t, lf, mul(c, 6), mul(COL.amber, 1.4), drag, 0.5, 2.2, 0.03);
        const p = pathAt(o, v, drag, 0.5, lf), k = 5; // each star ends in a tiny crackling break
        for (let j = 0; j < k; j++) { const e = sphere(r), es = 14 + r() * 22; mote(p, [e[0] * es, e[1] * es, e[2] * es], t + lf + r() * 0.5, 0.18 + r() * 0.3, mul(COL.white, 12), mul(COL.gold, 3), 5, 0.4, 2.0, KIND.glitter, lf, drag); }
      }
      sound('crackle', t + life, o, big);
    } else if (style === 'strobe') {
      const n = N(90 * big);
      for (let i = 0; i < n; i++) { const d = fib(i, n, r), s = v0 * (0.55 + r() * 0.5); star(o, [d[0] * s, d[1] * s, d[2] * s], t, 4.6 + r() * 2.2, mul(c, 9), mul(c, 6), drag * 1.25, 0.16, 2.4, 0, KIND.strobe); }
    } else if (style === 'palm') {
      const n = Math.max(7, Math.round(11 * Math.sqrt(density)));
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.2832 + r() * 0.2, el = 0.25 + r() * 0.5, s = v0 * 1.05, v = [Math.cos(a) * Math.cos(el) * s, Math.sin(el) * s, Math.sin(a) * Math.cos(el) * s];
        star(o, v, t, 3.4, mul(COL.gold, 10), mul(COL.amber, 2), drag * 0.9, 0.6, 3.6, 0.045, KIND.comet);
        tail(o, v, t, 3.4, drag * 0.9, 0.6, COL.gold, 0.03, 1.8, 1.5, KIND.glitter);
      }
    } else if (style === 'crossette') {
      const n = N(26 * big), split = 1.05;
      for (let i = 0; i < n; i++) {
        const d = fib(i, n, r, 1), s = v0 * 0.95, v = [d[0] * s, d[1] * s, d[2] * s];
        star(o, v, t, split, mul(c, 9), mul(c, 6), drag, 0.5, 3.0, 0.04, KIND.comet);
        const p = pathAt(o, v, drag, 0.5, split), q = sphere(r);
        // four stars at right angles
        const ax = [d[1] * q[2] - d[2] * q[1], d[2] * q[0] - d[0] * q[2], d[0] * q[1] - d[1] * q[0]], al = Math.hypot(...ax) || 1, bx = [d[1] * ax[2] - d[2] * ax[1], d[2] * ax[0] - d[0] * ax[2], d[0] * ax[1] - d[1] * ax[0]].map((x) => x / al);
        for (const [sa, sb] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const e = 46; star(p, [(ax[0] / al * sa + bx[0] * sb) * e, (ax[1] / al * sa + bx[1] * sb) * e, (ax[2] / al * sa + bx[2] * sb) * e], t + split, 1.25, mul(c2, 9), mul(c2, 1.5), 1.6, 0.5, 2.5, 0.035, KIND.star, split, drag); }
      }
      sound('crackle', t + split, o, 0.5);
    }
  }

  // a shell lifted from a barge: thump, a dim rising tail, then the break. `t` is the break time.
  function lifted(t, from, to, style, c, R, opt) {
    const rise = 2.6 + (to[1] - from[1]) / 260, t0 = t - rise, drag = 0.28;
    // solve the launch velocity that reaches `to` at `rise` seconds
    const e = (1 - Math.exp(-drag * rise)) / drag, vy = -G / drag, v = [(to[0] - from[0]) / e, (to[1] - from[1] - vy * rise) / e + vy, (to[2] - from[2]) / e];
    star(from, v, t0, rise, mul(COL.amber, 2.2), mul(COL.char, 1.2), drag, 1, 2.2, 0.03, KIND.comet);
    tail(from, v, t0, rise, drag, 1, COL.amber, 0.07, 1.2, 0.5);
    sound('lift', t0, from, R / 100); puff(from, t0, 14, 1);
    shell(t, to, style, c, R, opt);
  }

  // ------------------------------------------------------------------------------------------ Sky Tower effects
  const LEVELS = { pod: [190, 15], deck: [222, 9], crown: [236, 5.5], mast1: [262, 2], mast2: [290, 1.6], mast3: [314, 1], tip: [327, 0.6] };
  const at = (level, az) => { const [h, rad] = LEVELS[level]; return [tx + Math.sin(az) * rad, base + h, tz - Math.cos(az) * rad]; };

  // comets fired outward from one level, all round the tower: the Sky Tower's signature
  function ringShot(t, level, { n = 16, speed = 95, elev = 0.12, c = COL.white, phase = 0, sweep = 0, life = 1.8, breakC = null, glit = false, lift = 0.42 } = {}) {
    for (let i = 0; i < n; i++) {
      const az = phase + i / n * 6.2832, ti = t + sweep * i / n, o = at(level, az), el = elev + (i % 2 ? lift : 0), ce = Math.cos(el), s = speed * 1.3 * (0.96 + r() * 0.08);
      const v = [Math.sin(az) * ce * s, Math.sin(el) * s, -Math.cos(az) * ce * s], drag = 0.75;
      star(o, v, ti, life, mul(c, 5), mul(c, 2.5), drag, 0.7, 3.4, 0.035, KIND.comet);
      tail(o, v, ti, life, drag, 0.7, glit ? COL.white : c, 0.07 / Math.max(0.5, Math.min(1, density)), 1.5, glit ? 1.3 : 0.7, glit ? KIND.glitter : KIND.ember);
      if (breakC) { // each comet ends in a small break
        const p = pathAt(o, v, drag, 0.7, life), m = N(26);
        for (let j = 0; j < m; j++) { const d = fib(j, m, r), bs = 52; star(p, [d[0] * bs, d[1] * bs, d[2] * bs], ti + life, 1.3, mul(breakC, 4.5), mul(breakC, 1.5), 1.5, 0.5, 2.0, 0.03, KIND.star, life, drag); }
        if (i % 4 === 0) { bursts.push({ t: ti + life, x: p[0], y: p[1], z: p[2], c: breakC, power: 0.25 }); }
      }
    }
    const o = at(level, 0); o[0] = tx; o[2] = tz;
    bursts.push({ t, x: tx, y: o[1], z: tz, c, power: 0.35 + n / 60 }); puff(o, t, 26, 1); sound('volley', t, o, 0.5 + n / 40);
    if (breakC) sound('crackle', t + life, o, 0.7);
  }
  // a fan of comets up and out from the mast, in the plane facing `az`
  function fan(t, level, az, { n = 7, spread = 1.9, speed = 150, c = COL.gold, stagger = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * spread, o = at(level, az), s = speed * (0.95 + r() * 0.1), ti = t + stagger * i;
      const v = [Math.sin(a) * Math.cos(az) * s, Math.cos(a) * s, Math.sin(a) * Math.sin(az) * s], drag = 0.6;
      star(o, v, ti, 2.2, mul(c, 7.5), mul(c, 2.5), drag, 0.8, 3.8, 0.035, KIND.comet);
      tail(o, v, ti, 2.2, drag, 0.8, c, 0.06 / Math.max(0.5, Math.min(1, density)), 1.5, 0.9);
    }
    const o = at(level, az); bursts.push({ t, x: o[0], y: o[1], z: o[2], c, power: 0.4 }); puff(o, t, 18, 1); sound('volley', t, o, 0.6);
  }
  // a mine: a cone of stars straight up from the crown or the mast tip
  function mine(t, level, c, { n = 190, speed = 175, cone = 0.5, c2 = null } = {}) {
    const o = at(level, 0); o[0] = tx; o[2] = tz; const m = N(n);
    for (let i = 0; i < m; i++) {
      const a = r() * 6.2832, el = Math.sqrt(r()) * cone, s = speed * (0.45 + r() * 0.6);
      star(o, [Math.sin(el) * Math.cos(a) * s, Math.cos(el) * s, Math.sin(el) * Math.sin(a) * s], t, 1.7 + r() * 1.0, mul(c, 2.2), mul(c2 || c, 1.4), 0.95, 0.75, 2.8, 0.07); // a mine is a fountain of streaks, not a ball
    }
    flash(o, t, c, 0.8); puff(o, t, 30, 2); sound('boom', t, o, 0.8);
  }
  // gold falling from the pod all round, for `dur` seconds
  function waterfall(t, dur, level = 'pod', c = COL.gold) {
    const per = 380 * Math.min(1, density);
    for (let i = 0; i < per * dur; i++) {
      const az = r() * 6.2832, ti = t + r() * dur, o = at(level, az), out = 3 + r() * 9;
      mote(o, [Math.sin(az) * out, 2 + r() * 5, -Math.cos(az) * out], ti, 3.2 + r() * 2.2, mul(c, 4 + r() * 5), mul(COL.char, 0.7), 0.55, 1, 1.5, r() < 0.5 ? KIND.glitter : KIND.ember);
    }
    for (let s = 0; s < dur; s += 0.5) { bursts.push({ t: t + s, x: tx, y: base + LEVELS[level][0] - 20, z: tz, c, power: 0.3 }); }
    for (let s = 0; s < dur; s += 1.5) puff([tx, base + LEVELS[level][0] - 30, tz], t + s, 34, 1);
    sound('crackle', t, at(level, 0), 1); sound('crackle', t + dur * 0.5, at(level, 0), 1);
  }
  // strobing points on the mast and the pods
  function sparkle(t, dur, c = COL.white) {
    const n = N(260);
    for (let i = 0; i < n; i++) { const lv = ['pod', 'deck', 'crown', 'mast1', 'mast2', 'mast3'][i % 6], o = at(lv, r() * 6.2832); o[1] += (r() - 0.5) * 16; star(o, [0, 0, 0], t + r() * dur * 0.4, dur * (0.5 + r() * 0.5), mul(c, 5), mul(c, 4), 1, 0.004, 2.0, 0, KIND.strobe); }
  }
  // a small shell thrown up from the mast tip
  function towerShell(t, style, c, R = 62, up = 110, opt, spread = 70) { const o = [tx + (r() - 0.5) * spread, base + 328 + up * 0.9 + r() * 50, tz + (r() - 0.5) * spread]; shell(t, o, style, c, R * 1.35, opt); }

  // ------------------------------------------------------------------------------------------ barges (imagined)
  // Three barges on the Waitematā north of the wharves. Not part of the real New Year show; an option in the page.
  const BARGES = [[-2330, 3, -1010], [-1840, 3, -1090], [-1330, 3, -1050]];
  const above = (b, h, spread = 70) => [BARGES[b][0] + (r() - 0.5) * spread, h, BARGES[b][2] + (r() - 0.5) * spread];
  const harbour = (t, b, style, c, R = 100, h = 250, opt) => { if (barges) lifted(t, BARGES[b], above(b, h + r() * 50), style, c, R, opt); };

  // ------------------------------------------------------------------------------------------ the programme
  const pick = (a) => a[Math.floor(r() * a.length)];
  // keep the sky busy: a steady run of shells at mixed heights with tower comets between them
  function fill(t0, t1, every, palette, styles) {
    let n = 0;
    for (let t = t0; t < t1; t += every * (0.7 + r() * 0.6), n++) {
      const c = pick(palette), d = pick(palette), st = pick(styles), opt = { core: COL.white, c2: d };
      if (barges) { const b = n % 3, o = [BARGES[b][0] + (r() - 0.5) * 460, 140 + r() * 250, BARGES[b][2] + (r() - 0.5) * 180]; lifted(t, BARGES[b], o, st, c, 62 + r() * 62, opt); }
      else { // the tower alone: a high shell and, most of the time, a lower one answering it, so the sky is never bare
        towerShell(t, st, c, 48 + r() * 26, r() * 150, opt, 380);
        if (r() < 0.65) towerShell(t + every * (0.35 + r() * 0.3), pick(styles), d, 40 + r() * 22, -60 + r() * 150, { core: COL.white, c2: c }, 460);
      }
      if (n % 3 === 1) fan(t + 0.35, pick(['mast1', 'mast2', 'mast3']), r() * 6.28, { c: d, n: 5 + Math.floor(r() * 4), spread: 1.4 + r() });
      else if (n % 3 === 2) ringShot(t + 0.35, pick(['pod', 'deck', 'crown']), { n: 10 + Math.floor(r() * 8), speed: 80 + r() * 30, c: d, elev: r() * 0.6, phase: r() });
    }
  }
  // a run of shells marching across the harbour (or stacked over the tower), with the tower answering
  function salvo(t, palette, style = 'peony') {
    for (let i = 0; i < 9; i++) {
      const c = palette[i % palette.length], tt = t + i * 0.16;
      if (barges) lifted(tt, BARGES[Math.min(2, Math.floor(i / 3))], [-2620 + i * 190, 190 + 110 * Math.sin(i / 8 * Math.PI), -1050 + (r() - 0.5) * 80], i % 3 === 1 ? 'pistil' : style, c, 92, { core: COL.white, c2: c });
      else towerShell(tt, i % 3 === 1 ? 'pistil' : style, c, 56, -20 + i * 26, { core: COL.white, c2: c }, 420);
    }
    midnight(t + 0.9, palette[0], palette[1 % palette.length]);
  }
  // countdown: one ring a second, climbing the tower, 10 down to 1
  const climb = ['pod', 'pod', 'deck', 'pod', 'deck', 'crown', 'deck', 'crown', 'mast1', 'mast2'];
  for (let i = 0; i < 10; i++) ringShot(i + 0.02, climb[i], { n: 8 + i, speed: 62 + i * 5, c: i % 2 ? COL.silver : COL.white, phase: i * 0.4, life: 1.1, elev: 0.1 + i * 0.03 });
  // midnight
  const midnight = (t, c1 = COL.gold, c2 = COL.white) => {
    ringShot(t, 'pod', { n: 28, speed: 118, c: c1, breakC: c2, life: 1.7, glit: true }); ringShot(t + 0.05, 'deck', { n: 22, speed: 105, c: c2, elev: 0.38, phase: 0.14 });
    ringShot(t + 0.1, 'crown', { n: 16, speed: 96, c: c1, elev: 0.75, phase: 0.2 }); mine(t + 0.1, 'tip', c1, { n: 220, speed: 160, c2 }); // gold fountain off the mast, fading to white
  };
  midnight(MIDNIGHT);
  for (let b = 0; b < 3; b++) harbour(MIDNIGHT + 0.5 + b * 0.12, b, 'kamuro', COL.gold, 135, 300);
  towerShell(MIDNIGHT + 1.3, 'pistil', COL.gold, 78, 120, { core: COL.white });

  // act 1 (13..62 s): gold and silver. The tower chases round its levels; the harbour answers with chrysanthemums.
  let t = 13.2;
  while (t < 61) {
    const k = Math.floor((t - 13) / 4) % 6;
    if (k === 0) ringShot(t, 'pod', { n: 20, speed: 100, c: COL.gold, sweep: 1.6, glit: true });
    else if (k === 1) { fan(t, 'mast1', 0.3, { c: COL.silver }); fan(t + 0.35, 'mast1', 0.3 + 1.57, { c: COL.silver }); }
    else if (k === 2) ringShot(t, 'deck', { n: 18, speed: 92, c: COL.white, elev: 0.42, sweep: -1.4, breakC: COL.gold });
    else if (k === 3) { mine(t, 'crown', COL.gold, { c2: COL.white }); towerShell(t + 1.1, 'chrys', COL.silver, 66); }
    else if (k === 4) { ringShot(t, 'pod', { n: 14, speed: 88, c: COL.white }); ringShot(t + 0.5, 'deck', { n: 14, speed: 88, c: COL.gold, elev: 0.3, phase: 0.22 }); ringShot(t + 1.0, 'crown', { n: 14, speed: 88, c: COL.white, elev: 0.6 }); }
    else { fan(t, 'mast2', 1.0, { n: 9, spread: 2.4, c: COL.gold, stagger: 0.07 }); towerShell(t + 0.9, 'brocade', COL.gold, 70); }
    harbour(t + 0.6, k % 3, pick(['chrys', 'peony', 'brocade']), pick([COL.gold, COL.silver, COL.amber]), 96 + r() * 30, 240);
    harbour(t + 2.3, (k + 1) % 3, pick(['chrys', 'pistil']), pick([COL.silver, COL.gold]), 90 + r() * 30, 260, { core: COL.gold });
    harbour(t + 1.4, (k + 2) % 3, pick(['peony', 'crackle', 'palm']), pick([COL.gold, COL.white]), 85 + r() * 30, 220);
    if (k % 2) towerShell(t + 2.8, pick(['peony', 'chrys']), pick([COL.gold, COL.silver]), 60, 90);
    t += 3.9;
  }
  // act 2 (62..122 s): colour
  const HUES = [[COL.red, COL.white], [COL.green, COL.lemon], [COL.purple, COL.pink], [COL.blue, COL.silver], [COL.pink, COL.white], [COL.aqua, COL.lemon]];
  t = 62.5;
  while (t < 121) {
    const [c, d] = HUES[Math.floor((t - 62) / 8) % HUES.length], k = Math.floor((t - 62) / 3.3) % 5;
    if (k === 0) ringShot(t, 'pod', { n: 22, speed: 104, c, breakC: d });
    else if (k === 1) { ringShot(t, 'deck', { n: 12, speed: 90, c: d, elev: 0.3, sweep: 1.0 }); ringShot(t, 'deck', { n: 12, speed: 90, c, elev: 0.3, sweep: -1.0, phase: 0.26 }); }
    else if (k === 2) { mine(t, 'tip', c, { c2: d, speed: 140 }); towerShell(t + 1.0, 'ring', c, 68, 100, { core: d }); }
    else if (k === 3) { fan(t, 'mast1', t, { c, n: 8 }); fan(t + 0.2, 'mast2', t + 1.57, { c: d, n: 8 }); }
    else { ringShot(t, 'crown', { n: 18, speed: 110, c, elev: 0.8 }); towerShell(t + 0.9, 'pistil', c, 70, 130, { core: d }); }
    harbour(t + 0.4, k % 3, pick(['peony', 'pistil', 'ring', 'peony']), c, 100 + r() * 35, 250, { core: d, c2: c });
    harbour(t + 1.9, (k + 2) % 3, pick(['peony', 'chrys', 'crossette']), d, 95 + r() * 30, 270, { c2: c });
    if (k === 2) harbour(t + 2.6, 1, 'strobe', COL.white, 110, 300);
    harbour(t + 1.1, (k + 1) % 3, pick(['peony', 'ring', 'pistil']), pick([c, d]), 90 + r() * 30, 230, { core: COL.white, c2: d });
    if (k % 2 === 0) towerShell(t + 2.2, 'peony', d, 58, 80, { c2: c });
    t += 3.3;
  }
  // act 3 (122..182 s): willows, and gold falling from the tower
  waterfall(124, 20); waterfall(156, 16, 'deck');
  t = 123;
  while (t < 181) {
    const k = Math.floor((t - 123) / 4.2) % 4;
    if (k === 0) towerShell(t, 'willow', COL.gold, 80, 130);
    else if (k === 1) { fan(t, 'mast3', t * 0.7, { n: 5, spread: 1.2, c: COL.gold, speed: 135 }); towerShell(t + 1.4, 'kamuro', COL.gold, 84, 150); }
    else if (k === 2) ringShot(t, 'crown', { n: 12, speed: 70, c: COL.gold, elev: 0.9, glit: true, life: 2.1 });
    else towerShell(t, 'palm', COL.gold, 84, 120);
    harbour(t + 0.8, k % 3, pick(['willow', 'kamuro', 'willow', 'palm']), COL.gold, 110 + r() * 40, 270);
    harbour(t + 2.9, (k + 1) % 3, pick(['willow', 'brocade']), COL.gold, 105 + r() * 30, 250);
    harbour(t + 1.8, (k + 2) % 3, pick(['willow', 'crackle']), COL.gold, 100 + r() * 30, 300);
    t += 4.2;
  }
  // act 4 (182..242 s): crackle, strobe and crossing comets
  sparkle(183, 9); sparkle(214, 8, COL.silver);
  t = 182.5;
  while (t < 241) {
    const k = Math.floor((t - 182) / 3) % 6, c = pick([COL.purple, COL.lemon, COL.pink, COL.aqua, COL.green, COL.red]);
    if (k === 0) ringShot(t, 'pod', { n: 24, speed: 110, c: COL.white, breakC: c, glit: true });
    else if (k === 1) towerShell(t, 'crackle', COL.gold, 74, 110);
    else if (k === 2) { ringShot(t, 'deck', { n: 16, speed: 95, c, elev: 0.25, sweep: 0.8 }); ringShot(t + 0.9, 'crown', { n: 16, speed: 95, c: COL.white, elev: 0.6, sweep: -0.8 }); }
    else if (k === 3) { towerShell(t, 'strobe', COL.white, 76, 130); mine(t + 0.3, 'crown', c); }
    else if (k === 4) { fan(t, 'mast1', 0, { n: 9, spread: 2.6, c, stagger: 0.06 }); fan(t, 'mast1', 1.57, { n: 9, spread: 2.6, c, stagger: 0.06 }); }
    else towerShell(t, 'crossette', c, 80, 120, { c2: COL.white });
    harbour(t + 0.5, k % 3, pick(['crackle', 'crossette', 'strobe', 'ring']), c, 100 + r() * 30, 250, { c2: COL.white, core: COL.white });
    harbour(t + 1.7, (k + 1) % 3, pick(['crackle', 'peony', 'pistil']), pick([COL.gold, c]), 100 + r() * 30, 280, { core: COL.white });
    harbour(t + 1.1, (k + 2) % 3, pick(['strobe', 'crossette', 'peony']), pick([COL.white, c]), 95 + r() * 30, 230, { c2: COL.gold });
    t += 3;
  }
  // finale (242..290 s): everything, faster and faster
  t = 242;
  while (t < 284) {
    const p = (t - 242) / 42, gap = 2.3 - p * 1.55, [c, d] = HUES[Math.floor(t * 1.3) % HUES.length];
    ringShot(t, pick(['pod', 'deck', 'crown']), { n: 18 + Math.round(p * 10), speed: 100 + p * 20, c: pick([c, COL.white, COL.gold]), elev: r() * 0.7, breakC: r() < 0.5 ? d : null, glit: r() < 0.5 });
    if (r() < 0.7) fan(t + gap * 0.3, pick(['mast1', 'mast2', 'mast3']), r() * 6.28, { c: pick([COL.gold, COL.white, d]), n: 7 + Math.round(p * 4), spread: 2.2 });
    if (r() < 0.6 + p * 0.4) towerShell(t + gap * 0.5, pick(['peony', 'chrys', 'pistil', 'crackle', 'ring']), pick([c, d, COL.gold]), 64 + r() * 22, 100 + r() * 60, { core: COL.white });
    if (r() < 0.35) mine(t + gap * 0.7, 'tip', pick([COL.white, COL.gold, c]));
    for (let b = 0; b < 3; b++) if (r() < 0.62 + p * 0.38) harbour(t + r() * gap, b, pick(['peony', 'chrys', 'pistil', 'ring', 'crackle', 'brocade', 'peony']), pick([c, d, COL.gold, COL.white]), 95 + r() * 45, 230 + r() * 60, { core: COL.white, c2: d });
    t += gap;
  }
  // the last wall of gold, and the tower's last word
  waterfall(283, 9, 'pod', COL.white);
  for (let i = 0; i < 4; i++) {
    const tt = 285 + i * 0.75; midnight(tt, i % 2 ? COL.white : COL.gold, i % 2 ? COL.gold : COL.white);
    for (let b = 0; b < 3; b++) { harbour(tt + 0.2 + r() * 0.3, b, 'kamuro', COL.gold, 140, 290); harbour(tt + 0.5 + r() * 0.2, b, 'strobe', COL.white, 115, 240); }
    towerShell(tt + 0.4, 'kamuro', COL.gold, 92, 150);
  }
  towerShell(288.6, 'pistil', COL.white, 100, 170, { core: COL.gold }); sparkle(288, 7);

  // the steady run under every act, and a salvo where each act turns over
  fill(13.5, 61, 1.25, [COL.gold, COL.silver, COL.amber, COL.lemon], ['chrys', 'peony', 'brocade', 'palm', 'pistil']);
  fill(63, 121, 1.1, [COL.red, COL.green, COL.purple, COL.aqua, COL.pink, COL.blue, COL.lemon], ['peony', 'pistil', 'ring', 'chrys', 'peony']);
  fill(123, 181, 1.5, [COL.gold, COL.amber], ['willow', 'brocade', 'palm', 'chrys']);
  fill(183, 241, 1.05, [COL.aqua, COL.pink, COL.green, COL.red, COL.purple, COL.lemon, COL.silver], ['crackle', 'crossette', 'peony', 'ring', 'pistil', 'strobe']);
  fill(242, 284, 0.6, [COL.red, COL.green, COL.purple, COL.aqua, COL.pink, COL.gold, COL.lemon], ['peony', 'pistil', 'chrys', 'ring', 'crackle']);
  // the show loops in the page: a slow gold drift after the finale carries the sky into the next countdown
  fill(291.5, 299, 1.9, [COL.gold, COL.amber], ['willow', 'kamuro', 'brocade']);
  salvo(60.6, [COL.gold, COL.silver]); salvo(120.6, [COL.red, COL.pink, COL.purple, COL.aqua, COL.green]); salvo(181, [COL.gold, COL.amber], 'chrys'); salvo(240.4, [COL.aqua, COL.pink, COL.lemon, COL.green]);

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
