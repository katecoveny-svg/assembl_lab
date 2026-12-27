// The editorial look for a dropped plan: a soft painted sky that lights the scene, warm haze,
// clear glass with the rooms lit behind it, a timber soffit with downlights, Scandinavian
// furniture built in code, and native planting set around whatever footprint the plan has.
// The furniture, material and planting builders come from the assembl WebGPU studio prototype.
import * as THREE from 'three/webgpu';
import {
  createBoucleFabricTextures,
  createHonedConcreteTextures,
  createNzHillsideTextures,
  createScandiOakTextures,
  createVeincutTravertineTextures,
  createZelligeTileTextures,
} from './pbrTextures';
import { addContactShadow, boxCushionGeo, buildBarStool, craftMats, createRoundedBoxGeo, jug, lemonBowl, type InteriorMaterials } from './scandiInteriors';
import { buildNzNativeLandscape, type SwayNode } from './nzNativeFlora';

export type Mood = 'day' | 'golden' | 'dusk';

/** light, haze and exposure for each mood */
export const LOOK: Record<Mood, { sun: number; sunI: number; hemi: number; fill: number; fog: number; fogDensity: number; env: number; exposure: number; rooms: number }> = {
  day: { sun: 0xfff3dc, sunI: 4.4, hemi: 0.7, fill: 0.45, fog: 0xd6e6f2, fogDensity: 0.008, env: 0.62, exposure: 0.9, rooms: 0.16 },
  golden: { sun: 0xffd2a0, sunI: 3.6, hemi: 0.55, fill: 0.45, fog: 0xe2d3c6, fogDensity: 0.011, env: 0.6, exposure: 0.96, rooms: 0.26 },
  dusk: { sun: 0xff9b66, sunI: 0.9, hemi: 0.36, fill: 0.18, fog: 0x3a3144, fogDensity: 0.009, env: 0.5, exposure: 1.1, rooms: 0.8 },
};

