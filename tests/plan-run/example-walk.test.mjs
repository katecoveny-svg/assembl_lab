// The example house can be walked: up its outside steps, along the deck, in through the open doors, to a bedroom and out again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { navFromPlan, step, EYE } from '../../plan-studio/twins/src/twin/walkNav.ts';

const plan = JSON.parse(readFileSync(new URL('../../plan-studio/twins/drop/hero.plan.json', import.meta.url), 'utf8'));
const nav = navFromPlan(plan), ground = () => -4.9;
function walker(x, z, floor) {
  let p = { x, y: floor + EYE, z };
  return (tx, tz) => {
    for (let i = 0; i < 1200; i++) { const dx = tx - p.x, dz = tz - p.z, L = Math.hypot(dx, dz); if (L < 0.06) break; p = step(nav, p, (dx / L) * 0.03, (dz / L) * 0.03, ground); }
    return { x: p.x, z: p.z, floor: Math.round((p.y - EYE) * 100) / 100, there: Math.hypot(tx - p.x, tz - p.z) < 0.4 };
  };
}

test('from the car bay up the steps to the deck, one landing at a time', () => {
  const go = walker(-7.2, 7.5, -5);
  for (const [x, z, floor] of [[-6.4, 3.94, -4.9], [-4.7, 3.94, -4.27], [-4.7, 7.1, -2.81], [-3.64, 7.1, -2.81], [-3.64, 3.94, -1.35], [-0.9, 3.94, 0]]) {
    const at = go(x, z); assert.ok(at.there, `reached ${x}, ${z}`); assert.ok(Math.abs(at.floor - floor) < 0.15, `${at.floor} beside ${floor}`);
  }
});

test('round the deck, in through the living room doors, down the hall, and out from the bedroom', () => {
  const go = walker(-0.6, 4, 0);
  for (const [x, z] of [[-0.6, 9.5], [1.75, 9], [1.75, 6.5], [4.3, 4], [6, 3.86], [7.75, 3.86], [7.75, 5.2], [8.85, 6.8], [8.85, 8.35]]) { const at = go(x, z); assert.ok(at.there, `reached ${x}, ${z}, stopped at ${at.x.toFixed(2)}, ${at.z.toFixed(2)}`); assert.equal(at.floor, 0); }
});

test('the balustrade holds at every open edge, and is left out where the steps arrive', () => {
  for (const [x, z, tx, tz] of [[3, 11, 3, 14], [4.6, 10.5, 8, 10.5], [-0.8, 9, -4, 9], [8.8, 8.4, 8.8, 12], [5, -1.5, 9, -1.5]]) { const at = walker(x, z, 0)(tx, tz); assert.ok(!at.there && at.floor === 0, `stopped at ${at.x.toFixed(2)}, ${at.z.toFixed(2)}`); }
  assert.ok(!nav.barriers.some((b) => b.what === 'balustrade' && Math.abs(b.a[0] + 1.21) < 0.01 && Math.min(b.a[1], b.b[1]) < 3.9 && Math.max(b.a[1], b.b[1]) > 4));
});
