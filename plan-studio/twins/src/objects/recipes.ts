// What every surface drawn in code looks like, as plain arithmetic: for a place on a tile, its colour, its height, how rough it is and how much a metal.
// There is no three.js in here and nothing of the page, so that a worker can do the drawing (paint.worker.ts) while the page gets on; tex.ts makes
// textures of what comes out. Each takes a size in pixels and plain values only, since those are what a worker can be sent.
// Every pattern tiles: noise lattices wrap at the tile's period.

export type RGB = [number, number, number];
export type Texel = { c: RGB; h: number; r: number; m: number; o?: number };
/** `tile`: how many metres one covers. `strength`: how far its heights lean the light */
export interface Recipe { size: number; tile: number; fn: (u: number, v: number) => Texel; strength: number; name: string }
const recipe = (size: number, tile: number, fn: Recipe['fn'], strength: number, name: string): Recipe => ({ size, tile, fn, strength, name });


// --- tileable value noise -------------------------------------------------------------------
export function hash(x: number, y: number, seed: number) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function noise(x: number, y: number, px: number, py: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const m = (a: number, p: number) => ((a % p) + p) % p;
  const a = hash(m(xi, px), m(yi, py), seed);
  const b = hash(m(xi + 1, px), m(yi, py), seed);
  const c = hash(m(xi, px), m(yi + 1, py), seed);
  const d = hash(m(xi + 1, px), m(yi + 1, py), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** fbm on the unit square, tiling: fx, fy = base frequency (integers) */
export function fbm(x: number, y: number, fx: number, fy: number, oct: number, seed: number) {
  let s = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < oct; o++) {
    s += amp * noise(x * fx, y * fy, fx, fy, seed + o * 17);
    norm += amp;
    amp *= 0.5;
    fx *= 2;
    fy *= 2;
  }
  return s / norm;
}

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const mixRGB = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const hex = (h: number): RGB => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const smoothstep = (x: number, min: number, max: number) => { if (x <= min) return 0; if (x >= max) return 1; x = (x - min) / (max - min); return x * x * (3 - 2 * x); };

/** The three pictures of one, as plain numbers: colour, then occlusion with roughness and metalness, then which way it faces. */
export function pixels({ size, fn, strength: normalStrength }: Pick<Recipe, 'size' | 'fn' | 'strength'>): Uint8ClampedArray<ArrayBuffer>[] {
  const n = size * size;
  const col = new Uint8ClampedArray(new ArrayBuffer(n * 4));
  const orm = new Uint8ClampedArray(new ArrayBuffer(n * 4));
  const hgt = new Float32Array(n);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const s = fn((x + 0.5) / size, (y + 0.5) / size);
      col[i * 4] = s.c[0] * 255;
      col[i * 4 + 1] = s.c[1] * 255;
      col[i * 4 + 2] = s.c[2] * 255;
      col[i * 4 + 3] = 255;
      orm[i * 4] = s.o === undefined ? 255 : clamp01(s.o) * 255;
      orm[i * 4 + 1] = clamp01(s.r) * 255;
      orm[i * 4 + 2] = clamp01(s.m) * 255;
      orm[i * 4 + 3] = 255;
      hgt[i] = s.h;
    }
  }
  // normals from the wrapped height field
  const nor = new Uint8ClampedArray(new ArrayBuffer(n * 4));
  const k = normalStrength * (size / 512);
  for (let y = 0; y < size; y++) {
    const up = ((y + size - 1) % size) * size, at = y * size, dn = ((y + 1) % size) * size;
    for (let x = 0; x < size; x++) {
      const l = x ? x - 1 : size - 1, r = x + 1 === size ? 0 : x + 1;
      const dx = (hgt[up + r] + 2 * hgt[at + r] + hgt[dn + r] - hgt[up + l] - 2 * hgt[at + l] - hgt[dn + l]) * k;
      const dy = (hgt[dn + l] + 2 * hgt[dn + x] + hgt[dn + r] - hgt[up + l] - 2 * hgt[up + x] - hgt[up + r]) * k;
      const q = Math.sqrt(dx * dx + dy * dy + 1);
      const i = (at + x) * 4;
      nor[i] = (-dx / q) * 127.5 + 127.5;
      // canvas rows run down, texture v runs up: flip the y slope (OpenGL / glTF convention)
      nor[i + 1] = (dy / q) * 127.5 + 127.5;
      nor[i + 2] = (1 / q) * 127.5 + 127.5;
      nor[i + 3] = 255;
    }
  }
  return [col, orm, nor];
}

// --- the surfaces the library is made of ---------------------------------------------------------------

/**
 * Timber: growth rings along the board (U = along the grain), pores, figure, finish.
 * `straight` (0 to 1, default 0) calms the ring warp toward straight, quarter-sawn grain, and
 * `relief` scales the normal map (default 1); both leave the default surface unchanged.
 */
function wood(size: number, o: { light: number; dark: number; tile?: number; rings?: number; figure?: number; gloss?: number; seed?: number; pores?: number; name?: string; straight?: number; relief?: number }): Recipe {
  const L = hex(o.light);
  const D = hex(o.dark);
  const rings = o.rings ?? 18;
  const seed = o.seed ?? 1;
  const gloss = o.gloss ?? 0.3; // 0 = raw/oiled, 1 = high-gloss lacquer
  return recipe(
    size,
    o.tile ?? 0.4,
    (u, v) => {
      // rings: bands across V, warped along U by slow noise so they flow like flat-sawn grain
      const warp = (fbm(u, v, 2, 3, 4, seed) * 2.2 + fbm(u, v, 1, 8, 3, seed + 5) * 0.6) * (1 - 0.85 * (o.straight ?? 0));
      const r = v * rings + warp * 3;
      const band = Math.pow(0.5 + 0.5 * Math.sin(r * Math.PI * 2), 3);
      // with `straight`, the fine streak runs with the grain rather than across it
      const st = o.straight ?? 0;
      const fine = st > 0 ? fbm(u, v, 64, 2, 3, seed + 9) * (1 - st) + fbm(u, v, 2, 96, 3, seed + 9) * st : fbm(u, v, 64, 2, 3, seed + 9);
      // with `straight`, pores are drawn out along the grain and the cross-figure is calmed
      const poreN = st > 0 ? fbm(u, v, 128, 6, 2, seed + 13) * (1 - st) + fbm(u, v, 8, 160, 2, seed + 13) * st : fbm(u, v, 128, 6, 2, seed + 13);
      const pore = (o.pores ?? 0.5) * Math.max(0, poreN - 0.62) * 3;
      const fig = (o.figure ?? 0.15) * Math.sin((u * 40 + warp * 6) * Math.PI) * (1 - st);
      // latewood bands read, but softly: most of the board is the fine streak
      const streak = fbm(u, v, 3, 90, 3, seed + 21);
      let t = clamp01(band * 0.38 + fine * 0.3 + streak * 0.32 + fig * 0.15);
      const c = mixRGB(L, D, t);
      const shade = 1 - pore * 0.5;
      return {
        c: [c[0] * shade, c[1] * shade, c[2] * shade],
        h: band * 0.3 + fine * 0.2 - pore * 0.6,
        r: mix(0.75, 0.12, gloss) + pore * 0.2 + (fine - 0.5) * 0.05,
        m: 0,
      };
    },
    (gloss > 0.6 ? 0.5 : 1.6) * (o.relief ?? 1),
    o.name ?? 'wood',
  );
}

