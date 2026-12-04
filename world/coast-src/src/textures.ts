import * as THREE from 'three';
import { rng } from './flora';
// Procedural surface textures drawn on canvas: cedar battens, board-formed concrete, stacked schist, oak, travertine.
function tex(w: number, h: number, draw: (x: CanvasRenderingContext2D, r: () => number) => void, rep: [number, number], srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!; draw(x, rng(w * 7 + h));
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function cedar(rep: [number, number]) {
  return tex(512, 512, (x, r) => {
    const n = 8; const w = 512 / n;
    for (let i = 0; i < n; i++) {
      const base = [150 + r() * 40, 92 + r() * 26, 58 + r() * 18];
      x.fillStyle = `rgb(${base[0] | 0},${base[1] | 0},${base[2] | 0})`; x.fillRect(i * w, 0, w, 512);
      for (let k = 0; k < 40; k++) { x.strokeStyle = `rgba(${70 + r() * 40 | 0},${40 + r() * 20 | 0},${25},${0.08 + r() * 0.12})`; x.lineWidth = 0.6 + r() * 1.6; const xx = i * w + r() * w; x.beginPath(); x.moveTo(xx, 0); x.bezierCurveTo(xx + (r() - .5) * 8, 170, xx + (r() - .5) * 8, 340, xx + (r() - .5) * 6, 512); x.stroke(); }
      x.fillStyle = 'rgba(20,12,8,0.85)'; x.fillRect(i * w + w - 5, 0, 5, 512); // shadow gap between battens
      x.fillStyle = 'rgba(255,220,180,0.12)'; x.fillRect(i * w, 0, 3, 512);
    }
  }, rep);
}
export function concrete(rep: [number, number]) {
  return tex(512, 512, (x, r) => {
    x.fillStyle = '#b9b2a8'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { const g = 150 + r() * 70 | 0; x.fillStyle = `rgba(${g},${g - 4},${g - 10},0.10)`; x.fillRect(r() * 512, r() * 512, 1 + r() * 4, 1 + r() * 4); }
    for (let j = 0; j < 4; j++) { x.fillStyle = 'rgba(90,84,78,0.25)'; x.fillRect(0, j * 128, 512, 1.5); }
  }, rep);
}
export function schist(rep: [number, number]) {
  return tex(512, 512, (x, r) => {
    x.fillStyle = '#2d2925'; x.fillRect(0, 0, 512, 512);
    let y = 0;
    while (y < 512) {
      const h = 6 + r() * 16; let xx = -r() * 60;
      while (xx < 512) { const w = 40 + r() * 120; const g = 95 + r() * 60 | 0; x.fillStyle = `rgb(${g + 8},${g},${g - 10})`; x.fillRect(xx + 1.5, y + 1.5, w - 3, h - 3); x.fillStyle = 'rgba(255,240,220,0.08)'; x.fillRect(xx + 1.5, y + 1.5, w - 3, 2); xx += w; }
      y += h;
    }
  }, rep);
}
export function oak(rep: [number, number]) {
  return tex(1024, 256, (x, r) => {
    for (let j = 0; j < 4; j++) { let xx = -r() * 300; while (xx < 1024) { const w = 300 + r() * 400; const g = r(); x.fillStyle = `rgb(${176 + g * 30 | 0},${138 + g * 24 | 0},${98 + g * 18 | 0})`; x.fillRect(xx, j * 64, w, 64); for (let k = 0; k < 30; k++) { x.strokeStyle = `rgba(110,75,45,${0.05 + r() * 0.1})`; x.beginPath(); const yy = j * 64 + r() * 64; x.moveTo(xx, yy); x.bezierCurveTo(xx + w / 3, yy + (r() - .5) * 6, xx + 2 * w / 3, yy + (r() - .5) * 6, xx + w, yy); x.stroke(); } x.fillStyle = 'rgba(60,40,25,0.5)'; x.fillRect(xx, j * 64, 1.5, 64); xx += w; } x.fillStyle = 'rgba(60,40,25,0.5)'; x.fillRect(0, j * 64, 1024, 1.2); }
  }, rep);
}
export function travertine(rep: [number, number]) {
  return tex(512, 512, (x, r) => {
    x.fillStyle = '#d8cbb6'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) { const y = r() * 512; x.strokeStyle = `rgba(${150 + r() * 40 | 0},${130 + r() * 30 | 0},${100},${0.1 + r() * 0.25})`; x.lineWidth = 0.5 + r() * 2.5; x.beginPath(); x.moveTo(0, y); for (let k = 0; k <= 8; k++) x.lineTo(k * 64, y + (r() - .5) * 6); x.stroke(); }
    for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(120,100,80,${0.15 + r() * 0.2})`; x.beginPath(); x.ellipse(r() * 512, r() * 512, 1 + r() * 5, 0.6 + r() * 1.2, 0, 0, 7); x.fill(); }
  }, rep);
}
export function tile(rep: [number, number]) {
  return tex(256, 256, (x, r) => {
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const g = r() * 10; x.fillStyle = `rgb(${32 + g | 0},${44 + g | 0},${46 + g | 0})`; x.fillRect(i * 32, j * 32, 32, 32); }
    x.strokeStyle = 'rgba(160,170,165,0.35)'; x.lineWidth = 1.2; for (let k = 0; k <= 8; k++) { x.beginPath(); x.moveTo(k * 32, 0); x.lineTo(k * 32, 256); x.moveTo(0, k * 32); x.lineTo(256, k * 32); x.stroke(); }
  }, rep);
}
