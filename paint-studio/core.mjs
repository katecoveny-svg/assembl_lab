// assembl paint studios — shared scene, painting, planting, seasons and costs.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { NZ_PLANTS, NZ_SURFACES, NZ_COMPOSITIONS, NZ_MONTHS, PLANT_MAP } from '../nz-planting-studio/studio-src/src/data/nzPlants.js';
import { buildPlant, builtHeight, grassBlade, windMaterial, rng } from './flora.mjs';

export { NZ_PLANTS, NZ_SURFACES, NZ_COMPOSITIONS, PLANT_MAP, THREE };
export const SITE = { w: 40, d: 30 };            // metres
const CELL = 0.25;                                 // class grid resolution (m)
export const CLS = { existing: 0, lawn: 1, bed: 2, gravel: 3, path: 4, water: 5, deck: 6, blocked: 9 };
const SURF = id => NZ_SURFACES.find(s => s.id === id);
export const nzd = v => '$' + Math.round(v).toLocaleString('en-NZ');
const MOBILE = matchMedia('(max-width: 760px)').matches || navigator.maxTouchPoints > 1 && innerWidth < 900;
const BLOOM_NAMES = {};

export function inBloom(s, m) {
  if (!s || s.bloomStart == null || s.bloomStart >= 12.5) return false;
  const mid = m + 0.5;
  return s.bloomStart > s.bloomEnd ? (mid >= s.bloomStart || mid <= s.bloomEnd) : (mid >= s.bloomStart && mid <= s.bloomEnd);
}

export function heightAt(x, z) {
  // gentle swale, always at or above the surrounding land, easing to zero at the boundary
  const ex = Math.min(1, Math.max(0, (SITE.w / 2 - Math.abs(x)) / 4)), ez = Math.min(1, Math.max(0, (SITE.d / 2 - Math.abs(z)) / 4));
  const e = ex * ex * (3 - 2 * ex) * ez * ez * (3 - 2 * ez);
  return e * (0.28 + 0.18 * Math.sin(x * 0.11 + 0.6) * Math.cos(z * 0.09) + 0.08 * Math.sin(z * 0.23 + x * 0.05));
}

export class Studio {
  constructor(opts) {
    this.opts = opts;
    this.wrap = opts.canvasWrap;
    this.month = opts.month ?? 10;     // November
    this.year = 4;                     // years after planting (1-5)
    this.shared = { uTime: { value: 0 }, uWind: { value: 1 } };
    this.plants = [];                  // {id, x, z, rot, seed, k}
    this.history = [];
    this.listeners = [];
    this.flat = opts.flat || [];       // [{x0,z0,x1,z1,h}] flattened pads (house, pool)
    this.blocked = [];                 // rects that cannot be painted
    this.gw = Math.round(SITE.w / CELL); this.gd = Math.round(SITE.d / CELL);
    this.grid = new Uint8Array(this.gw * this.gd);
    this.initRenderer(); this.initGround(); this.initSpecies(); this.initGrass(); this.initWater();
    this.addBackdrop();
    this.applySeason();
    this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }

  on(fn) { this.listeners.push(fn); }
  emit() { for (const f of this.listeners) f(this); }

