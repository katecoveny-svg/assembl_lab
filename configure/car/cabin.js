// assembl configure / car: the cabin console. Same car, seen from the seat: leather, an inlay, machined metal and a drive
// selector that turns. Loaded the first time someone opens it. Shape from build/cabin.py; veneers are Poly Haven CC0
// photographs (CREDITS.md); the leather grain is computed here.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { dissolveTo, tween } from '../../shared/configurator/index.js';
import { LEATHERS, INLAYS, METALS, MODES, byValue } from './options.js';

/** a tile of leather grain: rounded pebbles between fine creases, as a normal map (seamless) */
function grainMap(size = 512, cells = 26) {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pts = Array.from({ length: cells * cells }, () => [rnd(), rnd()]);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x / size) * cells, v = (y / size) * cells, cx = Math.floor(u), cy = Math.floor(v); let a = 9, b = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const p = pts[((cy + j + cells) % cells) * cells + ((cx + i + cells) % cells)], d = Math.hypot(cx + i + p[0] - u, cy + j + p[1] - v);
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    const e = Math.min(1, (b - a) / 0.28); h[y * size + x] = e * e * (3 - 2 * e) * (1 - 0.35 * a);
  }
  const out = new Uint8Array(size * size * 4), at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = new THREE.Vector3(at(x - 1, y) - at(x + 1, y), at(x, y - 1) - at(x, y + 1), 0.55).normalize(), i = (y * size + x) * 4;
    out[i] = n.x * 127.5 + 127.5; out[i + 1] = n.y * 127.5 + 127.5; out[i + 2] = n.z * 127.5 + 127.5; out[i + 3] = 255;
  }
  const t = new THREE.DataTexture(out, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}

/** flat uvs in metres, from above */
function planUV(mesh, turn = false) {
  const p = mesh.geometry.attributes.position, uv = new Float32Array(p.count * 2), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); uv[i * 2] = turn ? v.z : v.x; uv[i * 2 + 1] = turn ? v.x : v.z; }
  mesh.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
/** uvs that run round the axis, so an anisotropic highlight looks lathe-turned */
function turnedUV(mesh) {
  const g = mesh.geometry = mesh.geometry.toNonIndexed(), p = g.attributes.position, uv = new Float32Array(p.count * 2), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    let first = 0;
    for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, i + k).applyMatrix4(mesh.matrixWorld); let a = Math.atan2(v.z, v.x);
      if (k === 0) first = a; else { if (a - first > Math.PI) a -= 2 * Math.PI; if (first - a > Math.PI) a += 2 * Math.PI; }
      uv[(i + k) * 2] = a; uv[(i + k) * 2 + 1] = Math.hypot(v.x, v.z) * 40; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export async function createCabin(stage, values, shade) {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(new URL('./cabin.glb', import.meta.url).href);
  const root = new THREE.Group(), knob = new THREE.Group(), m = {}; root.add(knob); root.visible = false;
  gltf.scene.updateMatrixWorld(true);
  const list = []; gltf.scene.traverse((o) => o.isMesh && list.push(o));
  for (const o of list) { m[o.name] = o; (o.name.startsWith('knob') ? knob : root).add(o); o.castShadow = o.receiveShadow = true; }
  planUV(m.con__tan); planUV(m.con__wood, true); turnedUV(m.knob__bronze);

  const tex = new THREE.TextureLoader(), aniso = Math.min(8, stage.renderer.capabilities.getMaxAnisotropy());
  const load = (f, srgb) => { const t = tex.load(new URL('./textures/' + f, import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.35, 1.35); t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const grain = grainMap(), cache = new Map(), memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
  grain.repeat.set(30, 30);
  const phys = (o) => shade(new THREE.MeshPhysicalMaterial(o));
  const leather = (v) => memo('l' + v.leather, () => { const o = byValue(LEATHERS, v.leather); return phys({ color: o.color, roughness: o.rough, normalMap: grain, normalScale: new THREE.Vector2(0.55, 0.55), specularIntensity: 0.55, sheen: 0.15, sheenRoughness: 0.6, sheenColor: new THREE.Color(o.color) }); });
  const thread = (v) => memo('t' + v.leather, () => phys({ color: byValue(LEATHERS, v.leather).thread, roughness: 0.82, sheen: 0.4 }));
  const inlay = (v) => memo('i' + v.inlay, () => { const o = byValue(INLAYS, v.inlay);
    if (o.file) return phys({ map: load(o.file + '-diff.webp', true), normalMap: load(o.file + '-nor.webp'), roughnessMap: load(o.file + '-rough.webp'), color: o.color, roughness: 0.8, normalScale: new THREE.Vector2(0.6, 0.6), clearcoat: 0.22, clearcoatRoughness: 0.28 });
    return o.value === 'alloy' ? phys({ color: o.color, metalness: 1, roughness: 0.34, anisotropy: 0.85 }) : phys({ color: o.color, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.02 }); });
  const metal = (v, kind) => memo('m' + v.metal + kind, () => { const o = byValue(METALS, v.metal); return phys({ color: o.color, metalness: 1, roughness: { bronze: 0.3, bronzep: 0.14, bronzes: 0.3 }[kind] + (o.value === 'black' ? 0.1 : 0), anisotropy: kind === 'bronze' ? 0.85 : 0 }); });
  const gem = phys({ color: '#050506', roughness: 0.05, clearcoat: 1 });
  const lit = new THREE.MeshBasicMaterial({ color: '#ff7a5e', toneMapped: false }), words = Object.fromEntries(MODES.map((o) => [o.value, new THREE.MeshBasicMaterial({ toneMapped: false })]));
  m.knob__pblack.material = gem; m.con__rosee.material = lit; m.knob__rosee.material = lit;
  for (const o of MODES) { const w = m['con__mode' + o.value.toUpperCase()]; w.material = words[o.value]; w.castShadow = false; }
  function dress(v, reduced) {
    dissolveTo([m.con__tan], leather(v), { reduced, duration: 620 }); m.con__thread.material = thread(v);
    dissolveTo([m.con__wood], inlay(v), { reduced, duration: 620 });
    for (const n of ['con__bronzep', 'knob__bronzep']) m[n].material = metal(v, 'bronzep');
    for (const n of ['con__bronzes', 'knob__bronzes']) m[n].material = metal(v, 'bronzes');
    m.knob__bronze.material = metal(v, 'bronze');
  }
  const DIM = new THREE.Color('#8f7d74'), ON = new THREE.Color('#ff8a6e');
  let turn = null;
  function select(v, reduced) {
    turn?.cancel(); const from = knob.rotation.y, to = THREE.MathUtils.degToRad(byValue(MODES, v.mode).angle);
    // one detent past and back, like a real selector
    turn = tween({ duration: 620, reduced, onUpdate: (k) => { knob.rotation.y = from + (to - from) * k + (reduced ? 0 : Math.sin(k * Math.PI * 3) * (1 - k) * 0.05); for (const o of MODES) words[o.value].color.copy(DIM).lerp(ON, o.value === v.mode ? k : 0); } });
  }
  dress(values, true); select(values, true);
  stage.scene.add(root);
  return { root, knob, meshes: m, update(v, changed, { reduced }) { if (changed.some((k) => ['leather', 'inlay', 'metal'].includes(k))) dress(v, reduced); if (changed.includes('mode')) select(v, reduced); } };
}
