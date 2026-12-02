#!/usr/bin/env node
// Step 3 of the LiDAR landing bake: add latitude and longitude to every place in landing/meta.json, and the LiDAR survey LINZ's
// own records name at the tree and the city (ground.js readLayer: the survey whose own file has the same height at the point).
//   NODE_USE_ENV_PROXY=1 node tools/lidar-landing/annotate.mjs landing/meta.json
import { readFileSync, writeFileSync } from "node:fs";
import { fromNZTM } from "../../plan-studio/twins/src/twin/linz/nztm.js";
import { readLayer } from "../../plan-studio/twins/src/twin/linz/ground.js";
const file = process.argv[2] || "landing/meta.json";
const m = JSON.parse(readFileSync(file, "utf8"));
for (const p of Object.values(m.places)) { const { lat, lon } = fromNZTM(p.e, p.n); p.lat = +lat.toFixed(5); p.lon = +lon.toFixed(5); }
m.surveyAt = {};
for (const id of ["tree", "city", "harbour"]) {
  const p = m.places[id]; m.surveyAt[id] = {};
  for (const kind of ["surface", "ground"]) {
    const r = await readLayer(kind, { lat: p.lat, lon: p.lon, radius: 20, ms: 60000 });
    const s = r.values?.survey; m.surveyAt[id][kind] = s?.title ? { title: s.title, captured: s.captured, licensors: s.licensors, path: s.path, identified: s.identified } : { status: r.status, identified: s?.identified ?? null };
  }
}
writeFileSync(file, JSON.stringify(m, null, 1));
console.log(JSON.stringify(m.surveyAt.tree));
