// Matariki sky: an assembl lab piece. A stylised sky drawn live from catalogue data. Not a photograph.
// World coordinates are J2000 equatorial (ICRS), in parsecs, with the Sun at the origin: x towards RA 0h,
// z towards the north celestial pole. Star data: /matariki-sky/data/stars.json (cluster from Gaia DR3, the sky to
// magnitude 6.5 from HYG v4.4) and /matariki-sky/data/faint.bin (HYG, magnitude 6.5 to 9). The observer's horizon,
// rise times, twilight, Moon and planets: Astronomy Engine. The Milky Way band (milkyway.js) and the horizon
// (land.js) are drawn, not data. Names of the nine stars and of the other stars in te reo Māori follow the published
// sources listed in SOURCE.md; this file holds no karakia or kōrero beyond those one-line published associations.
import * as THREE from 'three';
import { milkyWay, galToEq } from '/matariki-sky/milkyway.js';
import { buildLand } from '/matariki-sky/land.js';
import { horizonBasis } from '/matariki-sky/astro.js';

const $ = id => document.getElementById(id);
const A = window.Astronomy;
const DEG = Math.PI / 180;
const LY = 3.26156;                       // light-years per parsec
const CLUSTER_RA = 56.75, CLUSTER_DEC = 24.1167;   // centre of M45 (03h 47m, +24° 07′)
const Q = new URLSearchParams(location.search);
const EMBED = Q.get('embed') === 'hero';
const STILL = Q.has('still') ? Math.min(1, Math.max(0, parseFloat(Q.get('still')) || 0)) : null;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const PHONE = Math.min(screen.width, screen.height) < 700 || matchMedia('(pointer: coarse)').matches;
// THE CULTURAL HOLD. Which name belongs to which star is held back until cultural advisers have reviewed it, and
// lifting that hold is Kate's decision. While this is false the cluster is named as a whole, the nine names are shown
// as a list (as Te Papa publishes them) and no name or association is tied to an individual star. Set it to true, or
// open the page with ?matching=1 to preview, to show the star-by-star matching from the published sources.
const SHOW_STAR_MATCHING = false;
const MATCHING = SHOW_STAR_MATCHING || Q.get('matching') === '1';
document.documentElement.classList.add(MATCHING ? 'matching-on' : 'matching-off');
// the nine names as Te Papa Tongarewa lists them (used for the list shown while the hold is on)
const TE_PAPA_NINE = ['Matariki', 'Pōhutukawa', 'Tupuānuku', 'Tupuārangi', 'Waitī', 'Waitā', 'Ururangi', 'Waipunarangi', 'Hiwa-i-te-Rangi'];
const LOW = Q.get('quality') === 'low' || (PHONE && Q.get('quality') !== 'high');

const PLACES = [
  { id: 'akl', short: 'Tāmaki Makaurau', name: 'Tāmaki Makaurau Auckland', lat: -36.8485, lon: 174.7633 },
  { id: 'tga', name: 'Tauranga', lat: -37.6878, lon: 176.1651 },
  { id: 'hlz', short: 'Kirikiriroa', name: 'Kirikiriroa Hamilton', lat: -37.787, lon: 175.2793 },
  { id: 'rot', name: 'Rotorua', lat: -38.1368, lon: 176.2497 },
  { id: 'wlg', short: 'Te Whanganui-a-Tara', name: 'Te Whanganui-a-Tara Wellington', lat: -41.2866, lon: 174.7756 },
  { id: 'chc', short: 'Ōtautahi', name: 'Ōtautahi Christchurch', lat: -43.5321, lon: 172.6362 },
  { id: 'dud', short: 'Ōtepoti', name: 'Ōtepoti Dunedin', lat: -45.8788, lon: 170.5028 },
];

/* ── names (see SOURCE.md) ───────────────────────────────────────────────── */
// The nine stars of Matariki, matched to the catalogued stars of the cluster, with the one-line association for
// each as published by Stardome Observatory & Planetarium on the Science Learning Hub (University of Waikato).
// Spellings vary between iwi and hapū; other iwi hold different kōrero.
const NINE = [
  { name: 'Matariki', iau: 'Alcyone', about: 'Connected to people’s health and wellbeing.' },
  { name: 'Pōhutukawa', iau: 'Asterope', shown: 'Sterope', about: 'Connected to those who have passed on.' },
  { name: 'Tupuānuku', iau: 'Pleione', about: 'Connected to food gathered or harvested from the soil.' },
  { name: 'Tupuārangi', iau: 'Atlas', about: 'Connected to things that grow up in the trees: fruits, berries and birds.' },
  { name: 'Waitī', iau: 'Maia', about: 'Connected to freshwater and the foods that come from it.' },
  { name: 'Waitā', iau: 'Taygeta', about: 'Connected to the ocean and the foods that come from it.' },
  { name: 'Waipuna-ā-rangi', iau: 'Electra', about: 'Connected to rainfall.' },
  { name: 'Ururangi', iau: 'Merope', about: 'Connected to the winds.' },
  { name: 'Hiwa-i-te-rangi', iau: 'Celaeno', about: 'Connected to the attainment of goals.' },
];
// Other stars named in te reo Māori, as given by Te Ara, the Encyclopedia of New Zealand.
const NAV = [
  { name: 'Tautoru', en: 'Orion’s Belt', star: 'Alnilam' },
  { name: 'Puanga', en: 'Rigel', star: 'Rigel' },
  { name: 'Takurua', en: 'Sirius', star: 'Sirius' },
  { name: 'Taumata-kuku', en: 'Aldebaran', star: 'Aldebaran' },
  { name: 'Atutahi', en: 'Canopus', star: 'Canopus' },
  { name: 'Rehua', en: 'Antares', star: 'Antares' },
  { name: 'Whānui', en: 'Vega', star: 'Vega' },
];

