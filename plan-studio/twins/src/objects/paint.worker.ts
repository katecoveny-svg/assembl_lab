// Draws the surfaces that are sent for (tex.ts, `ahead`), off the page's own thread.
import { pixels, recipes, type Recipe } from './recipes';
self.onmessage = (e: MessageEvent) => {
  const { n, key, args } = e.data as { n: number; key: keyof typeof recipes; args: unknown[] }, w = self as unknown as { postMessage(m: unknown, move?: Transferable[]): void };
  try { const all = pixels((recipes[key] as (...a: unknown[]) => Recipe)(...args)); w.postMessage({ n, all }, all.map((q) => q.buffer)); } catch { w.postMessage({ n }); }
};
