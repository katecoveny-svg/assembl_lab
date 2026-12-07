// The observer's horizon, in the same J2000 equatorial frame the star catalogue uses. Shared by the page (sky.js)
// and the deterministic checks (tests/astronomy.test.mjs), so the checks measure the code the page runs.
// A is Astronomy Engine (https://github.com/cosinekitty/astronomy, MIT). Vectors are plain [x, y, z] arrays.
const DEG = Math.PI / 180;

/** unit vector for a J2000 right ascension and declination, in degrees */
export const eqVec = (ra, dec) => [Math.cos(dec * DEG) * Math.cos(ra * DEG), Math.cos(dec * DEG) * Math.sin(ra * DEG), Math.sin(dec * DEG)];

/**
 * The zenith, north and east directions of a place at a moment, as J2000 unit vectors. The rotation is Astronomy
 * Engine's horizontal-to-J2000 matrix, which carries Earth's rotation (sidereal time), precession and nutation.
 */
export function horizonBasis(A, date, lat, lon, height = 0) {
  const t = A.MakeTime(date);
  const obs = new A.Observer(lat, lon, height);
  const R = A.Rotation_HOR_EQJ(t, obs);
  const v = (x, y, z) => { const r = A.RotateVector(R, new A.Vector(x, y, z, t)), L = Math.hypot(r.x, r.y, r.z); return [r.x / L, r.y / L, r.z / L]; };
  const w = v(0, 1, 0);                                        // HOR axes: x north, y west, z up
  return { t, obs, zen: v(0, 0, 1), north: v(1, 0, 0), east: [-w[0], -w[1], -w[2]] };
}

/** altitude and azimuth (degrees; azimuth east of north) of a J2000 direction: geometric, no refraction */
export function altAz(b, v) {
  const L = Math.hypot(v[0], v[1], v[2]) || 1, d = (a) => (a[0] * v[0] + a[1] * v[1] + a[2] * v[2]) / L;
  return { alt: Math.asin(Math.max(-1, Math.min(1, d(b.zen)))) / DEG, az: ((Math.atan2(d(b.east), d(b.north)) / DEG) + 360) % 360 };
}
