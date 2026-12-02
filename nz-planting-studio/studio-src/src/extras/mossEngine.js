import { Color, InstancedMesh, MeshStandardMaterial, Object3D, SphereGeometry } from 'three';

// Paintable 3D cushion moss: low hemispherical mounds scattered under the brush.
const MAX_MOUNDS = 2400;
const GREENS = [0x4f7a2e, 0x5e8a34, 0x3f6a2a, 0x6d9440, 0x46722c].map(c => new Color(c));

export class MossEngine {
  constructor(scene, terrainEngine) {
    this.terrainEngine = terrainEngine;
    const geo = new SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    this.mesh = new InstancedMesh(geo, new MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }), MAX_MOUNDS);
    this.mesh.count = 0;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.name = 'cushion-moss';
    scene.add(this.mesh);
    this.mounds = [];
    this._d = new Object3D();
  }

  paint(x, z, radius, density = 1) {
    const n = Math.max(3, Math.round(Math.PI * radius * radius * 5 * density));
    for (let i = 0; i < n && this.mounds.length < MAX_MOUNDS; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * radius;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      // skip if crowded
      let crowded = false;
      for (let j = this.mounds.length - 1, k = 0; j >= 0 && k < 400; j--, k++) {
        const m = this.mounds[j];
        if ((m.x - px) ** 2 + (m.z - pz) ** 2 < (m.s * 0.9) ** 2) { crowded = true; break; }
      }
      if (crowded) continue;
      this.mounds.push({ x: px, z: pz, s: 0.09 + Math.random() * 0.14, h: 0.35 + Math.random() * 0.25, c: Math.floor(Math.random() * GREENS.length) });
    }
    this.sync();
  }

  erase(x, z, radius) {
    const r2 = radius * radius, before = this.mounds.length;
    this.mounds = this.mounds.filter(m => (m.x - x) ** 2 + (m.z - z) ** 2 > r2);
    if (this.mounds.length !== before) this.sync();
  }

  clear() { this.mounds = []; this.sync(); }

  sync() {
    const d = this._d;
    this.mounds.forEach((m, i) => {
      const y = this.terrainEngine ? this.terrainEngine.getHeight(m.x, m.z) : 0;
      d.position.set(m.x, y - 0.01, m.z);
      d.scale.set(m.s, m.s * m.h, m.s);
      d.rotation.set(0, (i * 1.7) % 6.28, 0);
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
      this.mesh.setColorAt(i, GREENS[m.c]);
    });
    this.mesh.count = this.mounds.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  areaM2() {
    // footprint of the mounds plus the gaps a mat would fill
    return Math.round(this.mounds.reduce((s, m) => s + Math.PI * m.s * m.s, 0) * 1.6 * 10) / 10;
  }

  getQuoteItems(rates) {
    const a = this.areaM2();
    return a > 0 ? [{ key: 'extra:moss', name: 'Cushion moss mats', qty: a, unit: 'm²', unitPrice: rates.moss }] : [];
  }

  getState() { return this.mounds.map(m => [+m.x.toFixed(3), +m.z.toFixed(3), +m.s.toFixed(3), +m.h.toFixed(2), m.c]); }
  setState(list) { this.mounds = (list || []).map(([x, z, s, h, c]) => ({ x, z, s, h, c })); this.sync(); }
}
