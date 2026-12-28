// Slow light: one lamp in any building that has been opened here, its light let across the room at a walk. What falls straight on a surface
// is drawn to the pixel, with its shadows, by a real light that is only as far along as it has got; what has come off other things is mixed
// into the block of light the surfaces already read, as the tracer worked it out for when light had gone that far (slowtrace.ts). The rest of the page stays as it is.
import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, cross, cubeTexture, distance, dot, exp, float, fwidth, length, lights, max, mix, mrt, mx_noise_float, normalLocal, normalWorldGeometry, normalize, positionWorld, select, smoothstep, transformNormalToView, uv, vec3, vec4 } from 'three/tsl';
import type { App } from '../app';
import { shared, wake } from './gi';
import type { Fitting } from './gather';
import { sunGate } from './gate';
import { KEPT, KNEE, LUM, STEP, type Found, type PartName, type SlowLamp, type Slowed } from './slowtrace';
import { LEAK, type Day, type Look } from './slowday';
import { half } from './trace';

type N = ReturnType<typeof float> & Record<string, any>;
/** the lamp's shadows are drawn by what is on this layer: the building and what is in it, but not the lamp itself */
const LAYER = 7, NEAR = 0.05, FAR = 26;

/** the lamp as the surfaces see it */
class SlowLamplight {
  /** where the lamp is; how far its light has gone; and how far behind it the dark has, if it was put out again */
  at = shared(new THREE.Vector3()); went = shared(-1); gone = shared(-9);
  colour = shared(new THREE.Color(1, 1, 1)); shape = shared(new THREE.Vector3(1, 0, 0)); edge = shared(new THREE.Vector3(0.26, 0.5, 0.16)); wide = shared(0.1);
  /** how much of the light that sets off towards a place `far` from the lamp is on it now: nothing before it gets there, nothing once it has passed */
  here(far: N): N { const { went, gone } = this as unknown as Record<string, N>, w = 0.035; return smoothstep(far.sub(w), far.add(w), went).sub(smoothstep(far.sub(w), far.add(w), gone)) as unknown as N; }
  /** what the lamp sends towards the pixel being drawn */
  sends(): N {
    const { at, went, colour, shape, edge, wide } = this as unknown as Record<string, N>, v = (positionWorld as unknown as N).sub(at).toVar() as N, d = length(v).toVar() as N, down = v.y.negate().div(max(d, 1e-3)) as N;
    const up = mix(shape.z, shape.y, smoothstep(edge.y.negate().sub(edge.z), edge.y.negate().add(edge.z), down)), all = mix(up, shape.x, smoothstep(edge.x.sub(edge.z), edge.x.add(edge.z), down));
    // where the light is only just landing it stands out a little, so the eye can follow it
    const fresh = exp(went.sub(d).div(0.16).pow(2).negate()).mul(0.9).add(1);
    return colour.mul(all).mul(this.here(d)).mul(fresh).mul(d.mul(d).div(d.mul(d).add(wide.mul(wide)))) as N;
  }
}
/** the edge of a shadow the lamp throws, evenly soft: looked for at places round the pixel on its own surface */
const lampEdge = (few: boolean) => {
  const at = few ? [-0.62, 0.62] : [-1.2, -0.4, 0.4, 1.2], w = few ? [1, 1] : [0.7, 1, 1, 0.7], all = w.reduce((a, b) => a + b, 0) ** 2, A = FAR / (FAR - NEAR), B = (NEAR * FAR) / (FAR - NEAR);
  return Fn(({ depthTexture, bd3D, distance: far }: any) => {
    const p = bd3D.mul(far).toVar() as N, g = normalWorldGeometry as unknown as N, n = g.mul(select(dot(g, p as any).greaterThan(0), float(-1), float(1))).toVar() as N, u = normalize(cross(n as any, select(abs(n.y).lessThan(0.9), vec3(0, 1, 0), vec3(1, 0, 0)) as any)).toVar() as unknown as N, v = cross(n as any, u as any).toVar() as unknown as N, r = far.mul(0.011).add(0.006).toVar() as N, o = p.add(n.mul(far.mul(0.004).add(0.008))).toVar() as N;
    let sum: N | null = null; at.forEach((x, i) => at.forEach((y, j) => { const q = o.add(u.mul(r.mul(x))).add(v.mul(r.mul(y))).toVar() as N, a = abs(q as any) as unknown as N, z = max(max(a.x, a.y), a.z), s = (cubeTexture as any)(depthTexture, normalize(q as any)).compare(float(A).sub(float(B).div(z))).mul(w[i] * w[j]) as N; sum = sum ? (sum.add(s) as N) : s; }));
    return sum!.div(all);
  });
};

