// What is on record, and what we added. A line runs across the building. On one side of it everything is drawn as it will be; on the other, only
// what somebody measured, drew or surveyed is left, in white, and whatever we put in ourselves is gone. Every part of a home built here says where
// it came from (`userData.source`), so nothing in this file decides that: it only sorts by it.
import * as THREE from 'three/webgpu';
import type { TracedLight } from './gi';
import type { Gathered } from './gather';
import type { FloorRect, Lights, Reach } from './trace';
import { abs, cameraProjectionMatrix, clearcoat, diffuseColor, diffuseContribution, dot, exp, float, fwidth, max, metalness, mix, modelViewMatrix, normalViewGeometry, positionLocal, positionView, positionWorld, positionWorldDirection, renderGroup, roughness, sheen, smoothstep, uniform, vec3, vec4 } from 'three/tsl';

type N = ReturnType<typeof float> & Record<string, any>;
type V3 = [number, number, number];
/** one value for the whole picture, sent once a frame (as gi.ts has it, which reads this file) */
const shared = <T>(v: T) => (uniform as any)(v).setGroup(renderGroup) as { value: T };
/** white card in the light of the day, the white the air goes to in the distance, and the ink of the line itself */
const CARD: V3 = [0.86, 0.848, 0.825], AIR: V3 = [2.5, 2.46, 2.38], INK: V3 = [0.034, 0.02, 0.03];

/** the line, as every surface asks after it */
class Line {
  /** nothing in here is compiled into a page that does not use it */
  used = false;
  n = shared(new THREE.Vector3(1, 0, 0)); at = shared(1e5); air = shared(2);
  /** the card and the air as this eye needs them: a white room is a good deal brighter than a furnished one, and white is white in both */
  card = shared(new THREE.Color(...CARD)); haze = shared(new THREE.Color(...AIR));
  /** how far past the line a place is, in metres: on the far side of it only what is on record is left */
  past(): N { return dot(positionWorld as any, this.n as any).sub(this.at as any) as N; }
  side(): N { const d = this.past().toVar() as N, w = max(fwidth(d as any), 0.003) as unknown as N; return smoothstep(w.negate(), w, d) as unknown as N; }
  /** the same for the sky, which is too far off to stand on one side of anything: by which way it is */
  sky(c: N): N { const s = smoothstep((this.air as any).sub(0.012), (this.air as any).add(0.012), dot(positionWorldDirection as any, this.n as any)) as unknown as N; return mix(c as any, (this.haze as any), s as any) as unknown as N; }
  /** light with the colour taken out of it, for the white side */
  plain(v: N): N { return this.used ? (mix(v as any, vec3(dot(v as any, vec3(0.27, 0.6, 0.13))).mul(vec3(1.012, 1, 0.98)), this.side() as any) as unknown as N) : v; }
}
export const line = new Line();
const mine = (m: any) => line.used && !m.userData?.ours && !/glass|pane\b/.test(m.name ?? '') && !m.isMeshBasicMaterial;
let fitted = false;
/** has every lit surface ask which side of the line it is on */
function fit() {
  if (fitted) return; fitted = true;
  const P = THREE.MeshStandardNodeMaterial.prototype as any, Q = THREE.MeshPhysicalNodeMaterial.prototype as any, colour = P.setupDiffuseColor, variants = P.setupVariants, more = Q.setupVariants, normal = P.setupNormal, fog = P.setupFog;
  // a surface already drawn is only put together again if it goes by another name
  for (const M of [THREE.Material.prototype, THREE.NodeMaterial.prototype] as any[]) if (Object.prototype.hasOwnProperty.call(M, 'customProgramCacheKey')) { const key = M.customProgramCacheKey; M.customProgramCacheKey = function () { const k = key.call(this); return line.used ? `${k}|${mine(this) ? (this.userData?.sheet ? 'sheet' : 'line') : 'ours'}` : k; }; }
  P.setupDiffuseColor = function (b: any) {
    colour.call(this, b); if (!mine(this)) return; const s = (b.recordSide = line.side().toVar('recordSide')) as N, d = abs(line.past() as any) as unknown as N; let card = vec3(line.card as any) as unknown as N;
    // the ground keeps its shape: a line for every metre it rises, a stronger one for every five
    if (/forest_floor|hillside|ground|lawn/.test(this.name ?? '') && !this.userData?.sheet) { const y = (positionWorld as unknown as N).y as N, each = (step: number, wide: number) => { const h = y.div(step) as N; return float(1).sub(smoothstep(wide * 0.5, wide * 0.5 + 1, abs(h.sub(0.5).fract().sub(0.5)).div(max(fwidth(h as any), 1e-5)))) as unknown as N; }; const near = exp((positionView as unknown as N).z.div(110)) as unknown as N; card = card.mul(float(1).sub(max(each(1, 0.9).mul(0.6), each(5, 1.6).mul(0.85)).mul(near))) as N; }
    const c = diffuseColor as unknown as N, w = max(fwidth(line.past() as any).mul(1.1), 0.007) as unknown as N; c.rgb.assign(mix(mix(c.rgb, card as any, s as any), vec3(...INK), float(1).sub(smoothstep(w.mul(0.55), w, d)) as any));
  };
  P.setupVariants = function (b: any) { variants.call(this, b); if (!mine(this) || !b.recordSide) return; const s = b.recordSide as N; (metalness as any).mulAssign(s.oneMinus()); (roughness as any).assign(mix(roughness as any, float(0.94), s as any)); (diffuseContribution as any).assign((diffuseColor as any).rgb.mul((metalness as any).oneMinus())); };
  Q.setupVariants = function (b: any) { more.call(this, b); if (!mine(this) || !b.recordSide) return; const off = (b.recordSide as N).oneMinus(); if (this.useClearcoat) (clearcoat as any).mulAssign(off); if (this.useSheen) (sheen as any).mulAssign(off); };
  P.setupNormal = function (b: any) { const n = normal.call(this, b); return mine(this) ? (mix(n, normalViewGeometry as any, line.side() as any) as any).normalize() : n; };
  P.setupFog = function (b: any, out: any) { const f = fog.call(this, b, out); if (!line.used || this.userData?.ours) return f; const far = float(1).sub(exp((positionView as unknown as N).z.div(150).pow(2).negate())) as unknown as N; return mix(f, vec4(mix(out.rgb, line.haze as any, far as any) as any, out.a), line.side() as any); };
}

