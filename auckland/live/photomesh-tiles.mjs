// assembl lab · Auckland live: Photorealistic 3D Tiles streaming layer (Google Map Tiles API via 3d-tiles-renderer).
// Aligns WGS84 ECEF photogrammetric 3D tiles directly onto Auckland Live's local NZTM2000 Y-up frame
// (X = East, Y = Up above NZVD2016, Z = -North) with NZGeoid2016 undulation (+34.2 m in Auckland)
// and upgrades unlit photogrammetry meshes so they respond naturally to Auckland's real sun & sky.

import * as T from 'three';
import { ORIGIN, fromNZTM } from './transit.js';

// No API key ever lives in this file, the URL or browser storage: every request goes through /api/google-tiles.
// NZGeoid2016 undulation in Auckland (~+34.2 m above WGS84 ellipsoid) so harbour sea level sits flush at y = 0.
const AUCKLAND_GEOID_OFFSET_M = 34.2;

const WGS84_A = 6378137.0;
const WGS84_E2 = 0.0066943799901413165;

function geodeticToECEF(latDeg, lonDeg, hEllipsoid) {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const sinLat = Math.sin(lat), cosLat = Math.cos(lat);
  const sinLon = Math.sin(lon), cosLon = Math.cos(lon);
  const N = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinLat * sinLat);
  return new T.Vector3(
    (N + hEllipsoid) * cosLat * cosLon,
    (N + hEllipsoid) * cosLat * sinLon,
    (N * (1 - WGS84_E2) + hEllipsoid) * sinLat
  );
}

// Builds the exact 4x4 matrix converting WGS84 ECEF coordinates into Auckland Live's local frame:
//   X = East, Y = Up (NZVD2016), Z = -North
function buildECEFToAucklandMatrix(geoidOffset = AUCKLAND_GEOID_OFFSET_M) {
  const [latDeg, lonDeg] = fromNZTM(ORIGIN.E, ORIGIN.N);
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const sinLat = Math.sin(lat), cosLat = Math.cos(lat);
  const sinLon = Math.sin(lon), cosLon = Math.cos(lon);

  const east = new T.Vector3(-sinLon, cosLon, 0);
  const north = new T.Vector3(-sinLat * cosLon, -sinLat * sinLon, cosLat);
  const up = new T.Vector3(cosLat * cosLon, cosLat * sinLon, sinLat);
  const south = north.clone().negate(); // Three.js +Z = South (since north is -Z)

  const originECEF = geodeticToECEF(latDeg, lonDeg, geoidOffset);

  // Rotation rows: [east; up; south]
  const rot = new T.Matrix4().set(
    east.x, east.y, east.z, 0,
    up.x, up.y, up.z, 0,
    south.x, south.y, south.z, 0,
    0, 0, 0, 1
  );
  const trans = new T.Matrix4().makeTranslation(-originECEF.x, -originECEF.y, -originECEF.z);
  return rot.multiply(trans);
}

// Google's tiles are baked photographs (glTF KHR_materials_unlit, so three.js builds MeshBasicMaterial) and their
// meshes carry only position + uv: no normals. The old code swapped them for MeshStandardMaterial "to respond to the
// sun", but a lit material with no normals shades every pixel black. That made the whole city black (found 9 Dec 2026).
// So we keep the unlit material as Google ships it. toneMapped is off so the photograph is not dimmed by the scene's
// AgX tone mapping; fog stays on so distant tiles melt into the same haze as our own city.
function prepareTileMaterials(scene) {
  scene.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m.isMeshBasicMaterial) { m.toneMapped = false; m.fog = true; }
      else if (m.isMeshStandardMaterial && !obj.geometry?.attributes?.normal) {
        // Never let a lit material draw a mesh that has no normals (it would be black).
        const basic = new T.MeshBasicMaterial({ map: m.map, color: m.color ? m.color.clone() : 0xffffff, side: m.side, toneMapped: false });
        m.dispose();
        obj.material = Array.isArray(obj.material) ? mats.map((x) => (x === m ? basic : x)) : basic;
      }
    }
    obj.receiveShadow = false;
  });
}