/** Brushed or satin metal: streaks along U. */
function metal(size: number, o: { tint: number; rough: number; brush?: number; tile?: number; seed?: number; name?: string }): Recipe {
  const T = hex(o.tint);
  const seed = o.seed ?? 3;
  const brush = o.brush ?? 1;
  return recipe(
    size,
    o.tile ?? 0.15,
    (u, v) => {
      const streak = fbm(u, v, 1, 256, 3, seed) * 0.7 + fbm(u, v, 4, 512, 2, seed + 1) * 0.3;
      const blotch = fbm(u, v, 3, 3, 3, seed + 2);
      const k = 0.94 + (streak - 0.5) * 0.12 * brush + (blotch - 0.5) * 0.05;
      return { c: [T[0] * k, T[1] * k, T[2] * k], h: streak * brush, r: o.rough + (streak - 0.5) * 0.12 * brush + (blotch - 0.5) * 0.06, m: 1 };
    },
    0.25,
    o.name ?? 'metal',
  );
}

/** Seasoned cast iron: near-black, a satin sheen where it's polished, pitted. */
function castIron(size: number, o: { tile?: number; seed?: number } = {}): Recipe {
  const seed = o.seed ?? 7;
  return recipe(
    size,
    o.tile ?? 0.12,
    (u, v) => {
      const pit = fbm(u, v, 48, 48, 3, seed);
      const grain = fbm(u, v, 160, 160, 2, seed + 4);
      const patch = fbm(u, v, 3, 3, 3, seed + 8);
      const k = 0.06 + grain * 0.03 + patch * 0.02;
      return { c: [k, k * 0.98, k * 0.96], h: pit * 0.6 + grain * 0.4, r: 0.5 + (pit - 0.5) * 0.3 + (1 - patch) * 0.15, m: 0.55 };
    },
    2.2,
    'cast_iron',
  );
}

/** Woven linen: warp and weft threads with slubs, a little colour drift between threads. */
function linen(size: number, o: { colour: number; threads?: number; tile?: number; seed?: number; name?: string }): Recipe {
  const C = hex(o.colour);
  const n = o.threads ?? 96;
  const seed = o.seed ?? 11;
  return recipe(
    size,
    o.tile ?? 0.08,
    (u, v) => {
      const x = u * n;
      const y = v * n;
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      // plain weave: over-under alternates every thread
      const over = (xi + yi) % 2 === 0;
      const fx = x - xi;
      const fy = y - yi;
      const slubU = 0.75 + 0.5 * noise(u * 24, yi * 0.37, 24, 1e6, seed);
      const slubV = 0.75 + 0.5 * noise(xi * 0.41, v * 24, 1e6, 24, seed + 1);
      const warp = Math.sin(fx * Math.PI) * slubV;
      const weft = Math.sin(fy * Math.PI) * slubU;
      const h = over ? warp * 0.9 + weft * 0.4 : weft * 0.9 + warp * 0.4;
      const drift = (hash(over ? xi : yi, over ? 1 : 2, seed) - 0.5) * 0.08;
      const k = 0.82 + h * 0.2 + drift;
      return { c: [C[0] * k, C[1] * k, C[2] * k], h, r: 0.88 - h * 0.08, m: 0 };
    },
    1.4,
    o.name ?? 'linen',
  );
}

/** Wool twill: a herringbone of fuzzy yarns, two colours. */
function woolHerringbone(size: number, o: { a: number; b: number; tile?: number; seed?: number; name?: string }): Recipe {
  const A = hex(o.a);
  const B = hex(o.b);
  const seed = o.seed ?? 13;
  const n = 48;
  return recipe(
    size,
    o.tile ?? 0.1,
    (u, v) => {
      const x = u * n;
      const y = v * n;
      const col = Math.floor(x / 6);
      const dir = col % 2 === 0 ? 1 : -1;
      const diag = (x * dir + y) % 4;
      const twill = diag < 2 ? 1 : 0;
      const fuzz = fbm(u, v, 96, 96, 3, seed);
      const yarn = 0.5 + 0.5 * Math.sin(((x * dir + y) % 1) * Math.PI);
      const c = twill ? A : B;
      const k = 0.85 + fuzz * 0.25;
      return { c: [c[0] * k, c[1] * k, c[2] * k], h: yarn * 0.5 + fuzz * 0.5 + twill * 0.2, r: 0.95, m: 0 };
    },
    1.2,
    o.name ?? 'wool',
  );
}

/** Wool pile (a rug): dense tufts, a soft two-tone pattern. */
function woolPile(size: number, o: { a: number; b: number; tile?: number; seed?: number; name?: string }): Recipe {
  const A = hex(o.a);
  const B = hex(o.b);
  const seed = o.seed ?? 17;
  return recipe(
    size,
    o.tile ?? 0.25,
    (u, v) => {
      const tuft = fbm(u, v, 128, 128, 2, seed);
      const loop = 0.5 + 0.5 * Math.sin(u * 128 * Math.PI) * Math.sin(v * 128 * Math.PI);
      // a broad, hand-drawn looking stripe pattern across the rug
      const band = 0.5 + 0.5 * Math.sin((v * 4 + fbm(u, v, 2, 2, 3, seed + 3) * 0.6) * Math.PI * 2);
      const c = mixRGB(A, B, band > 0.62 ? 1 : 0);
      const k = 0.8 + tuft * 0.3;
      return { c: [c[0] * k, c[1] * k, c[2] * k], h: tuft * 0.7 + loop * 0.3, r: 0.97, m: 0 };
    },
    1.6,
    o.name ?? 'wool_pile',
  );
}

/** Painted timber or metal: flat colour, a little orange peel, brush marks along U. */
function paint(size: number, o: { colour: number; gloss: number; tile?: number; seed?: number; name?: string }): Recipe {
  const C = hex(o.colour);
  const seed = o.seed ?? 19;
  return recipe(
    size,
    o.tile ?? 0.2,
    (u, v) => {
      const peel = fbm(u, v, 24, 24, 3, seed);
      const brush = fbm(u, v, 2, 96, 2, seed + 2);
      const k = 0.97 + (brush - 0.5) * 0.04;
      return { c: [C[0] * k, C[1] * k, C[2] * k], h: peel * 0.3 + brush * 0.4, r: mix(0.7, 0.2, o.gloss) + (peel - 0.5) * 0.08, m: 0 };
    },
    0.6,
    o.name ?? 'paint',
  );
}

/** Knitted acoustic grille cloth. */
function grille(size: number, o: { colour: number; tile?: number; seed?: number }): Recipe {
  const C = hex(o.colour);
  return recipe(
    size,
    o.tile ?? 0.03,
    (u, v) => {
      const n = 32;
      const x = u * n;
      const y = v * n;
      const k = 0.5 + 0.5 * Math.sin((x + Math.sin(y * Math.PI) * 0.25) * Math.PI * 2) * Math.sin(y * Math.PI * 2);
      const f = fbm(u, v, 64, 64, 2, o.seed ?? 23);
      const s = 0.8 + k * 0.25 + f * 0.1;
      return { c: [C[0] * s, C[1] * s, C[2] * s], h: k, r: 0.92, m: 0 };
    },
    1.0,
    'grille_cloth',
  );
}

