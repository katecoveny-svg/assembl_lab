// A house that is asked things. Whatever it says it does as well, in front of you: the sun goes round and leaves its track on the floor, a colour spreads
// and the light in the room follows, a size is marked out where it is, a table is put together in the one place it fits. The figures come from the plan
// and from rays followed through the model (floorsun.ts, trace.ts), never from the picture. What was asked, and how it is put into words, is the page's side.
import * as THREE from 'three/webgpu';
import type { App } from '../app';
import { TracedLight } from './gi';
import { contour, eye, Ink, PAPER, PLUM, runs } from './ink';
import { SunMap } from './sunmap';
import { coated, coatOf, type Coat } from './coat';
import { Figure } from './figure';
import { tape } from './tape';
import { joined, roomAt, way, type Layout, type Room } from './layout';
import { called } from './parts';
import { doorways, longest, openings, place, type Place, type Want } from './fits';
import { scandiMats } from '../editorial';
import { buildLongTable, buildMasterBedroomSuite, buildSculptedBoucleSofa } from '../scandiInteriors';
import type { FloorDay, Grid, Reach, Spot, SunAt } from './floorsun';

export type V3 = [number, number, number];
/** words that belong to a place in the house: how much of them there is to see yet, 0 to 1 */
export interface Tag { key: string; text: string; at: THREE.Vector3; show: number; kind: 'size' | 'hour' | 'spot' }
/** a size to mark: from a to b, on a surface that faces `up` */
export interface Ruler { key: string; text: string; a: V3; b: V3; up: V3 }
/** a floor to ask after: a room by its number, or a deck by the number below -1 (-2 is the first) */
export type Floor = number;
const soft = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10)), out3 = (x: number) => 1 - (1 - Math.max(0, Math.min(1, x))) ** 3, LUM = [0.27, 0.6, 0.13], grey = (c: ArrayLike<number>) => c[0] * LUM[0] + c[1] * LUM[1] + c[2] * LUM[2];

export class Asked {
  on = false; /** the eye holds still, so that a change can be seen for what it is */ steady = false; tags: Tag[] = []; layout: Layout;
  /** the day and the hour being shown */
  md = '12-21'; h = 9; private seq = 0; private wait = new Map<number, (m: any) => void>(); private kept: Record<string, any> = {}; private group = new THREE.Group(); private halo = new Ink(400, PAPER, 0.3, 7); private ink = new Ink(400, PLUM, 0.5, 9); private fine = new Ink(2600); private map: SunMap; private figure: Figure;
  constructor(private app: App) { this.layout = app.built.traced!.layout!; this.group.name = 'asked'; this.map = new SunMap(this.group); this.figure = new Figure(this.group); this.group.add(this.halo.group, this.ink.group, this.fine.group); }
  private send(what: string, m: Record<string, unknown>): Promise<any> { const id = ++this.seq; return new Promise((ok) => { this.wait.set(id, ok); this.app.traced!.tell({ slow: id, what, ...m }); }); }
  private get day() { return document.getElementById('sundate') as HTMLInputElement; }
  /** the day of the year being shown: month and day */
  date(md: string) { this.md = md; const d = this.day; d.value = `${(d.value || '2026').slice(0, 4)}-${md}`; }

  // --- in and out ---------------------------------------------------------------------------------------------------------------------------
  async enter(h: number, md: string) {
    if (this.on) return; const a = this.app, c = a.controls; this.on = true;
    a.traced!.hear = (m) => { if (m.slow === 'all') { const w = [...this.wait.values()]; this.wait.clear(); for (const f of w) f(m); return; } const f = this.wait.get(m.slow); this.wait.delete(m.slow); f?.(m); };
    this.kept = { date: this.day.value, eye: a.camera.position.clone(), look: c.target.clone(), orbit: a.orbitOn, damp: c.enableDamping, min: c.minDistance, max: c.maxPolarAngle }; a.orbitOn = false; c.minDistance = 0.2; c.maxPolarAngle = Math.PI - 0.05;
    this.close(true); a.scene.add(this.group); this.dress(); this.date(md); this.h = h; a.traced!.soft = 0; void this.learn(); await a.dusk(true, h);
  }
  /** a phone's shadow has few squares to go round: while the rooms are what is looked at, all of them go on the house. What stands between it and the sun is still in the way, however far off */
  private close(on: boolean) { const a = this.app as unknown as { phone: boolean; sun: THREE.DirectionalLight; stir: number }, c = a.sun.shadow.camera as THREE.OrthographicCamera; if (!a.phone) return; if (on) this.kept.shadow = c.right; const r = on ? Math.min(c.right, 23) : this.kept.shadow; c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix(); a.stir = 1; }
  /** everything it may need to draw is there to be made ready with the rest */
  ready(on: boolean) { if (on) { this.figure.write('0', 0, -50, 0, 1, 0); this.halo.clear().line(0, -50, 0, 0.1, -50, 0, 0.1).done(); this.ink.clear().line(0, -50, 0, 0.1, -50, 0, 0.1).done(); this.fine.clear().line(0, -50, 0, 0.1, -50, 0, 0.1).done(); const n = 4; this.map.set({ x0: 0, z0: 0, cell: 0.1, w: n, h: n, y: -50, low: new Float32Array(n * n), on: new Uint8Array(n * n).fill(1), spans: new Float32Array(n * n * 6).fill(99), patches: [], size: 1, from: 99, to: -99, most: { hours: 1, at: [0, 0] }, sum: 0 }); } else this.clear(); }
  async leave() {
    if (!this.on) return; const a = this.app, c = a.controls, k = this.kept; this.on = this.steady = false; this.clear(); this.put(null); for (const q of this.away) { q.o.visible = true; q.o.scale.y = q.tall; q.o.updateMatrixWorld(true); } this.away = []; this.fly = this.going = null; this.close(false); this.group.removeFromParent(); this.day.value = k.date; a.orbitOn = false; c.enableDamping = k.damp; c.minDistance = k.min; c.maxPolarAngle = k.max;
    for (const thing of this.painted) { const m = coatOf(thing); if (m) { m.nowOn.value = m.wasOn.value = 0; } this.send('paint', { thing, names: a.partNames, rgb: null, at: [0, 0, 1, 1], y: 0, rooms: [] }).then(() => undefined); } this.painted.clear(); this.keys.clear(); a.traced!.soft = 0; await a.dusk(false); a.wake(2);
  }
  /** nothing marked, nothing written */
  clear() { this.map.drop(); this.figure.drop(); this.trail = false; this.marks = []; this.rules = []; this.tags = []; this.halo.clear().done(); this.ink.clear().done(); this.fine.clear().done(); this.dirty = false; this.app.wake(0.3); }

