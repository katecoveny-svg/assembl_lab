import { GLASS, unalteredGlass, type GlassMode, type MaterialSpanSpec } from './modelReviewRules';
import * as THREE from 'three/webgpu';
import { abs, float, fract, length, luminance, materialColor, materialOpacity, mix, mx_noise_float, normalWorld, positionWorld, smoothstep, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { pbr, type PBRSet } from '../objects/tex';
import type { App, Layer } from './app';
import { twinMats } from './mats';
import { planting as tuftPlanting, type Placement as TuftPlacement } from './plants';
import { nativeBush } from './nativeTrees';
import {
  allowed, cellAt, classify, FINISHES, fillFootprint, fillTri, glassTint, hexOf, ifcMaterialNames, inferIfcClassFromName, makeGrid, markDoor, markRect, markTriEdges,
  meaningfulColour, namedMaterial, needsFrame, normClass, planPlanting, refineByShape, refineElement, sheetOf, styleFor, type Sheet, type Classified, type Finish, type Grid, type PartInfo, type PlantPlan,
} from './dressRules';
import { scanSet } from './scanned';
import { taken, type Block } from './sight';
import { boxUVs } from './worldUV';
import { FINISHES_LABEL, STORE_KEY, SURFACES, backKindFor, groupLabel, groupOf, isSurfaceId, optionsFor, panelRows, parseStore, readOverrides, writeOverrides, type GroupId, type Overrides, type Surface, type SurfaceId } from './dressSurfaces';
import { BACK_KINDS, putBackRecord, type BackKind } from './handoff';
import { anodised, brick, herringbone, mulch, powderCoat, render, satinSteel, standingSeam, stoneFlags, upholstery } from './dressTex';
import { baseY as floorY, carpetPat, ceilPat, glassMotif, glassPat, interiorColour, setMotif, wallPat } from './patternNodes';
import { MOTIFS, PATTERN_LABEL, isMotif, type MotifId } from './motifs';
import { buildPresentationDetail } from './presentationDetail';

// The finished look for an opened IFC or GLB (agent/model-dress-1123).
//
// A model from Revit or ArchiCAD arrives with flat colours, or none: on the 3D page it read as grey plastic beside the homes
// generated from plans. This step gives it the same surfaces, planting and light those homes have, without moving or adding
// a single building element:
//  - each part gets a finish from its IFC class and material name (the table in dressRules.ts): physically based tinted glass,
//    dark anodised mullions, standing-seam roofing, brick, timber, concrete or render walls, honed slabs, paving, upholstery…
//    every one a fine texture made in code, shared and generated once. The inspector card names each part's finish and why.
//  - "As it is", "Model's colours" (the model's own colours over the same fine surfaces) or "Finished look".
//  - native planting (harakeke, tussock, carex, ponga, tī kōuka, pōhutukawa, kānuka) in the model's own landscape areas, or a
//    ring on open ground round the footprint; never on paving, in a door's way or inside the footprint. Proposed, and said so.
//  - a soft contact shade where the building meets the ground, a light colour grade, and a finished still that averages
//    jittered frames.
// The hook in projectPlan.ts is two lines; the ground, the site and the camera path are other modules' work.

export type DressMode = 'asis' | 'model' | 'finished';
export interface DressOpts {
  /** the light in the rooms and round the building will be followed for real (light/): no stand-ins for it here */
  traced?: boolean;
  /** told when the finishes or the planting change, so the light can be followed afresh */
  changed?: () => void;
  kind: 'ifc' | 'glb';
  /** the IFC file, for its material and surface style names */
  bytes?: ArrayBuffer;
  quality: 'web' | 'hq';
  /** the opening eye-level view: no trees in front of it */
  view?: { eye: THREE.Vector3; look: THREE.Vector3 };
  /** the building's own bounds (modelBounds.ts), in the scene: planting and the shade go round this, not round far-off strays */
  bounds?: THREE.Box3;
  /** optional private material-span mapping for class-batched GLBs (from fingerprinted walk_review JSON) */
  materialSpans?: Record<string, MaterialSpanSpec>;
}
export interface Dressed {
  layers: Layer[];
  mode: DressMode;
  glassCount: number;
  setGlass(mode: GlassMode): void;
  /** swap the finish of one element (the inspector's picker); null gives it back to its group's choice */
  chooseElement(el: THREE.Object3D, sid: SurfaceId | null): void;
  /** the model's triangles in world space for walk mode (modelNav.ts): doors, roofs, furniture and planting are left out */
  navSoup(): { pos: number[]; kind: number[] };
  set(mode: DressMode): void;
  /** put the planting on new ground (the site's LiDAR, when it is read): ground level at a scene point */
  replant(yAt: ((x: number, z: number) => number) | null, houses?: Block[]): Promise<void>;
  summary(): Record<string, unknown>;
  heroStill(frames?: number): Promise<Blob | null>;
  card: HTMLElement;
  /** the group its proposed room lights are in, and where nothing may grow round it */
  lights: THREE.Group; blocked(x: number, z: number): boolean;
  /** the ground as the model draws it at a place, or as it is taken to be past its edge; and that level (NaN where it draws none) */
  level(x: number, z: number): number; edgeY: number;
  /** the model carries its own ground (a site surface far wider than the building, under it): the page's flat ground is hidden */
  ownGround: boolean;
  /** the Finishes choices now, by group */
  overrides: Overrides;
  /** choose a surface for a group (null: as interpreted) */
  choose(g: GroupId, s: Surface['id'] | null): void;
}

interface Part {
  mesh: THREE.Mesh;
  slot: number;
  orig: THREE.Material;
  info: PartInfo;
  c: Classified;
  el: THREE.Object3D;
  /** kept as the model has it: its own texture */
  keep?: string;
}

const SKIP = new Set(['IfcSpace', 'IfcSpatialZone', 'IfcOpeningElement', 'IfcAnnotation', 'IfcVirtualElement', 'IfcGrid']);
const SITE_FINISH = new Set<Finish>(['lawn', 'bed', 'paving']);

// --- finishes: one material per finish and colour, textures once per page ------------------------------------------------
const sets = new Map<string, PBRSet>();
const means = new Map<PBRSet, THREE.Color>();
function setFor(f: Finish, q: 'web' | 'hq'): PBRSet | null {
  const k = `${f}/${q}`;
  if (sets.has(k)) return sets.get(k)!;
  const M = twinMats(q), big = q === 'hq' ? 1024 : 512;
  const s: PBRSet | null =
    f === 'roof' ? standingSeam(big) : f === 'brick' ? brick(big) : f === 'paving' ? herringbone(big) : f === 'render' || f === 'neutral' ? render(big)
    : f === 'bed' ? mulch(big) : f === 'stone' ? stoneFlags(big) : f === 'fabric' ? upholstery(big) : f === 'mullion' || f === 'darkMetal' ? anodised(big / 2) : f === 'metal' ? satinSteel(big / 2)
    : f === 'timberCladding' ? M.sets.cedar : f === 'concrete' || f === 'slab' || f === 'asphalt' ? M.sets.concrete : f === 'plaster' ? M.sets.lining : f === 'decking' || f === 'frameTimber' ? M.sets.decking
    : f === 'frameMetal' ? powderCoat(big / 2) : f === 'timber' || f === 'door' ? M.sets.oak : f === 'tile' ? M.sets.tile : f === 'lawn' ? M.sets.lawn : null;
  sets.set(k, s!);
  return s;
}
/** a set's average base colour, linear: what its map multiplies a material's colour by on average */
function meanOf(s: PBRSet) {
  let c = means.get(s);
  if (c) return c;
  c = new THREE.Color(0.8, 0.8, 0.8);
  const img = s.map.image as CanvasImageSource | undefined;
  if (img && ((img as HTMLCanvasElement).width ?? 0) > 0) {
    const k = document.createElement('canvas'); k.width = k.height = 16;
    const g = k.getContext('2d')!; g.drawImage(img, 0, 0, 16, 16);
    const d = g.getImageData(0, 0, 16, 16).data, lin = (v: number) => new THREE.Color().setRGB(v, v, v, THREE.SRGBColorSpace).r;
    let r = 0, gg = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += lin(d[i] / 255); gg += lin(d[i + 1] / 255); b += lin(d[i + 2] / 255); }
    const n = d.length / 4; c.setRGB(r / n, gg / n, b / n);
  }
  means.set(s, c);
  return c;
}
/** finishes whose texture carries its own colours (brick, timber, pavers, lawn): in the finished look their colour is white */
const COLOURED = new Set<Finish>(['brick', 'timberCladding', 'decking', 'frameTimber', 'timber', 'lawn', 'bed', 'stone', 'tile']);
/** finishes that keep a model colour that means something (a coloured frame, a coloured panel) in the finished look */
const KEEP_HUE = new Set<Finish>(['frameMetal', 'neutral', 'fabric', 'metal']);

const mats = new Map<string, THREE.Material>();
const LAWN_TONE = new THREE.Color(0.9, 0.82, 0.58);   // a drier NZ summer green
/** the glazing frit and the timber rafters with linear LEDs are generic procedural effects, switched from the Finishes panel
 *  (illustrative, from the presentation set's intent; not specified). Shared by every material, so a switch needs no rebuild. */
