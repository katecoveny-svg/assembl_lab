// Regenerated from the live studio-v9.2 bundle (see studio-src/README.md).
import { BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DataTexture, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, LinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, RGBAFormat, SRGBColorSpace, SphereGeometry, Vector3 } from 'three';
import { NZ_EDGINGS, NZ_PLANTS, PLANT_MAP } from '../data/nzPlants.js';
import { buildSpeciesGeometry } from '../geometry/botanicalBuilders.js';
import { FEATURE, paintSpeciesGeometry } from '../geometry/paintSpecies.js';
import { LodSet, cameraFrustum, cameraMoved } from '../extras/lodInstances.js';
import { SPECIES_ATLAS_MAP, buildPhotorealPlantGeometry, loadBotanicalAtlases } from '../geometry/photorealCards.js';
import { createBotanicalCardMaterial, createProceduralBotanicalMaterial } from '../shaders/tslMaterials.js';
import { makeNativeFoliage } from './native-foliage.mjs?v=coastal-bloom1';

const MAX_PER_SPECIES = 900;
// Paint studios (html.pui): feature natives, near and far detail, per-plant culling (geometry/paintSpecies.js).
const PAINT = typeof document !== "undefined" && document.documentElement.classList.contains("pui");
const MAX_CONTACT_SHADOWS = 1400;
function createContactShadowTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 61.44);
  grad.addColorStop(0, "rgba(14, 11, 8, 0.48)");
  grad.addColorStop(0.45, "rgba(14, 11, 8, 0.24)");
  grad.addColorStop(0.78, "rgba(14, 11, 8, 0.06)");
  grad.addColorStop(1, "rgba(14, 11, 8, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}
function noise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - fx * 2);
  const uz = fz * fz * (3 - fz * 2);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
function pointInPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const zi = poly[i].z;
    const xj = poly[j].x;
    const zj = poly[j].z;
    if (zi > z != zj > z && x < (xj - xi) * (z - zi) / (zj - zi + 1e-9) + xi) {
      inside = !inside;
    }
  }
  return inside;
}
function polygonArea(poly) {
  let area2 = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    area2 += (poly[j].x + poly[i].x) * (poly[j].z - poly[i].z);
  }
  return Math.abs(area2 * 0.5);
}
function polygonPerimeter(poly) {
  let p = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    p += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return p;
}
function pm_(a_, b, t_) {
  let b_2 = 1000000000;
  for (let n_ = 0, i_ = t_.length - 1; n_ < t_.length; i_ = n_++) {
    const r_ = t_[i_].x;
    const o_ = t_[i_].z;
    const l_ = t_[n_].x;
    const c_ = t_[n_].z;
    const u_ = l_ - r_;
    const h_ = c_ - o_;
    const d_ = u_ * u_ + h_ * h_;
    let f_ = d_ > 1e-9 ? ((a_ - r_) * u_ + (b - o_) * h_) / d_ : 0;
    f_ = Math.max(0, Math.min(1, f_));
    const p_ = r_ + u_ * f_;
    const a = o_ + h_ * f_;
    const a_2 = (a_ - p_) * (a_ - p_) + (b - a) * (b - a);
    if (a_2 < b_2) {
      b_2 = a_2;
    }
  }
  return Math.sqrt(b_2);
}
class PlantingEngine {
  constructor(scene, sharedUniforms, terrainSize = 34, splatRes = 512, terrainEngine = null) {
    this.scene = scene;
    this.sharedUniforms = sharedUniforms;
    this.terrainSize = terrainSize;
    this.splatRes = splatRes;
    this.terrainEngine = terrainEngine;
    this.propsEngine = null;
    const len = splatRes * splatRes * 4;
    this.splatDataA = new Uint8Array(len);
    this.splatDataB = new Uint8Array(len);
    this.splatDataC = new Uint8Array(len);
    for (let i = 0; i < len; i += 4) {
      this.splatDataA[i] = 255;
      this.splatDataA[i + 1] = 0;
      this.splatDataA[i + 2] = 0;
      this.splatDataA[i + 3] = 0;
      this.splatDataB[i] = 0;
      this.splatDataB[i + 1] = 0;
      this.splatDataB[i + 2] = 0;
      this.splatDataB[i + 3] = 0;
      this.splatDataC[i] = 0;
      this.splatDataC[i + 1] = 0;
      this.splatDataC[i + 2] = 0;
      this.splatDataC[i + 3] = 255;
    }
    this.splatTexA = new DataTexture(this.splatDataA, splatRes, splatRes, RGBAFormat);
    this.splatTexA.magFilter = LinearFilter;
    this.splatTexA.minFilter = LinearFilter;
    this.splatTexA.needsUpdate = true;
    this.splatTexB = new DataTexture(this.splatDataB, splatRes, splatRes, RGBAFormat);
    this.splatTexB.magFilter = LinearFilter;
    this.splatTexB.minFilter = LinearFilter;
    this.splatTexB.needsUpdate = true;
    this.splatTexC = new DataTexture(this.splatDataC, splatRes, splatRes, RGBAFormat);
    this.splatTexC.magFilter = LinearFilter;
    this.splatTexC.minFilter = LinearFilter;
    this.splatTexC.needsUpdate = true;
    this.atlases = [];
    this.plantStyle = "mesh3d";
    this.speciesMeshes = new Map();
    this.plants = [];
    this.nextPlantId = 1;
    const shadowGeom = new PlaneGeometry(2, 2);
    shadowGeom.rotateX(-Math.PI * 0.5);
    const shadowMat = new MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    this.contactShadowMesh = new InstancedMesh(shadowGeom, shadowMat, MAX_CONTACT_SHADOWS);
    this.contactShadowMesh.count = 0;
    this.contactShadowMesh.frustumCulled = false;
    this.contactShadowMesh.renderOrder = 1;
    this.scene.add(this.contactShadowMesh);
    this._shadowDummy = new Object3D();
    this._shadowNormal = new Vector3();
    this.beds = [];
    this.nextBedId = 1;
    this.edgingGroup = new Group();
    this.handleGroup = new Group();
    this.scene.add(this.edgingGroup);
    this.scene.add(this.handleGroup);
    this.undoStack = [];
    this.redoStack = [];
    this._initSpeciesPools();
  }
  setPropsEngine(propsEngine) {
    this.propsEngine = propsEngine;
  }
  _groundY(x, z) {
    if (this.terrainEngine) {
      return this.terrainEngine.getHeight(x, z);
    } else {
      return 0;
    }
  }
  _initSpeciesPools() {
    this._dummy = new Object3D();
    const use3DMesh = this.plantStyle === "mesh3d";
    if (!use3DMesh && !this.atlases.length) {
      this.atlases = loadBotanicalAtlases();
    }
    this._lod = PAINT && use3DMesh;
    const compact = matchMedia("(pointer: coarse), (max-width: 740px)").matches || !navigator.gpu;
    for (const plant of NZ_PLANTS) {
      const spec = SPECIES_ATLAS_MAP[plant.id] || SPECIES_ATLAS_MAP.harakeke;
      const atlasTex = this.atlases[spec.atlas];
      const [geom, farGeom] = this._lod ? paintSpeciesGeometry(plant, compact) : [use3DMesh ? makeNativeFoliage(plant, {
        Geometry: BufferGeometry,
        Attribute: Float32BufferAttribute,
        Color: Color
      }, {
        compact
      }) || buildSpeciesGeometry(plant) : buildPhotorealPlantGeometry(plant), null];
      const pool = { mesh: null, far: null, lod: null };
      for (const g of farGeom ? [geom, farGeom] : [geom]) {
        const instVarArr = new Float32Array(MAX_PER_SPECIES * 4);
        const instVarAttr = new InstancedBufferAttribute(instVarArr, 4);
        g.setAttribute("aInstVar", instVarAttr);
        const instRootArr = new Float32Array(MAX_PER_SPECIES * 3);
        const instRootAttr = new InstancedBufferAttribute(instRootArr, 3);
        g.setAttribute("aInstRoot", instRootAttr);
        if (!pool.mesh) Object.assign(pool, { instVarAttr, instVarArr, instRootAttr, instRootArr });
      }
      const mat = use3DMesh ? createProceduralBotanicalMaterial(plant, this.sharedUniforms, geom.hasAttribute("aPetalOffset"), PAINT && (FEATURE[plant.id] ? "canopy" : true)) : createBotanicalCardMaterial(plant, atlasTex, this.sharedUniforms, spec.tint);
      const mesh = new InstancedMesh(geom, mat, MAX_PER_SPECIES);
      mesh.count = 0;
      mesh.castShadow = true;
      mesh.receiveShadow = use3DMesh;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      pool.mesh = mesh;
      if (farGeom) {
        // shadows: small plants rely on the contact shadows under them; far away only the tall ones cast
        mesh.castShadow = plant.matureHeight >= (compact ? 1.5 : 0.5);
        const far = new InstancedMesh(farGeom, mat, MAX_PER_SPECIES);
        far.count = 0; far.visible = false; far.frustumCulled = false; far.receiveShadow = true;
        far.castShadow = plant.matureHeight >= (compact ? 2.5 : 0.9);
        this.scene.add(far);
        pool.far = far;
        pool.lod = new LodSet(mesh, far, ["aInstVar", "aInstRoot"], MAX_PER_SPECIES);
        // near detail out to a distance that grows with the plant
        pool.nearDist = Math.min(24, Math.max(6, plant.matureHeight * 2.4 + 5));
        if (compact && plant.matureHeight < 1) pool.nearDist = 0; // phones: low plants only ever need the light shape
        pool.radius = Math.max(plant.matureSpread * 0.65, plant.matureHeight * 0.75);
      }
      this.speciesMeshes.set(plant.id, pool);
    }
  }
  // Paint studios: every plant at full detail, whatever the view (exports); the next frame sorts them again.
  showAllPlants() {
    for (const pool of this.speciesMeshes.values()) if (pool.lod) pool.lod.update(null, null, 1);
    this._lodHold = true; // until releasePlants()
  }
  releasePlants() { this._lodHold = false; this._lodDirty = true; }
  // Paint studios: re-sort near / far / culled plants when the camera moves (called every frame before render).
  updateLOD(camera, force = false) {
    if (!this._lod || this._lodHold) return;
    this._lodCamera = true;
    const moved = cameraMoved(camera);
    if (!moved && !force && !this._lodDirty) return;
    this._lodDirty = false;
    const frustum = cameraFrustum(camera, 2.5);
    const scale = this.lodScale ?? 1;
    for (const pool of this.speciesMeshes.values()) if (pool.lod) pool.lod.update(frustum, camera.position, scale);
    for (const fn of this.lodListeners || []) fn(frustum, camera.position, scale);
  }
  setPlantStyle(style) {
    const next = style === "mesh3d" ? "mesh3d" : "photo";
    if (next !== this.plantStyle) {
      for (const pool of this.speciesMeshes.values()) {
        if (pool.far) { this.scene.remove(pool.far); pool.far.geometry.dispose(); }
        this.scene.remove(pool.mesh);
        if (pool.mesh.geometry) {
          pool.mesh.geometry.dispose();
        }
        if (pool.mesh.material) {
          pool.mesh.material.dispose();
        }
      }
      this.speciesMeshes.clear();
      this.plantStyle = next;
      this._initSpeciesPools();
      this.syncInstances();
    }
  }
  paintSurfaceDisc(wx, wz, radius, channel, strength = 0.85, hardness = 0.65) {
    const S = this.splatRes;
    const half = this.terrainSize * 0.5;
    const uCenter = (wx + half) / this.terrainSize;
    const vCenter = 1 - (wz + half) / this.terrainSize;
    const rPx = Math.ceil(radius / this.terrainSize * S);
    const cx = Math.floor(uCenter * S);
    const cy = Math.floor(vCenter * S);
    const minX = Math.max(0, cx - rPx);
    const maxX = Math.min(S - 1, cx + rPx);
    const minY = Math.max(0, cy - rPx);
    const maxY = Math.min(S - 1, cy + rPx);
    const dA = this.splatDataA;
    const dB = this.splatDataB;
    const dC = this.splatDataC;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dist = Math.hypot(x - cx, y - cy) / Math.max(1, rPx);
        if (dist > 1) {
          continue;
        }
        const falloff = dist < hardness ? 1 : 1 - (dist - hardness) / Math.max(0.001, 1 - hardness);
        const alpha = Math.min(1, falloff * falloff * strength);
        const idx = (y * S + x) * 4;
        const w = [dA[idx], dA[idx + 1], dA[idx + 2], dA[idx + 3], dB[idx], dB[idx + 1], dB[idx + 2], dB[idx + 3], dC[idx], dC[idx + 1], dC[idx + 2]];
        for (let c = 0; c < 11; c++) {
          const target = c === channel ? 255 : 0;
          w[c] = Math.round(w[c] * (1 - alpha) + target * alpha);
        }
        dA[idx] = w[0];
        dA[idx + 1] = w[1];
        dA[idx + 2] = w[2];
        dA[idx + 3] = w[3];
        dB[idx] = w[4];
        dB[idx + 1] = w[5];
        dB[idx + 2] = w[6];
        dB[idx + 3] = w[7];
        dC[idx] = w[8];
        dC[idx + 1] = w[9];
        dC[idx + 2] = w[10];
      }
    }
    this.splatTexA.needsUpdate = true;
    this.splatTexB.needsUpdate = true;
    this.splatTexC.needsUpdate = true;
  }
  paintSurfacePolygon(poly, channel, feather = 0.25) {
    const S = this.splatRes;
    const half = this.terrainSize * 0.5;
    let minX = 1000000000;
    let maxX = -1000000000;
    let minZ = 1000000000;
    let maxZ = -1000000000;
    for (const p of poly) {
      if (p.x < minX) {
        minX = p.x;
      }
      if (p.x > maxX) {
        maxX = p.x;
      }
      if (p.z < minZ) {
        minZ = p.z;
      }
      if (p.z > maxZ) {
        maxZ = p.z;
      }
    }
    const px0 = Math.max(0, Math.floor((minX - feather + half) / this.terrainSize * S));
    const px1 = Math.min(S - 1, Math.ceil((maxX + feather + half) / this.terrainSize * S));
    const py0 = Math.max(0, Math.floor((1 - (maxZ + feather + half) / this.terrainSize) * S));
    const py1 = Math.min(S - 1, Math.ceil((1 - (minZ - feather + half) / this.terrainSize) * S));
    const dA = this.splatDataA;
    const dB = this.splatDataB;
    const dC = this.splatDataC;
    for (let y = py0; y <= py1; y++) {
      const wz = (1 - y / S) * this.terrainSize - half;
      for (let x = px0; x <= px1; x++) {
        const wx = x / S * this.terrainSize - half;
        if (!pointInPolygon(wx, wz, poly)) {
          continue;
        }
        const idx = (y * S + x) * 4;
        dA[idx] = channel === 0 ? 255 : 0;
        dA[idx + 1] = channel === 1 ? 255 : 0;
        dA[idx + 2] = channel === 2 ? 255 : 0;
        dA[idx + 3] = channel === 3 ? 255 : 0;
        dB[idx] = channel === 4 ? 255 : 0;
        dB[idx + 1] = channel === 5 ? 255 : 0;
        dB[idx + 2] = channel === 6 ? 255 : 0;
        dB[idx + 3] = channel === 7 ? 255 : 0;
        dC[idx] = channel === 8 ? 255 : 0;
        dC[idx + 1] = channel === 9 ? 255 : 0;
        dC[idx + 2] = channel === 10 ? 255 : 0;
      }
    }
    this.splatTexA.needsUpdate = true;
    this.splatTexB.needsUpdate = true;
    this.splatTexC.needsUpdate = true;
  }
  _hasCollision(x, z, radius, overlapFactor = 0.64) {
    for (let i = 0; i < this.plants.length; i++) {
      const p = this.plants[i];
      const spec = PLANT_MAP[p.speciesId];
      const minDist = (radius + spec.radius) * overlapFactor;
      const dx = p.x - x;
      const dz = p.z - z;
      if (dx * dx + dz * dz < minDist * minDist) {
        return true;
      }
    }
    return false;
  }
  paintSpeciesBrush(wx, wz, brushRadius, speciesId, densityMult = 1, autoMulch = true) {
    const spec = PLANT_MAP[speciesId];
    if (!spec) {
      return 0;
    }
    if (autoMulch) {
      this.paintSurfaceDisc(wx, wz, brushRadius * 0.92, 1, 0.42, 0.5);
    }
    const area2 = Math.PI * brushRadius * brushRadius;
    const targetCount = Math.max(1, Math.min(18, Math.round(area2 * spec.density * 0.34 * densityMult)));
    let placed = 0;
    for (let n = 0; n < targetCount; n++) {
      let bestX = 0;
      let bestZ = 0;
      let bestScore = -1;
      for (let k = 0; k < 6; k++) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * brushRadius;
        const cx = wx + Math.cos(a) * r;
        const cz = wz + Math.sin(a) * r;
        if (Math.abs(cx) > this.terrainSize * 0.46 || Math.abs(cz) > this.terrainSize * 0.46 || this._hasCollision(cx, cz, spec.radius, 0.58)) {
          continue;
        }
        const score = Math.random() + (1 - r / Math.max(0.1, brushRadius)) * 0.3;
        if (score > bestScore) {
          bestScore = score;
          bestX = cx;
          bestZ = cz;
        }
      }
      if (bestScore >= 0) {
        this._addPlant(speciesId, bestX, bestZ, null);
        placed++;
      }
    }
    if (placed > 0) {
      this.syncInstances();
    }
    return placed;
  }
  paintCompositionBrush(wx, wz, brushRadius, composition, densityMult = 1, clumping = 0.65) {
    this.paintSurfaceDisc(wx, wz, brushRadius * 0.98, 1, 0.55, 0.55);
    const area2 = Math.PI * brushRadius * brushRadius;
    const attempts = Math.max(3, Math.min(32, Math.round(area2 * composition.density * 0.38 * densityMult)));
    let placed = 0;
    for (let i = 0; i < attempts; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * brushRadius;
      const cx = wx + Math.cos(a) * r;
      const cz = wz + Math.sin(a) * r;
      if (Math.abs(cx) > this.terrainSize * 0.46 || Math.abs(cz) > this.terrainSize * 0.46) {
        continue;
      }
      const spId = this._pickDriftSpecies(cx, cz, composition, clumping, 17);
      const spec = PLANT_MAP[spId];
      if (spec) {
        if (!this._hasCollision(cx, cz, spec.radius, 0.58)) {
          this._addPlant(spId, cx, cz, null);
          placed++;
        }
      }
    }
    if (placed > 0) {
      this.syncInstances();
    }
    return placed;
  }
  erasePlantsInRadius(wx, wz, brushRadius) {
    const r2 = brushRadius * brushRadius;
    const before = this.plants.length;
    this.plants = this.plants.filter(p => {
      const dx = p.x - wx;
      const dz = p.z - wz;
      return dx * dx + dz * dz > r2;
    });
    const removed = before - this.plants.length;
    if (removed > 0) {
      this.syncInstances();
    }
    if (this.propsEngine) {
      this.propsEngine.erasePropsInRadius(wx, wz, brushRadius);
    }
    return removed;
  }
  _pickDriftSpecies(x, z, composition, clumping, seed = 1) {
    const list = composition.species;
    if (clumping < 0.08) {
      let r = Math.random();
      let acc = 0;
      for (const s of list) {
        acc += s.weight;
        if (r <= acc) {
          return s.id;
        }
      }
      return list[list.length - 1].id;
    }
    const freq = 0.3 + (1 - clumping) * 0.42;
    let bestId = list[0].id;
    let bestVal = -1000000000;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const ox = i * 19.3 + seed * 7.1;
      const oz = i * 31.7 + seed * 11.3;
      const n = noise2D(x * freq + ox, z * freq + oz);
      const val = Math.log(Math.max(0.01, s.weight)) * 0.45 + n * (0.95 + clumping * 0.9) + Math.random() * (0.42 - clumping * 0.28);
      if (val > bestVal) {
        bestVal = val;
        bestId = s.id;
      }
    }
    return bestId;
  }
  createBed(points, composition, edgingId = "corten", densityMult = 1, clumping = 0.72, name = null) {
    const id = this.nextBedId++;
    const area2 = polygonArea(points);
    const perimeter = polygonPerimeter(points);
    const bed = {
      id: id,
      name: name || `${composition.name} Bed ${id}`,
      points: points.map(p => ({
        x: p.x,
        z: p.z
      })),
      compositionId: composition.id,
      edgingId: edgingId,
      densityMult: densityMult,
      clumping: clumping,
      seed: Math.floor(Math.random() * 1000),
      area: area2,
      perimeter: perimeter
    };
    this.beds.push(bed);
    this.paintSurfacePolygon(bed.points, 1, 0.22);
    this._populateBed(bed, composition);
    this.rebuildEdgingMeshes();
    this.syncInstances();
    return bed;
  }
  regenerateBed(bedId, composition, newSeed = true) {
    const bed = this.beds.find(b => b.id === bedId);
    if (bed) {
      bed.compositionId = composition.id;
      if (newSeed) {
        bed.seed = Math.floor(Math.random() * 10000);
      }
      this.plants = this.plants.filter(p => p.bedId !== bedId);
      this._populateBed(bed, composition);
      this.syncInstances();
    }
  }
  setBedEdging(bedId, edgingId) {
    const bed = this.beds.find(b => b.id === bedId);
    if (bed) {
      bed.edgingId = edgingId;
      this.rebuildEdgingMeshes();
    }
  }
  _populateBed(bed, composition) {
    let minX = 1000000000;
    let maxX = -1000000000;
    let minZ = 1000000000;
    let maxZ = -1000000000;
    for (const p of bed.points) {
      if (p.x < minX) {
        minX = p.x;
      }
      if (p.x > maxX) {
        maxX = p.x;
      }
      if (p.z < minZ) {
        minZ = p.z;
      }
      if (p.z > maxZ) {
        maxZ = p.z;
      }
    }
    const targetPlants = Math.min(480, Math.max(16, Math.round(bed.area * composition.density * bed.densityMult)));
    const maxAttempts = targetPlants * 14;
    let placed = 0;
    const cxMean = Math.max(0.5, maxZ - minZ);
    const x = Math.max(1.2, Math.sqrt(bed.area / Math.PI));
    const czMean = composition.species.filter(minZ => {
      const maxZ = PLANT_MAP[minZ.id];
      return minZ.layer === "canopy" || maxZ && maxZ.matureHeight >= 2.8;
    });
    const anchors = composition.species.filter(s => {
      const v_ = PLANT_MAP[s.id];
      return !czMean.includes(s) && (s.layer === "structure" || s.layer === "shrub" || v_ && v_.matureHeight >= 1.15);
    });
    const p_ = composition.species.filter(b_ => !czMean.includes(b_) && !anchors.includes(b_));
    const anchorTarget = czMean.length > 0 ? Math.max(2, Math.round(targetPlants * 0.06)) : 0;
    for (let a = 0; a < anchorTarget * 18 && placed < anchorTarget; a++) {
      const rx = minX + Math.random() * (maxX - minX);
      const rz = minZ + Math.pow(Math.random(), 1.35) * cxMean * 0.68;
      if (!pointInPolygon(rx, rz, bed.points) || pm_(rx, rz, bed.points) < Math.min(1.15, x * 0.3)) {
        continue;
      }
      const S_ = czMean[Math.floor(Math.random() * czMean.length)];
      const M_ = PLANT_MAP[S_.id];
      if (!!M_ && !this._hasCollision(rx, rz, M_.radius, 0.78)) {
        this._addPlant(M_.id, rx, rz, bed.id);
        placed++;
      }
    }
    const rz = anchors.length > 0 ? Math.max(4, Math.round(targetPlants * 0.22)) : 0;
    let placed_2 = 0;
    for (let z = 0; z < rz * 14 && placed_2 < rz && placed < targetPlants; z++) {
      const x_i = minX + Math.random() * (maxX - minX);
      const z = minZ + Math.random() * cxMean;
      if (!pointInPolygon(x_i, z, bed.points) || pm_(x_i, z, bed.points) < Math.min(0.85, x * 0.2)) {
        continue;
      }
      const chosen = anchors[Math.floor(Math.random() * anchors.length)];
      const spec = PLANT_MAP[chosen.id];
      if (!!spec && !this._hasCollision(x_i, z, spec.radius, 0.62)) {
        this._addPlant(spec.id, x_i, z, bed.id);
        placed_2++;
        placed++;
      }
    }
    const y_ = p_.length > 0 ? {
      ...composition,
      species: p_
    } : composition;
    const x_ = anchors.length + p_.length > 0 ? {
      ...composition,
      species: [...anchors, ...p_]
    } : composition;
    for (let i = 0; i < maxAttempts && placed < targetPlants; i++) {
      const x_i = minX + Math.random() * (maxX - minX);
      const z = minZ + Math.random() * (maxZ - minZ);
      if (!pointInPolygon(x_i, z, bed.points)) {
        continue;
      }
      const spId = pm_(x_i, z, bed.points);
      const S_ = (z - minZ) / cxMean;
      const M_ = spId < Math.min(1.05, x * 0.28) || S_ > 0.72;
      const composition = M_ ? y_ : x_;
      const spId_2 = this._pickDriftSpecies(x_i, z, composition, bed.clumping, bed.seed);
      const spec = PLANT_MAP[spId_2];
      if (!spec || M_ && spec.matureHeight > 1.35) {
        continue;
      }
      const overlap = spec.category === "trees" ? 0.82 : spec.radius < 0.42 ? 0.44 : 0.54;
      if (!this._hasCollision(x_i, z, spec.radius, overlap)) {
        this._addPlant(spId_2, x_i, z, bed.id);
        placed++;
      }
    }
  }
  _addPlant(speciesId, x, z, bedId) {
    this.plants.push({
      id: this.nextPlantId++,
      speciesId: speciesId,
      x: x,
      z: z,
      rotY: Math.random() * Math.PI * 2,
      scale: 0.84 + Math.random() * 0.34,
      phase: Math.random(),
      hue: (Math.random() - 0.5) * 2,
      bedId: bedId
    });
  }
  rebuildEdgingMeshes() {
    while (this.edgingGroup.children.length) {
      const c = this.edgingGroup.children.pop();
      if (c.geometry) {
        c.geometry.dispose();
      }
      if (c.material) {
        c.material.dispose();
      }
    }
    while (this.handleGroup.children.length) {
      const c = this.handleGroup.children.pop();
      if (c.geometry) {
        c.geometry.dispose();
      }
      if (c.material) {
        c.material.dispose();
      }
    }
    const handleGeom = new SphereGeometry(0.085, 12, 10);
    const handleMat = new MeshStandardMaterial({
      color: 16777215,
      emissive: 3718648,
      emissiveIntensity: 0.35,
      roughness: 0.3
    });
    for (const bed of this.beds) {
      const edgeSpec = NZ_EDGINGS.find(e => e.id === bed.edgingId) || NZ_EDGINGS[0];
      const pts = bed.points;
      if (pts.length < 3) {
        continue;
      }
      const vec3Pts = pts.map(p => new Vector3(p.x, 0, p.z));
      const samples = new CatmullRomCurve3(vec3Pts, true, "centripetal", 0.5).getPoints(pts.length * 10);
      if (edgeSpec.height > 0.001) {
        const positions = [];
        const indices = [];
        const h = edgeSpec.height;
        const hw = edgeSpec.width * 0.5;
        const n = samples.length;
        for (let i = 0; i <= n; i++) {
          const curr = samples[i % n];
          const prev = samples[(i - 1 + n) % n];
          const next = samples[(i + 1) % n];
          const tx = next.x - prev.x;
          const tz = next.z - prev.z;
          const len = Math.hypot(tx, tz) || 1;
          const nx = -tz / len;
          const nz = tx / len;
          const ix = curr.x - nx * hw;
          const iz = curr.z - nz * hw;
          const ox = curr.x + nx * hw;
          const oz = curr.z + nz * hw;
          const yIn = this._groundY(ix, iz);
          const yOut = this._groundY(ox, oz);
          positions.push(ix, yIn - 0.09, iz, ix, yIn + h, iz, ox, yOut + h, oz, ox, yOut - 0.09, oz);
        }
        for (let i = 0; i < n; i++) {
          const b0 = i * 4;
          const b1 = (i + 1) * 4;
          indices.push(b0, b1, b0 + 1, b1, b1 + 1, b0 + 1);
          indices.push(b0 + 1, b1 + 1, b0 + 2, b1 + 1, b1 + 2, b0 + 2);
          indices.push(b0 + 2, b1 + 2, b0 + 3, b1 + 2, b1 + 3, b0 + 3);
        }
        const geom = new BufferGeometry();
        geom.setAttribute("position", new Float32BufferAttribute(positions, 3));
        geom.setIndex(indices);
        geom.computeVertexNormals();
        const mat = new MeshStandardMaterial({
          color: edgeSpec.color,
          roughness: edgeSpec.roughness,
          metalness: edgeSpec.metalness,
          envMapIntensity: edgeSpec.metalness > 0.3 ? 1.25 : 0.85
        });
        const mesh = new Mesh(geom, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = false;
        this.edgingGroup.add(mesh);
      }
      for (const p of pts) {
        const dot2 = new Mesh(handleGeom, handleMat.clone());
        dot2.position.set(p.x, this._groundY(p.x, p.z) + edgeSpec.height + 0.05, p.z);
        this.handleGroup.add(dot2);
      }
    }
  }
  syncInstances() {
    const counts = new Map();
    for (const plant of NZ_PLANTS) {
      counts.set(plant.id, 0);
    }
    const dummy = this._dummy;
    const sDummy = this._shadowDummy;
    const nVec = this._shadowNormal;
    let shadowCount = 0;
    for (let i = 0; i < this.plants.length; i++) {
      const p = this.plants[i];
      const pool = this.speciesMeshes.get(p.speciesId);
      if (!pool) {
        continue;
      }
      const idx = counts.get(p.speciesId);
      if (idx >= MAX_PER_SPECIES) {
        continue;
      }
      const groundY = this._groundY(p.x, p.z);
      const rootY = groundY - 0.03;
      dummy.position.set(p.x, rootY, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      if (pool.lod) {
        if (idx === 0) pool.lod.clear();
        const spec0 = PLANT_MAP[p.speciesId];
        pool.lod.push(dummy.matrix, [[p.x, p.z, p.phase, p.hue], [p.x, rootY, p.z]], p.x, rootY + spec0.matureHeight * 0.5 * p.scale, p.z, pool.radius * p.scale, pool.nearDist);
      }
      pool.mesh.setMatrixAt(idx, dummy.matrix);
      const off4 = idx * 4;
      pool.instVarArr[off4] = p.x;
      pool.instVarArr[off4 + 1] = p.z;
      pool.instVarArr[off4 + 2] = p.phase;
      pool.instVarArr[off4 + 3] = p.hue;
      const off3 = idx * 3;
      pool.instRootArr[off3] = p.x;
      pool.instRootArr[off3 + 1] = rootY;
      pool.instRootArr[off3 + 2] = p.z;
      counts.set(p.speciesId, idx + 1);
      const spec = PLANT_MAP[p.speciesId];
      if (spec && shadowCount < MAX_CONTACT_SHADOWS && (spec.matureHeight >= 0.8 || spec.radius >= 0.42)) {
        const rad = Math.min(2.2, Math.max(0.42, spec.radius * p.scale * 1.18));
        sDummy.position.set(p.x, groundY + 0.022, p.z);
        if (this.terrainEngine) {
          this.terrainEngine.getNormal(p.x, p.z, nVec);
          sDummy.rotation.set(Math.atan2(nVec.z, nVec.y) * 0.75, p.rotY, -Math.atan2(nVec.x, nVec.y) * 0.75);
        } else {
          sDummy.rotation.set(0, p.rotY, 0);
        }
        sDummy.scale.set(rad, 1, rad);
        sDummy.updateMatrix();
        this.contactShadowMesh.setMatrixAt(shadowCount, sDummy.matrix);
        shadowCount++;
      }
    }
    for (const [spId, pool] of this.speciesMeshes.entries()) {
      const c = counts.get(spId) || 0;
      if (pool.lod) {
        if (!c) pool.lod.clear();
        this._lodDirty = true;
        if (!this._lodCamera) { pool.mesh.count = c; pool.mesh.visible = true; pool.mesh.instanceMatrix.needsUpdate = true; pool.instVarAttr.needsUpdate = true; pool.instRootAttr.needsUpdate = true; }
        continue;
      }
      pool.mesh.count = c;
      pool.mesh.instanceMatrix.needsUpdate = true;
      pool.instVarAttr.needsUpdate = true;
      pool.instRootAttr.needsUpdate = true;
    }
    this.contactShadowMesh.count = shadowCount;
    this.contactShadowMesh.instanceMatrix.needsUpdate = true;
  }
  _captureSnapshot() {
    return {
      plants: this.plants.map(p => ({
        ...p
      })),
      beds: this.beds.map(b => ({
        ...b,
        points: b.points.map(pt => ({
          ...pt
        }))
      })),
      splatA: new Uint8Array(this.splatDataA),
      splatB: new Uint8Array(this.splatDataB),
      splatC: new Uint8Array(this.splatDataC),
      props: this.propsEngine ? this.propsEngine.getSnapshot() : []
    };
  }
  pushUndoState() {
    this.undoStack.push(this._captureSnapshot());
    if (this.undoStack.length > 25) {
      this.undoStack.shift();
    }
    this.redoStack.length = 0;
  }
  undo() {
    if (this.undoStack.length === 0) {
      return false;
    }
    this.redoStack.push(this._captureSnapshot());
    const snap = this.undoStack.pop();
    this._restoreSnapshot(snap);
    return true;
  }
  redo() {
    if (this.redoStack.length === 0) {
      return false;
    }
    this.undoStack.push(this._captureSnapshot());
    const snap = this.redoStack.pop();
    this._restoreSnapshot(snap);
    return true;
  }
  _restoreSnapshot(snap) {
    this.plants = snap.plants;
    this.beds = snap.beds;
    this.splatDataA.set(snap.splatA);
    this.splatDataB.set(snap.splatB);
    if (snap.splatC) {
      this.splatDataC.set(snap.splatC);
    }
    this.splatTexA.needsUpdate = true;
    this.splatTexB.needsUpdate = true;
    this.splatTexC.needsUpdate = true;
    if (this.propsEngine && snap.props) {
      this.propsEngine.restoreSnapshot(snap.props);
    }
    this.rebuildEdgingMeshes();
    this.syncInstances();
  }
  clearAll() {
    this.pushUndoState();
    this.plants = [];
    this.beds = [];
    if (this.propsEngine) {
      this.propsEngine.clearAll();
    }
    const len = this.splatDataA.length;
    for (let i = 0; i < len; i += 4) {
      this.splatDataA[i] = 255;
      this.splatDataA[i + 1] = 0;
      this.splatDataA[i + 2] = 0;
      this.splatDataA[i + 3] = 0;
      this.splatDataB[i] = 0;
      this.splatDataB[i + 1] = 0;
      this.splatDataB[i + 2] = 0;
      this.splatDataB[i + 3] = 0;
      this.splatDataC[i] = 0;
      this.splatDataC[i + 1] = 0;
      this.splatDataC[i + 2] = 0;
      this.splatDataC[i + 3] = 255;
    }
    this.splatTexA.needsUpdate = true;
    this.splatTexB.needsUpdate = true;
    this.splatTexC.needsUpdate = true;
    this.rebuildEdgingMeshes();
    this.syncInstances();
  }
  getStats() {
    const bySpecies = new Map();
    let totalCost = 0;
    for (const p of this.plants) {
      const spec = PLANT_MAP[p.speciesId];
      if (spec) {
        bySpecies.set(p.speciesId, (bySpecies.get(p.speciesId) || 0) + 1);
        totalCost += spec.priceNZD;
      }
    }
    let bedArea = 0;
    let edgingCost = 0;
    for (const b of this.beds) {
      bedArea += b.area;
      const e = NZ_EDGINGS.find(x => x.id === b.edgingId);
      if (e) {
        edgingCost += b.perimeter * e.pricePerM;
      }
    }
    const propStats = this.propsEngine ? this.propsEngine.getStats() : {
      count: 0,
      propCost: 0
    };
    let mulchPx = 0;
    const dA = this.splatDataA;
    for (let i = 0; i < dA.length; i += 16) {
      if (dA[i] < 180) {
        mulchPx++;
      }
    }
    const pxRatio = mulchPx / (dA.length / 16);
    const landscapedArea = Math.max(bedArea, pxRatio * this.terrainSize * this.terrainSize);
    const schedule = [...bySpecies.entries()].map(([id, count]) => ({
      plant: PLANT_MAP[id],
      count: count,
      subtotal: count * PLANT_MAP[id].priceNZD
    })).sort((a, b) => b.count - a.count);
    return {
      totalPlants: this.plants.length,
      totalProps: propStats.count,
      speciesCount: bySpecies.size,
      landscapedArea: landscapedArea,
      plantCost: totalCost,
      edgingCost: edgingCost,
      propCost: propStats.propCost,
      totalCost: totalCost + edgingCost + propStats.propCost,
      schedule: schedule
    };
  }
}

export { PlantingEngine };
