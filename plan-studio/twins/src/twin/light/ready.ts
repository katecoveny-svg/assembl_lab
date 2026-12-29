// Getting surfaces ready to draw before they are drawn. A frame is gone through as three.js itself goes through one, shadows and contact shading and all,
// only nothing is drawn: whatever it would have asked the graphics card to put together on the way is asked for now, many at once and off the page's own
// thread, each in the state it will be drawn in. Left to the first frame they are made one after another as they are met, and somebody's first visit
// stands still for seconds.
//
// three.js has compileAsync for this. It takes one picture at a time, leaves out the shadows, forgets what a picture's own surface was wearing by the time
// it gets to it, and works for 8 ms and then waits for the screen, which is right behind a moving picture and a waste of two seconds in three before there
// is one. So its own list is made with it, and gone through here. This reaches into the insides of r187; `can` says whether they are as expected, and
// where they are not compileAsync is used as it comes.
import * as THREE from 'three/webgpu';
import { ahead, patient } from '../../objects/tex';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Inside = any;
/** what three.js changes on a surface for the length of one drawing */
const WORN = ['side', 'vertexNode', 'colorNode', 'depthNode', 'positionNode', 'alphaMap', '_alphaTest', 'transparent', 'displacementMap', 'displacementScale', 'displacementBias'];
/** and what it changes on itself */
const SET = ['_renderTarget', '_activeCubeFace', '_activeMipmapLevel', '_mrt', 'contextNode', 'lighting', 'toneMapping', 'outputColorSpace', 'opaque', 'transparent', 'depth', 'stencil', '_callDepth', '_currentRenderContext', '_currentSourceMaterial'];
interface Item { o: Inside; m: Inside; scene: Inside; camera: Inside; lights: Inside; /** which lights those were, for this picture */ seen: Inside[] | null; group: Inside; clip: Inside; pass: Inside; turn: number; worn: unknown[]; set: unknown[]; /** what it is covered with is still being drawn, and there is no putting a blank in its place */ wait?: Promise<Item> }
export interface How { /** something is on the screen already: a little at a time, between one frame and the next */ calm?: boolean; /** its shadows are drawn from somewhere else */ bare?: boolean; /** everything in this scene, and not only what is in view */ wide?: THREE.Scene }

