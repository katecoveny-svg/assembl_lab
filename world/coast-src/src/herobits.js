// Lifted from agency-home/hero/scene.js (assembl lab, origin/main): tailored cushion, flowering sprays, coastal pōhutukawa, perch twig, rengarenga drifts.
import * as THREE from 'three';
// Tailored sewn-panel linen cushion with piped welt & natural corner creases
function makeTailoredCushion(width, height, depth, seed) {
  const vertices = [], uvs = [], indices = [], seam = [];
  const rings = 16, longitude = 72;
  function pt(t, r, face) {
    const c = Math.cos(t), s = Math.sin(t);
    const X = Math.sign(c) * Math.pow(Math.abs(c), 0.37);
    const Y = Math.sign(s) * Math.pow(Math.abs(s), 0.37);
    const x = r * X, y = r * Y, edge = 1 - r;
    const edgeRoll = 0.10 + 0.9 * Math.sqrt(Math.max(0, 1 - Math.pow(r, 3.7)));
    const crease = Math.exp(-edge * 6) * Math.sin(edge * 29 + 0.8 * Math.sin(t * 7 + seed)) *
      Math.pow(0.5 + 0.5 * Math.cos(t * 14 + seed), 7);
    const dart = (
      Math.exp(-Math.pow(Math.abs(x) - 0.75 + 0.12 * y, 2) / 0.007) * Math.sin(y * 9 + seed) * 0.014 +
      Math.exp(-Math.pow(Math.abs(y) - 0.76 + 0.10 * x, 2) / 0.009) * Math.cos(x * 14 + seed) * 0.009
    ) * r;
    const full = depth * 0.5 * edgeRoll * (1 - 0.12 * x * y + 0.06 * Math.sin(t * 3 + seed) * r * r);
    const sag = 0.038 * (1 - x * x) * (y * 0.5 + 0.5);
    const pinch = 0.019 * Math.exp(-Math.pow((x + 0.23) * 4, 2) - Math.pow((y - 0.79) * 4, 2)) +
      0.014 * Math.exp(-Math.pow((x - 0.61) * 6, 2) - Math.pow((y - 0.74) * 6, 2));
    return new THREE.Vector3(
      x * width * 0.5 + 0.013 * y * y * Math.sin(seed),
      y * height * 0.5 - sag,
      face * Math.max(0.005, full - 0.027 * crease * r - pinch - dart) + 0.009 * x * y - 0.004 * Math.cos(t * 3 + seed) * r * r
    );
  }
  for (const face of [1, -1]) {
    const offset = vertices.length / 3;
    for (let j = 0; j <= rings; j++) {
      for (let i = 0; i <= longitude; i++) {
        const t = (i / longitude) * Math.PI * 2, p = pt(t, j / rings, face);
        vertices.push(p.x, p.y, p.z);
        uvs.push(p.x / 1.15 + 0.5, p.y / 1.15 + 0.5);
        if (j && i) {
          const a = offset + j * (longitude + 1) + i, b = a - 1, c = a - longitude - 1, d = c - 1;
          if (face === 1) indices.push(d, b, a, d, a, c); else indices.push(d, a, b, d, c, a);
        }
      }
    }
  }
  const outer = rings * (longitude + 1), back = (rings + 1) * (longitude + 1) + outer;
  for (let i = 0; i < longitude; i++) {
    indices.push(outer + i, back + i, outer + i + 1, outer + i + 1, back + i, back + i + 1);
    const p = pt((i / longitude) * Math.PI * 2, 1, 1); p.z -= depth * 0.045; seam.push(p);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices); geo.computeVertexNormals();
  const welt = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seam, true), 72, 0.0022, 4, true);
  return { geo, welt };
}

