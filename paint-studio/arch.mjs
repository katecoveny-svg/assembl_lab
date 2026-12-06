// Building pieces for the architecture studio.
// Rates (installed, per m², indicative) are copied from architecture/cladding-stone-studio.html
// (ratePerSqm). Fitting prices are copied from nz-planting-studio/studio-src/src/engine/gardenProps.js.
// Where the lab has no rate, rate is null and the page says "no rate yet".
import * as THREE from 'three';

export const CLADDING = [
  { id: 'cedar-shakes', name: 'Western red cedar', swatch: '#9D623C', rate: 195, src: 'Cladding and stone studio', look: 'vertical', base: '#9a6a48', line: '#7a4f33' },
  { id: 'abodo-battens', name: 'Abodo Vulcan battens', swatch: '#9B754E', rate: 245, src: 'Cladding and stone studio', look: 'battens', base: '#a07a54', line: '#6f5236' },
  { id: 'otago-schist', name: 'Otago schist veneer', swatch: '#77746B', rate: 480, src: 'Cladding and stone studio (dry-stack)', look: 'stone', base: '#7a776e', line: '#5b5952' },
  { id: 'weatherboard', name: 'Painted weatherboard', swatch: '#ECE8E0', rate: null, src: 'No rate in the lab price book', look: 'board', base: '#ece8e0', line: '#cfc9bd' },
];
export const ROOFING = [
  { id: 'standing-seam', name: 'Standing seam Colorsteel', swatch: '#303230', rate: 165, src: 'Cladding and stone studio', color: '#34373a' },
  { id: 'slate-terracotta', name: 'Slate and clay tiles', swatch: '#464C52', rate: 220, src: 'Cladding and stone studio', color: '#4a4f55' },
];
export const FITTINGS = [
  { id: 'pergola', name: 'Opening louvre pergola', swatch: '#3a3a3a', price: 18500 },
  { id: 'fireplace', name: 'Outdoor fireplace', swatch: '#9e9d97', price: 6900 },
  { id: 'bollard', name: 'Warm garden bollard light', swatch: '#f2c98f', price: 195 },
  { id: 'planter', name: 'Macrocarpa herb planter', swatch: '#7a5c3c', price: 420 },
];
const STOREY = 2.8, GLASS_H = 2.3;

const texCache = {};
function cladTex(c) {
  if (texCache[c.id]) return texCache[c.id];
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
  g.fillStyle = c.base; g.fillRect(0, 0, 256, 256);
  let s = 3; const R = () => ((s = s * 16807 % 2147483647) / 2147483647);
  if (c.look === 'vertical' || c.look === 'battens') for (let x = 0; x < 256; x += c.look === 'battens' ? 12 : 20) { g.fillStyle = c.line; g.fillRect(x, 0, c.look === 'battens' ? 4 : 2, 256); g.fillStyle = `rgba(255,255,255,${0.04 + R() * 0.05})`; g.fillRect(x + 5, 0, 6, 256); }
  if (c.look === 'board') for (let y = 0; y < 256; y += 16) { g.fillStyle = c.line; g.fillRect(0, y, 256, 2); }
  if (c.look === 'stone') for (let y = 0; y < 256; y += 14) for (let x = -(y % 28); x < 256;) { const w = 18 + R() * 30; g.fillStyle = `hsl(40,${4 + R() * 6}%,${36 + R() * 16}%)`; g.fillRect(x + 1, y + 1, w - 2, 12); x += w; }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (texCache[c.id] = t);
}
const glassMat = new THREE.MeshPhysicalMaterial({ color: '#1c272d', roughness: 0.03, metalness: 0.35, envMapIntensity: 2.6, clearcoat: 1, emissive: new THREE.Color('#f2c98f'), emissiveIntensity: 0.05 });
const frameMat = new THREE.MeshStandardMaterial({ color: '#1b1b1b', roughness: 0.4, metalness: 0.6 });
const slabMat = new THREE.MeshStandardMaterial({ color: '#b9b4aa', roughness: 0.9 });

function mesh(geo, mat, x, y, z) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; }

