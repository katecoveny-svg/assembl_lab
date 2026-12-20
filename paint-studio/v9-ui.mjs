// assembl paint studios: the calm UI over the Landscape & Pool Studio v9.2 engine.
// One slim toolbar, one tool tray at a time with picture swatches (the studio's own plant photos and surface
// textures), undo / redo / reset, an estimate that opens the cost list, and a "Start a project" link.
// Prices come from the engine's price book (nzPlants.js, poolEngine.js, gardenProps.js) via window.__nzStudio;
// nothing is priced here except the envelope rates copied from architecture/cladding-stone-studio.html (below).
const Q = new URLSearchParams(location.search);
const STUDIO = ['combined', 'architecture'].includes(Q.get('studio')) ? Q.get('studio') : 'landscape';
const EMBED = document.documentElement.classList.contains('hero-embed');
const $ = id => document.getElementById(id);
const nzd = v => '$' + Math.round(v).toLocaleString('en-NZ');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ATLAS = i => `/nz-planting-studio/study-assets/plant-atlas-${i}.webp`;
const START = 'https://assembl.co.nz/#start';

const I = {
  view: '<path d="M3 9V4h5M16 4h5v5M3 15v5h5M16 20h5v-5"/><circle cx="12" cy="12" r="3"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  look: '<circle cx="12" cy="12" r="8.5"/><path d="M15.6 8.4 13.4 13.4 8.4 15.6 10.6 10.6Z"/>',
  mix: '<path d="M12 20v-7M12 13c-4 0-6-3-6-7 4 0 6 3 6 7Zm0-1c0-4 2-7 6-7 0 4-2 7-6 7ZM5 20h14"/>',
  tree: '<path d="M12 21v-6m0 0-3-3m3 3 3-2M12 3a6 6 0 0 0-6 6c0 2 1 3 2 4h8c1-1 2-2 2-4a6 6 0 0 0-6-6Z"/>',
  plant: '<path d="M12 20c0-5-1-8-5-11M12 20c0-6 2-9 6-11M12 20V8M5 20h14"/>',
  lawn: '<path d="M3 19h18M5 19c0-3 .5-5 1.5-7M8 19c0-4 1-6 2-8M12 19c0-4-.5-7-1.5-9M15 19c0-3 1-6 2.5-8M18.5 19c0-2 .3-4 1-5"/>',
  path: '<path d="M7 21c1-4 6-5 5-9s3-6 5-9"/><rect x="5" y="16" width="5" height="3" rx="1"/><rect x="10" y="10.5" width="5" height="3" rx="1"/><rect x="13" y="4.5" width="5" height="3" rx="1"/>',
  deck: '<path d="M3 9h18M3 13h18M3 17h18M6 9v8M12 13v4M17 9v4"/>',
  pool: '<path d="M4 7h16v11H4zM4 13c2 1.5 4 1.5 6 0s4-1.5 6 0 3 1 4 .5"/>',
  house: '<path d="M4 10 12 4l8 6v10H4V10Zm6 10v-6h4v6"/>',
  clad: '<path d="M5 4h14v16H5zM9 4v16M13 4v16M17 4v16"/>',
  feature: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z"/>',
  erase: '<path d="m4 15 9-9 7 7-6 6H8l-4-4Zm5 4 4-4"/>',
  undo: '<path d="M9 5 4 10l5 5"/><path d="M4 10h10a6 6 0 0 1 0 12h-3"/>',
  redo: '<path d="m15 5 5 5-5 5"/><path d="M20 10H10a6 6 0 0 0 0 12h3"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4"/>'
};
const ico = k => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${I[k]}</svg>`;

// Envelope rates (installed, per m², indicative) copied from architecture/cladding-stone-studio.html.
const CLAD_RATES = { dark_cedar: { rate: 195, name: 'Western red cedar rate' }, colorsteel: { rate: 165, name: 'Standing seam Colorsteel rate' } };
const ROOF_RATE = 165, KWILA = 195, DECK_M2 = 9.5 * 3.6, WALL_H = 2.8;

const TREE_IDS = ['pohutukawa', 'kowhai', 'tikouka', 'nikau', 'ponga', 'manuka'];
const TOOLS = {
  look: { label: 'Look', v9: 'orbit', title: 'Look around', hint: 'Drag to turn, pinch or scroll to zoom. Change the month to see what flowers.' },
  mix: { label: 'Planting', v9: 'paint-mix', title: 'Native planting', hint: 'Choose a mix, then drag across the ground to plant it.' },
  tree: { label: 'Trees', v9: 'paint-plant', title: 'Trees', hint: 'Choose a tree, then tap where it goes.' },
  plant: { label: 'Plants', v9: 'paint-plant', title: 'One kind of plant', hint: 'Choose a plant, then drag to plant a drift of it.' },
  lawn: { label: 'Lawn', v9: 'paint-surface', title: 'Lawn and bark', hint: 'Drag to lay lawn or bark.' },
  path: { label: 'Path', v9: 'paint-surface', title: 'Paths and paving', hint: 'Choose a paving or gravel, then drag to lay a path.' },
  deck: { label: 'Deck', v9: 'paint-surface', title: 'Deck', hint: 'Drag to lay a kwila deck.' },
  pool: { label: 'Pool', v9: 'orbit', title: 'Pool', hint: 'Choose the pool, its finish and its fence.' },
  house: { label: 'House', v9: 'orbit', title: 'House', hint: 'Choose a house design and its cladding.' },
  clad: { label: 'Cladding', v9: 'orbit', title: 'Cladding', hint: 'Choose the outside walls.' },
  feature: { label: 'Features', v9: 'place-prop', title: 'Features', hint: 'Choose a feature, then tap the ground to place it.' },
  erase: { label: 'Rub out', v9: 'erase', title: 'Rub out', hint: 'Drag over planting or a feature to remove it.' }
};
const SETS = {
  landscape: ['look', 'mix', 'tree', 'plant', 'lawn', 'path', 'deck', 'feature', 'erase'],
  combined: ['look', 'mix', 'tree', 'plant', 'lawn', 'path', 'pool', 'house', 'feature', 'erase'],
  architecture: ['look', 'house', 'clad', 'deck', 'feature', 'mix', 'erase']
};

const S = { tool: null, open: false };
let ui, api, D;

function shell() {
  const links = [['landscape', 'Landscape', 'Garden'], ['combined', 'House, pool and garden', 'Combined'], ['architecture', 'Architecture', 'House']];
  const root = document.createElement('div'); root.id = 'pui';
  root.innerHTML = `
    <nav class="top g" aria-label="Studios"><a class="brand" href="/">assembl</a><span class="sw">${links.map(([id, l, s]) => `<a href="/nz-planting-studio/paint-studio.html?studio=${id}"${id === STUDIO ? ' aria-current="page"' : ''}><span class="l">${l}</span><span class="s">${s}</span></a>`).join('')}</span></nav>
    <div class="tr"><button class="est g" id="pui-est" aria-expanded="false" aria-controls="pui-sheet"><span class="k">Estimate</span><b id="pui-total">…</b></button><a class="cta" href="${START}">Start a project</a></div>
    <aside class="sheet g" id="pui-sheet" hidden aria-label="Estimate"></aside>
    <div class="toast g off" id="pui-toast" role="status"></div>
    <div class="dock">
      <section class="tray g" id="pui-tray" hidden aria-live="polite"></section>
      <div class="bar g" role="toolbar" aria-label="Tools"></div>
    </div>
    <button class="g" id="pui-enter" aria-controls="pui-views">${ico('view')}Walk the site</button>
    ${STUDIO==='landscape'?'<div id="pui-aspect" class="g"><button id="pui-high">Overview</button><button id="pui-plan">Plan</button><button id="pui-edge" aria-pressed="false">Fence</button></div>':''}
    <div class="g" id="pui-views" role="group" aria-label="Viewpoints" hidden>
      <button id="pui-back" aria-label="Previous view">${ico('back')}</button>
      <span id="pui-view-name" aria-live="polite" aria-atomic="true"></span>
      <button id="pui-next" aria-label="Next view">${ico('next')}</button>
      <button id="pui-exit" aria-label="Return to the editor">${ico('close')}Edit</button>
    </div>
    <div class="note">Live 3D · Illustrative planting</div>`;
  document.body.appendChild(root);
  const bar = root.querySelector('.bar');
  for (const id of SETS[STUDIO]) {
    const b = document.createElement('button'); b.className = 'tool'; b.dataset.tool = id; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `${ico(id)}<span>${TOOLS[id].label}</span>`; b.onclick = () => pick(id, true); bar.appendChild(b);
  }
  bar.insertAdjacentHTML('beforeend', `<i class="sep"></i><button class="tool sm" id="pui-undo" aria-label="Undo">${ico('undo')}<span>Undo</span></button><button class="tool sm" id="pui-redo" aria-label="Redo">${ico('redo')}<span>Redo</span></button><button class="tool sm" id="pui-reset" aria-label="Reset to the starting design">${ico('reset')}<span>Reset</span></button>`);
  $('pui-undo').onclick = () => { $('btn-undo')?.click(); refresh(); };
  $('pui-redo').onclick = () => { $('btn-redo')?.click(); refresh(); };
  $('pui-reset').onclick = () => {
    // the house, cladding and pool go back to the opening design too (they are not in the planting undo history)
    for (const [id, v] of Object.entries(S.initial || {})) if ($(id) && $(id).value !== v) setSelect(id, v);
    api.showpiece?.reset(); toast('Back to the starting design. Undo brings your planting changes back.'); renderTray(); refresh();
  };
  $('pui-est').onclick = () => { const sh = $('pui-sheet'), open = sh.hidden; sh.hidden = !open; $('pui-est').setAttribute('aria-expanded', String(open)); if (open) cost(true); };
  return { bar, tray: $('pui-tray') };
}

// World-space camera positions above the actual terrain. The camera and
// orbit target are separate so the same view remains draggable at every stop.
const VIEWS = {
  landscape: [
    ['Mānuka drift', [-2.83, 1.54, -3.4], [-7.15, .79, -8.12]],
    ['Fern glade', [-2.9, 1.63, 3.9], [-8.3, .95, -.6]],
    ['Flower garden', [-3.8, 1.45, 5.4], [-8.2, .72, 7.6]],
    ['Tussock bank', [3.9, 1.6, 1.3], [10.2, .7, -7.1]]
  ],
  combined: [
    ['Pool terrace', [10.6, 2.1, .8], [4.6, .8, -8]],
    ['Coastal border', [4.2, 1.72, 8.6], [-2.6, .8, -4.8]],
    ['Fern glade', [-2.9, 1.63, 3.9], [-8.3, .95, -.6]]
  ],
  architecture: [
    ['Garden elevation', [-3.4, 2.5, 7.4], [-5.6, 1.6, -8.6]],
    ['Terrace', [-4.3, 1.83, 3.4], [-6.2, 1.21, -8.8]],
    ['Roof and site', [2.4, 8.6, 12], [-5.4, 1.4, -8.8]]
  ]
};

function explore() {
  const root = $('pui'), bar = $('pui-views'), enter = $('pui-enter');
  const { camera, controls, terrainEngine } = api;
  if (!camera || !controls?.target || !api.setCamera) { enter.hidden = true; return; }
  const stops = VIEWS[STUDIO], reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (STUDIO==='landscape') {
    $('pui-high').onclick=()=>api.setCamera(...(innerWidth<=760?[3.1,6.9,13.6]:[4.25,5.65,11.9]),-2.1,.68,-3.85)
    $('pui-plan').onclick=()=>{
      const range=17/Math.tan(camera.fov*Math.PI/360)/Math.min(1,camera.aspect)
      controls.maxDistance=Math.max(controls.maxDistance,range)
      api.setCamera(0,range,.06,0,0,0)
    }
    const segments=api.heroEnv?.boundary?.fenceSegments||[]
    $('pui-edge').hidden=!segments.length
    $('pui-edge').onclick=e=>{
      const visible=e.currentTarget.getAttribute('aria-pressed')!=='true'
      for (const seg of segments)seg.mesh.visible=visible
      e.currentTarget.setAttribute('aria-pressed',String(visible))
    }
  }
  const pose = () => [...camera.position.toArray(), ...controls.target.toArray()];
  const height = (x, z) => terrainEngine?.getHeight(x, z) || 0;
  let saved, index, frame;
  const stop = () => cancelAnimationFrame(frame);
  controls.addEventListener('start', stop);

  function visit(i) {
    stop();
    index = (i + stops.length) % stops.length;
    const [label, eye, look] = stops[index];
    $('pui-view-name').textContent = label;
    const start = pose(), dest = [...eye, ...look];
    dest[1] += height(eye[0], eye[2]);
    dest[4] += height(look[0], look[2]);
    // Keep a nonzero orbit radius even when two views face one another.
    const yaw = p => Math.atan2(p[3] - p[0], p[5] - p[2]);
    const span = p => Math.hypot(p[3] - p[0], p[5] - p[2]);
    const turn = yaw(dest) - yaw(start);
    const delta = Math.atan2(Math.sin(turn), Math.cos(turn));
    const at = performance.now();
    function glide(now) {
      const t = reduce.matches ? 1 : Math.max(0, Math.min(1, (now - at) / 950));
      if (t === 1) { api.setCamera(...dest); return; }
      const ease = t * t * (3 - 2 * t);
      const p = start.map((v, j) => v + (dest[j] - v) * ease);
      const a = yaw(start) + delta * ease, radius = span(start) + (span(dest) - span(start)) * ease;
      p[3] = p[0] + Math.sin(a) * radius;
      p[5] = p[2] + Math.cos(a) * radius;
      // Lift through the middle of a cut across a bed, settle at eye level.
      p[1] = Math.max(p[1], height(p[0], p[2]) + 1.32) + .85 * Math.sin(Math.PI * t);
      api.setCamera(...p);
      frame = requestAnimationFrame(glide);
    }
    glide(at);
  }
  function exit() {
    stop();
    bar.hidden = true;
    root.classList.remove('exploring');
    api.setCamera(...saved.pose);
    api.setTool(saved.tool);
    saved = null;
    sizeSheet();
    enter.focus({preventScroll:true});
  }
  enter.onclick = () => {
    saved = { pose: pose(), tool: api.state.tool };
    api.setTool('orbit');
    root.classList.add('exploring');
    bar.hidden = false;
    phoneFrame();
    visit(0);
    $('pui-next').focus({preventScroll:true});
  };
  $('pui-back').onclick = () => visit(index - 1);
  $('pui-next').onclick = () => visit(index + 1);
  $('pui-exit').onclick = exit;
  addEventListener('keydown', e => {
    if (!saved || e.altKey || e.ctrlKey || e.metaKey) return;
    // The editor also binds arrows to motion and numbers to paint tools.
    // Keep those shortcuts out of the tour while retaining WASD movement.
    if (e.key === 'Escape') exit();
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      if (!e.repeat) visit(index + (e.key === 'ArrowRight' ? 1 : -1));
    } else if (e.code === 'Space' && bar.contains(e.target)) {
      e.stopImmediatePropagation(); // retain the button's native activation
      return;
    } else if (!/^[1-7\[\]]$/.test(e.key)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
  }, true);
}

// The native renderer also drives camera damping, wind, seasonal playback
// and bird movement. Retain that loop, sleeping only after the scene settles.
function uncover(){
  document.documentElement.classList.remove('studio-arrival');
}
function conserve() {
  const r = api.renderer, tick = r?.getAnimationLoop?.();
  if (!tick || !r.setAnimationLoop || Q.has('still') || Q.has('embed') || Q.has('quality') || Q.has('project')) return uncover();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let until = 0, last = 0, strained = 0, pending = 0, background;
  const wake = () => {
    until = performance.now() + 4000;
    pending = 3;
  };
  wake();
  for (const event of ['pointerdown','pointerup','pointermove','wheel','keydown','keyup','click','input','change','resize','pageshow','focus'])
    addEventListener(event, wake, {capture:true, passive:true});
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('studio-coast-ready', wake);
  api.controls.addEventListener('change', wake);
  r.domElement.addEventListener('webglcontextrestored', wake);
  reduce.addEventListener('change', wake);
  // Four consecutive frames slower than 20 fps signal a struggling device.
  // Never count the interval spent asleep toward the next sample.
  // Let the small coastal sky resolve before paying for a second set of
  // lighting shaders. The engine bakes procedural light on error/timeout.
  const skyDeadline = performance.now() + 500;
  r.setAnimationLoop((...args) => {
    if (!api.scene?.background && !api.scene?.environment && performance.now() < skyDeadline) return;
    if (document.hidden) { last = 0; return; }
    // The sky arrives asynchronously and can change while the user waits.
    if (api.scene?.background !== background) { background = api.scene.background; wake(); }
    const now = performance.now();
    if (!api.state.playingSeason && !pending && now > until && (reduce.matches || strained >= 4)) {
      last = 0;
      return;
    }
    if (last) strained = now - last > 50 ? Math.min(4, strained + 1) : 0;
    last = now;
    if (pending) pending--;
    tick(...args);
    if (document.documentElement.classList.contains('studio-arrival') && (api.scene?.background || api.scene?.environment || document.documentElement.classList.contains('pui-sky-fallback'))) requestAnimationFrame(uncover);
  });
}

// Reuse the renderer's half-second readings. No additional animation loop.
// Only trim excess device pixels when the device repeatedly misses budget.
function balance() {
  const r = api.renderer, badge = $('fps-badge');
  if (!r || !badge || Q.has('quality') || Q.has('still')) return;
  const max = r.getPixelRatio();
  if (max <= 1.25) return;
  const mobile = matchMedia('(pointer: coarse), (max-width: 740px)');
  let slow = 0, fast = 0, cooldown = 4;
  new MutationObserver(() => {
    if (document.hidden) { slow = fast = 0; cooldown = 3; return; }
    if (cooldown > 0) { cooldown--; return; }
    const fps = parseFloat(badge.textContent), ratio = r.getPixelRatio();
    slow = fps < (mobile.matches ? 30 : 55) ? slow + 1 : 0;
    fast = fps >= (mobile.matches ? 46 : 59) ? fast + 1 : 0;
    const next = slow >= 4 ? Math.max(1.25, ratio - .25) : fast >= 24 ? Math.min(max, ratio + .25) : ratio;
    if (next !== ratio) {
      r.setPixelRatio(next);
      slow = fast = 0; cooldown = 6;
    }
  }).observe(badge, {childList:true});
}

let toastT;
function toast(msg) { const t = $('pui-toast'); t.textContent = msg; t.classList.remove('off'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('off'), 3600); }

function pick(id, fromUser) {
  // tapping the open tool again folds its tray away (the toolbar stays)
  if (fromUser && S.tool === id && S.open) { S.open = false; ui.tray.hidden = true; sizeSheet(); return; }
  S.tool = id; S.open = true;
  ui.bar.querySelectorAll('.tool[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === id)));
  const t = TOOLS[id];
  api.setTool(t.v9);
  if (id === 'tree' && !TREE_IDS.includes(api.state.selectedPlantId)) api.state.selectedPlantId = 'pohutukawa';
  if (id === 'plant' && TREE_IDS.includes(api.state.selectedPlantId)) api.state.selectedPlantId = 'harakeke';
  if (id === 'lawn' && ![0, 1, 2, 3].includes(api.state.selectedSurfaceChannel)) api.state.selectedSurfaceChannel = 0;
  if (id === 'path' && ![4, 5, 6, 7, 8, 9].includes(api.state.selectedSurfaceChannel)) api.state.selectedSurfaceChannel = 9;
  if (id === 'deck') api.state.selectedSurfaceChannel = 10;
  if (id === 'tree') setBrush(0.6);
  else if (['mix', 'plant', 'lawn', 'path', 'deck', 'erase'].includes(id) && api.state.brushRadius < 1) setBrush(1.8);
  renderTray();
  if (fromUser) toast(t.hint);
}
function setBrush(r) { api.state.brushRadius = +r; const b = $('brush-size'); if (b) { b.value = r; b.dispatchEvent(new Event('input', { bubbles: true })); } }
function setSelect(id, v) { const el = $(id); if (!el) return; el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); setTimeout(refresh, 350); }

// ---- swatch pictures: the studio's own plant photos (study-assets atlases), surface textures and simple drawings
function plantPic(id, style = 'inset:4px') {
  const m = D.SPECIES_ATLAS_MAP[id]; if (!m) return '';
  return `<span class="pl" style="${style};background-image:url(${ATLAS(m.atlas)});background-position:${(m.col || 0) * 100}% ${(m.row || 0) * 100}%"></span>`;
}
function mixPic(mix) {
  const ids = mix.species.map(s => s.id).filter(id => D.SPECIES_ATLAS_MAP[id]);
  const [a, b, c] = [ids[1] || ids[0], ids[0], ids[2] || ids[0]];
  return plantPic(a, 'left:-12%;top:12%;width:64%;height:84%') + plantPic(c, 'right:-12%;top:14%;width:64%;height:84%') + plantPic(b, 'left:15%;top:-2%;width:70%;height:92%');
}
const surfCache = {};
function surfPic(id) {
  surfCache[id] ??= api.swatch?.('surface', id) || '';
  return surfCache[id] ? `<span class="tx" style="background-image:url(${surfCache[id]})"></span>` : '';
}
const svgTile = (bg, body) => `<svg viewBox="0 0 96 96" aria-hidden="true"><rect width="96" height="96" fill="${bg}"/>${body}</svg>`;
const PROP_SVG = {
  boulders: svgTile('#d9d3c8', '<path d="M14 70c2-14 12-22 24-22s20 8 22 22Z" fill="#7d7a72"/><path d="M48 72c2-10 9-15 17-15s14 5 16 15Z" fill="#5f5d57"/><path d="M8 74h80" stroke="#5c6b46" stroke-width="5"/>'),
  water_bowl: svgTile('#d9d3c8', '<ellipse cx="48" cy="52" rx="30" ry="9" fill="#9a4b22"/><ellipse cx="48" cy="50" rx="25" ry="6" fill="#8fb6c8"/><path d="M22 54c4 12 48 12 52 0" fill="#7a3a1a"/><rect x="42" y="62" width="12" height="10" fill="#5d2c14"/>'),
  bollard_light: svgTile('#2c2a33', '<rect x="42" y="30" width="12" height="46" rx="2" fill="#1a1a1e"/><rect x="42" y="36" width="12" height="7" fill="#ffd79a"/><ellipse cx="48" cy="78" rx="24" ry="5" fill="#ffd79a" opacity=".35"/>'),
  raised_planter: svgTile('#d9d3c8', '<rect x="14" y="50" width="68" height="22" fill="#8a6a4a"/><path d="M14 58h68M14 65h68" stroke="#6d5238" stroke-width="2"/><path d="M22 50c2-10 6-14 8-14M34 50c0-12 4-16 6-16M50 50c2-10 6-14 10-14M66 50c0-9 3-12 6-12" stroke="#4c7a34" stroke-width="4" fill="none"/>'),
  cedar_screen: svgTile('#d9d3c8', '<path d="M20 78V34a28 28 0 0 1 56 0v44" fill="none" stroke="#222" stroke-width="3"/>' + Array.from({ length: 9 }, (_, i) => `<rect x="${24 + i * 5.6}" y="34" width="3.4" height="44" fill="#a2683f"/>`).join('')),
  stepping_rounds: svgTile('#7d9a5c', '<ellipse cx="30" cy="70" rx="14" ry="6" fill="#b88c62"/><ellipse cx="52" cy="54" rx="12" ry="5" fill="#b88c62"/><ellipse cx="70" cy="40" rx="10" ry="4" fill="#b88c62"/>'),
  louvre_pergola: svgTile('#d9d3c8', '<rect x="18" y="30" width="4" height="46" fill="#2a2a2e"/><rect x="74" y="30" width="4" height="46" fill="#2a2a2e"/><rect x="14" y="26" width="68" height="6" fill="#2a2a2e"/>' + Array.from({ length: 8 }, (_, i) => `<rect x="${18 + i * 8}" y="20" width="5" height="6" fill="#3a3a40"/>`).join('')),
  outdoor_fireplace: svgTile('#d9d3c8', '<rect x="26" y="24" width="44" height="50" fill="#3b3b3f"/><rect x="34" y="46" width="28" height="18" fill="#1d1d20"/><path d="M40 64c0-8 6-8 6-14 4 6 8 8 6 14Z" fill="#ff9a3c"/><rect x="18" y="74" width="60" height="6" fill="#a7a39a"/>')
};
const HOUSE_SVG = {
  coastal_pavilion: svgTile('#dfe7ea', '<rect x="10" y="80" width="76" height="4" fill="#7d9a5c"/><rect x="16" y="48" width="64" height="32" fill="#3b332d"/><rect x="34" y="54" width="40" height="26" fill="#bcd3dc"/><path d="M10 44h76v5H10z" fill="#2a2d31"/><rect x="58" y="30" width="10" height="14" fill="#b9b6af"/>'),
  gable_pavilion: svgTile('#dfe7ea', '<rect x="10" y="80" width="76" height="4" fill="#7d9a5c"/><path d="M18 52 48 26l30 26v28H18Z" fill="#3b332d"/><path d="M12 54 48 22l36 32" fill="none" stroke="#2a2d31" stroke-width="5"/><path d="M36 80V56l12-10 12 10v24Z" fill="#bcd3dc"/>'),
  courtyard_home: svgTile('#dfe7ea', '<rect x="8" y="80" width="80" height="4" fill="#7d9a5c"/><rect x="12" y="50" width="30" height="30" fill="#3b332d"/><rect x="54" y="42" width="30" height="38" fill="#3b332d"/><rect x="42" y="64" width="12" height="16" fill="#9bb37a"/><rect x="18" y="58" width="18" height="16" fill="#bcd3dc"/><rect x="60" y="52" width="18" height="22" fill="#bcd3dc"/><path d="M8 47h36v4H8zM50 39h38v4H50z" fill="#2a2d31"/>')
};
function poolSvg(id) {
  const p = D.NZ_POOL_PRESETS.find(x => x.id === id);
  if (!p || id === 'none') return svgTile('#8faa6e', '<path d="M14 64h68" stroke="#6f8b52" stroke-width="3" stroke-dasharray="6 5"/>');
  const w = Math.min(76, p.length * 7.2), h = Math.min(46, p.width * 7.2);
  return svgTile('#cfc8bb', `<rect x="${48 - w / 2 - 5}" y="${48 - h / 2 - 5}" width="${w + 10}" height="${h + 10}" rx="3" fill="#e9e3d8"/><rect x="${48 - w / 2}" y="${48 - h / 2}" width="${w}" height="${h}" rx="2" fill="#2aa7c4"/><path d="M${48 - w / 2 + 6} 48c6 -3 10 3 16 0s10 3 16 0" stroke="#bff0fa" stroke-width="2" fill="none"/>${p.infinity ? `<rect x="${48 - w / 2}" y="${48 + h / 2 - 2}" width="${w}" height="3" fill="#bff0fa"/>` : ''}`);
}
const finishPic = f => `<span class="tx" style="background:repeating-linear-gradient(0deg,transparent 0 13px,rgba(255,255,255,.14) 13px 14px),repeating-linear-gradient(90deg,transparent 0 13px,rgba(255,255,255,.14) 13px 14px),radial-gradient(130% 100% at 30% 20%,${f.waterShallow},${f.waterDeep})"></span>`;
const FENCE_SVG = {
  frameless_glass: svgTile('#2aa7c4', '<rect x="10" y="30" width="22" height="46" fill="#e6f6fb" opacity=".55" stroke="#fff"/><rect x="37" y="30" width="22" height="46" fill="#e6f6fb" opacity=".55" stroke="#fff"/><rect x="64" y="30" width="22" height="46" fill="#e6f6fb" opacity=".55" stroke="#fff"/>'),
  aluminium_slat: svgTile('#2aa7c4', Array.from({ length: 13 }, (_, i) => `<rect x="${10 + i * 6.2}" y="30" width="3" height="46" fill="#1e1f22"/>`).join('') + '<rect x="8" y="28" width="80" height="4" fill="#1e1f22"/>')
};
const CLAD_PIC = {
  dark_cedar: () => `<span class="tx" style="background-image:linear-gradient(rgba(38,30,26,.62),rgba(38,30,26,.62)),url(/nz-planting-studio/study-assets/cedar.webp)"></span>`,
  concrete: () => { const u = api.swatch?.('arch', 'texConcrete'); return u ? `<span class="tx" style="background-image:url(${u})"></span>` : '<span class="tx" style="background:#bab7b0"></span>'; },
  weatherboard: () => '<span class="tx" style="background:repeating-linear-gradient(180deg,#f4f1ec 0 15px,#d9d4cb 15px 17px)"></span>',
  colorsteel: () => '<span class="tx" style="background:repeating-linear-gradient(90deg,#2b3035 0 14px,#3d434a 14px 16px,#22262a 16px 18px)"></span>'
};

function tile({ pic, name, price, active, onPick, photo }) {
  const b = document.createElement('button'); b.className = 'sw-t'; b.setAttribute('aria-pressed', String(!!active));
  b.innerHTML = `<span class="im${photo ? ' photo' : ''}">${pic}</span><span class="nm">${esc(name)}</span>${price ? `<span class="pr">${esc(price)}</span>` : ''}`;
  b.onclick = () => { onPick(); renderTray(); setTimeout(refresh, 250); };
  return b;
}
function row(tray, title, items) {
  if (title) { const g = document.createElement('div'); g.className = 'grp'; g.textContent = title; tray.appendChild(g); }
  const r = document.createElement('div'); r.className = 'row'; items.forEach(it => r.appendChild(tile(it))); tray.appendChild(r);
  return r;
}
function slider(wrap, label, min, max, step, value, fmt, on) {
  const l = document.createElement('label'); l.innerHTML = `${esc(label)}<input type="range" min="${min}" max="${max}" step="${step}" value="${value}"><span>${fmt(value)}</span>`;
  const inp = l.querySelector('input'), out = l.querySelector('span');
  inp.oninput = () => { out.textContent = fmt(+inp.value); on(+inp.value); };
  wrap.appendChild(l); return l;
}

function renderTray() {
  const tr = ui.tray, t = S.tool, st = api.state; tr.innerHTML = ''; tr.hidden = !S.open;
  const T = TOOLS[t];
  tr.insertAdjacentHTML('beforeend', `<div class="th"><h2>${esc(T.title)}</h2><p>${esc(T.hint)}</p></div>`);
  const ctl = document.createElement('div'); ctl.className = 'ctl';
  if (t === 'mix') row(tr, '', D.NZ_COMPOSITIONS.map(m => ({ pic: mixPic(m), photo: 1, name: m.name, price: m.species.length + ' kinds', active: st.selectedCompositionId === m.id, onPick: () => { st.selectedCompositionId = m.id; } })));
  if (t === 'tree' || t === 'plant') {
    const list = D.NZ_PLANTS.filter(p => (t === 'tree') === TREE_IDS.includes(p.id));
    row(tr, '', list.map(p => ({ pic: plantPic(p.id), photo: 1, name: p.maori, price: nzd(p.priceNZD) + ' · ' + p.grade, active: st.selectedPlantId === p.id, onPick: () => { st.selectedPlantId = p.id; } })));
  }
  if (t === 'lawn' || t === 'path' || t === 'deck') {
    const ch = { lawn: [0, 1, 2, 3], path: [9, 8, 4, 5, 6, 7], deck: [10] }[t];
    const short = { lawn: 'Lawn', mulch: 'Black bark mulch', pine_bark: 'Pine bark nuggets', woodchip: 'Arborist woodchip', greywacke: 'Greywacke chip', limestone: 'White limestone chip', pebbles: 'Waikato river pebbles', black_stones: 'Black river stones', pavers: 'Firth Piazza pavers', schist: 'Central Otago schist', kwila: 'Weathered kwila deck' };
    row(tr, '', ch.map(c => D.NZ_SURFACES.find(s => s.channel === c)).filter(Boolean).map(s => ({ pic: surfPic(s.id), name: short[s.id] || s.name, price: s.pricePerM2 ? nzd(s.pricePerM2) + '/m²' : s.pricePerM3 ? nzd(s.pricePerM3) + '/m³' : '', active: st.selectedSurfaceChannel === s.channel, onPick: () => { st.selectedSurfaceChannel = s.channel; } })));
  }
  if (t === 'feature') {
    const r = row(tr, '', D.NZ_GARDEN_PROPS.map(p => ({ pic: PROP_SVG[p.id] || '', name: p.name.replace(/ \/ .*/, ''), price: nzd(p.priceNZD), active: st.selectedPropId === p.id, onPick: () => { st.selectedPropId = p.id; } })));
    const pond = $('chk-pond');
    if (pond && STUDIO !== 'architecture') r.prepend(tile({ pic: svgTile('#7d9a5c', '<ellipse cx="48" cy="54" rx="34" ry="17" fill="#2f5d6b"/><ellipse cx="48" cy="52" rx="29" ry="13" fill="#4f8c9c"/><circle cx="36" cy="50" r="5" fill="#6f9a4a"/><circle cx="58" cy="56" r="4" fill="#6f9a4a"/><circle cx="37" cy="49" r="1.6" fill="#f6d6e2"/><path d="M52 47c3-1 5 0 7 2" stroke="#f08a3a" stroke-width="2.4" stroke-linecap="round"/>'), name: pond.checked ? 'Pond (on)' : 'Pond with lilies', price: pond.checked ? 'tap to remove' : 'goldfish and lilies', active: pond.checked, onPick: () => pond.click() }));
  }
  if (t === 'pool') {
    const sel = id => $(id)?.value;
    row(tr, 'Pool', D.NZ_POOL_PRESETS.map(p => ({ pic: poolSvg(p.id), name: p.id === 'none' ? 'No pool' : p.name.replace(/\s*\(.*\)/, ''), price: p.id === 'none' ? '' : `${p.length} × ${p.width} m`, active: sel('pool-preset') === p.id, onPick: () => setSelect('pool-preset', p.id) })));
    row(tr, 'Finish', Object.entries(D.POOL_FINISHES).map(([k, f]) => ({ pic: finishPic(f), name: f.name, active: sel('pool-finish') === k, onPick: () => setSelect('pool-finish', k) })));
    row(tr, 'Fence', Object.entries(D.FENCE_TYPES).map(([k, f]) => ({ pic: FENCE_SVG[k] || '', name: f.name.replace('12mm ', ''), price: nzd(f.ratePerM) + '/m', active: sel('pool-fence') === k, onPick: () => setSelect('pool-fence', k) })));
  }
  if (t === 'house' || t === 'clad') {
    let r;
    if (t === 'house') r = row(tr, STUDIO === 'combined' ? 'House' : '', D.ARCH_PRESETS.filter(p => p.id !== 'none').map(p => ({ pic: HOUSE_SVG[p.id] || '', name: p.name, active: $('arch-preset').value === p.id, onPick: () => setSelect('arch-preset', p.id) })));
    if (t === 'clad' || STUDIO === 'combined') row(tr, STUDIO === 'combined' ? 'Cladding' : '', Object.entries(D.CLADDING_FINISHES).map(([k, c]) => ({ pic: CLAD_PIC[k]?.() || '', name: c.name, price: CLAD_RATES[k] ? nzd(CLAD_RATES[k].rate) + '/m²' : 'no rate yet', active: $('cladding-select').value === k, onPick: () => setSelect('cladding-select', k) })));
    if (r && STUDIO === 'architecture') {
      const b = document.createElement('button'); b.className = 'sw-t';
      b.innerHTML = `<span class="im">${svgTile('#f5f1f2', '<path d="M22 20h52v56H22z" fill="#fff" stroke="#916A70" stroke-width="2"/><path d="M22 48h30V20M52 62v14M38 48v-8" stroke="#654A4E" stroke-width="2"/><path d="M60 64l8 8 10-14" stroke="#240B21" stroke-width="3" fill="none"/>')}</span><span class="nm">Bring in your plan</span><span class="pr">image or DXF</span>`;
      b.onclick = () => $('btn-import-plan')?.click(); r.appendChild(b);
    }
  }
  if (['mix', 'plant', 'lawn', 'path', 'deck', 'erase'].includes(t)) slider(ctl, 'Brush', 0.6, 4, 0.1, api.state.brushRadius, v => v.toFixed(1) + ' m', v => setBrush(v));
  if (['look', 'mix', 'tree', 'plant'].includes(t)) {
    const ss = $('season-slider'), ms = $('maturity-slider');
    if (ss) slider(ctl, 'Month', 0, 11, 1, Math.min(11, Math.floor(+ss.value)), v => MONTHS[v], v => { ss.value = v + 0.5; ss.dispatchEvent(new Event('input', { bubbles: true })); bloom(); });
    if (ms && t === 'look') slider(ctl, 'Growth', 1, Math.min(12, +ms.max), 1, +ms.value, v => v + (v === 1 ? ' year' : ' years'), v => { ms.value = v; ms.dispatchEvent(new Event('input', { bubbles: true })); });
  }
  if (ctl.childElementCount) tr.appendChild(ctl);
  if (t === 'look') { const p = document.createElement('p'); p.className = 'bloom'; p.id = 'pui-bloom'; tr.appendChild(p); bloom(); }
  sizeSheet();
}
function sizeSheet() { requestAnimationFrame(() => { const d = document.querySelector('#pui .dock'); if (d) document.documentElement.style.setProperty('--sheet-h', d.offsetHeight + 'px'); phoneFrame(); }); }

function bloom() {
  const el = $('pui-bloom'); if (!el || !api) return;
  const m = Math.min(11, Math.floor(+$('season-slider').value)) + 0.5;
  const q = api.getQuote();
  const now = q.plantItems.map(i => i.plant).filter(s => s.bloomStart < 12.5 && (s.bloomStart > s.bloomEnd ? (m >= s.bloomStart || m <= s.bloomEnd) : (m >= s.bloomStart && m <= s.bloomEnd)));
  el.textContent = now.length ? 'In flower in ' + MONTHS[Math.floor(m)] + ': ' + now.map(s => s.maori).join(', ') + '.' : 'Nothing planted here flowers in ' + MONTHS[Math.floor(m)] + '.';
}

function archRows() {
  const m = api.archEngine.getMetrics(), q = api.getQuote(), clad = $('cladding-select').value, cr = CLAD_RATES[clad];
  const wall = 4 * Math.sqrt(m.footprintM2) * WALL_H, out = [];
  const rows = [
    ['Floor area', m.preset.name, m.footprintM2.toFixed(0) + ' m²', undefined],
    ['Walls, ' + $('cladding-select').selectedOptions[0].textContent, 'Wall area estimated from the footprint at ' + WALL_H + ' m high' + (cr ? ' · ' + nzd(cr.rate) + '/m²' : ''), wall.toFixed(0) + ' m²', cr ? wall * cr.rate : null],
    ['Roof', 'Standing seam Colorsteel, assumed · ' + nzd(ROOF_RATE) + '/m²', m.roofAreaM2.toFixed(0) + ' m²', m.roofAreaM2 * ROOF_RATE],
    ['Glazing and joinery', 'No glazing rate in the price book yet', '', null],
    ['Terrace deck', 'Weathered kwila · ' + nzd(KWILA) + '/m²', DECK_M2.toFixed(0) + ' m²', DECK_M2 * KWILA]
  ];
  let total = 0;
  for (const r of rows) { if (r[3]) total += r[3]; out.push(r); }
  for (const i of q.featureItems) { total += i.subtotal; out.push([i.prop.name, 'Feature', i.count, i.subtotal]); }
  for (const i of q.plantItems.slice().sort((a, b) => b.subtotal - a.subtotal)) { total += i.subtotal; out.push([i.plant.maori, `${i.plant.grade} · ${nzd(i.plant.priceNZD)} each`, i.count, i.subtotal]); }
  for (const i of [...q.bulkItems, ...q.pavingItems]) { total += i.cost; out.push([i.surface.name, i.surface.spec, i.areaM2.toFixed(2) + ' m²', i.cost]); }
  return { rows: out, total, fine: 'Unverified NZD allowances, excluding GST, structure, services and fees. Cladding and roof rates from the cladding and stone studio; plants and surfaces from the assembl NZ price book. Not a quote and not a design sign-off. The low groundcover drawn between plants is for the look and is not in this list.' };
}
function gardenRows() {
  const q = api.getQuote(), out = [];
  for (const i of q.plantItems.slice().sort((a, b) => b.subtotal - a.subtotal)) out.push([i.plant.maori, `${i.plant.botanical} · ${i.plant.grade} · ${nzd(i.plant.priceNZD)} each`, i.count, i.subtotal]);
  for (const i of [...q.bulkItems, ...q.pavingItems]) out.push([i.surface.name, i.surface.spec, i.areaM2.toFixed(2) + ' m²', i.cost]);
  for (const i of q.edgingItems || []) out.push([i.edging?.name || 'Edging', 'Edging', (i.lengthM ?? i.length ?? 0).toFixed?.(2) + ' m', i.cost ?? i.subtotal]);
  for (const i of q.featureItems) out.push([i.prop.name, i.prop.subtitle || '', i.count, i.subtotal]);
  for (const i of q.extraItems || []) out.push([i.label || i.name, i.note || '', i.qty, i.qty * i.unitPrice]);
  if (q.poolSubtotal) out.push(['Pool, fence and consent', 'From the pool price book', '', q.poolSubtotal]);
  return { rows: out, total: q.subtotalExclGst, fine: `Unverified NZD allowances, excluding GST${q.includeLabour ? '' : ' and labour'}. ${q.totalPlants} plants, ${q.speciesCount} kinds. Plant grades and rates from the assembl NZ price book; edit to your supplier's before quoting. The low groundcover drawn between plants is for the look and is not in this list.` };
}
let lastSig = '';
function cost(force) {
  if (!api || !ui) return;
  const { rows, total, fine } = STUDIO === 'architecture' ? archRows() : gardenRows();
  $('pui-total').textContent = nzd(total);
  const sh = $('pui-sheet'); if (sh.hidden && !force) return;
  const sig = JSON.stringify([rows,total,fine]); if (sig === lastSig && !force) return; lastSig = sig;
  sh.innerHTML = `<h2>${STUDIO === 'architecture' ? 'House and garden estimate' : 'Plant list and estimate'}</h2><table>${rows.map(([a, sub, n, c]) => `<tr><td>${esc(a)}<small>${esc(sub)}</small></td><td class="n">${esc(n)}</td><td class="c">${c === undefined ? '' : c == null ? 'no rate yet' : nzd(c)}</td></tr>`).join('')}<tr class="total"><td>Indicative total</td><td></td><td class="c">${nzd(total)}</td></tr></table><p class="fine">${esc(fine)}</p><button id="pui-csv">Save schedule · CSV</button>`;
  $('pui-csv').onclick=()=>{
    const file=new Blob([schedule(rows,total,fine)],{type:'text/csv;charset=utf-8'})
    const link=document.createElement('a')
    link.href=URL.createObjectURL(file)
    link.download=STUDIO+'-allowances.csv'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
}
function schedule(rows,total,fine){
  const encoded=value=>{
    const s=String(value??'')
    return '"'+((typeof value==='string' && /^\s*[+=@-]/.test(s)?"'":'')+s).replaceAll('"','""')+'"'
  }
  const cols=[['Item','Specification','Count or measure','NZD excl GST'],...rows,
    ['Indicative total','Unverified rates','',total],['Scope',fine,'','']]
  return '\uFEFF'+cols.map(row=>row.map(encoded).join(',')).join('\r\n')
}
function refresh() { cost(); bloom(); }

// phones: the scene's centre sits in the space above the tool sheet
function phoneFrame() {
  const cam = api?.camera; if (!cam) return;
  const sheet = innerWidth <= 760 ? (document.querySelector('#pui .dock')?.offsetHeight || 0) : 0;
  if (sheet) cam.setViewOffset(innerWidth, innerHeight, 0, Math.round(sheet * 0.45), innerWidth, innerHeight); else cam.clearViewOffset();
  cam.updateProjectionMatrix();
}

// Scene set-up shared by the studio and the homepage embed: the right site for each studio.
function prepare(s) {
  $('btn-plants-3d')?.click();
  const b = s.heroEnv?.boundary;
  if (b?.fenceSegments) for (const seg of b.fenceSegments) seg.mesh.position.y -= 0.22;
  if (STUDIO === 'landscape') {
    setSelect('pool-preset', 'none');
    try { s.archEngine.setVisible(false); } catch {}
    for (const seg of b?.fenceSegments||[]) seg.mesh.visible=false
  }
  if (STUDIO === 'architecture') setSelect('pool-preset', 'none');
}

// The renderer reports initialization failure on its own badge. Respond to
// that signal instead of probing a second GPU context or timing out slow GPUs.
function showPreview() {
  uncover();
  const title = { landscape: 'Landscape studio', architecture: 'Architecture studio', combined: 'House, pool and garden' }[STUDIO];
  const root = document.createElement('main');
  root.id = 'pui';
  root.setAttribute('aria-labelledby', 'preview-title');
  root.innerHTML = `
    <style>
      #pui .studio-preview{position:fixed;inset:0;z-index:100;overflow:auto;background:#23342e;color:#fff;font:16px/1.45 var(--sans,system-ui)}
      #pui .preview-copy{display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-end;min-height:100%;padding:clamp(22px,5vw,80px);padding-bottom:max(6vh,env(safe-area-inset-bottom));background:linear-gradient(0deg,rgba(11,17,14,.95),rgba(11,17,14,.74) 32%,transparent 88%)}
      #pui .studio-preview img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1}
      #pui .studio-preview h1{font:500 clamp(32px,5.5vw,80px)/1.02 var(--sans,system-ui);letter-spacing:-.045em;color:inherit;margin:12px 0 0;text-wrap:balance}
      #pui .studio-preview p{max-width:43ch;margin:15px 0 19px;color:inherit}
      #pui .studio-preview nav{display:flex;align-items:center;flex-wrap:wrap;gap:4px 20px}
      #pui .studio-preview nav>*{display:inline-flex;align-items:center;min-height:44px;font-weight:500;text-decoration:underline;text-underline-offset:4px}
      #pui .studio-preview nav a:first-child{background:#fffaf4;color:#22141e;border-radius:25px;padding:0 19px;gap:9px;text-decoration:none}
      @media(max-width:440px){#pui .studio-preview nav{display:grid;grid-template-columns:auto auto;width:100%;column-gap:12px}#pui .studio-preview nav a:first-child{grid-column:span 2;justify-content:center}#pui .studio-preview nav a:last-child{justify-content:center}}
      @media(max-height:480px){#pui .preview-copy{padding:16px 24px;background:rgba(11,17,14,.74)}#pui .studio-preview p{margin:8px 0}}
    </style>
    <div class="studio-preview">
      <picture>
        <source media="(max-aspect-ratio: 4/5)" srcset="/paint-studio/posters/${STUDIO}-tall.webp?v=8">
        <img alt="" src="/paint-studio/posters/${STUDIO}-wide.webp?v=8">
      </picture>
      <div class="preview-copy">
        <span>assembl. &nbsp; / &nbsp; Still preview</span>
        <h1 id="preview-title">${title}</h1>
        <p>The 3D editor couldn’t start in this browser. You can still plan a garden in 2D with Garden Bloom.</p>
        <nav aria-label="Studio options">
          <a href="/bloom/?view=plan">Plan in Garden Bloom <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13 13 3M4 3H13V12" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></a>
          <button id="retry-studio">Retry 3D</button>
          <a href="/">All tools</a>
        </nav>
      </div>
    </div>`;
  document.body.appendChild(root);
  $('retry-studio').onclick = () => location.reload();
}

async function boot() {
  // Fetch the same sky the engine uses while it initialises the scene.
  if (!EMBED && !Q.has('embed')) {
    const coast = document.createElement('link');
    coast.rel = 'preload'; coast.as = 'image'; coast.href = '/paint-studio/inlet.webp?v=1';
    document.head.appendChild(coast);
    const sky = document.createElement('link');
    sky.rel = 'preload';
    sky.as = 'image';
    sky.href = new URL('./study-assets/coastal-sky.webp', location.href).href;
    document.head.appendChild(sky);
  }
  // The engine sets its backend badge and exposes its API in one task.
  // Stage the correct garden before the engine's first animation frame.
  if (!window.__nzStudio) await new Promise(resolve => {
    const ready = () => {
      if (!window.__nzStudio && badge?.textContent !== 'Init Error') return;
      observer.disconnect();
      clearInterval(fallback);
      resolve();
    };
    const observer = new MutationObserver(ready);
    const badge = $('backend-badge');
    if (badge) observer.observe(badge, { childList: true });
    const fallback = setInterval(ready, 120);
    ready();
  });
  if (!window.__nzStudio) {
    if (EMBED) document.documentElement.classList.remove('hero-embed');
    return showPreview();
  }
  api = window.__nzStudio; D = api.data;
  try { api.setStage?.('garden'); } catch {}
  prepare(api);
  if (EMBED) { api.showpiece?.start(); return; }
  ui = shell();
  api.showpiece?.start();
  explore();
  balance();
  conserve();
  S.initial = Object.fromEntries(['arch-preset', 'cladding-select', 'pool-preset', 'pool-finish', 'pool-fence'].filter($).map(id => [id, $(id).value]));
  // open on the finished design with nothing in the way; a tool's tray opens when it is chosen
  pick('look', false); S.open = false; ui.tray.hidden = true;
  if (!Q.has('still')) setTimeout(() => {
    if (innerHeight < 420 || $('pui').classList.contains('exploring') ||
        !$('pui-sheet').hidden || !$('pui-tray').hidden || !$('pui-toast').classList.contains('off')) return;
    toast('Choose a tool below to change the design.');
  }, 900);
  cost(true);
  setInterval(() => { if (!document.hidden && $('pui-views').hidden) cost(); }, 1500);
  let refreshTimer;
  addEventListener('pointerup', () => {
    if (!$('pui-views').hidden || api.state.tool === 'orbit') return;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refresh, 300);
  });
  addEventListener('resize', sizeSheet);
  sizeSheet();
  document.documentElement.classList.add('pui-ready');
}
boot();
