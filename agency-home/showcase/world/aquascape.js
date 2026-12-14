// A second growth pass on the wall tank. All measurements here use the
// original 1.20 m layout, before the transform into the pavilion's niche.
import * as T from '/pavilion/vendor/three.webgpu.min.js';
import { TANK, getSubstrateHeight as soil, uTime, mulberry32 } from '/hero/amano-parts.js?v=20261209l';
const { Fn, float, vec3, sin, mix, uv, smoothstep, positionLocal } = T.TSL;

export function understory(group, low) {
  const bed = group?.getObjectByName('amano-120p');
  if (!bed || bed.getObjectByName('cryptocoryne')) return;
  const rand = mulberry32(9953);
  const { sin: sn, cos, PI } = Math;
  const P = [], C = [], I = [], W = [];
  // Folded rosettes at the feet of the peaks, a low carpet broken by a
  // channel of pale shingle, and taller stands at the back corners.
  const colours = [0x427437, 0x528638, 0x98ae37, 0x295932, 0x9c6239, 0x5e892c].map(c => new T.Color(c));
  function leaf(x, y, z, a, h, spread, w, colour, bend) {
    const dx = cos(a), dz = sn(a), phase = rand() * PI * 2;
    let prev;
    for (let j = 0; j <= 5; j++) {
      const s = j / 5, b = s * s, head = h * (s - bend * b);
      const width = w * (.054 + sn(PI * s ** 1.38) ** .69);
      const row = [-1, 0, 1].map(k => {
        const t = k * width * (1 + .13 * sn(27 * s + phase)), r = spread * (.43 * s + .57 * b);
        P.push(x + dx * r - dz * t, y + head + (k ? sn(17 * s + phase) * width * .18 : width * .42), z + dz * r + dx * t);
        const f = (.38 + .72 * s) * (k === 0 ? 1.32 : k < 0 ? .79 : .98);
        C.push(colour.r * f, colour.g * f, colour.b * f);
        W.push(b * h);
        return W.length - 1;
      });
      if (prev) for (let k = 0; k < 2; k++) I.push(prev[k], row[k], prev[k + 1], prev[k + 1], row[k], row[k + 1]);
      prev = row;
    }
  }
  const islands = [
    // X, Z, spread, stem height and density
    [-.499, -.16, .072, .238, 16], [-.275, -.154, .107, .153, 17], [-.35, .105, .071, .108, 16],
    [-.538, .091, .043, .09, 10], [-.17, .146, .115, .058, 12], [.005, .087, .073, .079, 12],
    [.318, .125, .066, .061, 8], [.474, .033, .077, .123, 15], [.5, -.131, .077, .231, 18],
    [.322, -.17, .081, .181, 16], [.094, -.174, .105, .112, 14]
  ];
  for (const [cx, cz, radius, size, count] of islands) {
    for (let j = 0; j < count * (low ? .67 : 1); j++) {
      const a = j * 2.4, r = Math.sqrt(rand()) * radius;
      const x = cx + cos(a) * r, z = cz + sn(a) * r * .57, y = soil(x, z) - .007;
      const colour = colours[Math.floor(rand() * (cx > .4 ? 6 : 4))];
      for (let i = 0; i < 9; i++) {
        const t = i / 9, angle = 2.4 * i + rand() * .48;
        const spread = Math.min((.019 + size * .38) * (.27 + t), .59 - Math.abs(x), .241 - Math.abs(z));
        const h = Math.min(TANK.WATER_Y - y - .009, size * (.74 + .46 * rand()));
        leaf(x, y, z, angle, h, spread, Math.min(.016, size * .102), colour, t * t * .84);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
  g.setAttribute('bend', new T.Float32BufferAttribute(W, 1));
  g.setIndex(I); g.computeVertexNormals();
  const m = new T.MeshStandardNodeMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .64 });
  m.positionNode = Fn(() => {
    const p = positionLocal.toVar();
    const flex = T.TSL.attribute('bend', 'float');
    p.x.addAssign(sin(p.z.mul(13).add(p.y.mul(24)).add(uTime.mul(1.24))).mul(flex).mul(.034));
    return p;
  })();
  m.emissiveNode = T.TSL.attribute('color', 'vec3').mul(.099);
  const clumps = new T.Mesh(g, m);
  clumps.name = 'cryptocoryne';
  bed.add(clumps);
  // Foreground shingle, half buried and scaled to 3–15 mm in tank space.
  const n = low ? 580 : 1250;
  const shingle = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ roughness: .91 }), n);
  const pebble = new T.Object3D();
  for (let i = 0; i < n; i++) {
    const z = rand() * .44 - .20, edge = z > .14 || rand() < .23;
    const x = edge ? (rand() - .5) * 1.173 : .17 + .075 * sn(11 * z) + (rand() - .5) * (.11 + .3 * z);
    const r = .0015 + rand() ** 2 * .0057;
    pebble.position.set(x, soil(x, z) + .00032, z);
    pebble.rotation.set(rand(), rand() * PI, rand() * .36);
    pebble.scale.set(1.45 * r, r * .67, r);
    pebble.updateMatrix();
    shingle.setMatrixAt(i, pebble.matrix);
    shingle.setColorAt(i, new T.Color(edge ? 0x766451 : 0xb29b74).multiplyScalar(.45 + rand() * .99));
  }
  shingle.name = 'raised gravel';
  bed.add(shingle);
  // Recess the original peaks below the meniscus and retain room for
  // reflected light. The original geometry is already in tank coordinates.
  let rocks = 0;
  for (const object of bed.children) {
    if (!object.isGroup || object.children.length !== 5 || !object.children.every(c => c.geometry?.type === 'SphereGeometry')) continue;
    for (const rock of object.children) {
      const geo = rock.geometry;
      geo.computeBoundingBox();
      const top = geo.boundingBox.max.y;
      if (top > TANK.WATER_Y - .041) geo.scale(1, (TANK.WATER_Y - .041) / top, 1);
      rocks++;
    }
  }
  // An optically shaded back wall and a separate refracting line at the
  // actual water level. The bright patch is offset behind the main peak.
  const backdrop = new T.MeshBasicNodeMaterial();
  backdrop.colorNode = Fn(() => {
    const q = uv(), h = q.y;
    const beam = q.x.add(h.mul(.09)).add(sin(uTime.mul(.55).add(q.y.mul(4.1))).mul(.008));
    const ripple = sin(beam.mul(47).add(uTime.mul(.41))).mul(sin(beam.mul(27).sub(uTime.mul(.51))));
    const side = smoothstep(0, .31, q.x).mul(float(1).sub(smoothstep(.74, 1, q.x)));
    const c = mix(vec3(.003, .009, .008), vec3(.026, .141, .137), h.mul(h).mul(.83).add(h.mul(.16)));
    return c.mul(ripple.mul(.155).add(1)).mul(side.mul(.71).add(.38));
  })();
  const back = new T.Mesh(new T.PlaneGeometry(TANK.W - .009, TANK.H), backdrop);
  back.position.set(0, TANK.H / 2, -TANK.D / 2 + .006); bed.add(back);
  const rim = new T.MeshBasicNodeMaterial({ color: 0xadcfd0, transparent: true, opacity: .68, depthWrite: false });
  rim.positionNode = Fn(() => {
    const p = positionLocal.toVar();
    p.y.addAssign(sin(positionLocal.x.mul(47).add(uTime.mul(1.06))).mul(.00089));
    return p;
  })();
  const rimLine = new T.Mesh(new T.PlaneGeometry(TANK.W - .009, .0017, 108, 1), rim);
  rimLine.position.set(0, TANK.WATER_Y, TANK.D / 2 - .003); bed.add(rimLine);
  return { leaves: W.length / 18, pebbles: n, rocks };
}