/** an equirectangular sky gradient with the sun's glow at its centre column (u = 0.5) */
export function editorialSky(mood: Mood, clouds = false): THREE.CanvasTexture {
  const W = clouds ? 2048 : 1024, H = W / 2;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, H);
  const stops: [number, string][] =
    mood === 'dusk'
      ? [[0, '#1f1d30'], [0.28, '#473d5a'], [0.45, '#b98679'], [0.5, '#f1bd90'], [0.53, '#6d6470'], [0.62, '#3d3a40'], [1, '#1c1d20']]
      : mood === 'golden'
        ? [[0, '#55729a'], [0.3, '#a9b9cb'], [0.44, '#ecd5c2'], [0.5, '#fbe7d2'], [0.525, '#b8aa9a'], [0.62, '#77745f'], [1, '#3a4032']]
        : [[0, '#2f74c4'], [0.3, '#7db4e6'], [0.47, '#d9ebf7'], [0.5, '#eef6fb'], [0.53, '#aab4a0'], [0.62, '#727a5c'], [1, '#3c4a33']];
  for (const [t, col] of stops) grad.addColorStop(t, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // the sun's glow, low for golden hour and dusk
  const S = W / 1024, sy = (mood === 'day' ? 120 : mood === 'golden' ? 205 : 246) * S;
  for (const dx of [-W, 0, W]) {
    const sg = g.createRadialGradient(W / 2 + dx, sy, 4 * S, W / 2 + dx, sy, (mood === 'day' ? 150 : 210) * S);
    sg.addColorStop(0, 'rgba(255,246,226,0.95)');
    sg.addColorStop(0.22, mood === 'dusk' ? 'rgba(255,180,128,0.5)' : 'rgba(255,236,202,0.42)');
    sg.addColorStop(1, 'rgba(255,205,160,0)');
    g.fillStyle = sg;
    g.fillRect(0, 0, W, H / 2 + 14 * S);
  }
  // long, thin cloud bands near the horizon
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
    const x = rnd() * W, y = H * (0.3 + rnd() * 0.17), w = (90 + rnd() * 240) * S, h = (5 + rnd() * 10) * S;
    const cg = g.createRadialGradient(x, y, 0, x, y, w);
    cg.addColorStop(0, mood === 'dusk' ? 'rgba(240,170,150,0.16)' : 'rgba(255,250,244,0.2)');
    cg.addColorStop(1, 'rgba(255,250,244,0)');
    g.save();
    g.translate(0, y); g.scale(1, h / w); g.translate(0, -y);
    g.fillStyle = cg;
    for (const dx of [-W, 0, W]) { g.beginPath(); g.arc(x + dx, y, w, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
  // a sky with real cloud (an opened model, agent/model-dress-1123): soft cumulus with lit tops and shaded undersides, warm on
  // the sun's side at golden hour. Drawn in code, seeded, so every visit has the same sky
  if (clouds && mood !== 'dusk') {
    let q = 19;
    const r2 = () => ((q = (q * 48271) % 2147483647) / 2147483647);
    const lit = mood === 'golden' ? [255, 232, 206] : [255, 255, 255], shade = mood === 'golden' ? [184, 172, 178] : [196, 206, 222], K = W / 1024;
    for (let i = 0; i < 22; i++) {
      const cx = r2() * W, cy = H * (0.27 + r2() * 0.18), size = (18 + r2() * 30) * (1.5 - (cy / H) * 1.6) * K;
      const warm = mood === 'golden' ? Math.max(0, 1 - Math.min(Math.abs(cx - W / 2), W - Math.abs(cx - W / 2)) / (W * 0.35)) : 0;
      for (let k = 0; k < 9; k++) {
        const px = cx + (r2() - 0.5) * size * 3.2, py = cy + (r2() - 0.6) * size * 0.9, pr = size * (0.5 + r2() * 0.7);
        for (const dx of [-W, 0, W]) {
          // the shaded underside first, then the lit top over it
          const sh = g.createRadialGradient(px + dx, py + pr * 0.25, 0, px + dx, py + pr * 0.25, pr);
          sh.addColorStop(0, `rgba(${shade.join(',')},0.6)`); sh.addColorStop(0.7, `rgba(${shade.join(',')},0.35)`); sh.addColorStop(1, `rgba(${shade.join(',')},0)`);
          g.fillStyle = sh; g.beginPath(); g.arc(px + dx, py + pr * 0.25, pr, 0, Math.PI * 2); g.fill();
          const lc = lit.map((v, j) => Math.round(v * (1 - warm * 0.1) + (j === 0 ? 255 : j === 1 ? 200 : 150) * warm * 0.1));
          const lt = g.createRadialGradient(px + dx, py - pr * 0.2, 0, px + dx, py - pr * 0.2, pr * 0.85);
          lt.addColorStop(0, `rgba(${lc.join(',')},0.95)`); lt.addColorStop(0.7, `rgba(${lc.join(',')},0.7)`); lt.addColorStop(1, `rgba(${lc.join(',')},0)`);
          g.fillStyle = lt; g.beginPath(); g.arc(px + dx, py - pr * 0.2, pr * 0.85, 0, Math.PI * 2); g.fill();
        }
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

// --- interior materials --------------------------------------------------------------------------
let mats: InteriorMaterials | null = null;
export function scandiMats(): InteriorMaterials {
  if (mats) return mats;
  const oakTex = createScandiOakTextures();
  const oakMat = new THREE.MeshStandardMaterial({ name: 'european_oak_oiled', map: oakTex.map, roughnessMap: oakTex.roughnessMap, bumpMap: oakTex.bumpMap, bumpScale: 0.025, roughness: 0.4, envMapIntensity: 0.9 });
  const concreteTex = createHonedConcreteTextures();
  const boucleTex = createBoucleFabricTextures('#ebe4d8');
  const boucleMat = new THREE.MeshPhysicalMaterial({ name: 'boucle_wool', map: boucleTex.map, roughnessMap: boucleTex.roughnessMap, bumpMap: boucleTex.bumpMap, bumpScale: 0.032, roughness: 0.94, sheen: 0.65, sheenColor: new THREE.Color(0xf7f1e6), sheenRoughness: 0.82 });
  const linenMat = new THREE.MeshPhysicalMaterial({ name: 'linen', color: 0xe6dfd3, roughness: 0.92, sheen: 0.45, sheenColor: new THREE.Color(0xf5efe5), sheenRoughness: 0.85 });
  const terracottaMat = new THREE.MeshPhysicalMaterial({ name: 'terracotta_wool', color: 0x9f6448, roughness: 0.86, sheen: 0.35, sheenColor: new THREE.Color(0xc98b6c), sheenRoughness: 0.88 });
  const travertineTex = createVeincutTravertineTextures();
  const travertineMat = new THREE.MeshStandardMaterial({ name: 'veincut_travertine', map: travertineTex.map, roughnessMap: travertineTex.roughnessMap, bumpMap: travertineTex.bumpMap, bumpScale: 0.028, roughness: 0.36, envMapIntensity: 1.1 });
  const zelligeTex = createZelligeTileTextures();
  const zelligeMat = new THREE.MeshPhysicalMaterial({ name: 'zellige_tile', map: zelligeTex.map, roughnessMap: zelligeTex.roughnessMap, bumpMap: zelligeTex.bumpMap, bumpScale: 0.025, roughness: 0.22, clearcoat: 0.85, clearcoatRoughness: 0.14, envMapIntensity: 1.45 });
  mats = {
    oakMat,
    linenMat,
    boucleMat,
    terracottaMat,
    stoneMat: new THREE.MeshStandardMaterial({ name: 'honed_stone', map: concreteTex.map, color: 0xdfd8cc, roughness: 0.34, envMapIntensity: 1.05 }),
    travertineMat,
    zelligeMat,
    joineryMat: new THREE.MeshStandardMaterial({ name: 'matt_black_steel', color: 0x151619, roughness: 0.24, metalness: 0.88, envMapIntensity: 1.45 }),
    tapwareMat: new THREE.MeshStandardMaterial({ name: 'brushed_bronze', color: 0xa47a52, roughness: 0.2, metalness: 0.94, envMapIntensity: 1.6 }),
    plasterMat: new THREE.MeshStandardMaterial({ name: 'plaster', color: 0xf4f0ea, roughness: 0.84 }),
  };
  return mats;
}

/** tag a code-built suite so it can be picked, moved and listed like any other furniture */
export function suite(o: THREE.Object3D, name: string, material: string) {
  o.userData = { kind: 'furniture', name, source: 'proposed', material, note: 'Modelled in code; a proposal, not from the plan.' };
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh && !(m.material as THREE.Material).transparent) m.receiveShadow = true;
  });
  return o;
}

// --- glass, soffit, ground -------------------------------------------------------------------------
/** clear glazing with sharp sky reflections, the rooms visible behind it; and a light timber soffit */
export function applyEditorial(model: THREE.Object3D) {
  const M = scandiMats();
  const seen = new Set<THREE.Material>();
  let soffits = 0;
  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (o.name === 'framing_core') { mesh.material = (core ??= new THREE.MeshStandardMaterial({ name: 'wall_core_shadow', color: 0x2a2b2d, roughness: 0.8 })); return; }
    if (o.name === 'soffit_and_underlay') {
      mesh.material = soffitMat(M);
      soffits++;
      return;
    }
    const m = mesh.material as THREE.MeshPhysicalMaterial;
    if (!m || Array.isArray(m)) return;
    // clear glazing with a soft sky reflection. Single-sided on purpose: drawn double-sided, the screen-space
    // occlusion pass leaves a pale fringe along every frame
    if (/glass/.test(m.name ?? '')) { mesh.material = (pane ??= new THREE.MeshPhysicalMaterial({ name: 'glass_clear', color: 0xc9dde0, transparent: true, opacity: 0.1, roughness: 0.03, metalness: 0, envMapIntensity: 1.2, depthWrite: false, side: THREE.FrontSide })); return; }
    if (seen.has(m)) return;
    seen.add(m);
    if (/decking/.test(m.name ?? '')) { m.color.set(0xa9805f); m.envMapIntensity = 0.4; m.needsUpdate = true; }
  });
  return soffits;
}
let soffit: THREE.MeshStandardMaterial | null = null;
let core: THREE.MeshStandardMaterial | null = null;
let pane: THREE.MeshPhysicalMaterial | null = null;
function soffitMat(M: InteriorMaterials) {
  if (soffit) return soffit;
  const t = createScandiOakTextures();
  for (const x of [t.map, t.roughnessMap, t.bumpMap]) x.repeat.set(0.5, 0.5);
  soffit = new THREE.MeshStandardMaterial({ name: 'timber_soffit_lining', map: t.map, roughnessMap: t.roughnessMap, bumpMap: t.bumpMap, bumpScale: 0.02, roughness: 0.55, color: 0xf2e6d6, envMapIntensity: 0.8 });
  void M;
  return soffit;
}

/** muted hillside ground: olive grass and leaf litter, quiet enough to sit behind the building */
export function hillsideMat(tileMetres: number) {
  const t = createNzHillsideTextures();
  // the caller's UVs count in `tileMetres`; one texture tile reads well at about 7.5 m
  const r = tileMetres / 17;
  for (const x of [t.map, t.roughnessMap, t.bumpMap]) x.repeat.set(r, r);
  const m = new THREE.MeshStandardMaterial({ name: 'hillside_grass', map: t.map, roughnessMap: t.roughnessMap, bumpMap: t.bumpMap, bumpScale: 0.35, roughness: 0.95, envMapIntensity: 0.5 });
  m.color.setRGB(1.42, 1.36, 1.06);
  return m;
}

// --- downlights under the eaves ----------------------------------------------------------------------
let poolTex: THREE.CanvasTexture | null = null;
function pool() {
  if (poolTex) return poolTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  r.addColorStop(0, 'rgba(255,236,200,1)');
  r.addColorStop(0.18, 'rgba(255,214,160,0.55)');
  r.addColorStop(0.5, 'rgba(255,200,140,0.16)');
  r.addColorStop(1, 'rgba(255,200,140,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  poolTex = new THREE.CanvasTexture(c);
  poolTex.colorSpace = THREE.SRGBColorSpace;
  return poolTex;
}
export interface EaveRun { a: THREE.Vector3; b: THREE.Vector3; out: THREE.Vector3 }
/**
 * Recessed downlights in the soffit along each glazed wall: a small lit lens, and the pool of light it
 * throws on the soffit and down the wall. `runs` are wall lines at floor level with their outward normal.
 */
export function eaveLights(model: THREE.Object3D, runs: EaveRun[]) {
  const g = new THREE.Group();
  g.name = 'eave_downlights';
  g.userData = { kind: 'lighting', name: 'Soffit downlights', source: 'proposed', note: 'Proposed: recessed LED downlights at about 1.5 m centres over the glazed walls.' };
  const soffits: THREE.Object3D[] = [];
  model.traverse((o) => { if (o.name === 'soffit_and_underlay') soffits.push(o); });
  if (!soffits.length) return g;
  const lens = new THREE.MeshStandardMaterial({ name: 'downlight_lens', color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 5 });
  const glow = new THREE.MeshBasicMaterial({ name: 'downlight_pool', map: pool(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9, side: THREE.DoubleSide, fog: false });
  const wash = glow.clone(); wash.opacity = 0.2;
  const ray = new THREE.Raycaster();
  const up = new THREE.Vector3(0, 1, 0);
  const lensGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.012, 20);
  const mats: THREE.MeshBasicMaterial[] = [glow, wash];
  for (const r of runs) {
    const len = r.a.distanceTo(r.b);
    const n = Math.max(1, Math.round(len / 1.5));
    for (let i = 0; i < n; i++) {
      const p = r.a.clone().lerp(r.b, (i + 0.5) / n).addScaledVector(r.out, 0.26);
      p.y += 1.2;
      ray.set(p, up);
      ray.far = 6;
      const hit = ray.intersectObjects(soffits, true)[0];
      if (!hit) continue;
      const y = hit.point.y;
      const d = new THREE.Mesh(lensGeo, lens);
      d.position.set(p.x, y - 0.008, p.z);
      g.add(d);
      const nrm = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : up.clone();
      if (nrm.y > 0) nrm.negate();
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), glow);
      pl.position.set(p.x, y - 0.012, p.z).addScaledVector(nrm, 0.004);
      pl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm);
      pl.renderOrder = 3;
      g.add(pl);
      // the wash down the wall below it
      const w = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.5), wash);
      w.position.set(p.x, y - 0.62, p.z).addScaledVector(r.out, -0.255 + 0.012);
      w.lookAt(w.position.clone().add(r.out));
      w.renderOrder = 3;
      g.add(w);
    }
  }
  g.userData.mats = mats;
  g.userData.lens = lens;
  return g;
}
/** brighter as the day fades; the deck uplights, when the group carries them, follow the same logic */
export function setEaveLights(g: THREE.Object3D, night: number, mood: Mood) {
  const k = mood === 'dusk' ? 1 : mood === 'golden' ? 0.75 : 0.28;
  const [glow, wash] = (g.userData.mats ?? []) as THREE.MeshBasicMaterial[];
  if (glow) glow.opacity = 0.95 * Math.max(k, night);
  if (wash) wash.opacity = 0.2 * Math.max(k, night);
  const lens = g.userData.lens as THREE.MeshStandardMaterial | undefined;
  if (lens) lens.emissiveIntensity = 2 + 5 * Math.max(k, night);
  const d = g.userData.deck as { pool: THREE.MeshBasicMaterial; up: THREE.MeshBasicMaterial; wash: THREE.MeshBasicMaterial; lens: THREE.MeshStandardMaterial } | undefined;
  if (d) {
    // by day a lit lens and the faintest glow; at golden hour and dusk the pools and the wash up the cladding come up
    const e = mood === 'day' ? Math.max(0.16, night) : Math.max(k, night);
    d.pool.opacity = 0.62 * e; d.up.opacity = 0.1 * e; d.wash.opacity = 0.36 * e; d.lens.emissiveIntensity = (mood === 'day' ? 0.5 : 1.2) + 6 * e;   // clear glass shows next to nothing of a light at its foot
  }
}

