// read.mjs  What a customer's message asks for, in the boat's own words. It runs in the page, so the boat can move the moment the message is read,
// and it is what the page falls back on when the live assistant is busy. It only ever chooses from what the boat designer really has.
export const HULLS = ['Pearl', 'Silver', 'Midnight', 'Deep jade', 'Kauri bronze']
export const COVERS = ['Oyster', 'Saddle', 'Marine', 'Moss', 'Rose']
export const COVER_KEYS = ['bay-linen', 'cognac', 'soundings', 'moss', 'rose']
export const VIEWS = ['out', 'deck', 'inside', 'helm']
export const VIEW_WORDS = { out: 'outside', deck: 'on deck', inside: 'inside', helm: 'at the helm' }
/** questions the boat's own facts can't answer: these go back to a person */
export const ASKS = {
  price: 'The price', timing: 'When it could be ready', size: 'Size and sleeping space', visit: 'A time to see it', performance: 'Engine, speed and range', other: 'Their other question',
}

const HULL_WORDS = [['dark blue', 2], ['navy blue', 2], ['deep blue', 2], ['midnight blue', 2], ['off-white', 0], ['off white', 0], ['deep jade', 3], ['dark green', 3], ['kauri bronze', 4], ['navy', 2], ['midnight', 2], ['blue', 2], ['white', 0], ['cream', 0], ['ivory', 0], ['pearl', 0], ['silver', 1], ['grey', 1], ['gray', 1], ['titanium', 1], ['green', 3], ['jade', 3], ['teal', 3], ['emerald', 3], ['bronze', 4], ['copper', 4], ['gold', 4], ['brown', 4]]
const COVER_WORDS = [['dark blue', 2], ['navy blue', 2], ['off-white', 0], ['off white', 0], ['navy', 2], ['marine', 2], ['blue', 2], ['tan', 1], ['leather', 1], ['saddle', 1], ['cognac', 1], ['brown', 1], ['caramel', 1], ['oyster', 0], ['oat', 0], ['beige', 0], ['cream', 0], ['white', 0], ['linen', 0], ['moss', 3], ['olive', 3], ['green', 3], ['rose', 4], ['pink', 4], ['blush', 4]]
const ONLY_COVERS = new Set(['tan', 'leather', 'saddle', 'cognac', 'caramel', 'oyster', 'oat', 'beige', 'linen', 'olive', 'rose', 'pink', 'blush', 'moss', 'marine'])
const SEATS = /\b(seats?|seating|covers?|cushions?|squabs?|sofas?|couch|upholstery|interior|fabrics?|trim)\b/gi
const HULL = /\b(hull|boat|yacht|paint(?:ed)?|outside|exterior|one|her|it)\b/gi
const VIEW = [['helm', /\b(at the helm|the helm|helm|steering wheel|behind the wheel|at the wheel|cockpit)\b/i], ['deck', /\b(on deck|the deck|deck|stern|swim platform|aft)\b/i], ['inside', /\b(inside|interior|saloon|cabin|lounge|sofas?)\b/i], ['out', /\b(from (?:the )?outside|the outside|exterior|side on|profile)\b/i]]
const ASK = [
  ['price', /\b(prices?|pricing|costs?|how much|quotes?|budget)\b/i],
  ['timing', /\b(lead times?|how long (?:does|would|will|until)|when (?:can|could|would|will)|ready by|deliver(?:y|ed)|available|availability|by (?:christmas|easter|summer|winter))\b/i],
  ['size', /\b(how (?:long|big|wide) is|length|metres?|meters?|feet|sleeps?|berths?|how many people|dimensions?|draft|draught)\b/i],
  ['visit', /\b(come (?:and|to) see|see (?:it|her|one) in person|visit|viewing|showroom|sea trial|have a look at (?:it|her) in)\b/i],
  ['performance', /\b(engines?|horsepower|knots|how fast|top speed|range|fuel|diesel|electric)\b/i],
]
const all = (re, s) => [...s.matchAll(re)].map(m => ({ at: m.index, end: m.index + m[0].length, word: m[0] }))
const wordsBetween = (s, a, b) => s.slice(Math.min(a, b), Math.max(a, b)).split(/\s+/).filter(Boolean).length
const sameSentence = (s, a, b) => !/[.!?\n]/.test(s.slice(Math.min(a, b), Math.max(a, b)))