/** What a surface is covered with, if that is still to be drawn: it is sent for. A blank can stand in for one until then, except for a copy, which three.js takes to be there already */
const covering = (m: Inside) => { const soft: Promise<unknown>[] = [], hard: Promise<unknown>[] = []; for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap', 'emissiveMap']) { const p = ahead(m[k]); if (p) (m[k].version ? hard : soft).push(p); } return { soft, hard }; };

export class Ready {
  readonly can: boolean; private r: Inside; private since = 0; private turn = 1e9;
  constructor(renderer: THREE.WebGPURenderer) {
    const r = (this.r = renderer as Inside); this.can = ['_objects', '_nodes', '_geometries', '_bindings', '_pipelines', '_renderContexts', '_renderLists'].every((k) => r[k]) && ['_createObjectPipeline', 'compileAsync', 'renderObject'].every((k) => typeof r[k] === 'function') && typeof r._nodes.getForRenderAsync === 'function' && typeof r.lighting?.getNode === 'function' && 'calls' in r.info && SET.every((k) => k in r);
  }
  /** what one picture is made of, in the order it would be drawn */
  private list(scene: Inside, camera: Inside, out: Item[], wide: boolean) {
    const r = this.r, to = r._renderTarget, was = [...SET, '_handleObjectFunction', '_currentRenderObjectFunction', '_compilationPromises', '_precompilationState'].map((k) => [k, r[k]] as const), own = r._renderObjectFunction, off: THREE.Object3D[] = [], turn = ++this.turn;
    // (what is drawn over the whole picture has no lights, and three.js looks in one place for them when it draws and in another when it gets ready)
    const none = scene.isQuadMesh ? r._renderLists.get(scene, camera, r.lighting).lightsNode : null;
    // (and it keeps one set of lights for a scene, whoever is looking at it. A shadow is drawn by what its own lamp can see, which may be no light at all: so each
    // picture's own are written down here and put back in `as`, or everything after a lamp's shadow is made ready for a room with the sun taken out of it)
    const home = scene.isScene ? r.lighting.getNode(scene) : null, had = home?.getLights();
    r._createObjectPipeline = (o: Inside, m: Inside, s: Inside, c: Inside, lights: Inside, group: Inside, clip: Inside, pass: Inside) => { const by = none ?? lights; out.push({ o, m, scene: s, camera: c, lights: by, seen: by?.getLights ? [...by.getLights()] : null, group, clip, pass, turn, worn: WORN.map((k) => m[k]), set: SET.map((k) => r[k]) }); };
    // (shadows are drawn by a function of their own, which passes over what throws none)
    if (own) { const plain = r.renderObject; let inside = false; r.renderObject = (...a: unknown[]) => { if (inside) return plain.apply(r, a); inside = true; try { return own.apply(null, a); } finally { inside = false; } }; }
    if (to) { r.depth = to.depthBuffer; r.stencil = to.stencilBuffer; }
    if (wide) scene.traverseVisible((o: THREE.Object3D) => { if (o.frustumCulled) { o.frustumCulled = false; off.push(o); } });
    // its own list stays empty, so there is nothing left for it to wait for
    let bad: unknown = null; try { r.compileAsync(scene, camera).catch((e: unknown) => { bad = e; console.warn('a picture could not be got ready', e); }); } finally { delete r._createObjectPipeline; home?.setLights(had); if (own) delete r.renderObject; for (const [k, v] of was) r[k] = v; for (const o of off) o.frustumCulled = true; } void bad;
  }
  /** as three.js will be when it draws this; gives back how to undo it */
  private as(i: Item) {
    const r = this.r, set = SET.map((k) => r[k]), worn = WORN.map((k) => i.m[k]), mark = r._precompilationState, at = r._nodes.nodeFrame, was = at.renderId, had = i.seen && i.lights.getLights(), calls = r.info.calls; at.renderId = i.turn; r.info.calls = i.turn; if (i.seen) i.lights.setLights(i.seen); SET.forEach((k, n) => { r[k] = i.set[n]; }); WORN.forEach((k, n) => { if (i.m[k] !== i.worn[n]) i.m[k] = i.worn[n]; }); r._precompilationState = i;
    return () => { at.renderId = was; r.info.calls = calls; if (i.seen) i.lights.setLights(had); SET.forEach((k, n) => { r[k] = set[n]; }); WORN.forEach((k, n) => { if (i.m[k] !== worn[n]) i.m[k] = worn[n]; }); r._precompilationState = mark; };
  }
  private rest(calm: boolean): Promise<void> {
    return new Promise((f) => {
      let done = false; const go = () => { if (done) return; done = true; this.since = performance.now(); f(); };
      if (calm) { requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 120); return; }   // (a page that is not being looked at has no frames)
      const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); go(); }; c.port2.postMessage(0);
    });
  }
  /** goes through `act`, which draws something, without drawing it. Resolves to how many surfaces were new, once the graphics card has every one of them */
  async go(act: () => void, how: How = {}): Promise<number> {
    const r = this.r, calm = !!how.calm, items: Item[] = [], asked = new Set<string>(), flying = new Set<Promise<unknown>>(), late: Item[] = [], blanks: { i: Item; ro: Inside; p: Promise<unknown> }[] = [], N = r._nodes, P = r._pipelines, id = (q: Inside) => q?.uuid ?? q?.id ?? '-'; let fresh = 0;
    // a picture inside a picture is only listed the first time it comes up. What is made once and kept, such as a softened sky, really is made
    const draw = (scene: Inside, camera: Inside) => {
      if (!scene.isScene && !scene.isQuadMesh) return Object.getPrototypeOf(r).render.call(r, scene, camera); const t = r._renderTarget, key = [id(scene), id(scene.material), id(camera), t ? id(t.texture) : 'screen', r._activeCubeFace, r._activeMipmapLevel].join();
      if (asked.has(key)) return; asked.add(key); this.list(scene, camera, items, how.wide === scene && !!camera.isPerspectiveCamera);
    };
    const without = (f: () => void) => { r.render = draw; try { f(); } finally { delete r.render; } };
    without(act); this.since = performance.now();
    for (let k = 0; k < items.length || late.length; ) {
      let i: Item, soft: Promise<unknown>[] = [];
      if (k < items.length) { const next = (i = items[k++]), c = covering(i.m); soft = c.soft; if (c.hard.length) { i.wait = Promise.all(c.hard).then(() => next); late.push(i); continue; } }
      else { i = await Promise.race(late.map((q) => q.wait!)); late.splice(late.indexOf(i), 1); }
      let undo = this.as(i); patient.on = true;
      try {
        const ro = r._objects.get(i.o, i.m, i.scene, i.camera, i.lights, i.set[SET.indexOf('_currentRenderContext')], i.clip, i.pass);
        if (i.scene.isQuadMesh || i.o.isQuadMesh || !(N.get(ro).nodeBuilderState && P.get(ro).pipeline)) {
          ro.drawRange = i.o.geometry.drawRange; ro.group = i.group; fresh++;
          if (calm) await N.getForRenderAsync(ro, async () => { if (performance.now() - this.since < 6) return; undo(); patient.on = false; await this.rest(true); undo = this.as(i); patient.on = true; }); else N.getForRender(ro);
          // the pictures it needs first are listed after it: its shadows too, which three.js keeps out of this. A shadow that was waiting to be drawn still is
          const lit: Inside[] = []; for (const l of i.lights?._lights ?? []) if (l.castShadow && l.shadow) { lit.push([l.shadow, l.shadow.needsUpdate, l.shadow.autoUpdate]); l.shadow.needsUpdate = !how.bare; l.shadow.autoUpdate = false; }
          r._precompilationState = null; try { without(() => N.updateBefore(ro)); } finally { r._precompilationState = i; for (const [s, v, a] of lit) { s.needsUpdate = v; s.autoUpdate = a; } }
          r._geometries.updateForRender(ro); N.updateForRender(ro); r._bindings.updateForRender(ro); const made: Promise<unknown>[] = []; P.getForRender(ro, made); N.updateAfter(ro); if (soft.length) blanks.push({ i, ro, p: Promise.all(soft) });
          if (made.length) { const all: Promise<unknown> = Promise.all(made).catch(() => undefined).then(() => flying.delete(all)); flying.add(all); }
        }
      } catch (e) { console.warn('one surface is got ready when it is met instead', i.m?.name, e); } finally { undo(); patient.on = false; }
      while (calm && flying.size >= 12) await Promise.race(flying);
      if (performance.now() - this.since > (calm ? 6 : 45)) await this.rest(calm);
    }
    // and what was blank is put in as it comes
    for (const { i, ro, p } of blanks) { await p; const undo = this.as(i); try { r._bindings.updateForRender(ro); } catch (e) { console.warn('a covering is put on when it is met instead', e); } finally { undo(); } if (performance.now() - this.since > (calm ? 6 : 45)) await this.rest(calm); }
    await Promise.all(flying); return fresh;
  }
}

