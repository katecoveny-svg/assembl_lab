// Progressive GPU Path Tracing ("Cycles" architectural still mode) built on
// Garrett Johnson's three-gpu-pathtracer@0.0.23 + three-mesh-bvh@0.7.8 (Three.js r170).
//
// Exports createPathTracerController({ THREE, renderer, scene, camera, onProgress, onError, maxSamples })
// with methods: enable(), disable(), reset(opts), step(), isActive(), getSamples(), capturePng(filename), dispose().

import {
  WebGLPathTracer,
  GradientEquirectTexture,
} from '../../assets/vendor/pathtracer/pathtracer-bundle.js';

const DEFAULT_MAX_SAMPLES = 96;
const EQUIRECT_FALLBACK_WIDTH = 512;
const EQUIRECT_FALLBACK_HEIGHT = 256;

function srgbByteToLinear(byte) {
  const c = byte / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hasIncompatibleMaterial(material) {
  if (!material) return true;
  const list = Array.isArray(material) ? material : [material];
  if (list.length === 0) return true;
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    if (!m) return true;
    if (
      m.isShaderMaterial ||
      m.isRawShaderMaterial ||
      m.isLineBasicMaterial ||
      m.isLineDashedMaterial ||
      m.isPointsMaterial ||
      m.isSpriteMaterial
    ) {
      return true;
    }
  }
  return false;
}

function hasIncompatibleGeometry(geometry) {
  if (!geometry || !geometry.isBufferGeometry) return true;
  if (geometry.isInstancedBufferGeometry) return true;
  const pos = geometry.attributes?.position;
  if (!pos || !pos.count || pos.count < 3) return true;
  if (geometry.index && (!geometry.index.count || geometry.index.count < 3)) return true;
  return false;
}

function isIncompatibleObject(obj) {
  if (!obj || obj.visible === false) return false;
  if (
    obj.isLine ||
    obj.isLineSegments ||
    obj.isLineLoop ||
    obj.isPoints ||
    obj.isSprite ||
    obj.isInstancedMesh
  ) {
    return true;
  }
  if (obj.isMesh) {
    if (hasIncompatibleGeometry(obj.geometry)) return true;
    if (hasIncompatibleMaterial(obj.material)) return true;
  }
  return false;
}

function isDirectEquirectDataTexture(THREE, tex) {
  if (!tex || !tex.isTexture) return false;
  // PMREM textures use CubeUVReflectionMapping and have no CPU image.data buffer
  if (THREE?.CubeUVReflectionMapping !== undefined && tex.mapping === THREE.CubeUVReflectionMapping) {
    return false;
  }
  const img = tex.image;
  return Boolean(img && img.data && img.width > 0 && img.height > 0);
}

/**
 * Converts a CanvasTexture / HTMLImageElement equirectangular texture into a linear-space
 * Float32 DataTexture that three-gpu-pathtracer's EquirectHdrInfoUniform can importance-sample.
 */
function rasterizeEquirectToDataTexture(THREE, tex) {
  if (!THREE || !tex || !tex.isTexture || !tex.image || typeof document === 'undefined') return null;
  const img = tex.image;
  const srcW = img.width || img.naturalWidth || 0;
  const srcH = img.height || img.naturalHeight || 0;
  if (srcW <= 0 || srcH <= 0) return null;

  const w = Math.min(srcW, EQUIRECT_FALLBACK_WIDTH);
  const h = Math.min(srcH, EQUIRECT_FALLBACK_HEIGHT);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  try {
    ctx.drawImage(img, 0, 0, w, h);
    const pixels = ctx.getImageData(0, 0, w, h).data;
    const isSrgb =
      tex.colorSpace === THREE.SRGBColorSpace ||
      tex.colorSpace === 'srgb' ||
      tex.colorSpace === undefined ||
      tex.colorSpace === '';

    // Write top-to-bottom flipped into WebGL bottom-up order (flipY = false)
    const floatData = new Float32Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      const dstY = h - 1 - y;
      for (let x = 0; x < w; x++) {
        const si = (y * w + x) * 4;
        const di = (dstY * w + x) * 4;
        if (isSrgb) {
          floatData[di] = srgbByteToLinear(pixels[si]);
          floatData[di + 1] = srgbByteToLinear(pixels[si + 1]);
          floatData[di + 2] = srgbByteToLinear(pixels[si + 2]);
        } else {
          floatData[di] = pixels[si] / 255;
          floatData[di + 1] = pixels[si + 1] / 255;
          floatData[di + 2] = pixels[si + 2] / 255;
        }
        floatData[di + 3] = 1.0;
      }
    }

    const dataTex = new THREE.DataTexture(floatData, w, h, THREE.RGBAFormat, THREE.FloatType);
    dataTex.mapping = THREE.EquirectangularReflectionMapping;
    dataTex.wrapS = THREE.RepeatWrapping;
    dataTex.wrapT = THREE.ClampToEdgeWrapping;
    dataTex.minFilter = THREE.LinearFilter;
    dataTex.magFilter = THREE.LinearFilter;
    dataTex.flipY = false;
    dataTex.generateMipmaps = false;
    dataTex.needsUpdate = true;
    return dataTex;
  } catch {
    return null;
  }
}