export type Told = 'record' | 'finish' | 'ours';
const RECORD = /^(scaled|survey|written|read|model|drawn|traced|ai)\b|scaled from|LINZ|from the (drawings?|plans?|survey)|site sheet|from Kate/i, OURS = /^(proposed|assumed|library)\b/i;
/** where a thing came from, by the nearest thing round it that says: on record, our finish on something that is, or ours */
export function told(o: THREE.Object3D): { is: Told; by: THREE.Object3D; source: string } | null {
  for (let t: THREE.Object3D | null = o; t; t = t.parent) {
    const s = t.userData?.source; if (s === undefined) continue; const source = String(s);
    if (RECORD.test(source)) return { is: 'record', by: t, source }; if (!OURS.test(source)) return null;
    // paint on a wall that was drawn is a finish on it. A roof nobody drew is ours altogether, flashings and ceiling with it
    const over = t.userData.ifcClass === 'IfcCovering', bare = over && (t.userData.predefinedType === 'CEILING' || (t.parent?.userData.ifcClass === 'IfcRoof' && OURS.test(String(t.parent.userData.source ?? ''))));
    return { is: over && !bare ? 'finish' : 'ours', by: t, source };
  }
  return null;
}
/** the separate things in a set: each group in it is one, and what lies loose in it is one more, with a shadow painted on the floor kept by whatever stands on it.
 *  Joinery the drawings show is not a thing put in: it goes to `cut`, and changes to what was drawn as the line crosses it */
