// Where to stand in a home read from someone's own plan: the front across a corner, from above, and then its best rooms, each from the corner
// that shows most of it and the most glass, clear of the furniture. And the land round it where nobody has said what it is: a line of hills.
import * as THREE from 'three/webgpu';
import { above, type Ground } from './standing.ts';

interface Opening { kind?: string; a: number; b: number; sill?: number; head?: number }
interface Wall { axis: 'x' | 'z'; at: number; from: number; to: number; out: number; openings?: Opening[] }
interface Room { name: string; u: number; v: number; w: number; d: number }
export interface Home { origin: [number, number]; floorLevel?: number; levels: { walls: Wall[]; rooms: Room[] }[] }
export interface Place { label: string; eye: THREE.Vector3; look: THREE.Vector3 }

const said = (s: string) => { const t = s.replace(/\s+/g, ' ').trim(); return t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t; };
/** the rooms worth standing in: big ones and lived-in ones first; none that is a cupboard, a passage or a bathroom */
const worth = (r: Room) => (/\b(wc|w\.c|toilet|bath|ensuite|shower|corridor|passage|store|storage|cupb|robe|wir|laundry|garage|carport|services?|plant|duct|lift|stairs?)/i.test(r.name) || Math.min(r.w, r.d) < 1.9 ? 0 : Math.min(60, r.w * r.d) + (/living|lounge|family|dining|hall\b/i.test(r.name) ? 30 : /kitchen/i.test(r.name) ? 26 : /bed|master/i.test(r.name) ? 12 : 0));

/** the outside, across the corner nearest the glass, far enough back to have all of it on a wide screen and most of it on a tall one; where there
    is more than one home it stands in front of the first (`front`), with the rest behind it, and sees them all from above */
export function outside(box: THREE.Box3, centre: THREE.Vector3, floor: number, nrm: THREE.Vector3, along: THREE.Vector3, side: 1 | -1, fov: number, aspect: number, ground: Ground = () => -Infinity, front: THREE.Box3 = box): Place[] {
  const half = Math.tan((fov * Math.PI) / 360) * aspect, sized = (b: THREE.Box3) => { const s = b.getSize(new THREE.Vector3()); return { mid: b === box ? centre : b.getCenter(new THREE.Vector3()), A: (Math.abs(along.x) * s.x + Math.abs(along.z) * s.z) / 2, D: (Math.abs(nrm.x) * s.x + Math.abs(nrm.z) * s.z) / 2 }; }, all = sized(box), one = front === box ? all : sized(front);
  const from = ({ mid, A, D }: typeof all, at: THREE.Vector3, turn: number, up: number, fill: number, high: number) => {
    const C = Math.cos(turn), S = Math.sin(turn), wide = A * C + D * S, back = A * S + D * C, far = Math.max(back + 4.5, back * 0.72 + wide / (half * fill));
    const eye = mid.clone().addScaledVector(nrm, C * far).addScaledVector(along, side * S * far); eye.y = floor + up + far * high; eye.y = above([eye.x, eye.y, eye.z], [at.x, at.y, at.z], ground, up); return eye;
  };
  const wide = aspect >= 1, look = one.mid.clone().addScaledVector(nrm, one.D * 0.35).setY(floor + 1.5), low = centre.clone().setY(floor + 0.6), near = one.mid.clone().setY(floor + 0.6);
  // (a long house across a tall screen is a strip of house in a lot of lawn: there it is seen from higher up and nearer its end, so that it runs up the picture)
  return wide
    ? [{ label: 'From the front', eye: from(one, look, 0.62, 1.35, 0.86, 0.012), look }, { label: 'From above', eye: from(all, low, 0.72, 3, 0.72, 0.62), look: low }]
    : [{ label: 'From the front', eye: from(one, near, 0.98, 2, 1.42, 0.46), look: near }, { label: 'From the lawn', eye: from(one, look, 0.62, 1.35, 1.9, 0.012), look }];
}

