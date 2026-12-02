// Plunge-pool geometry and quantities. Pure maths, no three.js, so the numbers in the summary can be tested in Node
// and are exactly the numbers the model on screen is built from.
//
// Plan coordinates: x along the pool's length, z across it (towards the default camera), metres, centred on 0.
// Heights: the deck top is y = 0, the coping top is COPING_TOP, the floor is COPING_TOP - depth.

export const COPING_TOP = 0.03;     // coping sits 30 mm proud of the deck boards
export const FREEBOARD = 0.15;      // water line 150 mm below the coping top (typical mid-skimmer level)
export const COPING_WIDTH = 0.35;   // coping stone width, inside edge to outside edge
export const DECK_HEIGHT = 0.34;    // the deck platform stands this high off the ground
export const DECK_MARGIN = { back: 1.25, front: 1.6, left: 1.35, right: 2.9 }; // deck beyond the coping (right end holds the planter)

export const SHAPES = [
  { value: 'rect', label: 'Rectangle' },
  { value: 'lshape', label: 'L-shape' },
  { value: 'kidney', label: 'Kidney' },
  { value: 'round', label: 'Round' },
];

export function signedArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % pts.length];
    a += x1 * z2 - x2 * z1;
  }
  return a / 2;
}
export const area = (pts) => Math.abs(signedArea(pts));
export function perimeter(pts) {
  let p = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % pts.length];
    p += Math.hypot(x2 - x1, z2 - z1);
  }
  return p;
}
const ccw = (pts) => (signedArea(pts) < 0 ? pts.slice().reverse() : pts);

function bbox(pts) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
  return { minX, maxX, minZ, maxZ, w: maxX - minX, d: maxZ - minZ };
}
/** stretch a closed curve to exactly length x width, centred on 0 */
function fit(pts, length, width) {
  const b = bbox(pts);
  return pts.map(([x, z]) => [((x - b.minX) / b.w - 0.5) * length, ((z - b.minZ) / b.d - 0.5) * width]);
}

/** the pool's inside edge in plan, counter-clockwise (positive signed area in x/z) */
export function outline(shape, length, width) {
  const L = length, W = width;
  if (shape === 'lshape') {
    // a lap lane along the back with a wider wing (a sun shelf or entry bay) at the deep, right-hand end
    const lane = W * 0.56, wing = Math.min(L * 0.42, Math.max(1.6, L * 0.36));
    return ccw([[-L / 2, -W / 2], [L / 2, -W / 2], [L / 2, W / 2], [L / 2 - wing, W / 2], [L / 2 - wing, -W / 2 + lane], [-L / 2, -W / 2 + lane]]);
  }
  if (shape === 'kidney') {
    // an ellipse with a larger right lobe and a soft waist pulled in on the front edge
    const n = 112, pts = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      let z = s * (1 + 0.2 * c);
      if (s > 0) z -= 0.46 * s * s * Math.exp(-Math.pow((c + 0.08) / 0.42, 2));
      pts.push([c, z]);
    }
    return ccw(fit(pts, L, W));
  }
  if (shape === 'round') {
    const n = 96, pts = [];
    for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; pts.push([Math.cos(t) * L / 2, Math.sin(t) * W / 2]); }
    return ccw(pts);
  }
  return ccw([[-L / 2, -W / 2], [L / 2, -W / 2], [L / 2, W / 2], [-L / 2, W / 2]]);
}

/** outward unit normal of each edge i -> i+1 of a counter-clockwise outline */
export function edgeNormals(pts) {
  return pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1;
    return [dz / l, -dx / l];
  });
}

/** the outline moved outwards by d (negative moves inwards), corners mitred */
export function offset(pts, d) {
  const n = edgeNormals(pts);
  return pts.map((p, i) => {
    const a = n[(i - 1 + pts.length) % pts.length], b = n[i];
    let mx = a[0] + b[0], mz = a[1] + b[1];
    const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const k = d / Math.max(0.25, mx * b[0] + mz * b[1]);
    return [p[0] + mx * k, p[1] + mz * k];
  });
}

/** the deck platform's rectangle in plan, from the coping's outside edge plus the margins */
export function deckRect(pts) {
  const b = bbox(offset(pts, COPING_WIDTH));
  return { minX: b.minX - DECK_MARGIN.left, maxX: b.maxX + DECK_MARGIN.right, minZ: b.minZ - DECK_MARGIN.back, maxZ: b.maxZ + DECK_MARGIN.front };
}

/**
 * Quantities measured from the same outline the model is built from.
 *  waterVolume  m³  plan area × (depth − freeboard)
 *  interiorArea m²  floor + walls from floor to coping
 *  copingLm     lm  along the inside edge
 *  deckArea     m²  deck rectangle less the pool and its coping
 */
export function quantities({ shape, length, width, depth }) {
  const pts = outline(shape, length, width);
  const A = area(pts), P = perimeter(pts);
  const waterDepth = Math.max(0, depth - FREEBOARD);
  const r = deckRect(pts);
  const deckArea = (r.maxX - r.minX) * (r.maxZ - r.minZ) - area(offset(pts, COPING_WIDTH));
  return {
    planArea: A,
    perimeter: P,
    waterDepth,
    waterVolume: A * waterDepth,
    interiorArea: A + P * depth,
    copingLm: P,
    deckArea,
    deck: r,
  };
}