/* ── NZ time ─────────────────────────────────────────────────────────────── */
const TZ = 'Pacific/Auckland';
const dtf = new Intl.DateTimeFormat('en-NZ', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const wall = ms => { const p = Object.fromEntries(dtf.formatToParts(new Date(ms)).map(x => [x.type, x.value])); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second); };
const nzToUtc = (y, mo, d, h, mi) => { const g = Date.UTC(y, mo - 1, d, h, mi); let off = wall(g) - g; off = wall(g - off) - (g - off); return g - off; };
const fTime = new Intl.DateTimeFormat('en-NZ', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const fDay = new Intl.DateTimeFormat('en-NZ', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' });
const fDate = new Intl.DateTimeFormat('en-NZ', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' });
const tzName = ms => { const off = (wall(ms) - ms) / 3600000; return off === 13 ? 'NZDT' : off === 12 ? 'NZST' : `UTC+${off}`; };
const hhmm = m => { m = Math.round(m); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const POINTS = ['north', 'north-north-east', 'north-east', 'east-north-east', 'east', 'east-south-east', 'south-east', 'south-south-east', 'south', 'south-south-west', 'south-west', 'west-south-west', 'west', 'west-north-west', 'north-west', 'north-north-west'];
const compass = az => POINTS[Math.round(((az % 360) + 360) % 360 / 22.5) % 16];
const SHORT = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const compassShort = az => SHORT[Math.round(((az % 360) + 360) % 360 / 22.5) % 16];

/* ── star colour (approximate) ───────────────────────────────────────────── */
// B−V to temperature: Ballesteros (2012). Gaia BP−RP to temperature: Mucciarelli & Bellazzini (2020), dwarfs,
// solar metallicity, for 0.35 < BP−RP; bluer stars use Gaia's own temperature when it has one. Colour from
// temperature: a standard blackbody fit, then pushed a little further from white so the colours read on screen.
const bvT = bv => 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));
function bprpT(c, teff) {
  if (c == null) return teff || 6500;
  if (c < 0.35) { if (teff) return teff; const p = [[-0.3, 20000], [-0.1, 13000], [0, 10000], [0.35, 7300]]; for (let i = 1; i < p.length; i++) if (c <= p[i][0]) { const [a, ta] = p[i - 1], [b, tb] = p[i]; return ta + (tb - ta) * (Math.max(c, a) - a) / (b - a); } }
  return 5040 / (0.4929 + 0.5092 * c - 0.0353 * c * c);
}
function tRGB(T) {
  const t = Math.min(40000, Math.max(1500, T)) / 100; let r, g, b;
  if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; }
  else { r = 329.7 * Math.pow(t - 60, -0.1332); g = 288.12 * Math.pow(t - 60, -0.0755); b = 255; }
  const c = [r, g, b].map(v => Math.min(255, Math.max(0, v)) / 255);
  const m = Math.max(...c), mean = (c[0] + c[1] + c[2]) / 3;
  return c.map(v => Math.min(1, Math.max(0.10, (mean + (v - mean) * 1.72) / m)));
}
const eq = (ra, dec, d = 1) => { const a = ra * DEG, b = dec * DEG; return new THREE.Vector3(d * Math.cos(b) * Math.cos(a), d * Math.cos(b) * Math.sin(a), d * Math.sin(b)); };

/* ── state ───────────────────────────────────────────────────────────────── */
const S = {
  mode: 'space',             // 'space' (default 3D close-up) | 'flying' | 'sky'
  place: PLACES.find(p => p.id === Q.get('place')) || PLACES[0],
  date: /^\d{4}-\d\d-\d\d$/.test(Q.get('date') || '') ? Q.get('date') : '2027-06-27',
  minutes: Q.has('time') ? Math.min(1439, Math.max(0, +Q.get('time') || 0)) : 375,
  az: 55, alt: 18, fov: 72,  // sky view
  th: 0.22, ph: 0.06, r: 9.8, // orbit around the cluster (radians, radians, pc)
  depth: false, sel: null, focusIdx: -1,
  auto: true, tourT: 0, blend: null, playing: false,
};
let D = null;          // star data
let stars = [];        // flat list: { kind:'member'|'sky', i, pos, absMag }
let sky = null;        // horizon frame for the chosen place and time
let renderer, scene, camera, needs = true;
const G = {};          // scene objects
const view = $('view');
const C = eq(CLUSTER_RA, CLUSTER_DEC, 136.2);
const U = C.clone().normalize();
const W = U.clone().negate();                                         // from the cluster back towards the Sun
// Orbit frame around the cluster. "Up" is the observer's zenith projected across the line of sight, so the
// cluster stays the way up it looked from Aotearoa; celestial north until a place and time are set.
const E1 = new THREE.Vector3(), E2 = new THREE.Vector3();
function setBasis(hint = new THREE.Vector3(0, 0, 1)) {
  E2.copy(hint).addScaledVector(W, -hint.dot(W)).normalize();
  E1.copy(E2).cross(W).normalize();
}
setBasis();

/* ── horizon frame from Astronomy Engine ─────────────────────────────────── */
function horizonFrame() {
  const [y, mo, d] = S.date.split('-').map(Number);
  const whole = Math.floor(S.minutes);
  const ms = nzToUtc(y, mo, d, Math.floor(whole / 60), whole % 60) + (S.minutes - whole) * 60000;
  const hb = horizonBasis(A, new Date(ms), S.place.lat, S.place.lon), t = hb.t, obs = hb.obs;
  const zen = new THREE.Vector3(...hb.zen), north = new THREE.Vector3(...hb.north), east = new THREE.Vector3(...hb.east);
  const sunEq = A.Equator(A.Body.Sun, t, obs, true, true), sunH = A.Horizon(t, obs, sunEq.ra, sunEq.dec, 'normal');
  const sv = A.GeoVector(A.Body.Sun, t, true);
  return { ms, t, obs, zen, north, east, sunAlt: sunH.altitude, sunDir: new THREE.Vector3(sv.x, sv.y, sv.z).normalize() };
}
const hor2eq = (f, az, alt) => f.north.clone().multiplyScalar(Math.cos(alt * DEG) * Math.cos(az * DEG)).addScaledVector(f.east, Math.cos(alt * DEG) * Math.sin(az * DEG)).addScaledVector(f.zen, Math.sin(alt * DEG));
const eq2hor = (f, v) => { const n = v.clone().normalize(); return { alt: Math.asin(Math.max(-1, Math.min(1, n.dot(f.zen)))) / DEG, az: ((Math.atan2(n.dot(f.east), n.dot(f.north)) / DEG) + 360) % 360 }; };

// rise, dawn and sunrise change only with the date and place, so they are worked out once per choice
let eventsKey = '', events = null;
function matariki(f) {
  A.DefineStar(A.Body.Star1, CLUSTER_RA / 15, CLUSTER_DEC, 136.2 * LY);
  const posAt = t => { const e = A.Equator(A.Body.Star1, t, f.obs, true, true); return A.Horizon(t, f.obs, e.ra, e.dec, 'normal'); };
  const key = S.date + S.place.id;
  if (key !== eventsKey) {
    const [y, mo, d] = S.date.split('-').map(Number);
    const noonBefore = A.MakeTime(new Date(nzToUtc(y, mo, d, 12, 0) - 86400000));
    const midnight = A.MakeTime(new Date(nzToUtc(y, mo, d, 0, 0)));
    const rise = A.SearchRiseSet(A.Body.Star1, f.obs, +1, noonBefore, 1.5);
    const dawn = A.SearchAltitude(A.Body.Sun, f.obs, +1, midnight, 1, -18);
    const sunrise = A.SearchRiseSet(A.Body.Sun, f.obs, +1, midnight, 1);
    events = { rise, riseAz: rise ? posAt(rise).azimuth : null, dawn, sunrise }; eventsKey = key;
  }
  return { now: posAt(f.t), ...events };
}

/* ── controls ────────────────────────────────────────────────────────────── */
function setupMatching() {
  if (MATCHING) {
    const tpl = $('matching-tpl'), held = $('nine-held');
    if (tpl && held) held.replaceWith(tpl.content.cloneNode(true));
    $('bright-title').textContent = 'The nine stars';
  } else {
    $('legend-names').innerHTML = TE_PAPA_NINE.map(n => `<li>${esc(n)}</li>`).join('');
  }
}
function setupControls() {
  setupMatching();
  const sel = $('place');
  for (const p of PLACES) sel.add(new Option(p.name, p.id));
  sel.value = S.place.id; $('date').value = S.date; $('time').value = String(Math.round(S.minutes));
  sel.addEventListener('change', () => { S.place = PLACES.find(p => p.id === sel.value); rebuildLand(); updateSky(true); });
  $('date').addEventListener('change', e => { if (e.target.value) { S.date = e.target.value; updateSky(true); } });
  $('time').addEventListener('input', e => { stopPlay(); S.minutes = +e.target.value; updateSky(false); });
  for (const b of document.querySelectorAll('.quick button')) b.addEventListener('click', () => { S.date = b.dataset.date; $('date').value = S.date; updateSky(true); });
  $('look').addEventListener('click', () => { stopTour(); lookAtMatariki(); view.focus({ preventScroll: true }); });
  $('close-up').addEventListener('click', () => { stopTour(); closeUp(); view.focus({ preventScroll: true }); });
  $('fly').addEventListener('click', () => (S.mode === 'sky' ? flyOut() : flyHome()));
  $('mode-sky').addEventListener('click', () => { if (S.mode === 'space') flyHome(); });
  $('mode-space').addEventListener('click', () => { if (S.mode === 'sky') flyOut(); });
  $('skip').addEventListener('click', () => finishFlight());
  $('depth').addEventListener('change', e => { S.depth = e.target.checked; $('legend').hidden = !S.depth; needs = true; });
  $('side').addEventListener('click', () => orbitTo(70 * DEG, 0));
  $('front').addEventListener('click', () => orbitTo(0, 0));
  $('info-close').addEventListener('click', () => select(null));
  $('play').addEventListener('click', () => (S.playing ? stopPlay() : startPlay()));
  $('tour').addEventListener('click', () => (S.auto ? stopTour() : startTour()));
  $('dock-toggle').addEventListener('click', () => setDock(document.body.classList.contains('dock-closed')));
  const dc = $('dock-close'); if (dc) dc.addEventListener('click', () => setDock(false));
}
function setDock(open) { document.body.classList.toggle('dock-closed', !open); $('dock-toggle').setAttribute('aria-expanded', String(open)); $('dock-toggle').textContent = open ? 'Hide controls' : 'Place, date and time'; }
function startPlay() {
  if (S.mode !== 'sky') return;
  if (S.minutes > 440 || S.minutes < 200) S.minutes = 270;       // start before Matariki rises, run through dawn
  S.playing = true; $('play').setAttribute('aria-pressed', 'true'); $('play').querySelector('span').textContent = 'Pause the morning'; needs = true;
}
function stopPlay() { if (!S.playing) return; S.playing = false; $('play').setAttribute('aria-pressed', 'false'); $('play').querySelector('span').textContent = 'Play the morning'; }
function startTour() { if (reduced()) return; S.auto = true; S.blend = S.mode === 'sky' ? { az: S.az, alt: S.alt, fov: S.fov, t0: performance.now() } : null; tourUi(); }
function stopTour() { if (!S.auto) return; S.auto = false; S.blend = null; tourUi(); }
function tourUi() { const b = $('tour'); b.setAttribute('aria-pressed', String(S.auto)); b.setAttribute('aria-label', S.auto ? 'Pause motion' : 'Play motion'); b.classList.toggle('is-playing', S.auto); document.body.classList.toggle('touring', S.auto); }

let lastReadout = '';
function updateSky(recentre) {
  $('time-out').value = hhmm(S.minutes);
  $('time').setAttribute('aria-valuetext', `${hhmm(S.minutes)} New Zealand time`);
  if (!S.playing || Math.round(S.minutes) % 5 === 0) $('time').value = String(Math.round(S.minutes));
  for (const b of document.querySelectorAll('.quick button')) b.setAttribute('aria-pressed', String(b.dataset.date === S.date));
  if (!A) { $('readout').textContent = 'The astronomy library did not load, so rise times are not available.'; return; }
  sky = horizonFrame();
  const m = matariki(sky);
  const tz = tzName(sky.ms);
  const r = [];
  if (m.rise) {
    const sameMorning = fDay.format(m.rise.date) === fDay.format(sky.ms);
    r.push(`<p>Matariki rises at <span class="num">${fTime.format(m.rise.date)}</span>${sameMorning ? '' : ` (${fDay.format(m.rise.date)})`}, towards the ${compass(m.riseAz)} (<span class="num">${m.riseAz.toFixed(0)}°</span>).</p>`);
  } else r.push('<p>Matariki does not rise on this date from here.</p>');
  if (m.dawn) r.push(`<p>Dawn twilight begins <span class="num">${fTime.format(m.dawn.date)}</span>${m.sunrise ? `, sunrise <span class="num">${fTime.format(m.sunrise.date)}</span>` : ''}.</p>`);
  if (m.rise && m.dawn && m.rise.date < m.dawn.date && m.dawn.date - m.rise.date < 12 * 3600e3)
    r.push(`<p class="small">Dark sky with Matariki up: <span class="num">${fTime.format(m.rise.date)}–${fTime.format(m.dawn.date)}</span>.</p>`);
  const up = m.now.altitude > 0;
  r.push(`<p class="small">At <span class="num">${hhmm(S.minutes)} ${tz}</span> Matariki is ${up ? `<span class="num">${m.now.altitude.toFixed(0)}°</span> above the horizon, towards the ${compass(m.now.azimuth)}` : 'below the horizon'}. Times are ${tz}.</p>`);
  const html = r.join('');
  if (html !== lastReadout) { $('readout').innerHTML = html; lastReadout = html; }
  S.mat = m;
  if (recentre && !S.auto) lookAtMatariki(true);
  if (G.dome) { applySkyUniforms(); placeBodies(); if (recentre || !skyLabels.length) placeSkyLabels(); else moveSkyLabels(); }
  needs = true;
}

function lookAtMatariki(quiet) {
  if (!S.mat) return;
  const p = widePose();
  S.az = p.az; S.alt = p.alt; S.fov = p.fov;
  const n = S.mat.now;
  if (!quiet) announce(n.altitude > 0 ? `Looking at Matariki, ${n.altitude.toFixed(0)} degrees up towards the ${compass(n.azimuth)}.` : `Matariki is below the horizon. Looking towards where it rises, ${compass(S.az)}.`);
  needs = true;
}
function closeUp() {
  if (!S.mat) return;
  if (S.mat.now.altitude < 1) { announce('Matariki is below the horizon at this time. Move the time on to see it rise.'); return; }
  glideTo(closePose(), 2600);
  announce(MATCHING ? 'Moving in on Matariki. The nine stars are named.' : 'Moving in on Matariki. The nine names of its stars are listed; the bright stars carry their catalogue names.');
}
let glide = null;
function glideTo(p, ms) { if (reduced()) { S.az = p.az; S.alt = p.alt; S.fov = p.fov; needs = true; return; } glide = { from: { az: S.az, alt: S.alt, fov: S.fov }, to: p, t0: performance.now(), ms }; }

/* ── camera framing and the self-playing tour ────────────────────────────── */
const portrait = () => view.clientHeight > view.clientWidth * 1.15;
function widePose() {
  // close enough that Matariki reads at once, with the shore and its reflection in the lower third
  const fov = portrait() ? 66 : 50, n = S.mat ? S.mat.now : { altitude: 12, azimuth: 55 };
  const up = n.altitude > -2;
  const az = up ? n.azimuth - (portrait() ? 1 : 9) : (S.mat && S.mat.riseAz != null ? S.mat.riseAz : 58);
  const low = portrait() ? 0.27 : 0.26;
  const alt = up ? Math.max(low * fov, n.altitude + 0.05 * fov) : low * fov;
  return { az, alt, fov };
}
function closePose() {
  const n = S.mat.now;
  return { az: n.azimuth, alt: n.altitude, fov: portrait() ? 7.6 : 3.7 };
}
function orionPose() {
  const i = D ? D.sky.name.indexOf('Alnilam') : -1;
  if (i < 0 || !sky) return widePose();
  const h = eq2hor(sky, stars[D.members.length + i].pos);
  if (h.alt < 2) return widePose();
  return { az: h.az - 2, alt: Math.max(h.alt + 3, 9), fov: portrait() ? 52 : 36 };
}
// Te Ikaroa: the brightest stretch of the band that is up, with a wide field
function bandPose() {
  if (!sky) return widePose();
  let best = null;
  for (let l = 0; l < 360; l += 10) { const e = galToEq(l, 0), h = eq2hor(sky, new THREE.Vector3(e[0], e[1], e[2])); const wl = ((l + 180) % 360) - 180, score = (0.4 + Math.exp(-((wl / 78) ** 2))) * smooth(8, 30, h.alt) * smooth(85, 60, h.alt); if (!best || score > best.score) best = { score, h }; }
  if (!best || best.score < 0.1) return widePose();
  return { az: best.h.az, alt: Math.max(best.h.alt + 4, 24), fov: portrait() ? 88 : 78 };
}
const lerpAz = (a, b, t) => a + ((((b - a) % 360) + 540) % 360 - 180) * t;
function mixPose(a, b, t, zoomT = t) {
  return { az: lerpAz(a.az, b.az, t), alt: a.alt + (b.alt - a.alt) * t, fov: Math.exp(Math.log(a.fov) + (Math.log(b.fov) - Math.log(a.fov)) * zoomT) };
}
// zooming in: aim first, then close the field of view; the reverse on the way out
const zoomIn = (a, b, t) => mixPose(a, b, smooth(0, 0.6, t), ease(t));
const TOUR_S = 96;
function tourPose(t) {
  const wide = widePose(), up = S.mat && S.mat.now.altitude > 3;
  const sway = { az: wide.az + 3.2 * Math.sin(t * Math.PI * 4), alt: wide.alt + 0.9 * Math.sin(t * Math.PI * 6 + 1), fov: wide.fov * (1 - 0.04 * Math.sin(t * Math.PI * 2)) };
  if (!up) return sway;
  const close = closePose(), orion = orionPose();
  const seg = (a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  if (t < 0.12) return sway;
  if (t < 0.36) return zoomIn(sway, close, seg(0.12, 0.36));
  if (t < 0.52) { const k = seg(0.36, 0.52); return { az: close.az + 0.12 * Math.sin(k * 6.283) / Math.max(0.2, Math.cos(close.alt * DEG)), alt: close.alt + 0.08 * Math.sin(k * 6.283 * 1.5), fov: close.fov * (1 - 0.1 * Math.sin(k * Math.PI)) }; }
  if (t < 0.68) return zoomIn(sway, close, 1 - seg(0.52, 0.68));
  if (t < 0.75) return mixPose(sway, orion, ease(seg(0.68, 0.75)));
  if (t < 0.80) return orion;
  const band = bandPose();
  if (t < 0.88) return mixPose(orion, band, ease(seg(0.80, 0.88)));
  if (t < 0.93) return band;
  return mixPose(band, sway, ease(seg(0.93, 1)));
}
// embed scroll: 0 the wide sky, 1 in among the nine stars
function scrollPose(t) { const w = widePose(); return S.mat && S.mat.now.altitude > 3 ? zoomIn(w, closePose(), t) : w; }
// embed scroll with &path=fly (the assembl homepage): the same move in (t 0 to 0.5), then out along the line of sight
// to the cluster as the ground and sky fade (the Cluster in 3D flight, t 0.5 to 0.72), then a slow turn to show its
// depth (t 0.72 to 1). Every pose is a function of t alone, so scrolling back runs it in reverse.
const FLY = EMBED && Q.get('path') === 'fly', FLY_IN = 0.5, FLY_OUT = 0.72, FLY_TURN = 56 * DEG;
function embedMode(m) { if (S.mode !== m) { S.mode = m; document.body.dataset.mode = m; } }
function flyEmbed(t) {
  if (!sky || !S.mat || S.mat.now.altitude <= 3 || t <= FLY_IN) {
    embedMode('sky'); if (S.fade !== 1) setTransit(1, 7.2);
    const p = scrollPose(Math.min(1, t / FLY_IN)); S.az = (p.az + 360) % 360; S.alt = p.alt; S.fov = p.fov;
    return;
  }
  if (t < FLY_OUT) {
    embedMode('flying');
    const k = (t - FLY_IN) / (FLY_OUT - FLY_IN), c = closePose();
    const from = { target: hor2eq(sky, c.az, c.alt), up: sky.zen.clone(), fov: c.fov }, end = orbitPose(0, 0.08, nearR());
    const ta = smooth(0, 0.22, k), tb = ease(Math.min(1, Math.max(0, (k - 0.22) / 0.78)));
    // the distance to the cluster shrinks evenly in proportion (136 pc to 8.6 pc), so the stars brighten steadily as you
    // scroll rather than all at once on arrival. And a dolly zoom: the field opens as the camera travels, so the cluster
    // holds its size on screen from the close-up in the sky to the close-up in 3D while its depth opens up.
    const Cd = C.length(), D0 = end.pos.length(), rr = Cd * Math.pow((Cd - D0) / Cd, tb), dist = Cd - rr;
    const half = x => Math.tan(x * DEG / 2), K = half(from.fov) * Cd * (1 - tb) + half(end.fov) * (Cd - D0) * tb;
    const fov = 2 * Math.atan(K / Math.max(1e-3, rr)) / DEG;
    applyPose({ pos: U.clone().multiplyScalar(dist), target: tb > 0 ? C.clone() : from.target.clone().lerp(U, ta).normalize(),
      up: from.up.clone().lerp(end.up, smooth(0.22, 0.6, k)).normalize(), fov });
    // and the star limit carries on from the zoomed-in sky's, so the faint stars do not drop out as the flight starts
    const L0 = (S.skyLimit ?? 7.2) + 4.2 * Math.log10(Math.max(1, (portrait() ? 84 : 72) / c.fov));
    setTransit(1 - smooth(0.02, 0.4, k), L0 + (11.2 - L0) * tb);
    return;
  }
  embedMode('space'); if (S.fade !== 0) setTransit(0, 11.2);
  S.th = FLY_TURN * ease((t - FLY_OUT) / (1 - FLY_OUT)); S.ph = 0.08; S.r = nearR();
}

/* ── shaders ─────────────────────────────────────────────────────────────── */
const SU = {       // uniforms shared by every sky layer
  uTime: { value: 0 }, uAsm: { value: 1 }, uMirror: { value: 0 }, uZenith: { value: new THREE.Vector3(0, 0, 1) },
  uSky: { value: 1 }, uLimit: { value: 6.5 }, uPx: { value: 1 }, uTwinkle: { value: 1 }, uGain: { value: 1 },
};
const PLACE = `
uniform float uTime, uAsm, uMirror, uSky, uLimit, uPx, uTwinkle, uGain; uniform vec3 uZenith;
vec3 hash3(float n) { return fract(sin(vec3(n, n + 17.13, n + 41.7)) * 43758.5453) * 2.0 - 1.0; }
// the assembling intro: each point starts scattered and gathers to its true place, a little after its neighbours
float gather(float seed) { float e = clamp(uAsm * 1.7 - seed * 0.7, 0.0, 1.0); return e * e * (3.0 - 2.0 * e); }
vec3 place(vec3 p, float seed) {
  float e = gather(seed);
  if (e < 0.999) { float L = length(p); vec3 r = normalize(p / L + hash3(seed * 91.7 + 3.0) * 1.35 * (1.0 - e)); p = r * L; }
  if (uMirror > 0.5) p -= 2.0 * dot(p, uZenith) * uZenith;
  return p;
}
float airmassOf(vec3 dir, out float s) {
  s = dot(dir, uZenith);
  float altD = degrees(asin(clamp(s, -1.0, 1.0)));
  return min(1.0 / (max(s, 0.0) + 0.50572 * pow(max(altD, 0.0) + 6.07995, -1.6364)), 38.0);
}`;
// Stars are drawn as crisp points: a tight core whose width and brightness follow the flux (10^(0.4 × magnitudes
// above the current limit), a faint narrow skirt on the bright ones, and thin four-way diffraction glints only on the
// handful brighter than uSpikeRel. No wide glow, no bloom: the sky stays sharp at any zoom.
const starVS = `
attribute float absMag; attribute vec3 color; attribute float depthT; attribute float seed;
uniform float uDepth, uSpikeRel, uSizeK;
varying vec3 vColor; varying float vAlpha, vSig, vSpike, vSpikeL, vR, vSkirt;
${PLACE}
void main() {
  vec3 p = place(position, seed);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float d = max(length(mv.xyz), 0.02);
  float m = absMag + 5.0 * log(d / 10.0) / log(10.0);
  float s; float am = airmassOf(normalize(position - cameraPosition), s);
  float x = clamp((am - 1.0) / 9.0, 0.0, 1.0) * uSky;
  m += uSky * 0.20 * (am - 1.0);                                  // atmospheric extinction near the horizon
  float isBg = step(depthT, -1.5);
  if (isBg > 0.5) m += 4.6 * (1.0 - uSky);                        // out in space the cluster leads; the background stays fine
  // out in space the cluster's range of brightness is compressed so the faint members still read beside Alcyone
  float rel = (uLimit - m) * mix(mix(0.68, 1.0, isBg), 1.0, uSky);
  float e = gather(seed);
  // scintillation: stronger and faster low in the sky, where the light crosses more air
  float amp = uSky * uTwinkle * (0.06 + 0.50 * x);
  float tw = 1.0 + amp * (sin(uTime * (4.0 + seed * 6.0) + seed * 40.0) * 0.6 + sin(uTime * (9.7 + seed * 5.0) + seed * 91.0) * 0.4);
  float flux = 0.14 * exp(0.921 * rel) * tw;                      // 1.0 about 2.1 magnitudes above the limit
  float peak = min(pow(flux, 0.6), 1.0);
  vAlpha = peak * mix(0.55, 1.0, e) * uGain;
  if (depthT < -2.5) vAlpha *= uSky;                              // planets belong to the sky from here only
  float sat = log2(max(flux, 1.0));
  float sigCap = mix(mix(3.0, 1.25, isBg * (1.0 - uSky)), 2.6, uSky);
  vSig = min(0.62 + 0.34 * sat, sigCap) * uSizeK * uPx;           // core width in device pixels
  vSkirt = smoothstep(4.0, 80.0, flux) * 0.07 * (1.0 - 0.8 * isBg * (1.0 - uSky));
  float planet = step(depthT, -2.5);
  vSpike = smoothstep(uSpikeRel - 0.4, uSpikeRel + 1.6, rel) * (1.0 - planet) * (1.0 - isBg * (1.0 - uSky));
  vSpikeL = (12.0 + 12.0 * clamp(rel - uSpikeRel, 0.0, 2.5)) * uSizeK * uPx;
  vR = max(vSig * 4.2 + 1.5, vSpike > 0.0 ? vSpikeL : 0.0);
  gl_PointSize = flux < 0.025 ? 0.0 : 2.0 * vR;
  vec3 c = color;
  c *= vec3(1.0, 1.0 - 0.10 * x * x, 1.0 - 0.26 * x * x);         // reddening near the horizon
  c += amp * 0.30 * vec3(sin(uTime * 7.0 + seed * 30.0), 0.0, -sin(uTime * 7.0 + seed * 30.0));
  vec3 depthC = mix(vec3(0.64, 0.82, 1.0), vec3(0.95, 0.58, 0.38), depthT);
  if (depthT >= 0.0) c = mix(c, depthC, uDepth);
  else if (depthT > -1.5) c = mix(c, vec3(0.65), uDepth);
  else c *= 1.0 - 0.72 * uDepth;                                  // background steps back
  vColor = c;
  gl_Position = projectionMatrix * mv;
}`;
const starFS = `
varying vec3 vColor; varying float vAlpha, vSig, vSpike, vSpikeL, vR, vSkirt;
uniform float uPx;
void main() {
  vec2 q = (gl_PointCoord * 2.0 - 1.0) * vR;                      // offset from the star in device pixels
  float px = length(q);
  if (px > vR) discard;
  float u = px / vSig;
  float core = exp(-0.5 * pow(u, 2.4));                           // a gaussian with a crisper shoulder: sharp, not soft
  float skirt = vSkirt * exp(-px / (vSig * 1.6));
  float glint = 0.0;
  if (vSpike > 0.0) {
    vec2 a = abs(q);
    float wd = 0.30 * uPx * uPx;                                  // about a pixel wide on any screen
    float lx = exp(-a.y * a.y / wd) * pow(max(0.0, 1.0 - a.x / vSpikeL), 1.6);
    float ly = exp(-a.x * a.x / wd) * pow(max(0.0, 1.0 - a.y / vSpikeL), 1.6);
    glint = vSpike * 1.25 * (lx + ly) * smoothstep(vSig * 0.6, vSig * 1.4, px);
  }
  float i = (core + skirt + glint) * vAlpha * (1.0 - smoothstep(vR - 1.5, vR, px));
  // the hot centre of a saturated star goes towards white; its colour stays in the edge
  vec3 c = mix(vColor, vec3(1.0), clamp(core * vAlpha * 0.55, 0.0, 0.6));
  gl_FragColor = vec4(c * i, 1.0);
}`;
const mwVS = `
attribute vec3 color; attribute vec2 aux;
uniform float uMwAlpha, uFovK;
varying vec3 vColor; varying float vAlpha;
${PLACE}
void main() {
  vec3 p = place(position, aux.y);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float s; float am = airmassOf(normalize(position - cameraPosition), s);
  float e = gather(aux.y);
  float wash = clamp((uLimit - 2.4) / 3.2, 0.0, 1.0);             // keep Te Ikaroa luminous through pre-dawn
  float ext = mix(1.0, exp(-0.14 * (am - 1.0)), uSky);
  float spaceDim = mix(0.24, 1.0, uSky);                          // bright in wide Aotearoa sky, quiet deep backdrop in 3D cluster view
  // one point in eight is a wide, very soft one: together they make the glow the fine grain sits in
  float big = step(fract(aux.y * 91.3), 0.125);
  vAlpha = uMwAlpha * spaceDim * (0.38 + 0.62 * aux.x) * wash * ext * mix(0.5, 1.0, e) * uGain * mix(1.0, 0.20, big);
  // the warm inner galaxy is where points pile deepest: hold it under white
  vAlpha *= mix(0.40, 1.0, smoothstep(0.66, 0.9, color.b));
  vColor = color;
  // the wide soft points that used to make the glow are dropped: the baked glow map (mwGlowFS) carries it, crisply
  gl_PointSize = big > 0.5 ? 0.0 : (1.2 + 1.5 * aux.x + 0.8 * fract(aux.y * 37.0)) * uPx * uFovK * mix(1.5, 1.0, e);
  gl_Position = projectionMatrix * mv;
}`;
const mwFS = `
varying vec3 vColor; varying float vAlpha;
void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r2 = dot(p, p); if (r2 > 1.0) discard; float a = exp(-r2 * 2.4) * vAlpha; gl_FragColor = vec4(vColor * a, 1.0); }`;
const domeVS = `varying vec3 vDir; uniform float uMirror; uniform vec3 uZenith;
void main(){ vDir = position; if (uMirror > 0.5) vDir -= 2.0 * dot(vDir, uZenith) * uZenith; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
// Continuous ground-relative texture, reused by the range, sky and mirrored sky.
const coastNoise = `
float coastHash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x+q.y)*q.z);
}
float coast(vec2 p) {
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(coastHash(i),coastHash(i+vec2(1,0)),f.x),
    mix(coastHash(i+vec2(0,1)),coastHash(i+1.),f.x),f.y);
}`;
const domeFS = `
${coastNoise}
uniform vec3 uEast, uNorth;
varying vec3 vDir; uniform vec3 uZenith, uSun; uniform float uTw, uDay, uFade;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec3 d = normalize(vDir); float h = dot(d, uZenith), hp = max(h, 0.0);
  float low = 1.0 - smoothstep(0.0, 0.62, hp);
  // night: deep blue-black overhead, cool navy-slate near the horizon
  vec3 c = mix(vec3(0.012, 0.022, 0.054), vec3(0.042, 0.082, 0.150), pow(low, 2.0));
  c += vec3(0.030, 0.068, 0.112) * exp(-hp * 14.0);              // a faint airglow along the horizon, so the land reads
  // Scattering bands brighten towards the calculated Sun.
  vec3 sunH = normalize(uSun - uZenith * dot(uSun, uZenith)), dH = normalize(d - uZenith * h);
  float toward = clamp(dot(dH, sunH) * 0.5 + 0.5, 0., 1.);
  float tw = pow(uTw, 0.72);
  float skyBlue = exp(-hp * mix(3.4, 1.6, uTw));
  float rose = pow(toward, 2.8) * exp(-hp * mix(8.5, 4.8, uTw));
  float amberCore = pow(toward, 12.) * exp(-hp * mix(23., 9., uTw));
  c += vec3(.11, .21, .36) * skyBlue * tw;
  c += vec3(.36,.19,.14) * rose * tw;
  c += vec3(.62,.32,.075) * amberCore * tw;
  c += vec3(.09,.023,.034) * exp(-abs(hp-.10)*18.) * tw * (1.-toward);
  // day
  vec3 day = mix(vec3(0.68, 0.80, 0.88), vec3(0.26, 0.48, 0.74), smoothstep(0.0, 0.8, hp));
  day = mix(day, vec3(1.0, 0.88, 0.68), pow(toward, 5.0) * exp(-hp * 5.0) * 0.8);
  c = mix(c, day, uDay);
  // Illustrated high, wind-sheared haze. Fixed to the landscape so that it
  // stays still during a pan and meets its own reflection at the horizon.
  vec2 q = vec2(dot(d,uEast), dot(d,uNorth)) / (.095 + hp);
  q = mat2(1.6,-.28,.28,.68)*q;
  float curl = coast(q*.75);
  float veil = coast(q + curl*1.8)*.6 + coast(2.15*q + curl)*.28 + coast(4.3*q)*.12;
  float depth = smoothstep(.43,.78,veil)*exp(-hp*3.)*smoothstep(.0,.032,hp);
  c += depth * mix(vec3(.004,.008,.016),vec3(.158,.102,.078)*toward + .044,tw);
  c -= vec3(.095,.066,.035)*tw*exp(-hp*36.);
  c = min(c,.88) + .12*(1.-exp(-max(c-.88,0.)/.12));
  c += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(c, uFade);
}`;
const waterFS = `
varying vec3 vDir; uniform vec3 uZenith, uEast, uNorth, uSun; uniform sampler2D uRefl; uniform vec2 uRes; uniform float uFade, uDay, uTime, uTw;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec3 d = normalize(vDir); float h = dot(d, uZenith); if (h > 0.0) discard;
  float depth = -h;
  vec2 uv = gl_FragCoord.xy / uRes;
  // the point on the water this pixel looks at (eye one unit above the surface), for ripples that sit on the water
  vec2 P = vec2(dot(d, uEast), dot(d, uNorth)) / max(depth, 0.012);
  float t = uTime;
  vec2 g = vec2(0.8, 0.6) * cos(dot(P, vec2(0.8, 0.6)) * 0.55 + t * 0.5)
         + vec2(-0.5, 0.86) * cos(dot(P, vec2(-0.5, 0.86)) * 1.7 + t * 0.8) * 0.6
         + vec2(0.2, -0.98) * cos(dot(P, vec2(0.2, -0.98)) * 4.3 - t * 1.2) * 0.35;
  float footprint = length(fwidth(P));
  vec2 chop = P*vec2(3.2,8.4) + vec2(.18,-.65)*t;
  float ripple = noise(chop+noise(P*2.+t*.09)*2.)-.5;
  float resolved = 1.-smoothstep(.03,.22,footprint);
  g *= 1.-smoothstep(.25,1.8,footprint);
  g += (vec2(noise(P * 2.2 + t * 0.25), noise(P * 2.2 + 9.1 - t * 0.2)) - 0.5) * 1.7*(1.-smoothstep(.12,.6,footprint));
  g += vec2(.36,1.62)*ripple*resolved;
  float calm = smoothstep(0.0, 0.10, depth);                       // far water lies flat to the eye
  vec2 off = vec2(g.x * 0.0016, g.y * 0.0050) * (0.2 + 0.8 * calm) * (1.0 - 0.5 * smoothstep(0.15, 0.5, depth));
  float sm = 0.0025 + 0.012 * depth;
  vec3 r = texture2D(uRefl, uv + off).rgb * 0.46
         + texture2D(uRefl, uv + off + vec2(0.0, sm)).rgb * 0.22
         + texture2D(uRefl, uv + off - vec2(0.0, sm)).rgb * 0.22
         + texture2D(uRefl, uv + off * 1.6 + vec2(0.0, sm * 2.0)).rgb * 0.10;
  vec3 normalW = normalize(uZenith - (uEast*g.x + uNorth*g.y)*.018);
  float F = .24 + .67*pow(1.-clamp(dot(-d,normalW),0.,1.),4.);
  vec3 deep = mix(vec3(0.014, 0.032, 0.060), vec3(0.006, 0.014, 0.028), smoothstep(0.0, 0.35, depth));
  vec3 c = r * F + deep * (1.0 + 3.2 * uDay + 1.2 * uTw);
  float s = clamp(dot(reflect(d, normalW),uSun),0.,1.);
  float highlight = .12*pow(s,180.) + .64*pow(s,1700.);
  c += vec3(1.,.78,.53)*highlight*smoothstep(-.034,.034,dot(uSun,uZenith));
  c += mix(vec3(0.030, 0.070, 0.095), vec3(0.16, 0.12, 0.07), uTw) * exp(-depth * 120.0) * (0.45 + uTw);
  gl_FragColor = vec4(c, uFade);
}`;
const landVS = `uniform float uFlip; varying vec3 vLocal;
void main(){ vec3 p = position; vLocal = position; p.z *= uFlip; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`;
// Pale mist gathers in folds of the ranges. Sample before the mirror transform.
const landFS = `uniform vec3 uColor, uHazeC; uniform float uFade, uHaze; varying vec3 vLocal;
${coastNoise}
void main(){
  float z = max(vLocal.z, 0.);
  vec2 p = normalize(vLocal.xy)*42.;
  float fold = coast(p + z*18.)*.64 + coast(p*3.2 - z*47.)*.36;
  float brush = coast(p*6.5+z*320.);
  float k = uHaze * exp(-z / (.008+.009*fold));
  vec3 pigment = uColor * (.75 + .42*fold + .12*brush);
  gl_FragColor = vec4(mix(pigment, uHazeC, k), uFade);
}`;
// the blue reflection nebulosity around the bright stars of the cluster: soft wisps, drawn, not measured
const nebVS = `
attribute vec3 center; attribute vec2 corner; attribute vec3 info;   // info: radius (pc), seed, strength
uniform float uAspect;
varying vec2 vP; varying vec2 vInfo;
void main(){
  vec4 mv = viewMatrix * vec4(center, 1.0);
  mv.xy += corner * info.x;
  vP = corner; vInfo = info.yz;
  gl_Position = projectionMatrix * mv;
}`;
const nebFS = `
varying vec2 vP; varying vec2 vInfo; uniform float uNeb;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return 0.5 * noise(p) + 0.25 * noise(p * 2.03) + 0.125 * noise(p * 4.1) + 0.0625 * noise(p * 8.3); }
void main(){
  float r = length(vP); if (r > 1.0) discard;
  float a = vInfo.x * 6.283;
  vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * vP;
  // streaks: noise stretched along one direction, warped a little
  vec2 wq = q + 0.22 * vec2(fbm(q * 2.4 + 4.0), fbm(q * 2.4 + 11.0));
  float w = fbm(wq * vec2(2.2, 11.0) + vInfo.x * 31.0);
  float w2 = fbm(wq * vec2(5.0, 23.0) + vInfo.x * 57.0);
  float fall = pow(1.0 - r, 2.5);
  float v = fall * (0.18 + 0.56 * smoothstep(0.28, 0.82, w) + 0.30 * smoothstep(0.36, 0.82, w2)) * vInfo.y * uNeb * 0.46;
  gl_FragColor = vec4(vec3(0.26, 0.56, 1.0) * v + vec3(0.54, 0.82, 1.0) * v * v * 0.5, 1.0);
}`;
const moonVS = `
uniform float uSize; ${PLACE}
void main(){ vec3 p = place(position, 0.3); gl_PointSize = uSize; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const moonFS = `
uniform vec3 uL; uniform float uVis;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec2 p = (gl_PointCoord * 2.0 - 1.0) * 3.0; p.y = -p.y;        // the disc fills the middle third; the rest is glow
  float r2 = dot(p, p), r = sqrt(r2);
  float glow = 0.16 * exp(-max(r - 1.0, 0.0) * 2.4) * (1.-smoothstep(1.2, 3., r));
  vec3 c = vec3(1.0, 0.95, 0.90) * glow;
  if (r < 1.0) {
    vec3 n = vec3(p, sqrt(1.0 - r2));
    // Soften the terminator under raking light. Surface mottling is illustrative.
    float incidence=dot(n,normalize(uL));
    float lit=smoothstep(-.048,.082,incidence);
    float albedo=.84+.21*noise(p*2.6+3.)-.13*noise(p*6.)+.036*noise(p*19.);
    float phaseLight=.52+.48*sqrt(clamp(incidence,0.,1.));
    vec3 moon=mix(vec3(.041,.046,.062),vec3(.99,.969,.921)*albedo*phaseLight,lit);
    c=mix(moon,c,smoothstep(.94,1.,r));
  }
  gl_FragColor = vec4(c * uVis, 1.0);
}`;

/* ── Te Ikaroa as light: the diffuse glow and dust lanes ─────────────────────── */
// The same density model as milkyway.js (its bands, clumps, dust lanes, the Great Rift, the Coalsack and the two
// Magellanic Clouds), evaluated per texel on the GPU once at load into a galactic-coordinate map. The glow and the
// grain of points then share one set of dust lanes. Drawn, not measured, like the points.
// The value-noise permutation table, rebuilt exactly as milkyway.js builds it (mulberry32, seed 7).
function mwPerm() {
  let a = 7 >>> 0; const r = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  const P = new Uint8Array(512); for (let i = 0; i < 512; i++) P[i] = p[i & 255]; return P;
}
const G2E_GLSL = 'mat3(vec3(-0.0548755604, -0.8734370902, -0.4838350155), vec3(0.4941094279, -0.4448296300, 0.7469822445), vec3(-0.8676661490, -0.1980763734, 0.4559837762))';
const MW_B = 48.0;     // the map covers galactic latitude -48° to +48°
const mwBakeVS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const mwBakeFS = `
precision highp float; precision highp int;
uniform sampler2D uP; varying vec2 vUv;
const mat3 G2E = ${G2E_GLSL};
float lat(int x, int y, int z) {
  int a = int(texelFetch(uP, ivec2(x & 255, 0), 0).r * 255.0 + 0.5);
  int b = int(texelFetch(uP, ivec2(a + (y & 255), 0), 0).r * 255.0 + 0.5);
  return texelFetch(uP, ivec2(b + (z & 255), 0), 0).r;
}
float noise3(vec3 p) {
  vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); ivec3 k = ivec3(i);
  return mix(mix(mix(lat(k.x, k.y, k.z), lat(k.x + 1, k.y, k.z), f.x), mix(lat(k.x, k.y + 1, k.z), lat(k.x + 1, k.y + 1, k.z), f.x), f.y),
             mix(mix(lat(k.x, k.y, k.z + 1), lat(k.x + 1, k.y, k.z + 1), f.x), mix(lat(k.x, k.y + 1, k.z + 1), lat(k.x + 1, k.y + 1, k.z + 1), f.x), f.y), f.z);
}
float fbm(vec3 p) { return 0.5 * noise3(p) + 0.28 * noise3(p * 2.1) + 0.14 * noise3(p * 4.3) + 0.08 * noise3(p * 8.9); }
float wrapD(float l) { return mod(l + 180.0, 360.0) - 180.0; }
vec3 g2e(float l, float b) { float L = radians(l), B = radians(b); return G2E * vec3(cos(B) * cos(L), cos(B) * sin(L), sin(B)); }
float dust(float l, float b, vec3 e) {
  float wl = wrapD(l), inner = 0.35 + 0.65 * exp(-pow(wl / 95.0, 2.0));
  float wob = (fbm(vec3(e.x * 3.1 + 5.0, e.y * 3.1, e.z * 3.1)) - 0.5) * 7.0;
  float d = exp(-pow((b - 0.6 - wob) / (1.6 + 1.2 * inner), 2.0)) * inner * 0.95;
  if (wl > 5.0 && wl < 85.0) d = max(d, 0.8 * exp(-pow((b - (1.5 + wl * 0.07) - wob * 0.6) / 2.6, 2.0)) * smoothstep(5.0, 25.0, wl) * (1.0 - smoothstep(60.0, 85.0, wl)));
  float cs = length(vec2(wrapD(l - 303.0) * cos(radians(b)), b + 0.6));
  d = max(d, 0.92 * exp(-pow(cs / 2.6, 4.0)));
  return 1.0 - min(0.96, d * (0.55 + 0.9 * fbm(e * 19.0)));
}
float blob(float l, float b, float l0, float b0, float s) { float dl = wrapD(l - l0) * cos(radians(b0)); return exp(-0.5 * (dl * dl + (b - b0) * (b - b0)) / (s * s)); }
void main() {
  float l = vUv.x * 360.0 - 180.0, b = (vUv.y * 2.0 - 1.0) * ${MW_B.toFixed(1)};
  vec3 e = g2e(l, b);
  float wl = l;
  float w = 0.34 + 0.66 * exp(-pow(wl / 78.0, 2.0)) + 0.22 * exp(-pow(wrapD(l - 287.0) / 9.0, 2.0)) * exp(-pow(b / 3.0, 2.0)) + 0.16 * exp(-pow(wrapD(l - 75.0) / 14.0, 2.0)) * exp(-pow(b / 4.0, 2.0));
  float c = fbm(e * 5.2);
  float clump = 0.18 + 0.82 * smoothstep(0.3, 0.72, c);
  float thin = exp(-0.5 * pow(b / 4.6, 2.0)), thick = exp(-0.5 * pow(b / 13.0, 2.0));
  float D = dust(l, b, e);
  float band = (0.62 * thin + 0.30 * thick) * min(1.0, w) * clump * (0.5 + 0.5 * c) * D;
  float bulge = 0.55 * exp(-0.5 * (pow(wl / 15.0, 2.0) + pow(b / 8.5, 2.0))) * D;
  float mc = 0.30 * blob(l, b, 280.47, -32.89, 3.0) + 0.14 * blob(l, b, 302.8, -44.3, 1.5);
  float v = band + bulge + mc;
  float warm = clamp(exp(-pow(wl / 60.0, 2.0)) * 0.8 + bulge, 0.0, 1.0);
  gl_FragColor = vec4(sqrt(clamp(v, 0.0, 1.0)), warm, 0.0, 1.0);
}`;
// the glow on the sky: looked up by direction from the baked map
const mwGlowVS = `varying vec3 vDir; uniform float uMirror; uniform vec3 uZenith;
void main(){ vDir = position; if (uMirror > 0.5) vDir -= 2.0 * dot(vDir, uZenith) * uZenith; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`;
const mwGlowFS = `
varying vec3 vDir; uniform sampler2D uMap; uniform vec3 uZenith; uniform float uGlow, uSky, uLimit, uGain;
const mat3 G2E = ${G2E_GLSL};
void main(){
  vec3 d = normalize(vDir);
  vec3 g = transpose(G2E) * d;
  float b = degrees(asin(clamp(g.z, -1.0, 1.0)));
  if (abs(b) > ${MW_B.toFixed(1)}) discard;
  vec2 uv = vec2(atan(g.y, g.x) / 6.2831853 + 0.5, (b / ${MW_B.toFixed(1)}) * 0.5 + 0.5);
  vec2 dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x + 0.5); dy.x -= floor(dy.x + 0.5);   // no seam where longitude wraps
  vec4 t = textureGrad(uMap, uv, dx, dy);
  float v = t.r * t.r;
  float h = dot(d, uZenith);
  float ext = mix(1.0, smoothstep(-0.01, 0.22, h) * (0.55 + 0.45 * smoothstep(0.0, 0.5, h)), uSky);
  float wash = clamp((uLimit - 2.4) / 3.2, 0.0, 1.0);
  vec3 col = mix(vec3(0.60, 0.69, 0.86), vec3(1.0, 0.83, 0.62), t.g);
  gl_FragColor = vec4(col * v * uGlow * ext * wash * mix(0.42, 1.0, uSky) * uGain, 1.0);
}`;
function bakeMilkyWay() {
  const W = LOW ? 1024 : 2048, H = W / 2;
  const P = mwPerm(), pt = new THREE.DataTexture(P, 512, 1, THREE.RedFormat, THREE.UnsignedByteType);
  pt.minFilter = pt.magFilter = THREE.NearestFilter; pt.needsUpdate = true;
  const rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: mwBakeVS, fragmentShader: mwBakeFS, uniforms: { uP: { value: pt } }, depthTest: false, depthWrite: false }));
  const sc = new THREE.Scene(); sc.add(q); q.frustumCulled = false;
  const t0 = performance.now();
  renderer.setRenderTarget(rt); renderer.render(sc, camera); renderer.setRenderTarget(null);
  q.geometry.dispose(); q.material.dispose(); pt.dispose();
  G.bakeMs = Math.round(performance.now() - t0);
  return rt.texture;
}