/** Plain plastics, rubbers and resins: colour with a faint grain. */
function plastic(size: number, o: { colour: number; rough: number; tile?: number; seed?: number; name?: string }): Recipe {
  const C = hex(o.colour);
  return recipe(
    size,
    o.tile ?? 0.1,
    (u, v) => {
      const g = fbm(u, v, 32, 32, 3, o.seed ?? 29);
      const k = 0.97 + (g - 0.5) * 0.06;
      return { c: [C[0] * k, C[1] * k, C[2] * k], h: g, r: o.rough + (g - 0.5) * 0.06, m: 0 };
    },
    0.3,
    o.name ?? 'plastic',
  );
}

/**
 * Hot-dip galvanised steel: zinc spangle crystals, each its own grey and sheen. `wear` (0 to 1,
 * default 0, which leaves the surface as new) dulls it toward weathered zinc: matte grey-white
 * patina in blotches, and a few rust-brown freckles where the coating has gone.
 */
function galvanised(size: number, o: { tile?: number; seed?: number; name?: string; wear?: number } = {}): Recipe {
  const seed = o.seed ?? 31;
  const wear = o.wear ?? 0;
  const n = 14;
  return recipe(
    size,
    o.tile ?? 0.3,
    (u, v) => {
      // nearest of a jittered grid of crystal centres (tiling)
      let best = 9;
      let second = 9;
      let id = 0;
      const gx = Math.floor(u * n);
      const gy = Math.floor(v * n);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const cx = gx + dx;
          const cy = gy + dy;
          const wx = ((cx % n) + n) % n;
          const wy = ((cy % n) + n) % n;
          const px = (cx + hash(wx, wy, seed)) / n;
          const py = (cy + hash(wx, wy, seed + 1)) / n;
          const d = Math.hypot(u - px, v - py);
          if (d < best) {
            second = best;
            best = d;
            id = wx * 131 + wy;
          } else if (d < second) second = d;
        }
      }
      const tone = 0.62 + 0.22 * hash(id, 7, seed + 2);
      const edge = Math.min(1, (second - best) * n * 6);
      const k = tone * (0.92 + 0.08 * edge);
      const c: RGB = [k, k * 1.01, k * 1.03];
      let r = 0.28 + 0.2 * hash(id, 5, seed + 3);
      let m = 1;
      let h = edge * 0.3 + hash(id, 3, seed) * 0.2;
      if (wear > 0) {
        // patina: zinc carbonate dulls the spangle in drifts; rust where the zinc has gone
        const drift = clamp01((fbm(u, v, 4, 4, 4, seed + 40) - 0.35) * 2.2) * wear;
        const fleck = clamp01((fbm(u, v, 40, 40, 3, seed + 44) - 0.66) * 6) * wear * clamp01(fbm(u, v, 3, 3, 3, seed + 46) * 2 - 0.6);
        const pat: RGB = [0.66, 0.67, 0.64];
        const rust: RGB = [0.42, 0.25, 0.14];
        // weathering dulls everything a little and the drifts a lot, flattening the spangle
        const dull = clamp01(0.45 * wear + drift);
        const t = mixRGB(mixRGB(c, pat, dull * 0.85), rust, fleck);
        c[0] = t[0];
        c[1] = t[1];
        c[2] = t[2];
        r = mix(r, 0.72, dull) + fleck * 0.2;
        m = mix(1, 0.35, dull) * (1 - fleck);
        h = h * (1 - 0.75 * dull) + fleck * 0.6 + drift * 0.1;
      }
      return { c, h, r, m };
    },
    0.4,
    o.name ?? 'galvanised_steel',
  );
}

/**
 * Painted bevel-back weatherboards as a surface: `boards` boards per tile, each lap casting a
 * shadow line, a faint grain under the paint. The tile is `boards × cover` metres tall.
 */
function weatherboardPaint(size: number, o: { colour: number; cover?: number; boards?: number; gloss?: number; seed?: number; name?: string }): Recipe {
  const C = hex(o.colour);
  const boards = o.boards ?? 4;
  const cover = o.cover ?? 0.158;
  const seed = o.seed ?? 37;
  return recipe(
    size,
    boards * cover,
    (u, v) => {
      const b = v * boards;
      const f = b - Math.floor(b); // 0 at a board's bottom edge … 1 under the next lap
      // the bevel: thick at the bottom edge, thinning upward; the lap above shadows it
      const bevel = 1 - f * 0.55;
      const shadow = f > 0.9 ? 0.55 + 0.45 * (1 - (f - 0.9) / 0.1) : 1;
      const grain = fbm(u, v, 2, 64, 3, seed + Math.floor(b));
      const k = (0.86 + 0.1 * bevel) * (f < 0.03 ? 0.8 : 1) * (0.98 + 0.03 * grain) * (f > 0.9 ? shadow : 1);
      return { c: [C[0] * k, C[1] * k, C[2] * k], h: bevel * 0.8 + grain * 0.05 - (f < 0.02 ? 0.4 : 0), r: mix(0.75, 0.35, o.gloss ?? 0.4) + grain * 0.05, m: 0 };
    },
    2.4,
    o.name ?? 'painted_weatherboard',
  );
}

/** Cast or precast concrete: broad mottling, sand grain, dark aggregate flecks and bug holes. */
function concrete(size: number, o: { colour: number; tile?: number; seed?: number; pores?: number; mottle?: number; rough?: number; name?: string }): Recipe {
  const C = hex(o.colour);
  const seed = o.seed ?? 71;
  const pores = o.pores ?? 1;
  const mottle = o.mottle ?? 1;
  return recipe(
    size,
    o.tile ?? 0.4,
    (u, v) => {
      const mot = fbm(u, v, 3, 3, 4, seed);
      const mid = fbm(u, v, 20, 20, 3, seed + 3);
      const sand = fbm(u, v, 256, 256, 1, seed + 5);
      const grit = fbm(u, v, 128, 128, 2, seed + 7);
      const fleck = grit > 0.68 ? (grit - 0.68) * 4 : grit < 0.3 ? -(0.3 - grit) * 2 : 0;
      const pore = pores * clamp01((fbm(u, v, 72, 72, 2, seed + 9) - 0.71) * 7);
      const k = 0.92 + (mot - 0.5) * 0.2 * mottle + (mid - 0.5) * 0.08 + (sand - 0.5) * 0.12 - fleck * 0.18 - pore * 0.45;
      return {
        c: [C[0] * k, C[1] * k, C[2] * k * 0.99],
        h: sand * 0.35 + mid * 0.3 + Math.abs(fleck) * 0.3 - pore * 1.6,
        r: (o.rough ?? 0.86) + (sand - 0.5) * 0.1 + pore * 0.08 - (mot - 0.5) * 0.06,
        m: 0,
      };
    },
    1.1,
    o.name ?? 'concrete',
  );
}

/**
 * Weathered, unpainted timber (old fence posts, battens): silvered grey with long streaks along
 * the grain (U), raised latewood, open checks (drying splits) running with the grain, and
 * optional pale lichen.
 */
