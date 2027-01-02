// What lies past the trees: the water, a low coast a few kilometres over it, and the light on both.
import * as THREE from 'three/webgpu'
import { Fn, vec2, vec3, float, mix, smoothstep, max, pow, dot, normalize, length, positionWorld, normalGeometry, cameraPosition, varying, reflect } from 'three/tsl'
import { SUN, U, noise, fbm } from './kit.js'
export function shore (sky) {
  const group = new THREE.Group(), S = vec3(...SUN.toArray())
  const g = new THREE.CircleGeometry(9000, 96).rotateX(-Math.PI / 2); g.translate(0, -34, 0); const m = new THREE.MeshBasicNodeMaterial(); m.fog = false
  m.colorNode = Fn(() => { const p = positionWorld, d = length(p.xz.sub(cameraPosition.xz)), v = normalize(cameraPosition.sub(p)), k = smoothstep(200, 2600, d), w = noise(p.xz.mul(vec2(.020, .055)).add(U.time.mul(.05))).sub(.5).mul(.6).add(noise(p.xz.mul(vec2(.09, .21)).sub(U.time.mul(.12))).sub(.5).mul(.4)), n = normalize(vec3(w.mul(mix(.10, .02, k)), 1, w.mul(mix(.16, .03, k)))), r = reflect(v.negate(), n), f = float(.03).add(pow(float(1).sub(max(dot(n, v), 0)), 5).mul(.40)), deep = mix(vec3(.018, .150, .235), vec3(.030, .225, .290), smoothstep(.35, .75, fbm(p.xz.mul(vec2(.0016, .0042))))), c = mix(deep, sky.soft(vec3(r.x, max(r.y, .03).add(.30), r.z)), f), wind = fbm(p.xz.mul(vec2(.0022, .012))).sub(.5).mul(.16).add(1); return mix(c.mul(wind), vec3(.47, .74, 1.02), smoothstep(1400, 8600, d).mul(.50)) })()
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -9; group.add(o)
  // Curving spurs cross the tide line. The water plane clips the low saddles
  // into coves, leaving the nearest points of land in front of the next range.
  const P = [], I = []
  const coast = (radius, start, arc, rise, depth, seed) => {
    const n = 184, rows = 16, offset = P.length / 3
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = u * 12 + seed, edge = Math.min(1, u * 7, (1 - u) * 7)
      const spine = .72 + .26 * Math.sin(x * 1.8) + .17 * Math.cos(x * 3.5) + .07 * Math.sin(x * 9)
      const line = .31 * Math.cos(x * 1.2) + .22 * Math.sin(x * 2.9) + .09 * Math.cos(x * 5.3)
      for (let j = 0; j <= rows; j++) {
        const t = j * 2 / rows - 1, s = x + .52 * t
        const a = (start + arc * u) * Math.PI / 180 + .018 * Math.sin(3 * x) * t
        const d = radius + depth * (line + t + .047 * Math.sin(10 * x + 3 * t))
        const e = .11 * Math.cos(6 * s + t * 4) + .046 * Math.cos(s * 13 - t * 8) + .028 * Math.sin(s * 33 + t * 9)
        const hill = spine * (1 - Math.pow(Math.abs(t), 1.36)) + e - .14
        P.push(Math.sin(a) * d, -39 + edge * hill * rise, -Math.cos(a) * d)
        const b = offset + i * (rows + 1) + j
        if (i && j) I.push(b - rows - 2, b - 1, b, b - rows - 2, b, b - rows - 1)
      }
    }
  }
  coast(6360, -75, 111, 287, 1140, 2)
  coast(3690, -21, 106, 192, 790, 5)
  coast(1910, -64, 59, 87, 493, 1.9)
  coast(1320, 11, 58, 57, 368, 3.4)
  const land = new THREE.BufferGeometry()
  land.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  land.setIndex(I)
  land.computeVertexNormals()
  const bank = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
  bank.fog = false
  bank.colorNode = Fn(() => {
    const p = positionWorld, n = normalize(varying(normalGeometry)), d = length(p.xz)
    const sun = dot(n, S).mul(.93).add(.24).max(.18)
    const scrub = fbm(p.xz.mul(.014).add(p.y.mul(.027)))
    const cover = mix(vec3(.019, .055, .052), vec3(.172, .205, .087), smoothstep(.34, .75, scrub))
    const shore = mix(vec3(.24, .22, .155), cover, smoothstep(-34, -27, p.y))
    const air = smoothstep(200, 7000, d).mul(.59).add(.20)
    return mix(shore.mul(sun), vec3(.42, .61, .84), air)
  })()
  const islands = new THREE.Mesh(land, bank)
  islands.renderOrder = -8
  group.add(islands)
  return { group }
}
