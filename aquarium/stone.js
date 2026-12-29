// stone.js  the tank's hardscape up close. The five stones and the root stand where Kate placed them; here is what they are made of.
// Seiryu stone: a block split on a few faces, worn into ridges along its bedding, cracked, and shot with calcite. Its surface is worked out for every
// pixel, so it stays sharp however near you are, and nothing under water shines. The root carries moss: a few thousand small sprigs, thickest on top.
import * as THREE from 'three/webgpu';
import {
  Fn, float, fract, length, vec3, attribute, positionLocal, positionView, positionWorld, normalView, normalWorld, cross, dot, abs, max, min, mix,
  sign, normalize, smoothstep, dFdx, dFdy, mx_noise_float, mx_fractal_noise_float
} from 'three/tsl';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), step3 = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function lattice(x, y, z) { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483587); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; }
/** value noise, 0 to 1 */
export function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * t * (t * (t * 6 - 15) + 10), a = f(x - X), b = f(y - Y), c = f(z - Z), m = (p, q, t) => p + (q - p) * t;
  return m(m(m(lattice(X, Y, Z), lattice(X + 1, Y, Z), a), m(lattice(X, Y + 1, Z), lattice(X + 1, Y + 1, Z), a), b), m(m(lattice(X, Y, Z + 1), lattice(X + 1, Y, Z + 1), a), m(lattice(X, Y + 1, Z + 1), lattice(X + 1, Y + 1, Z + 1), a), b), c);
}
const layers = (x, y, z, n) => { let s = 0, a = .5, w = 0; for (let i = 0; i < n; i++) { s += a * noise(x, y, z); w += a; x = x * 2.03 + 11.3; y = y * 2.03 + 5.1; z = z * 2.03 + 8.7; a *= .5; } return s / w; };
const ridges = (x, y, z, n) => { let s = 0, a = .5, w = 0, k = 1; for (let i = 0; i < n; i++) { let r = 1 - Math.abs(noise(x, y, z) * 2 - 1); r *= r; s += a * r * k; w += a; k = clamp(r * 1.6); x = x * 2.07 + 3.7; y = y * 2.07 + 9.2; z = z * 2.07 + 1.4; a *= .5; } return s / w; };

// A ball without poles, shared by every stone: six square grids blown up round, joined along their edges.
function ball(n) {
  const at = [], tri = [], seen = new Map(), one = (x, y, z) => { const l = Math.hypot(x, y, z), k = Math.round(x / l * 1e5) + ',' + Math.round(y / l * 1e5) + ',' + Math.round(z / l * 1e5); let i = seen.get(k); if (i === undefined) { i = at.length / 3; seen.set(k, i); at.push(x / l, y / l, z / l); } return i; };
  const bend = t => Math.tan(t * Math.PI / 4);
  for (const [u, v, w] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]], [[0, 0, 1], [0, 1, 0], [-1, 0, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[1, 0, 0], [0, 0, 1], [0, -1, 0]]]) {
    const g = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const a = bend(i / n * 2 - 1), b = bend(j / n * 2 - 1); g.push(one(u[0] * a + v[0] * b + w[0], u[1] * a + v[1] * b + w[1], u[2] * a + v[2] * b + w[2])); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = g[j * (n + 1) + i], b = a === undefined ? 0 : g[j * (n + 1) + i + 1], c = g[(j + 1) * (n + 1) + i + 1], d = g[(j + 1) * (n + 1) + i]; tri.push(a, b, c, a, c, d); }
  }
  return { at: new Float32Array(at), tri: new Uint32Array(tri) };
}