function weatheredWood(size: number, o: { light: number; dark: number; tile?: number; seed?: number; checks?: number; lichen?: number; name?: string }): Recipe {
  const L = hex(o.light);
  const D = hex(o.dark);
  const seed = o.seed ?? 81;
  const checks = o.checks ?? 1;
  const lichen = o.lichen ?? 0;
  const lanes = 7;
  return recipe(
    size,
    o.tile ?? 0.5,
    (u, v) => {
      const streak = fbm(u, v, 2, 40, 3, seed);
      const fine = fbm(u, v, 6, 180, 2, seed + 1);
      const warp = fbm(u, v, 2, 3, 3, seed + 2);
      // latewood ridges stand proud where the soft earlywood has worn away
      const ring = Math.pow(0.5 + 0.5 * Math.sin((v * 22 + warp * 3) * Math.PI * 2), 4);
      // checks: a few long splits per tile, opening and closing along their length
      const cv = v * lanes + (fbm(u, v, 1, 3, 3, seed + 3) - 0.5) * 0.9;
      const lane = Math.floor(cv);
      const f = cv - lane;
      const open = noise(u * 3, lane + 0.5, 3, lanes, seed + 4);
      const w = Math.max(0, open - 0.5) * 0.09 * checks;
      const crack = w > 0 ? 1 - smoothstep(Math.abs(f - 0.5), w * 0.35, w) : 0;
      const blot = clamp01((fbm(u, v, 5, 5, 4, seed + 6) - 0.62) * 5) * lichen;
      const lich: RGB = [0.66, 0.68, 0.58];
      let c = mixRGB(L, D, clamp01(streak * 0.55 + fine * 0.35 + ring * 0.15));
      c = mixRGB(c, lich, blot * (0.5 + 0.5 * fine));
      const k = 1 - crack * 0.7;
      return {
        c: [c[0] * k, c[1] * k, c[2] * k],
        h: streak * 0.25 + fine * 0.3 + ring * 0.35 - crack * 1.4 + blot * 0.15,
        r: 0.9 + (fine - 0.5) * 0.08 - ring * 0.04,
        m: 0,
      };
    },
    2.0,
    o.name ?? 'weathered_timber',
  );
}

/** Mattress ticking: a tight twill with woven stripes running along U. */
function ticking(size: number, o: { ground: number; stripe: number; tile?: number; seed?: number; name?: string }): Recipe {
  const G = hex(o.ground);
  const S = hex(o.stripe);
  const seed = o.seed ?? 91;
  const n = 160;
  return recipe(
    size,
    o.tile ?? 0.1,
    (u, v) => {
      // two stripe repeats per tile: one broad stripe flanked by two fine ones
      const sv = (v * 2) % 1;
      const stripe = (sv > 0.1 && sv < 0.26) || (sv > 0.32 && sv < 0.35) || (sv > 0.01 && sv < 0.04) ? 1 : 0;
      const x = u * n;
      const y = v * n;
      const diag = (Math.floor(x) + Math.floor(y)) % 3;
      const fx = x - Math.floor(x);
      const fy = y - Math.floor(y);
      const t = diag === 0 ? Math.sin(fx * Math.PI) : Math.sin(fy * Math.PI) * 0.8;
      const fuzz = fbm(u, v, 64, 64, 2, seed);
      const c = stripe ? mixRGB(S, G, 0.08 * (1 - t)) : G;
      const k = 0.86 + t * 0.12 + (fuzz - 0.5) * 0.06;
      return { c: [c[0] * k, c[1] * k, c[2] * k], h: t * 0.8 + fuzz * 0.2, r: 0.8 - t * 0.06, m: 0 };
    },
    1.2,
    o.name ?? 'ticking',
  );
}

/** Woven galvanised wire mesh (a leaf strainer): raised wires, dark openings between them. */
function wireMesh(size: number, o: { openings?: number; wire?: number; tile?: number; seed?: number; name?: string } = {}): Recipe {
  const n = o.openings ?? 40;
  const w = o.wire ?? 0.28;
  const seed = o.seed ?? 97;
  return recipe(
    size,
    o.tile ?? 0.1,
    (u, v) => {
      const x = u * n;
      const y = v * n;
      const fx = x - Math.floor(x);
      const fy = y - Math.floor(y);
      const dx = Math.abs(fx - 0.5) * 2;
      const dy = Math.abs(fy - 0.5) * 2;
      // a wire runs along each cell border; over-under alternates
      const onX = 1 - smoothstep(1 - dx, w * 0.6, w);
      const onY = 1 - smoothstep(1 - dy, w * 0.6, w);
      const over = (Math.floor(x + 0.5) + Math.floor(y + 0.5)) % 2 === 0;
      const wire = Math.max(onX, onY);
      const hgt = over ? onX * 0.9 + onY * 0.5 : onY * 0.9 + onX * 0.5;
      const sp = 0.66 + 0.18 * fbm(u, v, 12, 12, 3, seed);
      const hole = 0.05;
      const k = mix(hole, sp, wire);
      return { c: [k, k * 1.01, k * 1.02], h: hgt, r: mix(0.9, 0.35, wire), m: wire };
    },
    1.6,
    o.name ?? 'wire_mesh',
  );
}

// --- a home and its ground (twin/mats.ts) ---

/** vertical shiplap cedar, 135 mm cover boards with a 10 mm shadow groove; stained */
function matsShiplap(size: number, o: { colour: number; dark?: number; seed: number; name: string; gloss?: number }): Recipe {
  const C = hex(o.colour);
  const D = hex(o.dark ?? o.colour);
  const boards = 4;
  const cover = 0.135;
  return recipe(
    size,
    boards * cover,
    (u, v) => {
      const b = u * boards;
      const f = b - Math.floor(b);
      const k = Math.floor(b);
      const groove = f > 0.926;
      const edge = f < 0.02 || (f > 0.9 && f <= 0.926);
      const grain = fbm(u, v, 64, 3, 4, o.seed + k * 13);
      const streak = fbm(u, v, 16, 1, 3, o.seed + 91 + k);
      const tone = 0.5 + 0.5 * fbm(u, v, 4, 1, 2, o.seed + 7 + k * 5);
      const t = Math.min(1, Math.max(0, tone * 0.7 + grain * 0.3));
      const base: [number, number, number] = [mix(C[0], D[0], t), mix(C[1], D[1], t), mix(C[2], D[2], t)];
      const s = groove ? 0.35 : edge ? 0.8 : 0.92 + 0.12 * streak;
      return {
        c: [base[0] * s, base[1] * s, base[2] * s],
        h: groove ? 0 : edge ? 0.6 : 0.85 + grain * 0.06,
        r: mix(0.82, 0.55, o.gloss ?? 0.2) + grain * 0.06,
        m: 0,
      };
    },
    3.2,
    o.name,
  );
}

/** board-formed or smooth concrete with pores and soft staining */
function matsConcrete(size: number, o: { colour: number; seed: number; name: string; tile?: number }): Recipe {
  const C = hex(o.colour);
  return recipe(
    size,
    o.tile ?? 1.2,
    (u, v) => {
      const n = fbm(u, v, 6, 6, 5, o.seed);
      const pores = fbm(u, v, 64, 64, 2, o.seed + 3);
      const pit = pores > 0.78 ? 0.6 : 1;
      const k = (0.9 + 0.16 * n) * pit;
      return { c: [C[0] * k, C[1] * k, C[2] * k], h: n * 0.4 + (pit < 1 ? -0.4 : 0), r: 0.85 + 0.1 * n, m: 0 };
    },
    1.6,
    o.name,
  );
}

/** close-mown lawn seen from a few metres: blades as fine noise, clover patches */
function matsLawn(size: number, seed: number): Recipe {
  return recipe(
    size,
    2.0,
    (u, v) => {
      const blades = fbm(u, v, 96, 96, 2, seed);
      const patch = fbm(u, v, 3, 3, 4, seed + 5);
      const clover = fbm(u, v, 9, 9, 3, seed + 9) > 0.64 ? 1 : 0;
      const k = 0.75 + 0.45 * blades;
      const g: [number, number, number] = [mix(0.2, 0.3, patch), mix(0.36, 0.44, patch) + 0.03 * clover, mix(0.12, 0.16, patch)];
      return { c: [g[0] * k, g[1] * k, g[2] * k], h: blades, r: 0.92, m: 0 };
    },
    1.4,
    'lawn',
  );
}