  // --- the sun over a floor -----------------------------------------------------------------------------------------------------------------
  /** a floor, as the tracer is told of it */
  floor(i: Floor): { at: Room['at']; y: number; within?: [number, number][]; name: string } { if (i < 0) { const d = this.layout.decks[-2 - i]; return { at: d.at, y: d.y, within: d.outline, name: d.name }; } return this.layout.rooms[i]; }
  /** the deck with the most of it, as a floor to ask after; null where there is none */
  get deck(): Floor | null { const all = this.layout.decks; if (!all.length) return null; let best = 0; all.forEach((d, i) => { const s = (q: typeof d) => (q.at[2] - q.at[0]) * (q.at[3] - q.at[1]); if (s(d) > s(all[best])) best = i; }); return -2 - best; }
  /** the sun every quarter of an hour of the day, while it is up */
  suns(step = 0.25): SunAt[] { const out: SunAt[] = []; for (let h = 4; h <= 22; h += step) { const s = this.app.sunFor(h); if (s.alt > 0.8) out.push({ h, v: s.v.toArray() as V3 }); } return out; }
  private days = new Map<string, Promise<FloorDay>>();
  /** the whole day's sun on one floor */
  sun(i: Floor): Promise<FloorDay> { const f = this.floor(i), key = `${this.md} ${i}`; let d = this.days.get(key); if (!d) { const big = (f.at[2] - f.at[0]) * (f.at[3] - f.at[1]) > 34; this.days.set(key, (d = this.send('floor', { at: f.at, y: f.y, within: f.within, cell: big ? 0.07 : 0.04, suns: this.suns() }).then((m) => m.floor))); } return d; }
  /** the day's sun in every room, more roughly */
  async everywhere(): Promise<{ room: number; from: number; to: number; sum: number; size: number; patches: FloorDay['patches'] }[]> { const list = this.layout.rooms.map((r, i) => ({ r, i })).filter(({ r }) => !/wardrobe|robe|closet|cupboard/i.test(r.name)), m = await this.send('floors', { cell: 0.09, suns: this.suns(), list: list.map(({ r }) => ({ at: r.at, y: r.y })) }); return (m.floors ?? []).map((f: any, k: number) => ({ room: list[k].i, ...f })); }

