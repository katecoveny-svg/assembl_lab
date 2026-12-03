// Reads the Plan Studio -> Landscape & Pool Studio bridge (schema "assembl-site-v1", written by
// plan-studio/js/site-bridge.js). The payload arrives in the URL hash (#site-bridge=<base64 JSON>)
// or, when the page was opened with ?from=plan-studio, from localStorage.
export const SITE_BRIDGE_STORAGE_KEY = 'assembl_plan_studio_site_bridge_v1';

function decodeB64Json(b64) {
  const bin = atob(decodeURIComponent(b64).replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

export function readSiteBridge(loc = window.location) {
  const m = /(?:^#|&)site-bridge=([^&]+)/.exec(loc.hash || '');
  if (m) {
    try { return { payload: decodeB64Json(m[1]), via: 'link' }; } catch (err) { return { error: 'The Plan Studio link could not be read.' }; }
  }
  if (new URLSearchParams(loc.search).get('from') === 'plan-studio') {
    try {
      const raw = localStorage.getItem(SITE_BRIDGE_STORAGE_KEY);
      if (raw) return { payload: JSON.parse(raw), via: 'browser storage' };
    } catch { /* storage blocked */ }
    return { error: 'Plan Studio site not found in this browser.' };
  }
  return null;
}

const finitePair = p => Array.isArray(p) && p.length >= 2 && Number.isFinite(+p[0]) && Number.isFinite(+p[1]) && Math.abs(p[0]) < 60 && Math.abs(p[1]) < 60;

function shoelace(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j].x * ring[i].z - ring[i].x * ring[j].z;
  return Math.abs(a) / 2;
}

// Puts the bridged parcel (and the Plan Studio building as a massing block) on the site.
export function applySiteBridge(payload, { terrainEngine, setHouseNone }) {
  if (!payload || payload.schema !== 'assembl-site-v1') throw new Error('Not an assembl-site-v1 site.');
  const pts = (payload.parcel || []).filter(finitePair);
  if (pts.length < 3) throw new Error('The site has no usable parcel boundary.');
  const ring = pts.map(([x, z]) => ({ x: +x, z: +z }));
  let span = 0;
  for (const p of ring) span = Math.max(span, Math.abs(p.x) * 2, Math.abs(p.z) * 2);
  const area = shoelace(ring);
  // The bridge shrinks parcels wider than 24 m to fit; then the drawn area is not the legal area.
  const scaled = span > 23.9;
  terrainEngine._parcelPolygons = [ring];
  terrainEngine.parcelAreaM2 = Math.round(area);
  terrainEngine.hasRealParcelArea = !!payload.meta?.linzAttached && !scaled;
  const label = payload.meta?.address || payload.meta?.name || 'Plan Studio site';
  terrainEngine.siteLabel = label;

  const h = payload.house;
  let building = false;
  if (h && Array.isArray(h.footprint) && h.footprint.filter(finitePair).length >= 3) {
    const ox = +h.originOffset?.x || 0, oz = +h.originOffset?.z || 0;
    terrainEngine._buildingPolygons = [{
      ring: h.footprint.filter(finitePair).map(([x, z]) => ({ x: +x + ox, z: +z + oz })),
      height: Math.min(6, Math.max(2.4, +h.wallHeightM || 3.2))
    }];
    building = true;
    setHouseNone?.();
  }
  terrainEngine._rebuildParcelMeshes();
  terrainEngine._rebuildBuildingMeshes();
  terrainEngine._notifyChange?.();
  const source = payload.meta?.linzAttached ? 'LINZ parcel' : 'Plan Studio boundary (no LINZ parcel attached)';
  return {
    label,
    areaM2: Math.round(area),
    scaled,
    building,
    summary: `From Plan Studio: ${label} · ${source}${scaled ? ' · scaled to fit, area indicative' : ` · ${Math.round(area)} m²`}${building ? ' · building shown as a massing block' : ''}`
  };
}
