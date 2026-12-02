import * as THREE from 'three';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import {
  Fn, attribute, uniform, varyingProperty, vec2, vec3, vec4,
  float, exp, sqrt, max, min, dot, abs, clamp,
  positionLocal, cameraProjectionMatrix, modelViewMatrix, viewportSize
} from 'three/tsl';

/**
 * SplatScanEngine — True Covariance-Projected 3D Gaussian Splatting (.splat / .ply) for /landscape/
 * Parses SuperSplat / Antimatter15 .splat (32-byte binary) and 3DGS .ply (positions, SH DC / RGB,
 * scales, rotations, opacity), precomputes 3D covariance Σ = R S S^T R^T, projects via EWA 2D Jacobian
 * in TSL MeshBasicNodeMaterial, and performs 16-bit radix back-to-front depth sorting on camera move.
 */
const SH_C0 = 0.28209479177387814;

function computeCov3D(sx, sy, sz, qw, qx, qy, qz) {
  const n = Math.hypot(qw, qx, qy, qz) || 1;
  const w = qw / n, x = qx / n, y = qy / n, z = qz / n;
  const r00 = 1 - 2 * (y * y + z * z);
  const r01 = 2 * (x * y - w * z);
  const r02 = 2 * (x * z + w * y);
  const r10 = 2 * (x * y + w * z);
  const r11 = 1 - 2 * (x * x + z * z);
  const r12 = 2 * (y * z - w * x);
  const r20 = 2 * (x * z - w * y);
  const r21 = 2 * (y * z + w * x);
  const r22 = 1 - 2 * (x * x + y * y);

  const m00 = r00 * sx, m01 = r01 * sy, m02 = r02 * sz;
  const m10 = r10 * sx, m11 = r11 * sy, m12 = r12 * sz;
  const m20 = r20 * sx, m21 = r21 * sy, m22 = r22 * sz;

  const cxx = m00 * m00 + m01 * m01 + m02 * m02;
  const cxy = m00 * m10 + m01 * m11 + m02 * m12;
  const cxz = m00 * m20 + m01 * m21 + m02 * m22;
  const cyy = m10 * m10 + m11 * m11 + m12 * m12;
  const cyz = m10 * m20 + m11 * m21 + m12 * m22;
  const czz = m20 * m20 + m21 * m21 + m22 * m22;
  return [cxx, cxy, cxz, cyy, cyz, czz];
}

export class SplatScanEngine {
  constructor(scene, terrainEngine) {
    this.scene = scene;
    this.terrainEngine = terrainEngine;
    this.group = new THREE.Group();
    this.group.name = 'SplatScanContext';
    this.scene.add(this.group);

    this.pointsMesh = null;
    this.splatCount = 0;
    this.scanName = '';

    this.scale = 1.0;
    this.offsetY = 0.0;
    this.rotY = 0.0;
    this.pointSize = 0.16;

    this._uSplatScale = uniform(1.0);
    this._rawCenters = null;
    this._rawCovA = null;
    this._rawCovB = null;
    this._rawColors = null;
    this._attrCenter = null;
    this._attrCovA = null;
    this._attrCovB = null;
    this._attrColor = null;

    this._depths = null;
    this._keys = null;
    this._indicesA = null;
    this._indicesB = null;
    this._counts = new Uint32Array(256);
    this._lastSortPos = new THREE.Vector3(1e9, 1e9, 1e9);
    this._lastSortDir = new THREE.Vector3(0, 0, -1);
    this._tmpMat = new THREE.Matrix4();
    this._tmpDir = new THREE.Vector3();
  }

  clear() {
    if (this.pointsMesh) {
      this.group.remove(this.pointsMesh);
      this.pointsMesh.geometry.dispose();
      this.pointsMesh.material.dispose();
      this.pointsMesh = null;
    }
    this.splatCount = 0;
    this.scanName = '';
    this._rawCenters = null;
    this._rawCovA = null;
    this._rawCovB = null;
    this._rawColors = null;
    this._attrCenter = null;
    this._attrCovA = null;
    this._attrCovB = null;
    this._attrColor = null;
  }

