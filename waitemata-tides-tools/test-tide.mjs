// Deterministic checks for waitemata-tides/tide.js against the published LINZ events (node test-tide.mjs).
// No network. Checks daylight saving, day lengths, the next high and low, the computed curve and the sun.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as T from '../waitemata-tides/tide.js';

const days = JSON.parse(readFileSync(fileURLToPath(new URL('../waitemata-tides/data/events.json', import.meta.url)), 'utf8'));
const ev = T.flatten(days);
let n = 0;
const check = (name, fn) => { fn(); n++; console.log('ok', name); };

check('coverage: 7057 published events, 1826 days, 2025-01-01 to 2029-12-31', () => {
  assert.equal(ev.length, 7057);
  assert.equal(Object.keys(days).length, 1826);
  assert.equal(ev[0].date, '2025-01-01'); assert.equal(ev.at(-1).date, '2029-12-31');
});
check('events alternate high and low, strictly in time order', () => {
  for (let i = 1; i < ev.length; i++) { assert.ok(ev[i].t > ev[i - 1].t); assert.notEqual(ev[i].kind, ev[i - 1].kind); }
});
check('every published clock and zone matches the epoch in Pacific/Auckland', () => {
  for (const e of ev) { assert.equal(T.clockOf(e.t), e.clock, e.date + ' ' + e.clock); assert.equal(T.zoneName(e.t), e.zone, e.date + ' ' + e.clock); assert.equal(T.dateOf(e.t), e.date); }
});
check('day lengths: 23 h on the spring-forward day, 25 h on the fall-back day, 24 h otherwise', () => {
  const len = (d) => { const [a, b] = T.dayRange(d); return (b - a) / 3600; };
  assert.equal(len('2026-09-27'), 23); assert.equal(len('2026-04-05'), 25); assert.equal(len('2026-12-09'), 24);
  assert.equal(len('2025-04-06'), 25); assert.equal(len('2029-04-01'), 25); assert.equal(len('2029-09-30'), 23);
  assert.equal(T.clockOf(T.dayStart('2026-09-27')), '00:00'); assert.equal(T.clockOf(T.dayStart('2026-04-05')), '00:00');
});
check('the repeated hour on 6 April 2025: 02:33 NZDT is the first 02:33', () => {
  const e = ev.find((x) => x.date === '2025-04-06' && x.clock === '02:33');
  assert.equal(e.zone, 'NZDT'); assert.equal(T.offsetMinutes(e.t), 780);
  const f = ev.find((x) => x.date === '2029-04-01' && x.clock === '02:27');
  assert.equal(f.zone, 'NZST'); assert.equal(T.offsetMinutes(f.t), 720);
});
check('next high and low at a known moment (24 Nov 2026, 12:00 NZDT)', () => {
  const t = Date.UTC(2026, 10, 23, 23, 0) / 1000;
  const g = T.glance(ev, t);
  assert.equal(g.high.clock, '19:50'); assert.equal(g.low.clock, '13:32'); assert.equal(g.low.date, '2026-11-24');
});
check('the computed curve passes exactly through every published value and stays between neighbours', () => {
  for (let i = 0; i < ev.length - 1; i++) {
    const a = ev[i], b = ev[i + 1];
    assert.equal(T.heightAt(ev, a.t).h, a.h);
    const mid = T.heightAt(ev, (a.t + b.t) / 2).h;
    assert.ok(Math.abs(mid - (a.h + b.h) / 2) < 1e-9);
    const q = T.heightAt(ev, a.t + (b.t - a.t) * 0.25).h;
    assert.ok(q >= Math.min(a.h, b.h) - 1e-9 && q <= Math.max(a.h, b.h) + 1e-9);
  }
  assert.equal(T.heightAt(ev, ev[0].t - 60), null); assert.equal(T.heightAt(ev, ev.at(-1).t + 60), null);
});
check('end of coverage: no next high after the last published high', () => {
  const lastHighT = [...ev].reverse().find((e) => e.kind === 'High').t;
  assert.equal(T.nextOf(ev, lastHighT, 'High'), null);
});
check('sun: highest about 76.6 degrees at the December solstice, about 29.7 in June, noon near 13:14 NZDT in December', () => {
  let best = { alt: -90 };
  const [a, b] = T.dayRange('2026-12-21');
  for (let t = a; t < b; t += 60) { const s = T.sunPosition(t); if (s.alt > best.alt) best = { alt: s.alt, t, az: s.az }; }
  assert.ok(Math.abs(best.alt - 76.6) < 0.4, 'Dec max ' + best.alt);
  assert.ok(Math.abs(best.az - 0) < 3 || Math.abs(best.az - 360) < 3, 'sun due north at noon ' + best.az);
  const noonMin = T.aklParts(best.t).hh * 60 + T.aklParts(best.t).mm;
  assert.ok(Math.abs(noonMin - (13 * 60 + 18)) < 8, 'solar noon ' + T.clockOf(best.t));
  let jun = -90; const [c, d] = T.dayRange('2026-06-21');
  for (let t = c; t < d; t += 60) jun = Math.max(jun, T.sunPosition(t).alt);
  assert.ok(Math.abs(jun - 29.7) < 0.4, 'Jun max ' + jun);
  // sunrise in the east-north-east and sunset in the west-south-west in December
  let rise = null, set = null; let prev = T.sunPosition(a).alt;
  for (let t = a + 60; t < b; t += 60) { const s = T.sunPosition(t); if (prev < -0.833 && s.alt >= -0.833) rise = { t, az: s.az }; if (prev >= -0.833 && s.alt < -0.833) set = { t, az: s.az }; prev = s.alt; }
  assert.ok(rise.az > 110 && rise.az < 125, 'rise az ' + rise.az); assert.ok(set.az > 235 && set.az < 250, 'set az ' + set.az);
  console.log('   21 Dec 2026 sunrise', T.clockOf(rise.t), 'sunset', T.clockOf(set.t), 'max', best.alt.toFixed(2));
});
console.log(n, 'checks passed');
check('moon: full at the total lunar eclipse of 3 March 2026, new near 17 February 2026 (annular eclipse)', () => {
  const full = T.moonPosition(Date.UTC(2026, 2, 3, 11, 33) / 1000).frac;
  const neu = T.moonPosition(Date.UTC(2026, 1, 17, 12, 0) / 1000).frac;
  assert.ok(full > 0.99, 'full ' + full); assert.ok(neu < 0.01, 'new ' + neu);
});
console.log(n, 'checks passed in all');
