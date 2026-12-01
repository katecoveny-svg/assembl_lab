// Cloudflare Pages Function: /api/google-tiles
// Securely proxies Google Photorealistic 3D Tiles (Map Tiles API) using the
// Cloudflare Pages environment variable GOOGLE_MAPS_API_KEY so the secret key
// is never exposed in client-side JavaScript.
//
// Usage:
//   GET /api/google-tiles?status=1
//   GET /api/google-tiles?path=/v1/3dtiles/root.json
//   GET /api/google-tiles?path=/v1/3dtiles/datasets/...&session=...

const GOOGLE_ORIGIN = 'https://tile.googleapis.com';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function rewriteTileUris(node) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) rewriteTileUris(item);
    return;
  }
  if (typeof node.uri === 'string') {
    const raw = node.uri;
    if (raw.startsWith('/v1/3dtiles/') || raw.startsWith('https://tile.googleapis.com/v1/3dtiles/')) {
      const cleaned = raw.replace(/^https:\/\/tile\.googleapis\.com/, '');
      const u = new URL(cleaned, GOOGLE_ORIGIN);
      const q = new URLSearchParams();
      q.set('path', u.pathname);
      for (const [k, v] of u.searchParams.entries()) {
        if (k.toLowerCase() !== 'key') q.set(k, v);
      }
      node.uri = `/api/google-tiles?${q.toString()}`;
    }
  }
  for (const val of Object.values(node)) {
    if (val && typeof val === 'object') rewriteTileUris(val);
  }
}

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }
  if (request.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...CORS, 'Content-Type': 'application/json' }
    });
  }

  const url = new URL(request.url);
  const apiKey = (env.GOOGLE_MAPS_API_KEY || '').trim();

  if (url.searchParams.get('status') === '1') {
    return new Response(JSON.stringify({
      configured: Boolean(apiKey),
      provider: 'Google Photorealistic 3D Tiles (Map Tiles API)'
    }), {
      status: 200,
      headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
    });
  }

  if (!apiKey) {
    return new Response(JSON.stringify({
      error: 'GOOGLE_MAPS_API_KEY is not configured in Cloudflare Pages environment variables.'
    }), {
      status: 503,
      headers: { ...CORS, 'Content-Type': 'application/json' }
    });
  }

  const tilePath = url.searchParams.get('path') || '/v1/3dtiles/root.json';
  if (!tilePath.startsWith('/v1/3dtiles/')) {
    return new Response(JSON.stringify({ error: 'Invalid tile path. Must start with /v1/3dtiles/' }), {
      status: 400,
      headers: { ...CORS, 'Content-Type': 'application/json' }
    });
  }

  const upstream = new URL(tilePath, GOOGLE_ORIGIN);
  for (const [k, v] of url.searchParams.entries()) {
    if (k !== 'path' && k.toLowerCase() !== 'key') {
      upstream.searchParams.set(k, v);
    }
  }
  upstream.searchParams.set('key', apiKey);

  const upstreamRes = await fetch(upstream.toString(), {
    headers: { 'Accept-Encoding': 'gzip, br' }
  });

  if (!upstreamRes.ok) {
    const errText = await upstreamRes.text().catch(() => '');
    return new Response(JSON.stringify({
      error: `Google Map Tiles API error (${upstreamRes.status})`,
      detail: errText.slice(0, 300)
    }), {
      status: upstreamRes.status,
      headers: { ...CORS, 'Content-Type': 'application/json' }
    });
  }

  const contentType = upstreamRes.headers.get('content-type') || 'application/octet-stream';

  if (contentType.includes('application/json') || tilePath.endsWith('.json')) {
    const json = await upstreamRes.json();
    rewriteTileUris(json);
    return new Response(JSON.stringify(json), {
      status: 200,
      headers: {
        ...CORS,
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=300'
      }
    });
  }

  return new Response(upstreamRes.body, {
    status: 200,
    headers: {
      ...CORS,
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=86400'
    }
  });
}
