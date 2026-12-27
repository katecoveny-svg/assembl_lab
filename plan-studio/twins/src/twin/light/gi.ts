// The traced light at every pixel. three.js lights a surface from its environment the same way wherever it stands: under a deck, at the
// back of a room or out on the grass. Here that glow is swapped for what the tracer found at that spot (trace.ts), so rooms are lit
// through their own windows, the underside of a deck is dim, and a timber floor warms the wall beside it.
import * as THREE from 'three/webgpu';
import { bentNormalView, cameraPosition, cameraWorldMatrix, ceil, clamp, clearcoatNormalView, dot, float, floor, int, ivec2, length, max, min, mix, normalView, normalWorld, normalWorldGeometry, positionViewDirection, positionWorld, pow, select, smoothstep, texture, texture3D, textureLoad, uniform, vec2, vec3 } from 'three/tsl';
import type { FloorRect, Lamp, Lights, Plan, Soup } from './trace';
void bentNormalView; void smoothstep; void texture;

type N = ReturnType<typeof float> & Record<string, any>;
const LUM = vec3(0.25, 0.6, 0.15);

export class TracedLight {
  /** how much of the traced light is in: 0 leaves the plain sky light */
  amount = uniform(0);
  private iMin = uniform(new THREE.Vector3()); private iStep = uniform(new THREE.Vector3(1, 1, 1)); private iN = uniform(new THREE.Vector3(1, 1, 1));
  private oMin = uniform(new THREE.Vector3()); private oStep = uniform(new THREE.Vector3(1, 1, 1)); private oN = uniform(new THREE.Vector3(1, 1, 1));
  private mMin = uniform(new THREE.Vector2()); private mCell = uniform(1); private mSize = uniform(new THREE.Vector2(1, 1)); private dims = uniform(new THREE.Vector3(1, 1, 1));
  private atlas: THREE.Data3DTexture; private map: THREE.DataTexture;
  /** crowns over the wider ground: [cover, level of the ground, how high they stand] */
  private crowns: THREE.DataTexture; private cMin = uniform(new THREE.Vector2(-1e5, -1e5)); private cSpan = uniform(1); private cOn = uniform(0);
  private worker: Worker | null = null; private seq = 0; private got: ((ok: boolean) => void)[] = [];
  plan: Plan | null = null; stats = { gather: 0, build: 0, trace: 0, points: 0, tris: 0 };
  /** told each time new light has gone in */
  onLight: (() => void) | null = null;

  constructor() {
    this.atlas = new THREE.Data3DTexture(new Uint16Array(4), 1, 1, 1); this.atlas.format = THREE.RGBAFormat; this.atlas.type = THREE.HalfFloatType; this.atlas.minFilter = this.atlas.magFilter = THREE.LinearFilter; this.atlas.needsUpdate = true;
    this.map = new THREE.DataTexture(new Float32Array(8), 2, 1, THREE.RGBAFormat, THREE.FloatType); this.map.needsUpdate = true;
    this.crowns = new THREE.DataTexture(new Uint16Array(4), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType); this.crowns.magFilter = this.crowns.minFilter = THREE.LinearFilter; this.crowns.needsUpdate = true;
  }

  /** hands the building to the worker; resolves when its rays are cast, or false if this browser cannot */
  start(soup: Soup, floors: FloorRect[], house: { min: [number, number, number]; max: [number, number, number] }, opt: Record<string, number>): Promise<boolean> {
    return new Promise((done) => {
      try { this.worker = new Worker(new URL('./trace.worker.ts', import.meta.url), { type: 'module' }); } catch (e) { console.warn('no worker for the light', e); done(false); return; }
      const w = this.worker; w.onerror = (e) => { console.warn('the light could not be traced', e.message); done(false); this.settle(false); };
      w.onmessage = (e: MessageEvent) => {
        const m = e.data;
        if (m.error) { console.warn('the light could not be traced', m.error); done(false); this.settle(false); return; }
        if (m.plan) { this.shape(m.plan, m.map); this.stats.build = m.ms; this.stats.points = m.points; this.stats.tris = m.tris; done(true); return; }
        if (m.data) { this.stats.trace = m.ms; if (m.id === this.seq) this.take(m.data); this.settle(true); }
      };
      w.postMessage({ soup, floors, house, opt }, [soup.pos.buffer, soup.rgb.buffer, soup.kind.buffer]);
    });
  }
  private settle(ok: boolean) { const g = this.got; this.got = []; for (const f of g) f(ok); }
  /** works the light out again for this sun, sky and lamps; resolves when it is in */
  light(lights: Lights): Promise<boolean> { if (!this.worker) return Promise.resolve(false); this.worker.postMessage({ id: ++this.seq, lights }); return new Promise((r) => this.got.push(r)); }