/** one stone: half sizes, a seed, where it stands and how it is turned. ground: the height of the soil. top: how high it may reach */
export function boulder(unit, [rx, ry, rz], seed, pos, rot, ground, top) {
  const N = unit.at.length / 3, P = new Float32Array(N * 3), worn = new Float32Array(N * 2), faces = [], R = k => lattice(Math.round(seed * 97), k, 17);
  for (let i = 0; i < 11; i++) { const a = (i + R(i) * .8) / 11 * Math.PI * 2, up = (R(i + 40) - .30) * .75, c = Math.sqrt(1 - up * up); faces.push([Math.cos(a) * c, up, Math.sin(a) * c, .76 + .24 * R(i + 80)]); }
  for (let i = 0; i < 3; i++) { const a = R(i + 120) * 6.283, t = .35 + .4 * R(i + 140), c = Math.sin(t); faces.push([Math.cos(a) * c, Math.cos(t), Math.sin(a) * c, .86 + .14 * R(i + 160)]); }
  const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, 0, 0)).multiply(new THREE.Matrix4().makeRotationZ(rot.z)).multiply(new THREE.Matrix4().makeRotationY(rot.y)).multiply(new THREE.Matrix4().makeRotationX(rot.x)), v = new THREE.Vector3();
  const tilt = .62 + .3 * R(3), ct = Math.cos(tilt), st = Math.sin(tilt);
  for (let i = 0; i < N; i++) {
    const a = unit.at[i * 3], b = unit.at[i * 3 + 1], c = unit.at[i * 3 + 2]; let r = 1.12;
    for (const [x, y, z, d] of faces) { const k = a * x + b * y + c * z; if (k > .08) { const q = d / k, h = Math.max(.10 - Math.abs(r - q), 0) / .10; r = Math.min(r, q) - h * h * .025; } }
    let x = a * r, y = b * r, z = c * r; const narrow = Math.pow(Math.max(.16, 1 - Math.max(0, y + .35) * .54), .8); x *= narrow; z *= narrow;
    // along the bedding everything is drawn out; across it the stone is worn into ridges and splits
    const s = seed * 3.1, u = x * ct + y * st, w = -x * st + y * ct, bend = layers(u * 1.4 + s, w * 1.1, z * 1.4 - s, 2) - .5;
    const ridge = ridges(u * 1.9 + s + bend * 1.1, w * .72 + bend * .5, z * 1.9 - s, 4), split = 1 - step3(0, .15, Math.abs(noise(u * 2.7 - s + bend * 1.6, w * .8 + 4.2, z * 2.7 + s) * 2 - 1)), small = layers(x * 6.3 + s, y * 6.3, z * 6.3, 3);
    const d = (ridge - .40) * .34 - split * .13 + (small - .5) * .10, l = Math.hypot(x, y * .35, z) || 1;
    x += x / l * d; y += y * .35 / l * d + d * .10; z += z / l * d;
    v.set(x * rx, y * ry, z * rz).applyMatrix4(turn).add(pos); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; worn[i * 2] = split;
  }
  let peak = 0; for (let i = 0; i < N; i++) peak = Math.max(peak, P[i * 3 + 1]); const k = Math.min(1, (Math.min(top, pos.y + ry * .95) - pos.y) / (peak - pos.y)); for (let i = 1; i < P.length; i += 3) P[i] = Math.max(.008, P[i] > pos.y ? pos.y + (P[i] - pos.y) * k : P[i]);
  // how hollow or how proud each point is, against the points round it
  const sum = new Float32Array(N * 3), n = new Uint16Array(N), T = unit.tri;
  for (let i = 0; i < T.length; i += 3) for (let k = 0; k < 3; k++) { const a = T[i + k], b = T[i + (k + 1) % 3]; for (let j = 0; j < 3; j++) { sum[a * 3 + j] += P[b * 3 + j]; sum[b * 3 + j] += P[a * 3 + j]; } n[a]++; n[b]++; }
  for (let i = 0; i < N * 3; i++) sum[i] /= n[i / 3 | 0];
  // Where the surface folds over on itself it would show teeth: there each point settles towards its neighbours, and hardly at all elsewhere.
  const near = new Float32Array(N); for (let i = 0; i < T.length; i += 3) for (let k = 0; k < 3; k++) { const a = T[i + k], b = T[i + (k + 1) % 3], d = Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]); near[a] += d / n[a]; near[b] += d / n[b]; }
  let from = sum; for (let round = 0; round < 4; round++) {
    const at = new Float32Array(N * 3); if (round) { for (let i = 0; i < T.length; i += 3) for (let k = 0; k < 3; k++) { const a = T[i + k], b = T[i + (k + 1) % 3]; for (let j = 0; j < 3; j++) { at[a * 3 + j] += P[b * 3 + j]; at[b * 3 + j] += P[a * 3 + j]; } } for (let i = 0; i < N * 3; i++) at[i] /= n[i / 3 | 0]; from = at; }
    const Q = P.slice(); for (let i = 0; i < N; i++) { const d = Math.hypot(from[i * 3] - P[i * 3], from[i * 3 + 1] - P[i * 3 + 1], from[i * 3 + 2] - P[i * 3 + 2]), w = clamp((d / near[i] - .16) * 2.6, round ? 0 : .12, .85); for (let j = 0; j < 3; j++) Q[i * 3 + j] += (from[i * 3 + j] - P[i * 3 + j]) * w; } P.set(Q);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  const keep = []; for (let i = 0; i < T.length; i += 3) { const a = T[i], b = T[i + 1], c = T[i + 2], low = ground(P[a * 3], P[a * 3 + 2]) - .014; if (P[a * 3 + 1] > low || P[b * 3 + 1] > low || P[c * 3 + 1] > low) keep.push(a, b, c); }
  g.setIndex(keep.length ? new THREE.BufferAttribute(new Uint32Array(keep), 1) : null); g.computeVertexNormals(); const M = g.attributes.normal.array, size = (rx + ry + rz) / 3;
  for (let i = 0; i < N; i++) { let k = 0; for (let j = 0; j < 3; j++) k += (sum[i * 3 + j] - P[i * 3 + j]) * M[i * 3 + j]; k *= 58 / size; worn[i * 2] = clamp(worn[i * 2] * .75 + Math.max(0, k)); worn[i * 2 + 1] = clamp(-k); }
  g.setAttribute('worn', new THREE.BufferAttribute(worn, 2)); return g;
}