/* ── 3D ──────────────────────────────────────────────────────────────────── */
const add = (o, order) => { o.frustumCulled = false; o.renderOrder = order; scene.add(o); return o; };
const pointsMat = (vs, fs, uniforms = {}) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...SU, ...uniforms } });

function starGeometry(n, fill) {
  const pos = new Float32Array(n * 3), mag = new Float32Array(n), col = new Float32Array(n * 3), dep = new Float32Array(n), seed = new Float32Array(n);
  let h = 1234567;
  for (let i = 0; i < n; i++) { h = (Math.imul(h, 1664525) + 1013904223) | 0; seed[i] = ((h >>> 8) & 0xffff) / 65535; fill(i, pos, mag, col, dep); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('absMag', new THREE.BufferAttribute(mag, 1));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('depthT', new THREE.BufferAttribute(dep, 1));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  return g;
}

function build3D() {
  try {
    // WebGL 2 (three.js r170's WebGLRenderer is WebGL 2 only), antialiased: tile GPUs on phones do it nearly free
    renderer = new THREE.WebGLRenderer({ canvas: $('sky'), antialias: true, powerPreference: 'high-performance', alpha: false });
  } catch (e) { noGL(); return false; }
  if (!renderer.getContext()) { noGL(); return false; }
  // pixel ratio: capped at 1.75 on phones and 2 elsewhere, then stepped down while the device struggles (see frame())
  G.dprMax = Math.min(devicePixelRatio || 1, PHONE ? 1.75 : 2);
  G.dpr = Math.min(G.dprMax, Q.has('dpr') && isFinite(+Q.get('dpr')) ? +Q.get('dpr') : 9);
  renderer.setPixelRatio(G.dpr);
  renderer.setClearColor(0x03060f, 1);
  renderer.autoClear = true;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(70, 1, 0.0005, 80000);
  SU.uPx.value = G.dpr;

  // sky dome
  const sph = r => new THREE.SphereGeometry(r, 64, 32);
  G.dome = add(new THREE.Mesh(sph(0.8), new THREE.ShaderMaterial({ vertexShader: domeVS, fragmentShader: domeFS, side: THREE.BackSide, depthTest: false, depthWrite: false, transparent: true,
    uniforms: { uZenith: SU.uZenith, uMirror: SU.uMirror, uEast: { value: new THREE.Vector3() }, uNorth: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(1, 0, 0) }, uTw: { value: 0 }, uDay: { value: 0 }, uFade: { value: 1 } } })), 0);

  // Te Ikaroa as light: the baked glow and dust lanes, on a sphere that travels with the camera
  G.mwGlow = add(new THREE.Mesh(sph(0.7), new THREE.ShaderMaterial({ vertexShader: mwGlowVS, fragmentShader: mwGlowFS, side: THREE.BackSide, depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    uniforms: { uZenith: SU.uZenith, uMirror: SU.uMirror, uSky: SU.uSky, uLimit: SU.uLimit, uGain: SU.uGain, uGlow: { value: 0.26 }, uMap: { value: null } } })), 1);
  G.mwGlow.matrixAutoUpdate = true;
  try { G.mwGlow.material.uniforms.uMap.value = bakeMilkyWay(); } catch (e) { G.mwGlow.visible = false; G.noGlow = true; }

  // Te Ikaroa, the Milky Way: filled in slices after the first frame
  const nMW = LOW ? 120000 : 320000;
  G.mwGen = milkyWay(nMW);
  const mg = new THREE.BufferGeometry();
  const mwPos = new Float32Array(nMW * 3);
  mg.setAttribute('position', new THREE.BufferAttribute(mwPos, 3));
  mg.setAttribute('color', new THREE.BufferAttribute(G.mwGen.col, 3));
  mg.setAttribute('aux', new THREE.BufferAttribute(G.mwGen.aux, 2));
  mg.setDrawRange(0, 0);
  G.mwMat = pointsMat(mwVS, mwFS, { uMwAlpha: { value: LOW ? 0.56 : 0.44 }, uFovK: { value: 1 } });
  G.mw = add(new THREE.Points(mg, G.mwMat), 1);
  G.mwDone = 0;

  // the catalogue stars: cluster members (Gaia DR3) and the sky to magnitude 6.5 (HYG)
  const g = starGeometry(stars.length, (i, pos, mag, col, dep) => { const s = stars[i]; pos.set([s.pos.x, s.pos.y, s.pos.z], i * 3); mag[i] = s.absMag; col.set(s.rgb, i * 3); dep[i] = s.depthT; });
  G.starMat = pointsMat(starVS, starFS, { uDepth: { value: 0 }, uSpikeRel: { value: 7.6 }, uSizeK: { value: 1 } });
  G.stars = add(new THREE.Points(g, G.starMat), 2);

  // Sun's neighbours for the sky from here: five planets as points, and the Moon
  G.planetNames = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
  const pg = starGeometry(5, (i, pos, mag, col, dep) => { mag[i] = 99; col.set([[0.9, 0.85, 0.8], [1, 0.98, 0.9], [1, 0.62, 0.45], [1, 0.93, 0.8], [1, 0.9, 0.7]][i], i * 3); dep[i] = -3; });
  pg.getAttribute('seed').array.fill(0.02);       // planets hardly twinkle
  G.planets = add(new THREE.Points(pg, G.starMat), 2);
  G.planetPos = G.planetNames.map(() => new THREE.Vector3());
  const moonG = new THREE.BufferGeometry(); moonG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
  G.moon = add(new THREE.Points(moonG, pointsMat(moonVS, moonFS, { uSize: { value: 30 }, uL: { value: new THREE.Vector3(0, 0, 1) }, uVis: { value: 1 } })), 2);
  G.moonPos = new THREE.Vector3();

  // nebulosity: one billboard per bright cluster star, plus a wide faint veil
  const blobs = [['Merope', 1.9, 1.0], ['Maia', 1.5, 0.8], ['Alcyone', 1.7, 0.75], ['Electra', 1.4, 0.65], ['Taygeta', 1.1, 0.5], ['Atlas', 1.0, 0.4], ['Celaeno', 0.8, 0.35], [null, 4.2, 0.3]];
  const cen = [], cor = [], inf = [], idx = [];
  blobs.forEach(([name, rad, str], b) => {
    const m = name ? D.members.findIndex(x => x.iau === name) : -1, c = m >= 0 ? stars[m].pos : C;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { cen.push(c.x, c.y, c.z); cor.push(x, y); inf.push(rad, (b * 0.137 + 0.21) % 1, str); }
    idx.push(b * 4, b * 4 + 1, b * 4 + 2, b * 4, b * 4 + 2, b * 4 + 3);
  });
  const ng = new THREE.BufferGeometry();
  ng.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cen), 3));
  ng.setAttribute('center', new THREE.BufferAttribute(new Float32Array(cen), 3));
  ng.setAttribute('corner', new THREE.BufferAttribute(new Float32Array(cor), 2));
  ng.setAttribute('info', new THREE.BufferAttribute(new Float32Array(inf), 3));
  ng.setIndex(idx);
  G.neb = add(new THREE.Mesh(ng, new THREE.ShaderMaterial({ vertexShader: nebVS, fragmentShader: nebFS, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uNeb: { value: 0 }, uAspect: { value: 1 } } })), 1);

  // a shooting star now and then
  const sg0 = new THREE.BufferGeometry();
  sg0.setAttribute('position', new THREE.BufferAttribute(new Float32Array(48 * 3), 3)); sg0.setAttribute('color', new THREE.BufferAttribute(new Float32Array(48 * 3), 3));
  G.meteor = add(new THREE.Points(sg0, new THREE.PointsMaterial({ size: 2.2 * G.dpr, sizeAttenuation: false, vertexColors: true, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })), 2);
  G.meteor.visible = false;

  // the horizon: far and mid ranges, still water, then the near shore and its trees
  G.land = new THREE.Group(); G.land.matrixAutoUpdate = false; scene.add(G.land);
  const hazeC = new THREE.Vector3(0.060, 0.105, 0.170);
  const landMat = (c, hz) => new THREE.ShaderMaterial({ vertexShader: landVS, fragmentShader: landFS, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, uniforms: { uColor: { value: new THREE.Vector3(...c) }, uFade: { value: 1 }, uFlip: { value: 1 }, uHaze: { value: hz }, uHazeC: { value: hazeC } } });
  G.hazeC = hazeC;
  G.far = new THREE.Mesh(new THREE.BufferGeometry(), landMat([0.036, 0.054, 0.082], 0.55)); G.mid = new THREE.Mesh(new THREE.BufferGeometry(), landMat([0.020, 0.032, 0.052], 0.32)); G.near = new THREE.Mesh(new THREE.BufferGeometry(), landMat([0.009, 0.015, 0.025], 0.0));
  for (const [m, o] of [[G.far, 3], [G.mid, 4], [G.near, 6]]) { m.frustumCulled = false; m.renderOrder = o; G.land.add(m); }
  rebuildLand();
  G.rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  G.water = add(new THREE.Mesh(sph(0.5), new THREE.ShaderMaterial({ vertexShader: domeVS, fragmentShader: waterFS, side: THREE.BackSide, depthTest: false, depthWrite: false, transparent: true,
    uniforms: { uZenith: SU.uZenith, uMirror: { value: 0 }, uSun: G.dome.material.uniforms.uSun, uEast: { value: new THREE.Vector3() }, uNorth: { value: new THREE.Vector3() }, uRefl: { value: G.rt.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uFade: { value: 1 }, uDay: { value: 0 }, uTime: SU.uTime, uTw: { value: 0 } } })), 5);

  // in space: subtle line of sight from the Sun to the cluster, Sun marker, and distance ticks
  const path = []; for (let d = 2; d < 110; d += 2) path.push(d); for (let d = 110; d <= 160; d += 0.5) path.push(d);
  const dots = (arr, color, size) => { const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arr), 3)); return add(new THREE.Points(lg, new THREE.PointsMaterial({ color, size: size * G.dpr, sizeAttenuation: false, transparent: true, opacity: 0, depthTest: false })), 7); };
  G.line = dots(path.flatMap(d => U.clone().multiplyScalar(d).toArray()), 0x9EC5F8, 1.6);
  G.sun = dots([0, 0, 0], 0xFFE8BF, 6);
  G.ticks = dots(TICKS.flatMap(d => U.clone().multiplyScalar(d).toArray()), 0x9EC5F8, 4);

  new ResizeObserver(resize).observe(view); resize();
  applySkyUniforms();
  return true;
}
function noGL() { $('nogl').hidden = false; document.body.classList.add('no-gl'); renderer = null; }