function createFallbackSkyTexture(THREE) {
  const sky = new GradientEquirectTexture(64);
  sky.topColor.set(0x7aa4d6);
  sky.bottomColor.set(0xe8d9c5);
  sky.update();
  if (THREE?.EquirectangularReflectionMapping !== undefined) {
    sky.mapping = THREE.EquirectangularReflectionMapping;
  }
  return sky;
}

function nextFrame() {
  if (typeof requestAnimationFrame === 'function') {
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
  }
  return Promise.resolve();
}

export function createPathTracerController({
  THREE,
  renderer,
  scene,
  camera,
  onProgress,
  onError,
  maxSamples = DEFAULT_MAX_SAMPLES,
} = {}) {
  let pt = null;
  let active = false;
  let disposed = false;
  let enabling = false;
  let lastReportedSamples = -1;
  let lastSizeW = 0;
  let lastSizeH = 0;

  // Saved state restored cleanly on disable() / error / dispose()
  const hiddenObjects = [];
  let savedEnvironment = null;
  let didSwapEnvironment = false;
  let syntheticEnvTex = null;
  let savedRendererState = null;

  const sizeVec = THREE ? new THREE.Vector2() : { x: 0, y: 0 };

  function hideIncompatibleObjects() {
    hiddenObjects.length = 0;
    if (!scene?.traverse) return;
    scene.traverse((obj) => {
      if (isIncompatibleObject(obj)) {
        obj.visible = false;
        hiddenObjects.push(obj);
      }
    });
  }

  function restoreHiddenObjects() {
    for (let i = 0; i < hiddenObjects.length; i++) {
      hiddenObjects[i].visible = true;
    }
    hiddenObjects.length = 0;
  }

  function disposeSyntheticEnv() {
    if (syntheticEnvTex) {
      try {
        syntheticEnvTex.dispose?.();
      } catch {
        // ignore
      }
      syntheticEnvTex = null;
    }
  }

  /**
   * Ensures scene.environment is a CPU-readable equirectangular DataTexture (or CubeTexture)
   * because WebGLPathTracer's EquirectHdrInfoUniform cannot read PMREM CubeUV render targets
   * or raw CanvasTextures directly.
   */
  function prepareEnvironment() {
    if (!scene) return;
    if (!didSwapEnvironment) {
      savedEnvironment = scene.environment;
    }

    const currentEnv = didSwapEnvironment ? savedEnvironment : scene.environment;

    // 1. If scene.environment is already a direct DataTexture or CubeTexture, use it as-is
    if (currentEnv && (currentEnv.isCubeTexture || isDirectEquirectDataTexture(THREE, currentEnv))) {
      if (didSwapEnvironment) {
        scene.environment = currentEnv;
        didSwapEnvironment = false;
        disposeSyntheticEnv();
      }
      return;
    }

    // 2. If scene.background is an HDR DataTexture (e.g. HDRLoader coastal_sun.hdr), share it directly
    if (isDirectEquirectDataTexture(THREE, scene.background)) {
      disposeSyntheticEnv();
      scene.environment = scene.background;
      didSwapEnvironment = true;
      return;
    }

    // 3. If scene.background is an equirectangular CanvasTexture / Image Texture, convert once to linear DataTexture
    if (scene.background?.isTexture && scene.background.image) {
      const converted = rasterizeEquirectToDataTexture(THREE, scene.background);
      if (converted) {
        disposeSyntheticEnv();
        syntheticEnvTex = converted;
        scene.environment = converted;
        didSwapEnvironment = true;
        return;
      }
    }

    // 4. Safe fallback equirectangular gradient sky so path tracing always illuminates cleanly
    disposeSyntheticEnv();
    syntheticEnvTex = createFallbackSkyTexture(THREE);
    scene.environment = syntheticEnvTex;
    didSwapEnvironment = true;
  }

  function restoreEnvironment() {
    if (didSwapEnvironment && scene) {
      scene.environment = savedEnvironment;
    }
    savedEnvironment = null;
    didSwapEnvironment = false;
    disposeSyntheticEnv();
  }

  function saveRendererState() {
    if (!renderer || savedRendererState) return;
    savedRendererState = {
      autoClear: renderer.autoClear,
      scissorTest: typeof renderer.getScissorTest === 'function' ? renderer.getScissorTest() : false,
    };
  }

  function restoreRendererState() {
    if (!renderer || !savedRendererState) return;
    try {
      renderer.setRenderTarget?.(null);
      renderer.setScissorTest?.(savedRendererState.scissorTest);
      renderer.autoClear = savedRendererState.autoClear;
    } catch {
      // ignore if WebGL context lost
    }
    savedRendererState = null;
  }

  function ensurePathTracer() {
    if (pt) return pt;
    pt = new WebGLPathTracer(renderer);

    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    pt.bounces = 5;
    pt.transmissiveBounces = 4;
    pt.multipleImportanceSampling = true;
    pt.filterGlossyFactor = 0.5;
    pt.renderScale = dpr > 1 ? Math.min(1, 0.75) : 1;
    pt.tiles.set(2, 2);

    // Progressive display from sample 1 without flashing rasterized fallback
    pt.renderDelay = 0;
    pt.minSamples = 1;
    pt.fadeDuration = 0;
    pt.rasterizeScene = false;
    pt.dynamicLowRes = false;
    pt.synchronizeRenderSize = true;
    return pt;
  }

  function syncDrawingBufferSize() {
    if (!renderer?.getDrawingBufferSize) return false;
    renderer.getDrawingBufferSize(sizeVec);
    const changed = sizeVec.x !== lastSizeW || sizeVec.y !== lastSizeH;
    lastSizeW = sizeVec.x;
    lastSizeH = sizeVec.y;
    return changed;
  }

  async function enable() {
    if (disposed) return false;
    if (active) return true;
    if (enabling) return false;

    if (!renderer || !scene || !camera) {
      const err = new Error('createPathTracerController: renderer, scene, and camera are required.');
      onError?.(err);
      return false;
    }

    enabling = true;
    try {
      // Yield one frame so caller UI can paint a "Building BVH…" state before synchronous BVH build
      await nextFrame();
      if (disposed) {
        enabling = false;
        return false;
      }

      saveRendererState();
      hideIncompatibleObjects();
      prepareEnvironment();

      const tracer = ensurePathTracer();
      // Note: three-gpu-pathtracer@0.0.23 setSceneAsync() requires setBVHWorker(), so we call setScene() directly
      tracer.setScene(scene, camera);

      active = true;
      lastReportedSamples = 0;
      syncDrawingBufferSize();
      onProgress?.(0, maxSamples);
      return true;
    } catch (err) {
      active = false;
      restoreEnvironment();
      restoreHiddenObjects();
      restoreRendererState();
      onError?.(err);
      return false;
    } finally {
      enabling = false;
    }
  }

  function disable() {
    if (!active && hiddenObjects.length === 0 && !didSwapEnvironment && !savedRendererState) return;
    active = false;
    lastReportedSamples = -1;
    restoreEnvironment();
    restoreHiddenObjects();
    restoreRendererState();
  }

  function reset(opts = 'camera') {
    if (!active || !pt || disposed) return;
    try {
      const mode = typeof opts === 'string' ? opts : null;
      const flags =
        mode === 'all'
          ? { camera: true, materials: true, lights: true, environment: true }
          : mode === 'materials'
            ? { materials: true }
            : mode === 'lights'
              ? { lights: true }
              : mode === 'environment'
                ? { environment: true, lights: true }
                : mode === 'camera'
                  ? { camera: true }
                  : opts && typeof opts === 'object'
                    ? opts
                    : { camera: true };

      if (flags.environment) {
        prepareEnvironment();
        pt.updateEnvironment();
      }
      if (flags.materials) {
        pt.updateMaterials();
      }
      if (flags.lights) {
        pt.updateLights();
      }
      if (flags.camera) {
        pt.updateCamera();
      }
      if (!flags.camera && !flags.materials && !flags.lights && !flags.environment) {
        pt.reset();
      }

      lastReportedSamples = 0;
      onProgress?.(0, maxSamples);
    } catch (err) {
      onError?.(err);
    }
  }

  function rebuildScene() {
    if (!active || !pt || disposed) return false;
    try {
      restoreHiddenObjects();
      hideIncompatibleObjects();
      prepareEnvironment();
      pt.setScene(scene, camera);
      lastReportedSamples = 0;
      syncDrawingBufferSize();
      onProgress?.(0, maxSamples);
      return true;
    } catch (err) {
      onError?.(err);
      return false;
    }
  }

  function step() {
    if (!active || !pt || disposed) return false;

    try {
      if (syncDrawingBufferSize()) {
        pt.updateCamera();
        lastReportedSamples = 0;
        onProgress?.(0, maxSamples);
      }

      if (pt.samples >= maxSamples) {
        return false;
      }

      pt.renderSample();

      const currentSamples = Math.min(maxSamples, Math.floor(pt.samples));
      if (currentSamples !== lastReportedSamples) {
        lastReportedSamples = currentSamples;
        onProgress?.(currentSamples, maxSamples);
      }

      return pt.samples < maxSamples;
    } catch (err) {
      disable();
      onError?.(err);
      return false;
    }
  }

  function isActive() {
    return active;
  }

  function getSamples() {
    return pt ? Math.min(maxSamples, Math.floor(pt.samples)) : 0;
  }

  function capturePng(filename = 'assembl-cycles-render.png') {
    if (!renderer?.domElement) return null;

    try {
      if (active && pt) {
        if (pt.samples < 1) {
          // Ensure at least 1 complete sample (all tiles) is rendered before capture
          const tileCount = Math.max(1, (pt.tiles?.x || 1) * (pt.tiles?.y || 1));
          for (let i = 0; i < tileCount && pt.samples < 1; i++) {
            pt.renderSample();
          }
        } else {
          // Synchronously blit the converged path-traced target to the WebGL canvas
          // so toDataURL() succeeds even when preserveDrawingBuffer is false
          const prevPause = pt.pausePathTracing;
          pt.pausePathTracing = true;
          pt.renderSample();
          pt.pausePathTracing = prevPause;
        }
      } else if (scene && camera) {
        renderer.render(scene, camera);
      }

      const dataUrl = renderer.domElement.toDataURL('image/png');
      if (typeof document !== 'undefined' && dataUrl) {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = filename;
        a.rel = 'noopener';
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      return dataUrl;
    } catch (err) {
      onError?.(err);
      return null;
    }
  }

  function dispose() {
    if (disposed) return;
    disable();
    disposed = true;

    if (pt) {
      // Note: WebGLPathTracer.dispose() in v0.0.23 references `_renderQuad` instead of `_quad`,
      // so we dispose internal GPU resources explicitly and guard against throwing.
      try {
        pt._quad?.dispose?.();
        pt._quad?.material?.dispose?.();
      } catch {
        // ignore
      }
      try {
        pt._pathTracer?.dispose?.();
      } catch {
        // ignore
      }
      try {
        pt._lowResPathTracer?.dispose?.();
      } catch {
        // ignore
      }
      try {
        pt._internalBackground?.dispose?.();
        pt._colorBackground?.dispose?.();
      } catch {
        // ignore
      }
      pt = null;
    }
  }

  return {
    enable,
    disable,
    reset,
    step,
    isActive,
    getSamples,
    capturePng,
    dispose,
    rebuildScene,
    updateCamera: () => reset('camera'),
    updateMaterials: () => reset('materials'),
    updateLights: () => reset('lights'),
    updateEnvironment: () => reset('environment'),
    get maxSamples() {
      return maxSamples;
    },
    get pathTracer() {
      return pt;
    },
  };
}
