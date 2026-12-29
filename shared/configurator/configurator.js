// assembl configurator kit: the page.
// createConfigurator(root, definition) builds the shell (bar, stage, option rail, live summary), wires one store to
// the model, the rail, the summary and the URL hash, and moves the camera to whatever part is being edited.
// See README.md in this folder for the definition format.
import { createStore } from './state.js';
import { createStage, reducedMotion } from './stage.js';
import { flyTo } from './motion.js';

const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null) el.append(kid);
  return el;
};

const phoneQuery = () => matchMedia('(max-width: 760px)');

export async function createConfigurator(root, def) {
  const { schema } = def;
  const store = createStore(schema, { hash: true });
  root.classList.add('cfg');
  root.dataset.state = 'loading';
  root.dataset.sheet = 'peek';
  if (def.summaryStyle) root.dataset.summary = def.summaryStyle; // 'strip': a low band under wide objects instead of a side card

  // ---- shell ------------------------------------------------------------------------------------------------
  const toast = h('div', { class: 'cfg-toast', role: 'status', 'aria-live': 'polite' });
  const canvasHost = h('div', { class: 'cfg-canvas' });
  const skyA = h('div', { class: 'cfg-sky' }), skyB = h('div', { class: 'cfg-sky' });
  const loading = h('div', { class: 'cfg-loading' }, h('span', { class: 'cfg-mono', text: 'Setting the stage' }));
  const summaryEl = h('section', { class: 'cfg-summary', 'aria-label': 'Specification', 'aria-live': 'polite' });
  const hint = h('p', { class: 'cfg-hint cfg-mono', text: 'Drag to turn · scroll or pinch to zoom' });
  const stageEl = h('section', { class: 'cfg-stage', 'aria-label': `${def.title} preview` }, skyA, skyB, canvasHost, loading, summaryEl, hint);

  const groupsEl = h('ol', { class: 'cfg-groups' });
  const sheetHandle = h('button', { class: 'cfg-handle', type: 'button', 'aria-label': 'Show more options', 'aria-expanded': 'false',
    onclick: () => setSheet(root.dataset.sheet === 'open' ? 'peek' : 'open') }, h('span'));
  const reviewBtn = h('button', { class: 'cfg-pill cfg-pill-solid', type: 'button', text: def.reviewLabel || 'Review', onclick: () => review() });
  const railSummarySlot = h('div', { class: 'cfg-rail-summary' });
  const rail = h('aside', { class: 'cfg-rail', 'aria-label': 'Options' },
    sheetHandle,
    h('div', { class: 'cfg-rail-head' },
      h('p', { class: 'cfg-eyebrow cfg-mono', text: def.eyebrow || 'configure' }),
      h('h1', { text: def.title }),
      def.intro ? h('p', { class: 'cfg-intro', text: def.intro }) : null),
    groupsEl, railSummarySlot,
    h('div', { class: 'cfg-rail-foot' }, reviewBtn));

  const bar = h('header', { class: 'cfg-bar' },
    h('nav', { class: 'cfg-crumbs', 'aria-label': 'Breadcrumb' },
      h('a', { class: 'cfg-mark', href: '/', text: 'assembl' }),
      h('span', { class: 'cfg-sep', 'aria-hidden': 'true', text: '/' }),
      h('a', { href: '/configure/', text: 'configure' }),
      h('span', { class: 'cfg-sep', 'aria-hidden': 'true', text: '/' }),
      h('span', { 'aria-current': 'page', text: def.crumb || def.title.toLowerCase() })),
    h('div', { class: 'cfg-actions' },
      h('button', { class: 'cfg-pill', type: 'button', onclick: () => snapshot() }, 'Save image'),
      h('button', { class: 'cfg-pill', type: 'button', onclick: () => copyLink() }, 'Copy link')));

  root.replaceChildren(bar, h('main', { class: 'cfg-body' }, stageEl, rail), toast);

  // ---- stage ------------------------------------------------------------------------------------------------
  const insets = () => {
    if (phoneQuery().matches) return { left: 0, right: 0, top: 0, bottom: 0 };
    const s = summaryEl.getBoundingClientRect(), st = stageEl.getBoundingClientRect();
    if (def.summaryStyle === 'strip') return { left: 0, right: 0, top: 0, bottom: s.height ? st.bottom - s.top + 8 : 0 };
    return { left: s.width ? s.right - st.left + 8 : 0, right: 0, top: 0, bottom: 0 };
  };
  let stage;
  try {
    stage = createStage(canvasHost, { fov: def.fov || 30, insets });
  } catch (err) {
    loading.replaceChildren(h('span', { class: 'cfg-mono', text: 'This preview needs WebGL 2. The options and the summary still work.' }));
    root.dataset.state = 'no-webgl';
    console.warn(err);
  }

  let model = null;
  /** what a camera preset needs to frame the object: the free part of the stage's aspect and the field of view */
  const camCtx = () => {
    const i = insets(), w = stage.size.w - (i.left || 0) - (i.right || 0), hh = stage.size.h - (i.top || 0) - (i.bottom || 0);
    // the field of view of the free part: a strip along the foot takes some of the height
    const fov = (2 * Math.atan(Math.tan((stage.camera.fov * Math.PI) / 360) * Math.max(0.2, hh / Math.max(1, stage.size.h))) * 180) / Math.PI;
    return { aspect: Math.max(0.3, w / Math.max(1, hh)), fov };
  };
  const preset = (name) => model.cameras(store.values, camCtx())[name];
  let openGroup = null;
  const controlEls = new Map(); // key -> { update(value) }
  const groupEls = new Map();   // group id -> { li, head, val }

  // ---- rail -------------------------------------------------------------------------------------------------
  schema.groups.forEach((g, gi) => {
    const val = h('span', { class: 'cfg-group-val cfg-mono' });
    const bodyId = `cfg-g-${g.id}`;
    const head = h('button', { class: 'cfg-group-head', type: 'button', 'aria-expanded': 'false', 'aria-controls': bodyId,
      onclick: () => focusGroup(g.id, { toggle: true }) },
      h('span', { class: 'cfg-num cfg-mono', text: String(gi + 1).padStart(2, '0') }),
      h('span', { class: 'cfg-group-label', text: g.label }), val);
    const body = h('div', { class: 'cfg-group-body', id: bodyId, role: 'region', 'aria-label': g.label });
    for (const c of g.controls) body.append(renderControl(c, g));
    const li = h('li', { class: 'cfg-group', 'data-group': g.id }, head, body);
    groupsEl.append(li);
    groupEls.set(g.id, { li, head, val });
  });

  function renderControl(c) {
    if (c.type === 'range') {
      const out = h('output', { class: 'cfg-mono' });
      const input = h('input', { type: 'range', min: c.min, max: c.max, step: c.step, 'aria-label': c.label,
        oninput: (e) => store.set(c.key, e.target.value, { source: 'rail' }) });
      const fmt = (v) => `${Number(v).toFixed(c.decimals ?? 1)}${c.unit ? ' ' + c.unit : ''}`;
      controlEls.set(c.key, { update: (v) => { input.value = v; out.textContent = fmt(v); input.setAttribute('aria-valuetext', fmt(v)); } });
      return h('label', { class: 'cfg-range' }, h('span', { class: 'cfg-range-top' }, h('span', { text: c.label }), out), input);
    }
    // swatch and segmented controls are radio groups: one tab stop, arrow keys move the choice
    const isSwatch = c.type === 'swatch';
    const name = h('p', { class: 'cfg-choice-name' });
    const group = h('div', { class: isSwatch ? 'cfg-swatches' : 'cfg-segmented', role: 'radiogroup', 'aria-label': c.label });
    const buttons = c.options.map((o) => {
      const b = h('button', { type: 'button', role: 'radio', class: isSwatch ? 'cfg-swatch' : 'cfg-seg', 'data-value': o.value,
        'aria-label': isSwatch ? o.label : null, title: isSwatch ? o.label : null,
        onclick: () => store.set(c.key, o.value, { source: 'rail' }) },
        isSwatch ? h('span', { class: 'cfg-chip', style: `background:${o.swatch}` }) : o.label);
      return b;
    });
    group.addEventListener('keydown', (e) => {
      const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
      if (!(e.key in keys) && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      const i = c.options.findIndex((o) => o.value === store.values[c.key]);
      const n = c.options.length;
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (i + keys[e.key] + n) % n;
      store.set(c.key, c.options[next].value, { source: 'rail' });
      buttons[next].focus();
    });
    group.append(...buttons);
    controlEls.set(c.key, {
      update: (v) => {
        buttons.forEach((b, i) => {
          const on = c.options[i].value === v;
          b.setAttribute('aria-checked', on ? 'true' : 'false');
          b.tabIndex = on ? 0 : -1;
        });
        const o = c.options.find((x) => x.value === v);
        name.replaceChildren(...[h('strong', { text: o?.label || '' }), o?.note ? h('span', { text: o.note }) : null].filter(Boolean));
      },
    });
    return h('div', { class: 'cfg-control' }, c.label && !c.hideLabel ? h('p', { class: 'cfg-control-label cfg-mono', text: c.label }) : null, group, isSwatch || c.showName ? name : null);
  }

  function syncRail(values) {
    for (const [k, el] of controlEls) el.update(values[k]);
    for (const g of schema.groups) {
      const text = g.describe ? g.describe(values) : g.controls.map((c) => {
        const o = c.options?.find((x) => x.value === values[c.key]);
        return o ? o.label : values[c.key];
      }).join(' · ');
      groupEls.get(g.id).val.textContent = text;
    }
  }

  function focusGroup(id, { toggle = false, fly = true } = {}) {
    const closing = toggle && openGroup === id;
    openGroup = closing ? null : id;
    for (const [gid, { li, head }] of groupEls) {
      const on = gid === openGroup;
      li.classList.toggle('is-open', on);
      head.setAttribute('aria-expanded', on ? 'true' : 'false');
    }
    root.dataset.mode = 'edit';
    model?.focus?.(openGroup, { reduced: reducedMotion(), ctx: stage && camCtx() }); // optional: a model can change what is on the stage
    if (!closing && fly && model && stage) {
      const g = schema.groups.find((x) => x.id === id);
      const p = preset(g.camera || 'hero');
      if (p) flyTo(stage, p, { reduced: reducedMotion() });
    }
  }

  // ---- summary ------------------------------------------------------------------------------------------------
  function renderSummary(values) {
    if (!model) return;
    const s = model.summary(values);
    summaryEl.replaceChildren(...[
      h('header', { class: 'cfg-summary-head' },
        h('p', { class: 'cfg-eyebrow cfg-mono', text: root.dataset.mode === 'review' ? 'your configuration' : 'live specification' }),
        h('h2', { text: s.title })),
      h('dl', { class: 'cfg-spec' }, ...s.rows.map((r) => h('div', { class: 'cfg-spec-row' + (r.strong ? ' is-key' : '') },
        h('dt', { class: 'cfg-mono', text: r.label }), h('dd', { text: r.value })))),
      s.notes?.length ? h('ul', { class: 'cfg-notes' }, ...s.notes.map((n) => h('li', { text: n }))) : null,
      root.dataset.mode === 'review' ? h('div', { class: 'cfg-summary-actions' },
        h('button', { class: 'cfg-pill cfg-pill-solid', type: 'button', onclick: () => copyLink() }, 'Copy link'),
        h('button', { class: 'cfg-pill', type: 'button', onclick: () => snapshot() }, 'Save image'),
        h('button', { class: 'cfg-pill', type: 'button', onclick: () => { root.dataset.mode = 'edit'; renderSummary(store.values); focusGroup(schema.groups[0].id); } }, 'Keep editing')) : null,
    ].filter(Boolean));
  }

  // on a phone the summary lives at the foot of the sheet, not over the model
  const placeSummary = () => {
    const phone = phoneQuery().matches;
    if (phone && summaryEl.parentElement !== railSummarySlot) railSummarySlot.append(summaryEl);
    if (!phone && summaryEl.parentElement !== stageEl) stageEl.insertBefore(summaryEl, hint);
    stage?.resize();
  };
  phoneQuery().addEventListener('change', placeSummary);
  placeSummary();

  function setSheet(state) {
    root.dataset.sheet = state;
    sheetHandle.setAttribute('aria-expanded', state === 'open' ? 'true' : 'false');
    sheetHandle.setAttribute('aria-label', state === 'open' ? 'Show less' : 'Show more options');
  }

  // ---- sky (two layers that cross-fade, so a gradient change can animate) -------------------------------------
  let skyFront = skyA;
  function setSky(css) {
    if (skyFront.style.background === css) return;
    const back = skyFront === skyA ? skyB : skyA;
    back.style.background = css;
    back.style.transitionDuration = reducedMotion() ? '0ms' : '';
    back.classList.add('is-on'); skyFront.classList.remove('is-on');
    skyFront = back;
  }

  // ---- actions ------------------------------------------------------------------------------------------------
  let toastTimer = 0;
  function say(text) {
    toast.textContent = text; toast.classList.add('is-on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('is-on'), 2600);
  }
  async function copyLink() {
    const url = location.href;
    try { await navigator.clipboard.writeText(url); say('Link copied. It opens this exact configuration.'); }
    catch { say('Copy this address to share: ' + url); }
  }
  async function snapshot() {
    if (!stage) return;
    const stops = model?.skyStops?.(store.values) || ['#F9F6F2'];
    await stage.snapshot(`assembl-${def.id}-${store.encode().replace(/[^a-z0-9.=-]+/gi, '_').slice(0, 80)}.png`, stops);
    say('Image saved.');
  }
  let spin = 0;
  function review() {
    root.dataset.mode = 'review';
    focusGroup(null, { fly: false });
    root.dataset.mode = 'review';
    renderSummary(store.values);
    if (phoneQuery().matches) { setSheet('open'); summaryEl.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' }); }
    if (!stage || !model) return;
    flyTo(stage, preset('hero'), { reduced: reducedMotion(), duration: 1400 }).then((finished) => {
      if (!finished || reducedMotion() || root.dataset.mode !== 'review') return;
      // a slow half-turn to show it off, stopped by any touch
      stage.controls.autoRotate = true; stage.controls.autoRotateSpeed = 0.55;
      clearTimeout(spin); spin = setTimeout(() => (stage.controls.autoRotate = false), 7000);
      stage.controls.addEventListener('start', () => (stage.controls.autoRotate = false), { once: true });
    });
    model.celebrate?.();
  }

  // ---- model ----------------------------------------------------------------------------------------------------
  syncRail(store.values);
  if (stage) {
    model = await def.setup({ stage, values: store.values });
    stage.resize();
    flyTo(stage, preset('hero'), { reduced: true });
    if (model.sky) setSky(model.sky(store.values));
  }
  renderSummary(store.values);

  store.subscribe((values, changed, meta) => {
    syncRail(values);
    if (model) {
      model.update(values, changed, { reduced: reducedMotion() });
      if (model.sky && changed.some((k) => model.skyKeys?.includes(k))) setSky(model.sky(values));
    }
    renderSummary(values);
    if (meta.source === 'rail') {
      const g = schema.groups.find((x) => x.controls.some((c) => c.key === changed[0]));
      if (g && openGroup !== g.id) focusGroup(g.id);
      if (root.dataset.mode === 'review') root.dataset.mode = 'edit';
    }
  });

  // fonts and the summary change the summary's size: keep the framing honest
  new ResizeObserver(() => stage?.resize()).observe(summaryEl);
  document.fonts?.ready.then(() => stage?.resize());

  if (stage) {
    // two frames so the first picture is complete before the curtain lifts
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }
  root.dataset.state = stage ? 'ready' : root.dataset.state;
  root.dataset.mode = 'edit';
  const api = { store, stage, model, focusGroup, review, snapshot, copyLink, setSheet };
  window.__configurator = api;
  return api;
}
