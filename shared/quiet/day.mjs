// day.mjs  the calm frame for the tools you drag a day through. The page keeps its own day, its own sums and its own sources; this only moves them.
import { quiet } from './quiet.mjs?v=2'
const $ = s => document.querySelector(s)
export function day ({ name, line, then, more, gone = [], lift, reading = true, ...rest }) {
  const q = quiet({ name, line, more: ['.soon', '.board .row', ...more, '.end'], gone: ['.top', ...gone], ...rest }); if (reading) { const pill = document.createElement('div'); pill.className = 'q-pill'; pill.append($('.height')); q.right.prepend(pill) }
  document.body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><linearGradient id="q-fill" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="200"><stop offset=".1" stop-color="#fffdfb" stop-opacity=".62"/><stop offset=".95" stop-color="#fffdfb" stop-opacity="0"/></linearGradient></svg>')
  const play = $('#play'); play.classList.add('q-day'); play.title = 'Play the day'; play.setAttribute('aria-label', 'Play the day'); $('#board').prepend(play)
  if (lift) { const b = $(lift[0]); b.classList.add('q-day', 'lift'); b.title = lift[1]; b.setAttribute('aria-label', lift[1]) }
  if (then) $('#scrub').addEventListener('pointerup', () => setTimeout(() => q.say(then, 4200), 500), { once: true })
  return q
}