function matsGravel(size: number, seed: number): Recipe {
  return recipe(
    size,
    0.8,
    (u, v) => {
      const cell = fbm(u, v, 40, 40, 1, seed);
      const n = fbm(u, v, 8, 8, 3, seed + 2);
      const k = 0.6 + 0.5 * cell;
      return { c: [0.62 * k, 0.6 * k, 0.56 * k + 0.02 * n], h: cell, r: 0.9, m: 0 };
    },
    3,
    'gravel',
  );
}

// --- the garden and the neighbours (twin/landscape.ts, contextBuildings.ts) ---

/** bark mulch: chips of mixed size, dark and warm, with soft occlusion between them */
function landMulchSet(size: number): Recipe {
  const A = hex(0x4a3324);
  const B = hex(0x2a1c14);
  const C = hex(0x6b4a33);
  return recipe(
    size,
    1.0,
    (u, v) => {
      const big = fbm(u, v, 22, 22, 2, 301);
      const small = fbm(u * 1.7 + 0.3, v * 1.3, 48, 48, 2, 302);
      const chip = Math.max(big, small);
      const t = fbm(u, v, 9, 9, 3, 303);
      const c = chip > 0.62 ? (t > 0.55 ? C : A) : B;
      const k = 0.8 + 0.4 * chip;
      return { c: [c[0] * k, c[1] * k, c[2] * k], h: chip, r: 0.92, m: 0, o: 0.6 + 0.4 * chip };
    },
    2.2,
    'bark_mulch',
  );
}

/** permeable path: compacted fine gravel, warm grey */
function landPathSet(size: number): Recipe {
  const G = hex(0xa69c8c);
  const D = hex(0x7a7064);
  return recipe(
    size,
    0.8,
    (u, v) => {
      const s = fbm(u, v, 80, 80, 2, 311);
      const t = fbm(u, v, 6, 6, 3, 312);
      const c: [number, number, number] = [mix(G[0], D[0], s * 0.8 + t * 0.2), mix(G[1], D[1], s * 0.8 + t * 0.2), mix(G[2], D[2], s * 0.8 + t * 0.2)];
      return { c, h: s, r: 0.95, m: 0, o: 0.75 + 0.25 * s };
    },
    1.6,
    'permeable_gravel_path',
  );
}

/** rough-sawn palings, black stain */
function landPalingSet(size: number): Recipe {
  const C = hex(0x2c2724);
  const D = hex(0x1b1715);
  return recipe(
    size,
    0.6,
    (u, v) => {
      const g = fbm(u, v, 3, 60, 3, 321);
      const saw = fbm(u, v, 40, 4, 2, 322);
      const t = 0.5 * g + 0.5 * saw;
      return { c: [mix(C[0], D[0], t), mix(C[1], D[1], t), mix(C[2], D[2], t)], h: saw, r: 0.86, m: 0 };
    },
    1.4,
    'paling_black_stain',
  );
}

/** horizontal painted weatherboards (bevel-back, 150 mm cover) for the existing villa-era house */
function landWeatherboardSet(size: number, colour = 0xe6e0d4): Recipe {
  const C = hex(colour);
  return recipe(
    size,
    0.9,
    (u, v) => {
      const boards = 6;
      const b = v * boards;
      const f = b - Math.floor(b);
      // each board is thicker at the bottom: the lower edge throws a shadow line
      const shade = f < 0.06 ? 0.55 + f * 5 : 0.9 + 0.1 * f;
      const n = fbm(u, v, 8, 2, 3, 331);
      const k = shade * (0.97 + 0.04 * n);
      return { c: [C[0] * k, C[1] * k, C[2] * k], h: f < 0.06 ? 0 : 0.3 + 0.7 * f, r: 0.6 + 0.1 * n, m: 0 };
    },
    2.4,
    'weatherboard_painted',
  );
}

/** painted brick, as on the existing house (from Kate's photos): 230 × 76 mm bricks, 10 mm recessed joints, pitted face, white paint */
function landPaintedBrickSet(size: number, colour = 0xeef0ee): Recipe {
  const C = hex(colour);
  const courses = 8;
  const course = 0.086;
  return recipe(
    size,
    courses * course,
    (u, v) => {
      const r = Math.floor(v * courses);
      const fv = v * courses - r;
      const perRow = 2.98;
      const along = u * perRow + (r % 2) * 0.5;
      const fu = along - Math.floor(along);
      const joint = fv < 0.12 || fu < 0.042;
      const pit = fbm(u, v, 90, 90, 2, 341) > 0.74 ? 1 : 0;
      const n = fbm(u, v, 24, 24, 3, 342);
      const k = joint ? 0.9 : (0.96 + 0.05 * n) * (pit ? 0.88 : 1);
      return { c: [C[0] * k, C[1] * k, C[2] * k * 1.005], h: joint ? 0.0 : 0.75 + 0.1 * n - pit * 0.25, r: 0.8 + 0.08 * n, m: 0, o: joint ? 0.72 : 1 };
    },
    3.0,
    'painted_brick',
  );
}

/** profiled concrete roof tiles, weathered charcoal brown (existing house roof, from Kate's photos) */
function landConcreteTileSet(size: number, colour = 0x4a403a): Recipe {
  const C = hex(colour);
  return recipe(
    size,
    0.9,
    (u, v) => {
      const rows = 2.4;
      const r = v * rows;
      const fr = r - Math.floor(r);
      const wave = Math.sin(u * Math.PI * 2 * 3) * 0.5 + 0.5;
      const lap = fr > 0.9 ? 0.55 : 1;
      const n = fbm(u, v, 12, 12, 4, 351);
      const lichen = fbm(u, v, 5, 5, 3, 352) > 0.68 ? 0.85 : 1;
      const k = lap * (0.82 + 0.25 * wave) * (0.92 + 0.12 * n) * lichen;
      return { c: [C[0] * k, C[1] * k, C[2] * k], h: wave * 0.8 + (fr > 0.9 ? -0.3 : 0), r: 0.8, m: 0 };
    },
    2.4,
    'concrete_roof_tile',
  );
}

// --- furniture (twin/scandiInteriors.ts) ---

const T_BOUCLE = 0.4, T_LINEN = 0.24, T_RUG = 0.6, T_GLAZE = 0.25;
const h2 = (x: number, y: number, s: number) => {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const c01 = clamp01;

/** bouclé: curled loops of yarn about 8 mm across, in soft clumps a few centimetres wide */
function craftBoucleTex(colour: number, seed: number, name: string): Recipe {
  const C = hex(colour), N = 48;
  return recipe(512, T_BOUCLE, (u, v) => {
    const x = u * N, y = v * N, xi = Math.floor(x), yi = Math.floor(y);
    let h = 0, tone = 0.5;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const cx = xi + dx, cy = yi + dy, wx = ((cx % N) + N) % N, wy = ((cy % N) + N) % N;
      const jx = cx + 0.2 + 0.6 * h2(wx, wy, seed), jy = cy + 0.2 + 0.6 * h2(wx, wy, seed + 1);
      const rad = 0.26 + 0.26 * h2(wx, wy, seed + 2);
      const ring = c01(1 - Math.abs(Math.hypot(x - jx, y - jy) - rad) / 0.24);
      const hh = ring * ring * (3 - 2 * ring) * (0.65 + 0.35 * h2(wx, wy, seed + 3));
      if (hh > h) { h = hh; tone = h2(wx, wy, seed + 4); }
    }
    const clump = fbm(u, v, 7, 7, 3, seed + 9);
    const fuzz = fbm(u, v, 128, 128, 2, seed + 11);
    const k = 0.76 + 0.2 * h + 0.16 * (clump - 0.5) + 0.06 * (tone - 0.5) + 0.04 * fuzz;
    return { c: [C[0] * k, C[1] * k, C[2] * k], h: h * 0.8 + clump * 0.55 + fuzz * 0.1, r: 0.97 - 0.07 * h, m: 0 };
  }, 2.4, name);
}

