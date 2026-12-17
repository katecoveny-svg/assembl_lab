// The living aquarium: Kate Hudson's Iwagumi nature aquarium (ADA 120P, 120 x 50 x 50 cm), modelled in code.
// Ported from her 7 Dec 2026 file (amano_nature_aquarium_120p, "Amano Nature Aquarium — 120P | assembl.") with as little
// change as possible: the scene, plants, stones, fish and boids are hers. Changes for the lab: a stale duplicate
// createFinGeo removed (it stopped the page loading), the GLB importer and recorder dropped, a moonlight state added
// beside her dusk, the water's unused 'reflectivity' (three.js warned) dropped, and the module exports its builders
// so /aquarium/app.js can run it.
import * as THREE from 'three/webgpu';
import {
  Fn, uniform, uv, positionLocal, positionWorld, normalWorld, modelPosition,
  cameraPosition, vec2, vec3, float, sin, cos, dot, mix, clamp, smoothstep,
  pow, abs, length, normalize, max, exp, varying, transformNormalToView, texture
} from 'three/tsl';

// =========================================================================
// 1. CONSTANTS, STATE & SHARED TSL UNIFORMS (ADA 120P: 1.20m x 0.50m x 0.50m)
// =========================================================================
const TANK = { W: 1.20, H: 0.50, D: 0.50, WATER_Y: 0.46 };
const STATE = { dusk: false, species: 'rummynose', camPreset: 'iwagumi', elapsed: 0 };

const uTime = uniform(0.0);
const uFlow = uniform(1.0);
const uCaustics = uniform(1.25);
const uRippleCenter = uniform(new THREE.Vector2(0.0, 0.0));
const uRippleTime = uniform(-10.0);
const uSunTint = uniform(new THREE.Color(0xfffaf0));
const uDuskMix = uniform(0.0);
const uMoonMix = uniform(0.0);   // lab: moonlight, on top of dusk

function clampVal(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth 3D value noise for rock sculpting & textures
function hash3(x, y, z) {
  let h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}
function smoothNoise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const lerp = (a, b, t) => a + (b - a) * t;
  return lerp(
    lerp(
      lerp(hash3(ix, iy, iz), hash3(ix + 1, iy, iz), ux),
      lerp(hash3(ix, iy + 1, iz), hash3(ix + 1, iy + 1, iz), ux),
      uy
    ),
    lerp(
      lerp(hash3(ix, iy, iz + 1), hash3(ix + 1, iy, iz + 1), ux),
      lerp(hash3(ix, iy + 1, iz + 1), hash3(ix + 1, iy + 1, iz + 1), ux),
      uy
    ),
    uz
  );
}
function fbmRidged3D(x, y, z, octaves = 4) {
  let sum = 0, amp = 0.5, freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    const n = smoothNoise3(x * freq, y * freq, z * freq) * 2.0 - 1.0;
    const r = 1.0 - Math.abs(n);
    sum += r * r * amp;
    freq *= 2.05;
    amp *= 0.48;
  }
  return sum;
}

// =========================================================================
// 2. DARK VOLCANIC AQUA SOIL HEIGHTFIELD
// =========================================================================
function getSubstrateHeight(x, z) {
  const nz = z / (TANK.D * 0.5); // -1 back, +1 front
  const dx1 = (x + 0.14) / 0.34, dz1 = (z + 0.03) / 0.24;
  const m1 = Math.exp(-(dx1 * dx1 + dz1 * dz1)) * 0.082;

  const dx2 = (x + 0.44) / 0.23, dz2 = (z + 0.02) / 0.21;
  const m2 = Math.exp(-(dx2 * dx2 + dz2 * dz2)) * 0.054;

  const dx3 = (x - 0.42) / 0.26, dz3 = (z + 0.06) / 0.22;
  const m3 = Math.exp(-(dx3 * dx3 + dz3 * dz3)) * 0.062;

  const rearSlope = Math.max(0, -nz) * 0.056;
  const micro = Math.sin(x * 18.0 + z * 12.0) * 0.0022;
  return 0.044 + m1 + m2 + m3 + rearSlope + micro;
}

// =========================================================================
// 3. DUAL-LAYERED REAL-TIME UNDERWATER CAUSTICS (PURE TSL)
// =========================================================================
const computeCaustics = Fn(([worldPos]) => {
  const t = uTime.mul(1.0).mul(uFlow);
  const p1 = worldPos.xz.mul(14.0);
  const w1 = sin(p1.x.mul(1.25).add(t.mul(1.1)).add(cos(p1.y.mul(1.15).sub(t.mul(0.8)))));
  const w2 = cos(p1.y.mul(1.4).sub(t.mul(0.95)).add(sin(p1.x.mul(1.05).add(t.mul(0.75)))));
  const c1 = pow(abs(w1.add(w2)).mul(0.5), float(4.2));

  const p2 = worldPos.xz.mul(23.0).add(vec2(t.mul(0.75), t.mul(-0.55)));
  const w3 = sin(p2.x.mul(1.1).sub(p2.y.mul(0.9)).add(sin(p2.y.mul(1.25).add(t))));
  const w4 = cos(p2.x.mul(0.85).add(p2.y.mul(1.3)).sub(cos(p2.x.mul(1.15).sub(t.mul(1.15)))));
  const c2 = pow(abs(w3.add(w4)).mul(0.5), float(4.8));

  const depth = clamp(float(TANK.WATER_Y).sub(worldPos.y), float(0.0), float(0.5));
  const fade = smoothstep(float(0.0), float(0.025), depth).mul(exp(depth.mul(-1.35)));
  return c1.mul(0.65).add(c2.mul(0.55)).mul(fade).mul(uCaustics);
});

// =========================================================================
// 4. PROCEDURAL PBR CANVASTEXTURES (SEIRYU STONE, AQUA SOIL, LEAVES, FISH)
// =========================================================================

