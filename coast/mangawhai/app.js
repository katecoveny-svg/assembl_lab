// assembl lab · Mangawhai coast. The page: three views, wind and storm toggles, the panel words, and the stills.
// Checks: ?view=spit|dunes|tara opens a view; ?storm=1 starts in the storm view; ?ui=0 hides the panels;
// ?quality=low forces the phone settings; ?still holds the scene still (one frame, as with reduced motion).
const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const holdStill = reduced || q.has('still');
const phone = q.get('quality') === 'low' || matchMedia('(max-width: 760px), (pointer: coarse) and (max-width: 1100px)').matches;
if (q.get('ui') === '0') document.body.classList.add('bare');
const hasWebGL2 = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();

const WORDS = {
  spit: ['The spit', 'Sand between surf and harbour', 'Dunes held by pīngao and spinifex shelter the estuary behind them. Drag to look around.'],
  dunes: ['Dune grass', 'Plants that catch the sand', 'Pīngao (golden) and spinifex (silver) trap wind-blown sand, so a planted dune can build and recover. Turn the wind on and off.'],
  tara: ['Tara iti · New Zealand fairy tern', 'One of our rarest birds', 'Threatened – Nationally Critical. Mangawhai is one of its four regular breeding sites. Real nest sites are roped off with signs: keep outside them.'],
};
let view = WORDS[q.get('view')] ? q.get('view') : 'spit', storm = q.get('storm') === '1', wind = true, three = null;
function words() {
  const [k, h, p] = WORDS[view]; $('p-k').textContent = k; $('p-h').textContent = h; $('p-p').textContent = p;
  $('storm-say').hidden = !storm;
  document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
  $('storm').setAttribute('aria-pressed', String(storm)); $('wind').setAttribute('aria-pressed', String(wind));
}
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
  view = b.dataset.view; words();
  if (three) { three.go(view, holdStill); if (holdStill) three.renderOnce(); }
}));
$('storm').addEventListener('click', () => { storm = !storm; words(); three?.setStorm(storm); if (holdStill) three?.renderOnce(); });
$('wind').addEventListener('click', () => { wind = !wind; words(); three?.setWind(wind ? 0.55 : 0); three?.setSand(wind); if (holdStill) three?.renderOnce(); });
words();
// on phones the panel folds to one line until tapped
const fold = matchMedia('(max-width: 760px)');
$('more').setAttribute('aria-expanded', String(!fold.matches));
$('more').addEventListener('click', () => { if (fold.matches) $('more').setAttribute('aria-expanded', String($('more').getAttribute('aria-expanded') !== 'true')); });
fold.addEventListener('change', () => $('more').setAttribute('aria-expanded', String(!fold.matches)));

async function start() {
  if (!hasWebGL2) { document.body.classList.add('still', 'nogl'); return; }
  try {
    const { buildScene } = await import('./scene.js');
    three = buildScene($('scene'), { phone, view, storm, capture: q.has('capture') });
    three.setWind(wind ? 0.55 : 0);
    window.__labStats = () => three.stats();
    three.renderOnce(0);
    $('scene').classList.add('on'); $('poster').classList.add('gone');
    if (!holdStill) three.start();
    document.addEventListener('visibilitychange', () => { if (holdStill) return; document.hidden ? three.stop() : three.start(); });
    // with reduced motion the scene still answers a drag, one frame at a time
    if (holdStill) three.controls.enableDamping = false;
    if (holdStill) three.controls.addEventListener('change', () => requestAnimationFrame(() => three.renderOnce(0)));
    window.__labReady = true;
  } catch (e) {
    console.error('3D scene failed; showing the still', e);
    document.body.classList.add('still', 'nogl'); window.__labReady = true;
  }
}
start();
