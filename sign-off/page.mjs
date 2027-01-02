// Client sign-off. One page, three readers: the designer setting it up, the client choosing (#ask), and the designer again reading the answer (#answer).
// The room is Room finishes itself, opened beside the paper and worked through its own links and its own walkthrough.
import { quiet } from '/shared/quiet/quiet.mjs?v=2'
import { tool, pause, copy } from '/shared/desk/desk.mjs?v=1'
import { PARTS, askable, offers, makeAsk, readAsk, makeAnswer, readAnswer, room, sum, lines, sheet, money, selections, fresh, unpack, pack } from '/sign-off/ask.mjs?v=1'
const paper = document.getElementById('paper'), tell = t => { document.getElementById('tell').textContent = t }, calm = matchMedia('(prefers-reduced-motion:reduce)').matches, HOME = location.origin + '/sign-off/', ROOM = '/showrooms/coastal-house/specification/'
const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) v == null || v === false ? 0 : n.startsWith('on') ? e.addEventListener(n.slice(2), v) : n in e && n !== 'style' && typeof v !== 'string' ? e[n] = v : e.setAttribute(n, v); e.append(...k.flat().filter(x => x != null && x !== false)); return e }
const cash = c => money(c == null ? null : Math.round(c / 100) * 100), dye = o => `--c:${o.colour}${o.texture ? `;--t:url(${o.texture})` : ''}`, name = i => PARTS.find(p => p[0] === i)[2], question = i => PARTS.find(p => p[0] === i)[1]
quiet({ name: 'Client sign-off', more: ['#more'] })

// ---- the room
let win = null, here = room({ spec: fresh(), parts: [] }, []), turn = 0
const ready = tool(document.getElementById('stage'), { src: ROOM + '#spec=' + pack(here), title: 'The room, drawn live', up: w => w.document.querySelector('main')?.dataset.ready === 'true' || w.document.querySelector('main')?.dataset.mode === 'presets' }).then(w => win = w).catch(e => { console.warn('The room is a picture here', e) })
const put = s => win?.location.replace(ROOM + '#spec=' + pack(s))
/** New finishes at once, then walk to where they are. */
async function show (s) {
  const mine = ++turn; await ready; if (!win || mine !== turn) return; const from = here.t, to = s.t; here = s
  if (Math.abs(to - from) < 2 || calm) return put(s)
  put({ ...s, t: from, tilt: 0 }); await pause(90); const slide = win.document.getElementById('time'), began = performance.now(), long = Math.min(2200, 700 + Math.abs(to - from) * 2)
  await new Promise(done => { const step = () => { if (mine !== turn) return done(); const u = Math.min(1, (performance.now() - began) / long), k = u * u * (3 - 2 * u); slide.value = String(Math.round(from + (to - from) * k)); slide.dispatchEvent(new win.Event('input')); u < 1 ? requestAnimationFrame(step) : done() }; requestAnimationFrame(step) })
  if (mine === turn) put(s)
}
const page = (...k) => { paper.replaceChildren(el('section', {}, ...k)); paper.scrollTo({ top: 0, behavior: 'instant' }) }
const key = (label, go, kind = '') => el('button', { type: 'button', class: 'key ' + kind, onclick: go }, label)

