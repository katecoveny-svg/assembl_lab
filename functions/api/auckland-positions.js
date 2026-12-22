// GET /api/auckland-positions: where Auckland's buses, trains and ferries are, for Auckland Live.
// One shared copy per Cloudflare data centre, kept for 40 seconds, so a page full of visitors still costs AT about one
// request a minute. The key is the Pages secret AT_API_KEY: it goes only in AT's header and is never sent back or logged.
// The snapshot shape and freshness rules are shared with workers/auckland-transit.
import { AT_POSITIONS, availableSnapshot, buildSnapshot, json } from '../../workers/auckland-transit/src/positions.mjs';

const KEEP_S = 40, FAIL_S = 60, BACKOFF_S = 900;
let pending = null;

async function refresh(key, fetcher = fetch) {
  const fail = (error, keep = FAIL_S) => ({ status: 503, keep, body: { error } });
  try {
    const res = await fetcher(AT_POSITIONS, {
      headers: { 'Ocp-Apim-Subscription-Key': key, Accept: 'application/json' }, redirect: 'manual', signal: AbortSignal.timeout(8000),
    });
    if (res.status === 429) return fail('at_rate_limited', BACKOFF_S);
    if (res.status === 401 || res.status === 403) return fail('at_access_denied', 300);
    if (!res.ok) return fail('at_unavailable');
    return { status: 200, keep: KEEP_S, body: buildSnapshot(await res.json(), Date.now()) };
  } catch (e) {
    return fail(['stale_feed', 'no_fresh_fixes', 'invalid_feed'].includes(e?.message) ? e.message : 'positions_refresh_failed');
  }
}

export async function onRequestGet({ request, env, waitUntil }) {
  const url = new URL(request.url);
  if (url.search) return json({ error: 'not_found' }, 404);
  const key = typeof env?.AT_API_KEY === 'string' ? env.AT_API_KEY.trim() : '';
  if (!key) return json({ error: 'positions_not_configured' }, 503);
  const cache = globalThis.caches?.default, slot = new Request(url.origin + '/api/auckland-positions/__shared');
  try {
    const hit = await cache?.match(slot);
    if (hit) {
      const kept = await hit.json();
      if (kept.status !== 200) return json(kept.body, kept.status);
      const fresh = availableSnapshot(kept.body, Date.now());
      if (fresh) return json(fresh);
    }
  } catch { /* ask AT instead */ }
  pending ??= refresh(key).finally(() => { pending = null; });
  const out = await pending;
  if (cache) {
    const put = cache.put(slot, new Response(JSON.stringify(out), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=' + out.keep } })).catch(() => {});
    if (waitUntil) waitUntil(put); else await put;
  }
  return json(out.body, out.status);
}
