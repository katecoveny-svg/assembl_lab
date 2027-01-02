// shape.mjs  Finds the product by itself. The photos are the same but for its colour, so wherever they differ is where the colour is. From that come
// the three drawings the paint needs (pour.mjs). If the photos don't line up, nothing is claimed: the whole picture is painted instead.
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
const soft = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** every photo cut to one shape, the first one's */
export const shapeOf = img => Math.max(.62, Math.min(1.7, img.naturalHeight / img.naturalWidth))
/** move: how far this photo sits off the first, as a share of its width (steady). Every photo in a set is then drawn a touch larger, so no edge shows. */
export function fitted (img, w, h, move = [0, 0], room = 0) { const c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }), W = img.naturalWidth || img.width, H = img.naturalHeight || img.height, k = Math.max(w / W, h / H) * (1 + 2 * room); g.imageSmoothingQuality = 'high'; g.fillStyle = '#f9f6f2'; g.fillRect(0, 0, w, h); g.drawImage(img, (w - W * k) / 2 + move[0] * w, (h - H * k) / 2 + move[1] * w, W * k, H * k); return c }
/** how far each photo has moved against the first: lay its edges over the first one's and slide until they meet. Small moves only. lists: r,g,b,a, all w by h */
export function steady (lists, w, h) {
  const lines = (a, s) => { const W = Math.floor(w / s), H = Math.floor(h / s), l = new Float32Array(W * H), e = new Float32Array(W * H); for (let y = 0; y < H * s; y++) for (let x = 0; x < W * s; x++) { const i = (y * w + x) * 4; l[(y / s | 0) * W + (x / s | 0)] += Math.log(24 + a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11) / (s * s) } for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; e[i] = Math.min(.5, Math.abs(l[i + 1] - l[i - 1]) + Math.abs(l[i + W] - l[i - W])) } return [e, W, H] }
  const look = (s, r, from) => { const [A, W, H] = lines(lists[0], s), m = r + 2 + Math.ceil(Math.max(...from.flat().map(Math.abs)) / s); return lists.map((a, n) => { if (!n) return [0, 0]; const [B] = lines(a, s), fx = Math.round(from[n][0] / s), fy = Math.round(from[n][1] / s), off = (p, q) => { let t = 0; for (let y = m; y < H - m; y += s > 2 ? 1 : 2) for (let x = m; x < W - m; x++) { const d = A[y * W + x] - B[(y - q) * W + x - p]; t += d * d } return t }; let best = off(fx, fy), at = [fx, fy]; for (let q = -r; q <= r; q++) for (let p = -r; p <= r; p++) { const t = off(fx + p, fy + q); if (t < best * .985) { best = t; at = [fx + p, fy + q] } } return [at[0] * s, at[1] * s] }) }
  return look(1, 3, look(4, 4, lists.map(() => [0, 0]))).map(([x, y]) => [x / w, y / w])
}