/** up to `most` rooms of a home, best first */
export function rooms(home: Home, solid: THREE.Box3[], most = 3): Place[] {
  const L = home.levels[0], y = home.floorLevel ?? 0, [ox, oz] = home.origin, out: Place[] = [];
  const list = L.rooms.map((r) => ({ r, k: worth(r) })).filter((q) => q.k > 0).sort((a, b) => b.k - a.k);
  for (const { r } of list) {
    if (out.length >= most) break;
    const x0 = ox + r.u, z0 = oz + r.v, x1 = x0 + r.w, z1 = z0 + r.d, m = Math.min(0.5, Math.min(r.w, r.d) * 0.16), near = solid.filter((b) => b.max.x > x0 && b.min.x < x1 && b.max.z > z0 && b.min.z < z1);
    // glass on each side of the room: how much, and where the middle of it is
    const glass = L.walls.flatMap((w) => (w.openings ?? []).filter((o) => o.b - o.a > 0.5 && !/hinged/.test(String((o as { type?: string }).type ?? ''))).map((o) => {
      const c = (o.a + o.b) / 2, p = w.axis === 'x' ? [ox + c, oz + w.at] : [ox + w.at, oz + c];
      return p[0] > x0 - 0.4 && p[0] < x1 + 0.4 && p[1] > z0 - 0.4 && p[1] < z1 + 0.4 ? { x: p[0], z: p[1], area: (o.b - o.a) * ((o.head ?? 2.1) - (o.sill ?? 0)) } : null;
    })).filter((g): g is { x: number; z: number; area: number } => !!g);
    let best: { v: number; eye: THREE.Vector3; look: THREE.Vector3 } | null = null;
    const spots: [number, number][] = [[x0 + m, z0 + m], [x1 - m, z0 + m], [x0 + m, z1 - m], [x1 - m, z1 - m], [(x0 + x1) / 2, z0 + m], [(x0 + x1) / 2, z1 - m], [x0 + m, (z0 + z1) / 2], [x1 - m, (z0 + z1) / 2]];
    for (const [i, [x, z]] of spots.entries()) {
      // (a step into the room from the corner still sees all of it, and is past whatever stands in the corner)
      for (const step of [0, 0.55, 1.1]) {
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, dl = Math.hypot(cx - x, cz - z) || 1; if (step > dl * 0.55) continue;
        const ex = x + ((cx - x) / dl) * step, ez = z + ((cz - z) / dl) * step, lx = cx + (cx - ex) * 0.45, lz = cz + (cz - ez) * 0.45, dx = lx - ex, dz = lz - ez, far = Math.hypot(dx, dz) || 1;
        // nothing at the height of the eye within its reach, or across the first stretch of what it looks at (a light on the ceiling is over it)
        let block = 0; for (const t of [0, 0.45, 0.9, 1.5, 2.2]) {
          const px = ex + (dx / far) * Math.min(t, far), pz = ez + (dz / far) * Math.min(t, far), pad = 0.32 + t * 0.08;
          if (near.some((b) => b.max.y >= y + 1.25 && b.min.y <= y + 1.8 && px > b.min.x - pad && px < b.max.x + pad && pz > b.min.z - pad && pz < b.max.z + pad)) block += t < 0.5 ? 4 : t < 1 ? 2 : 0.7;   // (once, however many pieces it is made of)
        }
        // glass in front of the eye, best a little to one side of straight ahead
        let seen = 0; for (const g of glass) { const gx = g.x - ex, gz = g.z - ez, gl = Math.hypot(gx, gz) || 1, c = (gx * dx + gz * dz) / (gl * far); if (c > 0.35) seen += g.area * (c > 0.985 ? 0.75 : 1) * Math.min(1, gl / 1.8); }
        const v = Math.min(9, seen) * 0.55 + Math.min(9, far) * 0.5 - block * 2.2 - (i > 3 ? 1.2 : 0) - step * 0.35;
        if (!best || v > best.v) best = { v, eye: new THREE.Vector3(ex, y + 1.52, ez), look: new THREE.Vector3(lx, y + 1.12, lz) };
      }
    }
    if (best && best.v > -3) out.push({ label: said(r.name), eye: best.eye, look: best.look });
  }
  return out;
}

/** hills on the skyline, bush to the top of them: only somewhere for the land to go, and said to be made up. They stand on the land, if it slopes. */
export function farHills(centre: THREE.Vector3, ground: Ground = () => 0): THREE.Mesh {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], N = 440, frac = (v: number) => ((Math.sin(v) * 43758.5453) % 1 + 1) % 1;
  [[112, 1, 9, 1.7, 1, 5], [162, 7, 21, 4.1, 0.9, 7], [232, 17, 38, 2.6, 0.8, 9]].forEach(([r, low, high, seed, tone, rows]) => {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const j = i % N, a = (j / N) * Math.PI * 2, w = Math.max(0, Math.min(1, 0.5 + 0.27 * Math.sin(2 * a + seed) + 0.16 * Math.sin(5 * a + seed * 2.3) + 0.09 * Math.sin(11 * a + seed * 3.1) + 0.045 * Math.sin(23 * a + seed))), top = low + (high - low) * w, foot = ground(centre.x + Math.cos(a) * r, centre.z + Math.sin(a) * r) - 5;
      for (let k = 0; k <= rows; k++) {
        // each step up the hill is a rank of tree tops, so its skyline and its slopes are both uneven
        const t = k / rows, tree = frac(j * 12.9898 + k * 78.233 + seed), rr = r + t * r * 0.2 + (tree - 0.5) * 0.02 * r;
        pos.push(centre.x + Math.cos(a) * rr, foot + (top + 5) * Math.sin((t * Math.PI) / 2) + (k ? tree * 0.012 * r : 0), centre.z + Math.sin(a) * rr);
        const g = tone * (0.62 + 0.3 * t + 0.34 * frac(j * 7.13 + k * 57.7 + seed) + 0.16 * Math.sin(9 * a + k)); col.push(0.05 * g, 0.074 * g, 0.03 * g);
        if (i < N && k < rows) { const q = base + i * (rows + 1) + k; idx.push(q, q + 1, q + rows + 1, q + 1, q + rows + 2, q + rows + 1); }
      }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: 'far_hills', vertexColors: true, roughness: 1, side: THREE.DoubleSide })); m.name = 'far_hills'; m.frustumCulled = false; m.raycast = () => {};
  m.userData = { kind: 'context', name: 'Hills', source: 'proposed', note: 'Made up, to give the land somewhere to go. Not the site.' };
  return m;
}