function rebuildLand() {
  if (!G.far) return;
  const L = buildLand({ rangitoto: S.place.id === 'akl' }); G.nearH = L.nearH;
  for (const [m, a] of [[G.far, L.far], [G.mid, L.mid], [G.near, L.near]]) { m.geometry.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); m.geometry = g; }
  needs = true;
}

// fainter real stars (HYG, magnitude 6.5 to 9), fetched after the first paint
async function loadFaint() {
  try {
    const buf = await (await fetch('/matariki-sky/data/faint.bin')).arrayBuffer();
    const dv = new DataView(buf), total = buf.byteLength / 6, n = LOW ? Math.min(total, 36000) : total;
    const dist = 4000, off = 5 * Math.log10(dist / 10);
    const g = starGeometry(n, (i, pos, mag, col, dep) => {
      const ra = dv.getUint16(i * 6, true) / 65536 * 360, dec = dv.getInt16(i * 6 + 2, true) / 32767 * 90;
      const m = 6.5 + dv.getUint8(i * 6 + 4) / 255 * 2.5, ci = dv.getUint8(i * 6 + 5) / 255 * 3 - 0.5;
      const v = eq(ra, dec, dist); pos.set([v.x, v.y, v.z], i * 3); mag[i] = m - off; col.set(tRGB(bvT(ci)), i * 3); dep[i] = -2;
    });
    G.faint = add(new THREE.Points(g, G.starMat), 2);
    G.nFaint = n; const el = $('n-faint'); if (el) el.textContent = n.toLocaleString('en-NZ');
    needs = true;
  } catch (e) { /* the sky still works without them */ }
}

