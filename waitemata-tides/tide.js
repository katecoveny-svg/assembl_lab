// Waitematā tides: the data and time maths, with no page or scene code, so it can be checked in Node.
// Source: LINZ tide predictions for Auckland (standard port, station 070), CC BY 4.0, read from data/events.json
// (built from the LINZ CSVs by waitemata-tides-tools/build.py). Times are published in New Zealand local time
// (NZST/NZDT), heights in metres above Auckland chart datum, to one decimal. Published values are never changed here.
// Anything between a high and a low is computed (cosine interpolation) and must be labelled as computed.

export const STATION = {
  id: '070',
  name: 'Auckland',
  // the LINZ CSV header: 36°51'S, 174°46'E
  lat: -(36 + 51 / 60),
  lon: 174 + 46 / 60,
  datum: 'Auckland chart datum',
};
export const ZONE = 'Pacific/Auckland';

/** events.json ({date: [[clock, height, epoch, zone, kind], ...]}) to one sorted list */
export function flatten(days) {
  const out = [];
  for (const date of Object.keys(days).sort()) {
    for (const [clock, height, epoch, zone, kind] of days[date]) {
      out.push({ t: epoch, h: Number(height), height, clock, zone, kind, date });
    }
  }
  out.sort((a, b) => a.t - b.t);
  return out;
}

/** index of the last event at or before t (seconds); -1 before the first */
export function indexAt(events, t) {
  let lo = 0, hi = events.length - 1, ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (events[mid].t <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return ans;
}

/**
 * The computed height at t: a half cosine from the last published high or low to the next one (the usual way to read
 * between published turning points). Returns null outside the published coverage.
 * { h, rising, from, to } where from and to are the published events either side.
 */
export function heightAt(events, t) {
  const i = indexAt(events, t);
  if (i < 0 || i >= events.length - 1) {
    if (i === events.length - 1 && events[i].t === t) return { h: events[i].h, rising: false, from: events[i], to: null, exact: true };
    return null;
  }
  const a = events[i], b = events[i + 1];
  const f = (t - a.t) / (b.t - a.t);
  const h = a.h + (b.h - a.h) * (1 - Math.cos(Math.PI * f)) / 2;
  return { h, rising: b.h > a.h, from: a, to: b, exact: t === a.t };
}

/** the first published event of a kind ('High' or 'Low') after t; null past the coverage */
export function nextOf(events, t, kind) {
  for (let i = Math.max(0, indexAt(events, t)); i < events.length; i++) {
    const e = events[i];
    if (e.t > t && (!kind || e.kind === kind)) return e;
  }
  return null;
}

/** the most recent published high before t */
export function lastHigh(events, t) {
  for (let i = indexAt(events, t); i >= 0; i--) if (events[i].kind === 'High') return events[i];
  return null;
}

// ---- New Zealand time (daylight saving from the browser's own time zone tables) ----
const partsFmt = new Intl.DateTimeFormat('en-NZ', {
  timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
});
/** wall-clock parts in Auckland for t (seconds) */
export function aklParts(t) {
  const p = {};
  for (const x of partsFmt.formatToParts(new Date(t * 1000))) p[x.type] = x.value;
  const hour = Number(p.hour) % 24;
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day), hh: hour, mm: Number(p.minute), ss: Number(p.second) };
}
/** minutes Auckland is ahead of UTC at t: 720 (NZST) or 780 (NZDT) */
export function offsetMinutes(t) {
  const p = aklParts(t);
  return Math.round((Date.UTC(p.y, p.m - 1, p.d, p.hh, p.mm, p.ss) / 1000 - t) / 60);
}
export const zoneName = (t) => (offsetMinutes(t) === 780 ? 'NZDT' : 'NZST');
export const pad = (n) => String(n).padStart(2, '0');
/** 'HH:MM' in Auckland */
export function clockOf(t) { const p = aklParts(t); return pad(p.hh) + ':' + pad(p.mm); }
/** 'YYYY-MM-DD' in Auckland */
export function dateOf(t) { const p = aklParts(t); return p.y + '-' + pad(p.m) + '-' + pad(p.d); }
/** seconds at local midnight that starts the Auckland date 'YYYY-MM-DD' (midnight is never skipped or repeated in NZ) */
export function dayStart(date) {
  const [y, m, d] = date.split('-').map(Number);
  const wall = Date.UTC(y, m - 1, d) / 1000;
  let t = wall - 12 * 3600;
  for (let k = 0; k < 3; k++) t = wall - offsetMinutes(t) * 60;
  return t;
}
export function addDays(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
/** [start, end) seconds of an Auckland day: 23, 24 or 25 hours long */
export function dayRange(date) { return [dayStart(date), dayStart(addDays(date, 1))]; }

const longFmt = new Intl.DateTimeFormat('en-NZ', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const shortFmt = new Intl.DateTimeFormat('en-NZ', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
const noon = (date) => new Date(date + 'T12:00:00Z');
export const longDate = (date) => longFmt.format(noon(date));
export const shortDate = (date) => shortFmt.format(noon(date)).replace(',', '');

// ---- the sun, for light by time of day (a standard low-precision solar position, good to a fraction of a degree) ----
const RAD = Math.PI / 180;
/** { alt, az } in degrees; az from north, clockwise */
export function sunPosition(t, lat = STATION.lat, lon = STATION.lon) {
  const d = t / 86400 + 2440587.5 - 2451545.0;
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const H = ((gmst * 15 + lon) * RAD - ra);
  const la = lat * RAD;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
  return { alt: alt / RAD, az: ((az / RAD) + 360) % 360 };
}

/**
 * The moon, low precision (about a degree): { alt, az, frac } with frac the lit fraction of the disc.
 * Used only for night light in the scene.
 */
export function moonPosition(t, lat = STATION.lat, lon = STATION.lon) {
  const d = t / 86400 + 2440587.5 - 2451545.0;
  const e = 23.4397 * RAD;
  const L = (218.316 + 13.176396 * d) * RAD, M = (134.963 + 13.064993 * d) * RAD, F = (93.272 + 13.229350 * d) * RAD;
  const l = L + 6.289 * RAD * Math.sin(M), b = 5.128 * RAD * Math.sin(F);
  const ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l));
  const dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
  const theta = (280.16 + 360.9856235 * d) * RAD + lon * RAD;
  const H = theta - ra, la = lat * RAD;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
  // lit fraction from the angle between the sun and the moon as seen from the earth
  const g = (357.529 + 0.98560028 * d) * RAD, q = 280.459 + 0.98564736 * d;
  const sl = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD;
  const sra = Math.atan2(Math.cos(e) * Math.sin(sl), Math.cos(sl)), sdec = Math.asin(Math.sin(e) * Math.sin(sl));
  const elong = Math.acos(Math.sin(sdec) * Math.sin(dec) + Math.cos(sdec) * Math.cos(dec) * Math.cos(sra - ra));
  return { alt: alt / RAD, az: ((az / RAD) + 360) % 360, frac: (1 - Math.cos(elong)) / 2 };
}

/** a small summary used by the page: the next high and low after t, and the computed height now */
export function glance(events, t) {
  return { now: heightAt(events, t), high: nextOf(events, t, 'High'), low: nextOf(events, t, 'Low') };
}
