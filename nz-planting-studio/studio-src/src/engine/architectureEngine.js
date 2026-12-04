// Regenerated from the live studio-v9.2 bundle (see studio-src/README.md).
import { BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, RepeatWrapping, SRGBColorSpace, Shape, ShapeGeometry, Texture, Vector2, Vector3 } from 'three';
import { positionWorld, uniform } from 'three/tsl';
import { createFenestraParallaxMaterial } from '../shaders/tslMaterials.js';
import { finishCoastalHouse } from './coastal-interior.mjs?v=open-slider2';

const ARCH_PRESETS = [{
  id: "coastal_pavilion",
  name: "NZ Coastal Pavilion",
  subtitle: "Board-formed concrete + 3D cedar battens & open glazing",
  footprintM2: 148,
  roofAreaM2: 172,
  nzs3604: "Climate Zone 1 · Exposure C · High Wind"
}, {
  id: "gable_pavilion",
  name: "Aotearoa Gable Pavilion",
  subtitle: "Wide-gable glazed timber & concrete pavilion",
  footprintM2: 265,
  roofAreaM2: 310,
  nzs3604: "Climate Zone 1 · Exposure C · Very High Wind"
}, {
  id: "courtyard_home",
  name: "Courtyard Home",
  subtitle: "L-shape indoor-outdoor pool courtyard",
  footprintM2: 162,
  roofAreaM2: 185,
  nzs3604: "Climate Zone 1 · Exposure B · Medium Wind"
}, {
  id: "none",
  name: "None",
  subtitle: "Pure landscape / Photo Match mode",
  footprintM2: 0,
  roofAreaM2: 0,
  nzs3604: "Site-only mode"
}];
const CLADDING_FINISHES = {
  dark_cedar: {
    name: "Dark Stained Vertical Cedar",
    color: "#3b332d",
    roughness: 0.76,
    metalness: 0.04
  },
  concrete: {
    name: "Board-Formed Concrete",
    color: "#bab7b0",
    roughness: 0.82,
    metalness: 0.02
  },
  weatherboard: {
    name: "White NZ Weatherboard",
    color: "#f2efe9",
    roughness: 0.68,
    metalness: 0.02
  },
  colorsteel: {
    name: "Black Colorsteel Seam",
    color: "#262b30",
    roughness: 0.4,
    metalness: 0.38
  }
};
function makeArchitecturalTexture(type) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (type === "concrete") {
    ctx.fillStyle = "#bcb9b2";
    ctx.fillRect(0, 0, 512, 512);
    const boards = 16;
    const bh = 512 / boards;
    for (let i = 0; i < boards; i++) {
      const shade = 186 + Math.floor(Math.sin(i * 2.1) * 11);
      ctx.fillStyle = `rgb(${shade},${shade - 2},${shade - 6})`;
      ctx.fillRect(0, i * bh, 512, bh - 1.5);
      ctx.fillStyle = "rgba(72,70,65,0.34)";
      ctx.fillRect(0, i * bh + bh - 1.5, 512, 1.5);
      if (i % 4 === 1) {
        for (let hx = 128; hx < 512; hx += 256) {
          ctx.fillStyle = "rgba(58,56,52,0.55)";
          ctx.beginPath();
          ctx.arc(hx, i * bh + bh * 0.5, 5.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    for (let i = 0; i < 1800; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 158 + Math.floor(Math.random() * 56);
      ctx.fillStyle = `rgba(${v},${v},${v - 4},0.16)`;
      ctx.fillRect(x, y, 2, 2);
    }
  } else if (type === "cedar") {
    ctx.fillStyle = "#332a24";
    ctx.fillRect(0, 0, 512, 512);
    const slats = 24;
    const sw = 512 / slats;
    for (let i = 0; i < slats; i++) {
      const v = 54 + Math.floor((Math.sin(i * 3.7) * 0.5 + 0.5) * 20);
      ctx.fillStyle = `rgb(${v + 12},${v + 4},${v - 2})`;
      ctx.fillRect(i * sw + 1, 0, sw - 2, 512);
      ctx.fillStyle = "rgba(18,14,12,0.58)";
      ctx.fillRect(i * sw, 0, 1.8, 512);
    }
  } else if (type === "oak_floor") {
    ctx.fillStyle = "#c89e6c";
    ctx.fillRect(0, 0, 512, 512);
    const planks = 12;
    const ph = 512 / planks;
    for (let i = 0; i < planks; i++) {
      const v = Math.floor((Math.sin(i * 4.3) * 0.5 + 0.5) * 24);
      ctx.fillStyle = `rgb(${194 + v},${150 + Math.floor(v * 0.75)},${102 + Math.floor(v * 0.5)})`;
      ctx.fillRect(0, i * ph + 1, 512, ph - 2);
      ctx.fillStyle = "rgba(90,62,36,0.28)";
      ctx.fillRect(0, i * ph, 512, 1.5);
    }
  } else if (type === "gable_glass") {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "#5a8ab0");
    grad.addColorStop(0.55, "#7da2be");
    grad.addColorStop(1, "#e6b27d");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = "rgba(28,32,36,0.72)";
    ctx.lineWidth = 4;
    for (let x = 0; x <= 512; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(248,252,255,0.48)";
    ctx.lineWidth = 3;
    for (let row = 0; row < 4; row++) {
      const cy = 140 + row * 85;
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 8) {
        const y = cy + Math.sin(x * 0.04 + row) * 26;
        if (x === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    }
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}
class ArchitectureEngine {
  constructor(scene, terrainEngine, surfaceTextures, normalTextures = null) {
    this.scene = scene;
    this.terrainEngine = terrainEngine;
    this.surfaceTextures = surfaceTextures;
    this.normalTextures = normalTextures;
    this.group = new Group();
    this.planUnderlayGroup = new Group();
    this.dxfGroup = new Group();
    this.scene.add(this.group);
    this.scene.add(this.planUnderlayGroup);
    this.scene.add(this.dxfGroup);
    this.presetId = "coastal_pavilion";
    this.claddingId = "dark_cedar";
    this.customFootprintM2 = 0;
    this.customPlanName = "";
    this.texConcrete = makeArchitecturalTexture("concrete");
    this.texCedar = makeArchitecturalTexture("cedar");
    this.texOakFloor = makeArchitecturalTexture("oak_floor");
    this.texGableGlass = makeArchitecturalTexture("gable_glass");
    this.buildPreset(this.presetId);
  }
  _clearGroup(g) {
    while (g.children.length) {
      const c = g.children.pop();
      if (!c.isLight) {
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
  _groundY(x, z) {
    if (this.terrainEngine) {
      return this.terrainEngine.getHeight(x, z);
    } else {
      return 0;
    }
  }
  setVisible(vis) {
    this.group.visible = vis;
    this.dxfGroup.visible = vis;
    this.planUnderlayGroup.visible = vis;
  }
  setCladding(claddingId) {
    this.claddingId = claddingId;
    this.buildPreset(this.presetId);
  }
  buildPreset(presetId) {
    this.presetId = presetId;
    this._clearGroup(this.group);
    if (presetId === "none") {
      return;
    }
    const nTex = this.normalTextures || {};
    const cladSpec = CLADDING_FINISHES[this.claddingId] || CLADDING_FINISHES.dark_cedar;
    const cladNormal = this.claddingId === "dark_cedar" ? nTex.cedar || null : this.claddingId === "concrete" && nTex.concrete || null;
    const cladMat = new MeshStandardMaterial({
      color: cladSpec.color,
      map: this.claddingId === "dark_cedar" ? this.texCedar : this.claddingId === "concrete" ? this.texConcrete : null,
      normalMap: cladNormal,
      normalScale: new Vector2(0.85, 0.85),
      roughness: cladSpec.roughness,
      metalness: cladSpec.metalness
    });
    const concreteMat = new MeshStandardMaterial({
      map: this.texConcrete,
      normalMap: nTex.concrete || null,
      normalScale: new Vector2(0.95, 0.95),
      color: "#a9a59d",
      roughness: 0.84,
      metalness: 0.02
    });
    const fasciaMat = new MeshStandardMaterial({
      color: "#202327",
      roughness: 0.38,
      metalness: 0.45,
      envMapIntensity: 1.15
    });
    const soffitMat = new MeshStandardMaterial({
      color: "#f4f1ea",
      roughness: 0.82,
      metalness: 0.02
    });
    const cedarSoffitMat = new MeshStandardMaterial({
      map: this.texCedar,
      normalMap: nTex.cedar || null,
      normalScale: new Vector2(0.55, 0.55),
      color: "#b67d4f",
      roughness: 0.68,
      metalness: 0.03
    });
    const flashingMat = new MeshStandardMaterial({
      color: "#171a1e",
      roughness: 0.28,
      metalness: 0.68,
      envMapIntensity: 1.35
    });
    const plasterMat = new MeshStandardMaterial({
      color: "#f8f5ef",
      roughness: 0.86,
      metalness: 0.01
    });
    const oakFloorMat = new MeshStandardMaterial({
      map: this.texOakFloor,
      normalMap: nTex.kwila || null,
      normalScale: new Vector2(0.35, 0.35),
      roughness: 0.46,
      metalness: 0.04
    });
    const battenMat = new MeshStandardMaterial({
      color: this.claddingId === "weatherboard" ? "#edeae2" : this.claddingId === "concrete" ? "#adaaa2" : "#4a382c",
      normalMap: nTex.cedar || null,
      normalScale: new Vector2(0.55, 0.55),
      roughness: 0.72,
      metalness: 0.03
    });
    const mullionMat = new MeshStandardMaterial({
      color: "#1b1d20",
      roughness: 0.32,
      metalness: 0.62,
      envMapIntensity: 1.2
    });
    const lowIronGlassMat = new MeshPhysicalMaterial({
      color: "#14222a",
      roughness: 0.02,
      metalness: 0.14,
      reflectivity: 0.98,
      envMapIntensity: 1.45,
      transparent: true,
      opacity: 0.34,
      side: DoubleSide
    });
    const balustradeGlassMat = new MeshPhysicalMaterial({
      color: "#9fd4e8",
      roughness: 0.04,
      metalness: 0.1,
      reflectivity: 0.92,
      envMapIntensity: 0.75,
      transparent: true,
      opacity: 0.18,
      side: DoubleSide
    });
    const spigotMat = new MeshStandardMaterial({
      color: "#d8dfe5",
      roughness: 0.16,
      metalness: 0.92,
      envMapIntensity: 1.45
    });
    const downlightMat = new MeshStandardMaterial({
      color: "#fff4dc",
      emissive: new Color("#ffdfaa"),
      emissiveIntensity: 1.8,
      roughness: 0.2
    });
    const deckMat = new MeshStandardMaterial({
      map: this.surfaceTextures?.kwila || null,
      normalMap: nTex.kwila || null,
      normalScale: new Vector2(0.85, 0.85),
      color: "#b0a394",
      roughness: 0.64,
      metalness: 0.03
    });
    if (presetId === "coastal_pavilion") {
      const gy = this._groundY(-5.5, -10.2);
      const foundMat = new MeshStandardMaterial({
        color: "#3b3e42",
        normalMap: nTex.concrete || null,
        normalScale: new Vector2(0.5, 0.5),
        roughness: 0.9
      });
      const foundation = new Mesh(new BoxGeometry(15.2, 2.8, 5.4), foundMat);
      foundation.position.set(-5.5, gy - 1.32, -10.2);
      foundation.receiveShadow = true;
      this.group.add(foundation);
      const wingW = 5.8;
      const wingH = 3;
      const wingD = 4.4;
      const wingX = -9.9;
      const wingZ = -10.5;
      const leftWing = new Mesh(new BoxGeometry(wingW, wingH, wingD), cladMat);
      leftWing.position.set(wingX, gy + 1.55, wingZ);
      leftWing.castShadow = true;
      leftWing.receiveShadow = true;
      this.group.add(leftWing);
      const battenGeo = new BoxGeometry(0.055, wingH - 0.14, 0.065);
      const frontBattenCount = 26;
      for (let i = 0; i < frontBattenCount; i++) {
        const bx = wingX - wingW * 0.48 + i / (frontBattenCount - 1) * (wingW * 0.96);
        const fin = new Mesh(battenGeo, battenMat);
        fin.position.set(bx, gy + 1.55, wingZ + wingD * 0.5 + 0.03);
        fin.castShadow = true;
        fin.receiveShadow = true;
        this.group.add(fin);
      }
      const fenestraMat = createFenestraParallaxMaterial();
      const bedGlass = new Mesh(new PlaneGeometry(1.55, 2.15), fenestraMat);
      bedGlass.position.set(wingX - 1.1, gy + 1.55, wingZ + wingD * 0.5 + 0.078);
      this.group.add(bedGlass);
      const bedFrame = new Mesh(new BoxGeometry(1.65, 2.25, 0.08), mullionMat);
      bedFrame.position.set(wingX - 1.1, gy + 1.55, wingZ + wingD * 0.5 + 0.03);
      this.group.add(bedFrame);
      const chimX = -6;
      const chimZ = -10.1;
      const chimneyBase = new Mesh(new BoxGeometry(3.2, 3.32, 3.6), concreteMat);
      chimneyBase.position.set(chimX, gy + 1.71, chimZ);
      chimneyBase.castShadow = true;
      chimneyBase.receiveShadow = true;
      this.group.add(chimneyBase);
      const reveal = new Mesh(new BoxGeometry(2.52, 0.12, 1.32), fasciaMat);
      reveal.position.set(chimX, gy + 3.42, -10.399999999999999);
      this.group.add(reveal);
      const chimneyTop = new Mesh(new BoxGeometry(2.64, 1.55, 1.44), concreteMat);
      chimneyTop.position.set(chimX, gy + 4.24, -10.399999999999999);
      chimneyTop.castShadow = true;
      chimneyTop.receiveShadow = true;
      this.group.add(chimneyTop);
      const flue = new Mesh(new CylinderGeometry(0.15, 0.15, 0.98, 16), fasciaMat);
      flue.position.set(chimX, gy + 5.38, -10.399999999999999);
      flue.castShadow = true;
      this.group.add(flue);
      const flueCap = new Mesh(new CylinderGeometry(0.24, 0.24, 0.05, 16), fasciaMat);
      flueCap.position.set(chimX, gy + 5.88, -10.399999999999999);
      this.group.add(flueCap);
      const livX = -1.7000000000000002;
      const livZ = -10.299999999999999;
      const livW = 7.2;
      const livH = 3.1;
      const livD = 4.8;
      const wallT = 0.24;
      const backWallExt = new Mesh(new BoxGeometry(livW, livH, wallT), cladMat);
      backWallExt.position.set(livX, gy + 1.6, livZ - livD * 0.5 + wallT * 0.5);
      backWallExt.castShadow = true;
      backWallExt.receiveShadow = true;
      this.group.add(backWallExt);
      const rightWallExt = new Mesh(new BoxGeometry(wallT, livH, livD), cladMat);
      rightWallExt.position.set(livX + livW * 0.5 - wallT * 0.5, gy + 1.6, livZ);
      rightWallExt.castShadow = true;
      rightWallExt.receiveShadow = true;
      this.group.add(rightWallExt);
      const backPlaster = new Mesh(new PlaneGeometry(livW - 0.5, livH - 0.2), plasterMat);
      backPlaster.position.set(livX, gy + 1.6, livZ - livD * 0.5 + wallT + 0.02);
      backPlaster.receiveShadow = true;
      this.group.add(backPlaster);
      const rightPlaster = new Mesh(new PlaneGeometry(livD - 0.3, livH - 0.2), plasterMat);
      rightPlaster.rotation.y = -Math.PI * 0.5;
      rightPlaster.position.set(livX + livW * 0.5 - wallT - 0.02, gy + 1.6, livZ);
      this.group.add(rightPlaster);
      const ceilingPlaster = new Mesh(new PlaneGeometry(livW - 0.3, livD - 0.2), soffitMat);
      ceilingPlaster.rotation.x = Math.PI * 0.5;
      ceilingPlaster.position.set(livX, gy + 3.04, livZ);
      this.group.add(ceilingPlaster);
      const oakFloor = new Mesh(new BoxGeometry(livW - 0.25, 0.16, livD - 0.15), oakFloorMat);
      oakFloor.position.set(livX, gy + 0.12, livZ);
      oakFloor.receiveShadow = true;
      this.group.add(oakFloor);
      const sofaMat = new MeshStandardMaterial({
        color: "#e6dfd5",
        roughness: 0.9
      });
      const sofaBase = new Mesh(new BoxGeometry(2.5, 0.42, 0.95), sofaMat);
      sofaBase.position.set(livX - 1.1, gy + 0.42, livZ - 0.65);
      sofaBase.castShadow = true;
      sofaBase.receiveShadow = true;
      this.group.add(sofaBase);
      const sofaBack = new Mesh(new BoxGeometry(2.5, 0.48, 0.22), sofaMat);
      sofaBack.position.set(livX - 1.1, gy + 0.72, livZ - 1.02);
      this.group.add(sofaBack);
      const tableTop = new Mesh(new BoxGeometry(1.9, 0.07, 0.92), oakFloorMat);
      tableTop.position.set(livX + 1.65, gy + 0.92, livZ - 0.25);
      tableTop.castShadow = true;
      this.group.add(tableTop);
      const rugMat = new MeshStandardMaterial({
        color: "#ddd4c8",
        roughness: 0.95
      });
      const woolRug = new Mesh(new BoxGeometry(3.1, 0.025, 2.2), rugMat);
      woolRug.position.set(livX - 1, gy + 0.215, livZ + 0.35);
      woolRug.receiveShadow = true;
      this.group.add(woolRug);
      const coffeeTable = new Mesh(new CylinderGeometry(0.55, 0.52, 0.34, 20), oakFloorMat);
      coffeeTable.position.set(livX - 1, gy + 0.39, livZ + 0.55);
      coffeeTable.castShadow = true;
      coffeeTable.receiveShadow = true;
      this.group.add(coffeeTable);
      const drapeMat = new MeshStandardMaterial({
        color: "#f3eee6",
        roughness: 0.92,
        transparent: true,
        opacity: 0.86
      });
      const leftDrape = new Mesh(new BoxGeometry(0.55, 2.78, 0.12), drapeMat);
      leftDrape.position.set(livX - 2.15, gy + 1.62, livZ + livD * 0.5 - 0.24);
      this.group.add(leftDrape);
      const rightDrape = new Mesh(new BoxGeometry(0.55, 2.78, 0.12), drapeMat);
      rightDrape.position.set(livX + 3.05, gy + 1.62, livZ + livD * 0.5 - 0.24);
      this.group.add(rightDrape);
      const interiorLight = new PointLight(16764808, 4.2, 11.5, 1.35);
      interiorLight.position.set(livX, gy + 2.65, livZ + 0.1);
      this.group.add(interiorLight);
      const puckGeo = new CylinderGeometry(0.08, 0.08, 0.02, 12);
      for (const lx of [-2.1, 0, 2.1]) {
        const puck = new Mesh(puckGeo, downlightMat);
        puck.position.set(livX + lx, gy + 3.02, livZ - 0.35);
        this.group.add(puck);
      }
      const sliderW = 5.75;
      const sliderH = 2.84;
      const sliderZ = livZ + livD * 0.5 - 0.08;
      const frontGlass = new Mesh(new PlaneGeometry(sliderW, sliderH), lowIronGlassMat);
      frontGlass.position.set(livX + 0.42, gy + 1.62, sliderZ);
      this.group.add(frontGlass);
      const trackGeo = new BoxGeometry(sliderW + 0.1, 0.07, 0.11);
      const topTrack = new Mesh(trackGeo, mullionMat);
      topTrack.position.set(livX + 0.42, gy + 3.04, sliderZ);
      this.group.add(topTrack);
      const botTrack = new Mesh(trackGeo, mullionMat);
      botTrack.position.set(livX + 0.42, gy + 0.21, sliderZ);
      this.group.add(botTrack);
      const mullionGeo = new BoxGeometry(0.055, sliderH + 0.06, 0.09);
      const startMx = livX + 0.42 - sliderW * 0.5;
      for (let mx = startMx; mx <= livX + 0.42 + sliderW * 0.5 + 0.05; mx += 1.45) {
        const m = new Mesh(mullionGeo, mullionMat);
        m.position.set(Math.min(mx, livX + 0.42 + sliderW * 0.5), gy + 1.62, sliderZ);
        m.castShadow = true;
        this.group.add(m);
      }
      const endM = new Mesh(mullionGeo, mullionMat);
      endM.position.set(livX + 0.42 + sliderW * 0.5, gy + 1.62, sliderZ);
      this.group.add(endM);
      const roofW = 11.8;
      const roofD = 6.4;
      const roofX = -3.5;
      const roofZ = -9.75;
      const roofFascia = new Mesh(new BoxGeometry(roofW, 0.34, roofD), fasciaMat);
      roofFascia.position.set(roofX, gy + 3.36, roofZ);
      roofFascia.castShadow = true;
      roofFascia.receiveShadow = true;
      this.group.add(roofFascia);
      const frontFlash = new Mesh(new BoxGeometry(roofW + 0.08, 0.065, 0.08), flashingMat);
      frontFlash.position.set(roofX, gy + 3.53, roofZ + roofD * 0.5 + 0.01);
      this.group.add(frontFlash);
      const backFlash = new Mesh(new BoxGeometry(roofW + 0.08, 0.065, 0.08), flashingMat);
      backFlash.position.set(roofX, gy + 3.53, roofZ - roofD * 0.5 - 0.01);
      this.group.add(backFlash);
      const rightFlash = new Mesh(new BoxGeometry(0.08, 0.065, roofD + 0.08), flashingMat);
      rightFlash.position.set(roofX + roofW * 0.5 + 0.01, gy + 3.53, roofZ);
      this.group.add(rightFlash);
      const mainRibGeo = new BoxGeometry(0.032, 0.048, roofD - 0.14);
      for (let rx = roofX - roofW * 0.48; rx <= roofX + roofW * 0.48 + 0.01; rx += 0.44) {
        const rib = new Mesh(mainRibGeo, flashingMat);
        rib.position.set(rx, gy + 3.555, roofZ);
        rib.castShadow = true;
        rib.receiveShadow = true;
        this.group.add(rib);
      }
      const roofSoffit = new Mesh(new BoxGeometry(roofW - 0.2, 0.05, roofD - 0.2), cedarSoffitMat);
      roofSoffit.position.set(roofX, gy + 3.17, roofZ);
      this.group.add(roofSoffit);
      for (let i = 0; i < 6; i++) {
        const ex = roofX - roofW * 0.42 + i / 5 * (roofW * 0.84);
        const dl = new Mesh(puckGeo, downlightMat);
        dl.position.set(ex, gy + 3.14, roofZ + roofD * 0.5 - 0.55);
        this.group.add(dl);
      }
      const leftRoof = new Mesh(new BoxGeometry(6.2, 0.28, 4.9), fasciaMat);
      leftRoof.position.set(wingX, gy + 3.18, wingZ + 0.05);
      leftRoof.castShadow = true;
      leftRoof.receiveShadow = true;
      this.group.add(leftRoof);
      const leftFlash = new Mesh(new BoxGeometry(6.28, 0.055, 0.07), flashingMat);
      leftFlash.position.set(wingX, gy + 3.33, wingZ + 0.05 + 2.46);
      this.group.add(leftFlash);
      const leftRibGeo = new BoxGeometry(0.03, 0.044, 4.78);
      for (let rx = wingX - 2.95; rx <= wingX + 2.96; rx += 0.44) {
        const rib = new Mesh(leftRibGeo, flashingMat);
        rib.position.set(rx, gy + 3.345, wingZ + 0.05);
        rib.castShadow = true;
        rib.receiveShadow = true;
        this.group.add(rib);
      }
      const leftSoffit = new Mesh(new BoxGeometry(6, 0.04, 4.7), cedarSoffitMat);
      leftSoffit.position.set(wingX, gy + 3.03, wingZ + 0.05);
      this.group.add(leftSoffit);
      const addDownpipe = (dx, dz, topH) => {
        const pipe = new Mesh(new CylinderGeometry(0.042, 0.042, topH, 12), flashingMat);
        pipe.position.set(dx, gy + topH * 0.5, dz);
        pipe.castShadow = true;
        this.group.add(pipe);
        const elbow = new Mesh(new BoxGeometry(0.11, 0.11, 0.24), flashingMat);
        elbow.position.set(dx, gy + topH - 0.08, dz + 0.09);
        this.group.add(elbow);
      };
      addDownpipe(wingX - wingW * 0.5 - 0.06, wingZ + wingD * 0.5 - 0.18, 3.06);
      addDownpipe(livX + livW * 0.5 + 0.06, livZ + livD * 0.5 - 0.22, 3.22);
      const sconceLensMat = new MeshStandardMaterial({
        color: "#ffe3b3",
        emissive: new Color("#ffbe66"),
        emissiveIntensity: 2.6,
        roughness: 0.2
      });
      for (const sx of [wingX + 0.45, wingX + 2.15]) {
        const sz = wingZ + wingD * 0.5 + 0.1;
        const body = new Mesh(new CylinderGeometry(0.048, 0.048, 0.26, 14), flashingMat);
        body.position.set(sx, gy + 1.88, sz);
        body.castShadow = true;
        this.group.add(body);
        const topLens = new Mesh(new CylinderGeometry(0.042, 0.042, 0.03, 12), sconceLensMat);
        topLens.position.set(sx, gy + 2.02, sz);
        this.group.add(topLens);
        const botLens = new Mesh(new CylinderGeometry(0.042, 0.042, 0.03, 12), sconceLensMat);
        botLens.position.set(sx, gy + 1.74, sz);
        this.group.add(botLens);
        const sconceLight = new PointLight(16764808, 1.9, 5.2, 1.6);
        sconceLight.position.set(sx, gy + 1.88, sz + 0.18);
        this.group.add(sconceLight);
      }
      const deckW = 9.8;
      const deckD = 3.2;
      const deckX = -2.9;
      const deckZ = -6.6;
      const deck = new Mesh(new BoxGeometry(deckW, 0.22, deckD), deckMat);
      deck.position.set(deckX, gy + 0.14, deckZ);
      deck.castShadow = true;
      deck.receiveShadow = true;
      this.group.add(deck);
      const stepTread = new Mesh(new BoxGeometry(deckW - 0.4, 0.11, 0.52), deckMat);
      stepTread.position.set(deckX, gy + 0.01, deckZ + deckD * 0.5 + 0.24);
      stepTread.castShadow = true;
      stepTread.receiveShadow = true;
      this.group.add(stepTread);
      const balX = deckX + deckW * 0.5 - 0.08;
      const balGlass = new Mesh(new BoxGeometry(0.016, 1.05, deckD - 0.2), balustradeGlassMat);
      balGlass.position.set(balX, gy + 0.78, deckZ);
      this.group.add(balGlass);
      for (const sz of [-1.1, 0, 1.1]) {
        const sp = new Mesh(new BoxGeometry(0.05, 0.16, 0.05), spigotMat);
        sp.position.set(balX, gy + 0.3, deckZ + sz);
        this.group.add(sp);
      }
      const teakMat = new MeshStandardMaterial({
        color: "#8f633d",
        normalMap: nTex.kwila || null,
        normalScale: new Vector2(0.35, 0.35),
        roughness: 0.62,
        metalness: 0.03
      });
      const linenMat = new MeshStandardMaterial({
        color: "#efeae0",
        roughness: 0.92,
        metalness: 0
      });
      const buildLounger = (lx, lz, rotY) => {
        const lg = new Group();
        const frame = new Mesh(new BoxGeometry(0.76, 0.06, 1.95), teakMat);
        frame.position.set(0, 0.26, 0);
        frame.castShadow = true;
        frame.receiveShadow = true;
        lg.add(frame);
        for (const [fx, fz] of [[-0.33, -0.82], [0.33, -0.82], [-0.33, 0.82], [0.33, 0.82]]) {
          const leg = new Mesh(new BoxGeometry(0.055, 0.25, 0.055), teakMat);
          leg.position.set(fx, 0.125, fz);
          leg.castShadow = true;
          lg.add(leg);
        }
        const seatPad = new Mesh(new BoxGeometry(0.7, 0.085, 1.24), linenMat);
        seatPad.position.set(0, 0.33, 0.32);
        seatPad.castShadow = true;
        seatPad.receiveShadow = true;
        lg.add(seatPad);
        const backPivot = new Group();
        backPivot.position.set(0, 0.29, -0.3);
        backPivot.rotation.x = 0.56;
        const backFrame = new Mesh(new BoxGeometry(0.72, 0.045, 0.68), teakMat);
        backFrame.position.set(0, 0.02, -0.34);
        backFrame.castShadow = true;
        backPivot.add(backFrame);
        const backPad = new Mesh(new BoxGeometry(0.68, 0.08, 0.66), linenMat);
        backPad.position.set(0, 0.075, -0.34);
        backPad.castShadow = true;
        backPad.receiveShadow = true;
        backPivot.add(backPad);
        const pillow = new Mesh(new BoxGeometry(0.46, 0.09, 0.2), linenMat);
        pillow.position.set(0, 0.135, -0.52);
        pillow.castShadow = true;
        backPivot.add(pillow);
        lg.add(backPivot);
        lg.position.set(lx, gy + 0.25, lz);
        lg.rotation.y = rotY;
        this.group.add(lg);
      };
      const deckTopZ = deckZ + 0.12;
      buildLounger(deckX + 1.55, deckTopZ, 0.08);
      buildLounger(deckX + 3.15, deckTopZ, -0.05);
      const sideTable = new Group();
      const tblTop = new Mesh(new BoxGeometry(0.5, 0.04, 0.5), teakMat);
      tblTop.position.set(0, 0.3, 0);
      tblTop.castShadow = true;
      tblTop.receiveShadow = true;
      sideTable.add(tblTop);
      for (const [tx, tz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) {
        const leg = new Mesh(new BoxGeometry(0.045, 0.29, 0.045), teakMat);
        leg.position.set(tx, 0.145, tz);
        leg.castShadow = true;
        sideTable.add(leg);
      }
      sideTable.position.set(deckX + 2.35, gy + 0.25, deckTopZ - 0.18);
      this.group.add(sideTable);
      const ir_ = new MeshStandardMaterial({
        color: "#25282c",
        roughness: 0.62,
        metalness: 0.34,
        envMapIntensity: 0.9
      });
      const Nn_ = new MeshStandardMaterial({
        color: "#8f4424",
        roughness: 0.78,
        metalness: 0.28,
        envMapIntensity: 0.85
      });
      const tc_ = new MeshStandardMaterial({
        color: "#2a1f18",
        roughness: 0.96,
        metalness: 0
      });
      const Bn_ = new MeshStandardMaterial({
        color: "#466a2e",
        roughness: 0.74,
        metalness: 0,
        side: DoubleSide
      });
      const sc_ = new MeshStandardMaterial({
        color: "#a86e34",
        roughness: 0.8,
        metalness: 0,
        side: DoubleSide
      });
      const Ko_ = (Fe_, $e_, ft_, Gt_, vs_, $s_, Qn_ = "flax") => {
        const pn_ = new Group();
        const Ls_ = 0.045;
        const Dr_ = new Mesh(new BoxGeometry(ft_ - 0.08, 0.04, Gt_ - 0.08), flashingMat);
        Dr_.position.y = 0.02;
        pn_.add(Dr_);
        const Ao_ = new Mesh(new BoxGeometry(ft_, vs_ - 0.04, Gt_), $s_);
        Ao_.position.y = 0.04 + (vs_ - 0.04) * 0.5;
        Ao_.castShadow = true;
        Ao_.receiveShadow = true;
        pn_.add(Ao_);
        const Zo_ = new Mesh(new BoxGeometry(ft_ + 0.02, 0.032, Ls_), $s_);
        Zo_.position.set(0, vs_ + 0.012, Gt_ * 0.5 - Ls_ * 0.45);
        const qi_ = new Mesh(new BoxGeometry(ft_ + 0.02, 0.032, Ls_), $s_);
        qi_.position.set(0, vs_ + 0.012, -Gt_ * 0.5 + Ls_ * 0.45);
        const nc_ = new Mesh(new BoxGeometry(Ls_, 0.032, Gt_ - Ls_ * 1.4), $s_);
        nc_.position.set(-ft_ * 0.5 + Ls_ * 0.45, vs_ + 0.012, 0);
        const ic_ = new Mesh(new BoxGeometry(Ls_, 0.032, Gt_ - Ls_ * 1.4), $s_);
        ic_.position.set(ft_ * 0.5 - Ls_ * 0.45, vs_ + 0.012, 0);
        pn_.add(Zo_, qi_, nc_, ic_);
        const Ia_ = new Mesh(new BoxGeometry(ft_ - Ls_ * 2.1, 0.04, Gt_ - Ls_ * 2.1), tc_);
        Ia_.position.y = vs_ - 0.015;
        Ia_.receiveShadow = true;
        pn_.add(Ia_);
        const rc_ = (Jo_, Ir_, Vr_) => {
          const rr_ = new BufferGeometry();
          const N_ = 4;
          const D_ = [];
          const Q_ = [];
          for (let re_ = 0; re_ <= N_; re_++) {
            const se_ = re_ / N_;
            const Be_ = Math.sin(se_ * Math.PI * 0.55) * Jo_ * (1 - Vr_ * 0.25 * se_);
            const lt_ = Math.pow(se_, 1.35) * Jo_ * Vr_;
            const ot_ = Ir_ * 0.5 * (1 - se_ * 0.88);
            const gt_ = Ir_ * 0.16 * (1 - se_);
            D_.push(-ot_, Be_ + gt_, lt_, 0, Be_, lt_, ot_, Be_ + gt_, lt_);
          }
          for (let re_ = 0; re_ < N_; re_++) {
            const se_ = re_ * 3;
            const Be_ = (re_ + 1) * 3;
            Q_.push(se_, se_ + 1, Be_, se_ + 1, Be_ + 1, Be_);
            Q_.push(se_ + 1, se_ + 2, Be_ + 1, se_ + 2, Be_ + 2, Be_ + 1);
          }
          rr_.setAttribute("position", new Float32BufferAttribute(D_, 3));
          rr_.setIndex(Q_);
          rr_.computeVertexNormals();
          return rr_;
        };
        const Wu_ = rc_(0.56, 0.055, 0.58);
        const ju_ = rc_(0.42, 0.022, 0.92);
        (ft_ > 1.1 ? [-ft_ * 0.28, 0, ft_ * 0.28] : [0]).forEach((Jo_, Ir_) => {
          const Vr_ = Qn_ === "tussock" || Qn_ === "mixed" && Ir_ !== 1;
          const rr_ = Vr_ ? 22 : 14;
          const N_ = Vr_ ? ju_ : Wu_;
          const D_ = Vr_ ? sc_ : Bn_;
          for (let Q_ = 0; Q_ < rr_; Q_++) {
            const re_ = Q_ / rr_ * Math.PI * 2 + Ir_ * 0.7;
            const se_ = new Mesh(N_, D_);
            se_.position.set(Jo_ + Math.cos(re_) * 0.04, vs_ - 0.01, Math.sin(re_) * 0.04);
            se_.rotation.y = re_;
            se_.rotation.x = 0.12 + Q_ % 3 * 0.16;
            se_.scale.setScalar(0.84 + Q_ % 4 * 0.08);
            se_.castShadow = true;
            pn_.add(se_);
          }
        });
        pn_.position.set(Fe_, gy + 0.25, $e_);
        this.group.add(pn_);
      };
      Ko_(deckX - 3.35, deckZ + deckD * 0.5 - 0.36, 1.65, 0.46, 0.44, ir_, "mixed");
      Ko_(deckX + 4.25, deckZ + deckD * 0.5 - 0.44, 0.66, 0.66, 0.48, Nn_, "flax");
      Ko_(deckX - 4.35, deckZ - 0.85, 0.62, 0.62, 0.42, ir_, "tussock");
      finishCoastalHouse({
        Mesh: Mesh,
        Box: BoxGeometry,
        Plane: PlaneGeometry,
        Cylinder: CylinderGeometry,
        Material: MeshStandardMaterial,
        Attribute: Float32BufferAttribute,
        positionWorld: positionWorld,
        uniform: uniform
      }, this, {
        ground: gy,
        wing: leftWing,
        chimney: chimneyBase,
        floor: oakFloor,
        roof: roofFascia,
        soffit: roofSoffit,
        ceiling: ceilingPlaster,
        glass: frontGlass,
        rug: woolRug,
        sofa: sofaBase,
        back: sofaBack,
        table: tableTop,
        drum: coffeeTable,
        curtains: [leftDrape, rightDrape],
        backWall: backPlaster,
        endWall: rightPlaster,
        bedroomWindow: bedGlass,
        windowBack: bedFrame,
        stack: chimneyTop
      });
    } else if (presetId === "gable_pavilion") {
      const gy = this._groundY(-1.5, -10.8);
      const w = 18;
      const ridgeH = 5.4;
      const eaveH = 1.6;
      const depth2 = 9.5;
      const shape = new Shape();
      shape.moveTo(-w * 0.5, 0);
      shape.lineTo(w * 0.5, 0);
      shape.lineTo(w * 0.5, eaveH);
      shape.lineTo(0, ridgeH);
      shape.lineTo(-w * 0.5, eaveH);
      shape.closePath();
      const bodyGeom = new ExtrudeGeometry(shape, {
        depth: depth2,
        bevelEnabled: false
      });
      bodyGeom.translate(0, 0, -depth2 * 0.5);
      const body = new Mesh(bodyGeom, cladMat);
      body.position.set(-1.5, gy, -10.8);
      body.castShadow = true;
      body.receiveShadow = true;
      this.group.add(body);
      const roofShape = new Shape();
      roofShape.moveTo(-w * 0.54, eaveH - 0.15);
      roofShape.lineTo(0, ridgeH + 0.35);
      roofShape.lineTo(w * 0.54, eaveH - 0.15);
      roofShape.lineTo(w * 0.54, eaveH + 0.22);
      roofShape.lineTo(0, ridgeH + 0.72);
      roofShape.lineTo(-w * 0.54, eaveH + 0.22);
      roofShape.closePath();
      const roofGeom = new ExtrudeGeometry(roofShape, {
        depth: depth2 + 1.4,
        bevelEnabled: false
      });
      roofGeom.translate(0, 0, -5.45);
      const roofMesh = new Mesh(roofGeom, fasciaMat);
      roofMesh.position.set(-1.5, gy, -10.8);
      roofMesh.castShadow = true;
      this.group.add(roofMesh);
      const facadeMat = new MeshStandardMaterial({
        map: this.texGableGlass,
        roughness: 0.1,
        metalness: 0.28,
        envMapIntensity: 1.45,
        emissive: new Color("#6b4d2e"),
        emissiveIntensity: 0.22
      });
      const facadeGeom = new ShapeGeometry(shape);
      const facade = new Mesh(facadeGeom, facadeMat);
      facade.position.set(-1.5, gy + 0.02, -10.8 + depth2 * 0.5 + 0.04);
      this.group.add(facade);
      const plinth = new Mesh(new BoxGeometry(w, 2.6, depth2), new MeshStandardMaterial({
        color: "#3b3e42",
        normalMap: nTex.concrete || null,
        normalScale: new Vector2(0.6, 0.6),
        roughness: 0.9
      }));
      plinth.position.set(-1.5, gy - 1.3, -10.8);
      this.group.add(plinth);
    } else if (presetId === "courtyard_home") {
      const gy = this._groundY(-6, -9.5);
      const wingA = new Mesh(new BoxGeometry(12.5, 3.1, 4.6), cladMat);
      wingA.position.set(-4, gy + 1.55, -9.5);
      wingA.castShadow = true;
      wingA.receiveShadow = true;
      this.group.add(wingA);
      const wingB = new Mesh(new BoxGeometry(4.6, 3.1, 8.8), cladMat);
      wingB.position.set(-8, gy + 1.55, -5.1);
      wingB.castShadow = true;
      wingB.receiveShadow = true;
      this.group.add(wingB);
      const roofA = new Mesh(new BoxGeometry(13.2, 0.32, 5.2), fasciaMat);
      roofA.position.set(-4, gy + 3.24, -9.4);
      roofA.castShadow = true;
      this.group.add(roofA);
      const roofB = new Mesh(new BoxGeometry(5.2, 0.32, 9.4), fasciaMat);
      roofB.position.set(-8, gy + 3.24, -5.1);
      roofB.castShadow = true;
      this.group.add(roofB);
      const glassA = new Mesh(new PlaneGeometry(7.2, 2.5), lowIronGlassMat);
      glassA.position.set(-2.8, gy + 1.4, -7.16);
      this.group.add(glassA);
      const deck = new Mesh(new BoxGeometry(8, 0.2, 3), deckMat);
      deck.position.set(-2.8, gy + 0.1, -5.8);
      deck.receiveShadow = true;
      this.group.add(deck);
    }
  }
  importDXFFloorPlan(dxfText, filename = "floor-plan.dxf") {
    this._clearGroup(this.dxfGroup);
    const lines = dxfText.split(/\r?\n/).map(s2 => s2.trim());
    const segments = [];
    for (let i = 0; i < lines.length - 1; i++) {
      if (lines[i] === "0" && lines[i + 1] === "LINE") {
        let x1 = 0;
        let y1 = 0;
        let x2 = 0;
        let y2 = 0;
        let j = i + 2;
        while (j < lines.length - 1 && lines[j] !== "0") {
          const code = lines[j];
          const val = parseFloat(lines[j + 1]);
          if (code === "10") {
            x1 = val;
          } else if (code === "20") {
            y1 = val;
          } else if (code === "11") {
            x2 = val;
          } else if (code === "21") {
            y2 = val;
          }
          j += 2;
        }
        if (Math.hypot(x2 - x1, y2 - y1) > 0.001) {
          segments.push([x1, y1, x2, y2]);
        }
      } else if (lines[i] === "0" && lines[i + 1] === "LWPOLYLINE") {
        const pts = [];
        let closed = false;
        let curX = null;
        let j = i + 2;
        while (j < lines.length - 1 && lines[j] !== "0") {
          const code = lines[j];
          const val = parseFloat(lines[j + 1]);
          if (code === "70" && Math.round(val) & 1) {
            closed = true;
          } else if (code === "10") {
            curX = val;
          } else if (code === "20" && curX !== null) {
            pts.push([curX, val]);
            curX = null;
          }
          j += 2;
        }
        for (let k = 0; k < pts.length - 1; k++) {
          segments.push([pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]]);
        }
        if (closed && pts.length > 2) {
          segments.push([pts[pts.length - 1][0], pts[pts.length - 1][1], pts[0][0], pts[0][1]]);
        }
      }
    }
    if (segments.length === 0) {
      throw new Error("No LINE or LWPOLYLINE walls found in DXF");
    }
    let minX = 1000000000;
    let maxX = -1000000000;
    let minY = 1000000000;
    let maxY = -1000000000;
    for (const [x1, y1, x2, y2] of segments) {
      minX = Math.min(minX, x1, x2);
      maxX = Math.max(maxX, x1, x2);
      minY = Math.min(minY, y1, y2);
      maxY = Math.max(maxY, y1, y2);
    }
    const rawSpan = Math.max(maxX - minX, maxY - minY, 1);
    const unitScale = rawSpan > 180 ? 0.001 : 1;
    const fitScale = rawSpan * unitScale > 26 ? 22 / (rawSpan * unitScale) : 1;
    const s = unitScale * fitScale;
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const wallMat = new MeshStandardMaterial({
      color: "#e5e3dc",
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      opacity: 0.88
    });
    const linePts = [];
    const maxWalls = Math.min(segments.length, 450);
    for (let i = 0; i < maxWalls; i++) {
      const [x1, y1, x2, y2] = segments[i];
      const ax = (x1 - cx) * s;
      const az = -(y1 - cy) * s - 6;
      const bx = (x2 - cx) * s;
      const bz = -(y2 - cy) * s - 6;
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.25 || len > 32) {
        continue;
      }
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      const gy = this._groundY(mx, mz);
      linePts.push(new Vector3(ax, gy + 0.06, az), new Vector3(bx, gy + 0.06, bz));
      const wall = new Mesh(new BoxGeometry(len, 2.7, 0.14), wallMat);
      wall.position.set(mx, gy + 1.35, mz);
      wall.rotation.y = -Math.atan2(bz - az, bx - ax);
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.dxfGroup.add(wall);
    }
    if (linePts.length > 0) {
      const lGeom = new BufferGeometry().setFromPoints(linePts);
      this.dxfGroup.add(new LineSegments(lGeom, new LineBasicMaterial({
        color: 3718648
      })));
    }
    this.customFootprintM2 = Math.min(600, (maxX - minX) * s * (maxY - minY) * s * 0.65);
    this.customPlanName = filename;
    this.buildPreset("none");
    return {
      wallCount: maxWalls,
      footprintM2: this.customFootprintM2
    };
  }
  importPlanImage(dataUrl, filename = "floor-plan.png", widthM = 20) {
    this._clearGroup(this.planUnderlayGroup);
    const img = new Image();
    img.onload = () => {
      const aspect2 = img.height / Math.max(1, img.width);
      const tex = new Texture(img);
      tex.colorSpace = SRGBColorSpace;
      tex.needsUpdate = true;
      const geom = new PlaneGeometry(widthM, widthM * aspect2);
      geom.rotateX(-Math.PI * 0.5);
      const mat = new MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.78,
        depthWrite: false
      });
      const mesh = new Mesh(geom, mat);
      mesh.position.set(0, this._groundY(0, -4) + 0.06, -4);
      this.planUnderlayGroup.add(mesh);
    };
    img.src = dataUrl;
    this.customPlanName = filename;
  }
  reprojectToTerrain() {
    this.buildPreset(this.presetId);
  }
  getMetrics() {
    const p = ARCH_PRESETS.find(x => x.id === this.presetId) || ARCH_PRESETS[0];
    return {
      preset: p,
      footprintM2: this.presetId === "none" ? this.customFootprintM2 : p.footprintM2,
      roofAreaM2: this.presetId === "none" ? this.customFootprintM2 : p.roofAreaM2,
      nzs3604: p.nzs3604
    };
  }
}

export { ARCH_PRESETS, ArchitectureEngine, CLADDING_FINISHES };
