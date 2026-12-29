// The tracer in a worker of its own, so the 3D view keeps moving while light is worked out.
import { Crew } from './crew';
import { Tracer, type Lights } from './trace';
import { ask, bright, inSight, slow, stand, type SlowLamp } from './slowtrace';
import { askDay, day, hour, lookDay, standDay, windows } from './slowday';
import { floorDay, grid, reach, viewOf } from './floorsun';
let t: Tracer | null = null, next: { id: number; lights: Lights } | null = null;
/** how much light each room had, at the hour being shown, with nothing painted: what a new colour is set against. And what is painted just now */
let bare: Map<string, [number, number, number] | null> | null = null; const coats = new Map<string, number[]>();
const w = self as unknown as { onmessage: (e: MessageEvent) => void; postMessage: (m: unknown, move?: Transferable[]) => void };
/** those who help it, and what is still to be done, in the order it was asked for */
let crew = new Crew(), line: Promise<unknown> = Promise.resolve();
const then = (f: () => unknown) => { line = line.then(f).catch((err) => w.postMessage({ error: String(err) })); }, turn = () => new Promise((r) => setTimeout(r, 0));
w.onmessage = (e) => {
  const m = e.data;
  if (m.crew) crew = new Crew(m.crew);
  if (m.lost !== undefined) crew.lost(m.lost);
  if (m.soup) then(async () => {
    const t0 = performance.now(), own = new Tracer(m.soup, m.floors, m.house, m.opt, true); await turn();   // (whoever is here has said so by now)
    await own.share(crew); t = own; const map = t.packMap(); w.postMessage({ plan: t.plan, map, hang: t.hang, ms: performance.now() - t0, points: t.count, tris: m.soup.tris, of: crew.of }, [map.buffer]);
  });
  if (m.lights && !m.slow) { next = m; setTimeout(() => then(run), 0); }   // the newest hour asked for wins
  if (m.slow) then(async () => { if (next) await run(); slowly(m); });   // (and goes first: a picture is waiting for it)
};
async function run() {
  if (!t || !next) return; const { id, lights } = next; next = null; const t0 = performance.now();
  try { await t.lightBy(crew, lights); bare = null; const data = t.pack(); w.postMessage({ id, data, ms: performance.now() - t0 }, [data.buffer]); } catch (err) { w.postMessage({ error: String(err) }); }
}
/** one lamp with its light slowed down (slowtrace.ts): where to stand to watch it, its light by how far it has gone, how bright that will be, and a spot that is touched */
function slowly(m: any) {
  const t0 = performance.now(), back = (o: Record<string, unknown>, move?: Transferable[]) => w.postMessage({ slow: m.slow, ms: performance.now() - t0, ...o }, move);
  try {
    if (!t) return back({ error: 'nothing is open' });
    if (m.what === 'stand') back({ view: stand(t, m.lamp, m.aspect, m.fov), windows: windows(t, m.lamp.p, m.lamp.floor) });
    else if (m.what === 'light') { const s = slow(t, m.lamp); back({ light: s, eye: bright(t, m.eye, m.look, m.aspect, m.fov) }, [s.cell.buffer, s.step.buffer, s.rgb.buffer, s.time.buffer]); }
    else if (m.what === 'bright') back({ eye: bright(t, m.eye, m.look, m.aspect, m.fov) });
    else if (m.what === 'seen') back({ seen: m.lamps.map((l: SlowLamp, i: number) => (inSight(t!, m.eye, l) ? i : -1)).filter((i: number) => i >= 0) });
    else if (m.what === 'ask') back({ found: ask(t, m.ray, m.names, m.north) });
    // by day (slowday.ts): the hour the sun does most in a room, where to stand, the light that comes in by the glass, and a spot that is touched
    else if (m.what === 'hour') back({ best: hour(t, m.p, m.floor, m.suns) });
    else if (m.what === 'standDay') back({ view: standDay(t, m.p, m.floor, m.aspect, m.fov) });
    else if (m.what === 'day') { const s = day(t, m.p, m.floor, m.fine); back({ light: s, look: lookDay(t, m.eye, m.look, m.aspect, m.fov) }, [s.cell.buffer, s.step.buffer, s.share.buffer, s.time.buffer, s.gate.data.buffer]); }
    else if (m.what === 'askDay') back({ found: askDay(t, m.ray, m.names, m.north) });
    // a house that is asked things (asked.ts): the sun on a floor all day, or on several; the light at another hour; something in another colour; how high a room is, and what stands in it
    else if (m.what === 'floor') { const g = grid(t, m.at, m.y, m.cell, m.within), f = floorDay(t, g, m.suns); back({ floor: f }, [f.spans.buffer]); }
    else if (m.what === 'floors') back({ floors: m.list.map((r: any) => { const f = floorDay(t!, grid(t!, r.at, r.y, m.cell, r.within), m.suns); return { from: f.from, to: f.to, sum: f.sum, size: f.size, most: f.most, patches: f.patches }; }) });
    else if (m.what === 'reach') { const r = reach(t, m.ray, m.suns, m.names, m.north); back({ reach: r }, r ? [r.lit.buffer] : []); }
    else if (m.what === 'quick') { const data = t.pack(t.quick(m.lights)); back({ data, h: m.h }, [data.buffer]); }
    else if (m.what === 'paint') {
      const key = (r: { at: number[]; y: number }) => `${r.at.join()} ${r.y}`;
      if (!bare) {
        const on = [...coats]; for (const [thing] of on) t.paint(thing, m.names, null); if (on.length) t.again();
        bare = new Map(m.rooms.map((r: any) => [key(r), t!.light3(r.at, r.y)])); for (const [thing, rgb] of on) t.paint(thing, m.names, rgb);
      }
      const own = t.colourOf(m.thing, m.names), n = t.paint(m.thing, m.names, m.rgb); if (n) { if (m.rgb) coats.set(m.thing, m.rgb); else coats.delete(m.thing); t.again(); }
      const data = t.pack(), now = t.light3(m.at, m.y); back({ data, n, own, was: bare.get(key(m)) ?? now, now }, [data.buffer]);
    }
    else if (m.what === 'level') back({ level: t.light3(m.at, m.y) });
    else if (m.what === 'owns') back({ owns: m.things.map((q: string) => t!.colourOf(q, m.names)) });
    else if (m.what === 'view') back({ view: viewOf(t, m.at, m.y, m.aspect, m.fov, m.focus, m.also, m.low, m.skip) });
    else if (m.what === 'up') back({ high: m.list.map(([x, y, z]: number[]) => (t!.boxes.hit(x, y + 1.95, z, 1e-5, 1, 1e-5, 9, false, false, 0) >= 0 ? 1.95 + t!.boxes.t : 0)) });
    else if (m.what === 'room') { const g = grid(t, m.at, m.y, m.cell, undefined, m.skip), high = t.heights(m.at, m.y); back({ grid: g, high }, [g.low.buffer, g.clear.buffer, g.on.buffer]); }
  } catch (err) { back({ error: String(err) }); }
}