// --- uplights on the decks ---------------------------------------------------------------------------
let upTex: THREE.CanvasTexture | null = null;
/** light thrown up a surface from a small source at its foot: bright at the bottom centre, fading up and to the sides */
function upwash() {
  if (upTex) return upTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const g = c.getContext('2d')!;
  g.save();
  g.translate(64, 256); g.scale(0.25, 1);
  const r = g.createRadialGradient(0, 0, 2, 0, 0, 250);
  r.addColorStop(0, 'rgba(255,238,206,1)');
  r.addColorStop(0.1, 'rgba(255,220,170,0.7)');
  r.addColorStop(0.42, 'rgba(255,204,146,0.22)');
  r.addColorStop(1, 'rgba(255,200,140,0)');
  g.fillStyle = r;
  g.fillRect(-256, -256, 512, 256);
  g.restore();
  upTex = new THREE.CanvasTexture(c);
  upTex.colorSpace = THREE.SRGBColorSpace;
  return upTex;
}
export interface DeckRect { x0: number; x1: number; z0: number; z1: number; y: number }
export interface DeckWall { a: THREE.Vector3; b: THREE.Vector3; out: THREE.Vector3; openings: { a: number; b: number }[] }
/**
 * Proposed deck lighting, added to the soffit lights' group so one layer and one day-to-dusk rule carry both:
 * small uplights set flush in the boards along each open deck edge, under the line of the balustrade, and others close
 * to the cladding that wash light up the wall between the openings. A lit lens in a dark bezel, a pool on the boards
 * and a soft glow rising from it, done as the soffit lights are. `decks` are deck outlines at board level, `house`
 * the footprints, `walls` the outside wall lines with their openings measured from `a`.
 */
