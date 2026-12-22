import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestGet } from '../../functions/api/auckland-positions.js';
const request = new Request('https://lab.assembl.co.nz/api/auckland-positions');
const now = () => Math.floor(Date.now() / 1000);
const feed = () => ({ status: 'OK', response: { header: { timestamp: now() }, entity: [{ id: '1', vehicle: { vehicle: { id: 'b1' }, trip: { route_id: 'NX1-203' }, position: { latitude: -36.84, longitude: 174.76, bearing: 90 }, timestamp: now() - 10 } }] } });
const withFetch = async (f, run) => { const real = globalThis.fetch; globalThis.fetch = f; try { return await run(); } finally { globalThis.fetch = real; } };

test('no key: says so, names no secret and does not call AT', async () => {
  await withFetch(() => assert.fail('called AT'), async () => {
    const r = await onRequestGet({ request, env: {} });
    assert.equal(r.status, 503); assert.deepEqual(await r.json(), { error: 'positions_not_configured' });
  });
});
test('with a key: one AT call for simultaneous readers, and the key never comes back', async () => {
  let calls = 0;
  await withFetch(async (_u, o) => { calls++; assert.equal(o.headers['Ocp-Apim-Subscription-Key'], 'secret-key'); return Response.json(feed()); }, async () => {
    const rs = await Promise.all([1, 2, 3].map(() => onRequestGet({ request, env: { AT_API_KEY: ' secret-key ' } })));
    for (const r of rs) { const t = await r.text(); assert.equal(r.status, 200); assert.ok(!t.includes('secret-key')); assert.equal(JSON.parse(t).count, 1); }
    assert.equal(calls, 1);
  });
});
test('a rejected key and a busy feed are told apart', async () => {
  for (const [status, error] of [[401, 'at_access_denied'], [429, 'at_rate_limited'], [500, 'at_unavailable']])
    await withFetch(async () => new Response('', { status }), async () => {
      const r = await onRequestGet({ request, env: { AT_API_KEY: 'k' } });
      assert.equal(r.status, 503); assert.equal((await r.json()).error, error);
    });
});
