// What a generated home and its bush are made of once their light is traced: clear glass, leaves that let the sun through, round
// poles with the grain running up them, and a forest floor in place of the tops of trees printed on the ground.
import * as THREE from 'three/webgpu';
import { abs, clamp, diffuseColor, dot, float, materialColor, materialNormal, materialRoughness, max, mix, mx_fractal_noise_float, mx_noise_float, negateOnBackSide, normalView, normalViewGeometry, normalWorldGeometry, pmremTexture, positionViewDirection, positionWorld, sin, smoothstep, texture, uniform, uv, vec2, vec3 } from 'three/tsl';
import { scanTex } from '../scanned';
import type { TracedLight } from './gi';

type N = ReturnType<typeof float> & Record<string, any>;
const panes = new Map<string, THREE.MeshPhysicalNodeMaterial>(), ours = new Set<THREE.Material>();   // by tint; a home's own glass goes by the same name, so ours is known by itself
const edge = new THREE.LineBasicMaterial({ name: 'glass_edge', color: 0xa9c4bb, transparent: true, opacity: 0.4, depthWrite: false });
const line = new THREE.LineBasicMaterial({ name: 'boundary_line', color: 0xd9bacb, transparent: true, opacity: 0.4 });
let lit = 1, kept = 1; const lines = () => { edge.color.set(0xa9c4bb).multiplyScalar(lit * kept * 0.62); line.color.set(0xd9bacb).multiplyScalar(lit * kept); };
/** lines have no light of their own to lose at dusk: this takes it off them */
export const unlit = (k: number) => { lit = k; lines(); };
/** nor when the view is held back (gi.ts `held`) */
export const heldLines = (k: number) => { if (Math.abs(k - kept) > 0.004) { kept = k; lines(); } };
/** what glass and polished metal mirror: the bush and sky as they stand round the building (app.ts takes the picture) */
export const around = pmremTexture(new THREE.CubeTexture());
/** how much of that: until there is a picture of the bush it is all sky, which is far brighter than what a window with trees in front of it has to mirror */
export const mirrors = uniform(0.4);
/** a sheet of clear glass: what is behind it a touch dimmed, and what it mirrors laid over at full strength, more of it the more side-on it is seen; a tinted one dims it more, in its own colour */
export function clearGlass(tint?: number[]) {
  const key = tint ? tint.map((v) => v.toFixed(2)).join() : ''; let m = panes.get(key); if (m) return m;
  m = new THREE.MeshPhysicalNodeMaterial(); m.name = 'glass_clear'; m.userData.through = tint ? 0.54 : 0.86; m.color.setRGB(...((tint ? tint.map((v) => v * 0.35) : [0, 0, 0]) as [number, number, number])); m.roughness = 0.015; m.metalness = 0; m.transparent = true; m.depthWrite = false; m.side = THREE.FrontSide;
  const c = abs(dot(normalView, positionViewDirection)) as N, f = c.oneMinus().pow(5).mul(0.96).add(0.04) as N, both = f.mul(2).div(f.add(1)) as N;
  m.opacityNode = both.add(both.oneMinus().mul(tint ? 0.42 : 0.07)); m.envNode = (around as unknown as N).mul(mirrors as any);
  m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor;
  panes.set(key, m); ours.add(m); return m;
}

const lens = new THREE.MeshStandardMaterial({ name: 'downlight_lens', color: 0xf2ece2, roughness: 0.5, emissive: 0xffc98f, emissiveIntensity: 0 }), ring = new THREE.MeshStandardMaterial({ name: 'downlight_ring', color: 0xe8e6e1, roughness: 0.45 });
const shades = new Set<THREE.MeshStandardMaterial>();
/** the proposed lights come up as the sun goes down, and the shades of the lamps that stand in the rooms with them */
export const glow = (k: number) => { lens.emissiveIntensity = 5 * k; for (const m of shades) m.emissiveIntensity = m.userData.glows * k; };
/** small round lights let into the ceilings of a building whose file shows none, one where the tracer has a lamp: x, ceiling, z, floor */
export function downlights(into: THREE.Group, hang: number[]) {
  for (const c of [...into.children]) { into.remove(c); (c as THREE.InstancedMesh).dispose?.(); } if (!hang.length) return;
  const n = hang.length / 4, m = new THREE.Matrix4(), mk = (g: THREE.BufferGeometry, mat: THREE.Material, up: number, name: string) => { const im = new THREE.InstancedMesh(g, mat, n); for (let i = 0; i < n; i++) im.setMatrixAt(i, m.makeTranslation(hang[i * 4], hang[i * 4 + 1] - up, hang[i * 4 + 2])); im.name = name; im.castShadow = false; im.frustumCulled = false; im.raycast = () => {}; into.add(im); };
  mk(new THREE.CylinderGeometry(0.042, 0.042, 0.006, 20), lens, 0.008, 'downlight_lenses'); mk(new THREE.TorusGeometry(0.05, 0.008, 8, 28).rotateX(Math.PI / 2), ring, 0.004, 'downlight_rings');
}

