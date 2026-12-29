// The traced light at every pixel. three.js lights a surface from its environment the same way wherever it stands: under a deck, at the
// back of a room or out on the grass. Here that glow is swapped for what the tracer found at that spot (trace.ts), so rooms are lit
// through their own windows, the underside of a deck is dim, and a timber floor warms the wall beside it.
import * as THREE from 'three/webgpu';
import { bentNormalView, cameraPosition, cameraWorldMatrix, ceil, clamp, clearcoatNormalView, dot, float, floor, int, ivec2, length, max, min, mix, normalView, normalWorld, normalWorldGeometry, positionViewDirection, positionWorld, pow, property, renderGroup, select, smoothstep, texture, texture3D, textureLoad, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { half, type FloorRect, type Lamp, type Lights, type Plan, type Reach, type Soup } from './trace';
void bentNormalView; void smoothstep; void texture;

type N = ReturnType<typeof float> & Record<string, any>;
const LUM = vec3(0.25, 0.6, 0.15);
// one value for the whole picture, sent once a frame: three.js leaves a plain material's own values alone while nothing about it changes
export const shared = <T>(v: T) => (uniform as any)(v).setGroup(renderGroup) as { value: T };
/** has every surface pick up light that has just been swapped; without this a plant or a trunk goes on using the picture that was thrown away */
export function wake(scene: THREE.Object3D) {
  const met = new Set<THREE.Material>();
  scene.traverse((o) => { const m = (o as THREE.Mesh).material; for (const x of Array.isArray(m) ? m : m ? [m] : []) met.add(x); });
  for (const m of met) { const e = m as THREE.MeshStandardMaterial; if (typeof e.envMapIntensity === 'number') e.envMapIntensity += nudge; }
  nudge = -nudge;
}
let nudge = 1e-6;
/** new numbers for a picture: it is only thrown away and made again when its size is different */
function refill(t: THREE.Texture, data: Uint16Array | Float32Array, width: number, height: number, depth?: number) {
  const was = t.image as unknown as { width: number; height: number; depth?: number };
  if (was.width !== width || was.height !== height || was.depth !== depth) t.dispose();
  t.image = (depth === undefined ? { data, width, height } : { data, width, height, depth }) as never; t.needsUpdate = true;
}

export class TracedLight {
  /** how much of the traced light is in: 0 leaves the plain sky light */
  amount = shared(0);
  /** what little of the open sky gets everywhere, whatever the tracer says: less of it with the blinds down (slow.ts) */
  stray = shared(1);
  /** how much of what is outside a pane mirrors on the side of it that faces a room: less when the eye is wide open for the room (slow.ts) */
  glare = shared(1);
  /** 1 and a pane mirrors the room on the side of it that faces one, as glass does, instead of what is outside */
  roomy = shared(0);
  /** how much of its light what is out of doors keeps in a picture taken from in a room, as a photographer holds the view back so the garden is not lost in the glare (app.ts, updateInterior) */
  held = shared(1);
  private iMin = shared(new THREE.Vector3()); private iStep = shared(new THREE.Vector3(1, 1, 1)); private iN = shared(new THREE.Vector3(1, 1, 1));
  private oMin = shared(new THREE.Vector3()); private oStep = shared(new THREE.Vector3(1, 1, 1)); private oN = shared(new THREE.Vector3(1, 1, 1));
  private mMin = shared(new THREE.Vector2()); private mCell = shared(1); private mSize = shared(new THREE.Vector2(1, 1)); private dims = shared(new THREE.Vector3(1, 1, 1));
  /** how far off a surface its light is read: past the middle of the next square of the map */
  private off = shared(0.11);
  private atlas: THREE.Data3DTexture; private map: THREE.DataTexture;
  /** crowns over the wider ground: [cover, level of the ground, how high they stand] */
  private crowns: THREE.DataTexture; private cMin = shared(new THREE.Vector2(-1e5, -1e5)); private cSpan = shared(1); private cOn = shared(0);
  private worker: Worker | null = null; private helpers: Worker[] = []; /** the workers are up, with nothing to do yet */ private idle = false; private seq = 0; private got: ((ok: boolean) => void)[] = [];
  plan: Plan | null = null; stats = { gather: 0, build: 0, trace: 0, points: 0, tris: 0 };
  /** where a light would hang in each room of a building opened from a file: x, ceiling, z, floor */
  hang: number[] = [];
  /** more than one for a building of several storeys (trace.ts `spaces`): fixed before anything is drawn */
  constructor(readonly deep = 1) {
    this.atlas = new THREE.Data3DTexture(new Uint16Array(4), 1, 1, 1); this.atlas.format = THREE.RGBAFormat; this.atlas.type = THREE.HalfFloatType; this.atlas.minFilter = this.atlas.magFilter = THREE.LinearFilter; this.atlas.needsUpdate = true;
    this.map = new THREE.DataTexture(new Float32Array(8), 2, 1, THREE.RGBAFormat, THREE.FloatType); this.map.needsUpdate = true;
    this.crowns = new THREE.DataTexture(new Uint16Array(4), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType); this.crowns.magFilter = this.crowns.minFilter = THREE.LinearFilter; this.crowns.needsUpdate = true;
  }
  /** told each time new light has gone in */
  onLight: (() => void) | null = null;

  /** gets the workers going: one that is asked for the light, and others to cast rays with it (crew.ts), as many as the machine has cores to spare */
  prepare() {
    this.stop(); const cores = navigator.hardwareConcurrency || 2, n = cores >= 8 ? 3 : cores >= 6 ? 2 : cores >= 4 ? 1 : 0, ends: MessagePort[] = [];
    try {
      const w = (this.worker = new Worker(new URL('./trace.worker.ts', import.meta.url), { type: 'module' })); this.idle = true;
      for (let i = 0; i < n; i++) { const h = new Worker(new URL('./crew.worker.ts', import.meta.url), { type: 'module' }), c = new MessageChannel(); h.onerror = (e) => { e.preventDefault(); w.postMessage({ lost: i }); }; h.postMessage({ port: c.port1 }, [c.port1]); ends.push(c.port2); this.helpers.push(h); }
      w.postMessage({ crew: ends }, ends);
    } catch (e) { console.warn('no worker for the light', e); if (!this.idle) this.worker = null; }
  }
  private stop() { this.worker?.terminate(); for (const h of this.helpers) h.terminate(); this.worker = null; this.helpers = []; this.idle = false; }
  /** hands the building to the worker; resolves when its rays are cast, or false if this browser cannot */
  start(soup: Soup, floors: FloorRect[], house: { min: [number, number, number]; max: [number, number, number] }, opt: Reach): Promise<boolean> {
    if (!this.idle) { this.settle(false); this.hear?.({ slow: 'all', error: 'started again' }); this.prepare(); } this.idle = false;
    return new Promise((done) => {
      const w = this.worker; if (!w) { done(false); return; }
      w.onerror = (e) => { console.warn('the light could not be traced', e.message); done(false); this.settle(false); this.stop(); this.hear?.({ slow: 'all', error: e.message }); };
      w.onmessage = (e: MessageEvent) => {
        const m = e.data;
        if (m.slow) { this.hear?.(m); return; }
        if (m.error) { console.warn('the light could not be traced', m.error); done(false); this.settle(false); return; }
        if (m.plan) { this.hang = m.hang; this.next = [m.plan, m.map]; this.stats.build = m.ms; this.stats.points = m.points; this.stats.tris = m.tris; done(true); return; }
        if (m.data) { this.stats.trace = m.ms; if (m.id === this.seq) this.take(m.data); this.settle(true); }
      };
      w.postMessage({ soup, floors, house, opt: { ...opt, deep: this.deep } }, [soup.pos.buffer, soup.rgb.buffer, soup.kind.buffer, ...(soup.part ? [soup.part.buffer] : [])]);
    });
  }
  private settle(ok: boolean) { const g = this.got; this.got = []; for (const f of g) f(ok); }
  /** the numbers the surfaces read, for changing in place; `again` sends them once they have been */
  get numbers() { return (this.atlas.image as unknown as { data: Uint16Array }).data; }
  again() { this.atlas.needsUpdate = true; }
  /** new light is let in over this many seconds, and not all at once (asked.ts) */
  soft = 0; private fade: { a: Float32Array; b: Float32Array; t: number } | null = null; private own: Uint16Array | null = null;
  /** the numbers as plain ones, and plain ones put back: to be mixed, and to be drawn */
  static plain(d: Uint16Array): Float32Array { const un = THREE.DataUtils.fromHalfFloat, o = new Float32Array(d.length); for (let i = 0; i < d.length; i++) o[i] = un(d[i]); return o; }
  put(v: Float32Array) { if (!this.plan) return; let d = this.own; if (d?.length !== v.length) d = this.own = new Uint16Array(v.length); for (let i = 0; i < v.length; i++) d[i] = half(v[i]); (this.atlas.image as unknown as { data: Uint16Array }).data = d; this.atlas.needsUpdate = true; }
  /** a little more of what is on its way in; true while there is some */
  step(dt: number): boolean { const f = this.fade; if (!f) return false; f.t = Math.min(1, f.t + dt / Math.max(this.soft, 0.01)); const k = f.t * f.t * (3 - 2 * f.t), o = new Float32Array(f.a.length); for (let i = 0; i < o.length; i++) o[i] = f.a[i] + (f.b[i] - f.a[i]) * k; this.put(o); if (f.t >= 1) this.fade = null; return true; }
  halt() { this.fade = null; }
  /** there is some */
  get fading() { return !!this.fade; }
  /** light for this moment: straight in, or, while other light is still going out, what that is on its way to */
  lead(v: Float32Array) { if (this.fade) this.fade.b = v; else this.put(v); }
  /** lets this light in from whatever there is now */
  toward(b: Float32Array) { this.fade = { a: TracedLight.plain(this.numbers), b, t: 0 }; }
  /** something for the slowed light, and what comes back for it */
  tell(m: Record<string, unknown>) { if (this.worker) this.worker.postMessage(m); else this.hear?.({ slow: 'all', error: 'no worker' }); }
  hear: ((m: any) => void) | null = null;
  /** works the light out again for this sun, sky and lamps; resolves when it is in */
  light(lights: Lights): Promise<boolean> { if (!this.worker) return Promise.resolve(false); this.worker.postMessage({ id: ++this.seq, lights }); return new Promise((r) => this.got.push(r)); }

  private shape(p: Plan, map: Float32Array) {
    this.plan = p; const v = (u: { value: THREE.Vector3 }, a: number[]) => u.value.set(a[0], a[1], a[2]);
    v(this.iMin, p.inner.min); v(this.iStep, p.inner.step); v(this.iN, p.inner.n); v(this.oMin, p.outer.min); v(this.oStep, p.outer.step); v(this.oN, p.outer.n); v(this.dims, [p.tex.w, p.tex.h, p.tex.d]);
    this.mMin.value.set(p.map.x0, p.map.z0); this.mCell.value = p.map.cell; this.mSize.value.set(p.map.w, p.map.h);
    this.off.value = this.deep > 1 ? Math.max(0.11, p.map.cell * 0.75) : 0.11;
    this.map.minFilter = this.map.magFilter = THREE.NearestFilter; this.map.generateMipmaps = false; refill(this.map, map, p.map.w * (this.deep > 1 ? 1 : 2), p.map.h * (this.deep > 1 ? this.deep * 1.5 : 1));
  }
  /** a building read again keeps its old light until the new is ready to go in with it */
  private next: [Plan, Float32Array] | null = null;
  private take(data: Uint16Array) { if (this.soft > 0 && !this.next && this.numbers.length === data.length) { this.first = data; this.toward(TracedLight.plain(data)); this.onLight?.(); return; } if (this.next) { this.shape(...this.next); this.next = null; } this.first = data; this.lay(); this.onLight?.(); }
  private first: Uint16Array | null = null;
  private lay() {
    const t = this.plan!.tex; this.dims.value.z = t.d; refill(this.atlas, this.first!, t.w, t.h, t.d);
  }

  /** trees over the ground further out, as a small picture from above: how thick the cover is, the ground's level and the height of the crowns */
  cover(n: number, min: [number, number], span: number, data: Uint16Array) { refill(this.crowns, data, n, n); this.cMin.value.set(min[0], min[1]); this.cSpan.value = span; this.cOn.value = 1; }

  /** 1 where the face being drawn looks into a room, 0 where it does not */
  indoors(): N { return select(this.where().room, float(1), float(0)) as N; }
  private where() {
    const { iMin, iStep, iN, oMin, oStep, mMin, mCell, mSize } = this as unknown as Record<string, N>;
    const g0 = normalWorldGeometry as N, away = (cameraPosition as N).sub(positionWorld), ng = g0.mul(select((dot as any)(g0, away).lessThan(0), float(-1), float(1)));
    const q = (positionWorld as N).add(ng.mul(this.off as any)).toVar() as N, m = q.xz.sub(mMin).div(mCell).toVar() as N;
    const on = m.x.greaterThan(0).and(m.y.greaterThan(0)).and(m.x.lessThan(mSize.x)).and(m.y.lessThan(mSize.y)) as N;
    const ix = int(clamp(m.x, 0, mSize.x.sub(1))) as N, iy = int(clamp(m.y, 0, mSize.y.sub(1))) as N, a = q.sub(iMin).div(iStep).sub(0.5).toVar() as N, b = q.sub(oMin).div(oStep).sub(0.5).toVar() as N;
    const lay = (y: N) => y.sub(oMin.y).div(oStep.y).sub(0.5) as N; let room: N, reach: N, y: N, ya: N;
    if (this.deep > 1) {
      // several storeys: the space this height falls in, out of those the square holds, or the nearest to it
      const D = this.deep, rows = int(mSize.y) as N, at = (r: N | number) => (textureLoad as any)(this.map, (ivec2 as any)(ix, iy.add(rows.mul(r as any)))) as N; let far = float(900) as N, lo = float(-1e3) as N, hi = float(6e3) as N, own = float(0) as N;
      for (let t = 0; t < D / 2; t++) { const two = at(t).toVar() as N; for (const [f, c0] of [[two.x, two.y], [two.z, two.w]].map((v, i) => [vec2(v[0], v[1]) as N, t * 2 + i] as [N, number])) { const top = select(f.y.greaterThan(2500), f.y.sub(5000), f.y) as N, d = max(max(f.x.sub(q.y), q.y.sub(top)), 0).toVar() as N, near = d.lessThan(far) as N; lo = select(near, f.x, lo).toVar() as N; hi = select(near, f.y, hi).toVar() as N; own = select(near, float(c0), own).toVar() as N; far = min(far, d).toVar() as N; } }
      const open = on.not() as N; room = on.and(hi.lessThan(2500)).toVar() as N; reach = at((int as any)(own.add(D / 2 + 0.25))).toVar() as N; hi = select(hi.greaterThan(2500), hi.sub(5000), hi) as N;
      ya = clamp(a.y, max(ceil(lo.sub(iMin.y).div(iStep.y).sub(0.501)), 0), min(floor(hi.sub(iMin.y).div(iStep.y).sub(0.499)), iN.y.sub(1))) as N;
      y = select(open, b.y, clamp(b.y, ceil(lay(lo)), max(floor(lay(hi)), ceil(lay(lo))))) as N;
    } else {
      reach = (textureLoad as any)(this.map, (ivec2 as any)(ix, iy)).toVar() as N; const lv = (textureLoad as any)(this.map, (ivec2 as any)(ix.add(int(mSize.x)), iy)).toVar() as N;
      room = on.and(lv.z.greaterThan(0.5)).and(q.y.greaterThan(lv.x.sub(0.06))).and(q.y.lessThan(lv.y.add(0.06))).toVar() as N; ya = clamp(a.y, 0, iN.y.sub(1)) as N;
      const over = q.y.greaterThan(lv.y), under = q.y.lessThan(lv.x.sub(0.05));
      y = select(over, max(b.y, ceil(lay(lv.y as N))), select(under, min(b.y, floor(lay(lv.x as N))), max(min(b.y, floor(lay(lv.y as N))), ceil(lay(lv.x as N))))) as N;
    }
    return { room, reach, on, a, b, y, ya };
  }
  /** what reaches the pixel being drawn: what lands on it, what it would mirror along `r`, how far to believe them, and whether it is indoors */
  read(n: N, r: N) {
    const { iN, oN, dims } = this as unknown as Record<string, N>, { room, reach, on, a, b, y, ya } = this.where();
    const inner = vec3(clamp(a.x, reach.x, reach.y), ya, clamp(a.z, reach.z, reach.w)) as N;
    const outer = vec3(clamp(b.x, 0, oN.x.sub(1)), clamp(y, 0, oN.y.sub(1)), clamp(b.z, 0, oN.z.sub(1))) as N;
    const c = select(room, inner, outer) as N, nz = select(room, iN.z, oN.z) as N, z0 = select(room, float(0), iN.z.mul(3)) as N;
    const at = vec3(c.x.add(0.5), c.y.add(0.5), z0.add(c.z).add(0.5)).div(dims).toVar() as N, dz = nz.div(dims.z) as N;
    const s = (k: number) => (texture3D as any)(this.atlas, at.add(vec3(0, 0, dz.mul(k)))).level(0).toVar() as N, R = s(0), G = s(1), B = s(2);
    const l0 = vec3(R.x, G.x, B.x).toVar() as N, len = vec3(length(R.yzw), length(G.yzw), length(B.yzw)).toVar() as N, f = min(len.div(max(l0, 1e-6)), 0.999).toVar() as N;
    const way = (d: N) => vec3(dot(R.yzw, d as any), dot(G.yzw, d as any), dot(B.yzw, d as any)) as N;
    const t = way(n).div(max(len, 1e-6)).mul(0.5).add(0.5) as N, p = f.mul(2).add(1) as N, k = f.oneMinus().div(f.add(1)).toVar() as N;
    const lands = l0.mul(k.add(k.oneMinus().mul(p.add(1)).mul(pow(max(t, 1e-4), p)))).mul(Math.PI).toVar('giLands') as N;
    const mirror = max(l0.add(way(r).mul(2.4)), 0).toVar('giMirror') as N;
    // the outdoor lattice hands over to the plain sky light over its last few metres
    const edge = min(min(b.x.add(0.5), oN.x.sub(0.5).sub(b.x)), min(b.z.add(0.5), oN.z.sub(0.5).sub(b.z))) as N;
    const sure = select(room, float(1), clamp(edge.div(2), 0, 1).mul(this.deep > 1 ? float(1) : select(on, float(1), float(0)))).mul(this.amount as any).toVar('giSure') as N;
    return { lands, mirror, sure, room: select(room, float(1), float(0)).mul(this.amount as any) as N };
  }
  /** what lands on something out of doors at `p` that faces `n` */
  outdoors(p: N, n: N): N {
    const { iN, oN, oMin, oStep, dims } = this as unknown as Record<string, N>, b = p.sub(oMin).div(oStep).sub(0.5) as N, at = vec3(clamp(b.x, 0, oN.x.sub(1)).add(0.5), clamp(b.y, 0, oN.y.sub(1)).add(0.5), iN.z.mul(3).add(clamp(b.z, 0, oN.z.sub(1))).add(0.5)).div(dims).toVar() as N, dz = oN.z.div(dims.z) as N;
    const s = (k: number) => (texture3D as any)(this.atlas, at.add(vec3(0, 0, dz.mul(k)))).level(0).toVar() as N, R = s(0), G = s(1), B = s(2);
    return max(vec3(R.x, G.x, B.x).mul(Math.PI).add(vec3(dot(R.yzw, n as any), dot(G.yzw, n as any), dot(B.yzw, n as any)).mul(2 * Math.PI)), 0) as N;
  }
  /** how thick the trees stand over a place, 0 to 1 */
  shade(): N { return (texture as any)(this.crowns, (positionWorld as N).xz.sub(this.cMin as any).div(this.cSpan as any)).level(0).x.mul(this.cOn as any) as N; }
  /** how much of the open sky gets down to a place under trees, beyond the lattice */
  gap(): N {
    const uv = (positionWorld as N).xz.sub(this.cMin as any).div(this.cSpan as any) as N, c = (texture as any)(this.crowns, uv).level(0).toVar() as N, h = (positionWorld as N).y.sub(c.y) as N;
    const deep = c.x.mul(clamp(c.z.sub(h).div(max(c.z.mul(0.55), 0.5)), 0, 1)) as N, in_ = clamp(min(min(uv.x, uv.x.oneMinus()), min(uv.y, uv.y.oneMinus())).mul(20), 0, 1) as N;
    return mix(float(1), (float(0.26) as N).add(deep.mul(-1.9).exp().mul(0.74)), in_.mul(this.cOn as any)) as unknown as N;
  }
  /** whether a place is in a room */
  inRoom(x: number, y: number, z: number) { return !!this.level({ x, y, z }); }
  /** the light at a place indoors, from what the tracer found there: red, green, blue; null outdoors */
  level(p: { x: number; y: number; z: number }): [number, number, number] | null {
    const P = this.plan, d = (this.atlas.image as unknown as { data: Uint16Array }).data; if (!P || d.length < 16) return null;
    const m = P.map, i = Math.floor((p.x - m.x0) / m.cell), j = Math.floor((p.z - m.z0) / m.cell); if (i < 0 || j < 0 || i >= m.w || j >= m.h) return null;
    const r = (this.map.image as unknown as { data: Float32Array }).data, L = P.inner, un = THREE.DataUtils.fromHalfFloat; let o = (j * m.w * 2 + i) * 4, y0 = 0, y1 = L.n[1] - 1;
    if (this.deep > 1) {
      const k = j * m.w + i, all = m.w * m.h; let own = -1; for (let g = 0; g < this.deep && own < 0; g++) { const a = ((g >> 1) * all + k) * 4 + (g & 1) * 2; if (r[a + 1] < 2500 && p.y > r[a] - 0.1 && p.y < r[a + 1] + 0.1) { own = g; y0 = Math.max(0, Math.ceil((r[a] - L.min[1]) / L.step[1] - 0.501)); y1 = Math.min(y1, Math.floor((r[a + 1] - L.min[1]) / L.step[1] - 0.499)); } } if (own < 0) return null;
      o = ((this.deep / 2 + own) * all + k) * 4;
    } else if (r[o + m.w * 4 + 2] < 0.5) return null;
    const x = Math.max(r[o], Math.min(r[o + 1], Math.round((p.x - L.min[0]) / L.step[0] - 0.5))), z = Math.max(r[o + 2], Math.min(r[o + 3], Math.round((p.z - L.min[2]) / L.step[2] - 0.5))), y = Math.max(y0, Math.min(y1, Math.round((p.y - L.min[1]) / L.step[1] - 0.5)));
    return [0, 1, 2].map((a) => un(d[((a * L.n[2] + z) * P.tex.h * P.tex.w + y * P.tex.w + x) * 4])) as [number, number, number];
  }
  dispose() { this.stop(); this.atlas.dispose(); this.map.dispose(); this.crowns.dispose(); }
}

/** the traced light in use on this page, if any */
let live: TracedLight | null = null;
/** what of the pixel being drawn is kept: all of it indoors */
const kept = property('float', 'giKept') as unknown as N;
class RoomLight extends THREE.EnvironmentNode {
  static get type() { return 'RoomLight'; }
  constructor(env: unknown, private from: TracedLight) { super(env as never); }
  setup(builder: any) {
    const ctx = builder.context, R = ctx.radiance, I = ctx.iblIrradiance, model = ctx.lightingModel, coat = model?.clearcoatRadiance ?? null;
    const shine = vec3(0).toVar('skyShine') as N, glow = vec3(0).toVar('skyGlow') as N, coatShine = coat ? (vec3(0).toVar('skyCoat') as N) : null;
    ctx.radiance = shine; ctx.iblIrradiance = glow; if (coat) model.clearcoatRadiance = coatShine;
    super.setup(builder);
    ctx.radiance = R; ctx.iblIrradiance = I; if (coat) model.clearcoatRadiance = coat;
    const mirrorOf = (nv: N) => (positionViewDirection as N).negate().reflect(nv).transformDirection(cameraWorldMatrix) as N;
    const n = normalWorld as N, g = this.from.read(n, mirrorOf(normalView as N)), gap = this.from.gap().toVar() as N; (kept as any).assign(mix(this.from.held as unknown as N, float(1), g.room));
    // green comes through leaves better than the rest
    const open = glow.mul(gap).mul(mix(vec3(0.86, 1.0, 0.72), vec3(1), gap)) as N;
    // a camera set for the day takes most of the grass and the sky out of a white wall in the shade: a building opened from a file keeps its own colours
    const lands = this.from.deep > 1 ? (mix(vec3(dot(g.lands, LUM)), g.lands, mix(float(0.6), float(0.82), g.room)) as N) : g.lands;
    const got = mix(open, lands, g.sure) as unknown as N;
    I.addAssign((got as any).add(glow.mul(0.018).mul(mix(float(1), this.from.stray as unknown as N, g.room))));
    // a place that gets a tenth of the open sky mirrors a tenth of it; a room mirrors itself
    const seen = clamp(dot(g.lands, LUM).div(max(dot(glow, LUM as any), 1e-4)).mul(1.15), 0, 1) as N, part = mix(gap, seen, g.sure) as N;
    // (a mirror on a wall shows the room it is in, softly, and not the sky)
    const own = !!builder.material.envNode && !/mirror/.test(builder.material.name ?? ''), fix = (s: N) => (own ? mix(s.mul(mix(float(1), this.from.glare as unknown as N, g.room)), g.mirror.mul(0.5), g.room.mul(this.from.roomy as any) as any) : mix(s.mul(part), g.mirror.add(s.mul(seen).mul(0.25)), g.room)) as N;
    R.addAssign(fix(shine)); if (coat && coatShine) coat.addAssign(fix(coatShine));
    void clearcoatNormalView;
  }
}
let fitted = false;
/** from here on every surface asks `t` for its light */
export function useTraced(t: TracedLight | null) {
  live = t; if (fitted) return; fitted = true;
  const P = THREE.MeshStandardNodeMaterial.prototype as unknown as { setupEnvironment: (b: unknown) => unknown; setupOutput: (b: unknown, o: unknown) => unknown }, was = P.setupEnvironment, out = P.setupOutput, met = new WeakSet<object>();
  P.setupEnvironment = function (this: unknown, b: unknown) { const e = was.call(this, b) as { envNode?: unknown } | null; if (!e || !live) return e; met.add(b as object); return new RoomLight(e.envNode, live); };
  P.setupOutput = function (this: unknown, b: unknown, o: unknown) { const c = out.call(this, b, o) as N; return met.has(b as object) ? vec4((c.rgb as N).mul(kept as any) as any, c.a) : c; };
}
export type { Lamp, Lights };