/** washed linen: a plain weave with slubs and the soft rumple of cloth that has been through the wash */
function craftLinenTex(colour: number, seed: number, name: string, threads = 120): Recipe {
  const C = hex(colour), n = threads;
  return recipe(512, T_LINEN, (u, v) => {
    const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const over = (xi + yi) % 2 === 0;
    const slubU = 0.55 + 0.9 * fbm(u, (yi + 0.5) / n, 9, n, 2, seed);
    const slubV = 0.55 + 0.9 * fbm((xi + 0.5) / n, v, n, 9, 2, seed + 1);
    const warp = Math.sin(fx * Math.PI) * slubV, weft = Math.sin(fy * Math.PI) * slubU;
    const h = over ? warp * 0.9 + weft * 0.35 : weft * 0.9 + warp * 0.35;
    const rumple = fbm(u, v, 4, 4, 4, seed + 5);
    const streak = fbm(u, v, 2, 48, 2, seed + 7) * 0.5 + fbm(u, v, 48, 2, 2, seed + 8) * 0.5;
    const k = 0.8 + 0.13 * h + 0.12 * (streak - 0.5) + 0.1 * (rumple - 0.5);
    return { c: [C[0] * k, C[1] * k, C[2] * k], h: h * 0.45 + rumple * 1.6, r: 0.92 - 0.06 * h, m: 0 };
  }, 1.5, name);
}

/** a hand-loomed wool rug: rounded ribs of looped pile about 15 mm apart, heathered, with the odd dark fleck */
function craftRugTex(a: number, b: number, seed: number): Recipe {
  const A = hex(a), B = hex(b), rows = 40, cols = 64;
  return recipe(512, T_RUG, (u, v) => {
    const y = v * rows + (fbm(u, v, 5, 4, 2, seed) - 0.5) * 0.7, yi = Math.floor(y), fy = y - yi, wy = ((yi % rows) + rows) % rows;
    const x = u * cols + h2(wy, 7, seed) * 3, xi = Math.floor(x), fx = x - xi, wx = ((xi % cols) + cols) % cols;
    const rib = Math.sin(fy * Math.PI), loop = Math.sin(fx * Math.PI);
    const h = rib * (0.55 + 0.45 * loop);
    const heather = fbm(u, v, 36, 36, 2, seed + 5), broad = fbm(u, v, 3, 3, 3, seed + 6);
    const t = c01(0.22 + 0.55 * (heather - 0.5) + (h2(wx, wy, seed + 3) > 0.9 ? 0.45 : 0) + 0.35 * (broad - 0.5));
    const k = 0.84 + 0.17 * h;
    return { c: [(A[0] + (B[0] - A[0]) * t) * k, (A[1] + (B[1] - A[1]) * t) * k, (A[2] + (B[2] - A[2]) * t) * k], h: h + heather * 0.25, r: 0.97, m: 0 };
  }, 1.7, 'wool_rug_ribbed');
}

/** stoneware: iron speckle, the glaze breaking thinner and thicker, faint throwing rings round the pot */
function craftStonewareTex(colour: number, speck: number, seed: number, rough: number, name: string): Recipe {
  const C = hex(colour), S = hex(speck);
  return recipe(512, T_GLAZE, (u, v) => {
    const s = fbm(u, v, 80, 80, 2, seed), dot = c01((s - 0.7) * 6);
    const pool = fbm(u, v, 3, 5, 3, seed + 2);
    const ring = 0.5 + 0.5 * Math.sin((v * 22 + fbm(u, v, 2, 2, 2, seed + 3) * 0.8) * Math.PI * 2);
    const k = 0.96 + 0.1 * (pool - 0.5) - 0.014 * ring;
    return { c: [(C[0] + (S[0] - C[0]) * dot) * k, (C[1] + (S[1] - C[1]) * dot) * k, (C[2] + (S[2] - C[2]) * dot) * k], h: ring * 0.16 + s * 0.1, r: rough + 0.16 * (pool - 0.5) + dot * 0.2, m: 0 };
  }, 0.7, name);
}

/** the fore-edge of a book: fine lines of pages */
function craftPagesTex(): Recipe {
  return recipe(128, 0.012, (u, v) => {
    const l = 0.5 + 0.5 * Math.sin(v * Math.PI * 2 * 16), n = fbm(u, v, 3, 32, 2, 5);
    const k = 0.9 + 0.07 * l + 0.05 * (n - 0.5);
    return { c: [0.93 * k, 0.9 * k, 0.83 * k], h: l, r: 0.9, m: 0 };
  }, 1.2, 'book_pages');
}

/** older institutional brick, muted: brown-red stretcher bond, weathered, on recessed grey mortar (230 × 76 mm bricks, 10 mm joints) */
function siteMutedBrick(size: number): Recipe {
  const nx = 4, ny = 12, B = hex(0x7a5244), Bd = hex(0x5a3b31), Bl = hex(0x8f6a5a), Mo = hex(0xa9a397);
  const h1 = (a: number, b: number, sd: number) => { const v = Math.sin(a * 127.1 + b * 311.7 + sd * 74.7) * 43758.5453; return v - Math.floor(v); };
  return recipe(size, 0.96, (u, v) => {
    const row = Math.floor(v * ny), fy = v * ny - row, xx = u * nx + (row % 2 ? 0.5 : 0), col = Math.floor(xx), fx = xx - col;
    const jx = 0.01 / 0.24, jy = 0.01 / 0.08, sand = fbm(u, v, 128, 128, 2, 41), grime = fbm(u, v, 3, 3, 3, 42);
    if (fx < jx || fy < jy) { const k = 0.82 + sand * 0.15; return { c: [Mo[0] * k, Mo[1] * k, Mo[2] * k], h: 0.05 + sand * 0.1, r: 0.96, m: 0, o: 0.65 }; }
    const id = h1(((col % nx) + nx) % nx, row, 7), base = id < 0.3 ? Bd : id > 0.78 ? Bl : B;
    const k = (0.84 + sand * 0.2) * (0.9 + (grime - 0.5) * 0.25);
    const t = h1(row, col, 9) * 0.35;
    return { c: [mix(base[0], Mo[0], t * 0.3) * k, mix(base[1], Mo[1], t * 0.3) * k, mix(base[2], Mo[2], t * 0.3) * k], h: 0.75 + sand * 0.15, r: 0.88 + sand * 0.08, m: 0 };
  }, 2.4, 'context_brick');
}

// --- an opened building (twin/dressTex.ts) ---

const sat = clamp01;
const h1 = (a: number, b: number, s: number) => { const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };

/** standing seam: two 500 mm trays a tile, a 25 mm upstand seam between them, a faint swage, oil-canning and satin roll marks.
 *  Seams run along V (down the slope, see the roof UVs in dressModel.ts). Greyscale: the colour comes from the material. */
