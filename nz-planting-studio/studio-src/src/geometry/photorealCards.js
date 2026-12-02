// Regenerated from the live studio-v9.2 bundle (see studio-src/README.md).
import { BufferGeometry, CanvasTexture, ClampToEdgeWrapping, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';

// Plant photo atlases are served beside the page (nz-planting-studio/study-assets/), not inlined.
const atlas1Url = './study-assets/plant-atlas-0.webp';
const atlas2Url = './study-assets/plant-atlas-1.webp';
const atlas3Url = './study-assets/plant-atlas-2.webp';
const atlas4Url = './study-assets/plant-atlas-3.webp';
const atlas5Url = './study-assets/plant-atlas-4.webp';
export const SPECIES_ATLAS_MAP = {
  harakeke: {
    atlas: 0,
    col: 0,
    row: 0,
    mode: "clump",
    tint: "#ffffff",
    widthScale: 1.05,
    heightScale: 1
  },
  ponga: {
    atlas: 0,
    col: 1,
    row: 0,
    mode: "ponga",
    tint: "#ffffff",
    widthScale: 1.08,
    heightScale: 1
  },
  silver_spear: {
    atlas: 0,
    col: 0,
    row: 1,
    mode: "clump",
    tint: "#ffffff",
    widthScale: 1.08,
    heightScale: 1
  },
  platts_black: {
    atlas: 0,
    col: 1,
    row: 1,
    mode: "clump",
    tint: "#ffffff",
    widthScale: 1.08,
    heightScale: 1
  },
  toetoe: {
    atlas: 1,
    col: 0,
    row: 0,
    mode: "clump",
    tint: "#ffffff",
    widthScale: 1.05,
    heightScale: 1.12
  },
  red_tussock: {
    atlas: 1,
    col: 1,
    row: 0,
    mode: "clump",
    tint: "#ffffff",
    widthScale: 1.08,
    heightScale: 1
  },
  carex_testacea: {
    atlas: 1,
    col: 0,
    row: 1,
    mode: "clump",
    tint: "#ffffff",
    widthScale: 1.15,
    heightScale: 1
  },
  libertia: {
    atlas: 1,
    col: 1,
    row: 1,
    mode: "clump",
    tint: "#ffffff",
    widthScale: 1.02,
    heightScale: 1.02
  },
  pohutukawa: {
    atlas: 2,
    col: 0,
    row: 0,
    mode: "tree",
    tint: "#ffffff",
    widthScale: 1.02,
    heightScale: 1
  },
  kowhai: {
    atlas: 2,
    col: 1,
    row: 0,
    mode: "tree",
    tint: "#ffffff",
    widthScale: 1.02,
    heightScale: 1
  },
  tikouka: {
    atlas: 2,
    col: 0,
    row: 1,
    mode: "tree",
    tint: "#ffffff",
    widthScale: 1.15,
    heightScale: 1
  },
  manuka: {
    atlas: 2,
    col: 1,
    row: 1,
    mode: "shrub",
    tint: "#ffffff",
    widthScale: 1.04,
    heightScale: 1
  },
  agapanthus: {
    atlas: 3,
    col: 0,
    row: 0,
    mode: "clump",
    tint: "#ffffff",
    widthScale: 1.08,
    heightScale: 1.08
  },
  hydrangea: {
    atlas: 3,
    col: 1,
    row: 0,
    mode: "shrub",
    tint: "#ffffff",
    widthScale: 1.06,
    heightScale: 1
  },
  lavender: {
    atlas: 3,
    col: 0,
    row: 1,
    mode: "clump",
    tint: "#ffffff",
    widthScale: 1.08,
    heightScale: 1.02
  },
  echinacea: {
    atlas: 3,
    col: 1,
    row: 1,
    mode: "clump",
    tint: "#ffffff",
    widthScale: 1.08,
    heightScale: 1.05
  },
  rengarenga: {
    atlas: 4,
    col: 0,
    row: 0,
    mode: "clump",
    tint: "#ffffff",
    widthScale: 1.12,
    heightScale: 1.05
  },
  koromiko: {
    atlas: 4,
    col: 1,
    row: 0,
    mode: "shrub",
    tint: "#ffffff",
    widthScale: 1.08,
    heightScale: 1
  },
  kakabeak: {
    atlas: 4,
    col: 0,
    row: 1,
    mode: "shrub",
    tint: "#ffffff",
    widthScale: 1.06,
    heightScale: 1
  },
  nikau: {
    atlas: 4,
    col: 1,
    row: 1,
    mode: "nikau",
    tint: "#ffffff",
    widthScale: 1.18,
    heightScale: 1.08
  },
  poa_cita: {
    atlas: 1,
    col: 0,
    row: 1,
    mode: "clump",
    tint: "#d9dfa8",
    widthScale: 1.08,
    heightScale: 1.05
  },
  tororaro: {
    atlas: 2,
    col: 1,
    row: 1,
    mode: "shrub",
    tint: "#a68b72",
    widthScale: 1.05,
    heightScale: 0.96
  },
  panakenake: {
    atlas: 4,
    col: 1,
    row: 0,
    mode: "ground",
    tint: "#9cd17e",
    widthScale: 1.25,
    heightScale: 1.45
  },
  oioi: {
    atlas: 1,
    col: 0,
    row: 1,
    mode: "clump",
    tint: "#d99962",
    widthScale: 0.96,
    heightScale: 1.25
  }
};
function loadBotanicalAtlases() {
  return [atlas1Url, atlas2Url, atlas3Url, atlas4Url, atlas5Url].map(url => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.wrapS = ClampToEdgeWrapping;
    tex.wrapT = ClampToEdgeWrapping;
    tex.anisotropy = 8;
    tex.generateMipmaps = true;
    tex.minFilter = LinearMipmapLinearFilter;
    tex.magFilter = LinearFilter;
    tex.needsUpdate = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      ctx.clearRect(0, 0, 1024, 1024);
      ctx.drawImage(img, 0, 0, 1024, 1024);
      tex.needsUpdate = true;
    };
    img.src = url;
    return tex;
  });
}
function quadrantUVBounds(col, row) {
  const uMin = col * 0.5 + 0.005;
  const uMax = (col + 1) * 0.5 - 0.005;
  const vMin = (1 - row) * 0.5 + 0.005;
  const vMax = (2 - row) * 0.5 - 0.005;
  return {
    uMin: uMin,
    uMax: uMax,
    vMin: vMin,
    vMax: vMax
  };
}
function buildCurvedStarGeometry(plant, spec) {
  const {
    uMin: uMin,
    uMax: uMax,
    vMin: vMin,
    vMax: vMax
  } = quadrantUVBounds(spec.col, spec.row);
  const baseW = plant.matureSpread * (spec.widthScale || 1);
  const baseH = plant.matureHeight * (spec.heightScale || 1);
  const isNikau = spec.mode === "nikau";
  const isTree = spec.mode === "tree" || isNikau;
  const isGround = spec.mode === "ground";
  const segX = 4;
  const segY = isNikau ? 5 : 4;
  const positions = [];
  const normals = [];
  const uvs = [];
  const tipness = [];
  const partType = [];
  const indices = [];
  const cardCount = isNikau ? 4 : 3;
  for (let c = 0; c < cardCount; c++) {
    const yaw = isNikau ? c * Math.PI / 4 + (c % 2 === 0 ? 0.02 : -0.02) : c * Math.PI / 3 + (c === 1 ? 0.04 : c === 2 ? -0.04 : 0);
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const w = baseW * (isNikau ? 0.95 + c % 2 * 0.07 + c * 0.015 : 0.96 + c * 0.04);
    const h = baseH * (isNikau ? 0.96 + (c + 1) % 4 * 0.02 : 0.97 + (c + 1) % 3 * 0.03);
    const bowDepth = w * (isNikau ? 0.16 : isTree ? 0.14 : isGround ? 0.22 : 0.18);
    const topLean = isTree ? 0 : isGround ? h * 0.35 : h * 0.06;
    const baseVert = positions.length / 3;
    const centerY = h * 0.45;
    for (let iy = 0; iy <= segY; iy++) {
      const ty = iy / segY;
      for (let ix = 0; ix <= segX; ix++) {
        const tx = ix / segX;
        const sx = (tx - 0.5) * w;
        const edgeCurve = 1 - Math.pow((tx - 0.5) * 2, 2);
        const vertCurve = isNikau ? Math.max(0, Math.sin(Math.max(0, (ty - 0.28) / 0.72) * Math.PI * 0.92)) : Math.sin(ty * Math.PI * 0.85);
        const bowSign = c % 2 === 0 ? 1 : -1;
        const localZ = bowSign * (edgeCurve * vertCurve * bowDepth) + ty * topLean * bowSign;
        const localY = isGround ? ty * h * 0.72 + edgeCurve * h * 0.28 : ty * h;
        const wx = sx * cosY - localZ * sinY;
        const wz = sx * sinY + localZ * cosY;
        positions.push(wx, localY, wz);
        const nx = wx;
        const ny = (localY - centerY * 0.4) * 0.75 + h * 0.35;
        const nz = wz;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        normals.push(nx / nLen, ny / nLen, nz / nLen);
        const u = uMin + tx * (uMax - uMin);
        const v = vMin + ty * (vMax - vMin);
        uvs.push(u, v);
        const edgeFlex = Math.abs(tx - 0.5) * 0.12 * ty;
        tipness.push(Math.min(1, ty + edgeFlex));
        partType.push(1);
      }
    }
    const stride = segX + 1;
    for (let iy = 0; iy < segY; iy++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = baseVert + iy * stride + ix;
        const b = a + 1;
        const d = a + stride;
        const e = d + 1;
        indices.push(a, b, d, b, e, d);
      }
    }
  }
  if (spec.mode === "shrub" || spec.mode === "ground" || plant.id === "hydrangea" || plant.id === "koromiko") {
    const baseVert = positions.length / 3;
    const crownW = baseW * 0.88;
    const crownY = isGround ? baseH * 0.45 : baseH * 0.58;
    const domeH = isGround ? baseH * 0.32 : baseH * 0.28;
    for (let iy = 0; iy <= segY; iy++) {
      const ty = iy / segY;
      for (let ix = 0; ix <= segX; ix++) {
        const tx = ix / segX;
        const lx = (tx - 0.5) * crownW;
        const lz = (ty - 0.5) * crownW;
        const r2 = Math.min(1, ((tx - 0.5) * 2) ** 2 + ((ty - 0.5) * 2) ** 2);
        const ly = crownY + (1 - r2 * 0.65) * domeH;
        positions.push(lx, ly, lz);
        const nx = lx * 0.6;
        const ny = Math.max(0.4, domeH * 2.2);
        const nz = lz * 0.6;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        normals.push(nx / nLen, ny / nLen, nz / nLen);
        uvs.push(uMin + tx * (uMax - uMin), vMin + ty * (vMax - vMin));
        tipness.push(0.55 + (1 - r2 * 0.4) * 0.45);
        partType.push(1);
      }
    }
    const stride = segX + 1;
    for (let iy = 0; iy < segY; iy++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = baseVert + iy * stride + ix;
        const b = a + 1;
        const d = a + stride;
        const e = d + 1;
        indices.push(a, d, b, b, d, e);
      }
    }
  }
  const geom = new BufferGeometry();
  geom.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geom.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geom.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geom.setAttribute("aTipness", new Float32BufferAttribute(tipness, 1));
  geom.setAttribute("aPartType", new Float32BufferAttribute(partType, 1));
  geom.setIndex(indices);
  return geom;
}
function buildPongaTreeFernGeometry(plant, spec) {
  const {
    uMin: uMin,
    uMax: uMax,
    vMin: vMin,
    vMax: vMax
  } = quadrantUVBounds(spec.col, spec.row);
  const totalH = plant.matureHeight;
  const crownDiam = plant.matureSpread * (spec.widthScale || 1.05);
  const trunkH = totalH * 0.78;
  const positions = [];
  const normals = [];
  const uvs = [];
  const tipness = [];
  const partType = [];
  const indices = [];
  const radSegs = 9;
  const hSegs = 6;
  const trunkBaseVert = 0;
  for (let iy = 0; iy <= hSegs; iy++) {
    const ty = iy / hSegs;
    const y = ty * trunkH;
    const bendX = Math.sin(ty * Math.PI * 0.85) * 0.06;
    const bendZ = Math.cos(ty * Math.PI * 0.65) * 0.04;
    const rad = (1 - ty * 0.42) * 0.14 + (ty < 0.2 ? (0.2 - ty) * 0.16 : 0);
    for (let ix = 0; ix <= radSegs; ix++) {
      const a = ix / radSegs * Math.PI * 2;
      const bump = 1 + Math.sin(a * 5 + ty * 14) * 0.07;
      const x = bendX + Math.cos(a) * rad * bump;
      const z = bendZ + Math.sin(a) * rad * bump;
      positions.push(x, y, z);
      normals.push(Math.cos(a), 0.12, Math.sin(a));
      uvs.push(ix / radSegs, ty);
      tipness.push(ty * 0.22);
      partType.push(0);
    }
  }
  const tStride = radSegs + 1;
  for (let iy = 0; iy < hSegs; iy++) {
    for (let ix = 0; ix < radSegs; ix++) {
      const a = trunkBaseVert + iy * tStride + ix;
      const b = a + 1;
      const d = a + tStride;
      const e = d + 1;
      indices.push(a, b, d, b, e, d);
    }
  }
  const layers = [{
    yOff: trunkH - 0.08,
    scale: 1.04,
    dome: 0.42,
    rot: 0,
    tipBase: 0.45
  }, {
    yOff: trunkH + 0.14,
    scale: 0.84,
    dome: 0.34,
    rot: 0.52,
    tipBase: 0.55
  }];
  const seg = 6;
  const crownX = Math.sin(Math.PI * 0.85) * 0.06;
  const crownZ = Math.cos(Math.PI * 0.65) * 0.04;
  for (const lay of layers) {
    const baseVert = positions.length / 3;
    const cosR = Math.cos(lay.rot);
    const sinR = Math.sin(lay.rot);
    const size = crownDiam * lay.scale;
    for (let iy = 0; iy <= seg; iy++) {
      const ty = iy / seg;
      for (let ix = 0; ix <= seg; ix++) {
        const tx = ix / seg;
        const ux = (tx - 0.5) * 2;
        const uz = (ty - 0.5) * 2;
        const r = Math.min(1.2, Math.hypot(ux, uz));
        const lx = ux * size * 0.5;
        const lz = uz * size * 0.5;
        const wx = crownX + lx * cosR - lz * sinR;
        const wz = crownZ + lx * sinR + lz * cosR;
        const arch = Math.sin(Math.min(1, r) * Math.PI * 0.68) * lay.dome - r * r * lay.dome * 0.82;
        const wy = lay.yOff + arch;
        positions.push(wx, wy, wz);
        const nx = (wx - crownX) * 0.45;
        const ny = 1;
        const nz = (wz - crownZ) * 0.45;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        normals.push(nx / nLen, ny / nLen, nz / nLen);
        uvs.push(uMin + tx * (uMax - uMin), vMin + ty * (vMax - vMin));
        tipness.push(Math.min(1, lay.tipBase + r * 0.52));
        partType.push(1);
      }
    }
    const stride = seg + 1;
    for (let iy = 0; iy < seg; iy++) {
      for (let ix = 0; ix < seg; ix++) {
        const a = baseVert + iy * stride + ix;
        const b = a + 1;
        const d = a + stride;
        const e = d + 1;
        indices.push(a, d, b, b, d, e);
      }
    }
  }
  const geom = new BufferGeometry();
  geom.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geom.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geom.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geom.setAttribute("aTipness", new Float32BufferAttribute(tipness, 1));
  geom.setAttribute("aPartType", new Float32BufferAttribute(partType, 1));
  geom.setIndex(indices);
  return geom;
}
function buildPhotorealPlantGeometry(plant) {
  const spec = SPECIES_ATLAS_MAP[plant.id] || SPECIES_ATLAS_MAP.harakeke;
  if (spec.mode === "ponga") {
    return buildPongaTreeFernGeometry(plant, spec);
  } else {
    return buildCurvedStarGeometry(plant, spec);
  }
}

export { buildPhotorealPlantGeometry, loadBotanicalAtlases };
