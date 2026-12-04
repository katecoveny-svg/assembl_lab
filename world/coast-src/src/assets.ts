import * as THREE from 'three';
// Kate's lab textures (agency-home/pavilion/assets on origin/main), loaded from the same site.
export const ASSETS = '/agency-home/pavilion/assets/';
const L = new THREE.TextureLoader();
export function tex(name: string, rx = 1, ry = 1, srgb = true) {
  const t = L.load(ASSETS + name);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
