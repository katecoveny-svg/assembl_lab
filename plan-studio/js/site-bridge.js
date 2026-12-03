// 1-click bridge from assembl Plan Studio -> Landscape & Pool Pro (assembl-site-v1)
// Serialises the active Plan Studio model (walls, openings, roof, levels, materials) plus any loaded
// LINZ Primary Parcel polygon into localStorage (`assembl_plan_studio_site_bridge_v1`) and `#site-bridge=`
// base64 URL hash so Landscape & Pool Pro loads the building & parcel directly on arrival.
import { MATERIALS } from "./materials.js";

export const SITE_BRIDGE_STORAGE_KEY = "assembl_plan_studio_site_bridge_v1";
// The merged Landscape & Pool Studio (Studio v9.2 base) reads this bridge on load.
export const LANDSCAPE_POOL_PRO_URL = "/nz-planting-studio/studio-v9.2";

function pointInRing(pt, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi + 1e-12) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function extractLinzParcelMetres(linzData) {
  if (!linzData?.context?.parcels?.features?.length || !linzData?.point) return null;
  const { lat, lon } = linzData.point;
  const xScale = 111320 * Math.cos((lat * Math.PI) / 180);
  const yScale = 111320;
  const features = linzData.context.parcels.features;

  const rings = [];
  for (const f of features) {
    const g = f?.geometry;
    if (!g) continue;
    const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
    for (const poly of polys) {
      const outer = poly?.[0];
      if (Array.isArray(outer) && outer.length >= 4) rings.push({ ring: outer, props: f.properties || {} });
    }
  }
  if (!rings.length) return null;

  // Prefer the parcel ring containing the queried lat/lon point, else nearest centroid.
  let chosen = rings.find((r) => pointInRing([lon, lat], r.ring));
  if (!chosen) {
    let bestD = Infinity;
    for (const r of rings) {
      let sx = 0, sy = 0;
      for (const p of r.ring) { sx += p[0]; sy += p[1]; }
      const cx = sx / r.ring.length, cy = sy / r.ring.length;
      const d = Math.hypot((cx - lon) * xScale, (cy - lat) * yScale);
      if (d < bestD) { bestD = d; chosen = r; }
    }
  }
  if (!chosen) return null;

  // Project lon/lat to local metres (x east, z south = -(lat - lat0)) and strip closing duplicate point.
  const raw = chosen.ring.map(([x, y]) => [(x - lon) * xScale, (lat - y) * yScale]);
  if (raw.length > 3) {
    const first = raw[0], last = raw[raw.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.05) raw.pop();
  }
  if (raw.length < 3) return null;

  // Centre around parcel bounding box and keep within the 3D terrain plate span (max ~24 m) while preserving aspect ratio.
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of raw) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  }
  const cx = (minX + maxX) * 0.5, cz = (minZ + maxZ) * 0.5;
  const span = Math.max(maxX - minX, maxZ - minZ, 1);
  const fit = span > 24 ? 22 / span : 1;
  const parcel = raw.map(([x, z]) => [
    Number(((x - cx) * fit).toFixed(2)),
    Number(((z - cz) * fit).toFixed(2)),
  ]);
  return {
    parcel,
    props: chosen.props,
    point: linzData.point,
    parcelStatus: linzData.context.parcelStatus || "LINZ Primary Parcel",
  };
}