function resize() {
  if (!renderer) return;
  const w = Math.max(2, view.clientWidth), h = Math.max(2, view.clientHeight);
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  const s = LOW ? 0.5 : 0.6;
  G.rt.setSize(Math.max(2, Math.round(w * G.dpr * s)), Math.max(2, Math.round(h * G.dpr * s))); G.rtScale = s;
  G.water.material.uniforms.uRes.value.set(w * G.dpr, h * G.dpr);
  const lc = $('lines'); lc.width = Math.round(w * G.dpr); lc.height = Math.round(h * G.dpr);
  needs = true;
}

function applySkyUniforms() {
  if (!sky || !G.dome) return;
  const tw = smooth(-18, -5, sky.sunAlt), day = smooth(-6, 4, sky.sunAlt) * 0.85;
  SU.uZenith.value.copy(sky.zen);
  const du = G.dome.material.uniforms;
  du.uEast.value.copy(sky.east); du.uNorth.value.copy(sky.north);
  du.uSun.value.copy(sky.sunDir); du.uTw.value = tw; du.uDay.value = day;
  const wu = G.water.material.uniforms;
  wu.uEast.value.copy(sky.east); wu.uNorth.value.copy(sky.north); wu.uDay.value = day; wu.uTw.value = tw;
  G.land.matrix.makeBasis(sky.east, sky.north, sky.zen); G.land.matrixWorldNeedsUpdate = true;
  // the land takes a little of the dawn: far ranges lift into blue-teal haze first, the near shore stays dark
  const lift = (base, k) => base.map((v, i) => v + ([0.20, 0.34, 0.42][i] - v) * k);
  G.far.material.uniforms.uColor.value.set(...lift([0.036, 0.054, 0.082], 0.14 * tw + 0.5 * day));
  G.mid.material.uniforms.uColor.value.set(...lift([0.020, 0.032, 0.052], 0.07 * tw + 0.36 * day));
  G.near.material.uniforms.uColor.value.set(...lift([0.009, 0.015, 0.025], 0.03 * tw + 0.2 * day));
  G.hazeC.set(...lift([0.060, 0.105, 0.170], 0.3 * tw + 0.7 * day));
  S.skyLimit = 7.2 - 5.2 * smooth(-18, -3, sky.sunAlt);
  S.tw = tw;
}
// the Moon and planets for the chosen time: directions from Earth's centre (the Moon can sit up to a degree off
// for a place on the surface; fine for a drawn sky)
function placeBodies() {
  if (!G.planets || !sky) return;
  const pos = G.planets.geometry.getAttribute('position'), mag = G.planets.geometry.getAttribute('absMag');
  G.planetNames.forEach((name, i) => {
    const v = A.GeoVector(A.Body[name], sky.t, true), d = new THREE.Vector3(v.x, v.y, v.z).normalize().multiplyScalar(100);
    G.planetPos[i].copy(d); pos.setXYZ(i, d.x, d.y, d.z);
    let m = 99; try { m = A.Illumination(A.Body[name], sky.t).mag; } catch (e) { /* leave it out */ }
    mag.setX(i, m - 5);
  });
  pos.needsUpdate = true; mag.needsUpdate = true;
  const mv = A.GeoVector(A.Body.Moon, sky.t, true);
  G.moonPos.set(mv.x, mv.y, mv.z).normalize().multiplyScalar(100);
  G.moon.geometry.getAttribute('position').setXYZ(0, G.moonPos.x, G.moonPos.y, G.moonPos.z); G.moon.geometry.getAttribute('position').needsUpdate = true;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* camera poses */
function skyPose() {
  const dir = hor2eq(sky, S.az, S.alt);
  return { pos: new THREE.Vector3(), target: dir, up: sky.zen.clone(), fov: S.fov };
}
function orbitPose(th = S.th, ph = S.ph, r = S.r) {
  const fwd = W.clone().multiplyScalar(Math.cos(th)).addScaledVector(E1, Math.sin(th));
  const off = fwd.clone().multiplyScalar(Math.cos(ph) * r).addScaledVector(E2, Math.sin(ph) * r);
  const up = fwd.clone().multiplyScalar(-Math.sin(ph)).addScaledVector(E2, Math.cos(ph));
  return { pos: C.clone().add(off), target: C.clone(), up, fov: portrait() ? 54 : 48 };
}
function applyPose(p) {
  camera.position.copy(p.pos); camera.up.copy(p.up); camera.lookAt(p.target);
  if (camera.fov !== p.fov) { camera.fov = p.fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld(true);
}

/* ── flying ──────────────────────────────────────────────────────────────── */
let flight = null;
const TICKS = [125, 130, 135, 140, 145];
const FLY_MS = 6200, ORBIT_MS = 3800;
const nearR = () => (portrait() ? 9.2 : 8.2);
const PULL_R = 30;                        // pc from the cluster centre: zooming out past this flies home
function flyOut() {
  if (S.mode !== 'sky') return;
  stopTour(); stopPlay(); glide = null;
  if (!renderer) { setMode('space'); return; }
  if (sky) setBasis(sky.zen);
  if (reduced()) { S.th = 0.24; S.ph = 0.08; S.r = nearR(); finishFlightTo('space'); announce('Now at the cluster, about 444 light-years from the Sun. Use View from the side to see its depth.'); return; }
  const from = skyPose();
  flight = { dir: +1, t0: performance.now(), from, orbit: true };
  S.mode = 'flying'; uiForMode(); $('flying').hidden = false; $('flying-note').textContent = 'Flying out to Matariki';
  $('skip').textContent = 'Skip to the cluster';
  announce('Flying out to Matariki, about 444 light-years. Press Escape or Skip to arrive now.');
}
function flyHome() {
  if (S.mode !== 'space') return;
  stopTour(); glide = null; endIntro();
  if (!renderer || reduced()) { const w = widePose(); S.az = w.az; S.alt = w.alt; S.fov = w.fov; finishFlightTo('sky'); announce(`Back under the sky from ${S.place.name}.`); return; }
  const w = widePose(); S.az = w.az; S.alt = w.alt; S.fov = w.fov;
  flight = { dir: -1, t0: performance.now(), th0: S.th, ph0: S.ph, r0: S.r, to: skyPose() };
  S.mode = 'flying'; uiForMode(); $('flying').hidden = false; $('flying-note').textContent = 'Flying to Aotearoa';
  $('skip').textContent = 'Skip to Aotearoa';
  announce(`Flying to ${S.place.name}.`);
}
function finishFlight() {
  if (!flight) return;
  const home = flight.dir < 0; flight = null;
  if (!home) { S.th = S.th || 0.24; }
  finishFlightTo(home ? 'sky' : 'space');
}
function finishFlightTo(mode) {
  flight = null; $('flying').hidden = true; $('skip').textContent = 'Skip';
  if (mode === 'space' && S.mode !== 'space') { S.ph = 0.08; S.r = nearR(); }
  setMode(mode);
}
function endIntro() { if (S.intro) { S.intro = null; SU.uAsm.value = 1; } }
function setMode(mode) {
  if (mode !== 'space') endIntro();
  S.mode = mode; uiForMode();
  if (renderer) setTransit(mode === 'sky' ? 1 : 0, mode === 'sky' ? 7.2 : 11.2);
  needs = true;
}
function uiForMode() {
  const sky = S.mode === 'sky', space = S.mode === 'space';
  $('mode-sky').setAttribute('aria-pressed', String(sky || (S.mode === 'flying' && flight && flight.dir < 0)));
  $('mode-space').setAttribute('aria-pressed', String(space || (S.mode === 'flying' && flight && flight.dir > 0)));
  $('sky-controls').hidden = !sky; $('space-controls').hidden = !space;
  $('fly').textContent = sky ? 'Cluster in 3D' : 'See it rise from Aotearoa';
  $('fly').disabled = S.mode === 'flying';
  document.body.dataset.mode = S.mode;
}

// Phase a (0–0.22): turn to face Matariki while the ground and sky fade. Phase b: travel out along the line of
// sight, slow then fast then slow, with the faint cluster stars coming up as you near them. Then a slow turn.
function flightFrame(now) {
  const f = flight, el = now - f.t0;
  if (f.dir === 1) {
    const t = Math.min(1, el / FLY_MS);
    const end = orbitPose(0, 0.08, nearR());
    const ta = smooth(0, 0.22, t), tb = ease(Math.min(1, Math.max(0, (t - 0.22) / 0.78)));
    const look = f.from.target.clone().lerp(U, ta).normalize();
    const D0 = end.pos.length(), k = 5;
    const dist = D0 * (Math.exp(k * tb) - 1) / (Math.exp(k) - 1);
    const pos = U.clone().multiplyScalar(dist);
    const up = f.from.up.clone().lerp(end.up, smooth(0.22, 0.6, t)).normalize();
    const fade = 1 - smooth(0.02, 0.2, t);
    applyPose({ pos, target: tb > 0 ? C.clone() : look, up, fov: f.from.fov + (end.fov - f.from.fov) * Math.max(ta * 0.5, tb) });
    setTransit(fade, 7.2 + 4.0 * tb);
    if (t >= 1) {
      if (f.orbit) { flight = { dir: 2, t0: now }; S.th = 0; S.ph = 0.08; S.r = nearR(); setMode('space'); S.mode = 'flying'; uiForMode(); $('flying-note').textContent = 'Turning the cluster to show its depth'; }
      else finishFlightTo('space');
    }
  } else if (f.dir === 2) {
    const t = Math.min(1, el / ORBIT_MS);
    S.th = 42 * DEG * ease(t);
    applyPose(orbitPose()); setTransit(0, 11.2);
    if (t >= 1) { finishFlightTo('space'); if (!reduced()) { S.auto = true; tourUi(); } announce('At the cluster, 444 light-years away. Arrow keys turn the cluster.'); }
  } else {
    // swing round to Earth's side of the cluster, travel home along the line of sight, then turn to the sky
    const t = Math.min(1, el / FLY_MS);
    const front = orbitPose(0, 0, nearR());
    if (t < 0.18) {
      const e = ease(t / 0.18);
      applyPose(orbitPose(f.th0 * (1 - e), f.ph0 * (1 - e), f.r0 + (nearR() - f.r0) * e)); setTransit(0, 11.2);
    } else if (t < 0.8) {
      const tt = 1 - ease((t - 0.18) / 0.62), D0 = front.pos.length(), k = 5;
      const dist = D0 * (Math.exp(k * tt) - 1) / (Math.exp(k) - 1);
      applyPose({ pos: U.clone().multiplyScalar(dist), target: C.clone(), up: front.up, fov: front.fov + (f.to.fov - front.fov) * smooth(0.3, 0.8, t) });
      setTransit(0, 7.2 + 4.0 * tt);
    } else {
      const e = smooth(0.8, 1, t);
      applyPose({ pos: new THREE.Vector3(), target: U.clone().lerp(f.to.target, e).normalize(), up: front.up.clone().lerp(f.to.up, e).normalize(), fov: f.to.fov });
      setTransit(smooth(0.8, 0.95, t), 7.2);
    }
    if (t >= 1) { finishFlightTo('sky'); announce(`Back under the sky from ${S.place.name}.`); }
  }
}
// fade is 1 under the sky from Aotearoa and 0 out in space: the dome, land and water go, the path and Sun come up
function setTransit(fade, limit) {
  S.fade = fade; S.transitLimit = limit;
  const vis = fade > 0.001;
  G.dome.visible = G.water.visible = G.land.visible = G.moon.visible = vis;
  G.dome.material.uniforms.uFade.value = fade; G.water.material.uniforms.uFade.value = fade;
  for (const m of [G.far, G.mid, G.near]) m.material.uniforms.uFade.value = fade;
  G.moon.material.uniforms.uVis.value = fade;
  SU.uSky.value = fade;
  G.line.material.opacity = 0.08 * (1 - fade); G.sun.material.opacity = 0.8 * (1 - fade); G.ticks.material.opacity = 0.65 * (1 - fade);
}

/* ── labels (HTML overlay) ───────────────────────────────────────────────── */
const labelBox = $('labels');
const labels = [];
function addLabel(cls, html, pos, mode, dx = 8, dy = -8) {
  const el = document.createElement('span'); el.className = 'lbl ' + cls; el.innerHTML = html; labelBox.append(el);
  const l = { el, pos, mode, dx, dy, w: 0, on: false }; labels.push(l); return l;
}
let skyLabels = [];
const COMPASS = [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW']];
function placeSkyLabels() {
  for (const l of skyLabels) l.el.remove();
  labels.splice(0, labels.length, ...labels.filter(l => !skyLabels.includes(l)));
  skyLabels = [];
  if (!sky) return;
  for (const [az, txt] of COMPASS) { const l = addLabel('compass', txt, new THREE.Vector3(), 'sky', -6, 10); l.az = az; skyLabels.push(l); }
  if (S.mat && S.mat.rise) { const l = addLabel('rise', `Matariki rises ${fTime.format(S.mat.rise.date)}`, new THREE.Vector3(), 'rise', -46, 26); l.az = S.mat.riseAz; skyLabels.push(l); }
  moveSkyLabels();
}
function moveSkyLabels() { for (const l of skyLabels) l.pos.copy(hor2eq(sky, l.az, 0)).multiplyScalar(0.3); }
const nine = [];       // { def, flat, el }
function makeLabels() {
  G.clusterLabel = addLabel('cluster', 'Matariki<small>Pleiades · M45</small>', C.clone(), 'far', 22, -30);
  for (const d of TICKS) addLabel('mono tick', `${d} pc`, U.clone().multiplyScalar(d), 'side', 6, 8);
  for (const n of NAV) {
    const i = D.sky.name.indexOf(n.star); if (i < 0) continue;
    addLabel('nav', `${esc(n.name)}<small>${esc(n.en)}</small>`, stars[D.members.length + i].pos, 'sky', 10, -9).mag = D.sky.mag[i];
  }
  const tk = galToEq(288, 3); addLabel('nav band', 'Te Ikaroa<small>the Milky Way</small>', new THREE.Vector3(tk[0], tk[1], tk[2]).multiplyScalar(1000), 'sky', -40, -6);
  G.planetNames.forEach((name, i) => { addLabel('mono body', name, G.planetPos[i], 'body', 9, -7).body = i; });
  addLabel('mono body', 'The Moon', G.moonPos, 'body', 16, -8).body = -1;
  const taken = new Set(NAV.map(n => n.star));
  for (let i = 0; i < D.sky.ra.length; i++) if (D.sky.name[i] && D.sky.mag[i] < 1.3 && !taken.has(D.sky.name[i])) addLabel('mono star', esc(D.sky.name[i]), stars[D.members.length + i].pos, 'sky', 9, -7);
  addLabel('sun', 'The Sun and Earth', new THREE.Vector3(), 'space', 9, -9);
  addLabel('mono tick', '← towards the Sun and Earth, 136 pc', U.clone().multiplyScalar(127.6), 'side', 0, 22);
  // the nine stars: callouts with leader lines, laid out in two columns either side of the cluster
  const box = $('callouts');
  for (const def of NINE) {
    const flat = D.members.findIndex(m => m.iau === def.iau); if (flat < 0) continue;
    const el = document.createElement('button'); el.type = 'button'; el.className = 'callout'; el.tabIndex = -1;
    const mm = D.members[flat], magTxt = `mag ${fx(mm.v ?? mm.g, 1)}`;
    el.innerHTML = MATCHING ? `<span class="co-name" lang="mi">${esc(def.name)}</span><span class="co-sub">${esc(def.shown || def.iau)} · ${magTxt}</span>`
      : `<span class="co-name">${esc(def.shown || def.iau)}</span><span class="co-sub">${esc(mm.bf.split(' · ').pop())} · ${magTxt}</span>`;
    el.addEventListener('click', () => select(flat, { focusPanel: false }));
    box.append(el); nine.push({ def, flat, el, w: 0 });
  }
}
const v3 = new THREE.Vector3(), fwdV = new THREE.Vector3();
function project(p, margin = 40) {
  v3.copy(p).sub(camera.position);
  if (v3.dot(fwdV) <= 0) return null;
  v3.copy(p).project(camera);
  if (v3.z > 1 || v3.z < -1) return null;
  const w = view.clientWidth, h = view.clientHeight;
  const x = (v3.x + 1) / 2 * w, y = (1 - v3.y) / 2 * h;
  if (x < -margin || y < -margin || x > w + margin || y > h + margin) return null;
  return { x, y };
}
function drawLabels() {
  camera.getWorldDirection(fwdV);
  const fade = S.fade ?? 1;
  const inSky = S.mode === 'sky' || (S.mode === 'flying' && fade > 0.5);
  const near = camera.position.distanceTo(C) < 40;
  const w = view.clientWidth, h = view.clientHeight;
  // the depth scale lies along the line of sight, so it only reads (and only shows) when you look across it
  const across = Math.acos(Math.min(1, Math.abs(fwdV.dot(U)))) / DEG;
  const sideOn = !inSky && near && across > 40 && !S.auto;
  if (!inSky) G.ticks.material.opacity = 0.9 * smooth(30, 45, across) * (near && !S.auto ? 1 : 0);
  const asm = SU.uAsm.value > 0.92;
  const limit = currentLimit();

  // the nine stars
  const pts = [];
  let cx = 0, cy = 0;
  for (const n of nine) { const p = project(stars[n.flat].pos, 400); if (p) { pts.push({ n, p }); cx += p.x; cy += p.y; } }
  let spread = 0;
  if (pts.length === nine.length && pts.length) { cx /= pts.length; cy /= pts.length; for (const q of pts) spread = Math.max(spread, Math.hypot(q.p.x - cx, q.p.y - cy)); }
  const upNow = !(inSky && sky && eq2hor(sky, C).alt < 0.5);
  const need = w < 560 ? 44 : 70;
  // the names stand in two columns either side of the cluster, never over it: if there is no room, they wait
  let wMax = 0; for (const n of nine) { if (!n.w) n.w = n.el.offsetWidth || 0; wMax = Math.max(wMax, n.w || 110); }
  const gapC = w < 560 ? 14 : 34, fits = cx - spread - gapC - wMax >= 6 && cx + spread + gapC + wMax <= w - 6;
  // show the nine bright star callout rings and leader lines both in the 3D cluster and when zoomed in from Aotearoa
  const showNine = !S.intro && asm && upNow && S.mode !== 'flying' && spread > need && fits && cx > -80 && cx < w + 80 && cy > -80 && cy < h + 80 && (inSky ? (S.skyLimit ?? 7.2) > 4.2 : near);
  const lc = $('lines'), g = lc.getContext('2d');
  g.setTransform(G.dpr, 0, 0, G.dpr, 0, 0); g.clearRect(0, 0, w, h);
  document.body.classList.toggle('nine-on', showNine);
  // the leader lines fade with the names
  G.nineA = (G.nineA || 0) + ((showNine ? 1 : 0) - (G.nineA || 0)) * (reduced() || STILL != null ? 1 : 0.08);
  if (G.nineA > 0.01 && pts.length === nine.length) {
    const rowH = w < 560 ? 40 : 46, colGap = w < 560 ? 14 : 34;
    const sorted = [...pts].sort((a, b) => a.p.x - b.p.x);
    const nLeft = Math.min(5, Math.max(4, sorted.filter(q => q.p.x < cx).length));
    const cols = [sorted.slice(0, nLeft), sorted.slice(nLeft)];
    cols.forEach((col, side) => {
      col.sort((a, b) => a.p.y - b.p.y);
      const span = Math.max(rowH * (col.length - 1), Math.min(spread * 1.7, h * 0.62));
      const y0 = Math.min(Math.max(cy - span / 2, !MATCHING && w < 560 ? 170 : 64), h - 70 - span);
      col.forEach((q, i) => {
        const n = q.n; if (!n.w) n.w = n.el.offsetWidth || 150;
        const ly = y0 + (col.length > 1 ? (i * span) / (col.length - 1) : span / 2);
        let lx = side === 0 ? cx - spread - colGap - n.w : cx + spread + colGap;
        lx = Math.min(Math.max(lx, 10), w - n.w - 10);
        n.el.style.transform = `translate(${lx.toFixed(1)}px, ${(ly - 19).toFixed(1)}px)`;
        n.el.dataset.side = side ? 'r' : 'l';
        // leader: anchor ring on the star, then a straight run to the callout's inner edge
        const ex = side === 0 ? lx + n.w + 6 : lx - 6, ang = Math.atan2(ly - q.p.y, ex - q.p.x), ring = w < 560 ? 7 : 9;
        const A = G.nineA, on = S.sel && S.sel.flat === n.flat;
        g.strokeStyle = on ? `rgba(207,226,255,${0.95 * A})` : `rgba(244,245,247,${0.26 * A})`; g.lineWidth = on ? 1.2 : 0.8;
        g.beginPath(); g.moveTo(q.p.x + Math.cos(ang) * ring, q.p.y + Math.sin(ang) * ring); g.lineTo(ex, ly); g.stroke();
        g.strokeStyle = `rgba(244,245,247,${0.34 * A})`; g.beginPath(); g.arc(q.p.x, q.p.y, ring, 0, 6.2832); g.stroke();
      });
    });
  }

  // the title, its kinetic line and the nine names are words on the sky too: labels keep clear of them
  const vr = view.getBoundingClientRect(), placed = [];
  for (const id of ['title-card', 'nine-legend']) { const el = $(id); if (!el || !el.offsetParent) continue; const r = el.getBoundingClientRect(); if (r.width) placed.push({ x: r.left - vr.left - 6, y: r.top - vr.top - 24, w: r.width + 12, h: r.height + 24 }); }
  for (const l of labels) {
    let show = asm && ((l.mode === 'far' && (inSky || !near) && !showNine) || ((l.mode === 'sky' || l.mode === 'rise' || l.mode === 'body') && inSky && S.mode === 'sky') || (l.mode === 'space' && !inSky) || (l.mode === 'side' && sideOn));
    let p = null;
    if (show && inSky && sky) {
      const compassLike = l.mode === 'rise' || l.el.classList.contains('compass');
      if (l.el.classList.contains('compass') && G.nearH && G.nearH(l.az) > -2) show = false;      // not over dark land
      if (!compassLike) { const hh = eq2hor(sky, l.pos); if (hh.alt < (l.mode === 'far' ? 0.5 : 1.5) || (G.nearH && hh.alt < G.nearH(hh.az) + 1)) show = false; }   // not below the horizon or behind the shore
      if (l.mode === 'rise' && S.mat && S.mat.now.altitude > 4) show = false;
      if (l.mode === 'body') { const m = l.body < 0 ? -10 : G.planets.geometry.getAttribute('absMag').getX(l.body) + 5; if (m > limit - 1) show = false; }
      if (l.mag != null && l.mag > limit - 1.5) show = false;
      if (l.el.classList.contains('star') && (S.fov > 75 || limit < 5)) show = false;
      if (showNine && !compassLike && l.mode !== 'far') show = false;
    }
    if (show) p = project(l.pos);
    // skip a label that would sit on one already placed (labels are added in priority order)
    if (p) {
      if (!l.w) l.w = l.el.offsetWidth || 0;
      // a label that would run off the right edge sits to the left of its star instead
      if (p.x + l.dx + l.w > w - 6 && l.dx >= 0) p.x -= l.w + 2 * l.dx;
      if (p.x + l.dx < 6) p.x = 6 - l.dx;
      const x = p.x + l.dx, y = p.y + l.dy;
      if (placed.some(b => x < b.x + b.w + 6 && x + l.w + 6 > b.x && y < b.y + (b.h || 30) && y + 30 > b.y)) p = null;
      else placed.push({ x, y, w: l.w });
    }
    if (!p) { if (l.on) { l.el.classList.remove('on'); l.on = false; } continue; }
    if (!l.on) { l.el.classList.add('on'); l.on = true; }
    l.el.style.transform = `translate(${(p.x + l.dx).toFixed(1)}px, ${(p.y + l.dy).toFixed(1)}px)`;
  }
  const ring = $('ring');
  if (S.sel) {
    const s = stars[S.sel.flat];
    const vis = !(inSky && sky && eq2hor(sky, s.pos).alt < 0);
    const p = vis && project(s.pos);
    ring.hidden = !p; if (p) ring.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
  } else ring.hidden = true;
}

/* ── interaction ─────────────────────────────────────────────────────────── */
const ptrs = new Map(); let down = null, pinch = null;
function touched() { stopTour(); glide = null; endIntro(); document.body.classList.add('touched'); }
function setupPointer() {
  view.addEventListener('pointerdown', e => { if (e.target.closest('.callout, .nine-legend')) return; view.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); down = { x: e.clientX, y: e.clientY, moved: 0 }; if (ptrs.size === 2) pinch = gap(); });
  view.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    const p = ptrs.get(e.pointerId), dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (down) down.moved += Math.abs(dx) + Math.abs(dy);
    if (down && down.moved > 4) touched();
    if (ptrs.size === 2) { const g = gap(); if (pinch) zoom(pinch / g); pinch = g; return; }
    drag(dx, dy);
  });
  const up = e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
    if (down && down.moved < 6 && ptrs.size === 0 && e.type === 'pointerup') { touched(); pick(e.clientX, e.clientY); }
    if (ptrs.size === 0) down = null;
  };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  view.addEventListener('wheel', e => { e.preventDefault(); touched(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  view.addEventListener('keydown', key);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (flight) finishFlight(); else if (S.sel) select(null); } });
}
const gap = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
function drag(dx, dy) {
  if (S.mode === 'sky') { const k = S.fov / view.clientHeight; S.az = (S.az - dx * k / Math.max(0.25, Math.cos(S.alt * DEG)) + 360) % 360; S.alt = Math.max(-12, Math.min(89, S.alt + dy * k)); }
  else if (S.mode === 'space') { S.th -= dx * 0.005; S.ph = Math.max(-1.35, Math.min(1.35, S.ph + dy * 0.005)); }
  needs = true;
}
function zoom(f) {
  if (S.mode === 'sky') S.fov = Math.max(1.6, Math.min(100, S.fov * f));
  else if (S.mode === 'space') {
    // pulling back past the edge of the cluster takes you home: the flight back to the sky over Aotearoa
    if (f > 1 && S.r * f > PULL_R) { S.r = PULL_R; flyHome(); return; }
    S.r = Math.max(4, Math.min(PULL_R, S.r * f));
  }
  needs = true;
}
function key(e) {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const step = e.shiftKey ? 3 : 1; let used = true;
  const k = Math.min(1, S.fov / 60);
  switch (e.key) {
    case 'ArrowLeft': S.mode === 'sky' ? (S.az = (S.az - 5 * step * k + 360) % 360) : (S.th += 0.08 * step); break;
    case 'ArrowRight': S.mode === 'sky' ? (S.az = (S.az + 5 * step * k) % 360) : (S.th -= 0.08 * step); break;
    case 'ArrowUp': S.mode === 'sky' ? (S.alt = Math.min(89, S.alt + 3 * step * k)) : (S.ph = Math.min(1.35, S.ph + 0.08 * step)); break;
    case 'ArrowDown': S.mode === 'sky' ? (S.alt = Math.max(-12, S.alt - 3 * step * k)) : (S.ph = Math.max(-1.35, S.ph - 0.08 * step)); break;
    case '+': case '=': zoom(0.85); break;
    case '-': case '_': zoom(1 / 0.85); break;
    case ']': stepStar(+1); break;
    case '[': stepStar(-1); break;
    case 'Enter': case ' ': if (S.focusIdx < 0) stepStar(+1); else select(brightList[S.focusIdx]); break;
    case 'f': case 'F': S.mode === 'sky' ? flyOut() : S.mode === 'space' ? flyHome() : finishFlight(); break;
    default: used = false;
  }
  if (used) { e.preventDefault(); touched(); needs = true; if (e.key.startsWith('Arrow') && S.mode === 'sky') announceView(); }
}
let annT = 0;
function announceView() { clearTimeout(annT); annT = setTimeout(() => announce(`Looking ${compass(S.az)}, ${S.alt.toFixed(0)} degrees up.`), 500); }
function stepStar(d) {
  S.focusIdx = (S.focusIdx + d + brightList.length) % brightList.length;
  select(brightList[S.focusIdx], { keepFocus: true });
}
function pick(cx, cy) {
  const rect = view.getBoundingClientRect(), x = cx - rect.left, y = cy - rect.top;
  const limit = currentLimit(); let best = null, bs = 1e9;
  const inSky = S.mode === 'sky';
  camera.getWorldDirection(fwdV);
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const d = s.pos.distanceTo(camera.position);
    const m = s.absMag + 5 * Math.log10(Math.max(d, 0.02) / 10);
    if (m > limit + 0.3) continue;
    if (inSky && sky && eq2hor(sky, s.pos).alt < 0) continue;
    const p = project(s.pos, 0); if (!p) continue;
    const dd = Math.hypot(p.x - x, p.y - y); if (dd > 22) continue;
    const score = dd - 2.2 * (limit - m);
    if (score < bs) { bs = score; best = i; }
  }
  if (best != null) select(best); else select(null);
}
function currentLimit() {
  const zoomBoost = S.mode === 'sky' ? 4.2 * Math.log10(Math.max(1, (portrait() ? 84 : 72) / S.fov)) : 0;
  return (S.mode === 'sky' ? S.skyLimit ?? 7.2 : S.mode === 'space' ? 11.2 : S.transitLimit ?? 7.2) + zoomBoost;
}