/** which of the rooms the file names a place is in: straight up from it, the way out is crossed an odd number of times */
function named(root: THREE.Object3D | null) {
  const list = ((root as THREE.Object3D | null)?.userData.spaces ?? []) as { name: string; pos: Float32Array }[], v = new THREE.Vector3();
  return (x: number, y: number, z: number): string => {
    if (!list.length) return ''; root!.worldToLocal(v.set(x + 0.011, y, z + 0.007)); for (const { name, pos: p } of list) {
      let odd = false; for (let i = 0; i < p.length; i += 9) {
        const ax = p[i] - v.x, az = p[i + 2] - v.z, bx = p[i + 3] - v.x, bz = p[i + 5] - v.z, cx = p[i + 6] - v.x, cz = p[i + 8] - v.z, u = bx * cz - bz * cx, w = cx * az - cz * ax, t = ax * bz - az * bx; if (!((u > 0 && w > 0 && t > 0) || (u < 0 && w < 0 && t < 0))) continue;
        if ((u * p[i + 1] + w * p[i + 4] + t * p[i + 7]) / (u + w + t) > v.y) odd = !odd;
      } if (odd) return name.replace(/[_\s]+/g, ' ');
    } return '';
  };
}
export interface View { eye: number[]; look: number[] }
/** a lamp that can be switched on: where it is, what sort, and which room it is in */
export interface Place extends SlowLamp { room: string; kind: 'dome' | 'cloth' | 'ceiling'; fitting?: Fitting; view?: View; /** a place chosen by eye, for a wide screen and for a tall one */ set?: { wide: View; tall: View } }
const WARM: [number, number, number] = [1, 0.8, 0.57];

export class SlowLight {
  on = false; lamps: Place[] = []; now = -1; found: Found | null = null; curve: number[] = [];
  readonly nodes = new SlowLamplight(); private light = new THREE.PointLight(0xffffff, 1, FAR, 2); private seq = 0; private wait = new Map<number, (m: any) => void>();
  private lens: THREE.MeshStandardNodeMaterial | null = null; private group = new THREE.Group(); private swapped: [THREE.Mesh, THREE.Material | THREE.Material[]][] = []; private undo: [THREE.Material, unknown][] = []; private lit = new Map<THREE.Material, THREE.Material>();
  /** how the eye is set for the room, and the colour it takes out of it */
  private full = 1; private light0: { l: { cell: Int32Array; step: Int32Array; time: Float32Array }; g: Float32Array; base: Float32Array; /** by day: which way each colour ends up coming from, and the light with nothing held back */ more?: Float32Array; whole?: Float32Array } | null = null;
  /** the blinds are being used, not a lamp: the hour the day is let in at, how much of the room the sun is on then, and how far in it gets */
  day = false; hour = 0; sunlit = 0; deep = 0; private date: string | undefined; private far = -1; private back = -9; private blind: THREE.Mesh | null = null; readonly tint = new THREE.Color(1, 1, 1); private kept: Record<string, number | boolean> = {}; private yaw = 0; private pitch = 0;
  constructor(private app: App) {
    const l = this.light; l.name = 'slow_lamp'; l.visible = false; l.castShadow = true; (l as unknown as { colorNode: unknown }).colorNode = this.nodes.sends(); const s = l.shadow; s.mapSize.set(512, 512); s.camera.near = NEAR; s.camera.far = FAR; s.camera.layers.set(LAYER); s.autoUpdate = false; s.bias = 0;
    (s as unknown as { filterNode: unknown }).filterNode = lampEdge(app.phone); this.group.name = 'slow_lights'; this.group.visible = false; app.scene.add(l, this.group); app.traced!.hear = (m) => { if (m.slow === 'all') { const w = [...this.wait.values()]; this.wait.clear(); for (const f of w) f(m); return; } const f = this.wait.get(m.slow); this.wait.delete(m.slow); f?.(m); };
  }
  private send(what: string, m: Record<string, unknown>): Promise<any> { const id = ++this.seq; return new Promise((ok) => { this.wait.set(id, ok); this.app.traced!.tell({ slow: id, what, ...m }); }); }
  private plain(l: Place): SlowLamp { return { p: l.p, i: l.i, colour: l.colour, shape: l.shape, ball: l.ball, own: l.own, floor: l.floor, wide: l.wide }; }

