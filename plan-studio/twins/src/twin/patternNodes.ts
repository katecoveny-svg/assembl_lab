// The cultural-pattern layers as shader nodes: one motif at a time (motifs.ts), switched on per place from the Finishes panel.
// Illustrative only. The motif tiles are drawn in code to small canvases and repeated at metre scale in world space, so they sit
// true to size on any model without needing its UVs. No artwork, no client drawing and no binary asset is involved.
import * as THREE from 'three/webgpu';
import { abs, fract, mix, normalWorld, positionWorld, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl';
import { MOTIFS, mask, type MotifId } from './motifs';

/** which motif is drawn: a one-hot weight per motif, in MOTIFS order */
export const motifW = uniform(new THREE.Vector3(1, 0, 0));
/** each place the pattern may go, 0 or 1; all off until chosen. Carpet stays off unless the brief asks for it. */
export const glassPat = uniform(0), wallPat = uniform(0), ceilPat = uniform(0), carpetPat = uniform(0);
/** the model's lowest point, so heights read from its own floor whatever its coordinates */
export const baseY = uniform(0);

export function setMotif(id: MotifId) { const i = MOTIFS.findIndex((m) => m.id === id); motifW.value.set(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0); }

let tiles: THREE.CanvasTexture[] | null = null;
function motifTiles() {
  if (tiles) return tiles;
  tiles = MOTIFS.map((m) => {
    const n = 128, cv = document.createElement('canvas'); cv.width = cv.height = n;
    const g = cv.getContext('2d')!, im = g.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = Math.round(255 * mask(m.id, (x + 0.5) / n, (y + 0.5) / n)), o = (y * n + x) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255; }
    g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  });
  return tiles;
}
/** coverage 0..1 of the chosen motif at a uv (one tile per unit) */
const cover = (uv: ReturnType<typeof vec2>) => { const [a, b, c] = motifTiles(); return texture(a, uv).r.mul(motifW.x).add(texture(b, uv).r.mul(motifW.y)).add(texture(c, uv).r.mul(motifW.z)); };

/** along a wall, whichever way it faces */
const across = () => positionWorld.x.mul(abs(normalWorld.z)).add(positionWorld.z.mul(abs(normalWorld.x)));
const rel = () => positionWorld.y.sub(baseY);

/** the frit drawn on glass: the chosen motif, 600 mm to the tile, scaled by its switch */
export const glassMotif = () => glassPat.mul(cover(vec2(across().div(0.6), rel().div(0.6))));

type N = ReturnType<typeof vec3>;
/** the interior layers over a surface's own colour: a tonal band round the walls, the ceilings, and carpet; each tonal, not a print */
export function interiorColour(base: N, finish: string): N {
  let c = base;
  if (finish === 'plaster') {
    // a band between 1.1 and 1.9 m above the floor of each storey, on vertical faces
    const f = fract(rel().div(3.0)).mul(3.0), band = smoothstep(1.05, 1.15, f).mul(smoothstep(1.95, 1.85, f)).mul(smoothstep(0.5, 0.2, abs(normalWorld.y)));
    c = mix(c, c.mul(0.6), wallPat.mul(band).mul(cover(vec2(across().div(0.6), rel().div(0.6)))));
  }
  if (finish === 'plaster' || finish === 'slab' || finish === 'neutral' || finish === 'concrete') {
    const under = smoothstep(-0.6, -0.85, normalWorld.y);
    c = mix(c, c.mul(0.72), ceilPat.mul(under).mul(cover(vec2(positionWorld.x.div(0.9), positionWorld.z.div(0.9)))));
  }
  if (finish === 'fabric') {
    const flat = smoothstep(0.85, 0.97, normalWorld.y);
    c = mix(c, c.mul(0.55), carpetPat.mul(flat).mul(cover(vec2(positionWorld.x.div(0.5), positionWorld.z.div(0.5)))));
  }
  return c;
}
