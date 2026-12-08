// Native birds over the paint studios: tūī and kererū built in metres at their real size, with a head, bill,
// tail and hinged wings (the old flock was one 14-vertex dart for every bird, its "kererū" the same dart scaled up).
// Sizes from the Manu measurements (manu/assets flora data): tūī 300 mm long, wing 155 mm; kererū 500 mm, wing 263 mm.
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, Vector3 } from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { Fn, attribute, cos, float, positionLocal, sin, time, vec3 } from 'three/tsl';

// One species = proportions in metres plus plumage colours.
export const BIRD_SPECIES = {
  // Tūī: slim body, long tail, fine curved bill, white poi at the throat, dark iridescent blue-green
  tui: {
    length: 0.30, bill: 0.026, tail: 0.12, halfSpan: 0.21, chord: 0.085, shoulderZ: 0.60,
    width: [[0, 0.10], [0.15, 0.20], [0.38, 0.25], [0.58, 0.23], [0.72, 0.15], [0.8, 0.16], [0.9, 0.15], [0.97, 0.10], [1, 0.04]],
    depth: 1.08, tailWidth: [0.035, 0.07],
    back: '#1d2a33', belly: '#232b3a', head: '#1f3a3c', wing: '#141c26', tailC: '#1c2732', billC: '#0b0b0d',
    poi: [0.74, 0.84], flap: 0.95, flapHz: 8.6, glide: 0.25, maxSpeed: 4.1
  },
  // Kererū: big and plump, small head, sharply white breast, green-bronze head, throat and back, red bill
  kereru: {
    length: 0.50, bill: 0.022, tail: 0.19, halfSpan: 0.375, chord: 0.15, shoulderZ: 0.58,
    width: [[0, 0.15], [0.15, 0.31], [0.36, 0.38], [0.55, 0.35], [0.7, 0.18], [0.78, 0.13], [0.88, 0.13], [0.96, 0.09], [1, 0.035]],
    depth: 1.12, tailWidth: [0.06, 0.12],
    back: '#3c5a3c', belly: '#f1efe8', head: '#3d6146', wing: '#34472f', tailC: '#34473a', billC: '#b33a2c',
    bib: 0.6, flap: 0.72, flapHz: 5.4, glide: 0.55, maxSpeed: 3.2
  },
};

const lerpTable = (tab, t) => {
  for (let i = 1; i < tab.length; i++) if (t <= tab[i][0]) { const [a, va] = tab[i - 1], [b, vb] = tab[i]; const k = (t - a) / (b - a || 1); return va + (vb - va) * k * k * (3 - 2 * k); }
  return tab[tab.length - 1][1];
};

