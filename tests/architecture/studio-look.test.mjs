// The studio look for an opened model on the 3D page: world-metre UVs for a model with none, the Finishes groups and surfaces,
// the sky presets, the main front, and what must not be in the repository (client names, artwork, binary assets).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { boxUV, boxUVs, courseHeight } from '../../plan-studio/twins/src/twin/worldUV.ts';
import { GROUPS, SURFACES, groupOf, optionsFor, overridable, sanitise, parseStore, readOverrides, writeOverrides, modelKey, panelRows, backKindFor, KEEP_MODELS, FINISHES_LABEL, STORE_KEY } from '../../plan-studio/twins/src/twin/dressSurfaces.ts';
import { classify, FINISHES } from '../../plan-studio/twins/src/twin/dressRules.ts';
import { BACK_KINDS } from '../../plan-studio/twins/src/twin/handoff.ts';
import { SKY_PRESETS, SKY_KEYS, sunVector, bearingOf, presetBearing, bearingWords, wrap360, SKY_NOTE } from '../../plan-studio/twins/src/twin/skyLook.ts';
import { frontDirection } from '../../plan-studio/twins/src/twin/frontView.ts';
import { brickBoxGLB, BRICK_BOX } from './fixtures/make-brick-box.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const TW = 'plan-studio/twins/src/twin/';

// --- world-metre UVs ------------------------------------------------------------------------------------------------------
test('the invented brick box carries no UVs, as an IFC export usually does not', () => {
  const { json } = brickBoxGLB();
  for (const m of json.meshes) assert.equal(m.primitives[0].attributes.TEXCOORD_0, undefined);
});

/** the positions and normals of one mesh of the brick box, read back from the GLB */
function meshOf(name) {
  const { glb, json } = brickBoxGLB();
  const jl = glb.readUInt32LE(12), bin = glb.subarray(20 + jl + 8);
  const i = json.meshes.findIndex((m) => m.name === name), prim = json.meshes[i].primitives[0], view = (a) => json.bufferViews[json.accessors[a].bufferView];
  const f32 = (a) => { const v = view(a); return new Float32Array(bin.buffer.slice(bin.byteOffset + v.byteOffset, bin.byteOffset + v.byteOffset + v.byteLength)); };
  return { pos: f32(prim.attributes.POSITION), nor: f32(prim.attributes.NORMAL), t: json.nodes.find((n) => n.mesh === i).translation };
}

test('box-projected UVs are in metres: a wall 12 m long and 6 m tall spans 12 / tile by 6 / tile', () => {
  const { pos, nor, t } = meshOf('Basic Wall: brick');
  const world = pos.map((v, k) => v + t[k % 3]);
  const tile = 1.05, uv = boxUVs(world, nor, { tile });
  // the +z face (the front): u runs along x (12 m), v up y (6 m)
  const front = []; for (let i = 0; i < nor.length / 3; i++) if (nor[i * 3 + 2] === 1) front.push([uv[i * 2], uv[i * 2 + 1]]);
  const us = front.map((p) => p[0]), vs = front.map((p) => p[1]);
  assert.ok(Math.abs(Math.max(...us) - Math.min(...us) - BRICK_BOX.w / tile) < 1e-4);
  assert.ok(Math.abs(Math.max(...vs) - Math.min(...vs) - BRICK_BOX.h / tile) < 1e-4);
  // the side face (+x): u runs along z (8 m)
  const side = []; for (let i = 0; i < nor.length / 3; i++) if (nor[i * 3] === 1) side.push(uv[i * 2]);
  assert.ok(Math.abs(Math.max(...side) - Math.min(...side) - BRICK_BOX.d / tile) < 1e-4);
  // the top face (+y): x, z
  const top = []; for (let i = 0; i < nor.length / 3; i++) if (nor[i * 3 + 1] === 1) top.push([uv[i * 2], uv[i * 2 + 1]]);
  assert.ok(Math.abs(Math.max(...top.map((p) => p[1])) - Math.min(...top.map((p) => p[1])) - BRICK_BOX.d / tile) < 1e-4);
});

test('a brick course reads at 75 mm: the scan holds 14 courses in 1.05 m', () => {
  assert.ok(Math.abs(courseHeight(1.05, 14) - 0.075) < 1e-9);
  // and the page lays the brick scan at 1.05 m, which is what the stills measure (76 mm)
  assert.match(read(TW + 'dressModel.ts'), /brick: \{ set: 'brick', size: 1\.05 \}/);
});