/** a leaf with the sun behind it glows: some of the light that lands on its far side comes through, yellower */
class LeafLight extends THREE.PhysicalLightingModel {
  direct(d: any, b: any) {
    super.direct(d, b);
    const back = (normalView as N).dot(d.lightDirection).negate().clamp() as N;
    // only the green of a plant does this: its stem and its dead leaves do not
    const c = (diffuseColor as N).rgb as N, green = clamp(c.y.sub(c.x).div(c.y.add(0.001)).mul(6), 0, 1) as N;
    d.reflectedLight.directDiffuse.addAssign(back.mul(d.lightColor).mul(c).mul(green).mul(vec3(1.5, 1.7, 0.55)).mul(0.62 / Math.PI));
  }
}
const leafy = new Map<THREE.Material, THREE.MeshStandardNodeMaterial>();
export function leafOf(from: THREE.MeshStandardMaterial) {
  let m = leafy.get(from); if (m) return m;
  m = new THREE.MeshStandardNodeMaterial(); m.name = from.name; m.color.copy(from.color); m.vertexColors = from.vertexColors; m.roughness = Math.max(0.55, from.roughness); m.side = from.side; m.map = from.map; m.alphaTest = from.alphaTest;
  (m as unknown as { setupLightingModel: () => unknown }).setupLightingModel = () => new LeafLight();
  leafy.set(from, m); return m;
}

let pole: THREE.MeshStandardNodeMaterial | null = null;
/** a treated pine pole: long grain, a few checks opened by the sun, greyer where it has weathered */
function poles() {
  if (pole) return pole;
  const m = new THREE.MeshStandardNodeMaterial(); m.name = 'treated_pine_h5'; const p = positionWorld as N;
  const fine = mx_noise_float(vec3(p.x.mul(70), p.y.mul(1.6), p.z.mul(70))) as N, broad = mx_fractal_noise_float(vec3(p.x.mul(9), p.y.mul(0.55), p.z.mul(9)), 3) as N, crack = smoothstep(0.015, 0.075, abs(mx_noise_float(vec3(p.x.mul(16), p.y.mul(0.42), p.z.mul(16))))) as N;
  const c = mix(vec3(0.215, 0.172, 0.118), vec3(0.34, 0.285, 0.21), clamp(broad.mul(0.62).add(fine.mul(0.22)).add(0.5), 0, 1)) as N;
  m.colorNode = c.mul(mix(float(0.55), float(1), crack)); m.roughness = 0.86;
  return (pole = m);
}

let cork: THREE.MeshStandardNodeMaterial | null = null;
/** tī kōuka bark: pale and corky, broken into small blocks */
function corky() {
  if (cork) return cork;
  const m = new THREE.MeshStandardNodeMaterial(); m.name = 'ti_kouka_bark'; const p = positionWorld as N;
  const up = smoothstep(0.03, 0.16, abs(mx_noise_float(vec3(p.x.mul(24), p.y.mul(5), p.z.mul(24))))) as N, over = smoothstep(0.02, 0.12, abs(mx_noise_float(vec3(p.x.mul(9), p.y.mul(19), p.z.mul(9))).add(0.05))) as N, big = mx_fractal_noise_float(p.mul(3.1), 2) as N;
  m.colorNode = mix(vec3(0.2, 0.17, 0.13), vec3(0.4, 0.355, 0.285), clamp(big.mul(0.7).add(0.55), 0, 1)).mul(up.mul(0.5).add(0.5)).mul(over.mul(0.32).add(0.68)); m.roughness = 0.95;
  return (cork = m);
}
let board: THREE.MeshStandardNodeMaterial | null = null;
/** hardwood boards, 140 mm, with the grain along them; the edges and posts show grain alone */
function boards() {
  if (board) return board;
  const m = new THREE.MeshStandardNodeMaterial(); m.name = 'stair_hardwood'; const p = positionWorld as N, up = smoothstep(0.7, 0.9, (normalWorldGeometry as N).y) as N;
  const row = p.x.div(0.145) as N, gap = smoothstep(0.012, 0.04, row.fract().sub(0.5).abs().oneMinus().sub(0.5)) as N, one = mx_noise_float(vec3(row.floor().mul(7.3), 0.5, 0.5)) as N;
  const grain = mx_fractal_noise_float(vec3(p.x.mul(46), p.y.mul(3), p.z.mul(2.2)), 3) as N, tone = mix(vec3(0.17, 0.092, 0.05), vec3(0.32, 0.2, 0.12), clamp(grain.mul(0.55).add(one.mul(0.5)).add(0.5), 0, 1)) as N;
  m.colorNode = tone.mul(mix(float(1), mix(float(0.12), float(1), gap), up)); m.roughness = 0.72;
  return (board = m);
}

