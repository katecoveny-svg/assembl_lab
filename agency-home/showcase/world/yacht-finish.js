// Chapter 2: the configurator beat. The option lists are copied from the lab's yacht configurator
// (architecture/yacht-configurator.html, its hull gelcoat, boot stripe and teak arrays); that page is one bundled file,
// so its data is copied here rather than imported. They dress the homepage's own Aotearoa 64 (hero/scene.js
// buildLuxuryMotorYacht), whose materials house-kit.js exposes.
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';

export const HULLS = [
  { id: 'white', name: 'Whisper White', hex: '#F0EFEA', metallic: 0.25 },
  { id: 'navy', name: 'Waitematā Navy', hex: '#102740', metallic: 0.72 },
  { id: 'champagne', name: 'Metallic Champagne', hex: '#B8A68E', metallic: 0.78 },
  { id: 'charcoal', name: 'Charcoal Slate', hex: '#262B32', metallic: 0.74 },
  { id: 'silver', name: 'Riviera Silver', hex: '#A5B0BA', metallic: 0.85 },
];
export const STRIPES = [
  { id: 'silver', name: 'Silver Mist', hex: '#D2D8DE' },
  { id: 'gold', name: 'Gold Leaf', hex: '#CFA458' },
  { id: 'red', name: 'Signal Red', hex: '#B42E2A' },
  { id: 'teal', name: 'Waitematā Teal', hex: '#247E88' },
  { id: 'obsidian', name: 'Obsidian Black', hex: '#181A1E' },
];
export const TEAKS = [
  { id: 'aged', name: 'Natural Aged', hex: '#B4A18B' },
  { id: 'honey', name: 'Warm Honey', hex: '#C68A4E' },
  { id: 'oiled', name: 'Dark Oiled', hex: '#7D4F2D' },
];
// the order the beat shows them in: each step is a whole configuration (hull, stripe, teak)
export const STEPS = [
  { hull: 0, stripe: 1, teak: 1 },
  { hull: 1, stripe: 0, teak: 0 },
  { hull: 2, stripe: 4, teak: 2 },
  { hull: 3, stripe: 3, teak: 1 },
  { hull: 4, stripe: 2, teak: 0 },
];

const ca = new THREE.Color(), cb = new THREE.Color();
const lerpHex = (out, a, b, t) => out.copy(ca.set(a)).lerp(cb.set(b), t);

// q: 0..1 through the beat. Each step holds, then blends quickly into the next, so every finish is seen whole.
export function finishAt(q) {
  const n = STEPS.length, x = Math.min(n - 1, Math.max(0, q * (n - 1) * 1.08 - 0.04));
  const i = Math.min(n - 2, Math.floor(x)), f = x - i;
  const t = Math.min(1, Math.max(0, (f - 0.62) / 0.3)), e = t * t * (3 - 2 * t);
  return { a: STEPS[i], b: STEPS[i + 1], e, shown: e < 0.5 ? STEPS[i] : STEPS[i + 1] };
}

export function applyFinish(mats, st) {
  if (!mats) return;
  const { a, b, e } = st;
  const ha = HULLS[a.hull], hb = HULLS[b.hull];
  lerpHex(mats.hullNavy.color, ha.hex, hb.hex, e);
  mats.hullNavy.metalness = 0.04 + 0.26 * (ha.metallic + (hb.metallic - ha.metallic) * e);   // gelcoat: mostly paint under the clear coat
  lerpHex(mats.champagneAccent.color, STRIPES[a.stripe].hex, STRIPES[b.stripe].hex, e);
  lerpHex(mats.teakMat.color, TEAKS[a.teak].hex, TEAKS[b.teak].hex, e);
}

export const label = (st) => `Hull gelcoat · ${HULLS[st.shown.hull].name}`;