// ---- 1. the designer sets it up
function setUp () {
  const given = unpack(new URLSearchParams(location.hash.slice(1)).get('spec')), spec = given && askable(given).length ? given : fresh(), can = askable(spec), on = new Set(can)
  const job = el('input', { type: 'text', maxlength: '50', autocomplete: 'off', placeholder: 'The Smith house' }), from = el('input', { type: 'text', maxlength: '40', autocomplete: 'organization', placeholder: 'Your studio' })
  const link = () => HOME + '#ask=' + makeAsk({ job: job.value, from: from.value, parts: can.filter(i => on.has(i)), spec })
  const chips = el('div', { class: 'row', role: 'group', 'aria-label': 'What to ask about' }, can.map(i => { const b = el('button', { type: 'button', class: 'chip', 'aria-pressed': 'true', onclick: () => { on.has(i) && on.size > 1 ? on.delete(i) : on.add(i); b.setAttribute('aria-pressed', String(on.has(i))); show(room({ spec, parts: can }, can.map(() => 0), can.indexOf(i))) } }, name(i).replace(/^The /, '').replace(/^./, c => c.toUpperCase())); return b }))
  const send = key('Copy the client link', async () => { send.textContent = await copy(link()) ? 'Copied. Send it to your client.' : 'Copy it from here'; if (send.textContent.startsWith('Copy it')) { out.hidden = false; out.value = link(); out.select() } setTimeout(() => { send.textContent = 'Copy the client link' }, 3200) }, 'dark'), out = el('input', { type: 'text', readonly: 'readonly', hidden: true, 'aria-label': 'The client link' })
  page(el('h2', {}, 'Let your client choose.'), el('p', {}, 'They stand in the room, pick what they like and watch the price. Their answers come back to you.'),
    el('label', { class: 'f' }, 'Project', job), el('label', { class: 'f' }, 'From', from), el('h3', {}, 'Ask about'), chips,
    el('div', { class: 'row', style: 'margin-top:26px' }, send, key('Try it as your client', () => { location.hash = link().split('#')[1] })), out,
    el('p', { class: 'note' }, 'It compares the two schemes in ', el('a', { href: ROOM + '#spec=' + pack({ ...spec, compare: 0 }), style: 'color:inherit' }, 'Room finishes'), '. Change them there first if you like.'))
  show(room({ spec, parts: [] }, []))
}

// ---- 2. the client chooses
function choosing (ask) {
  const picks = [], notes = [], N = ask.parts.length
  const look = n => show(room(ask, picks.length ? ask.parts.map((_, k) => picks[k] ?? 0) : [], n))
  const total = () => { const s = sum(ask, picks); return el('p', { class: 'total', 'aria-live': 'polite' }, 'Your choices so far', el('b', {}, cash(s.cents))) }
  function start () { page(el('h2', {}, ask.job || 'Your room'), el('p', {}, `${ask.from || 'Your designer'} would like you to choose ${N === 1 ? 'one thing' : N + ' things'}. Tap the one you like and the room changes.`), el('div', { class: 'row' }, key('Start', () => step(0), 'dark'))); look(-1) }
  function step (n) {
    const i = ask.parts[n], two = offers(ask.spec, i), next = key(n === N - 1 ? 'Finish' : 'Next', () => n === N - 1 ? finish() : step(n + 1), 'dark'); let bottom = total(); next.disabled = picks[n] == null
    const cards = two.map((o, k) => el('button', { type: 'button', class: 'pick', 'aria-pressed': String(picks[n] === k), onclick: () => { picks[n] = k; cards.forEach((c, j) => c.setAttribute('aria-pressed', String(j === k))); next.disabled = false; const t = total(); bottom.replaceWith(t); bottom = t; look(n); tell(`${o.finish}, ${cash(o.subtotal)}`) } }, el('i', { style: dye(selections[i].options[o.j]) }), el('b', {}, o.finish), el('span', {}, cash(o.subtotal))))
    const note = el('input', { type: 'text', maxlength: '160', placeholder: 'Anything to add?', 'aria-label': 'A note about ' + name(i).toLowerCase(), value: notes[n] || '', oninput: e => { notes[n] = e.target.value } })
    page(el('p', { class: 'steps' }, `${n + 1} of ${N}`), el('h2', {}, question(i)), el('div', { class: 'two' }, cards), el('div', { style: 'margin-top:12px' }, note), el('div', { class: 'row' }, next, el('button', { type: 'button', class: 'plain', onclick: () => n ? step(n - 1) : start() }, 'Back')), bottom); look(n)
  }
  function finish () {
    const who = el('input', { type: 'text', maxlength: '40', autocomplete: 'name', placeholder: 'Your name' }), box = el('div', { hidden: true }), a = { ask, picks, notes }
    const send = key('I’m happy with these', async () => {
      if (!who.value.trim()) { who.focus(); tell('Add your name first.'); return } const url = HOME + '#answer=' + makeAnswer({ ...a, name: who.value, at: Date.now() }), words = `Here are my choices${ask.job ? ' for ' + ask.job : ''}.`
      const cp = key('Copy the link', async () => { cp.textContent = await copy(url) ? 'Copied' : 'Could not copy'; setTimeout(() => { cp.textContent = 'Copy the link' }, 1800) })
      box.replaceChildren(el('h3', {}, `Send this back to ${ask.from || 'your designer'}`), el('div', { class: 'row' }, navigator.share && matchMedia('(pointer:coarse)').matches ? key('Share', () => navigator.share({ title: 'My choices', text: words, url }).catch(() => {}), 'dark') : null, el('a', { class: 'key', href: 'mailto:?subject=' + encodeURIComponent('My choices' + (ask.job ? ': ' + ask.job : '')) + '&body=' + encodeURIComponent(words + '\n\n' + url + '\n') }, 'Open in your email'), cp), el('p', { class: 'note' }, 'Your choices are in the link itself. ', el('a', { href: url, style: 'color:inherit' }, 'See what they’ll see'), '.')); box.hidden = false; box.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); tell('Your link is ready to send.')
    }, 'dark')
    page(el('h2', {}, 'All chosen.'), rows(a, i => step(ask.parts.indexOf(i))), total(), el('label', { class: 'f', style: 'margin-top:20px' }, 'Your name', who), send, box); look(-1)
  }
  start()
}
const rows = (a, go) => el('ul', { class: 'list' }, lines({ ask: a.ask, picks: a.picks, notes: a.notes.length ? a.ask.parts.map((_, n) => a.notes[n] || '') : a.ask.parts.map(() => '') }).map((l, n) => el('li', {}, el('button', { type: 'button', onclick: () => go(l.i) }, el('i', { style: dye(selections[l.i].options[offers(a.ask.spec, l.i)[a.picks[n]].j]) }), el('b', {}, l.finish), el('em', {}, cash(l.cents)), el('small', {}, l.name), l.note ? el('q', {}, l.note) : null))))

