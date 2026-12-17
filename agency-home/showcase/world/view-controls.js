// Apply a small camera move to a fresh journey pose. Never move the surveyed
// path itself; the punt, planting clearance and capture cameras also use it.
// Progress interval, end taper, lateral travel (metres), yaw (radians).
const shots = [
  [.055, .149, .014, .19, .18], // Waitomo
  [.154, .305, .025, .32, .13], // Inlet
  [.326, .450, .016, .24, .15], // Garden
  [.678, .740, .012, .11, .11], // Inside
  [.740, .795, .010, .09, .09], // Aquarium
  [.795, .838, .008, .08, .10], // Kitchen
  [.886, .957, .011, 0, .21]    // Turn in place within the star field
];
const bound = x => Math.min(1, Math.max(-1, x));

export function createViewControls({ canvas, enabled, request, reduced, software }) {
  const listeners = new AbortController();
  const on = (node, type, fn, capture = false) =>
    node.addEventListener(type, fn, {signal: listeners.signal, capture});
  const touch = canvas.style.touchAction;
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const simple = () => reduced || software || preference.matches;
  let shot, finger, suppressUntil = 0;
  let target = 0, current = 0, velocity = 0, hover = 0;

  function release() {
    const id = finger?.id;
    finger = null;
    if (id != null && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }
  function halt() {
    release();
    target = current;
    velocity = hover = 0;
  }
  on(window, 'blur', halt);
  on(document, 'visibilitychange', halt);
  on(preference, 'change', halt);

  // Wait for horizontal intent. Native vertical scrolling and pinch zoom
  // still own their gestures, including when started over a pickable mesh.
  on(canvas, 'pointerdown', e => {
    if (!e.isPrimary) { halt(); return; }
    suppressUntil = 0;
    if (!shot || !enabled() || e.button !== 0 || e.ctrlKey || e.metaKey) return;
    halt();
    finger = {id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp,
      span: Math.max(150, Math.min(560, canvas.clientWidth * .43)), dragging: false};
  });
  on(canvas, 'pointermove', e => {
    if (!shot || !enabled()) return;
    if (!finger) {
      // A mouse glance gives a few centimetres of parallax. It never runs
      // on a timer and doesn't steer the camera while painting.
      if (e.pointerType === 'mouse' && !e.buttons && !simple()) {
        hover = .10 * bound(2 * e.clientX / Math.max(1, canvas.clientWidth) - 1);
        request();
      }
      return;
    }
    if (e.pointerId !== finger.id) return;
    const dx = e.clientX - finger.x;
    if (!finger.dragging) {
      const dy = e.clientY - finger.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
      suppressUntil = Infinity;
      if (Math.abs(dx) < 1.15 * Math.abs(dy)) { release(); return; }
      finger.dragging = true;
      canvas.setPointerCapture(e.pointerId);
    }
    const delta = -dx / finger.span;
    const seconds = Math.max(.008, (e.timeStamp - finger.time) * .001);
    target = bound(target + delta);
    velocity = 3 * bound(delta / (3 * seconds));
    finger.time = e.timeStamp;
    finger.x = e.clientX;
    request();
  });
  on(canvas, 'pointerleave', () => {
    if (!finger?.dragging) release();
    if (hover) { hover = 0; request(); }
  });
  on(canvas, 'pointerup', e => {
    if (suppressUntil === Infinity) suppressUntil = e.timeStamp + 550;
    if (e.pointerId !== finger?.id) return;
    if (finger.dragging) {
      if (simple() || e.timeStamp - finger.time > 85) velocity = 0;
      request();
    }
    release();
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    on(canvas, type, e => { if (e.pointerId === finger?.id) halt(); });
  }
  // Stop the trailing click before the page's window-level yacht picker.
  // A fresh pointerdown immediately arms the next ordinary tap.
  on(canvas, 'click', e => {
    if (e.detail && e.timeStamp < suppressUntil) {
      suppressUntil = 0;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  on(window, 'keydown', e => {
    if (!shot || finger || e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || !enabled()) return;
    if (e.target !== document.body && e.target !== document.documentElement && e.target !== canvas) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Escape') return;
    if (e.key !== 'Escape') e.preventDefault();
    hover = velocity = 0;
    target = e.key === 'Escape' ? 0 : bound(target + (e.key === 'ArrowRight' ? .24 : -.24));
    request();
  });

  function apply(p, dt, pose) {
    let next;
    for (const band of shots) {
      if (p > band[0] && p < band[1]) { next = band; break; }
    }
    if (shot !== next) {
      halt();
      current = target = 0;
      shot = next;
      canvas.style.touchAction = shot ? 'pan-y pinch-zoom' : touch;
    }
    if (!shot || !(finger || velocity || current || target || hover)) return;
    // Freeze under a paint stroke so screen coordinates and raycasts agree.
    if (!enabled()) halt();
    else if (simple()) { velocity = hover = 0; current = target; }
    else {
      if (!finger && velocity) {
        const decay = Math.exp(-dt * 9);
        target = bound(target + velocity * (1 - decay) / 9);
        velocity = Math.abs(velocity) < .005 ? 0 : velocity * decay;
      }
      const goal = bound(target + hover);
      current += (goal - current) * -Math.expm1(-dt * (finger ? 30 : 14));
      if (Math.abs(goal-current) < .0004) current = goal;
    }
    if (!current) return;
    const fade = Math.min(1, (p - shot[0]) / shot[2], (shot[1] - p) / shot[2]);
    const amount = current * fade * fade * (3 - 2 * fade);
    const {pos, look} = pose;
    const x = look.x - pos.x, z = look.z - pos.z;
    const range = Math.hypot(x, z);
    if (range < .001) return;
    // Camera-right in the horizontal plane. Translate eye and target
    // together, then yaw the sight line, preserving pitch and lens.
    // The open glass doors meet the right-hand mullion at x = 1.85.
    // Keep the surveyed centre line as the lens passes its frame.
    const clearance = shot === shots[3] ? Math.min(1, Math.abs(pos.z + .244) / .42) : 1;
    const step = amount * shot[3] * clearance / range;
    pos.x -= z * step;
    pos.z += x * step;
    const angle = amount * shot[4], c = Math.cos(angle), s = Math.sin(angle);
    look.x = pos.x + x * c - z * s;
    look.z = pos.z + z * c + x * s;
  }
  return {
    apply,
    get dragging() { return !!finger?.dragging; },
    dispose() {
      halt();
      listeners.abort();
      canvas.style.touchAction = touch;
    }
  };
}
