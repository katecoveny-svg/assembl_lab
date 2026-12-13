import { AT_POSITIONS, SNAPSHOT_NAME, availableSnapshot, buildSnapshot, json } from './positions.mjs';

const SOURCE_PERIOD_MS = 60_000;
const REQUEST_TIMEOUT_MS = 8_000;
const SNAPSHOT_KEY = 'positions';
const PUBLIC_PATH = '/api/auckland-positions';
const READ_CACHE_S = 8;

function withCacheControl(response, value) {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', value);
  return new Response(response.body, { status: response.status, headers });
}

export default {
  // The one public route is read-only. It cannot apply client query parameters to AT.
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== PUBLIC_PATH || url.search) return json({ error: 'not_found' }, 404);
    if (request.method !== 'GET') {
      return new Response(null, { status: 405, headers: { Allow: 'GET', 'Cache-Control': 'no-store' } });
    }
    // An optional per-edge cache reduces duplicate reads. It is not the upstream quota guard.
    const cache = globalThis.caches?.default;
    const cacheKey = new Request(url.origin + PUBLIC_PATH);
    try {
      const hit = await cache?.match(cacheKey);
      if (hit) return withCacheControl(hit, 'no-store');
    } catch { /* Continue directly to the snapshot. */ }
    try {
      const binding = env.AT_POSITIONS_SNAPSHOT;
      const response = await binding.get(binding.idFromName(SNAPSHOT_NAME)).fetch('https://positions.internal/snapshot');
      if (response.ok && cache && ctx) {
        ctx.waitUntil(cache.put(cacheKey, withCacheControl(response.clone(), 'public, max-age=' + READ_CACHE_S)).catch(() => {}));
      }
      return response;
    } catch {
      return json({ error: 'positions_unavailable' }, 503);
    }
  },
  async scheduled(controller, env) {
    const singleton = env.AT_POSITIONS_SNAPSHOT.get(env.AT_POSITIONS_SNAPSHOT.idFromName(SNAPSHOT_NAME));
    const result = await singleton.fetch('https://positions.internal/refresh', {
      method: 'POST',
      body: String(controller.scheduledTime),
    });
    // Errors are bounded codes; never log the provider response, URL with a key, or credential.
    if (!result.ok) console.warn('AT positions:', (await result.json()).error);
  },
};

export class AtPositionsSnapshot {
  constructor(state, env) {
    this.state = state;
    this.env = env;
  }

  async fetch(request) {
    const pathname = new URL(request.url).pathname;
    if (pathname === '/snapshot' && request.method === 'GET') {
      const snapshot = availableSnapshot(await this.state.storage.get(SNAPSHOT_KEY), Date.now());
      return snapshot ? json(snapshot) : json({ error: 'positions_unavailable' }, 503);
    }
    if (pathname !== '/refresh' || request.method !== 'POST') return json({ error: 'not_found' }, 404);

    const scheduledTime = Number(await request.text());
    const now = Date.now();
    if (!Number.isSafeInteger(scheduledTime) || scheduledTime % SOURCE_PERIOD_MS !== 0 ||
        scheduledTime > now || now - scheduledTime >= SOURCE_PERIOD_MS) {
      return json({ error: 'invalid_schedule' }, 400);
    }
    if (!this.env.AT_API_KEY) return json({ error: 'positions_not_configured' }, 503);
    const tick = Math.floor(scheduledTime / SOURCE_PERIOD_MS);
    // Hold a global, durable one-attempt-per-scheduled-minute reservation, including failures.
    const claimed = await this.state.storage.transaction(async () => {
      const tx = this.state.storage;
      if ((await tx.get('backoff-until') ?? 0) > now) return false;
      const last = await tx.get('last-attempt');
      if (last != null && last >= tick) return false;
      await tx.put('last-attempt', tick);
      return true;
    });
    if (!claimed) return json({ status: 'skipped' });

    const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(AT_POSITIONS, {
        headers: { 'Ocp-Apim-Subscription-Key': this.env.AT_API_KEY, Accept: 'application/json' },
        redirect: 'manual',
        signal,
      });
      if (response.status === 429) {
        const raw = response.headers.get('Retry-After');
        const seconds = raw != null && /^\d+$/.test(raw) ? Number(raw) : (Date.parse(raw ?? '') - now) / 1000;
        const delay = Number.isFinite(seconds) ? Math.min(24 * 3600, Math.max(900, seconds)) : 900;
        await this.state.storage.put('backoff-until', now + delay * 1000);
        return json({ error: 'at_rate_limited' }, 503);
      }
      if ([401, 403].includes(response.status)) return json({ error: 'at_access_denied' }, 503);
      if (!response.ok) return json({ error: 'at_unavailable' }, 503);
      const input = await response.json();
      const snapshot = buildSnapshot(input, Date.now());
      // Do not replace a more recent tick's snapshot if a delayed request finishes afterwards.
      await this.state.storage.transaction(async () => {
        const tx = this.state.storage;
        if ((await tx.get('last-attempt')) === tick) await tx.put(SNAPSHOT_KEY, snapshot);
      });
      return json({ status: 'refreshed', count: snapshot.count });
    } catch {
      return json({ error: 'positions_refresh_failed' }, 503);
    }
  }
}
