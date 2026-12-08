// assembl lab · Auckland live: where the landmark models stand and how high the Harbour Bridge roadway is.
// No three.js here, so tests and other pages can use it. The models themselves are loaded by landmarks.mjs.
// Placement in the page's world frame (x east, z south, metres from the LINZ box centre; see transit.js toWorld).
export const LANDMARKS = {
  // Axis fitted to the 42 nodes of the OSM motorway ways tagged bridge=yes between St Marys Bay and Northcote Point
  // (ways 77452175, 77452184, 623894433 and 1278461702–1278463579, ODbL). The mapped bridge=yes run is 1,100 m including
  // the abutments; the model is the 1,020 m structure, centred on that run. Model x runs along the bridge.
  bridge: { file: 'auckland-harbour-bridge.glb', name: 'Auckland Harbour Bridge (model, not a photograph)', x: -3662.7, z: -1720.5, rotY: 1.0642, lengthM: 1020, deckM: 43.75, halfWidthM: 17.25 },
  // Centre of the mapped OSM Sky Tower parts (relation 19745928, auckland/3d/skytower-parts.json). 328 m to the mast tip.
  skytower: { file: 'sky-tower.glb', name: 'Sky Tower (model, not a photograph)', x: -2186.3, z: 215.6, rotY: 0, heightM: 328 },
};

// Deck height along the bridge model (metres above the harbour, sampled from the model's roadway every 60 m).
const DECK = [[-510, 15.2], [-480, 15.7], [-420, 19.6], [-360, 24.5], [-300, 28.0], [-240, 33.0], [-180, 37.4], [-120, 40.8], [-60, 43.0], [0, 43.75], [60, 43.0], [120, 40.8], [180, 37.4], [240, 33.0], [300, 28.0], [360, 24.5], [420, 19.6], [480, 15.7], [510, 15.2]];

/** Height of the bridge roadway at world x, z, or null when the point is not on the bridge footprint. */
export function bridgeDeckAt(x, z) {
  const b = LANDMARKS.bridge, ux = Math.cos(b.rotY), uz = -Math.sin(b.rotY);
  const dx = x - b.x, dz = z - b.z, s = dx * ux + dz * uz, t = -dx * uz + dz * ux;
  if (Math.abs(s) > b.lengthM / 2 || Math.abs(t) > b.halfWidthM) return null;
  for (let i = 1; i < DECK.length; i++) if (s <= DECK[i][0]) { const [s0, y0] = DECK[i - 1], [s1, y1] = DECK[i]; return y0 + (y1 - y0) * (s - s0) / (s1 - s0); }
  return DECK.at(-1)[1];
}
