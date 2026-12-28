// Others to help follow the light. Half a million rays go out from the points of a house and none of them has to wait for another, so they are shared
// round: each helper has the building, and casts the rays of every fourth point or so. The worker that is asked for the light (trace.worker.ts) gives them
// out, does a share itself, and makes of it all exactly what it would have made alone. One that has not turned up by the time there are rays to cast is not
// waited for, and one that stops has its share done for it.
import type { Boxes, From, Hands, Met } from './trace';

/* eslint-disable @typescript-eslint/no-explicit-any */
export class Crew implements Hands {
  of = 1; private here: MessagePort[] = []; private at: MessagePort[] = []; private gone = new Set<MessagePort>(); private waiting = new Map<MessagePort, (m: any) => void>();
  constructor(private ports: MessagePort[] = []) { for (const p of ports) p.onmessage = (e) => { if (e.data.here) this.here.push(p); else this.hear(p, e.data); }; }
  private hear(p: MessagePort, m: any) { const f = this.waiting.get(p); this.waiting.delete(p); f?.(m); }
  /** one of them has stopped */
  lost(n: number) { const p = this.ports[n]; if (!p) return; this.gone.add(p); this.here = this.here.filter((q) => q !== p); this.hear(p, null); }
  private ask(p: MessagePort, m: unknown): Promise<any> { return this.gone.has(p) ? Promise.resolve(null) : new Promise((f) => { this.waiting.set(p, f); p.postMessage(m); }); }
  cast(B: Boxes, from: From): Promise<Met | null>[] { this.at = [...this.here]; this.of = this.at.length + 1; const { box, link, e, nrm, kind } = B; return this.at.map((p, i) => this.ask(p, { boxes: { box, link, e, nrm, kind }, from, i: i + 1, of: this.of })); }
  sees(sun: ArrayLike<number> | null, lamps: ArrayLike<number>[]): Promise<Uint32Array | null>[] { return this.at.map((p) => this.ask(p, { sun, lamps })); }
}
