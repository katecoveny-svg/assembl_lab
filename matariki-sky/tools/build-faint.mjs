#!/usr/bin/env node
// Builds matariki-sky/data/faint.bin: the fainter real stars (magnitude 6.5 to 9.0) from the HYG database v4.4
// (David Nash, astronexus, https://codeberg.org/astronexus/hyg, CC BY-SA 4.0). The derived file is shared under
// CC BY-SA 4.0 too. The brighter stars (to 6.5) are already in stars.json (scripts/build-matariki-sky-data.py).
//   zcat hyg_v44.csv.gz | node matariki-sky/tools/build-faint.mjs matariki-sky/data/faint.bin
// Layout: 6 bytes a star, little-endian: uint16 RA (0..65535 = 0..360°), int16 Dec (±32767 = ±90°),
// uint8 magnitude (0..255 = 6.5..9.0), uint8 colour index B−V (0..255 = −0.5..2.5; 255 also means unknown → 0.6).
// Positions are J2000, with no proper motion applied.
import { writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
const out = process.argv[2];
const rows = [];
let head = null;
for await (const line of createInterface({ input: process.stdin })) {
  const c = line.split(',');
  if (!head) { head = Object.fromEntries(c.map((k, i) => [k.replace(/"/g, ''), i])); continue; }
  const mag = +c[head.mag], ra = +c[head.ra] * 15, dec = +c[head.dec];
  if (!(mag > 6.5 && mag <= 9.0) || !Number.isFinite(ra) || !Number.isFinite(dec) || c[head.dist] === '0.0') continue;
  const ci = c[head.ci] === '' ? 0.6 : +c[head.ci];
  rows.push([ra, dec, mag, ci]);
}
rows.sort((a, b) => a[2] - b[2]);   // brightest first, so a phone can stop early
const buf = Buffer.alloc(rows.length * 6);
rows.forEach(([ra, dec, mag, ci], i) => {
  buf.writeUInt16LE(Math.min(65535, Math.round(ra / 360 * 65536) % 65536), i * 6);
  buf.writeInt16LE(Math.round(dec / 90 * 32767), i * 6 + 2);
  buf.writeUInt8(Math.round((mag - 6.5) / 2.5 * 255), i * 6 + 4);
  buf.writeUInt8(Math.max(0, Math.min(255, Math.round((ci + 0.5) / 3 * 255))), i * 6 + 5);
});
writeFileSync(out, buf);
console.log(rows.length, 'stars,', buf.length, 'bytes');
