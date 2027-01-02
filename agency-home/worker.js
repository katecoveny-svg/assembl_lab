// www.assembl.co.nz: the files are served as they are. This runs only for /api/, and so far that is the enquiry form.
//
// An enquiry is kept first (D1, "assembl-enquiries") and emailed second, so a mail that fails is a mail to send again and never a
// lost enquiry. The form asks GET /api/enquiries whether mail is getting through. Until one has, and whenever one fails, it opens a
// draft in the visitor's own email app instead, which is how it worked before. The clock (every ten minutes) sends what is waiting,
// says hello the first time it can, and deletes anything older than a year, which is what the privacy page promises.
//
// Mail needs two things set once in Cloudflare, under Compute > Email Service: assembl.co.nz as a sending domain, and the inbox in
// TO as a confirmed destination address. No key is kept anywhere.
export const TO = 'assemblnz@outlook.com', FROM = {email: 'enquiries@assembl.co.nz', name: 'assembl.co.nz'};
export const DAY_CAP = 100, KEEP_DAYS = 365, LONGEST = 6000;

const json = (body, status = 200) => new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json', 'cache-control': 'no-store', 'x-robots-tag': 'noindex'}});
const line = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const text = (v) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').trim();
const ADDRESS = /^[^\s@<>(),;:"\\[\]]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;

/** what was sent, tidied, or the field that needs another look */
export function read(body) {
  const e = {name: line(body?.name, 80), email: line(body?.email, 200), about: line(body?.about, 120), message: text(body?.message)};
  if (!ADDRESS.test(e.email) || e.email.length > 200) return {wrong: 'email'};
  if (e.message.length < 3 || e.message.length > LONGEST) return {wrong: 'message'};
  return {enquiry: e};
}
export const letter = (e) => ({
  to: TO, from: FROM, replyTo: e.name ? {email: e.email, name: e.name} : e.email,
  subject: 'Enquiry' + (e.about ? ': ' + e.about : '') + (e.name ? ' · ' + e.name : ''),
  text: `${e.message}\n\n${e.name ? e.name + '\n' : ''}${e.email}\n\nReply to this email and it goes straight to them.`,
});

const get = async (db, k) => (await db.prepare('SELECT v FROM state WHERE k = ?').bind(k).first())?.v ?? '';
const set = (db, k, v) => db.prepare('INSERT INTO state (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v').bind(k, v).run();
const why = (err) => line(err?.code || err?.message || 'failed', 120);

async function post(env, row) {
  try {
    await env.EMAIL.send(letter(row));
    await env.DB.prepare("UPDATE enquiries SET sent_at = ?, tries = tries + 1, problem = '' WHERE id = ?").bind(new Date().toISOString(), row.id).run();
    await set(env.DB, 'mail', 'on');
    return true;
  } catch (err) {
    await env.DB.prepare('UPDATE enquiries SET tries = tries + 1, problem = ? WHERE id = ?').bind(why(err), row.id).run();
    await set(env.DB, 'mail', 'off');
    return false;
  }
}

async function receive(request, env) {
  // Only this page can send: another site's page cannot set this type without asking first, and nothing here says yes.
  if (!/^application\/json\b/i.test(request.headers.get('content-type') || '') || request.headers.get('origin') !== new URL(request.url).origin) return json({error: 'not_here'}, 403);
  if (Number(request.headers.get('content-length')) > 40000) return json({error: 'message'}, 413);
  if (env.VISITOR && !(await env.VISITOR.limit({key: request.headers.get('cf-connecting-ip') || 'unknown'})).success) return json({error: 'busy'}, 429);
  let body; try { body = await request.json(); } catch { return json({error: 'message'}, 400); }
  // A box nobody can see. Only a machine fills it in.
  if (line(body?.website, 20)) return json({kept: true});
  const {enquiry, wrong} = read(body);
  if (wrong) return json({error: wrong}, 400);
  try {
    const today = await env.DB.prepare('SELECT COUNT(*) AS n FROM enquiries WHERE at > ?').bind(new Date(Date.now() - 864e5).toISOString()).first();
    if (today.n >= DAY_CAP) return json({error: 'busy'}, 429);
    const row = {id: crypto.randomUUID(), at: new Date().toISOString(), ...enquiry};
    await env.DB.prepare('INSERT INTO enquiries (id, at, name, email, about, message) VALUES (?, ?, ?, ?, ?, ?)').bind(row.id, row.at, row.name, row.email, row.about, row.message).run();
    return json({kept: true, sent: await post(env, row)});
  } catch (err) { console.error('enquiry not kept', why(err)); return json({error: 'down'}, 503); }
}

export async function tidy(env, now = Date.now()) {
  await env.DB.prepare('DELETE FROM enquiries WHERE at < ?').bind(new Date(now - KEEP_DAYS * 864e5).toISOString()).run();
  const waiting = (await env.DB.prepare("SELECT * FROM enquiries WHERE sent_at IS NULL ORDER BY at LIMIT 20").all()).results;
  for (const row of waiting) if (!await post(env, row)) return 'waiting';
  if (await get(env.DB, 'mail') === 'on') return 'on';
  try {
    const hello = !(await get(env.DB, 'hello'));
    await env.EMAIL.send(hello
      ? {to: TO, from: FROM, subject: 'Your enquiry form is connected', text: 'Enquiries from assembl.co.nz now come straight here. Reply to one and your answer goes to the person who sent it.\n\nA copy of each is kept for 12 months.'}
      : {to: TO, from: FROM, subject: 'Your enquiry form is sending again', text: 'Mail from assembl.co.nz stopped for a while and is working again. Anything that came in meanwhile has been sent on.'});
    await set(env.DB, 'hello', new Date(now).toISOString()); await set(env.DB, 'mail', 'on');
    return 'on';
  } catch (err) { await set(env.DB, 'problem', why(err)); return 'off'; }
}

export default {
  async fetch(request, env) {
    const {pathname} = new URL(request.url);
    if (pathname === '/api/enquiries') {
      if (request.method === 'POST') return receive(request, env);
      if (request.method !== 'GET') return json({error: 'not_here'}, 405);
      let direct = false; try { direct = await get(env.DB, 'mail') === 'on'; } catch {}
      return json({direct});
    }
    return env.ASSETS.fetch(request);
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(tidy(env)); },
};
