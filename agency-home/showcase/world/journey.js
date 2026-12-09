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
  { id: 'daylight', a: 0.205, b: 0.262, side: 'center' },
  { id: 'garden', a: 0.352, b: 0.432, side: 'left' },
  { id: 'arch', a: 0.47, b: 0.605, side: 'left' },
  { id: 'inside', a: 0.69, b: 0.727, side: 'right' },
  // the aquarium (Kate's, from the lab): a longer hold close in front of the glass; on desktop the view is lifted (dy) so
  // the tank sits above the small panel, on phones the panel is compact (index.html) and the camera pans along the tank
  { id: 'detail', a: 0.756, b: 0.814, side: 'left', dx: 0.05, dy: 0.14, py: 0.04 },
  { id: 'sky', a: 0.875, b: 0.915, side: 'left' },   // out by ~0.953, before the closing question comes in
  { id: 'ask', a: 0.99, b: 2.0, side: 'center' },   // in from ~0.952: never shares the screen with the Matariki words
];

// time of day: 0 pre-dawn, 1 dawn, 2 morning, 3 midday, 4 golden, 5 dusk, 6 night
// the sun is well up by the configurator beat, so each hull finish reads as its own colour (dawn light turned them all peach)
export const tod = curve([[0, 1.2], [0.1, 1.35], [0.135, 1.65], [0.165, 1.85], [0.195, 1.92], [0.29, 1.95], [0.36, 2.05], [0.43, 2.45], [0.47, 3.0], [0.6, 3.15], [0.665, 3.85], [0.7, 4.0], [0.815, 4.3], [0.846, 4.95], [0.868, 5.6], [0.887, 6.0]]);
// exposure lift while the eye is in the dark cave
export const expMul = curve([[0, 1.0], [1, 1.0]]);   // the cave lifts its own glow (cave.js U.gain); exposure stays one
// the house scene's own build clock (hero/scene.js BUILD_T is in these units): pegs and plan as the garden chapter ends,
// slab to fit-out through the architecture chapter, then held finished
export const houseS = curve([[0.395, 0.0], [0.462, 0.118], [0.585, 0.5], [0.62, 0.5]]);
// the garden grows in ahead of the walker: the front of the bloom, in world z
export const bloomFront = curve([[0.22, 44], [0.3, 16], [0.4, -14]]);   // grown by the time the walker sees it from the landing
// phones (0.7 M triangle budget): the house garden's own beds grow in a little later, just ahead of the walker
export const bloomFrontLow = curve([[0.24, 44], [0.32, 24], [0.44, -14]]);

// ---------- camera keys (world space) ----------
// The cave part is generated from the lab cave's own path (cave.frame), eye 1.05 m over the water, as its path=ride.
// After the mouth: [p, position, look target, vertical fov (landscape), vertical fov (portrait)]
const W = WL;
export const OUT_KEYS = [
  [0.160, [0.6, W + 1.12, 63.0], [-1.6, W + 1.7, 40.0], 54, 70],
  // out of the mouth the eye glides low down the middle of the inlet toward the garden, rising as it reaches the bank
  [0.200, [-0.9, W + 1.25, 55.5], [-0.2, W + 2.0, 30.0], 52, 68],
  [0.245, [-1.4, W + 1.35, 48.5], [0.2, W + 2.1, 22.0], 52, 66],
  [0.290, [-1.0, W + 1.45, 41.5], [0.2, W + 1.9, 16.0], 50, 64],
  [0.322, [-0.6, W + 1.75, 36.4], [0.0, 1.5, 16.0], 50, 64],
  [0.350, [-0.3, 1.80, 32.6], [0.0, 1.40, 18.0], 50, 62],
  [0.380, [-0.2, 1.75, 27.6], [0.2, 1.20, 14.0], 50, 62],
  [0.410, [0.5, 1.70, 22.4], [-0.2, 1.10, 8.0], 48, 62],
  [0.438, [1.8, 2.30, 18.0], [-0.8, 1.00, 2.0], 44, 58],
  [0.468, [11.0, 7.20, 15.0], [-1.0, 0.90, -1.2], 38, 50],
  [0.585, [8.6, 6.30, 14.0], [-1.0, 0.90, -1.2], 38, 50],
  [0.620, [7.8, 5.60, 13.0], [-1.0, 0.90, -1.4], 38, 50],
  [0.652, [5.8, 2.40, 9.4], [1.2, 1.20, -0.8], 40, 54],
  [0.682, [3.4, 1.60, 4.4], [1.4, 1.40, -2.0], 46, 60],
  [0.708, [1.6, 1.58, -0.4], [-2.1, 1.25, -4.8], 50, 62],
  [0.742, [-0.5, 1.60, -2.4], [-1.65, 1.50, -6.0], 48, 60],
  // the aquarium: the camera settles square to the glass and holds there while its panel is up (desktop: the tank fills
  // most of the width, above the panel and clear of the rail); in portrait (6th entry: [pos, look]) it comes closer, so the tank fills the
  // height, and pans slowly along the tank from the left stones to the red planting on the right
  [0.758, [-1.65, 1.60, -2.56], [-1.65, 1.58, -6.04], 44, 58, [[-2.42, 1.62, -3.84], [-2.42, 1.62, -6.04]]],
  [0.786, [-1.64, 1.60, -2.52], [-1.65, 1.58, -6.04], 44, 58, [[-1.65, 1.62, -3.82], [-1.65, 1.62, -6.04]]],
  [0.812, [-1.63, 1.60, -2.48], [-1.65, 1.58, -6.04], 44, 58, [[-0.88, 1.62, -3.80], [-0.88, 1.62, -6.04]]],
  // then on out through the room into golden light, dusk and the stars
  [0.830, [-0.3, 1.62, -2.2], [2.5, 1.45, 2.0], 50, 62],
  [0.848, [2.4, 1.80, 10.4], [-2.5, 1.60, -2.0], 48, 62],
  [0.868, [1.6, 3.40, 11.2], [-8.0, 3.60, 2.0], 52, 64],
  [0.895, [-1.2, 7.40, 10.2], [-8.4, 9.20, 3.3], 56, 68],
];
// the flight into the cluster starts here (sky.js takes the camera from this point)
export const FLY = { a: 0.905, b: 0.966 };
export { ramp, sm };
