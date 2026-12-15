// Only the nearer scene draws. The yacht's own studio loop observes preview.paused.
// The flight embed has no pause message, so remove it before resuming the studio.
(() => {
  const boat = document.querySelector('#boat-view');
  const air = document.querySelector('#air-view');
  const views = boat.querySelector('.perspectives');
  const board = boat.querySelector('.step-in');
  const angles = [...views.querySelectorAll('a[data-camera]')];
  let focused = angles[0], ticket = 0;
  let onboard, prepare;
  function updateDestinations() {
    const times = {'Afternoon':'day','Sunset':'sunset','Blue hour':'dusk'};
    for (const link of angles) {
      const url = new URL(link.href);
      url.searchParams.set('time',times[state.light]);
      link.href = url.href;
      if (link === focused && !failedBoat) link.setAttribute('aria-current','true');
      else link.removeAttribute('aria-current');
    }
    board.href = focused.href;
  }
  const motion = document.querySelector('.motion');
  const lights = document.querySelector('.light');
  const path = document.querySelector('.path');
  const slider = path.querySelector('input');
  const stops = [...path.querySelectorAll('button')];
  const controls = air.querySelector('.flight-controls');
  const play = controls.querySelector('.play-flight');
  const tint = controls.querySelector('.tint');
  const key = air.querySelector('.height-key');
  let orbit = 0, survey = false, tour = 0, dragging;
  function stopTour() {
    cancelAnimationFrame(tour);
    tour = 0;
    play.textContent = 'Fly route';
  }
  play.addEventListener('click', () => {
    if (tour) return stopTour();
    orbit = 0;
    const initial = +slider.value >= 99 ? 0 : +slider.value;
    const start = performance.now();
    play.textContent = 'Stop flight';
    function fly(now) {
      const next = Math.min(100, initial + Math.max(0,now-start)/310);
      seek(next);
      if (next < 100) tour = requestAnimationFrame(fly);
      else stopTour();
    }
    tour = requestAnimationFrame(fly);
  });
  tint.addEventListener('click', () => {
    survey = !survey;
    tint.setAttribute('aria-pressed', String(survey));
    key.hidden = !survey;
    seek(slider.value);
  });
  const turn = angle => {
    orbit = Math.max(-42, Math.min(42, angle));
    seek(slider.value);
  };
  controls.querySelectorAll('[data-angle]').forEach(b => b.addEventListener('click', () => {
    turn(+b.dataset.angle ? orbit + Number(b.dataset.angle) : 0);
  }));
  air.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button || controls.hidden || e.target.closest('button')) return;
    dragging = { x:e.clientX, orbit, id:e.pointerId };
    air.setPointerCapture(e.pointerId);
  });
  air.addEventListener('pointermove', e => {
    if (e.pointerId === dragging?.id) turn(dragging.orbit + (e.clientX - dragging.x)*92/air.clientWidth);
  });
  air.addEventListener('lostpointercapture', () => { dragging = null; });
  const note = document.querySelector('[data-note]');
  const notes = [note.textContent, ...['domain','tree'].map(k => document.querySelector('[data-' + k + ']').textContent)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(pointer: fine)');
  let paused = false, failedBoat = false, failedAir = false;
  let studio, state, canvas, starting = false, flight, timeout;
  let last = null, elapsed = 0, aim = 0, offset = 0, pointer = 0;
  const preview = {
    paused: true,
    limitQueuedFrames: true,
    onDeck,
    firstFrame() {
      if (failedBoat) return;
      canvas.classList.add('ready');
      updateDestinations();
      sync();
    },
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
    boat.toggleAttribute('data-preview-only',true);
    canvas?.remove();
    lights.hidden = true;
    sync();
  }
  const opening = boat.querySelector('video');
  let wanted = false;
  opening?.addEventListener('playing', () => opening.classList.add('visible'));
  opening?.addEventListener('error', () => opening.classList.remove('visible'));
  function playOpening(active) {
    if (!opening || wanted === active) return;
    wanted = active;
    if (!active) {
      opening.pause();
      return;
    }
    if (!opening.hasAttribute('src')) opening.src = opening.dataset.src;
    opening.muted = true;
    opening.play()?.catch(() => opening.dispatchEvent(new Event('previewblocked')));
  }
  // The boat is already sailing. Protect a short first gesture before
  // building a WebGL scene that would outlive a quick click. Do not hold the
  // viewer, and every yacht camera is an ordinary link throughout startup.
  function openingFrames() {
    // Even a denied clip must leave time to follow an ordinary link.
    if (!opening?.requestVideoFrameCallback || opening.error) return new Promise(resolve => setTimeout(resolve, 420));
    return new Promise(resolve => {
      const earliest = performance.now() + 420;
      const timer = setTimeout(finish, 880);
      let frames = 0, id;
      function finish() {
        clearTimeout(timer);
        opening.cancelVideoFrameCallback?.(id);
        for (const type of ['previewblocked','error','pause']) opening.removeEventListener(type,finish);
        const remaining = earliest - performance.now();
        if (remaining > 0) setTimeout(resolve, remaining);
        else resolve();
      }
      function frame() {
        if (++frames >= 15) finish();
        else id = opening.requestVideoFrameCallback(frame);
      }
      for (const type of ['previewblocked','error','pause']) opening.addEventListener(type,finish);
      id = opening.requestVideoFrameCallback(frame);
    });
  }
  function onDeck() {
    const r = boat.getBoundingClientRect();
    const visible = Math.min(innerHeight, r.bottom) - Math.max(0, r.top);
    return !document.hidden && !preview.paused &&
      visible >= Math.min(innerHeight * .44, r.height * .62);
  }
  async function startBoat() {
    starting = true;
    boat.toggleAttribute('data-loading',true);
    try {
      const [{ stage }, { createYacht }, { initial }, { exterior }] = await Promise.all([
        import('/shared/design/studio.mjs?v=hero7'),
        import('/architecture/yacht/src/scene.mjs?v=6'),
        import('/architecture/yacht/src/model.mjs'),
        import('/architecture/yacht/src/framing.mjs?v=hero6'),
        openingFrames()
      ]);
      if (!onDeck()) return;
      canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.addEventListener('webglcontextlost', fallbackBoat, {once:true});
      boat.append(canvas);
      const gl=canvas.getContext('webgl2', {antialias:true,preserveDrawingBuffer:true});
      if (!gl) {
        failedAir = true;
        return fallbackBoat();
      }
      // Keep the homepage within a smaller budget than the dedicated studio.
      // No device or hardware information is retained or sent.
      const debug=gl.getExtension('WEBGL_debug_renderer_info');
      const software=!!debug&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
      const compact=matchMedia('(max-width:760px), (pointer:coarse)').matches;
      boat.toggleAttribute('data-software',software);
      const hull = createYacht();
      // Keep the first frame light. The full cabin and upper deck are
      // loaded together only on a visitor's first request to go aboard.
      prepare = async () => {
        const [{cabin},{startLayout},{changeSize},{schemes}] = await Promise.all([
          import('/architecture/yacht/src/cabin.mjs?v=5'),
          import('/architecture/yacht/src/layout.mjs'),
          import('/architecture/yacht/src/sizing.mjs'),
          import('/architecture/yacht/src/palettes.mjs')
        ]);
        const interior = createYacht(cabin);
        return (s, kit) => interior({...s,...startLayout,...changeSize(),...schemes.Soundings,
          palette:'Soundings',mood:'Auto',style:s.upper?'Flybridge':'Sport cruiser',
          skyOpen:false,loads:'Off',hook:'Parked',cargo:'Clear'},kit);
      };
      function draw(s, kit) {
        const model = s.interior ? onboard(s,kit) : hull(s,kit);
        const shadow=software?512:compact?1024:1536;
        kit.sun.shadow.mapSize.set(shadow,shadow);
        if(software)kit.renderer.setPixelRatio(Math.min(.9,780/Math.max(1,canvas.clientWidth)));
        // A reflection target larger than the canvas cannot add detail.
        const reflection=software?224:compact?384:768;
        kit.root.traverse(o=>{
          if(o.isReflector)o.getRenderTarget().setSize(reflection,reflection);
        });
        return s.interior?model:{...model,positions:(_,aspect)=>exterior(s,aspect,true)};
      }
      studio = stage(canvas, { draw, views:['Exterior'], preview, crossfade:true });
      studio.controls.enabled = false;
      state = initial();
      await studio.start(state);
    } catch (error) {
      console.warn('Yacht preview unavailable', error);
      fallbackBoat();
    } finally {
      starting = false;
      boat.toggleAttribute('data-loading',false);
      sync();
    }
  }
  views.addEventListener('click', async e => {
    const link=e.target.closest('a[data-camera]');
    if(!link || !studio || !canvas?.classList.contains('ready') || starting || failedBoat || preview.paused || e.defaultPrevented ||
      e.button!==0 || e.metaKey || e.shiftKey || e.altKey || e.ctrlKey) return;
    e.preventDefault();
    const request=++ticket;
    views.removeAttribute('aria-busy');
    if(focused===link)return;
    const camera=link.dataset.camera;
    try {
      if(camera!=='Exterior' && !onboard) {
        views.setAttribute('aria-busy','true');
        const ready=await prepare();
        if(request!==ticket || failedBoat)return;
        onboard=ready;
      }
      const interior=camera!=='Exterior', upper=camera==='Upper table';
      if(interior!==!!state.interior || upper!==!!state.upper) {
        state={...state,interior,upper};
        studio.rebuild(state);
      }
      studio.view(camera);
      focused=link;
      updateDestinations();
    }catch(error){
      console.warn('Opening the dedicated yacht view',error);
      if(request===ticket)location.assign(link.href);
    }finally{
      if(request===ticket)views.removeAttribute('aria-busy');
    }
  });
  lights.addEventListener('click', e => {
    const choice = e.target.closest('button');
    if (!choice || !studio || choice.textContent === state.light) return;
    state = {...state, light:choice.textContent};
    updateDestinations();
    studio.rebuild(state);
    for (const b of lights.children) b.setAttribute('aria-pressed', String(b === choice));
  });

  // Native range keys and touch, with two survey illustrations available even without WebGL.
  function seek(value) {
    const n = Number(value);
    slider.value = n;
    const index = n < 32 ? 0 : n < 82 ? 1 : 2;
    if (note.textContent !== notes[index]) note.textContent = notes[index];
    slider.setAttribute('aria-valuetext', Math.round(n) + '% · ' + stops[index].textContent);
    stops.forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.stop === n)));
    air.querySelector('picture').hidden = index === 2;
    air.querySelector(':scope > img').hidden = index !== 2;
    flight?.contentWindow?.postMessage({type:'assembl-hero-scroll', t:n/100,orbit,survey}, location.origin);
  }
  path.hidden = false;
  stops.forEach(b => b.addEventListener('click', () => { stopTour(); orbit = 0; seek(b.dataset.stop); }));
  slider.addEventListener('input', () => { stopTour(); seek(slider.value); });
  function removeFlight() {
    stopTour();
    controls.hidden = key.hidden = true;
    orbit = 0;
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
  // Crossing the survey while scrolling to the studios below must not
  // start a second renderer. Initialise only after settling on the survey.
  let flightDue = 0, settle;
  function offerFlight(visible) {
    if (!visible || flight || failedAir || starting) {
      clearTimeout(settle);
      flightDue = 0;
      return;
    }
    if (!flightDue) {
      flightDue = performance.now() + 180;
      settle = setTimeout(sync, 185);
    } else if (performance.now() >= flightDue) {
      flightDue = 0;
      startFlight();
    }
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
    if (!flight || e.source !== flight.contentWindow || e.origin !== location.origin) return;
    if (e.data?.type === 'assembl-hero-fallback') return fallbackAir();
    if (e.data?.type !== 'assembl-hero-ready') return;
    clearTimeout(timeout);
    flight.contentDocument.querySelector('canvas')?.addEventListener('webglcontextlost', fallbackAir, {once:true});
    seek(slider.value);
    slider.hidden = stops[1].hidden = false;
    controls.hidden = false;
    key.hidden = !survey;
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
    const visible = move && !flying && area(rect) >= 40;
    const stop = !visible || failedBoat;
    if (preview.paused !== stop) last = null;
    preview.paused = stop;
    // Put the small moving cover ahead of the 3D module graph.
    const rendered = canvas?.classList.contains('ready');
    playOpening(visible && (!rendered || starting || failedBoat));
    if (!stop && !starting && !canvas && onDeck()) startBoat();
    offerFlight(move && flying && area(other) >= Math.min(innerHeight * .38, other.height * .57));
    motion.hidden = quiet;
    const label = paused ? 'Play motion' : 'Pause motion';
    if (motion.textContent !== label) motion.textContent = label;
    motion.toggleAttribute('data-paused', paused);
    lights.hidden = !rendered || starting || failedBoat || quiet;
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
  addEventListener('scroll',() => {
    if (flightDue) offerFlight(false);
    schedule();
  },{passive:true});
  addEventListener('resize',schedule);
  addEventListener('pageshow',sync);
  addEventListener('pagehide',() => playOpening(false));
  // Allow the browser to land on an initial fragment before fetching a scene.
  sync();
})();

// The full selection remains usable when scripts, motion or WebGL are disabled.
(() => {
  const filters=document.querySelector('#studios .choose')
  if(!filters)return
  const works=document.querySelectorAll('#studios [data-kind]')
  for(const btn of filters.children)btn.addEventListener('click',()=>{
    for(const b of filters.children)b.setAttribute('aria-pressed',String(b===btn))
    for(const work of works)work.hidden=btn.textContent!=='All'&&work.dataset.kind!==btn.textContent
  })
  filters.hidden=false
})()