export const fritOn = uniform(0);
export const rafterOn = uniform(0);
function glassMat(rgb: [number, number, number], heavy: boolean, surf?: Surface) {
  const key = `glass/${surf?.id ?? hexOf(rgb)}/${heavy}`;
  let m = mats.get(key) as THREE.MeshPhysicalMaterial | undefined;
  if (m) return m;
  const tint = new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
  const sg = surf?.glass;
  m = heavy
    // see-through without refraction: a model this size stays smooth; still reflects the sky and carries the tint
    ? new THREE.MeshPhysicalMaterial({ name: 'dress_glass_tinted', color: tint.clone().lerp(new THREE.Color(0, 0, 0), sg?.darken ?? 0.55), metalness: 0, roughness: surf?.roughness ?? 0.04, transparent: true, opacity: sg ? Math.min(0.9, sg.opacity) : 0.42, specularIntensity: 1, envMapIntensity: surf?.envMapIntensity ?? 1.4, side: THREE.DoubleSide, depthWrite: false })
    // daylit glass seen from outside: dark, with the sky in it and a bright fresnel edge (clearcoat), the rooms faint behind it.
    // No transmission pass: it costs a second render of the scene, too much on a phone
    : new THREE.MeshPhysicalMaterial({ name: 'dress_glass_tinted', color: tint.clone().multiplyScalar(sg ? 1 - sg.darken : 0.42), metalness: 0, roughness: surf?.roughness ?? 0.02, clearcoat: 1, clearcoatRoughness: 0.01, ior: sg?.ior ?? 1.52, specularIntensity: 1, envMapIntensity: surf?.envMapIntensity ?? 3.2, transparent: true, opacity: sg ? sg.opacity : 0.7, side: THREE.DoubleSide, depthWrite: false });   // warm bronze-tinted glass: the lit rooms behind it, the sky in it at a glancing angle (fresnel, clearcoat)
  // a ceramic dot frit, dense low and thinning upward: 40 mm dots across the wall (its own direction), height from the model's floor;
  // on with the panel's switch, or built in to the fritted surface. The panel's cultural pattern (motifs.ts) rides on the same glass.
  {
    const across = positionWorld.x.mul(abs(normalWorld.z)).add(positionWorld.z.mul(abs(normalWorld.x))), up = positionWorld.y.sub(floorY);
    const cell = vec2(fract(across.div(0.04)), fract(up.div(0.04))).sub(0.5), d = length(cell);
    const r = mix(float(0.46), float(0.14), smoothstep(0.0, 3.2, up));
    const dot = smoothstep(r, r.sub(0.1), d).mul(sg?.frit ? float(1) : fritOn);
    const amt = dot.max(glassMotif().clamp(0, 1));
    (m as unknown as { opacityNode: unknown }).opacityNode = materialOpacity.add(amt.mul(0.55));
    (m as unknown as { colorNode: unknown }).colorNode = mix(materialColor.rgb, vec3(0.93, 0.95, 0.96), amt.mul(0.85));
  }
  m.customProgramCacheKey = () => `dress/glass/${heavy}/${!!sg?.frit}`;
  if (surf && !sg?.frit) m.userData.tint = [tint.r, tint.g, tint.b];   // a glass a person chose keeps its colour where light is traced (light/surfaces.ts)
  mats.set(key, m);
  return m;
}
/** a Finishes surface's values on a material: the prototype's colour (a tint on a texture that carries colour, else the average
 *  colour), its metalness where it is a metal, its sky reflection. Roughness stays with the lab's maps, which carry the detail. */
function applySurface(pm: THREE.MeshPhysicalMaterial, surf: Surface, mean: THREE.Color) {
  const c = new THREE.Color().setHex(surf.colour, THREE.SRGBColorSpace);
  if (surf.tint) pm.color.copy(c); else pm.color.setRGB(Math.min(4, c.r / Math.max(0.02, mean.r)), Math.min(4, c.g / Math.max(0.02, mean.g)), Math.min(4, c.b / Math.max(0.02, mean.b)));
  if (surf.metalness > 0.5) pm.metalness = surf.metalness;
  pm.envMapIntensity = surf.envMapIntensity;
}
/** a finish put to one of its uses: boards on a floor; a wall whose inner face is lined; a floor whose underside is another room's ceiling */
type Use = 'floor' | 'lined' | 'soffit' | '';
/** light is followed for real on this page: painted plaster is plain paint, with nothing drawn on it */
let real = false;
function finishMat(f: Finish, q: 'web' | 'hq', colour: THREE.Color | null, surf?: Surface, use: Use = '') {
  const s = setFor(f, q)!;
  const key = `${surf ? `surf-${surf.id}` : f}/${q}/${colour ? colour.getHexString() : '-'}/${use}`;
  let m = mats.get(key);
  if (m) return m;
  const extra: THREE.MeshPhysicalMaterialParameters =
    f === 'roof' ? { clearcoat: 0.15, clearcoatRoughness: 0.4, side: THREE.DoubleSide }
    : f === 'fabric' ? { sheen: 1, sheenRoughness: 0.6, sheenColor: new THREE.Color(0.6, 0.6, 0.6), specularIntensity: 0.25 }
    : f === 'frameMetal' || f === 'mullion' ? { clearcoat: 0.1 }
    : f === 'door' ? { clearcoat: 0.3, clearcoatRoughness: 0.35 }
    : f === 'tile' ? { clearcoat: 0.25, clearcoatRoughness: 0.2 }
    : {};
  const pm = pbr(s, `dress_${f}`, { side: THREE.DoubleSide, ...extra });
  // colour = wanted / the texture's own average, so the texture's detail stays and its average lands on the wanted colour
  const mean = meanOf(s);
  const want = colour ?? (f === 'lawn' ? LAWN_TONE.clone().multiply(mean) : COLOURED.has(f) ? null : new THREE.Color().setHex(FINISHES[f].colour, THREE.SRGBColorSpace));
  if (want) pm.color.setRGB(Math.min(4, want.r / Math.max(0.02, mean.r)), Math.min(4, want.g / Math.max(0.02, mean.g)), Math.min(4, want.b / Math.max(0.02, mean.b)));
  if (f === 'roof') {
    // the underside of a roof (eaves, a gateway's canopy) is a warm timber soffit, as architects' renders show it: chosen per
    // fragment by which way the surface faces, so no face of the model is split or moved
    const under = smoothstep(-0.25, -0.6, normalWorld.y);
    const warm = vec3(0.5, 0.33, 0.19).mul(luminance(materialColor.rgb).mul(1.6).add(0.55));
    // optional: timber rafters 120 mm wide at 600 mm, with a linear LED lit between them, on the underside only
    const t = fract(positionWorld.x.div(0.6)), rafter = smoothstep(0.0, 0.05, t).mul(smoothstep(0.2, 0.15, t)), led = smoothstep(0.035, 0.0, abs(t.sub(0.6)));
    pm.colorNode = mix(materialColor.rgb, mix(warm, warm.mul(0.45), rafter.mul(rafterOn)), under);
    (pm as unknown as { emissiveNode: unknown }).emissiveNode = vec3(1.0, 0.82, 0.55).mul(led).mul(under).mul(rafterOn).mul(1.8);
  } else if (f === 'timber' || f === 'timberCladding' || f === 'decking' || f === 'brick' || f === 'paving' || f === 'concrete') {
    // subtle world-space colour micro-variation so large timber/brick/paving planes avoid uniform CG flatness
    const macro = mx_noise_float(positionWorld.mul(0.28)).mul(0.06).add(1.0);
    pm.colorNode = materialColor.rgb.mul(macro);
  }
  if (real && (f === 'slab' || f === 'concrete')) pm.color.multiplyScalar(0.74);   // concrete gives back about a third of the light on it
  if (real && f === 'plaster') { pm.map = pm.normalMap = pm.roughnessMap = pm.metalnessMap = null; pm.roughness = 0.9; pm.metalness = 0; pm.color.copy(want!); }
  if (f === 'mullion' || f === 'darkMetal' || f === 'frameMetal') {
    // lift pure-black joinery slightly so frames catch sky specular and edge depth reads instead of crushing to black
    pm.color.r = Math.max(pm.color.r, 0.032);
    pm.color.g = Math.max(pm.color.g, 0.034);
    pm.color.b = Math.max(pm.color.b, 0.038);
  }
  if (surf) { applySurface(pm, surf, mean); pm.userData.surface = surf.id; }
  if (f === 'plaster' || f === 'slab' || f === 'neutral' || f === 'concrete' || f === 'fabric') pm.colorNode = interiorColour(((pm as unknown as { colorNode?: ReturnType<typeof vec3> }).colorNode ?? materialColor.rgb) as ReturnType<typeof vec3>, f);   // optional cultural pattern layers, tonal
  pm.userData.dress = f; if (real) pm.userData.use = use;
  // three.js tells programs apart by a plain material's settings and not by the nodes put on it: without this, two finishes built alike would both be drawn as the first
  if ((pm as unknown as { colorNode?: unknown }).colorNode || use) pm.customProgramCacheKey = () => `dress/${f}/${use}/${real}`;
  mats.set(key, pm);
  return pm;
}

// --- photographed surfaces (Poly Haven, CC0; plan-studio/twins/tex): laid at their real size over the drawn ones, once loaded ----
// brick (red_brick_03, laid so a course is 75 mm: 14 courses to 1.05 m), herringbone clay pavers (herringbone_brick_02, 1.84 m, toned pale), concrete (concrete_floor_02, 2 m), the box-profile
// steel roof scan and the timber board scan already used by the example homes. The drawn texture shows until the photo arrives.
const SCANS: Partial<Record<Finish, { set: string; size: number }>> = {
  brick: { set: 'brick', size: 1.05 }, paving: { set: 'pavers', size: 1.84 }, concrete: { set: 'concrete', size: 2.0 }, slab: { set: 'concrete', size: 2.0 },
  asphalt: { set: 'concrete', size: 2.0 }, roof: { set: 'roof', size: 2.0 }, timberCladding: { set: 'clad', size: 1.0 }, timber: { set: 'oak', size: 1.83 }, door: { set: 'oak', size: 1.83 },
};
export const SCAN_CREDIT = 'Photographed surfaces: Poly Haven (CC0): red_brick_03, herringbone_brick_02, concrete_floor_02, laminate_floor_02 (oak boards), oak_veneer_01, and the roof and timber scans of the example homes.';
const scanned = new WeakSet<THREE.Material>();
async function photoSurfaces(q: 'web' | 'hq') {
  for (const [key, m] of mats) {
    const f = (m.userData?.dress as Finish | undefined), sc = f && (f === 'timber' && m.userData.use === 'floor' ? { set: 'oakfloor', size: 1.7 } : SCANS[f]);
    if (!sc || scanned.has(m)) continue;
    scanned.add(m);
    try {
      const tile = setFor(f!, q)?.tile ?? 1;
      const [col, nor, rgh] = await scanSet(sc.set, sc.size, tile, f === 'roof' || f === 'timberCladding' || f === 'door');
      const pm = m as THREE.MeshPhysicalMaterial, want = new THREE.Color(pm.color).multiply(meanOf(setFor(f!, q)!));   // the colour the drawn set landed on
      pm.map = col; pm.normalMap = nor; pm.roughnessMap = rgh; pm.metalnessMap = null; pm.roughness = 1; pm.metalness = f === 'roof' ? 0.35 : 0;
      // the photo's own average, so its detail stays and its average lands where the finish asked (brick keeps its own colour)
      const mean = meanOf({ map: col } as unknown as PBRSet);
      if (f === 'brick' || f === 'timber') pm.color.setRGB(1, 1, f === 'timber' ? 1.1 : 1);
      else pm.color.setRGB(Math.min(3, want.r / Math.max(0.02, mean.r)), Math.min(3, want.g / Math.max(0.02, mean.g)), Math.min(3, want.b / Math.max(0.02, mean.b)));
      const sid = pm.userData.surface; if (isSurfaceId(sid)) applySurface(pm, SURFACES[sid], mean);   // a chosen surface keeps its own values over the scan
      pm.needsUpdate = true;
    } catch (e) { console.warn(`the photographed surface for ${key} did not load; the drawn one stays`, e); }
  }
}

