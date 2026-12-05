// A simple NZ pavilion house and a pool for the combined studio.
// Pool sizes, shell prices, finishes, fence rates and consent rates are copied from
// nz-planting-studio/studio-src/src/engine/poolEngine.js (NZ_POOL_PRESETS, POOL_FINISHES,
// FENCE_TYPES, POOL_RATES). Indicative, as in that file.
import * as THREE from 'three';

export const POOL_PRESETS = [
  { id: 'plunge', name: 'Plunge pool', size: '4.5 × 2.5 m', length: 4.5, width: 2.5, depth: 1.35, cost: 68000 },
  { id: 'family_fibreglass', name: 'Family fibreglass', size: '7.5 × 3.7 m', length: 7.5, width: 3.7, depth: 1.45, cost: 94000 },
  { id: 'concrete_arch', name: 'Architectural concrete', size: '8.5 × 4.0 m', length: 8.5, width: 4, depth: 1.52, cost: 138000 },
  { id: 'waiheke_infinity', name: 'Infinity edge', size: '10.0 × 4.0 m', length: 10, width: 4, depth: 1.55, cost: 192000 },
];
export const POOL_FINISHES = [
  { id: 'aqua_quartzon', name: 'Aqua Quartzon plaster', cost: 6500, water: '#2f9fc0', deep: '#14607e' },
  { id: 'basalt_mirror', name: 'Dark basalt mirror', cost: 8500, water: '#24505e', deep: '#0d2a33' },
  { id: 'pacific_mosaic', name: 'Pacific glass mosaic', cost: 22000, water: '#36b4c6', deep: '#127188' },
];
export const FENCE = { name: '12 mm frameless glass and spigots', ratePerM: 460, gateCost: 1850 };
export const CONSENT = { upTo35kL: 3200, over35kL: 4800 };