  initRenderer() {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 1.5 : 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    this.wrap.appendChild(r.domElement);
    const sc = this.scene = new THREE.Scene();
    // sky dome
    const skyGeo = new THREE.SphereGeometry(400, 32, 16);
    this.skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { top: { value: new THREE.Color('#8fb3cf') }, bot: { value: new THREE.Color('#efe6dc') } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.05,0.0,1.0); gl_FragColor = vec4(mix(bot, top, pow(h,0.7)),1.0); }' });
    sc.add(new THREE.Mesh(skyGeo, this.skyMat));
    sc.fog = new THREE.Fog('#dfe2d8', 90, 330);
    this.hemi = new THREE.HemisphereLight('#dfe9f2', '#5d5a45', 1.1); sc.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight('#fff1dc', 2.6);
    sun.castShadow = true; sun.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 32, bottom: -32, near: 1, far: 140 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sc.add(sun); sc.add(sun.target);
    const pm = new THREE.PMREMGenerator(r);
    const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(skyGeo, this.skyMat.clone()));
    this.env = pm.fromScene(envScene, 0.04).texture; sc.environment = this.env; sc.environmentIntensity = 0.45;
    const cam = this.camera = new THREE.PerspectiveCamera(MOBILE ? 52 : 40, 1, 0.1, 600);
    cam.position.set(...((MOBILE && this.opts.cameraMobile) || this.opts.camera || (MOBILE ? [2, 42, 27] : [4, 21, 39])));
    const ctl = this.controls = new OrbitControls(cam, r.domElement);
    ctl.target.set(...(this.opts.target || [0, 0, -3])); ctl.enableDamping = true; ctl.maxPolarAngle = 1.38; ctl.minDistance = 6; ctl.maxDistance = 70;
    ctl.update();
    this.resize(); new ResizeObserver(() => this.resize()).observe(this.wrap);
  }

  resize() {
    const w = this.wrap.clientWidth, h = this.wrap.clientHeight;
    this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  // ---------- ground and paint layer ----------
  initGround() {
    const px = MOBILE ? 1024 : 2048;
    this.texW = px; this.texH = Math.round(px * SITE.d / SITE.w);
    const cv = this.paintCanvas = document.createElement('canvas'); cv.width = this.texW; cv.height = this.texH;
    this.ctx = cv.getContext('2d');
    this.patterns = this.makePatterns();
    this.ctx.fillStyle = this.patterns.existing; this.ctx.fillRect(0, 0, this.texW, this.texH);
    this.groundTex = new THREE.CanvasTexture(cv); this.groundTex.colorSpace = THREE.SRGBColorSpace; this.groundTex.anisotropy = 8;
    const g = new THREE.PlaneGeometry(SITE.w, SITE.d, 160, 120); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, this.groundY(pos.getX(i), pos.getZ(i)));
    g.computeVertexNormals();
    this.groundMat = new THREE.MeshStandardMaterial({ map: this.groundTex, roughness: 0.95 });
    this.groundMat.userData.tint = { value: new THREE.Color(1, 1, 1) };
    this.groundMat.onBeforeCompile = sh => { sh.uniforms.uTint = this.groundMat.userData.tint; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTint;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= uTint;'); };
    const ground = this.ground = new THREE.Mesh(g, this.groundMat); ground.receiveShadow = true; this.scene.add(ground);
    // surrounding land so the site does not float
    const outer = new THREE.Mesh(new THREE.CircleGeometry(240, 64), new THREE.MeshStandardMaterial({ color: '#6f7a52', roughness: 1 }));
    outer.rotation.x = -Math.PI / 2; outer.position.y = -0.03; outer.receiveShadow = true; this.scene.add(outer);
    this.addBoundary();
    const hg = new THREE.CylinderGeometry(230, 230, 1, 128, 6, true); const hp = hg.attributes.position;
    for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), z = hp.getZ(i), a = Math.atan2(z, x); const t = hp.getY(i) + 0.5; const hh = 5 + 5 * Math.sin(a * 3 + 1) + 3 * Math.sin(a * 7 + 2) + 1.5 * Math.sin(a * 17); hp.setY(i, t * Math.max(2, hh)); }
    hg.computeVertexNormals();
    const hills = new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ color: '#4d5e45', roughness: 1, side: THREE.DoubleSide, fog: true })); hills.position.y = -1; this.scene.add(hills);
    // brush ring
    const ring = this.brushRing = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64), new THREE.MeshBasicMaterial({ color: '#FFFDFB', transparent: true, opacity: 0.85, depthTest: false }));
    ring.rotation.x = -Math.PI / 2; ring.renderOrder = 10; ring.visible = false; this.scene.add(ring);
  }

  addBoundary() {
    // Timber post-and-wire boundary fence, so the site reads as a real section.
    const mat = new THREE.MeshStandardMaterial({ color: '#7a6a58', roughness: 0.9 });
    const geo = new THREE.BoxGeometry(0.1, 1.1, 0.1);
    const posts = [];
    const W = SITE.w / 2, D = SITE.d / 2;
    for (let x = -W; x <= W + 0.01; x += 2.5) { posts.push([x, -D]); }
    for (let z = -D + 2.5; z <= D + 0.01; z += 2.5) { posts.push([-W, z], [W, z]); }
    const im = new THREE.InstancedMesh(geo, mat, posts.length); const o = new THREE.Object3D();
    posts.forEach(([x, z], i) => { o.position.set(x, this.groundY(x, z) + 0.55, z); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.castShadow = true; this.scene.add(im);
    const rail = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0); const m = new THREE.Mesh(new THREE.BoxGeometry(l, 0.08, 0.04), mat); m.position.set((x0 + x1) / 2, 1.05 + this.groundY((x0 + x1) / 2, (z0 + z1) / 2), (z0 + z1) / 2); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); m.castShadow = true; this.scene.add(m); };
    rail(-W, -D, W, -D); rail(-W, -D, -W, D); rail(W, -D, W, D);
  }

  groundY(x, z) {
    let y = heightAt(x, z);
    for (const f of this.flat) {
      const dx = Math.max(f.x0 - x, 0, x - f.x1), dz = Math.max(f.z0 - z, 0, z - f.z1);
      const d = Math.hypot(dx, dz), k = Math.min(1, d / 2.5);
      const s = k * k * (3 - 2 * k);
      y = f.h * (1 - s) + y * s;
    }
    return y;
  }

  makePatterns() {
    const mk = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return this.ctx.createPattern(c, 'repeat'); };
    const R = rng(7);
    const speck = (g, w, h, base, cols, n, rmax) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(R() * cols.length)]; const r = 0.6 + R() * rmax; g.beginPath(); g.arc(R() * w, R() * h, r, 0, 7); g.fill(); } };
    const pxm = this.texW / SITE.w; // pixels per metre
    return {
      existing: mk(256, 256, (g, w, h) => speck(g, w, h, '#7e8a56', ['#73804c', '#8b955e', '#858253', '#768251'], 2600, 2.4)),
      lawn: mk(256, 256, (g, w, h) => { speck(g, w, h, '#5d7d36', ['#56762f', '#668a3c', '#4f6e2c', '#6f9343'], 3200, 1.8);  }),
      bed: mk(128, 128, (g, w, h) => speck(g, w, h, '#2e2119', ['#3b2a1f', '#241a14', '#4a3627', '#33261c'], 1400, 2.2)),
      gravel: mk(128, 128, (g, w, h) => speck(g, w, h, '#8d8a82', ['#a3a097', '#77746d', '#b5b1a6', '#6a6862'], 2600, 1.6)),
      path: mk(Math.round(pxm * 1.2), Math.round(pxm * 0.6), (g, w, h) => { g.fillStyle = '#3c3a38'; g.fillRect(0, 0, w, h); g.fillStyle = '#5a5753'; g.fillRect(1, 1, w / 2 - 2, h / 2 - 2); g.fillRect(w / 2 + 1, 1, w / 2 - 2, h / 2 - 2); g.fillStyle = '#55524e'; g.fillRect(w / 4 + 1, h / 2 + 1, w / 2 - 2, h / 2 - 2); g.fillRect(-w / 4 + 1, h / 2 + 1, w / 2 - 2, h / 2 - 2); g.fillRect(3 * w / 4 + 1, h / 2 + 1, w / 2 - 2, h / 2 - 2); }),
      water: mk(64, 64, (g, w, h) => speck(g, w, h, '#4a4a3c', ['#55553f', '#3f3f33'], 300, 2)),
      deck: mk(Math.round(pxm * 0.6), Math.round(pxm * 1.8), (g, w, h) => { g.fillStyle = '#5b3a26'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += pxm * 0.15) { g.fillStyle = R() > 0.5 ? '#7a5034' : '#6e472e'; g.fillRect(x + 1, 0, pxm * 0.15 - 2, h); } }),
    };
  }

  // world -> grid / pixels
  gi(x, z) { const i = Math.floor((x + SITE.w / 2) / CELL), j = Math.floor((z + SITE.d / 2) / CELL); return (i < 0 || j < 0 || i >= this.gw || j >= this.gd) ? -1 : j * this.gw + i; }
  isBlocked(x, z) { return this.blocked.some(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1); }

  paintClass(x, z, radius, cls) {
    const ctx = this.ctx, sx = this.texW / SITE.w, sz = this.texH / SITE.d;
    const pat = this.patterns[Object.keys(CLS).find(k => CLS[k] === cls) || 'existing'];
    ctx.save();
    ctx.beginPath();
    // wobbly organic edge
    const n = 28, R = rng(Math.floor(x * 131 + z * 71));
    for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2, rr = radius * (0.9 + R() * 0.14); const px = (x + Math.cos(a) * rr + SITE.w / 2) * sx, pz = (z + Math.sin(a) * rr + SITE.d / 2) * sz; k ? ctx.lineTo(px, pz) : ctx.moveTo(px, pz); }
    ctx.clip();
    for (const b of this.blocked) { ctx.rect((b.x0 + SITE.w / 2) * sx, (b.z0 + SITE.d / 2) * sz, (b.x1 - b.x0) * sx, (b.z1 - b.z0) * sz); }
    ctx.fillStyle = pat; ctx.fillRect(0, 0, this.texW, this.texH);
    // re-draw blocked areas untouched: simplest is to not paint them by using evenodd clip
    ctx.restore();
    if (this.blocked.length) { ctx.save(); for (const b of this.blocked) { ctx.fillStyle = this.patterns[b.pattern || 'existing']; ctx.fillRect((b.x0 + SITE.w / 2) * sx, (b.z0 + SITE.d / 2) * sz, (b.x1 - b.x0) * sx, (b.z1 - b.z0) * sz); } ctx.restore(); }
    const r2 = radius * radius;
    for (let gz = z - radius; gz <= z + radius; gz += CELL) for (let gx = x - radius; gx <= x + radius; gx += CELL) {
      if ((gx - x) ** 2 + (gz - z) ** 2 > r2) continue;
      const i = this.gi(gx, gz); if (i < 0 || this.isBlocked(gx, gz)) continue;
      this.grid[i] = cls;
    }
    this.groundTex.needsUpdate = true;
  }

  // ---------- plants ----------
  initSpecies() {
    this.species = {};
    const cap = MOBILE ? 260 : 600;
    const o = new THREE.Object3D(); o.scale.set(0, 0, 0); o.updateMatrix();
    for (const s of NZ_PLANTS) {
      const { body, flowers } = buildPlant(s, 3);
      const h0 = builtHeight(body);
      const bm = windMaterial(this.shared, { amp: s.category === 'trees' ? '0.18' : '0.10' });
      const mesh = new THREE.InstancedMesh(body, bm, cap); mesh.castShadow = true; mesh.receiveShadow = true; mesh.count = 0; mesh.frustumCulled = false;
      this.scene.add(mesh);
      let fm = null;
      if (flowers) { fm = new THREE.InstancedMesh(flowers, windMaterial(this.shared, { amp: s.category === 'trees' ? '0.18' : '0.10', roughness: 0.6, extra: { emissive: new THREE.Color(s.flowerColor || '#fff'), emissiveIntensity: 0.06 } }), cap); fm.count = 0; fm.castShadow = true; fm.frustumCulled = false; this.scene.add(fm); }
      this.species[s.id] = { s, mesh, fm, h0, cap };
    }
  }

  // Neighbouring trees beyond the boundary, for context only (never counted in the cost).
  addBackdrop() {
    const R = rng(4242), picks = ['pohutukawa', 'kowhai', 'tikouka', 'manuka', 'pohutukawa', 'nikau', 'ponga'];
    const per = {}; const o = new THREE.Object3D();
    const n = MOBILE ? 26 : 48;
    for (let k = 0; k < n; k++) {
      const side = k % 4, t = R() * 2 - 1, out = 2 + R() * 12;
      let x, z;
      if (side === 0) { x = t * (SITE.w / 2 + 10); z = -SITE.d / 2 - out; }
      else if (side === 1) { x = -SITE.w / 2 - out; z = t * (SITE.d / 2 + 6); }
      else if (side === 2) { x = SITE.w / 2 + out; z = t * (SITE.d / 2 + 6); }
      else { if (R() < 0.6) continue; x = t * (SITE.w / 2 + 10); z = SITE.d / 2 + 6 + out; }
      const id = picks[Math.floor(R() * picks.length)];
      (per[id] ??= []).push([x, z, R() * 6.28, 0.9 + R() * 0.5]);
    }
    for (const id in per) {
      const sp = this.species[id];
      const m = new THREE.InstancedMesh(sp.mesh.geometry, sp.mesh.material, per[id].length); m.castShadow = true; m.receiveShadow = true;
      per[id].forEach(([x, z, r, k], i) => { const sc = sp.s.matureHeight * k / sp.h0; o.position.set(x, -0.03, z); o.rotation.set(0, r, 0); o.scale.setScalar(sc); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
      this.scene.add(m);
    }
  }

  addPlant(id, x, z, seed, force = false) {
    const sp = this.species[id]; if (!sp) return false;
    if (!force) {
    const rad = Math.max(0.18, (sp.s.matureSpread || sp.s.matureHeight) * 0.32);
    for (const p of this.plants) { const ps = this.species[p.id].s; const pr = Math.max(0.18, (ps.matureSpread || ps.matureHeight) * 0.32); if (ps.category === 'trees') continue; if ((p.x - x) ** 2 + (p.z - z) ** 2 < (rad + pr) ** 2 * 0.55) return false; }
    }
    if (this.isBlocked(x, z) || Math.abs(x) > SITE.w / 2 - 0.4 || Math.abs(z) > SITE.d / 2 - 0.4) return false;
    const gi = this.gi(x, z); if (gi >= 0 && (this.grid[gi] === CLS.water || this.grid[gi] === CLS.path || this.grid[gi] === CLS.deck)) return false;
    this.plants.push({ id, x, z, rot: (seed * 2.399) % 6.283, k: 0.85 + ((seed * 7919) % 100) / 330 });
    return true;
  }

  removePlantsNear(x, z, r) { const n = this.plants.length; this.plants = this.plants.filter(p => (p.x - x) ** 2 + (p.z - z) ** 2 > r * r); return n !== this.plants.length; }

  rebuildPlants() {
    const o = new THREE.Object3D();
    const counts = {};
    const yi = Math.max(0, Math.min(4, this.year - 1));
    for (const id in this.species) counts[id] = 0;
    for (const p of this.plants) {
      const sp = this.species[p.id]; if (counts[p.id] >= sp.cap) continue;
      const grow = (sp.s.growth?.[yi] ?? 1);
      const target = sp.s.matureHeight * grow * p.k;
      const sc = target / sp.h0;
      o.position.set(p.x, this.groundY(p.x, p.z) - 0.02, p.z); o.rotation.set(0, p.rot, 0); o.scale.set(sc, sc, sc); o.updateMatrix();
      sp.mesh.setMatrixAt(counts[p.id], o.matrix); if (sp.fm) sp.fm.setMatrixAt(counts[p.id], o.matrix);
      counts[p.id]++;
    }
    for (const id in this.species) {
      const sp = this.species[id]; sp.mesh.count = counts[id]; sp.mesh.instanceMatrix.needsUpdate = true;
      if (sp.fm) { sp.fm.count = counts[id]; sp.fm.instanceMatrix.needsUpdate = true; }
    }
  }

  // ---------- lawn blades ----------
  initGrass() {
    this.grassCap = MOBILE ? 45000 : 140000;
    const m = windMaterial(this.shared, { amp: '0.07', roughness: 0.85 });
    const g = this.grass = new THREE.InstancedMesh(grassBlade(), m, this.grassCap); g.count = 0; g.receiveShadow = true; g.frustumCulled = false;
    g.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(g);
  }
  rebuildGrass() {
    const o = new THREE.Object3D(), R = rng(99);
    let n = 0; const per = MOBILE ? 8 : 22; // blades per cell (0.0625 m2)
    const col = new THREE.Color();
    for (let j = 0; j < this.gd && n < this.grassCap; j++) for (let i = 0; i < this.gw && n < this.grassCap; i++) {
      if (this.grid[j * this.gw + i] !== CLS.lawn) continue;
      // keep blades off the outer edge so the soft painted edge shows
      if (i < 1 || j < 1 || i >= this.gw - 1 || j >= this.gd - 1) continue;
      const g = this.grid, w = this.gw, c = j * w + i;
      if (g[c - 1] !== CLS.lawn || g[c + 1] !== CLS.lawn || g[c - w] !== CLS.lawn || g[c + w] !== CLS.lawn) continue;
      for (let k = 0; k < per && n < this.grassCap; k++) {
        const x = -SITE.w / 2 + (i + R()) * CELL, z = -SITE.d / 2 + (j + R()) * CELL;
        o.position.set(x, this.groundY(x, z) - 0.01, z); o.rotation.set(0, R() * 6.28, 0); const s = 0.28 + R() * 0.3; o.scale.set(0.7, s, 0.7); o.updateMatrix();
        this.grass.setMatrixAt(n, o.matrix); col.setHSL(0.22 + R() * 0.05, 0.3 + R() * 0.2, 0.6 + R() * 0.3); this.grass.setColorAt(n, col); n++;
      }
    }
    this.grass.count = n; this.grass.instanceMatrix.needsUpdate = true; if (this.grass.instanceColor) this.grass.instanceColor.needsUpdate = true;
  }

  // ---------- water ----------
  initWater() {
    const cv = this.waterCanvas = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * SITE.d / SITE.w);
    this.wctx = cv.getContext('2d'); this.wctx.fillStyle = '#000'; this.wctx.fillRect(0, 0, cv.width, cv.height);
    this.waterTex = new THREE.CanvasTexture(cv);
    const g = new THREE.PlaneGeometry(SITE.w, SITE.d, 1, 1); g.rotateX(-Math.PI / 2);
    const m = new THREE.MeshStandardMaterial({ color: '#2d4a4e', roughness: 0.04, metalness: 0.2, alphaMap: this.waterTex, transparent: true, envMapIntensity: 1.4 });
    m.onBeforeCompile = sh => { sh.uniforms.uTime = this.shared.uTime; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + vec3(sin(vViewPosition.x*3.0+uTime*1.5)*0.03, 0.0, cos(vViewPosition.y*2.6+uTime*1.2)*0.03));'); };
    this.water = new THREE.Mesh(g, m); this.water.position.y = 0.04; this.water.renderOrder = 2; this.scene.add(this.water);
  }
  paintWater(x, z, r, on) {
    const c = this.wctx, sx = this.waterCanvas.width / SITE.w, sz = this.waterCanvas.height / SITE.d;
    c.fillStyle = on ? '#fff' : '#000'; c.beginPath(); c.ellipse((x + SITE.w / 2) * sx, (z + SITE.d / 2) * sz, r * sx * 0.95, r * sz * 0.95, 0, 0, 7); c.fill();
    this.waterTex.needsUpdate = true;
  }
  rebuildWaterHeight() { // keep water at the lowest painted point
    let hi = -1; for (let j = 0; j < this.gd; j++) for (let i = 0; i < this.gw; i++) if (this.grid[j * this.gw + i] === CLS.water) hi = Math.max(hi, this.groundY(-SITE.w / 2 + (i + 0.5) * CELL, -SITE.d / 2 + (j + 0.5) * CELL));
    this.water.position.y = hi + 0.03;
  }

  // ---------- seasons ----------
  setMonth(m) { this.month = m; this.applySeason(); this.emit(); }
  setYear(y) { this.year = y; this.rebuildPlants(); this.emit(); }
  applySeason() {
    const m = this.month;
    const winter = Math.max(0, Math.cos((m - 6.5) / 12 * Math.PI * 2)); // peak Jul
    const dry = Math.max(0, Math.cos((m - 1) / 12 * Math.PI * 2)) ** 3;    // peak Feb
    for (const id in this.species) {
      const sp = this.species[id], s = sp.s;
      const t = sp.mesh.material.userData.tint.value;
      const fc = new THREE.Color(s.foliageColor), wc = new THREE.Color(s.winterColor || s.foliageColor);
      const k = winter * (0.5 + (s.deciduous || 0));
      t.setRGB(1, 1, 1).lerp(new THREE.Color(wc.r / Math.max(0.02, fc.r), wc.g / Math.max(0.02, fc.g), wc.b / Math.max(0.02, fc.b)), Math.min(1, k * 0.9));
      if (sp.fm) sp.fm.visible = inBloom(s, m);
    }
    this.grass.material.userData.tint.value.setRGB(1 + dry * 0.25, 1 - dry * 0.05, 1 - dry * 0.3).multiplyScalar(1 - winter * 0.12);
    this.groundMat.userData.tint.value.setRGB(1 + dry * 0.12, 1, 1 - dry * 0.15);
    // sun height follows the month (southern hemisphere: high in Dec, low in Jun)
    const elev = 0.55 + 0.4 * Math.cos((m - 11.7) / 12 * Math.PI * 2);
    this.sun.position.set(Math.cos(0.9) * 40, 40 * Math.sin(elev) + 6, -Math.sin(0.9) * 40 * Math.cos(elev));
    this.sun.color.set(winter > 0.6 ? '#ffe2bf' : '#fff1dc');
    this.skyMat.uniforms.top.value.set(winter > 0.6 ? '#9fb4c4' : '#86afd0');
  }
  bloomingNow() { return NZ_PLANTS.filter(s => inBloom(s, this.month) && this.plants.some(p => p.id === s.id)); }

  // ---------- stroke helpers ----------
  snapshot() { this.history.push({ grid: this.grid.slice(), plants: this.plants.slice(), img: this.ctx.getImageData(0, 0, this.texW, this.texH), w: this.wctx.getImageData(0, 0, this.waterCanvas.width, this.waterCanvas.height), extra: this.opts.snapshot?.() }); if (this.history.length > 20) this.history.shift(); }
  undo() {
    const h = this.history.pop(); if (!h) return;
    this.grid = h.grid; this.plants = h.plants; this.ctx.putImageData(h.img, 0, 0); this.wctx.putImageData(h.w, 0, 0);
    this.groundTex.needsUpdate = true; this.waterTex.needsUpdate = true; this.opts.restore?.(h.extra);
    this.rebuildAll();
  }
  rebuildAll() { this.rebuildPlants(); this.rebuildGrass(); this.rebuildWaterHeight(); this.emit(); }

  // A brush dab: paints ground class and scatters plants. Deterministic per position.
  dab(tool, x, z, r, opt = {}) {
    const seed = Math.abs(Math.floor(x * 1000) * 31 + Math.floor(z * 1000));
    const R = rng(seed);
    switch (tool) {
      case 'lawn': this.paintClass(x, z, r, CLS.lawn); this.removePlantsNear(x, z, r * 0.9); break;
      case 'gravel': this.paintClass(x, z, r, CLS.gravel); break;
      case 'path': this.paintClass(x, z, r, CLS.path); this.removePlantsNear(x, z, r * 0.9); break;
      case 'water': this.paintClass(x, z, r, CLS.water); this.paintWater(x, z, r, true); this.removePlantsNear(x, z, r * 0.9); break;
      case 'erase': this.paintClass(x, z, r, CLS.existing); this.paintWater(x, z, r, false); this.removePlantsNear(x, z, r); break;
      case 'mix': case 'groundcover': {
        this.paintClass(x, z, r, CLS.bed);
        const mix = opt.mix; if (!mix) break;
        const tries = Math.ceil(r * r * 6);
        for (let k = 0; k < tries; k++) {
          const a = R() * 6.283, d = Math.sqrt(R()) * r * 0.92;
          const id = pickWeighted(mix, R);
          this.addPlant(id, x + Math.cos(a) * d, z + Math.sin(a) * d, Math.floor(R() * 1e6));
        }
        break;
      }
      case 'tree': {
        const id = opt.species; if (!id) break;
        // a tree clears smaller plants from around its trunk, but not other trees
        if (this.plants.some(p => PLANT_MAP[p.id].category === 'trees' && (p.x - x) ** 2 + (p.z - z) ** 2 < 4)) break;
        this.plants = this.plants.filter(p => PLANT_MAP[p.id].category === 'trees' || (p.x - x) ** 2 + (p.z - z) ** 2 > 0.8);
        this.addPlant(id, x, z, Math.floor(R() * 1e6), true);
        this.paintClass(x, z, Math.min(0.9, r * 0.5), CLS.bed);
        break;
      }
    }
  }

  // ---------- area and cost ----------
  areas() { const a = {}; for (const k in CLS) a[k] = 0; const names = Object.keys(CLS); for (let i = 0; i < this.grid.length; i++) { const n = names.find(k => CLS[k] === this.grid[i]); if (n) a[n] += CELL * CELL; } return a; }
  plantRows() {
    const rows = {};
    for (const p of this.plants) { const s = PLANT_MAP[p.id]; rows[p.id] ??= { s, n: 0 }; rows[p.id].n++; }
    return Object.values(rows).sort((a, b) => b.n * b.s.priceNZD - a.n * a.s.priceNZD);
  }
  surfaceRows() {
    const a = this.areas(), out = [];
    const add = (label, m2, surf, note) => { if (m2 < 0.5) return; out.push({ label, m2, rate: surf?.pricePerM2 ?? null, cost: surf ? m2 * surf.pricePerM2 : null, note: note || surf?.name }); };
    add('New lawn', a.lawn, SURF('lawn'));
    add('Planting beds, bark mulch', a.bed, SURF('mulch'));
    add('Gravel', a.gravel, SURF('greywacke'));
    add('Paved path', a.path, SURF('pavers'));
    add('Pond (liner)', a.water, { pricePerM2: 38, name: 'Pond liner rate from priceBook.js' });
    return out;
  }

  // ---------- pointer handling ----------
  bindPointer(getTool) {
    const el = this.renderer.domElement, ray = new THREE.Raycaster(), v = new THREE.Vector2();
    let painting = false, last = null, pid = null, custom = null;
    this.hitFrom = e => { const r = el.getBoundingClientRect(); v.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(v, this.camera); return ray; };
    const hit = e => { const r = el.getBoundingClientRect(); v.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(v, this.camera); const h = ray.intersectObject(this.ground, false)[0]; return h ? h.point : null; };
    el.addEventListener('pointermove', e => {
      const t = getTool(); const p = hit(e);
      this.brushRing.visible = !!(p && t.paints);
      if (p) { this.brushRing.position.set(p.x, p.y + 0.05, p.z); this.brushRing.scale.setScalar(t.radius || 1); }
      if (custom && e.pointerId === pid && p) { custom.onMove?.(p, e); return; }
      if (painting && e.pointerId === pid && p) {
        const step = Math.max(0.25, (t.radius || 1) * (t.spacing || 0.45));
        if (!last) { this.dab(t.id, p.x, p.z, t.radius, t); last = p.clone(); }
        let d = p.distanceTo(last);
        while (d >= step) { last.lerp(p, step / d); this.dab(t.id, last.x, last.z, t.radius, t); d = p.distanceTo(last); }
        this.rebuildPlants();
      }
    });
    el.addEventListener('pointerdown', e => {
      const t = getTool(); if (!t.paints || e.button !== 0 || painting) return;
      const p = hit(e); if (!p) return;
      if (t.onDown) { t.onDown(p, e); if (t.onMove || t.onUp) { custom = t; pid = e.pointerId; } return; }
      painting = true; pid = e.pointerId; this.snapshot(); this.dab(t.id, p.x, p.z, t.radius, t); last = p.clone(); this.rebuildPlants(); this.emit();
    });
    const end = e => { if (custom && e.pointerId === pid) { const t = custom; custom = null; t.onUp?.(hit(e), e); return; } if (!painting || e.pointerId !== pid) return; painting = false; last = null; this.rebuildAll(); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('pointerleave', () => { this.brushRing.visible = false; });
  }

  setPaintMode(on) {
    const c = this.controls;
    c.mouseButtons = on ? { LEFT: null, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE } : { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    c.touches = on ? { ONE: null, TWO: THREE.TOUCH.DOLLY_ROTATE } : { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  }

  loop(t) {
    this.shared.uTime.value = t / 1000;
    this.controls.update();
    this.opts.tick?.(t / 1000);
    this.renderer.render(this.scene, this.camera);
    if (!this.firstFrame) { this.firstFrame = true; document.documentElement.classList.add('ready'); }
    requestAnimationFrame(this.loop);
  }
}

export function pickWeighted(mix, R) {
  let tot = 0; for (const m of mix) tot += m.w; let u = R() * tot;
  for (const m of mix) { u -= m.w; if (u <= 0) return m.id; } return mix[0].id;
}

// Kate's compositions as paint mixes (weights from her species ratios, else by density).
export function mixesFromCompositions() {
  return NZ_COMPOSITIONS.map(c => {
    const list = (c.species || []).map(e => typeof e === 'string' ? { id: e, w: 1 } : { id: e.id || e.speciesId, w: e.weight ?? e.ratio ?? e.w ?? 1 }).filter(e => PLANT_MAP[e.id] && PLANT_MAP[e.id].category !== 'trees');
    return { id: c.id, name: c.name, sub: c.subtitle, mix: list };
  }).filter(m => m.mix.length);
}

export { NZ_MONTHS };
