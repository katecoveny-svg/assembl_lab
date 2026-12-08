const ALLOWED_ORIGINS = [
  'https://lab.assembl.co.nz',
  'https://assembl.co.nz',
  'https://www.assembl.co.nz',
  'http://localhost',
  'http://127.0.0.1'
];

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.some((base) => origin === base || origin.startsWith(base + ':'))) return true;
  if (/^https:\/\/[a-z0-9-]+\.pages\.dev$/i.test(origin)) return true;
  return false;
}

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': isAllowedOrigin(origin) && origin ? origin : 'https://lab.assembl.co.nz',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json'
  };
}

export async function onRequestOptions(context) {
  return new Response(null, { status: 204, headers: corsHeaders(context.request.headers.get('Origin') || '') });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const headers = corsHeaders(origin);

  if (!isAllowedOrigin(origin)) {
    return new Response(JSON.stringify({ error: 'Origin not allowed' }), { status: 403, headers });
  }

  const apiKey = env.GEMINI_API_KEY || env.GOOGLE_API_KEY || env.GOOGLE_GEMINI_API_KEY || env.VITE_GEMINI_API_KEY;
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'No Gemini API key found in Cloudflare Pages variables (checked GEMINI_API_KEY, GOOGLE_API_KEY, GOOGLE_GEMINI_API_KEY).' }), { status: 500, headers });
  }

  let body;
  try { body = await request.json(); } catch { return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400, headers }); }

  const parts = Array.isArray(body && body.parts) ? body.parts : null;
  if (!parts || parts.length === 0 || parts.length > 8) {
    return new Response(JSON.stringify({ error: 'Invalid parts payload' }), { status: 400, headers });
  }

  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(apiKey), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2, maxOutputTokens: 1024 }
      })
    });
    const data = await res.json();
    if (!res.ok) {
      return new Response(JSON.stringify({ error: (data && data.error && data.error.message) || ('Gemini HTTP ' + res.status) }), { status: res.status, headers });
    }
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return new Response(JSON.stringify({ text }), { status: 200, headers });
  } catch (err) {
    return new Response(JSON.stringify({ error: err?.message || 'Upstream error' }), { status: 502, headers });
  }
}