// 4A. 1024x1024 Wet Seiryu Stone PBR Set (Albedo + Bump + Roughness)
function createSeiryuPBRTextures() {
  const S = 1024;
  const albC = document.createElement('canvas'); albC.width = albC.height = S;
  const bmpC = document.createElement('canvas'); bmpC.width = bmpC.height = S;
  const rghC = document.createElement('canvas'); rghC.width = rghC.height = S;

  const aCtx = albC.getContext('2d');
  const bCtx = bmpC.getContext('2d');
  const rCtx = rghC.getContext('2d');

  const aImg = aCtx.createImageData(S, S);
  const bImg = bCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);
  const aD = aImg.data, bD = bImg.data, rD = rImg.data;

  for (let y = 0; y < S; y++) {
    const ny = y / S;
    for (let x = 0; x < S; x++) {
      const nx = x / S;
      // Tileable periodic coordinates
      const ax = nx * Math.PI * 2, ay = ny * Math.PI * 2;
      const sx = Math.cos(ax) * 2.2, cx = Math.sin(ax) * 2.2;
      const sy = Math.cos(ay) * 2.2, cy = Math.sin(ay) * 2.2;

      // Multi-scale sedimentary layering & mineral pitting
      const macro = smoothNoise3(sx * 1.1 + 3.1, sy * 1.8 + 1.4, cx * 1.1 + cy * 1.1);
      const strata = smoothNoise3(sx * 0.9, ny * 18.0 + macro * 2.4, cx * 0.9);
      const grain = smoothNoise3(nx * 46.0, ny * 46.0, 2.7);
      const micro = hash3(x * 0.73, y * 0.91, 1.3);

      // Base wet charcoal-slate (#1e2428 to #3b444b)
      const tone = macro * 0.48 + strata * 0.32 + grain * 0.14 + micro * 0.06;
      let r = 26 + tone * 38;
      let g = 32 + tone * 44;
      let b = 36 + tone * 48;

      // Subtle dark crevice occlusion
      const crevice = Math.max(0, 0.36 - strata) * 2.2;
      r -= crevice * 18; g -= crevice * 20; b -= crevice * 22;

      // Subtle dark olive moss in lower third of UV
      const mossZone = Math.max(0, (ny - 0.66) / 0.34);
      const mossNoise = smoothNoise3(nx * 14.0, ny * 14.0, 9.2);
      const moss = mossZone * Math.max(0, mossNoise - 0.42) * 1.5;
      if (moss > 0) {
        const m = Math.min(0.65, moss);
        r = r * (1 - m) + 28 * m;
        g = g * (1 - m) + 56 * m;
        b = b * (1 - m) + 24 * m;
      }

      const idx = (y * S + x) * 4;
      aD[idx]     = clampVal(r, 12, 240);
      aD[idx + 1] = clampVal(g, 14, 240);
      aD[idx + 2] = clampVal(b, 16, 240);
      aD[idx + 3] = 255;

      const hVal = clampVal((strata * 0.55 + grain * 0.30 + micro * 0.15) * 255, 0, 255);
      bD[idx] = bD[idx + 1] = bD[idx + 2] = hVal; bD[idx + 3] = 255;

      // Wet stone roughness: 0.48..0.78
      const rVal = clampVal((0.50 + (1.0 - strata) * 0.24 + micro * 0.08) * 255, 110, 225);
      rD[idx] = rD[idx + 1] = rD[idx + 2] = rVal; rD[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Draw ultra-fine, hair-thin irregular diagonal calcite veins (1-2px wide, NEVER thick stripes)
  const rand = mulberry32(4207);
  for (let v = 0; v < 26; v++) {
    let vx = rand() * S;
    let vy = rand() * S;
    const angle = (rand() > 0.35 ? 0.55 : -0.65) + (rand() - 0.5) * 0.45;
    const steps = 45 + Math.floor(rand() * 80);
    const width = 0.6 + rand() * 1.1;
    const alpha = 0.22 + rand() * 0.38;

    aCtx.beginPath();
    aCtx.moveTo(vx, vy);
    bCtx.beginPath();
    bCtx.moveTo(vx, vy);
    for (let s = 0; s < steps; s++) {
      const jitter = (rand() - 0.5) * 0.55;
      vx += Math.cos(angle + jitter) * 5.0;
      vy += Math.sin(angle + jitter) * 5.0;
      aCtx.lineTo(vx, vy);
      bCtx.lineTo(vx, vy);
    }
    aCtx.strokeStyle = `rgba(218, 226, 230, ${alpha.toFixed(2)})`;
    aCtx.lineWidth = width;
    aCtx.stroke();

    bCtx.strokeStyle = `rgba(245, 245, 245, ${(alpha * 0.8).toFixed(2)})`;
    bCtx.lineWidth = width + 0.5;
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bmpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(rghC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap, roughnessMap };
}

// 4B. 512x512 Granular Dark Volcanic ADA Aqua Soil Texture
function createAquaSoilTextures() {
  const S = 512;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const b = document.createElement('canvas'); b.width = b.height = S;
  const ctx = c.getContext('2d'), bCtx = b.getContext('2d');
  ctx.fillStyle = '#141210'; ctx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#303030'; bCtx.fillRect(0, 0, S, S);

  const rand = mulberry32(8812);
  for (let i = 0; i < 6500; i++) {
    const x = rand() * S, y = rand() * S;
    const rad = 1.4 + rand() * 2.8;
    const shade = Math.floor(18 + rand() * 26);
    ctx.fillStyle = `rgb(${shade + 4}, ${shade + 1}, ${shade - 2})`;
    ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();

    const bh = Math.floor(90 + rand() * 155);
    bCtx.fillStyle = `rgb(${bh},${bh},${bh})`;
    bCtx.beginPath(); bCtx.arc(x, y, rad, 0, Math.PI * 2); bCtx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(5, 2.5);

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(5, 2.5);

  return { map, bumpMap };
}

// 4C. 512x512 Procedural Veined Aquatic Leaf Texture (Alpha Cutout)
function createVeinedLeafTexture(baseHex, midHex, tipHex, veinHex, pointed = true) {
  const S = 512;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);

  const grad = ctx.createLinearGradient(0, S, 0, 0);
  grad.addColorStop(0.0, baseHex);
  grad.addColorStop(0.55, midHex);
  grad.addColorStop(1.0, tipHex);

  ctx.save();
  ctx.beginPath();
  if (pointed) {
    // Lanceolate pointed leaf (Rotala / Alternanthera)
    ctx.moveTo(S * 0.5, S * 0.96);
    ctx.bezierCurveTo(S * 0.14, S * 0.72, S * 0.12, S * 0.28, S * 0.5, S * 0.04);
    ctx.bezierCurveTo(S * 0.88, S * 0.28, S * 0.86, S * 0.72, S * 0.5, S * 0.96);
  } else {
    // Rounded obovate leaf (Monte Carlo)
    ctx.moveTo(S * 0.5, S * 0.94);
    ctx.bezierCurveTo(S * 0.08, S * 0.78, S * 0.06, S * 0.12, S * 0.5, S * 0.08);
    ctx.bezierCurveTo(S * 0.94, S * 0.12, S * 0.92, S * 0.78, S * 0.5, S * 0.94);
  }
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.clip();

  // Subtle organic pigment variation
  const rand = mulberry32(pointed ? 1031 : 2049);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)';
    ctx.beginPath();
    ctx.arc(rand() * S, rand() * S, 18 + rand() * 36, 0, Math.PI * 2);
    ctx.fill();
  }

  // Central midrib & lateral veins
  ctx.strokeStyle = veinHex;
  ctx.lineCap = 'round';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(S * 0.5, S * 0.95);
  ctx.lineTo(S * 0.5, S * 0.09);
  ctx.stroke();

  ctx.lineWidth = 2.0;
  for (let i = 1; i <= 7; i++) {
    const y = S * (0.86 - i * 0.105);
    const span = S * (0.34 - Math.abs(i - 3.5) * 0.055);
    ctx.beginPath();
    ctx.moveTo(S * 0.5, y);
    ctx.quadraticCurveTo(S * 0.5 - span * 0.5, y - 14, S * 0.5 - span, y - 42);
    ctx.moveTo(S * 0.5, y);
    ctx.quadraticCurveTo(S * 0.5 + span * 0.5, y - 14, S * 0.5 + span, y - 42);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// 4D. 1024x512 Procedural Cycloid-Scale Fish Body & Rayed Fin Textures
function createFishTextures(speciesId) {
  const W = 1024, H = 512;
  const albC = document.createElement('canvas'); albC.width = W; albC.height = H;
  const bmpC = document.createElement('canvas'); bmpC.width = W; bmpC.height = H;
  const rghC = document.createElement('canvas'); rghC.width = W; rghC.height = H;
  const aCtx = albC.getContext('2d');
  const bCtx = bmpC.getContext('2d');
  const rCtx = rghC.getContext('2d');

  // UV convention on lofted body:
  // u = 0 (tail peduncle, x=0) -> u = 1 (snout tip, x=W)
  // v = 0..1 wraps around circumference: v=0 & v=1 is belly, v=0.5 is dorsal back, v=0.25 & v=0.75 are flanks!
  // We paint symmetrically around v=0.5 (dorsal) and v=0/1 (belly).

  // Base roughness & bump
  bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#383838'; rCtx.fillRect(0, 0, W, H); // glossy wet scales (~0.22 roughness)

  // Helper to paint vertical gradient symmetrical around dorsal (y=H/2) and belly (y=0, H)
  function fillBodyGradient(bellyCol, flankCol, dorsalCol) {
    const g = aCtx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0.00, bellyCol);
    g.addColorStop(0.24, flankCol);
    g.addColorStop(0.50, dorsalCol);
    g.addColorStop(0.76, flankCol);
    g.addColorStop(1.00, bellyCol);
    aCtx.fillStyle = g;
    aCtx.fillRect(0, 0, W, H);
  }

  if (speciesId === 'rummynose') {
    // Translucent pearl-silver flanks, subtle olive-grey dorsal, vivid ruby-crimson head/snout
    fillBodyGradient('#dbd3c2', '#a9babe', '#424c42');
    // Subtle iridescent lateral sheen band
    aCtx.fillStyle = 'rgba(215, 245, 240, 0.19)';
    aCtx.fillRect(0, H * 0.18, W * 0.78, H * 0.14);
    aCtx.fillRect(0, H * 0.68, W * 0.78, H * 0.14);
    // Vivid ruby-crimson head & snout (u: 0.76..1.0)
    const headG = aCtx.createLinearGradient(W * 0.70, 0, W * 0.86, 0);
    headG.addColorStop(0.0, 'rgba(212, 16, 26, 0.0)');
    headG.addColorStop(0.45, 'rgba(180, 45, 31, 0.72)');
    headG.addColorStop(1.0, 'rgba(133, 24, 16, 0.95)');
    aCtx.fillStyle = headG;
    aCtx.fillRect(W * 0.68, 0, W * 0.32, H);
  } else if (speciesId === 'cardinal') {
    // Deep metallic scarlet belly + electric neon cyan-blue lateral stripe + dark olive back
    fillBodyGradient('#d6111e', '#d6111e', '#263433');
    // Electric neon-cyan upper lateral stripe
    const paintStripe = (yCenter) => {
      const sg = aCtx.createLinearGradient(0, yCenter - 38, 0, yCenter + 38);
      sg.addColorStop(0.0, 'rgba(0, 212, 255, 0.0)');
      sg.addColorStop(0.3, 'rgba(0, 224, 255, 1.0)');
      sg.addColorStop(0.7, 'rgba(0, 195, 255, 1.0)');
      sg.addColorStop(1.0, 'rgba(0, 180, 255, 0.0)');
      aCtx.fillStyle = sg;
      aCtx.fillRect(W * 0.05, yCenter - 38, W * 0.93, 76);
    };
    paintStripe(H * 0.34);
    paintStripe(H * 0.66);
  } else if (speciesId === 'oranda') {
    // Pearlescent nacre base + organic calico red-orange & sumi ink marbling
    fillBodyGradient('#eef2f6', '#e6ecf2', '#dce4ec');
    const rand = mulberry32(5519);
    // Organic red-orange blotches
    for (let i = 0; i < 36; i++) {
      const bx = rand() * W;
      const by = rand() * H;
      const rx = 40 + rand() * 95;
      const ry = 28 + rand() * 68;
      const rg = aCtx.createRadialGradient(bx, by, rx * 0.15, bx, by, rx);
      rg.addColorStop(0.0, 'rgba(232, 68, 16, 0.95)');
      rg.addColorStop(0.75, 'rgba(220, 56, 12, 0.85)');
      rg.addColorStop(1.0, 'rgba(220, 56, 12, 0.0)');
      aCtx.fillStyle = rg;
      aCtx.beginPath();
      aCtx.ellipse(bx, by, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      aCtx.fill();
    }
    // Rich sumi-ink black calico speckles
    for (let i = 0; i < 28; i++) {
      const bx = rand() * W * 0.88;
      const by = rand() * H;
      const rx = 14 + rand() * 38;
      const ry = 12 + rand() * 28;
      aCtx.fillStyle = 'rgba(18, 20, 26, 0.88)';
      aCtx.beginPath();
      aCtx.ellipse(bx, by, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      aCtx.fill();
    }
    // Warm vermilion raspberry wen crown at snout
    const wenG = aCtx.createLinearGradient(W * 0.78, 0, W * 0.95, 0);
    wenG.addColorStop(0.0, 'rgba(235, 62, 18, 0.0)');
    wenG.addColorStop(0.5, 'rgba(235, 62, 18, 0.92)');
    wenG.addColorStop(1.0, 'rgba(218, 48, 14, 1.0)');
    aCtx.fillStyle = wenG;
    aCtx.fillRect(W * 0.76, 0, W * 0.24, H);
  } else {
    // Tāmure / NZ Snapper: silvery-white belly, coppery rose-silver flanks, electric-blue dorsal speckles
    fillBodyGradient('#e8ecef', '#d9b5a6', '#b85a42');
    const rand = mulberry32(7731);
    for (let i = 0; i < 160; i++) {
      const sx = W * (0.12 + rand() * 0.68);
      const sy = H * (0.34 + rand() * 0.32);
      aCtx.fillStyle = 'rgba(56, 178, 255, 0.85)';
      aCtx.beginPath();
      aCtx.arc(sx, sy, 2.2 + rand() * 2.5, 0, Math.PI * 2);
      aCtx.fill();
    }
  }

  // Draw individually overlapping cycloid scales across body (u: 0.02..0.76)
  const scaleW = speciesId === 'tamure' ? 22 : 18;
  const scaleH = speciesId === 'tamure' ? 20 : 16;
  aCtx.lineWidth = 1.2;
  bCtx.lineWidth = 1.6;
  for (let row = -1; row <= Math.ceil(H / scaleH) + 1; row++) {
    const y = row * scaleH;
    const xOff = (row % 2) * (scaleW * 0.5);
    for (let col = 0; col < Math.floor((W * 0.76) / scaleW); col++) {
      const x = col * scaleW + xOff;
      // Albedo subtle scale rim & highlight
      aCtx.strokeStyle = 'rgba(20, 28, 34, 0.16)';
      aCtx.beginPath();
      aCtx.arc(x, y, scaleH * 0.54, -Math.PI * 0.45, Math.PI * 0.45);
      aCtx.stroke();

      aCtx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      aCtx.beginPath();
      aCtx.arc(x - 1.5, y, scaleH * 0.48, -Math.PI * 0.38, Math.PI * 0.38);
      aCtx.stroke();

      // Bump map raised scale arc
      bCtx.strokeStyle = 'rgba(235, 235, 235, 0.42)';
      bCtx.beginPath();
      bCtx.arc(x, y, scaleH * 0.52, -Math.PI * 0.44, Math.PI * 0.44);
      bCtx.stroke();
    }
  }

  // Sporadic reflective platelets, pigment around the lateral line and a tapered jaw.
  const fleck = mulberry32(7091);
  for (const side of [-1,1]) {
    aCtx.save(); aCtx.translate(0,H*.5); aCtx.scale(1,side); aCtx.translate(0,-H*.25);
    for (let i = 0; i < 3100; i++) {
      const x = fleck() * W, y = (fleck()-.5) * H * .45;
      const light = fleck() > .62;
      aCtx.fillStyle = light ? 'rgba(252,244,196,.27)' : 'rgba(24,26,22,.18)';
      aCtx.fillRect(x,y,1 + fleck()*3,.5 + fleck()*2);
      rCtx.fillStyle = light ? '#202020' : '#888888';
      rCtx.fillRect(x,H*.5 + side*(y-H*.25),5,3);
    }
    aCtx.beginPath(); aCtx.moveTo(W*.91,-H*.058);
    aCtx.quadraticCurveTo(W*.98,-H*.05,W,-H*.013);
    aCtx.strokeStyle = 'rgba(40,18,16,.75)'; aCtx.lineWidth=5; aCtx.stroke();
    aCtx.restore();
  }

  // Operculum gill-plate curve at u ~ 0.75
  aCtx.strokeStyle = 'rgba(18, 24, 28, 0.45)';
  aCtx.lineWidth = 3.5;
  bCtx.strokeStyle = 'rgba(30, 30, 30, 0.85)';
  bCtx.lineWidth = 4.5;
  [0.25, 0.75].forEach((vy) => {
    aCtx.beginPath();
    aCtx.arc(W * 0.77, H * vy, H * 0.13, Math.PI * 0.65, Math.PI * 1.35);
    aCtx.stroke();
    bCtx.beginPath();
    bCtx.arc(W * 0.77, H * vy, H * 0.13, Math.PI * 0.65, Math.PI * 1.35);
    bCtx.stroke();
  });

  // Faint lateral line along flanks
  aCtx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  aCtx.lineWidth = 1.8;
  [0.27, 0.73].forEach((vy) => {
    aCtx.beginPath();
    aCtx.moveTo(W * 0.04, H * vy);
    aCtx.quadraticCurveTo(W * 0.42, H * (vy + (vy < 0.5 ? 0.025 : -0.025)), W * 0.74, H * vy);
    aCtx.stroke();
  });

  // Tail fin texture (512x512) with rayed striations & species pattern
  const tC = document.createElement('canvas'); tC.width = tC.height = 512;
  const tCtx = tC.getContext('2d');
  tCtx.clearRect(0, 0, 512, 512);

  if (speciesId === 'rummynose') {
    // Crisp jet-black & pure-white horizontal stripes on the forked tail
    tCtx.fillStyle = 'rgba(246, 250, 252, 0.90)';
    tCtx.fillRect(0, 0, 512, 512);
    tCtx.fillStyle = 'rgba(12, 14, 18, 0.96)';
    // 3 crisp horizontal bars (upper lobe, center fork, lower lobe)
    tCtx.fillRect(0, 86, 512, 56);
    tCtx.fillRect(0, 226, 512, 60);
    tCtx.fillRect(0, 370, 512, 56);
  } else if (speciesId === 'oranda') {
    // Flowing translucent pearlescent veil tail with delicate calico tips
    const tg = tCtx.createLinearGradient(512, 0, 0, 0);
    tg.addColorStop(0.0, 'rgba(245, 248, 252, 0.78)');
    tg.addColorStop(0.55, 'rgba(240, 245, 250, 0.52)');
    tg.addColorStop(1.0, 'rgba(235, 242, 248, 0.24)');
    tCtx.fillStyle = tg;
    tCtx.fillRect(0, 0, 512, 512);
    // Subtle orange calico streaks
    tCtx.fillStyle = 'rgba(230, 72, 18, 0.48)';
    tCtx.fillRect(80, 70, 260, 95);
    tCtx.fillRect(110, 330, 240, 100);
  } else if (speciesId === 'tamure') {
    const tg = tCtx.createLinearGradient(512, 0, 0, 0);
    tg.addColorStop(0.0, 'rgba(210, 92, 62, 0.85)');
    tg.addColorStop(1.0, 'rgba(182, 58, 38, 0.62)');
    tCtx.fillStyle = tg;
    tCtx.fillRect(0, 0, 512, 512);
  } else {
    // Cardinal translucent glass-like tail
    tCtx.fillStyle = 'rgba(218, 242, 250, 0.36)';
    tCtx.fillRect(0, 0, 512, 512);
  }

  // Fine radiating fin rays on tail
  tCtx.strokeStyle = speciesId === 'rummynose' ? 'rgba(180, 195, 200, 0.24)' : 'rgba(255, 255, 255, 0.32)';
  tCtx.lineWidth = 2.0;
  for (let i = 0; i < 24; i++) {
    const yEnd = (i / 23) * 512;
    tCtx.beginPath();
    tCtx.moveTo(512, 256);
    tCtx.lineTo(0, yEnd);
    tCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(bmpC);
  const roughnessMap = new THREE.CanvasTexture(rghC);
  const tailMap = new THREE.CanvasTexture(tC);
  tailMap.colorSpace = THREE.SRGBColorSpace;

  return { map, bumpMap, roughnessMap, tailMap };
}

// =========================================================================
// 5. PROCEDURAL 256x128 FLOAT32 HDR GALLERY STUDIO ENVIRONMENT
// =========================================================================
function createStudioEnvironment(renderer) {
  const width = 256, height = 128;
  const data = new Float32Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const theta = (y / (height - 1)) * Math.PI;
    const cosT = Math.cos(theta), sinT = Math.sin(theta);
    for (let x = 0; x < width; x++) {
      const phi = (x / (width - 1)) * Math.PI * 2.0;
      let r = 0.06, g = 0.08, b = 0.10;
      if (cosT > 0.78) {
        const strip = Math.pow((cosT - 0.78) / 0.22, 2.0);
        const boost = strip * (5.5 + 3.2 * Math.cos(phi * 2.0));
        r += boost * 1.02; g += boost * 1.00; b += boost * 0.96;
      } else if (cosT < -0.2) {
        const bnc = Math.pow(-cosT, 1.5) * 0.10;
        r += bnc * 0.45; g += bnc * 0.85; b += bnc * 0.88;
      }
      const idx = (y * width + x) * 4;
      data[idx] = r; data[idx + 1] = g; data[idx + 2] = b; data[idx + 3] = 1.0;
    }
  }
  const envTex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  envTex.needsUpdate = true;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromEquirectangular(envTex);
  envTex.dispose();
  pmrem.dispose();
  return envRT.texture;
}

// =========================================================================
// 6. RIMLESS 120P TANK, ADA LIGHTSCREEN, CABINET & OVERHEAD PENDANT
// =========================================================================
function buildTankAndStudio(scene) {
  const group = new THREE.Group();
  const halfW = TANK.W * 0.5, halfH = TANK.H * 0.5, halfD = TANK.D * 0.5;

  // Matte charcoal architectural cabinet stand
  const cabMat = new THREE.MeshStandardNodeMaterial({ color: 0x121518, roughness: 0.85, metalness: 0.05 });
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(TANK.W + 0.004, 0.86, TANK.D + 0.004), cabMat);
  cabinet.position.y = -0.43;
  cabinet.receiveShadow = true;
  group.add(cabinet);

  // Slim brushed-aluminum ADA Solar RGB overhead pendant
  const aluMat = new THREE.MeshStandardNodeMaterial({ color: 0x9aa2a8, roughness: 0.30, metalness: 0.82 });
  const pendant = new THREE.Mesh(new THREE.BoxGeometry(TANK.W * 0.88, 0.018, 0.14), aluMat);
  pendant.position.set(0, TANK.H + 0.22, 0.0);
  group.add(pendant);

  const ledMat = new THREE.MeshBasicNodeMaterial({ color: 0xfff8ec });
  const ledStrip = new THREE.Mesh(new THREE.PlaneGeometry(TANK.W * 0.84, 0.11), ledMat);
  ledStrip.rotation.x = Math.PI / 2;
  ledStrip.position.set(0, TANK.H + 0.21, 0.0);
  group.add(ledStrip);

  // Thin stainless suspension cables
  const wireGeo = new THREE.CylinderGeometry(0.0012, 0.0012, 0.70, 6);
  [-0.44, 0.44].forEach((wx) => {
    const w = new THREE.Mesh(wireGeo, aluMat);
    w.position.set(wx, TANK.H + 0.57, 0);
    group.add(w);
  });

  // Backlit foliage through the frosted rear screen
  const screenMat = new THREE.MeshBasicNodeMaterial();
  screenMat.colorNode = Fn(() => {
    const t = uv().y;
    const dayBot = vec3(0.038, 0.093, 0.082);
    const dayTop = vec3(0.48, 0.61, 0.49);
    const duskBot = vec3(0.07, 0.13, 0.18);
    const duskTop = vec3(0.18, 0.30, 0.39);
    const moonBot = vec3(0.012, 0.022, 0.050);
    const moonTop = vec3(0.050, 0.085, 0.160);
    const bot = mix(mix(dayBot, duskBot, uDuskMix), moonBot, uMoonMix);
    const top = mix(mix(dayTop, duskTop, uDuskMix), moonTop, uMoonMix);
    const vx = abs(uv().x.sub(0.5)).mul(2.0);
    const vig = float(1.0).sub(pow(vx, float(2.2)).mul(0.14));
    const x = uv().x.add(t.mul(0.12));
    const shade = sin(x.mul(25).add(cos(t.mul(9)))).add(cos(x.mul(51).sub(t.mul(8))));
    const canopy = smoothstep(float(-1.3), float(1.6), shade.add(sin(x.mul(83).add(t.mul(15))).mul(0.55)));
    // A narrow band of downwelling light drifts under the surface.
    // The rays soften into shade at the substrate and stop at the waterline.
    const phase = uTime.mul(.48).mul(uFlow);
    const ray = x.mul(38).add(sin(x.mul(15).sub(phase)).mul(1.8));
    const shaft = smoothstep(.18,1.38,cos(ray.add(phase)).add(sin(ray.mul(2.65).sub(phase)).mul(.42)));
    const depth = smoothstep(.06,.9,t).mul(float(1).sub(smoothstep(.90,.924,t)));
    const light = canopy.mul(.35).add(.46).add(shaft.mul(depth).mul(.36)).mul(vig);

    return mix(bot, top, smoothstep(float(0.04), float(0.94), t)).mul(light);
  })();

  const backScreen = new THREE.Mesh(new THREE.PlaneGeometry(TANK.W - 0.004, TANK.H - 0.004), screenMat);
  backScreen.position.set(0, halfH, -halfD - 0.002);
  group.add(backScreen);

  // NO milky front glass plane! Keep viewing pane 100% crystal-clear.
  // Only crisp thin low-iron optic-white glass edge bevels & silicone seams at the perimeter.
  const edgeMat = new THREE.MeshPhysicalNodeMaterial({
    color: 0x8cc8be, roughness: 0.08, transparent: true, opacity: 0.48, clearcoat: 1.0
  });
  const eT = 0.0032;
  const addEdge = (w, h, d, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), edgeMat);
    m.position.set(x, y, z);
    group.add(m);
  };
  addEdge(TANK.W, eT, eT, 0, TANK.H, halfD);
  addEdge(TANK.W, eT, eT, 0, TANK.H, -halfD);
  addEdge(eT, eT, TANK.D, -halfW, TANK.H, 0);
  addEdge(eT, eT, TANK.D, halfW, TANK.H, 0);
  addEdge(eT, TANK.H, eT, -halfW, halfH, halfD);
  addEdge(eT, TANK.H, eT, halfW, halfH, halfD);
  addEdge(eT, TANK.H, eT, -halfW, halfH, -halfD);
  addEdge(eT, TANK.H, eT, halfW, halfH, -halfD);

  // Crisp water-line meniscus along front & side glass edges
  const meniscusMat = new THREE.MeshBasicNodeMaterial({ color: 0xbfe6e4, transparent: true, opacity: 0.45 });
  const mFront = new THREE.Mesh(new THREE.BoxGeometry(TANK.W - 0.004, 0.0022, 0.0022), meniscusMat);
  mFront.position.set(0, TANK.WATER_Y, halfD - 0.001);
  group.add(mFront);

  // Sleek Glass CO2 Diffuser in back-left corner
  const diffGlassMat = new THREE.MeshPhysicalNodeMaterial({
    color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.45, clearcoat: 1.0
  });
  const diffCup = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.011, 0.022, 18), diffGlassMat);
  diffCup.position.set(-halfW + 0.04, 0.11, -halfD + 0.055);
  group.add(diffCup);

  const ceramicDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.011, 0.004, 18),
    new THREE.MeshStandardNodeMaterial({ color: 0xe6e8e6, roughness: 0.85 })
  );
  ceramicDisc.position.set(-halfW + 0.04, 0.12, -halfD + 0.055);
  group.add(ceramicDisc);

  const diffTube = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.36, 10), diffGlassMat);
  diffTube.position.set(-halfW + 0.026, 0.29, -halfD + 0.055);
  group.add(diffTube);

  scene.add(group);
  return { group, ledMat, cabinet };
}

