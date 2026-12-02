// Which side of an opened model is its main front, free of three.js so it can be tested on its own.
//
// The opening view should look at the front, not the back: the largest glazed façade, or failing that the entry. Each glazed or
// door surface (sampled from the model's triangles) votes with its area for the way it faces; the votes go into 16 compass-style
// bins, and the bin (with its two neighbours) holding the most glass wins. A door counts for a few square metres of glass, so a
// solid wall with the entry in it still has a front. Facing is made outward: a surface whose normal points at the building's
// middle is turned round (glass is often drawn double-sided with either normal).

export interface FrontSample {
  /** where the surface is, on the ground (x, z) */
  x: number; z: number;
  /** which way it faces, on the ground (need not be unit) */
  nx: number; nz: number;
  /** its area in m², or a weight */
  area: number;
  kind: 'glass' | 'door';
}
export interface Front { x: number; z: number; from: 'glass' | 'door'; share: number }

const BINS = 16;
export function frontDirection(samples: FrontSample[], centre: { x: number; z: number }, doorArea = 3): Front | null {
  const sum = new Float64Array(BINS), gx = new Float64Array(BINS), gz = new Float64Array(BINS), door = new Float64Array(BINS);
  let total = 0;
  for (const s of samples) {
    let nx = s.nx, nz = s.nz;
    const l = Math.hypot(nx, nz);
    if (l < 1e-6 || !(s.area > 0)) continue;
    nx /= l; nz /= l;
    if (nx * (s.x - centre.x) + nz * (s.z - centre.z) < 0) { nx = -nx; nz = -nz; }
    const bin = Math.floor(((Math.atan2(nz, nx) + Math.PI) / (2 * Math.PI)) * BINS) % BINS, w = s.kind === 'door' ? Math.max(doorArea, 0) : s.area;
    sum[bin] += w; gx[bin] += nx * w; gz[bin] += nz * w; if (s.kind === 'door') door[bin] += w; total += w;
  }
  if (total <= 0) return null;
  let best = -1, bs = 0;
  for (let b = 0; b < BINS; b++) { const sc = sum[b] + 0.5 * (sum[(b + 1) % BINS] + sum[(b + BINS - 1) % BINS]); if (sc > bs) { bs = sc; best = b; } }
  if (best < 0) return null;
  let x = 0, z = 0, glass = 0, dr = 0;
  for (const d of [-1, 0, 1]) { const b = (best + d + BINS) % BINS; x += gx[b]; z += gz[b]; dr += door[b]; glass += sum[b] - door[b]; }
  const l = Math.hypot(x, z);
  if (l < 1e-6) return null;
  return { x: x / l, z: z / l, from: glass > 0 ? 'glass' : 'door', share: bs / total };
}
