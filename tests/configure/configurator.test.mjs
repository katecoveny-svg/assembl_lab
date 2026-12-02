// configure/: the pool's quantities and the kit's hash state. Run: node --test tests/configure/configurator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { quantities, outline, area, perimeter, offset, FREEBOARD, SHAPES } from '../../configure/pool/geometry.js';
import { encode, decode, coerce } from '../../shared/configurator/state.js';

const close = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

test('rectangle quantities match hand arithmetic', () => {
  const q = quantities({ shape: 'rect', length: 4, width: 2.5, depth: 1.4 });
  close(q.planArea, 10);
  close(q.perimeter, 13);
  close(q.waterVolume, 10 * (1.4 - FREEBOARD));
  close(q.interiorArea, 10 + 13 * 1.4);
  close(q.copingLm, 13);
});

test('round pool approaches the ellipse', () => {
  const q = quantities({ shape: 'round', length: 3, width: 3, depth: 1.5 });
  close(q.planArea, Math.PI * 1.5 * 1.5, 0.03);
  close(q.perimeter, Math.PI * 3, 0.01);
});

test('every shape fills its length x width box and grows with size', () => {
  for (const { value } of SHAPES) {
    const pts = outline(value, 5, 3);
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    close(Math.max(...xs) - Math.min(...xs), 5, 1e-3);
    close(Math.max(...zs) - Math.min(...zs), 3, 1e-3);
    const a = quantities({ shape: value, length: 4, width: 2.5, depth: 1.4 });
    const b = quantities({ shape: value, length: 5, width: 2.5, depth: 1.4 });
    assert.ok(b.waterVolume > a.waterVolume && b.copingLm > a.copingLm, value);
    assert.ok(a.deckArea > 0, value);
  }
});

test('coping offset of a rectangle adds the right area', () => {
  const pts = outline('rect', 4, 2);
  close(area(offset(pts, 0.35)), 4.7 * 2.7, 1e-9);
  close(perimeter(offset(pts, 0.35)), 2 * (4.7 + 2.7), 1e-9);
});

const schema = { groups: [{ id: 'g', controls: [
  { key: 'shape', type: 'segmented', options: [{ value: 'rect' }, { value: 'round' }], default: 'rect' },
  { key: 'length', type: 'range', min: 2.4, max: 7, step: 0.1, default: 4.5 },
] }] };

test('hash round-trips and rejects bad values', () => {
  const h = encode(schema, { shape: 'round', length: 6.04 });
  assert.equal(h, 'shape=round&length=6.0');
  assert.deepEqual(decode(schema, '#' + h), { shape: 'round', length: 6 });
  assert.deepEqual(decode(schema, '#shape=hex&length=99'), { shape: 'rect', length: 7 });
  assert.deepEqual(decode(schema, ''), { shape: 'rect', length: 4.5 });
  assert.equal(coerce(schema.groups[0].controls[1], 'abc'), 4.5);
});
