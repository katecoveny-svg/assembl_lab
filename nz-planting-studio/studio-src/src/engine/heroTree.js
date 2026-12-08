// Regenerated from the live studio-v9.2 bundle (see studio-src/README.md).
import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, RingGeometry, SRGBColorSpace, Vector2, Vector3 } from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { Fn, attribute, cameraPosition, clamp, cos, dot, float, mix, normalize, positionLocal, positionWorld, pow, sin, smoothstep as smoothstep$1, texture, time, uv as uv$1, vec3 } from 'three/tsl';
import { coastalSpray } from './coastal-spray.mjs';
import { buildPlant, builtHeight } from '../geometry/nzFlora.js';
import { PLANT_MAP } from '../data/nzPlants.js';
import { FEATURE, paintSpeciesGeometry } from '../geometry/paintSpecies.js';
import { createProceduralBotanicalMaterial } from '../shaders/tslMaterials.js';
import { LodSet } from '../extras/lodInstances.js';

const PAINT = typeof document !== "undefined" && document.documentElement.classList.contains("pui");
const SMALL = PAINT && matchMedia("(pointer: coarse), (max-width: 740px)").matches;

function makeSeededRand(seedInit) {
  let seed = seedInit >>> 0;
  return () => {
    seed = seed * 16807 % 2147483647;
    return (seed - 1) / 2147483646;
  };
}
function createBotanicalSprayTexture(species = "pohutukawa", withFlowers = false) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 512, 512);
  const rand2 = makeSeededRand(species === "pohutukawa" ? withFlowers ? 7711 : 7701 : withFlowers ? 8811 : 8801);
  const drawLeaf = (x, y, len, wid, ang, colDark, colMid, colLight, aoFactor) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = "rgba(8, 16, 8, 0.28)";
    ctx.beginPath();
    ctx.ellipse(len * 0.48 + 3, 4, len * 0.52, wid * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createLinearGradient(0, -wid * 0.5, len, wid * 0.5);
    grad.addColorStop(0, colDark);
    grad.addColorStop(0.55, colMid);
    grad.addColorStop(1, colLight);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.25, -wid * 0.65, len * 0.78, -wid * 0.52, len, 0);
    ctx.bezierCurveTo(len * 0.78, wid * 0.52, len * 0.25, wid * 0.65, 0, 0);
    ctx.closePath();
    ctx.fill();
    if (aoFactor > 0.05) {
      const aoGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, len * 0.65);
      aoGrad.addColorStop(0, `rgba(10, 18, 9, ${aoFactor})`);
      aoGrad.addColorStop(1, "rgba(10, 18, 9, 0)");
      ctx.fillStyle = aoGrad;
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(155, 178, 118, 0.38)";
    ctx.lineWidth = Math.max(1, wid * 0.065);
    ctx.beginPath();
    ctx.moveTo(len * 0.06, 0);
    ctx.lineTo(len * 0.88, 0);
    ctx.stroke();
    ctx.restore();
  };
  const drawPohutukawaBloom = (cx, cy, radius) => {
    ctx.save();
    ctx.translate(cx, cy);
    const core = ctx.createRadialGradient(0, 0, 2, 0, 0, radius * 0.52);
    core.addColorStop(0, "rgba(110, 12, 18, 0.96)");
    core.addColorStop(1, "rgba(175, 22, 30, 0.0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.52, 0, Math.PI * 2);
    ctx.fill();
    const count = 46;
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2 + (rand2() - 0.5) * 0.14;
      const r = radius * (0.58 + rand2() * 0.44);
      const ex = Math.cos(a) * r;
      const ey = Math.sin(a) * r;
      const cr = 175 + Math.floor(rand2() * 52);
      const cg = 18 + Math.floor(rand2() * 24);
      const cb = 24 + Math.floor(rand2() * 22);
      ctx.strokeStyle = `rgba(${cr},${cg},${cb},0.94)`;
      ctx.lineWidth = 1.6 + rand2() * 1.1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
      ctx.quadraticCurveTo(ex * 0.5 + (rand2() - 0.5) * 8, ey * 0.5 + (rand2() - 0.5) * 8, ex, ey);
      ctx.stroke();
      ctx.fillStyle = "rgba(242, 198, 78, 0.92)";
      ctx.beginPath();
      ctx.arc(ex, ey, 1.5 + rand2() * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  const drawKowhaiRaceme = (cx, cy, scale2) => {
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 6; i++) {
      const ox = (rand2() - 0.5) * 28 * scale2;
      const oy = i * 9 * scale2 + rand2() * 6;
      const ang = Math.PI * 0.5 + (rand2() - 0.5) * 0.55;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(ang);
      const grad = ctx.createLinearGradient(0, scale2 * -7, scale2 * 26, scale2 * 7);
      grad.addColorStop(0, "#9a6b08");
      grad.addColorStop(0.35, "#d89f12");
      grad.addColorStop(0.85, "#f2c629");
      grad.addColorStop(1, "#ffe168");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, scale2 * -4);
      ctx.bezierCurveTo(scale2 * 10, scale2 * -8, scale2 * 22, scale2 * -6, scale2 * 28, 0);
      ctx.bezierCurveTo(scale2 * 22, scale2 * 7, scale2 * 10, scale2 * 6, 0, scale2 * 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  };
  const twigs = [{
    x0: 256,
    y0: 472,
    x1: 256,
    y1: 112,
    cx: 244,
    cy: 290
  }, {
    x0: 254,
    y0: 410,
    x1: 108,
    y1: 196,
    cx: 170,
    cy: 315
  }, {
    x0: 258,
    y0: 398,
    x1: 406,
    y1: 186,
    cx: 342,
    cy: 302
  }, {
    x0: 250,
    y0: 305,
    x1: 122,
    y1: 118,
    cx: 180,
    cy: 205
  }, {
    x0: 262,
    y0: 292,
    x1: 392,
    y1: 112,
    cx: 332,
    cy: 196
  }, {
    x0: 256,
    y0: 448,
    x1: 164,
    y1: 326,
    cx: 204,
    cy: 392
  }, {
    x0: 256,
    y0: 444,
    x1: 354,
    y1: 322,
    cx: 312,
    cy: 388
  }];
  ctx.lineCap = "round";
  for (let t = 0; t < twigs.length; t++) {
    const tw = twigs[t];
    ctx.strokeStyle = species === "pohutukawa" ? "#3d3025" : "#4a3d2d";
    ctx.lineWidth = t === 0 ? 7.5 : 4.5;
    ctx.beginPath();
    ctx.moveTo(tw.x0, tw.y0);
    ctx.quadraticCurveTo(tw.cx, tw.cy, tw.x1, tw.y1);
    ctx.stroke();
  }
  if (species === "pohutukawa") {
    for (let layer = 0; layer < 2; layer++) {
      for (const tw of twigs) {
        const pairs = layer === 0 ? 7 : 5;
        for (let i = 1; i <= pairs; i++) {
          const u = i / (pairs + 0.35);
          const inv = 1 - u;
          const px2 = inv * inv * tw.x0 + inv * 2 * u * tw.cx + u * u * tw.x1;
          const py2 = inv * inv * tw.y0 + inv * 2 * u * tw.cy + u * u * tw.y1;
          const tx = inv * 2 * (tw.cx - tw.x0) + u * 2 * (tw.x1 - tw.cx);
          const ty = inv * 2 * (tw.cy - tw.y0) + u * 2 * (tw.y1 - tw.cy);
          const baseAng = Math.atan2(ty, tx);
          for (const side of [-1, 1]) {
            const ang = baseAng + side * (0.62 + rand2() * 0.45) + (rand2() - 0.5) * 0.18;
            const len = (layer === 0 ? 54 : 44) + rand2() * 24;
            const wid = len * (0.42 + rand2() * 0.1);
            const shade = layer === 0 ? 0 : 0.25 + rand2() * 0.25;
            const dCol = layer === 0 ? "#142614" : "#1d341a";
            const mCol = layer === 0 ? "#223b1e" : shade > 0.38 ? "#365429" : "#2a4622";
            drawLeaf(px2, py2, len, wid, ang, dCol, mCol, layer === 0 ? "#314e27" : "#496836", layer === 0 ? 0.45 : 0.22);
          }
        }
        const tipAng = Math.atan2(tw.y1 - tw.cy, tw.x1 - tw.cx);
        drawLeaf(tw.x1, tw.y1, 46 + rand2() * 14, 21, tipAng + (rand2() - 0.5) * 0.35, "#1e361b", "#335228", "#4c6d38", 0.15);
      }
    }
    if (withFlowers) {
      const bloomAnchors = [[256, 128, 52], [134, 178, 46], [380, 172, 48], [182, 126, 42], [336, 124, 44], [256, 224, 40]];
      for (const [bx, by, br] of bloomAnchors) {
        drawPohutukawaBloom(bx + (rand2() - 0.5) * 18, by + (rand2() - 0.5) * 18, br * (0.88 + rand2() * 0.24));
      }
    }
  } else {
    for (let layer = 0; layer < 2; layer++) {
      for (const tw of twigs) {
        const rachisCount = layer === 0 ? 8 : 6;
        for (let i = 1; i <= rachisCount; i++) {
          const u = i / (rachisCount + 0.3);
          const inv = 1 - u;
          const px2 = inv * inv * tw.x0 + inv * 2 * u * tw.cx + u * u * tw.x1;
          const py2 = inv * inv * tw.y0 + inv * 2 * u * tw.cy + u * u * tw.y1;
          const baseAng = Math.atan2(tw.y1 - tw.y0, tw.x1 - tw.x0);
          for (const side of [-1, 1]) {
            const rAng = baseAng + side * (0.75 + rand2() * 0.35);
            const rLen = 46 + rand2() * 24;
            for (let k = 1; k <= 5; k++) {
              const f = k / 5.4;
              const lx = px2 + Math.cos(rAng) * rLen * f;
              const ly = py2 + Math.sin(rAng) * rLen * f;
              for (const ls of [-1, 1]) {
                const lAng = rAng + ls * 1.15;
                drawLeaf(lx, ly, 15 + rand2() * 6, 8.5 + rand2() * 3, lAng, layer === 0 ? "#1b3012" : "#264218", layer === 0 ? "#2b491c" : "#3d6124", layer === 0 ? "#3f6327" : "#567d31", layer === 0 ? 0.36 : 0.16);
              }
            }
          }
        }
      }
    }
    if (withFlowers) {
      const racemeAnchors = [[254, 150, 1.05], [148, 198, 0.95], [362, 192, 0.98], [195, 134, 0.9], [320, 138, 0.92]];
      for (const [bx, by, bs] of racemeAnchors) {
        drawKowhaiRaceme(bx + (rand2() - 0.5) * 16, by + (rand2() - 0.5) * 16, bs);
      }
    }
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}
function createCurvedFoliageCardGeometry(size = 0.86) {
  const geo = new PlaneGeometry(size, size, 3, 3);
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (size * 0.5);
    const ny = y / (size * 0.5);
    const bendZ = -(nx * nx * 0.14 + ny * ny * 0.12) * size;
    pos.setZ(i, bendZ);
    const v = new Vector3(nx * 0.45, ny * 0.35 + 0.45, 0.85).normalize();
    norm.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  norm.needsUpdate = true;
  return geo;
}
function createBranchSegment(p0, p1, r0, r1, radialSegs = 8) {
  const dir = new Vector3().subVectors(p1, p0);
  const len = dir.length();
  const geo = new CylinderGeometry(r1, r0, len, radialSegs, 1, false);
  geo.translate(0, len * 0.5, 0);
  const quat = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.clone().normalize());
  geo.applyQuaternion(quat);
  geo.translate(p0.x, p0.y, p0.z);
  return geo;
}
function mergeSimpleGeos(geos) {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const idx = new Uint32Array(totalIdx);
  let vOff = 0;
  let iOff = 0;
  for (const g of geos) {
    const p = g.attributes.position.array;
    const n = g.attributes.normal.array;
    const vc = g.attributes.position.count;
    pos.set(p, vOff * 3);
    norm.set(n, vOff * 3);
    if (g.index) {
      const ia = g.index.array;
      for (let k = 0; k < ia.length; k++) {
        idx[iOff + k] = ia[k] + vOff;
      }
      iOff += ia.length;
    } else {
      for (let k = 0; k < vc; k++) {
        idx[iOff + k] = vOff + k;
      }
      iOff += vc;
    }
    vOff += vc;
    g.dispose();
  }
  const out = new BufferGeometry();
  out.setAttribute("position", new BufferAttribute(pos, 3));
  out.setAttribute("normal", new BufferAttribute(norm, 3));
  out.setIndex(new BufferAttribute(idx, 1));
  return out;
}
function createCanopyCardMaterial(shared, foliageTex, bloomTex, species = "pohutukawa") {
  const mat = new MeshStandardNodeMaterial({
    roughness: 0.82,
    metalness: 0,
    envMapIntensity: 0.03,
    alphaTest: 0.42,
    transparent: false,
    side: DoubleSide
  });
  const isPohutukawa = species === "pohutukawa";
  const aLeafVar = attribute("aLeafVar", "vec4");
  const st = uv$1();
  const leafSample = texture(foliageTex, st);
  const bloomSample = texture(bloomTex, st);
  const getBloomPeak = Fn(() => {
    const m = shared.uMonth;
    if (isPohutukawa) {
      return clamp(smoothstep$1(float(9.8), float(11.1), m).add(float(1).sub(smoothstep$1(float(0.6), float(1.8), m))), 0, 1);
    } else {
      return smoothstep$1(float(7.2), float(8.4), m).mul(float(1).sub(smoothstep$1(float(9.8), float(10.8), m)));
    }
  });
  mat.positionNode = Fn(() => {
    const phase = aLeafVar.x.mul(6.2831);
    const tipFlex = clamp(st.y, 0, 1).mul(0.75).add(0.25);
    const flex = shared.uWindStrength.mul(0.052).mul(tipFlex);
    const swayX = sin(time.mul(1.85).add(phase).add(positionWorld.x.mul(0.55))).mul(flex);
    const swayZ = cos(time.mul(2.15).add(phase.mul(1.3)).add(positionWorld.z.mul(0.55))).mul(flex);
    return positionLocal.add(vec3(swayX, float(0), swayZ));
  })();
  mat.opacityNode = Fn(() => {
    const showBloom = aLeafVar.y.mul(getBloomPeak());
    return mix(leafSample.a, bloomSample.a, showBloom);
  })();
  mat.colorNode = Fn(() => {
    const showBloom = aLeafVar.y.mul(getBloomPeak());
    const baseRgb = mix(leafSample.rgb, bloomSample.rgb, showBloom);
    const canopyAO = mix(float(0.62), float(1.04), clamp(aLeafVar.z, 0, 1));
    const warmShift = vec3(float(1).add(aLeafVar.w.mul(0.08)), float(1).add(aLeafVar.w.mul(0.05)), float(1).sub(aLeafVar.w.mul(0.06)));
    return baseRgb.mul(canopyAO).mul(warmShift);
  })();
  mat.emissiveNode = Fn(() => {
    const viewDir = normalize(cameraPosition.sub(positionWorld));
    const back = pow(clamp(dot(viewDir, shared.uSunDir.negate()), 0, 1), float(3));
    return leafSample.rgb.mul(vec3(0.85, 0.95, 0.45)).mul(back.mul(0.11));
  })();
  return mat;
}
function buildProceduralNZTree(species, seedInit, scale2, sharedUniforms, barkNormal, foliageTex, bloomTex) {
  const rand2 = makeSeededRand(seedInit);
  const branchGeos = [];
  const leafAnchors = [];
  const growBranch = (origin, dir, len, radius, depth2, maxDepth) => {
    const steps = depth2 === 0 ? 4 : 3;
    let curPos = origin.clone();
    let curDir = dir.clone().normalize();
    let curR = radius;
    for (let s = 0; s < steps; s++) {
      const segLen = len / steps * (0.9 + rand2() * 0.2);
      const nextR = curR * (depth2 === 0 ? 0.84 : 0.78);
      curDir.x += (rand2() - 0.5) * (depth2 === 0 ? 0.22 : 0.28);
      curDir.z += (rand2() - 0.5) * (depth2 === 0 ? 0.22 : 0.28);
      curDir.y = Math.max(depth2 >= 2 ? 0.14 : 0.3, curDir.y + (rand2() - 0.42) * 0.16);
      curDir.normalize();
      const nextPos = curPos.clone().addScaledVector(curDir, segLen);
      branchGeos.push(createBranchSegment(curPos, nextPos, curR, nextR, depth2 === 0 ? 10 : 7));
      curPos = nextPos;
      curR = nextR;
    }
    if (depth2 >= maxDepth) {
      leafAnchors.push({
        pos: curPos.clone(),
        dir: curDir.clone(),
        radius: (0.58 + rand2() * 0.28) * scale2,
        isOuter: true
      });
      return;
    }
    const childCount = depth2 === 0 ? species === "pohutukawa" ? 4 : 3 : depth2 === 1 ? 3 : 2;
    for (let c = 0; c < childCount; c++) {
      const az = c / childCount * Math.PI * 2 + rand2() * 0.85;
      const spread = (depth2 === 0 ? 0.58 : 0.54) + rand2() * 0.22;
      const childDir = new Vector3(curDir.x * 0.45 + Math.cos(az) * spread, Math.max(0.2, curDir.y * 0.72 + (rand2() - 0.25) * 0.26), curDir.z * 0.45 + Math.sin(az) * spread).normalize();
      growBranch(curPos, childDir, len * (0.68 + rand2() * 0.12), curR * 0.82, depth2 + 1, maxDepth);
    }
    if (depth2 >= maxDepth - 1) {
      leafAnchors.push({
        pos: curPos.clone(),
        dir: curDir.clone(),
        radius: (0.48 + rand2() * 0.24) * scale2,
        isOuter: false
      });
    }
  };
  const rootPos = new Vector3(0, -0.08, 0);
  if (species === "pohutukawa") {
    growBranch(rootPos, new Vector3(-0.18, 0.94, 0.12), scale2 * 1.65, scale2 * 0.18, 0, 3);
    growBranch(rootPos, new Vector3(0.22, 0.9, -0.15), scale2 * 1.48, scale2 * 0.14, 0, 3);
  } else {
    growBranch(rootPos, new Vector3(0.06, 0.96, 0.05), scale2 * 1.85, scale2 * 0.13, 0, 3);
  }
  const group = new Group();
  const barkGeo = mergeSimpleGeos(branchGeos);
  const barkMat = new MeshStandardMaterial({
    color: species === "pohutukawa" ? "#463930" : "#524538",
    normalMap: barkNormal || null,
    normalScale: new Vector2(0.85, 0.85),
    roughness: 0.92,
    metalness: 0.02
  });
  const barkMesh = new Mesh(barkGeo, barkMat);
  barkMesh.castShadow = true;
  barkMesh.receiveShadow = true;
  group.add(barkMesh);
  const cardGeo = species === "pohutukawa";
  const cardGeo_2 = cardGeo ? coastalSpray({
    Geometry: BufferGeometry,
    Attribute: Float32BufferAttribute,
    Color: Color
  }, innerWidth < 700) : createCurvedFoliageCardGeometry(scale2 * 0.92);
  const transforms = [];
  const cardVars = [];
  const dummy = new Object3D();
  for (const cl of leafAnchors) {
    const cardsPerCluster = cardGeo ? cl.isOuter ? 11 : 7 : cl.isOuter ? 7 : 5;
    for (let s = 0; s < cardsPerCluster; s++) {
      const a = s / cardsPerCluster * Math.PI * 2 + rand2() * 0.7;
      const r = cl.radius * (0.12 + rand2() * 0.72);
      const dy = (rand2() - 0.38) * cl.radius * 0.58;
      dummy.position.set(cl.pos.x + Math.cos(a) * r, cl.pos.y + dy, cl.pos.z + Math.sin(a) * r);
      dummy.rotation.set(-0.48 + (rand2() - 0.5) * 1.15, a + (rand2() - 0.5) * 0.9, (rand2() - 0.5) * 0.85);
      if (cardGeo) {
        dummy.position.copy(cl.pos);
        dummy.rotation.set(0, -a, (rand2() - 0.39) * 1.08);
      }
      const sc = cardGeo ? (0.86 + rand2() * 0.38) * scale2 : 0.76 + rand2() * 0.56;
      dummy.scale.set(sc, sc * (0.88 + rand2() * 0.24), sc);
      dummy.updateMatrix();
      transforms.push(dummy.matrix.clone());
      const isBloom = cl.isOuter && rand2() < 0.44 ? 1 : 0;
      const outerFactor = cl.isOuter ? 0.68 + rand2() * 0.32 : 0.15 + rand2() * 0.35;
      cardVars.push(rand2(), isBloom, outerFactor, rand2() - 0.5);
    }
  }
  cardGeo_2.setAttribute("aLeafVar", new InstancedBufferAttribute(new Float32Array(cardVars), 4));
  let cardMat;
  if (cardGeo) {
    cardMat = new MeshStandardNodeMaterial({
      roughness: 0.6,
      metalness: 0,
      side: DoubleSide,
      alphaTest: 0.45
    });
    const vary = attribute("aLeafVar", "vec4");
    const bend = attribute("aReach", "float");
    const flower = attribute("aBloom", "float");
    cardMat.colorNode = attribute("color", "vec3").mul(vary.x.mul(0.32).add(0.83));
    cardMat.positionNode = Fn(() => {
      const cardMat = sin(time.mul(1.38).add(positionWorld.x.mul(0.44)).add(vary.x.mul(3.1))).mul(sharedUniforms.uWindStrength).mul(bend);
      return positionLocal.add(vec3(cardMat.mul(0.022), cardMat.mul(0.013), cardMat.mul(0.027)));
    })();
    cardMat.opacityNode = float(1).sub(flower.mul(float(1).sub(vary.y.mul(clamp(smoothstep$1(float(9.8), float(11.1), sharedUniforms.uMonth).add(float(1).sub(smoothstep$1(float(0.6), float(1.8), sharedUniforms.uMonth))), 0, 1)))));
  } else {
    cardMat = createCanopyCardMaterial(sharedUniforms, foliageTex, bloomTex, species);
  }
  const canopyMesh = new InstancedMesh(cardGeo_2, cardMat, transforms.length);
  for (let i = 0; i < transforms.length; i++) {
    canopyMesh.setMatrixAt(i, transforms[i]);
  }
  canopyMesh.instanceMatrix.needsUpdate = true;
  canopyMesh.castShadow = true;
  canopyMesh.receiveShadow = true;
  group.add(canopyMesh);
  return group;
}
function buildBoundaryFenceAndBush(sharedUniforms, normalTextures, foliageTex) {
  const group = new Group();
  const nTex = normalTextures || {};
  const cedarFenceMat = new MeshStandardMaterial({
    color: "#2d2520",
    normalMap: nTex.cedar || null,
    normalScale: new Vector2(0.95, 0.95),
    roughness: 0.78,
    metalness: 0.04
  });
  const concretePlinthMat = new MeshStandardMaterial({
    color: "#76746e",
    normalMap: nTex.concrete || null,
    normalScale: new Vector2(0.75, 0.75),
    roughness: 0.86,
    metalness: 0.02
  });
  const capSteelMat = new MeshStandardMaterial({
    color: "#1b1e22",
    roughness: 0.36,
    metalness: 0.55
  });
  const fenceSegments = [];
  const addFenceRun = (x0, z0, x1, z1) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const totalLen = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const bays = Math.max(1, Math.round(totalLen / 2.4));
    const bayLen = totalLen / bays;
    for (let i = 0; i < bays; i++) {
      const tMid = (i + 0.5) / bays;
      const mx = x0 + dx * tMid;
      const mz = z0 + dz * tMid;
      const bayGroup = new Group();
      const plinth = new Mesh(new BoxGeometry(0.16, 0.36, bayLen), concretePlinthMat);
      plinth.position.y = 0.14;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      bayGroup.add(plinth);
      const panel = new Mesh(new BoxGeometry(0.08, 1.56, bayLen - 0.1), cedarFenceMat);
      panel.position.y = 1.06;
      panel.castShadow = true;
      panel.receiveShadow = true;
      bayGroup.add(panel);
      const cap = new Mesh(new BoxGeometry(0.12, 0.045, bayLen), capSteelMat);
      cap.position.y = 1.86;
      cap.castShadow = true;
      bayGroup.add(cap);
      const post = new Mesh(new BoxGeometry(0.16, 1.94, 0.16), concretePlinthMat);
      post.position.set(0, 0.94, -bayLen * 0.5);
      post.castShadow = true;
      post.receiveShadow = true;
      bayGroup.add(post);
      bayGroup.rotation.y = angle;
      group.add(bayGroup);
      fenceSegments.push({
        mesh: bayGroup,
        x: mx,
        z: mz
      });
    }
  };
  addFenceRun(-15.2, -14.8, 15.2, -14.8);
  addFenceRun(-15.2, -14.8, -15.2, 12.4);
  const rand2 = makeSeededRand(4419);
  const bushCardGeo = createCurvedFoliageCardGeometry(1.45);
  const bushTransforms = [];
  const bushVars = [];
  const dummy = new Object3D();
  const bushAnchors = [];
  for (let x = -16.5; x <= 16.5; x += 1.45) {
    const h = 2 + Math.sin(x * 0.42) * 0.65 + rand2() * 1.45;
    bushAnchors.push({
      x: x + (rand2() - 0.5) * 0.5,
      z: -15.6 - rand2() * 1.8,
      h: h
    });
    if (rand2() > 0.35) {
      bushAnchors.push({
        x: x + (rand2() - 0.5) * 0.8,
        z: -17.4 - rand2() * 2.2,
        h: h + 0.9 + rand2() * 1.1
      });
    }
  }
  for (let z = -14.2; z <= 12.2; z += 1.55) {
    const h = 1.9 + Math.cos(z * 0.38) * 0.55 + rand2() * 1.35;
    bushAnchors.push({
      x: -15.9 - rand2() * 1.6,
      z: z + (rand2() - 0.5) * 0.5,
      h: h
    });
    if (rand2() > 0.4) {
      bushAnchors.push({
        x: -17.6 - rand2() * 2,
        z: z + (rand2() - 0.5) * 0.8,
        h: h + 0.8 + rand2() * 1
      });
    }
  }
  for (const b of bushAnchors) {
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * Math.PI * 2 + rand2() * 0.6;
      const r = 0.25 + rand2() * 0.75;
      const cy = 0.65 + k / 7 * (b.h - 0.45) + (rand2() - 0.5) * 0.35;
      dummy.position.set(b.x + Math.cos(a) * r, cy, b.z + Math.sin(a) * r);
      dummy.rotation.set(-0.35 + (rand2() - 0.5) * 0.95, a + (rand2() - 0.5) * 0.8, (rand2() - 0.5) * 0.6);
      const sc = 0.85 + rand2() * 0.65;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      bushTransforms.push(dummy.matrix.clone());
      bushVars.push(rand2(), 0, 0.18 + cy / 4.2 * 0.65, (rand2() - 0.5) * 0.8);
    }
  }
  bushCardGeo.setAttribute("aLeafVar", new InstancedBufferAttribute(new Float32Array(bushVars), 4));
  const bushMat = createCanopyCardMaterial(sharedUniforms, foliageTex, foliageTex, "pohutukawa");
  const bushMesh = new InstancedMesh(bushCardGeo, bushMat, bushTransforms.length);
  for (let i = 0; i < bushTransforms.length; i++) {
    bushMesh.setMatrixAt(i, bushTransforms[i]);
  }
  bushMesh.instanceMatrix.needsUpdate = true;
  bushMesh.castShadow = true;
  bushMesh.receiveShadow = true;
  // Code-built native bush along the boundary (replaces the flat leaf-card hedge, which read as cardboard).
  const bushGroup = PAINT ? buildPaintBushBackdrop(bushAnchors, rand2, sharedUniforms) : buildNativeBushBackdrop(bushAnchors, rand2);
  group.add(bushGroup);
  return {
    group: group,
    fenceSegments: fenceSegments,
    bushMesh: bushGroup,
    cardHedge: bushMesh,
    lod: bushGroup.userData.lod || []
  };
}
// Paint studios: the same layered bush, grown from the studio's own species at far detail (the pōhutukawa in it now
// flower crimson instead of reading as dark masses), culled per plant against the view.
function buildPaintBushBackdrop(anchors, rnd, shared) {
  const g = new Group();
  const back = ["pohutukawa", "kowhai", "tikouka", "manuka", "pohutukawa", "ponga", "nikau"];
  const front = ["koromiko", "harakeke", "manuka", "platts_black", "kakabeak", "harakeke", "koromiko"];
  const per = {};
  const add = (id, x, z, h) => (per[id] ??= []).push([x, z, h, rnd() * 6.283]);
  for (const a of anchors) {
    const tall = a.h > 2.9;
    const id = (tall ? back : front)[Math.floor(rnd() * 7)];
    add(id, a.x, a.z, tall ? a.h * 1.25 : a.h * 0.7);
    if (rnd() < 0.3 && !SMALL) add(front[Math.floor(rnd() * 7)], a.x + (rnd() - 0.5) * 1.2, a.z + (rnd() - 0.5) * 1.2, 0.8 + rnd() * 0.9);
  }
  const o = new Object3D(), sets = [];
  for (const id in per) {
    const spec = PLANT_MAP[id]; if (!spec) continue;
    const [, geo] = paintSpeciesGeometry(spec, true, true);
    const n = per[id].length;
    geo.setAttribute("aInstVar", new InstancedBufferAttribute(new Float32Array(n * 4), 4));
    geo.setAttribute("aInstRoot", new InstancedBufferAttribute(new Float32Array(n * 3), 3));
    const mesh = new InstancedMesh(geo, createProceduralBotanicalMaterial(spec, shared, geo.hasAttribute("aPetalOffset"), FEATURE[id] ? "canopy" : true), n);
    mesh.castShadow = !SMALL && spec.matureHeight > 1.5; mesh.receiveShadow = true; mesh.frustumCulled = false;
    const set = new LodSet(mesh, null, ["aInstVar", "aInstRoot"], n);
    per[id].forEach(([x, z, h, r], i) => {
      const sc = Math.max(0.4, h) / spec.matureHeight;
      o.position.set(x, 0, z); o.rotation.set(0, r, 0); o.scale.setScalar(sc); o.updateMatrix();
      set.push(o.matrix, [[x, z, (i * 0.618) % 1, (rnd() - 0.5) * 2], [x, 0, z]], x, h * 0.5, z, Math.max(spec.matureSpread, h) * sc * 0.75, 0);
    });
    set.update(null, null, 1);
    g.add(mesh); sets.push(set);
  }
  // soft bush-clad hills beyond the neighbours
  const hg = new CylinderGeometry(125, 125, 1, 96, 4, true);
  const hp = hg.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), z = hp.getZ(i), a = Math.atan2(z, x), t = hp.getY(i) + 0.5;
    hp.setY(i, t * (9 + 6 * Math.sin(a * 3 + 1) + 3 * Math.sin(a * 7 + 2) + 1.2 * Math.sin(a * 19)));
  }
  hg.computeVertexNormals();
  const hills = new Mesh(hg, new MeshStandardMaterial({ color: "#4f6145", roughness: 1, side: DoubleSide }));
  hills.position.y = -0.6;
  hills.name = "paint-hills";
  g.add(hills);
  g.userData.lod = sets;
  return g;
}
// Layered native bush: tall canopy at the back, shrubs and flax in front, varied heights.
// Plants come from geometry/nzFlora.js (ez-tree method, MIT, see paint-studio/CREDIT.md).
function buildNativeBushBackdrop(anchors, rnd) {
  const g = new Group();
  const back = ["pohutukawa", "kowhai", "tikouka", "manuka", "pohutukawa", "ponga", "nikau"];
  const front = ["koromiko", "harakeke", "manuka", "platts_black", "tororaro", "toetoe", "koromiko"];
  const per = {};
  const add = (id, x, z, h) => (per[id] ??= []).push([x, z, h, rnd() * 6.283]);
  for (const a of anchors) {
    const tall = a.h > 2.9;
    const id = (tall ? back : front)[Math.floor(rnd() * 7)];
    add(id, a.x, a.z, tall ? a.h * 1.35 : a.h * 0.75);
    if (rnd() < 0.5) add(front[Math.floor(rnd() * 7)], a.x + (rnd() - 0.5) * 1.2, a.z + (rnd() - 0.5) * 1.2, 0.8 + rnd() * 0.9);
  }
  const o = new Object3D();
  for (const id in per) {
    const spec = PLANT_MAP[id]; if (!spec) continue;
    const { body, flowers } = buildPlant(spec, 11);
    for (const geo of [body, flowers]) { if (!geo) continue; const c = geo.attributes.color.array; for (let k = 0; k < c.length; k++) c[k] = Math.pow(c[k], 2.2); } // sRGB data → linear
    const h0 = builtHeight(body);
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: DoubleSide });
    const parts = [new InstancedMesh(body, mat, per[id].length)];
    if (flowers) parts.push(new InstancedMesh(flowers, new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: DoubleSide }), per[id].length));
    per[id].forEach(([x, z, h, r], i) => {
      const sc = Math.max(0.4, h) / h0;
      o.position.set(x, 0, z); o.rotation.set(0, r, 0); o.scale.set(sc, sc, sc); o.updateMatrix();
      for (const m of parts) m.setMatrixAt(i, o.matrix);
    });
    for (const m of parts) { m.castShadow = true; m.receiveShadow = true; m.instanceMatrix.needsUpdate = true; g.add(m); }
  }
  // soft bush-clad hills beyond the neighbours
  const hg = new CylinderGeometry(125, 125, 1, 96, 4, true);
  const hp = hg.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), z = hp.getZ(i), a = Math.atan2(z, x), t = hp.getY(i) + 0.5;
    hp.setY(i, t * (9 + 6 * Math.sin(a * 3 + 1) + 3 * Math.sin(a * 7 + 2) + 1.2 * Math.sin(a * 19)));
  }
  hg.computeVertexNormals();
  const hills = new Mesh(hg, new MeshStandardMaterial({ color: "#4f6145", roughness: 1, side: DoubleSide }));
  hills.position.y = -0.6;
  g.add(hills);
  return g;
}
function buildCoastalHorizonRidge() {
  const horizonGroup = new Group();
  const gulfGeo = new RingGeometry(48, 108, 72, 1);
  gulfGeo.rotateX(-Math.PI * 0.5);
  const gulfMat = new MeshStandardMaterial({
    color: "#345869",
    roughness: 0.14,
    metalness: 0.28,
    envMapIntensity: 0.95
  });
  const gulfMesh = new Mesh(gulfGeo, gulfMat);
  gulfMesh.position.y = -0.32;
  horizonGroup.add(gulfMesh);
  const ringSegs = 112;
  const innerR = 58;
  const outerR = 118;
  const positions = [];
  const colors = [];
  const indices = [];
  const baseCol = new Color("#486056");
  const ridgeCol = new Color("#78949c");
  for (let i = 0; i <= ringSegs; i++) {
    const a = i / ringSegs * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const rawH = 6.2 + Math.sin(a * 3 + 0.5) * 3.8 + Math.cos(a * 7 - 1) * 2.2 + Math.sin(a * 13 + 2.1) * 1.05;
    const h = Math.max(0.6, rawH);
    positions.push(ca * innerR, -0.45, sa * innerR);
    colors.push(baseCol.r, baseCol.g, baseCol.b);
    const midR = (innerR + outerR) * 0.52;
    positions.push(ca * midR, h, sa * midR);
    colors.push(ridgeCol.r, ridgeCol.g, ridgeCol.b);
    positions.push(ca * outerR, -1.2, sa * outerR);
    colors.push(ridgeCol.r, ridgeCol.g, ridgeCol.b);
  }
  for (let i = 0; i < ringSegs; i++) {
    const b = i * 3;
    const n = (i + 1) * 3;
    indices.push(b, b + 1, n);
    indices.push(b + 1, n + 1, n);
    indices.push(b + 1, b + 2, n + 1);
    indices.push(b + 2, n + 2, n + 1);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0,
    envMapIntensity: 0.08
  });
  const ridgeMesh = new Mesh(geo, mat);
  ridgeMesh.receiveShadow = false;
  ridgeMesh.castShadow = false;
  horizonGroup.add(ridgeMesh);
  return horizonGroup;
}
class HeroEnvironmentEngine {
  constructor(scene, terrainEngine, sharedUniforms, normalTextures = null) {
    this.scene = scene;
    this.terrainEngine = terrainEngine;
    this.sharedUniforms = sharedUniforms;
    this.normalTextures = normalTextures;
    this.group = new Group();
    this.pohutukawaLeafTex = createBotanicalSprayTexture("pohutukawa", false);
    this.pohutukawaBloomTex = createBotanicalSprayTexture("pohutukawa", true);
    this.kowhaiLeafTex = createBotanicalSprayTexture("kowhai", false);
    this.kowhaiBloomTex = createBotanicalSprayTexture("kowhai", true);
    this.ridgeMesh = buildCoastalHorizonRidge();
    this.group.add(this.ridgeMesh);
    this.boundary = buildBoundaryFenceAndBush(sharedUniforms, normalTextures, this.pohutukawaLeafTex);
    this.group.add(this.boundary.group);
    this.trees = [];
    this._buildDefaultHeroTrees();
    this.scene.add(this.group);
  }
  _buildDefaultHeroTrees() {
    if (PAINT) return;
    const barkNorm = this.normalTextures && (this.normalTextures.mulch || this.normalTextures.cedar) || null;
    const pohutukawa = buildProceduralNZTree("pohutukawa", 1337, 1.18, this.sharedUniforms, barkNorm, this.pohutukawaLeafTex, this.pohutukawaBloomTex);
    this.trees.push({
      mesh: pohutukawa,
      x: -12.8,
      z: -7.2,
      rotY: 0.65
    });
    this.group.add(pohutukawa);
    const kowhai = buildProceduralNZTree("kowhai", 9021, 1.04, this.sharedUniforms, barkNorm, this.kowhaiLeafTex, this.kowhaiBloomTex);
    this.trees.push({
      mesh: kowhai,
      x: 11.4,
      z: -4.2,
      rotY: 2.15
    });
    this.group.add(kowhai);
    this.conformToTerrain();
  }
  conformToTerrain() {
    for (const t of this.trees) {
      const y = this.terrainEngine ? this.terrainEngine.getHeight(t.x, t.z) : 0;
      t.mesh.position.set(t.x, y, t.z);
      t.mesh.rotation.y = t.rotY;
    }
    if (this.boundary) {
      for (const seg of this.boundary.fenceSegments) {
        const y = this.terrainEngine ? this.terrainEngine.getHeight(seg.x, seg.z) : 0;
        seg.mesh.position.set(seg.x, y - 0.04, seg.z);
      }
      const refY = this.terrainEngine ? this.terrainEngine.getHeight(0, -15.5) : 0;
      this.boundary.bushMesh.position.y = refY - 0.08;
    }
  }
  setVisible(vis) {
    this.group.visible = !!vis;
  }
  setPhotoMatchMode(isPhoto) {
    this._isPhoto = !!isPhoto;
    const hideBackdrop = this._isPhoto || this._isModel;
    this.ridgeMesh.visible = !hideBackdrop;
    if (this.boundary) {
      this.boundary.group.visible = !hideBackdrop;
    }
  }
  setModelMode(isModel) {
    this._isModel = !!isModel;
    const hideBackdrop = this._isPhoto || this._isModel;
    this.ridgeMesh.visible = !hideBackdrop;
    if (this.boundary) {
      this.boundary.group.visible = !hideBackdrop;
    }
  }
}

export { HeroEnvironmentEngine };