// --- coordinates for the textures: box-projected in metres, roofs down the slope ---------------------------------------
const uvDone = new WeakMap<THREE.BufferGeometry, string>();
const _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _p = new THREE.Vector3();
function ensureUV(mesh: THREE.Mesh, slope: boolean, tile: number, upright = false) {
  const g = mesh.geometry, tag = `${slope}/${tile}/${upright}`;
  if (uvDone.get(g) === tag) return;
  const pos = g.getAttribute('position');
  if (!pos) return;
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const nor = g.getAttribute('normal');
  mesh.updateWorldMatrix(true, false);
  mesh.matrixWorld.decompose(_p, _q, _s);
  // the mesh's own turn and scale, so a part placed at an angle keeps its courses level and its seams down the slope (worldUV.ts)
  const m = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(_q)).elements;   // column-major
  const rot = [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]] as const;
  const pa = new Float32Array(pos.count * 3), na = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { pa[i * 3] = pos.getX(i); pa[i * 3 + 1] = pos.getY(i); pa[i * 3 + 2] = pos.getZ(i); na[i * 3] = nor.getX(i); na[i * 3 + 1] = nor.getY(i); na[i * 3 + 2] = nor.getZ(i); }
  g.setAttribute('uv', new THREE.BufferAttribute(boxUVs(pa, na, { slope, upright, tile, scale: [Math.abs(_s.x) || 1, Math.abs(_s.y) || 1, Math.abs(_s.z) || 1], rot }), 2));
  uvDone.set(g, tag);
}

// --- reading the model ---------------------------------------------------------------------------------------------------
function elementOf(o: THREE.Object3D, root: THREE.Object3D) {
  let t: THREE.Object3D | null = o;
  while (t && t !== root) {
    const u = t.userData ?? {};
    if (u.ifcClass || u.ifc_class || inferIfcClassFromName(t.name)) {
      // the IFC loader writes an element's details on each of its meshes as well: the element is the group that holds them all
      const same = (w: Record<string, unknown> | undefined) => !!w && ((!!u.globalId && w.globalId === u.globalId) || (u.expressID !== undefined && w.expressID === u.expressID));
      while (t.parent && t.parent !== root && same(t.parent.userData)) t = t.parent;
      return t;
    }
    t = t.parent;
  }
  return o;
}
/** a part's triangles in metres, nine numbers each, read as a sheet (dressRules.ts); nothing for a part too fine to be a pane or a casing */
function sheetFor(p: Part): Sheet | undefined {
  const g = p.mesh.geometry, pos = g.getAttribute('position'), idx = g.index, n = idx ? idx.count : pos?.count ?? 0; if (!pos || n > 9000 || p.slot >= 0) return undefined;
  const t = new Float64Array(n * 3), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(p.mesh.matrixWorld); t[i * 3] = v.x; t[i * 3 + 1] = v.y; t[i * 3 + 2] = v.z; }
  return sheetOf(t);
}
/** the colour as the file writes it: web-ifc and the glTF loader both put the file's numbers straight into the colour */
function colourOf(m: THREE.Material): [number, number, number] | null {
  const c = (m as THREE.MeshStandardMaterial).color;
  return c ? [c.r, c.g, c.b] : null;
}

const SPAN_FINISH_MAP: Record<string, { finish: Finish; tint?: [number, number, number] }> = {
  brick: { finish: 'brick' },
  pavers: { finish: 'paving' },
  paving: { finish: 'paving' },
  road: { finish: 'asphalt' },
  asphalt: { finish: 'asphalt' },
  terrain: { finish: 'lawn' },
  lawn: { finish: 'lawn' },
  seamRoof: { finish: 'roof' },
  chapelRoof: { finish: 'roof' },
  roof: { finish: 'roof' },
  timber: { finish: 'timberCladding' },
  timberCladding: { finish: 'timberCladding' },
  darkTimber: { finish: 'door' },
  door: { finish: 'door' },
  concrete: { finish: 'concrete' },
  plaster: { finish: 'plaster' },
  render: { finish: 'render' },
  metal: { finish: 'mullion' },
  mullion: { finish: 'mullion' },
  campusA: { finish: 'brick' },
  campusB: { finish: 'render' },
  campusC: { finish: 'plaster' },
  copper: { finish: 'glass', tint: [0.76, 0.50, 0.36] },
  clear: { finish: 'glass', tint: [0.88, 0.93, 0.95] },
  plum: { finish: 'glass', tint: [0.56, 0.44, 0.52] },
  rose: { finish: 'glass', tint: [0.78, 0.58, 0.54] },
  blue: { finish: 'glass', tint: [0.62, 0.72, 0.78] },
  glass: { finish: 'glass' },
};

/** Split class-batched meshes into exact non-overlapping triangle slices when a fingerprinted review provides materialSpans. */
function applyMaterialSpans(obj: THREE.Object3D, specs: Record<string, MaterialSpanSpec>) {
  const targets: { mesh: THREE.Mesh; spec: MaterialSpanSpec }[] = [];
  obj.traverse((n) => {
    const m = n as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    const spec = specs[m.name] ?? specs[m.parent?.name ?? ''];
    if (!spec) return;
    const g = m.geometry;
    const vertCount = g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0);
    if (vertCount !== spec.count) return;
    targets.push({ mesh: m, spec });
  });
  for (const { mesh, spec } of targets) {
    const parent = mesh.parent;
    if (!parent) continue;
    const g = mesh.geometry;
    const totalTris = Math.floor((g.index ? g.index.count : g.getAttribute('position').count) / 3);
    const covered = new Uint8Array(totalTris);
    const holder = new THREE.Group();
    holder.name = `${mesh.name}_spans`;
    holder.position.copy(mesh.position);
    holder.quaternion.copy(mesh.quaternion);
    holder.scale.copy(mesh.scale);
    holder.userData = { ...mesh.userData };

    const sliceGeo = (triIndices: number[]) => {
      const out = new THREE.BufferGeometry();
      const idx = g.index;
      const nVerts = triIndices.length * 3;
      for (const attrName of Object.keys(g.attributes)) {
        const src = g.getAttribute(attrName);
        if (!src || !('array' in src)) continue;
        const itemSize = src.itemSize;
        const arr = new Float32Array(nVerts * itemSize);
        let p = 0;
        for (const t of triIndices) {
          for (let k = 0; k < 3; k++) {
            const vi = idx ? idx.getX(t * 3 + k) : t * 3 + k;
            for (let c = 0; c < itemSize; c++) arr[p++] = src.array[vi * itemSize + c];
          }
        }
        out.setAttribute(attrName, new THREE.BufferAttribute(arr, itemSize));
      }
      out.computeBoundingBox();
      out.computeBoundingSphere();
      return out;
    };

    const grouped = new Map<string, number[]>();
    for (const [s, e, fin] of spec.spans) {
      const a = Math.max(0, Math.min(totalTris, s)), b = Math.max(a, Math.min(totalTris, e));
      let list = grouped.get(fin);
      if (!list) { list = []; grouped.set(fin, list); }
      for (let t = a; t < b; t++) {
        if (!covered[t]) { covered[t] = 1; list.push(t); }
      }
    }
    const rem: number[] = [];
    for (let t = 0; t < totalTris; t++) if (!covered[t]) rem.push(t);
    if (rem.length) grouped.set('__default__', rem);

    for (const [fin, tris] of grouped) {
      if (!tris.length) continue;
      const sub = new THREE.Mesh(sliceGeo(tris), mesh.material);
      sub.name = fin === '__default__' ? mesh.name : `${mesh.name}:${fin}`;
      sub.castShadow = mesh.castShadow;
      sub.receiveShadow = mesh.receiveShadow;
      const mapped = SPAN_FINISH_MAP[fin];
      sub.userData = {
        ...mesh.userData,
        ifcClass: normClass(mesh.userData?.ifcClass || inferIfcClassFromName(mesh.name)),
        ...(mapped ? { spanFinish: mapped.finish, ...(mapped.tint ? { spanTint: mapped.tint } : {}) } : {}),
      };
      holder.add(sub);
    }
    parent.add(holder);
    parent.remove(mesh);
  }
}

