// Astra's planting on the homepage. The plants are the Garden & pool studio's own (lab /nz-planting-studio/garden-pool/):
// shared/garden/plants.mjs builds each specimen as one indexed mesh with vertex colours (real trunks with furrowed bark,
// folded leaves, flower racemes, no cut-out cards), and the studio's border.mjs adds the arching Carex sedge. They are
// imported, not copied: the import map in showcase/index.html points their bare 'three' at the homepage's own three.
//
// What this file adds for the homepage:
//   - node materials that reproduce the studio's GLSL touches (onBeforeCompile does not run in WebGPURenderer): the bark
//     grain and lichen on wood, the soft height shading on leaves, light through thin leaves toward the sun, wind
//   - one toetoe in the same style (the studio has none): a tussock of fine arching blades and feathery plumes
//   - levels of detail: each specimen at full detail near the eye, with leaves thinned by distance (whole leaves are
//     dropped, never cut), and the far level standing in for every plant in the water's mirror and the shadow pass
//   - instancing: one draw per species, per variant, per level; plants outside the view are skipped
//   - the camera corridor and the house keep-out, as world/flora-real.js does
//
// Used by main.js: createAstraFlora(), adopt() plants from the house scene's planting engine and the sandbox beds,
// clearCorridor(), update() each frame.
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';
import { plant } from '/shared/garden/plants.mjs';
import { borderStock } from '/nz-planting-studio/garden-pool/src/border.mjs';
import { nikau } from './nikau.js?v=grove2';

const { Fn, If, attribute, vec2, vec3, float, fract, floor, dot, mix, smoothstep, clamp, max, min, pow, sin, normalize, positionLocal, positionWorld, cameraPosition, uniform } = THREE.TSL;

const MIRROR_LAYER = 4;   // world/water.js: the mirror's camera draws layer 4 only (the shadow cameras see it too)
const SHADOW_LAYER = 5;   // seen by the shadow cameras only (shadowsFrom)
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash1 = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const rnd = (seed) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

// ---------------------------------------------------------------- the studio's shading, in TSL
// plants.mjs: hashB / grainB, the same value noise in the plant's own frame
const hashB = Fn(([p]) => {
  const a0 = fract(vec3(p.x, p.y, p.x).mul(vec3(0.103, 0.113, 0.137)));
  const a = a0.add(dot(a0, vec3(a0.z, a0.x, a0.y).add(19.19)));
  return fract(a.x.add(a.y).mul(a.z));
});
const grainB = Fn(([p]) => {
  const i = floor(p), f0 = fract(p), f = f0.mul(f0).mul(float(3.0).sub(f0.mul(2.0)));
  const a = hashB(i), b = hashB(i.add(vec2(1, 0))), c = hashB(i.add(vec2(0, 1))), d = hashB(i.add(vec2(1, 1)));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
});

