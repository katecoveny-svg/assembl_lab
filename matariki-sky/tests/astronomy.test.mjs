// Deterministic checks of the sky's astronomy. Run: node --test matariki-sky/tests/astronomy.test.mjs
// They use the page's own code path (astro.js + the vendored Astronomy Engine + the page's star catalogue) and
// compare it with (1) the US Naval Observatory's almanac for the same place and moment, (2) an independent
// textbook calculation that shares no code with Astronomy Engine, and (3) facts any almanac gives for Aotearoa.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { horizonBasis, altAz, eqVec } from '../astro.js';
import { galToEq } from '../milkyway.js';

const here = new URL('.', import.meta.url);
const mod = { exports: {} };
new Function('module', 'exports', fs.readFileSync(new URL('../../assets/vendor/astronomy-engine/astronomy.browser.min.js', here), 'utf8'))(mod, mod.exports);
const A = mod.exports;
const D = JSON.parse(fs.readFileSync(new URL('../data/stars.json', here), 'utf8'));
const usno = JSON.parse(fs.readFileSync(new URL('./usno-celnav-2027-06-26T1815Z-auckland.json', here), 'utf8'));
const DEG = Math.PI / 180;
const sky = name => { const i = D.sky.name.findIndex(n => n && n.toLowerCase() === name.toLowerCase()); return i < 0 ? null : eqVec(D.sky.ra[i], D.sky.dec[i]); };
const sep = (a1, z1, a2, z2) => Math.acos(Math.min(1, Math.sin(a1 * DEG) * Math.sin(a2 * DEG) + Math.cos(a1 * DEG) * Math.cos(a2 * DEG) * Math.cos((z1 - z2) * DEG))) / DEG;
const AKL = { lat: -36.85, lon: 174.76 };
const WHEN = new Date('2027-06-26T18:15:00Z');                 // 06:15 NZST on 27 June 2027

test('catalogue stars sit where the USNO almanac puts them (Tāmaki Makaurau, 06:15 NZST, 27 June 2027)', () => {
  const b = horizonBasis(A, WHEN, AKL.lat, AKL.lon);
  const rows = [];
  for (const s of usno.stars) {
    const v = sky(s.name); if (!v) continue;
    const h = altAz(b, v);
    rows.push({ name: s.name, alt: h.alt, az: h.az, dAlt: h.alt - s.hc, dAz: ((h.az - s.zn + 540) % 360) - 180, err: sep(h.alt, h.az, s.hc, s.zn) });
  }
  assert.ok(rows.length >= 20, `matched ${rows.length} almanac stars by name`);
  const worst = rows.reduce((a, r) => (r.err > a.err ? r : a)), mean = rows.reduce((a, r) => a + r.err, 0) / rows.length;
  const ald = rows.find(r => /aldebaran/i.test(r.name));
  console.log(`USNO comparison: ${rows.length} stars, mean error ${(mean * 60).toFixed(2)}′, worst ${(worst.err * 60).toFixed(2)}′ (${worst.name}); Aldebaran (Taumata-kuku) alt ${ald.alt.toFixed(3)}° az ${ald.az.toFixed(3)}°, error ${(ald.err * 60).toFixed(2)}′`);
  // The catalogue positions are J2000 with no proper motion, so fast movers (Rigil Kentaurus, Sirius) carry up to
  // about 1.7′ of real drift by 2027; everything must still be well inside a tenth of a degree.
  assert.ok(worst.err < 0.1, `worst error ${worst.err.toFixed(4)}° (${worst.name})`);
  assert.ok(mean < 0.03, `mean error ${mean.toFixed(4)}°`);
});

test('Matariki: the page agrees with an independent textbook calculation', () => {
  // Alcyone, J2000 (SIMBAD): RA 03h 47m 29.08s, Dec +24° 06′ 18.5″. Independent route: precess to the date
  // (Meeus, Astronomical Algorithms, ch. 21), Greenwich mean sidereal time (ch. 12), then plain spherical trigonometry.
  const ra0 = (3 + 47 / 60 + 29.08 / 3600) * 15, dec0 = 24 + 6 / 60 + 18.5 / 3600;
  const jd = WHEN.getTime() / 86400000 + 2440587.5, T = (jd - 2451545.0) / 36525;
  const zeta = (2306.2181 * T + 0.30188 * T * T + 0.017998 * T ** 3) / 3600 * DEG, z = (2306.2181 * T + 1.09468 * T * T + 0.018203 * T ** 3) / 3600 * DEG, th = (2004.3109 * T - 0.42665 * T * T - 0.041833 * T ** 3) / 3600 * DEG;
  const a0 = ra0 * DEG, d0 = dec0 * DEG;
  const Ap = Math.cos(d0) * Math.sin(a0 + zeta), Bp = Math.cos(th) * Math.cos(d0) * Math.cos(a0 + zeta) - Math.sin(th) * Math.sin(d0), Cp = Math.sin(th) * Math.cos(d0) * Math.cos(a0 + zeta) + Math.cos(th) * Math.sin(d0);
  const ra = Math.atan2(Ap, Bp) + z, dec = Math.asin(Cp);
  const gmst = (280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T) % 360;
  const H = (gmst + AKL.lon) * DEG - ra, phi = AKL.lat * DEG;
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) / DEG;
  const az = (Math.atan2(-Math.sin(H) * Math.cos(dec), Math.sin(dec) * Math.cos(phi) - Math.cos(dec) * Math.sin(phi) * Math.cos(H)) / DEG + 360) % 360;
  const m = D.members.find(x => x.iau === 'Alcyone');
  const h = altAz(horizonBasis(A, WHEN, AKL.lat, AKL.lon), eqVec(m.ra, m.dec));
  const err = sep(h.alt, h.az, alt, az);
  console.log(`Matariki (Alcyone) from the page: alt ${h.alt.toFixed(3)}° az ${h.az.toFixed(3)}°; independent: alt ${alt.toFixed(3)}° az ${az.toFixed(3)}°; difference ${(err * 60).toFixed(2)}′`);
  assert.ok(err < 0.05, `difference ${err.toFixed(4)}°`);
  assert.ok(h.alt > 8 && h.alt < 13 && h.az > 40 && h.az < 60, 'Matariki is low in the north-east before dawn');
});

