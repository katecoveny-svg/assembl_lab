// Paint studios: which geometry each species uses, near and far. Feature natives come from nativeTrees.js;
// the rest keep the lab's native-foliage shapes, with a lighter far version from reduceFoliage.
import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { BotanicalMeshBuilder, buildSpeciesGeometry, mulberry32 } from './botanicalBuilders.js';
import { buildCabbageTree, buildKowhai, buildPohutukawa, buildPonga, reduceFoliage } from './nativeTrees.js';
import { makeNativeFoliage } from './native-foliage.mjs?v=coastal-bloom1';

export const FEATURE = {
  pohutukawa: (b, p, r, lod) => buildPohutukawa(b, p.matureHeight, p.matureSpread, r, lod),
  ponga: (b, p, r, lod) => buildPonga(b, p.matureHeight, p.matureSpread, r, lod),
  tikouka: (b, p, r, lod) => buildCabbageTree(b, p.matureHeight, r, lod),
  kowhai: (b, p, r, lod) => buildKowhai(b, p.matureHeight, p.matureSpread, r, lod)
};
const cache = new Map();
// Many clumps are drawn narrower than the spread the studio plants them at (flax fans, rengarenga, libertia), so a
// bed of them shows more bark than plant. Widen them in plan (not height) towards that spread: a mature clump.
function spreadToRadius(g, radius) {
  const a = g.attributes.position.array, r = [];
  for (let i = 0; i < a.length; i += 3) r.push(Math.hypot(a[i], a[i + 2]));
  r.sort((x, y) => x - y);
  const k = Math.min(1.6, Math.max(1, radius * 0.8 / Math.max(0.05, r[Math.floor(r.length * 0.8)])));
  if (k <= 1.01) return;
  for (let i = 0; i < a.length; i += 3) { a[i] *= k; a[i + 2] *= k; }
  const po = g.attributes.aPetalOffset?.array;
  if (po) for (let i = 0; i < po.length; i += 3) { po[i] *= k; po[i + 2] *= k; }
  g.computeVertexNormals(); g.computeBoundingSphere();
}
// returns [near, far] (fresh geometries, so each mesh can carry its own instanced attributes)
export function paintSpeciesGeometry(plant, compact, farOnly = false) {
  if (FEATURE[plant.id]) {
    const geo = (lod) => { const b = new BotanicalMeshBuilder(); FEATURE[plant.id](b, plant, mulberry32(7 + plant.id.length), lod); return b.build(plant.id === 'tikouka' ? 0.35 : 0.55); };
    return [farOnly ? null : geo(0), geo(1)];
  }
  let near = cache.get(plant.id + compact);
  if (!near) {
    near = makeNativeFoliage(plant, { Geometry: BufferGeometry, Attribute: Float32BufferAttribute, Color }, { compact }) || buildSpeciesGeometry(plant);
    spreadToRadius(near, plant.radius);
    cache.set(plant.id + compact, near);
  }
  const tris = near.index ? near.index.count / 3 : 0;
  // far away: big leafy species keep about 3,500 triangles, small clumps about 900 (fewer, slightly larger leaves)
  const big = compact ? 2500 : 3500, small = compact ? 600 : 900;
  const far = !near.index || tris < 700 ? near.clone() : tris > 2600 ? reduceFoliage(near, Math.min(0.5, Math.max(0.15, big / tris)), 1.4, 7) : reduceFoliage(near, Math.min(0.75, Math.max(0.35, small / tris)), 1.22, 7);
  return [farOnly ? null : near.clone(), far];
}