/* ── star details ────────────────────────────────────────────────────────── */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fx = (v, n = 2) => (v == null ? '—' : (v < 0 ? '−' : '') + Math.abs(v).toFixed(n));
let brightList = [];
const nineOf = m => (MATCHING ? NINE.find(n => n.iau === m.iau) : undefined);
const shownName = m => { const n = NINE.find(x => x.iau === m.iau); return (n && n.shown) || m.iau; };
const navOf = name => NAV.find(n => n.star === name) || (['Alnitak', 'Mintaka'].includes(name) ? NAV[0] : null);
function select(flat, opts = {}) {
  if (flat == null) { S.sel = null; $('info').hidden = true; markList(); needs = true; return; }
  const s = stars[flat]; S.sel = { flat };
  const m = s.kind === 'member' ? D.members[s.i] : null, nd = m && nineOf(m);
  const html = m ? memberHTML(m) : skyHTML(s.i);
  const nv = !m && navOf(D.sky.name[s.i]);
  $('info-title').textContent = nd ? nd.name : m ? (m.iau ? shownName(m) : m.bf || `Gaia DR3 ${m.gaia}`) : nv ? nv.name : (D.sky.name[s.i] || D.sky.bf[s.i] || (D.sky.hip[s.i] ? `HIP ${D.sky.hip[s.i]}` : 'Star'));
  $('info-title').lang = nd || nv ? 'mi' : '';
  $('info-body').innerHTML = html; $('info').hidden = false;
  setDock(true);
  S.focusIdx = brightList.indexOf(flat);
  markList();
  announce(`${$('info-title').textContent}${nd ? ', also known as ' + (nd.shown || m.iau) : ''}. ${m ? 'In Matariki. ' : ''}Details shown.`);
  if (opts.focusPanel) $('info').focus({ preventScroll: true });
  needs = true;
}
function memberHTML(m) {
  const ly = m.d * LY, nd = nineOf(m);
  const own = m.dSrc === 'gaia';
  const why = m.plx == null ? 'Gaia DR3 has no parallax for this star' : `Gaia DR3 parallax ${fx(m.plx, 3)} ± ${fx(m.plxErr, 3)} mas${m.ruwe != null && m.ruwe >= 1.4 ? `, RUWE ${fx(m.ruwe)}` : ''} is too uncertain for its own depth here`;
  const rows = [
    nd ? ['In te reo Māori', `<strong lang="mi">${esc(nd.name)}</strong><span class="note">${esc(nd.about)} <a href="#matariki">Source and other kōrero</a></span>`] : null,
    ['In', 'Matariki · Pleiades (M45)<span class="note">Picked by position, parallax and motion.</span>'],
    m.iau ? [nd ? 'Also known as' : 'Name', esc(shownName(m) !== m.iau ? `${shownName(m)} (IAU name ${m.iau})` : m.iau) + (m.bf ? `<span class="note">${esc(m.bf)}</span>` : '')] : (m.bf ? ['Designation', esc(m.bf)] : null),
    ['Catalogue', [`Gaia DR3 <span class="num">${esc(m.gaia)}</span>`, m.hip ? `HIP <span class="num">${esc(m.hip)}</span>` : '', m.hd ? `HD <span class="num">${esc(m.hd)}</span>` : ''].filter(Boolean).join('<br>')],
    ['Magnitude', `G <span class="num">${fx(m.g)}</span> (Gaia)${m.v != null ? `<br>V <span class="num">${fx(m.v)}</span> (HYG)` : ''}`],
    ['Distance', own
      ? `<span class="num">${ly.toFixed(0)}</span> light-years (<span class="num">${m.d.toFixed(1)}</span> pc)<span class="note">From Gaia DR3 parallax ${fx(m.plx, 3)} ± ${fx(m.plxErr, 3)} mas.</span>`
      : `About <span class="num">444</span> light-years (<span class="num">136.2</span> pc), the cluster distance<span class="note">${why}, so it is drawn at the cluster distance (Melis et al. 2014).</span>`],
    ['Spectral type', m.spect ? `<span class="num">${esc(m.spect)}</span> (HYG)` : 'Not in HYG'],
    ['Colour index', `BP−RP <span class="num">${fx(m.bpRp)}</span>${m.bv != null ? `<br>B−V <span class="num">${fx(m.bv)}</span>` : ''}`],
  ].filter(Boolean);
  return `<p class="kind">A star of Matariki</p><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}
function skyHTML(i) {
  const s = D.sky, d = s.d[i], nv = navOf(s.name[i]);
  const rows = [
    nv ? ['In te reo Māori', `<strong lang="mi">${esc(nv.name)}</strong><span class="note">${esc(nv.en)}. Name as given by Te Ara. <a href="#matariki">Source</a></span>`] : null,
    s.name[i] ? ['IAU name', esc(s.name[i])] : null,
    s.bf[i] ? ['Designation', esc(s.bf[i])] : null,
    ['Catalogue', s.hip[i] ? `HIP <span class="num">${esc(s.hip[i])}</span>` : 'HYG'],
    ['Magnitude', `V <span class="num">${fx(s.mag[i])}</span>`],
    ['Distance', d ? `<span class="num">${(d * LY).toFixed(d * LY < 100 ? 1 : 0)}</span> light-years (<span class="num">${d.toFixed(1)}</span> pc)<span class="note">HYG, mostly from Hipparcos parallaxes.</span>` : 'Unknown or very far; drawn far away'],
    ['Spectral type', s.spect[i] ? `<span class="num">${esc(s.spect[i])}</span>` : '—'],
    ['Colour index', `B−V <span class="num">${fx(s.ci[i])}</span>`],
  ].filter(Boolean);
  return `<p class="kind">A star of the wider sky (HYG)</p><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}