function plantMaterial(ru, U, { roughness = 0.79, sedge = false, bark = null } = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness, metalness: 0 });
  m.name = sedge ? 'astra-sedge' : 'astra-plant';
  const p = positionLocal;
  const wood = sedge ? float(0) : attribute('wood', 'float');
  const profile = bark ? attribute('growth', 'vec2') : null;
  // wind: the leaves move, the wood does not. Sedge blades carry their own flex (border.mjs), plants sway with height.
  m.positionNode = Fn(() => {
    const q = positionLocal.toVar();
    const ph = U.time.mul(1.55).add(positionWorld.x.mul(1.7)).add(positionWorld.z.mul(0.91));
    if (sedge) {
      const flex = attribute('flex', 'vec2');
      const o = flex.x.mul(sin(ph).mul(0.019).add(sin(ph.mul(2.9).add(flex.y)).mul(0.006)));
      q.x.addAssign(o); q.z.addAssign(o.mul(0.38));
    } else {
      const h = clamp(q.y.div(1.3), 0.0, 1.0);
      const o = (profile ? profile.x : float(1.0).sub(wood)).mul(h.mul(h)).mul(sin(ph).mul(0.016).add(sin(ph.mul(2.3).add(q.x.mul(3.0))).mul(0.006))).mul(U.gust);
      q.x.addAssign(o); q.z.addAssign(o.mul(0.6));
    }
    return q;
  })();
  // The trees use the same two scanned Bark001 maps as the pōhutukawa.
  // Blend side projections in the tree's own frame. A single projection
  // smears into lines around a circular trunk. Cotangents come from the
  // corresponding UV derivatives, including the instance's turn and scale.
  let surface;
  if (bark) {
    const { texture, dFdx, dFdy, cross, normalViewGeometry, inverseSqrt } = THREE.TSL;
    const side = smoothstep(.43, .87, attribute('normal', 'vec3').x.abs());
    const base = attribute('position', 'vec3');
    const u = base.xy.mul(vec2(1.75, 1.16)), v = base.zy.mul(vec2(1.75, 1.16));
    const N = normalViewGeometry, a = cross(dFdy(positionWorld), N), b = cross(N, dFdx(positionWorld));
    const relief = uv => {
      const slope = texture(bark.normal, uv).xy.mul(2).sub(1);
      const dx = dFdx(uv), dy = dFdy(uv);
      const T = a.mul(dx.x).add(b.mul(dy.x)), B = a.mul(dx.y).add(b.mul(dy.y));
      const k = inverseSqrt(max(max(dot(T,T), dot(B,B)), 1e-12));
      return T.mul(slope.x).add(B.mul(slope.y)).mul(k);
    };
    const mask = profile.y;
    m.normalNode = normalize(N.add(mix(relief(u), relief(v), side).mul(.95).mul(mask)));
    surface = mix(texture(bark.color, u).rgb, texture(bark.color, v).rgb, side);
  }
  const col = attribute('color', 'vec3');
  m.colorNode = Fn(() => {
    const c = col.toVar();
    if (sedge) return c.mul(vec3(1.07,1.04,1.12));
    if (bark) {
      const mask = profile.y;
      const tint = mix(vec3(1), surface.mul(3.15), mask);
      return c.mul(tint).mul(mix(float(1.03),float(.72),mask.mul(float(1).sub(smoothstep(0,.56,p.y)))));
    }
    If(wood.greaterThan(0.5), () => {
      // bark: blotches, furrow grain, flecks, dark fissures and pale lichen (plants.mjs, isBark branch)
      const uv0 = vec2(p.x.add(p.z.mul(0.66)), p.y.add(p.z.mul(0.27)));
      const blotch = grainB(uv0.mul(9.0)).mul(0.52).add(grainB(uv0.mul(27.0)).mul(0.31)).add(grainB(uv0.mul(97.0)).mul(0.17));
      const grain = grainB(uv0.mul(vec2(220.0, 53.0)).add(blotch.mul(3.0)));
      const fleck = grainB(uv0.mul(510.0));
      c.mulAssign(float(0.53).add(blotch.mul(0.69)).add(grain.mul(0.32)).add(fleck.mul(0.24)));
      c.mulAssign(float(1.0).sub(smoothstep(0.67, 0.78, blotch.add(grain.mul(0.08))).mul(0.49)));
      c.assign(mix(c, vec3(0.51, 0.54, 0.405), smoothstep(0.66, 0.77, float(1.0).sub(blotch)).mul(0.53)));
    }).Else(() => {
      c.mulAssign(float(0.82).add(clamp(p.y, 0.0, 1.0).mul(0.29)).add(grainB(vec2(p.x, p.z).mul(31.0)).mul(0.14)));
    });
    return c;
  })();
  // light through thin leaves, seen looking toward the sun (the studio's warm transmission lobe), never on wood
  const V = normalize(cameraPosition.sub(positionWorld));
  const g = pow(max(dot(V, ru.sunDir.negate()), 0.0), 3.0);
  const tissue = float(1.0).sub(wood).mul(min(float(1.0), p.y.mul(2.0)));
  m.emissiveNode = col.mul(vec3(.97, 1.0, .66)).mul(g.mul(.53).add(.105)).mul(tissue).mul(ru.day).mul(sedge ? 0.5 : 0.62);
  return m;
}

