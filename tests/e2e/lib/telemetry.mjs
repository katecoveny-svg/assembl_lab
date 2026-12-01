import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { SCREENSHOTS_DIR } from './servers.mjs';

export function buildTelemetryInitScript() {
  return (opts = {}) => {
    const forceWebGL2 = Boolean(opts && opts.forceWebGL2);
    if (forceWebGL2) {
      try {
        delete Navigator.prototype.gpu;
      } catch {
        // ignore if non-configurable
      }
      if ('gpu' in navigator || navigator.gpu !== undefined) {
        try {
          Object.defineProperty(Navigator.prototype, 'gpu', {
            get: () => undefined,
            configurable: true,
          });
        } catch {
          // ignore
        }
      }
    }

    if (window.__e2e) return;
    const state = {
      nanVertices: [],
      shaderErrors: [],
      webgpuErrors: [],
      contextLostCount: 0,
      bufferUploadsScanned: 0,
    };
    window.__e2e = state;

    function scanFloatArray(arr, api, byteLength, start = 0, len = arr.length - start) {
      state.bufferUploadsScanned++;
      const end = Math.min(arr.length, start + len);
      for (let i = start; i < end; i++) {
        const v = arr[i];
        if (!Number.isFinite(v)) {
          if (state.nanVertices.length < 25) {
            state.nanVertices.push({
              api,
              byteLength,
              badIndex: i,
              value: String(v),
              stack: new Error().stack?.split('\n').slice(1, 5).join(' | ') || '',
            });
          }
          break;
        }
      }
    }

    function wrapWebGLProto(Proto, apiName) {
      if (!Proto || Proto.__e2eWrapped) return;
      Proto.__e2eWrapped = true;

      const origBufferData = Proto.bufferData;
      Proto.bufferData = function (target, data, usage, srcOffset, length) {
        if (target === 0x8892 && data instanceof Float32Array) {
          const s = typeof srcOffset === 'number' ? srcOffset : 0;
          const l = typeof length === 'number' && length > 0 ? length : data.length - s;
          scanFloatArray(data, `${apiName}.bufferData`, data.byteLength, s, l);
        }
        return origBufferData.apply(this, arguments);
      };

      const origBufferSubData = Proto.bufferSubData;
      Proto.bufferSubData = function (target, dstByteOffset, data, srcOffset, length) {
        if (target === 0x8892 && data instanceof Float32Array) {
          const s = typeof srcOffset === 'number' ? srcOffset : 0;
          const l = typeof length === 'number' && length > 0 ? length : data.length - s;
          scanFloatArray(data, `${apiName}.bufferSubData`, data.byteLength, s, l);
        }
        return origBufferSubData.apply(this, arguments);
      };

      const origLinkProgram = Proto.linkProgram;
      const origGetProgramParam = Proto.getProgramParameter;
      const origGetProgramLog = Proto.getProgramInfoLog;
      Proto.linkProgram = function (program) {
        const res = origLinkProgram.apply(this, arguments);
        try {
          if (program && !origGetProgramParam.call(this, program, 0x8b82)) {
            const log = origGetProgramLog.call(this, program) || 'WebGL program link failed';
            state.shaderErrors.push({ api: apiName, type: 'linkProgram', message: log });
          }
        } catch {
          // ignore
        }
        return res;
      };
    }

    if (typeof WebGL2RenderingContext !== 'undefined') {
      wrapWebGLProto(WebGL2RenderingContext.prototype, 'webgl2');
    }
    if (typeof WebGLRenderingContext !== 'undefined') {
      wrapWebGLProto(WebGLRenderingContext.prototype, 'webgl1');
    }

    window.addEventListener(
      'webglcontextlost',
      () => {
        state.contextLostCount++;
      },
      true
    );

    if (!forceWebGL2 && typeof GPUDevice !== 'undefined') {
      const vertexBuffers = new WeakSet();

      if (typeof GPUAdapter !== 'undefined' && GPUAdapter.prototype.requestDevice && !GPUAdapter.prototype.__e2eWrapped) {
        GPUAdapter.prototype.__e2eWrapped = true;
        const origReqDevice = GPUAdapter.prototype.requestDevice;
        GPUAdapter.prototype.requestDevice = async function () {
          const dev = await origReqDevice.apply(this, arguments);
          try {
            dev.addEventListener('uncapturederror', (ev) => {
              state.webgpuErrors.push({
                type: 'uncapturederror',
                message: ev?.error?.message || String(ev?.error || 'unknown'),
              });
            });
          } catch {
            // ignore
          }
          return dev;
        };
      }

      if (!GPUDevice.prototype.__e2eWrapped) {
        GPUDevice.prototype.__e2eWrapped = true;
        const origCreateBuffer = GPUDevice.prototype.createBuffer;
        GPUDevice.prototype.createBuffer = function (desc) {
          const buf = origCreateBuffer.apply(this, arguments);
          if (desc && (desc.usage & 0x20) !== 0) {
            vertexBuffers.add(buf);
          }
          return buf;
        };

        const origCreateShaderModule = GPUDevice.prototype.createShaderModule;
        GPUDevice.prototype.createShaderModule = function () {
          const mod = origCreateShaderModule.apply(this, arguments);
          try {
            mod.getCompilationInfo?.().then((info) => {
              for (const m of info?.messages || []) {
                if (m.type === 'error') {
                  state.shaderErrors.push({
                    api: 'webgpu',
                    type: 'wgsl',
                    message: `${m.lineNum}:${m.linePos} ${m.message}`,
                  });
                }
              }
            });
          } catch {
            // ignore
          }
          return mod;
        };
      }

      if (typeof GPUBuffer !== 'undefined' && !GPUBuffer.prototype.__e2eWrapped) {
        GPUBuffer.prototype.__e2eWrapped = true;
        const origUnmap = GPUBuffer.prototype.unmap;
        GPUBuffer.prototype.unmap = function () {
          if (vertexBuffers.has(this)) {
            try {
              const range = this.getMappedRange();
              if (range && range.byteLength >= 4 && range.byteLength % 4 === 0) {
                scanFloatArray(new Float32Array(range), 'webgpu.unmap', range.byteLength);
              }
            } catch {
              // ignore unmapped or size mismatch
            }
          }
          return origUnmap.apply(this, arguments);
        };
      }

      if (typeof GPUQueue !== 'undefined' && !GPUQueue.prototype.__e2eWrapped) {
        GPUQueue.prototype.__e2eWrapped = true;
        const origWriteBuffer = GPUQueue.prototype.writeBuffer;
        GPUQueue.prototype.writeBuffer = function (buffer, bufferOffset, data, dataOffset, size) {
          if (vertexBuffers.has(buffer)) {
            if (data instanceof Float32Array) {
              const start = typeof dataOffset === 'number' ? dataOffset : 0;
              const len = typeof size === 'number' ? size : data.length - start;
              scanFloatArray(data, 'webgpu.writeBuffer', data.byteLength, start, len);
            } else if (data instanceof ArrayBuffer && data.byteLength % 4 === 0) {
              const startBytes = typeof dataOffset === 'number' ? dataOffset : 0;
              const lenBytes = typeof size === 'number' ? size : data.byteLength - startBytes;
              if (lenBytes >= 4 && startBytes % 4 === 0 && lenBytes % 4 === 0) {
                scanFloatArray(new Float32Array(data, startBytes, lenBytes / 4), 'webgpu.writeBuffer', lenBytes);
              }
            }
          }
          return origWriteBuffer.apply(this, arguments);
        };
      }
    }
  };
}

