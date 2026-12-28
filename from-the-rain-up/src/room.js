// The jumper by the window, with the hill it came from outside. The room is made up. Its light was traced once, from where the journey
// ends, and laid back on the real shapes; the jumper carries its own light and is knitted here from the stitch we came out of;
// the hill through the glass is the same live hill. Millimetres from the middle of the chest, square to the cloth.
import * as THREE from 'three/webgpu'
import { Fn, uniform, attribute, varying, texture, uv, vec2, vec3, vec4, float, mix, smoothstep, exp, normalize, dot, cross, max, min, clamp, pow, sin, cos, length, abs, fract, floor, sqrt, sign, select, positionLocal, positionWorld, normalWorld, cameraPosition, If } from 'three/tsl'
import { pack, picture, U, noise, hash, wild, settle, plain } from './shared.js'
import { K } from './knit.js'
export const YAW = 10 * Math.PI / 180, CHEST = new THREE.Vector3(-43.4, 1450.6, 16), EYE = new THREE.Vector3(0, 1290, 750 / Math.tan(17 * Math.PI / 180)), PLATE = 1700, WIDE = 1.65
const c = Math.cos(YAW), s = Math.sin(YAW)
export const toCloth = p => { const x = p.x - CHEST.x, y = p.y - CHEST.y, z = p.z - CHEST.z; return new THREE.Vector3(x * c - z * s, y, x * s + z * c) } // from the room's axes to the cloth's
const inRoom = Fn(([p]) => vec3(p.x.mul(c).add(p.z.mul(s)).add(CHEST.x), p.y.add(CHEST.y), p.x.mul(-s).add(p.z.mul(c)).add(CHEST.z))) // and back
const roomDir = Fn(([d]) => vec3(d.x.mul(c).add(d.z.mul(s)), d.y, d.x.mul(-s).add(d.z.mul(c))))
function read (F, at, extra = []) {
  const D = new DataView(F.buffer, F.byteOffset), nv = D.getUint32(at, true), nt = D.getUint32(at + 4, true), lo = [0, 1, 2].map(i => D.getFloat32(at + 8 + 4 * i, true)), step = D.getFloat32(at + 20, true), P = new Float32Array(nv * 3), I = new Uint32Array(nt * 3); let o = at + 24
  const run = (n, k, bytes, put) => { const N = n * k; for (let j = 0; j < k; j++) { let v = 0; for (let i = 0; i < n; i++) { const q = o + j * n + i; let u = F[q] | F[q + N] << 8; if (bytes > 2) u |= F[q + 2 * N] << 16; v += (u >>> 1) ^ -(u & 1); put(i, j, v) } } o += N * bytes }
  run(nv, 3, 3, (i, j, v) => { P[i * 3 + j] = lo[j] + v * step }); const M = nt * 3; let hi = -1; for (let i = 0; i < M; i++) { const u = F[o + i] | F[o + i + M] << 8 | F[o + i + 2 * M] << 16, j = hi + 1 - u; I[i] = j; if (j > hi) hi = j } o += M * 3
  return { P, I, more: extra.map(([k, scale]) => { const A = new Float32Array(nv * k); run(nv, k, 2, (i, j, v) => { A[i * k + j] = v * scale }); return A }), end: o }
}
export async function room (r, H, D, N, { small = false } = {}) {
  const q = small ? '-s' : '', [shapes, cloth, plate, things] = await Promise.all([pack('room', Uint8Array), pack('jumper', Uint8Array), picture('room' + q, { srgb: false }), picture('things' + q, { srgb: false })]), group = new THREE.Group()
  // ---- a stitch pattern, photographed by the page from the live knitting: eight stitches by eleven
  const NX = 8, NY = 11, tw = small ? 512 : 1024, first = new THREE.RenderTarget(tw, tw, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, samples: 4 }); first.texture.wrapS = first.texture.wrapT = THREE.RepeatWrapping; first.texture.anisotropy = 8; let tile = first
  { const sc = new THREE.Scene(), home = N.group.parent; sc.background = new THREE.Color(.20, .165, .12); sc.add(N.group); const cam = new THREE.OrthographicCamera(-NX * K.W / 2, NX * K.W / 2, NY * K.H / 2, -NY * K.H / 2, .1, 40); cam.position.set(K.W / 2, K.H / 2, 20); cam.updateMatrixWorld(); const keep = [N.V.twist.value, N.V.thin.value, N.near.visible, N.far.visible]; N.V.twist.value = N.V.thin.value = 1; N.V.close.value = 0; N.near.visible = false; N.far.visible = true; r.setRenderTarget(first); r.render(sc, cam); tile = plain(r, first); [N.V.twist.value, N.V.thin.value, N.near.visible, N.far.visible] = keep; if (home) home.add(N.group) }
  // ---- the jumper
  const J = read(cloth, 0, [[3, 1 / 4095], [2, 1 / 64], [3, 1 / 511], [1, 1 / 255]]), g = new THREE.BufferGeometry(), V = { match: uniform(1), show: uniform(1), sharp: uniform(1) }
  g.setAttribute('position', new THREE.BufferAttribute(J.P, 3)); g.setAttribute('light', new THREE.BufferAttribute(J.more[0], 3)); g.setAttribute('stitch', new THREE.BufferAttribute(J.more[1], 2)); g.setAttribute('normal', new THREE.BufferAttribute(J.more[2], 3)); g.setAttribute('rib', new THREE.BufferAttribute(J.more[3], 1)); g.setIndex(new THREE.BufferAttribute(J.I, 1))
  const m = new THREE.MeshBasicNodeMaterial(); m.side = THREE.DoubleSide
  m.colorNode = Fn(() => {
    const st = attribute('stitch', 'vec2'), li = attribute('light', 'vec3'), rib = attribute('rib', 'float'), light = max(li.mul(li).mul(1.3), vec3(.045, .037, .028)), at = vec2(st.x.sub(.5).div(NX).add(.5), float(.5).sub(st.y.sub(.5).div(NY)))
    const t = wild(tile.texture, at, .8, vec2(NX, NY), 1.35).rgb, mean = texture(tile.texture, at).level(9).rgb, rel = t.div(max(mean, .02)).toVar()
    const w = fract(st.x.div(4)), col = smoothstep(.02, .16, w).mul(smoothstep(.52, .38, w)), relief = mix(float(1), col.mul(.62).add(.55), rib) // two up, two down
    const E = normalize(cameraPosition.sub(positionWorld)), nv = abs(dot(normalize(normalWorld), E)), halo = pow(float(1).sub(nv), 3) // loose fibres catch the light round the edge
    const wool = vec3(.845, .785, .685), c0 = wool.mul(light).mul(rel).mul(relief), glow = pow(max(light, .001), vec3(.8)).mul(vec3(.26, .235, .20)).mul(halo)
    return vec4(c0.add(glow).mul(V.match), 1)
  })()
  const jumper = new THREE.Mesh(g, m); jumper.frustumCulled = false; group.add(jumper)
  // ---- the room and the things in it, wearing the pictures of themselves
  const lens = 1 / (PLATE / 2 / EYE.z), put = (part, tex, clear) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(part.P, 3)); g.setIndex(new THREE.BufferAttribute(part.I, 1)); const m = new THREE.MeshBasicNodeMaterial(); m.side = THREE.DoubleSide
    m.colorNode = Fn(() => { const p = positionLocal, d = vec3(p).sub(vec3(EYE.x, EYE.y, EYE.z)), n = d.xy.div(d.z.negate()).mul(lens), at = vec2(n.x.div(WIDE).mul(.5).add(.5), float(.5).sub(n.y.mul(.5))), t = texture(tex, at).rgb; return vec4(t.mul(t).mul(1.6), 1) })()
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = clear ? 2 : 1; return mesh
  }
  const D0 = new DataView(shapes.buffer), la = D0.getUint32(0, true), house = new THREE.Group(), walls = put(read(shapes, 8), plate), goods = put(read(shapes, 8 + la), things, true); house.add(walls, goods)
  // ---- the hill outside, seen through wet glass
  const out = new THREE.RenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 }), eye = new THREE.PerspectiveCamera(40, 1, .5, 2.2e5), O = { tan: uniform(new THREE.Vector2(1, 1)), wet: uniform(1), blur: uniform(0), wide: uniform(Math.tan(Math.PI / 3)) }
  const glassG = new THREE.PlaneGeometry(2900, 1920); glassG.translate(0, 640 + 960, -523); const gm = new THREE.MeshBasicNodeMaterial(); gm.side = THREE.DoubleSide
  const far = d => { const n = d.xy.div(max(d.z.negate(), .05)).div(O.tan); return texture(out.texture, vec2(n.x.mul(.5).add(.5), float(.5).sub(n.y.mul(.5)))).level(O.blur).rgb }
  const round = d => { const n = d.xy.div(max(d.z.negate(), .05)).div(O.wide); return texture(D.round.texture, clamp(vec2(n.x.mul(.5).add(.5), float(.5).sub(n.y.mul(.5))), .01, .99)).level(1.5).rgb }
  gm.colorNode = Fn(() => {
    const p = inRoom(positionWorld), d = normalize(roomDir(positionWorld.sub(cameraPosition))), col = far(d).toVar(), q = p.xy.toVar()
    // rain on the glass: beads of several sizes, each a little lens with the hill upside down in it
    const thick = noise(q.div(vec2(210, 330))).mul(.6).add(noise(q.div(vec2(74, 120)).add(5)).mul(.4)).toVar() // more in some places than others
    for (const [cell, keep, big, seed, clear] of [[44, .34, .155, 3.1, 1], [21, .30, .19, 7.7, .95], [9.5, .34, .20, 13.3, .72]]) {
      const id = floor(q.div(cell)), f = fract(q.div(cell)).sub(.5), h1 = hash(id.add(seed)), h2 = hash(id.add(seed * 2.3)), h3 = hash(id.add(seed * 5.1)), at = vec2(h2.sub(.5), h3.sub(.5)).mul(.5), R = h1.mul(.6).add(.5).mul(big), sag = float(1).sub(clamp(f.y.sub(at.y).div(R), -1, 1).mul(.18)), e = f.sub(at).div(R).mul(vec2(sag, .86)), k = length(e), on = hash(id.add(seed * 9.7)).lessThan(smoothstep(.22, .78, thick).mul(keep * 1.7))
      const bend = vec3(e.x.mul(-.95), e.y.mul(-.95).add(.02), float(-1)), seen = round(normalize(bend)), edge = smoothstep(1, .72, k), shine = smoothstep(.28, .10, length(e.sub(vec2(.32, .38)))).mul(1.1)
      col.assign(mix(col, seen.mul(edge.mul(.78).add(.22)).add(shine), smoothstep(1.0, .90, k).mul(select(on, float(clear), float(0))).mul(O.wet)))
    }
    return vec4(col.mul(vec3(1.22, 1.25, 1.24)), 1)
  })()
  const glass = new THREE.Mesh(glassG, gm); glass.frustumCulled = false; house.add(glass); house.rotation.y = -YAW; { const p = toCloth(new THREE.Vector3()); house.position.copy(p) } group.add(house); house.updateMatrixWorld(true)
  // look out: the hill from the house's own place on it, facing the way the camera faces
  const SITE = new THREE.Vector3(-20, 95, 150), dir = new THREE.Vector3()
  const outside = (world, cam, w, h) => { // it always faces square out of the window, wide enough for wherever we are looking
    const k = Math.min(1, Math.sqrt((small ? 6e5 : 1.6e6) / (w * h))); out.setSize(Math.round(w * k), Math.round(h * k)); cam.getWorldDirection(dir); const x = dir.x * c + dir.z * s, z = -dir.x * s + dir.z * c, side = Math.abs(Math.atan2(x, -z)), t = Math.tan(cam.fov * Math.PI / 360) * 1.14 + Math.abs(dir.y) * 1.2, a = Math.tan(Math.min(1.25, Math.atan(Math.tan(cam.fov * Math.PI / 360) * w / h) * 1.08 + side))
    eye.position.copy(SITE); eye.rotation.set(0, 0, 0); eye.fov = Math.atan(t) * 360 / Math.PI; eye.aspect = a / t; eye.updateProjectionMatrix(); eye.updateMatrixWorld(); O.tan.value.set(a, t); H.tick(eye.position); r.setRenderTarget(out); r.render(world, eye); settle(r, out)
  }
  return { group, house, walls, goods, glass, jumper, V, O, out, eye, outside, tile, SITE }
}