export function buildModule(m, st) {
  const g = new THREE.Group();
  const w = m.x1 - m.x0, d = m.z1 - m.z0, cx = (m.x0 + m.x1) / 2, cz = (m.z0 + m.z1) / 2;
  const y0 = st.groundY(cx, cz) + 0.3, H = STOREY * m.storeys;
  const c = CLADDING.find(x => x.id === m.clad) || CLADDING[0];
  const tx = cladTex(c).clone(); tx.needsUpdate = true; tx.repeat.set(Math.max(1, (w + d) / 3), Math.max(1, H / 3));
  const wallMat = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.85 });
  g.add(mesh(new THREE.BoxGeometry(w + 0.4, 0.3, d + 0.4), slabMat, cx, y0 - 0.15, cz));
  g.add(mesh(new THREE.BoxGeometry(w, H, d), wallMat, cx, y0 + H / 2, cz));
  // glazing: each glazed face gets a glass wall with mullions, on every storey
  const faces = { s: [cx, cz + d / 2 + 0.03, w, 0], n: [cx, cz - d / 2 - 0.03, w, Math.PI], e: [cx + w / 2 + 0.03, cz, d, Math.PI / 2], w: [cx - w / 2 - 0.03, cz, d, -Math.PI / 2] };
  for (const [f, on] of Object.entries(m.glaze || {})) {
    if (!on) continue; const [fx, fz, len, ry] = faces[f];
    for (let k = 0; k < m.storeys; k++) {
      const yy = y0 + k * STOREY + GLASS_H / 2 + 0.15, gl = len * 0.82;
      const pane = mesh(new THREE.BoxGeometry(gl, GLASS_H, 0.05), glassMat, fx, yy, fz); pane.rotation.y = ry; g.add(pane);
      const n = Math.max(2, Math.round(gl / 1.4));
      for (let i = 0; i <= n; i++) { const off = -gl / 2 + i * gl / n; const mu = mesh(new THREE.BoxGeometry(0.06, GLASS_H + 0.05, 0.09), frameMat, fx + Math.cos(ry) * off, yy, fz - Math.sin(ry) * off); mu.rotation.y = ry; g.add(mu); }
    }
  }
  if (m.storeys === 2) { const band = mesh(new THREE.BoxGeometry(w + 0.06, 0.12, d + 0.06), frameMat, cx, y0 + STOREY, cz); g.add(band); }
  // roof
  const r = ROOFING.find(x => x.id === m.roof) || ROOFING[0];
  const roofMat = new THREE.MeshStandardMaterial({ color: r.color, roughness: 0.45, metalness: r.id === 'standing-seam' ? 0.5 : 0.1 });
  const top = y0 + H, ov = 0.45;
  if (m.form === 'flat') g.add(mesh(new THREE.BoxGeometry(w + ov * 2, 0.22, d + ov * 2), roofMat, cx, top + 0.11, cz));
  else {
    const along = w >= d; const span = along ? d : w, len = along ? w : d;
    const rise = m.form === 'gable' ? span * 0.3 : span * 0.18;
    const s = new THREE.Shape();
    if (m.form === 'gable') { s.moveTo(-span / 2 - ov, -0.05); s.lineTo(0, rise); s.lineTo(span / 2 + ov, -0.05); s.lineTo(span / 2 + ov, 0.1); s.lineTo(0, rise + 0.15); s.lineTo(-span / 2 - ov, 0.1); }
    else { s.moveTo(-span / 2 - ov, 0); s.lineTo(span / 2 + ov, rise); s.lineTo(span / 2 + ov, rise + 0.16); s.lineTo(-span / 2 - ov, 0.16); }
    const geo = new THREE.ExtrudeGeometry(s, { depth: len + ov * 2, bevelEnabled: false }); geo.translate(0, 0, -(len + ov * 2) / 2);
    const rm = mesh(geo, roofMat, cx, top, cz); if (along) rm.rotation.y = Math.PI / 2; g.add(rm);
    // gable infill in the cladding
    const e = new THREE.Shape(); if (m.form === 'gable') { e.moveTo(-span / 2, 0); e.lineTo(0, rise - 0.05); e.lineTo(span / 2, 0); } else { e.moveTo(-span / 2, 0); e.lineTo(span / 2, rise - 0.02); e.lineTo(span / 2, 0); }
    const eg = new THREE.ShapeGeometry(e);
    for (const sg of [1, -1]) { const em = mesh(eg, wallMat, cx, top, cz); if (along) { em.rotation.y = Math.PI / 2; em.position.x += sg * len / 2 * 1.0005; } else em.position.z += sg * len / 2 * 1.0005; if (sg < 0) em.rotation.y += Math.PI; g.add(em); }
  }
  return g;
}