// === REAL COASTAL PŌHUTUKAWA SPECIMEN (from pavilion/pohutukawa.js + coastal-finish.js + Akella 05-moss patina) ===
function buildFloweringSprays(sites) {
  const verts = [], col = [], idx = [], silhouettes = [], uvArr = [];
  let seed = 2331;
  const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const red = new THREE.Color(0xbc241b), warm = new THREE.Color(0xd53420), anther = new THREE.Color(0xd1a45b), base = new THREE.Color(0x652923);
  function tri(a, b, c, t) {
    const k = verts.length / 3;
    for (const p of [a, b, c]) { verts.push(...p); col.push(t.r, t.g, t.b); }
    idx.push(k, k + 1, k + 2);
  }
  for (const site of sites) {
    if (rnd() > 0.34) continue;
    const [px, py, pz] = site;
    const tilt = rnd() * Math.PI, span = 0.105 + rnd() * 0.04;
    for (let k = 0; k < 2; k++) {
      const a = tilt + k * Math.PI / 2, dx = Math.cos(a) * span, dz = Math.sin(a) * span;
      const quad = [[px - dx, py - 0.015, pz - dz], [px + dx, py - 0.015, pz + dz], [px + dx, py + span * 1.4, pz + dz], [px - dx, py + span * 1.4, pz - dz]];
      for (const i of [0, 1, 2, 0, 2, 3]) { silhouettes.push(...quad[i]); uvArr.push(...[[0, 0], [1, 0], [1, 1], [0, 1]][i]); }
    }
    const clump = 4 + Math.floor(rnd() * 3);
    for (let fl = 0; fl < clump; fl++) {
      const dir = rnd() * 6.283, reach = rnd() * 0.09, x = px + Math.cos(dir) * reach, y = py + rnd() * 0.028, z = pz + Math.sin(dir) * reach, sp = 0.034 + rnd() * 0.025;
      for (let k = 0; k < 21; k++) {
        const a = k * 2.3999 + rnd() * 0.26, r = sp * Math.sqrt((k + 0.5) / 21), dx = Math.cos(a) * r, dz = Math.sin(a) * r, up = 0.025 + 0.032 * (1 - r / sp) + rnd() * 0.010;
        const w = 0.0024, sx = -Math.sin(a) * w, sz = Math.cos(a) * w;
        const root = [x + dx * 0.08, y, z + dz * 0.08], mid = [x + dx * 0.49, y + up * 0.72, z + dz * 0.49], end = [x + dx, y + up, z + dz];
        tri(root, [mid[0] + sx, mid[1], mid[2] + sz], [mid[0] - sx, mid[1], mid[2] - sz], base);
        tri([mid[0] + sx, mid[1], mid[2] + sz], [mid[0] - sx, mid[1], mid[2] - sz], end, k % 3 ? red : warm);
        if (k % 4 === 0) tri([end[0] - sx, end[1], end[2] - sz], [end[0] + sx, end[1], end[2] + sz], [end[0], end[1] + 0.0027, end[2]], anther);
      }
    }
  }
  const group = new THREE.Group();
  if (idx.length) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide })));
  }
  if (silhouettes.length) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 192; const ctx = c.getContext('2d');
    for (const [ox, oy, rad] of [[88, 145, 66], [154, 122, 84], [55, 124, 47], [185, 145, 54]]) {
      for (let k = 0; k < 94; k++) {
        const a = -Math.PI * 0.99 + rnd() * Math.PI * 0.99, l = rad * (0.41 + 0.59 * Math.sqrt(rnd())), x = ox + Math.cos(a) * l, y = oy + Math.sin(a) * l;
        const t = rnd(); ctx.strokeStyle = t < 0.26 ? '#81251f' : t < 0.74 ? '#bf2421' : '#de4031';
        ctx.lineWidth = 1.8 + rnd() * 1.5; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.quadraticCurveTo(ox + (x - ox) * 0.34, oy + (y - oy) * 0.90, x, y); ctx.stroke();
        if (k % 3 === 0) { ctx.fillStyle = '#d78f58'; ctx.fillRect(x, y, 1.55, 1.45); }
      }
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const fans = new THREE.BufferGeometry();
    fans.setAttribute('position', new THREE.Float32BufferAttribute(silhouettes, 3));
    fans.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
    fans.computeVertexNormals();
    group.add(new THREE.Mesh(fans, new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.26, side: THREE.DoubleSide, roughness: 0.78 })));
  }
  return group;
}

