import * as THREE from 'three';
// @ts-ignore
import { BedPlanner } from './beds.js';
// @ts-ignore
import { NZ_COMPOSITIONS, PLANT_MAP } from '@plant/data/nzPlants.js';
// @ts-ignore
import { buildSpeciesGeometry } from '@plant/geometry/botanicalBuilders.js';
import { height } from './terrain';
import { rng } from './flora';
// Designed beds planted by Kate's studio engine (drifts by clumping, canopy/structure anchors, low plants at the
// edges), each plant drawn with the studio's own botanical builder, instanced per species.
const coastal = { id: 'coast_world', name: 'Coastal native (no agapanthus)', density: 3.4, species: [
  { id: 'harakeke', weight: 0.18, layer: 'structure' }, { id: 'toetoe', weight: 0.04, layer: 'matrix' },
  { id: 'libertia', weight: 0.2, layer: 'matrix' }, { id: 'koromiko', weight: 0.14, layer: 'shrub' },
  { id: 'rengarenga', weight: 0.24, layer: 'flower' }, { id: 'carex_testacea', weight: 0.14, layer: 'matrix' } ] };
export function buildGarden(lowQ: boolean) {
  const bush = NZ_COMPOSITIONS.find((c: any) => c.id === 'bush_understory');
  const r = rng(2026); const save = Math.random; Math.random = r;
  const P = new BedPlanner((x: number, z: number) => height(x, z));
  const poly = (pts: number[][]) => pts.map(([x, z]) => ({ x, z }));
  const dens = lowQ ? 0.55 : 1;
  // the bluff face below the pool and terrace, in two long beds either side of the camera's climb
  P.createBed(poly([[-34, -30.5], [-3, -30.2], [-4, -22], [-30, -19], [-36, -24]]), coastal, 'none', dens, 0.72);
  P.createBed(poly([[6, -30.2], [30, -30.5], [36, -22], [22, -15], [8, -18]]), coastal, 'none', dens, 0.72);
  // along the path up from the beach, around the tūī's tree
  P.createBed(poly([[2, -14], [10, -16], [19, -10], [15, -3], [5, -6]]), coastal, 'none', dens, 0.7);
  P.createBed(poly([[-22, -14], [-8, -16], [-6, -8], [-18, -5]]), coastal, 'none', dens, 0.7);
  // fern glade and nīkau either end of the house
  P.createBed(poly([[-31, -52], [-19, -52], [-19, -37.5], [-31, -35]]), bush, 'none', dens, 0.75);
  P.createBed(poly([[25.5, -54], [36, -52], [38, -36], [25.5, -36]]), bush, 'none', dens, 0.75);
  Math.random = save;
  const by: Record<string, any[]> = {};
  for (const p of P.plants) (by[p.speciesId] ??= []).push(p);
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color();
  for (const [id, list] of Object.entries(by)) {
    const spec = PLANT_MAP[id]; if (!spec) continue;
    let geo: THREE.BufferGeometry; try { geo = buildSpeciesGeometry(spec); } catch { continue; }
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rotY); s.setScalar(p.scale);
      m.compose(v.set(p.x, height(p.x, p.z) - 0.04, p.z), q, s); im.setMatrixAt(i, m);
      c.setRGB(1 + p.hue * 0.06, 1, 1 - p.hue * 0.05); im.setColorAt(i, c);
    });
    im.castShadow = !lowQ; im.receiveShadow = true;
    g.add(im);
  }
  return { group: g, count: P.plants.length, species: Object.fromEntries(Object.entries(by).map(([k, l]) => [k, l.length])) };
}