function buildList() {
  // the nine named stars first, in the order the names are usually given, then the next brightest members
  const named = NINE.map(n => D.members.findIndex(m => m.iau === n.iau)).filter(i => i >= 0);
  brightList = named;
  $('star-list').innerHTML = named.map((i, n) => {
    const m = D.members[i], nd = nineOf(m), des = esc(m.bf.split(' · ').pop());
    return `<li><button type="button" data-flat="${i}" data-n="${n}">${nd ? `<span lang="mi">${esc(nd.name)}</span>` : `<span>${esc(shownName(m))}</span>`}<span class="mag">mag ${fx(m.v ?? m.g, 1)}</span><span class="sub">${nd ? esc(nd.shown || m.iau) + ' · ' : ''}${des}</span></button></li>`;
  }).join('');
  $('star-list').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { select(+b.dataset.flat, { focusPanel: true }); } });
}
function markList() { for (const b of $('star-list').querySelectorAll('button')) b.setAttribute('aria-current', String(S.sel != null && +b.dataset.flat === S.sel.flat)); }
function announce(t) { const a = $('announce'); a.textContent = ''; setTimeout(() => { a.textContent = t; }, 30); }

/* ── a shooting star now and then ────────────────────────────────────────── */
let meteor = null, nextMeteor = 9 + Math.random() * 10;
function meteorFrame(time) {
  if (!meteor) {
    if (time < nextMeteor || S.mode !== 'sky' || !sky || (S.tw || 0) > 0.6 || S.fov < 25) return;
    const az = S.az + (Math.random() - 0.5) * S.fov * 1.1, alt = Math.min(70, S.alt + S.fov * (0.05 + Math.random() * 0.3));
    const a = hor2eq(sky, az, alt), ang = (200 + Math.random() * 140) * DEG, len = 7 + Math.random() * 9;
    const b = hor2eq(sky, az + Math.cos(ang) * len / Math.max(0.3, Math.cos(alt * DEG)), Math.max(1, alt + Math.sin(ang) * len));
    meteor = { a, b, t0: time, dur: 0.55 + Math.random() * 0.4 }; G.meteor.visible = true;
  }
  const k = (time - meteor.t0) / meteor.dur;
  if (k >= 1.25) { meteor = null; G.meteor.visible = false; nextMeteor = time + 14 + Math.random() * 22; return; }
  const pos = G.meteor.geometry.getAttribute('position'), col = G.meteor.geometry.getAttribute('color'), n = pos.count;
  for (let i = 0; i < n; i++) {
    const u = Math.min(1, k) - (i / n) * 0.34;                      // head first, the trail behind it
    const v = v3.copy(meteor.a).lerp(meteor.b, Math.max(0, u)).normalize().multiplyScalar(500);
    pos.setXYZ(i, v.x, v.y, v.z);
    const br = u < 0 ? 0 : Math.pow(1 - i / n, 2.2) * Math.sin(Math.PI * Math.min(1, k / 1.25)) * 0.95;
    col.setXYZ(i, br, br * 0.93, br * 0.9);
  }
  pos.needsUpdate = true; col.needsUpdate = true;
}

/* ── kinetic type and parallax ───────────────────────────────────────────── */
// The title's letters rise in once (CSS); the line under it changes every few seconds. Every line is built from the
// page's own state (data counts, the rise time, the place and time chosen), so it stays true as the controls change.
function splitTitle() {
  const h = $('title'); if (!h || h.dataset.split) return;
  const t = h.textContent; h.dataset.split = '1';
  h.innerHTML = [...t].map((c, i) => `<span class="ch" aria-hidden="true" style="--i:${i}">${esc(c)}</span>`).join('');
}
const KIN = { i: -1, t: 0, key: '' };
function kinLines() {
  const m = S.mat, rise = m && m.rise ? fTime.format(m.rise.date) : null, nM = D ? D.members.length : 454;
  if (S.mode === 'sky') {
    const now = m && m.now;
    return [
      esc(S.place.name),
      `${esc(fDate.format(sky ? sky.ms : Date.now()))} · <span class="num">${hhmm(S.minutes)}</span> ${sky ? tzName(sky.ms) : ''}`,
      now && now.altitude > 0 ? `Matariki <span class="num">${now.altitude.toFixed(0)}°</span> up, towards the ${compass(now.azimuth)}` : 'Matariki is below the horizon',
      rise ? `Rises <span class="num">${rise}</span>${m.dawn ? `, dawn twilight <span class="num">${fTime.format(m.dawn.date)}</span>` : ''}` : 'Does not rise on this date',
    ];
  }
  return [
    'Pleiades · M45',
    'About <span class="num">444</span> light-years from the Sun',
    `<span class="num">${nM}</span> stars from Gaia DR3, placed in 3D`,
    rise ? `Rises <span class="num">${rise}</span> over ${esc(S.place.short || S.place.name)}` : 'Drawn live from star catalogues',
  ];
}
function kinStep(force) {
  const box = $('scene-sub'); if (!box) return;
  const lines = kinLines(), key = S.mode;
  if (key !== KIN.key) { KIN.key = key; KIN.i = -1; force = true; }
  KIN.i = (KIN.i + 1) % lines.length;
  const html = lines[KIN.i];
  const old = box.querySelector('.kin-line:not(.out)');
  if (old && old.innerHTML === html && !force) return;
  if (reduced() || STILL != null) { box.innerHTML = `<span class="kin-line">${html}</span>`; return; }
  if (old) { old.classList.remove('in'); old.classList.add('out'); setTimeout(() => old.remove(), 520); }
  const el = document.createElement('span'); el.className = 'kin-line in'; el.innerHTML = html; box.append(el);
}
function kinFrame(now) {
  if (reduced() || STILL != null) { if (KIN.key !== S.mode) kinStep(true); return; }
  if (now - KIN.t > 4200 || KIN.key !== S.mode) { KIN.t = now; kinStep(); }
}
// the gesture hint follows the mode: at the cluster it says how to pull back to Aotearoa
function hintFor(mode) {
  const el = $('hint-text'); if (!el) return;
  const touch = matchMedia('(pointer: coarse)').matches;
  const t = mode === 'sky' ? (touch ? 'Drag to look around · pinch to zoom' : 'Drag to look around · scroll to zoom')
    : (touch ? 'Pinch out to see it rise over Aotearoa' : 'Scroll back to see it rise over Aotearoa');
  if (el.dataset.t === t) return;
  el.dataset.t = t; el.innerHTML = esc(t) + (mode === 'sky' ? '' : '<i aria-hidden="true">↓</i>');
  el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap');
}
// parallax: the words drift a few pixels against the pointer, and lift away as the page scrolls
const PX = { x: 0, y: 0, tx: 0, ty: 0, sy: -1 };
function setupParallax() {
  const stage = document.querySelector('.stage');
  stage.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = stage.getBoundingClientRect(); PX.tx = (e.clientX - r.left) / r.width * 2 - 1; PX.ty = (e.clientY - r.top) / r.height * 2 - 1; });
  stage.addEventListener('pointerleave', () => { PX.tx = 0; PX.ty = 0; });
}
function parallaxFrame() {
  if (reduced()) return;
  const st = document.querySelector('.stage').style;
  PX.x += (PX.tx - PX.x) * 0.06; PX.y += (PX.ty - PX.y) * 0.06;
  st.setProperty('--px', PX.x.toFixed(3)); st.setProperty('--py', PX.y.toFixed(3));
  const sy = Math.min(1, Math.max(0, scrollY / Math.max(1, view.clientHeight)));
  if (Math.abs(sy - PX.sy) > 0.001) { PX.sy = sy; st.setProperty('--sy', sy.toFixed(3)); }
}

