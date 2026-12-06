// assembl lab · Auckland live: the homepage hero path. t 0 → 1 moves the camera Harbour → City → Ferry Building, and the
// first part of the path carries the LiDAR look (points) into the photo city. Pure functions so tests can check them.
export const HERO_BEATS = [
  { t: 0.0, view: 'harbour' },
  { t: 0.5, view: 'city' },
  { t: 1.0, view: 'ferry-building' },
];
// LiDAR points at t = 0, fully the photo city by t = 0.18
export const LOOK_END = 0.18;
const smooth = (x) => x * x * (3 - 2 * x);
const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

export function heroPose(t, views) {
  const x = Math.min(1, Math.max(0, Number(t) || 0));
  let i = 0; while (i < HERO_BEATS.length - 2 && x > HERO_BEATS[i + 1].t) i++;
  const a = HERO_BEATS[i], b = HERO_BEATS[i + 1], k = smooth((x - a.t) / (b.t - a.t));
  const va = views[a.view], vb = views[b.view];
  return { t: lerp3(va.t, vb.t, k), p: lerp3(va.p, vb.p, k), look: smooth(Math.min(1, x / LOOK_END)) };
}

// Same allowed origins as the lab's other embeds (landing/EMBED.md)
export const HERO_EMBED_ORIGIN_OK = (o) => {
  try {
    const h = new URL(o).hostname;
    return h === 'localhost' || h === '127.0.0.1' || h === 'assembl.co.nz' || h.endsWith('.assembl.co.nz') || h.endsWith('.pages.dev') || h.endsWith('.assembl-studio.workers.dev');
  } catch { return false; }
};