/** Which way things face is all that is asked of the picture contact shading is worked out from, so whatever is solid is drawn into it as a plain thing: a few
 *  surfaces to put together for it, and not one for every material in the house over again */
export function plainly(renderer: THREE.WebGPURenderer) {
  const r = renderer as Inside, all = new Map<string, THREE.Material>(), of = new WeakMap<THREE.Material, THREE.Material>();
  return (o: Inside, scene: Inside, camera: Inside, geometry: Inside, m: Inside, ...rest: unknown[]) => {
    if (o.isMesh && !m.transparent && !(m.alphaTest > 0) && !m.wireframe && !m.maskNode && !m.opacityNode && !m.positionNode && !m.vertexNode && !m.displacementMap) {
      let s = of.get(m); if (!s || s.side !== m.side) {
        const key = [m.side, m.flatShading, m.polygonOffset && [m.polygonOffsetFactor, m.polygonOffsetUnits], m.depthWrite, m.depthTest, m.colorWrite].join(); s = all.get(key);
        if (!s) { const p = new THREE.MeshBasicNodeMaterial({ side: m.side, fog: false, depthWrite: m.depthWrite, depthTest: m.depthTest, colorWrite: m.colorWrite }) as Inside; p.flatShading = m.flatShading; p.polygonOffset = m.polygonOffset; p.polygonOffsetFactor = m.polygonOffsetFactor; p.polygonOffsetUnits = m.polygonOffsetUnits; p.name = 'plain'; all.set(key, (s = p as THREE.Material)); }
        of.set(m, s);
      }
      m = s;
    }
    r.renderObject(o, scene, camera, geometry, m, ...rest);
  };
}
/** Contact shading is a picture of its own, and three.js puts it together afresh each time a new surface is met that it falls on, though nothing in it has changed. Once is enough */
export function settled(...nodes: unknown[]) {
  for (const n of nodes as Inside[]) { const own = n.setup, m = () => n._material ?? n._quadMesh?.material; let done = false; n.setup = function (b: unknown) { const was = m()?.version, out = own.call(this, b); if (done && m()) m().version = was; done = true; return out; }; }
}
