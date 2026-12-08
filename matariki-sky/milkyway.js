// Te Ikaroa, the Milky Way, as a field of small points. This is a drawn texture, not catalogued stars: the points
// are placed by a simple density model in galactic coordinates (a thin and a thick band about the galactic plane,
// brighter towards the galactic centre in Sagittarius, a central bulge, dark dust lanes along the plane, the
// Coalsack beside the Southern Cross, and the two Magellanic Clouds at their real positions). The model is ours and
// approximate. Output directions are J2000 equatorial unit vectors, to match the star catalogue.

// rotation from galactic to J2000 equatorial (transpose of the standard IAU 1958 / Hipparcos matrix)
const G2E = [
  [-0.0548755604, +0.4941094279, -0.8676661490],
  [-0.8734370902, -0.4448296300, -0.1980763734],
  [-0.4838350155, +0.7469822445, +0.4559837762],
];
const DEG = Math.PI / 180;

function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// small 3D value noise, so clumps join up across the sky with no seam
const P = new Uint8Array(512);
{ const r = mulberry(7); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const lat = (x, y, z) => P[P[P[x & 255] + (y & 255)] + (z & 255)] / 255;
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(lat(xi, yi, zi), lat(xi + 1, yi, zi), u), l(lat(xi, yi + 1, zi), lat(xi + 1, yi + 1, zi), u), v),
    l(l(lat(xi, yi, zi + 1), lat(xi + 1, yi, zi + 1), u), l(lat(xi, yi + 1, zi + 1), lat(xi + 1, yi + 1, zi + 1), u), v), w);
}
const fbm = (x, y, z) => 0.5 * noise3(x, y, z) + 0.28 * noise3(x * 2.1, y * 2.1, z * 2.1) + 0.14 * noise3(x * 4.3, y * 4.3, z * 4.3) + 0.08 * noise3(x * 8.9, y * 8.9, z * 8.9);
const gauss = r => Math.sqrt(-2 * Math.log(1 - r() * 0.999999)) * Math.cos(2 * Math.PI * r());
const wrap = l => ((l + 180) % 360 + 360) % 360 - 180;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** direction (J2000 equatorial unit vector) for galactic longitude and latitude in degrees */
export function galToEq(l, b) {
  const cl = Math.cos(l * DEG), sl = Math.sin(l * DEG), cb = Math.cos(b * DEG), sb = Math.sin(b * DEG);
  const g = [cb * cl, cb * sl, sb];
  return [G2E[0][0] * g[0] + G2E[0][1] * g[1] + G2E[0][2] * g[2], G2E[1][0] * g[0] + G2E[1][1] * g[1] + G2E[1][2] * g[2], G2E[2][0] * g[0] + G2E[2][1] * g[1] + G2E[2][2] * g[2]];
}

/**
 * Fill typed arrays with n points. Runs in slices so the page stays responsive: call next() until it returns true.
 * pos: xyz unit vectors, col: rgb 0..1, aux: [brightness 0..1, seed 0..1] per point.
 */
