// Only the nearer scene draws. The yacht's own studio loop observes preview.paused.
// The flight embed has no pause message, so remove it before resuming the studio.
(() => {
  const boat = document.querySelector('#boat-view');
  const air = document.querySelector('#air-view');
  const motion = document.querySelector('.motion');
  const lights = document.querySelector('.light');
  const path = document.querySelector('.path');
  const slider = path.querySelector('input');
  const stops = [...path.querySelectorAll('button')];
  const note = document.querySelector('[data-note]');
  const notes = [note.textContent, ...['domain','tree'].map(k => document.querySelector('[data-' + k + ']').textContent)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(pointer: fine)');
  let paused = false, failedBoat = false, failedAir = false;
  let studio, state, canvas, starting = false, flight, timeout;
  let last = null, elapsed = 0, aim = 0, offset = 0, pointer = 0;
  const preview = {
    paused: true,
    angle(t) {
      const dt = last === null ? 0 : Math.min(60, Math.max(0, t - last));
      last = t;
      elapsed += dt;
      offset += (aim - offset) * (1 - Math.exp(-dt / 240));
      return Math.sin(elapsed * .00027) * .2 + offset;
    }
  };
  function fallbackBoat() {
    failedBoat = true;
    canvas?.remove();
    lights.hidden = true;
    sync();
  }
  async function startBoat() {
    starting = true;
    try {
      const [{ stage }, { createYacht }, { initial }] = await Promise.all([
        import('/shared/design/studio.mjs'),
        import('/architecture/yacht/src/scene.mjs'),
        import('/architecture/yacht/src/model.mjs')
      ]);
      if (preview.paused) return;
      canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.addEventListener('webglcontextlost', fallbackBoat, {once:true});
      boat.append(canvas);
      if (!canvas.getContext('webgl2', {antialias:true,preserveDrawingBuffer:true})) {
        failedAir = true;
        return fallbackBoat();
      }
      studio = stage(canvas, { draw:createYacht(), views:['Exterior'], preview });
      studio.controls.enabled = false;
      state = initial();
      await studio.start(state);
      if (!failedBoat) {
        canvas.classList.add('ready');
        lights.hidden = paused || reduced.matches;
      }
    } catch (error) {
      console.warn('Yacht preview unavailable', error);
      fallbackBoat();
    } finally {
      starting = false;
      sync();
    }
  }
  lights.addEventListener('click', e => {
    const choice = e.target.closest('button');
    if (!choice || !studio || choice.textContent === state.light) return;
    state = {...state, light:choice.textContent};
    studio.rebuild(state);
    for (const b of lights.children) b.setAttribute('aria-pressed', String(b === choice));
  });

  // Native range keys and touch, with two survey illustrations available even without WebGL.
  function seek(value) {
    const n = Number(value);
    slider.value = n;
    const index = n < 32 ? 0 : n < 82 ? 1 : 2;
    if (note.textContent !== notes[index]) note.textContent = notes[index];
    slider.setAttribute('aria-valuetext', n + '% · ' + stops[index].textContent);
    stops.forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.stop === n)));
    air.querySelector('picture').hidden = index === 2;
    air.querySelector(':scope > img').hidden = index !== 2;
    flight?.contentWindow?.postMessage({type:'assembl-hero-scroll', t:n/100}, location.origin);
  }
  path.hidden = false;
  stops.forEach(b => b.addEventListener('click', () => seek(b.dataset.stop)));
  slider.addEventListener('input', () => seek(slider.value));
  function removeFlight() {
    clearTimeout(timeout);
    flight?.remove();
    flight = null;
    slider.hidden = stops[1].hidden = true;
    seek(+slider.value < 82 ? 0 : 100);
  }
  function fallbackAir() {
    failedAir = true;
    removeFlight();
    sync();
  }
  function startFlight() {
    flight = document.createElement('iframe');
    flight.title = 'LINZ LiDAR flight over central Auckland';
    flight.tabIndex = -1;
    flight.setAttribute('aria-hidden','true');
    flight.src = '/landing/?embed=hero';
    air.append(flight);
    timeout = setTimeout(fallbackAir, 45000);
  }
  addEventListener('message', e => {
    if (!flight || e.source !== flight.contentWindow || e.origin !== location.origin ||
        e.data?.type !== 'assembl-hero-ready') return;
    clearTimeout(timeout);
    flight.contentDocument.querySelector('canvas')?.addEventListener('webglcontextlost', fallbackAir, {once:true});
    seek(slider.value);
    slider.hidden = stops[1].hidden = false;
    flight.classList.add('ready');
  });

  function sync() {
    const quiet = reduced.matches || !!navigator.connection?.saveData;
    const move = !quiet && !paused && !document.hidden;
    const rect = boat.getBoundingClientRect();
    const other = air.getBoundingClientRect();
    const area = r => Math.max(0, Math.min(innerHeight,r.bottom) - Math.max(0,r.top));
    const flying = area(other) > area(rect) && area(other) > 40;
    aim = pointer + .46 * Math.min(1, Math.max(0,-rect.top / rect.height));
    if (!move || !flying) {
      if (flight) removeFlight();
    }
    const stop = !move || flying || area(rect) < 40 || failedBoat;
    if (preview.paused !== stop) last = null;
    preview.paused = stop;
    if (!stop && !starting && !canvas) startBoat();
    if (move && flying && !flight && !failedAir && !starting) startFlight();
    motion.hidden = quiet || (failedBoat && failedAir);
    const label = paused ? 'Play motion' : 'Pause motion';
    if (motion.textContent !== label) motion.textContent = label;
    motion.toggleAttribute('data-paused', paused);
    lights.hidden = !canvas || starting || failedBoat || quiet;
    lights.inert = paused;
  }
  motion.addEventListener('click', () => { paused = !paused; sync(); });
  reduced.addEventListener('change', sync);
  navigator.connection?.addEventListener('change',sync);
  document.addEventListener('visibilitychange', sync);
  boat.addEventListener('pointermove', e => {
    if (fine.matches) { pointer = (e.clientX / innerWidth - .5) * .28; schedule(); }
  });
  boat.addEventListener('pointerleave', () => { pointer = 0; schedule(); });
  let frame = 0;
  function schedule() {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; sync(); });
  }
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule);
  addEventListener('pageshow',sync);
  // Allow the browser to land on an initial fragment before fetching a scene.
  schedule();
})();