function battenTexture(base, line) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) { g.fillStyle = line; g.fillRect(x, 0, 4, 256); g.fillStyle = 'rgba(255,255,255,0.04)'; g.fillRect(x + 5, 0, 2, 256); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildHouse({ x = 0, z = -6, y = 0 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const clad = battenTexture('#8a6b52', '#6e533f'); clad.repeat.set(4, 1);
  const wall = new THREE.MeshStandardMaterial({ map: clad, roughness: 0.82 });
  const roof = new THREE.MeshStandardMaterial({ color: '#3a3d3c', roughness: 0.45, metalness: 0.5 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#1c272d', roughness: 0.03, metalness: 0.35, envMapIntensity: 2.6, clearcoat: 1, emissive: new THREE.Color('#f2c98f'), emissiveIntensity: 0.05 });
  const frame = new THREE.MeshStandardMaterial({ color: '#191919', roughness: 0.4, metalness: 0.6 });
  const slab = new THREE.MeshStandardMaterial({ color: '#b9b4aa', roughness: 0.9 });
  const deckTex = battenTexture('#7a5034', '#5b3a26'); deckTex.rotation = Math.PI / 2; deckTex.repeat.set(6, 6);
  const deck = new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.75 });
  const add = (geo, mat, px, py, pz, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const gable = (w, d, h, px, pz) => {
    add(new THREE.BoxGeometry(w, h, d), wall, px, h / 2 + 0.3, pz);
    const s = new THREE.Shape(); s.moveTo(-w / 2 - 0.35, 0); s.lineTo(0, w * 0.32); s.lineTo(w / 2 + 0.35, 0); s.lineTo(w / 2 + 0.2, -0.05); s.lineTo(0, w * 0.32 - 0.12); s.lineTo(-w / 2 - 0.2, -0.05);
    const rg = new THREE.ExtrudeGeometry(s, { depth: d + 0.8, bevelEnabled: false }); rg.translate(0, 0, -(d + 0.8) / 2);
    add(rg, roof, px, h + 0.3, pz);
    const end = new THREE.Shape(); end.moveTo(-w / 2, 0); end.lineTo(0, w * 0.32 - 0.12); end.lineTo(w / 2, 0);
    const eg = new THREE.ShapeGeometry(end); const e1 = add(eg, wall, px, h + 0.3, pz + d / 2 + 0.001); const e2 = add(eg, wall, px, h + 0.3, pz - d / 2 - 0.001); e2.rotation.y = Math.PI;
    // big glazed wall facing the garden (+z)
    add(new THREE.BoxGeometry(w - 1.0, h - 0.6, 0.06), glass, px, (h - 0.6) / 2 + 0.35, pz + d / 2 + 0.03);
    for (let i = 0; i <= 4; i++) add(new THREE.BoxGeometry(0.06, h - 0.55, 0.1), frame, px - (w - 1) / 2 + i * (w - 1) / 4, (h - 0.6) / 2 + 0.35, pz + d / 2 + 0.05);
    add(new THREE.BoxGeometry(w - 0.95, 0.07, 0.12), frame, px, h - 0.22, pz + d / 2 + 0.05);
  };
  add(new THREE.BoxGeometry(17.5, 0.3, 8.6), slab, 0, 0.15, 0);
  gable(6.8, 7.6, 2.9, -4.6, 0);
  gable(6.2, 7.6, 2.7, 4.6, 0);
  // flat link
  add(new THREE.BoxGeometry(2.6, 2.6, 6.2), wall, 0, 1.6, -0.4);
  add(new THREE.BoxGeometry(3.0, 0.18, 6.8), roof, 0, 2.99, -0.4);
  add(new THREE.BoxGeometry(2.2, 2.2, 0.06), glass, 0, 1.45, 2.73);
  // deck facing the garden
  add(new THREE.BoxGeometry(17.5, 0.16, 3.2), deck, 0, 0.22, 5.4);
  return { group: g, footprint: { x0: x - 9, x1: x + 9, z0: z - 4.4, z1: z + 7.1 }, deckM2: 17.5 * 3.2 };
}

export function buildPool(preset, finish, shared) {
  const g = new THREE.Group();
  const L = preset.length, W = preset.width;
  const coping = new THREE.MeshStandardMaterial({ color: '#d8d2c6', roughness: 0.8 });
  const wallM = new THREE.MeshStandardMaterial({ color: finish.deep, roughness: 0.4 });
  const add = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = false; m.receiveShadow = true; g.add(m); return m; };
  // surround paving, coping and a shallow visible inner wall
  const pave = new THREE.MeshStandardMaterial({ color: '#c9c2b4', roughness: 0.85 });
  add(new THREE.BoxGeometry(L + 2.4, 0.12, W + 2.4), pave, 0, 0.06, 0);
  add(new THREE.BoxGeometry(L + 0.5, 0.16, 0.25), coping, 0, 0.12, W / 2 + 0.125); add(new THREE.BoxGeometry(L + 0.5, 0.16, 0.25), coping, 0, 0.12, -W / 2 - 0.125);
  add(new THREE.BoxGeometry(0.25, 0.16, W), coping, L / 2 + 0.125, 0.12, 0); add(new THREE.BoxGeometry(0.25, 0.16, W), coping, -L / 2 - 0.125, 0.12, 0);
  add(new THREE.BoxGeometry(L, 0.02, W), wallM, 0, 0.125, 0);
  const water = new THREE.MeshPhysicalMaterial({ color: finish.water, roughness: 0.05, metalness: 0, transmission: 0, transparent: true, opacity: 0.92, clearcoat: 1, envMapIntensity: 1.3 });
  water.onBeforeCompile = sh => {
    sh.uniforms.uTime = shared.uTime;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec2 q = vViewPosition.xy * 2.2;
        float c = sin(q.x * 3.1 + uTime * 1.3) * sin(q.y * 2.7 - uTime * 1.1) + sin((q.x + q.y) * 4.3 + uTime * 0.9) * 0.5;
        totalEmissiveRadiance += vec3(0.55, 0.8, 0.85) * smoothstep(0.9, 1.5, c) * 0.12;`);
  };
  add(new THREE.PlaneGeometry(L, W).rotateX(-Math.PI / 2), water, 0, 0.15, 0);
  // frameless glass fence
  const gl = new THREE.MeshPhysicalMaterial({ color: '#cfe4e6', roughness: 0.05, transparent: true, opacity: 0.22, metalness: 0.1 });
  const fx = L / 2 + 1.1, fz = W / 2 + 1.1;
  add(new THREE.BoxGeometry(fx * 2, 1.2, 0.02), gl, 0, 0.72, fz); add(new THREE.BoxGeometry(fx * 2, 1.2, 0.02), gl, 0, 0.72, -fz);
  add(new THREE.BoxGeometry(0.02, 1.2, fz * 2), gl, fx, 0.72, 0); add(new THREE.BoxGeometry(0.02, 1.2, fz * 2), gl, -fx, 0.72, 0);
  const fenceM = 2 * (fx * 2 + fz * 2);
  const volL = Math.round(L * W * preset.depth * 1000);
  return { group: g, rect: { hx: fx + 0.2, hz: fz + 0.2 }, fenceM, volL };
}
