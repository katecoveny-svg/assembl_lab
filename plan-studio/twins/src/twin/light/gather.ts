// What the light meets, taken from the 3D view as it stands: every wall, floor, chair and patch of ground as plain triangles with
// one colour each. Small shaped things are simplified (their corners pulled onto a fine grid); a crown of leaves becomes a blob
// that lets some light through; panes are kept only so that rooms can be told from outdoors.
import * as THREE from 'three/webgpu';
import { GLASS, LAND, LEAF, SOLID, type Lamp, type Soup } from './trace';
import { meanOf } from '../../objects/tex';
import { called } from './parts';
import type { PartName } from './slowtrace';

type RGB = [number, number, number];
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const means = new WeakMap<THREE.Texture, RGB>();
let pad: CanvasRenderingContext2D | null = null;
/** a picture on a small square: its pixels as plain numbers, in linear light */
function small(t: THREE.Texture, n: number): Float32Array | null {
  const im = t.image as (CanvasImageSource & { width: number; height: number; data?: ArrayLike<number> }) | null;
  if (!im || !im.width) return null;
  const out = new Float32Array(n * n * 3), curve = t.colorSpace === THREE.SRGBColorSpace ? lin : (v: number) => v;
  if (im.data) {
    const c = Math.round(im.data.length / (im.width * im.height)), k = im.data instanceof Uint8Array || im.data instanceof Uint8ClampedArray ? 1 / 255 : 1; if (c < 3) return null;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (Math.floor(((j + 0.5) / n) * im.height) * im.width + Math.floor(((i + 0.5) / n) * im.width)) * c; for (let a = 0; a < 3; a++) out[(j * n + i) * 3 + a] = curve(im.data[o + a] * k); }
    return out;
  }
  try {
    if (!pad) { const c = document.createElement('canvas'); c.width = c.height = 128; pad = c.getContext('2d', { willReadFrequently: true })!; }
    pad.clearRect(0, 0, n, n); pad.drawImage(im, 0, 0, n, n); const d = pad.getImageData(0, 0, n, n).data;
    for (let i = 0; i < n * n; i++) for (let a = 0; a < 3; a++) out[i * 3 + a] = curve(d[i * 4 + a] / 255);
    return out;
  } catch { return null; }
}
function mean(t: THREE.Texture | null | undefined): RGB {
  if (!t) return [1, 1, 1];
  let m = means.get(t); if (m) return m;
  const own = meanOf(t); if (own) { means.set(t, own); return own; }
  const p = small(t, 8); m = [1, 1, 1];
  if (p) { m = [0, 0, 0]; for (let i = 0; i < p.length; i += 3) for (let a = 0; a < 3; a++) m[a] += p[i + a] / (p.length / 3); }
  means.set(t, m); return m;
}

export interface Crowns { n: number; min: [number, number]; span: number; data: Uint16Array }
/** a lamp that is there to be seen: where its light is, the parts of it that glow, how far round it its shade reaches, and whether light comes through that */
export interface Fitting { p: RGB; meshes: THREE.Mesh[]; r: number; cloth: boolean }
export interface Gathered { soup: Soup; /** what each part of the soup is called */ names: PartName[]; fittings: Fitting[]; lamps: Lamp[]; house: { min: RGB; max: RGB }; crowns: Crowns | null; ms: number }