export function buildSiteBridgePayload(P, linzData = null) {
  if (!P || !Array.isArray(P.walls) || !P.walls.length) return null;
  const scaleToM = !P.meta || P.meta.units !== "m" ? 0.001 : 1;
  const candidateWalls = P.walls.filter((w) => !w.kind || w.kind === "ext" || P.walls.length <= 16);

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const w of candidateWalls) {
    if (!w.a || !w.b) continue;
    minX = Math.min(minX, w.a[0] * scaleToM, w.b[0] * scaleToM);
    maxX = Math.max(maxX, w.a[0] * scaleToM, w.b[0] * scaleToM);
    minY = Math.min(minY, w.a[1] * scaleToM, w.b[1] * scaleToM);
    maxY = Math.max(maxY, w.a[1] * scaleToM, w.b[1] * scaleToM);
  }
  if (!Number.isFinite(minX)) return null;

  const spanX = Math.max(2, maxX - minX);
  const spanY = Math.max(2, maxY - minY);
  const fit = Math.max(spanX, spanY) > 15.5 ? 12.5 / Math.max(spanX, spanY) : 1;
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const mapPt = (pt) => [
    Number(((pt[0] * scaleToM - cx) * fit).toFixed(3)),
    Number((-(pt[1] * scaleToM - cy) * fit).toFixed(3)),
  ];

  const extWalls = candidateWalls
    .filter((w) => w.a && w.b && (!w.kind || w.kind === "ext"))
    .map((w) => ({
      id: w.id || "W",
      a: mapPt(w.a),
      b: mapPt(w.b),
      t: Number(Math.max(0.14, (w.t || 190) * scaleToM).toFixed(3)),
      h: Number(Math.min(4.6, Math.max(2.4, (w.h || 3000) * scaleToM)).toFixed(3)),
      kind: w.kind || "ext",
    }));

  const wallIds = new Set(extWalls.map((w) => w.id));
  const openings = (Array.isArray(P.openings) ? P.openings : [])
    .filter((o) => wallIds.has(o.wall))
    .map((o) => ({
      id: o.id || "O",
      wall: o.wall,
      at: Number(((o.at || 0) * scaleToM * fit).toFixed(3)),
      w: Number(Math.max(0.6, (o.w || 1200) * scaleToM * fit).toFixed(3)),
      h: Number(Math.min(3.2, Math.max(0.8, (o.h || 2100) * scaleToM)).toFixed(3)),
      sill: Number(Math.max(0, (o.sill || 0) * scaleToM).toFixed(3)),
      kind: o.kind || "window",
    }));

  const halfW = Number((spanX * fit * 0.5).toFixed(3));
  const halfD = Number((spanY * fit * 0.5).toFixed(3));
  const originZ = Number((-(halfD + 2.4)).toFixed(3));

  const linzParcel = extractLinzParcelMetres(linzData);
  const defaultHalfW = Number(Math.max(8, halfW + 3).toFixed(2));
  const defaultNorth = Number((originZ - halfD - 2.6).toFixed(2));
  const parcel = linzParcel?.parcel || [
    [-defaultHalfW, defaultNorth],
    [defaultHalfW, defaultNorth],
    [defaultHalfW, 11.8],
    [-defaultHalfW, 11.8],
  ];

  const eavesM = P.roof?.eaves ? Math.min(4.6, P.roof.eaves * scaleToM) : 3.2;
  const ridgeM = P.roof?.ridgeH ? Math.min(7.0, P.roof.ridgeH * scaleToM) : eavesM + 1.5;
  const pitchDeg = Math.round((Math.atan2(Math.max(0.4, ridgeM - eavesM), Math.max(2, halfD)) * 180) / Math.PI);
  const floorDatumM = Array.isArray(P.levels) && P.levels.length && typeof P.levels[0].z === "number"
    ? Math.max(0.15, P.levels[0].z * scaleToM + 0.35)
    : 0.38;

  const firstCladding = extWalls.length
    ? MATERIALS[P.walls.find((w) => w.id === extWalls[0].id)?.mat]?.name
    : null;
  const roofMatName = MATERIALS[P.roof?.mat]?.name || "Colorsteel® Maxx — FlaxPod®";
  const rev = P.revisions?.length ? P.revisions[P.revisions.length - 1].rev : "draft";

  const addressLabel = linzParcel
    ? `${P.meta?.address || "Plan Studio Site"} · LINZ (${linzParcel.point.lat.toFixed(5)}, ${linzParcel.point.lon.toFixed(5)})`
    : P.meta?.address || "Imported from Plan Studio · Auckland NZ";

  return {
    schema: "assembl-site-v1",
    source: linzParcel ? "plan-studio-linz-bridge" : "plan-studio-bridge",
    meta: {
      name: P.meta?.name || "Plan Studio Building",
      address: addressLabel,
      client: P.meta?.owner || "",
      zone: linzParcel
        ? "LINZ Primary Parcel · Plan Studio Bridge"
        : "AUP Residential — Plan Studio Import",
      hirbBaseM: 2.5,
      hirbAngleDeg: 45,
      units: "m",
      planStudioNumber: P.meta?.number || "PS-001",
      planStudioRev: rev,
      linzAttached: Boolean(linzParcel),
      linzCoordinates: linzParcel ? linzParcel.point : null,
    },
    slopeDeg: typeof P.slopeDeg === "number" ? Math.max(0, Math.min(14, P.slopeDeg)) : 4,
    parcel,
    house: {
      floorDatumM: Number(floorDatumM.toFixed(2)),
      wallHeightM: Number(eavesM.toFixed(2)),
      roofPitchDeg: Math.max(6, Math.min(32, pitchDeg)),
      roofType: P.roof?.type || "gable",
      roofMat: roofMatName,
      claddingMat: firstCladding || "Plan Studio Massing · Abodo / Plaster",
      originOffset: { x: 0, z: originZ },
      walls: extWalls,
      openings,
      footprint: [
        [-halfW, -halfD],
        [halfW, -halfD],
        [halfW, halfD],
        [-halfW, halfD],
      ],
    },
  };
}

export function encodeSiteBridgeBase64(payload) {
  const json = JSON.stringify(payload);
  return btoa(unescape(encodeURIComponent(json)));
}

export function openInLandscapePoolPro(P, linzData = null, { openWindow = true } = {}) {
  const payload = buildSiteBridgePayload(P, linzData);
  if (!payload) throw new Error("No building geometry is loaded yet.");
  const json = JSON.stringify(payload);
  try {
    window.localStorage?.setItem(SITE_BRIDGE_STORAGE_KEY, json);
  } catch {
    // Private browsing or blocked storage: URL hash carries the payload.
  }
  const encoded = encodeSiteBridgeBase64(payload);
  const hash = encoded.length <= 14000 ? `#site-bridge=${encoded}` : "";
  const url = `${LANDSCAPE_POOL_PRO_URL}?from=plan-studio${hash}`;
  if (openWindow) {
    const win = window.open(url, "_blank", "noopener");
    if (!win) window.location.assign(url);
  }
  return { url, payload, hasLinzParcel: Boolean(payload.meta.linzAttached), viaHash: Boolean(hash) };
}
