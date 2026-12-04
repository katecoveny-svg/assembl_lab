// Regenerated from the live studio-v9.2 bundle (see studio-src/README.md).
import { BoxGeometry, CanvasTexture, ClampToEdgeWrapping, Color, DataTexture, DoubleSide, Group, LinearFilter, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Path, PlaneGeometry, PointLight, RGBAFormat, Raycaster, RepeatWrapping, RingGeometry, SRGBColorSpace, Shape, ShapeGeometry, Vector2, Vector3 } from 'three';
import { MeshPhysicalNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import { Fn, cameraPosition, clamp, cos, dot, exp, float, length, max, mix, mx_noise_float, mx_worley_noise_float, normalMap as of_, normalize, positionLocal, positionWorld, pow, reflect, sin, smoothstep as smoothstep$1, time, uniform, uv as uv$1, vec2, vec3 } from 'three/tsl';

const NZ_POOL_PRESETS = [{
  id: "none",
  name: "No Pool",
  length: 0,
  width: 0,
  depthShallow: 0,
  depthDeep: 0,
  type: "none",
  baseCostNZD: 0,
  infinity: false
}, {
  id: "plunge",
  name: "NZ Plunge Pool (4.5 × 2.5m)",
  length: 4.5,
  width: 2.5,
  depthShallow: 1.2,
  depthDeep: 1.5,
  type: "fibreglass",
  baseCostNZD: 68000,
  infinity: false
}, {
  id: "family_fibreglass",
  name: "Compass / Narellan Family (7.5 × 3.7m)",
  length: 7.5,
  width: 3.7,
  depthShallow: 1.15,
  depthDeep: 1.75,
  type: "fibreglass",
  baseCostNZD: 94000,
  infinity: false
}, {
  id: "concrete_arch",
  name: "Architectural Concrete (8.5 × 4.0m)",
  length: 8.5,
  width: 4,
  depthShallow: 1.2,
  depthDeep: 1.85,
  type: "concrete",
  baseCostNZD: 138000,
  infinity: false
}, {
  id: "waiheke_infinity",
  name: "Waiheke Infinity Edge (10.0 × 4.0m)",
  length: 10,
  width: 4,
  depthShallow: 1.2,
  depthDeep: 1.9,
  type: "infinity",
  baseCostNZD: 192000,
  infinity: true
}];
const POOL_FINISHES = {
  aqua_quartzon: {
    name: "Aqua Quartzon Plaster",
    shellColor: "#76c5d4",
    waterShallow: "#1ab8cc",
    waterDeep: "#064e78",
    tileColor: "#0e4c68",
    upgradeCost: 6500
  },
  basalt_mirror: {
    name: "Dark Basalt Charcoal Mirror",
    shellColor: "#2c343a",
    waterShallow: "#245e6c",
    waterDeep: "#0b2430",
    tileColor: "#1c2429",
    upgradeCost: 8500
  },
  pacific_mosaic: {
    name: "Pacific Glass Mosaic Tile",
    shellColor: "#48b2d0",
    waterShallow: "#48dcf2",
    waterDeep: "#08568c",
    tileColor: "#0e4f7a",
    upgradeCost: 22000
  }
};
const FENCE_TYPES = {
  frameless_glass: {
    name: "12mm Frameless Glass + Spigots",
    ratePerM: 460,
    gateCost: 1850
  },
  aluminium_slat: {
    name: "Black Aluminium Pool Fence",
    ratePerM: 255,
    gateCost: 620
  }
};
function createWaterlineTileTexture(baseHex = "#1a6b8a") {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#e4edf2";
  ctx.fillRect(0, 0, 256, 64);
  const base = new Color(baseHex);
  const cols = 16;
  const rows = 4;
  const tw = 256 / cols;
  const th = 64 / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const jitter = (Math.sin(r * 13.7 + col * 7.3) * 0.5 + 0.5) * 0.14 - 0.07;
      const cr = Math.min(255, Math.max(0, Math.round((base.r + jitter) * 255)));
      const cg = Math.min(255, Math.max(0, Math.round((base.g + jitter) * 255)));
      const cb = Math.min(255, Math.max(0, Math.round((base.b + jitter) * 255)));
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(col * tw + 1, r * th + 1, tw - 2, th - 2);
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(col * tw + 1, r * th + 1, tw - 2, 2);
    }
  }
  const tex = new CanvasTexture(c);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = ClampToEdgeWrapping;
  tex.colorSpace = SRGBColorSpace;
  tex.repeat.set(5, 1);
  tex.needsUpdate = true;
  return tex;
}
function sunHoursToRGB(hours) {
  const t = Math.max(0, Math.min(1, hours / 12));
  const stops = [[0, 30, 58, 138], [0.35, 14, 148, 136], [0.62, 245, 180, 24], [0.82, 249, 115, 22], [1, 225, 45, 57]];
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, r0, g0, b0] = stops[i];
    const [t1, r1, g1, b1] = stops[i + 1];
    if (t <= t1) {
      const f = (t - t0) / Math.max(0.0001, t1 - t0);
      return [Math.round(r0 + (r1 - r0) * f), Math.round(g0 + (g1 - g0) * f), Math.round(b0 + (b1 - b0) * f)];
    }
  }
  return [225, 45, 57];
}
class PoolEngine {
  constructor(scene, terrainEngine, sharedUniforms, normalTextures = null) {
    this.scene = scene;
    this.terrainEngine = terrainEngine;
    this.sharedUniforms = sharedUniforms;
    this.normalTextures = normalTextures;
    this.group = new Group();
    this.nczGroup = new Group();
    this.clashGroup = new Group();
    this.solarHeatmapGroup = new Group();
    this.solarHeatmapGroup.visible = false;
    this.scene.add(this.group);
    this.scene.add(this.nczGroup);
    this.scene.add(this.clashGroup);
    this.scene.add(this.solarHeatmapGroup);
    this.config = {
      presetId: "plunge",
      x: 5.8,
      z: -7.8,
      rotY: 0,
      finishId: "aqua_quartzon",
      fenceType: "frameless_glass",
      heatPump: true,
      showF9Zone: true,
      showSolarHeatmap: false
    };
    this.ledLights = [];
    this.clashCount = 0;
    this.deckY = 0.14;
    this.lastSolarStats = null;
    this.poolRoot = null;
    this.waterMesh = null;
    this.waterSize = {
      L: 4.5,
      W: 2.5
    };
    this.uPoolLedIntensity = uniform(0);
    this.uRippleOrigin = uniform(new Vector2(0.5, 0.5));
    this.uRippleTime = uniform(99);
    this.uRippleStrength = uniform(1);
    this._lastHoverRippleMs = 0;
    this._tmpLocal = new Vector3();
  }
  _clearGroup(g) {
    while (g.children.length) {
      const c = g.children.pop();
      if (!c.isLight) {
        if (c.children && c.children.length) {
          this._clearGroup(c);
        }
        if (c.geometry) {
          c.geometry.dispose();
        }
        if (c.material) {
          if (Array.isArray(c.material)) {
            c.material.forEach(m => m.dispose());
          } else {
            c.material.dispose();
          }
        }
      }
    }
  }
  setVisible(vis) {
    this.group.visible = vis;
    this.nczGroup.visible = vis && this.config.showF9Zone;
    this.clashGroup.visible = vis;
    this.solarHeatmapGroup.visible = vis && this.config.showSolarHeatmap;
  }
  setSolarHeatmapVisible(vis) {
    this.config.showSolarHeatmap = !!vis;
    this.solarHeatmapGroup.visible = this.group.visible && this.config.showSolarHeatmap;
  }
  updateConfig(patch) {
    Object.assign(this.config, patch);
    this.rebuild();
  }
  updateDuskLighting(hour) {
    const dusk = Math.max(0, Math.min(1, (hour - 17.5) / 2));
    this.uPoolLedIntensity.value = dusk;
    for (const l of this.ledLights) {
      l.intensity = dusk * 4.5;
    }
  }
  update(e_) {
    if (this.uRippleTime.value < 14) {
      this.uRippleTime.value += Math.min(0.05, e_);
    }
  }
  triggerRipple(e_ = 0.5, t_ = 0.5, s_ = 1) {
    const n_ = Math.max(0.04, Math.min(0.96, Number.isFinite(e_) ? e_ : 0.5));
    const i_ = Math.max(0.04, Math.min(0.96, Number.isFinite(t_) ? t_ : 0.5));
    this.uRippleOrigin.value.set(n_, i_);
    this.uRippleTime.value = 0.14;
    this.uRippleStrength.value = Math.max(0.2, Math.min(1.6, s_));
    return {
      u: n_,
      v: i_,
      strength: this.uRippleStrength.value
    };
  }
  triggerRippleAtWorldPoint(e_, t_ = 1, s_ = false) {
    if (!this.poolRoot || !this.waterMesh || !e_) {
      return null;
    }
    if (s_) {
      const l_ = performance.now();
      if (l_ - this._lastHoverRippleMs < 380) {
        return null;
      }
      this._lastHoverRippleMs = l_;
    }
    this.poolRoot.updateMatrixWorld(true);
    this._tmpLocal.copy(e_);
    this.poolRoot.worldToLocal(this._tmpLocal);
    const n_ = Math.max(0.1, this.waterSize.L);
    const i_ = Math.max(0.1, this.waterSize.W);
    const r_ = this._tmpLocal.x / n_ + 0.5;
    const o_ = 0.5 - this._tmpLocal.z / i_;
    return this.triggerRipple(r_, o_, t_);
  }
  getInspectCamera() {
    const e_ = NZ_POOL_PRESETS.find(x_ => x_.id === this.config.presetId);
    if (!e_ || e_.id === "none") {
      return null;
    }
    const t_ = e_.length;
    const s_ = e_.width;
    const n_ = this.config.x;
    const i_ = this.config.z;
    const r_ = this.config.rotY;
    const o_ = Math.cos(r_);
    const l_ = Math.sin(r_);
    const c_ = -t_ * 0.58 - 0.65;
    const u_ = s_ * 0.56 + 1.25;
    const h_ = n_ + c_ * o_ + u_ * l_;
    const d_ = i_ - c_ * l_ + u_ * o_;
    const f_ = this.deckY + 1.65;
    const p_ = t_ * 0.08;
    const m_ = -s_ * 0.06;
    const g_ = n_ + p_ * o_ + m_ * l_;
    const A_ = i_ - p_ * l_ + m_ * o_;
    const y_ = this.deckY - 0.18;
    return {
      position: new Vector3(h_, f_, d_),
      target: new Vector3(g_, y_, A_)
    };
  }
  rebuild() {
    this._clearGroup(this.group);
    this._clearGroup(this.nczGroup);
    this._clearGroup(this.clashGroup);
    this.ledLights = [];
    this.poolRoot = null;
    this.waterMesh = null;
    const preset = NZ_POOL_PRESETS.find(p => p.id === this.config.presetId);
    if (!preset || preset.id === "none") {
      this._clearGroup(this.solarHeatmapGroup);
      this.lastSolarStats = null;
      return;
    }
    const nTex = this.normalTextures || {};
    const finish = POOL_FINISHES[this.config.finishId] || POOL_FINISHES.aqua_quartzon;
    const L = preset.length;
    const W = preset.width;
    this.waterSize = {
      L: L,
      W: W
    };
    const cx = this.config.x;
    const cz = this.config.z;
    const corners = [[cx - L * 0.5, cz - W * 0.5], [cx + L * 0.5, cz - W * 0.5], [cx - L * 0.5, cz + W * 0.5], [cx + L * 0.5, cz + W * 0.5]];
    let maxH = -1000000000;
    let minH = 1000000000;
    for (const [px2, pz2] of corners) {
      const h = this.terrainEngine ? this.terrainEngine.getHeight(px2, pz2) : 0;
      if (h > maxH) {
        maxH = h;
      }
      if (h < minH) {
        minH = h;
      }
    }
    const deckY = maxH + 0.14;
    this.deckY = deckY;
    const dropWallH = Math.min(0.95, preset.depthShallow * 0.72);
    const s = Math.min(1.42, preset.depthDeep * 0.76);
    const p_ = Math.max(s + 0.55, deckY - minH + 1.4);
    const root = new Group();
    root.position.set(cx, deckY, cz);
    root.rotation.y = this.config.rotY;
    this.group.add(root);
    this.poolRoot = root;
    const concreteMat = new MeshStandardMaterial({
      color: "#787671",
      normalMap: nTex.concrete || null,
      normalScale: new Vector2(0.75, 0.75),
      roughness: 0.84,
      metalness: 0.03
    });
    const rim = 1.2;
    const apronW = W + rim * 2;
    const apronL = L + rim * 2;
    const apronL_2 = [[apronL, p_, rim, 0, -p_ * 0.5 - 0.04, -(W * 0.5 + rim * 0.5)], [apronL, p_, rim, 0, -p_ * 0.5 - 0.04, W * 0.5 + rim * 0.5], [rim, p_, W, -(L * 0.5 + rim * 0.5), -p_ * 0.5 - 0.04, 0], [rim, p_, W, L * 0.5 + rim * 0.5, -p_ * 0.5 - 0.04, 0]];
    for (const [apronL, dropWallH, apronW, nt_, dropWallH_2, shell] of apronL_2) {
      const shell_i = new Mesh(new BoxGeometry(apronL, dropWallH, apronW), concreteMat);
      shell_i.position.set(nt_, dropWallH_2, shell);
      shell_i.castShadow = true;
      shell_i.receiveShadow = true;
      root.add(shell_i);
    }
    const v_ = Math.max(0.35, p_ - s);
    const T_ = new Mesh(new BoxGeometry(L + 0.1, v_, W + 0.1), concreteMat);
    T_.position.set(0, -s - v_ * 0.5 - 0.05, 0);
    root.add(T_);
    const copingMat = new MeshStandardMaterial({
      color: "#6d6a65",
      normalMap: nTex.basalt || null,
      normalScale: new Vector2(0.55, 0.55),
      roughness: 0.56,
      metalness: 0.05
    });
    const copingLipMat = new MeshStandardMaterial({
      color: "#7d7a74",
      normalMap: nTex.basalt || null,
      normalScale: new Vector2(0.42, 0.42),
      roughness: 0.5,
      metalness: 0.03
    });
    const rim_2 = [[apronL, 0.08, rim, 0, 0, -(W * 0.5 + rim * 0.5)], [apronL, 0.08, rim, 0, 0, W * 0.5 + rim * 0.5], [rim, 0.08, W, -(L * 0.5 + rim * 0.5), 0, 0], [rim, 0.08, W, L * 0.5 + rim * 0.5, 0, 0]];
    for (const [bw, bh, bd, bx, by, bz] of rim_2) {
      const m = new Mesh(new BoxGeometry(bw, bh, bd), copingMat);
      m.position.set(bx, by, bz);
      m.receiveShadow = true;
      m.castShadow = true;
      root.add(m);
    }
    const lipW = 0.24;
    const lipPieces = [[L + lipW * 2, 0.095, lipW, 0, 0.015, -(W * 0.5 + lipW * 0.45)], [L + lipW * 2, 0.095, lipW, 0, 0.015, W * 0.5 + lipW * 0.45], [lipW, 0.095, W, -(L * 0.5 + lipW * 0.45), 0.015, 0], [lipW, 0.095, W, L * 0.5 + lipW * 0.45, 0.015, 0]];
    for (const [bw, bh, bd, bx, by, bz] of lipPieces) {
      const m = new Mesh(new BoxGeometry(bw, bh, bd), copingLipMat);
      m.position.set(bx, by, bz);
      m.receiveShadow = true;
      root.add(m);
    }
    const tileTex = createWaterlineTileTexture(finish.tileColor || "#1a6b8a");
    const tileMat = new MeshStandardMaterial({
      map: tileTex,
      roughness: 0.14,
      metalness: 0.08,
      envMapIntensity: 1.25
    });
    const tileH = 0.14;
    const tileY = -0.025;
    const tileNorth = new Mesh(new PlaneGeometry(L, tileH), tileMat);
    tileNorth.position.set(0, tileY, -W * 0.5 + 0.012);
    root.add(tileNorth);
    const tileSouth = new Mesh(new PlaneGeometry(L, tileH), tileMat);
    tileSouth.rotation.y = Math.PI;
    tileSouth.position.set(0, tileY, W * 0.5 - 0.012);
    root.add(tileSouth);
    const tileWest = new Mesh(new PlaneGeometry(W, tileH), tileMat);
    tileWest.rotation.y = Math.PI * 0.5;
    tileWest.position.set(-L * 0.5 + 0.012, tileY, 0);
    root.add(tileWest);
    const tileEast = new Mesh(new PlaneGeometry(W, tileH), tileMat);
    tileEast.rotation.y = -Math.PI * 0.5;
    tileEast.position.set(L * 0.5 - 0.012, tileY, 0);
    root.add(tileEast);
    const uShellCol = uniform(new Color(finish.shellColor));
    const uShallow = uniform(new Color(finish.waterShallow));
    const uDeep = uniform(new Color(finish.waterDeep));
    const floorMat = uniform(deckY + 0.028);
    const Ne_ = uniform(new Vector2(cx, cz));
    const Ve_ = this.sharedUniforms && this.sharedUniforms.uSunDir ? this.sharedUniforms.uSunDir : uniform(new Vector3(0.45, 0.78, 0.42).normalize());
    const Mesh_i = (he_ = 1, ke_ = 0.36) => {
      const floorMat_i = new MeshStandardNodeMaterial({
        roughness: ke_,
        metalness: 0.03
      });
      floorMat_i.colorNode = Fn(() => {
        const time_i = positionWorld;
        const depthM = clamp(floorMat.sub(time_i.y), float(0.05), float(2.4));
        const beerTrans = vec3(exp(depthM.mul(-0.62)), exp(depthM.mul(-0.2)), exp(depthM.mul(-0.1)));
        const basePool = smoothstep$1(float(0.15), float(1.45), depthM);
        const st = uShellCol.mul(beerTrans).mul(0.72).add(mix(uShallow, uDeep, basePool).mul(0.42));
        const p1 = vec2(Ve_.x, Ve_.z).mul(depthM.mul(0.38));
        const st_2 = vec2(time_i.x, time_i.z).sub(Ne_).add(p1).add(vec2(time_i.y.mul(0.35), time_i.y.mul(-0.28)));
        const p2 = st_2.mul(1.85).add(vec2(time.mul(0.36), time.mul(0.24)));
        const p2_2 = st_2.mul(2.85).sub(vec2(time.mul(0.28), time.mul(-0.33)));
        const w12 = mx_worley_noise_float(p2);
        const w22 = mx_worley_noise_float(p2_2);
        const caustic = pow(clamp(w12.mul(0.56).add(w22.mul(0.54)), 0, 1), float(2.65));
        const Cn_ = pow(clamp(w12.mul(w22).mul(1.65), 0, 1), float(1.8));
        const caustic_2 = exp(depthM.mul(-0.28));
        const En_ = caustic.mul(0.85).add(Cn_.mul(0.75)).mul(caustic_2).mul(float(he_));
        const It_ = vec3(0.74, 0.99, 1).mul(En_);
        return st.add(It_);
      })();
      floorMat_i.emissiveNode = Fn(() => uShallow.mul(float(0.05).add(this.uPoolLedIntensity.mul(0.62))))();
      return floorMat_i;
    };
    const roughness = Mesh_i(1.18, 0.34);
    const stepMat = Mesh_i(0.92, 0.38);
    const basinFloor = Mesh_i(1.25, 0.36);
    const basinFloor_2 = new PlaneGeometry(L, W, 24, 16);
    basinFloor_2.rotateX(-Math.PI * 0.5);
    const finish_2 = basinFloor_2.attributes.position;
    for (let he_ = 0; he_ < finish_2.count; he_++) {
      const ke_ = finish_2.getX(he_);
      const MeshStandardMaterial = Math.max(0, Math.min(1, (ke_ + L * 0.5) / Math.max(0.01, L)));
      const stepMat = -(dropWallH + (s - dropWallH) * (MeshStandardMaterial * MeshStandardMaterial * (3 - MeshStandardMaterial * 2)));
      finish_2.setY(he_, stepMat);
    }
    basinFloor_2.computeVertexNormals();
    const s_2 = new Mesh(basinFloor_2, roughness);
    s_2.receiveShadow = true;
    root.add(s_2);
    const sx = -0.09;
    const L_2 = s - 0.05;
    const sx_2 = sx - L_2 * 0.5;
    const step2 = new Mesh(new PlaneGeometry(L, L_2, 16, 8), stepMat);
    step2.position.set(0, sx_2, -W * 0.5 + 0.008);
    root.add(step2);
    const nosing = new Mesh(new PlaneGeometry(L, L_2, 16, 8), stepMat);
    nosing.rotation.y = Math.PI;
    nosing.position.set(0, sx_2, W * 0.5 - 0.008);
    root.add(nosing);
    const waterMat = new Mesh(new PlaneGeometry(W, dropWallH, 12, 6), stepMat);
    waterMat.rotation.y = Math.PI * 0.5;
    waterMat.position.set(-L * 0.5 + 0.008, sx - dropWallH * 0.5, 0);
    root.add(waterMat);
    const qe_ = new Mesh(new PlaneGeometry(W, L_2, 12, 8), stepMat);
    qe_.rotation.y = -Math.PI * 0.5;
    qe_.position.set(L * 0.5 - 0.008, sx_2, 0);
    root.add(qe_);
    const Ie_ = new MeshStandardMaterial({
      color: "#eef7fa",
      roughness: 0.28,
      metalness: 0.04
    });
    const He_ = 3;
    const Ze_ = W * 0.72;
    for (let he_ = 0; he_ < He_; he_++) {
      const ze_ = -0.2 - he_ * 0.22;
      const nt_ = Math.max(0.18, dropWallH + ze_ + 0.06);
      const _e_ = -L * 0.5 + 0.02 + (he_ + 0.5) * 0.36;
      const yt_ = new Mesh(new BoxGeometry(0.38, nt_, Ze_), basinFloor);
      yt_.position.set(_e_, ze_ - nt_ * 0.5, 0);
      yt_.receiveShadow = true;
      root.add(yt_);
      const rt_ = new Mesh(new BoxGeometry(0.042, 0.032, Ze_), Ie_);
      rt_.position.set(_e_ + 0.18 - 0.015, ze_ - 0.008, 0);
      root.add(rt_);
    }
    const waterMat_2 = new MeshPhysicalNodeMaterial({
      roughness: 0.035,
      metalness: 0.04,
      ior: 1.333,
      reflectivity: 0.96,
      envMapIntensity: 1.15,
      transparent: true,
      depthWrite: false
    });
    const waveNormalRGB = float(L - 0.04);
    const vec2_i = float(W - 0.04);
    const waveNormalRGB_2 = this.uRippleOrigin;
    const uv$1_i = this.uRippleTime;
    const absorb = this.uRippleStrength;
    const rs_ = Fn(() => {
      const st = uv$1();
      const st_2 = st.x.sub(0.5).mul(waveNormalRGB);
      const vec2_i_i = st.y.sub(0.5).mul(vec2_i);
      const W = st.x.min(float(1).sub(st.x)).min(st.y).min(float(1).sub(st.y));
      const _e_ = smoothstep$1(float(0), float(0.08), W);
      const yt_ = float(0.45).add(smoothstep$1(float(0), float(0.06), W).mul(0.55));
      const time_i = st_2.mul(2.85).add(vec2_i_i.mul(1.68)).add(time.mul(2.15));
      const wUV2 = st_2.mul(-2.65).add(vec2_i_i.mul(4.12)).add(time.mul(2.65));
      const W_2 = st_2.mul(2.35).sub(vec2_i_i.mul(6.95)).add(time.mul(3.25));
      const time_2 = st_2.mul(-9.35).sub(vec2_i_i.mul(3.95)).add(time.mul(3.85));
      const wUV3 = st_2.mul(9.85).sub(vec2_i_i.mul(10.6)).add(time.mul(4.65));
      const W_3 = sin(time_i).mul(0.0135);
      const bs_ = sin(wUV2).mul(0.0095);
      const Bs_ = sin(W_2).mul(0.0062);
      const time_3 = sin(time_2).mul(0.0038);
      const wUV1 = sin(wUV3).mul(0.0022);
      const nx = cos(time_i).mul(0.011).sub(cos(wUV2).mul(0.007)).add(cos(W_2).mul(0.003)).mul(_e_);
      const En_ = cos(time_i).mul(0.0065).add(cos(wUV2).mul(0.009)).sub(cos(W_2).mul(0.005)).mul(_e_);
      const It_ = waveNormalRGB_2.x.sub(0.5).mul(waveNormalRGB);
      const _s_ = waveNormalRGB_2.y.sub(0.5).mul(vec2_i);
      const On_ = vec2(st_2.sub(It_), vec2_i_i.sub(_s_));
      const time_4 = length(On_);
      const ei_ = uv$1_i.mul(1.55);
      const Ui_ = exp(pow(time_4.sub(ei_).mul(2.35), float(2)).negate()).mul(exp(uv$1_i.mul(-0.62))).mul(exp(time_4.mul(-0.26))).mul(absorb);
      const vec2_2 = sin(time_4.sub(ei_).mul(19.5)).mul(0.024).mul(Ui_);
      const ny = W_3.add(bs_).add(Bs_).add(time_3).add(wUV1).add(vec2_2).mul(yt_);
      return vec3(nx, En_, ny);
    });
    const es_ = Fn(() => {
      const he_ = uv$1();
      const wUV2 = he_.x.sub(0.5).mul(waveNormalRGB);
      const vec2_i_i = he_.y.sub(0.5).mul(vec2_i);
      const nt_ = wUV2.mul(2.85).add(vec2_i_i.mul(1.68)).add(time.mul(2.15));
      const ny = wUV2.mul(-2.65).add(vec2_i_i.mul(4.12)).add(time.mul(2.65));
      const yt_ = wUV2.mul(2.35).sub(vec2_i_i.mul(6.95)).add(time.mul(3.25));
      const nx = wUV2.mul(-9.35).sub(vec2_i_i.mul(3.95)).add(time.mul(3.85));
      const js_ = wUV2.mul(9.85).sub(vec2_i_i.mul(10.6)).add(time.mul(4.65));
      let vec3 = cos(nt_).mul(0.038475).add(cos(ny).mul(-0.025175)).add(cos(yt_).mul(0.01457)).add(cos(nx).mul(-0.03553)).add(cos(js_).mul(0.021670000000000002));
      let Fs_ = cos(nt_).mul(0.02268).add(cos(ny).mul(0.03914)).add(cos(yt_).mul(-0.043089999999999996)).add(cos(nx).mul(-0.01501)).add(cos(js_).mul(-0.02332));
      const waterMat = waveNormalRGB_2.x.sub(0.5).mul(waveNormalRGB);
      const vec2_2 = waveNormalRGB_2.y.sub(0.5).mul(vec2_i);
      const W = wUV2.sub(waterMat);
      const Bs_ = vec2_i_i.sub(vec2_2);
      const waterMat_2 = length(vec2(W, Bs_)).add(0.001);
      const st = uv$1_i.mul(1.55);
      const r1 = exp(pow(waterMat_2.sub(st).mul(2.35), float(2)).negate()).mul(exp(uv$1_i.mul(-0.62))).mul(exp(waterMat_2.mul(-0.26))).mul(absorb);
      const r2 = cos(waterMat_2.sub(st).mul(19.5)).mul(0.46).mul(r1);
      vec3 = vec3.add(r2.mul(W.div(waterMat_2)));
      Fs_ = Fs_.add(r2.mul(Bs_.div(waterMat_2)));
      const L = vec2(wUV2, vec2_i_i).mul(3.4).add(vec2(time.mul(0.68), time.mul(0.44)));
      const r3 = vec2(wUV2, vec2_i_i).mul(7.2).sub(vec2(time.mul(0.54), time.mul(-0.78)));
      const On_ = mx_noise_float(L).mul(0.11).add(mx_noise_float(r3).mul(0.06));
      const qs_ = mx_noise_float(L.add(vec2(17.3, 9.1))).mul(0.11).add(mx_noise_float(r3.add(vec2(5.4, 21.7))).mul(0.06));
      return vec2(vec3.add(On_), Fs_.add(qs_));
    });
    waterMat_2.positionNode = Fn(() => {
      const r1 = rs_();
      return vec3(positionLocal.x.add(r1.x), positionLocal.y.add(r1.y), positionLocal.z.add(r1.z));
    })();
    const ls_ = Fn(() => {
      const r2 = es_();
      return vec3(clamp(r2.x.negate().mul(0.75).add(0.5), 0, 1), clamp(r2.y.negate().mul(0.75).add(0.5), 0, 1), float(1));
    })();
    waterMat_2.normalNode = of_(ls_, vec2(1.05, 1.05));
    waterMat_2.colorNode = Fn(() => {
      const st = uv$1();
      const wave = st.x.sub(0.5).mul(waveNormalRGB);
      const W = st.y.sub(0.5).mul(vec2_i);
      const st_2 = es_();
      const float_i = normalize(vec3(st_2.x.negate().mul(1.35), float(1), st_2.y.mul(1.35)));
      const yt_ = normalize(cameraPosition.sub(positionWorld));
      const float_2 = normalize(Ve_);
      const time_i = mix(float(0.52), float(2.15), smoothstep$1(float(0), float(1), st.x));
      const wave_2 = vec3(exp(time_i.mul(-0.52)), exp(time_i.mul(-0.15)), exp(time_i.mul(-0.07)));
      const sparkle = mix(uShallow, uDeep, smoothstep$1(float(0), float(1), st.x)).mul(wave_2.mul(0.58).add(0.46));
      const Us_ = max(dot(float_i, yt_), float(0));
      const Ns_ = float(0.04).add(float(0.96).mul(pow(float(1).sub(Us_), float(4.2))));
      const bs_ = reflect(yt_.negate(), float_i);
      const Bs_ = clamp(bs_.y, float(0), float(1));
      const depthM = mix(vec3(0.84, 0.94, 1), vec3(0.36, 0.68, 0.95), pow(Bs_, float(0.7)));
      const smoothstep$1_i = normalize(reflect(float_2.negate(), float_i));
      const exp_i = max(dot(yt_, smoothstep$1_i), float(0));
      const absorb_i = pow(exp_i, float(180)).mul(3.2).add(pow(exp_i, float(28)).mul(0.35));
      const exp_2 = vec3(1, 0.97, 0.9).mul(absorb_i);
      const _s_ = waveNormalRGB_2.x.sub(0.5).mul(waveNormalRGB);
      const On_ = waveNormalRGB_2.y.sub(0.5).mul(vec2_i);
      const exp_3 = length(vec2(wave.sub(_s_), W.sub(On_)));
      const col = uv$1_i.mul(1.55);
      const Ui_ = exp(pow(exp_3.sub(col).mul(2.35), float(2)).negate()).mul(exp(uv$1_i.mul(-0.62))).mul(exp(exp_3.mul(-0.26))).mul(absorb);
      const float_3 = clamp(sin(exp_3.sub(col).mul(19.5)).mul(0.5).add(0.5), 0, 1).mul(Ui_).mul(0.48);
      const edgeDist = st.x.min(float(1).sub(st.x)).min(st.y).min(float(1).sub(st.y));
      const foamNoise = mx_noise_float(vec2(wave, W).mul(4.5).add(vec2(time.mul(0.42), time.mul(-0.34)))).mul(0.5).add(0.5);
      const Bn_ = mx_noise_float(vec2(wave, W).mul(10.5).sub(vec2(time.mul(0.58), time.mul(0.46)))).mul(0.5).add(0.5);
      const edgeFoam = float(1).sub(smoothstep$1(float(0), float(0.055), edgeDist)).mul(foamNoise.mul(0.6).add(Bn_.mul(0.4))).mul(0.68);
      const viewDir = float(1).sub(smoothstep$1(float(0), float(0.014), edgeDist)).mul(0.55);
      const fresnel = clamp(edgeFoam.add(viewDir).add(float_3.mul(0.55)), 0, 0.92);
      const viewDir_2 = mix(sparkle, depthM, Ns_.mul(0.68));
      return mix(viewDir_2, vec3(0.95, 0.99, 1), fresnel).add(exp_2).add(vec3(0.75, 0.96, 1).mul(float_3.mul(0.32)));
    })();
    waterMat_2.opacityNode = Fn(() => {
      const mix = uv$1();
      const ke_ = normalize(cameraPosition.sub(positionWorld));
      const ze_ = max(dot(vec3(0, 1, 0), ke_), float(0));
      const skyRefl = pow(float(1).sub(ze_), float(3.2));
      const waterSurface = mix.x.min(float(1).sub(mix.x)).min(mix.y).min(float(1).sub(mix.y));
      const vec3_i = float(1).sub(smoothstep$1(float(0), float(0.045), waterSurface)).mul(0.28);
      return clamp(float(0.46).add(skyRefl.mul(0.4)).add(vec3_i), 0.44, 0.92);
    })();
    waterMat_2.emissiveNode = Fn(() => uShallow.mul(float(0.05).add(this.uPoolLedIntensity.mul(0.38))))();
    const waterMesh = new Mesh(new PlaneGeometry(L - 0.04, W - 0.04, 48, 32), waterMat_2);
    waterMesh.rotation.x = -Math.PI * 0.5;
    waterMesh.position.set(0, 0.028, 0);
    waterMesh.renderOrder = 2;
    waterMesh.name = "PoolProceduralWater";
    root.add(waterMesh);
    this.waterMesh = waterMesh;
    if (preset.infinity) {
      const weir = new Mesh(new BoxGeometry(L + 0.2, 0.32, 0.28), copingMat);
      weir.position.set(0, -0.14, W * 0.5 + 0.25);
      root.add(weir);
      const sheet = new Mesh(new PlaneGeometry(L, 0.45, 24, 8), waterMat_2);
      sheet.position.set(0, -0.18, W * 0.5 + 0.14);
      root.add(sheet);
    }
    for (const lx of [-L * 0.28, L * 0.28]) {
      const led = new PointLight(6220500, 0, 8, 1.6);
      led.position.set(lx, -0.35, 0);
      root.add(led);
      this.ledLights.push(led);
    }
    const fL = apronL - 0.16;
    const fW = apronW - 0.16;
    const fH = 1.22;
    const isGlass = this.config.fenceType === "frameless_glass";
    const fenceMat = isGlass ? new MeshPhysicalMaterial({
      color: "#9fd4e8",
      roughness: 0.04,
      metalness: 0.12,
      reflectivity: 0.94,
      envMapIntensity: 0.75,
      transparent: true,
      opacity: 0.16,
      side: DoubleSide
    }) : new MeshStandardMaterial({
      color: "#1b1e21",
      roughness: 0.48,
      metalness: 0.58,
      envMapIntensity: 1.1
    });
    const spigotMat = new MeshStandardMaterial({
      color: "#d8dfe5",
      roughness: 0.16,
      metalness: 0.92,
      envMapIntensity: 1.45
    });
    const fenceSides = [{
      len: fL,
      px: 0,
      pz: -fW * 0.5,
      ry: 0
    }, {
      len: fL,
      px: 0,
      pz: fW * 0.5,
      ry: 0
    }, {
      len: fW,
      px: -fL * 0.5,
      pz: 0,
      ry: Math.PI * 0.5
    }, {
      len: fW,
      px: fL * 0.5,
      pz: 0,
      ry: Math.PI * 0.5
    }];
    for (const side of fenceSides) {
      if (isGlass) {
        const panel = new Mesh(new BoxGeometry(side.len, fH, 0.015), fenceMat);
        panel.position.set(side.px, fH * 0.5 + 0.04, side.pz);
        panel.rotation.y = side.ry;
        root.add(panel);
        const spigots = Math.max(2, Math.floor(side.len / 1.2));
        for (let i = 0; i <= spigots; i++) {
          const offset = -side.len * 0.45 + i / spigots * side.len * 0.9;
          const sp = new Mesh(new BoxGeometry(0.05, 0.16, 0.06), spigotMat);
          sp.position.set(side.px + Math.cos(side.ry) * offset, 0.1, side.pz - Math.sin(side.ry) * offset);
          root.add(sp);
        }
      } else {
        const topRail = new Mesh(new BoxGeometry(side.len, 0.04, 0.04), fenceMat);
        topRail.position.set(side.px, fH, side.pz);
        topRail.rotation.y = side.ry;
        root.add(topRail);
        const botRail = new Mesh(new BoxGeometry(side.len, 0.04, 0.04), fenceMat);
        botRail.position.set(side.px, 0.14, side.pz);
        botRail.rotation.y = side.ry;
        root.add(botRail);
        const pickets = Math.floor(side.len / 0.18);
        for (let i = 0; i <= pickets; i++) {
          const offset = -side.len * 0.5 + i / pickets * side.len;
          const pk = new Mesh(new BoxGeometry(0.02, fH, 0.02), fenceMat);
          pk.position.set(side.px + Math.cos(side.ry) * offset, fH * 0.5 + 0.04, side.pz - Math.sin(side.ry) * offset);
          root.add(pk);
        }
      }
    }
    const nczOuterL = fL + 2.4;
    const nczOuterW = fW + 2.4;
    const nczShape = new Shape();
    nczShape.moveTo(-nczOuterL * 0.5, -nczOuterW * 0.5);
    nczShape.lineTo(nczOuterL * 0.5, -nczOuterW * 0.5);
    nczShape.lineTo(nczOuterL * 0.5, nczOuterW * 0.5);
    nczShape.lineTo(-nczOuterL * 0.5, nczOuterW * 0.5);
    nczShape.closePath();
    const hole = new Path();
    hole.moveTo(-fL * 0.5, -fW * 0.5);
    hole.lineTo(fL * 0.5, -fW * 0.5);
    hole.lineTo(fL * 0.5, fW * 0.5);
    hole.lineTo(-fL * 0.5, fW * 0.5);
    hole.closePath();
    nczShape.holes.push(hole);
    const nczGeom = new ShapeGeometry(nczShape);
    nczGeom.rotateX(-Math.PI * 0.5);
    const nczMat = new MeshBasicMaterial({
      color: 14251782,
      transparent: true,
      opacity: 0.18,
      side: DoubleSide,
      depthWrite: false
    });
    const nczMesh = new Mesh(nczGeom, nczMat);
    nczMesh.position.set(cx, deckY + 0.09, cz);
    nczMesh.rotation.y = this.config.rotY;
    this.nczGroup.add(nczMesh);
    this.nczGroup.visible = this.config.showF9Zone;
  }
  computeSolarHeatmap(archEngine, plantingEngine, plantMap = {}, siteLat = -36.85) {
    this._clearGroup(this.solarHeatmapGroup);
    const preset = NZ_POOL_PRESETS.find(p => p.id === this.config.presetId);
    if (!preset || preset.id === "none") {
      this.lastSolarStats = null;
      return null;
    }
    const cols = 16;
    const rows = 10;
    const L = preset.length;
    const W = preset.width;
    const cx = this.config.x;
    const cz = this.config.z;
    const rotY = this.config.rotY;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const waterY = this.deckY + 0.05;
    const blockers = [];
    if (archEngine && archEngine.group && archEngine.group.visible) {
      archEngine.group.updateMatrixWorld(true);
      archEngine.group.traverse(obj => {
        if (obj.isMesh && obj.material && !obj.material.transparent) {
          blockers.push(obj);
        }
      });
    }
    if (archEngine && archEngine.dxfGroup && archEngine.dxfGroup.visible) {
      archEngine.dxfGroup.updateMatrixWorld(true);
      archEngine.dxfGroup.traverse(obj => {
        if (obj.isMesh) {
          blockers.push(obj);
        }
      });
    }
    const canopySpheres = [];
    if (plantingEngine && Array.isArray(plantingEngine.plants)) {
      for (const p of plantingEngine.plants) {
        const spec = plantMap[p.speciesId];
        if (!spec || spec.matureHeight < 2.2) {
          continue;
        }
        const gy = this.terrainEngine ? this.terrainEngine.getHeight(p.x, p.z) : 0;
        const h = spec.matureHeight * p.scale * 0.72;
        const r = Math.max(0.7, spec.matureSpread * p.scale * 0.34);
        canopySpheres.push({
          cx: p.x,
          cy: gy + h * 0.68,
          cz: p.z,
          r2: r * r
        });
      }
    }
    const latRad = Math.abs(siteLat) * (Math.PI / 180);
    const maxElev = Math.max(0.58, Math.min(1.26, 1.48 - latRad * 0.58));
    const sunDirs = [];
    for (let hr = 7.5; hr <= 18.5; hr += 1) {
      const dayProgress = (hr - 6) / 14.5;
      const elevation = Math.max(0.08, Math.sin(Math.max(0, Math.min(1, dayProgress)) * Math.PI) * maxElev);
      const azimuth = (dayProgress - 0.5) * Math.PI * 1.18;
      sunDirs.push(new Vector3(-Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), -Math.cos(azimuth) * Math.cos(elevation)).normalize());
    }
    const raycaster = new Raycaster();
    raycaster.near = 0.1;
    raycaster.far = 45;
    const origin = new Vector3();
    const data = new Uint8Array(cols * rows * 4);
    let sumHours = 0;
    let minHours = 12;
    let maxHours = 0;
    const rayHitsSphere = (ox, oy, oz, dx, dy, dz, s) => {
      const lx = s.cx - ox;
      const ly = s.cy - oy;
      const lz = s.cz - oz;
      const tca = lx * dx + ly * dy + lz * dz;
      if (tca < 0) {
        return false;
      } else {
        return lx * lx + ly * ly + lz * lz - tca * tca <= s.r2;
      }
    };
    for (let r = 0; r < rows; r++) {
      const vz = ((r + 0.5) / rows - 0.5) * (W - 0.16);
      for (let c = 0; c < cols; c++) {
        const vx = ((c + 0.5) / cols - 0.5) * (L - 0.16);
        const wx = cx + vx * cosR + vz * sinR;
        const wz = cz - vx * sinR + vz * cosR;
        origin.set(wx, waterY + 0.08, wz);
        let directHrs = 0;
        for (let h = 0; h < sunDirs.length; h++) {
          const dir = sunDirs[h];
          let shaded = false;
          for (let k = 0; k < canopySpheres.length; k++) {
            if (rayHitsSphere(wx, waterY + 0.08, wz, dir.x, dir.y, dir.z, canopySpheres[k])) {
              shaded = true;
              break;
            }
          }
          if (!shaded && blockers.length > 0) {
            raycaster.set(origin, dir);
            if (raycaster.intersectObjects(blockers, false).length > 0) {
              shaded = true;
            }
          }
          if (!shaded) {
            directHrs += 1;
          }
        }
        sumHours += directHrs;
        if (directHrs < minHours) {
          minHours = directHrs;
        }
        if (directHrs > maxHours) {
          maxHours = directHrs;
        }
        const [cr, cg, cb] = sunHoursToRGB(directHrs);
        const idx = ((rows - 1 - r) * cols + c) * 4;
        data[idx] = cr;
        data[idx + 1] = cg;
        data[idx + 2] = cb;
        data[idx + 3] = 208;
      }
    }
    const avgHours = sumHours / (cols * rows);
    let verdict = "Ideal warm placement";
    if (avgHours < 5.5) {
      verdict = "Shaded — move north or add heat pump";
    } else if (avgHours < 8) {
      verdict = "Partial sun — heat pump recommended";
    }
    const heatTex = new DataTexture(data, cols, rows, RGBAFormat);
    heatTex.magFilter = LinearFilter;
    heatTex.minFilter = LinearFilter;
    heatTex.colorSpace = SRGBColorSpace;
    heatTex.needsUpdate = true;
    const heatGeom = new PlaneGeometry(L - 0.08, W - 0.08);
    heatGeom.rotateX(-Math.PI * 0.5);
    const heatMat = new MeshBasicMaterial({
      map: heatTex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      toneMapped: false
    });
    const heatMesh = new Mesh(heatGeom, heatMat);
    heatMesh.position.set(cx, waterY + 0.05, cz);
    heatMesh.renderOrder = 6;
    heatMesh.rotation.y = rotY;
    this.solarHeatmapGroup.add(heatMesh);
    this.solarHeatmapGroup.visible = this.group.visible && this.config.showSolarHeatmap;
    this.lastSolarStats = {
      avgHours: avgHours,
      minHours: minHours,
      maxHours: maxHours,
      verdict: verdict,
      summary: `${avgHours.toFixed(1)} hrs/day direct sun — ${verdict}`
    };
    return this.lastSolarStats;
  }
  checkF9Compliance(plants = [], plantMap = {}, props = []) {
    this._clearGroup(this.clashGroup);
    const preset = NZ_POOL_PRESETS.find(p => p.id === this.config.presetId);
    if (!preset || preset.id === "none") {
      this.clashCount = 0;
      return {
        active: false,
        clashes: 0,
        over35kL: false,
        volumeL: 0
      };
    }
    const fHalfL = (preset.length + 2.24) * 0.5;
    const fHalfW = (preset.width + 2.24) * 0.5;
    const nczPad = 1.2;
    const cosR = Math.cos(-this.config.rotY);
    const sinR = Math.sin(-this.config.rotY);
    const clashRingGeom = new RingGeometry(0.32, 0.45, 24);
    clashRingGeom.rotateX(-Math.PI * 0.5);
    const clashMat = new MeshBasicMaterial({
      color: 15680580,
      side: DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    });
    let clashes = 0;
    const testPoint2 = (wx, wz) => {
      const dx = wx - this.config.x;
      const dz = wz - this.config.z;
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;
      const insideFence = Math.abs(lx) < fHalfL && Math.abs(lz) < fHalfW;
      const insideNCZ = Math.abs(lx) < fHalfL + nczPad && Math.abs(lz) < fHalfW + nczPad;
      if (!insideFence && insideNCZ) {
        clashes++;
        const gy = this.terrainEngine ? this.terrainEngine.getHeight(wx, wz) : 0;
        const ring = new Mesh(clashRingGeom, clashMat);
        ring.position.set(wx, gy + 0.12, wz);
        this.clashGroup.add(ring);
      }
    };
    for (const p of plants) {
      const spec = plantMap[p.speciesId];
      if (!!spec && !(spec.matureHeight < 0.45)) {
        testPoint2(p.x, p.z);
      }
    }
    for (const pr of props) {
      if (pr.typeId === "boulders" || pr.typeId === "planter" || pr.typeId === "screen") {
        testPoint2(pr.x, pr.z);
      }
    }
    this.clashCount = clashes;
    const q = this.getQuantities();
    return {
      active: true,
      clashes: clashes,
      over35kL: q.volumeL > 35000,
      volumeL: q.volumeL
    };
  }
  getQuantities() {
    const preset = NZ_POOL_PRESETS.find(p => p.id === this.config.presetId);
    if (!preset || preset.id === "none") {
      return {
        active: false,
        footprintM2: 0,
        waterAreaM2: 0,
        volumeL: 0,
        excavationM3: 0,
        copingLm: 0,
        fenceLm: 0,
        glassPanels: 0,
        spigots: 0,
        shellCost: 0,
        finishCost: 0,
        fenceCost: 0,
        heatPumpCost: 0,
        consentCost: 0,
        totalExGst: 0
      };
    }
    const finish = POOL_FINISHES[this.config.finishId] || POOL_FINISHES.aqua_quartzon;
    const fence = FENCE_TYPES[this.config.fenceType] || FENCE_TYPES.frameless_glass;
    const avgDepth = (preset.depthShallow + preset.depthDeep) * 0.5;
    const waterAreaM2 = preset.length * preset.width;
    const footprintM2 = (preset.length + 2.4) * (preset.width + 2.4);
    const volumeL = Math.round(waterAreaM2 * avgDepth * 1000);
    const excavationM3 = Math.round(waterAreaM2 * (avgDepth + 0.35) * 1.15);
    const copingLm = (preset.length + preset.width) * 2;
    const fenceLm = (preset.length + 2.24 + (preset.width + 2.24)) * 2;
    const glassPanels = Math.ceil(fenceLm / 1.2);
    const spigots = glassPanels * 2;
    const shellCost = preset.baseCostNZD;
    const finishCost = preset.type === "concrete" || preset.type === "infinity" ? finish.upgradeCost : 0;
    const fenceCost = Math.round(fenceLm * fence.ratePerM + fence.gateCost);
    const heatPumpCost = this.config.heatPump ? POOL_RATES.heatPump : 0;
    const consentCost = volumeL > 35000 ? POOL_RATES.consentOver35kL : POOL_RATES.consentUpTo35kL;
    const totalExGst = shellCost + finishCost + fenceCost + heatPumpCost + consentCost;
    return {
      active: true,
      presetName: preset.name,
      finishName: finish.name,
      fenceName: fence.name,
      footprintM2: footprintM2,
      waterAreaM2: waterAreaM2,
      volumeL: volumeL,
      excavationM3: excavationM3,
      copingLm: copingLm,
      fenceLm: fenceLm,
      glassPanels: glassPanels,
      spigots: spigots,
      shellCost: shellCost,
      finishCost: finishCost,
      fenceCost: fenceCost,
      heatPumpCost: heatPumpCost,
      consentCost: consentCost,
      totalExGst: totalExGst
    };
  }
}

// Indicative allowances, editable in the studio price book.
const POOL_RATES = { heatPump: 7500, consentUpTo35kL: 3200, consentOver35kL: 4800 };
export { POOL_RATES, FENCE_TYPES, NZ_POOL_PRESETS, POOL_FINISHES, PoolEngine };
