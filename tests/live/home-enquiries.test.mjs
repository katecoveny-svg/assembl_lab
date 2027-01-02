// The homepage's enquiry form (agency-home/worker.js): kept first, mailed second, and never lost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker, { read, letter, tidy, TO, DAY_CAP, LONGEST } from '../../agency-home/worker.js';
const file = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
function make({ mail = true } = {}) {
  const db = new DatabaseSync(':memory:'); db.exec(file('agency-home/enquiries.sql')); const sent = [], env = { mail };
  env.DB = { prepare: (sql) => { const go = (args) => ({ first: async () => db.prepare(sql).get(...args) ?? null, all: async () => ({ results: db.prepare(sql).all(...args) }), run: async () => db.prepare(sql).run(...args) }); return { bind: (...a) => go(a), ...go([]) }; } };
  env.EMAIL = { send: async (m) => { if (!env.mail) throw Object.assign(new Error('no'), { code: 'E_SENDER_DOMAIN_NOT_CONFIGURED' }); sent.push(m); return { messageId: '1' }; } };
  env.ASSETS = { fetch: async () => new Response('a file') };
  return { env, sent, db };
}
const HERE = 'https://www.assembl.co.nz', good = { name: 'Sam Tāmaki', email: 'sam@example.co.nz', about: 'Strategy, Agentic AI', message: 'We can’t keep up with our enquiries.' };
const post = (env, body, head = {}) => worker.fetch(new Request(HERE + '/api/enquiries', { method: 'POST', headers: { 'content-type': 'application/json', origin: HERE, ...head }, body: typeof body === 'string' ? body : JSON.stringify(body) }), env);
const direct = async (env) => (await (await worker.fetch(new Request(HERE + '/api/enquiries'), env)).json()).direct;

test('an enquiry is kept and mailed, and a reply goes to the person who sent it', async () => {
  const { env, sent, db } = make(), r = await post(env, good); assert.deepEqual(await r.json(), { kept: true, sent: true });
  const row = db.prepare('SELECT * FROM enquiries').get(); assert.equal(row.email, good.email); assert.equal(row.message, good.message); assert.ok(row.sent_at); assert.equal(row.tries, 1);
  assert.equal(sent.length, 1); assert.equal(sent[0].to, TO); assert.deepEqual(sent[0].replyTo, { email: good.email, name: good.name }); assert.match(sent[0].subject, /Strategy, Agentic AI · Sam Tāmaki/); assert.ok(sent[0].text.includes(good.message));
});
test('a mail that fails is never a lost enquiry: it is kept, the form steps back, and the clock sends it', async () => {
  const { env, sent, db } = make({ mail: false }); assert.deepEqual(await (await post(env, good)).json(), { kept: true, sent: false });
  assert.equal(db.prepare('SELECT problem FROM enquiries').get().problem, 'E_SENDER_DOMAIN_NOT_CONFIGURED'); assert.equal(await direct(env), false); assert.equal(await tidy(env), 'waiting');
  env.mail = true; assert.equal(await tidy(env), 'on'); assert.equal(sent.length, 1); assert.ok(db.prepare('SELECT sent_at FROM enquiries').get().sent_at); assert.equal(await direct(env), true);
  await tidy(env); assert.equal(sent.length, 1, 'nothing is sent twice');
});
test('the form sends from the page only once a mail has really got through', async () => {
  const { env, sent } = make({ mail: false }); assert.equal(await direct(env), false); assert.equal(await tidy(env), 'off'); assert.equal(await direct(env), false);
  env.mail = true; assert.equal(await tidy(env), 'on'); assert.equal(sent[0].subject, 'Your enquiry form is connected'); assert.equal(await direct(env), true); await tidy(env); assert.equal(sent.length, 1);
  assert.equal(await direct({ ...env, DB: undefined }), false);
});
test('nothing sent from elsewhere, half filled in or by a machine gets in', async () => {
  const { env, sent, db } = make(), count = () => db.prepare('SELECT COUNT(*) AS n FROM enquiries').get().n;
  assert.equal((await post(env, good, { origin: 'https://example.com' })).status, 403); assert.equal((await post(env, good, { 'content-type': 'text/plain' })).status, 403); assert.equal((await post(env, '{')).status, 400);
  for (const email of ['', 'sam', 'sam@', 'a@b', 'a b@c.nz', 'a@c.nz,b@c.nz', 'a@c.nz\nBcc: x@y.nz']) assert.ok(read({ ...good, email }).wrong === 'email' || !/[\n,\s]/.test(read({ ...good, email }).enquiry.email), email);
  assert.equal(read({ ...good, message: ' ' }).wrong, 'message'); assert.equal(read({ ...good, message: 'x'.repeat(LONGEST + 1) }).wrong, 'message');
  assert.deepEqual(await (await post(env, { ...good, website: 'http://spam' })).json(), { kept: true }); assert.equal(count(), 0); assert.equal(sent.length, 0);
  env.VISITOR = { limit: async () => ({ success: false }) }; assert.equal((await post(env, good)).status, 429); assert.equal(count(), 0);
});
test('one line stays one line in the subject and the sender', () => {
  const e = read({ ...good, name: 'Sam\r\nBcc: all@example.com', about: 'A\nB' }).enquiry, m = letter(e); assert.doesNotMatch(m.subject + m.replyTo.name, /[\r\n]/); assert.equal(letter({ ...e, name: '' }).replyTo, e.email);
});
test('a busy day stops at the cap, and the year-old copies go', async () => {
  const { env, db } = make(), add = (id, at) => db.prepare("INSERT INTO enquiries (id, at, email, message, sent_at) VALUES (?, ?, 'a@b.nz', 'hello', ?)").run(id, at, at);
  for (let i = 0; i < DAY_CAP; i++) add('n' + i, new Date().toISOString()); assert.equal((await post(env, good)).status, 429);
  add('old', new Date(Date.now() - 366 * 864e5).toISOString()); await tidy(env); assert.equal(db.prepare("SELECT COUNT(*) AS n FROM enquiries WHERE id = 'old'").get().n, 0); assert.equal(db.prepare('SELECT COUNT(*) AS n FROM enquiries').get().n, DAY_CAP);
});
test('everything else on the site is still a file, and the privacy page says what the form does', async () => {
  const { env } = make(); assert.equal(await (await worker.fetch(new Request(HERE + '/work/'), env)).text(), 'a file');
  const p = file('agency-home/preserved/privacy/index.html'); assert.match(p, /deleted after 12 months/); assert.match(p, /keep a copy/); assert.match(p, /stores the copy/);
  const c = file('agency-home/wrangler.jsonc'); assert.match(c, /"run_worker_first": \["\/api\/\*"\]/); assert.doesNotMatch(c + file('agency-home/worker.js'), /api[_-]?key|secret|token/i);
});
