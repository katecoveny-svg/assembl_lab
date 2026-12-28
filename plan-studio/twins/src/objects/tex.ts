import * as THREE from 'three';
import { clamp01, fbm, hex, mix, pixels, recipes, type Recipe, type RGB } from './recipes';

// Procedural PBR texture sets, generated on a canvas so they embed in a GLB:
//   map    base colour (sRGB)
//   orm    occlusion (R), roughness (G), metalness (B), linear: three's and glTF's packing
//   normal tangent-space normal map from a height field (Sobel), linear
// Every pattern tiles: noise lattices wrap at the tile's period, so RepeatWrapping is seamless.
// One texture tile covers `tile` metres; geometry UVs are in metres (see util.metreUVs).

export interface PBRSet {
  map: THREE.Texture;
  orm: THREE.Texture;
  normal: THREE.Texture;
  /** metres one tile covers */
  tile: number;
}

// --- drawing them ----------------------------------------------------------------------------
// A building is handed every surface it might want and uses about half of them, so none is drawn until somebody asks to see it. One that is known to be
// wanted soon can be sent for (`ahead`): it is drawn by a worker while the page gets on. If it is looked at before that, it is drawn here and then.

interface Sheet { draw(): HTMLCanvasElement[]; ahead(): Promise<void> | null; mean(): RGB }
/** while this is on, one that is still to be drawn looks empty to whoever looks at it, and is not drawn there and then: three.js puts a blank in its place until it comes (light/ready.ts) */
export const patient = { on: false };
/** by what holds the picture, which a copy of a texture shares with it */
const sheets = new WeakMap<object, Sheet>();
const canvases = (size: number, all: Uint8ClampedArray<ArrayBuffer>[]) => all.map((data) => { const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d')!.putImageData(new ImageData(data, size, size), 0, 0); return c; });

type Key = keyof typeof recipes;
/** the workers that draw, as many as there are cores to spare, and what each has been sent for; they are let go once there has been nothing to do for a while */
let painters: { w: Worker; for: Map<number, (p: Uint8ClampedArray<ArrayBuffer>[] | null) => void> }[] = [], sent = 0, quiet: ReturnType<typeof setTimeout> | undefined;
function send(key: Key, args: unknown[]): Promise<Uint8ClampedArray<ArrayBuffer>[] | null> {
  if (typeof Worker === 'undefined' || typeof document === 'undefined') return Promise.resolve(null);
  try {
    if (!painters.length) {
      const cores = navigator.hardwareConcurrency || 2, n = cores >= 8 ? 3 : cores >= 4 ? 2 : 1;
      painters = Array.from({ length: n }, () => {
        const q = { w: new Worker(new URL('./paint.worker.ts', import.meta.url), { type: 'module' }), for: new Map<number, (p: Uint8ClampedArray<ArrayBuffer>[] | null) => void>() };
        q.w.onmessage = (e) => { const f = q.for.get(e.data.n); q.for.delete(e.data.n); f?.(e.data.all ?? null); clearTimeout(quiet); quiet = setTimeout(() => { if (painters.some((o) => o.for.size)) return; for (const o of painters) o.w.terminate(); painters = []; }, 8000); };
        q.w.onerror = (e) => { e.preventDefault(); for (const f of q.for.values()) f(null); q.for.clear(); }; return q;
      });
    }
    const q = painters.reduce((x, y) => (y.for.size < x.for.size ? y : x)), n = ++sent; q.w.postMessage({ n, key, args }); return new Promise((f) => q.for.set(n, f));
  } catch { return Promise.resolve(null); }
}

/** Runs a surface's arithmetic over a size×size tile, once it is wanted: see recipes.ts for what that gives. `from`: where a worker can find the same */
function bake(size: number, tile: number, fn: Recipe['fn'], strength: number, name: string, from?: [Key, unknown[]]): PBRSet {
  let drawn: HTMLCanvasElement[] | null = null, coming: Promise<void> | null = null, whole: RGB | null = null; const mine: THREE.Texture[] = [];
  const done = (all: Uint8ClampedArray<ArrayBuffer>[]) => { drawn = canvases(size, all); for (const t of mine) t.needsUpdate = true; return drawn; };
  const sheet: Sheet = {
    draw: () => drawn ?? done(pixels({ size, fn, strength })),
    ahead: () => (drawn || !from ? null : (coming ??= send(...from).then((all) => { if (!drawn) done(all ?? pixels({ size, fn, strength })); }))),
    // its colour as a whole, in linear light, from a sprinkling of its texels: what the light solver asks after, which is no reason to draw it
    mean: () => {
      if (whole) return whole;
      const lin = (q: number) => ((q = clamp01(q)) <= 0.04045 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4), nu = 43, nv = 37, sum: RGB = [0, 0, 0];
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = fn((i + 0.5) / nu, (j + 0.5) / nv).c; for (let a = 0; a < 3; a++) sum[a] += lin(k[a]); }
      return (whole = [sum[0] / (nu * nv), sum[1] / (nu * nv), sum[2] / (nu * nv)]);
    },
  };
  const tex = (which: number, srgb: boolean, suffix: string) => {
    const t = new THREE.CanvasTexture(null as unknown as HTMLCanvasElement), source = t.source; sheets.set(source, sheet); mine.push(t); t.version = 0;   // (nothing to show yet, as three.js has it for a picture that is still loading)
    Object.defineProperty(source, 'data', { configurable: true, enumerable: true, get: () => (patient.on && !drawn ? null : sheet.draw()[which]), set: (value) => Object.defineProperty(source, 'data', { configurable: true, enumerable: true, writable: true, value }) });
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    t.name = `${name}_${suffix}`;
    return t;
  };
  return { map: tex(0, true, 'basecolor'), orm: tex(1, false, 'orm'), normal: tex(2, false, 'normal'), tile };
}
/** a surface by its name in recipes.ts, as a function that makes its textures */
function drawn<K extends Key>(key: K) { return (...args: Parameters<(typeof recipes)[K]>): PBRSet => { const r = (recipes[key] as (...a: unknown[]) => Recipe)(...args); return bake(r.size, r.tile, r.fn, r.strength, r.name, [key, args]); }; }
/** has this drawn soon, by somebody else: a promise until it is, and null if it is already, or is not one of these */
export const ahead = (t: THREE.Texture | null | undefined) => (t?.source ? (sheets.get(t.source)?.ahead() ?? null) : null);
/** the colour of one of these as a whole, in linear light; null for any other picture */
export const meanOf = (t: THREE.Texture) => sheets.get(t.source)?.mean() ?? null;

/** A material from a set; roughness/metalness come from the ORM map (factors left at 1). */
export function pbr(set: PBRSet, name: string, extra: THREE.MeshPhysicalMaterialParameters = {}) {
  return new THREE.MeshPhysicalMaterial({
    name,
    map: set.map,
    roughnessMap: set.orm,
    metalnessMap: set.orm,
    normalMap: set.normal,
    roughness: 1,
    metalness: 1,
    ...extra,
  });
}

// --- the surfaces ----------------------------------------------------------------------------

/**
 * Timber: growth rings along the board (U = along the grain), pores, figure, finish.
 * `straight` (0 to 1, default 0) calms the ring warp toward straight, quarter-sawn grain, and
 * `relief` scales the normal map (default 1); both leave the default surface unchanged.
 */
export const wood = drawn('wood');

/** Brushed or satin metal: streaks along U. */
export const metal = drawn('metal');

/** Seasoned cast iron: near-black, a satin sheen where it's polished, pitted. */
export const castIron = drawn('castIron');

/** Woven linen: warp and weft threads with slubs, a little colour drift between threads. */
export const linen = drawn('linen');

/** Wool twill: a herringbone of fuzzy yarns, two colours. */
export const woolHerringbone = drawn('woolHerringbone');

/** Wool pile (a rug): dense tufts, a soft two-tone pattern. */
export const woolPile = drawn('woolPile');

/** Painted timber or metal: flat colour, a little orange peel, brush marks along U. */
export const paint = drawn('paint');

/** Knitted acoustic grille cloth. */
export const grille = drawn('grille');

/** Plain plastics, rubbers and resins: colour with a faint grain. */
export const plastic = drawn('plastic');

/**
 * Hot-dip galvanised steel: zinc spangle crystals, each its own grey and sheen. `wear` (0 to 1,
 * default 0, which leaves the surface as new) dulls it toward weathered zinc: matte grey-white
 * patina in blotches, and a few rust-brown freckles where the coating has gone.
 */
export const galvanised = drawn('galvanised');

/**
 * Painted bevel-back weatherboards as a surface: `boards` boards per tile, each lap casting a
 * shadow line, a faint grain under the paint. The tile is `boards × cover` metres tall.
 */
export const weatherboardPaint = drawn('weatherboardPaint');

/** Cast or precast concrete: broad mottling, sand grain, dark aggregate flecks and bug holes. */
export const concrete = drawn('concrete');

/**
 * Weathered, unpainted timber (old fence posts, battens): silvered grey with long streaks along
 * the grain (U), raised latewood, open checks (drying splits) running with the grain, and
 * optional pale lichen.
 */
export const weatheredWood = drawn('weatheredWood');

/** Mattress ticking: a tight twill with woven stripes running along U. */
export const ticking = drawn('ticking');

/** Woven galvanised wire mesh (a leaf strainer): raised wires, dark openings between them. */
export const wireMesh = drawn('wireMesh');

/**
 * Paint over a pressed or moulded relief whose height (metres) is given over one tile by
 * `height(u, v)`, u and v in 0..1. Bakes an occlusion term (how far the surroundings rise above
 * each point) into the ORM's red channel and darkens crevices a little in the base colour, as
 * aged paint does. `relief` (0..1) puts the relief's fine detail (the height less a 5 mm blur)
 * into the normal map, for a lighter mesh that cannot carry it; 0 leaves only the paint's own
 * orange peel, for a mesh that already has the relief. Use with pbr(…, { aoMap: set.orm }).
 */
export function reliefPaint(size: number, o: { colour: number; gloss: number; tile: number; height: (u: number, v: number) => number; relief?: number; cavity?: number; seed?: number; name?: string }) {
  const C = hex(o.colour);
  const seed = o.seed ?? 101;
  const relief = o.relief ?? 0;
  const cavity = o.cavity ?? 1;
  // the height field once, on the pixel grid (wrapping)
  const H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = o.height((x + 0.5) / size, (y + 0.5) / size);
  const at = (x: number, y: number) => H[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  const px = o.tile / size; // metres per pixel
  const radii = [0.0025, 0.006, 0.012].map((m) => Math.max(1, Math.round(m / px)));
  const blur = Math.max(1, Math.round(0.0025 / px));
  const dirs = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)]);
  return bake(
    size,
    o.tile,
    (u, v) => {
      const x = Math.floor(u * size);
      const y = Math.floor(v * size);
      const h = at(x, y);
      // occlusion: mean horizon slope over 8 directions at three radii
      let occ = 0;
      for (const r of radii) for (const [dx, dy] of dirs) occ += clamp01((at(x + Math.round(dx * r), y + Math.round(dy * r)) - h) / (r * px));
      occ /= radii.length * dirs.length;
      const ao = 1 - clamp01(occ * 1.3) * 0.75 * cavity;
      const lo = (at(x - blur, y) + at(x + blur, y) + at(x, y - blur) + at(x, y + blur) + at(x - blur, y - blur) + at(x + blur, y + blur) + at(x - blur, y + blur) + at(x + blur, y - blur) + h) / 9;
      const peel = fbm(u, v, 48, 48, 3, seed);
      const k = (0.96 + (peel - 0.5) * 0.03) * (0.86 + 0.14 * ao);
      return {
        c: [C[0] * k, C[1] * k, C[2] * k],
        h: (h - lo) * relief + peel * 0.00004,
        r: mix(0.7, 0.22, o.gloss) + (peel - 0.5) * 0.06 + (1 - ao) * 0.12,
        m: 0,
        o: ao,
      };
    },
    64 / o.tile,
    o.name ?? 'relief_paint',
  );
}

/**
 * A uniform ambient-occlusion texture for the inside of an enclosed piece (a cabinet's shelves
 * and back), so light from the environment doesn't fill it: R = `value`, used as an aoMap.
 */
export function flatOcclusion(value: number, name = 'interior_occlusion') {
  const c = document.createElement('canvas');
  c.width = c.height = 4;
  const g = c.getContext('2d')!;
  const k = Math.round(clamp01(value) * 255);
  g.fillStyle = `rgb(${k},255,0)`;
  g.fillRect(0, 0, 4, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.name = name;
  return t;
}

export { bake, clamp01, drawn, fbm, hex, mix };
export type { RGB };