function apart(by: THREE.Object3D, cut: THREE.Mesh[], drawn: boolean): THREE.Object3D[] {
  const joinery = drawn && /^Island|^kitchen joinery/.test(String(by.userData.name ?? ''));
  const size = new THREE.Box3().setFromObject(by).getSize(new THREE.Vector3()); if (Math.max(size.x, size.z) < 1.5 && !joinery) return [by];
  let set = by; while (set.children.length === 1 && !(set.children[0] as THREE.Mesh).isMesh) set = set.children[0];
  const groups = set.children.filter((c) => !(c as THREE.Mesh).isMesh && c.children.length), loose = set.children.filter((c) => (c as THREE.Mesh).isMesh); if (joinery) for (const c of loose) cut.push(c as THREE.Mesh); if (!loose.length || (!groups.length && !joinery)) return [by];
  const wrap = (all: THREE.Object3D[]) => { const g = new THREE.Group(); g.name = 'set_piece'; set.add(g); for (const c of all) g.add(c); return g; }, rest = new Set(loose), box = new THREE.Box3(), flat = new THREE.Box3(), mid = new THREE.Vector3();
  const out = groups.map((c) => {
    box.setFromObject(c); if (box.max.y - box.min.y < 0.06) return c;
    const own = loose.filter((m) => { flat.setFromObject(m); flat.getCenter(mid); return rest.has(m) && flat.max.y - flat.min.y < 0.03 && flat.min.y < 0.05 && mid.x > box.min.x && mid.x < box.max.x && mid.z > box.min.z && mid.z < box.max.z; });
    if (!own.length || joinery) return c; for (const m of own) rest.delete(m); return wrap([c, ...own]);
  });
  if (rest.size && !joinery) out.push(wrap([...rest])); return out;
}
/** what one thing out of a set is, by its size: the set itself only has the one name */
function called(set: string, s: THREE.Vector3): string {
  const w = Math.max(s.x, s.z), h = s.y; if (h < 0.06) return 'A rug';
  if (/sofa/i.test(set)) return h > 1.5 ? 'The lamp' : w < 1.7 ? 'The coffee table' : 'The sofa'; if (/\bbed\b/i.test(set)) return 'The bed';
  if (/^Island/.test(set)) return h > 0.5 ? 'A bar stool' : 'Something for the bench'; if (/table and chairs/.test(set)) return w < 0.8 && h > 0.6 ? 'A chair' : w < 0.8 ? 'Something for the table' : 'The table'; return '';
}
/** plants of a kind come as one mesh with a copy in each place: a copy apiece, so each can go on its own */
function each(m: THREE.InstancedMesh): THREE.Object3D[] {
  const at = new THREE.Matrix4(), ink = new THREE.Color(); m.visible = false;
  return Array.from({ length: m.count }, (_, i) => { const one = new THREE.InstancedMesh(m.geometry, m.material, 1); m.getMatrixAt(i, at); one.setMatrixAt(0, at); if (m.instanceColor) { m.getColorAt(i, ink); one.setColorAt(0, ink); } one.castShadow = m.castShadow; one.receiveShadow = m.receiveShadow; one.position.copy(m.position); one.quaternion.copy(m.quaternion); one.scale.copy(m.scale); one.userData = { ...m.userData }; one.name = m.name; one.customDepthMaterial = m.customDepthMaterial; m.parent!.add(one); one.computeBoundingSphere(); return one; });
}
/** a tree the survey has and the model leaves out: across, along, height, spread */
export type Gone = [number, number, number, number];
/** the edges of what was drawn, in ink: white on white, a house is hard to make out. And a broken ring on the ground for every surveyed tree that was left out */
function edges(scene: THREE.Object3D, gone: Gone[], groundAt: (x: number, z: number) => number): THREE.LineSegments {
  const pos: number[] = [], v = new THREE.Vector3(), line2 = (a: THREE.Vector3, b: THREE.Vector3) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
  for (const [x, z, , r] of gone) {
    const on = (a: number, b: number) => new THREE.Vector3(a, groundAt(a, b) + 0.05, b), n = Math.max(14, Math.round(r * 10)), k = 0.16;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = ((i + 0.55) / n) * Math.PI * 2; line2(on(x + Math.cos(a) * r, z + Math.sin(a) * r), on(x + Math.cos(b) * r, z + Math.sin(b) * r)); }
    line2(on(x - k, z - k), on(x + k, z + k)); line2(on(x - k, z + k), on(x + k, z - k));
  }
  scene.traverseVisible((o) => {
    const m = o as THREE.Mesh, t = m.isMesh && !(m as unknown as THREE.InstancedMesh).isInstancedMesh ? told(m) : null; if (!t || t.is !== 'record') return; const name = Array.isArray(m.material) ? '' : m.material.name, cls = `${t.by.userData.ifcClass ?? ''} ${t.by.userData.kind ?? ''} ${t.by.name}`;
    if (/shadow|glass|soffit/.test(name)) return; const p = m.geometry.getAttribute('position');
    if (/roof_sheets/.test(cls)) {
      // a roof is its outline, top and bottom: the profile of the sheet is too fine to draw
      const far = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { let best = -1e9, top = new THREE.Vector3(), low = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); const d = v.x * a + v.z * b; if (d > best + 0.004) { best = d; top = v.clone(); low = v.clone(); } else if (d > best - 0.06) { if (v.y > top.y) top = v.clone(); if (v.y < low.y) low = v.clone(); } } return [top, low]; });
      for (let i = 0; i < 4; i++) { line2(far[i][0], far[(i + 1) % 4][0]); line2(far[i][1], far[(i + 1) % 4][1]); line2(far[i][0], far[i][1]); } return;
    }
    if (!/Ifc(Wall|Window|Door|Slab|Stair|Pile|Railing|Covering|Furnishing)|retaining/.test(cls) || p.count > 4e4) return;
    const e = new THREE.EdgesGeometry(m.geometry, 30), q = e.getAttribute('position'); for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q as THREE.BufferAttribute, i).applyMatrix4(m.matrixWorld); pos.push(v.x, v.y, v.z); } e.dispose();
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.LineBasicNodeMaterial({ transparent: true, depthWrite: false }) as any; m.name = 'drawn_edges'; m.colorNode = vec3(...INK); m.maskNode = (line.past() as any).greaterThan(0); m.opacityNode = exp((positionView as unknown as N).z.div(60) as any).mul(0.62).clamp(0.12, 0.62);
  // a hair nearer than the surface each lies on
  m.vertexNode = (cameraProjectionMatrix as any).mul(vec4((modelViewMatrix as any).mul(vec4(positionLocal as any, 1)).xyz.mul(0.9985), 1)); m.userData = { ours: true };
  const s = new THREE.LineSegments(g, m); s.name = 'drawn_edges'; s.frustumCulled = false; s.renderOrder = 4; s.raycast = () => {}; return s;
}
/** something we put in: how far along the building it stands, and what it stands on (or hangs from) */
interface Piece { name: string; o: THREE.Object3D; at: number; foot: number; y: number; tall: number; shown: number }
interface Host { scene: THREE.Scene; traced: TracedLight | null; wake(s?: number): void; awake: number; built: { traced?: { house: THREE.Object3D; around(): THREE.Object3D[]; groundAt(x: number, z: number): number; floors: FloorRect[] } | null }; relit(): void; lights: Lights | null; rays: Reach; extent: Gathered['house'] | null; camera: THREE.PerspectiveCamera; controls: { target: THREE.Vector3 }; roots(): THREE.Object3D[] }