export function milkyWay(n, seed = 20270627) {
  const r = mulberry(seed);
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), aux = new Float32Array(n * 2);
  let i = 0;
  const nLMC = Math.round(n * 0.014), nSMC = Math.round(n * 0.004), nBulge = Math.round(n * 0.05);
  const nBand = n - nLMC - nSMC - nBulge;
  const put = (l, b, bright, warm) => {
    const e = galToEq(l, b);
    pos[i * 3] = e[0]; pos[i * 3 + 1] = e[1]; pos[i * 3 + 2] = e[2];
    // natural night-sky Milky Way: cool blue-white star clouds, silver-ivory, and warm gold towards the galactic centre
    const k = r(); let R, G, B;
    if (k < 0.24 * (1 - warm * 0.5)) { R = 0.72; G = 0.85; B = 1.0; }
    else if (k < 0.62) { R = 0.94 + 0.06 * warm; G = 0.95 - 0.05 * warm; B = 1.0 - 0.26 * warm; }
    else if (k < 0.88) { R = 0.98; G = 0.89 - 0.06 * warm; B = 0.78 - 0.16 * warm; }
    else { R = 0.86; G = 0.92; B = 1.0; }
    col[i * 3] = R; col[i * 3 + 1] = G; col[i * 3 + 2] = B;
    aux[i * 2] = bright; aux[i * 2 + 1] = r();
    i++;
  };
  // dust: 1 = clear, towards 0 = hidden. A wavering lane along the plane, strongest in the inner galaxy, plus the
  // Great Rift lifting above the plane from Cygnus to Sagittarius and the Coalsack.
  const dust = (l, b) => {
    const wl = wrap(l), e = galToEq(l, b);
    const inner = 0.35 + 0.65 * Math.exp(-((wl / 95) ** 2));
    const wob = (fbm(e[0] * 3.1 + 5, e[1] * 3.1, e[2] * 3.1) - 0.5) * 7;
    let d = Math.exp(-(((b - 0.6 - wob) / (1.6 + 1.2 * inner)) ** 2)) * inner * 0.95;
    if (wl > 5 && wl < 85) d = Math.max(d, 0.8 * Math.exp(-(((b - (1.5 + wl * 0.07) - wob * 0.6) / 2.6) ** 2)) * smooth(5, 25, wl) * (1 - smooth(60, 85, wl)));
    const cs = Math.hypot(wrap(l - 303) * Math.cos(b * DEG), b + 0.6);          // Coalsack, beside the Southern Cross
    d = Math.max(d, 0.92 * Math.exp(-((cs / 2.6) ** 4)));
    const fine = fbm(e[0] * 19, e[1] * 19, e[2] * 19);
    return 1 - Math.min(0.96, d * (0.55 + 0.9 * fine));
  };
  const bandOne = () => {
    for (let tries = 0; tries < 60; tries++) {
      const l = r() * 360, thick = r() < 0.38;
      const b = gauss(r) * (thick ? 13 : 4.6);
      if (Math.abs(b) > 55) continue;
      const wl = wrap(l);
      let w = 0.34 + 0.66 * Math.exp(-((wl / 78) ** 2));                        // brighter towards Sagittarius
      w += 0.22 * Math.exp(-((wrap(l - 287) / 9) ** 2)) * Math.exp(-((b / 3) ** 2));   // Carina
      w += 0.16 * Math.exp(-((wrap(l - 75) / 14) ** 2)) * Math.exp(-((b / 4) ** 2));   // Cygnus
      const e = galToEq(l, b);
      const c = fbm(e[0] * 5.2, e[1] * 5.2, e[2] * 5.2);
      const clump = 0.18 + 0.82 * smooth(0.3, 0.72, c);
      const acc = Math.min(1, w) * clump * dust(l, b) * (thick ? 0.8 : 1);
      if (r() < acc) { put(l, b, 0.35 + 0.65 * Math.min(1, w) * (0.5 + 0.5 * c), Math.exp(-((wl / 60) ** 2)) * 0.8); return; }
    }
    put(r() * 360, gauss(r) * 8, 0.3, 0);
  };
  const bulgeOne = () => {
    for (let tries = 0; tries < 60; tries++) {
      const l = gauss(r) * 15, b = gauss(r) * 8.5;
      if (r() < dust(l, b)) { put(l, b, 0.35 + 0.35 * r(), 1); return; }
    }
    put(gauss(r) * 11, gauss(r) * 6.5, 0.5, 1);
  };
  // Large and Small Magellanic Clouds (galactic l, b of their centres), each a soft blob; the LMC also has its bar
  const cloud = (l0, b0, s, bar) => {
    let dl = gauss(r) * s, db = gauss(r) * s * 0.85;
    if (bar && r() < 0.28) { const t = gauss(r) * s * 0.75; dl = t * 0.9 + gauss(r) * 0.6; db = t * 0.35 + gauss(r) * 0.6; }
    put(l0 + dl / Math.cos(b0 * DEG), b0 + db, 0.3 + 0.4 * r(), 0.15);
  };
  const stages = [[nBand, bandOne], [nBulge, bulgeOne], [nLMC, () => cloud(280.47, -32.89, 3.0, true)], [nSMC, () => cloud(302.8, -44.3, 1.5, false)]];
  let stage = 0, done = 0;
  return {
    pos, col, aux, n,
    get filled() { return i; },
    /** generate for about ms milliseconds; true when complete */
    next(ms = 10) {
      const t0 = performance.now();
      while (stage < stages.length) {
        const [count, fn] = stages[stage];
        while (done < count) { fn(); done++; if ((done & 1023) === 0 && performance.now() - t0 > ms) return false; }
        stage++; done = 0;
      }
      return true;
    },
  };
}