function buildCoastalPohutukawa(seed, woodMat, sprayMat, foreground = false, clearZones = []) {
  let state = seed;
  const random = () => ((state = Math.imul(1664525, state) + 1013904223 >>> 0) / 4294967296);
  const between = (a, b) => a + (b - a) * random();
  const pt = (x, y, z) => new THREE.Vector3(x, y, z);
  const upVec = pt(0, 1, 0);
  const terminals = [], woodTones = [], trunk = [], woodUV = [], woodIndex = [];
  const blades = [], leafUV = [], leafIndex = [], tones = [];
  const lamina = [], laminaColor = [], laminaUV = [], laminaIndex = [];

  function isBlocked(p) {
    for (const [center, rad] of clearZones) {
      if (p.distanceTo(center) < rad) return true;
    }
    return false;
  }

  function makeGeo(v, u, idx, c) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    if (c) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }

  function limb(points, r0, r1) {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const rings = r0 < 0.011 ? 1 : r0 > 0.16 ? 25 : 6;
    const sides = r0 < 0.011 ? 3 : r0 > 0.16 ? 23 : 6;
    const frames = curve.computeFrenetFrames(rings, false);
    const start = trunk.length / 3, len = curve.getLength(), phase = between(0, 6.28);
    for (let i = 0; i <= rings; i++) {
      const f = i / rings, c = curve.getPointAt(f), r = THREE.MathUtils.lerp(r0, r1, f);
      for (let j = 0; j <= sides; j++) {
        const ang = (j / sides) * 2 * Math.PI, twist = ang + phase + f * 0.48;
        const groove = Math.pow(0.5 + 0.5 * Math.cos(twist * 7 + 0.9 * Math.sin(5 * f + phase)), 6);
        const ridge = 0.105 * Math.cos(3 * twist) + 0.079 * Math.sin(5 * twist - f * 0.35) - 0.1 * groove;
        const ridged = r * (1 + ridge);
        const radial = frames.normals[i].clone().multiplyScalar(Math.cos(ang)).addScaledVector(frames.binormals[i], Math.sin(ang));
        const v = c.clone().addScaledVector(radial, ridged);
        trunk.push(v.x, v.y, v.z);
        woodUV.push((j / sides) * Math.max(0.45, r0 * 2.15), (f * len) / 1.7);
        // Subtle Akella 05-moss upward-facing coastal lichen/moss patina on sheltered bark surfaces
        const patina = 0.95 - 0.25 * groove + 0.07 * Math.sin(4 * twist + f * 9);
        const upMoss = Math.max(0, radial.y - 0.22) * (0.14 + 0.08 * Math.sin(twist * 3 + f * 7));
        woodTones.push(patina * (0.96 - upMoss * 0.35), patina * (0.99 + upMoss * 0.28), patina * (0.94 - upMoss * 0.42));
        if (i < rings && j < sides) {
          const a = start + i * (sides + 1) + j, b = a + sides + 1;
          woodIndex.push(a, b + 1, b, a, a + 1, b + 1);
        }
      }
    }
    return curve;
  }

  function leafPair(root, heading) {
    if (isBlocked(root)) return;
    const tangent = pt(Math.cos(heading), 0.36, Math.sin(heading)).normalize();
    const cross = pt(-tangent.z, 0, tangent.x).normalize();
    for (const side of [-1, 1]) {
      const tip = tangent.clone().addScaledVector(cross, side * 0.82).normalize();
      const across = pt(-tip.z, 0.24 * side, tip.x).normalize();
      const length = between(0.075, 0.115), width = length * 0.23, start = lamina.length / 3;
      for (const [along, apart, ridge] of [[0, 0, 0], [0.44, -1, 0], [0.48, 0, 0.006], [0.51, 1, 0], [1, 0, -0.012]]) {
        const position = root.clone().addScaledVector(tip, length * along).addScaledVector(across, width * apart);
        lamina.push(position.x, position.y + ridge, position.z);
        laminaUV.push(along, (apart + 1) / 2);
        const tint = 0.70 + 0.42 * along + 0.08 * Math.cos(heading);
        laminaColor.push(0.10 * tint, 0.19 * tint, 0.095 * tint);
      }
      for (const n of [0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3]) laminaIndex.push(start + n);
    }
  }

  function spray(root, direction, size) {
    if (isBlocked(root)) return;
    const F = direction.normalize();
    const right = pt(1, 0, 0).cross(F).normalize().applyAxisAngle(F, between(-1.45, 1.45));
    const normal = F.clone().cross(right).normalize();
    const col = Math.floor(random() * 4), u = (col % 2) * 0.5, v = Math.floor(col / 2) * 0.5, k = blades.length / 3;
    const shade = between(0.74, 1.18);
    for (const [x, y] of [[-0.5, 0], [0.5, 0], [-0.5, 0.52], [0.5, 0.52], [-0.5, 1], [0.5, 1]]) {
      const pos = root.clone().addScaledVector(F, y * size).addScaledVector(right, x * size).addScaledVector(normal, 0.085 * Math.sin(y * Math.PI) * size);
      blades.push(pos.x, pos.y, pos.z);
      leafUV.push(u + (x + 0.5) * 0.497 + 0.001, v + y * 0.497 + 0.001);
      const a = shade * (0.69 + y * 0.31); tones.push(a, a, a);
    }
    leafIndex.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4, k + 4, k + 3, k + 5);
  }

  function twigs(start, heading, length, radius, level) {
    const axis = pt(Math.cos(heading), 0, Math.sin(heading)), side = pt(-axis.z, 0, axis.x);
    const rise = length * between(0.37, 0.94), end = start.clone().addScaledVector(axis, length).addScaledVector(upVec, rise);
    const mid = start.clone().lerp(end, 0.48).addScaledVector(side, between(-0.32, 0.32) * length).addScaledVector(upVec, between(-0.22, 0.17) * length);
    const curve = limb([start, mid, end], radius, radius * 0.49);
    if (level > 0) {
      const count = level === 2 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const t = i === 0 ? 0.99 : between(0.5, 0.88);
        twigs(curve.getPoint(t), heading + (i === 0 ? between(-0.45, 0.45) : (i === 1 ? 1 : -1) * between(0.54, 1.52)), length * between(0.62, 0.83), radius * between(0.44, 0.62), level - 1);
      }
    } else {
      for (let j = 0; j < 13; j++) {
        const t = between(0.22, 1), p = curve.getPoint(t), az = heading + between(-2.1, 2.1);
        const shoot = pt(Math.cos(az), between(0.15, 1.24), Math.sin(az)).normalize();
        if (foreground) {
          const size = between(0.36, 0.63);
          const tip = p.clone().addScaledVector(shoot, size);
          if (!isBlocked(tip)) {
            limb([p, p.clone().lerp(tip, 0.5), tip], 0.008, 0.0025);
            if (j % 3 === 0) terminals.push(tip.toArray());
            for (let n = 1; n <= 6; n++) leafPair(p.clone().addScaledVector(shoot, (size * n) / 6), az + n * 0.57);
            if (j % 3 === 0) spray(p, shoot, size * 0.83);
          }
        } else {
          const tPos = p.clone().addScaledVector(shoot, 0.23);
          if (j % 3 === 0 && !isBlocked(tPos)) terminals.push(tPos.toArray());
          spray(p, shoot, between(0.46, 0.82));
          spray(p.clone().addScaledVector(shoot, 0.27), pt(shoot.x + 0.45, between(0.15, 1.1), shoot.z - 0.35), between(0.44, 0.70));
        }
      }
    }
  }

  // Sculptural gnarled trunk + 7 anchoring coastal buttress roots
  const base = pt(0, -0.22, 0), joint = pt(-0.27, 1.18, 0.04);
  limb([base, pt(-0.04, 0.38, 0.08), joint], 0.54, 0.39);
  for (let j = 0; j < 7; j++) {
    const h = j * 0.9 + between(-0.22, 0.22), d = pt(Math.cos(h), 0, Math.sin(h));
    limb([pt(0, 0.36, 0), d.clone().multiplyScalar(0.62).add(pt(0, 0.06, 0)), d.clone().multiplyScalar(between(0.92, 1.23)).add(pt(0, -0.22, 0))], 0.23, 0.045);
  }
  // 5 unequal low coastal forks (sweeping seaward arm + high sheltered crown)
  for (const [x, y, z, spread, girth] of [[-2.75, 2.50, 0.24, 1.86, 0.34], [0.68, 3.48, -0.59, 1.34, 0.31], [1.95, 2.68, 1.05, 1.66, 0.30], [-1.21, 3.07, -1.64, 1.37, 0.25], [-0.63, 2.26, 1.92, 1.58, 0.24]]) {
    const end = pt(x + between(-0.25, 0.2), y + between(-0.16, 0.28), z);
    const start = joint.clone().add(pt(between(-0.15, 0.08), between(-0.61, 0.05), between(-0.1, 0.1)));
    const curve = limb([start, start.clone().add(pt(x * 0.31, 0.32, z * 0.17)), start.clone().lerp(end, 0.61).add(pt(-0.25, 0.14, 0.26)), end.clone().add(pt(-0.18, -0.52, 0.16)), end], girth, girth * 0.49);
    const h = Math.atan2(z, x);
    for (const d of [-0.86, 0.26, 1.12]) {
      twigs(curve.getPoint(d === 0.26 ? 1 : between(0.62, 0.88)), h + d + between(-0.22, 0.22), spread * between(0.82, 1.17), girth * 0.49, 2);
    }
  }

  const group = new THREE.Group();
  const trunkMesh = new THREE.Mesh(makeGeo(trunk, woodUV, woodIndex, woodTones), woodMat);
  trunkMesh.castShadow = trunkMesh.receiveShadow = true; group.add(trunkMesh);
  if (leafIndex.length) {
    const sprayMesh = new THREE.Mesh(makeGeo(blades, leafUV, leafIndex, tones), sprayMat);
    sprayMesh.castShadow = sprayMesh.receiveShadow = true; group.add(sprayMesh);
  }
  if (laminaIndex.length) {
    const lamMesh = new THREE.Mesh(makeGeo(lamina, laminaUV, laminaIndex, laminaColor), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.56 }));
    lamMesh.castShadow = lamMesh.receiveShadow = true; group.add(lamMesh);
  }
  group.add(buildFloweringSprays(terminals));
  return group;
}

