// Regenerated from the live studio-v9.2 bundle (see studio-src/README.md).
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { BoxGeometry, BufferAttribute, CircleGeometry, Color, CylinderGeometry, DodecahedronGeometry, DoubleSide, Group, IcosahedronGeometry, LatheGeometry, Mesh, MeshStandardMaterial, PointLight, RingGeometry, TorusGeometry, Vector2 } from 'three';

const NZ_GARDEN_PROPS = [{
  id: "boulders",
  name: "Otago Schist / Basalt Boulders",
  subtitle: "Sculpted mossy volcanic boulder cluster",
  category: "Stone",
  priceNZD: 280,
  swatch: "#575c55"
}, {
  id: "water_bowl",
  name: "Corten Steel Tūī Water Bowl",
  subtitle: "Weathered Corten dish with mirror water",
  category: "Water",
  priceNZD: 540,
  swatch: "#9a4a24"
}, {
  id: "bollard_light",
  name: "Warm Garden Bollard Light",
  subtitle: "Architectural aluminium · Dusk PointLight",
  category: "Lighting",
  priceNZD: 195,
  swatch: "#f5b041"
}, {
  id: "raised_planter",
  name: "Macrocarpa Veggie & Herb Planter",
  subtitle: "Timber sleeper box · Daltons Mix & herbs",
  category: "Timber",
  priceNZD: 420,
  swatch: "#8a6640"
}, {
  id: "cedar_screen",
  name: "Cedar Slatted Arch Screen",
  subtitle: "Western Red Cedar battens on black steel",
  category: "Screen",
  priceNZD: 690,
  swatch: "#a66238"
}, {
  id: "stepping_rounds",
  name: "Macrocarpa Stepping Rounds",
  subtitle: "Organic chamfered timber discs (3-pack)",
  category: "Path",
  priceNZD: 145,
  swatch: "#7c5c3e"
}, {
  // Supplier names below are example catalogue entries only (edit them in the price book); no partnership implied.
  id: "louvre_pergola",
  name: "Opening Louvre Pergola",
  subtitle: "Aluminium opening-louvre roof, 3.6 × 3.0 m",
  category: "Shelter",
  priceNZD: 18500,
  supplier: "Example: Louvretec NZ (edit)",
  swatch: "#3a3d42"
}, {
  id: "outdoor_fireplace",
  name: "Outdoor Fireplace",
  subtitle: "Steel-clad gas fire with concrete hearth",
  category: "Fire",
  priceNZD: 6900,
  supplier: "Example: Escea (edit)",
  swatch: "#2b2a29"
}];
const PROP_MAP = Object.fromEntries(NZ_GARDEN_PROPS.map(p => [p.id, p]));
function seededRand(seed) {
  let a = seed * 2654435761 >>> 0;
  return () => {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, a | 1);
    t = t + Math.imul(t ^ t >>> 7, t | 61) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function createSculptedBoulder(radius, seed) {
  const rand2 = seededRand(seed);
  // indexed, so the normals come out smooth (the plain icosahedron is faceted and read low-poly)
  let geo = new IcosahedronGeometry(radius, 4);
  geo.deleteAttribute("normal");
  geo.deleteAttribute("uv");
  geo = mergeVertices(geo);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const baseCol = new Color("#464a4c");
  const warmCol = new Color("#6c685d");
  const mossCol = new Color("#808972");
  const warmCol_2 = new Color("#3f5b2c");
  const mossCol_2 = new Color("#5a783a");
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * 3.4 + seed) * Math.cos(z * 3 - seed * 0.5) * 0.14;
    const n2 = Math.sin((x * 1.4 + y * 1.8) * 5.8 + seed) * 0.055;
    const x_ = Math.cos(z * 7.2 - y * 4.5 + seed * 1.3) * 0.028;
    const scale2 = 1 + n1 + n2 + x_;
    const nx = x * scale2 * (1.06 + (rand2() - 0.5) * 0.025);
    const ny = y * scale2 * 0.66;
    const nz = z * scale2 * 0.93;
    pos.setXYZ(i, nx, ny, nz);
  }
  geo.computeVertexNormals();
  const d_ = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const upFactor = pos.getX(i);
    const m_ = pos.getY(i);
    const g_ = pos.getZ(i);
    const A_ = d_.getX(i);
    const y_ = d_.getY(i);
    const x_ = d_.getZ(i);
    const b_ = Math.sin(upFactor * 11 + seed) * Math.cos(g_ * 11 - m_ * 9) * 0.5 + 0.5;
    const n1 = Math.sin(upFactor * 4.8 + g_ * 4.2 + seed * 1.7) * 0.5 + 0.5;
    const upFactor_2 = Math.max(0, Math.min(1, (m_ + radius * 0.66) / (radius * 1.32)));
    c.copy(baseCol).lerp(warmCol, b_ * 0.68 + upFactor_2 * 0.22);
    const w_ = Math.max(0, -x_ * 0.55 - A_ * 0.35 + 0.35);
    const S_ = Math.max(0, y_ - 0.32) * (0.55 + n1 * 0.65);
    const upFactor_3 = Math.min(0.78, S_ * (0.65 + w_ * 0.65));
    if (upFactor_3 > 0.04) {
      const C_ = warmCol_2.clone().lerp(mossCol_2, n1);
      c.lerp(C_, upFactor_3);
    } else if (y_ > 0.15 && n1 > 0.74) {
      c.lerp(mossCol, 0.28);
    }
    if (upFactor_2 < 0.28) {
      c.multiplyScalar(0.76 + upFactor_2 / 0.28 * 0.24);
    }
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new BufferAttribute(col, 3));
  return geo;
}
function buildPropMesh(typeId, seed = 1) {
  const group = new Group();
  const bollardParts = [];
  if (typeId === "boulders") {
    const rockMat = new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.03,
      flatShading: false
    });
    [{
      r: 0.54,
      x: 0,
      y: 0.21,
      z: 0,
      ry: 0.4
    }, {
      r: 0.37,
      x: 0.54,
      y: 0.14,
      z: 0.25,
      ry: 1.8
    }, {
      r: 0.29,
      x: -0.4,
      y: 0.1,
      z: 0.35,
      ry: 3.1
    }, {
      r: 0.21,
      x: 0.18,
      y: 0.07,
      z: -0.42,
      ry: 5
    }].forEach((s, idx) => {
      const m = new Mesh(createSculptedBoulder(s.r, seed * 17 + idx * 13), rockMat);
      m.position.set(s.x, s.y, s.z);
      m.rotation.y = s.ry;
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    });
    const r_ = seededRand(seed * 41 + 9);
    const o_ = new DodecahedronGeometry(1, 1);
    const l_ = [new MeshStandardMaterial({
      color: 5198678,
      roughness: 0.78
    }), new MeshStandardMaterial({
      color: 7038813,
      roughness: 0.82
    }), new MeshStandardMaterial({
      color: 5397830,
      roughness: 0.86
    })];
    for (let c_ = 0; c_ < 10; c_++) {
      const u_ = c_ / 10 * Math.PI * 2 + r_() * 0.45;
      const h_ = 0.48 + r_() * 0.42;
      const d_ = 0.045 + r_() * 0.045;
      const f_ = new Mesh(o_, l_[c_ % l_.length]);
      f_.scale.set(d_ * 1.25, d_ * 0.62, d_ * 0.95);
      f_.position.set(Math.cos(u_) * h_, d_ * 0.32, Math.sin(u_) * h_);
      f_.rotation.y = r_() * Math.PI * 2;
      f_.castShadow = true;
      f_.receiveShadow = true;
      group.add(f_);
    }
  } else if (typeId === "water_bowl") {
    const cortenMat = new MeshStandardMaterial({
      color: 9388832,
      roughness: 0.78,
      metalness: 0.32,
      side: DoubleSide
    });
    const plinthMat = new MeshStandardMaterial({
      color: 2500908,
      roughness: 0.72,
      metalness: 0.45
    });
    const waterMat = new MeshStandardMaterial({
      color: 329739,
      roughness: 0.02,
      metalness: 0.94,
      envMapIntensity: 1.85
    });
    const plinth = new Mesh(new CylinderGeometry(0.32, 0.36, 0.18, 24), plinthMat);
    plinth.position.y = 0.07;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);
    const pts = [new Vector2(0, 0.14), new Vector2(0.34, 0.15), new Vector2(0.58, 0.28), new Vector2(0.68, 0.42), new Vector2(0.64, 0.44), new Vector2(0.54, 0.31), new Vector2(0.3, 0.2), new Vector2(0, 0.19)];
    const bowl = new Mesh(new LatheGeometry(pts, 32), cortenMat);
    bowl.castShadow = true;
    bowl.receiveShadow = true;
    group.add(bowl);
    const water = new Mesh(new CircleGeometry(0.61, 32), waterMat);
    water.rotation.x = -Math.PI * 0.5;
    water.position.y = 0.395;
    water.receiveShadow = true;
    group.add(water);
    const h_ = new Mesh(new RingGeometry(0.36, 0.78, 32), new MeshStandardMaterial({
      color: 3487545,
      roughness: 0.92,
      side: DoubleSide
    }));
    h_.rotation.x = -Math.PI * 0.5;
    h_.position.y = 0.025;
    h_.receiveShadow = true;
    group.add(h_);
    const d_ = new Mesh(new TorusGeometry(0.78, 0.018, 8, 36), plinthMat);
    d_.rotation.x = Math.PI * 0.5;
    d_.position.y = 0.032;
    group.add(d_);
    const f_ = seededRand(seed * 53 + 17);
    const p_ = new DodecahedronGeometry(1, 1);
    const m_ = [new MeshStandardMaterial({
      color: 3685182,
      roughness: 0.52,
      metalness: 0.06
    }), new MeshStandardMaterial({
      color: 6052436,
      roughness: 0.68,
      metalness: 0.04
    }), new MeshStandardMaterial({
      color: 8025709,
      roughness: 0.72,
      metalness: 0.03
    })];
    for (let g_ = 0; g_ < 28; g_++) {
      const A_ = g_ / 28 * Math.PI * 2 + (f_() - 0.5) * 0.14;
      const y_ = 0.44 + g_ % 2 * 0.18 + f_() * 0.1;
      const x_ = 0.034 + f_() * 0.026;
      const b_ = new Mesh(p_, m_[g_ % m_.length]);
      b_.scale.set(x_ * 1.25, x_ * 0.58, x_ * 0.95);
      b_.position.set(Math.cos(A_) * y_, 0.035 + x_ * 0.25, Math.sin(A_) * y_);
      b_.rotation.set(0, f_() * Math.PI * 2, 0);
      b_.castShadow = true;
      b_.receiveShadow = true;
      group.add(b_);
    }
  } else if (typeId === "bollard_light") {
    const postMat = new MeshStandardMaterial({
      color: 2237994,
      roughness: 0.42,
      metalness: 0.65
    });
    const lensMat = new MeshStandardMaterial({
      color: 16770229,
      emissive: new Color(16755008),
      emissiveIntensity: 0.9,
      roughness: 0.22,
      metalness: 0.05
    });
    const base = new Mesh(new CylinderGeometry(0.085, 0.095, 0.05, 16), postMat);
    base.position.y = 0.025;
    const shaft = new Mesh(new CylinderGeometry(0.058, 0.062, 0.56, 16), postMat);
    shaft.position.y = 0.3;
    shaft.castShadow = true;
    const lens = new Mesh(new CylinderGeometry(0.055, 0.055, 0.13, 16), lensMat);
    lens.position.y = 0.64;
    const cap = new Mesh(new CylinderGeometry(0.066, 0.062, 0.05, 16), postMat);
    cap.position.y = 0.73;
    cap.castShadow = true;
    const ptLight = new PointLight(16757844, 0.6, 6.2, 1.8);
    ptLight.position.set(0, 0.68, 0);
    group.add(base, shaft, lens, cap, ptLight);
    bollardParts.push({
      lensMat: lensMat,
      ptLight: ptLight
    });
  } else if (typeId === "raised_planter") {
    const timberMat = new MeshStandardMaterial({
      color: 8741437,
      roughness: 0.86,
      metalness: 0.02
    });
    const soilMat = new MeshStandardMaterial({
      color: 2366744,
      roughness: 0.96
    });
    const herbDark = new MeshStandardMaterial({
      color: 3105575,
      roughness: 0.62
    });
    const herbBright = new MeshStandardMaterial({
      color: 5609020,
      roughness: 0.58
    });
    const W = 1.8;
    const D = 0.95;
    const H = 0.52;
    const T2 = 0.1;
    const wallF = new Mesh(new BoxGeometry(W, H, T2), timberMat);
    wallF.position.set(0, H * 0.5 - 0.04, D * 0.5 - T2 * 0.5);
    const wallB = new Mesh(new BoxGeometry(W, H, T2), timberMat);
    wallB.position.set(0, H * 0.5 - 0.04, -D * 0.5 + T2 * 0.5);
    const wallL = new Mesh(new BoxGeometry(T2, H, D - T2 * 2), timberMat);
    wallL.position.set(-W * 0.5 + T2 * 0.5, H * 0.5 - 0.04, 0);
    const wallR = new Mesh(new BoxGeometry(T2, H, D - T2 * 2), timberMat);
    wallR.position.set(W * 0.5 - T2 * 0.5, H * 0.5 - 0.04, 0);
    for (const w of [wallF, wallB, wallL, wallR]) {
      w.castShadow = true;
      w.receiveShadow = true;
      group.add(w);
    }
    const soil = new Mesh(new BoxGeometry(W - T2 * 1.9, 0.38, D - T2 * 1.9), soilMat);
    soil.position.y = 0.22;
    soil.receiveShadow = true;
    group.add(soil);
    const rand2 = seededRand(seed * 31 + 7);
    for (let i = 0; i < 16; i++) {
      const hx = (rand2() - 0.5) * (W - 0.36);
      const hz = (rand2() - 0.5) * (D - 0.32);
      const r = 0.1 + rand2() * 0.09;
      const tuft = new Mesh(new DodecahedronGeometry(r, 1), i % 2 === 0 ? herbBright : herbDark);
      tuft.scale.set(1.1, 0.85 + rand2() * 0.5, 1.1);
      tuft.position.set(hx, 0.43 + r * 0.55, hz);
      tuft.castShadow = true;
      group.add(tuft);
    }
  } else if (typeId === "cedar_screen") {
    const steelMat = new MeshStandardMaterial({
      color: 1974822,
      roughness: 0.45,
      metalness: 0.7
    });
    const cedarMat = new MeshStandardMaterial({
      color: 10246706,
      roughness: 0.72,
      metalness: 0.04
    });
    const W = 2.1;
    const H = 1.9;
    const postGeo = new BoxGeometry(0.06, H + 0.12, 0.06);
    const pL = new Mesh(postGeo, steelMat);
    pL.position.set(-W * 0.5, H * 0.5 - 0.06, 0);
    const pR = new Mesh(postGeo, steelMat);
    pR.position.set(W * 0.5, H * 0.5 - 0.06, 0);
    const railTop = new Mesh(new BoxGeometry(W + 0.06, 0.05, 0.06), steelMat);
    railTop.position.set(0, H, 0);
    const railBot = new Mesh(new BoxGeometry(W + 0.06, 0.05, 0.06), steelMat);
    railBot.position.set(0, 0.08, 0);
    for (const m of [pL, pR, railTop, railBot]) {
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    }
    const battenCount = 18;
    const battenGeo = new BoxGeometry(0.055, H - 0.14, 0.028);
    for (let i = 0; i < battenCount; i++) {
      const t = (i + 0.5) / battenCount;
      const bx = -W * 0.46 + t * W * 0.92;
      const b = new Mesh(battenGeo, cedarMat);
      b.position.set(bx, H * 0.5 + 0.04, 0);
      b.castShadow = true;
      b.receiveShadow = true;
      group.add(b);
    }
  } else if (typeId === "stepping_rounds") {
    const barkMat = new MeshStandardMaterial({
      color: 6046508,
      roughness: 0.92
    });
    const topMat = new MeshStandardMaterial({
      color: 10255190,
      roughness: 0.82
    });
    const discs = [{
      x: 0,
      z: 0,
      r: 0.28
    }, {
      x: 0.56,
      z: 0.34,
      r: 0.25
    }, {
      x: -0.48,
      z: 0.44,
      r: 0.23
    }];
    const o_ = new DodecahedronGeometry(1, 1);
    const l_ = [new MeshStandardMaterial({
      color: 4540491,
      roughness: 0.68
    }), new MeshStandardMaterial({
      color: 7039072,
      roughness: 0.78
    }), new MeshStandardMaterial({
      color: 8552052,
      roughness: 0.8
    })];
    const c_ = seededRand(seed * 71 + 3);
    for (const d of discs) {
      const m = new Mesh(new CylinderGeometry(d.r, d.r * 1.04, 0.08, 20), [barkMat, topMat, barkMat]);
      m.position.set(d.x, 0.028, d.z);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      const d_ = 12;
      for (let f_ = 0; f_ < d_; f_++) {
        const p_ = f_ / d_ * Math.PI * 2 + (c_() - 0.5) * 0.22;
        const m_ = d.r + 0.04 + c_() * 0.055;
        const g_ = 0.022 + c_() * 0.018;
        const m = new Mesh(o_, l_[f_ % l_.length]);
        m.scale.set(g_ * 1.3, g_ * 0.55, g_ * 0.92);
        m.position.set(d.x + Math.cos(p_) * m_, 0.016 + g_ * 0.22, d.z + Math.sin(p_) * m_);
        m.rotation.y = c_() * Math.PI * 2;
        m.castShadow = true;
        m.receiveShadow = true;
        group.add(m);
      }
    }
  }
  if (typeId === "louvre_pergola") {
    const frameMat = new MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.38, metalness: 0.62 });
    const bladeMat = new MeshStandardMaterial({ color: 0x55595f, roughness: 0.32, metalness: 0.7 });
    const W = 3.6, D = 3.0, H = 2.6;
    for (const [px, pz] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) {
      const post = new Mesh(new BoxGeometry(0.11, H, 0.11), frameMat);
      post.position.set(px, H / 2, pz);
      post.castShadow = true;
      group.add(post);
    }
    for (const sz of [-D / 2, D / 2]) {
      const beam = new Mesh(new BoxGeometry(W + 0.12, 0.22, 0.12), frameMat);
      beam.position.set(0, H + 0.11, sz);
      beam.castShadow = true;
      group.add(beam);
    }
    for (const sx of [-W / 2, W / 2]) {
      const beam = new Mesh(new BoxGeometry(0.12, 0.22, D + 0.12), frameMat);
      beam.position.set(sx, H + 0.11, 0);
      group.add(beam);
    }
    const blades = Math.round(D / 0.2);
    for (let i = 0; i < blades; i++) {
      const blade = new Mesh(new BoxGeometry(W - 0.1, 0.025, 0.17), bladeMat);
      blade.position.set(0, H + 0.14, -D / 2 + 0.12 + i * ((D - 0.24) / (blades - 1)));
      blade.rotation.x = 0.55;
      blade.castShadow = true;
      group.add(blade);
    }
  } else if (typeId === "outdoor_fireplace") {
    const steel = new MeshStandardMaterial({ color: 0x2b2a29, roughness: 0.55, metalness: 0.45 });
    const concrete = new MeshStandardMaterial({ color: 0xb9b4ac, roughness: 0.88, metalness: 0.02 });
    const flameMat = new MeshStandardMaterial({ color: 0xffb066, emissive: new Color(0xff7a1a), emissiveIntensity: 0.9, roughness: 0.4 });
    const hearth = new Mesh(new BoxGeometry(1.9, 0.32, 0.9), concrete);
    hearth.position.y = 0.16;
    hearth.castShadow = hearth.receiveShadow = true;
    const body = new Mesh(new BoxGeometry(1.3, 1.25, 0.62), steel);
    body.position.set(0, 0.32 + 0.625, -0.06);
    body.castShadow = true;
    const flue = new Mesh(new BoxGeometry(0.42, 1.4, 0.36), steel);
    flue.position.set(0, 0.32 + 1.25 + 0.7, -0.1);
    flue.castShadow = true;
    const opening = new Mesh(new BoxGeometry(0.95, 0.42, 0.05), flameMat);
    opening.position.set(0, 0.32 + 0.42, 0.26);
    const glow = new PointLight(0xff9a4a, 0.6, 5.5, 1.7);
    glow.position.set(0, 0.8, 0.6);
    group.add(hearth, body, flue, opening, glow);
    bollardParts.push({ lensMat: flameMat, ptLight: glow });
  }
  return {
    group: group,
    bollardParts: bollardParts
  };
}
class GardenPropsEngine {
  constructor(scene, terrainEngine) {
    this.scene = scene;
    this.terrainEngine = terrainEngine;
    this.group = new Group();
    this.scene.add(this.group);
    this.props = [];
    this.nextPropId = 1;
    this._meshes = new Map();
    this._bollards = [];
    this._duskFactor = 0;
  }
  addProp(typeId, x, z, rotY = null, seed = null) {
    if (!PROP_MAP[typeId]) {
      return null;
    }
    const item = {
      id: this.nextPropId++,
      typeId: typeId,
      x: x,
      z: z,
      rotY: rotY !== null ? rotY : Math.random() * Math.PI * 2,
      seed: seed !== null ? seed : this.nextPropId * 13
    };
    this.props.push(item);
    this._mountProp(item);
    return item;
  }
  _mountProp(item) {
    const {
      group: group,
      bollardParts: bollardParts
    } = buildPropMesh(item.typeId, item.seed);
    const ty = this.terrainEngine.getHeight(item.x, item.z);
    group.position.set(item.x, ty - 0.02, item.z);
    group.rotation.y = item.rotY;
    this.group.add(group);
    this._meshes.set(item.id, group);
    for (const bp of bollardParts) {
      this._bollards.push(bp);
    }
    this.updateDuskLighting(this._duskFactor);
  }
  erasePropsInRadius(wx, wz, radius) {
    const r2 = radius * radius;
    const before = this.props.length;
    this.props = this.props.filter(p => {
      const dx = p.x - wx;
      const dz = p.z - wz;
      return dx * dx + dz * dz > r2;
    });
    if (this.props.length !== before) {
      this.rebuildAll();
      return before - this.props.length;
    } else {
      return 0;
    }
  }
  regroundAll() {
    for (const item of this.props) {
      const mesh = this._meshes.get(item.id);
      if (mesh) {
        mesh.position.y = this.terrainEngine.getHeight(item.x, item.z) - 0.02;
      }
    }
  }
  rebuildAll() {
    while (this.group.children.length) {
      this.group.children.pop().traverse(o => {
        if (o.geometry) {
          o.geometry.dispose();
        }
        if (o.material) {
          if (Array.isArray(o.material)) {
            o.material.forEach(m => m.dispose());
          } else {
            o.material.dispose();
          }
        }
      });
    }
    this._meshes.clear();
    this._bollards = [];
    for (const item of this.props) {
      this._mountProp(item);
    }
  }
  updateDuskLighting(duskFactor) {
    this._duskFactor = Math.max(0, Math.min(1, duskFactor));
    const intensity = 0.25 + this._duskFactor * 4.8;
    const emissive2 = 0.45 + this._duskFactor * 2.6;
    for (const b of this._bollards) {
      b.ptLight.intensity = intensity;
      b.lensMat.emissiveIntensity = emissive2;
    }
  }
  getSnapshot() {
    return this.props.map(p => ({
      ...p
    }));
  }
  restoreSnapshot(list) {
    this.props = (list || []).map(p => ({
      ...p
    }));
    this.rebuildAll();
  }
  clearAll() {
    this.props = [];
    this.rebuildAll();
  }
  getStats() {
    let propCost = 0;
    const counts = new Map();
    for (const p of this.props) {
      const spec = PROP_MAP[p.typeId];
      if (spec) {
        propCost += spec.priceNZD;
        counts.set(p.typeId, (counts.get(p.typeId) || 0) + 1);
      }
    }
    return {
      count: this.props.length,
      propCost: propCost,
      counts: counts
    };
  }
}

export { GardenPropsEngine, NZ_GARDEN_PROPS };
