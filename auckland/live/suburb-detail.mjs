// assembl lab · Auckland live: on-demand photorealistic suburb detail.
// Streams crisp zoom-17/18 aerial orthophoto tiles draped on LINZ terrain + live 3D LINZ
// NZ Building Outlines (layer 101290 via /api/linz) with pitched NZ roofs, parallax windows,
// real cast shadows, and coastal Pōhutukawa/park trees wherever the camera zooms in across Auckland.
import * as T from 'three';
import { ORIGIN, fromNZTM, toWorld } from './transit.js';

const DEG = Math.PI / 180;
const ESRI_AERIALS = false;
const RAD = 180 / Math.PI;

function lonLatToTile(lon, lat, z) {
  const n = 2 ** z;
  const x = Math.floor(((lon + 180) / 360) * n);
  const latRad = lat * DEG;
  const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
  return [x, y];
}

function tileBoundsLonLat(tx, ty, z) {
  const n = 2 ** z;
  const lonW = (tx / n) * 360 - 180;
  const lonE = ((tx + 1) / n) * 360 - 180;
  const latN = Math.atan(Math.sinh(Math.PI * (1 - (2 * ty) / n))) * RAD;
  const latS = Math.atan(Math.sinh(Math.PI * (1 - (2 * (ty + 1)) / n))) * RAD;
  return { lonW, lonE, latS, latN };
}

function hash2(x, z) {
  const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return h - Math.floor(h);
}