export class OnRecord {
  on = false; private pieces: Piece[] = []; private drawn: THREE.Mesh[] = []; private ink: THREE.LineSegments | null = null; private split = new Map<THREE.InstancedMesh, THREE.Object3D[]>(); private swapped: [THREE.Mesh, THREE.Material][] = []; private from = 0; private to = 1; p = 1;
  /** how many separate things are ours */
  count = 0;
  constructor(private app: Host, private gather: (house: THREE.Object3D, around: THREE.Object3D[], groundAt: (x: number, z: number) => number) => Gathered, private fresh: () => TracedLight) {}
  /** makes ready: `along` is the way across the building the line moves, level */
  start(along = new THREE.Vector3(1, 0, 0)) {
    if (this.on) return; this.on = true; line.used = true; fit(); line.n.value.copy(along).setY(0).normalize(); const n = line.n.value, v = new THREE.Vector3(), box = new THREE.Box3(), house = this.app.built.traced!.house; house.updateMatrixWorld(true);
    const span = new THREE.Box3().setFromObject(house); this.from = 1e9; this.to = -1e9; for (let i = 0; i < 8; i++) { v.set(i & 1 ? span.min.x : span.max.x, 0, i & 4 ? span.min.z : span.max.z); const d = v.dot(n); this.from = Math.min(this.from, d); this.to = Math.max(this.to, d); }
    const m0 = new THREE.Vector3(-n.z, 0, n.x), rooms = this.app.built.traced!.floors, ends = rooms.flatMap((r) => [r.x0, r.x1].flatMap((x) => [r.z0, r.z1].map((z) => x * m0.x + z * m0.z))); this.walls = [Math.min(...ends), Math.max(...ends)]; this.floor = rooms[0].y;
    // the bench and the island are on the drawings; their doors, tops and taps are not. Past the line what was drawn stands in their place
    const plain = new THREE.MeshStandardNodeMaterial({ roughness: 0.94 }); plain.name = 'drawn_fitting'; (plain as any).maskNode = (line.past() as any).greaterThan(0);
    const homes: THREE.Object3D[] = []; if (!this.drawn.length) house.traverse((o) => { if (o.userData.drawn) homes.push(o); });
    for (const home of homes) for (const f of home.userData.drawn as { id: string; name: string; u0: number; u1: number; v0: number; v1: number; y0: number; y1: number; source?: string }[]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(f.u1 - f.u0, f.y1 - f.y0, f.v1 - f.v0), plain); b.name = `drawn_${f.id}`; b.position.set((f.u0 + f.u1) / 2, (f.y0 + f.y1) / 2, (f.v0 + f.v1) / 2); b.castShadow = b.receiveShadow = true;
      b.userData = { ifcClass: 'IfcFurnishingElement', kind: 'drawn', name: f.name, source: f.source ?? 'scaled' }; home.add(b); this.drawn.push(b);
    }
    for (const b of this.drawn) b.visible = true; house.updateMatrixWorld(true); if (this.ink) this.ink.visible = true;
    this.pieces = []; this.swapped = []; const cut = this.collect(); this.app.relit(); this.show(1); void this.follow(cut);
  }
  private masked = new Map<THREE.Material, THREE.Material>(); private kept = new Map<THREE.Material, THREE.Material>();
  /** finds what is ours in the scene and makes it ready to go: again when more has arrived, and only what is new. Gives back what is cut at the line */
  private collect(): THREE.Mesh[] {
    const n = line.n.value, v = new THREE.Vector3(), box = new THREE.Box3(), seen = new Set<THREE.Object3D>(), cut: THREE.Mesh[] = [], fresh = this.pieces.length;
    const own = (m: THREE.Material, cut: boolean) => { const all = cut ? this.masked : this.kept; let c = all.get(m); if (!c) { c = m.clone(); c.userData = { ...m.userData, ours: true }; if (cut) (c as any).maskNode = (line.past() as any).lessThan(0); if (Object.prototype.hasOwnProperty.call(m, 'setupLightingModel')) (c as any).setupLightingModel = (m as any).setupLightingModel; all.set(m, c); } return c; }, put = (m: THREE.Mesh, cut: boolean) => { if (Array.isArray(m.material)) return; this.swapped.push([m, m.material]); m.material = own(m.material, cut); };
    this.app.scene.traverseVisible((o) => {
      const mesh = o as THREE.Mesh; if (!(mesh.isMesh || (o as THREE.Line).isLine) || (mesh.material as THREE.Material).userData?.ours) return; const t = told(o); if (!t || t.is !== 'ours') return;
      // nobody has measured the ground here: past the line it is the sheet of paper the drawing lies on
      if (t.by.userData.kind === 'terrain') { (mesh.material as THREE.Material).userData.sheet = true; return; }
      // furniture, fittings and plants rise out of the floor as the line goes by; what is part of the building, or comes in thousands, is cut at it
      const by = t.by, whole = /furniture|fitout|planting/.test(String(by.userData.kind ?? '')) && !/tree ferns/.test(String(by.userData.name ?? '')) && !((o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).count > 60);
      if (whole) { seen.add(by); return; }
      cut.push(mesh);
    });
    for (const by of seen) for (let t: THREE.Object3D | null = by.parent; t; t = t.parent) if (seen.has(t)) { seen.delete(by); break; }
    const things = [...seen].flatMap((o) => { const m = o as THREE.InstancedMesh; if (!m.isInstancedMesh || m.count < 2) return apart(o, cut, this.drawn.length > 0); let all = this.split.get(m); if (!all) this.split.set(m, (all = each(m))); else { m.visible = false; for (const one of all) one.visible = true; } return all; });
    for (const by of things) {
      box.setFromObject(by); if (box.isEmpty()) continue; box.getCenter(v);
      // what runs the length of the house, a skirting say, is cut at the line
      if (Math.abs((box.max.x - box.min.x) * n.x) + Math.abs((box.max.z - box.min.z) * n.z) > 6) { by.traverse((o) => { if ((o as THREE.Mesh).isMesh) cut.push(o as THREE.Mesh); }); continue; }
      const up = box.min.y > 1.9 && box.max.y - box.min.y < 1.2; const set = told(by)?.by; this.pieces.push({ name: set && set !== by ? called(String(set.userData.name ?? ''), box.getSize(new THREE.Vector3())) : '', o: by, at: v.dot(n), foot: up ? box.max.y : box.min.y, y: by.position.y, tall: by.scale.y, shown: 1 });
    }
    for (const m of cut) put(m, true); for (const q of this.pieces.slice(fresh)) q.o.traverse((o) => { if ((o as THREE.Mesh).isMesh || (o as THREE.Line).isLine) put(o as THREE.Mesh, false); });
    this.count = this.pieces.length; return cut;
  }
  /** what is left when ours is taken away, all of it white, and the light in that: followed afresh, in a worker of its own */
  private async follow(cut: THREE.Mesh[]) {
    const b = this.app.built.traced!, w = (this.white ??= this.fresh()), out = [...cut, ...this.pieces.map((q) => q.o)], was = out.map((o) => o.visible); for (const o of out) o.visible = false; let g: Gathered;
    try { g = this.gather(b.house, b.around(), b.groundAt); } finally { out.forEach((o, i) => { o.visible = was[i]; }); }
    for (let i = 0; i < g.soup.tris; i++) { const v = g.soup.kind[i] === 1 ? 120 : 205; g.soup.rgb[i * 3] = v; g.soup.rgb[i * 3 + 1] = v; g.soup.rgb[i * 3 + 2] = v; }
    if (g.crowns) w.cover(g.crowns.n, g.crowns.min, g.crowns.span, g.crowns.data);
    if (!(await w.start(g.soup, b.floors, this.app.extent ?? g.house, this.app.rays)) || !this.on) return; this.ready = true; await this.hour();
  }
  /** the surveyed trees the clearing leaves out */
  get gone(): Gone[] { let all: Gone[] = []; this.app.scene.traverse((o) => { const c = o.userData.clearing as { gone?: Gone[] } | null | undefined; if (c?.gone) all = c.gone; }); return all; }
  private at(p: number) { return p >= 1 ? 1e5 : p <= 0 ? -1e5 : this.from - 9 + (this.to - this.from + 18) * p; }
  /** where in the picture the line crosses, level with what is being looked at: -1 to 1 across and up, and past either edge when it is out of sight or behind */
  handle(p = this.p): [number, number] {
    const c = this.app.camera, n = line.n.value, d = this.from - 9 + (this.to - this.from + 18) * p, m = this.across.set(-n.z, 0, n.x), at = c.position.dot(m), e = c.matrixWorld.elements, ahead = -(e[8] * m.x + e[10] * m.z), [lo, hi] = this.walls, inside = at > lo && at < hi, s = inside ? (ahead > 0 ? hi - 0.2 : lo + 0.2) : at > hi ? hi : lo;
    const v = this.v4.set(n.x * d + m.x * s, this.floor + 1.15, n.z * d + m.z * s, 1);
    v.applyMatrix4(c.matrixWorldInverse).applyMatrix4(c.projectionMatrix); return v.w > 0.05 ? [Math.max(-9, Math.min(9, v.x / v.w)), v.y / v.w] : [Math.sign(v.x) * 9, 0];
  }
  private v4 = new THREE.Vector4(); private across = new THREE.Vector3(); private walls: [number, number] = [0, 1]; private floor = 0;
  /** how far along the line would have to be to cross the picture at `x` */
  pull(x: number): number { let a = 0, b = 1; const up = this.handle(1)[0] > this.handle(0)[0]; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (this.handle(m)[0] < x === up) a = m; else b = m; } return (a + b) / 2; }
  /** how many of the things we put in are in, just now */
  get made() { let n = 0; for (const q of this.pieces) if (q.shown > 0.5) n++; return n; }
  /** what is at a place in the picture, on whichever side of the line it is: across and down, 0 to 1 */
  touch(x: number, y: number): { is: Told; by: THREE.Object3D; piece?: Piece; source: string; at: THREE.Vector3; past: boolean; gone?: Gone; sky?: undefined } | { sky: true; past: boolean } {
    this.ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.app.camera); const n = line.n.value, d = line.at.value;
    for (const h of this.ray.intersectObjects(this.app.roots(), true)) {
      const m = h.object as THREE.Mesh; if (!m.isMesh) continue; let t: THREE.Object3D | null = m; while (t && t.visible) t = t.parent; if (t) continue;
      const past = h.point.dot(n) > d, mat = Array.isArray(m.material) ? m.material[0] : m.material, name = mat?.name ?? ''; if (/shadow/.test(name) && !/wall_core/.test(name)) continue; if (name === 'drawn_fitting' ? !past : past && !!(mat as unknown as { maskNode?: unknown })?.maskNode) continue;
      const from = told(m); if (!from) continue; const g = from.by.userData.kind === 'terrain' && past ? this.gone.find((q) => Math.hypot(q[0] - h.point.x, q[1] - h.point.z) < Math.max(0.6, q[3] * 0.6)) : undefined; const piece = from.is === 'ours' ? this.pieces.find((q) => { for (let o: THREE.Object3D | null = m; o; o = o.parent) if (o === q.o) return true; return false; }) : undefined; return { ...from, piece, at: h.point, past, ...(g ? { gone: g } : {}) };
    }
    return { sky: true, past: this.ray.ray.direction.dot(n) > line.air.value };
  }
  private ray = new THREE.Raycaster();
  private frame: THREE.LineSegments | null = null;
  /** marks the corners of what has been touched, if it is a thing with corners near enough to see */
  mark(f: { by: THREE.Object3D; piece?: Piece; past: boolean } | null) {
    if (this.frame) { this.frame.removeFromParent(); this.frame.geometry.dispose(); this.frame = null; } this.app.wake(0.3);
    if (!f?.by || /terrain|boundary/.test(String(f.by.userData.kind ?? ''))) return; const b = new THREE.Box3().setFromObject(f.piece?.o ?? f.by), s = b.getSize(new THREE.Vector3()); if (b.isEmpty() || Math.max(s.x, s.y, s.z) > 9) return; b.expandByScalar(0.03);
    const pos: number[] = [], k = [s.x, s.y, s.z].map((v) => Math.min(0.32, Math.max(0.05, v * 0.2))); for (let i = 0; i < 8; i++) { const c = [i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z]; for (let a = 0; a < 3; a++) { const e = [...c]; e[a] += (i & (1 << a) ? -1 : 1) * k[a]; pos.push(...c, ...e); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const m = new THREE.LineBasicNodeMaterial({ depthTest: false, transparent: true }); m.colorNode = vec3(...(f.past ? INK : AIR)); m.userData.ours = true;
    this.frame = new THREE.LineSegments(g, m); this.frame.frustumCulled = false; this.frame.renderOrder = 9; this.frame.raycast = () => {}; this.app.scene.add(this.frame);
  }
  /** the light in the building with nothing of ours in it and every surface white, followed on its own */
  private white: TracedLight | null = null; private ready = false; private turn = 0;
  /** whether the white side has its own light yet */
  lit = false;
  /** the sun has moved, or has just been asked for: the white side's light goes with it */
  async hour() {
    const L = this.app.lights, w = this.white; if (!this.on || !this.ready || !L || !w) return; const me = ++this.turn; if (!(await w.light({ ...L, lamps: [], hung: 0 })) || me !== this.turn || !this.on) return;
    this.app.traced?.beside(w.numbers); this.lit = true; this.app.wake(1);
  }
  /** how the eye is set just now, and what it does to colour: the card is white all the same */
  see(tint: THREE.Color, open: number, at: THREE.Vector3, eyeFor: (v: V3) => number[]) {
    const v = this.lit ? this.white!.level(at) : null, k = v ? Math.max(0.2, Math.min(2.4, (eyeFor(v)[0] * 2.1) / open)) : 1;
    for (const [u, c] of [[line.card, CARD], [line.haze, AIR]] as const) u.value.setRGB((c[0] * k) / tint.r, (c[1] * k) / tint.g, (c[2] * k) / tint.b);
  }
  /** everything has arrived: takes in whatever came late (the garden does), and draws the edges of what was drawn, as it stands now */
  settle() { this.collect(); if (this.ink) { this.ink.removeFromParent(); this.ink.geometry.dispose(); } this.app.scene.updateMatrixWorld(true); this.ink = edges(this.app.scene, this.gone, this.app.built.traced!.groundAt); this.app.scene.add(this.ink); this.app.wake(0.3); }
  /** `p` from 0, only what is on record, to 1, everything */
  show(p: number) {
    if (!this.on) return; this.p = p; const wide = this.to - this.from, at = this.from - 9 + (wide + 18) * p; line.at.value = this.at(p); line.air.value = p >= 1 ? 2 : p <= 0 ? -2 : -1.03 + 2.06 * Math.max(0, Math.min(1, (at - this.from + 1) / (wide + 2)));
    for (const q of this.pieces) {
      const x = Math.max(0, Math.min(1, (at - q.at) / 1.1 + 0.4)), k = p >= 1 ? 1 : p <= 0 ? 0 : 1 - (1 - x) ** 3; if (k === q.shown) continue; q.shown = k; q.o.visible = k > 0.002;
      const par = q.o.parent!, s = par.getWorldScale(new THREE.Vector3()).y || 1, foot = (q.foot - par.getWorldPosition(new THREE.Vector3()).y) / s; q.o.scale.y = q.tall * Math.max(k, 0.002); q.o.position.y = foot + (q.y - foot) * k; q.o.updateMatrixWorld(true);
    }
    // every frame is drawn while the line moves; the shadows of what comes and goes are drawn again every other one
    this.app.awake = Math.max(this.app.awake, 0.5); this.beat = !this.beat; if (this.beat) this.app.wake(0.01); clearTimeout(this.rest); this.rest = setTimeout(() => this.app.wake(0.2), 120) as unknown as number;
  }
  private beat = false; private rest = 0;
  stop() { if (!this.on) return; this.mark(null); this.show(1); this.on = false; for (const [m, was] of this.swapped) m.material = was; this.swapped = []; this.masked.clear(); this.kept.clear(); for (const b of this.drawn) b.visible = false; if (this.ink) this.ink.visible = false; for (const [m, all] of this.split) { m.visible = true; for (const o of all) o.visible = false; } line.used = false; this.ready = this.lit = false; this.app.traced?.beside(null); this.app.relit(); }
}
