// Generic, procedural pattern motifs for the optional cultural-pattern layers (glass frit, interior wall band, ceiling, carpet).
//
// These are NOT copies of anyone's artwork and are not cultural designs: they are three plain geometric rhythms, named for the
// kinds of motif a practice's brief may ask for (waves, a zigzag of teeth, scattered stars), drawn from arithmetic alone so
// they are the same on every machine and can be tested in Node. Final designs come from the architect and the practice's
// kaupapa Maori advisors; nothing here stands in for them.
//
// Pure module: no three.js, no browser. mask(id, u, v) is a tile of 1 x 1, repeating, returning coverage 0..1.

export type MotifId = 'ngaru' | 'mangopare' | 'purapura';
export const MOTIFS: { id: MotifId; label: string; plain: string }[] = [
  { id: 'ngaru', label: 'Ngaru (waves)', plain: 'rows of gentle waves' },
  { id: 'mangopare', label: 'Mangōpare (zigzag teeth)', plain: 'facing rows of triangles' },
  { id: 'purapura', label: 'Purapura whetū (scattered stars)', plain: 'four-pointed stars, scattered on a grid' },
];
export const isMotif = (s: unknown): s is MotifId => MOTIFS.some((m) => m.id === s);
/** shown wherever a pattern is offered */
export const PATTERN_LABEL = 'illustrative pattern from the presentation set’s intent — final designs come from the architect and the practice’s kaupapa Māori advisors';

const fract = (x: number) => x - Math.floor(x);
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x: number, y: number) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
const soft = 0.035;

/** 1 where the motif is drawn, 0 where it is not, softened at the edges; u and v repeat every 1 */
export function mask(id: MotifId, u: number, v: number): number {
  const x = fract(u), y = fract(v);
  if (id === 'ngaru') {
    // three wavy lines per tile, each a sine of two waves across, drawn as a line of constant weight
    const rows = 3, s = y * rows, f = fract(s) - 0.5, wave = 0.2 * Math.sin(2 * Math.PI * (x * 2 + Math.floor(s) * 0.25));
    return 1 - sstep(0.07 - soft, 0.07 + soft, Math.abs(f - wave));
  }
  if (id === 'mangopare') {
    // two rows of triangles, the second row turned over so they face one another
    const row = Math.floor(y * 2), t = fract(y * 2), peak = 1 - Math.abs(fract(x * 3) * 2 - 1);   // peak: 0 between teeth, 1 at a tip
    const h = row % 2 === 0 ? t : 1 - t, edge = peak * 0.9;
    return 1 - sstep(edge - soft, edge + soft, h);
  }
  // purapura: a 4 x 4 grid, a star in each cell at a steady jitter and size; a star is |a|^0.6 + |b|^0.6 < r^0.6
  const n = 4, cx = Math.floor(x * n), cy = Math.floor(y * n);
  const jx = (hash(cx, cy) - 0.5) * 0.3, jy = (hash(cy + 7.3, cx + 1.9) - 0.5) * 0.3, r = 0.2 + hash(cx + 3.1, cy + 5.7) * 0.14;
  const a = Math.abs(fract(x * n) - 0.5 - jx), b = Math.abs(fract(y * n) - 0.5 - jy);
  const d = Math.pow(a, 0.6) + Math.pow(b, 0.6), lim = Math.pow(r, 0.6);
  return 1 - sstep(lim - 0.05, lim + 0.05, d);
}
