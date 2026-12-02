import test from 'node:test';
import assert from 'node:assert/strict';
import { FEEDS, runFeeds } from '../../api/_feeds/index.js';
import { clearMemo } from '../../api/_feeds/util.js';
import { onRequest as onLive } from '../../functions/api/live.js';
import { onRequest as onTrades } from '../../functions/api/trades-feeds.js';
import { tradesFeeds } from '../../api/trades-feeds.js';
import { FEEDS_FALLBACK } from '../../trades/js/feeds-fallback.js';
import { createStore, memoryBackend } from '../../architecture/js/store.js';
import { createSwitch } from '../../architecture/js/cloud.js';
import { mountAccount, probeAuthSettings } from '../../architecture/js/account.js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../../architecture/js/config.js';
import { fx, json, text, withFetch, host } from './helpers.mjs';

test.beforeEach(() => clearMemo());

test('runFeeds isolates synchronous throws per feed without leaking HTTP 500 from /api/live/', async () => {
  const origFetch = FEEDS.fx.fetch;
  FEEDS.fx.fetch = () => {
    throw new Error('sync boom before promise');
  };
  try {
    await withFetch([[host('api.open-meteo.com'), () => json(fx('weather'))]], async () => {
      const result = await runFeeds(['fx', 'weather'], { place: 'auckland' });
      assert.equal(result.feeds.fx.id, 'fx');
      assert.equal(result.feeds.fx.error, 'sync boom before promise');
      assert.equal(result.feeds.weather.truth, 'Live');
      assert.equal(result.cache, null, 'errored feed prevents edge caching');

      const res = await onLive({
        request: new Request('https://lab.assembl.co.nz/api/live/?feeds=fx,weather&place=auckland'),
        env: {},
      });
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('cache-control'), 'no-store');
      const body = await res.json();
      assert.equal(body.feeds.fx.error, 'sync boom before promise');
      assert.equal(body.feeds.weather.truth, 'Live');
    });
  } finally {
    FEEDS.fx.fetch = origFetch;
  }
});

test('tradesFeeds and /api/trades-feeds/ degrade gracefully to HTTP 200 with error envelopes on total 503 outage', async () => {
  await withFetch([
    [host('codehub.building.govt.nz'), () => text('Service Unavailable', 503)],
    [host('www.stats.govt.nz'), () => text('Service Unavailable', 503)],
  ], async () => {
    const direct = await tradesFeeds(new Date('2026-11-29T00:00:00Z'));
    assert.equal(direct.type, 'assembl.trades-feeds');
    assert.ok(direct.feeds.determinations.error, 'determinations records upstream error');
    assert.ok(direct.feeds.consents.error, 'consents records upstream error');
    assert.equal(direct.fallback.asAt, FEEDS_FALLBACK.asAt);

    const res = await onTrades({
      request: new Request('https://lab.assembl.co.nz/api/trades-feeds/'),
    });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /application\/json/);
    assert.match(res.headers.get('cache-control') || '', /s-maxage=900/);
    const body = await res.json();
    assert.ok(body.feeds.determinations.error);
    assert.ok(body.feeds.consents.error);
    assert.equal(body.fallback.asAt, FEEDS_FALLBACK.asAt);
  });
});

test('/api/trades-feeds/ returns HTTP 200 error envelope on total network rejection', async () => {
  await withFetch([
    [host('codehub.building.govt.nz'), () => Promise.reject(new TypeError('network down'))],
    [host('www.stats.govt.nz'), () => Promise.reject(new TypeError('network down'))],
  ], async () => {
    const res = await onTrades({
      request: new Request('https://lab.assembl.co.nz/api/trades-feeds/'),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.match(body.feeds.determinations.error, /network down/);
    assert.match(body.feeds.consents.error, /network down/);
  });
});

test('account.js probeAuthSettings probes /auth/v1/settings without hitting /rest/v1/practice and falls back on outage', async () => {
  const seen = [];
  const okFetch = async (url, init) => {
    seen.push({ url, apikey: init?.headers?.apikey });
    return json({ external: { google: true } }, 200);
  };
  assert.equal(await probeAuthSettings(okFetch), 'ready');
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, `${SUPABASE_URL}/auth/v1/settings`);
  assert.equal(seen[0].apikey, SUPABASE_PUBLISHABLE_KEY);
  assert.ok(seen.every((c) => !/\/rest\/v1\/practice/.test(c.url)));

  assert.equal(await probeAuthSettings(async () => json({ external: { google: false } }, 200)), 'not_switched_on');
  assert.equal(await probeAuthSettings(async () => text('down', 503)), 'unreachable');
  assert.equal(await probeAuthSettings(async () => { throw new Error('ECONNREFUSED'); }), 'unreachable');
  assert.equal(await probeAuthSettings(null), 'unreachable');
});

test('mountAccount falls back cleanly to browser-only store when Supabase client load is unreachable', async () => {
  const local = createStore(memoryBackend());
  const store = createSwitch(local);
  const el = () => ({ innerHTML: '', hidden: false, addEventListener() {} });
  const win = {
    location: { href: 'https://lab.assembl.co.nz/architecture/', hash: '#/' },
    history: { state: null, replaceState() {} },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  };
  const account = mountAccount({
    store,
    local,
    slot: el(),
    panel: el(),
    nameLabel: el(),
    win,
    loadClient: async () => { throw new Error('offline'); },
  });
  await account.ready;
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(account.state.phase, 'out');
  assert.equal(account.state.shared, 'unreachable');
  assert.equal(store.shared, false);
  assert.match(account.truthHtml(true), /Saved in this browser only/);
});
