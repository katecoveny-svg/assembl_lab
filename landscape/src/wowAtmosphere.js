import * as THREE from 'three';
import { MeshBasicNodeMaterial, PointsNodeMaterial, StorageInstancedBufferAttribute } from 'three/webgpu';
import {
  Fn, attribute, instancedBufferAttribute, storage, instanceIndex, uniform,
  vec2, vec3, float, sin, cos, mix, smoothstep, clamp, max, pow, dot, cross, normalize, fract,
  positionLocal, positionWorld, cameraPosition, frontFacing, uv, texture
} from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { SPECIES_BY_ID } from '../catalog.mjs';
import { buildSpeciesGeometry } from './botanicalBuilders.mjs';
import { createFoliageNodeMaterial, createSharedUniforms } from './tslMaterials.mjs';
import { pointInPolygon } from './plantingEngine.mjs';

/**
 * WowAtmosphereEngine — High-poly sculpted NZ Manu (.glb: 206k-tri Tūī, 142k-tri Kererū,
 * 161k-tri Pīwakawaka via MeshoptDecoder) with banked Press-[F] flight arcs,
 * procedural NZ coastal hero trees, volumetric golden-hour sun motes, Hauraki coastal water horizon, and Day/Gold/Ink moods.
 */
export class WowAtmosphereEngine {
  constructor({ scene, renderer, terrainEngine, sunLight, hemiLight, sky, sharedUniforms, canvasEl }) {
    this.scene = scene;
    this.renderer = renderer;
    this.terrainEngine = terrainEngine;
    this.sunLight = sunLight;
    this.hemiLight = hemiLight;
    this.sky = sky;
    this.sharedUniforms = sharedUniforms || createSharedUniforms();
    this.canvasEl = canvasEl;

    this.group = new THREE.Group();
    this.group.name = 'WowAtmosphere';
    this.scene.add(this.group);

    this.mood = 'daylight';
    this.flock = [];
    this._coastalHeroTrees = [];
    this._photogrammetryInstances = [];
    this._motes = null;
    this._moteBase = null;
    this._motePosAttr = null;
    this._moteCompute = null;
    this._moteMat = null;
    this._uMoteTime = uniform(0);
    this._uMoteSize = uniform(0.16);
    this._uMoteOpacity = uniform(0.34);
    this._waterRing = null;
    this._meadowGeo = null;
    this._meadowRootAttr = null;
    this._meadowShapeAttr = null;
    this._meadowBaseLengths = null;
    this._meadowMesh = null;

    this._buildSunMotes();
    this._buildCoastalWaterHorizon();
    this._buildTussockMeadow();
    this._buildCoastalHeroTrees();
    this._loadRealManuGLBs();
    this._loadPhotogrammetryBotanicals();
  }