  /** the lamps there are: the ones that can be seen, and in a room with none a small light let into its ceiling */
  find(): Place[] {
    const a = this.app, b = a.built.traced!, out: Place[] = [], add = (p: number[], room: string, kind: Place['kind'], floor: number, fitting?: Fitting) => out.push({ p: p as [number, number, number], i: kind === 'ceiling' ? 20 : kind === 'dome' ? 20 : 9, colour: WARM, room, kind, fitting, floor,
      shape: kind === 'ceiling' ? [1, 0, 0, 0.3, 0.5, 0.2] : kind === 'dome' ? [1, 0, 0, 0.42, 0.5, 0.09] : [1, 0.4, 1, 0.78, 0.7, 0.06], ball: kind === 'ceiling' ? 0.045 : kind === 'dome' ? 0.08 : 0.06, own: kind === 'ceiling' ? 0.07 : (fitting?.r ?? 0.1) + 0.03, wide: kind === 'cloth' ? 0.17 : 0.08 });
    if (b.opened) {
      const h = a.traced!.hang; let root: THREE.Object3D | null = null; a.scene.traverse((o) => { if (o.userData.spaces) root = o; }); const inside = named(root); for (let i = 0; i < h.length; i += 4) add([h[i], h[i + 1] - 0.05, h[i + 2]], inside(h[i], h[i + 3] + 1.2, h[i + 2]), 'ceiling', h[i + 3]); return (this.lamps = out);
    }
    const rooms: { name: string; x0: number; x1: number; z0: number; z1: number; floor: number; ceil: number }[] = [], v = new THREE.Vector3();
    a.scene.traverse((o) => { const it = o.userData.interior as { rooms: { name: string; u0: number; u1: number; v0: number; v1: number; ceil: number }[] } | undefined; if (it) for (const r of it.rooms) { const p = o.localToWorld(v.set(r.u0, 0, r.v0)).clone(), q = o.localToWorld(v.set(r.u1, r.ceil, r.v1)); rooms.push({ name: r.name, x0: Math.min(p.x, q.x), x1: Math.max(p.x, q.x), z0: Math.min(p.z, q.z), z1: Math.max(p.z, q.z), floor: p.y, ceil: q.y }); } });
    for (const r of rooms) {
      const mine = a.fittings.filter((f) => f.p[0] > r.x0 - 0.05 && f.p[0] < r.x1 + 0.05 && f.p[2] > r.z0 - 0.05 && f.p[2] < r.z1 + 0.05 && f.p[1] > r.floor && f.p[1] < r.ceil);
      for (const f of mine) add([f.p[0], f.p[1] - (f.cloth ? 0 : 0.03), f.p[2]], r.name, f.cloth ? 'cloth' : 'dome', r.floor, f);
      if (!mine.length && !/robe|closet|cupboard|store|duct/i.test(r.name) && Math.min(r.x1 - r.x0, r.z1 - r.z0) > 0.9) add([(r.x0 + r.x1) / 2, r.ceil - 0.05, (r.z0 + r.z1) / 2], r.name, 'ceiling', r.floor);
    }
    // every part of a lamp that glows goes on and off with it: the lining of its shade as well as its bulb
    const c = new THREE.Vector3(); a.scene.traverse((o) => { const m = o as THREE.Mesh, k = m.material as THREE.MeshStandardMaterial | undefined; if (!m.isMesh || !k || Array.isArray(k) || !k.emissive || k.emissive.r + k.emissive.g + k.emissive.b < 0.05 || (m as THREE.InstancedMesh).isInstancedMesh) return;
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); c.copy(m.geometry.boundingSphere!.center).applyMatrix4(m.matrixWorld); const f = a.fittings.find((f) => Math.hypot(f.p[0] - c.x, f.p[1] - c.y, f.p[2] - c.z) < 0.3); if (f && !f.meshes.includes(m)) f.meshes.push(m); });
    return (this.lamps = out);
  }

  /** the rooms worth standing in, the best first: each with the lamp there that shows most of it. A big building is sampled, not searched */
  async rooms(most = 24): Promise<{ name: string; lamp: number; windows: number }[]> {
    const n = this.lamps.length, step = Math.max(1, n / most), aspect = this.app.camera.aspect, fov = this.wide, best = new Map<string, { name: string; lamp: number; worth: number; windows: number }>();
    for (let k = 0; k < n; k += step) { const i = Math.floor(k), l = this.lamps[i], m = await this.send('stand', { lamp: this.plain(l), aspect, fov }); if (!m.view) continue; l.view = m.view; const key = l.room || `#${i}`, was = best.get(key); if (!was || m.view.worth > was.worth) best.set(key, { name: l.room, lamp: i, worth: m.view.worth, windows: Math.max(m.windows, was?.windows ?? 0) }); }
    const all = [...best.values()].sort((a, b) => b.worth - a.worth); let blank = 0; return all.map((r) => ({ name: r.name || `Room ${++blank}`, lamp: r.lamp, windows: r.windows }));
  }
  /** which lamps can be seen from here, for marking them */
  async seen(): Promise<number[]> { const c = this.app.camera.position, near = this.lamps.map((l, i) => i).filter((i) => Math.hypot(...this.lamps[i].p.map((v, q) => v - c.getComponent(q))) < 12), m = await this.send('seen', { eye: c.toArray(), lamps: near.map((i) => this.plain(this.lamps[i])) }); return (m.seen as number[] | undefined)?.map((i) => near[i]) ?? []; }

  /** dusk outside, every light off, and this in charge of the picture */
  async enter() {
    if (this.on) return; const a = this.app, c = a.controls; this.on = true; if (!this.lamps.length) this.find();
    this.kept = { fov: a.camera.fov, enabled: c.enabled, max: c.maxPolarAngle, min: c.minPolarAngle, near: c.minDistance, far: c.maxDistance, damp: c.enableDamping, orbit: a.orbitOn }; c.enabled = false; c.enableDamping = false; c.maxPolarAngle = Math.PI - 0.02; c.minPolarAngle = 0.02; c.minDistance = 0.1; c.maxDistance = 1e4; a.orbitOn = false; a.controls.update();
    this.fit(); this.light.visible = true; this.group.visible = true; this.nodes.went.value = -1; this.nodes.gone.value = -9; await a.dusk(true);
    // every surface now has the lamp to learn about: they are made ready while its light is followed
    this.primed = a.prime(true);
  }
  private primed: Promise<void> | null = null;
  leave() {
    if (!this.on) return; const a = this.app, c = a.controls, k = this.kept; this.on = false; this.now = -1; this.found = null; this.light0 = null; this.light.visible = false; this.day = false; this.close(false); a.traced!.stray.value = a.traced!.glare.value = 1; sunGate.on.value = 0; this.bare(); this.group.visible = false; for (const [m, was] of this.swapped) m.material = was; this.swapped = [];
    for (const [m, was] of this.undo) if (was instanceof THREE.Vector2) (m as THREE.MeshStandardMaterial).normalScale.copy(was); else { (m as unknown as { lightsNode: unknown }).lightsNode = was; m.needsUpdate = true; } this.undo = [];
    a.camera.fov = k.fov as number; a.camera.updateProjectionMatrix(); c.enabled = k.enabled as boolean; c.maxPolarAngle = k.max as number; c.minPolarAngle = k.min as number; c.minDistance = k.near as number; c.maxDistance = k.far as number; c.enableDamping = k.damp as boolean; void a.dusk(false); a.wake(2);
  }
  /** the building throws the lamp's shadows; the lamps glow only while they are on */
  private fit() {
    const a = this.app, b = a.built.traced!, own = new Set(a.fittings.flatMap((f) => f.meshes)); b.house.traverse((o) => { if ((o as THREE.Mesh).isMesh && !own.has(o as THREE.Mesh)) o.layers.enable(LAYER); });
    const { at, went, gone } = this.nodes as unknown as Record<string, N>, glows = (r: number) => smoothstep(r + 0.06, r, distance(positionWorld as any, at as any)).mul(select(went.greaterThan(0), float(1), float(0))).mul(select(gone.greaterThan(0), float(0), float(1))) as unknown as N;
    for (const f of a.fittings) for (const m of f.meshes) {
      const was = m.material as THREE.MeshStandardMaterial; let mine = this.lit.get(was); if (!mine) { const n = new THREE.MeshPhysicalNodeMaterial(); n.name = `${was.name}_slow`; n.color.copy(was.color); n.map = was.map; n.normalMap = was.normalMap; n.roughness = was.roughness; n.side = was.side; n.transparent = was.transparent && !/bulb|globe/i.test(m.name); n.opacity = n.transparent ? was.opacity : 1; n.emissiveNode = vec3(...(WARM as [number, number, number])).mul(glows(f.r + 0.12)).mul(/opal|lens|bulb|globe/i.test(was.name + m.name) ? 9 : f.cloth ? 2.2 : 1.6) as never; mine = n; this.lit.set(was, n); }
      this.swapped.push([m, was]); m.material = mine;
    }
    const met = new Set<THREE.Material>(); b.house.traverse((o) => { const m = (o as THREE.Mesh).material; for (const k of Array.isArray(m) ? m : m ? [m] : []) met.add(k); });
    for (const k of met) { const m = k as THREE.MeshStandardNodeMaterial; if (/glass/.test(m.name)) { this.undo.push([m, m.lightsNode]); (m as unknown as { lightsNode: unknown }).lightsNode = lights([a.sun as never]); m.needsUpdate = true; } else if (m.normalScale) { const was = m.normalScale.clone(); this.undo.push([m, was]); m.normalScale.multiplyScalar(0.5); } }
    if (this.group.children.length) return; const top = this.lamps.filter((l) => l.kind === 'ceiling'); if (!top.length) return;
    const n = new THREE.MeshStandardNodeMaterial(); n.name = 'slow_lens'; n.color.set(0xf2ece2); n.roughness = 0.5; n.emissiveNode = vec3(...(WARM as [number, number, number])).mul(glows(0.1)).mul(9) as never; this.lens = n; const ring = new THREE.MeshStandardMaterial({ name: 'slow_ring', color: 0xe8e6e1, roughness: 0.45 }), m4 = new THREE.Matrix4();
    const mk = (g: THREE.BufferGeometry, mat: THREE.Material, up: number) => { const im = new THREE.InstancedMesh(g, mat, top.length); top.forEach((l, i) => im.setMatrixAt(i, m4.makeTranslation(l.p[0], l.p[1] + 0.05 - up, l.p[2]))); im.frustumCulled = false; im.raycast = () => {}; this.group.add(im); }; mk(new THREE.CylinderGeometry(0.045, 0.045, 0.006, 24), n, 0.008); mk(new THREE.TorusGeometry(0.054, 0.009, 10, 32).rotateX(Math.PI / 2), ring, 0.004);
  }
  /** how wide this screen sees */
  get wide() { const r = this.app.camera.aspect; return r >= 1 ? 52 : Math.min(74, 52 + (1 - r) * 44); }
  /** stands where a lamp is best watched from, and has its light worked out; false if something newer was asked for meanwhile */
  async choose(i: number, stay = false): Promise<boolean> {
    const a = this.app, l = this.lamps[i], me = (this.now = i); if (!l) return false; const lamp = this.plain(l), aspect = a.camera.aspect, fov = this.wide; this.nodes.went.value = -1; this.nodes.gone.value = -9; this.far = -1; this.back = -9;
    if (this.day) { this.day = false; this.close(false); a.traced!.stray.value = a.traced!.glare.value = 1; sunGate.on.value = 0; this.bare(); this.light0 = null; await a.dusk(true); if (this.now !== me || !this.on) return false; }
    if (!stay) { if (l.set) l.view = aspect >= 1 ? l.set.wide : l.set.tall; if (!l.view) { const m = await this.send('stand', { lamp, aspect, fov }); if (m.view) l.view = m.view; } if (this.now !== me) return false; if (l.view) this.standAt(l.view.eye, l.view.look); a.camera.fov = fov; a.camera.updateProjectionMatrix(); }
    const c = a.camera.position, t = a.controls.target, m = await this.send('light', { lamp, eye: c.toArray(), look: t.toArray(), aspect, fov }); if (this.now !== me || !this.on) return false; if (m.error) { console.warn('the light could not be slowed', m.error); return false; }
    this.lay(m.light); this.curve = m.light.curve; const n = this.nodes; n.at.value.set(...l.p); n.colour.value.setRGB(l.colour[0] * l.i, l.colour[1] * l.i, l.colour[2] * l.i); n.shape.value.set(l.shape[0], l.shape[1], l.shape[2]); n.edge.value.set(l.shape[3], l.shape[4], l.shape[5]); n.wide.value = l.wide;
    this.light.position.set(...l.p); this.light.updateMatrixWorld(); this.light.shadow.needsUpdate = true; if (m.eye) this.see(m.eye); a.traced!.stats.trace = m.ms; wake(a.scene); a.wake(1.5); return true;
  }
  /** every blind down, at the hour the sun gets furthest into this lamp's room, or at the hour `when`; then the light that will come in is worked out. False if something newer was asked for */
  async shade(i: number, stay = false, when: number | null = null): Promise<boolean> {
    const a = this.app, l = this.lamps[i], me = (this.now = i), t = a.traced!; if (!l) return false; const at = { p: l.p, floor: l.floor }, aspect = a.camera.aspect, fov = this.wide, mine = () => this.now === me && this.on; this.nodes.went.value = -1; this.nodes.gone.value = -9; this.far = -1; this.back = -9; sunGate.went.value = -1; sunGate.gone.value = -9;
    const day = document.getElementById('sundate') as HTMLInputElement | null, suns = a.suns(), m = await this.send('hour', { ...at, suns: when === null ? suns : suns.filter((s) => Math.abs(s.h - when) < 0.01) }); if (!mine()) return false; const h = when ?? m.best?.h ?? 11; this.sunlit = m.best?.lit ?? 0; this.deep = m.best?.deep ?? 0;
    if (!this.day || this.hour !== h || this.date !== day?.value) { this.day = true; this.hour = h; this.date = day?.value; this.light0 = null; await a.dusk(true, h); if (!mine()) return false; } sunGate.on.value = 1; this.close(true);
    if (!stay) { const v = (l.set && (aspect >= 1 ? l.set.wide : l.set.tall)) ?? (await this.send('standDay', { ...at, aspect, fov })).view ?? l.view; if (!mine()) return false; if (v) this.standAt(v.eye, v.look); a.camera.fov = fov; a.camera.updateProjectionMatrix(); }
    const d = await this.send('day', { ...at, fine: sunGate.fine, eye: a.camera.position.toArray(), look: a.controls.target.toArray(), ...(l.set && !stay ? (aspect >= 1 ? { aspect: 1.6, fov: 52 } : { aspect: 0.6, fov: 69.6 }) : { aspect, fov }) }); if (!mine()) return false; if (d.error) { console.warn('the day could not be slowed', d.error); return false; }
    this.clear(); this.meter(d.look); sunGate.take(d.light.gate); this.layDay(d.light); this.curve = d.light.curve; this.hang(); this.set(-1); wake(a.scene); a.wake(1.5); return true;
  }
  /** sets the eye the way a photographer would, by what is in the picture: the room at a good brightness, its brightest part not burnt out, its light a little on the warm side of
      white; and a grey film on the windows if what is outside them would be lost in the glare */
  private meter(k: Look | null) {
    const c = this.film.value; if (!k) { this.full = 1; this.tint.setRGB(1, 1, 1); c.setRGB(1, 1, 1); return; }
    const room = (0.33 * Math.pow(k.mid / 0.056, 0.15)) / k.mid, high = 1.6 / Math.max(k.top, 1e-4), good = room < high ? room : Math.cbrt(high * high * room), burnt = (k.peak * good) / 4.2; this.full = Math.max(0.65, Math.min(36, burnt > 1 ? good * Math.pow(burnt, -0.3) : good)); this.app.traced!.glare.value = Math.min(1, 1.6 / this.full); const w = k.light.map((v) => Math.pow(Math.max(v, 0.05), -0.85)); this.tint.setRGB(w[0] * 1.03, w[1], w[2] * 0.95);
    const g = w.map((v) => Math.pow(v, -0.55)), l = g[0] * LUM[0] + g[1] * LUM[1] + g[2] * LUM[2], s = Math.min(1 / Math.max(...g), Math.min(1, Math.pow(1.1 / Math.max(k.out * this.full, 1e-4), 0.85)) / l); c.setRGB(g[0] * s, g[1] * s, g[2] * s);
  }
  private film = shared(new THREE.Color(1, 1, 1)); private gel: THREE.Mesh | null = null;
  /** by day the sun's shadows are drawn close round the building, finely, so that none of it leaks past a door or a thin wall; and as they were again afterwards */
  private close(on: boolean) {
    const s = this.app.sun.shadow, c = s.camera as THREE.OrthographicCamera, P = this.app.traced!.plan!.inner; if (on === !!this.wasShadow) return;
    if (on) { this.wasShadow = [c.left, c.right, c.top, c.bottom, c.near, c.far, s.bias, s.normalBias]; const r = Math.max(25, Math.hypot(P.n[0] * P.step[0], P.n[2] * P.step[2]) / 2 + 12); c.left = c.bottom = -r; c.right = c.top = r; s.bias = -0.00015; s.normalBias = 0.016; sunGate.soft.value = 0.075 / (r * 2); sunGate.off.value = 4.5 / (c.far - c.near); }
    else { [c.left, c.right, c.top, c.bottom, c.near, c.far, s.bias, s.normalBias] = this.wasShadow!; this.wasShadow = null; } c.updateProjectionMatrix(); this.app.wake(1);
  }
  private wasShadow: number[] | null = null;
  private bare() { if (this.blind) this.blind.visible = this.gel!.visible = false; }
  /** a blind over every pane that has a room on one side of it and outdoors on the other: pale cloth, lit from outside, a little of it coming through */
  private hang() {
    if (this.blind) return; const t = this.app.traced!, all: { v: THREE.Vector3[]; n: THREE.Vector3; c: THREE.Vector3; r: number; /** how much gets through it, as it is drawn from indoors */ through: number }[] = [], m4 = new THREE.Matrix4(), v = [0, 1, 2].map(() => new THREE.Vector3()), n = new THREE.Vector3(), e = new THREE.Vector3(), side = new THREE.Vector3();
    this.app.built.traced!.house.traverse((o) => {
      const im = o as THREE.InstancedMesh, k = (Array.isArray(im.material) ? im.material[0] : im.material) as THREE.MeshPhysicalMaterial | undefined; if (!im.isMesh || !k || !(o.userData.glass || (/glass|pane|glaz/i.test(`${o.name} ${k.name}`) && (k.transparent || (k.transmission ?? 0) > 0.3)))) return;
      const g = im.geometry, p = g.getAttribute('position'), ix = g.index, tris = (ix ? ix.count : p.count) / 3; if (tris > 4000) return; const lets = Math.max(0.15, Math.min(1, (k.userData.through as number | undefined) ?? (k.transparent && !(k.transmission > 0) ? 1 - k.opacity : 1))), both = k.side === THREE.DoubleSide;
      for (let c = 0; c < (im.isInstancedMesh ? im.count : 1); c++) {
        m4.copy(o.matrixWorld); if (im.isInstancedMesh) { const q = new THREE.Matrix4(); im.getMatrixAt(c, q); m4.multiply(q); }
        for (let f = 0; f < tris; f++) {
          for (let q = 0; q < 3; q++) v[q].fromBufferAttribute(p, ix ? ix.getX(f * 3 + q) : f * 3 + q).applyMatrix4(m4); n.subVectors(v[1], v[0]).cross(e.subVectors(v[2], v[0])); const area = n.length() / 2; if (area < 0.012) continue; n.divideScalar(area * 2);
          const x = (v[0].x + v[1].x + v[2].x) / 3, y = (v[0].y + v[1].y + v[2].y) / 3, z = (v[0].z + v[1].z + v[2].z) / 3, front = t.inRoom(x + n.x * 0.3, y + n.y * 0.3, z + n.z * 0.3), rear = t.inRoom(x - n.x * 0.3, y - n.y * 0.3, z - n.z * 0.3); if (front === rear) continue; if (front) n.negate();
          const mid = new THREE.Vector3(x, y, z); all.push({ v: v.map((q) => q.clone()), n: n.clone(), c: mid, r: Math.max(...v.map((q) => q.distanceTo(mid))), through: front || both ? lets : 1 });
        }
      }
    });
    // a double-glazed window has four faces, and wants one blind: the one furthest in. What the rest of them take off the view is made up for by the film
    const P: number[] = [], M: number[] = [], U: number[] = [], C: number[] = [], q = new THREE.Vector3(), w1 = new THREE.Vector3(), w2 = new THREE.Vector3(), many = all.length > 4000;
    /** how much further out than `g` the face `f` is, where the two are one window; NaN where they are not */
    const past = (f: (typeof all)[0], g: (typeof all)[0]) => { const e = f.n.dot(q.subVectors(f.c, g.c)); if (Math.abs(e) > 0.2 || q.length() > g.r + 0.2 || g.n.dot(f.n) < 0.98) return NaN; const w = q.copy(f.c).addScaledVector(f.n, -e), s = [0, 1, 2].map((i) => w1.subVectors(g.v[(i + 1) % 3], g.v[i]).cross(w2.subVectors(w, g.v[i])).dot(g.n)); return s.every((k) => k > -1e-5) || s.every((k) => k < 1e-5) ? e : NaN; };
    for (const f of all) { let hid = false, lets = f.through; if (!many) for (const g of all) { if (g === f) continue; const e = past(f, g); if (e > 1e-4) { hid = true; break; } if (e <= 1e-4) lets *= g.through; } if (hid) continue; for (let i = 0; i < 3; i++) C.push(Math.min(5, 1 / lets)); side.set(-f.n.z, 0, f.n.x); if (side.lengthSq() < 0.01) side.set(1, 0, 0); side.normalize(); for (const p of f.v) { P.push(p.x - f.n.x * 0.008, p.y - f.n.y * 0.008, p.z - f.n.z * 0.008); M.push(f.n.x, f.n.y, f.n.z); U.push(p.dot(side), Math.abs(f.n.y) > 0.7 ? p.z : p.y); } }
    if (!P.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('clear', new THREE.Float32BufferAttribute(C, 1));
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }); m.name = 'slow_blind'; m.roughness = 1; const out = normalLocal as unknown as N, u = uv() as unknown as N, thread = (a: number, b: number, s: number) => (mx_noise_float((vec3 as any)(u.x.mul(a), u.y.mul(b), s)) as N).mul(float(1).div(fwidth(u.x.mul(a).add(u.y.mul(b)) as any).pow(2).add(1))) as N, weave = thread(420, 18, 0).add(thread(18, 420, 7)).mul(0.3).add((mx_noise_float((vec3 as any)(u.x.mul(3), u.y.mul(70), 3)) as N).mul(0.05)).add(1).toVar() as N;
    // it hangs in shallow folds: where one laps the next the cloth is double, and less comes through
    const f = u.y.div(0.29).fract().toVar() as N, lap = smoothstep(0.0, 0.02, f).sub(smoothstep(0.13, 0.15, f)) as unknown as N, fold = mix(float(1.03), float(0.93), f).mul(lap.mul(-0.27).add(1)) as unknown as N, cloth = vec3(1, 0.93, 0.82).mul(0.12).mul(weave as any).mul(fold as any) as unknown as N;
    m.colorNode = cloth as never; m.normalNode = transformNormalToView(out as any) as never; // (its glow is its own, not a haze over the whole picture)
    m.mrtNode = mrt({ emissive: vec4(0, 0, 0, 0) }) as never; m.emissiveNode = t.outdoors((positionWorld as unknown as N).add(out.mul(0.9)) as N, out).mul(cloth).div(Math.PI) as never;
    const b = (this.blind = new THREE.Mesh(g, m)); b.name = 'slow_blinds'; b.receiveShadow = true; b.castShadow = false; b.frustumCulled = false; b.raycast = () => {}; b.visible = false; this.app.scene.add(b);
    const f1 = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); f1.name = 'slow_film'; f1.fog = false; f1.colorNode = (this.film as unknown as N).mul(attribute('clear', 'float') as any) as never;
    const e1 = (this.gel = new THREE.Mesh(g, f1)); e1.name = 'slow_film'; e1.renderOrder = -5; e1.castShadow = e1.receiveShadow = false; e1.frustumCulled = false; e1.raycast = () => {}; e1.visible = false; this.app.scene.add(e1);
  }
  /** the eye is set for the room as it will be, with the lamp on */
  private see(e: { mid: number; top: number; before: number }) { this.full = Math.min(0.2 / Math.max(e.mid, 1e-4), 1.05 / Math.max(e.top, 1e-4)); this.tint.setRGB(0.91, 1, 1.2); }
  /** how much of the lamp's light is in the room now, 0 to 1 */
  get filled() { const at = (far: number) => { if (far <= 0 || !this.curve.length) return 0; const x = Math.min(this.curve.length - 1.001, far / STEP), i = Math.floor(x); return this.curve[i] + (this.curve[i + 1] - this.curve[i]) * (x - i); }; return Math.max(0, at(this.far) - (this.back > 0 ? at(this.back) : 0)); }
  /** the eye is wider open in the dark, and closes as the room fills */
  get exposure() { return this.full * (1 + (this.day ? 0.7 : 1.1) * (1 - this.filled) ** 1.6); }
  standAt(eye: number[], look: number[]) { const dx = look[0] - eye[0], dy = look[1] - eye[1], dz = look[2] - eye[2]; this.app.camera.position.set(eye[0], eye[1], eye[2]); this.yaw = Math.atan2(dz, dx); this.pitch = Math.atan2(dy, Math.hypot(dx, dz)); this.turn(0, 0); }
  /** looks round from where you stand: by how much of the picture's width and height */
  turn(x: number, y: number) {
    const a = this.app, c = a.camera, up = (c.fov * Math.PI) / 180; this.yaw -= x * 2 * Math.atan(Math.tan(up / 2) * c.aspect); this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch + y * up));
    const p = c.position, k = Math.cos(this.pitch); a.controls.target.set(p.x + Math.cos(this.yaw) * k * 3, p.y + Math.sin(this.pitch) * 3, p.z + Math.sin(this.yaw) * k * 3); a.controls.update(); a.wake(0.3);
  }
  /** how far the light has gone, in metres; and how far the dark behind it, if the lamp has been put out */
  set(went: number, gone = -9) {
    if (this.far === went && this.back === gone && !this.day) return; this.far = went; this.back = gone; const n = this.day ? sunGate : this.nodes; n.went.value = went; n.gone.value = gone; if (this.day) { if (this.blind) { this.blind.visible = went <= 0 || gone > 0; this.gel!.visible = !this.blind.visible; } this.app.traced!.stray.value = 0.2 * (LEAK + (1 - LEAK) * this.filled); } this.mix(went, gone); this.app.wake(0.15);
  }
  /** takes up what the tracer found for this lamp, and keeps what was there without it; the lamp before it is taken out first */
  private lay(l: Slowed) {
    this.clear(); const t = this.app.traced!, d = t.numbers, un = THREE.DataUtils.fromHalfFloat, n = l.cell.length, base = new Float32Array(n * 12);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { const o = (l.cell[i] + c * l.step[i]) * 4; for (let q = 0; q < 4; q++) base[i * 12 + c * 4 + q] = un(d[o + q]); }
    this.light0 = { l, g: l.rgb, base };
  }
  /** the same by day: what the blinds let through and what comes in by gaps stays; the rest is let in as it arrives, and ends as the tracer had it */
  private layDay(l: Day) {
    const t = this.app.traced!, d = t.numbers, un = THREE.DataUtils.fromHalfFloat, n = l.cell.length, whole = new Float32Array(n * 12), base = new Float32Array(n * 12), g = new Float32Array(n * 3), more = new Float32Array(n * 9), S = KEPT * 4;
    for (let i = 0; i < n; i++) { const k = l.share[i] * (1 - LEAK), end = i * S + S - 4; for (let c = 0; c < 3; c++) { const o = (l.cell[i] + c * l.step[i]) * 4, z = i * 12 + c * 4; for (let q = 0; q < 4; q++) { whole[z + q] = un(d[o + q]); base[z + q] = whole[z + q] * (1 - k); } g[i * 3 + c] = whole[z] * k; if (whole[z] > 1e-7) for (let q = 1; q < 4; q++) more[i * 9 + c * 3 + q - 1] = whole[z + q] / whole[z] - l.time[end + q]; } }
    this.light0 = { l, g, base, more, whole };
  }
  private clear() { if (this.light0) this.light0.whole ? this.mix(99, -9) : this.mix(-1, -9); this.light0 = null; }
  private mix(went: number, gone: number) {
    const L = this.light0; if (!L) return; const t = this.app.traced!, d = t.numbers, { cell, step, time } = L.l, { g: rgb, more } = L, base = L.whole && went > 98 && gone <= 0 ? L.whole : L.base, S = KEPT * 4, w = [0, 0, 0, 0]; if (base === L.whole) { for (let i = 0; i < cell.length; i++) for (let c = 0; c < 3; c++) { const e = (cell[i] + c * step[i]) * 4, z = i * 12 + c * 4; for (let q = 0; q < 4; q++) d[e + q] = half(base[z + q]); } t.again(); return; }
    const bin = (far: number) => Math.max(0, Math.min(KEPT - 1.001, far < KNEE * STEP ? far / STEP : KNEE + (far - KNEE * STEP) / (STEP * 2))), a = bin(went), b = gone > 0 ? bin(gone) : 0, ai = Math.floor(a), af = a - ai, bi = Math.floor(b), bf = b - bi;
    for (let i = 0, n = cell.length; i < n; i++) {
      const o = i * S; for (let q = 0; q < 4; q++) { const v = o + ai * 4 + q; w[q] = time[v] + (time[v + 4] - time[v]) * af; if (gone > 0) { const u = o + bi * 4 + q; w[q] -= time[u] + (time[u + 4] - time[u]) * bf; } }
      for (let c = 0; c < 3; c++) { const g = rgb[i * 3 + c], e = (cell[i] + c * step[i]) * 4, z = i * 12 + c * 4; const m = i * 9 + c * 3, x = more ? more[m] * w[0] : 0, y = more ? more[m + 1] * w[0] : 0, s = more ? more[m + 2] * w[0] : 0; d[e] = half(base[z] + g * w[0]); d[e + 1] = half(base[z + 1] + g * (w[1] + x)); d[e + 2] = half(base[z + 2] + g * (w[2] + y)); d[e + 3] = half(base[z + 3] + g * (w[3] + s)); }
    }
    t.again();
  }
  /** what a touch finds: `x` and `y` across and down the picture, 0 to 1 */
  async ask(x: number, y: number): Promise<Found | null> {
    const a = this.app, p = a.camera.position, v = new THREE.Vector3(x * 2 - 1, 1 - y * 2, 0.5).unproject(a.camera).sub(p).normalize(), n = a.built.north ? [a.north.x, a.north.y] : null, m = await this.send(this.day ? 'askDay' : 'ask', { ray: [p.x, p.y, p.z, v.x, v.y, v.z], names: a.partNames as PartName[], north: n }); return (this.found = m.found ?? null);
  }
  /** it is drawn before it is shown */
  async ready() { const a = this.app; await this.primed; this.primed = null; this.light.shadow.needsUpdate = true; a.paused = false; a.wake(1); await a.drawn(); }
}