function colours (text) {
  const lower = text.toLowerCase(), found = [], taken = []
  for (const [word] of [...HULL_WORDS, ...COVER_WORDS].filter(([w], i, l) => l.findIndex(x => x[0] === w) === i).sort((a, b) => b[0].length - a[0].length)) {
    for (const m of all(new RegExp('\\b' + word.replace('-', '[- ]') + '\\b', 'g'), lower)) {
      if (taken.some(t => m.at < t.end && m.end > t.at)) continue
      taken.push(m)
      if (/\b(?:not|no|without|instead of|rather than|isn['’]t|don['’]t want)\s+(?:\w+\s+)?$/.test(lower.slice(Math.max(0, m.at - 28), m.at))) continue
      found.push({ ...m, word })
    }
  }
  return found.sort((a, b) => a.at - b.at)
}

/** text in, choices out: { hull, covers, view, name, asks, marks }. A choice is null when the message doesn't make it. marks are [start, end, what]. */
export function read (text) {
  const s = String(text || ''), seats = all(SEATS, s), hulls = all(HULL, s), out = { hull: null, covers: null, view: null, name: '', asks: [], marks: [] }
  const found = colours(s)
  for (const c of found) {
    // a seat belongs to the colour beside it: “navy with tan seats” is a navy hull
    const clear = n => !found.some(x => x !== c && x.at > Math.min(c.at, n.at) && x.at < Math.max(c.at, n.at))
    const near = (list, max) => list.filter(clear).map(n => ({ n, after: n.at >= c.end, gap: wordsBetween(s, n.at >= c.end ? c.end : n.end, n.at >= c.end ? n.at : c.at) })).filter(x => x.gap <= max && sameSentence(s, c.at, x.n.at)).sort((a, b) => a.gap - b.gap || b.after - a.after)[0]
    const seat = near(seats, 3), hull = near(hulls, 3)
    const isCover = ONLY_COVERS.has(c.word) || (seat && (!hull || seat.gap < hull.gap || (seat.gap === hull.gap && seat.after)))
    const list = isCover ? COVER_WORDS : HULL_WORDS, i = list.find(([w]) => w === c.word)?.[1]
    const key = isCover ? 'covers' : 'hull'; if (i == null || out[key] != null) continue
    out[key] = i; out.marks.push([c.at, isCover && seat?.after && seat.gap <= 1 ? seat.n.end : c.end, key])
  }
  for (const [v, re] of VIEW) { const m = s.match(re); if (m) { out.view = v; if (!out.marks.some(([a, b]) => m.index < b && m.index + m[0].length > a)) out.marks.push([m.index, m.index + m[0].length, 'view']); break } }
  if (!out.view && out.covers != null) out.view = 'inside'
  for (const [k, re] of ASK) { const m = s.match(re); if (!m) continue; out.asks.push(k); if (!out.marks.some(([a, b]) => m.index < b && m.index + m[0].length > a)) out.marks.push([m.index, m.index + m[0].length, 'ask']) }
  out.name = nameOf(s); out.marks.sort((a, b) => a[0] - b[0]); return out
}

/** the name at the foot of the message, if somebody signed it */
export function nameOf (s) {
  const lines = String(s || '').trim().split(/\n/).map(l => l.trim()).filter(Boolean), last = lines.at(-1) || '', m = last.match(/^(?:(?:[Cc]heers|[Tt]hanks|[Tt]hank you|[Mm]any thanks|[Rr]egards|[Kk]ind regards|[Nn]gā mihi|[Ll]ove|[Bb]est)[,!. ]+)?([\p{Lu}][\p{L}'’-]{1,20})(?: [\p{Lu}][\p{L}'’-]{1,24})?[.!]?$/u)
  return lines.length > 1 && m && !/^(Thanks|Cheers|Regards|Best|Hi|Hello|Kia)$/.test(m[1]) ? m[1] : ''
}