  _commitSplatCloud(positions, scales, quats, colorsRGBA, name, targetSpan = 22) {
    this.clear();
    const count = Math.floor(positions.length / 3);
    if (count === 0) throw new Error('Scan contains 0 splats.');

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < count; i++) {
      const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2];
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    if (!Number.isFinite(minX)) throw new Error('Scan contains no valid coordinates.');

    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const span = Math.max(maxX - minX, maxZ - minZ, 0.1);
    const normScale = span > 26 || span < 4 ? targetSpan / span : 1.0;

    const rawCenters = new Float32Array(count * 3);
    const rawCovA = new Float32Array(count * 3);
    const rawCovB = new Float32Array(count * 3);
    const rawColors = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const x = Number.isFinite(positions[i * 3]) ? (positions[i * 3] - cx) * normScale : 0;
      const y = Number.isFinite(positions[i * 3 + 1]) ? (positions[i * 3 + 1] - minY) * normScale : 0;
      const z = Number.isFinite(positions[i * 3 + 2]) ? (positions[i * 3 + 2] - cz) * normScale : 0;
      rawCenters[i * 3] = x;
      rawCenters[i * 3 + 1] = y;
      rawCenters[i * 3 + 2] = z;

      const sx = Math.min(2.0, Math.max(1e-3, (Number.isFinite(scales[i * 3]) ? scales[i * 3] : 0.04) * normScale));
      const sy = Math.min(2.0, Math.max(1e-3, (Number.isFinite(scales[i * 3 + 1]) ? scales[i * 3 + 1] : 0.04) * normScale));
      const sz = Math.min(2.0, Math.max(1e-3, (Number.isFinite(scales[i * 3 + 2]) ? scales[i * 3 + 2] : 0.04) * normScale));
      const qw = Number.isFinite(quats[i * 4]) ? quats[i * 4] : 1;
      const qx = Number.isFinite(quats[i * 4 + 1]) ? quats[i * 4 + 1] : 0;
      const qy = Number.isFinite(quats[i * 4 + 2]) ? quats[i * 4 + 2] : 0;
      const qz = Number.isFinite(quats[i * 4 + 3]) ? quats[i * 4 + 3] : 0;
      const [cxx, cxy, cxz, cyy, cyz, czz] = computeCov3D(sx, sy, sz, qw, qx, qy, qz);
      rawCovA[i * 3] = cxx;
      rawCovA[i * 3 + 1] = cxy;
      rawCovA[i * 3 + 2] = cxz;
      rawCovB[i * 3] = cyy;
      rawCovB[i * 3 + 1] = cyz;
      rawCovB[i * 3 + 2] = czz;

