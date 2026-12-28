// What people call the parts of a building, for saying what a spot's light last came off. A home built from a plan says what each thing is
// and what it is made of; an IFC gives each part a class and usually a name; a GLB may give neither, and then which way it faces has to do.
import type * as THREE from 'three/webgpu';
import type { PartName } from './slowtrace';

const one = (s: string): PartName => ({ up: s, down: s, side: s }), WALL: PartName = { up: 'the wall', down: 'the ceiling', side: 'the wall', wall: true };
/** groups of things that come as one, by what each is made of */
const SETS: [RegExp, [RegExp, string][]][] = [
  [/\bsofa\b/i, [[/boucle|leather|hide/, 'the sofa'], [/travertine|stone|marble|terrazzo/, 'the coffee table'], [/rug|binding/, 'the rug'], [/throw/, 'the throw'], [/linen|cushion/, 'the cushions'], [/book/, 'the books'], [/branch/, 'the branches'], [/shade|bronze|opal|brass/, 'the lamp'], [/glaze|stoneware|ceramic/, 'the vase'], [/oak|timber|walnut/, 'the sofa’s base'], [/./, 'the sofa']]],
  [/\bbed\b/i, [[/throw/, 'the throw'], [/rug|binding/, 'the rug'], [/linen_shade|opal|bronze|glaze|stoneware/, 'the bedside lamps'], [/linen|cotton/, 'the bedding'], [/boucle/, 'the cushion'], [/./, 'the bed']]],
  [/^kitchen|joinery/i, [[/splash/, 'the splashback'], [/bench/, 'the benchtop'], [/steel|chrome|oven|ceramic|display|cooktop/, 'the oven'], [/brass|pull/, 'the handles'], [/./, 'the kitchen units']]],
  [/^island/i, [[/travertine|stone|marble|top/, 'the benchtop'], [/oak|timber/, 'the island'], [/lemon/, 'the lemons'], [/steel|boucle|linen/, 'the bar stools'], [/./, 'the island']]],
  [/dining|table,? .*chair/i, [[/linen|boucle|wool/, 'the dining chairs'], [/alabaster|bronze|opal/, 'the lantern'], [/./, 'the dining table']]],
];
const NAMED: [RegExp, string][] = [
  [/desk chair/i, 'the desk chair'], [/kitchen|joinery/i, 'the kitchen units'], [/shower/i, 'the shower'], [/vanity/i, 'the vanity'], [/toilet/i, 'the toilet'], [/mirror/i, 'the mirror'], [/towel/i, 'the towels'], [/wardrobe|robe/i, 'the wardrobe'], [/\bdesk\b|schreibtisch/i, 'the desk'],
  [/sofa|couch|settee|lounge suite/i, 'the sofa'], [/\bbed\b|\bbett\b/i, 'the bed'], [/chair|stool|stuhl|hocker|seat/i, 'the chairs'], [/table|tisch/i, 'the table'], [/cabinet|cupboard|schrank|storage/i, 'the cupboards'], [/shel(f|v)|regal|bookcase/i, 'the shelves'], [/counter|bench|worktop|theke/i, 'the bench'],
  [/lamp|light|leuchte|pendant/i, 'the lamp'], [/curtain|blind|vorhang/i, 'the curtains'], [/rug|carpet|teppich/i, 'the rug'], [/plant|tree|flax|fern|harakeke|hebe|tussock|kawakawa/i, 'the plants'], [/basin|sink|wash|wc|urinal|bath|waschbecken/i, 'the bathroom fittings'],
];
const CLASS: Record<string, PartName> = {
  wall: WALL, wallstandardcase: WALL, wallelementedcase: WALL, curtainwall: WALL, slab: { up: 'the floor', down: 'the ceiling', side: 'the floor’s edge' }, roof: { up: 'the roof', down: 'the ceiling', side: 'the roof' }, covering: { up: 'the floor', down: 'the ceiling', side: 'the wall' },
  door: one('the door'), window: one('the window frame'), member: one('the framing'), plate: one('the panels'), column: one('the columns'), beam: one('the beams'), stair: one('the stairs'), stairflight: one('the stairs'), ramp: one('the ramp'), rampflight: one('the ramp'), railing: one('the railing'),
  furnishingelement: one('the furniture'), furniture: one('the furniture'), systemfurnitureelement: one('the furniture'), sanitaryterminal: one('the bathroom fittings'), flowterminal: one('the fittings'), lightfixture: one('the light fitting'), footing: one('the footing'), site: one('the ground'), geographicelement: one('the ground'),
};
/** a surface nobody has named: a level one looked down on is a floor, one overhead a ceiling, an upright one a wall */
const PLAIN: PartName = { up: 'the floor', down: 'the ceiling', side: 'the wall' };

export function called(o: THREE.Object3D, material: string): PartName {
  let t: THREE.Object3D | null = o; while (t && !(t.userData?.ifcClass || t.userData?.kind)) t = t.parent;
  const u = (t?.userData ?? {}) as { ifcClass?: string; kind?: string; name?: string }, name = String(u.name || t?.name || o.name || ''), cls = (u.ifcClass ?? '').replace(/^Ifc/i, '').toLowerCase(), m = material.toLowerCase();
  if (/decking/.test(m)) return one('the deck'); if (/porcelain_tile|bathroom_tile/.test(m)) return { up: 'the tiles', down: 'the tiles', side: 'the tiles' };
  if (u.kind === 'terrain' || /ground|litter|forest_floor/.test(m) || /^ground/.test(o.name)) return one('the ground'); if (u.kind === 'planting' || /foliage|frond|bark|leaf/.test(m)) return one('the plants');
  if (cls && cls !== 'buildingelementproxy' && !/furni|terminal/.test(cls)) return CLASS[cls] ?? PLAIN;
  if (/interior_wall_paint|plaster/.test(m) && !name) return WALL; if (/^skirting|ceiling_stop|square stop/i.test(name)) return one('the trim');
  for (const [is, by] of SETS) if (is.test(name)) for (const [mat, s] of by) if (mat.test(m)) return one(s);
  for (const [is, s] of NAMED) if (is.test(name)) return one(s);
  if (cls && CLASS[cls]) return CLASS[cls];
  const plain = name.split(/[,(:]/)[0].replace(/[_-]+/g, ' ').trim().toLowerCase(); return (u.kind === 'furniture' || u.kind === 'fitout') && /^[a-zāēīōū ]{3,28}$/.test(plain) ? one(`the ${plain}`) : PLAIN;
}
