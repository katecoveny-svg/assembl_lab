// Auckland Live landmark models: real positions and sizes, labelled as models, and never drawn over Google's photo city.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LANDMARKS, bridgeDeckAt } from '../../auckland/live/landmarks-data.mjs';
import { toWorld } from '../../auckland/live/transit.js';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url));
const text = (p) => read(p).toString('utf8');
function glbJson(p) {
  const b = read(p);
  assert.equal(b.toString('latin1', 0, 4), 'glTF', p + ' is a GLB');
  const len = b.readUInt32LE(12); return JSON.parse(b.toString('utf8', 20, 20 + len));
}

test('landmark GLBs are the prototype\'s code-built models: no photographs, textures or foreign meshes', () => {
  for (const key of ['bridge', 'skytower']) {
    const p = 'auckland/live/data/landmarks/' + LANDMARKS[key].file, j = glbJson(p);
    assert.ok(read(p).length < 400_000, p + ' stays small for phones');
    assert.equal(j.images, undefined, p + ' has no images'); assert.equal(j.textures, undefined, p + ' has no textures');
    assert.deepEqual([...j.extensionsUsed].sort(), ['EXT_meshopt_compression', 'KHR_mesh_quantization']);
    const tris = j.meshes.flatMap((m) => m.primitives).reduce((s, pr) => s + j.accessors[pr.indices].count / 3, 0);
    assert.ok(tris < 15000, `${key}: ${tris} triangles`);
  }
});

test('Harbour Bridge follows the mapped alignment and real size; Sky Tower sits on the mapped OSM parts', () => {
  const b = LANDMARKS.bridge;
  assert.equal(b.lengthM, 1020);
  // OSM motorway bridge ends at St Marys Bay and Northcote Point: the model axis points between them
  const s = toWorld(-36.8355936, 174.7422195), n = toWorld(-36.8268868, 174.748127);
  const heading = Math.atan2(-(n.z - s.z), n.x - s.x);
  assert.ok(Math.abs(heading - b.rotY) < 0.02, `heading ${heading} vs ${b.rotY}`);
  const mid = { x: (s.x + n.x) / 2, z: (s.z + n.z) / 2 };
  assert.ok(Math.hypot(mid.x - b.x, mid.z - b.z) < 30, 'centred on the mapped run');
  assert.ok(Math.abs(bridgeDeckAt(b.x, b.z) - 43.75) < 0.01, 'about 43 m over the main span');
  assert.equal(bridgeDeckAt(b.x + 200, b.z + 200), null, 'off the bridge');
  assert.ok(bridgeDeckAt(b.x + Math.cos(b.rotY) * 505, b.z - Math.sin(b.rotY) * 505) < 17, 'low at the abutments');
  const st = JSON.parse(text('auckland/3d/skytower-parts.json')), sc = st.scale;
  const xs = st.parts.flatMap((p) => p.points.map(([x]) => x / sc)), zs = st.parts.flatMap((p) => p.points.map(([, z]) => z / sc));
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  assert.ok(Math.hypot(cx - LANDMARKS.skytower.x, cz - LANDMARKS.skytower.z) < 1, 'Sky Tower on the mapped parts');
  assert.equal(LANDMARKS.skytower.heightM, 328);
});

test('models are hidden whenever Google\'s tiles are drawn, and labelled as models in the credit and sources', () => {
  const scene = text('auckland/live/scene.js'), app = text('auckland/live/app.js'), html = text('auckland/live/index.html');
  const on = scene.slice(scene.indexOf('async function setPhotoMesh'), scene.indexOf('} else {', scene.indexOf('async function setPhotoMesh')));
  assert.match(on, /landmarks\.group\.visible = false/);
  assert.match(scene, /\} else \{[\s\S]{0,400}landmarks\.group\.visible = true/);
  assert.doesNotMatch(scene, /Auckland_Harbour_Bridge'|deckSeg/, 'the old box bridge is gone');
  assert.match(scene, /new T\.WebGLRenderer\(\{ canvas, antialias: true/);
  const credit = html.match(/<p id="credit"[\s\S]*?<\/p>/)[0];
  assert.match(credit, /<span id="lm-note">[^<]*3D models, not photographs<\/span>/);
  assert.match(app, /lmNote\.hidden = googleOn/);
  assert.match(app, /Landmark models\.<\/b> The Harbour Bridge and Sky Tower are simplified 3D models built in code by assembl, not photographs/);
  assert.match(text('auckland/live/SOURCE.md'), /## Landmark models/);
});