  private shape(p: Plan, map: Float32Array) {
    this.plan = p; const v = (u: { value: THREE.Vector3 }, a: number[]) => u.value.set(a[0], a[1], a[2]);
    v(this.iMin, p.inner.min); v(this.iStep, p.inner.step); v(this.iN, p.inner.n); v(this.oMin, p.outer.min); v(this.oStep, p.outer.step); v(this.oN, p.outer.n); v(this.dims, [p.tex.w, p.tex.h, p.tex.d]);
    this.mMin.value.set(p.map.x0, p.map.z0); this.mCell.value = p.map.cell; this.mSize.value.set(p.map.w, p.map.h);
    this.map.image = { data: map, width: p.map.w * 2, height: p.map.h } as never; this.map.minFilter = this.map.magFilter = THREE.NearestFilter; this.map.generateMipmaps = false; this.map.dispose(); this.map.needsUpdate = true;
  }
  private take(data: Uint16Array) { const t = this.plan!.tex; this.atlas.image = { data, width: t.w, height: t.h, depth: t.d } as never; this.atlas.dispose(); this.atlas.needsUpdate = true; this.onLight?.(); }

  /** trees over the ground further out, as a small picture from above: how thick the cover is, the ground's level and the height of the crowns */
  cover(n: number, min: [number, number], span: number, data: Uint16Array) { this.crowns.image = { data, width: n, height: n } as never; this.crowns.dispose(); this.crowns.needsUpdate = true; this.cMin.value.set(min[0], min[1]); this.cSpan.value = span; this.cOn.value = 1; }

