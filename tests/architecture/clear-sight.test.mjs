// Views stood clear of the neighbours, and planting kept off them (plan-studio/twins/src/twin/sight.ts): a building opened from a file on
// its real site has the houses round it drawn from LINZ outlines, and one of them can stand between the camera and the building.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hidden, taken } from '../../plan-studio/twins/src/twin/sight.ts';

const house = { ring: [[4, -5], [6, -5], [6, 5], [4, 5]], top: 5 }, at = [[0, 2, 0]];

test('a house in between hides it, from higher up it is seen over, and from the side it is clear', () => {
  assert.equal(hidden([10, 1.6, 0], at, [house]), 1);
  assert.equal(hidden([10, 14, 0], at, [house]), 0);
  assert.equal(hidden([0, 1.6, 12], at, [house]), 0);
  assert.equal(hidden([10, 1.6, 0], [[0, 2, 0], [8, 2, 1]], [house]), 0.5, 'the share of it that is cut off');
  assert.equal(hidden([10, 1.6, 0], at, []), 0);
});

test('nobody is stood inside a house, or with their nose against its wall', () => {
  assert.equal(hidden([5, 1.6, 0], [[20, 2, 0]], [house]), 1);
  assert.equal(hidden([7, 1.6, 0], [[20, 2, 0]], [house]), 1);
  assert.equal(hidden([5, 12, 0], [[20, 2, 0]], [house]), 0, 'well over its roof is all right');
});

test('nothing is planted in a neighbour, or tight against it', () => {
  assert.equal(taken(5, 0, [house], 0.9), true); assert.equal(taken(6.5, 0, [house], 0.9), true); assert.equal(taken(8, 0, [house], 0.9), false);
  assert.equal(taken(6.8, 5.8, [house], 1.2), true, 'off a corner as well'); assert.equal(taken(5, 0, [], 0.9), false);
});

test('the board moves the views when the neighbours arrive, and the shared-camera link is left alone', () => {
  const dock = readFileSync(new URL('../../plan-studio/twins/drop/dock.mjs', import.meta.url), 'utf8'), plan = readFileSync(new URL('../../plan-studio/twins/src/twin/projectPlan.ts', import.meta.url), 'utf8');
  assert.match(plan, /dispatchEvent\(new Event\('assembl:neighbours'\)\)/);
  assert.match(dock, /addEventListener\('assembl:neighbours',\(\)=>\{\s*if\(!app\|\|!opened\(\)\|\|new URLSearchParams\(location\.search\)\.has\('cam'\)\)return/);
});