export function attachPageTelemetry(page, { ignoreConsolePatterns = [], allowServerErrors = false } = {}) {
  const pageErrors = [];
  const consoleErrors = [];
  const failedRequests = [];
  const serverErrors = [];

  page.on('pageerror', (err) => {
    pageErrors.push(err?.stack || err?.message || String(err));
  });

  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (ignoreConsolePatterns.some((re) => re.test(text))) return;
    consoleErrors.push(text);
  });

  page.on('requestfailed', (req) => {
    failedRequests.push({
      url: req.url(),
      method: req.method(),
      failure: req.failure()?.errorText || 'failed',
    });
  });

  page.on('response', (res) => {
    if (!allowServerErrors && res.status() >= 500) {
      serverErrors.push({ url: res.url(), status: res.status() });
    }
  });

  return {
    pageErrors,
    consoleErrors,
    failedRequests,
    serverErrors,
    reset() {
      pageErrors.length = 0;
      consoleErrors.length = 0;
      failedRequests.length = 0;
      serverErrors.length = 0;
    },
    async getBrowserStats() {
      return page.evaluate(() => {
        return window.__e2e || { nanVertices: [], shaderErrors: [], webgpuErrors: [], contextLostCount: 0, bufferUploadsScanned: 0 };
      });
    },
    async assertClean({ label = 'page', allowConsoleErrors = false, allowRequestFailed = false, allowServer5xx = false } = {}) {
      assert.deepEqual(pageErrors, [], `[${label}] Uncaught pageerror(s): ${pageErrors.join('\n')}`);
      if (!allowConsoleErrors) {
        assert.deepEqual(consoleErrors, [], `[${label}] Console error(s): ${consoleErrors.join('\n')}`);
      }
      if (!allowRequestFailed) {
        assert.deepEqual(failedRequests, [], `[${label}] Failed network request(s): ${JSON.stringify(failedRequests)}`);
      }
      if (!allowServer5xx) {
        assert.deepEqual(serverErrors, [], `[${label}] HTTP 5xx response(s): ${JSON.stringify(serverErrors)}`);
      }

      const browserStats = await this.getBrowserStats();
      assert.deepEqual(browserStats.nanVertices, [], `[${label}] NaN/Infinity vertices uploaded: ${JSON.stringify(browserStats.nanVertices)}`);
      assert.deepEqual(browserStats.shaderErrors, [], `[${label}] Shader compilation/link error(s): ${JSON.stringify(browserStats.shaderErrors)}`);
      assert.deepEqual(browserStats.webgpuErrors, [], `[${label}] WebGPU uncaptured error(s): ${JSON.stringify(browserStats.webgpuErrors)}`);
      assert.equal(browserStats.contextLostCount, 0, `[${label}] WebGL context lost ${browserStats.contextLostCount} times`);
    },
  };
}

