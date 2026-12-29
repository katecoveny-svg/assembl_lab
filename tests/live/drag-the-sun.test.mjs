// Room sunlight: the sun is dragged across its own sky. What is checked here is the sky (plan-studio/twins/drop/sunsky.mjs) and what a touched spot can see
// of it (plan-studio/twins/src/twin/light/floorsun.ts), in a plain room with one window where the answer can be worked out by hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SPAN, STEPS, calendar, clock } from '../../plan-studio/twins/drop/sunsky.mjs';
import { reach } from '../../plan-studio/twins/src/twin/light/floorsun.ts';
import { Tracer } from '../../plan-studio/twins/src/twin/light/trace.ts';

const at = (p) => new URL('../../' + p, import.meta.url), read = (p) => fs.readFileSync(at(p), 'utf8'), RAD = Math.PI / 180;
/** how high the sun is at a latitude, by a clock that says noon when it is noon */
const place = (lat) => (h, md) => { const [m, d] = md.split('-').map(Number), n = (Date.UTC(2026, m - 1, d) - Date.UTC(2025, 11, 21)) / 864e5, dec = -23.44 * Math.cos((2 * Math.PI * n) / 365.25) * RAD, p = lat * RAD; return Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos((h - 12) * 15 * RAD)) / RAD; };
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not ${b}`);

test('Drag the sun: the sky is the half of the year with today in it, highest in midsummer', () => {
  const cal = calendar(place(-36.8), new Date(2026, 11, 30)); assert.equal(cal.falls, true);
  assert.equal(cal.day(0).md, '12-21'); assert.equal(cal.day(STEPS).md, '06-21'); assert.equal(cal.day(6).month, 'March');
  near(Math.asin(cal.up(0, 0)) / RAD, 76.6, 0.2, 'midsummer noon'); near(Math.asin(cal.up(0, STEPS)) / RAD, 29.8, 0.2, 'midwinter noon');
  for (const f of [0, 4.5, 12]) near(cal.noon(cal.day(f).md), 12, 0.03, 'noon');
  // at the middle of September the days to come are the ones between it and midsummer
  const spring = calendar(place(-36.8), new Date(2026, 8, 15)); assert.equal(spring.day(0).md, '12-21'); assert.equal(spring.day(STEPS).md, '06-21'); assert.equal(spring.day(6).month, 'September');
  // and north of the line midsummer is in June
  const north = calendar(place(51.5), new Date(2026, 11, 30)); assert.equal(north.falls, false); assert.ok(north.up(0, STEPS) > north.up(0, 0));
});

test('Drag the sun: a place in the sky is one hour of one day, and back again', () => {
  for (const lat of [-36.8, 51.5]) {
    const cal = calendar(place(lat), new Date(2026, 1, 1));
    for (const H of [-60, -20, 0, 35, 62]) for (const f of [0.5, 3, 7.25, 11]) near(cal.year(H, cal.up(H, f)), f, 0.02, `${lat} ${H}`);
    // above the highest day or below the lowest there is no sun: the nearest day, and past it
    const hi = cal.falls ? 0 : STEPS; assert.ok(cal.falls ? cal.year(0, 0.999) < 0 : cal.year(0, 0.999) > STEPS); assert.ok(cal.falls ? cal.year(0, 0.05) > STEPS : cal.year(0, 0.05) < 0); assert.ok(cal.up(0, hi) > cal.up(0, STEPS - hi));
    // it sets where it says it does
    for (const f of [0, 6, 12]) { const s = cal.side(f, 0); near(cal.up(s, f), 0, 0.002, 'sunset'); assert.ok(s < SPAN && cal.side(f) > s); }
  }
});

test('Drag the sun: the hour is said as a clock says it, to five minutes', () => {
  assert.equal(clock(8.25), '8:15 am'); assert.equal(clock(12), '12:00 pm'); assert.equal(clock(0.01), '12:00 am'); assert.equal(clock(11.99), '12:00 pm'); assert.equal(clock(20.69), '8:40 pm');
});

test('Drag the sun: a spot sees the sun through the window and nowhere else', () => {
  const W = [204, 204, 204], w = 0.1, P = [], C = [], K = [], Q = [], put = (x0, y0, z0, x1, y1, z1, c, k = 0, part = 0) => {
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    for (const f of [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2], [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5]]) { for (const i of f) P.push(...v[i]); C.push(...c); K.push(k); Q.push(part); }
  };
  // five metres by four, 2.5 m high, with a window from 0.8 to 2.1 m up and from 1 to 3 m along the wall at x = 0
  put(-w, -0.2, -w, 5 + w, 0, 4 + w, [120, 80, 50], 0, 1); put(-w, 2.5, -w, 5 + w, 2.7, 4 + w, W, 0, 2); put(-w, 0, -w, 5 + w, 2.5, 0, W); put(-w, 0, 4, 5 + w, 2.5, 4 + w, W); put(5, 0, 0, 5 + w, 2.5, 4, W);
  put(-w, 0, 0, 0, 0.8, 4, W); put(-w, 2.1, 0, 0, 2.5, 4, W); put(-w, 0.8, 0, 0, 2.1, 1, W); put(-w, 0.8, 3, 0, 2.1, 4, W); put(-0.05, 0.8, 1, -0.04, 2.1, 3, W, 2); put(-60, -1.2, -60, 60, -1, 60, [60, 70, 40], 3, 3);
  const t = new Tracer({ pos: new Float32Array(P), rgb: new Uint8Array(C), kind: new Uint8Array(K), part: new Uint16Array(Q), tris: K.length }, [{ x0: 0, x1: 5, z0: 0, z1: 4, y: 0 }], { min: [-w, -0.2, -w], max: [5 + w, 2.7, 4 + w] });
  const names = ['the wall', 'the floor', 'the ceiling', 'the ground'].map((n, i) => ({ up: n, down: n, side: n, wall: i === 0 })), spot = [1.6, 0, 2.1], eye = [4, 1.6, 2.1], d = spot.map((v, i) => v - eye[i]), l = Math.hypot(...d), dirs = [], want = [];
  for (let a = 4; a < 80; a += 2) for (let b = 100; b < 262; b += 3) {
    const v = [Math.cos(a * RAD) * Math.cos(b * RAD), Math.sin(a * RAD), Math.cos(a * RAD) * Math.sin(b * RAD)]; dirs.push(...v);
    // where that way crosses the outside and the inside of the wall: clear of the edges of the window by a hand's breadth, or well away from it
    const cross = [0, -w].map((x) => { const k = (x - spot[0]) / v[0]; return [spot[1] + v[1] * k, spot[2] + v[2] * k]; }), in_ = (m) => cross.every(([y, z]) => y > 0.8 + m && y < 2.1 - m && z > 1 + m && z < 3 - m), off = cross.some(([y, z]) => y < 0.8 - 0.1 || y > 2.1 + 0.1 || z < 1 - 0.1 || z > 3 + 0.1);
    want.push(in_(0.1) ? 1 : off ? 0 : -1);
  }
  const r = reach(t, [...eye, ...d.map((v) => v / l)], new Float32Array(dirs), names, null, 0); assert.equal(r.on, 'the floor'); spot.forEach((v, i) => near(r.spot[i], v, 0.006, 'spot'));
  let clear = 0, shut = 0; want.forEach((q, i) => { if (q === 1) { clear++; assert.equal(r.lit[i], 1, `clear ${i}`); } else if (q === 0) { shut++; assert.equal(r.lit[i], 0, `shut ${i}`); } }); assert.ok(clear > 40 && shut > 400, `${clear} ${shut}`);
  // the ceiling, from below, never does; and what is touched past the end of the world is nothing
  const up = reach(t, [4, 1.6, 2, 0, 1, 1e-5], new Float32Array(dirs), names, null); assert.equal(up.on, 'the ceiling'); assert.ok(up.lit.every((v) => v === 0));
  assert.equal(reach(t, [0, 40, 0, 0, 1, 1e-5], new Float32Array(dirs), names, null), null);
});

test('Drag the sun: the page opens on it, with one line of words, and what was there is still a tap away', () => {
  const page = read('slow-light/index.html'), tool = read('plan-studio/twins/drop/index.html'), dock = read('plan-studio/twins/drop/dock.mjs'), sun = read('plan-studio/twins/drop/sun.mjs'), css = read('plan-studio/twins/drop/sun.css');
  assert.match(page, /<iframe src="\/plan-studio\/twins\/drop\/\?example=1&amp;sun=1&amp;in=page"/); assert.match(tool, /sun\.css\?v=\d+/); assert.match(dock, /import\('\.\/sun\.mjs\?v=\d+'\)/);
  // a building whose rooms are not known has its light let in slowly instead
  assert.match(dock, /if\(slowFirst\|\|sunFirst\)/); for (const h of ['/plan-studio/twins/drop/?example=1&amp;slow=1', '/slow-light/after-dark/', '/plan-studio/twins/drop/?drop=1&amp;sun=1']) assert.ok(page.includes(`href="${h}"`), h);
  const hint = sun.match(/'sunhint','([^']+)'/)[1]; assert.ok(hint.length < 42 && !hint.includes('!'), hint);
  const words = page.slice(page.indexOf('<dl class="facts">'), page.indexOf('</dl>')).replace(/<[^>]+>/g, ' ').trim().split(/\s+/).length; assert.ok(words < 130, `${words} words in the notes`);
  for (const n of ['day', 'low', 'dusk']) assert.ok(fs.statSync(at(`plan-studio/twins/drop/media/sky-${n}.webp`)).size < 32e3, n);
  for (const [, f] of sun.matchAll(/stand-\$\{h\[1\]\}|'(living|kitchen|bed|deck)'/g)) if (f) assert.ok(fs.existsSync(at(`plan-studio/twins/drop/media/stand-${f}.webp`)), f);
  assert.match(sun, /from'\.\/sunsky\.mjs\?v=\d+'/); assert.match(css, /prefers-reduced-motion/); assert.match(read('plan-studio/twins/drop/sunsky.mjs'), /role="slider"/);
  // nothing sounds by itself
  assert.doesNotMatch(sun, /new Audio|\.mp3/);
});

test('Drag the sun: the view is held back when the eye opens for a room, and only then', () => {
  const app = read('plan-studio/twins/src/twin/app.ts'), gi = read('plan-studio/twins/src/twin/light/gi.ts'), sun = read('plan-studio/twins/drop/sun.mjs');
  // every other page draws what is outside at full strength
  assert.match(gi, /held = shared\(1\)/); assert.match(app, /held = view \? Math\.max\([^;]+\) : 1;/); assert.match(sun, /E\.grade=\{[^}]*view:[\d.]+\}/); assert.match(sun, /E\.grade=null/);
  // what the windows mirror is a picture of the outside as it is
  assert.match(app, /view\.value = 1;\s+try \{ cube\.update/);
  // lamps and daylight cross: the eye goes with the light while it changes, and the day comes up through theirs
  assert.match(app, /asked && this\.traced\.fading \?/); assert.match(read('plan-studio/twins/src/twin/light/asked.ts'), /if \(this\.dawn\) \{ this\.dawn = false; t\.soft = 0\.7; t\.toward\(v\); \} else t\.lead\(v\);/);
});
