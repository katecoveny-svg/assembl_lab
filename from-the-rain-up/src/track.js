// A value that follows the journey: give it places and values and it runs smoothly through them without overshooting
export const track = pts => {
  const n = pts.length, x = pts.map(p => p[0]), y = pts.map(p => p[1]), d = [], m = []
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]))
  m.push(0); for (let i = 1; i < n - 1; i++) { const a = d[i - 1], b = d[i], h0 = x[i] - x[i - 1], h1 = x[i + 1] - x[i]; m.push(a * b <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b)) } m.push(0)
  return s => { if (s <= x[0]) return y[0]; if (s >= x[n - 1]) return y[n - 1]; let i = 0; while (s > x[i + 1]) i++; const h = x[i + 1] - x[i], t = (s - x[i]) / h, a = t * t, b = a * t; return y[i] * (2 * b - 3 * a + 1) + m[i] * h * (b - 2 * a + t) + y[i + 1] * (3 * a - 2 * b) + m[i + 1] * h * (b - a) }
}
export const ltrack = pts => { const f = track(pts.map(([s, v]) => [s, Math.log(v)])); return s => Math.exp(f(s)) }
export const ramp = (a, b, s) => { const t = Math.min(1, Math.max(0, (s - a) / (b - a))); return t * t * (3 - 2 * t) } // a may be the larger
