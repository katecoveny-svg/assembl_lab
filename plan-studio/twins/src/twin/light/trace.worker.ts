// The tracer in a worker of its own, so the 3D view keeps moving while light is worked out.
import { Tracer, type Lights } from './trace';
let t: Tracer | null = null, next: { id: number; lights: Lights } | null = null;
const w = self as unknown as { onmessage: (e: MessageEvent) => void; postMessage: (m: unknown, move?: Transferable[]) => void };
w.onmessage = (e) => {
  const m = e.data;
  try {
    if (m.soup) { const t0 = performance.now(); t = new Tracer(m.soup, m.floors, m.house, m.opt); const map = t.packMap(); w.postMessage({ plan: t.plan, map, hang: t.hang, ms: performance.now() - t0, points: t.count, tris: m.soup.tris }, [map.buffer]); }
    if (m.lights) { next = m; setTimeout(run, 0); }   // the newest hour asked for wins
  } catch (err) { w.postMessage({ error: String(err) }); }
};
function run() {
  if (!t || !next) return; const { id, lights } = next; next = null; const t0 = performance.now();
  try { t.light(lights); const data = t.pack(); w.postMessage({ id, data, ms: performance.now() - t0 }, [data.buffer]); } catch (err) { w.postMessage({ error: String(err) }); }
}