/* ── loop ────────────────────────────────────────────────────────────────── */
function hud() {
  const h = $('hud');
  let t;
  if (S.mode === 'sky' && sky) {
    const m = S.mat && S.mat.now;
    t = `${fDate.format(sky.ms)} · ${hhmm(S.minutes)} ${tzName(sky.ms)} · looking ${compassShort(S.az)} ${S.alt.toFixed(0)}° up · field ${S.fov < 10 ? S.fov.toFixed(1) : S.fov.toFixed(0)}°${m ? ` · Matariki ${m.altitude > 0 ? `alt ${m.altitude.toFixed(1)}° az ${m.azimuth.toFixed(1)}°` : 'below the horizon'}` : ''}`;
  } else { const d = camera.position.length(); t = `${d < 0.01 ? (flight && flight.dir < 0 ? 'Home in Aotearoa' : 'Leaving Aotearoa') : `${(d * LY).toFixed(0)} light-years from the Sun (${d.toFixed(1)} pc)`}`; }
  if (h.textContent !== t) h.textContent = t;
}
let lastNow = 0, firstFrame = true, visible = true, frames = 0;
function render() {
  const sp = G.starMat, inSky = (S.fade ?? 1) > 0.001;
  SU.uLimit.value = currentLimit();
  sp.uniforms.uDepth.value = S.depth && S.mode !== 'sky' ? 1 : 0;
  const pxPerDeg = view.clientHeight / camera.fov;
  // the band is made of points: keep them from thinning out as the view narrows
  G.mwMat.uniforms.uFovK.value = Math.min(2.2, Math.max(1, Math.sqrt(pxPerDeg / 15)));
  // nebulosity comes up as you move in, or once you are out at the cluster
  G.neb.material.uniforms.uNeb.value = (inSky && S.mode !== 'flying' ? (0.42 + 0.58 * smooth(22, 120, pxPerDeg)) * smooth(3.5, 5.5, S.skyLimit ?? 6.5) : smooth(60, 20, camera.position.distanceTo(C))) * (SU.uAsm.value > 0.9 ? 1 : 0);
  // diffraction glints only on the few brightest stars in view: the threshold rises as the view narrows
  const zoomBoost = S.mode === 'sky' ? 4.2 * Math.log10(Math.max(1, (portrait() ? 84 : 72) / camera.fov)) : 0;
  sp.uniforms.uSpikeRel.value = inSky && S.mode !== 'space' ? 6.2 + 0.5 * zoomBoost : 8.9;
  // the glow is a soft map: it carries the wide views and steps back as the view narrows, where the points take over
  G.mwGlow.position.copy(camera.position); G.mwGlow.updateMatrixWorld();
  G.mwGlow.material.uniforms.uGlow.value = 0.62 * (1 - 0.85 * smooth(28, 120, pxPerDeg));
  const moonPx = 0.52 * pxPerDeg * 3 * G.dpr;
  G.moon.material.uniforms.uSize.value = Math.max(18 * G.dpr, Math.min(moonPx, 700));
  if (sky) G.moon.material.uniforms.uL.value.copy(sky.sunDir).sub(v3.copy(G.moonPos).normalize()).transformDirection(camera.matrixWorldInverse);
  renderer.setRenderTarget(null);
  if (inSky && sky) {
    // the water's mirror: the same sky, flipped about the horizon, drawn small into a texture
    const keep = [G.water.visible, G.near.visible, G.neb.visible, G.line.visible, G.sun.visible, G.ticks.visible];
    G.water.visible = G.near.visible = G.neb.visible = G.line.visible = G.sun.visible = G.ticks.visible = false;
    SU.uMirror.value = 1; SU.uPx.value = G.dpr * G.rtScale * 1.15; SU.uGain.value = 1.7;
    for (const m of [G.far, G.mid]) m.material.uniforms.uFlip.value = -1;
    renderer.setRenderTarget(G.rt); renderer.render(scene, camera); renderer.setRenderTarget(null);
    SU.uMirror.value = 0; SU.uPx.value = G.dpr; SU.uGain.value = 1;
    for (const m of [G.far, G.mid]) m.material.uniforms.uFlip.value = 1;
    [G.water.visible, G.near.visible, G.neb.visible, G.line.visible, G.sun.visible, G.ticks.visible] = keep;
  }
  renderer.render(scene, camera);
  drawLabels(); hud();
  if (firstFrame) { firstFrame = false; document.body.classList.add('live'); }
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!EMBED) { kinFrame(now); parallaxFrame(); hintFor(S.mode === 'flying' ? 'flying' : S.mode); }
  if (!renderer || !visible) { lastNow = now; return; }
  const dt = Math.min(0.1, (now - lastNow) / 1000 || 0); lastNow = now;
  const still = STILL != null, anim = !reduced() && !still;
  // fill the Milky Way a slice at a time
  if (G.mwGen && G.mwDone < G.mwGen.n) {
    const done = G.mwGen.next(still ? 400 : Math.max(7, dt * 350)),   // a slow device gives each slice longer, so the band still arrives
     filled = G.mwGen.filled, pos = G.mw.geometry.getAttribute('position');
    for (let i = G.mwDone * 3; i < filled * 3; i++) pos.array[i] = G.mwGen.pos[i] * 20000;
    pos.needsUpdate = true; G.mw.geometry.getAttribute('color').needsUpdate = true; G.mw.geometry.getAttribute('aux').needsUpdate = true;
    G.mwDone = filled; G.mw.geometry.setDrawRange(0, filled); needs = true;
    if (done) { G.mwDone = G.mwGen.n; markReady(); }
  }
  if (anim) {
    SU.uTime.value = now / 1000;
    if (!S.intro) SU.uAsm.value = 1;
    if (S.playing && S.mode === 'sky') { S.minutes += dt * 5.5; if (S.minutes >= 452) { S.minutes = 452; stopPlay(); } updateSky(false); }
    if (S.mode === 'space' && S.intro) {
      // the opening: the camera comes in to the cluster as its stars gather, then the slow turn takes over
      const k = Math.min(1, (now - S.intro.t0) / S.intro.ms), e = 1 - Math.pow(1 - k, 3);
      S.r = S.intro.r0 + (nearR() - S.intro.r0) * e; S.th = S.intro.th0 + (0.24 - S.intro.th0) * e;
      SU.uAsm.value = Math.min(1, 0.25 + k * 1.1);
      if (k >= 1) S.intro = null;
    } else if (S.mode === 'space' && S.auto) {
      S.th += dt * 0.14;
      S.ph = 0.08 + Math.sin(now * 0.00022) * 0.14;
    }
    if (S.mode === 'sky' && sky) {
      if (S.scrollT != null) { if (!FLY) { const p = scrollPose(S.scrollT); S.az = p.az; S.alt = p.alt; S.fov = p.fov; } }
      else if (S.auto) {
        S.tourT = (S.tourT + dt / TOUR_S) % 1;
        let p = tourPose(S.tourT);
        if (S.blend) { const k = ease(Math.min(1, (now - S.blend.t0) / 2600)); p = mixPose(S.blend, p, k); if (k >= 1) S.blend = null; }
        S.az = (p.az + 360) % 360; S.alt = p.alt; S.fov = p.fov;
      } else if (glide) {
        const k = Math.min(1, (now - glide.t0) / glide.ms), p = zoomIn(glide.from, glide.to, k);
        S.az = (p.az + 360) % 360; S.alt = p.alt; S.fov = p.fov; if (k >= 1) glide = null;
      }
      meteorFrame(now / 1000);
    }
    needs = true;
  } else { SU.uAsm.value = still && Q.has('asm') ? Math.min(1, Math.max(0, +Q.get('asm') || 0)) : 1; SU.uTwinkle.value = 0; if (still) SU.uTime.value = 12.5; }
  if (FLY && S.scrollT != null && S.flyT !== S.scrollT) { S.flyT = S.scrollT; flyEmbed(S.scrollT); needs = true; }
  if (flight) { flightFrame(now); needs = true; }
  else if (!needs) return;
  if (!flight) {
    if (S.mode === 'sky' && sky) applyPose(skyPose());
    else if (S.mode === 'space') applyPose(orbitPose());
  }
  const t0 = performance.now();
  render();
  needs = false;
  adapt(anim, dt, performance.now() - t0);
}
// adaptive quality: average the frame time over a window; while it runs slow, step the pixel ratio down (never below
// 1), then thin the Milky Way points. It never steps back up, so it cannot oscillate. ?adaptive=0 turns it off.
const ADAPT = Q.get('adaptive') !== '0';
const perf = { n: 0, sum: 0, avg: 0, steps: 0, lastStep: 0, cpu: 0 };
function adapt(anim, dt, cpuMs) {
  perf.cpu = perf.cpu * 0.95 + cpuMs * 0.05;
  if (!anim || !ADAPT || !(dt > 0)) return;
  if (++frames < 20) return;                                       // let loading settle first
  perf.n++; perf.sum += dt;
  if (perf.n < 45) return;
  perf.avg = perf.sum / perf.n; perf.n = 0; perf.sum = 0;
  const now = performance.now();
  if (perf.avg < 0.026 || now - perf.lastStep < 1500) return;
  perf.lastStep = now;
  if (G.dpr > 1.01) {
    G.dpr = Math.max(1, Math.round(G.dpr * 0.82 * 100) / 100); perf.steps++;
    renderer.setPixelRatio(G.dpr); SU.uPx.value = G.dpr; resize();
  } else if (!G.thinned) {
    G.thinned = true; G.mwGen = null; G.mw.geometry.setDrawRange(0, Math.min(G.mwDone, 90000)); G.mwMat.uniforms.uMwAlpha.value *= 1.7; markReady();
  }
}
function orbitTo(th, ph) {
  if (reduced() || !renderer) { S.th = th; S.ph = ph; needs = true; return; }
  const th0 = S.th, ph0 = S.ph, t0 = performance.now();
  const step = now => { const t = Math.min(1, (now - t0) / 1600), e = ease(t); S.th = th0 + (th - th0) * e; S.ph = ph0 + (ph - ph0) * e; needs = true; if (t < 1 && S.mode === 'space') requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
let readySent = false;
function markReady() {
  if (readySent) return; readySent = true;
  window.__sky.ready = true;
  if (EMBED && window.parent !== window) window.parent.postMessage({ type: 'assembl-hero-ready' }, '*');
}

/* ── embed (?embed=hero): the sky only, driven by the parent page's scroll. See landing/EMBED.md ───────────────── */
const ORIGIN_OK = o => { try { const h = new URL(o).hostname; return h === 'assembl.co.nz' || h.endsWith('.assembl.co.nz') || h.endsWith('.pages.dev') || h.endsWith('.assembl-studio.workers.dev') || h === 'localhost' || h === '127.0.0.1'; } catch (e) { return false; } };
function setupEmbed() {
  addEventListener('message', e => {
    if (!ORIGIN_OK(e.origin) || !e.data || e.data.type !== 'assembl-hero-scroll') return;
    const t = Math.min(1, Math.max(0, +e.data.t || 0));
    S.auto = false; S.scrollT = t; needs = true;
    if (reduced() && sky && !FLY) { const p = scrollPose(t); S.az = p.az; S.alt = p.alt; S.fov = p.fov; }
  });
}

/* ── start ───────────────────────────────────────────────────────────────── */
async function start() {
  window.__sky = { S, G, ready: false, select, flyOut, flyHome, finishFlight, closeUp, NINE, NAV, eq2hor, frame: () => sky, stars: () => stars, data: () => D,
    // frame budget, for checks: draw calls, points and triangles in the last frame, pixel ratio, adaptive steps
    R: () => renderer && { calls: renderer.info.render.calls, points: renderer.info.render.points, triangles: renderer.info.render.triangles, dpr: G.dpr, dprMax: G.dprMax, steps: perf.steps, avgMs: Math.round(perf.avg * 1000), cpuMs: +perf.cpu.toFixed(2), bakeMs: G.bakeMs, thinned: !!G.thinned, webgl2: renderer.capabilities.isWebGL2, aa: renderer.getContext().getContextAttributes().antialias } };
  if (!EMBED) { splitTitle(); setupParallax(); }
  setupControls();
  if (EMBED) setupEmbed();
  try {
    D = await (await fetch('/matariki-sky/data/stars.json')).json();
  } catch (e) { $('readout').textContent = 'The star data did not load.'; return; }
  $('n-members').textContent = String(D.members.length);
  $('n-sky').textContent = D.sky.ra.length.toLocaleString('en-NZ');
  stars = [];
  for (const [i, m] of D.members.entries()) {
    const pos = eq(m.ra, m.dec, m.d);
    stars.push({ kind: 'member', i, pos, absMag: m.g - 5 * Math.log10(m.d / 10), rgb: tRGB(bprpT(m.bpRp, m.teff)),
      depthT: m.dSrc === 'gaia' ? Math.min(1, Math.max(0, (m.d - 128) / 18)) : -1 });
  }
  const s = D.sky;
  for (let i = 0; i < s.ra.length; i++) {
    const d = s.d[i] || 3000;
    stars.push({ kind: 'sky', i, pos: eq(s.ra[i], s.dec[i], d), absMag: s.mag[i] - 5 * Math.log10(d / 10), rgb: tRGB(s.ci[i] == null ? 6500 : bvT(s.ci[i])), depthT: -2 });
  }
  buildList();
  const ok = A && build3D();
  if (ok) { makeLabels(); }
  updateSky(true);
  if (ok) { const w = widePose(); S.az = w.az; S.alt = w.alt; S.fov = w.fov; setupPointer(); loadFaint(); }
  else { $('fly').disabled = true; $('mode-space').disabled = true; if (!A) noGL(); }
  if (reduced() || STILL != null) { S.auto = false; }
  // Open on the 3D close-up cluster by default; ?view=sky, ?still=<t>, ?embed=hero, or ?az= open in sky mode
  const q = Q.get('view');
  const wantSky = q === 'sky' || EMBED || STILL != null || Q.has('az');
  if (ok) {
    if (sky) setBasis(sky.zen);
    if (wantSky) {
      setMode('sky');
      if (STILL != null && sky) { const p = EMBED ? scrollPose(STILL) : tourPose(STILL); S.az = (p.az + 360) % 360; S.alt = p.alt; S.fov = p.fov; }
      if (FLY && STILL != null) { S.auto = false; S.scrollT = STILL; }
      for (const k of ['az', 'alt', 'fov']) if (Q.has(k) && isFinite(+Q.get(k))) { S[k] = +Q.get(k); S.auto = false; }
    } else {
      S.r = nearR();
      S.th = q === 'side' ? 70 * DEG : (Q.has('th') && isFinite(+Q.get('th')) ? +Q.get('th') * DEG : 0.24);
      S.ph = 0.08;
      if (q === 'side') S.auto = false;
      finishFlightTo('space');
      // the first frame: further out, coming in close on the cluster as its stars gather
      if (!reduced() && q !== 'side' && !Q.has('th')) { S.intro = { t0: performance.now(), ms: 3600, r0: nearR() * 2.4, th0: S.th + 0.6 }; S.r = S.intro.r0; S.th = S.intro.th0; SU.uAsm.value = 0.25; }
    }
  }
  tourUi();
  if (ok) {
    new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { threshold: 0.01 }).observe(view);
    document.addEventListener('visibilitychange', () => { lastNow = performance.now(); });
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => { if (reduced()) { stopTour(); stopPlay(); } needs = true; });
    requestAnimationFrame(frame);
  }
}
start();