export function deckUplights(g: THREE.Object3D, decks: DeckRect[], house: { x0: number; x1: number; z0: number; z1: number }[], walls: DeckWall[]) {
  const d = new THREE.Group();
  d.name = 'deck_uplights';
  d.userData = { kind: 'lighting', name: 'Deck uplights', source: 'proposed', note: 'Proposed: small LED uplights set flush in the deck boards at about 1.4 m centres along the open edges, under the balustrade line, and close to the cladding to wash the wall between openings. Number and positions are indicative; not from the plan.' };
  const lens = new THREE.MeshStandardMaterial({ name: 'uplight_lens', color: 0xcfc6b6, roughness: 0.25, emissive: 0xffd9a0, emissiveIntensity: 3 });
  const bezel = new THREE.MeshStandardMaterial({ name: 'uplight_bezel', color: 0x1b1c1e, roughness: 0.35, metalness: 0.8 });
  const pool0 = new THREE.MeshBasicMaterial({ name: 'uplight_pool', map: pool(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5, side: THREE.DoubleSide, fog: false });
  const up = new THREE.MeshBasicMaterial({ name: 'uplight_glow', map: upwash(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.4, side: THREE.DoubleSide, fog: false });
  const wash = up.clone(); wash.name = 'uplight_wall_wash';
  const inRect = (r: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number, m = 0) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;
  const spots: { p: THREE.Vector3; out: THREE.Vector3; wall: boolean; edge?: THREE.Vector3 }[] = [];
  // along each open edge of each deck: not where it meets the house or another deck
  for (const k of decks) {
    const edges: [number, number, number, number, number, number][] = [[k.x0, k.z0, k.x1, k.z0, 0, -1], [k.x1, k.z0, k.x1, k.z1, 1, 0], [k.x1, k.z1, k.x0, k.z1, 0, 1], [k.x0, k.z1, k.x0, k.z0, -1, 0]];
    for (const [ax, az, bx, bz, nx, nz] of edges) {
      const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 1.4));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, qx = x + nx * 0.3, qz = z + nz * 0.3;
        if (house.some((h) => inRect(h, qx, qz, 0.05)) || decks.some((o) => o !== k && inRect(o, qx, qz, 0.02))) continue;
        spots.push({ p: new THREE.Vector3(x - nx * 0.2, k.y, z - nz * 0.2), out: new THREE.Vector3(nx, 0, nz), wall: false, edge: new THREE.Vector3(x - nx * 0.06, k.y, z - nz * 0.06) });
      }
    }
  }
  // close to the cladding, on the solid lengths of wall that stand over a deck
  for (const w of walls) {
    const len = w.a.distanceTo(w.b), dir = w.b.clone().sub(w.a).normalize(), ops = [...w.openings].sort((p, q) => p.a - q.a);
    let from = 0;
    for (const o of [...ops, { a: len, b: len }]) {
      const to = o.a - 0.12, f0 = from + 0.12;
      if (to - f0 >= 0.55) {
        const n = Math.max(1, Math.round((to - f0) / 1.9));
        for (let i = 0; i < n; i++) {
          const at = w.a.clone().addScaledVector(dir, f0 + ((to - f0) * (i + 0.5)) / n), p = at.clone().addScaledVector(w.out, 0.22), k = decks.find((r) => inRect(r, p.x, p.z));
          if (k) spots.push({ p: p.setY(k.y), out: w.out.clone(), wall: true, edge: at.clone().addScaledVector(w.out, 0.058).setY(k.y) });
        }
      }
      from = Math.max(from, o.b);
    }
  }
  if (!spots.length) return d;
  const lenses = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.03, 0.008, 18), lens, spots.length), bezels = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.046, 0.046, 0.006, 20), bezel, spots.length);
  const m = new THREE.Matrix4(), zAxis = new THREE.Vector3(0, 0, 1), poolGeo = new THREE.PlaneGeometry(0.8, 0.8).rotateX(-Math.PI / 2), glowGeo = new THREE.PlaneGeometry(0.75, 0.95).translate(0, 0.475, 0), washGeo = new THREE.PlaneGeometry(1.7, 2.3).translate(0, 1.15, 0);
  spots.forEach((s, i) => {
    lenses.setMatrixAt(i, m.makeTranslation(s.p.x, s.p.y + 0.004, s.p.z)); bezels.setMatrixAt(i, m.makeTranslation(s.p.x, s.p.y + 0.002, s.p.z));
    const pl = new THREE.Mesh(poolGeo, pool0); pl.position.set(s.p.x, s.p.y + 0.012, s.p.z); pl.renderOrder = 3; d.add(pl);
    // the glow rising from it: up the glass and posts at a deck edge, up the cladding at a wall
    const gl = new THREE.Mesh(s.wall ? washGeo : glowGeo, s.wall ? wash : up);
    gl.position.copy(s.edge!); gl.position.y += 0.01; gl.quaternion.setFromUnitVectors(zAxis, s.out); gl.renderOrder = 3; d.add(gl);
  });
  lenses.instanceMatrix.needsUpdate = bezels.instanceMatrix.needsUpdate = true; lenses.name = 'uplight_lenses'; bezels.name = 'uplight_bezels';
  d.add(bezels, lenses);
  g.add(d);
  g.userData.deck = { pool: pool0, up, wash, lens };
  return d;
}