  // Ported from Theo Tillberg (codevember-2026/27 Burrow): 5-segment arching blades, folded midrib specular normals,
  // dark root AO & backlit sun translucency across the coastal meadow (excluding house/pool pad).
  _buildTussockMeadow() {
    const groundY = (x, z) => (this.terrainEngine ? this.terrainEngine.getHeight(x, z) : 0);
    const SEG = 5;
    const pos = [], idx = [];
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      pos.push(-0.5, t, 0, 0.5, t, 0);
      if (i < SEG) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(idx);

    const root = [], shape = [], look = [];
    let seed = 272026;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const inPad = (x, z) => (x > -8.5 && x < 8.5 && z > -7.5 && z < 6.8);

    for (let c = 0; c < 420; c++) {
      const cx = -20 + rnd() * 40, cz = -16 + rnd() * 34;
      if (inPad(cx, cz)) continue;
      const big = 0.6 + rnd() * 0.95;
      const tint = rnd();
      const n = 20 + Math.floor(rnd() * 24);
      for (let k = 0; k < n; k++) {
        const a = rnd() * Math.PI * 2, r = rnd() * rnd() * 0.25 * big;
        const bx = cx + Math.cos(a) * r, bz = cz + Math.sin(a) * r;
        if (inPad(bx, bz)) continue;
        root.push(bx, groundY(bx, bz) - 0.03, bz);
        shape.push((0.24 + rnd() * 0.38) * big, 0.011 + rnd() * 0.013, 0.5 + rnd() * 1.4, a + (rnd() - 0.5) * 0.65);
        look.push(tint * 0.72 + rnd() * 0.28, rnd());
      }
    }
    for (let i = 0; i < 14000; i++) {
      const bx = -20 + rnd() * 40, bz = -16 + rnd() * 34;
      if (inPad(bx, bz)) continue;
      root.push(bx, groundY(bx, bz) - 0.03, bz);
      shape.push(0.10 + rnd() * rnd() * 0.22, 0.007 + rnd() * 0.008, 0.35 + rnd() * 1.15, rnd() * Math.PI * 2);
      look.push(rnd(), rnd());
    }

    const count = root.length / 3;
    const baseLengths = new Float32Array(count);
    for (let i = 0; i < count; i++) baseLengths[i] = shape[i * 4];
    this._meadowBaseLengths = baseLengths;

    this._meadowRootAttr = new THREE.InstancedBufferAttribute(new Float32Array(root), 3);
    this._meadowShapeAttr = new THREE.InstancedBufferAttribute(new Float32Array(shape), 4);
    g.setAttribute('aRoot', this._meadowRootAttr);
    g.setAttribute('aShape', this._meadowShapeAttr);
    g.setAttribute('aLook', new THREE.InstancedBufferAttribute(new Float32Array(look), 2));
    g.instanceCount = count;
    this._meadowGeo = g;

    this._uMeadowTime = uniform(0);
    this._uMeadowSunDir = uniform(new THREE.Vector3(0.55, 0.52, 0.65).normalize());
    this._uMeadowSunColor = uniform(new THREE.Color(0xffe1b8));
    this._meadowTime = this._uMeadowTime;

    const aRoot = attribute('aRoot', 'vec3');
    const aShape = attribute('aShape', 'vec4');
    const aLook = attribute('aLook', 'vec2');

    const mat = new MeshBasicNodeMaterial({ side: THREE.DoubleSide });

    mat.positionNode = Fn(() => {
      const t = positionLocal.y;
      const gust = sin(this._uMeadowTime.mul(1.05).add(aRoot.x.mul(0.38)).add(aRoot.z.mul(0.29)).add(aLook.y.mul(6.28))).mul(0.065)
        .add(sin(this._uMeadowTime.mul(2.4).add(aLook.y.mul(31.0))).mul(0.025));
      const bend = max(float(0.08), aShape.z.add(gust));
      const d = vec3(cos(aShape.w), 0.0, sin(aShape.w));
      const side = vec3(d.z.negate(), 0.0, d.x);
      const a = bend.mul(t);
      const c = aRoot.add(d.mul(float(1.0).sub(cos(a))).add(vec3(0.0, sin(a), 0.0)).mul(aShape.x.div(bend)));
      const width = positionLocal.x.mul(aShape.y).mul(float(1.0).sub(t.mul(t).mul(0.9)));
      return c.add(side.mul(width));
    })();

    mat.colorNode = Fn(() => {
      const t = positionLocal.y;
      const gust = sin(this._uMeadowTime.mul(1.05).add(aRoot.x.mul(0.38)).add(aRoot.z.mul(0.29)).add(aLook.y.mul(6.28))).mul(0.065)
        .add(sin(this._uMeadowTime.mul(2.4).add(aLook.y.mul(31.0))).mul(0.025));
      const bend = max(float(0.08), aShape.z.add(gust));
      const d = vec3(cos(aShape.w), 0.0, sin(aShape.w));
      const side = vec3(d.z.negate(), 0.0, d.x);
      const a = bend.mul(t);
      const tang = d.mul(sin(a)).add(vec3(0.0, cos(a), 0.0));
      const ff = frontFacing.select(float(1.0), float(-1.0));
      const nBase = normalize(cross(side, tang)).mul(ff);
      const N = normalize(nBase.add(side.mul(positionLocal.x.mul(2.0)).mul(0.55).mul(ff)));

      const green = mix(vec3(0.05, 0.09, 0.028), vec3(0.105, 0.14, 0.048), aLook.x);
      const straw = vec3(0.32, 0.26, 0.13);
      const sandDry = vec3(0.58, 0.45, 0.22);
      const baseGrass = this.sharedUniforms?.uSandMix
        ? mix(green, straw, this.sharedUniforms.uSandMix.mul(0.65))
        : green;
      const tipStraw = this.sharedUniforms?.uSandMix
        ? mix(straw, sandDry, this.sharedUniforms.uSandMix.mul(0.55))
        : straw;
      const dry = smoothstep(float(0.52), float(0.94), aLook.x.add(fract(aLook.y.mul(7.7)).mul(0.35)));
      let alb = mix(baseGrass, tipStraw, max(dry, smoothstep(float(0.72), float(1.0), t).mul(0.62)));
      alb = mix(tipStraw.mul(0.42), alb, smoothstep(float(0.0), float(0.28), t));
      alb = alb.mul(float(0.86).add(fract(aLook.y.mul(13.3)).mul(0.28)));

      const ao = mix(float(0.24), float(1.0), smoothstep(float(0.0), float(0.55), t));
      const L = normalize(this._uMeadowSunDir);
      const V = normalize(cameraPosition.sub(positionWorld));
      const ndl = max(dot(N, L), float(0.0));
      const back = pow(max(dot(V.negate(), L), float(0.0)), float(3.0)).mul(0.55).mul(float(0.35).add(t.mul(0.65)));
      const H = normalize(L.add(V));
      const spec = pow(max(dot(N, H), float(0.0)), float(28.0)).mul(0.18).mul(t);
      const sunCol = vec3(this._uMeadowSunColor);
      return alb.mul(vec3(0.30, 0.34, 0.38).mul(ao).add(sunCol.mul(ndl.mul(0.95).add(back)))).add(sunCol.mul(spec));
    })();

    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    this._meadowMesh = mesh;
    this.group.add(mesh);
  }

