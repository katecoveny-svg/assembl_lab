// assembl lab · Te Whai Sanctuary (a design concept). The page: three views, a golden-hour light, the panel words, stills.
// Checks: ?view=overview|villa|headland; ?look=gold; ?ui=0 hides the panels; ?quality=low forces phone settings;
// ?still holds the scene still (one frame, as with reduced motion).
const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const holdStill = matchMedia('(prefers-reduced-motion: reduce)').matches || q.has('still');
const phone = q.get('quality') === 'low' || matchMedia('(max-width: 760px), (pointer: coarse) and (max-width: 1100px)').matches;
if (q.get('ui') === '0') document.body.classList.add('bare');
const hasWebGL2 = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();

const WORDS = {
  overview: ['The cove', 'Villas over the sand shelf', 'An imagined retreat in a Pēwhairangi cove: villas on a curved kwila boardwalk, bush and pōhutukawa behind.'],
  villa: ['A villa', 'Arriving along the boardwalk', 'Each villa sits on its own short bridge: a timber deck, curved glass, and a roof shaped like a whai, a ray, in flight.'],
  headland: ['From the headland', 'Looking back across the bay', 'Pōhutukawa in flower along the shore, as in December, and rays gliding over the sand below the walk.'],
};
let view = WORDS[q.get('view')] ? q.get('view') : 'overview', gold = q.get('look') === 'gold', three = null;
function words() {
  const [k, h, p] = WORDS[view]; $('p-k').textContent = k; $('p-h').textContent = h; $('p-p').textContent = p;
  document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
  $('gold').setAttribute('aria-pressed', String(gold));
}
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { view = b.dataset.view; words(); if (three) { three.go(view, holdStill); if (holdStill) three.renderOnce(); } }));
$('gold').addEventListener('click', () => { gold = !gold; words(); three?.setLook(gold ? 'gold' : 'day'); });
words();
const fold = matchMedia('(max-width: 760px)');
$('more').setAttribute('aria-expanded', String(!fold.matches));
$('more').addEventListener('click', () => { if (fold.matches) $('more').setAttribute('aria-expanded', String($('more').getAttribute('aria-expanded') !== 'true')); });
fold.addEventListener('change', () => $('more').setAttribute('aria-expanded', String(!fold.matches)));

async function start() {
  if (!hasWebGL2) { document.body.classList.add('still', 'nogl'); return; }
  try {
    const { buildScene } = await import('./scene.js');
    three = buildScene($('scene'), { phone, view, look: gold ? 'gold' : 'day', capture: q.has('capture'), villaUrl: new URL('./villa.glb', import.meta.url).href });
    window.__labStats = () => three.stats();
    // the cove shows at once; the villas join when their model has loaded
    three.ready.then(() => { three.renderOnce(0); window.__labVillas = true; }, (e) => console.warn('Villa model did not load', e));
    three.renderOnce(0);
    $('scene').classList.add('on'); $('poster').classList.add('gone');
    if (!holdStill) three.start();
    else { three.controls.enableDamping = false; three.controls.addEventListener('change', () => requestAnimationFrame(() => three.renderOnce(0))); }
    document.addEventListener('visibilitychange', () => { if (holdStill) return; document.hidden ? three.stop() : three.start(); });
    window.__labReady = true;
  } catch (e) {
    console.error('3D scene failed; showing the still', e);
    document.body.classList.add('still', 'nogl'); window.__labReady = true;
  }
}
start();
