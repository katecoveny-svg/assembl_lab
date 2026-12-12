// The daylight rig's shadow policy (the sun's fitted shadow frustum and the far haze will join it here).
// The sun's shadow map used to be redrawn every frame: about 190 draw calls and 0.4 to 1.3 M triangles a frame for a map
// that only changes when the sun moves, the house assembles, the garden grows in or a group is switched on. Here it is
// redrawn only when one of those happens, and once more when scrolling stops so it is never left stale.
// main.js calls update() once per frame, before the scene is drawn.
const COS_STEP = Math.cos(0.3 * Math.PI / 180);   // the sun has to move 0.3 degrees before its shadows are redrawn

export function createShadowPolicy() {
  let sun = null, lx = 0, ly = 0, lz = 0, sig = '', kicks = 0, wasMoving = false;
  const stats = { drawn: 0, kept: 0 };
  return {
    stats,
    attach(light) {
      sun = light && light.castShadow && light.shadow ? light : null;
      if (sun) { sun.shadow.autoUpdate = false; kicks = 3; }
    },
    // something outside the signature changed what casts shadows (a group switched on, a plant painted in)
    kick(n = 2) { kicks = Math.max(kicks, n); },
    // signature: a short string of everything on the scroll that changes the shadows (build clock, garden front, which
    // groups are shown). moving: the visitor is scrolling. slot: false on the frames the water's mirror is redrawn, so the
    // two extra passes never land on the same frame (a redraw that is due simply waits one frame).
    update(signature, moving, slot = true) {
      if (!sun) return false;
      const p = sun.position, l = Math.hypot(p.x, p.y, p.z) || 1, x = p.x / l, y = p.y / l, z = p.z / l;
      const due = kicks > 0 || signature !== sig || x * lx + y * ly + z * lz < COS_STEP || (wasMoving && !moving);
      if (!due || !slot) { if (moving) wasMoving = true; stats.kept++; return false; }
      wasMoving = moving;
      if (kicks > 0) kicks--;
      sig = signature; lx = x; ly = y; lz = z;
      sun.shadow.needsUpdate = true;
      stats.drawn++;
      return true;
    },
  };
}
