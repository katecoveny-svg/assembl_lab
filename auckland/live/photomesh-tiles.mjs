// assembl lab · Auckland live: Photorealistic 3D Tiles streaming layer (Google Map Tiles API via 3d-tiles-renderer).
// Aligns WGS84 ECEF photogrammetric 3D tiles directly onto Auckland Live's local NZTM2000 Y-up frame
// (X = East, Y = Up above NZVD2016, Z = -North) with NZGeoid2016 undulation (+34.2 m in Auckland)
// and upgrades unlit photogrammetry meshes so they respond naturally to Auckland's real sun & sky.

import * as T from 'three';
import { ORIGIN, fromNZTM } from './transit.js';

const STORAGE_KEY = 'assembl_google_tiles_key';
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

// Relight unlit photogrammetry meshes so buildings respond to Auckland's live sun, shadows & golden hour
function upgradeTileMaterials(scene) {
  scene.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const upgraded = mats.map((m) => {
      if (m.isMeshBasicMaterial && m.map) {
        const std = new T.MeshStandardMaterial({
          map: m.map,
          color: m.color ? m.color.clone() : new T.Color(0xffffff),
          roughness: 0.90,
          metalness: 0.02,
          side: m.side
        });
        m.dispose();
        return std;
      }
      if (m.isMeshStandardMaterial) {
        m.roughness = Math.max(0.75, m.roughness ?? 0.9);
        m.metalness = Math.min(0.1, m.metalness ?? 0.02);
      }
      return m;
    });
    obj.material = Array.isArray(obj.material) ? upgraded : upgraded[0];
    obj.receiveShadow = true;
  });
}

export async function checkCloudflareTilesProxy() {
  try {
    const r = await fetch('/api/google-tiles?status=1', { cache: 'no-store' });
    if (!r.ok) return { configured: false };
    return await r.json();
  } catch {
    return { configured: false };
  }
}

export function getSavedGoogleTilesKey() {
  const qKey = new URLSearchParams(location.search).get('gkey');
  if (qKey && qKey.trim()) return qKey.trim();
  try { return (localStorage.getItem(STORAGE_KEY) || '').trim(); } catch { return ''; }
}

export function saveGoogleTilesKey(key) {
  try {
    if (key && key.trim()) localStorage.setItem(STORAGE_KEY, key.trim());
    else localStorage.removeItem(STORAGE_KEY);
  } catch {}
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

  async function enable({ useProxy = false, apiKey = '' } = {}) {
    disable();
    onStatus?.('Connecting to Google Photorealistic 3D Tiles…');

    const rootUrl = useProxy
      ? '/api/google-tiles?path=/v1/3dtiles/root.json'
      : `https://tile.googleapis.com/v1/3dtiles/root.json?key=${encodeURIComponent(apiKey)}`;

    const [tilesMod, draco] = await Promise.all([
      import('https://esm.sh/3d-tiles-renderer@0.4.11?external=three'),
      ensureDracoLoader()
    ]);

    const { TilesRenderer } = tilesMod;
    tiles = new TilesRenderer(rootUrl);

    // Attach Draco decoder for compressed Google 3D Tiles glTF meshes
    if (tiles.manager) {
      const gltfMod = await import('three/addons/loaders/GLTFLoader.js').catch(() => null);
      if (gltfMod?.GLTFLoader) {
        const loader = new gltfMod.GLTFLoader(tiles.manager);
        loader.setDRACOLoader(draco);
        tiles.manager.addHandler(/\.(gltf|glb)$/i, loader);
      }
    }

    // If calling Google directly with a user-supplied browser key, propagate ?key= onto sub-requests
    if (!useProxy && apiKey) {
      tiles.preprocessURL = (uri) => {
        const u = new URL(uri, 'https://tile.googleapis.com');
        if (!u.searchParams.has('key')) u.searchParams.set('key', apiKey);
        return u.toString();
      };
    }

    tiles.errorTarget = 8; // Crisp photogrammetry detail without overloading mobile GPUs
    tiles.maxDepth = 22;
    tiles.setCamera(camera);
    tiles.setResolutionFromRenderer(camera, renderer);

    tiles.addEventListener('load-model', (e) => {
      if (e && e.scene) upgradeTileMaterials(e.scene);
    });
    tiles.addEventListener('load-error', (e) => {
      console.warn('3D Tiles load warning:', e?.error || e);
    });

    wrapper.add(tiles.group);
    wrapper.visible = true;
    active = true;
    onStatus?.('Photo 3D streaming · Google 3D Tiles');
  }

  function disable() {
    active = false;
    wrapper.visible = false;
    if (tiles) {
      try { wrapper.remove(tiles.group); } catch {}
      try { tiles.dispose(); } catch {}
      tiles = null;
    }
    lastAttr = '';
    onAttribution?.('');
  }

  function update() {
    if (!active || !tiles) return;
    tiles.setResolutionFromRenderer(camera, renderer);
    camera.updateMatrixWorld();
    tiles.update();

    if (typeof tiles.getAttributions === 'function') {
      const attrs = [];
      tiles.getAttributions(attrs);
      const text = attrs.map((a) => a?.value || '').filter(Boolean).join(' · ');
      if (text !== lastAttr) {
        lastAttr = text;
        onAttribution?.(text || '© Google');
      }
    }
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
