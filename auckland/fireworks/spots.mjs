// assembl lab · Auckland fireworks: the viewing spots and the sums behind them. Pure functions (no DOM, no three.js) so
// the same code runs in the page, in the no-WebGL fallback and in the Node tests.
//
// World frame (shared with /auckland/live/): x = NZTM easting - 1759296, z = 5920704 - NZTM northing, y = metres above
// NZVD2016. The Sky Tower's position and heights come from auckland/3d/skytower-parts.json (OSM parts, heights unverified).
import { toWorld } from '../live/transit.js';

export const SPEED_OF_SOUND = 343; // m/s in air at about 20 °C
export const EYE_HEIGHT = 1.7;
export const TOWER = { x: -2186.4, z: 215.9, ground: 29.5, top: 328, pod: 190, crown: 232 }; // heights above the tower's own ground

// Real places, WGS84. Names follow the dual names in use by Auckland Council and the Tūpuna Maunga Authority.
export const SPOTS = [
  { id: 'maungawhau', name: 'Maungawhau / Mt Eden', where: 'summit', lat: -36.8780, lon: 174.7640, note: 'The highest natural point on the isthmus. The summit road is closed to cars; it is a walk up.' },
  { id: 'takarunga', name: 'Takarunga / Mt Victoria', where: 'Devonport', lat: -36.8266, lon: 174.7990, note: 'Looks straight back across the Waitematā at the city.' },
  { id: 'takaparawhau', name: 'Takaparawhau / Bastion Point', where: 'Ōrākei', lat: -36.8464, lon: 174.8250, note: 'Open headland above Tāmaki Drive, land of Ngāti Whātua Ōrākei.' },
  { id: 'okahu', name: 'Ōkahu Bay', where: 'Tāmaki Drive', lat: -36.8502, lon: 174.8172, note: 'Beach level, with the harbour between you and the tower.' },
  { id: 'bayswater', name: 'Bayswater', where: 'marina and wharf', lat: -36.8216, lon: 174.7668, note: 'North Shore side, low on the water.' },
  { id: 'te-wero', name: 'Te Wero', where: 'Wynyard Quarter', lat: -36.8413, lon: 174.7607, note: 'By the Wynyard Crossing bridge at the Viaduct.' },
  { id: 'silo-park', name: 'Silo Park', where: 'Wynyard Quarter', lat: -36.8399, lon: 174.7545, note: 'Open ground at the western end of the waterfront.' },
  { id: 'northcote', name: 'Northcote Point', where: 'beside the Harbour Bridge', lat: -36.8292, lon: 174.7472, note: 'The bridge in the foreground, the city behind it.' },
  { id: 'maungauika', name: 'Maungauika / North Head', where: 'Devonport', lat: -36.8277, lon: 174.8120, note: 'Headland at the harbour mouth.' },
  { id: 'queens-wharf', name: 'Queens Wharf', where: 'city waterfront', lat: -36.8400, lon: 174.7683, note: 'The closest of the ten, at the foot of the city.' },
];

const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export const compass = (deg) => COMPASS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
export const compass8 = (deg) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round((((deg % 360) + 360) % 360) / 45) % 8];

// Wind as weather reports give it (the direction it blows FROM, degrees clockwise from north) -> the vector it blows TO in
// the world frame (x east, z south), in m/s.
export function windVector(fromDeg, kmh) {
  const a = (fromDeg + 180) * Math.PI / 180, s = kmh / 3.6;
  return { x: Math.sin(a) * s, z: -Math.cos(a) * s };
}
// 10 m wind -> wind at burst height (about 250 m): the usual power law with an open-water exponent of 0.14.
export const ALOFT = Math.pow(250 / 10, 0.14); // about 1.57

export function placeSpot(s, terrain) {
  const w = toWorld(s.lat, s.lon), ground = terrain.groundAt(w.x, w.z);
  return { ...s, x: w.x, z: w.z, ground, eye: ground + EYE_HEIGHT };
}