export function buildDeck(dk, st) {
  const g = new THREE.Group(); const w = dk.x1 - dk.x0, d = dk.z1 - dk.z0, cx = (dk.x0 + dk.x1) / 2, cz = (dk.z0 + dk.z1) / 2;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const c = cv.getContext('2d');
  for (let x = 0; x < 64; x += 16) { c.fillStyle = x % 32 ? '#7a5034' : '#6e472e'; c.fillRect(x, 0, 15, 256); c.fillStyle = '#3e281b'; c.fillRect(x + 15, 0, 1, 256); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(w / 0.6, 1); t.rotation = 0;
  g.add(mesh(new THREE.BoxGeometry(w, 0.18, d), new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 }), cx, st.groundY(cx, cz) + 0.2, cz));
  return g;
}

export function buildFitting(f, st) {
  const g = new THREE.Group(); const y = st.groundY(f.x, f.z); g.position.set(f.x, y, f.z);
  const dark = new THREE.MeshStandardMaterial({ color: '#2f2f2f', roughness: 0.5, metalness: 0.6 });
  if (f.id === 'pergola') {
    for (const [x, z] of [[-1.9, -1.4], [1.9, -1.4], [-1.9, 1.4], [1.9, 1.4]]) g.add(mesh(new THREE.BoxGeometry(0.14, 2.7, 0.14), dark, x, 1.35, z));
    for (const z of [-1.48, 1.48]) g.add(mesh(new THREE.BoxGeometry(4.1, 0.2, 0.14), dark, 0, 2.75, z));
    for (const x of [-1.98, 1.98]) g.add(mesh(new THREE.BoxGeometry(0.14, 0.2, 3.1), dark, x, 2.75, 0));
    for (let i = 0; i < 14; i++) { const l = mesh(new THREE.BoxGeometry(3.8, 0.03, 0.17), new THREE.MeshStandardMaterial({ color: '#d9d6cf', roughness: 0.5 }), 0, 2.8, -1.3 + i * 0.2); l.rotation.x = 0.6; g.add(l); }
  } else if (f.id === 'fireplace') {
    const conc = new THREE.MeshStandardMaterial({ color: '#a7a49d', roughness: 0.85 });
    g.add(mesh(new THREE.BoxGeometry(2.2, 1.0, 0.9), conc, 0, 0.5, 0));
    g.add(mesh(new THREE.BoxGeometry(1.2, 2.2, 0.8), conc, 0, 2.1, -0.05));
    g.add(mesh(new THREE.BoxGeometry(1.1, 0.55, 0.3), new THREE.MeshStandardMaterial({ color: '#1a1412', emissive: '#ff7a2a', emissiveIntensity: 0.9 }), 0, 0.62, 0.32));
  } else if (f.id === 'bollard') {
    g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 12), dark, 0, 0.4, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.12, 12), new THREE.MeshStandardMaterial({ color: '#2a2018', emissive: '#ffcf8a', emissiveIntensity: 1.4 }), 0, 0.72, 0));
  } else {
    g.add(mesh(new THREE.BoxGeometry(1.8, 0.6, 0.8), new THREE.MeshStandardMaterial({ color: '#7a5c3c', roughness: 0.85 }), 0, 0.3, 0));
    g.add(mesh(new THREE.BoxGeometry(1.7, 0.08, 0.7), new THREE.MeshStandardMaterial({ color: '#4c6b34', roughness: 0.9 }), 0, 0.62, 0));
  }
  return g;
}

export function moduleQuantities(mods) {
  const q = { clad: {}, roof: {}, glass: 0 };
  for (const m of mods) {
    const w = m.x1 - m.x0, d = m.z1 - m.z0, H = STOREY * m.storeys;
    let glass = 0; const len = { s: w, n: w, e: d, w: d };
    for (const [f, on] of Object.entries(m.glaze || {})) if (on) glass += len[f] * 0.82 * GLASS_H * m.storeys;
    const wall = 2 * (w + d) * H - glass;
    q.clad[m.clad] = (q.clad[m.clad] || 0) + Math.max(0, wall);
    const pitch = m.form === 'gable' ? 1.16 : m.form === 'mono' ? 1.05 : 1.0;
    q.roof[m.roof] = (q.roof[m.roof] || 0) + (w + 0.9) * (d + 0.9) * pitch;
    q.glass += glass;
  }
  return q;
}
