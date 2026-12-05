// The one square of Tāmaki Makaurau the LiDAR landing is baked from: the Waitematā waterfront, the city centre, Auckland Domain
// and Parnell. All public places; no client site or private address is used. NZTM2000 metres (EPSG:2193).
export const AREA = {
  // a square 2 × half + 1 cells on a side, centred on this whole-metre cell
  window: { e: 1758000, n: 5920100, half: 1700 },
  // places the bake asks LINZ about (which survey, which capture dates)
  samples: {
    harbour: { e: 1757600, n: 5921150 },
    city: { e: 1757111, n: 5920485 },
    domain: { e: 1758372, n: 5919218 },
    parnell: { e: 1758687, n: 5919845 },
  },
};