// Slender natural mossy perch twig branching off the seaward Pōhutukawa arm
function buildPerchTwig(points, r0, r1, rings, sides, phase) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const frames = curve.computeFrenetFrames(rings, false);
  const len = curve.getLength();
  const pos = [], uvs = [], cols = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const f = i / rings, c = curve.getPointAt(f), r = THREE.MathUtils.lerp(r0, r1, f);
    for (let j = 0; j <= sides; j++) {
      const ang = (j / sides) * Math.PI * 2, twist = ang + phase + f * 0.65;
      const groove = Math.pow(0.5 + 0.5 * Math.cos(twist * 7 + 0.9 * Math.sin(5 * f + phase)), 5);
      const ridge = 0.11 * Math.cos(3 * twist) + 0.08 * Math.sin(5 * twist - f * 0.45) - 0.12 * groove;
      const radial = frames.normals[i].clone().multiplyScalar(Math.cos(ang)).addScaledVector(frames.binormals[i], Math.sin(ang));
      const v = c.clone().addScaledVector(radial, r * (1.0 + ridge));
      pos.push(v.x, v.y, v.z);
      uvs.push((j / sides) * 1.4, (f * len) / 0.34);
      const patina = 0.90 - 0.32 * groove + 0.08 * Math.sin(4 * twist + f * 9);
      const upMoss = Math.max(0, radial.y - 0.15) * 0.22;
      cols.push(patina * (0.94 - upMoss * 0.3), patina * (0.97 + upMoss * 0.32), patina * (0.88 - upMoss * 0.35));
      if (i < rings && j < sides) {
        const a = i * (sides + 1) + j, b = a + sides + 1;
        idx.push(a, b + 1, b, a, a + 1, b + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  return { geo, curve };
}

// Sculpted 3D Rengarenga lily drifts (Arthropodium cirratum, from pavilion/landscape.js)
function buildRengarengaDrifts(parent, beds) {
  const vertices = [], colors = [], indices = [];
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  function addPt(p, c) { vertices.push(p.x, p.y, p.z); colors.push(...c); return vertices.length / 3 - 1; }
  const green = [0.11, 0.28, 0.115], light = [0.20, 0.37, 0.16], white = [0.94, 0.90, 0.79], pollen = [0.81, 0.56, 0.12];
  function stalk(a, b, r) {
    const d = b.clone().sub(a).normalize(), u = d.clone().cross(v(0.31, 0.05, 0.91)).normalize(), w = d.clone().cross(u);
    const start = vertices.length / 3;
    for (const p of [a, b]) for (let i = 0; i < 5; i++) {
      const t = (i * 2 * Math.PI) / 5;
      addPt(p.clone().addScaledVector(u, r * Math.cos(t)).addScaledVector(w, r * Math.sin(t)), green);
    }
    for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; indices.push(start + i, start + j, start + 5 + i, start + j, start + 5 + j, start + 5 + i); }
  }
  for (let i = 0; i < 15; i++) {
    const angle = i * 2.39996, len = 0.34 + 0.24 * (0.5 + 0.5 * Math.sin(i * 1.73)), dx = Math.cos(angle), dz = Math.sin(angle);
    const base = vertices.length / 3;
    for (let j = 0; j <= 9; j++) {
      const t = j / 9, reach = len * Math.pow(t, 1.42), width = 0.037 * Math.pow(Math.sin(Math.PI * (0.05 + 0.95 * t)), 0.65);
      for (const k of [-1, 0, 1]) addPt(v(dx * reach + dz * width * k, len * (1.57 * t - 1.09 * t * t) + width * (k === 0 ? 0.42 : 0), dz * reach - dx * width * k), k === 0 ? light : green);
      if (j) { const n = base + j * 3; indices.push(n - 3, n - 2, n, n - 2, n + 1, n, n - 2, n - 1, n + 1, n - 1, n + 2, n + 1); }
    }
  }
  for (let stem = 0; stem < 3; stem++) {
    const a = stem * 2.39996, tip = v(0.15 * Math.cos(a), 0.66 + 0.085 * Math.cos(stem), 0.15 * Math.sin(a));
    stalk(v(0, -0.025, 0), tip, 0.0038);
    for (let i = 0; i < 9; i++) {
      const t = 0.54 + 0.048 * i, ang = i * 2.4 + a, root = tip.clone().multiplyScalar(t);
      const end = root.clone().add(v(0.13 * Math.cos(ang) * (1 - 0.55 * i / 9), 0.07, 0.13 * Math.sin(ang) * (1 - 0.55 * i / 9)));
      stalk(root, end, 0.0016);
      for (let petal = 0; petal < 6; petal++) {
        const d = ang + (petal * Math.PI) / 3, dx = Math.cos(d), dz = Math.sin(d);
        const start = addPt(end, pollen);
        addPt(end.clone().add(v(0.010 * dx + 0.004 * dz, -0.003, 0.010 * dz - 0.004 * dx)), white);
        addPt(end.clone().add(v(0.021 * dx, -0.010, 0.021 * dz)), white);
        addPt(end.clone().add(v(0.010 * dx - 0.004 * dz, -0.003, 0.010 * dz + 0.004 * dx)), white);
        indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(indices); g.computeVertexNormals();
  const total = beds.reduce((n, b) => n + b[3], 0);
  const mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: 0.65 }), total);
  const obj = new THREE.Object3D(); let idxM = 0;
  for (const [cx, cy, cz, count] of beds) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + cx * 0.64, r = 0.42 * Math.sqrt(i);
      obj.position.set(cx + Math.cos(a) * r, cy, cz + 0.65 * Math.sin(a) * r);
      obj.rotation.y = a; obj.scale.setScalar(0.85 + 0.28 * Math.sin(i * 3.63 + cx));
      obj.updateMatrix(); mesh.setMatrixAt(idxM++, obj.matrix);
    }
  }
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
}

export { makeTailoredCushion, buildFloweringSprays, buildCoastalPohutukawa, buildPerchTwig, buildRengarengaDrifts };