/** litter and turf shade themselves when the sun is low: no one leaf of it catches a sun that the ground as a whole barely sees */
class GroundLight extends THREE.PhysicalLightingModel {
  direct(d: any, b: any) {
    const flat = (normalViewGeometry as N).dot(d.lightDirection).clamp() as N, bump = (normalView as N).dot(d.lightDirection).clamp() as N;
    super.direct({ ...d, lightColor: d.lightColor.mul(flat.mul(2.2).add(0.004).div(max(bump, 0.004)).min(1)) }, b);
  }
}

/** the ground close to: leaf litter under the trees, rough grass where it has been cleared, and the aerial photograph only far off */
export function forestFloor(old: THREE.MeshStandardMaterial, litter: THREE.Texture, traced: TracedLight, house: { x: number; z: number }, photo0 = true, mown = false) {
  const m = new THREE.MeshStandardNodeMaterial(); m.name = 'forest_floor'; m.normalMap = old.normalMap; m.roughnessMap = old.roughnessMap; m.normalScale.copy(old.normalScale); m.roughness = 1;
  const p = positionWorld as N, q = p.xz as N, far = smoothstep(62, 96, q.sub(vec2(house.x, house.z)).length()) as N, cover = traced.shade() as N;
  const big = mx_fractal_noise_float(vec3(q.x.mul(0.17), 3.1, q.y.mul(0.17)), 3) as N, mid = mx_fractal_noise_float(vec3(q.x.mul(0.9), 7.7, q.y.mul(0.9)), 3) as N, small = mx_noise_float(vec3(q.x.mul(9), 1.3, q.y.mul(9))) as N;
  // the same litter at two sizes and two turns, so it never lines up with itself
  const l1 = texture(litter, q.div(2.3)).rgb as N, l2 = texture(litter, vec2(q.x.mul(0.83).sub(q.y.mul(0.56)), q.x.mul(0.56).add(q.y.mul(0.83))).div(5.1)).rgb as N, leaf0 = mix(l1, l2, 0.42).mul(big.mul(0.35).add(1.05)) as N, leaf = mix(leaf0, vec3(dot(leaf0, vec3(0.3, 0.6, 0.1))), 0.3).mul(vec3(0.96, 1, 0.94)) as N;
  const rough = mix(vec3(0.075, 0.098, 0.03), vec3(0.2, 0.18, 0.082), clamp(mid.mul(0.9).add(small.mul(0.22)).add(big.mul(0.4)).add(0.42), 0, 1)).mul(dot(l1, vec3(0.3, 0.6, 0.1)).mul(7.5).add(0.32)) as N;
  // a lawn: close and green, a shade lighter where the mower went away from you, and drier in patches
  const blade = mown ? (mx_noise_float(vec3(q.x.mul(46), 2.2, q.y.mul(46))) as N) : null, stripe = mown ? (smoothstep(-0.35, 0.35, sin(q.x.mul(2.62))).mul(0.13).add(0.935) as N) : null;
  const turf = (mown ? mix(vec3(0.047, 0.083, 0.02), vec3(0.108, 0.138, 0.045), clamp(mid.mul(0.42).add(small.mul(0.24)).add(big.mul(0.5)).add(0.46), 0, 1)).mul(blade!.mul(0.34).add(1)).mul(stripe!) : rough) as N;
  const bare0 = clamp(cover.mul(2.6).add(mid.mul(0.55)).add(big.mul(0.4)).sub(0.32), 0, 1) as N;
  const bare = (mown ? smoothstep(0.34, 0.8, bare0) : max(bare0, 0.18)) as N;
  const near = mix(turf, leaf, bare) as N, photo = (photo0 ? texture(old.map!, uv().mul(vec2(old.map!.repeat.x, old.map!.repeat.y))).rgb.mul(vec3(old.color.r, old.color.g, old.color.b)) : near) as N;
  const land = (photo0 ? mix(near, mown ? vec3(0.083, 0.108, 0.036).mul(big.mul(0.42).add(mid.mul(0.16)).add(1)) : photo, far) : near) as N;
  // some files stop at the walls and draw no floor at all: indoors the ground is then a plain concrete one, and not a clearing in the bush
  const roofed = traced.deep > 1 ? (traced.indoors().toVar() as N) : null, slab = vec3(0.4, 0.385, 0.36).mul(big.mul(0.06).add(mid.mul(0.07)).add(small.mul(0.025)).add(1)) as N;
  m.colorNode = roofed ? mix(land, slab, roofed) : land; if (roofed) { m.roughnessNode = mix(materialRoughness as any, float(0.52), roofed as any); m.normalNode = mix(materialNormal as any, normalViewGeometry as any, roofed as any).normalize(); }
  (m as unknown as { setupLightingModel: () => unknown }).setupLightingModel = () => new GroundLight();
  return m;
}