// =========================================================================
// 7. DARK VOLCANIC AQUA SOIL & 5 SMOOTH PHOTOREALISTIC SEIRYU STONES
// =========================================================================
const hardscapeColliders = [];

function buildSubstrate(scene) {
  const { map, bumpMap } = createAquaSoilTextures();
  const geo = new THREE.PlaneGeometry(TANK.W - 0.006, TANK.D - 0.006, 96, 44);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, getSubstrateHeight(pos.getX(i), pos.getZ(i)));
  }
  geo.computeVertexNormals();

  const subMat = new THREE.MeshStandardNodeMaterial({
    map,
    bumpMap,
    bumpScale: 0.008,
    roughness: 0.94,
    metalness: 0.0
  });
  // Subtle moss-green-tinted volcanic Aqua Soil under foreground/midground carpet
  subMat.colorNode = Fn(() => {
    const wp = positionWorld;
    const mossPatch = smoothstep(float(-0.14), float(0.18), wp.z)
      .mul(sin(wp.x.mul(11.0)).mul(cos(wp.z.mul(13.0))).mul(0.25).add(0.75));
    // colorNode replaces the standard map path. Recover the actual soil
    // aggregate, at the same UV scale as the existing relief map.
    const soilBase = texture(map).rgb.mul(2.7).add(vec3(.016,.014,.012));
    const mossTint = vec3(0.042, 0.082, 0.035);
    return mix(soilBase, mossTint, mossPatch.mul(0.55));
  })();
  subMat.emissiveNode = Fn(() => {
    const caust = computeCaustics(positionWorld);
    return uSunTint.mul(caust).mul(0.22);
  })();

  const mesh = new THREE.Mesh(geo, subMat);
  mesh.receiveShadow = true;
  scene.add(mesh);

  // Solid dark soil base block flush to tank bottom so zero gaps ever appear
  const skirtMat = new THREE.MeshStandardNodeMaterial({ color: 0x100e0d, roughness: 0.96 });
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(TANK.W - 0.008, 0.046, TANK.D - 0.008), skirtMat);
  skirt.position.y = 0.023;
  scene.add(skirt);
}