  _buildCoastalHeroTrees() {
    const groundY = (x, z) => (this.terrainEngine ? this.terrainEngine.getHeight(x, z) : 0);
    const dummy = new THREE.Object3D();

    const groups = [
      {
        speciesId: 'pohutukawa',
        targetH: 4.8,
        refYearScale: 0.565,
        placements: [
          [-11.8, -5.6, 1.02, 0.5, 0.14, 0.08],
          [12.4, -4.8, 1.08, 2.7, 0.62, -0.05],
        ],
      },
      {
        speciesId: 'kowhai',
        targetH: 4.5,
        refYearScale: 0.60,
        placements: [
          [-12.2, 5.2, 0.96, 4.0, 0.37, 0.04],
        ],
      },
    ];

    for (const grp of groups) {
      const sp = SPECIES_BY_ID[grp.speciesId];
      if (!sp) continue;
      const geom = buildSpeciesGeometry(sp);
      geom.computeBoundingBox();
      const rawH = Math.max(0.5, (geom.boundingBox?.max.y ?? 4.0) - (geom.boundingBox?.min.y ?? 0.0));

      const count = grp.placements.length;
      const instVarArr = new Float32Array(count * 4);
      const instRootArr = new Float32Array(count * 3);
      geom.setAttribute('aInstVar', new THREE.InstancedBufferAttribute(instVarArr, 4));
      geom.setAttribute('aInstRoot', new THREE.InstancedBufferAttribute(instRootArr, 3));

      const mat = createFoliageNodeMaterial(sp, this.sharedUniforms);
      const mesh = new THREE.InstancedMesh(geom, mat, count);
      mesh.name = `CoastalHero_${grp.speciesId}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;

      const specs = [];
      for (let i = 0; i < count; i++) {
        const [px, pz, scaleMult, ry, phase, hue] = grp.placements[i];
        const s = (grp.targetH * scaleMult) / (rawH * grp.refYearScale);
        const py = groundY(px, pz) - 0.06;

        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, ry, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);

        instVarArr[i * 4] = px;
        instVarArr[i * 4 + 1] = pz;
        instVarArr[i * 4 + 2] = phase;
        instVarArr[i * 4 + 3] = hue;

        // Keep local root at (0,0,0) so growth scaling & wind sway anchor at ground collar
        instRootArr[i * 3] = 0;
        instRootArr[i * 3 + 1] = 0;
        instRootArr[i * 3 + 2] = 0;

        specs.push({ idx: i, px, pz, ry, s });
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      geom.attributes.aInstVar.needsUpdate = true;
      geom.attributes.aInstRoot.needsUpdate = true;

      this.group.add(mesh);
      this._coastalHeroTrees.push({ mesh, specs });
    }
  }

  _loadPhotogrammetryBotanicals() {
    const groundY = (x, z) => (this.terrainEngine ? this.terrainEngine.getHeight(x, z) : 0);
    const loader = new GLTFLoader();
    const loadOne = (url, targetH, placements) => {
      loader.load(url, (gltf) => {
        const root = gltf.scene || gltf.scenes?.[0];
        if (!root) return;
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const h = Math.max(0.05, box.max.y - box.min.y);
        const sc = targetH / h;
        root.scale.setScalar(sc);
        box.setFromObject(root);
        root.position.y -= box.min.y;
        root.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            if (o.material && o.material.transparent && o.material.alphaTest === 0) {
              o.material.alphaTest = 0.35;
            }
          }
        });
        for (const [px, pz, s, ry] of placements) {
          const inst = root.clone(true);
          inst.position.set(px, groundY(px, pz) - 0.04, pz);
          inst.rotation.y = ry;
          inst.scale.multiplyScalar(s);
          this.group.add(inst);
          this._photogrammetryInstances.push({ inst, px, pz });
        }
      }, undefined, () => {});
    };

    loadOne('/assets/pbr/models/fern_02/fern_02.gltf', 0.95, [
      [-6.8, 4.2, 1.05, 0.4], [-5.4, 5.8, 0.92, 1.9], [6.4, 4.6, 1.1, 3.1],
      [7.8, 2.2, 0.96, 0.8], [-8.2, -1.8, 1.08, 2.6], [8.5, -3.2, 1.0, 4.5],
      [-3.6, 7.6, 0.88, 1.2], [4.2, 7.8, 0.94, 5.1],
    ]);
    loadOne('/assets/pbr/models/coast_rocks_01/coast_rocks_01.gltf', 1.25, [
      [-8.8, 7.4, 1.1, 0.3], [9.2, 6.8, 0.95, 2.2], [-10.5, -8.2, 1.05, 3.9],
    ]);
  }

  async _loadRealManuGLBs() {
    const groundY = (x, z) => (this.terrainEngine ? this.terrainEngine.getHeight(x, z) : 0);
    const loader = new GLTFLoader();
    try {
      await MeshoptDecoder.ready;
      loader.setMeshoptDecoder(MeshoptDecoder);
    } catch {}

    const specs = [
      {
        id: 'tui',
        url: '/plan-studio/library/glb/manu-tui.glb',
        targetLength: 0.42,
        perch: new THREE.Vector3(-4.2, groundY(-4.2, 1.4) + 2.35, 1.4),
        duration: 7.4,
        flapHz: 22,
        alwaysFlit: false,
        curvePts: [
          new THREE.Vector3(-4.2, groundY(-4.2, 1.4) + 2.35, 1.4),
          new THREE.Vector3(-0.8, 4.9, 3.6),
          new THREE.Vector3(5.8, 5.2, -1.6),
          new THREE.Vector3(6.6, 3.8, -7.6),
          new THREE.Vector3(-1.2, 5.6, -10.2),
          new THREE.Vector3(-7.2, 4.4, -3.8),
          new THREE.Vector3(-4.2, groundY(-4.2, 1.4) + 2.35, 1.4),
        ],
      },
      {
        id: 'kereru',
        url: '/plan-studio/library/glb/manu-kereru.glb',
        targetLength: 0.56,
        perch: new THREE.Vector3(-7.4, groundY(-7.4, -2.6) + 2.85, -2.6),
        duration: 9.2,
        flapHz: 14,
        alwaysFlit: false,
        curvePts: [
          new THREE.Vector3(-7.4, groundY(-7.4, -2.6) + 2.85, -2.6),
          new THREE.Vector3(-4.2, 5.8, -6.5),
          new THREE.Vector3(3.4, 6.4, -8.8),
          new THREE.Vector3(7.4, 5.1, -2.2),
          new THREE.Vector3(2.2, 4.6, 3.8),
          new THREE.Vector3(-5.8, 4.8, 1.4),
          new THREE.Vector3(-7.4, groundY(-7.4, -2.6) + 2.85, -2.6),
        ],
      },
      {
        id: 'piwakawaka',
        url: '/plan-studio/library/glb/manu-piwakawaka.glb',
        targetLength: 0.28,
        perch: new THREE.Vector3(1.6, groundY(1.6, 2.5) + 1.35, 2.5),
        duration: 6.0,
        flapHz: 28,
        alwaysFlit: true,
      },
    ];

    for (const sp of specs) {
      loader.load(sp.url, (gltf) => {
        const raw = gltf.scene || gltf.scenes?.[0];
        if (!raw) return;
        raw.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(raw);
        const sz = new THREE.Vector3();
        const ctr = new THREE.Vector3();
        box.getSize(sz);
        box.getCenter(ctr);
        const maxD = Math.max(sz.x, sz.y, sz.z) || 1;
        const s = sp.targetLength / maxD;
        raw.scale.multiplyScalar(s);
        raw.position.set(-ctr.x * s, -box.min.y * s, -ctr.z * s);
        raw.traverse((c) => {
          if (c.isMesh) {
            c.castShadow = true;
            c.receiveShadow = true;
          }
        });

        const pivot = new THREE.Group();
        pivot.name = `Manu_${sp.id}`;
        pivot.position.copy(sp.perch);
        pivot.add(raw);
        this.group.add(pivot);

        this.flock.push({
          id: sp.id,
          root: pivot,
          perch: sp.perch,
          flightT: sp.alwaysFlit ? 0 : -1,
          duration: sp.duration,
          flapHz: sp.flapHz,
          alwaysFlit: sp.alwaysFlit,
          curve: sp.curvePts ? new THREE.CatmullRomCurve3(sp.curvePts, false, 'catmullrom', 0.5) : null,
        });
      }, undefined, () => {});
    }
  }

  _makeGlowTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255, 248, 224, 1.0)');
    g.addColorStop(0.35, 'rgba(255, 228, 176, 0.55)');
    g.addColorStop(1, 'rgba(255, 215, 150, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _buildSunMotes() {
    const count = 180;
    const pos = new Float32Array(count * 3);
    const base = new Float32Array(count * 3);
    let seed = 8813;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < count; i++) {
      const x = (rnd() - 0.5) * 28;
      const y = 0.6 + rnd() * 5.2;
      const z = (rnd() - 0.5) * 26;
      pos[i * 3] = base[i * 3] = x;
      pos[i * 3 + 1] = base[i * 3 + 1] = y;
      pos[i * 3 + 2] = base[i * 3 + 2] = z;
    }
    this._moteBase = base;
    this._moteCount = count;

    const isWebGPU = Boolean(this.renderer?.backend?.isWebGPUBackend);
    const glowTex = this._makeGlowTexture();
    let positionNode;

    if (isWebGPU) {
      this._motePosAttr = new StorageInstancedBufferAttribute(pos, 3);
      this._moteBaseAttr = new StorageInstancedBufferAttribute(base, 3);
      const posStorage = storage(this._motePosAttr, 'vec3', count);
      const baseStorage = storage(this._moteBaseAttr, 'vec3', count).toReadOnly();
      const t = this._uMoteTime;

      this._moteCompute = Fn(() => {
        const idx = instanceIndex;
        const b = baseStorage.element(idx);
        const phase = float(idx).mul(0.73);
        const nx = b.x.add(sin(t.mul(0.35).add(phase)).mul(0.65));
        const ny = b.y.add(sin(t.mul(0.52).add(phase.mul(1.3))).mul(0.28));
        const nz = b.z.add(cos(t.mul(0.29).add(phase.mul(0.9))).mul(0.65));
        posStorage.element(idx).assign(vec3(nx, ny, nz));
      })().compute(count);

      positionNode = posStorage.element(instanceIndex);
    } else {
      this._motePosAttr = new THREE.InstancedBufferAttribute(pos, 3);
      positionNode = instancedBufferAttribute(this._motePosAttr);
    }

    const texSample = texture(glowTex, uv());
    this._moteMat = new PointsNodeMaterial({
      size: 0.16,
      sizeAttenuation: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xfff5d6,
      positionNode,
      sizeNode: this._uMoteSize,
      colorNode: texSample.rgb.mul(vec3(1.0, 0.96, 0.84)),
      opacityNode: texSample.a.mul(this._uMoteOpacity),
    });

    this._motes = new THREE.Sprite(this._moteMat);
    this._motes.count = count;
    this._motes.frustumCulled = false;
    this.group.add(this._motes);
  }

  _buildCoastalWaterHorizon() {
    const ringGeo = new THREE.RingGeometry(24, 145, 72, 1);
    ringGeo.rotateX(-Math.PI * 0.5);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x6ba0b8,
      roughness: 0.18,
      metalness: 0.42,
      transparent: true,
      opacity: 0.52,
    });
    this._waterRing = new THREE.Mesh(ringGeo, ringMat);
    this._waterRing.position.y = -2.8;
    this.group.add(this._waterRing);
  }

  reground() {
    const groundY = (x, z) => (this.terrainEngine ? this.terrainEngine.getHeight(x, z) : 0);
    const buildings = this.terrainEngine?._buildingPolygons || [];

    if (this._meadowRootAttr && this._meadowShapeAttr && this._meadowBaseLengths) {
      const rootArr = this._meadowRootAttr.array;
      const shapeArr = this._meadowShapeAttr.array;
      const count = this._meadowBaseLengths.length;
      for (let i = 0; i < count; i++) {
        const bx = rootArr[i * 3];
        const bz = rootArr[i * 3 + 2];
        let hidden = false;
        for (let b = 0; b < buildings.length; b++) {
          const ring = buildings[b].ring;
          if (ring && ring.length >= 3 && pointInPolygon(bx, bz, ring)) {
            hidden = true;
            break;
          }
        }
        rootArr[i * 3 + 1] = hidden ? -20.0 : (groundY(bx, bz) - 0.03);
        shapeArr[i * 4] = hidden ? 0.0 : this._meadowBaseLengths[i];
      }
      this._meadowRootAttr.needsUpdate = true;
      this._meadowShapeAttr.needsUpdate = true;
    }

    for (const b of this.flock) {
      if (!b.perch) continue;
      const baseOffset = b.id === 'kereru' ? 2.85 : b.id === 'piwakawaka' ? 1.35 : 2.35;
      b.perch.y = groundY(b.perch.x, b.perch.z) + baseOffset;
      if (b.curve && Array.isArray(b.curve.points) && b.curve.points.length >= 2) {
        b.curve.points[0].y = b.perch.y;
        b.curve.points[b.curve.points.length - 1].y = b.perch.y;
      }
      if (b.flightT < 0 && !b.alwaysFlit) {
        b.root.position.y = b.perch.y;
      }
    }

    if (this._waterRing && this.terrainEngine?.heights) {
      let minH = Infinity;
      const heights = this.terrainEngine.heights;
      for (let i = 0; i < heights.length; i++) {
        if (Number.isFinite(heights[i]) && heights[i] < minH) minH = heights[i];
      }
      if (Number.isFinite(minH)) {
        this._waterRing.position.y = Math.min(-2.2, minH - 1.8);
      }
    }

    if (this._coastalHeroTrees?.length) {
      const dummy = new THREE.Object3D();
      for (const grp of this._coastalHeroTrees) {
        for (const sp of grp.specs) {
          dummy.position.set(sp.px, groundY(sp.px, sp.pz) - 0.06, sp.pz);
          dummy.rotation.set(0, sp.ry, 0);
          dummy.scale.setScalar(sp.s);
          dummy.updateMatrix();
          grp.mesh.setMatrixAt(sp.idx, dummy.matrix);
        }
        grp.mesh.instanceMatrix.needsUpdate = true;
      }
    }

    if (this._photogrammetryInstances?.length) {
      for (const item of this._photogrammetryInstances) {
        item.inst.position.y = groundY(item.px, item.pz) - 0.04;
      }
    }
  }

  triggerFlight() {
    for (const b of this.flock) {
      if (!b.alwaysFlit && b.curve) {
        b.flightT = 0.0001;
      }
    }
    return true;
  }

  setMood(mood, setSunHourFn = null) {
    this.mood = mood || 'daylight';
    if (this.mood === 'golden') {
      if (typeof setSunHourFn === 'function') setSunHourFn(18.15);
      if (this.renderer) this.renderer.toneMappingExposure = 1.18;
      if (this.sunLight) this.sunLight.color.setHex(0xffc98b);
      if (this.hemiLight) {
        this.hemiLight.color.setHex(0xffdfba);
        this.hemiLight.groundColor.setHex(0x6e544a);
      }
      if (this.scene.fog) this.scene.fog.color.setHex(0xe8cbb4);
      if (this._moteMat) {
        this._uMoteOpacity.value = 0.78;
        this._uMoteSize.value = 0.22;
        this._moteMat.color.setHex(0xffd78a);
      }
      if (this._uMeadowSunColor) this._uMeadowSunColor.value.setHex(0xffc98b);
      if (this._waterRing) {
        this._waterRing.material.color.setHex(0xc98d68);
        this._waterRing.material.opacity = 0.62;
      }
      if (this.sharedUniforms?.uContourMix) this.sharedUniforms.uContourMix.value = 0.0;
      if (this.canvasEl) this.canvasEl.style.filter = 'contrast(1.04) saturate(1.08)';
    } else if (this.mood === 'ink') {
      if (typeof setSunHourFn === 'function') setSunHourFn(11.5);
      if (this.renderer) this.renderer.toneMappingExposure = 1.32;
      if (this.sunLight) this.sunLight.color.setHex(0xfffdf8);
      if (this.hemiLight) {
        this.hemiLight.color.setHex(0xf4efe8);
        this.hemiLight.groundColor.setHex(0xb8aea6);
      }
      if (this.scene.fog) this.scene.fog.color.setHex(0xf3ede6);
      if (this._moteMat) this._uMoteOpacity.value = 0.08;
      if (this._uMeadowSunColor) this._uMeadowSunColor.value.setHex(0xfffdf8);
      if (this._waterRing) this._waterRing.material.opacity = 0.22;
      if (this.sharedUniforms?.uContourMix) this.sharedUniforms.uContourMix.value = 0.85;
      if (this.canvasEl) this.canvasEl.style.filter = 'grayscale(0.76) sepia(0.22) contrast(1.16) brightness(1.04)';
    } else {
      if (typeof setSunHourFn === 'function') setSunHourFn(14.5);
      if (this.renderer) this.renderer.toneMappingExposure = 1.24;
      if (this.sunLight) this.sunLight.color.setHex(0xfffaf0);
      if (this.hemiLight) {
        this.hemiLight.color.setHex(0xdff0ff);
        this.hemiLight.groundColor.setHex(0x9c927d);
      }
      if (this.scene.fog) this.scene.fog.color.setHex(0xdce8f2);
      if (this._moteMat) {
        this._uMoteOpacity.value = 0.34;
        this._uMoteSize.value = 0.16;
        this._moteMat.color.setHex(0xfff5d6);
      }
      if (this._uMeadowSunColor) this._uMeadowSunColor.value.setHex(0xffe1b8);
      if (this._waterRing) {
        this._waterRing.material.color.setHex(0x6ba0b8);
        this._waterRing.material.opacity = 0.52;
      }
      if (this.sharedUniforms?.uContourMix) this.sharedUniforms.uContourMix.value = 0.0;
      if (this.canvasEl) this.canvasEl.style.filter = '';
    }
  }

  update(dt, elapsed, isPhotoMode = false) {
    this.group.visible = !isPhotoMode;
    if (isPhotoMode) return;
    if (this._uMeadowTime) this._uMeadowTime.value = elapsed;
    if (this._uMeadowSunDir && this.sharedUniforms?.uSunDir) {
      this._uMeadowSunDir.value.copy(this.sharedUniforms.uSunDir.value);
    }

    if (this._motes && this._moteBase) {
      this._uMoteTime.value = elapsed;
      if (this._moteCompute && this.renderer?.backend?.isWebGPUBackend && typeof this.renderer.compute === 'function') {
        this.renderer.compute(this._moteCompute);
      } else if (this._motePosAttr) {
        const arr = this._motePosAttr.array;
        const b = this._moteBase;
        const n = this._moteCount || (arr.length / 3);
        for (let i = 0; i < n; i++) {
          const phase = i * 0.73;
          arr[i * 3] = b[i * 3] + Math.sin(elapsed * 0.35 + phase) * 0.65;
          arr[i * 3 + 1] = b[i * 3 + 1] + Math.sin(elapsed * 0.52 + phase * 1.3) * 0.28;
          arr[i * 3 + 2] = b[i * 3 + 2] + Math.cos(elapsed * 0.29 + phase * 0.9) * 0.65;
        }
        this._motePosAttr.needsUpdate = true;
      }
    }

    for (const b of this.flock) {
      if (b.alwaysFlit) {
        const t = elapsed * 0.78;
        const x = b.perch.x + Math.sin(t) * 2.4;
        const z = b.perch.z + Math.sin(t * 2.0) * 1.25;
        const y = b.perch.y + Math.sin(t * 3.1) * 0.26;
        const nx = b.perch.x + Math.sin(t + 0.08) * 2.4;
        const nz = b.perch.z + Math.sin((t + 0.08) * 2.0) * 1.25;
        b.root.position.set(x, y, z);
        b.root.lookAt(nx, y, nz);
        b.root.rotateZ(Math.sin(t * 2.0) * 0.18);
      } else if (b.flightT >= 0 && b.curve) {
        b.flightT += Math.min(dt, 0.05) / b.duration;
        if (b.flightT >= 1.0) {
          b.flightT = -1;
          b.root.position.copy(b.perch);
          b.root.rotation.set(0, 0.45, 0);
        } else {
          const u = b.flightT;
          const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
          const pos = b.curve.getPointAt(eased);
          const nextPos = b.curve.getPointAt(Math.min(1, eased + 0.015));
          b.root.position.set(pos.x, pos.y + Math.sin(elapsed * b.flapHz) * 0.035, pos.z);
          b.root.lookAt(nextPos.x, nextPos.y, nextPos.z);
          b.root.rotateZ(Math.sin(u * Math.PI * 2) * 0.28);
        }
      } else {
        b.root.position.y = b.perch.y + Math.sin(elapsed * 2.1) * 0.015;
        b.root.rotation.y = 0.45 + Math.sin(elapsed * 0.7 + (b.id === 'kereru' ? 1.4 : 0)) * 0.30;
      }
    }
  }
}