// Fast 2D point-in-polygon check for tree/building clearance
function pointInRing(px, pz, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1];
    const xj = ring[j][0], zj = ring[j][1];
    if (((zi > pz) !== (zj > pz)) && (px < ((xj - xi) * (pz - zi)) / ((zj - zi) || 1e-6) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

// Build a terrain-conformed high-res aerial tile mesh masked cleanly to land (never covering water!)
function buildAerialTileMesh(tx, ty, z, texture, groundAt, isLand) {
  const { lonW, lonE, latS, latN } = tileBoundsLonLat(tx, ty, z);
  const segs = 14;
  const pos = [];
  const uv = [];
  const col = [];
  const idx = [];

  let anyLand = false;
  for (let j = 0; j <= segs; j++) {
    const v = j / segs; // 0 = north (top of tile), 1 = south (bottom)
    const lat = latN + (latS - latN) * v;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const lon = lonW + (lonE - lonW) * u;
      const w = toWorld(lat, lon);
      const land = isLand(w.x, w.z);
      if (land) anyLand = true;
      // Gently tuck water-side vertices below sea level so the crisp Waitematā water stays unobstructed
      const y = land ? groundAt(w.x, w.z) + 0.22 : -1.8;
      pos.push(w.x, y, w.z);
      uv.push(u, 1 - v);
      col.push(1, 1, 1);
    }
  }
  if (!anyLand) return null;

  for (let j = 0; j < segs; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * (segs + 1) + i;
      const b = a + 1;
      const c = a + (segs + 1);
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const mat = new T.MeshStandardMaterial({
    map: texture,
    roughness: 0.90,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.renderOrder = -1;
  mesh.name = `aerial_tile_${z}_${tx}_${ty}`;
  return mesh;
}

// NZ suburban architectural palette (weatherboard, warm plaster, coastal timber, Colorsteel roofs)
const SUBURB_WALLS = [
  '#ebe6dc', '#dfd7ca', '#d2cbc0', '#c7c9c6',
  '#b8a895', '#e5dfd5', '#9da19e', '#c9b8a3'
].map((c) => new T.Color(c));

const SUBURB_ROOFS = [
  '#383d42', '#4c5258', '#5e656b', '#453e38',
  '#7c4c3b', '#626863', '#2f3439', '#6b5a4d'
].map((c) => new T.Color(c));

function buildSuburbBuildingsMesh(features, groundAt, buildingMat) {
  const P = [], N = [], C = [], F = [], I = [];
  let vtx = 0;
  const footprints = [];

  function pushV(x, y, z, nx, ny, nz, col, fu, fv, fz) {
    P.push(x, y, z);
    N.push(nx, ny, nz);
    C.push(col.r, col.g, col.b);
    F.push(fu, fv, fz);
    return vtx++;
  }

  for (const feat of features) {
    const geom = feat?.geometry;
    if (!geom) continue;
    const polys = geom.type === 'Polygon'
      ? [geom.coordinates]
      : geom.type === 'MultiPolygon'
        ? geom.coordinates
        : [];

    for (const poly of polys) {
      const outer = poly?.[0];
      if (!outer || outer.length < 4) continue;

      // Convert WGS84 ring -> local world XZ metres
      const pts = [];
      for (let i = 0; i < outer.length - 1; i++) {
        const [lon, lat] = outer[i];
        const w = toWorld(lat, lon);
        pts.push([w.x, w.z]);
      }
      if (pts.length < 3) continue;

      // Compute signed area & centroid
      let area2 = 0, cx = 0, cz = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        area2 += a[0] * b[1] - b[0] * a[1];
        cx += a[0]; cz += a[1];
      }
      const areaM2 = Math.abs(area2) * 0.5;
      if (areaM2 < 18 || areaM2 > 18000) continue; // skip tiny sheds or bad mega-polygons
      cx /= pts.length; cz /= pts.length;

      // Skip buildings already inside the baked central waterfront core
      if (cx > -2550 && cx < -1120 && cz > -620 && cz < 750) continue;

      footprints.push({ cx, cz, pts });

      const seed = hash2(Math.round(cx), Math.round(cz));
      const props = feat.properties || {};
      const explicitLevels = Number(props['building:levels'] || props.levels || 0);
      const explicitH = Number(props.height || 0);

      // Realistic Auckland coastal suburb heights (single-storey 4.2m, two-storey 7.2m, waterfront apt 10-13m)
      let h = explicitH > 2 ? explicitH
        : explicitLevels > 0 ? explicitLevels * 3.2 + 1.0
        : areaM2 > 420 ? 7.8 + seed * 4.5
        : areaM2 > 185 ? 5.6 + seed * 3.0
        : 3.9 + seed * 2.4;
      h = Math.max(3.4, Math.min(28, h));

      const g = groundAt(cx, cz);
      const y0 = g - 2.2; // extend 2.2m into hillside so slopes never show floating bases
      const y1 = g + h;
      const wallCol = SUBURB_WALLS[Math.floor(seed * 997) % SUBURB_WALLS.length];
      const roofCol = SUBURB_ROOFS[Math.floor(seed * 7919) % SUBURB_ROOFS.length];
      const sgn = area2 > 0 ? 1 : -1;

      // Extruded architectural walls
      const fz = Math.floor(h) + seed * 0.99;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
        if (L < 0.25) continue;
        const nx = (dz / L) * sgn, nz = (-dx / L) * sgn;
        const v0 = pushV(a[0], y0, a[1], nx, 0, nz, wallCol, 0, y0 - g, fz);
        const v1 = pushV(b[0], y0, b[1], nx, 0, nz, wallCol, L, y0 - g, fz);
        const v2 = pushV(b[0], y1, b[1], nx, 0, nz, wallCol, L, h, fz);
        const v3 = pushV(a[0], y1, a[1], nx, 0, nz, wallCol, 0, h, fz);
        if (sgn > 0) I.push(v0, v2, v1, v0, v3, v2);
        else I.push(v0, v1, v2, v0, v2, v3);
      }

      // Roof: pitched hipped/gabled pyramid for typical NZ houses (area < 340 m²), flat parapet roof for commercial/apts
      const pitchH = areaM2 < 340 && pts.length <= 12 ? Math.min(2.6, Math.max(1.1, Math.sqrt(areaM2) * 0.14)) : 0;
      if (pitchH > 0.5) {
        const apexY = y1 + pitchH;
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          const p0 = new T.Vector3(a[0], y1, a[1]);
          const p1 = new T.Vector3(b[0], y1, b[1]);
          const p2 = new T.Vector3(cx, apexY, cz);
          const e1 = p1.clone().sub(p0);
          const e2 = p2.clone().sub(p0);
          const rn = e1.cross(e2).normalize();
          if (rn.y < 0) rn.negate();
          const va = pushV(p0.x, p0.y, p0.z, rn.x, rn.y, rn.z, roofCol, p0.x, p0.z, -1);
          const vb = pushV(p1.x, p1.y, p1.z, rn.x, rn.y, rn.z, roofCol, p1.x, p1.z, -1);
          const vc = pushV(p2.x, p2.y, p2.z, rn.x, rn.y, rn.z, roofCol, p2.x, p2.z, -1);
          if (sgn > 0) I.push(va, vc, vb);
          else I.push(va, vb, vc);
        }
      } else {
        const tri = T.ShapeUtils.triangulateShape(pts.map(([x, z]) => new T.Vector2(x, z)), []);
        const base = vtx;
        for (const [x, z] of pts) pushV(x, y1, z, 0, 1, 0, roofCol, x, z, -1);
        for (const t of tri) {
          const [a, b, c] = t.map((q) => pts[q]);
          const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
          if (up > 0) I.push(base + t[0], base + t[1], base + t[2]);
          else I.push(base + t[0], base + t[2], base + t[1]);
        }
      }
    }
  }

  if (vtx === 0) return { mesh: null, footprints };

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(C, 3));
  geo.setAttribute('facade', new T.Float32BufferAttribute(F, 3));
  geo.setIndex(I);

  const mesh = new T.Mesh(geo, buildingMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'suburb_LINZ_buildings_3d';
  return { mesh, footprints };
}

// Organic multi-crown coastal Auckland trees (Pōhutukawa / Norfolk / reserve foliage)
function buildSuburbTreesGroup(cx, cz, radius, footprints, groundAt, isLand) {
  const group = new T.Group();
  const spots = [];
  const step = 34;

  for (let gx = Math.floor((cx - radius) / step) * step; gx <= cx + radius; gx += step) {
    for (let gz = Math.floor((cz - radius) / step) * step; gz <= cz + radius; gz += step) {
      const h1 = hash2(gx * 0.17, gz * 0.23);
      if (h1 < 0.42) continue;
      const x = gx + (hash2(gx + 3.1, gz) - 0.5) * step * 0.85;
      const z = gz + (hash2(gx, gz + 7.4) - 0.5) * step * 0.85;
      if (Math.hypot(x - cx, z - cz) > radius) continue;
      if (!isLand(x, z)) continue;

      // Prefer coastal edge / reserves and stay clear of every 3D building footprint
      let blocked = false;
      for (const fp of footprints) {
        if (Math.abs(x - fp.cx) < 28 && Math.abs(z - fp.cz) < 28 && pointInRing(x, z, fp.pts)) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      const nearWater = !isLand(x + 28, z) || !isLand(x - 28, z) || !isLand(x, z + 28) || !isLand(x, z - 28);
      if (!nearWater && h1 < 0.72) continue;
      spots.push({ x, z, y: groundAt(x, z), s: 0.78 + hash2(x, z) * 0.72, nearWater });
      if (spots.length >= 95) break;
    }
    if (spots.length >= 95) break;
  }

  if (!spots.length) return null;

  const trunkGeo = new T.CylinderGeometry(0.18, 0.34, 3.2, 6);
  trunkGeo.translate(0, 1.5, 0);
  const trunkMat = new T.MeshStandardMaterial({ color: '#4c3f34', roughness: 0.94 });

  // Sculpted organic irregular crown (multi-lobed icosahedron, zero smooth lollipop spheres)
  const crownGeo = new T.IcosahedronGeometry(2.6, 1);
  const cp = crownGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const vx = cp.getX(i), vy = cp.getY(i), vz = cp.getZ(i);
    const j = 0.78 + 0.36 * Math.sin(vx * 2.1 + vy * 1.7 + vz * 2.5);
    cp.setXYZ(i, vx * 1.22 * j, vy * 0.68 * j, vz * 1.18 * j);
  }
  crownGeo.computeVertexNormals();
  const crownMat = new T.MeshStandardMaterial({ color: '#3b5632', roughness: 0.88, metalness: 0.0 });

  const trunks = new T.InstancedMesh(trunkGeo, trunkMat, spots.length);
  const crowns = new T.InstancedMesh(crownGeo, crownMat, spots.length * 3);
  const dummy = new T.Object3D();
  const col = new T.Color();

  spots.forEach((sp, i) => {
    dummy.position.set(sp.x, sp.y - 0.15, sp.z);
    dummy.rotation.set(0, hash2(sp.x, sp.z) * 6.28, (hash2(sp.z, sp.x) - 0.5) * 0.14);
    dummy.scale.setScalar(sp.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    const offsets = [
      [0, 3.6, 0, 1.0],
      [1.45, 3.1, 0.85, 0.72],
      [-1.35, 3.2, -0.75, 0.76],
    ];
    offsets.forEach(([ox, oy, oz, sc], k) => {
      dummy.position.set(sp.x + ox * sp.s, sp.y + oy * sp.s, sp.z + oz * sp.s);
      dummy.rotation.set(k * 1.1, hash2(sp.x + k, sp.z) * 6.28, k * 0.5);
      dummy.scale.setScalar(sp.s * sc);
      dummy.updateMatrix();
      const idx = i * 3 + k;
      crowns.setMatrixAt(idx, dummy.matrix);
      // Deep coastal olive-green Pōhutukawa foliage with subtle sun-warmed variation
      const shade = sp.nearWater ? 0.92 : 1.05;
      col.setRGB(
        (0.18 + hash2(sp.x + k, sp.z) * 0.09) * shade,
        (0.30 + hash2(sp.z, sp.x + k) * 0.11) * shade,
        (0.14 + hash2(sp.x, sp.z + k) * 0.05) * shade
      );
      crowns.setColorAt(idx, col);
    });
  });

  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.castShadow = true; trunks.receiveShadow = true;
  crowns.castShadow = true; crowns.receiveShadow = true;
  group.add(trunks, crowns);
  return group;
}

export function createSuburbDetailManager(scene, renderer, { groundAt, isLand, buildingMat, phone = false }) {
  const root = new T.Group();
  root.name = 'auckland_live_suburb_detail';
  scene.add(root);

  const aerialGroup = new T.Group();
  const bldgGroup = new T.Group();
  root.add(aerialGroup, bldgGroup);

  const loader = new T.TextureLoader();
  loader.setCrossOrigin('anonymous');

  const aerialTiles = new Map(); // key -> { mesh, lastUsed }
  const bldgCells = new Map();   // key -> { group, lastUsed }
  const inflightAerial = new Set();
  const inflightBldg = new Set();

  const maxAniso = Math.min(phone ? 4 : 12, renderer.capabilities.getMaxAnisotropy());
  let lastCheck = 0;

  function loadAerialTile(tx, ty, z) {
    // Esri World Imagery was used here without the attribution and account its terms require. Removed (Dec 2026):
    // close-up photography now comes only from LINZ / Auckland Council open aerials baked into the ground shader.
    if (!ESRI_AERIALS) return;
    const key = `${z}/${tx}/${ty}`;
    if (aerialTiles.has(key)) {
      aerialTiles.get(key).lastUsed = performance.now();
      return;
    }
    if (inflightAerial.has(key)) return;
    inflightAerial.add(key);

    // Esri World Imagery (high-res Auckland coastal aerial photography, free CORS tiles)
    const url = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${tx}`;
    loader.load(
      url,
      (tex) => {
        inflightAerial.delete(key);
        tex.colorSpace = T.SRGBColorSpace;
        tex.anisotropy = maxAniso;
        tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
        const mesh = buildAerialTileMesh(tx, ty, z, tex, groundAt, isLand);
        if (!mesh) { tex.dispose(); return; }
        aerialGroup.add(mesh);
        aerialTiles.set(key, { mesh, tex, lastUsed: performance.now() });
        pruneAerial();
      },
      undefined,
      () => { inflightAerial.delete(key); }
    );
  }

  function pruneAerial() {
    const cap = phone ? 14 : 32;
    if (aerialTiles.size <= cap) return;
    const entries = [...aerialTiles.entries()].sort((a, b) => a[1].lastUsed - b[1].lastUsed);
    while (entries.length > cap) {
      const [k, item] = entries.shift();
      aerialGroup.remove(item.mesh);
      item.mesh.geometry.dispose();
      item.mesh.material.dispose();
      item.tex.dispose();
      aerialTiles.delete(k);
    }
  }

  async function loadSuburbCell(cx, cz, key) {
    if (bldgCells.has(key)) {
      bldgCells.get(key).lastUsed = performance.now();
      return;
    }
    if (inflightBldg.has(key)) return;
    inflightBldg.add(key);

    try {
      const r = 340;
      const [latS, lonW] = fromNZTM(ORIGIN.E + cx - r, ORIGIN.N - (cz + r));
      const [latN, lonE] = fromNZTM(ORIGIN.E + cx + r, ORIGIN.N - (cz - r));
      const bbox = `${lonW.toFixed(6)},${latS.toFixed(6)},${lonE.toFixed(6)},${latN.toFixed(6)}`;

      let features = [];
      // 1. Primary: Official LINZ NZ Building Outlines (Layer 101290) via /api/linz
      try {
        const res = await fetch(`/api/linz?layer=101290&bbox=${encodeURIComponent(bbox)}&count=240`);
        if (res.ok) {
          const fc = await res.json();
          if (Array.isArray(fc?.features) && fc.features.length) {
            features = fc.features;
          }
        }
      } catch { /* fall through to Overpass */ }

      // 2. Fallback: OpenStreetMap Overpass building footprints if /api/linz unavailable
      if (!features.length) {
        try {
          const q = `[out:json][timeout:10];way["building"](${latS.toFixed(5)},${lonW.toFixed(5)},${latN.toFixed(5)},${lonE.toFixed(5)});out body;>;out skel qt;`;
          const res = await fetch('https://overpass-api.de/api/interpreter', {
            method: 'POST',
            body: 'data=' + encodeURIComponent(q),
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          });
          if (res.ok) {
            const j = await res.json();
            const nodes = new Map();
            for (const el of j.elements || []) if (el.type === 'node') nodes.set(el.id, [el.lon, el.lat]);
            for (const el of j.elements || []) {
              if (el.type !== 'way' || !el.nodes || el.nodes.length < 4) continue;
              const ring = el.nodes.map((id) => nodes.get(id)).filter(Boolean);
              if (ring.length >= 4) {
                features.push({
                  type: 'Feature',
                  geometry: { type: 'Polygon', coordinates: [ring] },
                  properties: el.tags || {},
                });
              }
            }
          }
        } catch { /* silent offline fallback */ }
      }

      const cellGroup = new T.Group();
      const { mesh, footprints } = buildSuburbBuildingsMesh(features, groundAt, buildingMat);
      if (mesh) cellGroup.add(mesh);

      const trees = buildSuburbTreesGroup(cx, cz, r * 0.92, footprints, groundAt, isLand);
      if (trees) cellGroup.add(trees);

      if (cellGroup.children.length) {
        bldgGroup.add(cellGroup);
        bldgCells.set(key, { group: cellGroup, lastUsed: performance.now() });
        pruneCells();
      }
    } finally {
      inflightBldg.delete(key);
    }
  }

  function pruneCells() {
    const cap = phone ? 4 : 10;
    if (bldgCells.size <= cap) return;
    const entries = [...bldgCells.entries()].sort((a, b) => a[1].lastUsed - b[1].lastUsed);
    while (entries.length > cap) {
      const [k, item] = entries.shift();
      bldgGroup.remove(item.group);
      item.group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material && o.material !== buildingMat) o.material.dispose();
      });
      bldgCells.delete(k);
    }
  }

  function update(target, dist, now) {
    // Only stream close-up suburb aerials & 3D buildings when zoomed in (< 2800 m)
    const wantAerial = dist < 2800;
    aerialGroup.visible = wantAerial;
    bldgGroup.visible = dist < 2400;
    if (!wantAerial || now - lastCheck < 450) return;
    lastCheck = now;

    const [lat, lon] = fromNZTM(ORIGIN.E + target.x, ORIGIN.N - target.z);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;

    // Stream crisp z=17 aerial ring (or z=18 ultra-sharp when zoomed < 480 m)
    const z = dist < 480 && !phone ? 18 : 17;
    const [tx, ty] = lonLatToTile(lon, lat, z);
    const rad = phone ? 1 : 1; // 3x3 ring around camera focus
    for (let dx = -rad; dx <= rad; dx++) {
      for (let dy = -rad; dy <= rad; dy++) {
        loadAerialTile(tx + dx, ty + dy, z);
      }
    }

    // Stream live 3D LINZ buildings + coastal trees in 500 m cells outside the baked CBD waterfront
    if (dist < 1850) {
      const cell = 500;
      const gx = Math.round(target.x / cell) * cell;
      const gz = Math.round(target.z / cell) * cell;
      const inBakedCore = gx > -2500 && gx < -1150 && gz > -600 && gz < 700;
      if (!inBakedCore) {
        loadSuburbCell(gx, gz, `${gx}_${gz}`);
      }
    }
  }

  return { update };
}