test('UVs follow the part: a scale and a turn are undone first, so courses stay level and 1 uv unit is one tile', () => {
  const pos = [0, 0, 0, 2, 0, 0, 2, 1, 0], nor = [0, 0, 1, 0, 0, 1, 0, 0, 1];
  // scaled 3x: the wall is 6 m wide in the scene
  const a = boxUVs(pos, nor, { tile: 1, scale: [3, 1, 1] });
  assert.deepEqual([a[2], a[3]], [6, 0]);
  // turned a quarter round the vertical axis (x → -z): the face now faces +x and u runs along z
  const rot = [0, 0, 1, 0, 1, 0, -1, 0, 0], b = boxUVs(pos, nor, { tile: 1, rot });
  assert.ok(Math.abs(Math.abs(b[2] - b[0]) - 2) < 1e-9 && b[3] === b[1]);
});

test('roofs run down the slope, doors turn the grain', () => {
  const n = [0, Math.SQRT1_2, Math.SQRT1_2];
  const [u0, v0] = boxUV([0, 0, 0], n, { slope: true, tile: 1 }), [u1, v1] = boxUV([0, 1, -1], n, { slope: true, tile: 1 });   // up the slope
  assert.ok(Math.abs(u1 - u0) < 1e-9, 'moving up the slope does not move across the seams');
  assert.ok(Math.abs(Math.abs(v1 - v0) - Math.SQRT2) < 1e-9);
  const [pu, pv] = boxUV([1, 2, 3], [0, 0, 1], { tile: 1 }), [du, dv] = boxUV([1, 2, 3], [0, 0, 1], { tile: 1, upright: true });
  assert.deepEqual([du, dv], [pv, pu]);
});

// --- Finishes: groups and surfaces ----------------------------------------------------------------------------------------
test('every finish belongs to one group, and each group the prototype names exists', () => {
  for (const f of Object.keys(FINISHES)) assert.ok(GROUPS.some((g) => g.finishes.includes(f)), `${f} has a group`);
  const seen = GROUPS.flatMap((g) => g.finishes);
  assert.equal(new Set(seen).size, seen.length, 'no finish in two groups');
  for (const id of ['timber', 'walls', 'steel', 'concrete', 'ground', 'roofing', 'brick', 'roads', 'pavers', 'glazing']) assert.ok(GROUPS.some((g) => g.id === id), id);
});

test('synthetic material names land in the right group', () => {
  const g = (cls, material, extra = {}) => groupOf(classify({ cls, material, ...extra }).finish);
  assert.equal(g('IfcPlate', 'System Panel'), 'glazing');
  assert.equal(g('IfcBuildingElementProxy', 'Window_Pane'), 'glazing');
  assert.equal(g('IfcBuildingElementProxy', 'Curtain Panel - spandrel glass'), 'glazing');
  assert.equal(g('IfcMember', 'Aluminium - Anodised'), 'steel');
  assert.equal(g('IfcRailing', 'Handrail'), 'steel');
  assert.equal(g('IfcRoof', 'Colorsteel Standing Seam'), 'roofing');
  assert.equal(g('', 'Fascia and gutter'), 'roofing');
  assert.equal(g('', 'Colorsteel corrugate'), 'roofing');
  assert.equal(g('IfcWall', 'Brick - Heritage'), 'brick');
  assert.equal(g('IfcWall', 'Cedar weatherboard'), 'timber');
  assert.equal(g('IfcCovering', 'Soffit lining'), 'timber');
  assert.equal(g('IfcMember', 'CLT beam'), 'timber', 'cross-laminated timber is timber');
  assert.equal(g('IfcMember', 'Rectangular Mullion'), 'steel', 'a member is taken as a frame unless it is named as timber');
  assert.equal(g('IfcMember', 'Timber - Glulam'), 'timber');
  assert.equal(g('IfcWall', 'Plasterboard - drywall'), 'walls');
  assert.equal(g('IfcWall', ''), 'walls');
  assert.equal(g('IfcSlab', 'Concrete - Cast-in-Place'), 'concrete');
  assert.equal(g('', 'Foundation footing'), 'concrete');
  assert.equal(g('IfcBuildingElementProxy', 'Paving - forecourt'), 'pavers');
  assert.equal(g('', 'Visitor parking'), 'roads');
  assert.equal(g('', 'Asphalt road'), 'roads');
  assert.equal(g('IfcSite', 'Topography'), 'ground');
  assert.equal(g('IfcBuildingElementProxy', 'Lawn'), 'ground');
  assert.equal(g('IfcFurnishingElement', 'Fabric - Upholstery'), 'furnishings');
});

