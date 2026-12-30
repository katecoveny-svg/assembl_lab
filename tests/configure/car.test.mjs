// configure/car: the catalogue, the shareable link and the model file. Run: node --test tests/configure/car.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { schema, AXLES, PAINTS, MODES, LEATHERS, INLAYS, wheelbase } from '../../configure/car/options.js';
import { createStore } from '../../shared/configurator/state.js';

const here = new URL('../../configure/car/', import.meta.url);
const nodes = (file) => { const b = readFileSync(new URL(file, here)); assert.equal(b.toString('utf8', 0, 4), 'glTF'); return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))).nodes.map((n) => n.name); };
const controls = schema.groups.flatMap((g) => g.controls);

test('every control has a valid default and unique, labelled options', () => {
  assert.equal(new Set(controls.map((c) => c.key)).size, controls.length);
  for (const c of controls) {
    assert.ok(c.options.some((o) => o.value === c.default), c.key);
    assert.equal(new Set(c.options.map((o) => o.value)).size, c.options.length, c.key);
    for (const o of c.options) { assert.ok(o.label, c.key); if (c.type === 'swatch') assert.ok(o.swatch && o.note, `${c.key}: ${o.value}`); }
  }
});
test('a build survives the link', () => {
  const a = createStore(schema, { hash: false });
  a.set('paint', 'harbour'); a.set('wheel', 'aero'); a.set('leather', 'ivory'); a.set('setting', 'night');
  const code = a.encode();
  for (const part of ['paint=harbour', 'wheel=aero', 'leather=ivory', 'setting=night']) assert.ok(code.includes(part), code);
});
test('the model has every part the page asks for', () => {
  const car = nodes('car.glb'), cabin = nodes('cabin.glb');
  for (const n of ['body', 'paint2', 'arch', 'black', 'trim', 'chrome', 'steel2', 'glass', 'front', 'tail']) assert.ok(car.includes('car__' + n), n);
  for (const d of ['twin', 'five', 'aero']) assert.ok(car.includes(`wheel_${d}__rim`), d);
  for (const n of ['tyreset__rubber', 'brakedisc__disc', 'brakecaliper__caliper']) assert.ok(car.includes(n), n);
  for (const m of MODES) assert.ok(cabin.includes('con__mode' + m.value.toUpperCase()), m.value);
  for (const n of ['con__tan', 'con__thread', 'con__wood', 'knob__bronze', 'knob__rosee']) assert.ok(cabin.includes(n), n);
});
test('the axles match the drawing the model came from', () => {
  const src = readFileSync(new URL('build/car.py', here), 'utf8');
  const [f, r, radius] = src.match(/AX_F,AX_R,WR,ARCH,WZ=([-\d.]+),([-\d.]+),([-\d.]+)/).slice(1).map(Number);
  assert.deepEqual([f, r, radius], [AXLES.front, AXLES.rear, AXLES.height]);
  assert.ok(Math.abs(wheelbase() - 2.86) < 1e-9);
});
test('veneers are on disk, and no maker is named', () => {
  for (const i of INLAYS) if (i.file) for (const k of ['diff', 'nor', 'rough']) assert.ok(existsSync(new URL(`textures/${i.file}-${k}.webp`, here)));
  const text = [...PAINTS, ...LEATHERS].map((o) => o.label + o.note).join(' ') + readFileSync(new URL('index.html', here), 'utf8') + readFileSync(new URL('car.js', here), 'utf8');
  assert.doesNotMatch(text, /porsche|maserati|ferrari|bmw|audi|mercedes|aston|bentley|subaru|renault|fiat|winger/i);
});