      rawColors[i * 4] = Number.isFinite(colorsRGBA[i * 4]) ? colorsRGBA[i * 4] : 0.7;
      rawColors[i * 4 + 1] = Number.isFinite(colorsRGBA[i * 4 + 1]) ? colorsRGBA[i * 4 + 1] : 0.7;
      rawColors[i * 4 + 2] = Number.isFinite(colorsRGBA[i * 4 + 2]) ? colorsRGBA[i * 4 + 2] : 0.7;
      rawColors[i * 4 + 3] = Number.isFinite(colorsRGBA[i * 4 + 3]) ? colorsRGBA[i * 4 + 3] : 0.85;
    }

    this._rawCenters = rawCenters;
    this._rawCovA = rawCovA;
    this._rawCovB = rawCovB;
    this._rawColors = rawColors;

    this._depths = new Float32Array(count);
    this._keys = new Uint16Array(count);
    this._indicesA = new Uint32Array(count);
    this._indicesB = new Uint32Array(count);
    for (let i = 0; i < count; i++) this._indicesA[i] = i;

    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      -1, -1, 0,
       1, -1, 0,
       1,  1, 0,
      -1,  1, 0,
    ]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);

    this._attrCenter = new THREE.InstancedBufferAttribute(new Float32Array(rawCenters), 3);
    this._attrCovA = new THREE.InstancedBufferAttribute(new Float32Array(rawCovA), 3);
    this._attrCovB = new THREE.InstancedBufferAttribute(new Float32Array(rawCovB), 3);
    this._attrColor = new THREE.InstancedBufferAttribute(new Float32Array(rawColors), 4);
    geo.setAttribute('aSplatCenter', this._attrCenter);
    geo.setAttribute('aSplatCovA', this._attrCovA);
    geo.setAttribute('aSplatCovB', this._attrCovB);
    geo.setAttribute('aSplatColor', this._attrColor);
    geo.instanceCount = count;

    const aCenter = attribute('aSplatCenter', 'vec3');
    const aCovA = attribute('aSplatCovA', 'vec3');
    const aCovB = attribute('aSplatCovB', 'vec3');
    const aColor = attribute('aSplatColor', 'vec4');

    const vQuad = varyingProperty('vec2', 'vSplatQuad');
    const vColor = varyingProperty('vec4', 'vSplatColor');

    const mat = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      alphaTest: 0.004,
      fog: false,
      side: THREE.DoubleSide,
    });

    const uScaleSq = this._uSplatScale.mul(this._uSplatScale);

    mat.vertexNode = Fn(() => {
      vQuad.assign(positionLocal.xy.mul(3.0));
      vColor.assign(aColor);

      const viewCenter = modelViewMatrix.mul(vec4(aCenter, 1.0));
      const culled = viewCenter.z.greaterThanEqual(float(-0.05));

      const fxProj = max(float(0.1), cameraProjectionMatrix.element(0).x);
      const fyProj = max(float(0.1), cameraProjectionMatrix.element(1).y);
      const fx = fxProj.mul(viewportSize.x).mul(0.5);
      const fy = fyProj.mul(viewportSize.y).mul(0.5);

      const invZ = float(1.0).div(max(float(0.05), viewCenter.z.negate()));
      const limX = float(1.3).div(fxProj);
      const limY = float(1.3).div(fyProj);
      const tx = clamp(viewCenter.x.mul(invZ), limX.negate(), limX);
      const ty = clamp(viewCenter.y.mul(invZ), limY.negate(), limY);

      const m0 = modelViewMatrix.element(0);
      const m1 = modelViewMatrix.element(1);
      const m2 = modelViewMatrix.element(2);
      const wRow0 = vec3(m0.x, m1.x, m2.x);
      const wRow1 = vec3(m0.y, m1.y, m2.y);
      const wRow2 = vec3(m0.z, m1.z, m2.z);

      const t0 = wRow0.mul(fx.mul(invZ)).add(wRow2.mul(fx.mul(tx).mul(invZ)));
      const t1 = wRow1.mul(fy.mul(invZ)).add(wRow2.mul(fy.mul(ty).mul(invZ)));

      const mulCov = (v) => vec3(
        aCovA.x.mul(v.x).add(aCovA.y.mul(v.y)).add(aCovA.z.mul(v.z)),
        aCovA.y.mul(v.x).add(aCovB.x.mul(v.y)).add(aCovB.y.mul(v.z)),
        aCovA.z.mul(v.x).add(aCovB.y.mul(v.y)).add(aCovB.z.mul(v.z))
      );

      const covT0 = mulCov(t0).mul(uScaleSq);
      const covT1 = mulCov(t1).mul(uScaleSq);

      const covA2d = dot(t0, covT0).add(0.35);
      const covB2d = dot(t0, covT1);
      const covC2d = dot(t1, covT1).add(0.35);

      const mid = covA2d.add(covC2d).mul(0.5);
      const det = covA2d.mul(covC2d).sub(covB2d.mul(covB2d));
      const disc = sqrt(max(float(0.0), mid.mul(mid).sub(det)));
      const lambda1 = max(float(0.1), mid.add(disc));
      const lambda2 = max(float(0.1), mid.sub(disc));

      const cand1 = vec2(covB2d, lambda1.sub(covA2d));
      const cand2 = vec2(lambda1.sub(covC2d), covB2d);
      const rawDir = dot(cand1, cand1).greaterThan(dot(cand2, cand2)).select(cand1, cand2);
      const dirLenSq = dot(rawDir, rawDir);
      const majDir = dirLenSq.greaterThan(float(1e-8)).select(rawDir.div(sqrt(dirLenSq)), vec2(1.0, 0.0));
      const minDir = vec2(majDir.y.negate(), majDir.x);

      const rad1 = min(float(1024.0), sqrt(lambda1).mul(3.0));
      const rad2 = min(float(1024.0), sqrt(lambda2).mul(3.0));
      const pxOffset = majDir.mul(rad1.mul(positionLocal.x)).add(minDir.mul(rad2.mul(positionLocal.y)));
      const ndcOffset = pxOffset.div(viewportSize.mul(0.5));

      const clipCenter = cameraProjectionMatrix.mul(viewCenter);
      const validPos = vec4(
        clipCenter.xy.add(ndcOffset.mul(clipCenter.w)),
        clipCenter.z,
        clipCenter.w
      );
      return culled.select(vec4(0.0, 0.0, 2.0, 1.0), validPos);
    })();

    mat.colorNode = vColor.rgb;
    mat.opacityNode = vColor.a.mul(exp(dot(vQuad, vQuad).mul(-0.5)));

    this.pointsMesh = new THREE.Mesh(geo, mat);
    this.pointsMesh.frustumCulled = false;
    this.group.add(this.pointsMesh);
    this.splatCount = count;
    this.scanName = name;
    this._lastSortPos.set(1e9, 1e9, 1e9);
    this.applyTransform();
    return { count, name };
  }

  sort(camera) {
    if (!this.pointsMesh || !camera || this.splatCount <= 1) return;
    const count = this.splatCount;
    this.group.updateMatrixWorld(true);
    this._tmpMat.multiplyMatrices(camera.matrixWorldInverse, this.group.matrixWorld);
    const te = this._tmpMat.elements;
    const m2 = te[2], m6 = te[6], m10 = te[10], m14 = te[14];

    const cArr = this._rawCenters;
    const depths = this._depths;
    let minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < count; i++) {
      const z = m2 * cArr[i * 3] + m6 * cArr[i * 3 + 1] + m10 * cArr[i * 3 + 2] + m14;
      depths[i] = z;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }

    const range = Math.max(1e-4, maxZ - minZ);
    const invRange = 65535 / range;
    const keys = this._keys;
    const idxA = this._indicesA;
    const idxB = this._indicesB;
    for (let i = 0; i < count; i++) {
      keys[i] = Math.max(0, Math.min(65535, ((depths[i] - minZ) * invRange) | 0));
      idxA[i] = i;
    }

    const counts = this._counts;
    for (let shift = 0; shift < 16; shift += 8) {
      counts.fill(0);
      const src = shift === 0 ? idxA : idxB;
      const dst = shift === 0 ? idxB : idxA;
      for (let i = 0; i < count; i++) counts[(keys[src[i]] >> shift) & 0xff]++;
      let sum = 0;
      for (let b = 0; b < 256; b++) {
        const c = counts[b];
        counts[b] = sum;
        sum += c;
      }
      for (let i = 0; i < count; i++) {
        const id = src[i];
        dst[counts[(keys[id] >> shift) & 0xff]++] = id;
      }
    }

    const sorted = idxA;
    const dstCenter = this._attrCenter.array;
    const dstCovA = this._attrCovA.array;
    const dstCovB = this._attrCovB.array;
    const dstColor = this._attrColor.array;
    const srcCovA = this._rawCovA;
    const srcCovB = this._rawCovB;
    const srcColor = this._rawColors;

    for (let i = 0; i < count; i++) {
      const s = sorted[i];
      const d3 = i * 3, s3 = s * 3;
      dstCenter[d3] = cArr[s3];
      dstCenter[d3 + 1] = cArr[s3 + 1];
      dstCenter[d3 + 2] = cArr[s3 + 2];
      dstCovA[d3] = srcCovA[s3];
      dstCovA[d3 + 1] = srcCovA[s3 + 1];
      dstCovA[d3 + 2] = srcCovA[s3 + 2];
      dstCovB[d3] = srcCovB[s3];
      dstCovB[d3 + 1] = srcCovB[s3 + 1];
      dstCovB[d3 + 2] = srcCovB[s3 + 2];
      const d4 = i * 4, s4 = s * 4;
      dstColor[d4] = srcColor[s4];
      dstColor[d4 + 1] = srcColor[s4 + 1];
      dstColor[d4 + 2] = srcColor[s4 + 2];
      dstColor[d4 + 3] = srcColor[s4 + 3];
    }

    this._attrCenter.needsUpdate = true;
    this._attrCovA.needsUpdate = true;
    this._attrCovB.needsUpdate = true;
    this._attrColor.needsUpdate = true;
  }

  update(camera) {
    if (!this.pointsMesh || !camera) return;
    camera.getWorldDirection(this._tmpDir);
    if (
      camera.position.distanceToSquared(this._lastSortPos) > 0.04 ||
      this._tmpDir.dot(this._lastSortDir) < 0.996
    ) {
      this._lastSortPos.copy(camera.position);
      this._lastSortDir.copy(this._tmpDir);
      this.sort(camera);
    }
  }

  applyTransform() {
    if (!this.pointsMesh) return;
    const gy = this.terrainEngine ? this.terrainEngine.getHeight(0, 0) : 0;
    this.group.position.set(0, gy + this.offsetY, 0);
    this.group.rotation.y = this.rotY;
    this.group.scale.setScalar(this.scale);
    this._uSplatScale.value = Math.max(0.25, this.pointSize / 0.16);
    this._lastSortPos.set(1e9, 1e9, 1e9);
  }

  async loadFile(file) {
    const buf = await file.arrayBuffer();
    const lower = (file.name || '').toLowerCase();
    if (lower.endsWith('.splat')) {
      return this.parseSplatBinary(buf, file.name);
    }
    if (lower.endsWith('.ply')) {
      return this.parsePly(buf, file.name);
    }
    throw new Error('Drop a SuperSplat .splat or 3DGS .ply file.');
  }

  parseSplatBinary(arrayBuffer, name = 'scan.splat') {
    const stride = 32;
    const total = Math.floor(arrayBuffer.byteLength / stride);
    const maxPts = 120000;
    const step = Math.max(1, Math.ceil(total / maxPts));
    const outCount = Math.floor(total / step);
    const positions = new Float32Array(outCount * 3);
    const scales = new Float32Array(outCount * 3);
    const quats = new Float32Array(outCount * 4);
    const colors = new Float32Array(outCount * 4);
    const f32 = new Float32Array(arrayBuffer);
    const u8 = new Uint8Array(arrayBuffer);

    let k = 0;
    for (let i = 0; i < total && k < outCount; i += step) {
      const fIdx = i * 8;
      const bIdx = i * 32;
      const alpha = u8[bIdx + 27] / 255;
      if (alpha < 0.08) continue;
      positions[k * 3] = f32[fIdx];
      positions[k * 3 + 1] = -f32[fIdx + 1]; // SuperSplat/OpenCV Y-down -> Three.js Y-up
      positions[k * 3 + 2] = -f32[fIdx + 2];

      scales[k * 3] = Math.min(2.0, Math.max(1e-4, f32[fIdx + 3]));
      scales[k * 3 + 1] = Math.min(2.0, Math.max(1e-4, f32[fIdx + 4]));
      scales[k * 3 + 2] = Math.min(2.0, Math.max(1e-4, f32[fIdx + 5]));

      const qw = (u8[bIdx + 28] - 128) / 128;
      const qx = (u8[bIdx + 29] - 128) / 128;
      const qy = -(u8[bIdx + 30] - 128) / 128;
      const qz = -(u8[bIdx + 31] - 128) / 128;
      const qn = Math.hypot(qw, qx, qy, qz) || 1;
      quats[k * 4] = qw / qn;
      quats[k * 4 + 1] = qx / qn;
      quats[k * 4 + 2] = qy / qn;
      quats[k * 4 + 3] = qz / qn;

      colors[k * 4] = u8[bIdx + 24] / 255;
      colors[k * 4 + 1] = u8[bIdx + 25] / 255;
      colors[k * 4 + 2] = u8[bIdx + 26] / 255;
      colors[k * 4 + 3] = alpha;
      k++;
    }
    return this._commitSplatCloud(
      positions.subarray(0, k * 3),
      scales.subarray(0, k * 3),
      quats.subarray(0, k * 4),
      colors.subarray(0, k * 4),
      name
    );
  }

  parsePly(arrayBuffer, name = 'scan.ply') {
    const headerBytes = new Uint8Array(arrayBuffer, 0, Math.min(8192, arrayBuffer.byteLength));
    const headerText = new TextDecoder().decode(headerBytes);
    const endMarker = 'end_header\n';
    const endIdx = headerText.indexOf(endMarker);
    if (endIdx < 0) throw new Error('Invalid PLY header.');
    const header = headerText.slice(0, endIdx);
    const dataOffset = endIdx + endMarker.length;

    const lines = header.split(/\r?\n/);
    let isBinary = false;
    let vertexCount = 0;
    const props = [];
    let inVertex = false;

    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      if (parts[0] === 'format' && parts[1] === 'binary_little_endian') isBinary = true;
      if (parts[0] === 'element') {
        inVertex = parts[1] === 'vertex';
        if (inVertex) vertexCount = parseInt(parts[2], 10) || 0;
      }
      if (inVertex && parts[0] === 'property') {
        props.push({ type: parts[1], name: parts[2] });
      }
    }

    const typeSize = (t) => (t === 'double' ? 8 : t === 'float' || t === 'int' || t === 'uint' ? 4 : t === 'short' || t === 'ushort' ? 2 : 1);
    let stride = 0;
    const offsets = {};
    for (const p of props) {
      offsets[p.name] = { off: stride, type: p.type };
      stride += typeSize(p.type);
    }

    const maxPts = 120000;
    const step = Math.max(1, Math.ceil(vertexCount / maxPts));
    const outCount = Math.floor(vertexCount / step);
    const positions = new Float32Array(outCount * 3);
    const scales = new Float32Array(outCount * 3);
    const quats = new Float32Array(outCount * 4);
    const colors = new Float32Array(outCount * 4);

    if (isBinary) {
      const dv = new DataView(arrayBuffer, dataOffset);
      const readVal = (base, meta) => {
        if (!meta) return 0;
        const o = base + meta.off;
        if (meta.type === 'float') return dv.getFloat32(o, true);
        if (meta.type === 'double') return dv.getFloat64(o, true);
        if (meta.type === 'uchar') return dv.getUint8(o);
        return 0;
      };
      const hasSH = Boolean(offsets.f_dc_0);
      const hasRGB = Boolean(offsets.red);
      const hasScale = Boolean(offsets.scale_0 && offsets.scale_1 && offsets.scale_2);
      const hasRot = Boolean(offsets.rot_0 && offsets.rot_1 && offsets.rot_2 && offsets.rot_3);
      const hasOp = Boolean(offsets.opacity);

      let k = 0;
      for (let i = 0; i < vertexCount && k < outCount; i += step) {
        const base = i * stride;
        const alpha = hasOp ? 1 / (1 + Math.exp(-readVal(base, offsets.opacity))) : 0.9;
        if (alpha < 0.05) continue;

        positions[k * 3] = readVal(base, offsets.x);
        positions[k * 3 + 1] = -readVal(base, offsets.y);
        positions[k * 3 + 2] = -readVal(base, offsets.z);

        if (hasScale) {
          scales[k * 3] = Math.min(2.0, Math.max(1e-4, Math.exp(readVal(base, offsets.scale_0))));
          scales[k * 3 + 1] = Math.min(2.0, Math.max(1e-4, Math.exp(readVal(base, offsets.scale_1))));
          scales[k * 3 + 2] = Math.min(2.0, Math.max(1e-4, Math.exp(readVal(base, offsets.scale_2))));
        } else {
          scales[k * 3] = scales[k * 3 + 1] = scales[k * 3 + 2] = 0.05;
        }

        if (hasRot) {
          const qw = readVal(base, offsets.rot_0);
          const qx = readVal(base, offsets.rot_1);
          const qy = -readVal(base, offsets.rot_2);
          const qz = -readVal(base, offsets.rot_3);
          const qn = Math.hypot(qw, qx, qy, qz) || 1;
          quats[k * 4] = qw / qn;
          quats[k * 4 + 1] = qx / qn;
          quats[k * 4 + 2] = qy / qn;
          quats[k * 4 + 3] = qz / qn;
        } else {
          quats[k * 4] = 1; quats[k * 4 + 1] = 0; quats[k * 4 + 2] = 0; quats[k * 4 + 3] = 0;
        }

        if (hasSH) {
          colors[k * 4] = Math.min(1, Math.max(0, 0.5 + SH_C0 * readVal(base, offsets.f_dc_0)));
          colors[k * 4 + 1] = Math.min(1, Math.max(0, 0.5 + SH_C0 * readVal(base, offsets.f_dc_1)));
          colors[k * 4 + 2] = Math.min(1, Math.max(0, 0.5 + SH_C0 * readVal(base, offsets.f_dc_2)));
        } else if (hasRGB) {
          colors[k * 4] = readVal(base, offsets.red) / 255;
          colors[k * 4 + 1] = readVal(base, offsets.green) / 255;
          colors[k * 4 + 2] = readVal(base, offsets.blue) / 255;
        } else {
          colors[k * 4] = 0.72; colors[k * 4 + 1] = 0.70; colors[k * 4 + 2] = 0.66;
        }
        colors[k * 4 + 3] = alpha;
        k++;
      }
      return this._commitSplatCloud(
        positions.subarray(0, k * 3),
        scales.subarray(0, k * 3),
        quats.subarray(0, k * 4),
        colors.subarray(0, k * 4),
        name
      );
    }

    throw new Error('Please export binary .ply or .splat from SuperSplat.');
  }

  /** Instant 55,000-Gaussian Waiheke Coastal Stone Wall & Terrace demo scan */
  loadDemoScan() {
    const count = 55000;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count * 3);
    const quats = new Float32Array(count * 4);
    const colors = new Float32Array(count * 4);
    let seed = 9182;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    let k = 0;
    // 1. Scanned Auckland Basalt retaining wall & weathered coastal cliff bank behind site (vertical wall ellipsoids)
    for (let i = 0; i < 35000; i++) {
      const x = (rand() - 0.5) * 24;
      const z = -12.5 - rand() * 3.8 + Math.sin(x * 0.32) * 1.4;
      const y = rand() * (3.2 + Math.sin(x * 0.45) * 0.8);
      positions[k * 3] = x;
      positions[k * 3 + 1] = y;
      positions[k * 3 + 2] = z;

      const moss = y > 2.3 ? 0.55 : 0.0;
      scales[k * 3] = 0.055 + rand() * 0.045;
      scales[k * 3 + 1] = moss > 0 ? 0.048 : 0.042 + rand() * 0.035;
      scales[k * 3 + 2] = moss > 0 ? 0.036 : 0.014; // Flattened against cliff face

      const yaw = Math.cos(x * 0.32) * 0.22 + (rand() - 0.5) * 0.3;
      quats[k * 4] = Math.cos(yaw * 0.5);
      quats[k * 4 + 1] = 0;
      quats[k * 4 + 2] = Math.sin(yaw * 0.5);
      quats[k * 4 + 3] = 0;

      const v = 0.24 + rand() * 0.22;
      colors[k * 4] = v * (1 - moss) + 0.22 * moss;
      colors[k * 4 + 1] = v * (1 - moss) + 0.36 * moss;
      colors[k * 4 + 2] = (v + 0.02) * (1 - moss) + 0.18 * moss;
      colors[k * 4 + 3] = 0.86;
      k++;
    }
    // 2. Scanned weathered basalt garden pavers & gravel boundary context (horizontal flat discs)
    for (let i = 0; i < 20000; i++) {
      const a = rand() * Math.PI * 2;
      const r = 9.5 + rand() * 6.5;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = 0.04 + rand() * 0.22;
      positions[k * 3] = x;
      positions[k * 3 + 1] = y;
      positions[k * 3 + 2] = z;

      scales[k * 3] = 0.065 + rand() * 0.05;
      scales[k * 3 + 1] = 0.015; // Flattened horizontally on ground
      scales[k * 3 + 2] = 0.065 + rand() * 0.05;

      const yaw = rand() * Math.PI;
      quats[k * 4] = Math.cos(yaw * 0.5);
      quats[k * 4 + 1] = 0;
      quats[k * 4 + 2] = Math.sin(yaw * 0.5);
      quats[k * 4 + 3] = 0;

      const g = 0.32 + rand() * 0.25;
      colors[k * 4] = g * 0.96;
      colors[k * 4 + 1] = g * 1.02;
      colors[k * 4 + 2] = g * 0.88;
      colors[k * 4 + 3] = 0.82;
      k++;
    }
    return this._commitSplatCloud(positions, scales, quats, colors, 'Waiheke Coastal Scan (55k Gaussians)', 26);
  }
}