// Straight-line distance from the viewer's eyes to a point on the tower `up` metres above its base.
export function distanceTo(spot, up = TOWER.pod) {
  return Math.hypot(spot.x - TOWER.x, spot.z - TOWER.z, spot.eye - (TOWER.ground + up));
}
export const soundDelay = (metres) => metres / SPEED_OF_SOUND;
// bearing from the spot to the tower, degrees clockwise from north
export function bearingToTower(spot) { return (Math.atan2(TOWER.x - spot.x, -(TOWER.z - spot.z)) * 180 / Math.PI + 360) % 360; }

// ---------------------------------------------------------------------------------------------- line of sight
// Is a point `up` metres above the tower's base visible from the spot? The ray is checked against (a) the ground grid,
// (b) every mapped building outline it crosses, at that building's height, and (c) the LINZ LiDAR surface grid where it
// covers the ray (central city). The first 25 m from the viewer and the last 45 m at the tower are skipped: the viewer is
// standing in the open, and the tower must not hide itself. Earth curvature is included (about 5 m at 8 km).
const R_EARTH = 6371000 * 7 / 6; // standard refraction
export function visible(spot, up, terrain) {
  const x0 = spot.x, z0 = spot.z, y0 = spot.eye, x1 = TOWER.x, z1 = TOWER.z, y1 = TOWER.ground + up;
  const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); if (L < 60) return true;
  const drop = (d) => d * d / (2 * R_EARTH);
  const rayY = (t) => y0 + (y1 - y0) * t; // straight ray; curvature is applied to the surface instead
  const tA = 25 / L, tB = 1 - 45 / L;
  for (let d = 25; d < L - 45; d += 6) {
    const t = d / L, x = x0 + dx * t, z = z0 + dz * t;
    let s = terrain.groundAt(x, z); const l = terrain.lidarAt ? terrain.lidarAt(x, z) : null; if (l != null && l > s) s = l;
    if (s - drop(d) > rayY(t)) return false;
  }
  const minX = Math.min(x0, x1), maxX = Math.max(x0, x1), minZ = Math.min(z0, z1), maxZ = Math.max(z0, z1);
  for (const b of terrain.buildings) {
    if (b.maxX < minX || b.minX > maxX || b.maxZ < minZ || b.minZ > maxZ) continue;
    let lo = Infinity, hi = -Infinity; const p = b.pts, n = p.length;
    for (let i = 0; i < n; i++) {
      const a = p[i], c = p[(i + 1) % n], ex = c[0] - a[0], ez = c[1] - a[1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
      const t = ((a[0] - x0) * ez - (a[1] - z0) * ex) / den, u = ((a[0] - x0) * dz - (a[1] - z0) * dx) / den;
      if (u >= 0 && u <= 1 && t >= tA && t <= tB) { if (t < lo) lo = t; if (t > hi) hi = t; }
    }
    if (lo === Infinity) continue;
    const top = b.g + b.h;
    if (top - drop(lo * L) > Math.min(rayY(lo), rayY(hi))) return false;
  }
  return true;
}

// How much of the tower can be seen: the lowest visible height (5 m steps) and whether the burst zone above it is clear.
export function sightline(spot, terrain) {
  let lowest = null;
  for (let h = 0; h <= TOWER.top; h += 4) if (visible(spot, h, terrain)) { lowest = h; break; }
  const bursts = visible(spot, 420, terrain);
  // the part that matters: the fireworks leave the tower between the main pod (about 180 m) and the mast top (328 m)
  const fireLow = 180, shown = lowest == null ? 0 : Math.min(1, (TOWER.top - Math.max(lowest, fireLow)) / (TOWER.top - fireLow));
  return { lowest, towerShown: lowest == null ? 0 : (TOWER.top - lowest) / TOWER.top, fireShown: shown, bursts };
}

