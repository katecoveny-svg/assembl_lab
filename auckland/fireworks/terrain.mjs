// assembl lab · Auckland fireworks: the ground, the buildings and the LiDAR surface, read from the same baked files as
// /auckland/live/ (see ../live/SOURCE.md). No three.js here, so the spots list works when WebGL does not.
import { AREA, ORIGIN } from '../live/transit.js';

export const WM = AREA.maxX - AREA.minX, HM = AREA.maxY - AREA.minY, X0 = AREA.minX - ORIGIN.E, Z0 = ORIGIN.N - AREA.maxY;
export const LAND_MIN = 0.6;

export function makeGround(head, buf) {
  const GW = head.width, GH = head.height, STEP = head.stepMetres, grid = new Int16Array(buf);
  const rawH = (i, j) => grid[Math.min(GH - 1, Math.max(0, j)) * GW + Math.min(GW - 1, Math.max(0, i))] / 10;
  function groundAt(x, z) {
    if (x < X0 || x > X0 + WM || z < Z0 || z > Z0 + HM) return 0;
    const gx = (x - X0) / STEP, gz = (z - Z0) / STEP, i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
    return Math.max(LAND_MIN, (rawH(i, j) * (1 - fx) + rawH(i + 1, j) * fx) * (1 - fz) + (rawH(i, j + 1) * (1 - fx) + rawH(i + 1, j + 1) * fx) * fz);
  }
  return { GW, GH, STEP, rawH, groundAt };
}

// buildings.bin: int16 stream per outline: tier, height dm, min height dm, ground dm, n, n × (x, z) in half metres
export function parseBuildings(buf) {
  const w = new Int16Array(buf), out = [];
  for (let k = 0; k < w.length;) {
    const tier = w[k], h = w[k + 1] / 10, mh = w[k + 2] / 10, g = w[k + 3] / 10, n = w[k + 4]; k += 5;
    const pts = []; let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < n; i++) { const x = w[k + i * 2] / 2, z = w[k + i * 2 + 1] / 2; pts.push([x, z]); if (x < minX) minX = x; if (x > maxX) maxX = x; if (z < minZ) minZ = z; if (z > maxZ) maxZ = z; }
    k += n * 2; out.push({ tier, h, mh, g, pts, minX, maxX, minZ, maxZ });
  }
  return out;
}

// LINZ Auckland Part 1 2024 LiDAR surface heights around the city centre (/landing/ov-h.bin, 4 m cells, CC BY 4.0):
// delta-coded int16 decimetres with a +5 m offset, rows north to south.
export function decodeLidar(bytes, g) {
  const d = new Int16Array(bytes.buffer, bytes.byteOffset, g.w * g.h), h = new Float32Array(g.w * g.h);
  for (let j = 0; j < g.h; j++) { let v = 0; for (let i = 0; i < g.w; i++) { v += d[j * g.w + i]; h[j * g.w + i] = v / 10 - 5; } }
  const wx = g.west - ORIGIN.E, nz = ORIGIN.N - g.north;
  return function lidarAt(x, z) {
    const i = Math.floor((x - wx) / g.cell), j = Math.floor((z - nz) / g.cell);
    return i < 0 || j < 0 || i >= g.w || j >= g.h ? null : h[j * g.w + i];
  };
}

async function gunzip(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

// Browser loader. The land/sea mask is the alpha of ground-colour.webp (OSM water polygons), read on a 2D canvas.
export async function loadTerrain({ lidar = true } = {}) {
  const DATA = new URL('../live/data/', import.meta.url).href;
  const img = new Image(); img.decoding = 'async'; img.src = DATA + 'ground-colour.webp';
  const [head, hBuf, bBuf] = await Promise.all([
    fetch(DATA + 'ground-height.json').then((r) => r.json()), fetch(DATA + 'ground-height.bin').then((r) => r.arrayBuffer()),
    fetch(DATA + 'buildings.bin').then((r) => r.arrayBuffer()), img.decode(),
  ]);
  const ground = makeGround(head, hBuf), buildings = parseBuildings(bBuf);
  const mw = 1024, mh = Math.round(mw * img.naturalHeight / img.naturalWidth), c = document.createElement('canvas'); c.width = mw; c.height = mh;
  const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0, mw, mh); const mask = ctx.getImageData(0, 0, mw, mh).data;
  const isLand = (x, z) => { const u = Math.floor((x - X0) / WM * mw), v = Math.floor((z - Z0) / HM * mh); return u < 0 || v < 0 || u >= mw || v >= mh ? false : mask[(v * mw + u) * 4 + 3] > 127; };
  let lidarAt = null;
  if (lidar) try {
    const meta = await (await fetch('/landing/meta.json')).json();
    lidarAt = decodeLidar(await gunzip('/landing/ov-h.bin'), meta.grids.ov);
  } catch (e) { console.warn('LiDAR surface unavailable; line of sight uses the ground and mapped buildings only', e); }
  return { ...ground, buildings, isLand, lidarAt, image: img, heightAt: (x, z) => (isLand(x, z) ? ground.groundAt(x, z) : 0) };
}