// ---- 3. the answer comes back
function answer (a) {
  const when = new Date(a.at).toLocaleString('en-NZ', { timeZone: 'Pacific/Auckland', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })
  page(el('h2', {}, `${a.name} has chosen.`), el('p', {}, (a.ask.job ? a.ask.job + ', ' : '') + when + '.'), rows(a, i => show(room(a.ask, a.picks, a.ask.parts.indexOf(i)))), el('p', { class: 'total' }, 'Everything here, with GST', el('b', {}, cash(sum(a.ask, a.picks).cents))),
    el('div', { class: 'row' }, key('Save the list', () => { const u = URL.createObjectURL(new Blob(['\uFEFF' + sheet(a)], { type: 'text/csv;charset=utf-8' })), d = el('a', { href: u, download: 'client-choices.csv' }); document.body.append(d); d.click(); d.remove(); setTimeout(() => URL.revokeObjectURL(u), 9000) }, 'dark'), key('Stand in the room', () => show(room(a.ask, a.picks, -1)))),
    el('p', { class: 'note' }, 'This is a record of what they picked. It isn’t a signature, a quote or an order.')); show(room(a.ask, a.picks, -1))
}
function open () {
  const q = new URLSearchParams(location.hash.slice(1)), ask = readAsk(q.get('ask')), back = readAnswer(q.get('answer'))
  if (back) answer(back); else if (ask) choosing(ask); else { setUp(); if (q.has('ask') || q.has('answer')) { paper.firstChild.prepend(el('p', { class: 'letter', style: 'margin-bottom:22px' }, 'That link is incomplete. Ask for it to be sent again, or start a new one here.')) } }
}
addEventListener('hashchange', open); open(); window.signoff = { show, get room () { return here }, get win () { return win } }