  // --- the hour, moved along ----------------------------------------------------------------------------------------------------------------
  /** the light at some hours of the day being shown, worked out ahead: by day and quarter of an hour */
  private keys = new Map<string, Float32Array>(); private queue: [md: string, quarter: number][] = []; private busy = false; private name = (q: number, md = this.md) => `${md} ${q}`;
  /** has the light worked out for these hours, the first of them first */
  want(hours: number[]) { this.queue = [...new Set(hours.map((h) => Math.round(h * 4)))].filter((q) => !this.keys.has(this.name(q))).map((q) => [this.md, q]); void this.pump(); }
  private async pump() {
    if (this.busy) return; this.busy = true;
    while (this.queue.length && this.on) { const [md, q] = this.queue.shift()!, key = this.name(q, md); if (this.keys.has(key)) continue; let L = this.app.lightsAt(q / 4, md); for (let i = 0; !L && i < 40; i++) { if (!this.year.length) this.app.sunAt(q / 4); await new Promise((r) => setTimeout(r, 60)); L = this.app.lightsAt(q / 4, md); } if (!L) continue; const m = await this.send('quick', { lights: L, h: q }); if (m.data && (md === this.md || this.year.some((d) => d.md === md))) { this.keys.set(key, TracedLight.plain(m.data)); if (this.keys.size > 70) this.keys.delete(this.keys.keys().next().value!); this.dirty = true; this.app.wake(0.3); } }
    this.busy = false;
  }
  /** how many of these hours are ready */
  have(hours: number[]) { return hours.filter((h) => this.keys.has(this.name(Math.round(h * 4)))).length; }
  /** the light at an hour, from the two worked out nearest to it */
  private between(h: number): Float32Array | null {
    const x = h * 4; let a = -1, b = -1; for (let d = 0; d < 12 && a < 0; d++) if (this.keys.has(this.name(Math.floor(x) - d))) a = Math.floor(x) - d; for (let d = 0; d < 12 && b < 0; d++) if (this.keys.has(this.name(Math.ceil(x) + d))) b = Math.ceil(x) + d; const A = a >= 0 ? this.keys.get(this.name(a))! : null, B = b >= 0 ? this.keys.get(this.name(b))! : null; if (!A || !B || a === b) return A ?? B;
    const k = (x - a) / (b - a), o = new Float32Array(A.length); for (let i = 0; i < o.length; i++) o[i] = A[i] + (B[i] - A[i]) * k; return o;
  }
  /** shows an hour of the day at once: the sun, its shadows, its track, and what light there is for it */
  hour(h: number) { this.h = h; const t = this.app.traced!; if (!this.app.sunAt(h)) return; t.halt(); const v = this.between(h); if (v) t.put(v); if (this.trail) this.map.at(h); this.dirty = true; this.app.wake(0.4); }
  // --- the sun, taken hold of (sun.mjs) ------------------------------------------------------------------------------------------------------
  /** some days of the year, in order, with when the sun is up on each: their light is worked out ahead, at so many hours of the day, and what lies between them is mixed */
  private year: { md: string; from: number; to: number }[] = []; private steps = 9;
  private slot = (d: { from: number; to: number }, k: number) => Math.round((d.from + ((d.to - d.from) * k) / (this.steps - 1)) * 4);
  /** `near`: which of those days is being shown, and how far through it (0 to 1): the nearest to that comes first */
  over(days: { md: string; from: number; to: number }[], near: [day: number, along: number] = [0, 0.3], steps = 9) {
    this.year = days; this.steps = steps; void this.app.skies(); const all: { md: string; q: number; far: number }[] = [];
    days.forEach((d, i) => { for (let k = 0; k < steps; k++) all.push({ md: d.md, q: this.slot(d, k), far: Math.abs(i - near[0]) * 3 + Math.abs(k / (steps - 1) - near[1]) }); });
    this.queue = all.sort((a, b) => a.far - b.far).filter((x) => !this.keys.has(this.name(x.q, x.md))).map((x) => [x.md, x.q]); void this.pump();
  }
  /** how much of that has been done, 0 to 1 */
  get done() { const n = this.year.length * this.steps; let got = 0; for (const d of this.year) for (let k = 0; k < this.steps; k++) if (this.keys.has(this.name(this.slot(d, k), d.md))) got++; return n ? got / n : 0; }
  /** the light `day` along those days and `along` through the day, from the nearest to it that there are */
  private mixed(day: number, along: number): Float32Array | null {
    const D = this.year, n = this.steps - 1, i = Math.max(0, Math.min(D.length - 2, Math.floor(day))), parts: [Float32Array, number][] = [], x = Math.max(0, Math.min(n, along * n));
    for (const [j, w] of [[i, 1 - (day - i)], [i + 1, day - i]] as [number, number][]) {
      if (w < 0.004 || !D[j]) continue; const has = (k: number) => this.keys.get(this.name(this.slot(D[j], k), D[j].md)); let a = Math.floor(x), b = Math.min(n, a + 1), A: Float32Array | undefined, B: Float32Array | undefined;
      while (a >= 0 && !(A = has(a))) a--; while (b <= n && !(B = has(b))) b++; if (!A && !B) continue; if (!A || !B || a === b) { parts.push([(A ?? B)!, w]); continue; } const k = (x - a) / (b - a); parts.push([A, w * (1 - k)], [B, w * k]);
    }
    if (!parts.length) return null; const sum = parts.reduce((s, p) => s + p[1], 0); if (parts.length === 1) return parts[0][0];
    const o = new Float32Array(parts[0][0].length); for (const [v, w] of parts) { const k = w / sum; for (let q = 0; q < o.length; q++) o[q] += v[q] * k; } return o;
  }
  /** shows the sun at an hour of a day: itself and its shadows at once, and what light there is for it. False while a sky is still on its way */
  sky(h: number, md: string, day: number, along: number): boolean { if (md !== this.md) this.date(md); this.h = h; const t = this.app.traced!; if (!this.app.sunAt(h)) return false; if (!this.lit) { const v = this.mixed(day, along); if (v) { if (this.dawn) { this.dawn = false; t.soft = 0.7; t.toward(v); } else t.lead(v); } } this.dirty = true; this.app.wake(0.4); return true; }
  /** what is under a place in the picture (0 to 1 across and down), and how much of the sun gets to it from each of these places in the sky, three numbers each */
  async reach(x: number, y: number, suns: Float32Array): Promise<Reach | null> { const a = this.app, p = a.camera.position, v = new THREE.Vector3(x * 2 - 1, 1 - y * 2, 0.5).unproject(a.camera).sub(p).normalize(), m = await this.send('reach', { ray: [p.x, p.y, p.z, v.x, v.y, v.z], suns, names: a.partNames, north: a.built.north ? [a.north.x, a.north.y] : null }); return m.reach ?? null; }
  private going: { a: number; b: number; t: number; secs: number; done: () => void } | null = null;
  /** the day goes by, from one hour to another, over so many seconds */
  run(a: number, b: number, secs: number): Promise<void> { this.going?.done(); return new Promise((done) => { this.going = { a, b, t: 0, secs, done }; }); }
  stop() { this.going?.done(); this.going = null; }
  private turn = 0; /** the lamps are on */ lit = false; /** they were until just now: the day comes up through their light */ private dawn = false; /** how a page wants the eye set, by day and by lamplight: how wide open; how much of a room's own colour it is let off (1 all, 0 none); and how warm the print is; and by day how much wider than outdoors the eye may open before the view is held back */ grade: (Record<'day' | 'lamps', [open: number, used: number, warm: number]> & { view?: number }) | null = null;
  /** stays at an hour: its light is followed all the way, and eased in over what there was */
  async rest(h = this.h) { const me = ++this.turn; this.h = h; this.dawn = this.lit; this.lit = false; this.app.traced!.soft = 0.7; await this.app.dusk(true, h); return me === this.turn; }
  /** the evening, or any hour with the lamps on: `least` of them, whatever the hour */
  async lamps(h: number, least = 0) { const me = ++this.turn; this.h = h; this.lit = true; this.app.traced!.soft = 0.9; await this.app.lampsAt(h, least); return me === this.turn; }
  /** whether a room is one where people turn a light on in the middle of the day */
  async dim(i: number): Promise<boolean> { const r = this.floor(i), v = (await this.send('level', { at: r.at, y: r.y })).level as V3 | null; return !!v && grey(v) < 0.009; }
  /** how much light there is in the room a place is in, one part of it with another, for the eye to be set by: standing by a window or turning round does not change it */
  level(p: { x: number; z: number }): V3 | null {
    const i = roomAt(this.layout.rooms, p.x, p.z, 0.25); if (i < 0) return null; if (i === this.eyed.i && ++this.eyed.n % 8 && !this.app.traced!.fading) return this.eyed.v; const r = this.layout.rooms[i], [x0, z0, x1, z1] = r.at, c: V3 = [0, 0, 0]; let n = 0;
    for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) for (const y of [0.6, 1.2, 1.8]) { const v = this.app.traced!.level({ x: x0 + ((x1 - x0) * (a + 0.5)) / 6, y: r.y + y, z: z0 + ((z1 - z0) * (b + 0.5)) / 6 }); if (v) { n++; for (let e = 0; e < 3; e++) c[e] += v[e]; } }
    this.eyed = { i, n: this.eyed.n, v: n ? (c.map((v) => v / n) as V3) : null }; return this.eyed.v;
  }
  private eyed: { i: number; n: number; v: V3 | null } = { i: -2, n: 0, v: null };

  // --- the track of the sun, and the lines on the floor ---------------------------------------------------------------------------------------
  private trail = false; private marks: { h: number; runs: V3[][] }[] = []; private rules: (Ruler & { t: number; wait: number })[] = []; private dirty = false;
  /** the track is laid as the hours go by */
  track(f: FloorDay, strength = 1) { this.map.set(f); this.trail = true; this.map.much.value = strength; this.map.deep.value = this.layout.decks.some((d) => Math.abs(d.at[0] - f.x0) < 0.01 && Math.abs(d.at[1] - f.z0) < 0.01) ? 0.42 : 1; this.map.at(this.h); this.dirty = true; }
  /** all of the day's track at once, whatever the hour is */
  whole() { this.trail = false; this.map.at(99); this.app.wake(0.3); }
  /** a place in each band of the track to write how long it has had: where the band is widest, in the clear part of the picture, with nothing in front of it. `down`: how far down the picture is clear */
  levels(f: FloorDay, down = 0.7): { text: string; at: THREE.Vector3 }[] {
    const step = this.map.step, { w, h, cell } = f, n = w * h, band = new Int8Array(n), out: { text: string; at: THREE.Vector3 }[] = [], ray = new THREE.Raycaster(), c = this.app.camera, solid = this.within(f.x0, f.z0, f.x0 + w * cell, f.z0 + h * cell); let top = 0; for (let k = 0; k < n; k++) { let s = 0; for (let e = k * 6; e < k * 6 + 6; e += 2) if (f.spans[e] < 98) s += f.spans[e + 1] - f.spans[e]; band[k] = Math.floor(s / step + 0.5); top = Math.max(top, band[k]); }
    const words = (b: number) => (step >= 1 ? `${b * step} h` : step === 0.5 ? `${b > 1 ? Math.floor(b / 2) : ''}${b % 2 ? '½' : ''} h` : b % 4 === 0 ? `${b / 4} h` : `${b * 15} min`), R = Math.round(0.8 / cell);
    for (let b = 1; b <= Math.min(top, 9); b++) {
      const list: [number, number][] = []; for (let j = 2; j < h; j += 3) for (let i = 2; i < w; i += 3) { const k = j * w + i; if (band[k] !== b) continue; let r = 1; grow: for (; r < R; r++) for (const [a, d] of [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, r], [r, -r], [-r, -r]]) { const I = i + a, J = j + d; if (I < 0 || J < 0 || I >= w || J >= h || band[J * w + I] !== b) break grow; } if (r * cell < 0.1) continue; const [x, y, d] = this.project(this.v.set(f.x0 + (i + 0.5) * cell, f.y + f.low[k] + 0.01, f.z0 + (j + 0.5) * cell)); if (d < 0.5 || x < 0.05 || x > 0.95 || y < 0.12 || y > down) continue; if (out.some((o) => Math.hypot(o.at.x - this.v.x, o.at.z - this.v.z) < 0.34)) continue; list.push([r * cell - Math.abs(x - 0.45) * 0.35 - d * 0.03, k]); }
      list.sort((p, q) => q[0] - p[0]); for (const [, k] of list.slice(0, 40).filter((_, i) => i % 5 === 0)) { const at = new THREE.Vector3(f.x0 + ((k % w) + 0.5) * cell, f.y + f.low[k] + 0.012, f.z0 + (((k / w) | 0) + 0.5) * cell), d = this.e.subVectors(at, c.position), l = d.length(); ray.set(c.position, d.normalize()); ray.far = l - 0.05; if (ray.intersectObjects(solid, true).length) continue; out.push({ text: words(b), at }); break; }
    }
    return out;
  }
  /** the edge of the sun on the floor at some of its hours, each drawn as that hour comes */
  edges(f: FloorDay, hours: number[]) {
    this.marks = hours.map((h) => { const v = new Float32Array(f.w * f.h); for (let k = 0; k < v.length; k++) { let m = -0.35; for (let c = k * 6; c < k * 6 + 6; c += 2) if (f.spans[c] < 98) m = Math.max(m, Math.min(h - f.spans[c], f.spans[c + 1] - h)); v[k] = Math.max(-0.35, Math.min(0.35, m)); }
      const up = (x: number, z: number) => f.low[Math.max(0, Math.min(f.h - 1, Math.floor(z))) * f.w + Math.max(0, Math.min(f.w - 1, Math.floor(x)))];
      const lines = runs(contour(v, f.w, f.h, 0)).filter((r) => r.length > 0.7 / f.cell).map((r) => r.map(([x, z]) => [f.x0 + (x + 0.5) * f.cell, f.y + up(x + 0.5, z + 0.5) + 0.007, f.z0 + (z + 0.5) * f.cell] as V3)); return { h, runs: lines }; });
    this.dirty = true;
  }
  /** marks sizes out, one after another; over a rug, if there is one in the way */
  rule(list: Ruler[], wait = 0) {
    const flat = (r: Ruler) => { const i = roomAt(this.layout.rooms, (r.a[0] + r.b[0]) / 2, (r.a[2] + r.b[2]) / 2, 0.3); return i >= 0 && r.up[1] === 1 && Math.max(r.a[1], r.b[1]) < this.layout.rooms[i].y + 0.05; };
    this.rules = list.map((r, i) => { const up = flat(r) ? this.rug(Math.min(r.a[0], r.b[0]), Math.min(r.a[2], r.b[2]), Math.max(r.a[0], r.b[0]), Math.max(r.a[2], r.b[2])) : 0, lift = (p: V3) => [p[0], p[1] + up, p[2]] as V3; return { ...r, a: lift(r.a), b: lift(r.b), t: 0, wait: wait + i * 0.28 }; }); this.dirty = true;
  }
  /** how thick the rug is that lies anywhere in this rectangle; nothing, if there is none, or if it has been taken out */
  private rug(x0: number, z0: number, x1: number, z1: number): number {
    let up = 0; const b = new THREE.Box3(), out = (o: THREE.Object3D | null): boolean => { for (let p = o; p; p = p.parent) if (this.away.some((q) => q.o === p && q.to === 0)) return true; return false; };
    this.app.built.traced!.house.traverse((o) => { const m = o as THREE.Mesh, k = m.material as THREE.Material; if (!m.isMesh || !k || Array.isArray(k) || called(o, k.name ?? '').side !== 'the rug') return; b.setFromObject(o); if (b.max.x < x0 || b.min.x > x1 || b.max.z < z0 || b.min.z > z1 || b.max.y - b.min.y > 0.08 || out(o)) return; const i = roomAt(this.layout.rooms, (b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, 0.4); if (i >= 0) up = Math.max(up, b.max.y - this.layout.rooms[i].y); }); return Math.min(0.05, Math.max(0, up));
  }
  tag(t: Tag | null, key: string) { this.tags = this.tags.filter((q) => q.key !== key); if (t) this.tags.push(t); }
  /** how wide a line has to be to be seen from here */
  private wide(x: number, y: number, z: number) { const c = this.app.camera; return Math.max(0.005, c.position.distanceTo(this.v.set(x, y, z)) * Math.tan((c.fov * Math.PI) / 360) * 0.0062); }
  private v = new THREE.Vector3(); private seen = '';
  private draw() {
    const { ink, fine, halo } = this; fine.clear(); for (const m of this.marks) { const k = Math.max(0, Math.min(1, (this.h - m.h) / 0.12 + 1)); if (k <= 0) continue; for (const r of m.runs) for (let i = 1; i < r.length; i++) { const [a, b] = [r[i - 1], r[i]]; fine.line(a[0], a[1], a[2], b[0], b[1], b[2], this.wide(...a) * 0.62, undefined, k * 0.82); } } fine.done();
    ink.clear(); halo.clear(); const put = (a: ArrayLike<number>, b: ArrayLike<number>, w: number, up: V3) => { const d = [0, 1, 2].map((e) => b[e] - a[e]), l = Math.hypot(...d) || 1, o = d.map((v) => (v / l) * w * 0.75); halo.line(a[0] - o[0], a[1] - o[1], a[2] - o[2], b[0] + o[0], b[1] + o[1], b[2] + o[2], w * 2.7, up, 0.92); ink.line(a[0], a[1], a[2], b[0], b[1], b[2], w, up); }; for (const r of this.rules) {
      const k = soft(r.t); if (k <= 0) continue; const { a, b, up } = r, d = [0, 1, 2].map((e) => b[e] - a[e]), l = Math.hypot(...d) || 1, u = d.map((v) => v / l), s = [u[1] * up[2] - u[2] * up[1], u[2] * up[0] - u[0] * up[2], u[0] * up[1] - u[1] * up[0]], w = this.wide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), e = d.map((v, q) => a[q] + v * k); put(a, e, w, up);
      for (const [p, on] of [[a, 1], [b, Math.max(0, (k - 0.9) * 10)]] as [V3, number][]) { const h = w * 9 * on; if (h > 0.001) put(p.map((v, q) => v - s[q] * h), p.map((v, q) => v + s[q] * h), w, up); }
    } ink.done(); halo.done();
  }

  // --- the camera ---------------------------------------------------------------------------------------------------------------------------
  /** the room the camera is in, or -1 */
  get room() { const p = this.app.camera.position; return roomAt(this.layout.rooms, p.x, p.z, 0.25); }
  /** somewhere to stand to see a floor; `focus`: what must be in the picture */
  async spot(i: Floor, focus: V3[] = [], low = 0.3, gone: THREE.Object3D[] = []): Promise<Spot | null> { const f = this.floor(i), names = this.called(this.withTops(gone)), skip = this.app.partNames.map((n, k) => (names.includes(n.side) ? k : -1)).filter((k) => k >= 0), also = i < 0 ? [] : joined(this.layout.rooms).flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : [])).map((k) => this.layout.rooms[k].at); return (await this.send('view', { at: f.at, y: f.y, aspect: this.app.camera.aspect, fov: this.app.camera.fov, focus, also, low, skip })).view ?? null; }
  private fly: { curve: THREE.CatmullRomCurve3 | null; from: THREE.Vector3; to: THREE.Vector3; d0: THREE.Vector3; d1: THREE.Vector3; far: number; far0: number; t: number; secs: number; doors: THREE.Object3D[]; done: () => void } | null = null;
  /** goes there: straight, within a room; from one room to another by its doors, which open. Resolves when it has arrived */
  go(eyeAt: ArrayLike<number>, look: ArrayLike<number>, room: number): Promise<void> {
    const c = this.app.camera, from = c.position.clone(), to = new THREE.Vector3(eyeAt[0], eyeAt[1], eyeAt[2]), d1 = new THREE.Vector3(look[0], look[1], look[2]).sub(to), far = d1.length() || 1, d0 = c.getWorldDirection(new THREE.Vector3()), here = this.room, steps = here >= 0 && room >= 0 ? way(this.layout, here, room) : null; d1.normalize(); this.fly?.done();
    const pts = [from], doors: THREE.Object3D[] = []; for (const s of steps ?? []) if (s.door) { const { x, z, along } = s.door, y = this.layout.rooms[s.to].y + 1.55, last = pts[pts.length - 1], side = along === 'x' ? Math.sign(z - last.z) || 1 : Math.sign(x - last.x) || 1; for (const k of [-0.62, 0, 0.62]) pts.push(new THREE.Vector3(x + (along === 'x' ? 0 : k * side), y, z + (along === 'x' ? k * side : 0))); const o = this.leaf(x, z); if (o) doors.push(o); } pts.push(to);
    const curve = pts.length > 2 ? new THREE.CatmullRomCurve3(pts, false, 'centripetal') : null, l = curve ? curve.getLength() : from.distanceTo(to), turn = d0.angleTo(d1); return new Promise((done) => { this.fly = { curve, from, to, d0, d1, far, far0: c.position.distanceTo(this.app.controls.target), t: 0, secs: curve ? Math.max(2.6, l / 2.1) : Math.max(0.9, Math.min(2.6, l / 1.9 + turn * 0.7)), doors, done }; });
  }
  /** the leaf of the door nearest a place, by its hinge */
  private leaf(x: number, z: number) { let got: THREE.Object3D | null = null, least = 0.8; this.app.built.traced!.house.traverse((o) => { if (o.name !== 'leaf_hinge') return; o.getWorldPosition(this.v); const d = Math.hypot(this.v.x - x, this.v.z - z); if (d < least) { least = d; got = o; } }); return got as THREE.Object3D | null; }
  get flying() { return !!this.fly; }
  /** the lines to mark a room's size with: along it, across it and up a corner, where the floor is clear and the picture shows them */
  async sizes(i: number, g: Grid | null, down = 0.68): Promise<Ruler[]> {
    const r = this.floor(i), [x0, z0, x1, z1] = r.at, y = r.y + 0.026, cm = (v: number) => `${v.toFixed(2)} m`, seen = (p: V3) => { const [x, v, d] = this.project(this.v.set(...p)); return d > 0.3 && x > 0.03 && x < 0.97 && v > 0.04 && v < down; }, bare = (x: number, z: number) => { if (!g) return true; const k = Math.floor((z - g.z0) / g.cell) * g.w + Math.floor((x - g.x0) / g.cell); return !(k >= 0 && k < g.clear.length) || g.clear[k] > 0.62; };
    const best = (n: number, at: (k: number, t: number) => V3): V3[] => { let got = -1e9, out: V3[] = []; for (let k = 0; k <= n; k++) { let s = 0; for (let t = 0.02; t < 1; t += 0.04) { const p = at(k / n, t); s += (seen(p) ? 1 : 0) * (bare(p[0], p[2]) ? 1 : 0.25); } s += Math.abs(k / n - 0.5) * 9; if (s > got) { got = s; out = [at(k / n, 0), at(k / n, 1)]; } } return out; };
    const a = best(14, (k, t) => [x0 + (x1 - x0) * t, y, z0 + 0.22 + (z1 - z0 - 0.44) * k]), b = best(14, (k, t) => [x0 + 0.22 + (x1 - x0 - 0.44) * k, y, z0 + (z1 - z0) * t]), out: Ruler[] = [{ key: 'w', text: cm(x1 - x0), a: a[0], b: a[1], up: [0, 1, 0] }, { key: 'd', text: cm(z1 - z0), a: b[0], b: b[1], up: [0, 1, 0] }]; if (i < 0) return out;
    const eye = this.app.camera.position, posts = ([[x0 + 0.1, z0 + 0.1], [x1 - 0.1, z0 + 0.1], [x0 + 0.1, z1 - 0.1], [x1 - 0.1, z1 - 0.1], [(x0 + x1) / 2, z0 + 0.06], [(x0 + x1) / 2, z1 - 0.06], [x0 + 0.06, (z0 + z1) / 2], [x1 - 0.06, (z0 + z1) / 2]] as [number, number][]).filter(([x, z]) => seen([x, r.y + 0.9, z]) && seen([x, r.y + 1.7, z]) && bare(x, z)), high = posts.length ? await this.up(posts, r.y) : []; let k = -1; posts.forEach(([x, z], q) => { if (high[q] > 2 && (k < 0 || high[q] + Math.hypot(x - eye.x, z - eye.z) * 0.1 > high[k] + Math.hypot(posts[k][0] - eye.x, posts[k][1] - eye.z) * 0.1)) k = q; });
    if (k >= 0) { const [x, z] = posts[k], l = Math.hypot(eye.x - x, eye.z - z) || 1; out.push({ key: 'h', text: cm(high[k]), a: [x, r.y, z], b: [x, r.y + high[k], z], up: [(eye.x - x) / l, 0, (eye.z - z) / l] }); } return out;
  }
  /** how many square metres a floor is, written on it where it is bare and the picture shows it, clear of the lines (`past`), the way round it is read from here */
  area(i: number, text: string, g: Grid | null, past: Ruler[] = [], down = 0.68) {
    const r = this.floor(i), [x0, z0, x1, z1] = r.at, look = this.app.camera.getWorldDirection(this.e), Q = Math.PI / 2, facing = Math.atan2(-look.x, -look.z) / Q, first = Math.round(facing), bare = (x: number, z: number) => { if (!g) return true; const k = Math.floor((z - g.z0) / g.cell) * g.w + Math.floor((x - g.x0) / g.cell); return k >= 0 && k < g.clear.length && !!g.on[k] && g.clear[k] > 0.62; };
    const dots = past.flatMap(({ a, b }) => Array.from({ length: 15 }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / 14, a[2] + ((b[2] - a[2]) * k) / 14])); let at: { x: number; z: number; wide: number; turn: number } | null = null, least = 1e9;
    // the biggest that finds room, the right way up if it can be, and side on if it cannot
    for (let wide = Math.min(2.6, Math.max(x1 - x0, z1 - z0) * 0.5); wide > 0.44 && !at; wide *= 0.82) for (const [q, side] of [[first, 0], [first + (facing > first ? 1 : -1), 0.35]]) {
      const turn = q * Q, across = Math.abs(Math.cos(turn)) > 0.5, w = wide / 2 + 0.05, d = wide * 0.19 + 0.05, hx = across ? w : d, hz = across ? d : w; if (x1 - x0 < 2 * hx || z1 - z0 < 2 * hz) continue;
      for (let a = 0; a <= 16; a++) for (let b = 0; b <= 16; b++) {
        const x = x0 + hx + ((x1 - x0 - 2 * hx) * a) / 16, z = z0 + hz + ((z1 - z0 - 2 * hz) * b) / 16, [u, v, far] = this.project(this.v.set(x, r.y, z)); if (far < 0.5 || v > down - 0.06 || v < 0.08 || u < 0.08 || u > 0.92 || dots.some(([X, Z]) => Math.abs(X - x) < hx + 0.05 && Math.abs(Z - z) < hz + 0.05)) continue;
        let free = true; for (let e = -2; e <= 2 && free; e++) for (let f = -2; f <= 2 && free; f++) free = bare(x + (e * hx) / 2, z + (f * hz) / 2); if (!free) continue; const s = side + Math.abs(u - 0.5) * 1.1 + Math.abs(v - down * 0.72) * 1.4 + Math.hypot(x - (x0 + x1) / 2, z - (z0 + z1) / 2) * 0.06; if (s < least) { least = s; at = { x, z, wide, turn }; }
      }
    }
    if (at) this.figure.write(text, at.x, r.y + 0.006, at.z, at.wide, at.turn); this.app.wake(0.5);
  }
  /** the lines on something that has been put in: how long it is, and the way past it at its tightest, wherever the picture shows them. `top`: how high up its length can be marked on it, or 0 for on the floor beside it; `down`: how far down the picture is clear */
  around(p: Place, want: Want, y: number, top: number, down = 0.68): Ruler[] {
    const t = Math.round(p.turn / (Math.PI / 2)), F = t === 0 ? [0, 1] : t === 1 ? [1, 0] : t === -1 ? [-1, 0] : [0, -1], L = [-F[1], F[0]], m = (v: number) => (v < 0.995 ? `${Math.round(v * 100)} cm` : `${v.toFixed(2).replace(/\.?0+$/, '')} m`), at = (f: number, l: number, up = 0.012): V3 => [p.x + F[0] * f + L[0] * l, y + up, p.z + F[1] * f + L[1] * l], w = want.w / 2, d = want.d / 2, up: V3 = [0, 1, 0], out: Ruler[] = [];
    const shown = (a: V3, b: V3) => { let n = 0; for (let i = 0; i <= 8; i++) { const [x, v, far] = this.project(this.v.set(a[0] + ((b[0] - a[0]) * i) / 8, a[1], a[2] + ((b[2] - a[2]) * i) / 8)); if (far > 0.3 && x > 0.03 && x < 0.97 && v > 0.05 && v < down) n++; } return n / 9; };
    const best = (list: { text: string; a: V3; b: V3; less?: number }[], key: string, least: number) => { let got = least, k = -1; list.forEach((q, i) => { const s = shown(q.a, q.b) - (q.less ?? 0); if (s > got + 1e-3) { got = s; k = i; } }); if (k >= 0) out.push({ key, text: list[k].text, a: list[k].a, b: list[k].b, up }); };
    const near = (f: number) => { const [x, , z] = at(f, 0), c = this.app.camera.position; return Math.hypot(c.x - x, c.z - z); }, [front, back, left, right] = p.gaps, open = (k: number) => (k > 0 ? front : back) > 0.24, side = open(1) && (near(d) <= near(-d) || !open(-1)) ? 1 : -1, long = m(want.w), H = top + 0.012;
    best(top ? [{ text: long, a: at(side * (d - 0.07), w, H), b: at(side * (d - 0.07), -w, H) }, { text: long, a: at(side * (0.07 - d), w, H), b: at(side * (0.07 - d), -w, H), less: 0.1 }] : [side, -side].filter(open).map((k, i) => ({ text: long, a: at(k * (d + 0.16), w), b: at(k * (d + 0.16), -w), less: i * 0.1 })), 'long', 0.45);
    const ways: { text: string; a: V3; b: V3 }[] = []; for (const [gap, f, l] of [[front, 1, 0], [back, -1, 0], [right, 0, -1], [left, 0, 1]]) if (Math.abs(p.room - gap) < 0.03 && gap > 0.15 && gap < 3) for (const e of f ? [-0.72, 0.72, 0] : [0, 0.6, -0.6]) ways.push({ text: m(gap), a: f ? at(f * d, e * w) : at(e * d, l * w), b: f ? at(f * (d + gap), e * w) : at(e * d, l * (w + gap)) }); best(ways, 'gap', 0.6); return out;
  }
  /** whoever is watching takes over */
  land() { this.fly?.done(); this.fly = null; }
  private q = new THREE.Vector3(); private e = new THREE.Vector3(); private quat = new THREE.Quaternion(); private Z = new THREE.Vector3(0, 0, -1);
  /** part of the way from one direction to another, round and not through */
  private turnTo(a: THREE.Vector3, b: THREE.Vector3, k: number, out: THREE.Vector3) { const w = a.angleTo(b); if (w < 1e-4) return out.copy(b); if (w > 3.05) return out.copy(a).lerp(b, k).normalize(); this.quat.setFromUnitVectors(a, b); const s = new THREE.Quaternion().slerp(this.quat, k); return out.copy(a).applyQuaternion(s).normalize(); }
  private step(dt: number) {
    const f = this.fly!; f.t = Math.min(1, f.t + dt / f.secs); const k = f.curve ? f.t * f.t * (3 - 2 * f.t) : soft(f.t), p = this.q, d = this.e; if (f.curve) {
      f.curve.getPointAt(k, p); const ahead = f.curve.getPointAt(Math.min(1, k + 0.14)).sub(p); ahead.y = -0.06; if (ahead.lengthSq() < 1e-4) ahead.copy(f.d1); ahead.normalize(); const a = this.turnTo(f.d0, ahead, soft(k / 0.3), d).clone(); this.turnTo(a, f.d1, soft((k - 0.52) / 0.48), d);
      for (const o of f.doors) { o.getWorldPosition(this.v); const near = this.v.distanceTo(p) < 2.6; const to = near ? -1.75 : (o.userData.shut ??= o.rotation.y); o.userData.shut ??= o.rotation.y; o.rotation.y += (Math.min(to, o.userData.shut) - o.rotation.y) * (1 - Math.exp(-dt / 0.22)); }
    } else { p.lerpVectors(f.from, f.to, k); this.turnTo(f.d0, f.d1, k, d); }
    const c = this.app.camera, t = this.app.controls.target, far = f.far0 + (f.far - f.far0) * k; c.position.copy(p); t.copy(p).addScaledVector(d, Math.max(0.6, far)); this.app.controls.update(); this.app.wake(0.4); if (f.t >= 1) { const done = f.done; this.fly = null; done(); }
  }
  /** places in the house as places in the picture: across and down, 0 to 1, and how far in front */
  project(p: THREE.Vector3): [number, number, number] { const c = this.app.camera, v = this.p4.set(p.x, p.y, p.z, 1).applyMatrix4(c.matrixWorldInverse).applyMatrix4(c.projectionMatrix); return [(v.x / v.w + 1) / 2, (1 - v.y / v.w) / 2, v.w]; }
  private p4 = new THREE.Vector4();

  // --- another colour -----------------------------------------------------------------------------------------------------------------------
  private painted = new Set<string>(); private waves: { c: Coat; t: number; to: number }[] = [];
  /** the floor, the walls and the ceiling can be painted from the start: their surfaces are made ready with the rest */
  private dress() {
    let ceiling: THREE.Material | null = null; this.app.built.traced!.house.traverse((o) => { const m = o as THREE.Mesh, k = m.material as THREE.Material; if (!m.isMesh || !k || Array.isArray(k)) return; if (o.name === 'floor_finish') coated(k, 'floor'); else if (o.name === 'ceiling_raking') { if (k.userData.coat !== 'ceiling') { if (!ceiling) coated((ceiling = k.clone()), 'ceiling'); m.material = ceiling; } } else if (k.name === 'interior_wall_paint' && k.userData.coat !== 'ceiling') coated(k, 'walls'); });
  }
  /** any other thing, by the name it goes by (parts.ts): the meshes it is made of */
  private async coatThing(thing: string): Promise<boolean> {
    if (/^(floor|walls|ceiling)$/.test(thing)) return true; const copies = new Map<THREE.Material, THREE.Material>(); let n = 0; this.app.built.traced!.house.traverse((o) => { const m = o as THREE.Mesh, k = m.material as THREE.Material; if (!m.isMesh || !k || Array.isArray(k) || k.transparent || (k as THREE.MeshBasicMaterial).isMeshBasicMaterial || called(o, k.name ?? '').side !== thing) return; n++; if (k.userData.coat === thing) return; let c = copies.get(k); if (!c) { copies.set(k, (c = k.clone())); coated(c, thing); } m.material = c; });
    if (copies.size) await this.app.prime(); return n > 0;
  }
  /** where a thing is that can be painted: the rooms it is in, and the middle of it in each. The floors, walls and ceilings are in every room */
  find(thing: string): { room: number; at: THREE.Vector3 }[] {
    const R = this.layout.rooms; if (/^(floor|walls|ceiling)$/.test(thing)) return R.map((r, i) => ({ room: i, at: new THREE.Vector3((r.at[0] + r.at[2]) / 2, r.y + (thing === 'floor' ? 0 : thing === 'walls' ? 1.3 : 2.6), (r.at[1] + r.at[3]) / 2) })).filter((_, i) => !/wardrobe|robe/i.test(R[i].name));
    const by = new Map<number, THREE.Box3>(), box = new THREE.Box3(), mid = new THREE.Vector3(); this.app.built.traced!.house.traverse((o) => { const m = o as THREE.Mesh, k = m.material as THREE.Material; if (!m.isMesh || !k || Array.isArray(k) || k.transparent || called(o, k.name ?? '').side !== thing) return; box.setFromObject(o).getCenter(mid); const i = roomAt(R, mid.x, mid.z, 0.4), b = by.get(i); if (b) b.union(box); else by.set(i, box.clone()); });
    return [...by].map(([room, b]) => ({ room, at: b.getCenter(new THREE.Vector3()) }));
  }
  /** what is painted just now */
  get coats(): string[] { return [...this.painted]; }
  private owns = new Map<string, string>();
  /** the colour a thing has by itself, as the screen has it */
  colour(thing: string): string { return this.owns.get(thing) ?? '#cbb99d'; }
  private async learn() { const things = [...new Set(['floor', 'walls', 'ceiling', ...this.app.partNames.map((n) => n.side)])], m = await this.send('owns', { things, names: this.app.partNames }), c = new THREE.Color(); (m.owns as (V3 | null)[] | undefined)?.forEach((v, i) => { if (v) this.owns.set(things[i], `#${c.setRGB(v[0] / 255, v[1] / 255, v[2] / 255).getHexString()}`); }); }
  /** paints a thing, or gives it its own colour back (`rgb` null; linear, 0 to 1). Says how much of its light the room keeps, how pale the thing was, and how many of it there were */
  async paint(thing: string, rgb: V3 | null, room: number, from: THREE.Vector3): Promise<{ keeps: number; was: V3; own: V3; tint: V3; n: number } | null> {
    const r = this.layout.rooms[room] ?? this.layout.rooms[0]; if (!(await this.coatThing(thing))) return null; const m = await this.send('paint', { thing, names: this.app.partNames, rgb: rgb ? rgb.map((v) => v * 255) : null, at: r.at, y: r.y, rooms: this.layout.rooms.map(({ at, y }) => ({ at, y })) }); if (!m.n || !m.data || !this.on) return null; const c = coatOf(thing)!, own = (m.own as V3).map((v) => v / 255) as V3;
    c.mean.value = Math.max(0.02, grey(own)); this.flat(thing, !!rgb); c.was.value.copy(c.now.value); c.wasOn.value = c.nowOn.value; if (rgb) c.now.value.setRGB(...rgb); c.nowOn.value = rgb ? 1 : 0; c.at.value.copy(from); c.far.value = 0; this.waves = this.waves.filter((w) => w.c !== c); const to = 11; this.waves.push({ c, t: 0, to }); if (rgb) this.painted.add(thing); else this.painted.delete(thing);
    this.keys.clear(); this.steady = true; const t = this.app.traced!; t.soft = 1.5; t.toward(TracedLight.plain(m.data)); this.app.wake(2.5); const a = grey(m.was), b = grey(m.now); return { keeps: b / Math.max(1e-6, a), was: m.was, own, tint: m.now.map((v: number, e: number) => v / Math.max(1e-6, m.was[e])) as V3, n: m.n };
  }
  /** cupboard fronts that are painted are smooth: the grain under it hardly shows */
  private flat(thing: string, on: boolean) { if (!/units|door|vanity|wardrobe/.test(thing)) return; this.app.built.traced!.house.traverse((o) => { const k = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; if (!(o as THREE.Mesh).isMesh || !k || Array.isArray(k) || k.userData.coat !== thing || !k.normalScale) return; const n = (k.userData.bumps ??= k.normalScale.clone()) as THREE.Vector2; k.normalScale.copy(n).multiplyScalar(on ? 0.5 : 1); }); }
  /** the eye may move again */
  settleOn() { this.steady = false; }

  // --- how big, and what fits ---------------------------------------------------------------------------------------------------------------
  /** what stands on a floor, and how high its ceiling is: at its lowest and highest. `without`: things to be looked past, by name */
  async survey(i: number, without: string[] = [], cell = 0.05): Promise<{ grid: Grid; high: [number, number] | null }> { const r = this.floor(i), names = this.app.partNames, skip = names.map((n, k) => (without.includes(n.side) ? k : -1)).filter((k) => k >= 0); return this.send('room', { at: r.at, y: r.y, cell, skip }); }
  /** how high the ceiling is over some places */
  async up(list: [number, number][], y: number): Promise<number[]> { return (await this.send('up', { list: list.map(([x, z]) => [x, y, z]) })).high ?? []; }
  private set: { o: THREE.Group; parts: { o: THREE.Object3D; y: number; wait: number; kind: string; at: THREE.Vector3; tall: number }[]; t: number } | null = null;
  /** puts something in the room, a piece at a time: each child says how it arrives (`userData.comes`: rise, drop or slide). Null takes it out again */
  put(o: THREE.Group | null) {
    if (this.set) { this.set.o.removeFromParent(); this.set.o.traverse((q) => { (q as THREE.Mesh).geometry?.dispose?.(); }); this.set = null; this.app.wake(0.5); } if (!o) return; this.group.add(o); o.updateMatrixWorld(true);
    this.set = { o, t: 0, parts: o.children.map((q, i) => ({ o: q, y: q.position.y, at: q.position.clone(), wait: (q.userData.wait as number) ?? i * 0.05, kind: (q.userData.comes as string) ?? 'rise', tall: q.scale.y })) }; this.arrive(0);
  }
  private arrive(dt: number) { const s = this.set; if (!s) return; s.t += dt; let moving = false; for (const q of s.parts) { const k = out3((s.t - q.wait) / 0.62); if (k < 1) moving = true; q.o.visible = k > 0.001; if (q.kind === 'rise') q.o.scale.y = q.tall * Math.max(0.002, k); else if (q.kind === 'unroll') q.o.scale.x = Math.max(0.002, k); else if (q.kind === 'drop') q.o.position.y = q.y + (1 - k) * 0.42; else { const d = q.o.userData.from as V3; q.o.position.set(q.at.x + d[0] * (1 - k), q.at.y, q.at.z + d[2] * (1 - k)); q.o.scale.y = q.tall * Math.max(0.002, Math.min(1, k * 1.6)); } } if (moving) this.app.wake(0.3); else if (s.t < 99) { s.t = 100; this.app.wake(0.5); } }
  /**
   * Whether a thing goes in a room, and what has to go to let it. `like`: the furniture of the same sort that it would stand in for, which goes in any case.
   * `beside`: the longest of it that fits with everything left where it is; `best`: the longest with the room cleared
   */
  async fits(i: number, want: Want, least: number, like?: RegExp): Promise<{ at: Place | null; high: [number, number] | null; out: THREE.Object3D[]; swap: boolean; beside: number | null; best: number | null }> {
    const keep = doorways(this.layout, i), open = openings(this.layout, i), all = this.inRoom(i), names = this.called, same = like ? all.filter((o) => like.test(String(o.userData.name ?? ''))) : [], rest = all.filter((o) => !same.includes(o)), tryOut = async (gone: THREE.Object3D[]) => { const out = this.withTops(gone), s = await this.survey(i, names(out)); return { s, at: place(s.grid, want, keep, open) }; };
    const first = await tryOut(same), high = first.s.high; if (first.at) return { at: first.at, high, out: same, swap: false, beside: null, best: null }; const beside = least < want.w ? longest(first.s.grid, want, least, keep, open) : null;
    // the biggest thing in the way first, and if that is not enough, all of it
    const size = (o: THREE.Object3D) => { const b = new THREE.Box3().setFromObject(o); return (b.max.x - b.min.x) * (b.max.z - b.min.z); }; rest.sort((a, b) => size(b) - size(a)); for (const out of rest.length > 1 ? [[rest[0]], rest] : rest.length ? [rest] : []) { const r = await tryOut([...same, ...out]); if (r.at) return { at: r.at, high, out: [...same, ...out], swap: true, beside, best: null }; if (out.length === rest.length) return { at: null, high, out: [], swap: false, beside, best: least < want.w ? longest(r.s.grid, want, least, keep, open) : null }; }
    return { at: null, high, out: [], swap: false, beside, best: beside };
  }
  /** the names the tracer knows these things by */
  called = (l: THREE.Object3D[]) => { const n = new Set<string>(); for (const o of l) o.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh && !Array.isArray(m.material)) n.add(called(q, m.material.name ?? '').side); }); return [...n]; };
  /** the furniture in a room: a set of things that come together counts as one */
  inRoom(i: number): THREE.Object3D[] { return this.within(...this.layout.rooms[i].at); }
  private within(...r: [number, number, number, number]): THREE.Object3D[] { const box = new THREE.Box3(), mid = new THREE.Vector3(), out: THREE.Object3D[] = []; this.app.built.traced!.house.traverse((o) => { if (o.userData.kind !== 'furniture') return; for (let p = o.parent; p; p = p.parent) if (p.userData.kind === 'furniture') return; box.setFromObject(o).getCenter(mid); if (mid.x > r[0] && mid.x < r[2] && mid.z > r[1] && mid.z < r[3]) out.push(o); }); return out; }
  /** makes a thing and puts it there: a table, a bed or a sofa that looks like one; for anything else, tape on the floor round where it would be, with its name in it */
  async stand(kind: string, want: Want, at: Place, y: number, name = '') {
    const M = scandiMats(), g = new THREE.Group(), whole = (o: THREE.Group) => { [...o.children].forEach((c, i) => { c.userData = { ...c.userData, comes: 'rise', wait: Math.min(0.5, i * 0.035) }; }); return o; };
    const o = kind === 'table' ? buildLongTable(want.w, want.d) : kind === 'bed' ? whole(buildMasterBedroomSuite(M, { w: want.w, l: want.d, tables: [at.gaps[2] > 0.52, at.gaps[3] > 0.52], rugW: 0, rugD: 0 })) : kind === 'sofa' ? whole(buildSculptedBoucleSofa(M, Math.max(1, Math.round((want.w - 0.4) / 0.95)), 0.01, 0, want.w)) : tape(want.w, want.d);
    // (a lamp by a bed is not on in the day)
    o.traverse((q) => { const m = (q as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m && /shade_lit/.test(m.name ?? '')) m.emissiveIntensity = this.lit ? 0.6 : 0; }); for (const c of [...o.children]) g.add(c); if (/^(table|bed|sofa)$/.test(kind) === false) { const c = Math.abs(Math.cos(at.turn)) > 0.5, w = (c ? want.w : want.d) / 2 + 0.07, d = (c ? want.d : want.w) / 2 + 0.07; y += this.rug(at.x - w, at.z - d, at.x + w, at.z + d); } g.position.set(at.x, y, at.z); g.rotation.y = at.turn; g.name = 'put_in'; this.put(g); for (const q of this.set!.parts) q.o.visible = true; await this.app.prime(); this.arrive(0); if (this.set) this.set.t = 0;
    if (name && !/^(table|bed|sofa)$/.test(kind)) { const c = this.app.camera.position, along = want.w >= want.d ? at.turn : at.turn + Math.PI / 2, flip = Math.cos(along) * (c.z - at.z) + Math.sin(along) * (c.x - at.x) < 0 ? Math.PI : 0, l = Math.max(want.w, want.d), s = Math.min(want.w, want.d); this.figure.write(name, at.x, y + 0.006, at.z, l * 0.7, along + flip, s * 0.62); }
  }
  /** these, and whatever is standing on them: a lamp goes with its desk */
  private withTops(out: THREE.Object3D[]): THREE.Object3D[] {
    if (!out.length) return out; const tops = out.map((o) => new THREE.Box3().setFromObject(o)), more: THREE.Object3D[] = [], b = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3(), inside = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (out.includes(p) || more.includes(p)) return true; return false; };
    this.app.built.traced!.house.traverse((o) => { if (!/^slot_/.test(o.name) && !/^(fitout|dressing)$/.test(o.userData.kind ?? '')) return; if (inside(o)) return; b.setFromObject(o); if (b.isEmpty()) return; b.getSize(s); b.getCenter(c); if (Math.max(s.x, s.y, s.z) > 1.1) return; if (tops.some((t) => c.x > t.min.x && c.x < t.max.x && c.z > t.min.z && c.z < t.max.z && b.min.y > t.min.y + 0.25 && b.min.y < t.max.y + 0.06)) more.push(o); }); return more.length ? [...out, ...more] : out;
  }
  private away: { o: THREE.Object3D; y: number; tall: number; foot: number; k: number; to: number }[] = [];
  /** takes these out of the room, and puts back whatever else was out */
  furniture(gone: THREE.Object3D[]) { const out = this.withTops(gone); for (const q of this.away) q.to = out.includes(q.o) ? 0 : 1; for (const o of out) if (!this.away.some((q) => q.o === o)) this.away.push({ o, y: o.position.y, tall: o.scale.y, foot: 0, k: 1, to: 0 }); this.app.wake(1.2); }
  private clearing(dt: number) { for (const q of this.away) { if (q.k === q.to) continue; q.k = q.to > q.k ? Math.min(1, q.k + dt / 0.7) : Math.max(0, q.k - dt / 0.55); const e = soft(q.k); q.o.visible = e > 0.004; q.o.scale.y = q.tall * Math.max(0.002, e); q.o.updateMatrixWorld(true); this.app.wake(0.3); } this.away = this.away.filter((q) => !(q.k === 1 && q.to === 1)); }

  // --- every frame --------------------------------------------------------------------------------------------------------------------------
  tick(dt: number) {
    if (!this.on) return; const a = this.app; eye.value = a.renderer.toneMappingExposure; if (a.traced!.step(dt)) a.wake(0.3);
    const g = this.going; if (g) { g.t = Math.min(1, g.t + dt / g.secs); const k = g.t; this.hour(g.a + (g.b - g.a) * (k * k * (3 - 2 * k) * 0.5 + k * 0.5)); if (g.t >= 1) { this.going = null; g.done(); } }
    if (this.fly) this.step(dt); if (this.figure.step(dt)) a.wake(0.3); this.arrive(dt); this.clearing(dt); for (const w of this.waves) { w.t += dt; w.c.far.value = Math.min(w.to, w.t * 3.4 + w.t * w.t * 2.2); a.wake(0.3); } this.waves = this.waves.filter((w) => { if (w.c.far.value < w.to) return true; w.c.far.value = 1e4; return false; });
    for (const r of this.rules) if (r.t < 1) { if (r.wait > 0) { r.wait -= dt; continue; } r.t = Math.min(1, r.t + dt / 0.85); this.dirty = true; const mid = new THREE.Vector3((r.a[0] + r.b[0]) / 2, (r.a[1] + r.b[1]) / 2, (r.a[2] + r.b[2]) / 2); this.tag({ key: r.key, text: r.text, at: mid, show: soft((r.t - 0.35) / 0.5), kind: 'size' }, r.key); }
    const c = a.camera, key = this.ink.many || this.marks.length || this.rules.length ? `${c.position.x.toFixed(3)} ${c.position.y.toFixed(3)} ${c.position.z.toFixed(3)} ${c.fov}` : ''; if (this.dirty || key !== this.seen) { this.seen = key; this.dirty = false; this.draw(); }
  }
}
