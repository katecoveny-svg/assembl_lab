// Only the nearer scene draws. The yacht's own studio loop observes preview.paused.
// The flight embed has no pause message, so remove it before resuming the studio.
(() => {
  const garden = document.querySelector('.garden-live');
  const studioDialog = document.querySelector('.studio-preview');
  const boat = document.querySelector('#boat-view');
  const air = document.querySelector('#air-view');
  const views = boat.querySelector('.perspectives');
  const board = boat.querySelector('.step-in');
  const spin = boat.querySelector('.hull-orbit');
  const expand = boat.querySelector('.expand-yacht');
  const opening = boat.closest('.opening');
  let manual = null, currentAngle = 0, gesture, density;
  // Keep the complete hull within the preview envelope calculated by framing.mjs.
  const radians = Math.PI / 180;
  function steer(degrees) {
    manual = Math.max(-20,Math.min(46,degrees)) * radians;
    spin.setAttribute('aria-valuenow',String(Math.round(manual / radians)));
    spin.setAttribute('aria-valuetext',Math.round(manual / radians) + '°');
  }
  spin.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button || preview.paused) return;
    gesture = { id:e.pointerId, start:e.clientX, from:currentAngle/radians, width:Math.max(1,spin.clientWidth) };
    spin.setPointerCapture(e.pointerId);
  });
  spin.addEventListener('pointermove', e => {
    if (gesture?.id === e.pointerId) steer(gesture.from + (e.clientX - gesture.start) * 80 / gesture.width);
  });
  spin.addEventListener('lostpointercapture', () => { gesture = null; });
  spin.addEventListener('keydown', e => {
    const n = (manual ?? currentAngle)/radians;
    const choices = {ArrowLeft:n-4,ArrowDown:n-4,ArrowRight:n+4,ArrowUp:n+4,Home:-20,End:46};
    if (!Object.hasOwn(choices,e.key)) return;
    e.preventDefault();
    steer(choices[e.key]);
  });
  function widen(on) {
    opening.classList.toggle('expanded',on);
    expand.setAttribute('aria-pressed',String(on));
    expand.querySelector('span').textContent = on ? 'Collapse' : 'Expand';
    if (on || boat.getBoundingClientRect().bottom > 0) boat.scrollIntoView({block:'start',behavior:'instant'});
    schedule();
  }
  expand.addEventListener('click', () => widen(!opening.classList.contains('expanded')));
  document.addEventListener('keydown', e => {
    if (e.key==='Escape' && opening.classList.contains('expanded') && !garden?.open) widen(false);
  });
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
    spin.hidden = !!state.interior || failedBoat || preview.paused;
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
  let landingOnSection = ['#studios', '#auckland'].includes(location.hash);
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
      const target = manual ?? Math.max(-20*radians, Math.min(46*radians,Math.sin(elapsed * .00027) * .2 + offset));
      currentAngle += (target - currentAngle) * (1 - Math.exp(-dt / (gesture ? 38 : 135)));
      return currentAngle;
    }
  };
  function fallbackBoat() {
    failedBoat = true;
    density?.disconnect();
    if (opening.classList.contains('expanded')) widen(false);
    boat.toggleAttribute('data-preview-only',true);
    canvas?.remove();
    lights.hidden = true;
    sync();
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
      // Skip the Three.js graph entirely on browsers without WebGL 2.
      const surface = document.createElement('canvas');
      const gl = surface.getContext('webgl2',{antialias:true,preserveDrawingBuffer:true});
      if (!gl) {
        failedAir = true;
        return fallbackBoat();
      }
      const [{ stage }, { createYacht }, { initial }, { exterior }] = await Promise.all([
        import('/shared/design/studio.mjs?v=flow1'),
        import('/architecture/yacht/src/scene.mjs?v=mooring4'),
        import('/architecture/yacht/src/model.mjs'),
        import('/architecture/yacht/src/framing.mjs?v=hero6'),
        // Let the ordinary camera links and first paint lead the module setup.
        new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
      ]);
      if (!onDeck()) return;
      canvas = surface;
      canvas.setAttribute('aria-hidden', 'true');
      canvas.addEventListener('webglcontextlost', fallbackBoat, {once:true});
      boat.append(canvas);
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
          import('/architecture/yacht/src/cabin.mjs?v=qa2'),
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
        const shadow=compact||software?1024:1536;
        kit.sun.shadow.mapSize.set(shadow,shadow);
        // Keep the live canvas as sharp as the opening across typical DPR2
        // windows. Bound total work on ultra-wide or very high-density displays.
        if (!density) {
          const fit = () => {
            if (!canvas.isConnected || preview.paused) return;
            const area = Math.max(1,canvas.clientWidth*canvas.clientHeight);
            const budget = software ? 650000 : compact ? 970000 : 2060000;
            const ratio = Math.min(devicePixelRatio || 1,2,Math.sqrt(budget/area));
            if (Math.abs(ratio - kit.renderer.getPixelRatio()) > .001) kit.renderer.setPixelRatio(ratio);
          };
          density = new ResizeObserver(fit);
          density.observe(canvas);
          fit();
        }
        // A reflection target larger than the canvas cannot add detail.
        const reflection=software?512:compact?768:1024;
        kit.root.traverse(o=>{
          if(o.isReflector)o.getRenderTarget().setSize(reflection,reflection);
        });
        if (s.interior) return model;
        // On this preview the shared stage flags a redraw for lighting and resize,
        // but its steady camera glide does not invalidate the sea reflection.
        // Refresh at angular intervals, plus one exact reflection when a drag settles.
        let reflected = -Infinity, settled = null;
        return {...model, positions:(_,aspect)=>exterior(s,aspect,true),
          animate(t,dirty) {
            const still = manual !== null && Math.abs(manual - currentAngle) < .001;
            const moved = Math.abs(currentAngle - reflected) > (software ? .095 : compact ? .062 : .042);
            const refresh = dirty || moved || (still && settled !== manual);
            if (refresh) {
              reflected = currentAngle;
              settled = still ? manual : null;
            }
            model.animate(t,refresh);
          }
        };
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
    if (link === angles[0]) {
      manual = null;
      spin.setAttribute('aria-valuenow','0');
      spin.removeAttribute('aria-valuetext');
    }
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

  let refreshWalk;
  function sync() {
    const quiet = reduced.matches || !!navigator.connection?.saveData;
    const move = !quiet && !paused && !document.hidden && !garden?.open && !studioDialog?.open;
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
    const rendered = !failedBoat && canvas?.classList.contains('ready');
    // Never put an enlarged studio capture in front of a loading renderer.
    const fallback = !rendered && (quiet || failedBoat || paused);
    if (fallback && !boat.querySelector('picture')) {
      boat.prepend(document.querySelector('#boat-fallback').content.cloneNode(true));
    } else if (!fallback) boat.querySelector('picture')?.remove();
    boat.toggleAttribute('data-preview-only',fallback);
    refreshWalk?.(move && !flying && !visible, quiet || paused);
    if (landingOnSection && (!visible || location.hash === '#yacht')) landingOnSection = false;
    if (!landingOnSection && !stop && !starting && !canvas && onDeck()) startBoat();
    offerFlight(move && flying && area(other) >= Math.min(innerHeight * .38, other.height * .57));
    motion.hidden = quiet || (failedBoat && failedAir);
    const label = paused ? 'Play motion' : 'Pause motion';
    if (motion.textContent !== label) motion.textContent = label;
    motion.toggleAttribute('data-paused', paused);
    lights.hidden = !rendered || starting || failedBoat || quiet;
    lights.inert = paused;
    const full = opening.classList.contains('expanded');
    expand.hidden = !rendered || failedBoat || starting || (quiet && !full);
    expand.disabled = paused && !full;
    spin.hidden = !rendered || stop || !!state?.interior;
  }
  motion.addEventListener('click', () => { paused = !paused; sync(); });
  reduced.addEventListener('change', sync);
  navigator.connection?.addEventListener('change',sync);
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('assembl:preview', sync);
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
  // One garden renderer serves the in-page feature and the full walk.
  // Keep scroll and native navigation on the plate, orbit inside the dialog.
  const enter = document.querySelector('.garden-open');
  if (enter && garden?.showModal) {
    const cameras = garden.querySelector('.garden-stops');
    const playGarden = garden.querySelector('.garden-motion');
    const hint = garden.querySelector('[role=status]');
    const select = name => {
      for (const b of cameras.children) b.setAttribute('aria-pressed',String(name===b.dataset.stop));
    };
    const instructions = () => fine.matches ? 'Drag to look around · Scroll to move' : 'Drag to look around · Pinch to move';
    // The saved camera views are only used in an explicit fallback.
    const portrait = matchMedia('(max-aspect-ratio: 3/4)');
    const views = {
      overview:'Alpine pond from the garden', falls:'Waterfall among the ferns',
      water:'Looking across the pond', meadow:'Meadow above the pond'
    };
    let frame, reason;
    function cover(name) {
      const shot = name==='overview' ? (portrait.matches ? 'phone' : 'open') : name;
      frame.dataset.stop = name;
      frame.alt = views[name];
      const src = '/bloom/walk-' + shot + '.webp';
      if (frame.getAttribute('src')!==src) frame.src = src;
      frame.hidden = false;
      select(name);
    }
    function gallery(message) {
      reason = message;
      hint.textContent = reason;
      playGarden.hidden = true;
      cameras.hidden = false;
      const selected = cameras.querySelector('[aria-pressed=true]');
      cover(selected?.dataset.stop || 'overview');
      if (active) active.canvas.hidden = true;
    }
    portrait.addEventListener('change', () => {
      if (garden.open && !frame?.hidden && frame?.dataset.stop==='overview') cover('overview');
    });
    const plate = document.querySelector('#preview-bloom');
    const label = plate.querySelector('[data-walk-label]');
    const seed = {seed:742,hour:0,empty:false,marks:[]};
    const directions = 'Move around Garden Bloom with the arrow keys or drag. Press Escape to close.';
    let active, still, target, due, releaseDue, failed;
    function release(item) {
      if (!item) return;
      if (active === item) active = null;
      item.world?.dispose();
      item.canvas.width = item.canvas.height = 1;
      item.canvas.remove();
    }
    function illustration() {
      if (!plate.querySelector('img')) plate.prepend(document.querySelector('#garden-fallback').content.cloneNode(true));
      label.textContent = '· Saved view';
    }
    function present(item) {
      const {world,canvas} = item;
      if (!world || !target || item.parent === target) return;
      const full = target === garden;
      item.parent = target;
      target.prepend(canvas);
      canvas.tabIndex = full ? 0 : -1;
      canvas.hidden = false;
      canvas.setAttribute('aria-hidden',String(!full));
      if (full) canvas.setAttribute('aria-label',directions);
      else canvas.removeAttribute('aria-label');
      world.show(seed,full ? !still : true);
      plate.querySelector('img')?.remove();
      label.textContent = '· Live 3D';
      if (full) {
        frame.hidden = true;
        hint.textContent = instructions();
        cameras.hidden = playGarden.hidden = false;
        playGarden.textContent = still ? 'Play' : 'Pause';
      }
    }
    function unavailable(message) {
      failed = message;
      enter.lastChild.textContent = 'View garden';
      release(active);
      illustration();
      if (garden.open) gallery(message);
    }
    async function startWalk() {
      due = null;
      if (active || !target || failed) return;
      const surface = document.createElement('canvas');
      const item = active = {canvas:surface};
      try {
        if (!surface.getContext('webgl2',{alpha:false,antialias:false})) {
          return unavailable('Still views · WebGL 2 needed to walk');
        }
        const {visit} = await import('/bloom/walk-world.mjs?v=pool4');
        if (active !== item) return;
        item.world = await visit(surface, select, lost => {
          if (active === item && lost) unavailable('Still views · 3D connection interrupted');
        });
        if (active !== item) return release(item);
        present(item);
      } catch (error) {
        if (active !== item) return;
        unavailable('Still views · 3D unavailable');
        console.warn('Garden preview unavailable',error);
      }
    }
    refreshWalk = (canPlay, quiet) => {
      const rect = plate.getBoundingClientRect();
      const visible = Math.min(innerHeight,rect.bottom) - Math.max(0,rect.top);
      const save = navigator.connection?.saveData;
      const inline = canPlay && !plate.hidden && visible > Math.min(170, rect.height * .55);
      target = !save && !failed && (garden.open ? garden : inline ? plate : null);
      if (!target) {
        clearTimeout(due);
        due = null;
        if (active?.parent) {
          active.world.hide();
          active.parent = null;
          active.canvas.hidden = true;
        }
        if (studioDialog?.open && active) { release(active); illustration(); }
        if (active && !releaseDue) releaseDue = setTimeout(() => {
          if (!target) release(active);
          releaseDue = null;
        },1800);
        if (quiet || failed) illustration();
        if (garden.open && !reason && (save || failed)) gallery(failed || 'Still views · Data saver');
        return;
      }
      clearTimeout(releaseDue);
      releaseDue = null;
      if (active) return present(active);
      if (garden.open) { clearTimeout(due); startWalk(); }
      else if (!due) {
        label.textContent = '· Opening 3D';
        due = setTimeout(startWalk,350);
      }
    };
    new MutationObserver(schedule).observe(plate,{attributes:true,attributeFilter:['hidden']});
    playGarden.onclick = () => {
      still = !still;
      playGarden.textContent = still ? 'Play' : 'Pause';
      active?.world?.motion(!still);
    };
    reduced.addEventListener('change', () => {
      if (garden.open && reduced.matches && !still) playGarden.click();
    });
    for (const b of cameras.children) b.onclick = () => {
      if (!reason) return active?.world?.go(b.dataset.stop);
      hint.textContent = reason;
      cover(b.dataset.stop);
    };
    garden.querySelector('.garden-close').onclick = () => garden.close();
    garden.addEventListener('close', () => {
      frame?.remove();
      frame = null;
      sync();
    });
    enter.addEventListener('click', () => {
      still = paused || reduced.matches;
      reason = '';
      frame = new Image();
      frame.hidden = true;
      frame.draggable = false;
      frame.onerror = e => {
        if (frame === e.target && !frame.hidden) hint.textContent = 'This view could not load. Try another viewpoint.';
      };
      garden.prepend(frame);
      hint.textContent = 'Opening the garden…';
      cameras.hidden = playGarden.hidden = true;
      garden.showModal();
      sync();
    });
    if (navigator.connection?.saveData) enter.lastChild.textContent = 'View garden';
    enter.hidden = false;
  }
  // Allow the browser to land on an initial fragment before fetching a scene.
  // A smooth fragment scroll can run across pageshow and several animation
  // frames. Don't pay for the yacht while passing it. Release the guard too
  // if a visitor cancels the initial scroll without ever leaving the boat.
  if (landingOnSection) setTimeout(() => {
    if (landingOnSection) { landingOnSection = false; sync(); }
  }, 1500);
  sync();
})();

