import * as THREE from 'three/webgpu';
import type { SkyPreset } from './skyLook';

// The photographed sky behind and around an opened model when a sky preset is on.
//
// plan-studio/twins/tex/sky.webp is a Poly Haven CC0 equirectangular photograph of a blue sky with cumulus (added with #189).
// A preset tones it (multiplied from a warm horizon band up to a cooler zenith, the lower half, a reflection on water in the
// photograph, replaced by haze), covers the photograph's own bright patch (its sun stands 55° up, a golden-hour sun does not),
// and paints a glow where the preset's sun is. The same picture is the sky's reflection in glass and on surfaces (PMREM).
// Toned in a canvas, once per look; nothing is uploaded.

/** where the photograph's own sun sits across it, 0–1 (measured: its brightest patch) */
export const PHOTO_SUN_U = 0.5996;
/** and how high, 0–1 down from the top */
const PHOTO_SUN_V = 0.1953;

const css = (c: [number, number, number], a = 1) => `rgba(${Math.round(Math.min(1, c[0]) * 255)},${Math.round(Math.min(1, c[1]) * 255)},${Math.round(Math.min(1, c[2]) * 255)},${a})`;
const hex = (h: number, a: number) => `rgba(${(h >> 16) & 255},${(h >> 8) & 255},${h & 255},${a})`;

export function tintPhotoSky(img: CanvasImageSource, P: SkyPreset, elevDeg: number): THREE.CanvasTexture {
  const W = 2048, H = 1024, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.drawImage(img, 0, 0, W, H);
  // a little lift: the photograph is a dull blue, and the tone below multiplies it down
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.3; g.drawImage(img, 0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  // the photograph's own bright patch, covered with the sky round it
  {
    const cx = PHOTO_SUN_U * W, cy = PHOTO_SUN_V * H, probe = [[0.15, -0.02], [-0.15, -0.02], [0.02, 0.16], [0.0, -0.1]].map(([dx, dy]) => g.getImageData(Math.round(cx + dx * W * 0.5), Math.max(0, Math.round(cy + dy * H)), 1, 1).data);
    const m = [0, 1, 2].map((k) => probe.reduce((s, p) => s + p[k], 0) / probe.length);
    for (const dx of [-W, 0, W]) {
      const r = g.createRadialGradient(cx + dx, cy, 0, cx + dx, cy, W * 0.085);
      r.addColorStop(0, `rgba(${m[0]},${m[1]},${m[2]},0.95)`); r.addColorStop(0.6, `rgba(${m[0]},${m[1]},${m[2]},0.7)`); r.addColorStop(1, `rgba(${m[0]},${m[1]},${m[2]},0)`);
      g.fillStyle = r; g.fillRect(cx + dx - W * 0.09, cy - W * 0.09, W * 0.18, W * 0.18);
    }
  }
  // the sky toned: zenith at the top, the preset's horizon colour at the horizon (multiplied, so the cloud keeps its shape)
  g.globalCompositeOperation = 'multiply';
  const t = g.createLinearGradient(0, 0, 0, H / 2);
  t.addColorStop(0, css(P.zenith)); t.addColorStop(0.55, css([(P.zenith[0] + P.horizon[0]) / 2, (P.zenith[1] + P.horizon[1]) / 2, (P.zenith[2] + P.horizon[2]) / 2])); t.addColorStop(1, css(P.horizon));
  g.fillStyle = t; g.fillRect(0, 0, W, H / 2);
  g.globalCompositeOperation = 'source-over';
  // below the horizon: haze fading to the ground's colour (the photograph's lower half is a reflection, not ground)
  const lo = g.createLinearGradient(0, H / 2 - 2, 0, H);
  lo.addColorStop(0, css(P.horizon, 1)); lo.addColorStop(0.18, hex(P.fogHex, 1)); lo.addColorStop(1, hex(P.hemiGround, 1));
  g.fillStyle = lo; g.fillRect(0, H / 2 - 2, W, H / 2 + 2);
  // warm light low in the sky on the sun's side, and the sun's own glow at its height
  g.globalCompositeOperation = 'lighter';
  const sy = Math.min(H / 2 - 4, Math.max(8, (0.5 - elevDeg / 180) * H)), cx = PHOTO_SUN_U * W, warm = P.mood === 'golden' ? 0.5 : P.mood === 'dusk' ? 0.34 : 0.18;
  for (const dx of [-W, 0, W]) {
    const band = g.createRadialGradient(cx + dx, H / 2, 0, cx + dx, H / 2, W * 0.34);
    band.addColorStop(0, hex(P.sunColor, warm * 0.55)); band.addColorStop(1, hex(P.sunColor, 0));
    g.save(); g.translate(0, H / 2); g.scale(1, 0.4); g.translate(0, -H / 2); g.fillStyle = band; g.fillRect(cx + dx - W * 0.34, 0, W * 0.68, H / 2 + 6); g.restore();
    const sg = g.createRadialGradient(cx + dx, sy, 2, cx + dx, sy, W * (P.mood === 'day' ? 0.05 : 0.1));
    sg.addColorStop(0, 'rgba(255,248,232,0.95)'); sg.addColorStop(0.2, hex(P.sunColor, 0.6)); sg.addColorStop(1, hex(P.sunColor, 0));
    g.fillStyle = sg; g.fillRect(cx + dx - W * 0.11, sy - W * 0.11, W * 0.22, W * 0.22);
  }
  g.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
  return tex;
}
