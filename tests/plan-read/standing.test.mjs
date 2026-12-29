// Where the first view of a home stands when its land slopes: over the land, never under it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { above } from '../../plan-studio/twins/src/twin/standing.ts';
import plan from '../../plan-studio/twins/src/twin/plan16a.json' with { type: 'json' };

test('on flat land the eye stays where it was put', () => {
  assert.equal(above([20, 1.65, 20], [0, 1.8, 0], () => 0, 1.35), 1.65);
});

test('uphill of the timber home the eye is lifted clear of its own slope', () => {
  const f = plan.site.fall, land = (x, z) => f.y + f.slopeX * (x - f.at[0]) + f.slopeZ * (z - f.at[1]);
  const eye = [-24.9, 3.3, -36.1], y = above(eye, [-1.2, 2.7, -5.1], land, 1.35);
  assert.ok(land(eye[0], eye[2]) > eye[1], 'where it first stood is inside the hill');
  assert.ok(y >= land(eye[0], eye[2]) + 1.35 - 1e-9);
});

test('a rise between the eye and the home is looked over', () => {
  const land = (x) => (x > 8 && x < 12 ? 3 : 0), eye = [20, 1.6, 0], look = [0, 1.5, 0], y = above(eye, look, land, 1.35);
  for (let i = 1; i <= 17; i++) { const t = i / 20, x = 20 - 20 * t; assert.ok(y + (1.5 - y) * t >= land(x) + 0.44, `clear at ${x} m`); }
});