// Filter visible links without changing their order or moving keyboard focus.
;(() => {
  const section = document.querySelector('#studios')
  const filters = section?.querySelector('.choose')
  if (!filters) return
  const cards = section.querySelectorAll('.studio-card')
  for (const button of filters.children) button.addEventListener('click', () => {
    for (const b of filters.children) b.setAttribute('aria-pressed',String(b===button))
    for (const card of cards) {
      card.hidden = button.textContent !== 'All' && card.dataset.kind !== button.textContent
      // Let the existing walk release its context when its card is filtered away.
      if (card.dataset.id==='bloom') card.querySelector('#preview-bloom').hidden=card.hidden
    }
    window.dispatchEvent(new Event('scroll'))
  })
  filters.hidden = false
})()

// One isolated scene at a time. No studio code, canvas or context before explicit entry.
// Destroy the child document on close/offscreen rather than leaving its animation loop alive.
;(() => {
  const dialog=document.querySelector('.studio-preview');
  if(!dialog?.showModal)return;
  const stage=dialog.querySelector('.studio-preview-stage'), poster=stage.querySelector('img');
  const feedback=dialog.querySelector('.studio-feedback'), status=feedback.querySelector('[role=status]');
  const retry=dialog.querySelector('.studio-retry'), full=dialog.querySelector('.studio-full');
  const scenes={
    ridge:{title:'Ridge House',poster:'/lab/ui/studios/ridge.webp',full:'/showrooms/ridge/?view=1&open=1&finishes=1',src:'/lab/ui/studio-preview.html?scene=ridge'},
    fiord:{title:'Fiordland',poster:'/lab/ui/studios/fiord.webp',full:'/worlds/milford-bioluminescence.html?stop=4',src:'/worlds/milford-bioluminescence.html?stop=4&gallery=1'},
    manu:{title:'Manu · Native birds',poster:'/lab/ui/studios/miromiro.webp',full:'/manu/?bird=miromiro',src:'/lab/ui/studio-preview.html?scene=manu'}
  };
  let frame=null, timeout=0, selected, opener, started=0, generation=0;
  const sync=()=>document.dispatchEvent(new Event('assembl:preview'));
  const remove=()=>{
    ++generation;clearTimeout(timeout);timeout=0;
    if(frame){frame.remove();frame=null;}
    stage.dataset.state='idle';
  };
  const still=(message,offer=true)=>{
    remove(); feedback.hidden=false;status.textContent=message;retry.hidden=!offer;
  };
  function launch(){
    if(!dialog.open||document.hidden)return;
    remove();const serial=generation;
    feedback.hidden=false;status.textContent='assembling';retry.hidden=true;
    started=performance.now();
    stage.dataset.state='loading';
    // Pause yacht, LiDAR and release Garden before allocating another renderer.
    sync();
    frame=document.createElement('iframe');
    frame.title=scenes[selected].title+' interactive 3D preview';
    frame.src=scenes[selected].src;
    frame.addEventListener('error',()=>{if(serial===generation)still('3D could not load. Saved view shown.');});
    stage.append(frame);
    timeout=setTimeout(()=>{if(serial===generation)still('3D is taking too long. Saved view shown.');},18000);
  }
  addEventListener('message',e=>{
    if(!dialog.open||!frame||e.source!==frame.contentWindow||e.origin!==location.origin)return;
    if(e.data?.type==='assembl-gallery-ready'){
      clearTimeout(timeout);frame.classList.add('ready');feedback.hidden=true;
      stage.dataset.state='ready';stage.dataset.readyMs=String(Math.round(performance.now()-started));
    }else if(e.data?.type==='assembl-gallery-fallback')still('3D unavailable. Saved view shown.');
    else if(e.data?.type==='assembl-gallery-close'){remove();dialog.close();}
    else if(e.data?.type==='assembl-gallery-metrics')stage.dataset.metrics=JSON.stringify(e.data.metrics);
  });
  for(const button of document.querySelectorAll('.studio-open')){
    button.hidden=false;
    button.addEventListener('click',()=>{
      selected=button.dataset.preview;opener=button;
      const scene=scenes[selected];if(!scene)return;
      poster.src=scene.poster;poster.alt=scene.title+' — saved scene view';
      full.href=scene.full;dialog.querySelector('h2').textContent=scene.title;
      delete stage.dataset.metrics;delete stage.dataset.readyMs;
      dialog.showModal();sync();
      if(navigator.connection?.saveData)still('Data saver is on. Open 3D if you wish.');
      else launch();
    });
  }
  retry.onclick=launch;
  dialog.querySelector('.studio-close').onclick=()=>{remove();dialog.close();};
  dialog.addEventListener('cancel',e=>{e.preventDefault();remove();dialog.close();});
  dialog.addEventListener('close',()=>{remove();poster.removeAttribute('src');sync();opener?.focus({preventScroll:true});});
  document.addEventListener('visibilitychange',()=>{
    if(!dialog.open)return;
    if(document.hidden)still('3D suspended while this tab is hidden. Resume when ready.');
  });
  addEventListener('pagehide',remove);
})();