function dressStandingSeam(size: number): Recipe {
  return recipe(size, 1.0, (u, v) => {
    const t = (u * 2) % 1;                       // across one tray, 0..1
    const seam = Math.exp(-(((t - 0.0) * 40) ** 2)) + Math.exp(-(((t - 1.0) * 40) ** 2));
    const swage = 0.25 * (Math.exp(-(((t - 0.33) * 90) ** 2)) + Math.exp(-(((t - 0.67) * 90) ** 2)));
    const can = fbm(u, v, 2, 3, 3, 401) - 0.5;      // oil canning: broad, soft
    const roll = fbm(u, v, 2, 160, 2, 402) - 0.5;   // fine roll marks along the sheet
    const k = 0.9 + can * 0.05 + roll * 0.03 - seam * 0.06;
    return { c: [k, k, k * 1.005], h: seam * 1.0 + swage + can * 0.15, r: 0.42 + roll * 0.06 + can * 0.05 + seam * 0.05, m: 0.55 };
  }, 4, 'standing_seam');
}

/** clay brick, stretcher bond: 230 × 86 mm bricks on 10 mm recessed mortar joints (240 × 96 mm a brick and joint),
 *  brick-to-brick colour drift and fire flash. 0.96 m a tile: four bricks across, ten courses up. */
function dressBrick(size: number): Recipe {
  const tile = 0.96, nx = 4, ny = 10, B = hex(0x9a5a44), Bd = hex(0x6e3a2c), Bl = hex(0xb8775a), Mo = hex(0xbdb5a8);
  return recipe(size, tile, (u, v) => {
    const row = Math.floor(v * ny), fy = v * ny - row, xx = u * nx + (row % 2 ? 0.5 : 0), col = Math.floor(xx), fx = xx - col;
    const jx = 0.01 / 0.24, jy = 0.01 / 0.096;
    const sand = fbm(u, v, 128, 128, 2, 31), mot = fbm(u, v, 12, 12, 3, 32);
    if (fx < jx || fy < jy) { const k = 0.9 + sand * 0.15; return { c: [Mo[0] * k, Mo[1] * k, Mo[2] * k], h: 0.05 + sand * 0.1, r: 0.95, m: 0, o: 0.7 }; }
    const id = h1(((col % nx) + nx) % nx, row, 7), id2 = h1(row, ((col % nx) + nx) % nx, 9);
    const base = id < 0.25 ? Bd : id > 0.8 ? Bl : B, t = sat(id2 * 0.6 + (mot - 0.5) * 0.6);
    const flash = Math.max(0, fbm(u, v, 6, 6, 2, 33) - 0.6) * 1.6;
    const edge = Math.min(fx - jx, 1 - fx, (fy - jy) * 0.4, (1 - fy) * 0.4), arris = 1 - 0.14 * Math.max(0, 0.05 - edge) / 0.05;
    const k = (0.86 + sand * 0.22 - flash * 0.25) * arris;
    return { c: [mix(base[0], Bd[0], t * 0.4) * k, mix(base[1], Bd[1], t * 0.4) * k, mix(base[2], Bd[2], t * 0.4) * k], h: 0.75 + sand * 0.15 + (mot - 0.5) * 0.1 - (1 - arris) * 2, r: 0.86 + sand * 0.08, m: 0 };
  }, 2.6, 'clay_brick');
}

/** herringbone clay pavers, 200 × 100 mm (90° herringbone), sanded joints, each paver its own shade. 0.8 m a tile. */
function dressHerringbone(size: number): Recipe {
  const tile = 0.8, n = 8, P = hex(0xa58e78), Pd = hex(0x7d6552), Pl = hex(0xc0a68c), J = hex(0x8a8170);
  return recipe(size, tile, (u, v) => {
    // cells of one paver width; cells with (i − j) mod 4 = 0, 1 are the two halves of a paver lying along x, cells with 3
    // (below) and 2 (above) the halves of one standing along z: the staircase of the herringbone
    const X = u * n, Y = v * n, i = Math.floor(X), j = Math.floor(Y), fx = X - i, fy = Y - j, d = (((i - j) % 4) + 4) % 4;
    let bx: number, by: number, id: number;
    if (d === 0) { bx = fx / 2; by = fy; id = h1(((i % n) + n) % n, j, 13); }
    else if (d === 1) { bx = 0.5 + fx / 2; by = fy; id = h1((((i - 1) % n) + n) % n, j, 13); }
    else if (d === 3) { bx = fx; by = fy / 2; id = h1(i, j, 17); }
    else { bx = fx; by = 0.5 + fy / 2; id = h1(i, ((j - 1) % n + n) % n, 17); }
    const long = d < 2, ja = 0.012 / (long ? 0.2 : 0.1), jb = 0.012 / (long ? 0.1 : 0.2);
    const ea = Math.min(bx, 1 - bx) / ja, eb = Math.min(by, 1 - by) / jb, e = Math.min(ea, eb);
    const grain = fbm(u, v, 96, 96, 2, 51), mot = fbm(u, v, 5, 5, 3, 52);
    if (e < 0.5) { const k = 0.85 + grain * 0.2; return { c: [J[0] * k, J[1] * k, J[2] * k], h: 0.02 + grain * 0.08, r: 0.97, m: 0, o: 0.72 }; }
    const base = id < 0.3 ? Pd : id > 0.75 ? Pl : P, bev = Math.min(1, (e - 0.5) / 2.5), k = (0.84 + grain * 0.18 + (mot - 0.5) * 0.12) * (0.9 + 0.1 * bev);
    return { c: [base[0] * k, base[1] * k, base[2] * k], h: 0.6 + 0.3 * bev + grain * 0.1, r: 0.84 + grain * 0.08 - (mot - 0.5) * 0.05, m: 0 };
  }, 2.4, 'herringbone_pavers');
}

/** a fine sand-float render: sand grain, faint trowel arcs, soft weathering. Greyscale near white. */
function dressRender(size: number): Recipe {
  return recipe(size, 1.4, (u, v) => {
    const sand = fbm(u, v, 220, 220, 2, 61), fine = fbm(u, v, 60, 60, 2, 62), arcs = fbm(u, v, 9, 9, 3, 63), stain = fbm(u, v, 2, 4, 3, 64);
    const k = 0.93 + (sand - 0.5) * 0.1 + (arcs - 0.5) * 0.08 + (fine - 0.5) * 0.04 - Math.max(0, stain - 0.58) * 0.16;
    return { c: [k, k * 0.995, k * 0.985], h: sand * 0.5 + fine * 0.25 + arcs * 0.2, r: 0.9 + (sand - 0.5) * 0.06, m: 0 };
  }, 1.1, 'render_sand_float');
}

/** bark mulch under planting: chips in warm browns, darker soil between */
function dressMulch(size: number): Recipe {
  return recipe(size, 1.2, (u, v) => {
    const chips = fbm(u, v, 40, 40, 3, 71), cells = fbm(u, v, 22, 22, 2, 72), dark = fbm(u, v, 6, 6, 3, 73);
    const chip = chips > 0.5, k = chip ? 0.75 + (chips - 0.5) * 1.2 : 0.4 + cells * 0.2;
    return { c: [0.36 * k + 0.02, 0.26 * k, 0.18 * k * (0.9 + dark * 0.2)], h: chip ? chips : 0.1 + cells * 0.1, r: 0.93, m: 0, o: chip ? 1 : 0.7 };
  }, 2.2, 'bark_mulch');
}