export async function dressModel(app: App, obj: THREE.Object3D, o: DressOpts): Promise<Dressed> {
  const t0 = performance.now();
  if (o.materialSpans) applyMaterialSpans(obj, o.materialSpans);
  obj.updateMatrixWorld(true);
  floorY.value = new THREE.Box3().setFromObject(obj).min.y;
  fritOn.value = rafterOn.value = glassPat.value = wallPat.value = ceilPat.value = carpetPat.value = 0; setMotif('ngaru');   // each model starts with the optional layers off
  const q = o.quality; real = !!o.traced;
  // the IFC's own material and surface style names
  let ifcNames: ReturnType<typeof ifcMaterialNames> | null = null;
  if (o.kind === 'ifc' && o.bytes) { try { ifcNames = ifcMaterialNames(new TextDecoder().decode(new Uint8Array(o.bytes))); } catch (e) { console.warn('the IFC’s material names could not be read', e); } }

  const parts: Part[] = [];
  const elements = new Map<THREE.Object3D, Part[]>();
  let drawn = 0;
  obj.traverse((n) => {
    const mesh = n as THREE.Mesh;
    if (!mesh.isMesh || (mesh as unknown as { isLine?: boolean }).isLine || (mesh as unknown as { isPoints?: boolean }).isPoints) return;
    const el = elementOf(mesh, obj), u = el.userData ?? {};
    // a GLB from IfcOpenShell carries ifc_class, ifc_name and ifc_guid: the inspector reads ifcClass, name and globalId
    if (u.ifc_class && !u.ifcClass) { u.ifcClass = normClass(u.ifc_class); if (u.ifc_name && !u.name) u.name = u.ifc_name; if (u.ifc_guid && !u.globalId) u.globalId = u.ifc_guid; el.userData = u; }
    // class-batched browser-copy GLBs often name each node/mesh after its IFC class without userData extras
    let cls = normClass(u.ifcClass ?? '');
    if (!cls) {
      cls = inferIfcClassFromName(el.name) || inferIfcClassFromName(mesh.name);
      if (cls) { u.ifcClass = cls; el.userData = u; }
    }
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const g = mesh.geometry, tri = (g.index ? g.index.count : g.getAttribute('position')?.count ?? 0) / 3;
    drawn += tri * ((mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh).count : 1);
    if (SKIP.has(cls) || SKIP.has(String(u.ifcClass ?? ''))) { if (o.traced) mesh.visible = false; return; }   // the air in a room, a zone or an opening: drawn solid, it would fill the rooms
    list.forEach((m, slot) => {
      if (!m) return;
      const partCls = cls || inferIfcClassFromName(m.name);
      const rgb = colourOf(m);
      let opacity = m.transparent ? m.opacity : (m as THREE.MeshPhysicalMaterial).transmission ? 0.3 : 1;
      let material = m.name ?? '';
      if (ifcNames) {
        const named = ifcNames.names.get(Number(u.expressID));
        material = named?.length ? named.join(', ') : (rgb && styleFor(ifcNames.styles, rgb)) || '';
      }
      // Class-batched IfcWindow meshes exported opaque with a cool glass tint colour read as glazing, not solid dark plates
      if (partCls === 'IfcWindow' && opacity >= 0.95 && !namedMaterial(material, partCls) && rgb && rgb[2] > rgb[1] && rgb[1] > rgb[0] && rgb[2] - rgb[0] > 0.08) {
        opacity = 0.45;
      }
      const spanFinish = mesh.userData?.spanFinish as Finish | undefined;
      const spanTint = mesh.userData?.spanTint as [number, number, number] | undefined;
      const info: PartInfo = { cls: partCls, name: String(u.name ?? el.name ?? ''), material, rgb: spanTint ?? rgb, opacity: spanFinish === 'glass' ? 0.38 : opacity };
      const classified = spanFinish
        ? { finish: spanFinish, rule: 'review-span', why: `private revision material profile (“${mesh.name}”)` }
        : classify(info);
      const p: Part = { mesh, slot: Array.isArray(mesh.material) ? slot : -1, orig: m, info, c: classified, el };
      if ((m as THREE.MeshStandardMaterial).map && g.getAttribute('uv')) p.keep = 'its own texture, from the file';
      parts.push(p);
      if (!elements.has(el)) elements.set(el, []);
      elements.get(el)!.push(p);
    });
  });
  const heavy = drawn > 4e6;
  // a part read by its shape when the model gives it no class (dressRules.ts refineByShape): site ground, roof
  {
    const B = o.bounds && !o.bounds.isEmpty() ? o.bounds : new THREE.Box3().setFromObject(obj);
    const span = Math.max(B.max.x - B.min.x, B.max.z - B.min.z, 1), H = Math.max(1, B.max.y - B.min.y);
    const pb = new THREE.Box3(), nm = new THREE.Matrix3(), nv = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const shapeOf = new Map<THREE.Mesh, { across: number; span: number; slope: number; up: number; high: number; fill?: number }>();
    for (const p of parts) {
      if (normClass(p.info.cls) && p.info.cls !== 'IfcBuildingElementProxy' && !(p.info.cls === 'IfcSlab' && p.c.rule === 'slab')) continue;
      let sh = shapeOf.get(p.mesh);
      if (!sh) {
        const g = p.mesh.geometry, pos = g.getAttribute('position');
        if (!g.boundingBox) g.computeBoundingBox();
        pb.copy(g.boundingBox!).applyMatrix4(p.mesh.matrixWorld);
        nm.getNormalMatrix(p.mesh.matrixWorld);
        // area-weighted: how much of it slopes (0.25 < |ny| < 0.97) and how much faces up
        let A = 0, slope = 0, up = 0, upA = 0;
        const idx = g.index, nt = (idx ? idx.count : pos.count) / 3, step = Math.max(1, Math.floor(nt / 400));
        for (let t = 0; t < nt; t += step) {
          const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
          a.fromBufferAttribute(pos, i0).applyMatrix4(p.mesh.matrixWorld); b.fromBufferAttribute(pos, i1).applyMatrix4(p.mesh.matrixWorld); c.fromBufferAttribute(pos, i2).applyMatrix4(p.mesh.matrixWorld);
          nv.subVectors(b, a).cross(c.sub(a)); const ar = nv.length(); if (ar < 1e-9) continue; nv.divideScalar(ar);
          const ny = Math.abs(nv.y); A += ar; if (ny > 0.25 && ny < 0.97) slope += ar; if (ny >= 0.6) { up += ar; upA += (ar / 2) * step; }
        }
        sh = { across: Math.max(pb.max.x - pb.min.x, pb.max.z - pb.min.z), span, slope: A ? slope / A : 0, up: A ? up / A : 0, high: ((pb.min.y + pb.max.y) / 2 - B.min.y) / H, fill: upA / Math.max(1, (pb.max.x - pb.min.x) * (pb.max.z - pb.min.z)) };
        shapeOf.set(p.mesh, sh);
      }
      p.c = refineByShape(p.c, p.info.cls, sh);
    }
  }
  // an element read whole: which parts of a door or window are its glass, its frame or its leaf (dressRules.ts refineElement)
  const sheets = new Map<Part, Sheet | undefined>();
  for (const [, ps] of elements) {
    const cls = normClass(ps[0]?.info.cls ?? ''); if (cls === 'IfcDoor' || cls === 'IfcWindow') for (const p of ps) sheets.set(p, sheetFor(p));
    const r = refineElement(cls, ps.map((p) => p.c), ps.map((p) => (p.info.opacity ?? 1) < 0.95), ps.map((p) => sheets.get(p))); ps.forEach((p, i) => (p.c = r[i]));
  }
  const mark = (what: string) => console.info(`dress: ${what} ${Math.round(performance.now() - t0)} ms`);
  mark('read');

  // the Finishes choices (a surface for a group), remembered in this browser per model (dressSurfaces.ts)
  const readStore = () => { try { return parseStore(localStorage.getItem(STORE_KEY)); } catch { return {}; } };
  let overrides: Overrides = o.modelKey ? readOverrides(readStore(), o.modelKey) : {};
  /** the surface a part takes in a mode: only in the finished look, and not where the file keeps its own texture */
  const surfOf = (p: Part, mode: DressMode): Surface | undefined => {
    if (mode !== 'finished' || p.keep) return undefined;
    if (p.c.finish === 'glass' && unalteredGlass(p.info.material ?? '', p.info.name ?? '')) return undefined;   // patterned or frosted glazing the file authored is kept
    const g = groupOf(p.c.finish), el = partEl.get(p), own = el ? partChoice.get(elKey(el)) : undefined;
    const sid = own && optionsFor(g).some((x) => x.id === own) ? own : overrides[g];
    return sid ? SURFACES[sid] : undefined;
  };
  // a choice for one element, from the inspector: kept by the element's id (or name) for this model, in this browser
  const elKey = (el: THREE.Object3D) => String(el.userData?.globalId ?? el.userData?.semantic_id ?? el.name ?? '').slice(0, 120);
  const partEl = new Map<Part, THREE.Object3D>();
  for (const [el, ps] of elements) for (const p of ps) partEl.set(p, el);
  const PARTS_KEY = 'assembl.twin.finishes.parts.v1';
  const partChoice = new Map<string, Surface['id']>();
  const readParts = () => { try { return JSON.parse(localStorage.getItem(PARTS_KEY) ?? '{}') as Record<string, { at: number; o: Record<string, string> }>; } catch { return {}; } };
  if (o.modelKey) for (const [k, v] of Object.entries(readParts()[o.modelKey]?.o ?? {})) if (isSurfaceId(v)) partChoice.set(k, v);
  // texture coordinates for every part that takes a textured finish: world-metre box projection (worldUV.ts), so a part with no
  // UVs of its own (an IFC, a Revit GLB) shows brick, seams and boards at their real size; redone when a surface with another tile is chosen
  const uvFor = (p: Part, mode: DressMode) => {
    if (p.keep || p.c.finish === 'glass') return;
    const sf = surfOf(p, mode), f = sf ? sf.finish : p.c.finish, s = setFor(f, q);
    if (s) ensureUV(p.mesh, f === 'roof', s.tile, p.c.finish === 'door');
  };
  for (const p of parts) uvFor(p, 'finished');

  mark('textures and coordinates');
  // what each element looked like before, so "As it is" can give it back
  const origNote = new Map<THREE.Object3D, { note: unknown; material: unknown }>();
  for (const el of elements.keys()) origNote.set(el, { note: el.userData.note, material: el.userData.material });
  /** an element's words go on the element and on each of its meshes, wherever a tap lands */
  const tell = (el: THREE.Object3D, ps: Part[], note: unknown, material: unknown) => { for (const u of new Set([el.userData, ...ps.map((p) => p.mesh.userData)])) { u.note = note; u.material = material; } };
  // the page's lawn, a little less green and warmer, as grass reads in a photograph (given back in "As it is")
  const lawnM = twinMats(q).lawn, lawnWas = lawnM.color.clone(), lawnNodeWas = (lawnM as unknown as { colorNode: unknown }).colorNode ?? null;
  // a summer lawn is never one green: drier patches metres across and a finer mottle, worked on the lawn's own texture
  const lawnNode = (() => {
    const p = positionWorld.xz, big = smoothstep(-0.35, 0.55, mx_noise_float(p.mul(0.07))), fine = mx_noise_float(p.mul(0.55)).mul(0.5).add(0.5);
    const dry = vec3(1.18, 1.06, 0.66), lush = vec3(0.86, 0.98, 0.78);
    return materialColor.rgb.mul(mix(lush, dry, big)).mul(fine.mul(0.16).add(0.92));
  })();
  const origShadow = new Map<THREE.Mesh, boolean>();
  for (const p of parts) origShadow.set(p.mesh, p.mesh.castShadow);

  let glassMode: GlassMode = 'studio';
  const glassEligible = (p: Part) => p.c.finish === 'glass' && !p.keep && !unalteredGlass(p.info.material ?? '', p.info.name ?? '');
  const uses = new Map<Part, Use>();
  if (real) for (const p of parts) {
    const cls = p.info.cls, f = p.c.finish, word = `${p.info.name ?? ''} ${p.info.material ?? ''}`; let use: Use = '';
    if (f === 'timber') { const b = new THREE.Box3().setFromObject(p.mesh), s = b.getSize(new THREE.Vector3()); if (cls === 'IfcSlab' || (cls === 'IfcCovering' && !/ceil|wall/i.test(word)) || /floor|parquet|boards/i.test(word) || (s.y < 0.35 && s.x > 1.4 && s.z > 1.4)) use = 'floor'; }
    else if (/^IfcWall/.test(cls) && /^(brick|timberCladding|render|stone|metal|darkMetal|roof|neutral)$/.test(f)) use = 'lined';
    else if ((cls === 'IfcSlab' || cls === 'IfcRoof') && (f === 'slab' || f === 'concrete')) use = 'soffit';
    uses.set(p, use);
  }
  const matFor = (p: Part, mode: DressMode): THREE.Material => {
    if (mode === 'asis' || p.keep) return p.orig;
    const sf = surfOf(p, mode);
    if (p.c.finish === 'glass') {
      // a glass chosen in the Finishes panel comes first; else the review panel's glass study, else the studio finish
      if (sf) return glassMat([((sf.colour >> 16) & 255) / 255, ((sf.colour >> 8) & 255) / 255, (sf.colour & 255) / 255], heavy, sf);
      const tint = glassMode === 'studio' ? glassTint(p.info).rgb : GLASS.find(k => k.id === glassMode)?.tint;
      return glassEligible(p) && tint ? glassMat(tint, heavy) : p.orig;
    }
    const f = p.c.finish, model = p.info.rgb ? new THREE.Color(p.info.rgb[0], p.info.rgb[1], p.info.rgb[2]) : null;   // as the model draws it
    const use = uses.get(p) ?? '';
    if (sf) return finishMat(sf.finish, q, null, sf, use);
    if (mode === 'model') return finishMat(f, q, model, undefined, use);
    return finishMat(f, q, KEEP_HUE.has(f) && meaningfulColour(p.info) ? model : null, undefined, use);
  };
  const say = (p: Part, mode: DressMode) => {
    if (p.keep) return `kept as the file has it (${p.keep})`;
    const chosen = surfOf(p, mode);
    if (chosen) return `${chosen.label}, chosen in the Finishes panel (proposed, not specified; ${chosen.note}). The part was read as ${FINISHES[p.c.finish].label}: ${p.c.why}`;
    const f = p.c.finish;
    if (f === 'glass') return glassEligible(p) && glassMode !== 'authored' ? 'glass appearance preview; not a specification' : 'glass as supplied in the model';
    const lab = mode === 'model' ? `${FINISHES[f].label} surface in the model’s own colour` : `${FINISHES[f].label}${KEEP_HUE.has(f) && meaningfulColour(p.info) ? ' in the model’s own colour' : ''}`;
    return `${lab}: ${p.c.why}${mode !== 'asis' && uses.get(p) === 'lined' ? '; where it faces a room it is drawn lined and painted' : uses.get(p) === 'soffit' ? '; its underside over a room is drawn as a painted ceiling' : ''}`;
  };

  // --- the ground round it: footprint, paving, landscape, doors ------------------------------------------------------
  const bbox = new THREE.Box3();
  const site = new THREE.Box3();
  const lawnBox = new THREE.Box3();
  for (const p of parts) {
    const b = new THREE.Box3().setFromObject(p.mesh);
    if (b.isEmpty()) continue;
    (SITE_FINISH.has(p.c.finish) ? site : bbox).union(b);
    if (p.c.finish === 'lawn' && !p.keep) lawnBox.union(b);
  }
  // the model carries its own ground: a lawn or site surface well wider than the building that runs under it. The page's flat
  // ground is then hidden (projectPlan.ts), so the two do not fight where they meet
  const bSpan = Math.max(bbox.max.x - bbox.min.x, bbox.max.z - bbox.min.z, 1);
  const ownGround = !lawnBox.isEmpty() && Math.max(lawnBox.max.x - lawnBox.min.x, lawnBox.max.z - lawnBox.min.z) >= Math.max(30, bSpan * 1.5)
    && !bbox.isEmpty() && (bbox.min.x + bbox.max.x) / 2 > lawnBox.min.x && (bbox.min.x + bbox.max.x) / 2 < lawnBox.max.x && (bbox.min.z + bbox.max.z) / 2 > lawnBox.min.z && (bbox.min.z + bbox.max.z) / 2 < lawnBox.max.z;
  // the level its own ground ends at, so the land past its edge can meet it: low among the heights along that edge
  let edgeY = NaN;
  if (ownGround) {
    const v = new THREE.Vector3(), ys: number[] = [], dx = (lawnBox.max.x - lawnBox.min.x) * 0.04 + 0.1, dz = (lawnBox.max.z - lawnBox.min.z) * 0.04 + 0.1;
    for (const p of parts) { if (p.c.finish !== 'lawn' || p.keep) continue; const pos = p.mesh.geometry.getAttribute('position'); for (let i = 0, step = Math.max(1, Math.floor(pos.count / 4000)); i < pos.count; i += step) { v.fromBufferAttribute(pos, i).applyMatrix4(p.mesh.matrixWorld); if (v.x < lawnBox.min.x + dx || v.x > lawnBox.max.x - dx || v.z < lawnBox.min.z + dz || v.z > lawnBox.max.z - dz) ys.push(v.y); } }
    ys.sort((a, b) => a - b); if (ys.length) edgeY = ys[Math.floor(ys.length * 0.3)] - 0.06;
  }
  if (bbox.isEmpty()) bbox.setFromObject(obj);
  if (o.bounds && !o.bounds.isEmpty()) bbox.copy(o.bounds);
  const baseY = bbox.min.y;
  const grid: Grid = makeGrid([bbox.min.x, bbox.min.z], [bbox.max.x, bbox.max.z], 26);
  {
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Matrix4(), im = new THREE.Matrix4(), gb = new THREE.Box3();
    const seen = new Set<THREE.Mesh>();
    for (const p of parts) {
      if (seen.has(p.mesh)) continue; seen.add(p.mesh);
      const g = p.mesh.geometry, pos = g.getAttribute('position'); if (!pos) continue;
      const f = p.c.finish, inst = (p.mesh as THREE.InstancedMesh).isInstancedMesh ? (p.mesh as THREE.InstancedMesh) : null;
      if (!g.boundingBox) g.computeBoundingBox();
      const count = inst ? inst.count : 1;
      for (let k = 0; k < count; k++) {
        m.copy(p.mesh.matrixWorld); if (inst) { inst.getMatrixAt(k, im); m.multiply(im); }
        gb.copy(g.boundingBox!).applyMatrix4(m);
        const small = gb.max.x - gb.min.x < 3 && gb.max.z - gb.min.z < 3;
        if (!SITE_FINISH.has(f) && small) { markRect(grid, grid.occ, gb.min.x, gb.min.z, gb.max.x, gb.max.z); continue; }
        const idx = g.index, nt = (idx ? idx.count : pos.count) / 3;
        for (let t = 0; t < nt; t++) {
          const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
          a.fromBufferAttribute(pos, i0).applyMatrix4(m); b.fromBufferAttribute(pos, i1).applyMatrix4(m); c.fromBufferAttribute(pos, i2).applyMatrix4(m);
          if (!SITE_FINISH.has(f)) { markTriEdges(grid, grid.occ, [a.x, a.z], [b.x, b.z], [c.x, c.z]); continue; }
          // the landscape surfaces: only their upward faces
          const ny = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z), area = Math.abs(ny);
          if (area < 1e-6) continue;
          const nn = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
          if (Math.abs(nn.y) < 0.5) continue;
          const layer = f === 'paving' ? grid.hard : grid.soft, v = f === 'bed' ? 2 : 1;
          fillTri(grid, layer, [a.x, a.z, a.y], [b.x, b.z, b.y], [c.x, c.z, c.y], v);
        }
      }
    }
    for (const [el, ps] of elements) if (ps[0]?.info.cls === 'IfcDoor') { const eb = new THREE.Box3().setFromObject(el); if (!eb.isEmpty()) markDoor(grid, { min: [eb.min.x, eb.min.z], max: [eb.max.x, eb.max.z] }); }
    fillFootprint(grid);
  }
  mark('footprint grid');
  const view = o.view ? { from: [o.view.eye.x, o.view.eye.z] as [number, number], at: [o.view.look.x, o.view.look.z] as [number, number] } : undefined;
  const span = Math.hypot(bbox.max.x - bbox.min.x, bbox.max.z - bbox.min.z);
  const plan: PlantPlan = planPlanting(grid, { seed: 11, view, baseY, maxShrubs: Math.round(Math.min(1400, 180 + span * 9)), maxTrees: Math.round(Math.min(16, 4 + span / 6)) });

  // bush standing back from it all round, so a building with no site read yet still stands somewhere: off anything the model draws, and
  // open in front of the opening view as far as the camera and a little more. It goes when the real site is read
  const ring: [number, number, number, number, string][] = [];
  if (o.traced) {
    const cx = (bbox.min.x + bbox.max.x) / 2, cz = (bbox.min.z + bbox.max.z) / 2, hx = (bbox.max.x - bbox.min.x) / 2, hz = (bbox.max.z - bbox.min.z) / 2, size = Math.max(hx, hz), n01 = (i: number) => { const v = Math.sin(i * 91.7 + 4.1) * 43758.5453; return v - Math.floor(v); };
    const look = view ? Math.atan2(view.from[1] - cz, view.from[0] - cx) : 0, wide = Math.max(0.4, app.camera.aspect), across = Math.hypot(hx, hz) * 2, back = Math.max(view ? Math.hypot(view.from[0] - cx, view.from[1] - cz) : size + 20, across / (2 * Math.tan(((wide >= 1 ? 42 : Math.min(62, 42 + (1 - wide) * 34)) * Math.PI) / 360) * wide)), few = !!(app as unknown as { phone?: boolean }).phone, count = Math.round(Math.max(190, Math.min(360, (4 * (hx + hz) + 190) / 1.45)) * (few ? 0.6 : 1)), siteIn = (x: number, z: number) => !site.isEmpty() && x > site.min.x && x < site.max.x && z > site.min.z && z < site.max.z;
    const belt = Math.round((2 * Math.PI * (size + 50)) / (few ? 4.4 : 3.1));   // the last of it, close set, so nothing is seen past it but sky
    for (let i = 0; i < count + belt; i++) {
      const last = i >= count, a = (last ? (i - count + 0.7 * n01(i)) / belt : (i + n01(i)) / count) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), wall = Math.min(hx / Math.max(1e-3, Math.abs(c)), hz / Math.max(1e-3, Math.abs(s))), off = Math.abs(Math.atan2(Math.sin(a - look), Math.cos(a - look))), front = view && off < 1.0;
      const r = last ? Math.max(wall + 44, front ? back + 16 : 0) + 9 * n01(i + 200) : front ? Math.max(wall + 30, back + 10) + 30 * n01(i + 200) : wall + 8 + size * 0.12 + 34 * Math.pow(n01(i + 200), 1.25), x = cx + c * r, z = cz + s * r, k = cellAt(grid, x, z);
      if (k >= 0 ? !allowed(grid, x, z, 2.2) || (siteIn(x, z) && !grid.soft[k]) : siteIn(x, z)) continue;
      if (ring.some((t) => (t[0] - x) ** 2 + (t[1] - z) ** 2 < 6)) continue;
      // kānuka mostly, a pōhutukawa here and there, and young mānuka and kānuka scrub further back to close the view under the crowns
      const big = n01(i + 700) < 0.09 && !front && !last, low = !big && r > wall + 19 && n01(i + 500) < (last ? 0.55 : 0.42);
      ring.push([x, z, big ? 7.5 + 2 * n01(i + 600) : low ? 3 + 1.6 * n01(i + 600) : 7.5 + 5 * n01(i + 600), big ? 4.2 + 0.8 * n01(i + 800) : low ? 1.5 + 0.5 * n01(i + 800) : 2 + 0.8 * n01(i + 800), '4c5a34']);
    }
  }

  // --- planting, built in code (nativeTrees.ts, plants.ts) ---------------------------------------------------------------
  const plantRoot = new THREE.Group(); plantRoot.name = 'dress_planting';
  const plantNote = `Proposed native planting, ${plan.said}: harakeke, tussock (standing in for toetoe, which is not modelled yet), hebe, coprosma, carex, ponga, tī kōuka, with pōhutukawa and kānuka standing back. Placed by rule (never inside the footprint, on the model’s paving or paths, or in front of a door); not from the model or a planting plan. Modelled in code.`;
  plantRoot.userData = { kind: 'planting', name: 'Planting (proposed)', source: 'proposed', note: plantNote };
  let groundY: ((x: number, z: number) => number) | null = null, near: Block[] = [];   // the real ground, and the houses standing on it, once they are read
  const yOf = (x: number, z: number, y0: number) => (groundY ? groundY(x, z) : y0);
  const build = async () => {
    plantRoot.clear();
    const atY = new Map<string, number>();
    for (const s of plan.shrubs) atY.set(`${s.x.toFixed(2)},${s.z.toFixed(2)}`, s.y);
    for (const t of plan.trees) atY.set(`${t.x.toFixed(2)},${t.z.toFixed(2)}`, t.y);
    const ground = (x: number, z: number) => {
      if (groundY) return groundY(x, z);
      const k = Math.floor((x - grid.x0) / grid.cell) + Math.floor((z - grid.z0) / grid.cell) * grid.nx, y = grid.y[k];
      return Number.isFinite(y) && x > grid.x0 && x < grid.x0 + grid.nx * grid.cell && z > grid.z0 ? y : atY.get(`${x.toFixed(2)},${z.toFixed(2)}`) ?? (Number.isFinite(edgeY) ? edgeY : baseY);
    };
    const trees = plan.trees.filter((t) => !taken(t.x, t.z, near, 2.6)).map((t) => [t.x, t.z, t.h, t.r, t.kind === 'pohutukawa' ? '4a5f36' : '6c7a4c'] as [number, number, number, number, string]);
    if (!groundY) trees.push(...ring);
    const by = (sp: string) => plan.shrubs.filter((s) => s.sp === sp && !taken(s.x, s.z, near, 0.9));
    try {
      const bush = await nativeBush(trees, ground, [(bbox.min.x + bbox.max.x) / 2, (bbox.min.z + bbox.max.z) / 2], {
        ...(o.traced ? { keepOut: [{ x0: bbox.min.x, x1: bbox.max.x, z0: bbox.min.z, z1: bbox.max.z }] } : {}),
        clearing: {
          source: 'proposed',
          // the trees come from the bush's few modelled trees per species (instanced): a specimen grown on its own costs
          // several times the triangles, too many beside a big model
          planting: { ponga: by('ponga').map((s) => [s.x, s.z, s.s]), harakeke: by('harakeke').map((s) => [s.x, s.z, s.s]), tikouka: by('tikouka').map((s) => [s.x, s.z, s.s]) },
        },
      });
      bush.traverse((n) => { const u = n.userData; if (u?.kind === 'planting') { u.source = 'proposed'; u.note = plantNote; if (/kept/.test(String(u.name ?? ''))) u.name = String(u.name).replace(', kept', ''); } });
      bush.userData = { ...plantRoot.userData };
      plantRoot.add(bush);
    } catch (e) { console.warn('the proposed trees could not be grown', e); }
    const tufts: TuftPlacement[] = [...by('tussock'), ...by('carex'), ...by('hebe'), ...by('coprosma')].map((s) => ({ sp: s.sp as 'tussock' | 'carex' | 'hebe' | 'coprosma', x: s.x, y: yOf(s.x, s.z, s.y) - 0.03, z: s.z, s: s.s }));
    if (tufts.length) { const tg = tuftPlanting(tufts, plantNote); tg.name = 'dress_grasses'; tg.userData = { ...plantRoot.userData }; plantRoot.add(tg); }
  };
  mark('planting planned');
  await build();
  mark('planting built');

  // --- frames: drawn round the glass of a window, or a door's leaf, where the model carries no frame part of its own ------
  // Attached to the model (so they move with it), measured from the glass or leaf they surround; marked as drawn, not modelled.
  const frameRoot = new THREE.Group(); frameRoot.name = 'dress_frames';
  frameRoot.userData = { kind: 'context', name: 'Frames (drawn)', source: 'proposed', note: 'Dark aluminium frames drawn round glass and door leaves that the model carries without a frame: 60 mm face, set to the glass. Inferred from the opening, not from the model or a schedule.' };
  {
    const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert(), v = new THREE.Vector3();
    const barGeo = new THREE.BoxGeometry(1, 1, 1);
    for (const [el, ps] of elements) {
      const cls = ps[0]?.info.cls ?? '';
      if (!needsFrame(cls, ps.map((p) => p.c.finish), ps.map((p) => sheets.get(p)))) continue;
      const pts: number[][] = [];
      for (const p of ps) {
        if (p.c.finish !== 'glass' && p.c.finish !== 'door') continue;
        const pos = p.mesh.geometry.getAttribute('position'); if (!pos) continue;
        const step = Math.max(1, Math.floor(pos.count / 400));
        for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i).applyMatrix4(p.mesh.matrixWorld); pts.push([v.x, v.y, v.z]); }
      }
      if (pts.length < 4) continue;
      // the opening's own axes on the ground: the long way across it (PCA of x, z), the thin way through it
      let cx = 0, cz = 0, y0 = Infinity, y1 = -Infinity;
      for (const q of pts) { cx += q[0]; cz += q[2]; y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
      cx /= pts.length; cz /= pts.length;
      let sxx = 0, szz = 0, sxz = 0;
      for (const q of pts) { const dx = q[0] - cx, dz = q[2] - cz; sxx += dx * dx; szz += dz * dz; sxz += dx * dz; }
      const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz), ux = Math.cos(ang), uz = Math.sin(ang);
      let a0 = Infinity, a1 = -Infinity, t0 = Infinity, t1 = -Infinity;
      for (const q of pts) { const dx = q[0] - cx, dz = q[2] - cz, a = dx * ux + dz * uz, t = -dx * uz + dz * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
      const W = a1 - a0, H = y1 - y0;
      if (W < 0.25 || H < 0.25 || W > 8 || H > 6) continue;   // not an opening a frame belongs to
      const face = 0.06, depth = Math.max(0.09, t1 - t0 + 0.05), door = cls === 'IfcDoor';
      const mid = (a0 + a1) / 2, tm = (t0 + t1) / 2;
      const centre = new THREE.Vector3(cx + ux * mid - uz * tm, 0, cz + uz * mid + ux * tm);
      const g = new THREE.Group();
      const bar = (w: number, h: number, along: number, up: number) => { const m = new THREE.Mesh(barGeo, finishMat('mullion', q, null)); m.scale.set(w, h, depth); m.position.set(along, up, 0); m.castShadow = true; m.receiveShadow = true; g.add(m); };
      bar(W + face * 2, face, 0, y1 + face / 2);                       // head
      if (!door) bar(W + face * 2, face * 1.4, 0, y0 - face * 0.7);    // sill
      bar(face, H + (door ? face : face * 2.4), -W / 2 - face / 2, (y0 + y1) / 2 + (door ? face / 2 : -face * 0.2));   // jambs
      bar(face, H + (door ? face : face * 2.4), W / 2 + face / 2, (y0 + y1) / 2 + (door ? face / 2 : -face * 0.2));
      // world placement, then into the model's own frame so it moves with the model
      const world = new THREE.Matrix4().compose(centre, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -ang), new THREE.Vector3(1, 1, 1));
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, world));
      g.userData = { kind: 'context', name: `Frame (drawn) for ${String(el.userData?.name ?? cls)}`, source: 'proposed', note: frameRoot.userData.note };
      frameRoot.add(g);
    }
    obj.add(frameRoot);
  }
  mark('frames drawn');

  // --- the contact shade: soft darkening where the building meets the ground --------------------------------------------
  const shade = (() => {
    const W = grid.nx, H = grid.nz, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d')!, img = g.createImageData(W, H), a = new Float32Array(W * H);
    for (let k = 0; k < a.length; k++) a[k] = grid.occ[k];
    // two passes of a box blur, about 1.5 m: a soft skirt
    const blur = (r: number) => { const b = new Float32Array(a.length); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0, n = 0; for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= W || jj >= H) continue; s += a[jj * W + ii]; n++; } b[j * W + i] = s / n; } a.set(b); };
    blur(2); blur(2);
    for (let k = 0; k < a.length; k++) { img.data[k * 4 + 3] = Math.round(Math.min(1, a[k] * 1.6) * 255 * (grid.occ[k] ? 1 : 0.55)); }
    g.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.NoColorSpace;
    const m = new THREE.MeshBasicMaterial({ color: 0x1a1612, alphaMap: tex, transparent: true, depthWrite: false, opacity: 0.68, name: 'dress_contact_shade' });
    // canvas row 0 is the grid's lowest z: with the texture's usual flip it lands at the plane's −z edge, where it belongs
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(W * grid.cell, H * grid.cell).rotateX(-Math.PI / 2), m);
    plane.position.set(grid.x0 + (W * grid.cell) / 2, baseY + 0.006, grid.z0 + (H * grid.cell) / 2);
    plane.renderOrder = 1; plane.receiveShadow = false; plane.castShadow = false; plane.name = 'dress_contact_shade';
    plane.userData = { kind: 'context', name: 'Contact shade', source: 'proposed', note: 'A soft shade on the ground round the building, drawn from its footprint, so it sits on the ground as it would in a photograph. Not a shadow calculation.' };
    return plane;
  })();

  // --- the rooms lit behind the glass, as the architect's renders show them: a few warm lights inside the building ---------
  // Proposed (the model has no lighting design in it), off on phones to keep them smooth.
  const roomLights = new THREE.Group(); roomLights.name = 'dress_room_lights';
  roomLights.userData = { kind: 'context', name: 'Rooms lit (proposed)', source: 'proposed', note: 'Warm light inside the building so the rooms read through the glass, as in the architect’s renders. Not a lighting design.' };
  if (!o.traced && parts.some((p) => p.c.finish === 'glass') && !(app as unknown as { phone?: boolean }).phone) {
    const B = bbox, W = B.max.x - B.min.x, D = B.max.z - B.min.z, H = Math.max(2.4, B.max.y - B.min.y);
    const nx = Math.max(1, Math.min(3, Math.round(W / 18))), nz = Math.max(1, Math.min(2, Math.round(D / 18)));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const l = new THREE.PointLight(0xffc07a, 80, Math.max(14, Math.min(W, D) * 0.8), 2);
      l.position.set(B.min.x + ((i + 0.5) / nx) * W, B.min.y + Math.min(3, H * 0.45), B.min.z + ((j + 0.5) / nz) * D); l.castShadow = false;
      roomLights.add(l);
    }
  }
  const presentationDetail = buildPresentationDetail(
    obj,
    // a window has the model's own frame, or one drawn above: with its light followed for real it needs no second surround laid over that
    [...elements.entries()].filter(([, ps]) => !o.traced || !/^Ifc(Window|Door|CurtainWall|Plate)$/.test(ps[0]?.info.cls ?? '')).map(([el, ps]) => ({
      el,
      cls: ps[0]?.info.cls ?? '',
      meshes: ps.map((p) => ({ mesh: p.mesh, finish: p.c.finish })),
    })),
    { phone: !!(app as unknown as { phone?: boolean }).phone, lowTier: !!(app as unknown as { lowTier?: boolean }).lowTier },
  );
  if (presentationDetail.group.children.length) obj.add(presentationDetail.group);

  const layers: Layer[] = [
    { id: 'dress-planting', label: 'Planting (proposed)', note: `native planting ${plan.said}; proposed by rule, not from the model`, visible: true, object: plantRoot },
    { id: 'dress-rooms', label: 'Rooms lit (proposed)', note: 'warm light inside so the rooms read through the glass, as in the architect’s renders; not a lighting design', visible: true, object: roomLights },
    ...(frameRoot.children.length ? [{ id: 'dress-frames', label: 'Frames (drawn)', note: 'round glass and door leaves the model gives no frame; inferred from the opening', visible: true, object: frameRoot }] : []),
    ...(presentationDetail.group.children.length ? [{ id: 'dress-presentation-detail', label: 'Edge depth, reveals & cladding (presentation)', note: 'reversible 115 mm reveals and cladding depth ribs kept out of geometry, measurement and clash checks', visible: true, object: presentationDetail.group }] : []),
    ...(o.traced ? [] : [{ id: 'dress-shade', label: 'Contact shade', note: 'soft shade where the building meets the ground, from its footprint', visible: true, object: shade, traced: false }]),
  ];

  // --- the light colour grade (warmer whites, a touch more colour), on the page's own post-processing ------------------
  let gradeFrom: unknown = null;
  const grade = (on: boolean) => {
    const rp = app.pipeline as unknown as { outputNode: unknown; needsUpdate: boolean } | null;
    if (!rp || o.traced) return;   // the page grades traced light itself
    try {
      if (on && !gradeFrom) {
        gradeFrom = rp.outputNode;
        const col = rp.outputNode as ReturnType<typeof vec4>;
        rp.outputNode = vec4(mix(vec3(luminance(col.rgb)), col.rgb, 1.07).mul(vec3(1.03, 1.0, 0.965)), col.a);
        rp.needsUpdate = true;
      } else if (!on && gradeFrom) { rp.outputNode = gradeFrom; gradeFrom = null; rp.needsUpdate = true; }
    } catch (e) { console.warn('colour grade unavailable', e); }
  };

  // --- modes -----------------------------------------------------------------------------------------------------------
  const D: Dressed = {
    layers, mode: 'finished', card: document.createElement('section'), ownGround, lights: roomLights,
    edgeY, level: (x, z) => { const k = cellAt(grid, x, z), y = k >= 0 ? grid.y[k] : NaN; return Number.isFinite(y) ? y : Number.isFinite(edgeY) ? edgeY : 0; },
    blocked: (x, z) => { const k = cellAt(grid, x, z); return (k >= 0 && !!(grid.occ[k] || grid.hard[k] || grid.clear[k])) || (near.length > 0 && taken(x, z, near, 0.3)); },
    glassCount: parts.filter(glassEligible).length,
    setGlass(mode) { glassMode = mode; D.set(D.mode === 'asis' && mode !== 'authored' ? 'model' : D.mode); },
    get overrides() { return overrides; },
    choose(g, sid) {
      const next = { ...overrides }; if (sid && isSurfaceId(sid)) next[g] = sid; else delete next[g];
      overrides = readOverrides({ x: { at: 0, o: next } }, 'x');
      if (o.modelKey) { try { localStorage.setItem(STORE_KEY, JSON.stringify(writeOverrides(readStore(), o.modelKey, overrides))); } catch { /* this browser will not keep it */ } }
      // back to the project's records only where the hand-over has a kind for finishes (none today: local only)
      const bk = backKindFor(BACK_KINDS);
      if (bk && o.handoffId) void putBackRecord(o.handoffId, bk as BackKind, { name: 'finishes.json', data: new Blob([JSON.stringify({ overrides, proposed: true })], { type: 'application/json' }), meta: { overrides } }).catch((e) => console.warn('finishes could not be passed back', e));
      D.set('finished');
      const sel = card.querySelector<HTMLSelectElement>(`select[data-fin="${g}"]`); if (sel) sel.value = overrides[g] ?? '';
      const kept = card.querySelector('#finKept'); if (kept) kept.textContent = Object.keys(overrides).length ? `${Object.keys(overrides).length} choice${Object.keys(overrides).length > 1 ? 's' : ''} kept in this browser for this model${bk && o.handoffId ? ' and passed back to the project' : ' (local only; the project’s records have no place for them yet)'}.` : 'No choices made: every surface is as interpreted.';
    },
    chooseElement(el, sid) {
      const k = elKey(el); if (!k) return;
      if (sid && isSurfaceId(sid)) partChoice.set(k, sid); else partChoice.delete(k);
      if (o.modelKey) {
        try {
          const all = readParts(); if (partChoice.size) all[o.modelKey] = { at: Date.now(), o: Object.fromEntries(partChoice) }; else delete all[o.modelKey];
          const keep = Object.keys(all).sort((a, b) => all[b].at - all[a].at).slice(0, 24); localStorage.setItem(PARTS_KEY, JSON.stringify(Object.fromEntries(keep.map((x) => [x, all[x]]))));
        } catch { /* this browser will not keep it */ }
      }
      for (const p of elements.get(el) ?? []) uvFor(p, 'finished');
      D.set('finished');
    },
    navSoup() {
      const pos: number[] = [], kind: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      const NO_CLS = /^Ifc(Door|Roof|Furni|Space|Opening|Plant|Vegetation|Sanitary|Flow|Lamp|Light|Covering$)/;   // a door leaf would block its own opening
      for (const p of parts) {
        const f = p.c.finish, cls = normClass(p.info.cls ?? '');
        if (f === 'door' || f === 'roof' || f === 'fabric' || f === 'lawn' || f === 'bed' || NO_CLS.test(cls) || (p.mesh as THREE.InstancedMesh).isInstancedMesh) continue;
        const g = p.mesh.geometry, pa = g.getAttribute('position'); if (!pa) continue;
        p.mesh.updateWorldMatrix(true, false);
        const m = p.mesh.matrixWorld, idx = g.index, count = idx ? idx.count : pa.count;
        const ranges: [number, number][] = p.slot < 0 || !g.groups.length ? [[0, count]] : g.groups.filter((gr) => gr.materialIndex === p.slot).map((gr) => [gr.start, Math.min(count, gr.start + gr.count)] as [number, number]);
        const k = f === 'glass' || f === 'mullion' || f === 'frameMetal' || f === 'frameTimber' || f === 'darkMetal' || f === 'metal' ? 0 : 2;
        for (const [s0, s1] of ranges) for (let i = s0; i + 2 < s1; i += 3) {
          a.fromBufferAttribute(pa, idx ? idx.getX(i) : i).applyMatrix4(m); b.fromBufferAttribute(pa, idx ? idx.getX(i + 1) : i + 1).applyMatrix4(m); c.fromBufferAttribute(pa, idx ? idx.getX(i + 2) : i + 2).applyMatrix4(m);
          pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); kind.push(k);
        }
      }
      return { pos, kind };
    },
    set(mode) {
      D.mode = mode;
      for (const p of parts) {
        uvFor(p, mode);
        const m = matFor(p, mode);
        if (p.slot < 0) p.mesh.material = m; else (p.mesh.material as THREE.Material[])[p.slot] = m;
        p.mesh.castShadow = mode !== 'asis' && glassMode !== 'authored' && glassEligible(p) ? false : origShadow.get(p.mesh)!;
      }
      for (const [el, ps] of elements) {
        const was = origNote.get(el)!;
        if (mode === 'asis') { tell(el, ps, was.note, was.material); continue; }
        const lines = [...new Set(ps.map((p) => say(p, mode)))];
        const matNames = [...new Set(ps.map((p) => p.info.material).filter(Boolean))];
        tell(el, ps, `${was.note ? `${was.note} ` : ''}Finish, interpreted from the model’s class and material name (proposed, not a specification): ${lines.join('; ')}.`, matNames.length ? `${matNames.join(', ')} (as the model names it)` : 'none named in the model');
      }
      for (const l of layers) if (l.object) l.object.visible = mode !== 'asis' && l.visible;
      if (mode === 'asis') { lawnM.color.copy(lawnWas); (lawnM as unknown as { colorNode: unknown }).colorNode = lawnNodeWas; }
      else { lawnM.color.copy(lawnWas).multiply(LAWN_TONE); (lawnM as unknown as { colorNode: unknown }).colorNode = lawnNode; }
      lawnM.needsUpdate = true;
      grade(mode !== 'asis');
      if (o.traced) for (const p of parts) if (p.c.finish === 'glass') p.mesh.userData.glass = true;
      o.changed?.();
      for (const b of D.card.querySelectorAll<HTMLButtonElement>('[data-dress]')) { const on = b.dataset.dress === mode; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('solid', on); }
    },
    async replant(yAt, houses = []) {
      groundY = yAt; near = houses;
      await build();
      o.changed?.();
      shade.visible = !yAt && D.mode !== 'asis';   // on real ground the platform is the site module's: the flat shade would float
    },
    summary() {
      const by: Record<string, number> = {}, rules: Record<string, number> = {};
      for (const p of parts) { by[p.keep ? 'kept' : p.c.finish] = (by[p.keep ? 'kept' : p.c.finish] ?? 0) + 1; rules[p.c.rule] = (rules[p.c.rule] ?? 0) + 1; }
      return { mode: D.mode, parts: parts.length, elements: elements.size, drawn, heavy, finishes: by, rules, shrubs: plan.shrubs.length, trees: plan.trees.length, where: plan.where, ms: Math.round(performance.now() - t0), textures: sets.size, materials: mats.size };
    },
    heroStill: (frames = 16) => heroStill(app, frames),
  };

  // --- the card ------------------------------------------------------------------------------------------------------
  const card = D.card;
  card.className = 'card'; card.id = 'dressCard';
  const counts = new Map<string, { n: number; why: string }>();
  for (const p of parts) { const k = p.keep ? 'kept as the file has it' : FINISHES[p.c.finish].label; const e = counts.get(k) ?? { n: 0, why: p.c.why.replace(/ \(“.*$/, '') }; e.n++; counts.set(k, e); }
  const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);
  const counts2: Partial<Record<GroupId, number>> = {};
  let keptN = 0;
  for (const p of parts) { if (p.keep) { keptN++; continue; } const g = groupOf(p.c.finish); counts2[g] = (counts2[g] ?? 0) + 1; }
  const rows = panelRows(counts2, overrides);
  const rowHtml = rows.map((r) => r.options.length
    ? `<label class="slider"><span>${esc(r.label)} <span class="mono">${r.n}</span></span><select data-fin="${r.id}" aria-label="Surface for ${esc(groupLabel(r.id))}"><option value="">As interpreted</option>${r.options.map((x) => `<option value="${x.id}"${r.chosen === x.id ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}</select></label>`
    : `<p class="small">${esc(r.label)} <span class="mono">${r.n}</span> (not changed here)</p>`).join('');
  const hasGlass = parts.some((p) => p.c.finish === 'glass' && !p.keep), hasRoof = parts.some((p) => p.c.finish === 'roof' && !p.keep);
  const NOTE_ILL = 'illustrative, from the presentation set’s intent — not specified';
  card.innerHTML = `<h3>Finishes</h3>
    <div class="row wrap" role="group" aria-label="How the model is drawn">
      <button type="button" class="pill" data-dress="asis" aria-pressed="false">As it is</button>
      <button type="button" class="pill" data-dress="model" aria-pressed="false">Model’s colours</button>
      <button type="button" class="pill" data-dress="finished" aria-pressed="false">Finished look</button>
    </div>
    <p class="small">${esc(FINISHES_LABEL)} Click a part to see its finish and why. Planting is proposed ${esc(plan.said)}.</p>
    <div id="finRows" class="finGroup">${rowHtml}${keptN ? `<p class="small">${keptN} part${keptN > 1 ? 's keep' : ' keeps'} the texture the file carries.</p>` : ''}</div>
    <p class="small mono" id="finKept">${Object.keys(overrides).length ? `${Object.keys(overrides).length} remembered choice${Object.keys(overrides).length > 1 ? 's' : ''} for this model (this browser).` : 'No choices made: every surface is as interpreted.'}</p>
    <label class="slider"><span><input type="checkbox" id="finFrit"${hasGlass ? '' : ' disabled'}> Glazing frit, dot pattern</span></label><p class="small">${NOTE_ILL}.</p>
    <label class="slider"><span><input type="checkbox" id="finRaft"${hasRoof ? '' : ' disabled'}> Timber rafters and linear LEDs under the roof</span></label><p class="small">${NOTE_ILL}.</p>
    <fieldset class="finGroup" id="patBox"><legend>Cultural patterning (illustrative)</legend>
      <label class="slider">Motif <select id="patMotif" aria-label="Pattern motif">${MOTIFS.map((m) => `<option value="${m.id}">${esc(m.label)}</option>`).join('')}</select></label>
      <label class="slider"><span><input type="checkbox" id="patGlass"${hasGlass ? '' : ' disabled'}> On glazing, as a frit</span></label>
      <label class="slider"><span><input type="checkbox" id="patWall"> Interior walls, a tonal band</span></label>
      <label class="slider"><span><input type="checkbox" id="patCeil"> Ceilings</span></label>
      <label class="slider"><span><input type="checkbox" id="patCarpet"> Carpet (off unless the brief asks for it)</span></label>
      <p class="small">${esc(PATTERN_LABEL)}. Three plain geometric rhythms drawn in code; not artwork, and not for floors people walk on beyond carpet.</p>
    </fieldset>
    <details class="small"><summary>What each finish was read from</summary><table class="small"><tbody>${[...counts].sort((a, b) => b[1].n - a[1].n).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="mono">${v.n}</td><td>${esc(v.why)}</td></tr>`).join('')}</tbody></table>
    <p class="small">Nothing is moved or added to the building. The table of rules is in the page’s code (dressRules.ts); the surfaces and their values are in dressSurfaces.ts.</p><p class="small">${esc(SCAN_CREDIT)} Sky photograph: Poly Haven (CC0).</p></details>
    <div class="row wrap"><button type="button" class="pill" id="dressStill">Finished still</button></div>
    <p class="small mono" id="dressMsg">${frameNote}</p>`;
  for (const sel of card.querySelectorAll<HTMLSelectElement>('select[data-fin]')) sel.addEventListener('change', () => D.choose(sel.dataset.fin as GroupId, sel.value ? (sel.value as Surface['id']) : null));
  (card.querySelector('#finFrit') as HTMLInputElement).addEventListener('change', (e) => { fritOn.value = (e.target as HTMLInputElement).checked ? 1 : 0; });
  const tog = (id: string, u: { value: number }) => (card.querySelector(id) as HTMLInputElement).addEventListener('change', (e) => { u.value = (e.target as HTMLInputElement).checked ? 1 : 0; });
  tog('#patGlass', glassPat); tog('#patWall', wallPat); tog('#patCeil', ceilPat); tog('#patCarpet', carpetPat);
  (card.querySelector('#patMotif') as HTMLSelectElement).addEventListener('change', (e) => { const v = (e.target as HTMLSelectElement).value; if (isMotif(v)) setMotif(v as MotifId); });
  (card.querySelector('#finRaft') as HTMLInputElement).addEventListener('change', (e) => { rafterOn.value = (e.target as HTMLInputElement).checked ? 1 : 0; });
  for (const b of card.querySelectorAll<HTMLButtonElement>('[data-dress]')) b.addEventListener('click', () => D.set(b.dataset.dress as DressMode));
  card.querySelector('#dressStill')!.addEventListener('click', async () => { const msg = card.querySelector('#dressMsg')!; msg.textContent = 'Averaging 16 jittered frames…'; const blob = await D.heroStill(16); msg.textContent = blob ? 'Finished still: 16 jittered frames averaged, light grade.' : 'The still could not be made here.'; });
  // the card goes at the top of the side panel once the page has built it
  const mount = () => {
    const ex = document.getElementById('extra');
    if (!ex) return false;
    ex.prepend(card);
    return true;
  };
  const tick = () => { if (mount()) app.onFrame.splice(app.onFrame.indexOf(tick), 1); };
  app.onFrame.push(tick);

  const want = new URLSearchParams(location.search).get('dress');
  D.set(want === 'asis' || want === 'model' ? want : 'finished');
  const photos = photoSurfaces(q); if (o.traced) await Promise.race([photos, new Promise((r) => setTimeout(r, 5000))]);   // the light takes its colours from them
  void photos.then(() => app.wake?.());
  // the first frame after the page's post-processing exists: the grade goes on then
  const late = () => { if (app.pipeline) { grade(D.mode !== 'asis'); app.onFrame.splice(app.onFrame.indexOf(late), 1); } };
  app.onFrame.push(late);
  // the glass carries the sky as its own reflection map (stronger than the scene's light), kept up as the sun moves
  app.onFrame.push(() => {
    const env = app.scene.environment;
    if (!env) return;
    for (const m of mats.values()) if (m.name === 'dress_glass_tinted' && (m as THREE.MeshPhysicalMaterial).envMap !== env) { (m as THREE.MeshPhysicalMaterial).envMap = env; m.needsUpdate = true; }
  });
  // the inspector: click an element, see its name, class and finish, and swap the finish from there (proposed, not specified)
  app.inspectFinish = (obj) => {
    let el: THREE.Object3D | null = obj; while (el && !elements.has(el)) el = el.parent;
    if (!el || D.mode !== 'finished') return null;
    const ps = elements.get(el)!, can = (x: Part) => !x.keep && !(x.c.finish === 'glass' && !glassEligible(x)) && groupOf(x.c.finish) !== 'furnishings', p = ps.find((x) => x.mesh === obj && can(x)) ?? ps.find(can); if (!p) return null;
    const g = groupOf(p.c.finish), opts = optionsFor(g), cur = partChoice.get(elKey(el)) ?? '';
    const box = document.createElement('div'); box.className = 'finPick';
    box.innerHTML = `<p class="small mono">Finish: ${esc(say(p, 'finished'))}</p><label class="slider">Swap this element’s finish<select aria-label="Finish for this element"><option value="">As its ${esc(groupLabel(g))} group</option>${opts.map((s) => `<option value="${s.id}"${s.id === cur ? ' selected' : ''}>${esc(s.label)}</option>`).join('')}</select></label><p class="small">Proposed, not specified; kept in this browser for this model.</p>`;
    box.querySelector('select')!.addEventListener('change', (e) => { const v = (e.target as HTMLSelectElement).value; D.chooseElement(el!, v ? (v as SurfaceId) : null); const note = box.querySelector('p.mono'); if (note) note.textContent = `Finish: ${say(p, 'finished')}`; });
    return box;
  };
  (window as unknown as { __dress?: Dressed }).__dress = D;   // for checks from the console (this tab only)
  app.log(`Finishes interpreted for ${elements.size} elements; planting proposed.`);
  return D;
}
const frameNote = 'A still made from 16 frames, each shifted by part of a pixel, averaged and lightly graded.';

// --- a finished still: jittered frames averaged, then a light grade ---------------------------------------------------
const halton = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
async function heroStill(app: App, frames: number): Promise<Blob | null> {
  const cv = app.canvas, w = cv.width, h = cv.height, cam = app.camera;
  const was = app.paused; app.paused = true;
  await new Promise((r) => requestAnimationFrame(() => r(null)));
  const acc = new Float32Array(w * h * 3), k = document.createElement('canvas'); k.width = w; k.height = h;
  const g = k.getContext('2d', { willReadFrequently: true })!;
  const lut = new Float32Array(256); for (let i = 0; i < 256; i++) { const v = i / 255; lut[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }
  try {
    for (let f = 0; f < frames; f++) {
      cam.setViewOffset(w, h, halton(f + 1, 2) - 0.5, halton(f + 1, 3) - 0.5, w, h);
      if (app.pipeline) app.pipeline.render(); else app.renderer.render(app.scene, cam);
      g.drawImage(cv, 0, 0);
      const d = g.getImageData(0, 0, w, h).data;
      for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { acc[j] += lut[d[i]]; acc[j + 1] += lut[d[i + 1]]; acc[j + 2] += lut[d[i + 2]]; }
      await new Promise((r) => setTimeout(r, 0));
    }
  } finally { cam.clearViewOffset(); app.paused = was; }
  const out = g.createImageData(w, h), o = out.data, enc = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  for (let i = 0, j = 0; i < o.length; i += 4, j += 3) {
    let r = acc[j] / frames, gg = acc[j + 1] / frames, b = acc[j + 2] / frames;
    // the light grade: warm whites a little, a touch more colour, a soft S on the tones
    const l = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
    r = (l + (r - l) * 1.05) * 1.015; gg = l + (gg - l) * 1.05; b = (l + (b - l) * 1.05) * 0.975;
    const s = (x: number) => { const e = enc(Math.max(0, Math.min(1, x))); return e + 0.08 * e * (1 - e) * (2 * e - 1); };
    o[i] = s(r) * 255; o[i + 1] = s(gg) * 255; o[i + 2] = s(b) * 255; o[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  const blob = await new Promise<Blob | null>((r) => k.toBlob(r, 'image/png'));
  if (blob) { app.lastStill = blob; await app.save?.(`model-finished-still.png`, blob).catch(() => void 0); }
  return blob;
}
