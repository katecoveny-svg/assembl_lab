// The plan as somebody asking about it sees it: rooms, decks and the doors between them, on the same axes as the model. Nothing in here draws anything.
import type { Rect } from './floorsun.ts';

export interface Room { name: string; at: Rect; y: number }
export interface Deck { name: string; at: Rect; y: number; /** its corners, [x, z] */ outline: [number, number][] }
/** a way through a wall: its middle, which way the wall runs there, how wide it is, and the rooms on its two sides (-1: out of doors) */
export interface Door { name: string; x: number; z: number; along: 'x' | 'z'; wide: number; rooms: [number, number]; outside: boolean; /** glass down to the floor: nothing goes with its back to it, but nobody walks through it either */ pane?: boolean }
export interface Layout { rooms: Room[]; decks: Deck[]; doors: Door[] }

interface Opening { kind: string; name?: string; a: number; b: number; sill?: number }
interface Side { axis: 'x' | 'z'; at: number; from: number; to: number; openings?: Opening[] }
interface Level { walls: Side[]; partitions?: Side[]; rooms?: { name: string; u: number; v: number; w: number; d: number }[]; decks?: { name?: string; u0: number; u1: number; v0: number; v1: number; drop?: number; poly?: [number, number][] }[] }
export interface PlanBuilding { origin: [number, number]; floorLevel?: number; levels: Level[] }

const holds = (r: Rect, x: number, z: number, by = 0) => x > r[0] - by && x < r[2] + by && z > r[1] - by && z < r[3] + by;
/** which room a place is in, or the nearest to it within `by` metres, or -1 */
export function roomAt(rooms: Room[], x: number, z: number, by = 0): number {
  let got = rooms.findIndex((r) => holds(r.at, x, z)), least = by; if (got >= 0) return got;
  rooms.forEach((r, i) => { const d = Math.hypot(Math.max(r.at[0] - x, 0, x - r.at[2]), Math.max(r.at[1] - z, 0, z - r.at[3])); if (d < least) { least = d; got = i; } }); return got;
}
/** pairs of rooms with no wall between them: their edges meet, where a wall would keep them apart by its thickness */
export function joined(rooms: Room[]): [number, number][] {
  const out: [number, number][] = []; for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) {
    const a = rooms[i].at, b = rooms[j].at, x = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), z = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); if ((Math.abs(z) < 0.05 && x > 0.6) || (Math.abs(x) < 0.05 && z > 0.6)) out.push([i, j]);
  } return out;
}

export function layoutOf(buildings: PlanBuilding[]): Layout {
  const out: Layout = { rooms: [], decks: [], doors: [] };
  for (const b of buildings) {
    const L = b.levels?.[0], [ox, oz] = b.origin ?? [0, 0], y = b.floorLevel ?? 0; if (!L?.walls?.length) continue;
    for (const r of L.rooms ?? []) if (r.w > 0.3 && r.d > 0.3) out.rooms.push({ name: r.name, at: [ox + r.u, oz + r.v, ox + r.u + r.w, oz + r.v + r.d], y });
    for (const d of L.decks ?? []) { const outline = (d.poly ?? [[d.u0, d.v0], [d.u1, d.v0], [d.u1, d.v1], [d.u0, d.v1]]).map(([u, v]) => [ox + u, oz + v] as [number, number]); out.decks.push({ name: d.name ?? 'Deck', at: [ox + d.u0, oz + d.v0, ox + d.u1, oz + d.v1], y: y - (d.drop ?? 0.05), outline }); }
    for (const [sides, outside] of [[L.walls, true], [L.partitions ?? [], false]] as [Side[], boolean][]) for (const w of sides) for (const o of w.openings ?? []) {
      const pane = o.kind === 'window'; if (!/door|opening|window/.test(o.kind) || (o.sill ?? 0) > (pane ? 0.45 : 0.2)) continue; const mid = (o.a + o.b) / 2, x = ox + (w.axis === 'x' ? mid : w.at), z = oz + (w.axis === 'x' ? w.at : mid), dx = w.axis === 'x' ? 0 : 0.45, dz = w.axis === 'x' ? 0.45 : 0;
      out.doors.push({ name: o.name ?? 'Door', x, z, along: w.axis, wide: o.b - o.a, rooms: outside ? [roomAt(out.rooms, x - dx, z - dz), roomAt(out.rooms, x + dx, z + dz)] : [roomAt(out.rooms, x - dx, z - dz, 0.5), roomAt(out.rooms, x + dx, z + dz, 0.5)], outside, ...(pane ? { pane } : {}) });
    }
  }
  return out;
}

/** the doors to go through to get from one room to another, in order; null where there is no way. `open`: pairs of rooms with nothing between them */
export function way(L: Layout, from: number, to: number, open = joined(L.rooms)): { door?: Door; to: number }[] | null {
  if (from === to) return []; const came = new Map<number, { from: number; door?: Door }>([[from, { from: -1 }]]), next = [from];
  while (next.length) {
    const r = next.shift()!; if (r === to) break;
    for (const d of L.doors) { if (d.outside || d.pane || !d.rooms.includes(r)) continue; const s = d.rooms[0] === r ? d.rooms[1] : d.rooms[0]; if (s >= 0 && !came.has(s)) { came.set(s, { from: r, door: d }); next.push(s); } }
    for (const [a, b] of open) { const s = a === r ? b : b === r ? a : -1; if (s >= 0 && !came.has(s)) { came.set(s, { from: r }); next.push(s); } }
  }
  if (!came.has(to)) return null; const out: { door?: Door; to: number }[] = []; for (let r = to; r !== from; r = came.get(r)!.from) out.unshift({ door: came.get(r)!.door, to: r }); return out;
}