/** lists: one list of r,g,b,a for each photo, all w by h. Gives how different they are at every point, where the product is, and whether to believe it. */
export function difference (lists, w, h) {
  const n = w * h, d = new Float32Array(n), one = new Float32Array(n), light = new Float32Array(n)
  for (let i = 0; i < n; i++) { let t = 0; for (let k = 0; k < 3; k++) { let lo = 255, hi = 0; for (const a of lists) { const v = a[i * 4 + k]; if (v < lo) lo = v; if (v > hi) hi = v } t += hi - lo; if (hi > light[i]) light[i] = hi } one[i] = t / 3 }
  // a little calmer: each point with its eight neighbours
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, c = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const X = x + p, Y = y + q; if (X >= 0 && Y >= 0 && X < w && Y < h) { s += one[Y * w + X]; c++ } } d[y * w + x] = s / c }
  const order = Float32Array.from(d).sort(), quiet = order[n * .30 | 0], middle = order[n >> 1], top = order[n * .985 | 0], line = Math.max(13, quiet * 2 + 6, (quiet + top) * .26)
  // in the dark the same change of colour is a smaller number
  let on = new Uint8Array(n); for (let i = 0; i < n; i++) on[i] = d[i] > Math.max(7, line * Math.min(1, .4 + light[i] / 180)) ? 1 : 0
  // close small gaps, then keep only what is large
  const grow = (a, r, v) => { const o = a.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (a[y * w + x] === v) continue; for (let q = -r; q <= r && o[y * w + x] !== v; q++) for (let p = -r; p <= r; p++) { const X = x + p, Y = y + q; if (p * p + q * q <= r * r + 1 && X >= 0 && Y >= 0 && X < w && Y < h && a[Y * w + X] === v) { o[y * w + x] = v; break } } } return o }
  const R = Math.max(1, Math.round(w / 130)); on = grow(grow(on, R, 1), R, 0)
  const name = new Int32Array(n), sizes = [0], stack = []; for (let i = 0; i < n; i++) { if (!on[i] || name[i]) continue; const id = sizes.push(0) - 1; stack.push(i); name[i] = id; while (stack.length) { const j = stack.pop(), x = j % w; sizes[id]++; for (const k of [x && j - 1, x < w - 1 && j + 1, j - w, j + w]) if (k > 0 && k < n && on[k] && !name[k]) { name[k] = id; stack.push(k) } } }
  const big = Math.max(...sizes), body = new Uint8Array(n); let area = 0; for (let i = 0; i < n; i++) if (name[i] && sizes[name[i]] > big * .06 && sizes[name[i]] > n * .0012) { body[i] = 1; area++ }
  // what is shut in by it belongs to it: a window in a door, the gap in a handle
  const out = new Uint8Array(n); for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1); while (stack.length) { const j = stack.pop(); if (out[j] || body[j]) continue; out[j] = 1; const x = j % w; if (x) stack.push(j - 1); if (x < w - 1) stack.push(j + 1); if (j >= w) stack.push(j - w); if (j < n - w) stack.push(j + w) }
  const whole = new Uint8Array(n); let x0 = w, y0 = h, x1 = 0, y1 = 0, all = 0; for (let i = 0; i < n; i++) if (!out[i]) { whole[i] = 1; all++; const x = i % w, y = i / w | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  const part = area / n, lined = quiet < 20 && middle < Math.max(24, top * .5) && part > .012 && part < .72 && top > 20, cutOff = x0 < 2 || x1 > w - 3 || y1 > h - 3, full = all / Math.max(1, (x1 - x0 + 1) * (y1 - y0 + 1))
  // cut a hair inside its edge, so none of what was behind comes with it
  const cut = grow(whole, 1, 0)
  return { d, line, top, light, body, whole, cut, lined, pop: lined && !cutOff && full > .3 && sizes.filter(s => s > big * .3).length === 1, bounds: [x0 / w, y0 / h, (x1 + 1) / w, (y1 + 1) / h] }
}
/** the same light in every photo: what lies outside the product should be as bright in each as in the first. Evens the lists, and says by how much, for r, g and b */
export function even (lists, r, w, h) {
  const a = lists[0]; return lists.map((b, n) => {
    const k = [1, 1, 1]; if (!n || !r.lined) return k; const sum = [0, 0, 0]; let c = 0
    for (let i = 0; i < w * h; i += 3) { const j = i * 4; if (r.whole[i] || Math.min(a[j], a[j + 1], a[j + 2], b[j], b[j + 1], b[j + 2]) < 24 || Math.max(a[j], a[j + 1], a[j + 2], b[j], b[j + 1], b[j + 2]) > 246) continue; for (let q = 0; q < 3; q++) sum[q] += Math.log(a[j + q] / b[j + q]); c++ }
    if (c < w * h * .01) return k; for (let q = 0; q < 3; q++) k[q] = Math.max(.75, Math.min(1.33, Math.exp(sum[q] / c))); lit(b, k); return k
  })
}
/** data: r,g,b,a, changed where it stands */
export function lit (data, k) { for (let i = 0; i < data.length; i += 4) for (let q = 0; q < 3; q++) data[i + q] = Math.min(255, data[i + q] * k[q] + .5); return data }
export const relit = (c, k) => { if (!k || k.every(x => Math.abs(x - 1) < .008)) return c; const g = c.getContext('2d'), m = g.getImageData(0, 0, c.width, c.height); lit(m.data, k); g.putImageData(m, 0, 0); return c }
/** the picture without the product: what is round it, drawn inwards. a: r,g,b,a. hide: 1 where the product is */
export function behind (a, hide, w, h) {
  const out = new Uint8ClampedArray(a), levels = []; let W = w, H = h, c = new Float32Array(w * h * 4); for (let i = 0; i < w * h; i++) { const k = hide[i] ? 0 : 1; for (let j = 0; j < 3; j++) c[i * 4 + j] = a[i * 4 + j] * k; c[i * 4 + 3] = k }
  while (W > 1 || H > 1) { levels.push([c, W, H]); const p = W + 1 >> 1, q = H + 1 >> 1, e = new Float32Array(p * q * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let j = 0; j < 4; j++) e[((y >> 1) * p + (x >> 1)) * 4 + j] += c[(y * W + x) * 4 + j]; for (let i = 0; i < p * q; i++) { const k = e[i * 4 + 3]; if (k > 1) for (let j = 0; j < 4; j++) e[i * 4 + j] /= k } c = e; W = p; H = q }
  while (levels.length) { const [f, p, q] = levels.pop(); for (let y = 0; y < q; y++) for (let x = 0; x < p; x++) { const i = (y * p + x) * 4; if (f[i + 3] >= 1) continue; const u = Math.min(W - 1, Math.max(0, x / 2 - .25)), v = Math.min(H - 1, Math.max(0, y / 2 - .25)), X = u | 0, Y = v | 0, s = u - X, t = v - Y, X1 = Math.min(W - 1, X + 1), Y1 = Math.min(H - 1, Y + 1), at = [[X, Y, (1 - s) * (1 - t)], [X1, Y, s * (1 - t)], [X, Y1, (1 - s) * t], [X1, Y1, s * t]]; let n = 0; const m = [0, 0, 0]; for (const [b, d, k] of at) { const z = (d * W + b) * 4, e = c[z + 3]; if (!e) continue; n += k; for (let j = 0; j < 3; j++) m[j] += c[z + j] / e * k } if (!n) continue; const have = f[i + 3]; for (let j = 0; j < 3; j++) f[i + j] += m[j] / n * (1 - have); f[i + 3] = 1 } c = f; W = p; H = q }
  for (let i = 0; i < w * h; i++) if (hide[i]) for (let j = 0; j < 3; j++) out[i * 4 + j] = c[i * 4 + j] / Math.max(1e-6, c[i * 4 + 3]); return out
}
/** photos: pictures already cut to one shape. Gives { shape, plate, bounds, pop, lined } with two canvases in it */
export function find (photos, wide = 480) {
  const w = wide, h = Math.round(wide * photos[0].height / photos[0].width), lists = photos.map(p => { const c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(p, 0, 0, w, h); return g.getImageData(0, 0, w, h).data }), gains = even(lists, difference(lists, w, h), w, h), r = difference(lists, w, h), shape = canvas(w, h), g = shape.getContext('2d'), im = g.createImageData(w, h)
  const feather = m => { const o = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, c = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const X = x + p, Y = y + q; if (X >= 0 && Y >= 0 && X < w && Y < h) { s += m[Y * w + X]; c++ } } o[y * w + x] = s / c } return o }, whole = feather(r.cut)
  for (let i = 0; i < w * h; i++) { im.data[i * 4] = r.lined ? 255 * (r.whole[i] ? soft(.3, .9, r.d[i] / (r.line * Math.min(1, .25 + r.light[i] / 150))) : soft(r.line * 1.2, r.line * 2.4, r.d[i])) : 255; im.data[i * 4 + 1] = r.lined ? 255 * whole[i] : 0; im.data[i * 4 + 3] = 255 } g.putImageData(im, 0, 0)
  const plate = canvas(w, h), b = plate.getContext('2d'), e = b.createImageData(w, h); let hide = r.whole; if (r.lined) { const k = Math.round(w / 90); const m = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (r.whole[y * w + x]) for (const [p, q] of [[0, 0], [k, 0], [-k, 0], [0, k], [0, -k], [k, k], [-k, k], [k, -k], [-k, -k]]) { const X = x + p, Y = y + q; if (X >= 0 && Y >= 0 && X < w && Y < h) m[Y * w + X] = 1 } hide = m } else hide = new Uint8Array(w * h)
  e.data.set(behind(lists[0], hide, w, h)); b.putImageData(e, 0, 0); return { shape, plate, bounds: r.lined ? r.bounds : [0, 0, 1, 1], pop: r.pop, lined: r.lined, gains }
}
/** the colour somebody would say it is: from the lighter half of where the paint is */
export function colourIn (photo, shape) { const w = 120, h = Math.round(120 * photo.height / photo.width), read = p => { const c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(p, 0, 0, w, h); return g.getImageData(0, 0, w, h).data }, a = read(photo), m = read(shape), l = []; for (let i = 0; i < w * h; i++) if (m[i * 4] > 150 && m[i * 4 + 1] > 150) l.push([a[i * 4], a[i * 4 + 1], a[i * 4 + 2]]); if (l.length < 12) return ''; l.sort((p, q) => (p[0] + p[1] + p[2]) - (q[0] + q[1] + q[2])); const t = l.slice(l.length * .5 | 0, l.length * .9 | 0), s = [0, 0, 0]; for (const p of t) for (let k = 0; k < 3; k++) s[k] += p[k] / t.length; return '#' + s.map(x => Math.round(x).toString(16).padStart(2, '0')).join('') }