test('surfaces: the prototype palette, glass only for glazing, nothing for furnishings', () => {
  assert.equal(SURFACES.sunsetGlass.colour, 0xb67247);
  assert.equal(SURFACES.darkBronze.colour, 0x241b16);
  assert.equal(SURFACES.heritageBrick.colour, 0xe29b76);
  assert.equal(Object.keys(SURFACES).length, 16);   // 12 from the prototype's palette, 4 more glasses
  assert.ok(optionsFor('glazing').length >= 2 && optionsFor('glazing').every((s) => s.finish === 'glass'));
  for (const id of ['timber', 'walls', 'steel', 'concrete', 'ground', 'roofing', 'brick', 'roads', 'pavers']) assert.ok(optionsFor(id).length >= 8 && optionsFor(id).every((s) => s.finish !== 'glass'), id);
  assert.deepEqual(optionsFor('furnishings'), []);
  assert.equal(overridable('furnishings'), false);
  assert.match(FINISHES_LABEL, /finishes interpreted from the model’s classes and names; choices are proposed, not specified/i);
});

test('choices: unknown groups and unsuitable surfaces are dropped; the store keeps the newest models', () => {
  assert.deepEqual(sanitise({ timber: 'cedar', glazing: 'brick', walls: 'nonsense', nothing: 'cedar', brick: 'clearGlass' }), { timber: 'cedar' });
  assert.deepEqual(sanitise({ glazing: 'clearGlass' }), { glazing: 'clearGlass' });
  assert.deepEqual(sanitise(null), {});
  const k = modelKey('Block A\\final.ifc', 1234567.4);
  assert.equal(k, 'Block A_final.ifc#1234567');
  let s = writeOverrides({}, k, { walls: 'warmPlaster' }, 10);
  assert.deepEqual(readOverrides(parseStore(JSON.stringify(s)), k), { walls: 'warmPlaster' });
  s = writeOverrides(s, k, {}, 11);
  assert.deepEqual(s, {}, 'no choices removes the record');
  let big = {}; for (let i = 0; i < KEEP_MODELS + 5; i++) big = writeOverrides(big, `m${i}`, { walls: 'warmPlaster' }, 100 + i);
  assert.equal(Object.keys(big).length, KEEP_MODELS);
  assert.ok(big[`m${KEEP_MODELS + 4}`] && !big.m0);
  assert.deepEqual(parseStore('not json'), {});
  assert.match(STORE_KEY, /finishes/);
});

test('the panel lists each group with its count, biggest first', () => {
  const rows = panelRows({ brick: 3, glazing: 40, ground: 0, steel: 12 }, { brick: 'heritageBrick' });
  assert.deepEqual(rows.map((r) => [r.id, r.n]), [['glazing', 40], ['steel', 12], ['brick', 3]]);
  assert.equal(rows.find((r) => r.id === 'brick').chosen, 'heritageBrick');
});

test('choices go back to the project only where the hand-over has a kind for them: none today, so local only', () => {
  assert.equal(backKindFor(BACK_KINDS), null);
  assert.equal(backKindFor([...BACK_KINDS, 'finishes']), 'finishes');
  const rules = read('architecture/js/site-sources-rules.js');
  for (const k of BACK_KINDS) assert.match(rules, new RegExp(`'${k}'|camera_path`), `${k} is taken back by the workspace`);
  assert.doesNotMatch(rules, /'finishes'/);
});

// --- sky presets ----------------------------------------------------------------------------------------------------------
test('three sky presets with the prototype’s elevations, beside the real date and time', () => {
  assert.deepEqual(SKY_KEYS, ['sunset-bronze', 'crisp-morning', 'blue-dusk']);
  assert.deepEqual(SKY_KEYS.map((k) => SKY_PRESETS[k].elevation), [14, 32, 6]);
  assert.match(SKY_NOTE, /illustrative/);
  const app = read(TW + 'app.ts'), html = read('plan-studio/twins/drop/index.html');
  assert.match(html, /id="skypreset"/); assert.match(html, /id="skyaz"/); assert.match(html, /id="skyel"/);
  assert.match(app, /Real date and time/);
  assert.match(app, /setSun\(date: Date\)[\s\S]{0,200}skyKey = null/, 'the real date takes the sky back from a preset');
});

test('sun vectors: bearing and height in, the same bearing out, with any north', () => {
  for (const north of [{ x: 0, y: -1 }, { x: 0.6, y: 0.8 }, { x: -1, y: 0 }]) for (const b of [0, 45, 90, 180, 255, 359]) {
    const v = sunVector(b, 14, north);
    assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-9);
    assert.ok(Math.abs(v[1] - Math.sin((14 * Math.PI) / 180)) < 1e-9);
    assert.ok(Math.abs(wrap360(bearingOf(v[0], v[2], north)) - b) < 1e-6, `bearing ${b}`);
  }
  // with north along -z (the page's default), due east is +x
  const e = sunVector(90, 0, { x: 0, y: -1 }); assert.ok(e[0] > 0.999);
});

