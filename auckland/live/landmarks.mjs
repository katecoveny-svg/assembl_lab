// assembl lab · Auckland live: landmark models for the open-data city (Harbour Bridge, Sky Tower).
// These are simplified 3D models built in code (Kate's "Auckland Live Landmarks" prototype, 3 Dec 2026), not photographs,
// scans or surveys. They are placed at mapped positions and real overall sizes, and hidden whenever Google's
// photorealistic tiles are drawn so the two cities never double up. See SOURCE.md → "Landmark models".
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

import { LANDMARKS } from './landmarks-data.mjs';
export { LANDMARKS, bridgeDeckAt } from './landmarks-data.mjs';

export function createLandmarks(scene, { groundAt, phone = false, base = new URL('./data/landmarks/', import.meta.url).href } = {}) {
  const group = new T.Group(); group.name = 'landmark_models_not_photographs';
  scene.add(group);
  const stats = { loaded: [], failed: [], triangles: 0, meshes: 0 };
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const place = (key, gltf) => {
    const spec = LANDMARKS[key], root = gltf.scene;
    root.name = spec.name;
    const y = key === 'bridge' ? 0 : groundAt(spec.x, spec.z); // the bridge stands in the harbour (sea level 0); the tower on its ground
    root.position.set(spec.x, y, spec.z); root.rotation.y = spec.rotY;
    stats.baseY = { ...stats.baseY, [key]: +y.toFixed(1) };
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = key === 'skytower' || !phone; o.receiveShadow = !phone;
      const m = o.material;
      if (m) {
        m.envMapIntensity = 0.9; if (/beacon/i.test(m.name)) m.emissiveIntensity = 1.6;
        // the prototype's pale steel washes out in the city's haze; the real bridge reads as mid-grey from the shore
        if (key === 'bridge') m.color.multiplyScalar(/steel|clipon/i.test(m.name) ? 0.5 : /pier/i.test(m.name) ? 0.8 : 1);
      }
      const g = o.geometry; stats.triangles += (g.index ? g.index.count : g.attributes.position.count) / 3; stats.meshes++;
    });
    group.add(root); stats.loaded.push(key);
  };
  const ready = Promise.all(Object.keys(LANDMARKS).map((key) => loader.loadAsync(base + LANDMARKS[key].file)
    .then((g) => place(key, g), (e) => { stats.failed.push(key); console.warn('Landmark model unavailable:', key, e?.message || e); })));
  return { group, ready, stats, has: (key) => stats.loaded.includes(key) };
}
