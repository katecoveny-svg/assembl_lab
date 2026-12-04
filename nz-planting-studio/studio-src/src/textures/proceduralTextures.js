// Regenerated from the live studio-v9.2 bundle (see studio-src/README.md).
import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three';

function makeSeededRand$1(seed) {
  let s = seed >>> 0;
  return () => {
    s = s * 1664525 + 1013904223 >>> 0;
    return s / 4294967296;
  };
}
function makeCanvasTexture(drawFn, size = 512, repeat = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  drawFn(ctx, size);
  const tex = new CanvasTexture(canvas);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  tex.repeat.set(repeat, repeat);
  tex.needsUpdate = true;
  return tex;
}
function drawWrapped(S, x, y, margin, drawAt) {
  drawAt(x, y);
  if (x < margin) {
    drawAt(x + S, y);
  }
  if (x > S - margin) {
    drawAt(x - S, y);
  }
  if (y < margin) {
    drawAt(x, y + S);
  }
  if (y > S - margin) {
    drawAt(x, y - S);
  }
}
function heightCanvasToNormalTexture(drawHeightFn, size = 512, strength = 2.6, repeat = 1) {
  if (innerWidth < 700 && document.documentElement.classList.contains("agency-garden")) {
    size = Math.min(256, size);
  }
  const srcCanvas = document.createElement("canvas");
  srcCanvas.width = size;
  srcCanvas.height = size;
  const sctx = srcCanvas.getContext("2d");
  drawHeightFn(sctx, size);
  const srcData = sctx.getImageData(0, 0, size, size).data;
  const h = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    h[i] = srcData[i * 4] / 255;
  }
  const outCanvas = document.createElement("canvas");
  outCanvas.width = size;
  outCanvas.height = size;
  const octx = outCanvas.getContext("2d");
  const outImg = octx.createImageData(size, size);
  const out = outImg.data;
  const mask = size - 1;
  for (let y = 0; y < size; y++) {
    const ym = y - 1 & mask;
    const yp = y + 1 & mask;
    for (let x = 0; x < size; x++) {
      const xm = x - 1 & mask;
      const xp = x + 1 & mask;
      const tl = h[ym * size + xm];
      const t = h[ym * size + x];
      const tr = h[ym * size + xp];
      const l = h[y * size + xm];
      const r = h[y * size + xp];
      const bl = h[yp * size + xm];
      const b = h[yp * size + x];
      const br = h[yp * size + xp];
      const dx = tr + r * 2 + br - (tl + l * 2 + bl);
      const dy = bl + b * 2 + br - (tl + t * 2 + tr);
      let nx = -dx * strength;
      let ny = dy * strength;
      let nz = 1;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;
      const idx = (y * size + x) * 4;
      out[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }
  octx.putImageData(outImg, 0, 0);
  const tex = new CanvasTexture(outCanvas);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.colorSpace = NoColorSpace;
  tex.anisotropy = 8;
  tex.repeat.set(repeat, repeat);
  tex.needsUpdate = true;
  return tex;
}
function createNZNormalTextures() {
  const concrete = heightCanvasToNormalTexture((ctx, S) => {
    const rand2 = makeSeededRand$1(901);
    ctx.fillStyle = "#c8c8c8";
    ctx.fillRect(0, 0, S, S);
    const boards = 16;
    const bh = S / boards;
    for (let i = 0; i < boards; i++) {
      const y = i * bh;
      const base = 188 + Math.floor((rand2() - 0.5) * 26);
      ctx.fillStyle = `rgb(${base},${base},${base})`;
      ctx.fillRect(0, y, S, bh - 2.2);
      for (let g = 0; g < 18; g++) {
        const gy = y + 2 + rand2() * (bh - 5);
        const gv = base + Math.floor((rand2() - 0.5) * 24);
        ctx.strokeStyle = `rgb(${gv},${gv},${gv})`;
        ctx.lineWidth = 0.8 + rand2() * 1.1;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(S, gy + (rand2() - 0.5) * 1.5);
        ctx.stroke();
      }
      ctx.fillStyle = "#383838";
      ctx.fillRect(0, y + bh - 2.2, S, 2.2);
      if (i % 4 === 1) {
        for (let hx = S * 0.25; hx < S; hx += S * 0.5) {
          const cy = y + bh * 0.5;
          const grad = ctx.createRadialGradient(hx, cy, 1.5, hx, cy, 8.5);
          grad.addColorStop(0, "#181818");
          grad.addColorStop(0.65, "#484848");
          grad.addColorStop(1, `rgb(${base},${base},${base})`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(hx, cy, 8.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    for (let i = 0; i < 2400; i++) {
      const x = rand2() * S;
      const y = rand2() * S;
      const v = rand2() > 0.7 ? 120 : 210;
      ctx.fillStyle = `rgba(${v},${v},${v},0.32)`;
      ctx.fillRect(x, y, 1.8, 1.8);
    }
  }, 512, 2.8);
  const cedar = heightCanvasToNormalTexture((ctx, S) => {
    const rand2 = makeSeededRand$1(902);
    ctx.fillStyle = "#202020";
    ctx.fillRect(0, 0, S, S);
    const slats = 24;
    const sw = S / slats;
    const gap = 3.2;
    for (let i = 0; i < slats; i++) {
      const x = i * sw + gap * 0.5;
      const w = sw - gap;
      const base = 195 + Math.floor((rand2() - 0.5) * 24);
      const grad = ctx.createLinearGradient(x, 0, x + w, 0);
      grad.addColorStop(0, "#707070");
      grad.addColorStop(0.12, `rgb(${base},${base},${base})`);
      grad.addColorStop(0.88, `rgb(${base},${base},${base})`);
      grad.addColorStop(1, "#707070");
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, w, S);
      for (let g = 0; g < 14; g++) {
        const gx = x + 2 + rand2() * (w - 4);
        const gv = base + Math.floor((rand2() - 0.5) * 32);
        ctx.strokeStyle = `rgba(${gv},${gv},${gv},0.45)`;
        ctx.lineWidth = 0.7 + rand2() * 0.8;
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx + (rand2() - 0.5) * 1.5, S);
        ctx.stroke();
      }
    }
  }, 512, 3);
  const kwila = heightCanvasToNormalTexture((ctx, S) => {
    const rand2 = makeSeededRand$1(903);
    ctx.fillStyle = "#181818";
    ctx.fillRect(0, 0, S, S);
    const boards = 8;
    const bh = S / boards;
    const gap = 4.2;
    for (let b = 0; b < boards; b++) {
      const y = b * bh + gap * 0.5;
      const h = bh - gap;
      const base = 198 + Math.floor((rand2() - 0.5) * 18);
      const grad = ctx.createLinearGradient(0, y, 0, y + h);
      grad.addColorStop(0, "#6a6a6a");
      grad.addColorStop(0.08, `rgb(${base},${base},${base})`);
      grad.addColorStop(0.92, `rgb(${base},${base},${base})`);
      grad.addColorStop(1, "#6a6a6a");
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, S, h);
      for (let i = 0; i < 42; i++) {
        const gy = y + 2 + rand2() * (h - 4);
        const gv = base + Math.floor((rand2() - 0.5) * 28);
        ctx.strokeStyle = `rgba(${gv},${gv},${gv},0.42)`;
        ctx.lineWidth = 0.8 + rand2() * 1.2;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(S * 0.33, gy + (rand2() - 0.5) * 2.5, S * 0.66, gy + (rand2() - 0.5) * 2.5, S, gy);
        ctx.stroke();
      }
    }
  }, 512, 2.7);
  const basalt = heightCanvasToNormalTexture((ctx, S) => {
    const rand2 = makeSeededRand$1(904);
    ctx.fillStyle = "#c8c8c8";
    ctx.fillRect(0, 0, S, S);
    const slabs = 4;
    const sw = S / slabs;
    for (let i = 0; i < slabs; i++) {
      const x = i * sw;
      const base = 196 + Math.floor((rand2() - 0.5) * 14);
      ctx.fillStyle = `rgb(${base},${base},${base})`;
      ctx.fillRect(x + 2, 0, sw - 4, S);
      ctx.fillStyle = "#4a4a4a";
      ctx.fillRect(x, 0, 2.5, S);
    }
    for (let i = 0; i < 4200; i++) {
      const x = rand2() * S;
      const y = rand2() * S;
      const r = 0.8 + rand2() * 2.1;
      const v = rand2() > 0.72 ? 128 : 184 + Math.floor(rand2() * 34);
      ctx.fillStyle = `rgba(${v},${v},${v},0.42)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 512, 2);
  const pavers = heightCanvasToNormalTexture((ctx, S) => {
    const rand2 = makeSeededRand$1(905);
    ctx.fillStyle = "#242424";
    ctx.fillRect(0, 0, S, S);
    const cols = 4;
    const rows = 8;
    const pw = S / cols;
    const ph = S / rows;
    const gap = 4.5;
    for (let r = 0; r < rows; r++) {
      const offset = r % 2 * (pw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * pw + offset + gap * 0.5;
        const y = r * ph + gap * 0.5;
        const w = pw - gap;
        const h = ph - gap;
        const base = 196 + Math.floor((rand2() - 0.5) * 18);
        ctx.fillStyle = "#909090";
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = `rgb(${base},${base},${base})`;
        ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
        for (let k = 0; k < 45; k++) {
          const sx = x + 3 + rand2() * (w - 6);
          const sy = y + 3 + rand2() * (h - 6);
          const v = base + Math.floor((rand2() - 0.5) * 32);
          ctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
          ctx.fillRect(sx, sy, 1.8, 1.8);
        }
      }
    }
  }, 512, 2.9);
  const mulch = heightCanvasToNormalTexture((ctx, S) => {
    const rand2 = makeSeededRand$1(906);
    ctx.fillStyle = "#383838";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 1650; i++) {
      const x = rand2() * S;
      const y = rand2() * S;
      const w = 9 + rand2() * 22;
      const h = 4.5 + rand2() * 9;
      const ang = rand2() * Math.PI;
      const tone = 115 + Math.floor(rand2() * 115);
      drawWrapped(S, x, y, 24, (ox, oy) => {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(ang);
        ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
        ctx.beginPath();
        ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 2.5);
        ctx.fill();
        ctx.strokeStyle = `rgba(${Math.min(255, tone + 28)},${Math.min(255, tone + 28)},${Math.min(255, tone + 28)},0.5)`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-w * 0.35, 0);
        ctx.lineTo(w * 0.35, 0);
        ctx.stroke();
        ctx.restore();
      });
    }
  }, 512, 2.6);
  const greywacke = heightCanvasToNormalTexture((ctx, S) => {
    const rand2 = makeSeededRand$1(907);
    ctx.fillStyle = "#2c2c2c";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 2100; i++) {
      const x = rand2() * S;
      const y = rand2() * S;
      const r = 4.5 + rand2() * 7.2;
      const sides = 4 + Math.floor(rand2() * 3);
      const baseAng = rand2() * Math.PI * 2;
      const tone = 120 + Math.floor(rand2() * 120);
      const pts = [];
      for (let s = 0; s < sides; s++) {
        const a = baseAng + s / sides * Math.PI * 2 + (rand2() - 0.5) * 0.45;
        const rad = r * (0.68 + rand2() * 0.52);
        pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
      }
      drawWrapped(S, x, y, 16, (ox, oy) => {
        ctx.save();
        ctx.translate(ox, oy);
        const grad = ctx.createLinearGradient(-r, -r, r, r);
        grad.addColorStop(0, `rgb(${Math.min(255, tone + 35)},${Math.min(255, tone + 35)},${Math.min(255, tone + 35)})`);
        grad.addColorStop(1, `rgb(${Math.max(40, tone - 45)},${Math.max(40, tone - 45)},${Math.max(40, tone - 45)})`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let s = 1; s < sides; s++) {
          ctx.lineTo(pts[s][0], pts[s][1]);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
    }
  }, 512, 2.8);
  return {
    concrete: concrete,
    cedar: cedar,
    kwila: kwila,
    basalt: basalt,
    pavers: pavers,
    mulch: mulch,
    greywacke: greywacke
  };
}
function createNZSurfaceTextures() {
  const lawn = makeCanvasTexture((ctx, S) => {
    const rand2 = makeSeededRand$1(109);
    ctx.fillStyle = "#3f5a29";
    ctx.fillRect(0, 0, S, S);
    const bandCount = 4;
    const bandW = S / bandCount;
    for (let b = 0; b < bandCount; b++) {
      const x0 = b * bandW;
      const isLight = b % 2 === 0;
      const grad = ctx.createLinearGradient(x0, 0, x0 + bandW, 0);
      if (isLight) {
        grad.addColorStop(0, "rgba(76, 104, 49, 0.04)");
        grad.addColorStop(0.18, "rgba(76, 104, 49, 0.24)");
        grad.addColorStop(0.82, "rgba(76, 104, 49, 0.24)");
        grad.addColorStop(1, "rgba(76, 104, 49, 0.04)");
      } else {
        grad.addColorStop(0, "rgba(42, 62, 26, 0.04)");
        grad.addColorStop(0.18, "rgba(42, 62, 26, 0.22)");
        grad.addColorStop(0.82, "rgba(42, 62, 26, 0.22)");
        grad.addColorStop(1, "rgba(42, 62, 26, 0.04)");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x0, 0, bandW, S);
    }
    for (let i = 0; i < 720; i++) {
      const x = rand2() * S;
      const y = rand2() * S;
      const r = 8 + rand2() * 26;
      const roll = rand2();
      ctx.fillStyle = roll < 0.42 ? "rgba(48, 72, 29, 0.24)" : roll < 0.8 ? "rgba(74, 102, 46, 0.20)" : "rgba(54, 46, 31, 0.16)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 2200; i++) {
      const x = rand2() * S;
      const y = rand2() * S;
      ctx.fillStyle = rand2() > 0.5 ? "rgba(34, 30, 20, 0.24)" : "rgba(46, 66, 26, 0.28)";
      ctx.fillRect(x, y, 1.6, 1.6);
    }
    for (let i = 0; i < 13500; i++) {
      const x = rand2() * S;
      const y = rand2() * S;
      const len = 3.5 + rand2() * 8.5;
      const ang = (rand2() - 0.5) * 1.5 - Math.PI * 0.5;
      const g = Math.floor(66 + rand2() * 40);
      const r = Math.floor(g * (0.68 + rand2() * 0.11));
      const b = Math.floor(g * (0.4 + rand2() * 0.09));
      ctx.strokeStyle = `rgba(${r},${g},${b},${0.42 + rand2() * 0.44})`;
      ctx.lineWidth = 0.7 + rand2() * 0.85;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
  });
  const mulch = makeCanvasTexture((ctx, S) => {
    const rand2 = makeSeededRand$1(202);
    ctx.fillStyle = "#655343";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 480; i++) {
      const x = rand2() * S;
      const y = rand2() * S;
      const r = 10 + rand2() * 26;
      ctx.fillStyle = rand2() > 0.5 ? "rgba(117, 97, 78, 0.22)" : "rgba(78, 63, 50, 0.22)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 3400; i++) {
      const x = rand2() * S;
      const y = rand2() * S;
      const r = 84 + Math.floor(rand2() * 38);
      const g = Math.floor(r * 0.82);
      const b = Math.floor(r * 0.66);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, 2.6, 2.6);
    }
    for (let i = 0; i < 1650; i++) {
      const x = rand2() * S;
      const y = rand2() * S;
      const w = 7 + rand2() * 19;
      const h = 3.5 + rand2() * 7.5;
      const ang = rand2() * Math.PI;
      const r = 88 + Math.floor(rand2() * 34);
      const g = Math.floor(r * (0.8 + rand2() * 0.05));
      const b = Math.floor(r * (0.63 + rand2() * 0.05));
      drawWrapped(S, x, y, 22, (ox, oy) => {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(ang);
        ctx.fillStyle = "rgba(42, 32, 24, 0.34)";
        ctx.fillRect(-w * 0.5 + 1.2, -h * 0.5 + 1.2, w, h);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(${Math.min(255, r + 28)},${Math.min(255, g + 22)},${Math.min(255, b + 16)},0.32)`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(-w * 0.35, 0);
        ctx.lineTo(w * 0.35, 0);
        ctx.stroke();
        ctx.restore();
      });
    }
  });
  const pine_bark = makeCanvasTexture((ctx, S) => {
    const rand2 = makeSeededRand$1(212);
    ctx.fillStyle = "#24140c";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 1200; i++) {
      const x = rand2() * S;
      const y = rand2() * S;
      const w = 14 + rand2() * 24;
      const h = 9 + rand2() * 15;
      const ang = rand2() * Math.PI;
      const r = 74 + Math.floor(rand2() * 44);
      const g = 42 + Math.floor(rand2() * 26);
      const b = 26 + Math.floor(rand2() * 16);
      drawWrapped(S, x, y, 26, (ox, oy) => {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(ang);
        ctx.fillStyle = "rgba(10,5,2,0.68)";
        ctx.beginPath();
        ctx.roundRect(-w * 0.5 + 2, -h * 0.5 + 2, w, h, 5);
        ctx.fill();
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 5);
        ctx.fill();
        ctx.strokeStyle = `rgba(${Math.min(255, r + 32)},${Math.min(255, g + 22)},${Math.min(255, b + 14)},0.34)`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-w * 0.32, -h * 0.12);
        ctx.lineTo(w * 0.32, h * 0.12);
        ctx.stroke();
        ctx.restore();
      });
    }
  });
  const woodchip = makeCanvasTexture((ctx, S) => {
    const rand2 = makeSeededRand$1(222);
    ctx.fillStyle = "#3c2e1f";
    ctx.fillRect(0, 0, S, S);
    const palettes = [[158, 128, 92], [134, 102, 68], [176, 148, 108], [108, 82, 54], [146, 118, 84], [92, 70, 48]];
    for (let i = 0; i < 2100; i++) {
      const x = rand2() * S;
      const y = rand2() * S;
      const w = 10 + rand2() * 24;
      const h = 3.5 + rand2() * 7.5;
      const ang = rand2() * Math.PI;
      const col = palettes[Math.floor(rand2() * palettes.length)];
      const shade = 0.85 + rand2() * 0.3;
      drawWrapped(S, x, y, 22, (ox, oy) => {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(ang);
        ctx.fillStyle = "rgba(20,14,8,0.55)";
        ctx.fillRect(-w * 0.5 + 1.2, -h * 0.5 + 1.2, w, h);
        ctx.fillStyle = `rgb(${Math.min(255, Math.floor(col[0] * shade))},${Math.min(255, Math.floor(col[1] * shade))},${Math.min(255, Math.floor(col[2] * shade))})`;
        ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
        ctx.restore();
      });
    }
  });
  const greywacke = makeCanvasTexture((ctx, S) => {
    const rand2 = makeSeededRand$1(414);
    ctx.fillStyle = "#2d3034";
    ctx.fillRect(0, 0, S, S);
    const palettes = [[88, 92, 98], [72, 76, 82], [116, 120, 126], [138, 142, 148], [62, 66, 70], [102, 104, 106], [156, 160, 165]];
    for (let i = 0; i < 2400; i++) {
      const x = rand2() * S;
      const y = rand2() * S;
      const r = 4.2 + rand2() * 6.8;
      const sides = 4 + Math.floor(rand2() * 3);
      const baseAng = rand2() * Math.PI * 2;
      const col = palettes[Math.floor(rand2() * palettes.length)];
      const shade = 0.82 + rand2() * 0.34;
      const pts = [];
      for (let s = 0; s < sides; s++) {
        const a = baseAng + s / sides * Math.PI * 2 + (rand2() - 0.5) * 0.45;
        const rad = r * (0.68 + rand2() * 0.52);
        pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
      }
      drawWrapped(S, x, y, 16, (ox, oy) => {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.fillStyle = "rgba(12,14,16,0.62)";
        ctx.beginPath();
        ctx.moveTo(pts[0][0] + 1.2, pts[0][1] + 1.4);
        for (let s = 1; s < sides; s++) {
          ctx.lineTo(pts[s][0] + 1.2, pts[s][1] + 1.4);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = `rgb(${Math.min(255, Math.floor(col[0] * shade))},${Math.min(255, Math.floor(col[1] * shade))},${Math.min(255, Math.floor(col[2] * shade))})`;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let s = 1; s < sides; s++) {
          ctx.lineTo(pts[s][0], pts[s][1]);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = `rgba(220,226,235,${0.14 + rand2() * 0.22})`;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        ctx.lineTo(pts[1][0], pts[1][1]);
        ctx.stroke();
        ctx.restore();
      });
    }
  });
  const limestone = makeCanvasTexture((ctx, S) => {
    const rand2 = makeSeededRand$1(515);
    ctx.fillStyle = "#9e9b92";
    ctx.fillRect(0, 0, S, S);
    const palettes = [[226, 224, 216], [212, 208, 198], [238, 236, 230], [196, 193, 184], [220, 218, 212], [182, 179, 170]];
    for (let i = 0; i < 2200; i++) {
      const x = rand2() * S;
      const y = rand2() * S;
      const r = 4.5 + rand2() * 7.2;
      const sides = 4 + Math.floor(rand2() * 3);
      const baseAng = rand2() * Math.PI * 2;
      const col = palettes[Math.floor(rand2() * palettes.length)];
      const pts = [];
      for (let s = 0; s < sides; s++) {
        const a = baseAng + s / sides * Math.PI * 2 + (rand2() - 0.5) * 0.42;
        const rad = r * (0.7 + rand2() * 0.48);
        pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
      }
      drawWrapped(S, x, y, 16, (ox, oy) => {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.fillStyle = "rgba(72,68,60,0.42)";
        ctx.beginPath();
        ctx.moveTo(pts[0][0] + 1.2, pts[0][1] + 1.4);
        for (let s = 1; s < sides; s++) {
          ctx.lineTo(pts[s][0] + 1.2, pts[s][1] + 1.4);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let s = 1; s < sides; s++) {
          ctx.lineTo(pts[s][0], pts[s][1]);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
    }
  });
  const pebbles = makeCanvasTexture((ctx, S) => {
    const rand2 = makeSeededRand$1(404);
    ctx.fillStyle = "#2c2a26";
    ctx.fillRect(0, 0, S, S);
    const palettes = [[130, 127, 120], [104, 100, 92], [150, 144, 132], [88, 92, 96], [142, 129, 108], [114, 111, 104], [74, 73, 70]];
    for (let i = 0; i < 950; i++) {
      const x = rand2() * S;
      const y = rand2() * S;
      const rx = 5 + rand2() * 11;
      const ry = 4 + rand2() * 8;
      const ang = rand2() * Math.PI;
      const col = palettes[Math.floor(rand2() * palettes.length)];
      const shade = 0.84 + rand2() * 0.3;
      drawWrapped(S, x, y, 20, (ox, oy) => {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(ang);
        ctx.fillStyle = "rgba(12,11,10,0.55)";
        ctx.beginPath();
        ctx.ellipse(1.5, 1.8, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        const grad = ctx.createRadialGradient(-rx * 0.25, -ry * 0.25, 1, 0, 0, Math.max(rx, ry));
        grad.addColorStop(0, `rgb(${Math.min(255, col[0] * shade + 24)},${Math.min(255, col[1] * shade + 22)},${Math.min(255, col[2] * shade + 18)})`);
        grad.addColorStop(1, `rgb(${Math.floor(col[0] * shade * 0.72)},${Math.floor(col[1] * shade * 0.72)},${Math.floor(col[2] * shade * 0.72)})`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }
  });
  const black_stones = makeCanvasTexture((ctx, S) => {
    const rand2 = makeSeededRand$1(707);
    ctx.fillStyle = "#0d0f11";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 860; i++) {
      const x = rand2() * S;
      const y = rand2() * S;
      const rx = 6 + rand2() * 11;
      const ry = 4.5 + rand2() * 8;
      const ang = rand2() * Math.PI;
      const v = 24 + Math.floor(rand2() * 24);
      drawWrapped(S, x, y, 20, (ox, oy) => {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(ang);
        ctx.fillStyle = "rgba(0,0,0,0.75)";
        ctx.beginPath();
        ctx.ellipse(1.6, 2, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        const grad = ctx.createRadialGradient(-rx * 0.3, -ry * 0.3, 0.8, 0, 0, Math.max(rx, ry));
        grad.addColorStop(0, `rgb(${v + 56},${v + 60},${v + 66})`);
        grad.addColorStop(0.35, `rgb(${v + 12},${v + 14},${v + 18})`);
        grad.addColorStop(1, `rgb(${Math.max(8, v - 12)},${Math.max(9, v - 11)},${Math.max(11, v - 9)})`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }
  });
  const pavers = makeCanvasTexture((ctx, S) => {
    const rand2 = makeSeededRand$1(303);
    ctx.fillStyle = "#252729";
    ctx.fillRect(0, 0, S, S);
    const cols = 4;
    const rows = 8;
    const pw = S / cols;
    const ph = S / rows;
    const gap = 3.5;
    for (let r = 0; r < rows; r++) {
      const offset = r % 2 * (pw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * pw + offset + gap * 0.5;
        const y = r * ph + gap * 0.5;
        const w = pw - gap;
        const h = ph - gap;
        const base = 58 + Math.floor((rand2() - 0.5) * 14);
        ctx.fillStyle = `rgb(${base},${base + 2},${base + 5})`;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = "rgba(145,152,160,0.22)";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
        for (let k = 0; k < 55; k++) {
          const sx = x + 2 + rand2() * (w - 4);
          const sy = y + 2 + rand2() * (h - 4);
          const v = base + Math.floor((rand2() - 0.5) * 32);
          ctx.fillStyle = `rgba(${v},${v + 1},${v + 3},0.55)`;
          ctx.fillRect(sx, sy, 1.5, 1.5);
        }
      }
    }
  });
  const schist = makeCanvasTexture((ctx, S) => {
    const rand2 = makeSeededRand$1(505);
    ctx.fillStyle = "#34322c";
    ctx.fillRect(0, 0, S, S);
    const pts = [];
    const n = 22;
    for (let i = 0; i < n; i++) {
      pts.push({
        x: rand2() * S,
        y: rand2() * S,
        r: 104 + Math.floor((rand2() - 0.5) * 32),
        g: 101 + Math.floor((rand2() - 0.5) * 28),
        b: 90 + Math.floor((rand2() - 0.5) * 24),
        gold: rand2() > 0.65 ? 16 : 0
      });
    }
    const img = ctx.getImageData(0, 0, S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        let d1 = 1000000000;
        let d2 = 1000000000;
        let best = pts[0];
        for (let i = 0; i < n; i++) {
          let dx = Math.abs(x - pts[i].x);
          let dy = Math.abs(y - pts[i].y);
          if (dx > S * 0.5) {
            dx = S - dx;
          }
          if (dy > S * 0.5) {
            dy = S - dy;
          }
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < d1) {
            d2 = d1;
            d1 = dist;
            best = pts[i];
          } else if (dist < d2) {
            d2 = dist;
          }
        }
        const edge = d2 - d1;
        const idx = (y * S + x) * 4;
        if (edge < 4.5) {
          d[idx] = 44;
          d[idx + 1] = 42;
          d[idx + 2] = 37;
          d[idx + 3] = 255;
        } else {
          const grain = Math.sin(x * 0.14 + y * 0.05) * 7 + (rand2() - 0.5) * 14;
          const sheen2 = edge < 9 ? 10 : 0;
          d[idx] = Math.max(0, Math.min(255, best.r + best.gold + grain + sheen2));
          d[idx + 1] = Math.max(0, Math.min(255, best.g + best.gold * 0.7 + grain + sheen2));
          d[idx + 2] = Math.max(0, Math.min(255, best.b + grain + sheen2));
          d[idx + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  });
  const kwila = makeCanvasTexture((ctx, S) => {
    const rand2 = makeSeededRand$1(606);
    ctx.fillStyle = "#1c100a";
    ctx.fillRect(0, 0, S, S);
    const boards = 8;
    const bh = S / boards;
    const gap = 3.5;
    for (let b = 0; b < boards; b++) {
      const y = b * bh + gap * 0.5;
      const h = bh - gap;
      const tone = (rand2() - 0.5) * 20;
      const r = Math.floor(108 + tone);
      const g = Math.floor(60 + tone * 0.6);
      const bl = Math.floor(36 + tone * 0.4);
      ctx.fillStyle = `rgb(${r},${g},${bl})`;
      ctx.fillRect(0, y, S, h);
      for (let i = 0; i < 65; i++) {
        const gy = y + rand2() * h;
        const alpha = 0.06 + rand2() * 0.14;
        ctx.strokeStyle = rand2() > 0.5 ? `rgba(52,24,10,${alpha})` : `rgba(165,104,66,${alpha})`;
        ctx.lineWidth = 0.7 + rand2() * 1.4;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(S * 0.33, gy + (rand2() - 0.5) * 3, S * 0.66, gy + (rand2() - 0.5) * 3, S, gy);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(205,148,108,0.16)";
      ctx.fillRect(0, y, S, 1.5);
    }
  });
  return {
    lawn: lawn,
    mulch: mulch,
    pine_bark: pine_bark,
    woodchip: woodchip,
    greywacke: greywacke,
    limestone: limestone,
    pebbles: pebbles,
    black_stones: black_stones,
    pavers: pavers,
    schist: schist,
    kwila: kwila
  };
}

export { createNZNormalTextures, createNZSurfaceTextures };
