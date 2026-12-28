// The sky over a plan, and the light that comes out of it: three photographs of real skies (Poly Haven, CC0), a summer's day, the
// low sun and dusk, each held as light and cloud apart so nothing bands. The view is always between two of them, by how high the
// sun stands, and each is turned so that its own sun is where the real one is.
import * as THREE from 'three/webgpu';
import { line } from './record';
import { Fn, asin, atan, clamp, dot, exp2, float, max, mix, positionWorldDirection, pow, uniform, uniformTexture, vec2, vec3 } from 'three/tsl';

const BW = 128, BH = 32, RAD = Math.PI / 180, half = THREE.DataUtils.toHalfFloat;
export type SkyName = 'day' | 'gold' | 'dusk';
/** two of them, how far between, how strong, what colour, and which way they are turned */
interface Shown { A: Sky; B: Sky; k: number; g: number; tone: number[]; bear: number }
interface Sky { picture: THREE.Texture; body: THREE.DataTexture; lum: Float32Array }
/** a height in degrees as a row of the picture: the first 45 degrees take four fifths of it */
const rowOf = (e: number) => 1 - (e < 45 ? (e / 45) * 0.8 : 0.8 + ((e - 45) / 45) * 0.2);
const ease = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** what the sun and sky give at each height of the sun: the sun square on, the sky's own strength, and how the eye sets itself */
export function hour(alt: number) {
  const day = ease(14, 34, alt), low = 1 - ease(-1, 5, alt), deep = 1 - ease(-15, -4, alt), up = Math.sin(Math.max(0.5, alt) * RAD);
  // the sun through more air as it sinks: less of it, and the blue goes first
  const air = 1 / (up + 0.15 * Math.pow(alt + 3.885 > 0 ? Math.max(alt, 0) + 3.885 : 3.885, -1.253)), on = ease(-0.8, 2.5, alt), top = 8.6;
  const sun: [number, number, number] = [top * Math.exp(-0.1 * air) * on, top * Math.exp(-0.17 * air) * on * 0.98, top * Math.exp(-0.32 * air) * on * 0.94];
  return { day, low, sun, /** after dark the sky is a fifth of what it was, and bluer */ tone: [1 - 0.42 * deep, 1 - 0.18 * deep, 1 + 0.28 * deep], sky: (1 - 0.55 * low) * (1 - 0.8 * deep), /** the photographs hold a sky's brightest cloud down: as light it is worth more than it looks */ worth: 2.7, lamps: 0.03 + 0.97 * (1 - ease(3, 24, alt)), eye: 0.9 + 0.34 * (1 - day) + 0.54 * low + 0.3 * deep };
}

