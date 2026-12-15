// The one camera path, the time of day and every beat's range, as functions of p (progress through the scroll track).
// World: the house at the origin (hero/scene.js), the garden toward +z, the inlet beyond it, the cave mouth at z 72.
const WL = -0.56;   // the inlet's water level (world/inlet.js WL)

const ramp = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
const sm = (t) => t * t * (3 - 2 * t);
// piecewise curve through [p, value] pairs, eased inside each segment
export function curve(pairs) {
  return (p) => {
    if (p <= pairs[0][0]) return pairs[0][1];
    for (let i = 1; i < pairs.length; i++) {
      const [p0, v0] = pairs[i - 1], [p1, v1] = pairs[i];
      if (p <= p1) return v0 + (v1 - v0) * sm(ramp(p, p0, p1));
    }
    return pairs[pairs.length - 1][1];
  };
}

// Beats: where each panel is fully in (a..b); panels ease in and out over FADE around them.
export const FADE = 0.016;
export const BEATS = [
  { id: 'cave', a: 0.0, b: 0.012, side: 'center' },        // the title: centred, it lifts away from p 0 to 0.06 (main.js)
  { id: 'titiwai', a: 0.072, b: 0.112, side: 'left' },
  { id: 'daylight', a: 0.205, b: 0.262, side: 'left' },
  { id: 'garden', a: 0.352, b: 0.432, side: 'left' },
  { id: 'arch', a: 0.47, b: 0.605, side: 'left' },
  { id: 'inside', a: 0.69, b: 0.727, side: 'right' },
  // the aquarium (Kate's, from the lab): a longer hold close in front of the glass; on desktop the view is lifted (dy) so
  // the tank sits above the small panel, on phones the panel is compact (index.html) and the camera pans along the tank
  { id: 'detail', a: 0.756, b: 0.83, side: 'left', dx: 0.05, dy: 0.14, py: 0.04 },   // aquarium, then the kitchen hold to 0.824
  { id: 'sky', a: 0.875, b: 0.915, side: 'left' },   // out by ~0.953, before the closing question comes in
  { id: 'ask', a: 0.99, b: 2.0, side: 'center' },   // in from ~0.952: never shares the screen with the Matariki words
];

// time of day: 0 pre-dawn, 1 dawn, 2 morning, 3 midday, 4 golden, 5 dusk, 6 night
// the sun is well up by the configurator beat, so each hull finish reads as its own colour (dawn light turned them all peach)
export const tod = curve([[0, 1.2], [0.1, 1.35], [0.135, 1.65], [0.165, 1.85], [0.195, 1.92], [0.29, 1.95], [0.36, 2.05], [0.43, 2.45], [0.47, 3.0], [0.6, 3.15], [0.665, 3.85], [0.7, 4.0], [0.815, 4.35], [0.842, 5.0], [0.862, 5.75], [0.874, 6.0]]);
// exposure lift while the eye is in the dark cave
export const expMul = curve([[0, 1.0], [1, 1.0]]);   // the cave lifts its own glow (cave.js U.gain); exposure stays one
// the house scene's own build clock: assembles briskly and cleanly as you arrive at the architecture vantage
// Align the build meter and actual geometry. Set-out starts on approach,
// the structure assembles in view and a jump to .58 always lands complete.
export const houseS = curve([[.417, .075], [.452, .115], [.471, .175],
  [.505, .30], [.522, .36], [.547, .43], [.575, .50]]);
// the garden grows in ahead of the walker: the front of the bloom, in world z
export const bloomFront = curve([[0.22, 44], [0.3, 16], [0.4, -14]]);   // grown by the time the walker sees it from the landing
// phones (0.7 M triangle budget): the house garden's own beds grow in a little later, just ahead of the walker
export const bloomFrontLow = curve([[0.24, 44], [0.32, 24], [0.44, -14]]);

