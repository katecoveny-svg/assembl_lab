// Regenerated from the live studio-v9.2 bundle (see studio-src/README.md).
import { Box3, BufferGeometry, CylinderGeometry, ExtrudeGeometry, Group, Line, LineBasicMaterial, Mesh, MeshStandardMaterial, PlaneGeometry, Shape, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const NZ_TERRAIN_PRESETS = [{
  id: "maunga",
  name: "Auckland Maunga Terrace",
  subtitle: "Sculptural volcanic terrace with level deck pad",
  lat: -36.85
}, {
  id: "flat",
  name: "Flat Courtyard",
  subtitle: "Level urban NZ courtyard site (0°)",
  lat: -36.85
}, {
  id: "waiheke",
  name: "Waiheke Coastal Hillside",
  subtitle: "Sweeping north-facing coastal slope",
  lat: -36.79
}, {
  id: "otago",
  name: "Central Otago Schist Bank",
  subtitle: "Stepped alpine schist ridge & embankment",
  lat: -45.03
}];
function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - t * 2);
}
function hash2$1(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}
function valueNoise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - fx * 2);
  const uz = fz * fz * (3 - fz * 2);
  const a = hash2$1(ix, iz);
  const b = hash2$1(ix + 1, iz);
  const c = hash2$1(ix, iz + 1);
  const d = hash2$1(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
function fbm2D(x, z) {
  return valueNoise2D(x, z) * 0.6 + valueNoise2D(x * 2.03 + 11.4, z * 2.03 + 7.2) * 0.28 + valueNoise2D(x * 4.1 + 23.1, z * 4.1 + 19.7) * 0.12;
}
function shoelaceAreaM2(ring) {
  if (!ring || ring.length < 3) {
    return 0;
  }
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    sum += (ring[j].x + ring[i].x) * (ring[j].z - ring[i].z);
  }
  return Math.abs(sum * 0.5);
}
function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].x;
    const zi = ring[i].z;
    const xj = ring[j].x;
    const zj = ring[j].z;
    if (zi > z != zj > z && x < (xj - xi) * (z - zi) / (zj - zi + 1e-9) + xi) {
      inside = !inside;
    }
  }
  return inside;
}
class TerrainEngine {
  constructor(scene, terrainSize = 34, segments = 96) {
    this.scene = scene;
    this.terrainSize = terrainSize;
    this.segments = segments;
    this.gridDim = segments + 1;
    this.heights = new Float32Array(this.gridDim * this.gridDim);
    this.currentPresetId = "maunga";
    this.siteLat = -36.85;
    this.siteLon = 174.76;
    this.siteLabel = "Auckland Maunga Terrace (-36.85°S)";
    this.avgSlopeDeg = 0;
    this.maxSlopeDeg = 0;
    this.parcelAreaM2 = null;
    this.hasRealParcelArea = false;
    this.geometry = new PlaneGeometry(terrainSize, terrainSize, segments, segments);
    this.geometry.rotateX(-Math.PI * 0.5);
    this.parcelGroup = new Group();
    this.buildingGroup = new Group();
    this.importedGroup = new Group();
    this.scene.add(this.parcelGroup);
    this.scene.add(this.buildingGroup);
    this.scene.add(this.importedGroup);
    this._parcelPolygons = [];
    this._buildingPolygons = [];
    this._importedItems = [];
    this._gltfLoader = new GLTFLoader();
    this._changeCallbacks = [];
    this.applyPreset("maunga", false);
  }
  onChange(fn) {
    this._changeCallbacks.push(fn);
  }
  _notifyChange() {
    for (const fn of this._changeCallbacks) {
      fn();
    }
  }
  applyPreset(presetId, notify = true) {
    this.currentPresetId = presetId;
    const preset = NZ_TERRAIN_PRESETS.find(p => p.id === presetId) || NZ_TERRAIN_PRESETS[0];
    this.siteLat = preset.lat;
    this.siteLabel = `${preset.name} (${Math.abs(preset.lat).toFixed(2)}°S)`;
    const half = this.terrainSize * 0.5;
    const N2 = this.gridDim;
    for (let iz = 0; iz < N2; iz++) {
      const wz = iz / this.segments * this.terrainSize - half;
      for (let ix = 0; ix < N2; ix++) {
        const wx = ix / this.segments * this.terrainSize - half;
        let h = 0;
        if (presetId === "flat") {
          h = 0;
        } else if (presetId === "maunga") {
          const baseSlope = -wz * 0.045 + wx * 0.032;
          const mound = Math.exp(-((wx - 4.2) * (wx - 4.2) + (wz + 1.2) * (wz + 1.2)) / 42) * 0.68;
          const micro = (fbm2D(wx * 0.09 + 3.1, wz * 0.09 + 1.7) - 0.5) * 0.24;
          h = baseSlope + mound + micro;
          const deckDist = Math.hypot((wx + 6.5) * 0.72, (wz + 7.8) * 1.15);
          const padMask = 1 - smoothstep(3.8, 7.6, deckDist);
          h = h * (1 - padMask * 0.88) + padMask * 0.88 * 0.12;
        } else if (presetId === "waiheke") {
          const slope = -wz * 0.24 + wx * 0.075;
          const ridge = Math.sin(wx * 0.16 + 0.6) * 0.42 + Math.cos(wz * 0.13) * 0.28;
          const detail = (fbm2D(wx * 0.11 + 8.4, wz * 0.11 + 4.2) - 0.5) * 0.52;
          h = slope + ridge + detail + 0.35;
        } else if (presetId === "otago") {
          const raw = -wz * 0.19 + wx * 0.11 + (fbm2D(wx * 0.12 + 15, wz * 0.12 + 2.5) - 0.5) * 0.65;
          const stepSize = 0.85;
          const s = raw / stepSize;
          const fl = Math.floor(s);
          const fr = s - fl;
          h = (fl + smoothstep(0.28, 0.72, fr)) * stepSize * 0.78 + raw * 0.22 + 0.15;
        }
        this.heights[iz * N2 + ix] = h;
      }
    }
    const centerH = this.getHeight(0, 0);
    for (let i = 0; i < this.heights.length; i++) {
      this.heights[i] -= centerH;
    }
    this._commitGeometry();
    if (notify) {
      this._notifyChange();
    }
  }
  getHeight(x, z) {
    const half = this.terrainSize * 0.5;
    const u = Math.max(0, Math.min(1, (x + half) / this.terrainSize));
    const v = Math.max(0, Math.min(1, (z + half) / this.terrainSize));
    const gx = u * this.segments;
    const gz = v * this.segments;
    const x0 = Math.min(this.segments - 1, Math.floor(gx));
    const z0 = Math.min(this.segments - 1, Math.floor(gz));
    const fx = gx - x0;
    const fz = gz - z0;
    const N2 = this.gridDim;
    const h00 = this.heights[z0 * N2 + x0];
    const h10 = this.heights[z0 * N2 + x0 + 1];
    const h01 = this.heights[(z0 + 1) * N2 + x0];
    const h11 = this.heights[(z0 + 1) * N2 + x0 + 1];
    const h0 = h00 + (h10 - h00) * fx;
    const h1 = h01 + (h11 - h01) * fx;
    return h0 + (h1 - h0) * fz;
  }
  getNormal(x, z, target = new Vector3()) {
    const eps = this.terrainSize / this.segments;
    const hL = this.getHeight(x - eps, z);
    const hR = this.getHeight(x + eps, z);
    const hD = this.getHeight(x, z - eps);
    const hU = this.getHeight(x, z + eps);
    return target.set(hL - hR, eps * 2, hD - hU).normalize();
  }
  _commitGeometry() {
    const pos = this.geometry.attributes.position;
    const N2 = this.gridDim;
    const step2 = this.terrainSize / this.segments;
    for (let iz = 0; iz < N2; iz++) {
      for (let ix = 0; ix < N2; ix++) {
        const idx = iz * N2 + ix;
        pos.setY(idx, this.heights[idx]);
      }
    }
    pos.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.geometry.computeBoundingBox();
    this.geometry.computeBoundingSphere();
    let sumSlope = 0;
    let maxSlope = 0;
    let count = 0;
    for (let iz = 1; iz < N2 - 1; iz++) {
      for (let ix = 1; ix < N2 - 1; ix++) {
        const dhdx = (this.heights[iz * N2 + (ix + 1)] - this.heights[iz * N2 + (ix - 1)]) / (step2 * 2);
        const dhdz = (this.heights[(iz + 1) * N2 + ix] - this.heights[(iz - 1) * N2 + ix]) / (step2 * 2);
        const grad = Math.hypot(dhdx, dhdz);
        const deg = Math.atan(grad) * (180 / Math.PI);
        sumSlope += deg;
        if (deg > maxSlope) {
          maxSlope = deg;
        }
        count++;
      }
    }
    this.avgSlopeDeg = count > 0 ? sumSlope / count : 0;
    this.maxSlopeDeg = maxSlope;
    this._rebuildParcelMeshes();
    this._rebuildBuildingMeshes();
    this._regroundImportedModels();
  }
  async loadNZAddress(addressQuery, linzApiKey = "", onStatus = () => {}) {
    const q = (addressQuery || "").trim();
    if (!q) {
      throw new Error("Enter a New Zealand address (e.g. \"28 Ocean View Rd, Waiheke\").");
    }
    onStatus("Geocoding NZ address…");
    const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=nz&limit=1&q=${encodeURIComponent(q)}`;
    const nomResp = await fetch(nomUrl, {
      headers: {
        Accept: "application/json"
      }
    });
    if (!nomResp.ok) {
      throw new Error(`Nominatim geocoder error (${nomResp.status})`);
    }
    const nomData = await nomResp.json();
    if (!nomData || nomData.length === 0) {
      throw new Error("NZ address not found. Try including suburb or city.");
    }
    const lat = parseFloat(nomData[0].lat);
    const lon = parseFloat(nomData[0].lon);
    const displayName = (nomData[0].display_name || q).split(",").slice(0, 2).join(", ");
    this.siteLat = lat;
    this.siteLon = lon;
    this.siteLabel = `${displayName} (${Math.abs(lat).toFixed(2)}°S)`;
    onStatus("Fetching 5×5 NZ elevation DEM…");
    const mPerDegLat = 111320;
    const mPerDegLon = Math.cos(lat * Math.PI / 180) * 111320;
    const halfSpan = this.terrainSize * 0.5;
    const gridN = 5;
    const lats = [];
    const lons = [];
    for (let gz = 0; gz < gridN; gz++) {
      const wz = gz / (gridN - 1) * this.terrainSize - halfSpan;
      const sampleLat = lat - wz / mPerDegLat;
      for (let gx = 0; gx < gridN; gx++) {
        const wx = gx / (gridN - 1) * this.terrainSize - halfSpan;
        const sampleLon = lon + wx / mPerDegLon;
        lats.push(sampleLat.toFixed(6));
        lons.push(sampleLon.toFixed(6));
      }
    }
    const elevUrl = `https://api.open-meteo.com/v1/elevation?latitude=${lats.join(",")}&longitude=${lons.join(",")}`;
    const elevResp = await fetch(elevUrl);
    if (!elevResp.ok) {
      throw new Error(`Open-Meteo Elevation API error (${elevResp.status})`);
    }
    const samples = (await elevResp.json()).elevation || [];
    if (samples.length === 25) {
      const centerElev = samples[12];
      const N2 = this.gridDim;
      for (let iz = 0; iz < N2; iz++) {
        const v = iz / this.segments * (gridN - 1);
        const z0 = Math.min(gridN - 2, Math.floor(v));
        const fz = smoothstep(0, 1, v - z0);
        for (let ix = 0; ix < N2; ix++) {
          const u = ix / this.segments * (gridN - 1);
          const x0 = Math.min(gridN - 2, Math.floor(u));
          const fx = smoothstep(0, 1, u - x0);
          const e00 = samples[z0 * gridN + x0] - centerElev;
          const e10 = samples[z0 * gridN + x0 + 1] - centerElev;
          const e01 = samples[(z0 + 1) * gridN + x0] - centerElev;
          const e11 = samples[(z0 + 1) * gridN + x0 + 1] - centerElev;
          const e0 = e00 + (e10 - e00) * fx;
          const e1 = e01 + (e11 - e01) * fx;
          this.heights[iz * N2 + ix] = e0 + (e1 - e0) * fz;
        }
      }
      this.currentPresetId = "custom-dem";
      this._commitGeometry();
    }
    let linzStatus = "";
    let linzSource = "none";
    const key = (linzApiKey || "").trim();
    try {
      onStatus("Querying LINZ Parcels (50772) & Buildings (101290)…");
      const linzRes = await this._fetchLINZWFS(lat, lon, key);
      linzSource = linzRes.source;
      const areaNote = this.hasRealParcelArea && this.parcelAreaM2 ? ` · Parcel ${Math.round(this.parcelAreaM2)} m²` : "";
      if (linzRes.source === "cloudflare") {
        linzStatus = `Live LINZ Parcel + Buildings via Cloudflare${areaNote}`;
      } else if (linzRes.source === "direct") {
        linzStatus = `LINZ: ${linzRes.parcels} parcel${linzRes.parcels === 1 ? "" : "s"}, ${linzRes.buildings} building${linzRes.buildings === 1 ? "" : "s"}${areaNote}`;
      } else {
        linzStatus = "Elevation loaded — add LINZ key or deploy on Cloudflare";
      }
      onStatus(linzStatus);
    } catch (err) {
      console.warn("LINZ WFS fetch warning:", err);
      linzStatus = "Elevation loaded — add LINZ key or deploy on Cloudflare";
      onStatus(linzStatus);
    }
    this._notifyChange();
    return {
      lat: lat,
      lon: lon,
      label: this.siteLabel,
      avgSlopeDeg: this.avgSlopeDeg,
      maxSlopeDeg: this.maxSlopeDeg,
      parcelAreaM2: this.parcelAreaM2,
      linzSource: linzSource,
      linzStatus: linzStatus,
      summary: `${displayName} (${this.avgSlopeDeg.toFixed(1)}° avg slope) · ${linzStatus}`
    };
  }
  async fetchNZAddressSite(query, linzApiKey = "", onStatus = () => {}) {
    return this.loadNZAddress(query, linzApiKey, onStatus);
  }
  async _fetchLINZWFS(lat, lon, apiKey = "") {
    const mPerDegLon = Math.cos(lat * Math.PI / 180) * 111320;
    const pad = this.terrainSize * 0.55;
    const dLat = pad / 111320;
    const dLon = pad / mPerDegLon;
    const bbox = `${(lon - dLon).toFixed(6)},${(lat - dLat).toFixed(6)},${(lon + dLon).toFixed(6)},${(lat + dLat).toFixed(6)},EPSG:4326`;
    const isHttp = typeof window !== "undefined" && window.location && (window.location.protocol === "http:" || window.location.protocol === "https:");
    let parcelGeo = null;
    let bldgGeo = null;
    let source = "none";
    if (isHttp) {
      try {
        const [pResp, bResp] = await Promise.allSettled([fetch(`/api/linz?layer=50772&bbox=${encodeURIComponent(bbox)}`), fetch(`/api/linz?layer=101290&bbox=${encodeURIComponent(bbox)}`)]);
        let proxySucceeded = false;
        if (pResp.status === "fulfilled" && pResp.value.ok && (pResp.value.headers.get("content-type") || "").includes("json")) {
          parcelGeo = await pResp.value.json();
          proxySucceeded = true;
        }
        if (bResp.status === "fulfilled" && bResp.value.ok && (bResp.value.headers.get("content-type") || "").includes("json")) {
          bldgGeo = await bResp.value.json();
          proxySucceeded = true;
        }
        if (proxySucceeded) {
          source = "cloudflare";
        }
      } catch {}
    }
    const key = (apiKey || "").trim();
    if (source === "none" && key) {
      const base = `https://data.linz.govt.nz/services;key=${encodeURIComponent(key)}/wfs?service=WFS&version=2.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:4326&bbox=${bbox}`;
      const [parcelResp, bldgResp] = await Promise.allSettled([fetch(`${base}&typeNames=layer-50772&count=8`), fetch(`${base}&typeNames=layer-101290&count=12`)]);
      let directSucceeded = false;
      if (parcelResp.status === "fulfilled" && parcelResp.value.ok) {
        parcelGeo = await parcelResp.value.json();
        directSucceeded = true;
      }
      if (bldgResp.status === "fulfilled" && bldgResp.value.ok) {
        bldgGeo = await bldgResp.value.json();
        directSucceeded = true;
      }
      if (directSucceeded) {
        source = "direct";
      }
    }
    this._parcelPolygons = [];
    this._buildingPolygons = [];
    if (parcelGeo) {
      const extracted = this._extractRingsWithMetaFromGeoJSON(parcelGeo, {
        originLon: lon,
        originLat: lat,
        isWGS84: true
      });
      for (const item of extracted) {
        this._parcelPolygons.push(item.ring);
      }
      if (extracted.length > 0) {
        let primary = extracted.find(item => pointInRing(0, 0, item.ring)) || extracted[0];
        const legalArea = primary.calcArea && primary.calcArea > 20 ? primary.calcArea : shoelaceAreaM2(primary.ring);
        if (legalArea > 20) {
          this.parcelAreaM2 = Math.round(legalArea);
          this.hasRealParcelArea = true;
        }
      }
    }
    if (bldgGeo) {
      const rings = this._extractRingsFromGeoJSON(bldgGeo, {
        originLon: lon,
        originLat: lat,
        isWGS84: true
      });
      for (const ring of rings) {
        this._buildingPolygons.push({
          ring: ring,
          height: 3.4
        });
      }
    }
    this._rebuildParcelMeshes();
    this._rebuildBuildingMeshes();
    return {
      parcels: this._parcelPolygons.length,
      buildings: this._buildingPolygons.length,
      parcelAreaM2: this.parcelAreaM2,
      source: source
    };
  }
  importGeoJSON(geojsonText) {
    const geo = typeof geojsonText == "string" ? JSON.parse(geojsonText) : geojsonText;
    const rawItems = [];
    const collectCoords = (geom, props = {}) => {
      if (!geom) {
        return;
      }
      const calcArea = props && (Number(props.calc_area) || Number(props.area) || Number(props.AREA) || 0);
      if (geom.type === "Polygon" && geom.coordinates && geom.coordinates[0]) {
        rawItems.push({
          coords: geom.coordinates[0],
          calcArea: calcArea
        });
      } else if (geom.type === "MultiPolygon" && geom.coordinates) {
        for (const poly of geom.coordinates) {
          if (poly[0]) {
            rawItems.push({
              coords: poly[0],
              calcArea: calcArea
            });
          }
        }
      } else if (geom.type === "LineString" && geom.coordinates) {
        rawItems.push({
          coords: geom.coordinates,
          calcArea: calcArea
        });
      }
    };
    if (geo.type === "FeatureCollection" && Array.isArray(geo.features)) {
      for (const f of geo.features) {
        collectCoords(f.geometry, f.properties || {});
      }
    } else if (geo.type === "Feature") {
      collectCoords(geo.geometry, geo.properties || {});
    } else {
      collectCoords(geo, {});
    }
    if (rawItems.length === 0) {
      throw new Error("No Polygon or LineString features found in GeoJSON.");
    }
    const rawRings = rawItems.map(it => it.coords);
    const samplePt = rawRings[0][0];
    const isNZTM = Math.abs(samplePt[0]) > 180 || Math.abs(samplePt[1]) > 90;
    let sumX = 0;
    let sumY = 0;
    let totalPts = 0;
    for (const r of rawRings) {
      for (const pt of r) {
        sumX += pt[0];
        sumY += pt[1];
        totalPts++;
      }
    }
    const cx = sumX / totalPts;
    const cy = sumY / totalPts;
    const mPerDegLat = 111320;
    const mPerDegLon = isNZTM ? 1 : Math.cos(cy * Math.PI / 180) * 111320;
    const unscaledRings = rawRings.map(r => r.map(pt => isNZTM ? {
      x: pt[0] - cx,
      z: -(pt[1] - cy)
    } : {
      x: (pt[0] - cx) * mPerDegLon,
      z: -(pt[1] - cy) * mPerDegLat
    }));
    const primaryMeta = rawItems[0];
    const computedArea = shoelaceAreaM2(unscaledRings[0]);
    const legalArea = primaryMeta.calcArea && primaryMeta.calcArea > 20 ? primaryMeta.calcArea : computedArea;
    if (legalArea > 20) {
      this.parcelAreaM2 = Math.round(legalArea);
      this.hasRealParcelArea = true;
    }
    let maxExtent = 0;
    for (const r of unscaledRings) {
      for (const p of r) {
        maxExtent = Math.max(maxExtent, Math.abs(p.x), Math.abs(p.z));
      }
    }
    const maxAllowed = this.terrainSize * 0.45;
    let scale2 = 1;
    let localRings = unscaledRings;
    if (maxExtent > maxAllowed && maxExtent > 0.01) {
      scale2 = maxAllowed / maxExtent;
      localRings = unscaledRings.map(r => r.map(p => ({
        x: p.x * scale2,
        z: p.z * scale2
      })));
    }
    this._parcelPolygons = localRings;
    this._rebuildParcelMeshes();
    this._notifyChange();
    return {
      count: localRings.length,
      crs: isNZTM ? "NZTM2000 (EPSG:2193)" : "WGS84 (EPSG:4326)",
      parcelAreaM2: this.parcelAreaM2,
      scaled: scale2 < 0.999 ? scale2 : 1
    };
  }
  _extractRingsWithMetaFromGeoJSON(geo, {
    originLon: originLon,
    originLat: originLat,
    isWGS84: isWGS84
  }) {
    const items = [];
    const mPerDegLon = Math.cos(originLat * Math.PI / 180) * 111320;
    const project = pt => isWGS84 ? {
      x: (pt[0] - originLon) * mPerDegLon,
      z: -(pt[1] - originLat) * 111320
    } : {
      x: pt[0] - originLon,
      z: -(pt[1] - originLat)
    };
    const features = geo.type === "FeatureCollection" ? geo.features || [] : [geo];
    for (const f of features) {
      const g = f.geometry || f;
      const props = f.properties || {};
      const calcArea = Number(props.calc_area) || Number(props.area) || 0;
      if (g) {
        if (g.type === "Polygon" && g.coordinates[0]) {
          items.push({
            ring: g.coordinates[0].map(project),
            calcArea: calcArea
          });
        } else if (g.type === "MultiPolygon") {
          for (const poly of g.coordinates) {
            if (poly[0]) {
              items.push({
                ring: poly[0].map(project),
                calcArea: calcArea
              });
            }
          }
        }
      }
    }
    return items;
  }
  _extractRingsFromGeoJSON(geo, opts) {
    return this._extractRingsWithMetaFromGeoJSON(geo, opts).map(i => i.ring);
  }
  _rebuildParcelMeshes() {
    while (this.parcelGroup.children.length) {
      const c = this.parcelGroup.children.pop();
      if (c.geometry) {
        c.geometry.dispose();
      }
      if (c.material) {
        c.material.dispose();
      }
    }
    if (this._parcelPolygons.length === 0) {
      return;
    }
    const lineMat = new LineBasicMaterial({
      color: 16498468
    });
    const postGeom = new CylinderGeometry(0.055, 0.055, 0.55, 8);
    const postMat = new MeshStandardMaterial({
      color: 16096779,
      emissive: 7877903,
      emissiveIntensity: 0.35,
      roughness: 0.4
    });
    for (const ring of this._parcelPolygons) {
      if (ring.length < 2) {
        continue;
      }
      const pts3 = [];
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        const segLen = Math.hypot(b.x - a.x, b.z - a.z);
        const steps = Math.max(2, Math.min(24, Math.ceil(segLen / 0.8)));
        for (let s = 0; s < steps; s++) {
          const t = s / steps;
          const wx = a.x + (b.x - a.x) * t;
          const wz = a.z + (b.z - a.z) * t;
          const wy = this.getHeight(wx, wz) + 0.08;
          pts3.push(new Vector3(wx, wy, wz));
        }
        if (Math.abs(a.x) <= this.terrainSize * 0.52 && Math.abs(a.z) <= this.terrainSize * 0.52) {
          const peg = new Mesh(postGeom, postMat);
          peg.position.set(a.x, this.getHeight(a.x, a.z) + 0.24, a.z);
          this.parcelGroup.add(peg);
        }
      }
      if (pts3.length >= 2) {
        pts3.push(pts3[0].clone());
        const geom = new BufferGeometry().setFromPoints(pts3);
        this.parcelGroup.add(new Line(geom, lineMat));
      }
    }
  }
  _rebuildBuildingMeshes() {
    while (this.buildingGroup.children.length) {
      const c = this.buildingGroup.children.pop();
      if (c.geometry) {
        c.geometry.dispose();
      }
      if (c.material) {
        c.material.dispose();
      }
    }
    if (this._buildingPolygons.length === 0) {
      return;
    }
    const wallMat = new MeshStandardMaterial({
      color: 14212320,
      roughness: 0.82,
      metalness: 0.04,
      transparent: true,
      opacity: 0.9
    });
    for (const b of this._buildingPolygons) {
      const ring = b.ring;
      if (ring.length < 3) {
        continue;
      }
      let minH = Infinity;
      for (const p of ring) {
        minH = Math.min(minH, this.getHeight(p.x, p.z));
      }
      const shape = new Shape();
      shape.moveTo(ring[0].x, -ring[0].z);
      for (let i = 1; i < ring.length; i++) {
        shape.lineTo(ring[i].x, -ring[i].z);
      }
      shape.closePath();
      const extrudeGeo = new ExtrudeGeometry(shape, {
        depth: b.height + 0.6,
        bevelEnabled: false
      });
      extrudeGeo.rotateX(-Math.PI * 0.5);
      const mesh = new Mesh(extrudeGeo, wallMat);
      mesh.position.y = minH - 0.5;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.buildingGroup.add(mesh);
    }
  }
  importGLBArrayBuffer(arrayBuffer, filename = "model.glb", targetX = 0, targetZ = 0) {
    return new Promise((resolve, reject) => {
      this._gltfLoader.parse(arrayBuffer, "", gltf => {
        const root = gltf.scene || gltf.scenes[0];
        if (!root) {
          reject(new Error("GLB contains no scene."));
          return;
        }
        const box = new Box3().setFromObject(root);
        const size = new Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z);
        if (maxDim > 18) {
          root.scale.multiplyScalar(10 / maxDim);
        }
        root.updateMatrixWorld(true);
        const baseOffsetY = -new Box3().setFromObject(root).min.y;
        root.traverse(child => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        const ty = this.getHeight(targetX, targetZ);
        root.position.set(targetX, ty + baseOffsetY - 0.02, targetZ);
        this.importedGroup.add(root);
        this._importedItems.push({
          obj: root,
          x: targetX,
          z: targetZ,
          baseOffsetY: baseOffsetY
        });
        resolve({
          filename: filename,
          size: size
        });
      }, err => {
        reject(err || new Error("Failed to parse GLB file."));
      });
    });
  }
  _regroundImportedModels() {
    for (const item of this._importedItems) {
      const ty = this.getHeight(item.x, item.z);
      item.obj.position.y = ty + item.baseOffsetY - 0.02;
    }
  }
  clearOverlays() {
    this._parcelPolygons = [];
    this._buildingPolygons = [];
    this.parcelAreaM2 = null;
    this.hasRealParcelArea = false;
    this._rebuildParcelMeshes();
    this._rebuildBuildingMeshes();
    while (this.importedGroup.children.length) {
      this.importedGroup.remove(this.importedGroup.children[0]);
    }
    this._importedItems = [];
    this._notifyChange();
  }
}

export { NZ_TERRAIN_PRESETS, TerrainEngine };