const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1)
const OWED = { price: 'the price', timing: 'when it could be ready', size: 'the measurements', visit: 'a time to see it', performance: 'the engine and range', other: 'your other question' }
/** the page's own reply: plain, and only about what the boat designer has */
export function draft (r) {
  const bits = []
  const hull = r.hull != null ? HULLS[r.hull] : '', covers = r.covers != null ? COVERS[r.covers] : ''
  const seen = [hull && `the hull in ${hull}`, covers && `the ${covers} covers`, { deck: 'the back deck', helm: 'the view from the helm', inside: covers ? '' : 'the inside' }[r.view]].filter(Boolean)
  if (hull && covers) bits.push('Yes, you can have both.')
  else if (hull) bits.push(`Yes, it comes in ${hull}.`)
  else if (covers) bits.push(`Yes, the seats come in ${covers}.`)
  else bits.push('Thanks for getting in touch about the boat.')
  bits.push(seen.length ? `The ${seen.length > 1 ? 'pictures show' : 'picture shows'} ${list(seen)}.` : 'There’s a picture of it below.')
  bits.push('Open the link and you can turn it round, step aboard and try the other colours yourself.')
  if (r.asks.length) bits.push(`I'll come back to you about ${list(r.asks.map(a => OWED[a]))}.`)
  return bits.join(' ')
}
/** where the assistant takes its pictures: one for each thing that was asked for, in the order you'd walk them */
export function stops (r) {
  const out = []; if (r.hull != null) out.push('out'); if (r.covers != null) out.push(r.view === 'deck' ? 'deck' : 'inside'); if (r.view && !out.includes(r.view)) out.push(r.view); return out.length ? out : ['out']
}
/** the whole email around the reply: the greeting, the link to this very boat, the sign-off */
export const letter = (name, reply, link) => `Kia ora${name ? ' ' + name : ''},\n\n${reply.trim()}\n\nYour boat: ${link}\n\nKind regards,\n`
export const boatLink = (r, origin = 'https://lab.assembl.co.nz') => { const q = new URLSearchParams(); if (r.hull != null) q.set('hull', HULLS[r.hull]); if (r.covers != null) q.set('palette', COVER_KEYS[r.covers]); if (r.view && r.view !== 'out') q.set('view', r.view); const s = q.toString().replace(/\+/g, '%20'); return origin + '/architecture/yacht/' + (s ? '?' + s : '') }

/** What the live assistant sent back, checked against what the boat has. Anything else is dropped, and a reply with a figure in it is refused: the boat has no published figures. */
export function check (j, text) {
  if (!j || typeof j !== 'object') return null
  const pick = (v, l) => { const i = l.findIndex(x => x.toLowerCase() === String(v || '').toLowerCase()); return i < 0 ? null : i }
  const r = { hull: pick(j.hull, HULLS), covers: pick(j.covers, COVERS), view: VIEWS.includes(j.view) ? j.view : null, name: '', asks: [...new Set((Array.isArray(j.asks) ? j.asks : []).filter(a => a in ASKS))], marks: [] }
  const name = String(j.name || '').trim(); if (/^[\p{L}][\p{L}'’ -]{0,30}$/u.test(name) && text.includes(name)) r.name = name
  for (const [what, words] of [['hull', j.hull_words], ['covers', j.covers_words], ['view', j.view_words]]) { const w = String(words || ''), at = w.length > 1 ? text.indexOf(w) : -1; if (at >= 0 && w.length < 60 && r[what] != null && !r.marks.some(([a, b]) => at < b && at + w.length > a)) r.marks.push([at, at + w.length, what]) }
  r.marks.sort((a, b) => a[0] - b[0])
  const reply = String(j.reply || '').replace(/\s+\n/g, '\n').trim()
  r.reply = reply.length > 20 && reply.length < 900 && !/[\d$€£<>]|https?:|www\./i.test(reply) ? reply : ''
  return r
}