const turf = new Map<THREE.Material, THREE.Material>(), lined = new WeakSet<THREE.Material>();
/** a wall in a file is often one solid with one finish. Where it looks into a room it is lined and painted; so is the underside of a floor over one */
function lining(m: THREE.MeshPhysicalMaterial, traced: TracedLight, only: 'lined' | 'soffit') {
  if (lined.has(m)) return; lined.add(m); const n = m as unknown as { colorNode: unknown; normalNode: unknown; roughnessNode: unknown };
  const k = (only === 'lined' ? traced.indoors() : traced.indoors().mul(smoothstep(-0.6, -0.85, (normalWorldGeometry as N).y))) as N;
  n.colorNode = mix((n.colorNode ?? (materialColor as N).rgb) as any, vec3(0.83, 0.8, 0.745), k as any); n.normalNode = mix(materialNormal as any, (negateOnBackSide as any)(normalViewGeometry), k as any).normalize(); n.roughnessNode = mix(materialRoughness as any, float(0.9), k as any); m.needsUpdate = true;
}
/** The picture of the deck is red-brown boards. The red-brown choice keeps it as it is; any other is brought to its own colour, on average (linear). */
const BOARDS = [0.1686, 0.0789, 0.0398], RED = 0xa4795a;
function deckColour(m: THREE.MeshPhysicalMaterial) {
  const said = m.userData.boards as [number, number] | undefined; if (!said || said[0] === RED) { m.color.set(0xb79e84); return; }
  const a = new THREE.Color(said[0]), b = new THREE.Color(said[1]); m.color.setRGB((a.r + b.r) / 2 / BOARDS[0], (a.g + b.g) / 2 / BOARDS[1], (a.b + b.b) / 2 / BOARDS[2]);
}
/** changes the finishes over, in place */
export async function finishSurfaces(house: THREE.Object3D, around: THREE.Object3D[], traced: TracedLight, centre: THREE.Vector3, mown = false) {
  const litter = await scanTex('floor_col', true), edges: [THREE.Object3D, THREE.Object3D][] = [];
  for (const root of [house, ...around]) root.traverse((o) => {
    const mesh = o as THREE.Mesh, m = mesh.material as THREE.MeshPhysicalMaterial | undefined;
    if (o.name === 'boundary' && (o as THREE.Line).isLine) { (o as THREE.Line).material = line; o.position.y = -0.16; return; }
    if (!mesh.isMesh || !m || Array.isArray(m)) return; const name = m.name ?? '';
    if (m.userData.use === 'lined' || m.userData.use === 'soffit') return lining(m, traced, m.userData.use);
    if (/glass/.test(name) && !/gauge|splash/.test(name)) {
      if (ours.has(m)) return;   // done already
      mesh.material = clearGlass(m.userData.tint); mesh.castShadow = false; mesh.renderOrder = 3;
      // a loose sheet shows its cut edge; a pane in a frame does not
      if (/balustrade|panels/.test(o.name)) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 30), edge); e.name = 'glass_edges'; e.renderOrder = 4; e.raycast = () => {}; edges.push([mesh, e]); }
    }
    else if (/shade_lit|shade_lining|opal_lens/.test(name) && m.emissive) { m.userData.glows ??= m.emissiveIntensity; shades.add(m); }
    else if (name === 'bark' && o.name === 'ti_kouka') mesh.material = corky();
    else if (/foliage|_frond|leaf$|harakeke/.test(name) && m.isMeshStandardMaterial) mesh.material = leafOf(m);
    else if (name === 'treated_pine_h5') mesh.material = poles();
    else if (/decking/.test(name)) deckColour(m);
    else if (name === 'stair_hardwood') mesh.material = boards();
    else if (name === 'painted_door') { m.map = null; m.color.set(0xe9e4db); m.normalScale?.set(0.07, 0.07); m.needsUpdate = true; }   // a painted leaf is close to flat
    else if (name === 'hillside_grass' && m.map) mesh.material = forestFloor(m, litter, traced, { x: centre.x, z: centre.z }, true, mown);
    else if (name === 'dress_lawn' && m.map) mesh.material = turf.get(m) ?? (turf.set(m, forestFloor(m, litter, traced, { x: centre.x, z: centre.z }, false, mown)), turf.get(m)!);   // a lawn the model draws itself
    else if (o.name === 'ground_survey' && m.map) mesh.material = forestFloor(m, litter, traced, { x: centre.x, z: centre.z });
  });
  for (const [m, e] of edges) m.add(e);
}
