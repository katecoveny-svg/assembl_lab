import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D, SphereGeometry } from 'three';

// Mānuka beehive on a stand, with a small cloud of foraging bees.
// Note in the UI: apiaries in New Zealand must be registered under the AFB pest management plan.

export class HiveEngine {
  constructor(scene, terrainEngine) {
    this.scene = scene;
    this.terrainEngine = terrainEngine;
    this.group = new Group();
    this.group.name = 'garden-hive';
    this.group.visible = false;
    scene.add(this.group);
    this.config = { enabled: false, x: -9.2, z: -4.6, bees: 42 };
    this.bees = null;
    this.beeData = [];
    this.time = 0;
    this._dummy = new Object3D();
  }

  setEnabled(on) {
    this.config.enabled = !!on;
    if (on && this.group.children.length === 0) this.rebuild();
    this.group.visible = this.config.enabled;
  }

  rebuild() {
    for (const c of [...this.group.children]) this.group.remove(c);
    const { x, z } = this.config;
    const ground = this.terrainEngine ? this.terrainEngine.getHeight(x, z) : 0;
    this.group.position.set(x, ground, z);
    this.group.rotation.y = 0.5;

    const timber = new MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.85 });
    const white = new MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.7 });
    const butter = new MeshStandardMaterial({ color: 0xead9a0, roughness: 0.7 });
    const galv = new MeshStandardMaterial({ color: 0xb9bcbf, roughness: 0.35, metalness: 0.8 });
    const dark = new MeshStandardMaterial({ color: 0x1d1a17, roughness: 0.9 });

    const add = (geo, mat, px, py, pz) => { const m = new Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = m.receiveShadow = true; this.group.add(m); return m; };
    // stand
    for (const [lx, lz] of [[-0.24, -0.2], [0.24, -0.2], [-0.24, 0.2], [0.24, 0.2]]) add(new BoxGeometry(0.06, 0.4, 0.06), timber, lx, 0.2, lz);
    add(new BoxGeometry(0.6, 0.05, 0.5), timber, 0, 0.42, 0);
    // bottom board with landing strip
    add(new BoxGeometry(0.52, 0.04, 0.46), timber, 0, 0.465, 0.02);
    // two brood boxes and a honey super
    add(new BoxGeometry(0.5, 0.24, 0.41), white, 0, 0.605, 0);
    add(new BoxGeometry(0.5, 0.24, 0.41), butter, 0, 0.85, 0);
    add(new BoxGeometry(0.5, 0.16, 0.41), white, 0, 1.055, 0);
    // entrance slot
    add(new BoxGeometry(0.3, 0.025, 0.02), dark, 0, 0.5, 0.21);
    // galvanised lid
    add(new BoxGeometry(0.56, 0.06, 0.47), galv, 0, 1.165, 0);
    // hand holds
    for (const y of [0.62, 0.86]) for (const sx of [-1, 1]) add(new BoxGeometry(0.02, 0.03, 0.12), dark, sx * 0.255, y, 0);

    // bees
    const beeGeo = new SphereGeometry(1, 6, 4);
    const beeMat = new MeshStandardMaterial({ color: 0xd9a21b, roughness: 0.5, emissive: new Color(0x3a2a05) });
    this.bees = new InstancedMesh(beeGeo, beeMat, this.config.bees);
    this.bees.frustumCulled = false;
    this.group.add(this.bees);
    this.beeData = [];
    for (let i = 0; i < this.config.bees; i++) {
      this.beeData.push({ r: 0.35 + Math.random() * 1.4, h: 0.5 + Math.random() * 1.0, sp: 0.6 + Math.random() * 1.4, ph: Math.random() * 6.28, tilt: Math.random() * 6.28 });
    }
    this.update(0);
  }

  update(dt) {
    if (!this.config.enabled || !this.bees) return;
    this.time += dt;
    const d = this._dummy, t = this.time;
    for (let i = 0; i < this.beeData.length; i++) {
      const b = this.beeData[i];
      const a = b.ph + t * b.sp;
      // figure-of-eight loops out from the entrance
      const px = Math.sin(a) * b.r;
      const pz = 0.25 + Math.sin(a * 2 + b.tilt) * b.r * 0.45 + b.r * 0.3;
      const py = b.h + Math.sin(a * 3.1 + b.tilt) * 0.12;
      d.position.set(px, py, pz);
      d.scale.set(0.014, 0.011, 0.02);
      d.rotation.y = a;
      d.updateMatrix();
      this.bees.setMatrixAt(i, d.matrix);
    }
    this.bees.instanceMatrix.needsUpdate = true;
  }

  getQuoteItems(rates) {
    if (!this.config.enabled) return [];
    return [
      { key: 'extra:hive', name: 'Beehive (2 brood boxes, super, frames, stand)', qty: 1, unit: 'ea', unitPrice: rates.hive },
      { key: 'extra:hive_setup', name: 'Beekeeper set-up visit (apiary registration not included)', qty: 1, unit: 'ea', unitPrice: rates.hive_setup }
    ];
  }

  getState() { return { ...this.config }; }
  setState(s) { if (!s) return; Object.assign(this.config, s); this.group.visible = !!this.config.enabled; if (this.config.enabled) this.rebuild(); }
}
