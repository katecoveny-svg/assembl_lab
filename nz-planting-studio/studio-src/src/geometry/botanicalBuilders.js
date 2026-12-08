// Regenerated from the live studio-v9.2 bundle (see studio-src/README.md).
import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, a | 1);
    t = t + Math.imul(t ^ t >>> 7, t | 61) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
class BotanicalMeshBuilder {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.colors = [];
    this.tipness = [];
    this.partType = [];
    this.indices = [];
  }
  addVertex(x, y, z, nx, ny, nz, color2, tip, part) {
    const idx = this.positions.length / 3;
    this.positions.push(x, y, z);
    this.normals.push(nx, ny, nz);
    this.colors.push(color2.r, color2.g, color2.b);
    this.tipness.push(tip);
    this.partType.push(part);
    return idx;
  }
  addTri(a, b, c) {
    this.indices.push(a, b, c);
  }
  addBlade({
    origin = new Vector3(0, 0, 0),
    yaw = 0,
    tilt = 0.45,
    arch = 0.65,
    length: length2 = 1,
    baseWidth = 0.08,
    keel = 0.015,
    segments = 4,
    baseColor: baseColor,
    tipColor: tipColor,
    midribColor = null,
    part = 1,
    tipBase = 0,
    tipScale = 1,
    minY = 0.008
  }) {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const rings = [];
    const cEdge = new Color();
    const cMid = new Color();
    const darkBase = baseColor.clone().multiplyScalar(0.78);
    for (let s = 0; s <= segments; s++) {
      const t = s / segments;
      const pitch = tilt + arch * Math.pow(t, 1.35);
      const rDist = Math.sin(pitch) * length2 * t;
      const yDist = Math.cos(pitch * 0.85) * length2 * t - arch * 0.16 * length2 * t * t;
      const cx = origin.x + cosY * rDist;
      const cy = Math.max(minY, origin.y + yDist);
      const cz = origin.z + sinY * rDist;
      const wFactor = s === segments ? 0 : Math.sin(Math.pow(t, 0.65) * Math.PI * 0.92 + 0.25);
      const hw = baseWidth * 0.5 * wFactor;
      const kv = keel * wFactor;
      const rx = -sinY;
      const rz = cosY;
      cEdge.copy(darkBase).lerp(baseColor, Math.min(1, t * 2.1)).lerp(tipColor, Math.pow(t, 0.92));
      if (midribColor) {
        cMid.copy(midribColor).lerp(cEdge, Math.pow(t, 1.25) * 0.65);
      } else {
        cMid.copy(cEdge).multiplyScalar(0.92);
      }
      const tipVal = tipBase + t * tipScale;
      if (s === segments) {
        const idx = this.addVertex(cx, cy, cz, cosY * 0.4, 0.85, sinY * 0.4, cEdge, tipVal, part);
        rings.push([idx]);
      } else if (keel > 0.001) {
        const iL = this.addVertex(cx - rx * hw, cy + kv, cz - rz * hw, -rx * 0.4 + cosY * 0.2, 0.85, -rz * 0.4 + sinY * 0.2, cEdge, tipVal, part);
        const iM = this.addVertex(cx, cy, cz, cosY * 0.3, 0.92, sinY * 0.3, cMid, tipVal, part);
        const iR = this.addVertex(cx + rx * hw, cy + kv, cz + rz * hw, rx * 0.4 + cosY * 0.2, 0.85, rz * 0.4 + sinY * 0.2, cEdge, tipVal, part);
        rings.push([iL, iM, iR]);
      } else {
        const iL = this.addVertex(cx - rx * hw, cy, cz - rz * hw, cosY * 0.3, 0.9, sinY * 0.3, cEdge, tipVal, part);
        const iR = this.addVertex(cx + rx * hw, cy, cz + rz * hw, cosY * 0.3, 0.9, sinY * 0.3, cEdge, tipVal, part);
        rings.push([iL, iR]);
      }
    }
    for (let s = 0; s < segments; s++) {
      const r0 = rings[s];
      const r1 = rings[s + 1];
      if (r1.length === 1) {
        if (r0.length === 3) {
          this.addTri(r0[0], r0[1], r1[0]);
          this.addTri(r0[1], r0[2], r1[0]);
        } else {
          this.addTri(r0[0], r0[1], r1[0]);
        }
      } else if (r0.length === 3) {
        this.addTri(r0[0], r0[1], r1[0]);
        this.addTri(r0[1], r1[1], r1[0]);
        this.addTri(r0[1], r0[2], r1[1]);
        this.addTri(r0[2], r1[2], r1[1]);
      } else {
        this.addTri(r0[0], r0[1], r1[0]);
        this.addTri(r0[1], r1[1], r1[0]);
      }
    }
  }
  addBranch({
    points: points,
    rStart: rStart,
    rEnd: rEnd,
    radialSegs = 5,
    color: color2,
    part = 0,
    tipStart = 0,
    tipEnd = 0.35
  }) {
    const rings = [];
    const c = new Color();
    for (let i = 0; i < points.length; i++) {
      const t = i / (points.length - 1);
      const p = points[i];
      const rad = rStart * (1 - t) + rEnd * t;
      const tip = tipStart + (tipEnd - tipStart) * t;
      const tangent = new Vector3();
      if (i < points.length - 1) {
        tangent.subVectors(points[i + 1], p).normalize();
      } else {
        tangent.subVectors(p, points[i - 1]).normalize();
      }
      const up = Math.abs(tangent.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
      const side = new Vector3().crossVectors(tangent, up).normalize();
      const binorm = new Vector3().crossVectors(tangent, side).normalize();
      c.copy(color2).multiplyScalar(0.84 + t * 0.2);
      const ring = [];
      for (let j = 0; j < radialSegs; j++) {
        const ang = j / radialSegs * Math.PI * 2;
        const nx = side.x * Math.cos(ang) + binorm.x * Math.sin(ang);
        const ny = side.y * Math.cos(ang) + binorm.y * Math.sin(ang);
        const nz = side.z * Math.cos(ang) + binorm.z * Math.sin(ang);
        ring.push(this.addVertex(p.x + nx * rad, p.y + ny * rad, p.z + nz * rad, nx, ny, nz, c, tip, part));
      }
      rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const jn = (j + 1) % radialSegs;
        this.addTri(rings[i][j], rings[i][jn], rings[i + 1][j]);
        this.addTri(rings[i][jn], rings[i + 1][jn], rings[i + 1][j]);
      }
    }
  }
  addProfileTube({
    points: points,
    radii: radii,
    colors: colors,
    radialSegs = 8,
    part = 0,
    tipStart = 0.12,
    tipEnd = 0.55,
    barkDisplacement = null,
    capEnd = false
  }) {
    const rings = [];
    const c = new Color();
    for (let i = 0; i < points.length; i++) {
      const t = i / (points.length - 1);
      const p = points[i];
      const baseRad = radii[i];
      const baseCol = colors[i];
      const tip = tipStart + (tipEnd - tipStart) * t;
      const tangent = new Vector3();
      if (i < points.length - 1) {
        tangent.subVectors(points[i + 1], p).normalize();
      } else {
        tangent.subVectors(p, points[i - 1]).normalize();
      }
      const up = Math.abs(tangent.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
      const side = new Vector3().crossVectors(tangent, up).normalize();
      const binorm = new Vector3().crossVectors(tangent, side).normalize();
      const ring = [];
      for (let j = 0; j < radialSegs; j++) {
        const ang = j / radialSegs * Math.PI * 2;
        const nx = side.x * Math.cos(ang) + binorm.x * Math.sin(ang);
        const ny = side.y * Math.cos(ang) + binorm.y * Math.sin(ang);
        const nz = side.z * Math.cos(ang) + binorm.z * Math.sin(ang);
        let rad = baseRad;
        let shade = 1;
        if (barkDisplacement) {
          const disp = barkDisplacement(i, ang, t);
          rad = Math.max(0.001, baseRad + disp.dr);
          shade = disp.shade;
        }
        c.copy(baseCol).multiplyScalar(shade);
        ring.push(this.addVertex(p.x + nx * rad, p.y + ny * rad, p.z + nz * rad, nx, ny, nz, c, tip, part));
      }
      rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const jn = (j + 1) % radialSegs;
        this.addTri(rings[i][j], rings[i][jn], rings[i + 1][j]);
        this.addTri(rings[i][jn], rings[i + 1][jn], rings[i + 1][j]);
      }
    }
    if (capEnd && rings.length > 0) {
      const lastP = points[points.length - 1];
      const lastRing = rings[rings.length - 1];
      const tipIdx = this.addVertex(lastP.x, lastP.y, lastP.z, 0, 1, 0, colors[colors.length - 1], tipEnd, part);
      for (let j = 0; j < radialSegs; j++) {
        this.addTri(lastRing[j], lastRing[(j + 1) % radialSegs], tipIdx);
      }
    }
  }
  addBead({
    center: center,
    rx = 0.008,
    ry = 0.011,
    rz = 0.008,
    dir = null,
    colorBase: colorBase,
    colorTip = null,
    tipVal = 0.72,
    part = 0
  }) {
    const cTip = colorTip || colorBase;
    const up = dir ? dir.clone().normalize() : new Vector3(0, 1, 0);
    const ref = Math.abs(up.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
    const s1 = new Vector3().crossVectors(up, ref).normalize();
    const s2 = new Vector3().crossVectors(up, s1).normalize();
    const pTop = center.clone().addScaledVector(up, ry);
    const pBot = center.clone().addScaledVector(up, -ry);
    const pA = center.clone().addScaledVector(s1, rx);
    const pB = center.clone().addScaledVector(s2, rz);
    const pC = center.clone().addScaledVector(s1, -rx);
    const pD = center.clone().addScaledVector(s2, -rz);
    const iTop = this.addVertex(pTop.x, pTop.y, pTop.z, up.x, up.y, up.z, cTip, tipVal, part);
    const iBot = this.addVertex(pBot.x, pBot.y, pBot.z, -up.x, -up.y, -up.z, colorBase, tipVal, part);
    const iA = this.addVertex(pA.x, pA.y, pA.z, s1.x, s1.y, s1.z, colorBase, tipVal, part);
    const iB = this.addVertex(pB.x, pB.y, pB.z, s2.x, s2.y, s2.z, colorBase, tipVal, part);
    const iC = this.addVertex(pC.x, pC.y, pC.z, -s1.x, -s1.y, -s1.z, colorBase, tipVal, part);
    const iD = this.addVertex(pD.x, pD.y, pD.z, -s2.x, -s2.y, -s2.z, colorBase, tipVal, part);
    this.addTri(iTop, iA, iB);
    this.addTri(iTop, iB, iC);
    this.addTri(iTop, iC, iD);
    this.addTri(iTop, iD, iA);
    this.addTri(iBot, iB, iA);
    this.addTri(iBot, iC, iB);
    this.addTri(iBot, iD, iC);
    this.addTri(iBot, iA, iD);
  }
  addRengarengaStarFlower({
    center: center,
    faceDir: faceDir,
    radius = 0.028,
    tipVal = 0.9,
    part = 1
  }) {
    const fwd = faceDir.clone().normalize();
    const ref = Math.abs(fwd.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
    const u = new Vector3().crossVectors(fwd, ref).normalize();
    const v = new Vector3().crossVectors(fwd, u).normalize();
    const colWhite = new Color("#ffffff");
    const colBlush = new Color("#f7e6ec");
    const colGold = new Color("#ffd014");
    const colPink = new Color("#f285a8");
    for (let p = 0; p < 6; p++) {
      const a = p / 6 * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const pDir = u.clone().multiplyScalar(ca).addScaledVector(v, sa);
      const pSide = u.clone().multiplyScalar(-sa).addScaledVector(v, ca);
      const pLen = radius * (p % 2 === 0 ? 1.04 : 0.94);
      const pWid = radius * 0.24;
      const base = center.clone().addScaledVector(pDir, radius * 0.08);
      const mid = center.clone().addScaledVector(pDir, pLen * 0.52).addScaledVector(fwd, radius * 0.06);
      const tip = center.clone().addScaledVector(pDir, pLen).addScaledVector(fwd, -radius * 0.14);
      const left = mid.clone().addScaledVector(pSide, -pWid);
      const right = mid.clone().addScaledVector(pSide, pWid);
      const i0 = this.addVertex(base.x, base.y, base.z, fwd.x, fwd.y, fwd.z, colBlush, tipVal, part);
      const iL = this.addVertex(left.x, left.y, left.z, fwd.x, fwd.y, fwd.z, colWhite, tipVal, part);
      const iR = this.addVertex(right.x, right.y, right.z, fwd.x, fwd.y, fwd.z, colWhite, tipVal, part);
      const iT = this.addVertex(tip.x, tip.y, tip.z, fwd.x, fwd.y, fwd.z, colWhite, tipVal, part);
      this.addTri(i0, iL, iT);
      this.addTri(i0, iT, iR);
    }
    const stamCenter = center.clone().addScaledVector(fwd, radius * 0.26);
    this.addBead({
      center: stamCenter,
      rx: radius * 0.22,
      ry: radius * 0.24,
      rz: radius * 0.22,
      dir: fwd,
      colorBase: colPink,
      colorTip: colGold,
      tipVal: tipVal,
      part: part
    });
  }
  addLeafSpray({
    center: center,
    count = 10,
    leafLen = 0.14,
    leafWidth = 0.065,
    baseColor: baseColor,
    tipColor: tipColor,
    part = 1,
    tipVal = 0.7,
    rand: rand2,
    droop = 0.15
  }) {
    const cMid = new Color();
    const cTip = new Color();
    const cBase = baseColor.clone().multiplyScalar(0.78);
    for (let i = 0; i < count; i++) {
      const yaw = i / count * Math.PI * 2 + (rand2() - 0.5) * 0.6;
      const elev = (rand2() - 0.3) * 1.1;
      const len = leafLen * (0.75 + rand2() * 0.5);
      const wid = leafWidth * (0.75 + rand2() * 0.4);
      const dir = new Vector3(Math.cos(yaw) * Math.cos(elev), Math.sin(elev), Math.sin(yaw) * Math.cos(elev)).normalize();
      const side = new Vector3(-Math.sin(yaw), 0, Math.cos(yaw)).normalize();
      const up = new Vector3().crossVectors(side, dir).normalize();
      const p0 = center.clone().addScaledVector(dir, len * 0.1);
      const pMid = p0.clone().addScaledVector(dir, len * 0.52).addScaledVector(up, len * 0.12);
      const pTip = p0.clone().addScaledVector(dir, len).addScaledVector(up, -len * droop);
      const pL = pMid.clone().addScaledVector(side, -wid * 0.5);
      const pR = pMid.clone().addScaledVector(side, wid * 0.5);
      const shade = 0.84 + rand2() * 0.3;
      cMid.copy(baseColor).lerp(tipColor, 0.38 + rand2() * 0.35).multiplyScalar(shade);
      cTip.copy(tipColor).multiplyScalar(0.95 + rand2() * 0.15);
      const i0 = this.addVertex(p0.x, p0.y, p0.z, up.x, up.y, up.z, cBase, tipVal * 0.82, part);
      const iL = this.addVertex(pL.x, pL.y, pL.z, up.x, up.y, up.z, cMid, tipVal, part);
      const iR = this.addVertex(pR.x, pR.y, pR.z, up.x, up.y, up.z, cMid, tipVal, part);
      const iT = this.addVertex(pTip.x, pTip.y, pTip.z, dir.x, dir.y, dir.z, cTip, Math.min(1, tipVal + 0.14), part);
      this.addTri(i0, iL, iT);
      this.addTri(i0, iT, iR);
    }
  }
  addKoruFiddlehead({
    origin: center,
    yaw: c7621a = 0,
    height: s_ = 0.34,
    curlRadius: rand2 = 0.052,
    colorStem: rand2_2 = new Color("#3b281c"),
    colorHead: coneCol = new Color("#8c7a62"),
    tipVal: radius = 0.65
  }) {
    const Color_i = Math.cos(c7621a);
    const apex = Math.sin(c7621a);
    const center_2 = [];
    const center_3 = [];
    const coneTop = [];
    const ring = 4;
    for (let i = 0; i <= ring; i++) {
      const a = i / ring;
      const radius = a * 0.09;
      center_2.push(new Vector3(center.x + Color_i * radius, center.y + a * s_, center.z + apex * radius));
      center_3.push((1 - a * 0.25) * 0.018);
      coneTop.push(rand2_2.clone().lerp(coneCol, a * 0.55));
    }
    const i = center_2[center_2.length - 1];
    const ring_2 = 10;
    for (let i_i = 1; i_i <= ring_2; i_i++) {
      const layer = i_i / ring_2;
      const a = layer * Math.PI * 2.15;
      const rx = rand2 * (1 - layer * 0.62);
      const cx = Math.sin(a) * rx;
      const cz = (1 - Math.cos(a)) * rx * 0.85 - layer * rand2 * 0.35;
      center_2.push(new Vector3(i.x + Color_i * cx, i.y + cz, i.z + apex * cx));
      center_3.push((1 - layer * 0.58) * 0.0135);
      coneTop.push(coneCol.clone().multiplyScalar(0.88 + layer * 0.24));
    }
    this.addProfileTube({
      points: center_2,
      radii: center_3,
      colors: coneTop,
      radialSegs: 4,
      part: 1,
      tipStart: radius * 0.7,
      tipEnd: radius,
      capEnd: true
    });
  }
  addTubularBloom({
    origin: e_,
    dir: cx,
    length: iL = 0.055,
    radius: center = 0.0085,
    curveY: pl = 0.018,
    colorBase: pw,
    colorTip: droopY,
    calyxColor: l_ = null,
    tipVal: pl_2 = 0.94,
    part: rz = 2
  }) {
    const pw_2 = cx.clone().normalize();
    const cz = [];
    const c = [];
    const tipVal = [];
    const center_2 = 4;
    for (let droopY_i = 0; droopY_i <= center_2; droopY_i++) {
      const cx = droopY_i / center_2;
      const iR = e_.clone().addScaledVector(pw_2, iL * cx);
      iR.y += Math.sin(cx * Math.PI * 0.85) * pl;
      cz.push(iR);
      const pw_i = droopY_i === 0 ? 0.52 : droopY_i === center_2 ? 0.82 : 0.75 + Math.sin(cx * Math.PI) * 0.42;
      c.push(center * pw_i);
      if (droopY_i === 0 && l_) {
        tipVal.push(l_);
      } else {
        tipVal.push(pw.clone().lerp(droopY, Math.pow(cx, 0.85)));
      }
    }
    this.addProfileTube({
      points: cz,
      radii: c,
      colors: tipVal,
      radialSegs: 4,
      part: rz,
      tipStart: pl_2 * 0.92,
      tipEnd: pl_2,
      capEnd: true
    });
  }
  addFivePetalBlossom({
    center: Vector3_i,
    faceDir: t_,
    radius: center = 0.026,
    petalColor: cz = new Color("#ffffff"),
    blushColor: color1 = new Color("#f7dbe4"),
    centerColor: r_ = new Color("#5a1d28"),
    tipVal = 0.92,
    part: tipVal_2 = 2
  }) {
    const cx = t_.clone().normalize();
    const claw = Math.abs(cx.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
    const petals = new Vector3().crossVectors(cx, claw).normalize();
    const count = new Vector3().crossVectors(cx, petals).normalize();
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      const cx_i = Math.cos(a);
      const cz_i = Math.sin(a);
      const rx = petals.clone().multiplyScalar(cx_i).addScaledVector(count, cz_i);
      const len = petals.clone().multiplyScalar(-cz_i).addScaledVector(count, cx_i);
      const wid = center;
      const len_2 = center * 0.42;
      const p0 = Vector3_i.clone().addScaledVector(rx, center * 0.22);
      const p0_2 = Vector3_i.clone().addScaledVector(rx, wid * 0.62).addScaledVector(cx, center * 0.14);
      const pTip = Vector3_i.clone().addScaledVector(rx, wid).addScaledVector(cx, center * 0.06);
      const pMid = p0_2.clone().addScaledVector(len, -len_2);
      const pMid_2 = p0_2.clone().addScaledVector(len, len_2);
      const i0 = this.addVertex(p0.x, p0.y, p0.z, cx.x, cx.y, cx.z, color1, tipVal, tipVal_2);
      const iL = this.addVertex(pMid.x, pMid.y, pMid.z, cx.x, cx.y, cx.z, cz, tipVal, tipVal_2);
      const iR = this.addVertex(pMid_2.x, pMid_2.y, pMid_2.z, cx.x, cx.y, cx.z, cz, tipVal, tipVal_2);
      const iT = this.addVertex(pTip.x, pTip.y, pTip.z, cx.x, cx.y, cx.z, cz, tipVal, tipVal_2);
      this.addTri(i0, iL, iT);
      this.addTri(i0, iT, iR);
    }
    this.addBead({
      center: Vector3_i.clone().addScaledVector(cx, center * 0.12),
      rx: center * 0.24,
      ry: center * 0.16,
      rz: center * 0.24,
      dir: cx,
      colorBase: r_,
      colorTip: new Color("#8c3840"),
      tipVal: tipVal,
      part: tipVal_2
    });
  }
  addThreePetalStar({
    center: center,
    faceDir: t_,
    radius: style = 0.032,
    petalColor: color2 = new Color("#ffffff"),
    centerColor: i_ = new Color("#e8b824"),
    tipVal = 0.94,
    part: tipVal_2 = 2
  }) {
    const bz = t_.clone().normalize();
    const c_ = Math.abs(bz.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
    const petals = new Vector3().crossVectors(bz, c_).normalize();
    const a = new Vector3().crossVectors(bz, petals).normalize();
    for (let i = 0; i < 3; i++) {
      const a_i = i / 3 * Math.PI * 2 + 0.35;
      const r = Math.cos(a_i);
      const m_ = Math.sin(a_i);
      const drop = petals.clone().multiplyScalar(r).addScaledVector(a, m_);
      const bx = petals.clone().multiplyScalar(-m_).addScaledVector(a, r);
      const bw = style;
      const x_ = style * 0.46;
      const by = center.clone().addScaledVector(drop, style * 0.12);
      const bz_i = center.clone().addScaledVector(drop, bw * 0.58).addScaledVector(bz, style * 0.1);
      const bl = center.clone().addScaledVector(drop, bw).addScaledVector(bz, -style * 0.06);
      const bx_2 = bz_i.clone().addScaledVector(bx, -x_);
      const bx_3 = bz_i.clone().addScaledVector(bx, x_);
      const iTop = this.addVertex(by.x, by.y, by.z, bz.x, bz.y, bz.z, new Color("#f4f2e8"), tipVal, tipVal_2);
      const iA = this.addVertex(bx_2.x, bx_2.y, bx_2.z, bz.x, bz.y, bz.z, color2, tipVal, tipVal_2);
      const iB = this.addVertex(bx_3.x, bx_3.y, bx_3.z, bz.x, bz.y, bz.z, color2, tipVal, tipVal_2);
      const iB_2 = this.addVertex(bl.x, bl.y, bl.z, bz.x, bz.y, bz.z, color2, tipVal, tipVal_2);
      this.addTri(iTop, iA, iB_2);
      this.addTri(iTop, iB_2, iB);
    }
    this.addBead({
      center: center.clone().addScaledVector(bz, style * 0.14),
      rx: style * 0.16,
      ry: style * 0.16,
      rz: style * 0.16,
      dir: bz,
      colorBase: i_,
      colorTip: new Color("#ffd95c"),
      tipVal: tipVal,
      part: tipVal_2
    });
  }
  addFlowerHead({
    center: center,
    radius = 0.08,
    petals = 14,
    color1: color1,
    color2: color2,
    tipVal = 0.95,
    rand: rand2,
    style = "umbel"
  }) {
    const c = new Color();
    if (style === "daisy") {
      const u_ = new Color("#702c0c");
      const h_ = new Color("#b84f14");
      const d_ = new Color("#e27a1e");
      const f_ = [];
      const p_ = [];
      const m_ = 8;
      for (let y_ = 0; y_ < m_; y_++) {
        const x_ = y_ / m_ * Math.PI * 2;
        const b_ = Math.cos(x_);
        const v_ = Math.sin(x_);
        f_.push(this.addVertex(center.x + b_ * radius * 0.36, center.y - radius * 0.04, center.z + v_ * radius * 0.36, b_, 0.35, v_, u_, tipVal, 2));
        p_.push(this.addVertex(center.x + b_ * radius * 0.28, center.y + radius * 0.3, center.z + v_ * radius * 0.28, b_ * 0.7, 0.72, v_ * 0.7, h_, tipVal, 2));
      }
      const g_ = this.addVertex(center.x, center.y + radius * 0.56, center.z, 0, 1, 0, d_, tipVal, 2);
      for (let y_ = 0; y_ < m_; y_++) {
        const x_ = (y_ + 1) % m_;
        this.addTri(f_[y_], f_[x_], p_[y_]);
        this.addTri(f_[x_], p_[x_], p_[y_]);
        this.addTri(p_[y_], p_[x_], g_);
      }
      const A_ = Math.max(10, Math.min(12, petals));
      for (let y_ = 0; y_ < A_; y_++) {
        const x_ = y_ / A_ * Math.PI * 2 + (rand2() - 0.5) * 0.16;
        const b_ = Math.cos(x_);
        const v_ = Math.sin(x_);
        const T_ = -v_;
        const w_ = b_;
        const S_ = radius * 0.23;
        const M_ = radius * 0.14;
        const C_ = radius * (1.16 + rand2() * 0.2);
        const B_ = -radius * 0.16;
        const R_ = -radius * 0.56 - rand2() * radius * 0.14;
        c.copy(color1).lerp(color2, 0.35 + rand2() * 0.45);
        const I_ = this.addVertex(center.x + b_ * radius * 0.3, center.y + radius * 0.02, center.z + v_ * radius * 0.3, b_ * 0.2, 0.96, v_ * 0.2, color1, tipVal, 2);
        const F_ = this.addVertex(center.x + b_ * C_ * 0.58 - T_ * S_, center.y + B_, center.z + v_ * C_ * 0.58 - w_ * S_, b_ * 0.35, 0.9, v_ * 0.35, c, tipVal, 2);
        const V_ = this.addVertex(center.x + b_ * C_ * 0.58 + T_ * S_, center.y + B_, center.z + v_ * C_ * 0.58 + w_ * S_, b_ * 0.35, 0.9, v_ * 0.35, c, tipVal, 2);
        const O_ = this.addVertex(center.x + b_ * C_ - T_ * M_ * 0.55, center.y + R_, center.z + v_ * C_ - w_ * M_ * 0.55, b_ * 0.55, 0.65, v_ * 0.55, color2, tipVal, 2);
        const L_ = this.addVertex(center.x + b_ * C_ + T_ * M_ * 0.55, center.y + R_, center.z + v_ * C_ + w_ * M_ * 0.55, b_ * 0.55, 0.65, v_ * 0.55, color2, tipVal, 2);
        this.addTri(I_, F_, V_);
        this.addTri(F_, O_, V_);
        this.addTri(V_, O_, L_);
      }
      return;
    }
    if (style === "claw") {
      const u_ = Math.max(8, petals);
      for (let h_ = 0; h_ < u_; h_++) {
        const d_ = h_ / u_ * Math.PI * 2 + (rand2() - 0.5) * 0.35;
        const f_ = Math.cos(d_);
        const p_ = Math.sin(d_);
        const m_ = -p_;
        const g_ = f_;
        const A_ = radius * (1.25 + rand2() * 0.35);
        const y_ = radius * 0.34;
        const x_ = -(h_ / u_) * radius * 0.85;
        c.copy(color1).lerp(color2, rand2() * 0.75);
        const b_ = new Vector3(center.x + f_ * radius * 0.15, center.y + x_, center.z + p_ * radius * 0.15);
        const v_ = new Vector3(center.x + f_ * A_ * 0.6, center.y + x_ - A_ * 0.25, center.z + p_ * A_ * 0.6);
        const T_ = new Vector3(center.x + f_ * A_ * 0.92, center.y + x_ - A_ * 0.78, center.z + p_ * A_ * 0.92);
        const w_ = this.addVertex(b_.x, b_.y, b_.z, f_, 0.4, p_, color1, tipVal, 2);
        const S_ = this.addVertex(v_.x - m_ * y_, v_.y, v_.z - g_ * y_, f_, 0.2, p_, c, tipVal, 2);
        const M_ = this.addVertex(v_.x + m_ * y_, v_.y, v_.z + g_ * y_, f_, 0.2, p_, c, tipVal, 2);
        const C_ = this.addVertex(T_.x, T_.y, T_.z, f_, -0.5, p_, color2, tipVal, 2);
        this.addTri(w_, S_, C_);
        this.addTri(w_, C_, M_);
      }
      return;
    }
    if (style === "bell") {
      const u_ = Math.max(8, Math.min(12, petals));
      const h_ = new Color("#5a6b2e");
      for (let d_ = 0; d_ < u_; d_++) {
        const f_ = d_ * 2.39996;
        const p_ = radius * (0.2 + rand2() * 0.58);
        const m_ = -radius * (0.12 + d_ / u_ * 0.78);
        const g_ = new Vector3(center.x + Math.cos(f_) * p_, center.y + m_, center.z + Math.sin(f_) * p_);
        const A_ = new Vector3(Math.cos(f_) * 0.34, -0.92, Math.sin(f_) * 0.34).normalize();
        this.addTubularBloom({
          origin: g_,
          dir: A_,
          length: radius * (0.62 + rand2() * 0.22),
          radius: radius * 0.14,
          curveY: -radius * 0.04,
          colorBase: color1,
          colorTip: color2,
          calyxColor: h_,
          tipVal: tipVal,
          part: 2
        });
      }
      return;
    }
    if (style === "starburst") {
      const count = Math.max(26, petals);
      const h_ = new Color("#ffcf54");
      for (let i = 0; i < count; i++) {
        const phi = Math.acos(1 - (i + 0.5) / count * 1.38);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const dx = Math.sin(phi) * Math.cos(theta);
        const dy = Math.cos(phi);
        const dz = Math.sin(phi) * Math.sin(theta);
        const r = radius * (0.76 + rand2() * 0.4);
        const pTip = new Vector3(center.x + dx * r, center.y + dy * r, center.z + dz * r);
        const s1 = new Vector3(-dz, 0.2, dx).normalize().multiplyScalar(radius * 0.13);
        c.copy(color1).lerp(color2, 0.35 + rand2() * 0.65);
        const i0 = i % 3 === 0 ? h_ : color2;
        const i0_2 = this.addVertex(center.x + dx * r * 0.14, center.y + dy * r * 0.14, center.z + dz * r * 0.14, dx, dy, dz, color1, tipVal, 2);
        const i1 = this.addVertex(pTip.x + s1.x, pTip.y + s1.y, pTip.z + s1.z, dx, dy, dz, c, tipVal, 2);
        const i2 = this.addVertex(pTip.x - s1.x, pTip.y - s1.y, pTip.z - s1.z, dx, dy, dz, i0, tipVal, 2);
        this.addTri(i0_2, i1, i2);
      }
      return;
    }
    if (style === "spike") {
      const style = radius * 3.8;
      const h_ = 9;
      const d_ = 4;
      for (let f_ = 0; f_ < h_; f_++) {
        const p_ = f_ / (h_ - 1);
        const m_ = (1 - Math.pow(p_, 1.35) * 0.68) * (0.75 + Math.sin(p_ * Math.PI) * 0.35);
        const plume = radius * 0.68 * m_;
        const isPlume = p_ * style;
        for (let plume_i = 0; plume_i < d_; plume_i++) {
          const isPlume_i = plume_i / d_ * Math.PI * 2 + f_ * 0.78;
          const b_ = Math.cos(isPlume_i);
          const radius = Math.sin(isPlume_i);
          const T_ = -radius;
          const w_ = b_;
          c.copy(color1).lerp(color2, p_ * 0.55 + rand2() * 0.4);
          const radius_2 = plume * 1.45;
          const M_ = plume * 0.58;
          const C_ = this.addVertex(center.x, center.y + isPlume, center.z, b_, 0.5, radius, color1, tipVal, 2);
          const B_ = this.addVertex(center.x + b_ * radius_2 * 0.7 - T_ * M_, center.y + isPlume + radius_2 * 0.45, center.z + radius * radius_2 * 0.7 - w_ * M_, b_, 0.7, radius, c, tipVal, 2);
          const count = this.addVertex(center.x + b_ * radius_2 * 0.7 + T_ * M_, center.y + isPlume + radius_2 * 0.45, center.z + radius * radius_2 * 0.7 + w_ * M_, b_, 0.7, radius, c, tipVal, 2);
          const len = this.addVertex(center.x + b_ * radius_2, center.y + isPlume + radius_2 * 0.85, center.z + radius * radius_2, b_, 0.85, radius, color2, tipVal, 2);
          this.addTri(C_, B_, len);
          this.addTri(C_, len, count);
        }
      }
      return;
    }
    if (style === "plume") {
      const len = radius * 5.2;
      const count = 40;
      const archYaw = rand2() * Math.PI * 2;
      const ax = Math.cos(archYaw);
      const az = Math.sin(archYaw);
      for (let i = 0; i < count; i++) {
        const t = i / count;
        const a = i * 2.39996;
        const env = Math.sin(Math.pow(t, 0.68) * Math.PI) * 1.28;
        const r = radius * Math.max(0.16, env);
        const yOff = t * len * 0.95 - t * t * len * 0.36;
        const bend = t * t * len * 0.52;
        const cx = center.x + ax * bend;
        const cz = center.z + az * bend;
        const px2 = cx + Math.cos(a) * r;
        const py2 = center.y + yOff;
        const pz2 = cz + Math.sin(a) * r;
        c.copy(color1).lerp(color2, t * 0.55 + rand2() * 0.45);
        const fl = r * 1.85;
        const i0 = this.addVertex(cx, py2, cz, 0, 1, 0, color1, tipVal, 2);
        const i1 = this.addVertex(px2, py2 + fl * 0.36, pz2, Math.cos(a), 0.7, Math.sin(a), c, tipVal, 2);
        const i2 = this.addVertex(px2 - Math.sin(a) * fl * 0.46, py2 - fl * 0.14, pz2 + Math.cos(a) * fl * 0.46, Math.cos(a), 0.4, Math.sin(a), color2, tipVal, 2);
        this.addTri(i0, i1, i2);
      }
      return;
    }
    for (let i = 0; i < petals; i++) {
      const phi = Math.acos(1 - (i + 0.5) / petals * 2);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const dx = Math.sin(phi) * Math.cos(theta);
      const dy = Math.cos(phi);
      const dz = Math.sin(phi) * Math.sin(theta);
      const r = new Vector3(dx, dy, dz).normalize();
      const pMid = Math.abs(dy) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
      const s1 = new Vector3().crossVectors(r, pMid).normalize();
      const s2 = new Vector3().crossVectors(r, s1).normalize();
      const dy_2 = radius * (0.76 + rand2() * 0.32);
      const center_i = center.clone().addScaledVector(r, dy_2 * 0.42);
      const pMid_2 = center.clone().addScaledVector(r, dy_2);
      const w_ = radius * 0.28;
      c.copy(color1).lerp(color2, 0.35 + rand2() * 0.65);
      const i0 = this.addVertex(center_i.x, center_i.y, center_i.z, dx, dy, dz, color1, tipVal, 2);
      const i1 = this.addVertex(pMid_2.x + s1.x * w_, pMid_2.y + s1.y * w_, pMid_2.z + s1.z * w_, dx, dy, dz, c, tipVal, 2);
      const i3 = this.addVertex(pMid_2.x - s1.x * w_ * 0.5 + s2.x * w_ * 0.86, pMid_2.y - s1.y * w_ * 0.5 + s2.y * w_ * 0.86, pMid_2.z - s1.z * w_ * 0.5 + s2.z * w_ * 0.86, dx, dy, dz, color2, tipVal, 2);
      const i3_2 = this.addVertex(pMid_2.x - s1.x * w_ * 0.5 - s2.x * w_ * 0.86, pMid_2.y - s1.y * w_ * 0.5 - s2.y * w_ * 0.86, pMid_2.z - s1.z * w_ * 0.5 - s2.z * w_ * 0.86, dx, dy, dz, c, tipVal, 2);
      this.addTri(i0, i1, i3);
      this.addTri(i0, i3, i3_2);
      this.addTri(i0, i3_2, i1);
    }
  }
  build(bendStrength = 0.5) {
    const geom = new BufferGeometry();
    geom.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    geom.setAttribute("color", new Float32BufferAttribute(this.colors, 3));
    geom.setAttribute("aTipness", new Float32BufferAttribute(this.tipness, 1));
    geom.setAttribute("aPartType", new Float32BufferAttribute(this.partType, 1));
    geom.setIndex(this.indices);
    geom.computeVertexNormals();
    geom.computeBoundingBox();
    const box = geom.boundingBox;
    const midY = (box.min.y + box.max.y) * 0.38;
    const pos = geom.attributes.position;
    const norm = geom.attributes.normal;
    const part = geom.attributes.aPartType;
    const v = new Vector3();
    const n = new Vector3();
    for (let i = 0; i < pos.count; i++) {
      if (!(part.getX(i) < 0.5)) {
        v.set(pos.getX(i), Math.max(0.05, pos.getY(i) - midY), pos.getZ(i)).normalize();
        n.set(norm.getX(i), norm.getY(i), norm.getZ(i));
        n.lerp(v, bendStrength).normalize();
        norm.setXYZ(i, n.x, n.y, n.z);
      }
    }
    norm.needsUpdate = true;
    geom.computeBoundingSphere();
    return geom;
  }
}
function buildSpeciesGeometry(plant) {
  const b = new BotanicalMeshBuilder();
  const rand2 = mulberry32(plant.id.split("").reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  const H = plant.matureHeight;
  const W = plant.matureSpread;
  const colLeaf = new Color(plant.foliageColor);
  const colTip = new Color(plant.foliageTipColor);
  const colMidrib = plant.midribColor ? new Color(plant.midribColor) : null;
  const colFlw1 = new Color(plant.flowerColor);
  const colFlw2 = new Color(plant.flowerColor2);
  const colTrunk = new Color(plant.trunkColor);
  switch (plant.archetype) {
    case "rengarengaLily":
      {
        const colRosetteBase = new Color("#3b6e24");
        const colRosetteTip = new Color("#6ea342");
        const colRosetteMid = new Color("#80b54c");
        const colOuterOchre = new Color("#9ea33b");
        const leafCount = 22;
        for (let i = 0; i < leafCount; i++) {
          const ring = i / leafCount;
          const yaw = i * 2.39996 + (rand2() - 0.5) * 0.22;
          const tilt = 0.24 + ring * 0.88;
          const arch = 0.72 + ring * 0.62;
          const len = (0.42 + (1 - Math.abs(ring - 0.45)) * 0.2) * (0.9 + rand2() * 0.2);
          const wid = 0.088 + (1 - ring * 0.25) * 0.032;
          const isWarmOuter = ring > 0.82 && i % 3 === 0;
          b.addBlade({
            origin: new Vector3(Math.cos(yaw) * 0.045 * ring, 0, Math.sin(yaw) * 0.045 * ring),
            yaw: yaw,
            tilt: tilt,
            arch: arch,
            length: len,
            baseWidth: wid,
            keel: wid * 0.16,
            segments: 6,
            baseColor: colRosetteBase,
            tipColor: isWarmOuter ? colOuterOchre : colRosetteTip,
            midribColor: colRosetteMid,
            part: 1,
            tipBase: 0.15,
            tipScale: 0.85,
            minY: 0.012
          });
        }
        const colStemBase = new Color("#38522e");
        const colStemPlum = new Color("#5c3847");
        const colBudBase = new Color("#e899b0");
        const colBudTip = new Color("#f7dce5");
        const panicles = 4;
        for (let p = 0; p < panicles; p++) {
          const pYaw = p / panicles * Math.PI * 2 + 0.35 + (rand2() - 0.5) * 0.35;
          const pH = 0.68 + rand2() * 0.17;
          const pReach = 0.22 + rand2() * 0.14;
          const cosY = Math.cos(pYaw);
          const sinY = Math.sin(pYaw);
          const stemPts = [];
          const stemR = [];
          const stemC = [];
          for (let s = 0; s <= 5; s++) {
            const t = s / 5;
            const r = pReach * Math.pow(t, 1.35);
            const y = pH * Math.sin(t * Math.PI * 0.56);
            stemPts.push(new Vector3(cosY * r, y, sinY * r));
            stemR.push((1 - t * 0.58) * 0.0068);
            stemC.push(colStemBase.clone().lerp(colStemPlum, Math.pow(t, 0.85)));
          }
          b.addProfileTube({
            points: stemPts,
            radii: stemR,
            colors: stemC,
            radialSegs: 4,
            part: 0,
            tipStart: 0.25,
            tipEnd: 0.92
          });
          const branchCount = 4;
          for (let br = 0; br < branchCount; br++) {
            const frac = 0.48 + br / (branchCount - 1) * 0.48;
            const idx0 = Math.min(4, Math.floor(frac * 5));
            const bOrigin = stemPts[idx0].clone().lerp(stemPts[idx0 + 1], frac * 5 - idx0);
            const bYaw = pYaw + (br % 2 === 0 ? 1 : -1) * (0.65 + rand2() * 0.55) + (rand2() - 0.5) * 0.25;
            const bLen = (0.16 + rand2() * 0.1) * (1.15 - br * 0.12);
            const bCos = Math.cos(bYaw);
            const bSin = Math.sin(bYaw);
            const brPts = [bOrigin.clone(), bOrigin.clone().add(new Vector3(bCos * bLen * 0.52, 0.045, bSin * bLen * 0.52)), bOrigin.clone().add(new Vector3(bCos * bLen, -0.015, bSin * bLen))];
            b.addProfileTube({
              points: brPts,
              radii: [0.0032, 0.0022, 0.0014],
              colors: [colStemPlum, colStemPlum, colStemPlum],
              radialSegs: 3,
              part: 0,
              tipStart: 0.72,
              tipEnd: 0.96
            });
            b.addBlade({
              origin: bOrigin,
              yaw: bYaw,
              tilt: 0.65,
              arch: 0.35,
              length: 0.075,
              baseWidth: 0.018,
              keel: 0.002,
              segments: 2,
              baseColor: colRosetteBase,
              tipColor: colRosetteTip,
              part: 1,
              tipBase: 0.65,
              tipScale: 0.25
            });
            const nodes = 5;
            for (let n = 1; n <= nodes; n++) {
              const nt = n / nodes;
              const nodePos = nt < 0.5 ? brPts[0].clone().lerp(brPts[1], nt * 2) : brPts[1].clone().lerp(brPts[2], (nt - 0.5) * 2);
              const pedYaw = bYaw + (n % 2 === 0 ? 0.9 : -0.9);
              const dropPos = nodePos.clone().add(new Vector3(Math.cos(pedYaw) * 0.018, -0.024, Math.sin(pedYaw) * 0.018));
              b.addBranch({
                points: [nodePos, dropPos],
                rStart: 0.0012,
                rEnd: 0.001,
                radialSegs: 3,
                color: colStemPlum,
                part: 0,
                tipStart: 0.85,
                tipEnd: 0.95
              });
              if (n === 2 || n === 4) {
                const faceDir = new Vector3(Math.cos(pedYaw) * 0.85, -0.35, Math.sin(pedYaw) * 0.85).normalize();
                b.addRengarengaStarFlower({
                  center: dropPos,
                  faceDir: faceDir,
                  radius: 0.026 + rand2() * 0.006,
                  tipVal: 0.95,
                  part: 1
                });
              } else {
                const budDir = new Vector3(Math.cos(pedYaw) * 0.25, -0.96, Math.sin(pedYaw) * 0.25).normalize();
                b.addBead({
                  center: dropPos.clone().addScaledVector(budDir, 0.012),
                  rx: 0.0068,
                  ry: 0.0145,
                  rz: 0.0068,
                  dir: budDir,
                  colorBase: colBudBase,
                  colorTip: colBudTip,
                  tipVal: 0.94,
                  part: 1
                });
              }
            }
          }
        }
        break;
      }
    case "nikauPalm":
      {
        const trunkH = H * 0.46;
        const trunkRings = 24;
        const trunkPts = [];
        const trunkRadii = [];
        const trunkCols = [];
        const colScar = new Color("#4f4940");
        const colBark = new Color("#7c7669");
        const colLichen = new Color("#8e8f7b");
        for (let i = 0; i <= trunkRings; i++) {
          const t = i / trunkRings;
          const y = t * trunkH;
          const swayX = Math.sin(t * Math.PI) * -0.04;
          const swayZ = Math.sin(t * Math.PI * 0.8) * 0.03;
          trunkPts.push(new Vector3(swayX, y, swayZ));
          const isScar = i % 2 === 1 && i > 0 && i < trunkRings;
          const baseR = (1 - t * 0.14) * 0.102 + (t < 0.08 ? (0.08 - t) * 0.22 : 0);
          trunkRadii.push(baseR + (isScar ? 0.0065 : -0.002));
          trunkCols.push(isScar ? colScar : i % 4 === 0 ? colLichen : colBark);
        }
        b.addProfileTube({
          points: trunkPts,
          radii: trunkRadii,
          colors: trunkCols,
          radialSegs: 10,
          part: 0,
          tipStart: 0.14,
          tipEnd: 0.32
        });
        const collarPos = trunkPts[trunkPts.length - 1].clone();
        const shaftH = 0.64;
        const shaftSegs = 12;
        const shaftPts = [];
        const shaftRadii = [];
        const shaftCols = [];
        const colShaftLime = new Color("#7fa339");
        const colShaftBright = new Color("#98b84d");
        const colShaftSilver = new Color("#a3aa93");
        const colShaftWarm = new Color("#a88c42");
        for (let i = 0; i <= shaftSegs; i++) {
          const t = i / shaftSegs;
          shaftPts.push(new Vector3(collarPos.x, collarPos.y - 0.03 + t * shaftH, collarPos.z));
          const bulge = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.072;
          shaftRadii.push(0.095 + bulge + (t > 0.7 ? (t - 0.7) * 0.04 : 0));
          const c = new Color().copy(colShaftLime);
          if (t < 0.45) {
            c.lerp(colShaftBright, t / 0.45);
          } else {
            c.copy(colShaftBright).lerp(colShaftSilver, (t - 0.45) / 0.55);
          }
          if (t > 0.25 && t < 0.42) {
            c.lerp(colShaftWarm, 0.18);
          }
          shaftCols.push(c);
        }
        b.addProfileTube({
          points: shaftPts,
          radii: shaftRadii,
          colors: shaftCols,
          radialSegs: 12,
          part: 0,
          tipStart: 0.38,
          tipEnd: 0.52
        });
        const colSheathFib = new Color("#8c7558");
        const colSheathDark = new Color("#5e4933");
        const sheathTopY = collarPos.y + shaftH * 0.78;
        for (let sh = 0; sh < 5; sh++) {
          const ang = sh / 5 * Math.PI * 2 + 0.3;
          const cosA = Math.cos(ang);
          const sinA = Math.sin(ang);
          const rx = -sinA;
          const rz = cosA;
          const rBase = 0.132;
          const baseY = sheathTopY - 0.14 + sh % 2 * 0.06;
          const pL = new Vector3(collarPos.x + cosA * rBase - rx * 0.085, baseY, collarPos.z + sinA * rBase - rz * 0.085);
          const pR = new Vector3(collarPos.x + cosA * rBase + rx * 0.085, baseY, collarPos.z + sinA * rBase + rz * 0.085);
          const pT = new Vector3(collarPos.x + cosA * (rBase + 0.025), baseY + 0.22, collarPos.z + sinA * (rBase + 0.025));
          const iL = b.addVertex(pL.x, pL.y, pL.z, cosA, 0.2, sinA, colSheathDark, 0.45, 0);
          const iR = b.addVertex(pR.x, pR.y, pR.z, cosA, 0.2, sinA, colSheathDark, 0.45, 0);
          const iT = b.addVertex(pT.x, pT.y, pT.z, cosA, 0.4, sinA, colSheathFib, 0.48, 0);
          b.addTri(iL, iR, iT);
        }
        const brooms = [{
          yaw: 0.55,
          isPink: true,
          spikes: 22
        }, {
          yaw: 3.45,
          isPink: false,
          spikes: 18
        }];
        const colPedPink = new Color("#e8dcb5");
        const colPedDrupe = new Color("#9e9162");
        const colBlossom1 = new Color("#f0a8bc");
        const colBlossom2 = new Color("#fad6e0");
        const colDrupe1 = new Color("#756638");
        const colDrupe2 = new Color("#a38343");
        for (const broom of brooms) {
          const bCos = Math.cos(broom.yaw);
          const bSin = Math.sin(broom.yaw);
          const pedBase = new Vector3(collarPos.x + bCos * 0.095, collarPos.y - 0.02, collarPos.z + bSin * 0.095);
          const pedTip = new Vector3(collarPos.x + bCos * 0.22, collarPos.y - 0.07, collarPos.z + bSin * 0.22);
          b.addBranch({
            points: [pedBase, pedTip],
            rStart: 0.026,
            rEnd: 0.018,
            radialSegs: 5,
            color: broom.isPink ? colPedPink : colPedDrupe,
            part: 0,
            tipStart: 0.42,
            tipEnd: 0.48
          });
          for (let sp = 0; sp < broom.spikes; sp++) {
            const frac = sp / (broom.spikes - 1);
            const fanYaw = broom.yaw + (frac - 0.5) * 2.15 + (rand2() - 0.5) * 0.14;
            const elev = -0.35 + sp % 3 * 0.28 + (rand2() - 0.5) * 0.12;
            const spLen = 0.4 + rand2() * 0.2;
            const sCos = Math.cos(fanYaw);
            const sSin = Math.sin(fanYaw);
            const spPts = [];
            const spR = [];
            const spC = [];
            const segs = 5;
            for (let k = 0; k <= segs; k++) {
              const kt = k / segs;
              const horiz = spLen * kt * 0.92;
              const yOff = Math.sin(elev) * spLen * kt - kt * kt * spLen * 0.58;
              spPts.push(new Vector3(pedTip.x + sCos * horiz, pedTip.y + yOff, pedTip.z + sSin * horiz));
              spR.push((1 - kt * 0.58) * 0.0065);
              spC.push(broom.isPink ? colPedPink.clone().lerp(colBlossom1, kt * 0.55) : colPedDrupe);
            }
            b.addProfileTube({
              points: spPts,
              radii: spR,
              colors: spC,
              radialSegs: 3,
              part: 0,
              tipStart: 0.48,
              tipEnd: 0.62
            });
            const beadCount = 9;
            for (let bd = 1; bd <= beadCount; bd++) {
              const fIdx = bd / (beadCount + 0.5) * segs;
              const i0 = Math.min(segs - 1, Math.floor(fIdx));
              const bp = spPts[i0].clone().lerp(spPts[i0 + 1], fIdx - i0);
              const sideAng = bd * 2.2 + sp;
              const offR = broom.isPink ? 0.0085 : 0.0095;
              const offset = new Vector3(Math.cos(sideAng) * offR, Math.sin(sideAng) * offR, Math.sin(sideAng + 1.1) * offR);
              b.addBead({
                center: bp.add(offset),
                rx: broom.isPink ? 0.0082 : 0.0092,
                ry: broom.isPink ? 0.0115 : 0.0098,
                rz: broom.isPink ? 0.0082 : 0.0092,
                colorBase: broom.isPink ? colBlossom1 : colDrupe1,
                colorTip: broom.isPink ? colBlossom2 : colDrupe2,
                tipVal: 0.72,
                part: 0
              });
            }
          }
        }
        const crown = shaftPts[shaftPts.length - 1].clone();
        const frondCount = 12;
        const colRachisBase = new Color("#9ea887");
        const colRachisTip = new Color("#687d48");
        const colLeafletBase = new Color("#1c4a1d");
        const colLeafletTip = new Color("#3f7832");
        for (let f = 0; f < frondCount; f++) {
          const tier = f % 3;
          const yaw = f / frondCount * Math.PI * 2 + (rand2() - 0.5) * 0.16;
          const cosY = Math.cos(yaw);
          const sinY = Math.sin(yaw);
          const rx = -sinY;
          const rz = cosY;
          const frondLen = H * 0.48 * (tier === 0 ? 0.92 : tier === 1 ? 1.04 : 0.98) * (0.94 + rand2() * 0.12);
          const launchTilt = tier === 0 ? 0.2 : tier === 1 ? 0.38 : 0.56;
          const gentleArch = tier === 0 ? 0.24 : tier === 1 ? 0.36 : 0.46;
          const rachisSegs = 6;
          const rachisPts = [];
          const rachisR = [];
          const rachisC = [];
          for (let r = 0; r <= rachisSegs; r++) {
            const t = r / rachisSegs;
            const ang = launchTilt + gentleArch * Math.pow(t, 1.65);
            const distR = Math.sin(ang) * frondLen * t;
            const distY = Math.cos(ang * 0.92) * frondLen * t;
            rachisPts.push(new Vector3(crown.x + cosY * (0.04 + distR), crown.y - 0.06 + distY, crown.z + sinY * (0.04 + distR)));
            rachisR.push((1 - t * 0.8) * 0.025);
            rachisC.push(colRachisBase.clone().lerp(colRachisTip, t));
          }
          b.addProfileTube({
            points: rachisPts,
            radii: rachisR,
            colors: rachisC,
            radialSegs: 4,
            part: 0,
            tipStart: 0.42,
            tipEnd: 0.92
          });
          const pairs = 20;
          for (let k = 2; k <= pairs; k++) {
            const t = k / pairs;
            const fIdx = t * rachisSegs;
            const i0 = Math.min(rachisSegs - 1, Math.floor(fIdx));
            const pBase = rachisPts[i0].clone().lerp(rachisPts[i0 + 1], fIdx - i0);
            const tang = rachisPts[Math.min(rachisSegs, i0 + 1)].clone().sub(rachisPts[Math.max(0, i0)]).normalize();
            const leafEnv = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.94 + 0.12);
            const pinnaLen = frondLen * 0.27 * leafEnv;
            const pinnaWid = (0.7 + leafEnv * 0.4) * 0.032;
            const tipVal = 0.48 + t * 0.52;
            const cTip = colLeafletBase.clone().lerp(colLeafletTip, 0.35 + t * 0.65);
            for (const side of [-1, 1]) {
              const outDir = new Vector3(rx * side * 0.74 + tang.x * 0.56 + cosY * 0.18, 0.48 + tang.y * 0.35, rz * side * 0.74 + tang.z * 0.56 + sinY * 0.18).normalize();
              const pMid = pBase.clone().addScaledVector(outDir, pinnaLen * 0.52).add(new Vector3(0, pinnaLen * 0.08, 0));
              const pTip = pBase.clone().addScaledVector(outDir, pinnaLen).add(new Vector3(0, -pinnaLen * 0.04, 0));
              const wVec = tang.clone().multiplyScalar(pinnaWid * 0.5);
              const iBase = b.addVertex(pBase.x, pBase.y, pBase.z, 0, 1, 0, colLeafletBase, tipVal * 0.9, 1);
              const iW1 = b.addVertex(pMid.x + wVec.x, pMid.y + wVec.y, pMid.z + wVec.z, rx * side * 0.3, 0.9, rz * side * 0.3, cTip, tipVal, 1);
              const iW2 = b.addVertex(pMid.x - wVec.x, pMid.y - wVec.y, pMid.z - wVec.z, rx * side * 0.3, 0.9, rz * side * 0.3, colLeafletBase, tipVal, 1);
              const iEnd = b.addVertex(pTip.x, pTip.y, pTip.z, outDir.x, 0.85, outDir.z, colLeafletTip, Math.min(1, tipVal + 0.08), 1);
              b.addTri(iBase, iW1, iEnd);
              b.addTri(iBase, iEnd, iW2);
            }
          }
        }
        break;
      }
    case "oioiRush":
      {
        const colSilverGreen = new Color("#52704b");
        const colMidOlive = new Color("#6b8552");
        const colCopperTip = new Color("#d4752c");
        const colBurntOchre = new Color("#b85620");
        const colNodeDark = new Color("#301e14");
        const colPanicle = new Color("#964f26");
        const colPanicleTip = new Color("#c77b42");
        for (let i = 0; i < 108; i++) {
          const ring = Math.sqrt(i / 108);
          const yaw = i * 2.39996 + (rand2() - 0.5) * 0.32;
          const cosY = Math.cos(yaw);
          const sinY = Math.sin(yaw);
          const startR = ring * W * 0.18;
          const culmH = (0.62 + (1 - ring * 0.32) * 0.42) * (0.86 + rand2() * 0.28) * (H / 0.95);
          const splay = 0.05 + ring * 0.38 + rand2() * 0.08;
          const segs = 8;
          const pts = [];
          const radii = [];
          const cols = [];
          const baseRad = 0.0046 + rand2() * 0.0014;
          for (let s = 0; s <= segs; s++) {
            const t = s / segs;
            const rOut = startR + Math.sin(splay) * culmH * Math.pow(t, 1.15);
            const y = Math.cos(splay * 0.85) * culmH * t;
            pts.push(new Vector3(cosY * rOut, y, sinY * rOut));
            const isNode = s === 2 || s === 4 || s === 6;
            const rad = baseRad * (1 - t * 0.48) + (isNode ? 0.0019 : 0);
            radii.push(rad);
            if (isNode) {
              cols.push(colNodeDark);
            } else if (t < 0.55) {
              cols.push(colSilverGreen.clone().lerp(colMidOlive, t / 0.55));
            } else {
              const ut = (t - 0.55) / 0.45;
              cols.push(colMidOlive.clone().lerp(i % 3 === 0 ? colBurntOchre : colCopperTip, Math.pow(ut, 0.8)));
            }
          }
          b.addProfileTube({
            points: pts,
            radii: radii,
            colors: cols,
            radialSegs: 4,
            part: 1,
            tipStart: 0.12,
            tipEnd: 0.98,
            capEnd: true
          });
          if (i % 3 === 0 && culmH > 0.72) {
            const topP = pts[segs - 1].clone().lerp(pts[segs], 0.45);
            for (let f = 0; f < 5; f++) {
              const fy = yaw + (f - 2) * 0.65 + rand2() * 0.3;
              const fyOff = f / 5 * 0.085;
              const p0 = topP.clone().add(new Vector3(0, fyOff, 0));
              const pT = p0.clone().add(new Vector3(Math.cos(fy) * 0.026, 0.042, Math.sin(fy) * 0.026));
              const side = new Vector3(-Math.sin(fy) * 0.009, 0.015, Math.cos(fy) * 0.009);
              const i0 = b.addVertex(p0.x, p0.y, p0.z, 0, 1, 0, colPanicle, 0.94, 1);
              const i1 = b.addVertex(pT.x + side.x, pT.y, pT.z + side.z, Math.cos(fy), 0.7, Math.sin(fy), colPanicleTip, 0.98, 1);
              const i2 = b.addVertex(pT.x - side.x, pT.y, pT.z - side.z, Math.cos(fy), 0.7, Math.sin(fy), colPanicle, 0.98, 1);
              b.addTri(i0, i1, i2);
            }
          }
        }
        break;
      }
    case "cabbageTree":
      {
        const forkH = H * 0.52;
        const trunkSegs = 20;
        const trunkPts = [];
        const trunkR = [];
        const trunkC = [];
        const colCorky = new Color("#7a6e60");
        const colCorkyWarm = new Color("#8f7d66");
        for (let i = 0; i <= trunkSegs; i++) {
          const t = i / trunkSegs;
          trunkPts.push(new Vector3(Math.sin(t * Math.PI) * 0.045, t * forkH, Math.sin(t * Math.PI * 0.7) * -0.03));
          const flare = t < 0.12 ? (0.12 - t) * 0.35 : 0;
          trunkR.push((1 - t * 0.3) * 0.165 + flare);
          trunkC.push(i % 3 === 0 ? colCorkyWarm : colCorky);
        }
        const barkFissure = (ringIdx, ang, t) => {
          const furrow = Math.sin(ang * 7 + ringIdx * 0.35) * 0.55 + Math.cos(ang * 13 - ringIdx * 1.15) * 0.45;
          const horizCrack = Math.sin(ringIdx * 2.1 + Math.cos(ang * 3)) * 0.35;
          const val = furrow + horizCrack;
          return {
            dr: val * 0.014,
            shade: val < -0.25 ? 0.58 : val > 0.35 ? 1.14 : 0.92
          };
        };
        b.addProfileTube({
          points: trunkPts,
          radii: trunkR,
          colors: trunkC,
          radialSegs: 12,
          part: 0,
          tipStart: 0.14,
          tipEnd: 0.35,
          barkDisplacement: barkFissure
        });
        const basalOrigin = new Vector3(0.13, 0.38, 0.1);
        const colBasalBase = new Color("#a3b820");
        const colBasalTip = new Color("#dfe83a");
        const colBasalDry = new Color("#967c4a");
        const basalCount = 30;
        for (let bl = 0; bl < basalCount; bl++) {
          const ring = bl / basalCount;
          const ly = bl * 2.39996 + (rand2() - 0.5) * 0.25;
          const isDry = ring > 0.85;
          b.addBlade({
            origin: basalOrigin,
            yaw: ly,
            tilt: 0.22 + ring * 1.32,
            arch: 0.52 + ring * 0.38,
            length: 0.46 + rand2() * 0.24,
            baseWidth: 0.036,
            keel: 0.006,
            segments: 4,
            baseColor: isDry ? colBasalDry : colBasalBase,
            tipColor: isDry ? colBasalDry : colBasalTip,
            part: 1,
            tipBase: 0.38,
            tipScale: 0.62,
            minY: 0.03
          });
        }
        const colCrownBase = new Color("#547824");
        const colCrownTip = new Color("#b6cc3d");
        const forkPos = trunkPts[trunkPts.length - 1];
        const heads = 3;
        for (let h = 0; h < heads; h++) {
          const a = h / heads * Math.PI * 2 + 0.42;
          const limbTop = new Vector3(forkPos.x + Math.cos(a) * W * 0.25, H * (0.78 + h % 2 * 0.11), forkPos.z + Math.sin(a) * W * 0.25);
          const limbPts = [];
          const limbR = [];
          const limbC = [];
          for (let k = 0; k <= 7; k++) {
            const kt = k / 7;
            const p = forkPos.clone().lerp(limbTop, kt);
            p.y += Math.sin(kt * Math.PI) * 0.06;
            limbPts.push(p);
            limbR.push((1 - kt * 0.36) * 0.095);
            limbC.push(colCorky);
          }
          b.addProfileTube({
            points: limbPts,
            radii: limbR,
            colors: limbC,
            radialSegs: 9,
            part: 0,
            tipStart: 0.35,
            tipEnd: 0.52,
            barkDisplacement: (ri, ang, t) => {
              const v = Math.sin(ang * 6 + ri * 0.8);
              return {
                dr: v * 0.008,
                shade: v < -0.2 ? 0.68 : 1.06
              };
            }
          });
          for (let l = 0; l < 44; l++) {
            const ly = l * 2.39996 + (rand2() - 0.5) * 0.18;
            const ring = l / 44;
            b.addBlade({
              origin: limbTop,
              yaw: ly,
              tilt: 0.16 + ring * 1.48,
              arch: 0.65,
              length: 0.62 + rand2() * 0.2,
              baseWidth: 0.042,
              keel: 0.007,
              segments: 4,
              baseColor: colCrownBase,
              tipColor: colCrownTip,
              part: 1,
              tipBase: 0.48,
              tipScale: 0.52
            });
          }
          b.addFlowerHead({
            center: limbTop.clone().add(new Vector3(Math.cos(a) * 0.16, 0.3, Math.sin(a) * 0.16)),
            radius: 0.14,
            petals: 16,
            color1: colFlw1,
            color2: colFlw2,
            tipVal: 0.95,
            rand: rand2,
            style: "plume"
          });
        }
        break;
      }
    case "flaxTall":
      {
        const colFlaxBase = new Color("#385c22");
        const colFlaxTip = new Color("#6c913a");
        const colFlaxGold = new Color("#b5a333");
        const colMid = colMidrib || new Color("#6b3322");
        const fanCount = 6;
        for (let f = 0; f < fanCount; f++) {
          const fanYaw = f / fanCount * Math.PI * 2 + (rand2() - 0.5) * 0.25;
          const fanOrigin = new Vector3(Math.cos(fanYaw) * 0.08, 0, Math.sin(fanYaw) * 0.08);
          const bladesInFan = 6;
          for (let k = 0; k < bladesInFan; k++) {
            const side = k % 2 === 0 ? 1 : -1;
            const depth2 = Math.floor(k / 2) / 3;
            const bladeYaw = fanYaw + side * (0.14 + depth2 * 0.22) + (rand2() - 0.5) * 0.08;
            const tilt = 0.2 + depth2 * 0.65 + k % 2 * 0.08;
            const arch = 0.72 + depth2 * 0.45;
            const len = (0.92 + (1 - depth2 * 0.25) * 0.36) * (0.9 + rand2() * 0.18);
            const wid = 0.085 + (1 - depth2 * 0.2) * 0.025;
            const isOldGold = f % 3 === 0 && k === bladesInFan - 1;
            b.addBlade({
              origin: fanOrigin,
              yaw: bladeYaw,
              tilt: tilt,
              arch: arch,
              length: len,
              baseWidth: wid,
              keel: wid * 0.26,
              segments: 5,
              baseColor: colFlaxBase,
              tipColor: isOldGold ? colFlaxGold : colFlaxTip,
              midribColor: colMid,
              part: 1,
              tipBase: 0.1,
              tipScale: 0.9
            });
          }
        }
        const colStalkDark = new Color("#2b1c18");
        const colStalkMahog = new Color("#422720");
        const colBract = new Color("#965230");
        const colPodCap = new Color("#261d18");
        new Color("#7ca824");
        new Color("#a8cf3a");
        const stalks = 2;
        for (let s = 0; s < stalks; s++) {
          const sYaw = s * 2.75 + 0.55;
          const sH = s === 0 ? 2.04 : 1.72;
          const lean = 0.28 + s * 0.08;
          const cosY = Math.cos(sYaw);
          const sinY = Math.sin(sYaw);
          const stalkSegs = 8;
          const sPts = [];
          const sR = [];
          const sC = [];
          for (let k = 0; k <= stalkSegs; k++) {
            const t = k / stalkSegs;
            const rOut = lean * Math.pow(t, 1.45);
            const y = sH * t;
            sPts.push(new Vector3(cosY * rOut, y, sinY * rOut));
            sR.push((1 - t * 0.62) * 0.019);
            sC.push(colStalkDark.clone().lerp(colStalkMahog, t));
          }
          b.addProfileTube({
            points: sPts,
            radii: sR,
            colors: sC,
            radialSegs: 5,
            part: 0,
            tipStart: 0.22,
            tipEnd: 0.92
          });
          const branches = 8;
          for (let br = 0; br < branches; br++) {
            const bt = 0.44 + br / (branches - 1) * 0.54;
            const fIdx = bt * stalkSegs;
            const i0 = Math.min(stalkSegs - 1, Math.floor(fIdx));
            const bOrigin = sPts[i0].clone().lerp(sPts[i0 + 1], fIdx - i0);
            const bYaw = sYaw + (br % 2 === 0 ? 1.15 : -1.15) + (rand2() - 0.5) * 0.45;
            const bCos = Math.cos(bYaw);
            const bSin = Math.sin(bYaw);
            const bLen = (0.18 + (1 - (bt - 0.44) * 0.7) * 0.14) * (0.9 + rand2() * 0.2);
            const brPts = [bOrigin.clone(), bOrigin.clone().add(new Vector3(bCos * bLen * 0.55, 0.04, bSin * bLen * 0.55)), bOrigin.clone().add(new Vector3(bCos * bLen, -0.02, bSin * bLen))];
            b.addProfileTube({
              points: brPts,
              radii: [0.007, 0.0048, 0.0032],
              colors: [colStalkDark, colStalkMahog, colStalkDark],
              radialSegs: 4,
              part: 0,
              tipStart: 0.65,
              tipEnd: 0.94
            });
            if (br % 2 === 0) {
              b.addBlade({
                origin: bOrigin,
                yaw: bYaw + 0.3,
                tilt: 1.15,
                arch: 0.55,
                length: 0.095,
                baseWidth: 0.022,
                keel: 0.003,
                segments: 2,
                baseColor: colBract,
                tipColor: colBract,
                part: 0,
                tipBase: 0.68,
                tipScale: 0.2
              });
            }
            const podCount = new Color("#b82c14");
            const de_ = new Color("#ea6a22");
            const podCount_2 = br < 6 ? 4 : 3;
            for (let pd = 0; pd < podCount_2; pd++) {
              const pt = 0.38 + pd / podCount_2 * 0.58;
              const podOrigin = pt < 0.5 ? brPts[0].clone().lerp(brPts[1], pt * 2) : brPts[1].clone().lerp(brPts[2], (pt - 0.5) * 2);
              const podYaw = bYaw + (pd % 2 === 0 ? 0.45 : -0.45) + (rand2() - 0.5) * 0.25;
              const podLen = new Vector3(Math.cos(podYaw) * 0.68, 0.72, Math.sin(podYaw) * 0.68).normalize();
              b.addTubularBloom({
                origin: podOrigin,
                dir: podLen,
                length: 0.072 + rand2() * 0.022,
                radius: 0.011,
                curveY: 0.022,
                colorBase: podCount,
                colorTip: de_,
                calyxColor: colPodCap,
                tipVal: 0.95,
                part: 2
              });
            }
          }
        }
        break;
      }
    case "flaxArching":
    case "flaxBroad":
    case "irisFan":
      {
        const pSin = plant.archetype === "flaxBroad";
        const podPts = plant.archetype === "irisFan";
        const isArching = plant.archetype === "flaxArching";
        if (podPts) {
          for (let ps = 0; ps < 5; ps++) {
            const pst = ps / 5 * Math.PI * 2 + (rand2() - 0.5) * 0.25;
            const swing = new Vector3(Math.cos(pst) * W * 0.06, 0, Math.sin(pst) * W * 0.06);
            for (let dropY = 0; dropY < 6; dropY++) {
              const pst_i = dropY % 2 === 0 ? 1 : -1;
              const podLen = Math.floor(dropY / 2) / 3;
              const Vector3 = pst + pst_i * (0.12 + podLen * 0.2);
              b.addBlade({
                origin: swing,
                yaw: Vector3,
                tilt: 0.1 + podLen * 0.42,
                arch: 0.34 + podLen * 0.26,
                length: H * (0.76 + (1 - podLen * 0.25) * 0.28) * (0.9 + rand2() * 0.18),
                baseWidth: 0.036,
                keel: 0.008,
                segments: 5,
                baseColor: colLeaf,
                tipColor: colTip,
                midribColor: colMidrib,
                part: 1
              });
            }
          }
          const rad = 6;
          for (let ps = 0; ps < rad; ps++) {
            const pst = ps / rad * Math.PI * 2 + rand2() * 0.5;
            const y_ = H * (0.86 + rand2() * 0.2);
            const ps_i = W * 0.18;
            const colPodGreen = [new Vector3(0, 0, 0), new Vector3(Math.cos(pst) * ps_i * 0.45, y_ * 0.52, Math.sin(pst) * ps_i * 0.45), new Vector3(Math.cos(pst) * ps_i, y_, Math.sin(pst) * ps_i)];
            b.addBranch({
              points: colPodGreen,
              rStart: 0.006,
              rEnd: 0.0035,
              radialSegs: 4,
              color: colTrunk,
              part: 2,
              tipStart: 0.2,
              tipEnd: 0.94
            });
            for (let ps = 0; ps < 3; ps++) {
              const colPodTip = pst + (ps - 1) * 1.1;
              const colPodCap = colPodGreen[2].clone().add(new Vector3(Math.cos(colPodTip) * 0.032, -ps * 0.035, Math.sin(colPodTip) * 0.032));
              const podR = new Vector3(Math.cos(colPodTip) * 0.55, 0.82, Math.sin(colPodTip) * 0.55).normalize();
              b.addThreePetalStar({
                center: colPodCap,
                faceDir: podR,
                radius: 0.036 + rand2() * 0.008,
                petalColor: colFlw1,
                centerColor: new Color("#e8b824"),
                tipVal: 0.96,
                part: 2
              });
            }
          }
        } else {
          const flaxBroad = pSin ? 6 : 7;
          const bladeCount = 5;
          for (let irisFan = 0; irisFan < flaxBroad; irisFan++) {
            const isBroad = irisFan / flaxBroad * Math.PI * 2 + (rand2() - 0.5) * 0.24;
            const isIris = new Vector3(Math.cos(isBroad) * W * 0.06, 0, Math.sin(isBroad) * W * 0.06);
            for (let i = 0; i < bladeCount; i++) {
              const ring = i % 2 === 0 ? 1 : -1;
              const ring_2 = Math.floor(i / 2) / 2.6;
              const yaw = isBroad + ring * (0.14 + ring_2 * 0.26) + (rand2() - 0.5) * 0.08;
              const tilt = 0.16 + ring_2 * (isArching ? 0.86 : 0.68);
              const arch = isArching ? 1.06 : 0.82;
              const len = H * (0.74 + (1 - ring_2 * 0.3) * 0.34) * (0.88 + rand2() * 0.2);
              const wid = (pSin ? 0.125 : 0.086) * (H / 1.35);
              b.addBlade({
                origin: isIris,
                yaw: yaw,
                tilt: tilt,
                arch: arch,
                length: len,
                baseWidth: wid,
                keel: wid * 0.28,
                segments: 5,
                baseColor: colLeaf,
                tipColor: colTip,
                midribColor: colMidrib,
                part: 1
              });
            }
          }
          if (pSin || isArching) {
            for (let s = 0; s < 2; s++) {
              const ang = s * 3.1 + 0.7;
              const sH = H * (pSin ? 1.15 : 1.28);
              const lean = W * 0.15;
              const pts = [new Vector3(0, 0, 0), new Vector3(Math.cos(ang) * lean * 0.45, sH * 0.55, Math.sin(ang) * lean * 0.45), new Vector3(Math.cos(ang) * lean, sH, Math.sin(ang) * lean)];
              b.addBranch({
                points: pts,
                rStart: 0.011,
                rEnd: 0.005,
                radialSegs: 4,
                color: colTrunk,
                part: 0,
                tipStart: 0.2,
                tipEnd: 0.9
              });
              for (let radius = 0; radius < 5; radius++) {
                const T_ = 0.55 + radius / 4 * 0.42;
                const b_i = pts[1].clone().lerp(pts[2], (T_ - 0.55) / 0.45);
                const colFlw1_i = ang + (radius % 2 === 0 ? 0.8 : -0.8);
                b.addTubularBloom({
                  origin: b_i,
                  dir: new Vector3(Math.cos(colFlw1_i) * 0.7, 0.65, Math.sin(colFlw1_i) * 0.7).normalize(),
                  length: 0.055,
                  radius: 0.0085,
                  curveY: 0.015,
                  colorBase: colFlw1,
                  colorTip: colFlw2,
                  tipVal: 0.94,
                  part: 2
                });
              }
            }
          }
        }
        break;
      }
    case "tussockPlume":
    case "tussockFine":
    case "sedgeCascading":
      {
        const isCascading = plant.archetype === "sedgeCascading";
        const count = plant.archetype === "tussockPlume";
        const count_2 = isCascading ? 72 : count ? 76 : 80;
        for (let i = 0; i < count_2; i++) {
          const ring = i / count_2;
          const yaw = i * 2.39996 + (rand2() - 0.5) * 0.34;
          const tilt = 0.14 + ring * (isCascading ? 1.18 : 0.96);
          const arch = isCascading ? 1.42 : count ? 1.12 : 1.08;
          const len = H * (0.76 + rand2() * 0.36) * (isCascading ? 1.28 : 1.06);
          const wid = isCascading ? 0.017 : count ? 0.032 : 0.022;
          b.addBlade({
            origin: new Vector3(Math.cos(yaw) * W * 0.075 * ring, 0, Math.sin(yaw) * W * 0.075 * ring),
            yaw: yaw,
            tilt: tilt,
            arch: arch,
            length: len,
            baseWidth: wid,
            keel: count ? 0.005 : 0,
            segments: 5,
            baseColor: colLeaf,
            tipColor: colTip,
            part: 1
          });
        }
        if (count) {
          for (let p = 0; p < 8; p++) {
            const ang = p / 8 * Math.PI * 2 + rand2() * 0.42;
            const pH = H * (1.22 + rand2() * 0.3);
            const pts = [new Vector3(0, 0, 0), new Vector3(Math.cos(ang) * W * 0.12, pH * 0.55, Math.sin(ang) * W * 0.12), new Vector3(Math.cos(ang) * W * 0.28, pH * 0.92, Math.sin(ang) * W * 0.28), new Vector3(Math.cos(ang) * W * 0.42, pH, Math.sin(ang) * W * 0.42)];
            b.addBranch({
              points: pts,
              rStart: 0.009,
              rEnd: 0.004,
              radialSegs: 4,
              color: colTip,
              part: 2,
              tipStart: 0.12,
              tipEnd: 0.92
            });
            b.addFlowerHead({
              center: pts[3],
              radius: 0.115,
              petals: 28,
              color1: colFlw1,
              color2: colFlw2,
              tipVal: 1,
              rand: rand2,
              style: "plume"
            });
          }
        }
        break;
      }
    case "treeFern":
      {
        const trunkH = H * 0.72;
        const trunkPts = 14;
        const trunkPts_2 = [];
        const Vector3_i = [];
        const trunkH_2 = [];
        const g_ = colTrunk.clone().multiplyScalar(0.75);
        for (let b_ = 0; b_ <= trunkPts; b_++) {
          const trunkH_i = b_ / trunkPts;
          trunkPts_2.push(new Vector3(Math.sin(trunkH_i * Math.PI) * 0.065, trunkH_i * trunkH, Math.sin(trunkH_i * Math.PI * 0.8) * -0.045));
          Vector3_i.push((1 - trunkH_i * 0.3) * 0.165 + (trunkH_i < 0.12 ? (0.12 - trunkH_i) * 0.24 : 0));
          trunkH_2.push(b_ % 2 === 0 ? colTrunk : g_);
        }
        b.addProfileTube({
          points: trunkPts_2,
          radii: Vector3_i,
          colors: trunkH_2,
          radialSegs: 9,
          part: 0,
          tipStart: 0,
          tipEnd: 0.26,
          barkDisplacement: (b_, tipStart) => {
            const T_ = Math.sin(tipStart * 6 + b_ * 1.45) * Math.cos(b_ * 2.2 - tipStart * 3);
            return {
              dr: T_ * 0.015,
              shade: T_ < -0.15 ? 0.68 : 1.12
            };
          }
        });
        const crown = trunkPts_2[trunkPts_2.length - 1];
        for (let b_ = 0; b_ < 4; b_++) {
          b.addKoruFiddlehead({
            origin: crown.clone().add(new Vector3(0, -0.04, 0)),
            yaw: b_ / 4 * Math.PI * 2 + 0.45,
            height: 0.28 + b_ % 2 * 0.1,
            curlRadius: 0.048,
            colorStem: colTrunk,
            colorHead: new Color("#9e8e74"),
            tipVal: 0.55
          });
        }
        const silverUnder = new Color(plant.flowerColor || "#e8efe9");
        const frondCount = 15;
        for (let f = 0; f < frondCount; f++) {
          const yaw = f / frondCount * Math.PI * 2 + (rand2() - 0.5) * 0.18;
          const frondLen = W * 0.62 * (0.88 + rand2() * 0.22);
          const lift = 0.26 + f % 2 * 0.24;
          const cosY = Math.cos(yaw);
          const sinY = Math.sin(yaw);
          const rx = -sinY;
          const rz = cosY;
          const rachisPts = [];
          for (let r = 0; r <= 5; r++) {
            const t = r / 5;
            const dist = t * frondLen;
            const yOff = Math.sin(t * Math.PI * 0.78) * frondLen * lift - t * t * frondLen * 0.24;
            rachisPts.push(new Vector3(crown.x + cosY * dist, crown.y + yOff, crown.z + sinY * dist));
          }
          b.addBranch({
            points: rachisPts,
            rStart: 0.019,
            rEnd: 0.004,
            radialSegs: 4,
            color: colTrunk,
            part: 1,
            tipStart: 0.25,
            tipEnd: 0.95
          });
          const pairs = 14;
          for (let k = 1; k <= pairs; k++) {
            const t = k / pairs;
            const dist = t * frondLen;
            const yOff = Math.sin(t * Math.PI * 0.78) * frondLen * lift - t * t * frondLen * 0.24;
            const cx = crown.x + cosY * dist;
            const cy = crown.y + yOff;
            const cz = crown.z + sinY * dist;
            const pinnaLen = frondLen * 0.28 * Math.sin(t * Math.PI * 0.92 + 0.16);
            const colTop = colLeaf.clone().lerp(colTip, t * 0.82);
            const tipVal = 0.35 + t * 0.65;
            for (const side of [-1, 1]) {
              const p0 = new Vector3(cx, cy, cz);
              const pTip = new Vector3(cx + rx * side * pinnaLen + cosY * pinnaLen * 0.26, cy - pinnaLen * 0.12, cz + rz * side * pinnaLen + sinY * pinnaLen * 0.26);
              const pFwd = new Vector3(cx + cosY * (frondLen / pairs) * 0.86, cy + 0.014, cz + sinY * (frondLen / pairs) * 0.86);
              const i0 = b.addVertex(p0.x, p0.y + 0.004, p0.z, 0, 1, 0, colLeaf, tipVal * 0.9, 1);
              const i1 = b.addVertex(pTip.x, pTip.y + 0.004, pTip.z, rx * side * 0.3, 0.92, rz * side * 0.3, colTop, tipVal, 1);
              const i2 = b.addVertex(pFwd.x, pFwd.y + 0.004, pFwd.z, 0, 1, 0, colTip, tipVal, 1);
              b.addTri(i0, i1, i2);
              const u0 = b.addVertex(p0.x, p0.y - 0.004, p0.z, 0, -1, 0, silverUnder, tipVal * 0.9, 1);
              const u1 = b.addVertex(pTip.x, pTip.y - 0.004, pTip.z, rx * side * 0.2, -0.95, rz * side * 0.2, silverUnder, tipVal, 1);
              const u2 = b.addVertex(pFwd.x, pFwd.y - 0.004, pFwd.z, 0, -1, 0, silverUnder, tipVal, 1);
              b.addTri(u0, u2, u1);
            }
          }
        }
        break;
      }
    case "canopyTree":
    case "kowhaiTree":
      {
        const isKowhai = plant.archetype === "kowhaiTree";
        const trunkCount = isKowhai ? 2 : 3;
        const f_ = (p_, m_) => {
          const g_ = Math.sin(m_ * 5 + p_ * 0.9) * 0.6 + Math.cos(m_ * 9 - p_ * 1.3) * 0.4;
          return {
            dr: g_ * 0.011,
            shade: g_ < -0.2 ? 0.72 : 1.08
          };
        };
        for (let t = 0; t < trunkCount; t++) {
          const a = t / trunkCount * Math.PI * 2 + rand2() * 0.48;
          const lean = W * (isKowhai ? 0.17 : 0.25);
          const pMid = new Vector3(Math.cos(a + 0.25) * lean * 0.38, H * 0.24, Math.sin(a + 0.25) * lean * 0.38);
          const pMid_2 = new Vector3(Math.cos(a - 0.15) * lean * 0.72, H * 0.46, Math.sin(a - 0.15) * lean * 0.72);
          const pFork = new Vector3(Math.cos(a) * lean, H * 0.62, Math.sin(a) * lean);
          b.addProfileTube({
            points: [new Vector3(0, 0, 0), pMid, pMid_2, pFork],
            radii: isKowhai ? [0.125, 0.095, 0.072, 0.056] : [0.18, 0.135, 0.105, 0.082],
            colors: [colTrunk.clone().multiplyScalar(0.84), colTrunk, colTrunk, colTrunk.clone().multiplyScalar(1.06)],
            radialSegs: 7,
            part: 0,
            tipStart: 0,
            tipEnd: 0.32,
            barkDisplacement: f_
          });
          const limbs = isKowhai ? 4 : 5;
          for (let l = 0; l < limbs; l++) {
            const la = a + (l / limbs - 0.5) * 2.5 + (rand2() - 0.5) * 0.36;
            const dist = W * (0.28 + rand2() * 0.22);
            const pEnd = new Vector3(pFork.x + Math.cos(la) * dist, H * (0.76 + rand2() * 0.22), pFork.z + Math.sin(la) * dist);
            const b_i = pFork.clone().lerp(pEnd, 0.52).add(new Vector3((rand2() - 0.5) * 0.18, 0.18, (rand2() - 0.5) * 0.18));
            b.addBranch({
              points: [pFork, b_i, pEnd],
              rStart: isKowhai ? 0.042 : 0.056,
              rEnd: 0.016,
              radialSegs: 5,
              color: colTrunk,
              part: 0,
              tipStart: 0.3,
              tipEnd: 0.65
            });
            for (let c = 0; c < 4; c++) {
              const cPos = pEnd.clone().add(new Vector3((rand2() - 0.5) * W * 0.24, (rand2() - 0.35) * H * 0.14, (rand2() - 0.5) * W * 0.24));
              b.addLeafSpray({
                center: cPos,
                count: isKowhai ? 16 : 14,
                leafLen: isKowhai ? 0.34 : 0.42,
                leafWidth: isKowhai ? 0.11 : 0.22,
                baseColor: colLeaf,
                tipColor: colTip,
                part: 1,
                tipVal: 0.78,
                rand: rand2,
                droop: isKowhai ? 0.42 : 0.16
              });
              if (c < 3) {
                b.addFlowerHead({
                  center: cPos.clone().add(new Vector3(0, isKowhai ? -0.1 : 0.17, 0)),
                  radius: isKowhai ? 0.22 : 0.24,
                  petals: isKowhai ? 10 : 28,
                  color1: colFlw1,
                  color2: colFlw2,
                  tipVal: 0.94,
                  rand: rand2,
                  style: isKowhai ? "bell" : "starburst"
                });
              }
            }
          }
        }
        break;
      }
    case "divaricating":
      {
        for (let i = 0; i < 24; i++) {
          const a = i / 24 * Math.PI * 2 + rand2() * 0.3;
          const r = W * (0.25 + rand2() * 0.25);
          const h = H * (0.55 + rand2() * 0.45);
          const pts = [new Vector3(0, 0.02, 0), new Vector3(Math.cos(a + 0.32) * r * 0.45, h * 0.42, Math.sin(a + 0.32) * r * 0.45), new Vector3(Math.cos(a - 0.28) * r * 0.78, h * 0.76, Math.sin(a - 0.28) * r * 0.78), new Vector3(Math.cos(a) * r, h, Math.sin(a) * r)];
          b.addBranch({
            points: pts,
            rStart: 0.014,
            rEnd: 0.0045,
            radialSegs: 4,
            color: colTrunk,
            part: 0,
            tipStart: 0,
            tipEnd: 0.6
          });
          b.addLeafSpray({
            center: pts[3],
            count: 11,
            leafLen: 0.16,
            leafWidth: 0.075,
            baseColor: colLeaf,
            tipColor: colTip,
            part: 1,
            tipVal: 0.75,
            rand: rand2,
            droop: 0.1
          });
        }
        break;
      }
    case "manukaShrub":
      {
        for (let d_ = 0; d_ < 16; d_++) {
          const f_ = d_ / 16 * Math.PI * 2 + (rand2() - 0.5) * 0.32;
          const p_ = 0.32 + d_ % 3 * 0.3;
          const m_ = W * 0.46 * p_;
          const g_ = H * (0.58 + (1 - p_ * 0.32) * 0.42) * (0.88 + rand2() * 0.22);
          const A_ = new Vector3(Math.cos(f_ + 0.12) * m_ * 0.52, g_ * 0.54, Math.sin(f_ + 0.12) * m_ * 0.52);
          const y_ = new Vector3(Math.cos(f_) * m_, g_, Math.sin(f_) * m_);
          b.addBranch({
            points: [new Vector3(0, 0, 0), A_, y_],
            rStart: 0.015,
            rEnd: 0.005,
            radialSegs: 4,
            color: colTrunk,
            part: 0,
            tipStart: 0,
            tipEnd: 0.48
          });
          b.addLeafSpray({
            center: A_.clone().lerp(y_, 0.65),
            count: 14,
            leafLen: 0.13,
            leafWidth: 0.036,
            baseColor: colLeaf,
            tipColor: colTip,
            part: 1,
            tipVal: 0.72,
            rand: rand2,
            droop: 0.14
          });
          for (let x_ = 0; x_ < 3; x_++) {
            const b_ = f_ + (x_ - 1) * 0.9 + rand2() * 0.4;
            const v_ = y_.clone().add(new Vector3(Math.cos(b_) * 0.075, (x_ - 1) * 0.045, Math.sin(b_) * 0.075));
            const T_ = new Vector3(Math.cos(b_) * 0.65, 0.75, Math.sin(b_) * 0.65).normalize();
            b.addFivePetalBlossom({
              center: v_,
              faceDir: T_,
              radius: 0.032 + rand2() * 0.009,
              petalColor: colFlw1,
              blushColor: colFlw2,
              centerColor: new Color("#631d2a"),
              tipVal: 0.94,
              part: 2
            });
          }
        }
        break;
      }
    case "floweringShrub":
    case "kakabeak":
    case "hydrangea":
      {
        const isHydr = plant.archetype === "hydrangea";
        const isKaka = plant.archetype === "kakabeak";
        const isManuka = plant.archetype === "floweringShrub";
        const stems = isHydr ? 14 : 18;
        for (let i = 0; i < stems; i++) {
          const a = i / stems * Math.PI * 2 + (rand2() - 0.5) * 0.35;
          const ring = 0.35 + i % 3 * 0.28;
          const r = W * 0.46 * ring;
          const h = H * (0.62 + (1 - ring * 0.35) * 0.38) * (0.85 + rand2() * 0.25);
          const tip = new Vector3(Math.cos(a) * r, h, Math.sin(a) * r);
          b.addBranch({
            points: [new Vector3(0, 0, 0), tip.clone().multiplyScalar(0.55), tip],
            rStart: 0.017,
            rEnd: 0.0065,
            radialSegs: 4,
            color: colTrunk,
            part: 0,
            tipStart: 0,
            tipEnd: 0.45
          });
          b.addLeafSpray({
            center: tip.clone().multiplyScalar(0.88),
            count: isHydr ? 9 : 13,
            leafLen: isHydr ? 0.26 : isManuka ? 0.17 : 0.22,
            leafWidth: isHydr ? 0.16 : isManuka ? 0.068 : 0.1,
            baseColor: colLeaf,
            tipColor: colTip,
            part: 1,
            tipVal: 0.72,
            rand: rand2,
            droop: isKaka ? 0.35 : 0.14
          });
          b.addFlowerHead({
            center: tip.clone().add(new Vector3(0, isKaka ? -0.04 : 0.05, 0)),
            radius: isHydr ? 0.18 : isKaka ? 0.14 : 0.048,
            petals: isHydr ? 24 : isKaka ? 10 : 18,
            color1: colFlw1,
            color2: colFlw2,
            tipVal: 0.94,
            rand: rand2,
            style: isKaka ? "claw" : isManuka ? "spike" : "umbel"
          });
        }
        break;
      }
    case "lavender":
      {
        const h_ = new Color("#6b6154");
        for (let f_ = 0; f_ < 42; f_++) {
          const p_ = f_ / 42;
          const m_ = f_ * 2.39996 + (rand2() - 0.5) * 0.28;
          b.addBlade({
            origin: new Vector3(Math.cos(m_) * W * 0.11 * p_, 0.02, Math.sin(m_) * W * 0.11 * p_),
            yaw: m_,
            tilt: 0.24 + p_ * 0.88,
            arch: 0.42,
            length: H * 0.48 * (0.82 + rand2() * 0.32),
            baseWidth: 0.024,
            keel: 0.004,
            segments: 4,
            baseColor: colLeaf,
            tipColor: colTip,
            part: 1
          });
        }
        for (let f_ = 0; f_ < 8; f_++) {
          const p_ = f_ / 8 * Math.PI * 2;
          b.addBranch({
            points: [new Vector3(0, 0, 0), new Vector3(Math.cos(p_) * W * 0.16, H * 0.18, Math.sin(p_) * W * 0.16)],
            rStart: 0.012,
            rEnd: 0.006,
            radialSegs: 4,
            color: h_,
            part: 0,
            tipStart: 0,
            tipEnd: 0.25
          });
        }
        const d_ = 20;
        for (let plant = 0; plant < d_; plant++) {
          const isLav = plant / d_ * Math.PI * 2 + rand2() * 0.45;
          const m_ = W * (0.08 + rand2() * 0.32);
          const g_ = H * (0.64 + rand2() * 0.24);
          const A_ = new Vector3(Math.cos(isLav) * m_, g_, Math.sin(isLav) * m_);
          b.addBranch({
            points: [new Vector3(Math.cos(isLav) * m_ * 0.25, H * 0.1, Math.sin(isLav) * m_ * 0.25), new Vector3(Math.cos(isLav) * m_ * 0.62, g_ * 0.56, Math.sin(isLav) * m_ * 0.62), A_],
            rStart: 0.0055,
            rEnd: 0.0035,
            radialSegs: 3,
            color: colLeaf,
            part: 2,
            tipStart: 0.18,
            tipEnd: 0.9
          });
          b.addFlowerHead({
            center: A_,
            radius: 0.036,
            petals: 16,
            color1: colFlw1,
            color2: colFlw2,
            tipVal: 0.98,
            rand: rand2,
            style: "spike"
          });
        }
        break;
      }
    case "lilyClump":
    case "agapanthus":
    case "coneflower":
      {
        const isLav = plant.archetype === "coneflower";
        const isAga = plant.archetype === "agapanthus";
        const leafCount = isLav ? 24 : 30;
        for (let i = 0; i < leafCount; i++) {
          const ring = i / leafCount;
          const yaw = i * 2.39996 + (rand2() - 0.5) * 0.28;
          b.addBlade({
            origin: new Vector3(Math.cos(yaw) * W * 0.08 * ring, 0, Math.sin(yaw) * W * 0.08 * ring),
            yaw: yaw,
            tilt: 0.24 + ring * 0.88,
            arch: isLav ? 0.65 : 1.02,
            length: H * (isLav ? 0.48 : 0.64) * (0.82 + rand2() * 0.32),
            baseWidth: isLav ? 0.068 : 0.082,
            keel: 0.015,
            segments: 5,
            baseColor: colLeaf,
            tipColor: colTip,
            part: 1
          });
        }
        const scapes = isLav ? 10 : 7;
        for (let s = 0; s < scapes; s++) {
          const a = s / scapes * Math.PI * 2 + rand2() * 0.45;
          const r = W * (0.1 + rand2() * 0.28);
          const sh = H * (0.76 + rand2() * 0.26);
          const top = new Vector3(Math.cos(a) * r, sh, Math.sin(a) * r);
          b.addBranch({
            points: [new Vector3(0, 0, 0), new Vector3(Math.cos(a) * r * 0.48, sh * 0.56, Math.sin(a) * r * 0.48), top],
            rStart: isAga ? 0.01 : 0.007,
            rEnd: isAga ? 0.0065 : 0.0045,
            radialSegs: 4,
            color: colLeaf,
            part: 2,
            tipStart: 0.12,
            tipEnd: 0.92
          });
          b.addFlowerHead({
            center: top,
            radius: isAga ? 0.12 : isLav ? 0.088 : 0.08,
            petals: isAga ? 26 : isLav ? 10 : 18,
            color1: colFlw1,
            color2: colFlw2,
            tipVal: 0.98,
            rand: rand2,
            style: isLav ? "daisy" : isAga ? "umbel" : "plume"
          });
        }
        break;
      }
    case "groundcover":
    default:
      {
        for (let i = 0; i < 20; i++) {
          const a = i * 2.39996;
          const r = Math.sqrt(i / 20) * W * 0.48;
          const cPos = new Vector3(Math.cos(a) * r, 0.022 + rand2() * 0.02, Math.sin(a) * r);
          b.addLeafSpray({
            center: cPos,
            count: 7,
            leafLen: 0.11,
            leafWidth: 0.065,
            baseColor: colLeaf,
            tipColor: colTip,
            part: 1,
            tipVal: 0.35,
            rand: rand2,
            droop: 0.05
          });
          if (i % 2 === 0) {
            b.addThreePetalStar({
              center: cPos.clone().add(new Vector3(0, 0.036, 0)),
              faceDir: new Vector3(0, 1, 0),
              radius: 0.022,
              petalColor: colFlw1,
              centerColor: colFlw2,
              tipVal: 0.52,
              part: 2
            });
          }
        }
        break;
      }
  }
  return b.build(0.52);
}

export { buildSpeciesGeometry, BotanicalMeshBuilder, mulberry32 };