// ---------- camera keys (world space) ----------
// The cave part is generated from the lab cave's own path (cave.frame), eye 1.05 m over the water, as its path=ride.
// After the mouth: [p, position, look target, vertical fov (landscape), vertical fov (portrait)]
const W = WL;
export const OUT_KEYS = [
  // Swing out from the mouth, then follow the starboard quarter down
  // the channel towards the ladder. The tall lens tracks the flybridge.
  [0.160, [0.3, W+1.27, 65.2], [1.6,1.21,47.8], 54, 70],
  [0.193, [-2.35,1.35,62.4], [3.2,1.42,48.7], 52, 70, [[.54,1.48,64.28],[3.4,1.64,49.6]]],
  [0.230, [-3.3,2.42,60.33], [5.02,1.71,48.8], 54, 74, [[.64,2.32,62.64],[4.30,1.71,50.89]]],
  [0.249, [-4.72,2.49,54.1], [4.6,1.81,47.45], 51, 69, [[-2.1,2.59,57.8],[4.45,1.78,48.48]]],
  [0.268, [-3.95,2.14,49.6], [3.32,1.77,44.7], 51, 63],
  [0.294, [-1.84,1.43,43.7], [0.05,1.17,35.7], 50, 64],
  [0.322, [-0.6, W + 1.75, 36.4], [0.0, 1.5, 16.0], 50, 64],
  [0.350, [-0.3, 1.80, 32.6], [0.0, 1.40, 18.0], 50, 62],
  [0.380, [-0.2, 1.75, 27.6], [0.2, 1.20, 14.0], 50, 62],
  [0.410, [0.5, 1.70, 22.4], [-0.2, 1.10, 8.0], 48, 62],
  [0.438, [2.6, 2.05, 17.5], [-0.8, 1.25, 1.5], 44, 58],
  [0.468, [9.2, 2.85, 15.2], [-1.2, 1.45, -1.0], 42, 54],
  [0.585, [7.8, 2.45, 13.8], [-1.0, 1.35, -1.2], 42, 54],
  [0.620, [7.2, 2.15, 12.6], [-0.8, 1.25, -1.4], 42, 54],
  [0.652, [5.8, 2.05, 9.4], [1.2, 1.20, -0.8], 42, 54],
  [0.682, [3.4, 1.60, 4.4], [1.4, 1.40, -2.0], 46, 60],
  [0.708, [1.6, 1.58, -0.4], [-2.1, 1.25, -4.8], 50, 62],
  [0.742, [-0.5, 1.60, -2.4], [-1.65, 1.50, -6.0], 48, 60],
  // the aquarium: the camera settles square to the glass and holds there while its panel is up (desktop: the tank fills
  // most of the width, above the panel and clear of the rail); in portrait (6th entry: [pos, look]) it comes closer, so the tank fills the
  // height, and pans slowly along the tank from the left stones to the red planting on the right
  [0.758, [-1.65, 1.60, -2.56], [-1.65, 1.58, -6.04], 44, 58, [[-2.42, 1.62, -3.84], [-2.42, 1.62, -6.04]]],
  [0.784, [-1.64, 1.60, -2.52], [-1.65, 1.58, -6.04], 44, 58, [[-0.88, 1.62, -3.80], [-0.88, 1.62, -6.04]]],
  // the kitchen (Astra's Coastal House kitchen, world/interior.js): the camera steps back across the room and holds on
  // a three-quarter view of the island, stools and pendant with the oak joinery wall behind (13 Dec: the old swing
  // past the aquarium framed a blank plaster wall and sat inside an armchair)
  [0.800, [-0.55, 1.58, -1.70], [1.90, 1.05, -4.70], 48, 60, [[-0.75, 1.60, -1.10], [2.10, 1.05, -4.60]]],
  [0.814, [-0.10, 1.55, -1.40], [2.30, 1.15, -4.75], 50, 60, [[-0.45, 1.58, -0.85], [2.45, 1.10, -4.60]]],
  [0.824, [0.30, 1.52, -1.25], [2.60, 1.12, -4.65], 50, 58, [[-0.10, 1.55, -0.70], [2.70, 1.10, -4.50]]],
  // then on out through the room into golden light, dusk and the stars
  [0.857, [2.4, 1.80, 10.4], [-2.5, 1.60, -2.0], 48, 62],
  [0.868, [1.6, 3.40, 11.2], [-8.0, 3.60, 2.0], 52, 64],
  [0.895, [-1.2, 7.40, 10.2], [-8.4, 9.20, 3.3], 56, 68],
];
// the flight into the cluster starts here (sky.js takes the camera from this point)
export const FLY = { a: 0.905, b: 0.966 };
export { ramp, sm };

// Same response in the world and under an open studio, at 30, 60 or 120 Hz.
// Cap a delayed tick so a long task cannot skip most of the remaining distance.
export function followScroll(from, to, seconds) {
  const next = from + (to - from) * -Math.expm1(-20 * Math.min(1 / 30, Math.max(0, seconds)));
  return Math.abs(to - next) < 0.4 ? to : next;
}

// Three's centripetal Catmull–Rom uses a knot interval of sqrt(chord length).
// Interpolate knot time with monotone cubic Hermite slopes. Both sides of each
// key now have the same velocity, without moving a single point off the spline.
export function cameraTiming(keys, property) {
  const intervals = [], speed = [];
  for (let i = 1; i < keys.length; i++) {
    const d = Math.sqrt(keys[i][property].distanceTo(keys[i - 1][property]));
    intervals.push(d);
    speed.push(d / (keys[i].p - keys[i - 1].p));
  }
  const slopes = speed.map((v, i) => {
    if (!i) return v;
    const previous = speed[i - 1];
    return v && previous ? 2 * v * previous / (v + previous) : 0;
  });
  slopes.push(0);
  return (index) => {
    const i = Math.floor(index), t = index - i;
    if (i >= speed.length || !intervals[i]) return i / speed.length;
    const a = slopes[i] / speed[i], b = slopes[i + 1] / speed[i];
    const u = sm(t) + t * (1 - t) * ((1 - t) * a - t * b);
    return (i + u) / speed.length;
  };
}