  /** what reaches the pixel being drawn: what lands on it, what it would mirror along `r`, how far to believe them, and whether it is indoors */
  read(n: N, r: N) {
    const { iMin, iStep, iN, oMin, oStep, oN, mMin, mCell, mSize, dims } = this as unknown as Record<string, N>;
    const g0 = normalWorldGeometry as N, away = (cameraPosition as N).sub(positionWorld), ng = g0.mul(select((dot as any)(g0, away).lessThan(0), float(-1), float(1)));
    const q = (positionWorld as N).add(ng.mul(0.11)).toVar('giPlace') as N, m = q.xz.sub(mMin).div(mCell).toVar() as N;
    const on = m.x.greaterThan(0).and(m.y.greaterThan(0)).and(m.x.lessThan(mSize.x)).and(m.y.lessThan(mSize.y));
    const ix = int(clamp(m.x, 0, mSize.x.sub(1))) as N, iy = int(clamp(m.y, 0, mSize.y.sub(1))) as N;
    const reach = (textureLoad as any)(this.map, (ivec2 as any)(ix, iy)).toVar() as N, lv = (textureLoad as any)(this.map, (ivec2 as any)(ix.add(int(mSize.x)), iy)).toVar() as N;
    const room = on.and(lv.z.greaterThan(0.5)).and(q.y.greaterThan(lv.x.sub(0.06))).and(q.y.lessThan(lv.y.add(0.06))).toVar() as N;
    const a = q.sub(iMin).div(iStep).sub(0.5).toVar() as N, b = q.sub(oMin).div(oStep).sub(0.5).toVar() as N;
    const inner = vec3(clamp(a.x, reach.x, reach.y), clamp(a.y, 0, iN.y.sub(1)), clamp(a.z, reach.z, reach.w)) as N;
    const lay = (y: N) => y.sub(oMin.y).div(oStep.y).sub(0.5) as N, over = q.y.greaterThan(lv.y), under = q.y.lessThan(lv.x.sub(0.05));
    const y = select(over, max(b.y, ceil(lay(lv.y as N))), select(under, min(b.y, floor(lay(lv.x as N))), max(min(b.y, floor(lay(lv.y as N))), ceil(lay(lv.x as N))))) as N;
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
    const sure = select(room, float(1), clamp(edge.div(2), 0, 1).mul(select(on, float(1), float(0)))).mul(this.amount as any).toVar('giSure') as N;
    return { lands, mirror, sure, room: select(room, float(1), float(0)).mul(this.amount as any) as N };
  }
  /** how thick the trees stand over a place, 0 to 1 */
  shade(): N { return (texture as any)(this.crowns, (positionWorld as N).xz.sub(this.cMin as any).div(this.cSpan as any)).level(0).x.mul(this.cOn as any) as N; }
  /** how much of the open sky gets down to a place under trees, beyond the lattice */
  gap(): N {
    const uv = (positionWorld as N).xz.sub(this.cMin as any).div(this.cSpan as any) as N, c = (texture as any)(this.crowns, uv).level(0).toVar() as N, h = (positionWorld as N).y.sub(c.y) as N;
    const deep = c.x.mul(clamp(c.z.sub(h).div(max(c.z.mul(0.55), 0.5)), 0, 1)) as N, in_ = clamp(min(min(uv.x, uv.x.oneMinus()), min(uv.y, uv.y.oneMinus())).mul(20), 0, 1) as N;
    return mix(float(1), (float(0.26) as N).add(deep.mul(-1.9).exp().mul(0.74)), in_.mul(this.cOn as any)) as unknown as N;
  }
  /** the light at a place indoors, from what the tracer found there: red, green, blue; null outdoors */
  level(p: { x: number; y: number; z: number }): [number, number, number] | null {
    const P = this.plan, d = (this.atlas.image as unknown as { data: Uint16Array }).data; if (!P || d.length < 16) return null;
    const m = P.map, i = Math.floor((p.x - m.x0) / m.cell), j = Math.floor((p.z - m.z0) / m.cell); if (i < 0 || j < 0 || i >= m.w || j >= m.h) return null;
    const r = (this.map.image as unknown as { data: Float32Array }).data, o = (j * m.w * 2 + i) * 4, L = P.inner, un = THREE.DataUtils.fromHalfFloat; if (r[o + m.w * 4 + 2] < 0.5) return null;
    const x = Math.max(r[o], Math.min(r[o + 1], Math.round((p.x - L.min[0]) / L.step[0] - 0.5))), z = Math.max(r[o + 2], Math.min(r[o + 3], Math.round((p.z - L.min[2]) / L.step[2] - 0.5))), y = Math.max(0, Math.min(L.n[1] - 1, Math.round((p.y - L.min[1]) / L.step[1] - 0.5)));
    return [0, 1, 2].map((a) => un(d[((a * L.n[2] + z) * P.tex.h * P.tex.w + y * P.tex.w + x) * 4])) as [number, number, number];
  }
  dispose() { this.worker?.terminate(); this.worker = null; this.atlas.dispose(); this.map.dispose(); this.crowns.dispose(); }
}

/** the traced light in use on this page, if any */
let live: TracedLight | null = null;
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
    const n = normalWorld as N, g = this.from.read(n, mirrorOf(normalView as N)), gap = this.from.gap().toVar() as N;
    // green comes through leaves better than the rest
    const open = glow.mul(gap).mul(mix(vec3(0.86, 1.0, 0.72), vec3(1), gap)) as N;
    I.addAssign(mix(open, g.lands, g.sure).add(glow.mul(0.018)));
    // a place that gets a tenth of the open sky mirrors a tenth of it; a room mirrors itself
    const seen = clamp(dot(g.lands, LUM).div(max(dot(glow, LUM as any), 1e-4)).mul(1.15), 0, 1) as N, part = mix(gap, seen, g.sure) as N;
    const own = !!builder.material.envNode, fix = (s: N) => (own ? s : mix(s.mul(part), g.mirror.add(s.mul(seen).mul(0.25)), g.room)) as N;
    R.addAssign(fix(shine)); if (coat && coatShine) coat.addAssign(fix(coatShine));
    void clearcoatNormalView;
  }
}
let fitted = false;
/** from here on every surface asks `t` for its light */
export function useTraced(t: TracedLight | null) {
  live = t; if (fitted) return; fitted = true;
  const P = THREE.MeshStandardNodeMaterial.prototype as unknown as { setupEnvironment: (b: unknown) => unknown }, was = P.setupEnvironment;
  P.setupEnvironment = function (this: unknown, b: unknown) { const e = was.call(this, b) as { envNode?: unknown } | null; return e && live ? new RoomLight(e.envNode, live) : e; };
}
export type { Lamp, Lights };