export async function waitAnimationFrames(page, count = 4) {
  await page.evaluate(
    (n) =>
      new Promise((resolve) => {
        let i = 0;
        function step() {
          if (++i >= n) resolve();
          else requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }),
    count
  );
}

/** Decode 8-bit PNG buffer (IHDR + IDAT) and compute sampled RGB variance & non-black coverage. */
export function inspectPngVariance(pngBuffer) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(pngBuffer.subarray(0, 8).equals(sig), 'Buffer is not a valid PNG');

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatParts = [];

  while (offset + 8 <= pngBuffer.length) {
    const len = pngBuffer.readUInt32BE(offset);
    const type = pngBuffer.toString('ascii', offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + len;
    if (type === 'IHDR') {
      width = pngBuffer.readUInt32BE(dataStart);
      height = pngBuffer.readUInt32BE(dataStart + 4);
      bitDepth = pngBuffer[dataStart + 8];
      colorType = pngBuffer[dataStart + 9];
    } else if (type === 'IDAT') {
      idatParts.push(pngBuffer.subarray(dataStart, dataEnd));
    } else if (type === 'IEND') {
      break;
    }
    offset = dataEnd + 4;
  }

  assert.ok(width > 0 && height > 0, `Invalid PNG dimensions ${width}x${height}`);
  assert.equal(bitDepth, 8, `Unsupported PNG bit depth ${bitDepth}`);
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : 0;
  assert.ok(bpp > 0, `Unsupported PNG colorType ${colorType}`);

  const raw = zlib.inflateSync(Buffer.concat(idatParts));
  const stride = width * bpp;
  const prevRow = new Uint8Array(stride);
  const currRow = new Uint8Array(stride);

  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };

  let minLum = 255;
  let maxLum = 0;
  let nonBlack = 0;
  let samples = 0;
  const distinctBuckets = new Set();
  const yStep = Math.max(1, Math.floor(height / 64));
  const xStep = Math.max(1, Math.floor(width / 64));

  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    const filter = raw[rowStart];
    for (let i = 0; i < stride; i++) {
      const x = raw[rowStart + 1 + i];
      const a = i >= bpp ? currRow[i - bpp] : 0;
      const b = prevRow[i];
      const c = i >= bpp ? prevRow[i - bpp] : 0;
      let val = x;
      if (filter === 1) val = (x + a) & 0xff;
      else if (filter === 2) val = (x + b) & 0xff;
      else if (filter === 3) val = (x + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) val = (x + paeth(a, b, c)) & 0xff;
      currRow[i] = val;
    }
    if (y % yStep === 0) {
      for (let x = 0; x < width; x += xStep) {
        const p = x * bpp;
        const r = currRow[p];
        const g = currRow[p + 1];
        const bl = currRow[p + 2];
        const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * bl);
        if (lum < minLum) minLum = lum;
        if (lum > maxLum) maxLum = lum;
        if (r > 4 || g > 4 || bl > 4) nonBlack++;
        distinctBuckets.add(`${r >> 4},${g >> 4},${bl >> 4}`);
        samples++;
      }
    }
    prevRow.set(currRow);
  }

  return {
    width,
    height,
    samples,
    minLum,
    maxLum,
    lumRange: maxLum - minLum,
    nonBlackRatio: samples > 0 ? nonBlack / samples : 0,
    distinctColors: distinctBuckets.size,
  };
}