// ---------------------------------------------------------------- toetoe, in the studio's style
// Austroderia: a tussock of long, narrow, arching blades (olive, paler at the margins and tips) and, in summer, tall
// culms with feathery cream plumes that lean and droop to one side. One indexed mesh, vertex colours, no cards.
function toetoe(seed) {
  const rand = rnd(Math.imul(seed + 71, 9301)), xyz = [], rgb = [], index = [], woody = [];
  const { sin, cos, PI } = Math;
  const vertex = (x, y, z, c, l) => { woody.push(0); xyz.push(x, y, z); rgb.push(c.r * l, c.g * l, c.b * l); return xyz.length / 3 - 1; };
  const join = (i, j, k, l) => index.push(i, j, k, k, j, l);
  // blades: integrated so each keeps its length as the tip falls
  for (let i = 0; i < 150; i++) {
    const u = i / 150, a = i * 2.39996 + rand() * 0.5, mature = Math.sqrt(rand());
    const reach = (1.05 + 0.6 * rand()) * (0.75 + 0.3 * mature), lean = 0.1 + 0.55 * mature + 0.15 * rand(), bend = 0.6 + 1.3 * mature + 0.4 * rand();
    const width = 0.0085 + 0.004 * rand(), root = 0.16 * mature;
    let x = root * cos(a), y = 0, z = root * sin(a);
    const base = new THREE.Color(0x4f6430).lerp(new THREE.Color(0x7d8a3c), rand() * 0.6), tip = new THREE.Color(rand() < 0.4 ? 0xb8a35a : 0x93a052);
    const fade = 0.62 + 0.55 * rand();
    for (let j = 0; j <= 10; j++) {
      const t = j / 10, th = lean + bend * t ** 1.4;
      if (j) { x += cos(a) * sin(th) * reach / 10; z += sin(a) * sin(th) * reach / 10; y = Math.max(0.01, y + cos(th) * reach / 10); }
      const w = width * (1 - t ** 2.6), sx = -sin(a) * w, sz = cos(a) * w;
      const c = base.clone().lerp(tip, t * t);
      const n = vertex(x - sx, y, z - sz, c, (0.22 + 0.86 * Math.sqrt(t)) * fade * 0.94);
      vertex(x + sx, y + w * 0.35, z + sz, c, (0.3 + 0.95 * Math.sqrt(t)) * fade);
      if (j) join(n - 2, n - 1, n, n + 1);
    }
  }
  // culms and plumes
  const side = rand() * PI * 2, culms = 5 + Math.floor(rand() * 3);
  const stalk = new THREE.Color(0x968761), cream = new THREE.Color(0xd6bf92), blush = new THREE.Color(0xb89467);
  for (let k = 0; k < culms; k++) {
    const a = side + (rand() - 0.5) * 1.6, h = 2.1 + 0.7 * rand(), lean = 0.18 + 0.2 * rand();
    const pt = (t) => new THREE.Vector3(cos(a) * lean * h * t * t * 0.5 + 0.05 * cos(k * 2.4), h * t, sin(a) * lean * h * t * t * 0.5 + 0.05 * sin(k * 2.4));
    // the culm: a thin tapered stem of 5 sides
    for (let j = 0; j < 8; j++) {
      const p0 = pt(j / 8 * 0.78), p1 = pt((j + 1) / 8 * 0.78), r0 = 0.0065 * (1 - j / 10), r1 = 0.0065 * (1 - (j + 1) / 10);
      const s = xyz.length / 3;
      for (let m = 0; m < 5; m++) {
        const b = m / 5 * PI * 2, dx = cos(b), dz = sin(b), l = 0.75 + 0.3 * dx;
        vertex(p0.x + dx * r0, p0.y, p0.z + dz * r0, stalk, l); vertex(p1.x + dx * r1, p1.y, p1.z + dz * r1, stalk, l);
        const i0 = s + m * 2, i1 = s + ((m + 1) % 5) * 2; join(i0, i0 + 1, i1, i1 + 1);
      }
    }
    // the plume: a nodding rachis with many fine drooping branchlets, denser and longer near the middle
    const top = pt(0.78), dir = new THREE.Vector3(cos(a), 0, sin(a)), len = 0.55 + 0.25 * rand();
    const rach = (t) => top.clone().addScaledVector(dir, len * 0.55 * t * t).add(new THREE.Vector3(0, len * (t - 0.62 * t * t), 0));
    const tone = cream.clone().lerp(blush, rand() * .81);
    for (let f = 0; f < 90; f++) {
      const t = 0.04 + 0.94 * (f / 90), o = rach(t), b = f * 2.39996 + rand() * 0.6;
      const L = (0.09 + 0.2 * Math.sin(PI * Math.min(1, t * 1.15)) ** 0.8) * (0.8 + 0.4 * rand());
      const out = new THREE.Vector3(cos(b) * 0.55, 0, sin(b) * 0.55).addScaledVector(dir, 0.6);
      const w = 0.0055 + 0.004 * rand(), lt = 0.85 + 0.35 * rand();
      let prev = -1;
      for (let s = 0; s <= 3; s++) {
        const u = s / 3, q = o.clone().addScaledVector(out, L * u).add(new THREE.Vector3(0, -L * (0.25 + 0.95 * u * u), 0));
        const ww = w * (1 - 0.6 * u), wx = -out.z * ww, wz = out.x * ww;
        const n = vertex(q.x - wx, q.y, q.z - wz, tone, lt * (0.62 + 0.45 * u));
        vertex(q.x + wx, q.y + ww * 0.6, q.z + wz, tone, lt * (0.7 + 0.5 * u));
        if (prev >= 0) join(prev, prev + 1, n, n + 1);
        prev = n;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  g.setAttribute('wood', new THREE.Float32BufferAttribute(woody, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- levels of detail: drop whole leaves, never cut them
// Each leaf, blade, floret and limb is its own connected piece of the index buffer. Far levels keep every woody piece
// and a share of the rest, chosen by a hash so the thinning is even across the crown.
function thin(geo, keep, seed = 1, woodMin = 0) {
  if (keep >= 1) return geo;
  if (geo.userData.grid && keep < 0.5) {
    // a turned trunk (a cylinder grid): fewer rings and sides at a distance instead of the whole of it
    const { cols, rows, start } = geo.userData.grid, sx = 4, sy = 4, out = [];
    for (let y = 0; y < rows; y += sy) for (let x = 0; x < cols; x += sx) {
      const y1 = Math.min(rows, y + sy), x1 = Math.min(cols, x + sx), a = start + y * (cols + 1) + x, b = start + y * (cols + 1) + x1, c = start + y1 * (cols + 1) + x, d = start + y1 * (cols + 1) + x1;
      out.push(a, c, b, b, c, d);
    }
    const { rest, before } = geo.userData.grid, idx = geo.index.array;
    for (let t = 0; t < before; t++) out.push(idx[t]);
    for (let t = rest[0]; t < rest[1]; t++) out.push(idx[t]);
    const g = new THREE.BufferGeometry(); for (const [k, at] of Object.entries(geo.attributes)) g.setAttribute(k, at); g.setIndex(out); g.userData = geo.userData; return thinPieces(g, keep, seed, woodMin);
  }
  return thinPieces(geo, keep, seed, woodMin);
}
// bake several parts (each with its own transform) into one geometry: position, normal, colour and the wood flag
function bake(parts) {
  const P = [], N = [], C = [], W = [], I = [], nm = new THREE.Matrix3(), v = new THREE.Vector3();
  let grid = null;
  for (const { geometry: g, local } of parts) {
    const base = P.length / 3, pos = g.attributes.position, nor = g.attributes.normal, col = g.attributes.color, wood = g.attributes.wood;
    nm.getNormalMatrix(local);
    if (g.type === 'CylinderGeometry' && !grid) { const pr = g.parameters; grid = { cols: pr.radialSegments, rows: pr.heightSegments, start: base, startIndex: I.length, torso: pr.radialSegments * pr.heightSegments * 6 }; }
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(local); P.push(v.x, v.y, v.z);
      v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
      if (col) C.push(col.getX(i), col.getY(i), col.getZ(i)); else C.push(0.3, 0.25, 0.18);
      W.push(wood ? wood.getX(i) : 0);
    }
    const idx = g.index.array; for (let t = 0; t < idx.length; t++) I.push(idx[t] + base);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); out.setAttribute('wood', new THREE.Float32BufferAttribute(W, 1));
  out.setIndex(I);
  // the cylinder's torso indices are the first torso*1 entries of its own block; everything after it (caps, other parts) is kept
  if (grid) out.userData.grid = { cols: grid.cols, rows: grid.rows, start: grid.start, rest: [grid.startIndex + grid.torso, I.length], before: grid.startIndex };
  return out;
}
function thinPieces(geo, keep, seed, woodMin = 0) {
  const idx = geo.index.array, n = geo.attributes.position.count, parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let t = 0; t < idx.length; t += 3) { const a = find(idx[t]), b = find(idx[t + 1]), c = find(idx[t + 2]); parent[b] = a; parent[find(c)] = a; }
  const wood = geo.attributes.wood ? geo.attributes.wood.array : null, size = new Map();
  if (woodMin) for (let t = 0; t < idx.length; t += 3) { const r = find(idx[t]); size.set(r, (size.get(r) || 0) + 1); }
  const out = [];
  for (let t = 0; t < idx.length; t += 3) {
    const r = find(idx[t]);
    // wood stays whole (a stand-in keeps only its big limbs); leaves, florets and blades are kept by an even hash
    if ((wood && wood[idx[t]] > 0.5 && (!woodMin || size.get(r) >= woodMin)) || hash1(r * 0.731 + seed, r * 0.137) < keep) out.push(idx[t], idx[t + 1], idx[t + 2]);
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a);
  g.setIndex(out);
  g.userData = geo.userData;
  return g;
}

// The studio's folded fan profile has ten three-vertex sections per blade.
// Keep five spans on this wider camera path. This retains both sides of
// the keel within the triangle budget of the old flat leaves.
function fan(kind, seed) {
  const tree = kind === 'Tī kōuka';
  const specimen = plant(kind, seed, 7, 12, true, false, true);
  const g = specimen.geometry, rib = g.attributes.rib, wood = g.attributes.wood;
  if (!rib) {
    if (tree) g.setAttribute('growth',new THREE.BufferAttribute(Float32Array.from(
      { length: wood.count * 2 }, (_,i) => i%2 ? wood.getX(i>>1) : 1 - wood.getX(i>>1)), 2));
    return specimen;
  }
  const growth = tree ? new Float32Array(wood.count * 2) : null;
  // Bend the whole specimen together, including branch junctions.
  // The two stocks have different exposures to coastal wind.
  const pos = g.attributes.position;
  if (tree) {
    const direction = seed % 2 ? 1 : -1;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      pos.setXYZ(i, x + direction * (.037*y*y - .052*Math.sin(y*2.6)),
        y + direction * (.16*z - .105*x) * sstep(.9,2.2,y), z + .072*Math.sin(y*2.5));
    }
  }
  const src = g.index.array, idx = [];
  for (let i = 0; i < src.length; i += 3) {
    if (!rib.getZ(src[i])) idx.push(src[i],src[i+1],src[i+2]);
  }
  const rgb = g.attributes.color;
  for (let i = 0; i < rib.count; i++) {
    if (!rib.getZ(i)) {
      if (tree) growth[2*i+1] = Math.max(0,wood.getX(i));
      else if (wood.getX(i)<0) wood.setX(i,0); // flower stems flex like the rest of the plant
      continue;
    }
    const t = rib.getY(i);
    if (tree) growth[2*i] = t*t;
    const amber = tree && rib.getZ(i) > 80;
    rgb.setXYZ(i, rgb.getX(i)*(amber ? .87 : .61), rgb.getY(i)*(amber ? .68 : .78), rgb.getZ(i)*1.13);
    if (rib.getX(i) !== -1 || t !== 0) continue;
    let a=i;
    // Fall back to the source ribbon when its tessellation changes.
    if (i+29 >= rib.count || rib.getY(i+29) !== 1 || rib.getZ(i+29) !== rib.getZ(i)) {
      if (tree) g.setAttribute('growth',new THREE.BufferAttribute(Float32Array.from(
        { length: wood.count * 2 }, (_,j) => j%2 ? wood.getX(j>>1) : 1 - wood.getX(j>>1)), 2));
      return specimen;
    }
    for (const span of [2,4,6,8,9]) {
      const b=i+span*3;
      idx.push(a,a+1,b,b,a+1,b+1,a+1,a+2,b+1,b+1,a+2,b+2);
      a=b;
    }
  }
  if (tree) g.setAttribute('growth',new THREE.BufferAttribute(growth,2));
  g.deleteAttribute('rib');
  g.setIndex(idx);
  if (tree) g.computeVertexNormals();
  return specimen;
}

// ---------------------------------------------------------------- species
// kind: how the stock is built; size: the studio's scale at maturity times this; lod: [near, mid] distances (m);
// thin: the share of leaves kept at the near, mid and far levels; cull: low plants beyond this (m) are not drawn; cast: tall enough to show in the water's mirror and
// to throw a shadow anyone sees (low plants get no stand-in at all)
const SPECIES = {
  nikau: { make: (s) => [{ geometry: nikau(s), local: new THREE.Matrix4() }], seeds: [3, 11], lod: [18, 45], lodLow: [9, 28], thin: [1, 0.73, 0.43], mat: 'tree', cast: true },
  ti: { make: (s) => [fan('Tī kōuka', s)], seeds: [3, 14], lod: [18, 40], lodLow: [10, 26], thin: [.88, .44, .19], mat: 'tree', cast: true },
  harakeke: { make: (s) => [fan('Harakeke', s)], seeds: [5, 9], lod: [9, 22], lodLow: [5, 14], thin: [1, 0.42, 0.15], mat: 'plant', cast: true },
  toetoe: { make: (s) => [{ geometry: toetoe(s), local: new THREE.Matrix4() }], seeds: [4, 11], lod: [9, 22], lodLow: [5, 14], thin: [1, 0.4, 0.14], mat: 'plant', cast: true },
  sedge: { make: (s) => borderStock('Carex testacea', s, 12, { value: 0 }), seeds: [12], lod: [6, 13], lodLow: [4, 9], thin: [0.45, 0.13, 0.04], mat: 'sedge', cast: false, cull: 48 },
  hebe: { make: (s) => [plant('Hebe', s, 7, 12)], seeds: [13], lod: [6, 13], lodLow: [4, 9], thin: [0.36, 0.12, 0.035], mat: 'plant', cast: false, cull: 48 },
  daisy: { make: (s) => [plant('Marlborough rock daisy', s, 7, 12)], seeds: [21], lod: [6, 13], lodLow: [4, 9], thin: [0.36, 0.12, 0.03], mat: 'plant', cast: false, cull: 44 },
  // mamaku (fern.mjs through the studio's border.mjs): fronds keep the studio's own cut-out pinna material
  mamaku: { make: (s) => borderStock('Mamaku', s, 12, { value: 0 }), seeds: [12], lod: [14, 34], lodLow: [8, 20], thin: [1, 0.6, 0.3], mat: 'plant', cast: true, keepMapped: true },
};

export function createAstraFlora({ rig, low = false, bark = null } = {}) {
  const group = new THREE.Group(); group.name = 'astra-flora';
  group.layers.set(1);   // water.js markMirror leaves this subtree alone: the stand-ins carry the mirror's layer themselves
  const U = { time: uniform(0), gust: uniform(1) };
  const MAT = { plant: plantMaterial(rig.u, U), sedge: plantMaterial(rig.u, U, { roughness: 0.78, sedge: true }) };
  MAT.tree = bark ? plantMaterial(rig.u, U, { roughness: .86, bark }) : MAT.plant;
  const sets = new Map();
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), box = new THREE.Box3();

  // the studio's parts for one variant: geometry (at the studio's scale, its own transform folded into `local`)
  function stock(S, seed) {
    return S.make(seed).map((part) => {
      let geometry, local, material = part.material;
      if (part.isMesh) { part.updateMatrix(); geometry = part.geometry; local = part.matrix.clone(); }
      else { geometry = part.geometry; local = part.local.clone(); }
      // the studio's own material only where it carries a picture (the fern's pinna cut-outs); otherwise ours
      const keep = S.keepMapped && material && material.map;
      if (!keep && material && material.dispose) material.dispose();
      if (!geometry.index) geometry.setIndex([...Array(geometry.attributes.position.count).keys()]);
      if (!keep && S.mat === 'plant' && !geometry.attributes.wood) {
        // a part without the studio's wood flag: the fern's trunk takes the bark grain, its ribbons (ribs, skirt) do not
        const n = geometry.attributes.position.count, w = new Float32Array(n).fill(geometry.type === 'CylinderGeometry' ? 1 : 0);
        geometry.setAttribute('wood', new THREE.Float32BufferAttribute(w, 1));
      }
      if (!geometry.attributes.normal) geometry.computeVertexNormals();
      return { geometry, local, material: keep ? material : null };
    }).reduce((out, part, i, all) => {
      // parts drawn with our material are baked into one geometry (one draw): the fern's trunk, skirt and ribs
      if (part.material) out.push(part);
      else if (!out.merged) { const mine = all.filter((p) => !p.material); out.merged = true; out.push(mine.length > 1 ? { geometry: bake(mine), local: new THREE.Matrix4(), material: null } : part); }
      return out;
    }, []);
  }
  function makeMesh(geo, mat, cap, name) {
    const mesh = new THREE.InstancedMesh(geo, mat, cap);
    // r180 can upload the identity matrices during compileAsync(), then
    // skip the first static upload when a tier comes into view. A dynamic
    // attribute carries the actual root positions even on its first draw.
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.name = name; mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = !low;
    mesh.userData.tris = geo.index.count / 3;
    group.add(mesh);
    return mesh;
  }
  function prepare(id, cap) {
    if (sets.has(id)) return sets.get(id);
    const S = SPECIES[id], mat = MAT[S.mat];
    const variants = S.seeds.slice(0, low ? 1 : S.seeds.length).map((seed, v) => {
      const parts = stock(S, seed);
      let r = 0, h = 0;
      for (const { geometry: g, local } of parts) { g.computeBoundingBox(); box.copy(g.boundingBox).applyMatrix4(local); h = Math.max(h, box.max.y); r = Math.max(r, box.max.x, -box.min.x, box.max.z, -box.min.z); }
      const tiers = S.thin.map((k, t) => (low && t === 0 ? [] : parts.map((pt, i) => ({ mesh: makeMesh(thin(pt.geometry, k, seed + i), pt.material || mat, cap, `astra-${id}-${v}-${t}`), local: pt.local }))));
      // stand-ins, never in the main view: one for the water's mirror (layer 4, plants on the inlet side), one for the
      // sun's shadow map (layer 5, plants within its 18 m box around the house); low plants have neither
      const standin = (layer, cast) => (!S.cast ? [] : parts.map((pt, i) => {
        const mesh = makeMesh(thin(pt.geometry, Math.min(S.thin[2], 0.09), seed + 7 + i, 400), pt.material || mat, cap, `astra-${id}-${v}-${cast ? 'shadow' : 'mirror'}`);
        mesh.layers.set(layer); mesh.castShadow = cast && !low; mesh.receiveShadow = false;
        return { mesh, local: pt.local };
      }));
      const proxy = standin(MIRROR_LAYER, false), shade = standin(SHADOW_LAYER, true);
      return { tiers, proxy, shade, r, h };
    });
    const set = { id, S, variants, plants: [], cap, dirty: true };
    sets.set(id, set);
    return set;
  }

  let houseBox = null, ground = null;
  // The original stock pools reserve 700 transforms per tier. Keep enough
  // for all planted specimens in one tier and for the remaining brush taps.
  function fitBuffers() {
    for (const set of sets.values()) {
      const spare = palette.some(([id])=>id===set.id) ? 12 : 0;
      set.cap = Math.min(set.cap,Math.max(1,set.plants.length+spare));
      for (const variant of set.variants) {
        for (const {mesh} of [...variant.tiers.flat(),...variant.proxy,...variant.shade]) {
          const data=mesh.instanceMatrix.array.slice(0,set.cap*16);
          mesh.instanceMatrix=new THREE.InstancedBufferAttribute(data,16).setUsage(THREE.DynamicDrawUsage);
        }
      }
    }
  }
  /** add a plant: x, y (ground), z, scale (studio size = 1), turn, variant */
  function add(id, x, y, z, sc, rot = hash1(x, z) * 6.2832, v = -1) {
    const set = sets.get(id); if (!set || set.plants.length >= set.cap) return false;
    const vi = v >= 0 ? v % set.variants.length : Math.floor(hash1(x + 3.1, z - 1.7) * set.variants.length) % set.variants.length;
    const V = set.variants[vi], r = V.r * sc, h = V.h * sc;
    // a crown may not reach into the house: a plant whose crown would is moved straight out from the nearest wall until
    // it clears (at most 2.5 m, standing on the ground there), or else left out
    const hit = (x, z) => houseBox && x + r * 0.8 > houseBox.min.x && x - r * 0.8 < houseBox.max.x && z + r * 0.8 > houseBox.min.z && z - r * 0.8 < houseBox.max.z;
    if (hit(x, z)) {
      const out = [[houseBox.max.x + r * 0.8 + 0.05 - x, 0], [houseBox.min.x - r * 0.8 - 0.05 - x, 0], [0, houseBox.max.z + r * 0.8 + 0.05 - z], [0, houseBox.min.z - r * 0.8 - 0.05 - z]]
        .sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0];
      if (!ground || Math.hypot(...out) > 2.5) { set.keptOut = (set.keptOut || 0) + 1; return false; }
      x += out[0]; z += out[1]; y = ground(x, z) - 0.03; set.moved = (set.moved || 0) + 1;
    }
    set.plants.push({ x, y, z, sc, rot, v: vi, r, h, cut: false });
    set.dirty = true;
    return true;
  }

  /**
   * Take plants over. from: 'planting' (the house scene's engine: its plants of these species and their meshes), or
   * 'sandbox' (world/garden-arrival.js beds: InstancedMeshes named sandbox-<species>-<variant>). map: their id -> [ours,
   * height]: for the planting engine, the height at its scale 1 (m); for the sandbox, a factor on the plant's own height
   */
  // the studio's plant at size 1, as a height: plants are sized to the height they replace
  const sizeFor = (id, target) => { const set = sets.get(id), h = set.variants.reduce((a, V) => a + V.h, 0) / set.variants.length; return Math.min(1.6, Math.max(0.45, target / h)); };

  // Keep the plant in the same instance pool as its neighbours. The
  // camera, wind and bloom layers will still own it on the return journey.
  const handPlanted = [];
  const palette = [['harakeke',1.24], ['hebe',.81], ['sedge',.68], ['toetoe',1.44]];
  function paint({x,y,z}) {
    if (handPlanted.length>=48 || handPlanted.some(p=>Math.hypot(x-p.x,z-p.z)<.51)) return false;
    const [id,height] = palette[handPlanted.length % palette.length];
    if (!sets.has(id) || !add(id,x,y-.025,z,sizeFor(id,height))) return false;
    const pl = sets.get(id).plants.at(-1);
    handPlanted.push({id,x:pl.x,y:pl.y,z:pl.z});
    pl.painted = true;
    return true;
  }
  function adoptPlanting(P, map) {
    const ids = Object.keys(map), mine = new Set(ids);
    const taken = P.plants.filter((p) => mine.has(p.speciesId));
    P.plants = P.plants.filter((p) => !mine.has(p.speciesId));
    for (const id of ids) prepare(map[id][0], 700);
    let n = 0;
    for (const p of taken) { const [to, H] = map[p.speciesId]; if (add(to, p.x, P.groundFn(p.x, p.z) - 0.03, p.z, sizeFor(to, H * p.scale), p.rotY)) n++; }
    for (const id of ids) { const pool = P.speciesMeshes.get(id); if (pool) { pool.mesh.count = 0; pool.mesh.removeFromParent(); for (const em of pool.extraMeshes) { em.count = 0; em.removeFromParent(); } } }
    // later additions (the paint tool) come here too
    const add0 = P.addFeatureGroup.bind(P);
    P.addFeatureGroup = (speciesId, positions, range) => {
      if (!mine.has(speciesId)) return add0(speciesId, positions, range);
      const [to, H] = map[speciesId];
      for (const [x, z, sc] of positions) add(to, x, P.groundFn(x, z) - 0.03, z, sizeFor(to, H * (sc || 1)));
    };
    return n;
  }
  function adoptSandbox(root, map) {
    const gone = [], e = new THREE.Vector3(), qq = new THREE.Quaternion(), ss = new THREE.Vector3(), eu = new THREE.Euler();
    root.traverse((o) => {
      if (!o.isInstancedMesh) return;
      const m = /^sandbox-(.+)-(\d)(-bloom)?$/.exec(o.name || ''); if (!m || !(m[1] in map)) return;
      gone.push(o);
      if (m[3] || !map[m[1]]) return;   // the bloom shares its foliage's matrices; null: the species leaves the beds
      const [to, k] = map[m[1]];
      prepare(to, 700);
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const gh = o.geometry.boundingBox.max.y;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m4); m4.decompose(e, qq, ss); eu.setFromQuaternion(qq, 'YXZ');
        if (ss.y < 1e-3) continue;
        add(to, e.x, ground ? ground(e.x, e.z) - 0.035 : e.y, e.z, sizeFor(to, gh * ss.y * k), eu.y);
      }
    });
    for (const o of gone) { o.count = 0; o.removeFromParent(); }
    return gone.length;
  }

  /** leave out any tall plant the camera's path passes through (eye: Vector3 list; m: margin in metres) */
  function clearCorridor(eye, m = 0.35) {
    let cut = 0;
    for (const set of sets.values()) for (const pl of set.plants) {
      if (pl.h < 1.0 || pl.cut) continue;
      const r = pl.r + m, r2 = r * r, y0 = pl.y - m, y1 = pl.y + pl.h + m;
      for (const e of eye) {
        if (e.y < y0 || e.y > y1) continue; const dx = e.x - pl.x, dz = e.z - pl.z; if (dx * dx + dz * dz >= r2) continue;
        pl.cut = true; cut++; set.dirty = true; break;
      }
    }
    return cut;
  }

  // ---------------------------------------------------------------- per frame
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere(), camP = new THREE.Vector3(), lastCam = new THREE.Vector3(1e9, 0, 0), lastDir = new THREE.Vector3(), dir = new THREE.Vector3();
  let lastKey = '', counts = { near: 0, mid: 0, far: 0, hidden: 0 };
  const write = (part, k, pl, g) => {
    q4.setFromAxisAngle(UP, pl.rot); p3.set(pl.x, pl.y, pl.z); s3.setScalar(pl.sc * g);
    m4.compose(p3, q4, s3).multiply(part.local); m4.toArray(part.mesh.instanceMatrix.array, k * 16);
  };
  const flush = (mesh, n) => { mesh.count = n; mesh.visible = n > 0; if (n) mesh.instanceMatrix.needsUpdate = true; };
  function update({ camera, dt = 0, front = -1e9, width = 7, grows = null }) {
    U.time.value += dt;
    camera.updateMatrixWorld(); camP.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(dir);
    const projKey = camera.fov * 1000 + camera.aspect * 31 + (camera.view && camera.view.enabled ? camera.view.offsetX * 7 + camera.view.offsetY * 13 : 0);
    const key = `${Math.round(front * 8)}|${Math.round(projKey)}`;
    const moved = camP.distanceToSquared(lastCam) > 0.09 || dir.dot(lastDir) < 0.9997 || key !== lastKey;
    let dirty = false; for (const s of sets.values()) dirty = dirty || s.dirty;
    if (!moved && !dirty) return false;
    lastCam.copy(camP); lastDir.copy(dir); lastKey = key;
    fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    counts = { near: 0, mid: 0, far: 0, hidden: 0 };
    // from inside the house the planting is seen through glass: one level lighter for the same distance
    const kIn = houseBox && houseBox.containsPoint(camP) ? 2.2 : 1;
    for (const set of sets.values()) {
      const [D0, D1] = low ? set.S.lodLow : set.S.lod;
      const n = set.variants.map(() => [0, 0, 0]), np = set.variants.map(() => 0), ns = set.variants.map(() => 0);
      for (const pl of set.plants) {
        if (pl.cut) continue;
        const g = !pl.painted && grows && grows(pl.x, pl.z) ? sstep(front - width, front, pl.z) : 1;
        if (g < 0.002) continue;
        const V = set.variants[pl.v];
        if (pl.z > 18) { for (const part of V.proxy) write(part, np[pl.v], pl, g); np[pl.v]++; }
        if (Math.abs(pl.x) < 21 + pl.r && Math.abs(pl.z) < 21 + pl.r) { for (const part of V.shade) write(part, ns[pl.v], pl, g); ns[pl.v]++; }
        sph.center.set(pl.x, pl.y + pl.h * 0.5 * g, pl.z); sph.radius = Math.max(pl.r, pl.h * 0.6) * g;
        if (!fr.intersectsSphere(sph)) { counts.hidden++; continue; }
        const d = (sph.center.distanceTo(camP) - pl.r * 0.5) * kIn;
        if (set.S.cull && d > set.S.cull) { counts.hidden++; continue; }   // low plants this far off are a few pixels of the bed
        const t = d < D0 && V.tiers[0].length ? 0 : d < D1 ? 1 : 2;
        for (const part of V.tiers[t]) write(part, n[pl.v][t], pl, g);
        n[pl.v][t]++;
        counts[['near', 'mid', 'far'][t]]++;
      }
      set.variants.forEach((V, vi) => {
        V.tiers.forEach((parts, t) => { for (const part of parts) flush(part.mesh, n[vi][t]); });
        for (const part of V.proxy) flush(part.mesh, np[vi]);
        for (const part of V.shade) flush(part.mesh, ns[vi]);
      });
      set.dirty = false; set.drawn = n;
    }
    return true;
  }

  function stats() {
    let draws = 0, tris = 0, standin = 0; const by = {};
    for (const set of sets.values()) {
      let t = 0, d = 0;
      for (const V of set.variants) {
        for (const parts of V.tiers) for (const { mesh } of parts) if (mesh.visible) { d++; t += mesh.userData.tris * mesh.count; }
        for (const { mesh } of V.proxy.concat(V.shade)) if (mesh.visible) standin += mesh.userData.tris * mesh.count;
      }
      by[set.id] = { plants: set.plants.length, keptOut: set.keptOut || 0, moved: set.moved || 0, cut: set.plants.filter((p) => p.cut).length, draws: d, tris: Math.round(t),
        perPlant: set.variants[0].tiers.map((parts) => parts.reduce((a, p) => a + p.mesh.userData.tris, 0)) };
      draws += d; tris += t;
    }
    return { draws, tris: Math.round(tris), standinTris: Math.round(standin), ...counts, by };
  }

  // the shadow stand-ins' layer: every shadow camera sees it
  const shadowsFrom = (scene) => scene.traverse((o) => { if (o.isLight && o.shadow) o.shadow.camera.layers.enable(SHADOW_LAYER); });
  return { group, U, shadowsFrom, prepare, add, paint, fitBuffers, paintings: () => handPlanted.slice(), adoptPlanting, adoptSandbox, clearCorridor, update, stats, setHouseBox: (b, groundFn = null) => { houseBox = b; ground = groundFn; }, species: Object.keys(SPECIES) };
}