export class PlanSky {
  private skies = new Map<SkyName, Sky>();
  private wait = new Map<SkyName, Promise<void>>();
  private a = uniformTexture(new THREE.Texture()); private la = uniformTexture(new THREE.Texture()); private b = uniformTexture(new THREE.Texture()); private lb = uniformTexture(new THREE.Texture());
  private k = uniform(0); private gain = uniform(new THREE.Color(1, 1, 1)); private bear = uniform(0); private sun = uniform(new THREE.Vector3(0, 1, 0)); private glow = uniform(new THREE.Color(0, 0, 0));
  /** the sky as the backdrop draws it */
  node;
  constructor(private base: string) {
    const { a, la, b, lb, k, gain, bear, sun, glow } = this;
    this.node = Fn(() => {
      const d = positionWorldDirection, e = max(asin(clamp(d.y, -1, 1)).mul(180 / Math.PI), 0.1), t = e.lessThan(45).select(e.div(45).mul(0.8), e.sub(45).div(45).mul(0.2).add(0.8));
      const at = vec2(atan(d.z, d.x).sub(bear).div(2 * Math.PI).add(0.5).fract(), float(1).sub(t)).toVar();
      const one = (p: typeof a, l: typeof la) => l.sample(at).level(0).rgb.mul(exp2(p.sample(at).level(0).rgb.sub(0.5).mul(4)));
      const c = max(dot(d, sun), 0);
      return line.sky(mix(one(a, la), one(b, lb), k).mul(gain).add(glow.mul(pow(c, 9).mul(0.06).add(pow(c, 120).mul(0.35)).add(pow(c, 2600).mul(9)))) as never);
    })();
  }
  load(name: SkyName): Promise<void> {
    let w = this.wait.get(name);
    if (!w) this.wait.set(name, (w = (async () => {
      const [picture, buf] = await Promise.all([new THREE.TextureLoader().loadAsync(`${this.base}${name}.webp`), fetch(`${this.base}${name}.bin`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${name} ${r.status}`))))]);
      picture.colorSpace = THREE.NoColorSpace; picture.wrapS = THREE.RepeatWrapping; picture.generateMipmaps = false; picture.minFilter = picture.magFilter = THREE.LinearFilter; picture.flipY = false; picture.needsUpdate = true;
      const q = new Uint16Array(buf), lum = new Float32Array(BW * BH * 3), h = new Uint16Array(BW * BH * 4);
      for (let i = 0; i < BW * BH; i++) { for (let c = 0; c < 3; c++) h[i * 4 + c] = half((lum[i * 3 + c] = (q[i * 3 + c] / 65535) ** 2 * 8)); h[i * 4 + 3] = 15360; }
      const body = new THREE.DataTexture(h, BW, BH, THREE.RGBAFormat, THREE.HalfFloatType); body.wrapS = THREE.RepeatWrapping; body.magFilter = body.minFilter = THREE.LinearFilter; body.needsUpdate = true;
      this.skies.set(name, { picture, body, lum });
    })()));
    return w;
  }
  /** which two skies stand for a height of the sun, and how far between them */
  static pair(alt: number): [SkyName, SkyName, number] { return alt > 10 ? ['gold', 'day', ease(18, 30, alt)] : ['dusk', 'gold', ease(1, 7, alt)]; }
  /** makes sure the skies for this hour are here */
  async ready(alt: number) { const [a, b, k] = PlanSky.pair(alt); await Promise.all([k < 1 ? this.load(a) : null, k > 0 ? this.load(b) : null]); }
  private now: Shown | null = null;
  /** the sky for a sun in this direction, this high; null while a picture is still on its way */
  look(dir: THREE.Vector3, alt: number): Shown | null {
    let [a, b, k] = PlanSky.pair(alt); if (k >= 1) { a = b; k = 0; }
    const A = this.skies.get(a), B = this.skies.get(k > 0 ? b : a), h = hour(alt); return A && B ? { A, B, k, g: h.sky * h.worth, tone: h.tone, bear: Math.atan2(dir.z, dir.x) } : null;
  }
  /** puts that sky up; false while a picture is still on its way */
  at(dir: THREE.Vector3, alt: number): boolean {
    const now = this.look(dir, alt); if (!now) return false; const { A, B, k } = now, h = hour(alt); this.a.value = A.picture; this.la.value = A.body; this.b.value = B.picture; this.lb.value = B.body; this.k.value = k; this.gain.value.setRGB(h.tone[0] * h.sky * 1.5, h.tone[1] * h.sky * 1.5, h.tone[2] * h.sky * 1.5); this.bear.value = Math.atan2(dir.z, dir.x); this.sun.value.copy(dir); this.glow.value.setRGB(h.sun[0], h.sun[1], h.sun[2]);
    this.now = now; return true;
  }
  /**
   * The light from every direction as a small picture of the whole globe, longitude across and latitude down: the sky above, and below it
   * the ground giving back some of what lands on it (`under`, its own colour).
   */
  globe(W: number, H: number, under: [number, number, number], sunE: [number, number, number], sunUp: number, n = this.now): Float32Array {
    const out = new Float32Array(W * H * 3); if (!n) return out.fill(0.3);
    const at = (s: Sky, u: number, v: number, c: number) => { const x = u * BW - 0.5, y = Math.max(0, Math.min(BH - 1.001, v * BH - 0.5)), i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, p = (a: number, b: number) => s.lum[(b * BW + ((a % BW) + BW) % BW) * 3 + c]; return (p(i, j) * (1 - fx) + p(i + 1, j) * fx) * (1 - fy) + (p(i, j + 1) * (1 - fx) + p(i + 1, j + 1) * fx) * fy; };
    const land = [0, 0, 0]; let top = Math.floor(H / 2);
    for (let j = 0; j < top; j++) {
      const lat = (0.5 - (j + 0.5) / H) * Math.PI, v = rowOf(lat / RAD), w = Math.sin(lat) * Math.cos(lat) * (Math.PI / H) * ((2 * Math.PI) / W);
      for (let i = 0; i < W; i++) { const u = ((((i + 0.5) / W) * 2 * Math.PI - n.bear) / (2 * Math.PI) + 0.5 + 1) % 1, o = (j * W + i) * 3; const x = [0, 1, 2].map((c) => (at(n.A, u, v, c) * (1 - n.k) + at(n.B, u, v, c) * n.k) * n.g * n.tone[c]), l = x[0] * 0.3 + x[1] * 0.55 + x[2] * 0.15; for (let c = 0; c < 3; c++) { x[c] += (l * [1.05, 1, 0.94][c] - x[c]) * 0.55; out[o + c] = x[c]; land[c] += x[c] * w; } }
    }
    for (let j = top; j < H; j++) for (let i = 0; i < W; i++) for (let c = 0; c < 3; c++) out[(j * W + i) * 3 + c] = ((land[c] + sunE[c] * Math.max(0, sunUp) * 0.6) * under[c]) / Math.PI;
    return out;
  }
  /** the colour the distance fades to: the sky low down, all round */
  haze(): THREE.Color { const n = this.now, c = new THREE.Color(0.6, 0.68, 0.75); if (!n) return c; const h0 = [this.gain.value.r, this.gain.value.g, this.gain.value.b], m = [0, 0, 0]; for (let i = 0; i < BW; i++) for (let j = BH - 4; j < BH - 1; j++) for (let q = 0; q < 3; q++) m[q] += ((n.A.lum[(j * BW + i) * 3 + q] * (1 - n.k) + n.B.lum[(j * BW + i) * 3 + q] * n.k) * h0[q]) / (BW * 3); return c.setRGB(m[0], m[1], m[2]); }
}