export async function assertCanvasRendered(page, selectorOrLocator = 'canvas', { label = 'canvas', minWidth = 300, minHeight = 200 } = {}) {
  const loc = typeof selectorOrLocator === 'string' ? page.locator(selectorOrLocator).first() : selectorOrLocator;
  await loc.waitFor({ state: 'visible', timeout: 15000 });
  const box = await loc.boundingBox();
  assert.ok(box && box.width >= minWidth && box.height >= minHeight, `[${label}] Canvas too small or missing: ${JSON.stringify(box)}`);
  const dims = await loc.evaluate((el) => ({ w: el.width, h: el.height }));
  assert.ok(dims.w > 0 && dims.h > 0, `[${label}] Canvas backing buffer is zero: ${JSON.stringify(dims)}`);

  await waitAnimationFrames(page, 4);
  const png = await loc.screenshot({ type: 'png', scale: 'css' });
  const stats = inspectPngVariance(png);
  assert.ok(stats.nonBlackRatio > 0.05, `[${label}] Canvas appears blank/black: ${JSON.stringify(stats)}`);
  assert.ok(stats.distinctColors >= 4 && stats.lumRange >= 8, `[${label}] Canvas appears solid/uniform: ${JSON.stringify(stats)}`);
  return { box, dims, stats, png };
}

export async function captureManifestScreenshot(page, filename) {
  const outPath = join(SCREENSHOTS_DIR, filename);
  mkdirSync(dirname(outPath), { recursive: true });
  await waitAnimationFrames(page, 4);
  const buf = await page.screenshot({ path: outPath, type: 'png' });
  assert.ok(buf.byteLength > 10000, `Screenshot ${filename} unexpectedly small (${buf.byteLength} bytes)`);
  return outPath;
}

export async function assertZeroSceneObjectNaNs(page, label = 'scene') {
  const bad = await page.evaluate(() => {
    const roots = [];
    if (window.__nzStudio?.terrainEngine?.scene) roots.push({ name: '__nzStudio', scene: window.__nzStudio.terrainEngine.scene });
    if (window.__assemblStudio?.scene) roots.push({ name: '__assemblStudio', scene: window.__assemblStudio.scene });
    if (window.__roof?.sc?.scene) roots.push({ name: '__roof', scene: window.__roof.sc.scene });
    if (window.liveWorld?.scene) roots.push({ name: 'liveWorld', scene: window.liveWorld.scene });

    const issues = [];
    for (const root of roots) {
      root.scene?.traverse?.((obj) => {
        const pos = obj?.geometry?.attributes?.position?.array;
        if (!pos) return;
        for (let i = 0; i < pos.length; i++) {
          if (!Number.isFinite(pos[i])) {
            issues.push({ root: root.name, object: obj.name || obj.type, index: i, value: String(pos[i]) });
            break;
          }
        }
      });
    }
    return issues;
  });
  assert.deepEqual(bad, [], `[${label}] Found NaN/Infinity vertices in Three.js scene objects: ${JSON.stringify(bad)}`);
}

export function pngSha1LikeHash(buf) {
  // Fast deterministic comparison fingerprint of PNG bytes
  let h = 2166136261;
  const step = Math.max(1, Math.floor(buf.length / 2048));
  for (let i = 0; i < buf.length; i += step) {
    h ^= buf[i];
    h = Math.imul(h, 16777619);
  }
  return `${buf.length}:${h >>> 0}`;
}

export function saveJsonArtifact(filename, data) {
  const outPath = join(SCREENSHOTS_DIR, '..', filename);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(data, null, 2));
  return outPath;
}