export async function checkCloudflareTilesProxy(timeoutMs = 15000) {
  try {
    const r = await fetch('/api/google-tiles?status=1', { cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) });
    if (!r.ok) return { configured: false };
    return await r.json();
  } catch {
    return { configured: false };
  }
}

export function createPhotoMeshController({ scene, camera, renderer, onAttribution, onStatus }) {
  const wrapper = new T.Group();
  wrapper.name = 'google_photorealistic_3d_tiles';
  wrapper.matrixAutoUpdate = false;
  wrapper.matrix.copy(buildECEFToAucklandMatrix());
  wrapper.matrixWorldNeedsUpdate = true;
  wrapper.visible = false;
  scene.add(wrapper);

  let tiles = null;
  let active = false;
  let lastAttr = '';
  // Google's data attributions: each loaded tile's glTF carries asset.copyright ("Data SIO, NOAA; Maxar ..."). Google's policy
  // wants the strings from the tiles in view, de-duplicated and sorted by how often they occur, shown beside the Google logo.
  // 3d-tiles-renderer's own GoogleCloudAuthPlugin does this, but it insists on holding the API key in the browser, so we
  // do the same counting here (same rules) and keep the key on the server.
  let credits = {};
  function adjustCredits(line, add) {
    for (const t0 of String(line || '').split(';')) {
      const t = t0.trim(); if (!t) continue;
      credits[t] = (credits[t] || 0) + (add ? 1 : -1);
      if (credits[t] <= 0) delete credits[t];
    }
  }
  function attributionText() {
    return Object.entries(credits).sort((a, b) => b[1] - a[1]).map(([t]) => t).join('; ');
  }
  let dracoLoader = null;

  async function ensureDracoLoader() {
    if (dracoLoader) return dracoLoader;
    try {
      const mod = await import('three/addons/loaders/DRACOLoader.js');
      dracoLoader = new mod.DRACOLoader();
    } catch {
      const mod = await import('https://esm.sh/three@0.170.0/examples/jsm/loaders/DRACOLoader.js?external=three');
      dracoLoader = new mod.DRACOLoader();
    }
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    return dracoLoader;
  }

  // Resolves only once Google's tiles are really drawn (at least `minVisible` tiles in view), so the caller can keep the
  // free city on screen until then. Rejects (and cleans up) on a root-tileset error or after `timeoutMs`.
  let readyResolve = null, readyReject = null, readyNeed = 2, readySince = 0;
  function settle(err) {
    const [res, rej] = [readyResolve, readyReject]; readyResolve = readyReject = null;
    if (err) { disable(); rej?.(err); } else res?.();
  }

  async function enable({ timeoutMs = 25000, minVisible = 2 } = {}) {
    disable();
    readyNeed = minVisible; readySince = performance.now();
    const ready = new Promise((res, rej) => { readyResolve = res; readyReject = rej; });
    ready.catch(() => {}); // the real awaiter below sees it; this just stops an unhandled-rejection warning if load() throws first
    const timer = setTimeout(() => settle(Object.assign(new Error(`Google 3D tiles did not draw within ${Math.round(timeoutMs / 1000)} s`), { reason: 'timeout' })), timeoutMs);
    try { await load(); await ready; }
    catch (e) { disable(); throw e; }
    finally { clearTimeout(timer); }
    wrapper.visible = true;
    onStatus?.('Photo 3D streaming · Google 3D Tiles');
  }

  async function load() {
    onStatus?.('Connecting to Google Photorealistic 3D Tiles…');

    const rootUrl = '/api/google-tiles/v1/3dtiles/root.json';

    const [tilesMod, draco] = await Promise.all([
      import('https://esm.sh/3d-tiles-renderer@0.4.11?external=three'),
      ensureDracoLoader()
    ]);

    const { TilesRenderer } = tilesMod;
    tiles = new TilesRenderer(rootUrl);
    if (new URLSearchParams(location.search).has('debug')) window.__aklTiles = tiles;

    // Attach Draco decoder for compressed Google 3D Tiles glTF meshes
    if (tiles.manager) {
      const gltfMod = await import('three/addons/loaders/GLTFLoader.js').catch(() => null);
      if (gltfMod?.GLTFLoader) {
        const loader = new gltfMod.GLTFLoader(tiles.manager);
        loader.setDRACOLoader(draco);
        tiles.manager.addHandler(/\.(gltf|glb)(\?|$)/i, loader); // tile URLs carry ?session=, so no bare $
      }
    }

    // Google hands out a session token once (in the root's child URL); every later tile request must carry it, or
    // Google answers 400. Carry it forward on our relay URLs. The session is not a secret; the key stays on the server.
    let session = '';
    tiles.preprocessURL = (uri) => {
      const u = new URL(uri, location.origin);
      if (u.origin !== location.origin || !u.pathname.startsWith('/api/google-tiles/')) return uri;
      const s = u.searchParams.get('session');
      if (s) session = s; else if (session && !u.pathname.endsWith('/root.json')) u.searchParams.set('session', session);
      return u.pathname + u.search;
    };

    tiles.errorTarget = 8; // Crisp photogrammetry detail without overloading mobile GPUs
    tiles.maxDepth = 22;
    tiles.setCamera(camera);
    tiles.setResolutionFromRenderer(camera, renderer);

    tiles.addEventListener('load-model', (e) => {
      if (e && e.scene) prepareTileMaterials(e.scene);
    });
    tiles.addEventListener('tile-visibility-change', (e) => adjustCredits(e.tile?.cached?.metadata?.asset?.copyright, !!e.visible));
    tiles.addEventListener('load-error', (e) => {
      console.warn('3D Tiles load warning:', e?.error || e);
      if (e?.tile == null) settle(Object.assign(new Error('Google 3D tileset could not be loaded'), { reason: 'root' })); // the root tileset itself failed
    });

    wrapper.add(tiles.group);
    wrapper.visible = false; // stays hidden until tiles are really drawn, so nothing covers the free city meanwhile
    active = true;
  }

  function disable() {
    if (readyReject) { const rej = readyReject; readyResolve = readyReject = null; rej(Object.assign(new Error('Google 3D tiles switched off'), { reason: 'disabled' })); }
    active = false;
    wrapper.visible = false;
    if (tiles) {
      try { wrapper.remove(tiles.group); } catch {}
      try { tiles.dispose(); } catch {}
      tiles = null;
    }
    lastAttr = ''; credits = {};
    onAttribution?.('');
  }

  // Tiles the camera can really see: loaded, in view, small enough, and inside the camera's far plane. The first tiles to
  // become "visible" are Earth-sized hulls thousands of km away that the 160 km far plane clips, so counting every visible tile
  // would reveal Google over the open-data city while nothing of Google is drawn (seen in testing, 9 Dec 2026).
  const _sph = new T.Sphere(), _cam = new T.Vector3(), _inv = new T.Matrix4();
  function drawableTiles() {
    if (!tiles?.visibleTiles?.size) return 0;
    _inv.copy(tiles.group.matrixWorld).invert(); _cam.copy(camera.position).applyMatrix4(_inv);
    let n = 0;
    for (const t of tiles.visibleTiles) {
      const bv = t.cached?.boundingVolume; if (!bv || !t.cached.scene) continue;
      bv.getSphere(_sph);
      if (_sph.radius < camera.far * 0.5 && _sph.distanceToPoint(_cam) < camera.far * 0.95) n++;
    }
    return n;
  }

  function update() {
    if (!active || !tiles) return;
    tiles.setResolutionFromRenderer(camera, renderer);
    camera.updateMatrixWorld();
    tiles.update();
    // Reveal once tiles are really drawn AND mostly loaded (so we never swap a good city for a blurry coarse hull), or after a
    // 12 s grace with whatever is drawn, since it only sharpens from there.
    if (readyResolve && drawableTiles() >= readyNeed &&
        (tiles.loadProgress >= 0.85 || performance.now() - readySince > 12000)) settle();

    const text = attributionText();
    if (text !== lastAttr) { lastAttr = text; onAttribution?.(text); }
  }

  return {
    enable,
    disable,
    update,
    isActive: () => active,
    setGeoidOffset: (m) => {
      wrapper.matrix.copy(buildECEFToAucklandMatrix(m));
      wrapper.matrixWorldNeedsUpdate = true;
    },
    dispose: disable
  };
}