// ---------------------------------------------------------------------------------------------- smoke
// A simple plume: each burst leaves a puff that travels with the wind aloft, widens and thins. A puff dims the view when
// it sits across the viewer's line of sight to the tower and not behind it. Used for the forecast in the list AND for the
// haze drawn over the fireworks in 3D, so the two always agree. A rule of thumb, not a dispersion model.
export function puffWeight(age, wind, toViewer /* unit xz from tower to viewer */) {
  if (age < 0) return 0;
  const along = (wind.x * toViewer.x + wind.z * toViewer.z) * age;          // towards the viewer
  const across = Math.abs(wind.x * toViewer.z - wind.z * toViewer.x) * age; // sideways out of the sight line
  const R = 90 + 2.2 * age;                                                // puff radius, metres
  // a puff still sitting on the bursts counts a little (every shell is seen through some of its own smoke); one that
  // has moved a radius towards the viewer counts in full; one that has gone behind the bursts does not count
  const front = Math.min(1, Math.max(0, (along + R * 0.25) / R));
  const side = Math.max(0, 1 - across / (R * 1.6)) * front;
  const speed = Math.hypot(wind.x, wind.z);
  return side * side * Math.exp(-age / (55 / (1 + speed / 6))) * (90 / R);
}
// Steady-state share of the show seen through smoke, 0 (clear) to 1 (smoked out), for bursts arriving about every 1.2 s.
export function smokeIndex(spot, wind10 /* {x,z} m/s at 10 m */) {
  const w = { x: wind10.x * ALOFT, z: wind10.z * ALOFT };
  const ux = spot.x - TOWER.x, uz = spot.z - TOWER.z, L = Math.hypot(ux, uz) || 1, u = { x: ux / L, z: uz / L };
  let depth = 0; for (let age = 0; age < 180; age += 1.2) depth += puffWeight(age, w, u);
  return 1 - Math.exp(-depth * 0.2);
}
export function smokeWord(index) { return index >= 0.55 ? 'smoked out' : index >= 0.3 ? 'some smoke' : 'clear of smoke'; }

// ---------------------------------------------------------------------------------------------- "how good from here"
// Our rule of thumb, 0 to 100: mostly whether you can see where the fireworks leave the tower, then how far away you are
// (best between about 0.8 and 3 km), how clear of smoke, and a little for height. Not a measurement.
export function distanceScore(m) {
  if (m < 250) return 0.35;
  if (m < 800) return 0.35 + 0.65 * (m - 250) / 550;
  if (m <= 3000) return 1;
  return Math.max(0.35, 1 - 0.65 * (m - 3000) / 6000);
}
export function scoreSpot({ distance, eye, sight, smoke }) {
  const view = sight.fireShown * (sight.bursts ? 1 : 0.6);
  const height = Math.min(1, Math.max(0, eye) / 120);
  const raw = view * (0.5 * distanceScore(distance) + 0.35 * (1 - smoke) + 0.15 * height);
  return Math.round(100 * raw);
}

export function assess(spotIn, terrain, wind10) {
  const spot = spotIn.eye == null ? placeSpot(spotIn, terrain) : spotIn;
  const distance = distanceTo(spot), sight = spot.sight || sightline(spot, terrain), smoke = smokeIndex(spot, wind10);
  // share of the sight line that is over water (for the reflections note)
  let wet = 0, n = 0; if (terrain.isLand) for (let t = 0.04; t < 0.96; t += 0.02) { n++; if (!terrain.isLand(spot.x + (TOWER.x - spot.x) * t, spot.z + (TOWER.z - spot.z) * t)) wet++; }
  return { ...spot, sight, distance, delay: soundDelay(distance), bearing: bearingToTower(spot), smoke, smokeWord: smokeWord(smoke), water: n ? wet / n : 0,
    score: scoreSpot({ distance, eye: spot.eye, sight, smoke }) };
}
export const fmtKm = (m) => m < 995 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
export const fmtDelay = (s) => `${s.toFixed(1)} s`;
