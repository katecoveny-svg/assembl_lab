import {
  CircleGeometry, Color, ConeGeometry, CylinderGeometry, DodecahedronGeometry, DoubleSide, Group, Mesh,
  MeshPhysicalMaterial, MeshStandardMaterial, PointLight, SphereGeometry
} from 'three';

// Raised garden pond with goldfish, lily pads and oioi reeds.
// It sits above the ground (schist wall) so fish stay visible without cutting the terrain.
// Goldfish rather than koi: koi carp are a restricted pest fish in New Zealand.

const RIM_H = 0.42;
const WATER_Y = 0.36;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class PondEngine {
  constructor(scene, terrainEngine) {
    this.scene = scene;
    this.terrainEngine = terrainEngine;
    this.group = new Group();
    this.group.name = 'garden-pond';
    this.group.visible = false;
    scene.add(this.group);
    this.config = { enabled: false, x: -6.4, z: 3.2, rx: 1.7, rz: 1.15, fish: 7 };
    this.fish = [];
    this.time = 0;
    this.light = null;
  }

  setEnabled(on) {
    this.config.enabled = !!on;
    if (on && this.group.children.length === 0) this.rebuild();
    this.group.visible = this.config.enabled;
  }

  setPosition(x, z) {
    this.config.x = x;
    this.config.z = z;
    if (this.config.enabled) this.rebuild();
  }

  rebuild() {
    for (const c of [...this.group.children]) {
      this.group.remove(c);
      c.traverse?.(o => { o.geometry?.dispose(); });
    }
    this.fish = [];
    const { x, z, rx, rz } = this.config;
    const ground = this.terrainEngine ? this.terrainEngine.getHeight(x, z) : 0;
    this.group.position.set(x, ground - 0.02, z);
    const rand = rng(4242);

    const schist = new MeshStandardMaterial({ color: 0x6f6a62, roughness: 0.9, metalness: 0.02 });
    const wall = new Mesh(new CylinderGeometry(1, 1.04, RIM_H, 48, 1, true), schist);
    wall.scale.set(rx, 1, rz);
    wall.position.y = RIM_H / 2;
    wall.castShadow = wall.receiveShadow = true;
    this.group.add(wall);

    const inner = new Mesh(new CylinderGeometry(0.96, 0.96, RIM_H - 0.02, 48, 1, true),
      new MeshStandardMaterial({ color: 0x23302d, roughness: 0.95, side: DoubleSide }));
    inner.scale.set(rx, 1, rz);
    inner.position.y = RIM_H / 2;
    this.group.add(inner);

    const floor = new Mesh(new CircleGeometry(0.97, 40), new MeshStandardMaterial({ color: 0x2c3a33, roughness: 1 }));
    floor.rotation.x = -Math.PI / 2;
    floor.scale.set(rx, rz, 1);
    floor.position.y = 0.03;
    this.group.add(floor);

    // Pebbles on the floor so the water reads as shallow and clear.
    const pebbleMat = new MeshStandardMaterial({ color: 0x8b8275, roughness: 0.85 });
    const pebbleGeo = new DodecahedronGeometry(0.05, 0);
    for (let i = 0; i < 40; i++) {
      const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 0.88;
      const p = new Mesh(pebbleGeo, pebbleMat);
      p.position.set(Math.cos(a) * r * rx, 0.045, Math.sin(a) * r * rz);
      p.scale.set(0.6 + rand(), 0.35, 0.6 + rand());
      this.group.add(p);
    }

    // Coping stones around the rim.
    const stoneGeo = new DodecahedronGeometry(0.2, 1);
    const stoneMats = [0x7a746a, 0x8c857a, 0x6a655d].map(c => new MeshStandardMaterial({ color: c, roughness: 0.86 }));
    const stones = 30;
    for (let i = 0; i < stones; i++) {
      const a = (i / stones) * Math.PI * 2 + rand() * 0.08;
      const s = new Mesh(stoneGeo, stoneMats[i % 3]);
      s.position.set(Math.cos(a) * (rx + 0.04), RIM_H + 0.02, Math.sin(a) * (rz + 0.04));
      s.scale.set(0.9 + rand() * 0.5, 0.32 + rand() * 0.12, 0.7 + rand() * 0.4);
      s.rotation.y = -a;
      s.castShadow = s.receiveShadow = true;
      this.group.add(s);
    }

    // Water surface: clear, slightly tinted, glossy.
    const water = new Mesh(new CircleGeometry(0.97, 48), new MeshPhysicalMaterial({
      color: 0x3f7f86, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.42,
      clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false
    }));
    water.rotation.x = -Math.PI / 2;
    water.scale.set(rx, rz, 1);
    water.position.y = WATER_Y;
    water.renderOrder = 3;
    water.name = 'pond-water';
    this.group.add(water);
    this.water = water;

    // Lily pads and flowers.
    const padMat = new MeshStandardMaterial({ color: 0x40693a, roughness: 0.6, side: DoubleSide });
    const flowerMat = new MeshStandardMaterial({ color: 0xf6e7ef, roughness: 0.5, emissive: new Color(0x2a1d22) });
    for (let i = 0; i < 6; i++) {
      const a = rand() * Math.PI * 2, r = 0.35 + rand() * 0.5;
      const pad = new Mesh(new CircleGeometry(0.13 + rand() * 0.06, 16, 0.4, Math.PI * 2 - 0.5), padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.rotation.z = rand() * Math.PI * 2;
      pad.position.set(Math.cos(a) * r * rx, WATER_Y + 0.004, Math.sin(a) * r * rz);
      this.group.add(pad);
      if (i % 3 === 0) {
        const fl = new Mesh(new SphereGeometry(0.045, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), flowerMat);
        fl.position.copy(pad.position).add({ x: 0.02, y: 0.004, z: 0.01 });
        this.group.add(fl);
      }
    }

    // Oioi (jointed rush) clumps at one end.
    const reedMat = new MeshStandardMaterial({ color: 0x5d6b3b, roughness: 0.8 });
    const reedGeo = new CylinderGeometry(0.006, 0.009, 1, 4);
    for (let c = 0; c < 2; c++) {
      const cx = (c ? 0.62 : 0.4) * rx, cz = (c ? -0.38 : -0.62) * rz;
      for (let i = 0; i < 26; i++) {
        const h = 0.6 + rand() * 0.55;
        const reed = new Mesh(reedGeo, reedMat);
        reed.scale.y = h;
        reed.position.set(cx + (rand() - 0.5) * 0.22, 0.05 + h / 2, cz + (rand() - 0.5) * 0.22);
        reed.rotation.set((rand() - 0.5) * 0.25, 0, (rand() - 0.5) * 0.25);
        this.group.add(reed);
      }
    }

    // Goldfish.
    const bodyGeo = new SphereGeometry(1, 14, 8);
    const tailGeo = new ConeGeometry(0.035, 0.08, 6);
    tailGeo.rotateZ(Math.PI / 2);
    const palette = [0xe8742a, 0xf08a32, 0xf4f0e6, 0xd9581c, 0xf2b24a];
    for (let i = 0; i < this.config.fish; i++) {
      const mat = new MeshStandardMaterial({ color: palette[i % palette.length], roughness: 0.35, metalness: 0.08, emissive: new Color(palette[i % palette.length]).multiplyScalar(0.12) });
      const fish = new Group();
      const body = new Mesh(bodyGeo, mat);
      body.scale.set(0.085, 0.03, 0.034);
      const tail = new Mesh(tailGeo, mat);
      tail.position.x = -0.1;
      fish.add(body, tail);
      fish.userData = {
        tail,
        radius: 0.35 + rand() * 0.5,
        speed: (0.35 + rand() * 0.35) * (i % 2 ? 1 : -1),
        phase: rand() * Math.PI * 2,
        depth: 0.16 + rand() * 0.12
      };
      this.group.add(fish);
      this.fish.push(fish);
    }

    this.light = new PointLight(0x9fd8d0, 0, 3.2, 1.6);
    this.light.position.set(0, 0.2, 0);
    this.group.add(this.light);
    this.update(0);
  }

  setDusk(hour) {
    if (!this.light) return;
    const dusk = Math.max(0, Math.min(1, (hour - 17.6) / 2));
    this.light.intensity = dusk * 2.4;
  }

  update(dt) {
    if (!this.config.enabled || !this.fish.length) return;
    this.time += dt;
    const { rx, rz } = this.config;
    for (const f of this.fish) {
      const u = f.userData;
      const a = u.phase + this.time * u.speed;
      const wobble = 1 + Math.sin(this.time * 0.7 + u.phase) * 0.12;
      const px = Math.cos(a) * u.radius * wobble * rx;
      const pz = Math.sin(a) * u.radius * wobble * rz;
      f.position.set(px, u.depth + Math.sin(this.time * 1.3 + u.phase) * 0.02, pz);
      // heading along the path tangent
      const tx = -Math.sin(a) * u.speed * rx, tz = Math.cos(a) * u.speed * rz;
      f.rotation.y = Math.atan2(-tz, tx);
      u.tail.rotation.y = Math.sin(this.time * 9 + u.phase) * 0.5;
    }
  }

  getQuoteItems(rates) {
    if (!this.config.enabled) return [];
    const { rx, rz } = this.config;
    const linerM2 = Math.round(Math.PI * (rx + 0.6) * (rz + 0.6) * 10) / 10;
    const rimLm = Math.round(Math.PI * (3 * (rx + rz) - Math.sqrt((3 * rx + rz) * (rx + 3 * rz))) * 10) / 10;
    return [
      { key: 'extra:pond_liner', name: 'Pond liner & underlay (EPDM)', qty: linerM2, unit: 'm²', unitPrice: rates.pond_liner },
      { key: 'extra:pond_wall', name: 'Raised schist pond wall & coping', qty: rimLm, unit: 'lm', unitPrice: rates.pond_wall },
      { key: 'extra:pond_pump', name: 'Pond pump, UV filter & underwater light', qty: 1, unit: 'ea', unitPrice: rates.pond_pump },
      { key: 'extra:pond_plants', name: 'Water plants (lily, oioi)', qty: 8, unit: 'ea', unitPrice: rates.pond_plants },
      { key: 'extra:pond_fish', name: 'Pond fish (goldfish, not koi)', qty: this.config.fish, unit: 'ea', unitPrice: rates.pond_fish }
    ];
  }

  getState() { return { ...this.config }; }
  setState(s) {
    if (!s) return;
    Object.assign(this.config, s);
    this.group.visible = !!this.config.enabled;
    if (this.config.enabled) this.rebuild();
  }
}