test('a preset puts the sun round from the building’s front, else at its own bearing', () => {
  const north = { x: 0, y: -1 }, P = SKY_PRESETS['sunset-bronze'];
  const front = { x: 0, z: 1 };   // south of the building when north is -z
  assert.ok(Math.abs(presetBearing(P, front, north) - wrap360(180 + P.frontOffset)) < 1e-6);
  assert.equal(presetBearing(P, null, north), P.bearing);
  assert.equal(presetBearing(P, { x: 0, z: 0 }, north), P.bearing);
  assert.equal(bearingWords(255), '255° WSW');
});

// --- the main front -------------------------------------------------------------------------------------------------------
test('the opening view looks at the largest glazed façade, else the entry', () => {
  const c = { x: 0, z: 0 };
  const wall = (x, z, nx, nz, area, kind = 'glass') => ({ x, z, nx, nz, area, kind });
  const east = [wall(6, -3, 1, 0, 20), wall(6, 3, 1, 0, 20)], west = [wall(-6, 0, -1, 0, 8)];
  let f = frontDirection([...east, ...west], c);
  assert.ok(f.x > 0.95 && f.from === 'glass');
  // glass drawn double-sided, the normal pointing in: still the east face
  f = frontDirection([wall(6, 0, -1, 0, 30), ...west], c);
  assert.ok(f.x > 0.95);
  // no glass: the entry
  f = frontDirection([wall(0, 4, 0, 1, 2, 'door')], c);
  assert.ok(f.z > 0.95 && f.from === 'door');
  // a door in a mostly blank wall does not beat a real glazed side
  f = frontDirection([wall(0, 4, 0, 1, 2, 'door'), wall(-6, 0, -1, 0, 25)], c);
  assert.ok(f.x < -0.95);
  assert.equal(frontDirection([], c), null);
  assert.equal(frontDirection([wall(1, 1, 0, 0, 5)], c), null);
  const pp = read(TW + 'projectPlan.ts');
  assert.match(pp, /frontDirection\(samples/); assert.match(pp, /sunFace: openFront/);
});

test('a model that carries its own ground hides the page’s flat plane, or has it carry on from the edge', () => {
  assert.match(read(TW + 'dressModel.ts'), /ownGround/);
  const plan = read(TW + 'projectPlan.ts');
  assert.match(plan, /if \(dressed\?\.ownGround\) \{/);
  assert.match(plan, /else \{ ground\.visible = false; ground\.userData\.note \+= ' Hidden: this model carries its own ground\.'/);
  // where the light is followed, the land goes on past the edge of the model's own, at that edge's level, and says so
  assert.match(plan, /ground\.position\.y = dressed\.edgeY/);
});

// --- what stays out of the repository -------------------------------------------------------------------------------------
test('the new code names no client, address or private artwork, and the optional effects are generic', () => {
  const files = ['worldUV.ts', 'dressSurfaces.ts', 'skyLook.ts', 'skyPhoto.ts', 'frontView.ts'].map((f) => read(TW + f)).join('\n') + read(TW + 'dressModel.ts');
  for (const w of [/weteriana/i, /whaiao/i, /te whare/i, /photo-sky\.jpg/i, /koru/i, /surface-maps/i, /fal\.ai|fal-video|nano-banana/i]) assert.doesNotMatch(files, w, String(w));
  // the effects are drawn from maths, with the honest label beside them
  assert.match(read(TW + 'dressModel.ts'), /illustrative, from the presentation set’s intent — not specified/);
  assert.match(read(TW + 'dressModel.ts'), /fritOn/); assert.match(read(TW + 'dressModel.ts'), /rafterOn/);
});

test('no binary asset came with the look: the sky is the lab’s own CC0 photograph', () => {
  const sky = read(TW + 'skyPhoto.ts');
  assert.match(sky, /tex\/sky\.webp is a Poly Haven CC0/);
  assert.match(read(TW + 'app.ts'), /tex\/sky\.webp/);
  // nothing new in the textures folder
  const have = readdirSync(new URL('../../plan-studio/twins/tex/', import.meta.url));
  assert.ok(have.filter((f) => f !== 'sky').every((f) => /\.(webp)$/.test(f)));
  // the plan page's skies: three photographs, each named with its CC0 source where the page's sources are kept
  assert.deepEqual(readdirSync(new URL('../../plan-studio/twins/tex/sky/', import.meta.url)).sort(), ['day.bin', 'day.webp', 'dusk.bin', 'dusk.webp', 'gold.bin', 'gold.webp']);
  const notes = read('plan-studio/twins/SOURCE.md');
  for (const name of ['kloofendal_48d_partly_cloudy', 'kloppenheim_06', 'belfast_sunset']) assert.match(notes, new RegExp(`Poly Haven, CC0[\\s\\S]{0,400}${name}`));
});