test('Matariki rises in the east-north-east shortly before dawn in the rising period', () => {
  const obs = new A.Observer(AKL.lat, AKL.lon, 0);
  A.DefineStar(A.Body.Star1, 56.75 / 15, 24.1167, 444);
  const rise = A.SearchRiseSet(A.Body.Star1, obs, +1, A.MakeTime(new Date('2027-06-26T00:00:00Z')), 1.5);
  const dawn = A.SearchAltitude(A.Body.Sun, obs, +1, A.MakeTime(new Date('2027-06-26T12:00:00Z')), 1, -18);
  const riseNZ = new Date(rise.date.getTime() + 12 * 3600e3).toISOString().slice(11, 16), dawnNZ = new Date(dawn.date.getTime() + 12 * 3600e3).toISOString().slice(11, 16);
  // rising azimuth of a star: cos(az) = sin(dec) / cos(lat)
  const az = Math.acos(Math.sin(24.1167 * DEG) / Math.cos(AKL.lat * DEG)) / DEG;
  console.log(`Matariki rises ${riseNZ} NZST towards ${az.toFixed(1)}°; astronomical dawn ${dawnNZ} NZST`);
  assert.ok(riseNZ >= '04:55' && riseNZ <= '05:15', riseNZ);
  assert.ok(az > 58 && az < 62, 'east-north-east');
  assert.ok(rise.date < dawn.date, 'up before the sky begins to lighten');
});

test('The Southern Cross never sets from Tāmaki Makaurau; Matariki does', () => {
  const cross = ['Acrux', 'Gacrux', 'Mimosa', 'Imai'].map(n => [n, sky(n)]);
  for (const [n, v] of cross) assert.ok(v, `${n} is in the catalogue`);
  let low = { alt: 99 }, matLow = 99;
  const mv = eqVec(56.75, 24.1167);
  for (let k = 0; k < 144; k++) {
    const b = horizonBasis(A, new Date(WHEN.getTime() + k * 600e3), AKL.lat, AKL.lon);
    for (const [n, v] of cross) { const h = altAz(b, v); if (h.alt < low.alt) low = { alt: h.alt, n }; }
    matLow = Math.min(matLow, altAz(b, mv).alt);
  }
  console.log(`Southern Cross: lowest any of its four stars gets in a day is ${low.alt.toFixed(2)}° (${low.n}); Matariki goes down to ${matLow.toFixed(1)}°`);
  assert.ok(low.alt > 2, 'circumpolar');
  // textbook lower culmination for Gacrux (dec −57.1°): |lat| + |dec| − 90
  assert.ok(Math.abs(low.alt - (36.85 + 57.11 - 90)) < 0.3);
  assert.ok(matLow < -20, 'Matariki sets');
});

test('the Milky Way band is laid on the true galactic plane', () => {
  // galactic centre (l 0, b 0) is at RA 266.405°, Dec −28.936°; the north galactic pole at RA 192.859°, Dec +27.128°
  const c = galToEq(0, 0), p = galToEq(0, 90);
  const rd = v => [((Math.atan2(v[1], v[0]) / DEG) + 360) % 360, Math.asin(v[2]) / DEG];
  const [cr, cd] = rd(c), [pr, pd] = rd(p);
  assert.ok(Math.abs(cr - 266.405) < 0.01 && Math.abs(cd + 28.936) < 0.01, `centre ${cr}, ${cd}`);
  assert.ok(Math.abs(pr - 192.859) < 0.01 && Math.abs(pd - 27.128) < 0.01, `pole ${pr}, ${pd}`);
});

test('the nine names carry their macrons and map to stars in the catalogue', () => {
  const js = fs.readFileSync(new URL('../sky.js', here), 'utf8');
  for (const [name, iau] of [['Matariki', 'Alcyone'], ['Pōhutukawa', 'Asterope'], ['Tupuānuku', 'Pleione'], ['Tupuārangi', 'Atlas'], ['Waitī', 'Maia'], ['Waitā', 'Taygeta'], ['Waipuna-ā-rangi', 'Electra'], ['Ururangi', 'Merope'], ['Hiwa-i-te-rangi', 'Celaeno']]) {
    assert.ok(js.includes(`{ name: '${name}', iau: '${iau}'`), `${name} → ${iau}`);
    assert.ok(D.members.some(m => m.iau === iau), `${iau} is a cluster member in the data`);
  }
});
