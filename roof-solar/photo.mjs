// roof-solar · the place from above: LINZ's open aerial photos, read straight from its public bucket (CC BY 4.0) by the visitor's own
// browser, the same way as the LiDAR. photos.json says which sets cover which part of the country (tools/aerial/list.mjs writes it).
//
//   await readPhoto({ lat, lon, e, n }, half, px)   a square of land, `half` metres each way, about px metres to a pixel
//   → { canvas, half, title, year, by, metres }     north at the top; null where LINZ has no photo that can be read
import { openCog } from "./linz/cog.js";
import { sheetAt } from "./linz/nztm.js";
import { decodeLerc2 } from "./linz/lerc.js";

const BUCKET = "https://nz-imagery.s3.ap-southeast-2.amazonaws.com/";
let sets = null;
const list = (f) => (sets ??= f(new URL("./photos.json?v=1", import.meta.url)).then((r) => { if (!r.ok) throw new Error(`photos.json ${r.status}`); return r.json(); }).catch((e) => { sets = null; throw e; }));

/** LINZ's sheet tile over a point at one scale. At 1:500 its names count in three digits, at every other scale in two. */
export function sheetTile(e, n, scale) {
  const s = sheetAt(e, n); if (!s) return null;
  const w = (s.width * scale) / 50000, h = (s.height * scale) / 50000, c = Math.floor((e - s.left) / w), r = Math.floor((s.top - n) / h), d = scale === 500 ? 3 : 2;
  return { name: `${s.code}_${scale}_${String(r + 1).padStart(d, "0")}${String(c + 1).padStart(d, "0")}`, left: s.left + c * w, top: s.top - r * h, width: w, height: h };
}

export async function readPhoto(at, half, px, { fetch: f = (...a) => fetch(...a), signal, only = null } = {}) {
  const near = only ? [only] : (await list(f)).filter((s) => at.lon >= s.b[0] && at.lon <= s.b[2] && at.lat >= s.b[1] && at.lat <= s.b[3]).slice(0, 10);
  for (const set of near) try {
    const url = (t) => `${BUCKET}${set.p}/rgb/2193/${t.name}.tiff`, open = (t) => openCog(url(t), { fetch: f, signal, headBytes: set.s > 1000 ? 65536 : 16384 }).catch((e) => { if (e.notFound) return null; throw e; });
    const middle = sheetTile(at.e, at.n, set.s), first = middle && (await open(middle));
    if (!first || first.levels[0].compression !== "webp" || first.epsg !== 2193) continue;
    const n = Math.round((2 * half) / px), canvas = document.createElement("canvas"); canvas.width = canvas.height = n;
    const x = canvas.getContext("2d"), left = at.e - half, top = at.n + half, k = n / (2 * half); x.imageSmoothingQuality = "high";
    const tiles = new Map(); for (let e = left; ; e = Math.min(e + middle.width, at.e + half)) { for (let m = top; ; m = Math.max(m - middle.height, at.n - half)) { const t = sheetTile(e, m, set.s); if (t) tiles.set(t.name, t); if (m <= at.n - half) break; } if (e >= at.e + half) break; }
    await Promise.all([...tiles.values()].map(async (t) => {
      const cog = t.name === middle.name ? first : await open(t); if (!cog) return;
      // the smallest picture in the file that is still as sharp as asked for
      let q = 0; while (q + 1 < cog.levels.length && cog.pixel[0] * cog.levels[q + 1].factor <= px * 1.4) q++;
      const L = cog.levels[q], m = cog.pixel[0] * L.factor, [oe, on] = cog.origin, want = [], w = L.tileWidth * m, h = L.tileHeight * m;
      for (let ty = Math.max(0, Math.floor((on - top) / h)); ty < L.down && on - ty * h > at.n - half; ty++) for (let tx = Math.max(0, Math.floor((left - oe) / w)); tx < L.across && oe + tx * w < at.e + half; tx++) want.push([tx, ty]);
      await Promise.all((await cog.tileRanges(q, want)).map(async (r) => {
        if (!r) return; const b = await createImageBitmap(new Blob([await cog.tileBytes(r)], { type: "image/webp" }));
        // a hair over its own size, so no line shows where two pieces meet
        x.drawImage(b, (oe + r.tx * w - left) * k, (top - on + r.ty * h) * k, w * k + 0.6, h * k + 0.6); b.close?.();
      }));
    }));
    if (!x.getImageData(n >> 1, n >> 1, 1, 1).data[3]) continue; // the set covers the district but not this spot
    x.globalCompositeOperation = "destination-over"; x.fillStyle = "#3d7486"; x.fillRect(0, 0, n, n); // out at sea there is no photo
    return { canvas, half, at, set, title: set.t, year: set.y, by: set.by, metres: set.m };
  } catch (e) { if (signal?.aborted) throw e; console.warn(`Aerial photo ${set.p} could not be read`, e); } // on to the next set
  return null;
}

/** the lie of the land further out, from LINZ's national 1 m ground model at one of its smaller sizes: { n, originE, originN, cell, data } */
export async function readRelief(at, half, { fetch: f = (...a) => fetch(...a), signal } = {}) {
  const s = sheetAt(at.e, at.n); if (!s) return null;
  const cog = await openCog(`https://nz-elevation.s3.ap-southeast-2.amazonaws.com/new-zealand/new-zealand/dem_1m/2193/${s.code}.tiff`, { fetch: f, signal }).catch((e) => { if (e.notFound) return null; throw e; }); if (!cog) return null;
  let q = 0; while (q + 1 < cog.levels.length && cog.levels[q + 1].factor <= 8) q++;
  const L = cog.levels[q], cell = cog.pixel[0] * L.factor, n = Math.ceil((2 * half) / cell) + 2, c0 = Math.floor((at.e - half - s.left) / cell), r0 = Math.floor((s.top - at.n - half) / cell), data = new Float32Array(n * n).fill(NaN), want = [];
  for (let ty = Math.max(0, Math.floor(r0 / L.tileHeight)); ty < L.down && ty * L.tileHeight < r0 + n; ty++) for (let tx = Math.max(0, Math.floor(c0 / L.tileWidth)); tx < L.across && tx * L.tileWidth < c0 + n; tx++) want.push([tx, ty]);
  await Promise.all((await cog.tileRanges(q, want)).map(async (r) => {
    if (!r) return; const ox = r.tx * L.tileWidth, oy = r.ty * L.tileHeight, w = [Math.max(c0, ox) - ox, Math.max(r0, oy) - oy, Math.min(c0 + n, ox + L.tileWidth) - ox, Math.min(r0 + n, oy + L.tileHeight) - oy], d = decodeLerc2(await cog.tileBytes(r), { window: w });
    for (let y = 0; y < d.outHeight; y++) for (let x = 0; x < d.outWidth; x++) { const v = d.data[y * d.outWidth + x]; if (v !== cog.nodata && v > -1000) data[(oy + w[1] + y - r0) * n + ox + w[0] + x - c0] = v; }
  }));
  return { n, cell, originE: s.left + (c0 + 0.5) * cell, originN: s.top - (r0 + 0.5) * cell, data };
}
