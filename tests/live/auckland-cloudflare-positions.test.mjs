import assert from 'node:assert/strict';
import test from 'node:test';
import worker, { AtPositionsSnapshot } from '../../workers/auckland-transit/src/worker.mjs';
import { AT_POSITIONS, SNAPSHOT_NAME, buildSnapshot, availableSnapshot } from '../../workers/auckland-transit/src/positions.mjs';
import { parsePositions, timestampFresh } from '../../auckland/live/transit.js';

const START = Date.parse('2026-12-13T21:00:00Z');
const fresh = (ms = START) => Math.floor(ms / 1000) - 10;
const endpoint = "https://lab.assembl.co.nz/api/auckland-positions";
function vehicle(id, ts = fresh(), coords = [-36.84, 174.765], route = 'CTY-203') {
  return { vehicle: { vehicle: { id }, trip: { route_id: route, trip_id: id + '-TRIP' },
    position: { latitude: coords[0], longitude: coords[1], bearing: 270 }, ...(ts === null ? {} : { timestamp: String(ts) }) } };
}
function payload(entity, ms = START) {
  return { status: 'OK', response: { header: { gtfs_realtime_version: '2.0', incrementality: 'FULL_DATASET', timestamp: String(Math.floor(ms / 1000) - 4) }, entity } };
}
function memoryState() {
  const memory = new Map();
  let chain = Promise.resolve();
  return {
    storage: {
      async get(k) { return memory.get(k); },
      async put(k, v) { memory.set(k, v); },
      transaction(fn) { const next = chain.then(fn); chain = next.catch(() => {}); return next; },
    },
  };
}
function localBinding(state, secret) {
  const env = { AT_API_KEY: secret };
  let object = new AtPositionsSnapshot(state, env);
  env.AT_POSITIONS_SNAPSHOT = {
    idFromName(name) { assert.equal(name, SNAPSHOT_NAME); return name; },
    get() { return { fetch(url, init) { return object.fetch(new Request(url, init)); } }; },
  };
  return { env, restart() { object = new AtPositionsSnapshot(state, env); } };
}

test('maps real GTFS seconds, preserving IDs and never manufacturing missing/stale/future/outside fixes', () => {
  const j = payload([
    vehicle('bus'), vehicle('ferry', fresh() - 4, [-36.832, 174.766], 'DEV-205'),
    vehicle('bus', fresh() - 5), vehicle('missing', null),
    vehicle('stale', fresh() - 121), vehicle('future', fresh() + 90),
    vehicle('outside', fresh(), [-41.2, 174.7]),
  ]);
  const s = buildSnapshot(j, START);
  assert.equal(s.timestamp, START - 4_000);
  assert.equal(s.count, 2);
  assert.deepEqual(s.vehicles.map(v => [v.vehicle_id, v.timestamp, v.route_id]), [
    ['bus', fresh(), 'CTY-203'], ['ferry', fresh() - 4, 'DEV-205'],
  ]);
  const consumer = parsePositions(s);
  assert.equal(consumer.feedTime, (START - 4_000) / 1000);
  assert.ok(timestampFresh(consumer.newestFix, START / 1000));
  assert.equal(availableSnapshot(s, START + 108_000).count, 1);
  assert.equal(availableSnapshot(s, START + 121_000), null);
});

test('rejects invalid, differential, empty and stale feed payloads', () => {
  assert.throws(() => buildSnapshot({ status: 401 }, START), /invalid_feed/);
  const delta = payload([vehicle('bus')]); delta.response.header.incrementality = 'DIFFERENTIAL';
  assert.throws(() => buildSnapshot(delta, START), /invalid_feed/);
  assert.throws(() => buildSnapshot(payload([]), START), /no_fresh_fixes/);
  assert.throws(() => buildSnapshot(payload([vehicle('bus')], START - 121_000), START), /stale_feed/);
  const direct = payload([vehicle('bus')]).response;
  delete direct.header.timestamp;
  assert.equal(buildSnapshot(direct, START).timestamp, null);
});

test('only durable cron ticks call upstream; repeated reads, duplicate ticks and restart do not', async (t) => {
  let now = START + 2_000;
  t.mock.method(Date, 'now', () => now);
  const binding = localBinding(memoryState(), 'non-production-fixture-key');
  const upstream = t.mock.method(globalThis, 'fetch', (url, init) => {
    assert.equal(url, AT_POSITIONS);
    assert.equal(init.headers['Ocp-Apim-Subscription-Key'], 'non-production-fixture-key');
    assert.equal(init.redirect, 'manual');
    return Response.json(payload([vehicle('bus', fresh(now))], now));
  });
  const read = () => worker.fetch(new Request(endpoint), binding.env);
  assert.equal((await read()).status, 503);
  assert.equal((await worker.fetch(new Request(endpoint, { method: 'POST' }), binding.env)).status, 405);
  assert.equal((await worker.fetch(new Request(endpoint + '?stop=123'), binding.env)).status, 404);
  assert.equal((await worker.fetch(new Request('https://lab.assembl.co.nz/refresh', { method: 'POST' }), binding.env)).status, 404);
  assert.equal(upstream.mock.callCount(), 0);
  await Promise.all([worker.scheduled({ scheduledTime: START }, binding.env), worker.scheduled({ scheduledTime: START }, binding.env)]);
  assert.equal(upstream.mock.callCount(), 1);
  const one = await read();
  assert.match(one.headers.get('cache-control'), /no-store/);
  assert.equal((await one.json()).vehicles[0].timestamp, fresh(now));
  await Promise.all(Array.from({length: 12}, read));
  binding.restart();
  await worker.scheduled({ scheduledTime: START }, binding.env);
  assert.equal(upstream.mock.callCount(), 1);
  now += 60_000;
  await worker.scheduled({ scheduledTime: START + 60_000 }, binding.env);
  assert.equal(upstream.mock.callCount(), 2);
  assert.equal((await (await read()).json()).vehicles[0].timestamp, fresh(now));
  now += 121_000;
  assert.equal((await read()).status, 503);
  const internal = binding.env.AT_POSITIONS_SNAPSHOT.get();
  assert.equal((await internal.fetch('https://positions.internal/refresh',{method:'POST',body:String(START)})).status, 400);
});

test('provider 429 defers requests using durable backoff; missing secret makes no request', async (t) => {
  let now = START + 2_000;
  t.mock.method(Date, 'now', () => now);
  const upstream = t.mock.method(globalThis, 'fetch', () => new Response(null, { status: 429, headers: {'Retry-After': '1800'} }));
  const missing = localBinding(memoryState());
  const bound = localBinding(memoryState(), 'fixture');
  const refresh = (binding, time) => binding.env.AT_POSITIONS_SNAPSHOT.get().fetch('https://positions.internal/refresh', {method:'POST',body:String(time)});
  assert.equal((await refresh(missing, START)).status, 503);
  assert.equal(upstream.mock.callCount(), 0);
  assert.deepEqual(await (await refresh(bound, START)).json(), {error:'at_rate_limited'});
  now += 60_000;
  bound.restart();
  assert.deepEqual(await (await refresh(bound, START + 60_000)).json(), {status:'skipped'});
  assert.equal(upstream.mock.callCount(), 1);
  now += 29 * 60_000;
  await refresh(bound, START + 30 * 60_000);
  assert.equal(upstream.mock.callCount(), 2);
});