// --- planting ------------------------------------------------------------------------------------------
/**
 * Native planting around a footprint: pōhutukawa behind, tī kōuka to one side, ponga, harakeke and
 * boulders in front. `front` and `along` are unit vectors on the ground; half-extents are the building's.
 */
export function nativePlanting(o: {
  centre: THREE.Vector3; front: THREE.Vector3; along: THREE.Vector3; halfAlong: number; halfDepth: number;
  groundAt: (x: number, z: number) => number; keepOut: (x: number, z: number) => boolean;
}): { group: THREE.Group; sway: SwayNode[] } {
  // the studio layout was drawn around a 12.4 × 7.4 m house with a deck in front: stretch it to this footprint,
  // keeping its clearances (about 5 m in front, 6 m behind, 9 m to the sides)
  const sx = Math.max(0.8, (o.halfAlong + 9) / 15.5), sf = Math.max(0.8, (o.halfDepth + 3.8) / 11.3), sb = Math.max(0.9, (o.halfDepth + 6.5) / 9.6);
  const remap = (x: number, z: number): [number, number] => {
    const dz = z * (z >= 0 ? sf : sb), dx = x * sx;
    return [o.centre.x + o.along.x * dx + o.front.x * dz, o.centre.z + o.along.z * dx + o.front.z * dz];
  };
  const { group, swayNodes } = buildNzNativeLandscape(o.groundAt, 1, o.keepOut, remap, 1.2);
  group.name = 'native_planting';
  group.userData = { kind: 'planting', name: 'Native planting', source: 'proposed', note: 'Proposed planting to frame the building: pōhutukawa, tī kōuka, ponga, harakeke. Not from the plan.' };
  return { group, sway: swayNodes };
}