// A surface that is rough where the picture is looked at: its height is worked out at every pixel and at the next one across and down, and tips the
// light there. fine: how much of a pattern this small a pixel can still hold, so nothing shimmers from far off.
const rough = (height, at) => Fn(() => {
  const X = dFdx(positionView), Y = dFdy(positionView), n = normalView, a = cross(Y, n), b = cross(n, X), k = dot(X, a), h = height(at).toVar();
  return normalize(abs(k).mul(n).sub(sign(k).mul(height(at.add(dFdx(at))).sub(h).mul(a).add(height(at.add(dFdy(at))).sub(h).mul(b)))));
})();
const fine = (at, every) => { const w = max(length(dFdx(at)), length(dFdy(at))).mul(every); return smoothstep(.75, .30, w); };

export function stoneSkin(caustics, light, low) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: .95, metalness: 0 }), p = positionLocal, worn = attribute('worn', 'vec2');
  const lie = v => vec3(v.x.mul(.70).add(v.y.mul(.71)), v.x.mul(-.71).add(v.y.mul(.70)), v.z), beds = v => mx_fractal_noise_float(lie(v).mul(vec3(170, 34, 170)), low ? 2 : 3), lumps = v => mx_noise_float(v.mul(30)), grits = v => mx_fractal_noise_float(v.mul(150), low ? 2 : 3), sharp = fine(p, 1150).toVar(), pits = v => mx_noise_float(v.mul(1150));
  const bed = beds(p).toVar(), lump = lumps(p).toVar(), grit = grits(p).toVar(), pit = pits(p).mul(sharp).toVar();
  // sheets of calcite cut right through, so on the face they run nearly straight, cross one another and break off
  const sheet = (d, every, wide, shift) => { const x = dot(p, vec3(...d)).mul(every).add(mx_noise_float(p.mul(11).add(shift)).mul(.34)).add(mx_noise_float(p.mul(64).add(shift)).mul(.030)).add(shift); return smoothstep(wide, wide * .15, abs(fract(x).sub(.5)).div(every)).mul(smoothstep(.04, .30, mx_noise_float(p.mul(13).add(shift * 7)))); };
  const vein = (low ? max(sheet([.62, .70, .35], 17, .0012, .21), sheet([-.80, .45, .40], 13, .0010, 1.63)) : max(max(sheet([.62, .70, .35], 17, .00105, .21), sheet([-.80, .45, .40], 13, .00080, 1.63)), max(sheet([.15, -.55, .82], 23, .00055, 2.87), sheet([.95, .10, -.30], 9, .00150, 4.1).mul(.9)))).toVar();
  // and splits, dark and nearly as straight
  const fissure = (low ? sheet([.30, .92, .25], 15, .0011, 5.3) : max(sheet([.30, .92, .25], 15, .0010, 5.3), sheet([.88, -.35, .32], 12, .0008, 6.9))).toVar();
  const tone = lump.mul(.30).add(bed.mul(.22)).add(grit.mul(.27)).add(pit.mul(.22)).add(.47).clamp(0, 1), hollow = max(worn.x, fissure.mul(.85)), proud = worn.y;
  let c = mix(vec3(.040, .050, .058), vec3(.270, .305, .322), tone.mul(tone).mul(.55).add(tone.mul(.45)));
  c = c.mul(mix(1, .30, smoothstep(0, .8, hollow))); c = mix(c, vec3(.34, .365, .37), smoothstep(.12, .8, proud).mul(.55)); c = mix(c, vec3(.60, .62, .60), vein.mul(.82));
  // a green film where the lamp falls, and moss creeping up from the soil
  const film = smoothstep(.05, .85, normalWorld.y).mul(smoothstep(-.25, .45, mx_noise_float(p.mul(19).add(2.2)))).mul(.42), foot = smoothstep(.115, .062, p.y.add(lump.mul(.022))).mul(.75);
  c = mix(c, mix(vec3(.050, .082, .026), vec3(.115, .165, .050), tone), max(film, foot));
  m.colorNode = c; m.normalNode = rough(v => { const h = beds(v).mul(.0006).add(lumps(v).mul(.0013)).add(grits(v).mul(.0013)); return h.add(pits(v).mul(sharp).mul(.00022)); }, p); m.roughnessNode = float(.95);
  m.emissiveNode = light.mul(caustics(positionWorld)).mul(max(normalWorld.y.mul(.8).add(.2), 0)).mul(c).mul(2.2);
  m.envMapIntensity = .5; return m;
}

