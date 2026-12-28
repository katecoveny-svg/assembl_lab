// Whether something goes in a room, and where it is best put: tried in every place, both ways round, against what already stands there, with room left to
// get past it and nothing in front of a door. A table wants to be walked round; a bed or a sofa wants a wall at its back.
import type { Grid, Rect } from './floorsun.ts';
import type { Door, Layout } from './layout.ts';

/** along, across and how tall; how much clear floor it wants at its long sides and at its ends; `wall`: it stands with one long side to a wall */
export interface Want { w: number; d: number; h: number; sides: number; ends: number; wall?: boolean }
/** where it goes: its middle, how far it is turned (radians, about the vertical), and the clear floor in front of it, behind it, and at its two ends */
export interface Place { x: number; z: number; turn: number; gaps: [front: number, back: number, left: number, right: number]; /** the least of those that matter */ room: number }

/** the floor in front of each way into a room, which has to be kept clear */
export function doorways(L: Layout, i: number, deep = 0.85): Rect[] {
  const r = L.rooms[i].at; return L.doors.filter((d) => !d.pane && d.rooms.includes(i)).map((d: Door) => { const w = d.wide / 2, far = d.wide > 1.6 ? deep * 0.7 : deep; if (d.along === 'x') { const low = Math.abs(d.z - r[1]) < Math.abs(d.z - r[3]); return [d.x - w, low ? r[1] - 1 : r[3] - far, d.x + w, low ? r[1] + far : r[3] + 1]; } const low = Math.abs(d.x - r[0]) < Math.abs(d.x - r[2]); return [low ? r[0] - 1 : r[2] - far, d.z - w, low ? r[0] + far : r[2] + 1, d.z + w]; });
}
/** the stretches of a room's walls that are open or glass to the floor: [side (0 low x, 1 high x, 2 low z, 3 high z), from, to] */
export function openings(L: Layout, i: number): [number, number, number][] { const r = L.rooms[i].at; return L.doors.filter((d) => d.rooms.includes(i)).map((d) => (d.along === 'x' ? [Math.abs(d.z - r[1]) < Math.abs(d.z - r[3]) ? 2 : 3, d.x - d.wide / 2, d.x + d.wide / 2] : [Math.abs(d.x - r[0]) < Math.abs(d.x - r[2]) ? 0 : 1, d.z - d.wide / 2, d.z + d.wide / 2]) as [number, number, number]); }

export function place(g: Grid, want: Want, keep: Rect[] = [], open: [number, number, number][] = []): Place | null {
  const { w: W, h: H, cell } = g, taken = (i: number, j: number) => { const k = j * W + i; return !g.on[k] || g.clear[k] < want.h + 0.03; }, kept = (i: number, j: number) => { const x = g.x0 + (i + 0.5) * cell, z = g.z0 + (j + 0.5) * cell; return keep.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3]); };
  // how many squares are taken in any oblong of floor, from four sums; and how many are in somebody's way in, which can be walked over but not stood on
  const sums = (full: (i: number, j: number) => boolean) => { const s = new Int32Array((W + 1) * (H + 1)); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) s[(j + 1) * (W + 1) + i + 1] = s[j * (W + 1) + i + 1] + s[(j + 1) * (W + 1) + i] - s[j * (W + 1) + i] + (full(i, j) ? 1 : 0); return s; }, sum = sums(taken), ways = sums(kept);
  const none = (s: Int32Array, a: number, b: number, c: number, d: number) => s[d * (W + 1) + c] - s[b * (W + 1) + c] - s[d * (W + 1) + a] + s[b * (W + 1) + a] === 0, clear = (a: number, b: number, c: number, d: number) => a >= 0 && b >= 0 && c <= W && d <= H && a < c && b < d && none(sum, a, b, c, d);
  const far = Math.round(2.4 / cell), out = (a: number, b: number, c: number, d: number, dx: number, dz: number) => { let n = 0; while (n < far && (dx < 0 ? clear(a - n - 1, b, a - n, d) : dx > 0 ? clear(c + n, b, c + n + 1, d) : dz < 0 ? clear(a, b - n - 1, c, b - n) : clear(a, d + n, c, d + n + 1))) n++; return n * cell; };
  let best: Place | null = null, most = -1e9; const try_ = (a: number, b: number, nw: number, nh: number, turn: number) => {
    const c = a + nw, d = b + nh; if (!clear(a, b, c, d) || !none(ways, a, b, c, d)) return; const lx = out(a, b, c, d, -1, 0), hx = out(a, b, c, d, 1, 0), lz = out(a, b, c, d, 0, -1), hz = out(a, b, c, d, 0, 1), x = g.x0 + ((a + c) / 2) * cell, z = g.z0 + ((b + d) / 2) * cell;
    // [front, back, left, right] with its back to the low z when it is not turned
    const t = Math.round(turn / (Math.PI / 2)), gaps = (t === 0 ? [hz, lz, lx, hx] : t === 2 ? [lz, hz, hx, lx] : t === 1 ? [hx, lx, hz, lz] : [lx, hx, lz, hz]) as [number, number, number, number], [front, back, left, right] = gaps; let room: number, worth: number;
    if (want.wall) { if (back > 0.09 || front < want.sides || Math.max(left, right) < want.ends) return; room = want.ends > 0 ? Math.min(front, Math.max(left, right)) : front; worth = Math.min(front, 1.6) + Math.min(left, right, 0.9) * 0.9 + Math.min(Math.max(left, right), 1) * 0.3 - Math.abs(left - right) * 0.12; }
    else { const side = Math.min(front, back), end = Math.min(left, right); if (side < want.sides || end < Math.min(want.ends, 0.05) || Math.max(left, right) < want.ends) return; room = Math.min(side, end >= want.ends ? end : Math.max(left, right)); worth = Math.min(side, 1.3) * 1.6 + Math.min(end, 1.2) * 1.1 - Math.abs(front - back) * 0.14 - Math.abs(left - right) * 0.1; }
    if (worth > most) { most = worth; best = { x, z, turn: t === 3 ? -Math.PI / 2 : turn, gaps, room }; }
  };
  const n = (v: number) => Math.max(1, Math.ceil(v / cell - 0.02)), nw = n(want.w), nd = n(want.d);
  // (things stand off a wall by the depth of a skirting)
  if (want.wall) {
    const at = (side: number, from: number, to: number) => open.some(([s, a, b]) => s === side && b > from + 0.02 && a < to - 0.02);
    for (let i = 0; i + nw <= W; i++) { const a = g.x0 + i * cell, b = a + nw * cell; if (!at(2, a, b)) try_(i, 1, nw, nd, 0); if (!at(3, a, b)) try_(i, H - nd - 1, nw, nd, Math.PI); }
    for (let j = 0; j + nw <= H; j++) { const a = g.z0 + j * cell, b = a + nw * cell; if (!at(0, a, b)) try_(1, j, nd, nw, Math.PI / 2); if (!at(1, a, b)) try_(W - nd - 1, j, nd, nw, (3 * Math.PI) / 2); }
  } else for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { try_(i, j, nw, nd, 0); try_(i, j, nd, nw, Math.PI / 2); }
  return best;
}
/** the longest of a thing that would go in, to the nearest 10 cm, between `least` and what was asked for */
export function longest(g: Grid, want: Want, least: number, keep: Rect[], open: [number, number, number][]): number | null { for (let w = Math.floor(want.w * 10 - 0.5) / 10; w >= least - 1e-6; w -= 0.1) if (place(g, { ...want, w }, keep, open)) return Math.round(w * 10) / 10; return null; }