// --- a kitchen island at the size the plan draws -----------------------------------------------------
/** fluted oak front, veincut travertine top with waterfall ends, bar stools on the long side at +z */
export function scandiIsland(len: number, dep: number, stools: number): THREE.Group {
  const M = scandiMats();
  const g = new THREE.Group();
  addContactShadow(g, len + 0.5, dep + 0.9, 0, 0.2);
  const toe = new THREE.Mesh(new THREE.BoxGeometry(len - 0.24, 0.1, dep - 0.24), M.joineryMat);
  toe.position.y = 0.05;
  const core = new THREE.Mesh(new THREE.BoxGeometry(len - 0.14, 0.78, dep - 0.14), M.oakMat);
  core.position.y = 0.49;
  core.castShadow = true;
  g.add(toe, core);
  const n = Math.max(6, Math.round((len - 0.18) / 0.058));
  const slatGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.77, 8);
  const slats = new THREE.InstancedMesh(slatGeo, M.oakMat, n * 2);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const x = -(len - 0.18) / 2 + ((i + 0.5) / n) * (len - 0.18);
    slats.setMatrixAt(i * 2, m4.makeTranslation(x, 0.49, dep / 2 - 0.07 + 0.006));
    slats.setMatrixAt(i * 2 + 1, m4.makeTranslation(x, 0.49, -(dep / 2 - 0.07 + 0.006)));
  }
  slats.castShadow = true;
  g.add(slats);
  const top = new THREE.Mesh(createRoundedBoxGeo(len + 0.02, 0.06, dep + 0.02, 0.008, 3), M.travertineMat);
  top.position.y = 0.91;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);
  for (const s of [-1, 1]) {
    const wf = new THREE.Mesh(createRoundedBoxGeo(0.055, 0.91, dep + 0.01, 0.006, 2), M.travertineMat);
    wf.position.set(s * (len / 2 - 0.018), 0.455, 0);
    wf.castShadow = true;
    g.add(wf);
  }
  // styling on the stone (it stands 0.94 above the floor): a footed stoneware bowl of lemons, and a thrown jug
  // with a pulled lip and a strap handle beside a folded linen cloth
  const C = craftMats();
  const bowl = lemonBowl();
  bowl.position.set(len * 0.22, 0.94, -0.05);
  g.add(bowl);
  const pitcher = jug(C.glazeRust);
  pitcher.position.set(-len * 0.26, 0.94, 0.08);
  pitcher.rotation.y = 2.5;
  g.add(pitcher);
  const cloth = new THREE.Mesh(boxCushionGeo(0.2, 0.3, 0.014, { crown: 0.002, r: 0.012, edge: 0.005, bulge: 0, lump: 0.0015, tile: 0.24 }), C.linen);
  cloth.position.set(-len * 0.26 + 0.2, 0.948, 0.1);
  cloth.rotation.y = 0.2;
  cloth.castShadow = true;
  g.add(cloth);
  const k = Math.max(0, Math.min(stools, Math.floor((len - 0.2) / 0.6)));
  for (let i = 0; i < k; i++) {
    const st = buildBarStool(M);
    st.position.set((i - (k - 1) / 2) * Math.min(0.75, (len - 0.3) / Math.max(1, k)), 0, dep / 2 + 0.2);
    g.add(st);
  }
  return g;
}