// One mesh for the twisted crown and all rootlets, with continuous grain around bends.
function buildDriftwood(scene) {
  const rand = mulberry32(9164), pos = [], colours = [], uv = [], indices = [];
  const bark = document.createElement('canvas');
  bark.width = 512; bark.height = 1024;
  const c = bark.getContext('2d');
  c.fillStyle = '#76523c'; c.fillRect(0, 0, 512, 1024);
  for (let j = 0; j < 3500; j++) {
    const x = rand() * 512, y = rand() * 1260 - 236, len = 8 + rand() ** 2 * 350;
    c.lineWidth = .45 + 5 * rand() ** 5;
    c.strokeStyle = rand() < .58 ? 'rgba(27,16,11,.28)' : 'rgba(209,156,102,.27)';
    c.beginPath();
    for (let i = 0; i <= 30; i++) {
      const v = y + len * i / 30;
      c.lineTo(x + 4 * Math.sin(.031 * v + .04 * x) + 11 * Math.sin(.008 * v) + rand(), v);
    }
    c.stroke();
  }
  const map = new THREE.CanvasTexture(bark);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const bumpMap = new THREE.CanvasTexture(bark);
  const material = new THREE.MeshStandardNodeMaterial({map, bumpMap, bumpScale:.0011, roughness:.85, vertexColors:true, side:THREE.DoubleSide});
  const point = new THREE.Vector3(), tint = new THREE.Color(), algae = new THREE.Color(0x71824b);
  function root(path, radii, steps = 24, sides = 9) {
    const spine = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)));
    const frames = spine.computeFrenetFrames(steps, false);
    const phase = rand() * 6.28;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, centre = spine.getPointAt(t);
      const f = t * (radii.length - 1), k = Math.min(radii.length - 2, Math.floor(f));
      const r = THREE.MathUtils.lerp(radii[k], radii[k + 1], f - k);
      if ((steps > 50 && i % 6 === 0) || (steps <= 50 && centre.y >= .235 && i % 4 === 0)) hardscapeColliders.push({center:centre, radius:r * 1.2, topY:centre.y+r, wood:true});
      for (let j = 0; j <= sides; j++) {
        const angle = j / sides * Math.PI * 2, a = angle + t * 1.6 + .1 * Math.sin(11 * t);
        const groove = Math.sin(angle * 6 + .55 * Math.sin(19 * t) + phase);
        const radius = r * (1 + .17 * Math.cos(angle * 3 + 5 * t) + .12 * groove + .053 * Math.sin(11 * angle + 23 * t));
        point.copy(centre).addScaledVector(frames.normals[i], Math.cos(a) * radius)
          .addScaledVector(frames.binormals[i], Math.sin(a) * radius * .77);
        pos.push(point.x,point.y,point.z);
        uv.push(j / sides, t);
        tint.setHex(0xfff1df).lerp(algae, Math.max(0,point.y-centre.y)*12)
          .multiplyScalar((.75 + groove * .19 + .13 * Math.sin(31 * t + angle)) * Math.min(1,point.y * 8));
        colours.push(tint.r,tint.g,tint.b);
        if (i && j) {
          const d = pos.length / 3 - 1, b = d - sides - 1;
          indices.push(b-1, b, d, b-1, d, d-1);
        }
      }
    }
    return spine;
  }
  const crown = root([[-.064,.112,.124],[.012,.227,.13],[.074,.251,.095],[.173,.245,.11],[.26,.214,.084],[.327,.15,.133],[.406,.091,.153],[.473,.042,.181]],
    [.043,.054,.038,.036,.027,.026,.012,.001],84,32);
  root([[.12,.24,.10],[.149,.272,.082],[.218,.297,.02],[.288,.342,-.014],[.309,.346,-.025]], [.024,.012,.011,.005,.0002]);
  root([[.191,.285,.04],[.229,.305,.034],[.241,.331,.033]], [.008,.004,.0002]);
  root([[.02,.204,.146],[.102,.219,.157],[.146,.194,.153],[.169,.165,.161],[.212,.147,.16]], [.024,.011,.009,.004,.0002]);
  root([[.132,.205,.15],[.184,.195,.159],[.201,.189,.171]], [.006,.003,.0002]);
  root([[.314,.155,.11],[.374,.13,.079],[.428,.114,.041],[.504,.101,.026],[.549,.054,.021]], [.023,.012,.009,.006,.0002]);
  for (let i = 0; i < 15; i++) {
    const base = crown.getPointAt(i < 8 ? rand() * .22 : .75 + rand() * .15);
    const dx = rand() * .16 - .064, z = .151 + rand() * .067;
    const foot = getSubstrateHeight(base.x + dx, z);
    root([base.toArray(),[base.x+.3*dx, .72*base.y+.038, z-.035],[base.x+dx,.5*(base.y+foot),z],[base.x+dx*.96,foot-.009,z+.009]], [.006+rand()*.011,.008,.005,.0004]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours,3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices); g.computeVertexNormals();
  const wood = new THREE.Mesh(g,material);
  wood.castShadow = wood.receiveShadow = true; scene.add(wood);
}

function buildHardscape(scene) {
  hardscapeColliders.length = 0;
  buildDriftwood(scene);
  const seiryuPBR = createSeiryuPBRTextures();
  const stoneMat = new THREE.MeshStandardNodeMaterial({
    map: seiryuPBR.map,
    bumpMap: seiryuPBR.bumpMap,
    bumpScale: 0.018,
    roughnessMap: seiryuPBR.roughnessMap,
    roughness: 0.72,
    metalness: 0.05
  });
  stoneMat.emissiveNode = Fn(() => {
    const wn = normalize(normalWorld);
    const caust = computeCaustics(positionWorld);
    return uSunTint.mul(caust).mul(max(wn.y, float(0.0))).mul(0.42);
  })();

  function createSmoothSeiryuStone(rx, ry, rz, seed, pos, rot) {
    // High-resolution SphereGeometry(1, 96, 72) with smooth vertex normals (ZERO flatShading)
    const geo = new THREE.SphereGeometry(1.0, 96, 72);
    const p = geo.attributes.position;
    const v = new THREE.Vector3();

    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n1 = fbmRidged3D(v.x * 1.35 + seed, v.y * 1.05 + seed * 0.7, v.z * 1.35, 4);
      const strata = Math.sin(v.y * 9.5 + v.x * 3.2 + seed) * 0.032;
      const ridge = Math.abs(Math.sin(v.x * 3.1 - v.z * 2.4 + seed)) * 0.08;
      const disp = 0.72 + n1 * 0.34 + strata + ridge;

      // Asymmetric natural mountain peak taper
      const up = Math.max(0, v.y + 0.35);
      const taper = Math.pow(Math.max(0.16, 1.0 - up * 0.54), 0.80);

      p.setXYZ(i, v.x * rx * disp * taper, v.y * ry * disp, v.z * rz * disp * taper);
    }

    geo.rotateX(rot.x);
    geo.rotateY(rot.y);
    geo.rotateZ(rot.z);
    geo.translate(pos.x, pos.y, pos.z);
    // Clamp bottom cleanly inside soil (y >= 0.008) so rock bases are deeply buried and never poke under tank
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) < 0.008) p.setY(i, 0.008);
    }
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, stoneMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    hardscapeColliders.push({
      // A low sphere alone misses the high, tilted peak at spawn.
      bounds: new THREE.Box3().setFromBufferAttribute(p),
      center: pos.clone(),
      radius: Math.max(rx, rz) * 1.05,
      topY: pos.y + ry * 0.90
    });
    return mesh;
  }

  const g = new THREE.Group();
  // 1. Oyaishi — Main peak center-left leaning gently right
  g.add(createSmoothSeiryuStone(
    0.138, 0.275, 0.115, 2.4,
    new THREE.Vector3(-0.14, getSubstrateHeight(-0.14, -0.02) + 0.085, -0.02),
    new THREE.Euler(0.05, 0.30, -0.18)
  ));
  // 2. Fukuishi — Secondary left peak
  g.add(createSmoothSeiryuStone(
    0.120, 0.195, 0.098, 6.1,
    new THREE.Vector3(-0.43, getSubstrateHeight(-0.43, 0.03) + 0.055, 0.03),
    new THREE.Euler(0.06, 0.72, 0.15)
  ));
  // 3. Soeishi — Supporting shoulder stone right of Oyaishi
  g.add(createSmoothSeiryuStone(
    0.085, 0.142, 0.078, 9.8,
    new THREE.Vector3(0.01, getSubstrateHeight(0.01, 0.04) + 0.035, 0.04),
    new THREE.Euler(-0.04, -0.38, 0.16)
  ));
  // 4. Suteishi Left — Foreground accent stone
  g.add(createSmoothSeiryuStone(
    0.066, 0.070, 0.056, 13.5,
    new THREE.Vector3(-0.28, getSubstrateHeight(-0.28, 0.12) + 0.008, 0.12),
    new THREE.Euler(0.08, 0.22, -0.14)
  ));
  // 5. Suteishi Right — Balancing right flank stone
  g.add(createSmoothSeiryuStone(
    0.082, 0.092, 0.068, 17.2,
    new THREE.Vector3(0.28, getSubstrateHeight(0.28, 0.09) + 0.012, 0.09),
    new THREE.Euler(0.06, -0.58, -0.15)
  ));
  scene.add(g);
}

// =========================================================================
// 8. COMPETITION AMANO BOTANICAL FLORA (5 LAYERED 3D SPECIES, ZERO FLAT QUADS)
// =========================================================================
// Merge multiple BufferGeometries keeping strictly 3 attributes (position, normal, uv)
// for Apple Metal WGSL <= 5 vertex buffer compatibility.
function mergeGeos(geos) {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const idx = new Uint32Array(totalIdx);

  let vOff = 0, iOff = 0;
  for (const g of geos) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    const count = p.count;
    pos.set(p.array, vOff * 3);
    norm.set(n.array, vOff * 3);
    uvs.set(u.array, vOff * 2);
    if (g.index) {
      const gi = g.index.array;
      for (let k = 0; k < gi.length; k++) idx[iOff + k] = gi[k] + vOff;
      iOff += gi.length;
    } else {
      for (let k = 0; k < count; k++) idx[iOff + k] = vOff + k;
      iOff += count;
    }
    vOff += count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(idx, 1));
  return merged;
}