/** the root's own skin: long fibres, splits, and paler where the water has worn it. fib: where on it, round (x, y) and along (z), in metres */
export function barkSkin(caustics, light, low) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: .96, metalness: 0, side: THREE.DoubleSide, vertexColors: false }), f = attribute('fib', 'vec3'), p = positionLocal, tint = attribute('color', 'vec3');
  const wave = mx_noise_float(p.mul(16)).mul(.55).toVar(), fibres = v => mx_fractal_noise_float(vec3(v.x.mul(210).add(wave), v.y.mul(210), v.z.mul(13).add(wave)), low ? 2 : 3), threads = v => mx_fractal_noise_float(vec3(v.x.mul(700).add(wave), v.y.mul(700), v.z.mul(28)), low ? 1 : 2), sharp = fine(f, 900).toVar(), dusty = fine(p, 900).toVar(), cracks = v => smoothstep(.085, .0, abs(mx_noise_float(vec3(v.x.mul(130).add(wave.mul(1.7)), v.y.mul(130), v.z.mul(5.5).add(3.1))))).mul(smoothstep(-.05, .30, mx_noise_float(v.mul(vec3(40, 40, 11)))));
  const fibre = fibres(f).toVar(), thread = threads(f).mul(sharp).toVar(), blot = mx_fractal_noise_float(p.mul(24), 2).toVar(), dust = mx_noise_float(p.mul(900)).mul(dusty).toVar(), split = max(smoothstep(-.18, -.52, fibre).mul(.7), cracks(f)).toVar();
  const tone = fibre.mul(.42).add(thread.mul(.48)).add(dust.mul(.22)).add(.43).add(blot.mul(.22)).clamp(0, 1);
  let c = mix(vec3(.036, .023, .016), vec3(.285, .190, .122), tone.mul(tone).mul(.5).add(tone.mul(.5))).mul(tint); c = mix(c, vec3(.36, .27, .19), smoothstep(.74, 1, tone).mul(.35)); c = c.mul(mix(1, .22, split));
  const film = smoothstep(.25, .9, normalWorld.y).mul(smoothstep(-.15, .35, blot)).mul(.55); c = mix(c, vec3(.075, .115, .035), film);
  m.colorNode = c; m.normalNode = rough(v => { const g = fibres(v).mul(.0008).sub(cracks(v).mul(.0012)); return g.add(threads(v).mul(sharp).mul(.00048)); }, f); m.roughnessNode = float(.96); m.emissiveNode = light.mul(caustics(positionWorld)).mul(max(normalWorld.y, 0)).mul(c).mul(2.2); m.envMapIntensity = .4; return m;
}