// Body z from 0 (vent, where the tail starts) to bodyLen (front of the head); +z is forward (Object3D.lookAt).
export function createBirdGeometry(sp) {
  const P = [], C = [], WS = [], WF = [], I = [];
  const col = (hex) => new Color(hex);
  const cBack = col(sp.back), cBelly = col(sp.belly), cHead = col(sp.head), cWing = col(sp.wing), cTail = col(sp.tailC), cBill = col(sp.billC), cWhite = col('#f4f2ec');
  const push = (x, y, z, c, side = 0, flex = 0) => { P.push(x, y, z); C.push(c.r, c.g, c.b); WS.push(side); WF.push(flex); return P.length / 3 - 1; };
  const bodyLen = sp.length - sp.bill - sp.tail;
  const RINGS = 14, SEG = 10;
  // centre line: the head sits a little high, the breast a little low
  const cy = (t) => bodyLen * (0.05 * Math.max(0, t - 0.7) / 0.3 - 0.03 * Math.sin(Math.PI * Math.min(1, t / 0.7)));
  const ring0 = P.length / 3;
  for (let r = 0; r <= RINGS; r++) {
    const t = r / RINGS, z = t * bodyLen, w = lerpTable(sp.width, t) * bodyLen * 0.5, h = w * sp.depth, y0 = cy(t);
    for (let s = 0; s < SEG; s++) {
      const a = (s / SEG) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);   // a = 0: top of the back
      const under = -ca;   // 1 at the belly
      let c = t > 0.74 ? cHead : cBack;
      if (under > 0.1) {
        if (sp.bib != null) c = t > sp.bib ? cHead : (t > 0.06 ? cBelly : cBack);   // kererū: green bib, white breast
        else c = cBelly;
      }
      if (sp.poi && under > 0.35 && t > sp.poi[0] && t < sp.poi[1]) c = cWhite;   // tūī poi: white throat tufts
      push(sa * w, y0 + ca * h, z, c);
    }
  }
  for (let r = 0; r < RINGS; r++) for (let s = 0; s < SEG; s++) {
    const a = ring0 + r * SEG + s, b = ring0 + r * SEG + (s + 1) % SEG, c = a + SEG, d = b + SEG;
    I.push(a, c, b, b, c, d);
  }
  // close the vent end
  const vent = push(0, cy(0), -0.004, cBack);
  for (let s = 0; s < SEG; s++) I.push(vent, ring0 + (s + 1) % SEG, ring0 + s);
  // bill: a four-sided cone from the face
  const tipZ = bodyLen + sp.bill, by = cy(1) - bodyLen * 0.01, bw = Math.max(0.004, bodyLen * 0.025);
  const b0 = push(0, by + bw, bodyLen - 0.004, cBill), b1 = push(bw, by, bodyLen - 0.004, cBill), b2 = push(0, by - bw, bodyLen - 0.004, cBill), b3 = push(-bw, by, bodyLen - 0.004, cBill);
  const bt = push(0, by - (sp.poi ? sp.bill * 0.18 : sp.bill * 0.08), tipZ, cBill);   // tūī bill curves down
  I.push(b0, b1, bt, b1, b2, bt, b2, b3, bt, b3, b0, bt);
  // eyes: two dark specks just behind the bill
  for (const sx of [-1, 1]) {
    const ez = bodyLen * 0.9, ew = lerpTable(sp.width, 0.9) * bodyLen * 0.5 * 0.92, ey = cy(0.9) + ew * 0.28, e = bodyLen * 0.03, k = col('#050505');
    const e0 = push(sx * ew, ey + e, ez, k), e1 = push(sx * (ew + 0.001), ey, ez + e, k), e2 = push(sx * ew, ey - e, ez, k), e3 = push(sx * (ew + 0.001), ey, ez - e, k);
    if (sx > 0) I.push(e0, e1, e2, e0, e2, e3); else I.push(e0, e2, e1, e0, e3, e2);
  }
  // tail: a flat fan behind the vent, slightly spread
  const [tw0, tw1] = sp.tailWidth, ty = cy(0) + bodyLen * 0.02;
  const t0 = push(-tw0 / 2, ty, 0.02, cTail), t1 = push(tw0 / 2, ty, 0.02, cTail), t2 = push(tw1 / 2, ty - sp.tail * 0.05, -sp.tail, cTail), t3 = push(-tw1 / 2, ty - sp.tail * 0.05, -sp.tail, cTail), t4 = push(0, ty - sp.tail * 0.05, -sp.tail * 1.03, cTail);
  I.push(t0, t1, t2, t0, t2, t4, t0, t4, t3);
  // wings: an arm panel and a pointed hand on each side, hinged at the shoulder (aWingSide), bending more toward the tip (aWingFlex)
  const sz = bodyLen * sp.shoulderZ, sw = lerpTable(sp.width, sp.shoulderZ) * bodyLen * 0.5, sy = cy(sp.shoulderZ) + sw * sp.depth * 0.45;
  const S = sp.halfSpan - sw * 0.7, c = sp.chord;
  for (const side of [-1, 1]) {
    const x = (d) => side * (sw * 0.7 + d * S);
    const v = [
      [x(0), sz + c * 0.35, 0], [x(0), sz - c * 0.65, 0],           // root leading, root trailing
      [x(0.45), sz + c * 0.3, 0.45], [x(0.45), sz - c * 0.75, 0.45], // wrist (leading), elbow (trailing)
      [x(0.78), sz - c * 0.62, 0.78], [x(1.0), sz - c * 0.18, 1.0],   // hand trailing, tip
      [x(0.78), sz + c * 0.12, 0.78]                                  // hand leading
    ].map(([vx, vz, f]) => push(vx, sy, vz, cWing, side, f));
    // wound so the upper side is the front face on both wings (DoubleSide flips the normal on back faces)
    const tri = (a, b, cc) => (side < 0 ? I.push(v[a], v[b], v[cc]) : I.push(v[a], v[cc], v[b]));
    tri(0, 1, 3); tri(0, 3, 2); tri(2, 3, 4); tri(2, 4, 6); tri(6, 4, 5);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(P, 3));
  geo.setAttribute('color', new Float32BufferAttribute(C, 3));
  geo.setAttribute('aWingSide', new Float32BufferAttribute(WS, 1));
  geo.setAttribute('aWingFlex', new Float32BufferAttribute(WF, 1));
  geo.setIndex(I);
  geo.computeVertexNormals();
  // wings: flat panels lit from above (the computed normals of a one-sided panel point either way and read pale)
  const n = geo.attributes.normal;
  for (let i = 0; i < WS.length; i++) if (WS[i] !== 0) n.setXYZ(i, 0, 1, 0);
  geo.userData.shoulder = [sw * 0.7, sy];
  geo.computeBoundingSphere();
  return geo;
}

