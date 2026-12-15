// The journey itself is the preview. Scrolling must never cover the scene
// with a screenshot, load another GPU renderer or hijack a canvas gesture.
// Every chapter has an ordinary link, including before this module runs.
const LAB = 'https://lab.assembl.co.nz';

export function createToolMoments() {
  const picker = document.getElementById('scene');
  const shade = document.getElementById('scrim');
  const pages = new Map([...document.querySelectorAll('[data-beat]')].map(panel =>
    [panel.dataset.beat, panel]));
  const announce = document.createElement('span');
  announce.className = 'sr';
  announce.setAttribute('role', 'status');
  announce.setAttribute('aria-atomic', 'true');
  document.getElementById('rail').after(announce);

  // The native picker already speaks its own selection. For a scroll or
  // arrow jump, announce only the settled chapter, never the ones crossed.
  let current = null, timer;
  function settled() {
    clearTimeout(timer);
    if (document.activeElement === picker || !current || current.inert) return;
    announce.textContent = current.dataset.rail;
  }
  // In both modes the camera leaves the aquarium for the kitchen.
  // During loading, match the actually visible frame. The previous one
  // stays on screen until the contact sheet or full-size image arrives.
  const detail = pages.get('detail');
  const captions = detail.querySelectorAll('[data-detail]');
  let depth = 0, topic = 'reef', kitchenStill = false;
  const stills = document.getElementById('stills');
  function readCover() {
    const overview = stills.querySelector('.chapter-glance:not([hidden])');
    kitchenStill = overview ? overview.dataset.chapter === 'kitchen'
      : !!stills.querySelector('img.on[src*="/stills/kitchen-"]');
    matchDetail();
  }
  new MutationObserver(readCover).observe(stills, {
    subtree: true, childList: true, attributes: true, attributeFilter: ['class','hidden','data-chapter']
  });
  readCover();
  function matchDetail() {
    const kitchen = document.documentElement.classList.contains('live') ? depth >= .798 : kitchenStill;
    const next = kitchen ? 'joinery' : 'reef';
    if (topic === next || detail.querySelector('a:is(:active,:focus-visible)')) return;
    topic = next;
    for (const node of captions) node.hidden = node.dataset.detail !== topic;
  }
  // Never replace the intended destination during a click or keyboard
  // activation, even if the live camera has just finished loading.
  for (const event of ['focusout','pointerup','pointercancel']) {
    detail.addEventListener(event, () => requestAnimationFrame(matchDetail));
  }
  new MutationObserver(matchDetail).observe(document.documentElement,
    { attributes: true, attributeFilter: ['class'] });
  function update(p) {
    depth = p;
    const next = pages.get(picker.value);
    if (next === detail) matchDetail();
    if (current === next) return;
    clearTimeout(timer);
    if (current && next) timer = setTimeout(settled, 240);
    current = next;
    shade.classList.toggle('from-right', !!current?.classList.contains('right'));
  }

  // Retain the existing journey diagnostics without a second UI layer.
  const api = {
    update, settled,
    paused: false,
    get state() {
      const link = current?.querySelector('a:is([data-destination],[data-fireworks-link]):not([hidden])');
      return {
        id: link?.origin === LAB ? (link.dataset.destination || 'fireworks') : null,
        destination: link?.origin === LAB ? link.href : null,
        live: false, trying: false
      };
    }
  };
  window.__showcaseTools = api;
  return api;
}