/** moss on whatever faces the lamp: many small sprigs, each a few curved leaves */
export function moss(from, count, rand, where, caustics, light, flow) {
  const P = from.attributes.position, M = from.attributes.normal, I = from.index.array, area = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(); let all = 0;
  for (let i = 0; i < I.length; i += 3) { a.fromBufferAttribute(P, I[i]); b.fromBufferAttribute(P, I[i + 1]).sub(a); c.fromBufferAttribute(P, I[i + 2]).sub(a); all += b.cross(c).length() * .5; area.push(all); }
  const leaf = [], idx = [], lift = [], K = 6;
  for (let k = 0; k < K; k++) { const t = k / K * 6.283 + rand() * .5, lean = .55 + .95 * rand(), long = .65 + .55 * rand(), wide = .13, X = Math.cos(t), Z = Math.sin(t), o = leaf.length / 3;
    for (let j = 0; j <= 2; j++) { const s = j / 2, y = long * s * Math.cos(lean * s), r = long * s * Math.sin(lean * s * 1.2), w = wide * (1 - s) ** .7 * (j ? 1 : .6); leaf.push(X * r - Z * w, y, Z * r + X * w, X * r + Z * w, y, Z * r - X * w); lift.push(s, s); if (j) { const q = o + j * 2; idx.push(q - 2, q - 1, q, q, q - 1, q + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(leaf, 3)); g.setAttribute('lift', new THREE.Float32BufferAttribute(lift, 1)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshStandardNodeMaterial({ roughness: .9, side: THREE.DoubleSide }), up = attribute('lift', 'float'), wp = positionWorld, patch = mx_noise_float(wp.mul(34)).mul(.5).add(.5);
  m.colorNode = mix(vec3(.022, .040, .012), mix(vec3(.135, .235, .050), vec3(.215, .300, .085), patch), up.mul(up).mul(.8).add(.2)); m.emissiveNode = light.mul(caustics(wp)).mul(up).mul(vec3(.10, .17, .05)); m.envMapIntensity = .5;
  const out = new THREE.InstancedMesh(g, m, count), T = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), spin = new THREE.Quaternion(); let made = 0;
  for (let tries = 0; made < count && tries < count * 14; tries++) {
    const pick = rand() * all; let lo = 0, hi = area.length - 1; while (lo < hi) { const mid = lo + hi >> 1; if (area[mid] < pick) lo = mid + 1; else hi = mid; }
    let u = rand(), v = rand(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const i = lo * 3, w = 1 - u - v; a.set(0, 0, 0); n.set(0, 0, 0);
    for (const [k, s] of [[I[i], w], [I[i + 1], u], [I[i + 2], v]]) { a.addScaledVector(b.fromBufferAttribute(P, k), s); n.addScaledVector(b.fromBufferAttribute(M, k), s); } n.normalize();
    const chance = where(a, n); if (rand() > chance) continue;
    const size = (.0036 + .0050 * rand()) * (.6 + .4 * chance); Q.setFromUnitVectors(Y, n.lerp(Y, .35).normalize()).multiply(spin.setFromAxisAngle(Y, rand() * 6.283)); T.compose(a.addScaledVector(n, -.0012), Q, S.set(size, size * (.8 + .5 * rand()), size)); out.setMatrixAt(made++, T);
  }
  out.count = made; out.instanceMatrix.needsUpdate = true; out.castShadow = false; out.receiveShadow = true; out.frustumCulled = false; return out;
}
export { ball };
