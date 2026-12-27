// The tracer in a worker of its own, so the 3D view keeps moving while light is worked out.
import { Tracer, type Lights } from './trace';
import { ask, bright, inSight, slow, stand, type SlowLamp } from './slowtrace';
import { askDay, day, hour, lookDay, standDay, windows } from './slowday';
let t: Tracer | null = null, next: { id: number; lights: Lights } | null = null;
const w = self as unknown as { onmessage: (e: MessageEvent) => void; postMessage: (m: unknown, move?: Transferable[]) => void };
w.onmessage = (e) => {
  const m = e.data;
  try {
    if (m.soup) { const t0 = performance.now(); t = new Tracer(m.soup, m.floors, m.house, m.opt); const map = t.packMap(); w.postMessage({ plan: t.plan, map, hang: t.hang, ms: performance.now() - t0, points: t.count, tris: m.soup.tris }, [map.buffer]); }
    if (m.lights) { next = m; setTimeout(run, 0); }   // the newest hour asked for wins
    if (m.slow) slowly(m);
  } catch (err) { w.postMessage({ error: String(err) }); }
};
function run() {
  if (!t || !next) return; const { id, lights } = next; next = null; const t0 = performance.now();
  try { t.light(lights); const data = t.pack(); w.postMessage({ id, data, ms: performance.now() - t0 }, [data.buffer]); } catch (err) { w.postMessage({ error: String(err) }); }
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
  } catch (err) { back({ error: String(err) }); }
}