/** stone flags: random rectangles of honed basalt-grey stone with fine pitting */
function dressStoneFlags(size: number): Recipe {
  const S = hex(0xb7b0a4);
  return recipe(size, 1.2, (u, v) => {
    const row = Math.floor(v * 3), fy = v * 3 - row, off = h1(row, 1, 5) * 0.5, xx = u * 2 + off, col = Math.floor(xx), fx = xx - col;
    const joint = fx < 0.008 || fy < 0.012;
    const pit = fbm(u, v, 120, 120, 2, 81), mot = fbm(u, v, 4, 4, 3, 82), id = h1(col, row, 3);
    if (joint) return { c: [0.42, 0.4, 0.37], h: 0, r: 0.95, m: 0, o: 0.7 };
    const k = 0.88 + (id - 0.5) * 0.14 + (mot - 0.5) * 0.1 + (pit - 0.5) * 0.06;
    return { c: [S[0] * k, S[1] * k, S[2] * k], h: 0.7 + pit * 0.2, r: 0.7 + (pit - 0.5) * 0.15, m: 0 };
  }, 1.4, 'stone_flags');
}

// --- fittings (twin/furniture.ts) ---

function fitMarble(size: number, o: { base: number; vein: number; seed: number; name: string }): Recipe {
  const B = hex(o.base);
  const Vn = hex(o.vein);
  return recipe(
    size,
    1.2,
    (u, v) => {
      const w = fbm(u, v, 3, 3, 5, o.seed);
      const veins = Math.abs(Math.sin((u * 2 + v * 3 + w * 3.2) * Math.PI * 2));
      const t = Math.pow(1 - veins, 14) * 0.85 + Math.pow(1 - veins, 60) * 0.15;
      const cloud = 0.94 + 0.06 * fbm(u, v, 8, 8, 3, o.seed + 4);
      return { c: [mix(B[0], Vn[0], t) * cloud, mix(B[1], Vn[1], t) * cloud, mix(B[2], Vn[2], t) * cloud], h: 0.5, r: 0.12 + 0.05 * w, m: 0 };
    },
    0.4,
    o.name,
  );
}

function fitTerrazzo(size: number, seed: number): Recipe {
  return recipe(
    size,
    0.45,
    (u, v) => {
      const cell = Math.max(fbm(u, v, 70, 70, 1, seed), fbm(u + 0.37, v + 0.11, 110, 110, 1, seed + 3) * 0.97);
      const chip = cell > 0.72 ? 1 : 0;
      const tint = fbm(u, v, 70, 70, 1, seed + 9);
      const base: [number, number, number] = [0.9, 0.88, 0.84];
      const c: [number, number, number] = chip ? (tint > 0.5 ? [0.55, 0.42, 0.4] : [0.35, 0.33, 0.32]) : base;
      return { c, h: chip ? 0.6 : 0.5, r: 0.25, m: 0 };
    },
    0.6,
    'terrazzo',
  );
}

function fitPlanks(size: number, o: { light: number; dark: number; seed: number; name: string }): Recipe {
  const L = hex(o.light);
  const D = hex(o.dark);
  const rows = 12;
  return recipe(
    size,
    rows * 0.18,
    (u, v) => {
      const r = Math.floor(v * rows);
      const off = ((r * 0.37) % 1 + 1) % 1;
      const along = (u + off) % 1;
      const segL = 0.5;
      const seg = Math.floor(along / segL);
      const fv = v * rows - r;
      const fu = (along % segL) / segL;
      const seam = fv < 0.018 || fu < 0.003;
      // each board its own tone, as real engineered oak is laid from mixed boards
      const tone = fbm(r * 0.37 + seg * 0.11, r * 0.53, 1, 1, 1, o.seed + 77) - 0.5;
      const g = fbm(u, v, 12, 96, 4, o.seed + r * 7 + seg * 13);
      const t = Math.min(1, Math.max(0, 0.45 + 0.6 * (g - 0.5) + 0.25 * (fbm(u, v, 2, 6, 2, o.seed + r) - 0.5)));
      const k = (seam ? 0.6 : 1) * (1 + tone * 0.18);
      return { c: [mix(L[0], D[0], t) * k, mix(L[1], D[1], t) * k, mix(L[2], D[2], t) * k], h: seam ? 0 : 0.7 + g * 0.08, r: seam ? 0.8 : 0.48 + 0.12 * g, m: 0, o: seam ? 0.7 : 1 };
    },
    1.6,
    o.name,
  );
}

function fitTiles(size: number, o: { colour: number; grout: number; n: number; tile: number; name: string; gloss?: number }): Recipe {
  const C = hex(o.colour);
  const G = hex(o.grout);
  return recipe(
    size,
    o.tile,
    (u, v) => {
      const fu = (u * o.n) % 1;
      const fv = (v * o.n) % 1;
      const gr = 0.03;
      const grout = fu < gr || fv < gr;
      const n = fbm(u, v, 16, 16, 3, 5);
      return grout ? { c: G, h: 0, r: 0.9, m: 0 } : { c: [C[0] * (0.97 + 0.05 * n), C[1] * (0.97 + 0.05 * n), C[2] * (0.97 + 0.05 * n)], h: 0.8, r: o.gloss ? 0.08 : 0.35, m: 0 };
    },
    2,
    o.name,
  );
}

/** interior wall paint on plasterboard: flat, faintly mottled, low sheen (no brush streaks) */
function fitPlasterPaint(size: number, colour: number, seed: number): Recipe {
  const C = hex(colour);
  return recipe(
    size,
    2.4,
    (u, v) => {
      const n = fbm(u, v, 5, 5, 4, seed);
      const f = fbm(u, v, 96, 96, 2, seed + 3);
      const k = 0.982 + 0.024 * n + 0.01 * (f - 0.5);
      return { c: [C[0] * k, C[1] * k, C[2] * k], h: 0.5 + 0.2 * f, r: 0.84 + 0.08 * n, m: 0 };
    },
    0.08,
    'plaster_paint',
  );
}

/** ribbed metal cladding: 25 mm ribs at 300 mm centres, painted */
function fitRibbedMetal(size: number, colour: number): Recipe {
  const C = hex(colour);
  return recipe(
    size,
    0.6,
    (u, v) => {
      const f = (u * 2) % 1;
      const rib = Math.max(0, 1 - Math.abs(f - 0.5) / 0.045);
      const n = fbm(u, v, 4, 64, 2, 31);
      const k = 0.95 + 0.06 * n;
      return { c: [C[0] * k, C[1] * k, C[2] * k], h: rib * 1.2, r: 0.38 + 0.05 * n, m: 0.15 };
    },
    3,
    'ribbed_metal_cladding',
  );
}

export const recipes = { wood, metal, castIron, linen, woolHerringbone, woolPile, paint, grille, plastic, galvanised, weatherboardPaint, concrete, weatheredWood, ticking, wireMesh, matsShiplap, matsConcrete, matsLawn, matsGravel, landMulchSet, landPathSet, landPalingSet, landWeatherboardSet, landPaintedBrickSet, landConcreteTileSet, craftBoucleTex, craftLinenTex, craftRugTex, craftStonewareTex, craftPagesTex, siteMutedBrick, dressStandingSeam, dressBrick, dressHerringbone, dressRender, dressMulch, dressStoneFlags, fitMarble, fitTerrazzo, fitPlanks, fitTiles, fitPlasterPaint, fitRibbedMetal };
