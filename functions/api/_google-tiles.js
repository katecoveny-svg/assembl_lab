// Cloudflare Pages Function: /api/google-tiles
// Server-side relay for Google Photorealistic 3D Tiles (Map Tiles API). The key lives only in the Cloudflare Pages
// environment variable GOOGLE_MAPS_API_KEY. It is added here, on the server, and is never sent to the browser, never put
// in a response, and never logged.
//
// Google's Map Tiles API policies (developers.google.com/maps/documentation/tile/policies, read 6 Dec 2026):
//  - no pre-fetching, storing or caching beyond what Google's own HTTP headers allow → we pass Google's Cache-Control,
//    ETag and Last-Modified through unchanged and never add our own longer cache, and we use no Cloudflare cache API;
//  - attribution from every displayed tile must be shown on screen → the page shows the combined copyright line and the
//    Google mark whenever these tiles are drawn;
//  - the policies say nothing against relaying requests from a server, so we relay (it is the only way to keep the
//    key out of the page). The session token Google returns in tile URLs is passed through; it is not a secret key.
//
// Usage:
//   GET /api/google-tiles?status=1                              → { configured: true|false }
//   GET /api/google-tiles/v1/3dtiles/root.json
//   GET /api/google-tiles/v1/3dtiles/datasets/.../x.glb?session=...
// Tile URLs keep their real path and file extension (.json / .glb): 3d-tiles-renderer picks its loader from the
// extension, so the old ?path= form loaded the tileset JSON but never a single mesh (fixed Dec 2026).
// ?path= is still accepted for old links.
// Served by functions/api/google-tiles/[[path]].js.

const GOOGLE_ORIGIN = 'https://tile.googleapis.com';
const PATH_OK = /^\/v1\/3dtiles\/[A-Za-z0-9_\-./]+$/;
const PASS_HEADERS = ['cache-control', 'etag', 'last-modified', 'expires', 'content-type'];

// Only our own pages may use the relay from a browser (a light guard against other sites spending the quota).
export function originAllowed(origin) {
  if (!origin) return true; // same-origin GETs from the page often carry no Origin header
  try {
    const h = new URL(origin).hostname;
    return h === 'localhost' || h === '127.0.0.1' || h === 'assembl.co.nz' || h.endsWith('.assembl.co.nz') ||
      h.endsWith('.pages.dev') || h.endsWith('.assembl-studio.workers.dev');
  } catch { return false; }
}

function cors(origin) {
  const h = { 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, If-None-Match, If-Modified-Since', Vary: 'Origin' };
  if (origin && originAllowed(origin)) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

const json = (body, status, extra) => new Response(JSON.stringify(body), { status, headers: { ...extra, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

// Rewrites tile URIs inside tileset JSON so the browser asks this relay, not Google. Any key parameter is dropped.
export function rewriteTileUris(node) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { for (const item of node) rewriteTileUris(item); return; }
  if (typeof node.uri === 'string') {
    const raw = node.uri;
    if (raw.startsWith('/v1/3dtiles/') || raw.startsWith(GOOGLE_ORIGIN + '/v1/3dtiles/')) {
      const u = new URL(raw.replace(GOOGLE_ORIGIN, ''), GOOGLE_ORIGIN);
      const q = new URLSearchParams();
      for (const [k, v] of u.searchParams.entries()) if (k.toLowerCase() !== 'key') q.set(k, v);
      const qs = q.toString();
      node.uri = `/api/google-tiles${u.pathname}${qs ? '?' + qs : ''}`;
    }
  }
  for (const val of Object.values(node)) if (val && typeof val === 'object') rewriteTileUris(val);
}

// Removes the key (and anything that looks like a Google API key) from text before it can leave the server.
export function scrub(text, key) {
  let s = String(text || '');
  if (key) s = s.split(key).join('[key]');
  return s.replace(/AIza[0-9A-Za-z_\-]{20,}/g, '[key]').replace(/([?&]key=)[^&\s"']+/gi, '$1[key]');
}

export async function onRequest({ request, env }) {
  const origin = request.headers.get('Origin');
  const CORS = cors(origin);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405, CORS);
  if (!originAllowed(origin)) return json({ error: 'Origin not allowed' }, 403, CORS);

  const url = new URL(request.url);
  const apiKey = String(env?.GOOGLE_MAPS_API_KEY || '').trim();

  if (url.searchParams.get('status') === '1') {
    return json({ configured: Boolean(apiKey), provider: 'Google Photorealistic 3D Tiles (Map Tiles API)' }, 200, CORS);
  }
  if (!apiKey) return json({ error: 'Google 3D tiles are not set up on this site.' }, 503, CORS);

  const sub = url.pathname.replace(/^\/api\/google-tiles/, '');
  const tilePath = (sub && sub !== '/' ? sub : url.searchParams.get('path')) || '/v1/3dtiles/root.json';
  if (!PATH_OK.test(tilePath) || tilePath.includes('..')) return json({ error: 'Invalid tile path' }, 400, CORS);

  const upstream = new URL(tilePath, GOOGLE_ORIGIN);
  for (const [k, v] of url.searchParams.entries()) if (k !== 'path' && k.toLowerCase() !== 'key') upstream.searchParams.set(k, v);
  upstream.searchParams.set('key', apiKey);

  const fwd = {};
  for (const h of ['if-none-match', 'if-modified-since']) { const v = request.headers.get(h); if (v) fwd[h] = v; }
  let res;
  try { res = await fetch(upstream.toString(), { headers: fwd, cf: { cacheTtl: 0, cacheEverything: false } }); }
  catch { return json({ error: 'Google Map Tiles API could not be reached' }, 502, CORS); }

  const out = { ...CORS };
  for (const h of PASS_HEADERS) { const v = res.headers.get(h); if (v) out[h] = v; }
  if (!out['cache-control']) out['cache-control'] = 'no-store'; // Google gave no caching permission: keep nothing

  if (res.status === 304) return new Response(null, { status: 304, headers: out });
  if (!res.ok) {
    const detail = scrub(await res.text().catch(() => ''), apiKey).slice(0, 200);
    return json({ error: `Google Map Tiles API error (${res.status})`, detail }, res.status, CORS);
  }

  const type = res.headers.get('content-type') || '';
  if (type.includes('json') || tilePath.endsWith('.json')) {
    const body = await res.json();
    rewriteTileUris(body);
    out['content-type'] = 'application/json';
    return new Response(scrub(JSON.stringify(body), apiKey), { status: 200, headers: out });
  }
  return new Response(res.body, { status: 200, headers: out });
}