// Wing beat in the vertex stage: each wing turns about its own shoulder hinge (a rotation, so the wing keeps its length);
// a plain Mesh, so positionLocal here is the bird's own space and the model matrix is applied after.
function createBirdMaterial(sp, geo, phaseOffset) {
  const mat = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.04, side: DoubleSide });
  const side = attribute('aWingSide', 'float'), flex = attribute('aWingFlex', 'float');
  const [shX, shY] = geo.userData.shoulder;
  const uPhase = float(phaseOffset), uHz = float(sp.flapHz * Math.PI * 2), uAmp = float(sp.flap), uGlide = float(sp.glide);
  mat.positionNode = Fn(() => {
    const beat = sin(time.mul(uHz).add(uPhase));
    // flap-and-glide: bursts of beats, then the wings held a little above level
    const burst = sin(time.mul(0.9).add(uPhase)).mul(0.5).add(0.5);
    const env = float(1).sub(uGlide).add(uGlide.mul(burst));
    const theta = beat.mul(env).mul(uAmp).add(float(0.12).mul(float(1).sub(env)));
    const ang = theta.mul(flex.mul(0.35).add(1)).mul(side);
    const px = side.mul(shX), dx = positionLocal.x.sub(px), dy = positionLocal.y.sub(shY);
    const ca = cos(ang), sa = sin(ang);
    return vec3(px.add(dx.mul(ca)).sub(dy.mul(sa)), float(shY).add(dx.mul(sa)).add(dy.mul(ca)), positionLocal.z);
  })();
  return mat;
}
class BirdFlockEngine {
  constructor(scene, count = 12) {
    this.scene = scene;
    this.enabled = true;
    this.group = new Group();
    this.scene.add(this.group);
    this.geos = { tui: createBirdGeometry(BIRD_SPECIES.tui), kereru: createBirdGeometry(BIRD_SPECIES.kereru) };
    this.boids = [];
    for (let i = 0; i < count; i++) {
      const isKereru = i % 4 === 0;
      const sp = BIRD_SPECIES[isKereru ? 'kereru' : 'tui'];
      const geo = this.geos[isKereru ? 'kereru' : 'tui'];
      const mesh = new Mesh(geo, createBirdMaterial(sp, geo, i * 1.37));
      mesh.name = isKereru ? 'bird-kereru' : 'bird-tui';   // built in metres: no scale
      mesh.castShadow = true;
      const angle = i / count * Math.PI * 2;
      const rad = 5.5 + i % 5 * 2.1;
      const pos = new Vector3(Math.cos(angle) * rad, 5.8 + i % 4 * 1.25, Math.sin(angle) * rad - 2);
      const vel = new Vector3(-Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(2.6 + i % 3 * 0.45);
      mesh.position.copy(pos);
      this.group.add(mesh);
      this.boids.push({
        mesh: mesh,
        pos: pos,
        vel: vel,
        acc: new Vector3(),
        maxSpeed: sp.maxSpeed,
        preferredAlt: 5.8 + i % 4 * 1.15
      });
    }
    this._tmpDiff = new Vector3();
    this._tmpTarget = new Vector3(0.8, 6.8, -1.5);
    this._tmpLook = new Vector3();
  }
  setVisible(vis) {
    this.enabled = !!vis;
    this.group.visible = this.enabled;
  }
  update(dt, attractorXZ = null) {
    if (!this.enabled || dt <= 0) {
      return;
    }
    const step2 = Math.min(dt, 0.04);
    if (attractorXZ) {
      this._tmpTarget.set(attractorXZ.x, 6.6, attractorXZ.z);
    } else {
      this._tmpTarget.set(0.5, 6.8, -1.5);
    }
    const n = this.boids.length;
    for (let i = 0; i < n; i++) {
      const b = this.boids[i];
      b.acc.set(0, 0, 0);
      let sepX = 0;
      let sepY = 0;
      let sepZ = 0;
      let sepN = 0;
      let aliX = 0;
      let aliY = 0;
      let aliZ = 0;
      let aliN = 0;
      let cohX = 0;
      let cohY = 0;
      let cohZ = 0;
      let cohN = 0;
      for (let j = 0; j < n; j++) {
        if (i === j) {
          continue;
        }
        const o = this.boids[j];
        const dx = b.pos.x - o.pos.x;
        const dy = b.pos.y - o.pos.y;
        const dz = b.pos.z - o.pos.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq > 0.001 && dSq < 4.840000000000001) {
          const inv = 1 / Math.sqrt(dSq);
          sepX += dx * inv * inv;
          sepY += dy * inv * inv;
          sepZ += dz * inv * inv;
          sepN++;
        }
        if (dSq < 42.25) {
          aliX += o.vel.x;
          aliY += o.vel.y;
          aliZ += o.vel.z;
          aliN++;
          cohX += o.pos.x;
          cohY += o.pos.y;
          cohZ += o.pos.z;
          cohN++;
        }
      }
      if (sepN > 0) {
        b.acc.x += sepX / sepN * 2.4;
        b.acc.y += sepY / sepN * 1.4;
        b.acc.z += sepZ / sepN * 2.4;
      }
      if (aliN > 0) {
        b.acc.x += (aliX / aliN - b.vel.x) * 0.55;
        b.acc.y += (aliY / aliN - b.vel.y) * 0.45;
        b.acc.z += (aliZ / aliN - b.vel.z) * 0.55;
      }
      if (cohN > 0) {
        b.acc.x += (cohX / cohN - b.pos.x) * 0.16;
        b.acc.y += (cohY / cohN - b.pos.y) * 0.12;
        b.acc.z += (cohZ / cohN - b.pos.z) * 0.16;
      }
      const rx = b.pos.x - this._tmpTarget.x;
      const rz = b.pos.z - this._tmpTarget.z;
      const distR = Math.hypot(rx, rz) || 1;
      if (distR > 12.5) {
        b.acc.x -= rx / distR * 1.45;
        b.acc.z -= rz / distR * 1.45;
      } else {
        b.acc.x += -rz / distR * 0.32;
        b.acc.z += rx / distR * 0.32;
      }
      b.acc.y += (b.preferredAlt - b.pos.y) * 0.48;
      b.vel.addScaledVector(b.acc, step2);
      const spd = b.vel.length();
      if (spd > b.maxSpeed) {
        b.vel.multiplyScalar(b.maxSpeed / spd);
      } else if (spd < 1.8) {
        b.vel.multiplyScalar(1.8 / (spd || 1));
      }
      b.pos.addScaledVector(b.vel, step2);
      b.mesh.position.copy(b.pos);
      this._tmpLook.copy(b.pos).add(b.vel);
      b.mesh.lookAt(this._tmpLook);
      const crossY = b.vel.x * b.acc.z - b.vel.z * b.acc.x;
      b.mesh.rotateZ(Math.max(-0.48, Math.min(0.48, crossY * 0.08)));
    }
  }
}

export { BirdFlockEngine };