function buildAquaticFlora(scene, mobile = false) {
  const rand = mulberry32(99120);
  const dummy = new THREE.Object3D();

  // Sculpted 3D arched, V-folded/cupped botanical leaf (anchored at origin, grows along +Z)
  // uv.y encodes normalized stem height when stamped onto a sprig (or leaf length if standalone)
  function createCurved3DLeaf(length, maxHalfW, archDrop, vFold, segsL = 4, shapeType = 'lanceolate', waveAmp = 0.0) {
    const pos = [], uvs = [], idx = [];
    for (let i = 0; i <= segsL; i++) {
      const t = i / segsL;
      let wFrac;
      if (shapeType === 'round') {
        wFrac = Math.sin(Math.pow(t, 0.72) * Math.PI);
      } else if (shapeType === 'heart') {
        wFrac = Math.sin(Math.pow(t, 0.55) * Math.PI) * (1.0 - t * 0.15);
      } else if (shapeType === 'oval') {
        wFrac = Math.sin(Math.pow(t, 0.80) * Math.PI);
      } else {
        // Lanceolate (Rotala)
        wFrac = Math.sin(Math.pow(t, 0.85) * Math.PI);
      }
      const w = Math.max(0.00015, wFrac * maxHalfW);
      const z = t * length;
      const yArch = Math.sin(t * Math.PI * 0.78) * (archDrop * 0.35) - Math.pow(t, 2.0) * archDrop;
      const wave = waveAmp > 0 ? Math.sin(t * Math.PI * 3.0) * waveAmp * wFrac : 0.0;

      // 3 vertices across width: Left edge, Midrib center, Right edge (creates physical V-fold/cup)
      pos.push(-w, yArch + vFold * wFrac + wave, z);
      pos.push(0,  yArch, z);
      pos.push(w,  yArch + vFold * wFrac - wave, z);
      uvs.push(0.0, t, 0.5, t, 1.0, t);

      if (i < segsL) {
        const r = i * 3, n = (i + 1) * 3;
        idx.push(r, r + 1, n, r + 1, n + 1, n, r + 1, r + 2, n + 1, r + 2, n + 2, n + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  // Gently curving tapered 3D stem anchored at y = 0
  function createCurvedStemGeo(height, rBot, rTop, bendX, bendZ, segsY = 10, radSegs = 5) {
    const pos = [], uvs = [], idx = [];
    for (let i = 0; i <= segsY; i++) {
      const t = i / segsY;
      const y = t * height;
      const cx = Math.sin(t * Math.PI * 0.85) * bendX;
      const cz = Math.sin(t * Math.PI * 0.85) * bendZ;
      const r = rBot * (1.0 - t) + rTop * t;
      for (let j = 0; j <= radSegs; j++) {
        const ang = (j / radSegs) * Math.PI * 2;
        pos.push(cx + Math.cos(ang) * r, y, cz + Math.sin(ang) * r);
        uvs.push(j / radSegs, t);
      }
    }
    const stride = radSegs + 1;
    for (let i = 0; i < segsY; i++) {
      for (let j = 0; j < radSegs; j++) {
        const a = i * stride + j, b = (i + 1) * stride + j;
        const c = (i + 1) * stride + (j + 1), d = i * stride + (j + 1);
        idx.push(a, b, d, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  // Shared TSL aquatic current sway anchored at root (positionLocal.y^1.8)
  const makePlantSwayNode = (amp, speed) => Fn(() => {
    const p = positionLocal.toVar();
    const wp = positionWorld;
    const hFactor = pow(clamp(p.y.div(float(0.22)), float(0.0), float(1.4)), float(1.8));
    const ph = uTime.mul(float(speed)).mul(uFlow).add(wp.x.mul(7.2)).add(wp.z.mul(6.0));
    p.x.addAssign(sin(ph).mul(float(amp)).add(float(amp * 0.25)).mul(hFactor).mul(uFlow));
    p.z.addAssign(cos(ph.mul(0.78)).mul(float(amp * 0.55)).mul(hFactor).mul(uFlow));
    return p;
  });

  // Shared TSL backlit subsurface translucency + caustics emissive
  const makeSubsurfaceEmissive = (sssColorVec, caustStrength = 0.20) => Fn(() => {
    const wn = normalize(normalWorld);
    const viewDir = normalize(cameraPosition.sub(positionWorld));
    const lightDir = normalize(vec3(0.06, 1.0, 0.18));
    // Overhead ADA Solar RGB backlit translucency
    const backLight = pow(clamp(dot(viewDir.negate(), lightDir).add(0.45), float(0.0), float(1.0)), float(2.2));
    const upFace = clamp(wn.y.mul(0.5).add(0.5), float(0.0), float(1.0));
    const sss = sssColorVec.mul(backLight.mul(0.24).add(upFace.mul(0.10)));
    const caust = uSunTint.mul(computeCaustics(positionWorld)).mul(float(caustStrength));
    return sss.add(caust);
  });

  // -----------------------------------------------------------------------
  // SPECIES 1: ROTALA ROTUNDIFOLIA 'GREEN' & 'H'RA' (3D STEM SPRIGS + HEDGES)
  // -----------------------------------------------------------------------
  function buildRotalaSprigGeo(height, bendX, bendZ) {
    const parts = [];
    // Physical gently curving 3D stem anchored at y = 0
    parts.push(createCurvedStemGeo(height, 0.0014, 0.0007, bendX, bendZ, 10, 5));

    const nodes = 13;
    const goldenAngle = 2.3999632;
    for (let n = 1; n <= nodes; n++) {
      const nt = n / nodes;
      const y = nt * height;
      const cx = Math.sin(nt * Math.PI * 0.85) * bendX;
      const cz = Math.sin(nt * Math.PI * 0.85) * bendZ;
      const leavesPerNode = n > nodes - 2 ? 4 : 3;
      const leafScale = 0.72 + Math.sin(nt * Math.PI * 0.85) * 0.45;
      const tiltUp = -0.22 - nt * 0.48; // Upper leaves angle more upright

      for (let l = 0; l < leavesPerNode; l++) {
        const leaf = createCurved3DLeaf(
          0.019 * leafScale, 0.0044 * leafScale, 0.0042 * leafScale, 0.0014 * leafScale, 3, 'lanceolate'
        );
        // Encode normalized stem height into uv.y for root-to-tip AO & color gradient
        const uAttr = leaf.attributes.uv;
        for (let k = 0; k < uAttr.count; k++) {
          uAttr.setY(k, clampVal(nt * 0.88 + uAttr.getY(k) * 0.14, 0, 1));
        }
        const yaw = n * goldenAngle + (l / leavesPerNode) * Math.PI * 2;
        const m = new THREE.Matrix4()
          .makeTranslation(cx, y, cz)
          .multiply(new THREE.Matrix4().makeRotationY(yaw))
          .multiply(new THREE.Matrix4().makeRotationX(tiltUp));
        leaf.applyMatrix4(m);
        parts.push(leaf);
      }
    }

    // Tight 5-leaf rosette crown at the stem tip
    const tipX = Math.sin(Math.PI * 0.85) * bendX;
    const tipZ = Math.sin(Math.PI * 0.85) * bendZ;
    for (let c = 0; c < 5; c++) {
      const crown = createCurved3DLeaf(0.011, 0.0032, 0.0022, 0.0011, 3, 'lanceolate');
      const uAttr = crown.attributes.uv;
      for (let k = 0; k < uAttr.count; k++) uAttr.setY(k, 1.0);
      const m = new THREE.Matrix4()
        .makeTranslation(tipX, height, tipZ)
        .multiply(new THREE.Matrix4().makeRotationY((c / 5) * Math.PI * 2))
        .multiply(new THREE.Matrix4().makeRotationX(-0.78));
      crown.applyMatrix4(m);
      parts.push(crown);
    }
    return mergeGeos(parts);
  }

  const rotalaSprigGeo = buildRotalaSprigGeo(0.22, 0.010, 0.005);

  // Rotala 'Green' Material: deep forest emerald base -> chlorophyll green -> sunlit chartreuse-lime tips
  const rotalaGreenMat = new THREE.MeshStandardNodeMaterial({
    roughness: 0.56, metalness: 0.0, side: THREE.DoubleSide
  });
  rotalaGreenMat.positionNode = makePlantSwayNode(0.010, 1.65)();
  rotalaGreenMat.colorNode = Fn(() => {
    const h = clamp(uv().y, float(0.0), float(1.0));
    const baseCol = vec3(0.059, 0.208, 0.094); // #0f3518
    const midCol  = vec3(0.176, 0.490, 0.184); // #2d7d2f
    const tipCol  = vec3(0.557, 0.761, 0.227); // #8ec23a
    const grad = mix(mix(baseCol, midCol, smoothstep(float(0.0), float(0.58), h)), tipCol, smoothstep(float(0.55), float(1.0), h));
    const ao = mix(float(0.26), float(1.0), smoothstep(float(0.0), float(0.75), h));
    return grad.mul(ao);
  })();
  rotalaGreenMat.emissiveNode = makeSubsurfaceEmissive(vec3(0.26, 0.52, 0.12), 0.18)();

  // Rotala 'H'ra' Material: deep forest base -> lush olive-green -> warm coral-apricot/salmon-rose tips
  const rotalaHraMat = new THREE.MeshStandardNodeMaterial({
    roughness: 0.54, metalness: 0.0, side: THREE.DoubleSide
  });
  rotalaHraMat.positionNode = makePlantSwayNode(0.010, 1.72)();
  rotalaHraMat.colorNode = Fn(() => {
    const h = clamp(uv().y, float(0.0), float(1.0));
    const baseCol = vec3(0.070, 0.200, 0.085);
    const midCol  = vec3(0.230, 0.440, 0.175);
    const tipCol  = vec3(0.831, 0.412, 0.271); // #d46945 warm coral-apricot
    const grad = mix(mix(baseCol, midCol, smoothstep(float(0.0), float(0.52), h)), tipCol, smoothstep(float(0.48), float(1.0), h));
    const ao = mix(float(0.26), float(1.0), smoothstep(float(0.0), float(0.75), h));
    return grad.mul(ao);
  })();
  rotalaHraMat.emissiveNode = makeSubsurfaceEmissive(vec3(0.58, 0.26, 0.14), 0.18)();

  // Pack 130 Rotala 'Green' + 55 Rotala 'H'ra' sprigs into scissor-trimmed domed Amano hedges
  const greenHedgeMats = [];
  const greenMounds = [
    // [cx, cz, rx, rz, peakScale, count]
    [-0.46, -0.14, 0.13, 0.08, 1.15, 42],
    [-0.24, -0.16, 0.15, 0.07, 1.28, 44],
    [ 0.04, -0.15, 0.16, 0.08, 1.18, 44]
  ];
  greenMounds.forEach(([cx, cz, rx, rz, peak, count]) => {
    for (let i = 0; i < count; i++) {
      const ang = rand() * Math.PI * 2;
      const r = Math.sqrt(rand());
      const x = clampVal(cx + Math.cos(ang) * rx * r, -0.56, 0.55);
      const z = clampVal(cz + Math.sin(ang) * rz * r, -0.22, 0.02);
      const dome = Math.sqrt(Math.max(0.18, 1.0 - r * r * 0.72));
      const sy = peak * dome * (0.86 + rand() * 0.24);
      dummy.position.set(x, getSubstrateHeight(x, z) - 0.008, z);
      dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
      dummy.scale.set(0.88 + rand() * 0.26, sy, 0.88 + rand() * 0.26);
      dummy.updateMatrix();
      greenHedgeMats.push(dummy.matrix.clone());
    }
  });
  const rotalaGreenInst = new THREE.InstancedMesh(rotalaSprigGeo, rotalaGreenMat, greenHedgeMats.length);
  greenHedgeMats.forEach((m, i) => rotalaGreenInst.setMatrixAt(i, m));
  rotalaGreenInst.instanceMatrix.needsUpdate = true;
  rotalaGreenInst.castShadow = true;
  rotalaGreenInst.receiveShadow = true;
  scene.add(rotalaGreenInst);

  const hraHedgeMats = [];
  const hraMounds = [
    [ 0.24, -0.15, 0.13, 0.08, 1.10, 32],
    [-0.51, -0.05, 0.08, 0.07, 0.82, 24]
  ];
  hraMounds.forEach(([cx, cz, rx, rz, peak, count]) => {
    for (let i = 0; i < count; i++) {
      const ang = rand() * Math.PI * 2;
      const r = Math.sqrt(rand());
      const x = clampVal(cx + Math.cos(ang) * rx * r, -0.56, 0.55);
      const z = clampVal(cz + Math.sin(ang) * rz * r, -0.22, 0.04);
      const dome = Math.sqrt(Math.max(0.22, 1.0 - r * r * 0.68));
      const sy = peak * dome * (0.86 + rand() * 0.24);
      dummy.position.set(x, getSubstrateHeight(x, z) - 0.008, z);
      dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
      dummy.scale.set(0.88 + rand() * 0.24, sy, 0.88 + rand() * 0.24);
      dummy.updateMatrix();
      hraHedgeMats.push(dummy.matrix.clone());
    }
  });
  const rotalaHraInst = new THREE.InstancedMesh(rotalaSprigGeo, rotalaHraMat, hraHedgeMats.length);
  hraHedgeMats.forEach((m, i) => rotalaHraInst.setMatrixAt(i, m));
  rotalaHraInst.instanceMatrix.needsUpdate = true;
  rotalaHraInst.castShadow = true;
  rotalaHraInst.receiveShadow = true;
  scene.add(rotalaHraInst);

  // -----------------------------------------------------------------------
  // SPECIES 2: ALTERNANTHERA REINECKII 'MINI' (CRIMSON FOCAL MOUND)
  // -----------------------------------------------------------------------
  function createAlternantheraLeafTexture() {
    const S = 512;
    const c = document.createElement('canvas'); c.width = c.height = S;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, S, 0, 0);
    g.addColorStop(0.0, '#3a0812'); // Deep wine-burgundy base
    g.addColorStop(0.55, '#6e1022'); // Rich ruby-crimson mid
    g.addColorStop(1.0, '#9a1b30'); // Sunlit crimson tip
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    // Bright rose-pink central midrib and lateral veins
    ctx.strokeStyle = 'rgba(242, 118, 142, 0.82)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 7.0;
    ctx.beginPath();
    ctx.moveTo(S * 0.5, S * 0.98);
    ctx.lineTo(S * 0.5, S * 0.05);
    ctx.stroke();

    ctx.lineWidth = 3.0;
    ctx.strokeStyle = 'rgba(235, 108, 132, 0.62)';
    for (let i = 1; i <= 8; i++) {
      const y = S * (0.90 - i * 0.10);
      const span = S * 0.44;
      ctx.beginPath();
      ctx.moveTo(S * 0.5, y);
      ctx.quadraticCurveTo(S * 0.5 - span * 0.5, y - 18, S * 0.5 - span, y - 54);
      ctx.moveTo(S * 0.5, y);
      ctx.quadraticCurveTo(S * 0.5 + span * 0.5, y - 18, S * 0.5 + span, y - 54);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function buildAlternantheraSprigGeo(height) {
    const parts = [];
    parts.push(createCurvedStemGeo(height, 0.0020, 0.0011, 0.007, 0.004, 8, 5));

    const nodes = 8;
    for (let n = 1; n <= nodes; n++) {
      const nt = n / nodes;
      const y = nt * height;
      const cx = Math.sin(nt * Math.PI * 0.85) * 0.007;
      const cz = Math.sin(nt * Math.PI * 0.85) * 0.004;
      const leafScale = 0.78 + Math.sin(nt * Math.PI * 0.82) * 0.45;
      const baseYaw = (n % 2) * (Math.PI * 0.5) + n * 0.22; // Opposite decussate pairs
      const tilt = -0.14 - nt * 0.34;

      for (let side = 0; side < 2; side++) {
        const leaf = createCurved3DLeaf(
          0.032 * leafScale, 0.011 * leafScale, 0.0075 * leafScale, 0.0022 * leafScale, 4, 'oval', 0.0014
        );
        const m = new THREE.Matrix4()
          .makeTranslation(cx, y, cz)
          .multiply(new THREE.Matrix4().makeRotationY(baseYaw + side * Math.PI))
          .multiply(new THREE.Matrix4().makeRotationX(tilt));
        leaf.applyMatrix4(m);
        parts.push(leaf);
      }
    }
    return mergeGeos(parts);
  }

  const arSprigGeo = buildAlternantheraSprigGeo(0.165);
  const arTex = createAlternantheraLeafTexture();
  const arMat = new THREE.MeshStandardNodeMaterial({
    map: arTex, roughness: 0.50, metalness: 0.0, side: THREE.DoubleSide
  });
  arMat.positionNode = makePlantSwayNode(0.007, 1.45)();
  arMat.emissiveNode = makeSubsurfaceEmissive(vec3(0.48, 0.08, 0.14), 0.15)();

  const arCount = 56;
  const arInst = new THREE.InstancedMesh(arSprigGeo, arMat, arCount);
  for (let i = 0; i < arCount; i++) {
    const ang = rand() * Math.PI * 2;
    const r = Math.sqrt(rand());
    const x = clampVal(0.43 + Math.cos(ang) * 0.13 * r, 0.28, 0.56);
    const z = clampVal(-0.07 + Math.sin(ang) * 0.11 * r, -0.20, 0.06);
    const dome = Math.sqrt(Math.max(0.25, 1.0 - r * r * 0.65));
    dummy.position.set(x, getSubstrateHeight(x, z) - 0.008, z);
    dummy.rotation.set((rand() - 0.5) * 0.18, rand() * Math.PI * 2, (rand() - 0.5) * 0.18);
    dummy.scale.set(0.85 + rand() * 0.30, dome * (0.78 + rand() * 0.38), 0.85 + rand() * 0.30);
    dummy.updateMatrix();
    arInst.setMatrixAt(i, dummy.matrix);
  }
  arInst.instanceMatrix.needsUpdate = true;
  arInst.castShadow = true;
  arInst.receiveShadow = true;
  scene.add(arInst);

  // -----------------------------------------------------------------------
  // SPECIES 3: ANUBIAS NANA 'PETITE' & TRIDENT JAVA FERN (ROCK EPIPHYTES)
  // -----------------------------------------------------------------------
  function buildAnubiasRosetteGeo() {
    const parts = [];
    const leafCount = 9;
    for (let i = 0; i < leafCount; i++) {
      const ang = (i / leafCount) * Math.PI * 2 + (i % 2) * 0.25;
      const inner = i < 4;
      const petioleLen = inner ? 0.009 : 0.014;
      const tilt = inner ? -0.52 : -0.18;
      // Short dark petiole + cupped heart-shaped leathery leaf
      const pet = createCurvedStemGeo(petioleLen, 0.0010, 0.0008, 0, 0.003, 3, 4);
      pet.applyMatrix4(new THREE.Matrix4().makeRotationY(ang).multiply(new THREE.Matrix4().makeRotationX(0.35)));
      parts.push(pet);

      const leaf = createCurved3DLeaf(inner ? 0.015 : 0.020, inner ? 0.0075 : 0.0095, 0.0042, 0.0024, 4, 'heart');
      const m = new THREE.Matrix4()
        .makeTranslation(Math.sin(ang) * petioleLen * 0.55, petioleLen * 0.72, Math.cos(ang) * petioleLen * 0.55)
        .multiply(new THREE.Matrix4().makeRotationY(ang))
        .multiply(new THREE.Matrix4().makeRotationX(tilt));
      leaf.applyMatrix4(m);
      parts.push(leaf);
    }
    return mergeGeos(parts);
  }

  const anubiasGeo = buildAnubiasRosetteGeo();
  const anubiasMat = new THREE.MeshStandardNodeMaterial({
    roughness: 0.34, metalness: 0.02, side: THREE.DoubleSide
  });
  anubiasMat.colorNode = Fn(() => {
    const t = uv().y;
    return mix(vec3(0.032, 0.125, 0.048), vec3(0.068, 0.235, 0.088), smoothstep(float(0.0), float(1.0), t));
  })();
  anubiasMat.emissiveNode = makeSubsurfaceEmissive(vec3(0.08, 0.24, 0.09), 0.14)();

  // Nestle Anubias rosettes directly into Seiryu stone crevices & shoulders
  const anubiasSpots = [
    [-0.06, 0.135, 0.04, 1.15], [-0.24, 0.120, 0.07, 1.05], [-0.34, 0.125, 0.06, 1.0],
    [-0.19, 0.185, 0.05, 0.95], [ 0.07, 0.108, 0.07, 1.10], [ 0.22, 0.095, 0.08, 1.05],
    [-0.39, 0.155, 0.08, 0.90], [-0.01, 0.160, 0.01, 0.95], [ 0.32, 0.105, 0.06, 0.95],
    [-0.27, 0.098, 0.14, 0.88], [-0.11, 0.110, 0.09, 1.02], [-0.46, 0.115, 0.08, 0.92]
  ];
  const anubiasInst = new THREE.InstancedMesh(anubiasGeo, anubiasMat, anubiasSpots.length);
  anubiasSpots.forEach(([x, y, z, sc], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0.18 + (rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    anubiasInst.setMatrixAt(i, dummy.matrix);
  });
  anubiasInst.instanceMatrix.needsUpdate = true;
  anubiasInst.castShadow = true;
  anubiasInst.receiveShadow = true;
  scene.add(anubiasInst);

  // Trident Java Fern (arching 3-lobed translucent olive-emerald fronds behind Oyaishi shoulder)
  function buildJavaFernClusterGeo() {
    const parts = [];
    for (let f = 0; f < 7; f++) {
      const yaw = (f / 7) * Math.PI * 2 + 0.3;
      const len = 0.095 + (f % 3) * 0.022;
      const mainFrond = createCurved3DLeaf(len, 0.0085, len * 0.42, 0.0022, 6, 'lanceolate', 0.0016);
      const m = new THREE.Matrix4()
        .makeRotationY(yaw)
        .multiply(new THREE.Matrix4().makeRotationX(-0.62 - (f % 2) * 0.18));
      mainFrond.applyMatrix4(m);
      parts.push(mainFrond);

      // Two trident side-lobes branching from mid-frond
      [-0.36, 0.36].forEach((sideAng) => {
        const lobe = createCurved3DLeaf(len * 0.46, 0.0046, len * 0.18, 0.0012, 4, 'lanceolate');
        const lm = new THREE.Matrix4()
          .makeRotationY(yaw)
          .multiply(new THREE.Matrix4().makeRotationX(-0.62))
          .multiply(new THREE.Matrix4().makeTranslation(0, 0.005, len * 0.42))
          .multiply(new THREE.Matrix4().makeRotationY(sideAng));
        lobe.applyMatrix4(lm);
        parts.push(lobe);
      });
    }
    return mergeGeos(parts);
  }

  const fernGeo = buildJavaFernClusterGeo();
  const fernMat = new THREE.MeshStandardNodeMaterial({
    roughness: 0.44, metalness: 0.0, side: THREE.DoubleSide
  });
  fernMat.positionNode = makePlantSwayNode(0.008, 1.35)();
  fernMat.colorNode = Fn(() => {
    const t = uv().y;
    const ao = mix(float(0.32), float(1.0), smoothstep(float(0.0), float(0.65), t));
    return mix(vec3(0.075, 0.215, 0.072), vec3(0.210, 0.425, 0.130), t).mul(ao);
  })();
  fernMat.emissiveNode = makeSubsurfaceEmissive(vec3(0.22, 0.42, 0.10), 0.18)();

  const fernSpots = [
    [-0.03, 0.175, -0.05, 1.05], [-0.26, 0.165, -0.04, 0.95],
    [-0.38, 0.155, -0.03, 0.88], [ 0.06, 0.145, -0.03, 0.85]
  ];
  const fernInst = new THREE.InstancedMesh(fernGeo, fernMat, fernSpots.length);
  fernSpots.forEach(([x, y, z, sc], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0.06, rand() * Math.PI * 2, 0.04);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    fernInst.setMatrixAt(i, dummy.matrix);
  });
  fernInst.instanceMatrix.needsUpdate = true;
  fernInst.castShadow = true;
  fernInst.receiveShadow = true;
  scene.add(fernInst);

  // -----------------------------------------------------------------------
  // SPECIES 4: MICRANTHEMUM 'MONTE CARLO' (1,650+ 3D CREEPING CUSHIONS)
  // -----------------------------------------------------------------------
  function buildMonteCarloCushionGeo() {
    const parts = [];
    const leafCount = mobile ? 9 : 12;
    for (let i = 0; i < leafCount; i++) {
      const ang = (i / leafCount) * Math.PI * 2 + (i % 3) * 0.3;
      const rad = (i < 4 ? 0.003 : 0.0085) + (i % 2) * 0.004;
      const y = 0.004 + (i < 4 ? 0.005 : 0.002) + (i % 3) * 0.0018;
      const leaf = createCurved3DLeaf(0.0085, 0.0048, 0.0022, 0.0012, mobile ? 2 : 3, 'round');
      const m = new THREE.Matrix4()
        .makeTranslation(Math.cos(ang) * rad, y, Math.sin(ang) * rad)
        .multiply(new THREE.Matrix4().makeRotationY(ang))
        .multiply(new THREE.Matrix4().makeRotationX(-0.18 + (i % 3) * 0.14));
      leaf.applyMatrix4(m);
      parts.push(leaf);
    }
    return mergeGeos(parts);
  }

  const mcGeo = buildMonteCarloCushionGeo();
  const mcMat = new THREE.MeshStandardNodeMaterial({
    roughness: 0.52, metalness: 0.0, side: THREE.DoubleSide
  });
  mcMat.colorNode = Fn(() => {
    const wp = positionWorld;
    const patch = sin(wp.x.mul(16.0)).mul(cos(wp.z.mul(14.0))).mul(0.5).add(0.5);
    const deep = vec3(0.022, 0.101, 0.039);
    const bright = vec3(0.143, 0.374, 0.083);
    const ao = mix(float(0.45), float(1.0), smoothstep(float(0.0), float(0.8), uv().y));
    return mix(deep, bright, patch.mul(0.65).add(uv().y.mul(0.35))).mul(ao);
  })();
  mcMat.emissiveNode = makeSubsurfaceEmissive(vec3(0.20, 0.45, 0.10), 0.18)();

  const mcCount = mobile ? 1280 : 1650;
  const mcInst = new THREE.InstancedMesh(mcGeo, mcMat, mcCount);
  for (let i = 0; i < mcCount; i++) {
    const x = -0.57 + rand() * 1.14;
    const z = -0.11 + rand() * 0.34;
    const y = getSubstrateHeight(x, z) - 0.002;
    dummy.position.set(x, y, z);
    dummy.rotation.set((rand() - 0.5) * 0.24, rand() * Math.PI * 2, (rand() - 0.5) * 0.24);
    dummy.scale.set(0.85 + rand() * 0.65, 0.75 + rand() * 0.55, 0.85 + rand() * 0.65);
    if (mobile) dummy.scale.multiplyScalar(1.13);
    dummy.updateMatrix();
    mcInst.setMatrixAt(i, dummy.matrix);
  }
  mcInst.instanceMatrix.needsUpdate = true;
  mcInst.receiveShadow = true;
  scene.add(mcInst);

  // -----------------------------------------------------------------------
  // SPECIES 5: ELEOCHARIS PARVULA (2,650+ ARCHED V-SECTION HAIRGRASS TUFTS)
  // -----------------------------------------------------------------------
  function createFineHairgrassGeo(height, halfWidth) {
    const segs = 6;
    const pos = [], uvs = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const w = (1.0 - t * 0.94) * halfWidth;
      const arch = Math.pow(t, 2.0) * (height * 0.36);
      const y = t * height;
      const vCrease = w * 0.45;
      pos.push(-w, y, arch, 0, y, arch - vCrease, w, y, arch);
      uvs.push(0, t, 0.5, t, 1, t);
      if (i < segs) {
        const r = i * 3, n = (i + 1) * 3;
        idx.push(r, r + 1, n, r + 1, n + 1, n, r + 1, r + 2, n + 1, r + 2, n + 2, n + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  const grassGeo = createFineHairgrassGeo(0.082, 0.00135);
  const grassMat = new THREE.MeshStandardNodeMaterial({
    roughness: 0.50, metalness: 0.0, side: THREE.DoubleSide
  });
  grassMat.positionNode = Fn(() => {
    const p = positionLocal.toVar();
    const wp = positionWorld;
    const sway = pow(uv().y, float(2.0));
    const ph = uTime.mul(1.85).mul(uFlow).add(wp.x.mul(8.0)).add(wp.z.mul(6.5));
    p.x.addAssign(sin(ph).mul(0.009).add(0.003).mul(sway).mul(uFlow));
    p.z.addAssign(cos(ph.mul(0.8)).mul(0.005).mul(sway).mul(uFlow));
    return p;
  })();
  grassMat.colorNode = Fn(() => {
    const t = uv().y;
    const ao = mix(float(0.32), float(1.0), smoothstep(float(0.0), float(0.75), t));
    return mix(vec3(0.019, 0.092, 0.033), vec3(0.193, 0.360, 0.095), pow(t, float(0.85))).mul(ao);
  })();
  grassMat.emissiveNode = makeSubsurfaceEmissive(vec3(0.20, 0.44, 0.11), 0.16)();

  const grassCount = mobile ? 2080 : 2650;
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  // Group tufts tightly around Seiryu stone bases + feathering into the Monte Carlo carpet
  const tuftCenters = [
    [-0.22, 0.07], [-0.06, 0.08], [-0.34, 0.09], [-0.46, 0.09], [0.06, 0.09],
    [ 0.21, 0.10], [ 0.34, 0.10], [-0.15, 0.11], [-0.28, 0.16], [0.14, 0.12]
  ];
  for (let c = 0; c < 110; c++) {
    tuftCenters.push([-0.55 + rand() * 1.10, -0.14 + rand() * 0.35]);
  }
  for (let i = 0; i < grassCount; i++) {
    const tuft = tuftCenters[i % tuftCenters.length];
    const ang = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 0.036;
    const x = clampVal(tuft[0] + Math.cos(ang) * rad, -0.57, 0.57);
    const z = clampVal(tuft[1] + Math.sin(ang) * rad, -0.22, 0.22);
    const y = getSubstrateHeight(x, z) - 0.004;
    dummy.position.set(x, y, z);
    dummy.rotation.set((rand() - 0.5) * 0.34, rand() * Math.PI * 2, (rand() - 0.5) * 0.34);
    dummy.scale.set(0.75 + rand() * 0.48, 0.46 + rand() * 0.86, 0.75 + rand() * 0.48);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  scene.add(grassInst);
}

// =========================================================================
// 9. WATER SURFACE & RISING CO2 MICRO-BUBBLES
// =========================================================================
function buildWaterAndParticles(scene) {
  const waterGeo = new THREE.PlaneGeometry(TANK.W - 0.006, TANK.D - 0.006, 108, 48);
  waterGeo.rotateX(-Math.PI / 2);

  const waterMat = new THREE.MeshPhysicalNodeMaterial({
    color: 0xd8f0f0,
    roughness: 0.03,
    metalness: 0,
    transparent: true,
    opacity: 0.45,
    ior: 1.333,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  // Height and both partial derivatives at each vertex. Pass the smooth
  // wave normal to the fragment stage for Fresnel and studio reflections.
  const surface = Fn(() => {
    const p = positionLocal;
    const t = uTime.mul(1.9).mul(uFlow);
    const a = p.x.mul(11).add(t), b = p.z.mul(9.2).sub(t.mul(.85));
    const c = p.x.mul(26).sub(p.z.mul(20)).add(t.mul(2.4));
    const d = p.x.mul(52).add(p.z.mul(44)).sub(t.mul(4.8));
    const r = p.xz.sub(uRippleCenter);
    const dist = length(r);
    const age = max(uTime.sub(uRippleTime), 0);
    const offset = dist.sub(age.mul(.45));
    const env = exp(age.mul(-1.55).sub(abs(offset).mul(18))).mul(.005);
    const phase = dist.mul(54).sub(age.mul(17));
    const ring = sin(phase).mul(env);
    const slope = cos(phase).mul(54).mul(env)
      .sub(ring.mul(18).mul(clamp(offset.mul(250),-1,1)));
    const radial = r.mul(slope.div(max(dist,.001)));
    const height = sin(a).mul(cos(b)).mul(.002).add(sin(c).mul(.0009)).add(cos(d).mul(.0004)).add(ring);
    const dx = cos(a).mul(cos(b)).mul(.022).add(cos(c).mul(.0234)).sub(sin(d).mul(.0208)).add(radial.x);
    const dz = sin(a).mul(sin(b)).mul(-.0184).sub(cos(c).mul(.018)).sub(sin(d).mul(.0176)).add(radial.y);
    return vec3(dx,height,dz);
  })().toVar();
  waterMat.positionNode = positionLocal.add(vec3(0,surface.y,0));
  const wave = normalize(varying(vec3(surface.x.negate(),1,surface.z.negate())));
  waterMat.normalNode = transformNormalToView(wave);
  waterMat.clearcoatNormalNode = waterMat.normalNode;
  waterMat.opacityNode = Fn(() => {
    const viewDir = normalize(cameraPosition.sub(positionWorld));
    const ndv = clamp(abs(dot(wave, viewDir)),0,1);
    const fresnel = pow(float(1).sub(ndv), 5).mul(.98).add(.02);
    return fresnel.mul(.76).add(.10);
  })();

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = TANK.WATER_Y;
  scene.add(waterMesh);

  // CO2 Sparkling Micro-Bubbles from Back-Left Diffuser
  const bCount = 200;
  const bGeo = new THREE.SphereGeometry(0.0016, 6, 5);
  const bMat = new THREE.MeshPhysicalNodeMaterial({
    color: 0xffffff, roughness: 0.03, transparent: true, depthWrite: false, clearcoat: 1.0
  });
  // Clear cores and a brighter grazing reflection on the curved bubble rims.
  bMat.opacityNode = Fn(() => {
    const v = normalize(cameraPosition.sub(positionWorld));
    const rim = float(1).sub(clamp(abs(dot(normalWorld, v)),0,1));
    return rim.mul(rim).mul(.77).add(.17);
  })();
  const bInst = new THREE.InstancedMesh(bGeo, bMat, bCount);
  const rand = mulberry32(44120);
  const bData = [];
  for (let i = 0; i < bCount; i++) {
    bData.push({
      x0: -TANK.W * 0.5 + 0.04 + (rand() - 0.5) * 0.016,
      z0: -TANK.D * 0.5 + 0.055 + (rand() - 0.5) * 0.016,
      phase: rand(),
      speed: 0.14 + rand() * 0.10,
      drift: 0.14 + rand() * 0.16,
      scale: 0.45 + rand() * 0.85,
      wobble: rand() * Math.PI * 2
    });
  }
  scene.add(bInst);

  const dummy = new THREE.Object3D();
  function updateParticles(time) {
    for (let i = 0; i < bCount; i++) {
      const b = bData[i];
      const life = (b.phase + time * b.speed) % 1.0;
      dummy.position.set(
        b.x0 + life * b.drift + Math.sin(time * 4.5 + b.wobble) * 0.005,
        0.122 + life * (TANK.WATER_Y - 0.130),
        b.z0 + life * 0.04 + Math.cos(time * 3.8 + b.wobble) * 0.004
      );
      dummy.scale.setScalar(b.scale * (0.7 + life * 0.4));
      dummy.updateMatrix();
      bInst.setMatrixAt(i, dummy.matrix);
    }
    bInst.instanceMatrix.needsUpdate = true;
  }

  return { waterMesh, updateParticles };
}

// =========================================================================
// 10. ANATOMICAL 3D FISH WITH 1024x512 SCALE TEXTURES & STRICT IN-TANK BOIDS
// =========================================================================
function createAnatomicalBody(len, maxHalfW, maxHalfH, profileType) {
  const lenSegs = 28, radSegs = 20;
  const pos = [], uvs = [], idx = [];

  for (let i = 0; i <= lenSegs; i++) {
    const u = i / lenSegs; // 0 = caudal peduncle, 1 = snout
    const z = (u - 0.5) * len;

    let hProfile, wProfile, yCenter = 0;
    if (profileType === 'oranda') {
      const s = Math.sin(Math.pow(u, 0.84) * Math.PI);
      hProfile = Math.pow(s, 0.70);
      wProfile = Math.pow(s, 0.76);
      if (u > 0.78 && u < 0.96) {
        const wen = Math.sin(((u - 0.78) / 0.18) * Math.PI);
        hProfile += wen * 0.22;
        wProfile += wen * 0.18;
      }
      yCenter = Math.sin(u * Math.PI) * len * 0.02;
    } else if (profileType === 'tamure') {
      const arch = Math.sin(Math.pow(u, 0.72) * Math.PI);
      hProfile = Math.pow(arch, 0.82);
      wProfile = Math.pow(Math.sin(u * Math.PI), 0.92);
      yCenter = u > 0.45 ? Math.sin((u - 0.45) * Math.PI * 1.6) * len * 0.032 : 0;
    } else if (profileType === 'tetra') {
      const shape = Math.max(0, Math.sin(Math.pow(u, 1.32) * Math.PI));
      hProfile = .16 * (1-u) + .92 * shape ** .69;
      wProfile = .10 * (1-u) + .96 * shape ** .65;
      yCenter = len * (.009 * Math.sin(Math.PI*u) - .012 * u ** 5);
    } else {
      const s = Math.sin(Math.pow(u, 0.82) * Math.PI);
      hProfile = Math.pow(s, 0.86);
      wProfile = Math.pow(s, 1.04);
      yCenter = Math.sin(u * Math.PI) * len * 0.014;
    }

    if (i === 0) { hProfile = 0.16; wProfile = 0.10; }
    if (i === lenSegs) { hProfile = 0.0; wProfile = 0.0; }

    const gillCrease = Math.exp(-Math.pow((u - 0.74) / 0.028, 2.0)) * 0.06;

    for (let j = 0; j <= radSegs; j++) {
      const v = j / radSegs;
      const ang = v * Math.PI * 2;
      const ca = -Math.cos(ang); // v=0/1 belly (-1), v=0.5 dorsal (+1)
      const sa = Math.sin(ang);  // v=0.25 right (+1), v=0.75 left (-1)

      const keel = 1.0 - Math.abs(ca) * 0.16;
      let x = sa * maxHalfW * wProfile * keel * (1.0 - gillCrease);
      let y = ca * maxHalfH * hProfile + yCenter;

      if (profileType === 'oranda' && u > 0.78 && u < 0.96) {
        const bump = Math.sin(ang * 5.0 + u * 42.0) * 0.0014;
        x += sa * bump;
        y += ca * bump;
      }

      pos.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = radSegs + 1;
  for (let i = 0; i < lenSegs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      idx.push(a, d, b, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function createForkedTailGeo(len, spread, zStart, veil = false) {
  if (!veil) {
    const pos=[], uv=[], idx=[];
    for (let i=0;i<=24;i++) {
      const ray=i/12-1, reach=.41 + .59 * Math.abs(ray) ** 1.48;
      for (let j=0;j<=6;j++) {
        const f=j/6, y=ray*(.00155*(1-f)+spread*f);
        const z=reach*f*(1-.022*(i%2));
        pos.push(.0006*Math.sin(Math.PI*f)*ray+.00016*(i%2)*f, y, zStart-len*z);
        uv.push(1-z,.5+y/(2*spread));
        const d=pos.length/3-1;
        if (i && j) idx.push(d-8,d-7,d,d-8,d,d-1);
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(idx); geo.computeVertexNormals();
    return geo;
  }
  const s = new THREE.Shape();
  s.moveTo(0, 0.003);
  s.quadraticCurveTo(-len * 0.55, spread * 1.08, -len, spread * 0.86);
  s.quadraticCurveTo(-len * 0.62, 0.0, -len, -spread * 0.86);
  s.quadraticCurveTo(-len * 0.55, -spread * 1.08, 0, -0.003);
  s.closePath();
  const geo = new THREE.ShapeGeometry(s, 8);
  // Normalize UVs to [0..1] for crisp tail texture mapping
  const uvAttr = geo.attributes.uv;
  for (let i = 0; i < uvAttr.count; i++) {
    const u = (uvAttr.getX(i) + len) / len;
    const v = (uvAttr.getY(i) + spread) / (spread * 2);
    uvAttr.setXY(i, clampVal(u, 0, 1), clampVal(v, 0, 1));
  }
  // Rotate -PI/2 around Y so negative X extends backward along -Z behind the peduncle
  geo.rotateY(-Math.PI / 2);
  geo.translate(0, 0, zStart);
  geo.computeVertexNormals();
  return geo;
}

function createFinGeo(points, yOff, zOff, xOff = 0, rotY = -Math.PI / 2) {
  const s = new THREE.Shape();
  s.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length-1; i++) {
    const [x,y] = points[i], next = points[i+1];
    s.quadraticCurveTo(x,y,x*.82 + next[0]*.18,y*.82 + next[1]*.18);
  }
  s.lineTo(...points[points.length-1]);
  s.closePath();
  const geo = new THREE.ShapeGeometry(s, 4);
  geo.rotateY(rotY);
  geo.translate(xOff, yOff, zOff);
  geo.computeVertexNormals();
  return geo;
}

function buildFishSystem(scene) {
  const schoolGroup = new THREE.Group();
  scene.add(schoolGroup);

  const corneaGeo = new THREE.SphereGeometry(0.0021, 10, 10);
  const irisMat = new THREE.MeshPhysicalNodeMaterial({ color: 0xb89c73, roughness: 0.29, metalness: 0.28, clearcoat: 1.0 });
  const pupilGeo = new THREE.SphereGeometry(0.0013, 8, 8);
  const pupilMat = new THREE.MeshPhysicalNodeMaterial({ color: 0x050709, roughness: 0.02, clearcoat: 1.0 });

  const speciesCache = {};
  let boids = [];

  function getSpeciesResources(speciesId, halfLen) {
    if (speciesCache[speciesId]) return speciesCache[speciesId];
    const tex = createFishTextures(speciesId);

    const swimPosNode = Fn(() => {
      const p = positionLocal.toVar();
      const headZ = float(halfLen * 0.45);
      const tailFactor = clamp(headZ.sub(p.z).div(float(halfLen * 1.65)), float(0.0), float(1.3));
      const freq = speciesId === 'oranda' ? float(7.5) : float(14.0);
      const amp = speciesId === 'oranda' ? float(0.0040) : float(0.0032);
      // All meshes on a fish share their parent's origin. Spatial phase keeps adjacent fish out of lockstep.
      const phase = dot(modelPosition, vec3(19, 16, 21));
      const wave = sin(uTime.mul(freq).add(p.z.mul(105.0)).add(phase)).mul(amp).mul(pow(tailFactor, float(1.7)));
      p.x.addAssign(wave);
      return p;
    });

    const bodyMat = new THREE.MeshPhysicalNodeMaterial({
      map: tex.map,
      bumpMap: tex.bumpMap,
      bumpScale: 0.0022,
      roughnessMap: tex.roughnessMap,
      roughness: 0.84,
      metalness: 0.13,
      clearcoat: 0.24,
      clearcoatRoughness: 0.23,
      iridescence: 0.27,
      iridescenceIOR: 1.45,
      iridescenceThicknessRange: [180, 420]
    });
    bodyMat.positionNode = swimPosNode();
    bodyMat.emissiveNode = Fn(() => {
      const wn = normalize(normalWorld);
      return uSunTint.mul(computeCaustics(positionWorld)).mul(max(wn.y, float(0.0))).mul(0.28);
    })();

    const tailMat = new THREE.MeshPhysicalNodeMaterial({
      map: tex.tailMap,
      transparent: true,
      roughness: 0.20,
      side: THREE.DoubleSide
    });
    tailMat.positionNode = swimPosNode();

    const finMat = new THREE.MeshPhysicalNodeMaterial({
      color: speciesId === 'tamure' ? 0xd96848 : 0xeaf6f8,
      roughness: 0.24,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide
    });
    finMat.positionNode = swimPosNode();

    speciesCache[speciesId] = { bodyMat, tailMat, finMat };
    return speciesCache[speciesId];
  }

  // Two material batches for the whole school. Instance IDs stay aligned with
  // boids for pointer picking, including before the first simulation step.
  let eyes = [];
  function syncEyes() {
    for (let i = 0; i < boids.length; i++) {
      const root = boids[i].mesh;
      root.updateMatrix();
      for (const batch of eyes) batch.setMatrixAt(i, root.matrix);
    }
    for (const batch of eyes) batch.instanceMatrix.needsUpdate = true;
  }

  function clearSchool() {
    for (const batch of eyes) { batch.dispose(); batch.geometry.dispose(); }
    eyes = [];
    while (schoolGroup.children.length > 0) schoolGroup.remove(schoolGroup.children[0]);
    boids = [];
  }

  function spawnProceduralSpecies(speciesId) {
    clearSchool();
    STATE.species = speciesId;
    const rand = mulberry32(speciesId.length * 9137 + 77);

    // Keep habitat rejection independent of the existing species seed,
    // so a single intercepted spawn does not re-roll the whole shoal.
    const retry = mulberry32(10213 + speciesId.length);
    const configs = {
      rummynose: { count: 34, len: 0.048, hw: 0.0046, hh: 0.0080, prof: 'tetra',  tLen: 0.015, tSp: 0.0092, veil: false, speed: 0.150 },
      cardinal:  { count: 34, len: 0.042, hw: 0.0044, hh: 0.0074, prof: 'tetra',  tLen: 0.012, tSp: 0.0076, veil: false, speed: 0.145 },
      oranda:    { count: 6,  len: 0.086, hw: 0.0180, hh: 0.0240, prof: 'oranda', tLen: 0.045, tSp: 0.0290, veil: true,  speed: 0.072 },
      tamure:    { count: 5,  len: 0.106, hw: 0.0132, hh: 0.0260, prof: 'tamure', tLen: 0.028, tSp: 0.0215, veil: false, speed: 0.118 }
    };
    const cfg = configs[speciesId] || configs.rummynose;
    const halfLen = cfg.len * 0.5;

    const bodyGeo = createAnatomicalBody(cfg.len, cfg.hw, cfg.hh, cfg.prof);
    const tailGeo = createForkedTailGeo(cfg.tLen, cfg.tSp, -halfLen * 0.92, cfg.veil);
    const dorsalGeo = createFinGeo(
      [[cfg.len * 0.14, 0], [-cfg.len * 0.06, cfg.hh * 1.12], [-cfg.len * 0.26, cfg.hh * 0.45], [-cfg.len * 0.20, 0]],
      cfg.hh * 0.72, 0.0
    );
    const analGeo = createFinGeo(
      [[0, 0], [-cfg.len * 0.14, -cfg.hh * 0.60], [-cfg.len * 0.22, -cfg.hh * 0.12], [-cfg.len * 0.18, 0]],
      -cfg.hh * 0.62, -cfg.len * 0.14
    );
    const pecGeoL = createFinGeo([[0, 0], [-cfg.len * 0.18, -cfg.hh * 0.34], [-cfg.len * 0.12, 0]], -cfg.hh * 0.24, cfg.len * 0.12, cfg.hw * 0.85, -Math.PI / 2 + 0.35);
    const pecGeoR = createFinGeo([[0, 0], [-cfg.len * 0.18, -cfg.hh * 0.34], [-cfg.len * 0.12, 0]], -cfg.hh * 0.24, cfg.len * 0.12, -cfg.hw * 0.85, -Math.PI / 2 - 0.35);

    const { bodyMat, tailMat, finMat } = getSpeciesResources(speciesId, halfLen);

    // Preserve eye profiles and fin vertices.
    const fins = mergeGeos([dorsalGeo,analGeo,pecGeoL,pecGeoR]);
    const eyeX = cfg.hw * (cfg.prof === 'tetra' ? .61 : .72);
    const eyeY = cfg.hh * .22, eyeZ = halfLen * .68;
    const irises = mergeGeos([-1,1].map(side =>
      corneaGeo.clone().scale(.53,1,1).translate(side*eyeX,eyeY,eyeZ)));
    const pupils = mergeGeos([-1,1].map(side =>
      pupilGeo.clone().scale(.34,1,1).translate(side*(eyeX+.00084),eyeY,eyeZ+.00024)));

    eyes = [new THREE.InstancedMesh(irises, irisMat, cfg.count), new THREE.InstancedMesh(pupils, pupilMat, cfg.count)];
    for (const batch of eyes) {
      batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // Conservative tank bounds keep picking and culling valid as the school swims.
      batch.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, TANK.H / 2, 0), .8);
      schoolGroup.add(batch);
    }

    for (let i = 0; i < cfg.count; i++) {
      const root = new THREE.Group();
      root.add(new THREE.Mesh(bodyGeo, bodyMat));
      root.add(new THREE.Mesh(tailGeo, tailMat));
      root.add(new THREE.Mesh(fins, finMat));

      root.scale.setScalar(0.88 + rand() * 0.24);
      const pos = new THREE.Vector3(
        0.05 + (rand() - 0.5) * 0.52,
        0.29 + (rand() - 0.5) * 0.10,
        (rand() - 0.5) * 0.16
      );
      // The first frame can be paused. Start in the water, clear of the
      // actual stone extents and the branch spheres, before steering runs.
      const reach = (halfLen + cfg.tLen) * root.scale.x;
      for (let attempt = 0; attempt < 32; attempt++) {
        const blocked = hardscapeColliders.some(c => c.wood
          ? c.center.distanceToSquared(pos) < (c.radius + reach) ** 2
          : c.bounds.distanceToPoint(pos) < reach);
        if (!blocked) break;
        pos.set(.05 + (retry() - .5) * .56, .28 + retry() * .105, (retry() - .5) * .27);
      }
      const vel = new THREE.Vector3((rand() - 0.5) * cfg.speed, 0, (rand() - 0.5) * cfg.speed * 0.4);
      root.position.copy(pos);
      schoolGroup.add(root);

      boids.push({ mesh: root, pos, vel, acc: new THREE.Vector3(), maxSpeed: cfg.speed, phase: rand() * Math.PI * 2, isGlb: false });
    }
    syncEyes();
  }

  const attractor = { pos: new THREE.Vector3(0.0, 0.32, 0.0), strength: 0.0 };
  const diff = new THREE.Vector3(), sep = new THREE.Vector3(), ali = new THREE.Vector3(), coh = new THREE.Vector3(), lookT = new THREE.Vector3();

  function updateBoids(dt) {
    const cDt = Math.min(dt, 0.04);
    attractor.strength = Math.max(0, attractor.strength - cDt * 0.24);
    const maxPitchSin = Math.sin(THREE.MathUtils.degToRad(12));

    for (let i = 0; i < boids.length; i++) {
      const b = boids[i];
      sep.set(0, 0, 0); ali.set(0, 0, 0); coh.set(0, 0, 0);
      let n = 0;

      for (let j = 0; j < boids.length; j++) {
        if (i === j) continue;
        const o = boids[j];
        diff.subVectors(b.pos, o.pos);
        const dSq = diff.lengthSq();
        if (dSq < 0.042 && dSq > 0.00001) {
          const d = Math.sqrt(dSq);
          if (d < 0.068) sep.addScaledVector(diff, 1.0 / (d * d + 0.001));
          ali.add(o.vel);
          coh.add(o.pos);
          n++;
        }
      }

      b.acc.set(0, 0, 0);
      if (n > 0) {
        ali.divideScalar(n).sub(b.vel).multiplyScalar(1.75);
        coh.divideScalar(n).sub(b.pos).multiplyScalar(1.25);
        b.acc.addScaledVector(sep, 0.022);
        b.acc.add(ali);
        b.acc.add(coh);
      }

      const cruiseX = Math.sin(STATE.elapsed * 0.34) * 0.30 + 0.04;
      const cruiseY = 0.30 + Math.cos(STATE.elapsed * 0.38) * 0.04;
      b.acc.x += (cruiseX - b.pos.x) * 0.45;
      b.acc.y += (cruiseY - b.pos.y) * 0.55;
      b.acc.z += (0.01 - b.pos.z) * 0.52;

      if (attractor.strength > 0.01) {
        diff.subVectors(attractor.pos, b.pos);
        b.acc.addScaledVector(diff, attractor.strength * 2.2);
      }

      // Smooth Seiryu stone avoidance
      for (let k = 0; k < hardscapeColliders.length; k++) {
        const col = hardscapeColliders[k];
        if (b.pos.y < col.topY + 0.05) {
          diff.subVectors(b.pos, col.center);
          const d = diff.length();
          if (col.wood) {
            const proximity = clampVal((col.radius + .042 - d) / .042, 0, 1);
            if (proximity > 0) b.acc.addScaledVector(diff.normalize(), 1.8 * proximity);
          } else if (d < col.radius + 0.075) b.acc.addScaledVector(diff.normalize(), 2.5);
        }
      }

      // Strict in-tank water volume boundaries
      const minY = getSubstrateHeight(b.pos.x, b.pos.z) + 0.04;
      const maxY = 0.41;
      if (b.pos.x > 0.53) b.acc.x -= (b.pos.x - 0.53) * 18.0;
      if (b.pos.x < -0.53) b.acc.x -= (b.pos.x + 0.53) * 18.0;
      if (b.pos.z > 0.20) b.acc.z -= (b.pos.z - 0.20) * 18.0;
      if (b.pos.z < -0.20) b.acc.z -= (b.pos.z + 0.20) * 18.0;
      if (b.pos.y > maxY) b.acc.y -= (b.pos.y - maxY) * 20.0;
      if (b.pos.y < minY) b.acc.y += (minY - b.pos.y) * 20.0;

      b.vel.addScaledVector(b.acc, cDt);

      const horizSp = Math.hypot(b.vel.x, b.vel.z);
      const maxVy = horizSp * maxPitchSin;
      b.vel.y = clampVal(b.vel.y, -maxVy, maxVy);

      const sp = b.vel.length();
      const minSp = b.maxSpeed * 0.42;
      if (sp > b.maxSpeed) b.vel.multiplyScalar(b.maxSpeed / sp);
      else if (sp < minSp && sp > 0.0001) b.vel.multiplyScalar(minSp / sp);

      b.pos.addScaledVector(b.vel, cDt);
      // Hard clamp strictly inside water volume
      b.pos.x = clampVal(b.pos.x, -0.53, 0.53);
      b.pos.y = clampVal(b.pos.y, minY, maxY);
      b.pos.z = clampVal(b.pos.z, -0.20, 0.20);

      b.mesh.position.copy(b.pos);
      lookT.copy(b.pos).add(b.vel);
      b.mesh.lookAt(lookT);
      const beat = STATE.elapsed * 14 + b.phase;
      b.mesh.rotateY(.035 * Math.sin(beat));
      b.mesh.rotateZ(.06 * Math.sin(.5 * beat) + clampVal((b.vel.z*b.acc.x-b.vel.x*b.acc.z)*.8,-.17,.17));

      if (b.isGlb && b.child) {
        b.child.rotation.z = Math.sin(STATE.elapsed * 11.0 + b.phase) * 0.08;
      }
    }
    syncEyes();
  }

  spawnProceduralSpecies('rummynose');
  return { spawnProceduralSpecies, updateBoids, attractor, schoolGroup, get boids() { return boids; } };
}


export {
  TANK, STATE, uTime, uFlow, uCaustics, uRippleCenter, uRippleTime, uSunTint, uDuskMix, uMoonMix,
  clampVal, getSubstrateHeight, createStudioEnvironment, buildTankAndStudio, buildSubstrate, buildHardscape,
  buildAquaticFlora, buildWaterAndParticles, buildFishSystem
};
