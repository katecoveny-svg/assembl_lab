// ask.mjs  A client's choices in a link. The designer's two schemes go out in one (#ask), the client's answers come back in another (#answer), and
// nothing is kept anywhere else. Prices come from Room finishes' own book, so both sides always see the same sums.
import { selections, entry, choose, selected, pack, unpack, fresh, money } from '../showrooms/shared/specification.mjs'
/** what a client is asked about, in the order they'd walk past it. Each is a row in the room's own list. */
export const PARTS = [[0, 'Which wall colour?', 'The wall'], [6, 'Which sofa fabric?', 'The sofa'], [7, 'Which leather on the chair?', 'The chair'], [1, 'Which floor?', 'The floor'], [2, 'Which cupboards?', 'The cupboards'], [3, 'Which stone?', 'The kitchen stone'], [5, 'Which light over the island?', 'The island light']]
export const MOST_NOTE = 160, MOST_NAME = 40, MOST_JOB = 50
const STATIONS = [0, 250, 528, 731, 1000]
const tidy = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n)
const wrap = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const open = s => { try { return /^[\w-]{1,6000}$/.test(s) ? JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))) : null } catch { return null } }
const known = new Set(PARTS.map(p => p[0]))
/** the two things on offer for a part: what scheme A has and what scheme B has */
export const offers = (spec, i) => [0, 1].map(k => ({ j: selected(spec, i, k), ...entry(spec, i, k) }))
/** only the parts where the two schemes differ are worth asking about */
export const askable = spec => PARTS.filter(([i]) => selected(spec, i, 0) !== selected(spec, i, 1)).map(p => p[0])

/** an ask: { job, from, parts, spec } */
export const makeAsk = ({ job = '', from = '', parts, spec }) => wrap({ v: 1, j: tidy(job, MOST_JOB), f: tidy(from, MOST_NAME), p: parts, s: pack(spec) })
export function readAsk (token) {
  const o = open(token); if (o?.v !== 1 || !Array.isArray(o.p)) return null
  const spec = unpack(o.s); if (!spec) return null; const can = new Set(askable(spec)), parts = [...new Set(o.p)].filter(i => known.has(i) && can.has(i)); return parts.length ? { job: tidy(o.j, MOST_JOB), from: tidy(o.f, MOST_NAME), parts, spec } : null
}
/** an answer: the ask it belongs to, a pick (0 or 1) and a note for every part, who said so and when */
export const makeAnswer = ({ ask, picks, notes = [], name, at }) => wrap({ v: 1, a: makeAsk(ask), k: ask.parts.map((_, n) => picks[n]), n: ask.parts.map((_, n) => tidy(notes[n], MOST_NOTE)), w: tidy(name, MOST_NAME), t: Math.round(at / 60000) })
export function readAnswer (token) {
  const o = open(token); if (o?.v !== 1) return null; const ask = readAsk(o.a); if (!ask || !Array.isArray(o.k) || o.k.length !== ask.parts.length || o.k.some(k => k !== 0 && k !== 1)) return null
  const name = tidy(o.w, MOST_NAME); if (!name || !Number.isSafeInteger(o.t) || o.t < 29000000 || o.t > 80000000) return null
  return { ask, picks: o.k, notes: ask.parts.map((_, n) => tidy(o.n?.[n], MOST_NOTE)), name, at: o.t * 60000 }
}
/** the room with these picks in it, looking at one part (or standing where you come in) */
export function room (ask, picks, n = -1) {
  let s = { ...fresh(), ...ask.spec, side: 0, compare: 0, pan: 0, tilt: 0, zoom: 100, eye: null }
  ask.parts.forEach((i, k) => { if (picks[k] === 1) s = choose(s, i, selected(ask.spec, i, 1), 0) })
  const i = n >= 0 ? ask.parts[n] : -1; return { ...s, focus: i < 0 ? 0 : i, t: i < 0 ? 0 : STATIONS[selections[i].view], tilt: i === 1 ? -24 : 0 }
}
/** what the picks come to, in cents, and how many of them have no price */
export function sum (ask, picks) { let cents = 0, unpriced = 0; ask.parts.forEach((i, n) => { if (picks[n] == null) return; const c = offers(ask.spec, i)[picks[n]].subtotal; c == null ? unpriced++ : cents += c }); return { cents, unpriced } }
export const lines = a => a.ask.parts.map((i, n) => { const o = offers(a.ask.spec, i), p = o[a.picks[n]], other = o[1 - a.picks[n]]; return { i, name: PARTS.find(x => x[0] === i)[2], finish: p.finish, code: p.code, cents: p.subtotal, over: other.finish, note: a.notes[n] } })
const cell = s => { s = String(s ?? ''); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s }
export const sheet = a => [['Item', 'Chosen', 'Code', 'NZD incl GST', 'Instead of', 'Note'], ...lines(a).map(l => [l.name, l.finish, l.code, l.cents == null ? 'Unpriced' : (l.cents / 100).toFixed(2), l.over, l.note]), ['Total', '', '', (sum(a.ask, a.picks).cents / 100).toFixed(2), '', ''], ['Chosen by', a.name, '', '', '', new Date(a.at).toLocaleString('en-NZ', { timeZone: 'Pacific/Auckland', dateStyle: 'medium', timeStyle: 'short' })]].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n'
export { money, selections, fresh, unpack, pack }