/** `box`: the building itself, where a file holds more than that. `most`: about how many triangles to stop at, the smallest things left out first */
export interface Bounds { reach?: number; box?: THREE.Box3; most?: number }
/** `house`: what the rooms are part of. `around`: the ground, steps and planting near it. `reach`: how far out to look, metres. */
export function gather(house: THREE.Object3D, around: THREE.Object3D[], groundAt: (x: number, z: number) => number, opt: Bounds = {}): Gathered {
  const t0 = performance.now(), lamps: Lamp[] = [], reach = opt.reach ?? 60; let pos = new Float32Array(9 << 16), rgb = new Uint8Array(3 << 16), kind = new Uint8Array(1 << 16), part = new Uint16Array(1 << 16), n3 = 0;
  const names: PartName[] = [], known = new Map<string, number>(), fittings: Fitting[] = []; let now = 0;
  /** everything put in from here on belongs to this */
  const whose = (o: THREE.Object3D, m: string) => { const n = called(o, m), k = `${n.up}|${n.down}|${n.side}|${n.wall}`; let i = known.get(k); if (i === undefined) { known.set(k, (i = names.length)); names.push(n); } now = i; };
  const box = new THREE.Box3(), hv = new THREE.Vector3(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), c = new THREE.Color();
  const put = (p: ArrayLike<number>, a: number, b: number, d: number, col: ArrayLike<number>, k: number) => {
    if (n3 === kind.length) { const p2 = new Float32Array(pos.length * 2), r2 = new Uint8Array(rgb.length * 2), k2 = new Uint8Array(kind.length * 2), q2 = new Uint16Array(part.length * 2); p2.set(pos); r2.set(rgb); k2.set(kind); q2.set(part); pos = p2; rgb = r2; kind = k2; part = q2; }
    let o = n3 * 9; for (let q = 0; q < 3; q++) { const i = (q === 0 ? a : q === 1 ? b : d) * 3; pos[o++] = p[i]; pos[o++] = p[i + 1]; pos[o++] = p[i + 2]; rgb[n3 * 3 + q] = Math.max(2, Math.min(235, col[q] * 255)); }
    part[n3] = now; kind[n3++] = k;
  };
  /** the size below which things are left out, where there is too much to follow light through all of it */
  let least = 0;
  const trisOf = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position')?.count ?? 0) / 3;
  const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));
  /** a mesh in the world; `grain`: corners pulled to a grid this fine, or 0 to keep them */
  const solid = (g: THREE.BufferGeometry, w: THREE.Matrix4, col: RGB, k: number, tint: THREE.Color | null) => {
    const P = g.getAttribute('position'), I = g.index, V = g.getAttribute('color'), n = (I ? I.count : P.count) / 3; if (n < 1) return;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const s = w.getMaxScaleOnAxis(), R = (g.boundingSphere?.radius ?? 1) * s, turned = w.determinant() < 0; if (R < least) return;
    // small shaped things simply; a whole storey's worth of them in one piece, coarser still
    const grain = n > 260 && R < 12 ? Math.min(0.1, Math.max(0.015, R / 14)) : n > 40000 ? Math.max(0.06, R / 1000) : 0;
    const at = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(w); at[i * 3] = v.x; at[i * 3 + 1] = v.y; at[i * 3 + 2] = v.z; }
    let id: Int32Array | null = null, seen: Set<number> | null = null; const one0: number[] = [];
    if (grain) {
      let x0 = 1e9, y0 = 1e9, z0 = 1e9; for (let i = 0; i < at.length; i += 3) { x0 = Math.min(x0, at[i]); y0 = Math.min(y0, at[i + 1]); z0 = Math.min(z0, at[i + 2]); }
      const known = new Map<number, number>(); id = new Int32Array(P.count);
      for (let i = 0; i < P.count; i++) {
        const a = Math.round((at[i * 3] - x0) / grain), b = Math.round((at[i * 3 + 1] - y0) / grain), d = Math.round((at[i * 3 + 2] - z0) / grain), key = (a * 2048 + b) * 2048 + d;
        let q = known.get(key); if (q === undefined) { known.set(key, (q = one0.length)); one0.push(i); } id[i] = q;
      }
      if (one0.length < 131072) seen = new Set();
    }
    const one: RGB = [...col];
    for (let t = 0; t < n; t++) {
      let a = I ? I.getX(t * 3) : t * 3, b = I ? I.getX(t * 3 + 1) : t * 3 + 1, d = I ? I.getX(t * 3 + 2) : t * 3 + 2; const va = a;
      if (id) { a = id[a]; b = id[b]; d = id[d]; if (a === b || b === d || a === d) continue; if (seen) { const lo = Math.min(a, b, d), hi = Math.max(a, b, d), key = (lo * 131072 + (a + b + d - lo - hi)) * 131072 + hi; if (seen.has(key)) continue; seen.add(key); } a = one0[a]; b = one0[b]; d = one0[d]; }
      if (V) for (let q = 0; q < 3; q++) one[q] = col[q] * [V.getX(va), V.getY(va), V.getZ(va)][q];
      if (tint) { one[0] *= tint.r; one[1] *= tint.g; one[2] *= tint.b; }
      if (turned) put(at, a, d, b, one, k); else put(at, a, b, d, one, k);
      if (V || tint) { one[0] = col[0]; one[1] = col[1]; one[2] = col[2]; }
    }
  };
  const blobGeo = new THREE.IcosahedronGeometry(1, 0), bitGeo = new THREE.OctahedronGeometry(1, 0), centre = new THREE.Vector3(), size = new THREE.Vector3(), q0 = new THREE.Quaternion(), bb = new THREE.Box3();
  const near = (x: number, z: number, r: number) => Math.hypot(x - hv.x, z - hv.z) < r, tops: number[] = [];
  const mesh = (o: THREE.Mesh) => {
    const mats = Array.isArray(o.material) ? o.material : [o.material], M = mats[0] as THREE.MeshPhysicalMaterial, g = o.geometry; if (!M || !g?.getAttribute('position')) return;
    if ((M as unknown as THREE.MeshBasicMaterial).isMeshBasicMaterial || M.blending === THREE.AdditiveBlending || (M as unknown as { isShadowMaterial?: boolean }).isShadowMaterial) return;
    whose(o, M.name ?? '');
    const name = `${o.name} ${M.name ?? ''}`, glassy = !!o.userData.glass || /glass|pane|glaz/i.test(name), clear = !!o.userData.glass || (M.transparent && ((M.opacity ?? 1) < 0.5 || glassy)) || (M.transmission ?? 0) > 0.3;
    if (clear) {
      // a clear bulb under a shade of its own is a lamp to switch on too: its shade is the widest thing beside it called one
      if (/globe_lamp|bulb/i.test(o.name) && house.getObjectById(o.id)) { let r = 0.08; for (const s of o.parent?.children ?? []) if (/shade/i.test(s.name) && (s as THREE.Mesh).isMesh) { const q = (s as THREE.Mesh).geometry; if (!q.boundingSphere) q.computeBoundingSphere(); r = Math.max(r, q.boundingSphere!.radius * s.matrixWorld.getMaxScaleOnAxis()); } if (!g.boundingSphere) g.computeBoundingSphere(); v.copy(g.boundingSphere!.center).applyMatrix4(o.matrixWorld); fittings.push({ p: [v.x, v.y, v.z], meshes: [o], r, cloth: false }); return; }
      if (glassy || (M.transmission ?? 0) > 0.3) solid(g, o.matrixWorld, [0.5, 0.5, 0.5], GLASS, null); return;
    }
    const mc = mean(M.map), col: RGB = [M.color.r * mc[0], M.color.g * mc[1], M.color.b * mc[2]]; if (M.metalness > 0.6 && !M.metalnessMap) for (let a = 0; a < 3; a++) col[a] *= 0.6;
    // a lit shade is a lamp in its own right
    const e = M.emissive ? (M.emissive.r + M.emissive.g + M.emissive.b) / 3 : 0;
    const im = o as THREE.InstancedMesh;
    if (/ground_survey|ground_far/.test(o.name)) return sheet(o, M);
    if (opt.most && o.name === 'ground') { const r = reach + 60, y = o.getWorldPosition(v).y - 0.01; put([hv.x - r, y, hv.z - r, hv.x - r, y, hv.z + r, hv.x + r, y, hv.z + r, hv.x + r, y, hv.z - r], 0, 1, 2, [0.085, 0.1, 0.045], LAND); put([hv.x - r, y, hv.z - r, hv.x + r, y, hv.z + r, hv.x + r, y, hv.z - r], 0, 1, 2, [0.085, 0.1, 0.045], LAND); return; }   // level: two triangles do for it
    if (im.isInstancedMesh) {
      const leafy = /foliage|leaves|frond|harakeke/i.test(name); if (!g.boundingBox) g.computeBoundingBox(); bb.copy(g.boundingBox!); bb.getCenter(centre); bb.getSize(size);
      const tris = trisOf(g);
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, m4); m4.premultiply(im.matrixWorld);
        if (im.instanceColor) im.getColorAt(i, c); else c.setRGB(1, 1, 1);
        if (leafy) {
          v.copy(centre).applyMatrix4(m4); const s = m4.getMaxScaleOnAxis(), R = (Math.max(size.x, size.z) * s) / 2; if (R > 1) tops.push(v.x, v.z, R, v.y + (size.y * s) / 2); if (!near(v.x, v.z, reach + R)) continue;
          const whole = R > 1; if (!whole && !near(v.x, v.z, 26)) continue;
          // most of a crown's height is bare stem lower down: the leaves are its upper part
          const tall = (size.y * s) / 2, up = whole && /kanuka/.test(name) ? tall * 0.42 : tall * 0.8; if (whole && /kanuka/.test(name)) v.y += tall * 0.45;
          solid(whole ? blobGeo : bitGeo, new THREE.Matrix4().compose(v, q0, new THREE.Vector3(R * 0.82, up, R * 0.82)), [0.085, 0.12, 0.05], LEAF, null);
        } else if (tris * im.count < (opt.most ? opt.most / 8 : 60000)) { v.setFromMatrixPosition(m4); if (near(v.x, v.z, reach)) solid(g, m4.clone(), col, SOLID, im.instanceColor ? c : null); }
      }
      return;
    }
    if (/foliage|leaf|leaves|frond|bark|wood$/i.test(name) && !house.getObjectById(o.id)) return;
    solid(g, o.matrixWorld, col, SOLID, null);
    if (e * (M.userData?.glows ?? M.emissiveIntensity ?? 1) > 0.05 && /lit|glow|lens|opal|lamp|alabaster/i.test(name)) { if (!g.boundingSphere) g.computeBoundingSphere(); v.copy(g.boundingSphere!.center).applyMatrix4(o.matrixWorld); lamps.push({ p: [v.x, v.y, v.z], i: 0.35 });
      // big enough to be a shade or its lens, and not a light on the front of a kettle: a lamp to switch on. The parts of one lamp count once
      const r = g.boundingSphere!.radius * o.matrixWorld.getMaxScaleOnAxis(), cloth = /linen|cotton|paper|fabric|cloth/i.test(name), same = fittings.find((f) => Math.hypot(f.p[0] - v.x, f.p[1] - v.y, f.p[2] - v.z) < 0.3);
      if (r > 0.05 && r < 0.6) { if (!same) fittings.push({ p: [v.x, v.y, v.z], meshes: [o], r, cloth }); else { same.p[1] = Math.min(same.p[1], v.y); same.cloth ||= cloth; if (r > same.r) same.r = r; } } if (same && r < 0.6) same.meshes.push(o); }
  };
  /** the surveyed ground, coarser, with the colour of its picture */
  const sheet = (o: THREE.Mesh, M: THREE.MeshStandardMaterial) => {
    const P = o.geometry.getAttribute('position'), n = Math.round(Math.sqrt(P.count)), span = Math.abs(P.getX(n - 1) - P.getX(0)), step = Math.max(1, Math.round((n - 1) * (1.8 / span))), pic = M.map ? small(M.map, 128) : null, at: number[] = [], m = Math.floor((n - 1) / step) + 1, base = M.color;
    if (n * n !== P.count) return;
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const k = Math.min(n - 1, j * step) * n + Math.min(n - 1, i * step); v.fromBufferAttribute(P, k).applyMatrix4(o.matrixWorld); at.push(v.x, v.y, v.z); }
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) {
      const a = j * m + i; if (!near(at[a * 3], at[a * 3 + 2], o.name === 'ground_far' ? 0 : reach + 14)) continue;
      const u = Math.min(127, Math.floor(((i + 0.5) / (m - 1)) * 128)), w = Math.min(127, Math.floor(((j + 0.5) / (m - 1)) * 128)), k = (w * 128 + u) * 3, col: RGB = pic ? [Math.min(0.32, pic[k] * base.r), Math.min(0.3, pic[k + 1] * base.g), Math.min(0.24, pic[k + 2] * base.b)] : [0.16, 0.16, 0.09];
      put(at, a, a + m, a + 1, col, LAND); put(at, a + 1, a + m, a + m + 1, col, LAND);
    }
  };
  house.updateWorldMatrix(true, true); if (opt.box) box.copy(opt.box); else box.setFromObject(house); box.getCenter(hv);
  if (opt.most) {
    const all: [number, number][] = []; let sum = 0; house.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || !m.geometry?.getAttribute('position')) return; if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const t = trisOf(m.geometry); all.push([m.geometry.boundingSphere!.radius * m.matrixWorld.getMaxScaleOnAxis(), t > 260 ? Math.min(t, 260 + t * 0.4) : t]); });
    all.sort((a, b) => b[0] - a[0]); for (const [R, t] of all) if ((sum += t) > opt.most) { least = R; break; }
  }
  const walk = (root: THREE.Object3D) => root.traverse((o) => {
    const l = o as THREE.PointLight; if (l.isPointLight) { l.getWorldPosition(v); lamps.push({ p: [v.x, v.y, v.z], i: 1 }); return; }
    if ((o as THREE.Mesh).isMesh && shown(o)) mesh(o as THREE.Mesh);
  });
  walk(house); for (const o of around) if (o !== house) { o.updateWorldMatrix(true, true); walk(o); }
  let crowns: Crowns | null = null;
  if (tops.length) {
    const n = 160, span = 240, min: [number, number] = [hv.x - span / 2, hv.z - span / 2], cell = span / n, gap = new Float32Array(n * n).fill(1), sum = new Float32Array(n * n), wt = new Float32Array(n * n), data = new Uint16Array(n * n * 4), half = THREE.DataUtils.toHalfFloat;
    for (let t = 0; t < tops.length; t += 4) {
      const [x, z, R, top] = tops.slice(t, t + 4), r = R * 1.9, i0 = Math.max(0, Math.floor((x - r - min[0]) / cell)), i1 = Math.min(n - 1, Math.ceil((x + r - min[0]) / cell)), j0 = Math.max(0, Math.floor((z - r - min[1]) / cell)), j1 = Math.min(n - 1, Math.ceil((z + r - min[1]) / cell));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(min[0] + (i + 0.5) * cell - x, min[1] + (j + 0.5) * cell - z) / R, w = Math.exp(-d * d * 1.1); gap[j * n + i] *= 1 - 0.62 * w; sum[j * n + i] += top * w; wt[j * n + i] += w; }
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, g = groundAt(min[0] + (i + 0.5) * cell, min[1] + (j + 0.5) * cell); data[k * 4] = half(1 - gap[k]); data[k * 4 + 1] = half(g); data[k * 4 + 2] = half(wt[k] > 1e-3 ? Math.max(1, sum[k] / wt[k] - g) : 1); data[k * 4 + 3] = half(1); }
    crowns = { n, min, span, data };
  }
  return { crowns, soup: { pos: pos.slice(0, n3 * 9), rgb: rgb.slice(0, n3 * 3), kind: kind.slice(0, n3), part: part.slice(0, n3), tris: n3 }, names, fittings, lamps, house: { min: box.min.toArray() as RGB, max: box.max.toArray() as RGB }, ms: performance.now() - t0 };
}
