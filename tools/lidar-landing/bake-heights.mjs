#!/usr/bin/env node
// Step 1 of the LiDAR landing bake: read LINZ's open 1 m LiDAR (bare ground "DEM" and first surface "DSM") over one square of
// Tāmaki Makaurau, with the lab's own LINZ reader (plan-studio/twins/src/twin/linz/ground.js, the code the plan drop page runs in
// the browser), and write the raw heights to a work folder OUTSIDE the repo. pack.py then turns them into the small files the
// landing page loads. Nothing here runs in the site build.
//
//   NODE_USE_ENV_PROXY=1 node tools/lidar-landing/bake-heights.mjs <work dir>
//
// Writes <work>/dem.f32 and <work>/dsm.f32 (float32 little-endian, row by row from the north-west cell, NaN where LINZ has no
// height, e.g. open water), and <work>/heights.json (the window, the map sheets read, and the surveys LINZ names at sample points).
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { readHeights, surveysAt } from "../../plan-studio/twins/src/twin/linz/ground.js";
import { tileAt, fromNZTM } from "../../plan-studio/twins/src/twin/linz/nztm.js";
import { AREA } from "./area.mjs";

const work = resolve(process.argv[2] || "lidar-work");
mkdirSync(work, { recursive: true });
const { e, n, half } = AREA.window;
const out = { window: AREA.window, cell: 1, crs: "EPSG:2193 NZTM2000; heights NZVD2016 (EPSG:7839)", read: new Date().toISOString(), layers: {} };
for (const kind of ["ground", "surface"]) {
  const stats = { requests: 0, bytes: 0, decodeMs: 0 }, t0 = Date.now();
  const g = await readHeights(kind, e, n, half, { stats, ms: 60000 });
  if (!g) throw new Error(`LINZ has no ${kind} sheet over the window`);
  const file = kind === "ground" ? "dem.f32" : "dsm.f32";
  writeFileSync(join(work, file), Buffer.from(g.data.buffer));
  let valid = 0; for (const v of g.data) if (v === v) valid++;
  out.layers[kind] = { file, n: g.n, originE: g.originE, originN: g.originN, files: g.files, cellsWithHeight: valid, requests: stats.requests, mb: +(stats.bytes / 1e6).toFixed(1), seconds: Math.round((Date.now() - t0) / 1000) };
  console.log(kind, g.n, valid, stats.requests, "requests", (stats.bytes / 1e6).toFixed(1), "MB");
}
// which surveys the national model was made from, at each place the page names
out.surveys = {};
for (const [id, p] of Object.entries(AREA.samples)) {
  const sheet = tileAt(p.e, p.n, 50000).name;
  const ll = fromNZTM(p.e, p.n);
  out.surveys[id] = { at: { e: p.e, n: p.n, lat: +ll.lat.toFixed(5), lon: +ll.lon.toFixed(5) } };
  for (const kind of ["ground", "surface"]) {
    try { const s = await surveysAt(kind, sheet, p.e, p.n, { ms: 60000 }); out.surveys[id][kind] = { sheetRecord: s.sheetRecord, sheetUpdated: s.sheetUpdated, tile: s.tile, surveys: s.surveys.map(({ title, licence, licensors, captured, path }) => ({ title, licence, licensors, captured, path })) }; }
    catch (err) { out.surveys[id][kind] = { error: String(err.message || err).slice(0, 160) }; }
  }
}
writeFileSync(join(work, "heights.json"), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out.surveys, null, 1).slice(0, 3000));
