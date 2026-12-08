// Regenerated from the live studio-v9.2 bundle (see studio-src/README.md).
import { ACESFilmicToneMapping, BoxGeometry, BufferGeometry, DirectionalLight, DoubleSide, Fog, GridHelper, Group, HemisphereLight, Line, LineBasicMaterial, MOUSE, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Raycaster, RingGeometry, Scene, SphereGeometry, TOUCH, Vector2, Vector3 } from 'three';
import { PMREMGenerator, WebGPURenderer } from 'three/webgpu';
import { NZ_COMPOSITIONS, NZ_EDGINGS, NZ_MONTHS, NZ_PLANTS, NZ_SEASONS, NZ_SURFACES, PLANT_MAP } from './data/nzPlants.js';
import { ARCH_PRESETS, ArchitectureEngine, CLADDING_FINISHES } from './engine/architectureEngine.js';
import { BirdFlockEngine } from './engine/birdFlock.js';
import { ComplianceEngine } from './engine/complianceEngine.js';
import { GardenPropsEngine, NZ_GARDEN_PROPS } from './engine/gardenProps.js';
import { GrassFieldEngine } from './engine/grassField.js';
import { HeroEnvironmentEngine } from './engine/heroTree.js';
import { PhotoMatchEngine } from './engine/photoMatchEngine.js';
import { PlantingEngine } from './engine/plantingEngine.js';
import { FENCE_TYPES, NZ_POOL_PRESETS, POOL_FINISHES, PoolEngine } from './engine/poolEngine.js';
import { computeClientQuote, computeNectarCalendar, export2DArchitecturalPlanHTML, exportClientQuoteHTML } from './engine/quoteEngine.js';
import { NZ_TERRAIN_PRESETS, TerrainEngine } from './engine/terrainEngine.js';
import { createSharedUniforms, createTerrainNodeMaterial } from './shaders/tslMaterials.js';
import { createNZNormalTextures, createNZSurfaceTextures } from './textures/proceduralTextures.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { SkyMesh } from 'three/addons/objects/SkyMesh.js';
import { hooks } from './extras/hooks.js';
import { initStudioExtras } from './extras/extrasUI.js';
import { initPaintShowpiece } from './extras/paintShowpiece.js';
import { SPECIES_ATLAS_MAP } from './geometry/photorealCards.js';

const TERRAIN_SIZE = 34;
const LINZ_KEY_STORAGE = "nz_studio_linz_api_key";
const state = {
  activeStage: "house",
  panelOpen: false,
  tool: "paint-mix",
  tab: "compositions",
  plantCat: "all",
  surfaceCat: "all",
  selectedCompositionId: NZ_COMPOSITIONS[0].id,
  selectedPlantId: "nikau",
  selectedSurfaceChannel: 4,
  selectedPropId: "water_bowl",
  selectedEdgingId: "corten",
  brushRadius: 2.2,
  densityMult: 1,
  clumping: 0.72,
  windOn: true,
  handlesVisible: true,
  viewMode: "3d",
  modelStudioActive: false,
  plantStyle: "mesh3d",
  preferred3DPlantStyle: "mesh3d",
  userPinnedPlantStyle: false,
  includeLabour: false,
  playingSeason: false,
  sunHour: 15.75,
  drawPoints: []
};
async function init() {
  const agency = document.documentElement.classList.contains("agency-garden");
  // Paint studios: WebGL 2 unless ?renderer=webgpu (on iPhones WebGPU drops a whole frame where WebGL skips one
  // draw, and that path cannot be proved headless here)
  const rendererParam = new URLSearchParams(location.search).get("renderer");
  const forceWebGL = rendererParam === "webgl" || (document.documentElement.classList.contains("pui") && rendererParam !== "webgpu");
  let maxSamples = 16;
  if (!forceWebGL && navigator.gpu) {
    try {
      const adapter = await navigator.gpu.requestAdapter();
      maxSamples = Math.min(adapter?.limits.maxSampledTexturesPerShaderStage || 16, adapter?.limits.maxSamplersPerShaderStage || 16);
    } catch {}
  }
  const container = document.getElementById("canvas-wrap");
  const renderer = new WebGPURenderer({
    antialias: true,
    alpha: true,
    forceWebGL,
    requiredLimits: {
      maxSampledTexturesPerShaderStage: Math.min(24, maxSamples),
      maxSamplersPerShaderStage: Math.min(24, maxSamples)
    }
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, agency && innerWidth < 700 ? 1.35 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(13952757, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  container.appendChild(renderer.domElement);
  await renderer.init();
  const isWebGPU = !!renderer.backend && !!renderer.backend.isWebGPUBackend;
  const badge = document.getElementById("backend-badge");
  badge.textContent = isWebGPU ? "WebGPU" : "WebGL2";
  const scene = new Scene();
  const defaultArchVizFog = new Fog(13952757, 52, 165);
  scene.fog = defaultArchVizFog;
  const camera = new PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 240);
  camera.position.set(11.8, 8.2, 11.8);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.target.set(0.2, 0.8, -1.8);
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minDistance = 2;
  controls.maxDistance = 38;
  controls.enablePan = true;
  controls.enableZoom = true;
  controls.enableRotate = true;
  controls.screenSpacePanning = false;
  controls.mouseButtons = {
    LEFT: MOUSE.ROTATE,
    MIDDLE: MOUSE.ROTATE,
    RIGHT: MOUSE.ROTATE
  };
  controls.touches = {
    ONE: TOUCH.ROTATE,
    TWO: TOUCH.DOLLY_PAN
  };
  const sharedUniforms = createSharedUniforms();
  const sky = new SkyMesh();
  sky.scale.setScalar(180);
  sky.turbidity.value = 1.8;
  sky.rayleigh.value = 1.15;
  sky.mieCoefficient.value = 0.003;
  sky.mieDirectionalG.value = 0.78;
  scene.add(sky);
  const pmremGenerator = new PMREMGenerator(renderer);
  const envSkyScene = new Scene();
  const envSky = new SkyMesh();
  envSky.scale.setScalar(50);
  envSky.turbidity.value = 1.8;
  envSky.rayleigh.value = 1.15;
  envSky.mieCoefficient.value = 0.003;
  envSky.mieDirectionalG.value = 0.78;
  envSky.showSunDisc.value = false;
  envSkyScene.add(envSky);
  let currentEnvRT = null;
  function bakeSkyIBL(sunDir) {
    envSky.sunPosition.value.copy(sunDir);
    try {
      const nextRT = pmremGenerator.fromScene(envSkyScene, 0.04, 0.1, 500);
      if (currentEnvRT) {
        currentEnvRT.dispose();
      }
      currentEnvRT = nextRT;
      scene.environment = currentEnvRT.texture;
      scene.environmentIntensity = 0.22;
    } catch (err) {
      console.warn("PMREM Sky IBL bake warning:", err);
    }
  }
  const sunLight = new DirectionalLight(16774108, 3.2);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.setScalar(innerWidth < 700 ? 1024 : 2048);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 65;
  sunLight.shadow.camera.left = -16;
  sunLight.shadow.camera.right = 16;
  sunLight.shadow.camera.top = 16;
  sunLight.shadow.camera.bottom = -16;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);
  const hemiLight = new HemisphereLight(10406133, 4471858, 0.42);
  scene.add(hemiLight);
  const fillLight = new DirectionalLight(14412542, 0.18);
  fillLight.position.set(-10, 9, 12);
  scene.add(fillLight);
  const terrainEngine = new TerrainEngine(scene, TERRAIN_SIZE, 96);
  const engine = new PlantingEngine(scene, sharedUniforms, TERRAIN_SIZE, 512, terrainEngine);
  const propsEngine = new GardenPropsEngine(scene, terrainEngine);
  engine.setPropsEngine(propsEngine);
  const surfaceTextures = createNZSurfaceTextures();
  const normalTextures = createNZNormalTextures();
  const terrainMat = agency || !isWebGPU || maxSamples < 24;
  const surfaceTextures_2 = terrainMat ? {
    ...surfaceTextures,
    pine_bark: surfaceTextures.mulch,
    woodchip: surfaceTextures.mulch,
    limestone: surfaceTextures.greywacke,
    pebbles: surfaceTextures.greywacke,
    black_stones: surfaceTextures.greywacke,
    schist: surfaceTextures.pavers
  } : surfaceTextures;
  const terrainMat_2 = createTerrainNodeMaterial(engine.splatTexA, engine.splatTexB, engine.splatTexC, surfaceTextures_2, TERRAIN_SIZE, sharedUniforms, terrainMat ? null : normalTextures);
  const terrainMesh = new Mesh(terrainEngine.geometry, terrainMat_2);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);
  const skirtTex = surfaceTextures.lawn.clone();
  skirtTex.repeat.set(42, 42);
  skirtTex.needsUpdate = true;
  const skirtGeom = new PlaneGeometry(240, 240);
  skirtGeom.rotateX(-Math.PI * 0.5);
  const skirtMesh = new Mesh(skirtGeom, new MeshStandardMaterial({
    map: skirtTex,
    roughness: 0.94,
    metalness: 0
  }));
  skirtMesh.receiveShadow = true;
  scene.add(skirtMesh);
  const modelGridGroup = new Group();
  const modelFloorGeom = new PlaneGeometry(240, 240);
  modelFloorGeom.rotateX(-Math.PI * 0.5);
  const modelFloorMesh = new Mesh(modelFloorGeom, new MeshStandardMaterial({
    color: 16250354,
    roughness: 0.96,
    metalness: 0,
    envMapIntensity: 0.08
  }));
  modelFloorMesh.position.y = -0.025;
  modelFloorMesh.receiveShadow = true;
  modelGridGroup.add(modelFloorMesh);
  const modelGridHelper = new GridHelper(240, 240, 13157049, 14209996);
  modelGridHelper.position.y = -0.015;
  modelGridGroup.add(modelGridHelper);
  modelGridGroup.visible = false;
  scene.add(modelGridGroup);
  const deckContext = createArchitecturalDeckContext(scene, surfaceTextures, terrainEngine, normalTextures);
  deckContext.group.children.slice(0, 3).forEach(c => {
    c.visible = false;
  });
  const archEngine = new ArchitectureEngine(scene, terrainEngine, surfaceTextures, normalTextures);
  // The terrace deck belongs to the house: hide it with the house, and when there is no house.
  {
    const syncDeck = () => { deckContext.group.visible = archEngine.group.visible && archEngine.presetId !== "none"; };
    const sv = archEngine.setVisible.bind(archEngine), bp = archEngine.buildPreset.bind(archEngine);
    archEngine.setVisible = v => { sv(v); syncDeck(); };
    archEngine.buildPreset = id => { const r = bp(id); syncDeck(); return r; };
    syncDeck();
  }
  const poolEngine = new PoolEngine(scene, terrainEngine, sharedUniforms, normalTextures);
  const complianceEngine = new ComplianceEngine(scene, terrainEngine, 30);
  poolEngine.updateConfig({
    presetId: "plunge",
    x: 5.8,
    z: -7.8,
    finishId: "aqua_quartzon",
    fenceType: "frameless_glass"
  });
  const heroEnv = new HeroEnvironmentEngine(scene, terrainEngine, sharedUniforms, normalTextures);
  const grassField = new GrassFieldEngine(scene, terrainEngine, sharedUniforms, agency ? innerWidth < 640 ? 1600 : 3200 : document.documentElement.classList.contains("pui") ? (new URLSearchParams(location.search).get("quality") === "low" ? 6000 : 11000) : 5500);
  const birdFlock = new BirdFlockEngine(scene, agency ? 4 : 12);
  const stagePanel = document.getElementById("inspector-panel");
  function syncStageUI() {
    stagePanel.classList.toggle("hidden", !state.panelOpen);
    document.body.classList.toggle("sheet-open", state.panelOpen);
    document.querySelectorAll(".stage-pill").forEach(btn => {
      btn.classList.toggle("active", state.panelOpen && btn.dataset.stage === state.activeStage);
    });
    document.querySelectorAll(".stage-pane").forEach(pane => {
      pane.classList.toggle("active", pane.dataset.pane === state.activeStage);
    });
    const N_ = document.getElementById("btn-mobile-sheet");
    if (N_) {
      N_.classList.toggle("active", state.panelOpen);
    }
  }
  function setStage(stageId, forceOpen = true) {
    if (!forceOpen && state.panelOpen && state.activeStage === stageId) {
      state.panelOpen = false;
    } else {
      state.activeStage = stageId;
      state.panelOpen = true;
    }
    syncStageUI();
  }
  document.querySelectorAll(".stage-pill").forEach(btn => {
    btn.addEventListener("click", () => setStage(btn.dataset.stage, false));
  });
  document.getElementById("btn-quote-pill").addEventListener("click", () => {
    setStage("garden", false);
  });
  document.getElementById("btn-close-panel")?.addEventListener("click", () => {
    state.panelOpen = false;
    syncStageUI();
  });
  document.getElementById("btn-mobile-sheet")?.addEventListener("click", () => {
    state.panelOpen = !state.panelOpen;
    if (state.panelOpen && !state.activeStage) {
      state.activeStage = "house";
    }
    syncStageUI();
  });
  syncStageUI();
  const backdropEl = document.getElementById("photo-backdrop");
  const photoMatch = new PhotoMatchEngine({
    renderer: renderer,
    scene: scene,
    camera: camera,
    controls: controls,
    sharedUniforms: sharedUniforms,
    terrainEngine: terrainEngine,
    sky: sky,
    skirtMesh: skirtMesh,
    deckContext: deckContext,
    backdropEl: backdropEl,
    onStateChange: syncPhotoMatchUI
  });
  function syncPhotoMatchUI(pmState) {
    document.getElementById("btn-photo-match").classList.toggle("active", pmState.active);
    if (typeof heroEnv !== "undefined") {
      heroEnv.setPhotoMatchMode(pmState.active);
    }
    if (typeof grassField !== "undefined") {
      grassField.setVisible(!pmState.active && document.getElementById("chk-v8-grass")?.checked !== false);
    }
    if (pmState.active) {
      if (state.modelStudioActive) {
        applyStudioModelMode(false);
      }
      state.viewMode = "photo";
      if (!state.userPinnedPlantStyle && state.plantStyle !== "photo") {
        setPlantStyle("photo", {
          recordPreference: false
        });
      }
      document.getElementById("btn-plan").classList.remove("active");
      document.getElementById("btn-3d").classList.remove("active");
      document.getElementById("btn-model").classList.remove("active");
    } else if (state.viewMode === "photo") {
      state.viewMode = "3d";
      document.getElementById("btn-3d").classList.add("active");
    }
    const badgeEl = document.getElementById("photo-status-badge");
    if (pmState.active && pmState.hasPhoto) {
      badgeEl.textContent = `Horizon ${Math.round(pmState.detectedHorizonRatio * 100)}%`;
    } else if (pmState.active) {
      badgeEl.textContent = "Photo Active";
    } else {
      badgeEl.textContent = "3D Sky";
    }
    document.getElementById("photo-eye-height").value = pmState.eyeHeight.toFixed(2);
    document.getElementById("lbl-eye-height").textContent = `${pmState.eyeHeight.toFixed(2)} m`;
    document.getElementById("photo-horizon-pitch").value = pmState.horizonPitchDeg.toFixed(1);
    document.getElementById("lbl-horizon-pitch").textContent = `${pmState.horizonPitchDeg.toFixed(1)}°`;
    document.getElementById("photo-lens-fov").value = Math.round(pmState.lensFov);
    document.getElementById("lbl-lens-fov").textContent = `${Math.round(pmState.lensFov)}°`;
    document.getElementById("photo-parcel-bearing").value = Math.round(pmState.parcelBearingDeg);
    document.getElementById("lbl-parcel-bearing").textContent = `${Math.round(pmState.parcelBearingDeg)}°`;
  }
  function updateSkirtElevation() {
    let minH = Infinity;
    for (let i = 0; i < terrainEngine.heights.length; i++) {
      if (terrainEngine.heights[i] < minH) {
        minH = terrainEngine.heights[i];
      }
    }
    skirtMesh.position.y = Math.min(-0.04, minH - 0.18);
    modelGridGroup.position.y = Math.min(0, minH - 0.02);
  }
  function updateSlopeReadout() {
    document.getElementById("slope-readout").textContent = `Avg ${terrainEngine.avgSlopeDeg.toFixed(1)}°`;
    document.getElementById("site-status").textContent = terrainEngine.siteLabel;
  }
  function computeSunDir(hour) {
    const latRad = Math.abs(terrainEngine.siteLat) * (Math.PI / 180);
    const maxElev = Math.max(0.58, Math.min(1.26, 1.48 - latRad * 0.58));
    const dayProgress = (hour - 6) / 14.5;
    const elevation = Math.max(0.06, Math.sin(Math.max(0, Math.min(1, dayProgress)) * Math.PI) * maxElev);
    const azimuth = (dayProgress - 0.5) * Math.PI * 1.18;
    return {
      sunDir: new Vector3(-Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), -Math.cos(azimuth) * Math.cos(elevation)).normalize(),
      elevation: elevation
    };
  }
  function updateNZSun(hour, rebakeIBL = false) {
    state.sunHour = hour;
    const {
      sunDir: sunDir,
      elevation: elevation
    } = computeSunDir(hour);
    if (agency) {
      sunDir.z = Math.abs(sunDir.z);
    }
    sky.sunPosition.value.copy(sunDir);
    sunLight.position.copy(sunDir).multiplyScalar(26);
    sharedUniforms.uSunDir.value.copy(sunDir);
    if (rebakeIBL && !agency) {
      bakeSkyIBL(sunDir);
    }
    const sinE = Math.sin(elevation);
    const golden = 1 - Math.min(1, elevation / 0.42);
    const dusk = 1 - Math.min(1, Math.max(0, (elevation - 0.06) / 0.26));
    if (state.modelStudioActive) {
      sunLight.color.setHex(16775664);
      sunLight.intensity = 1.95 + sinE * 0.35;
      hemiLight.color.setHex(16777215);
      hemiLight.groundColor.setHex(15394270);
      hemiLight.intensity = 0.82;
      fillLight.color.setHex(16054267);
      fillLight.intensity = 0.42;
    } else {
      sunLight.color.setRGB(1, 0.953 - golden * 0.12, 0.863 - golden * 0.24);
      sunLight.intensity = 1.45 + sinE * 2.15;
      hemiLight.color.setHex(10406133);
      hemiLight.groundColor.setHex(4471858);
      hemiLight.intensity = 0.24 + sinE * 0.22;
      fillLight.color.setHex(14412542);
      fillLight.intensity = 0.1 + sinE * 0.1;
    }
    if (scene.fog) {
      const gMix = golden * 0.55;
      scene.fog.color.setRGB((1 - gMix) * 0.831 + gMix * 0.84, (1 - gMix) * 0.902 + gMix * 0.72, (1 - gMix) * 0.961 + gMix * 0.66);
    }
    propsEngine.updateDuskLighting(dusk);
    poolEngine.updateDuskLighting(hour);
    for (const fn of hooks.sun) fn(hour);
    const hh = Math.floor(hour);
    const mm = Math.round((hour - hh) * 60);
    document.getElementById("sun-time-lbl").textContent = `${String(hh).padStart(2, "0")}:${String(mm === 60 ? 0 : mm).padStart(2, "0")}`;
  }
  function refreshSolarHeatmapIfActive() {
    if (!poolEngine.config.showSolarHeatmap) {
      return;
    }
    const stats = poolEngine.computeSolarHeatmap(archEngine, engine, PLANT_MAP, terrainEngine.siteLat);
    const solarLbl = document.getElementById("pool-solar-lbl");
    const legend = document.getElementById("solar-legend");
    if (stats) {
      if (solarLbl) {
        solarLbl.textContent = stats.summary;
      }
      if (legend) {
        legend.classList.remove("hidden");
      }
    } else {
      if (solarLbl) {
        solarLbl.textContent = "Select a pool preset to analyse solar hours";
      }
      if (legend) {
        legend.classList.add("hidden");
      }
    }
  }
  terrainEngine.onChange(() => {
    updateSkirtElevation();
    deckContext.conformToTerrain();
    archEngine.reprojectToTerrain();
    poolEngine.rebuild();
    complianceEngine.rebuildHIRB();
    engine.rebuildEdgingMeshes();
    engine.syncInstances();
    propsEngine.regroundAll();
    updateNZSun(state.sunHour, false);
    updateSlopeReadout();
    refreshSolarHeatmapIfActive();
    updateStatsUI();
  });
  const brushCursor = new Group();
  brushCursor.visible = false;
  brushCursor.frustumCulled = false;
  function buildBrushRing(CURSOR_SEGS, D_, Q_, re_, se_, brushLinePositions) {
    const brushCursorGeom = new RingGeometry(CURSOR_SEGS, D_, Q_, 1);
    brushCursorGeom.rotateX(-Math.PI * 0.5);
    const ot_ = brushCursorGeom.attributes.position;
    const brushCursorGeom_2 = new Float32Array(ot_.count * 2);
    for (let brushCursorGeom = 0; brushCursorGeom < ot_.count; brushCursorGeom++) {
      brushCursorGeom_2[brushCursorGeom * 2] = ot_.getX(brushCursorGeom);
      brushCursorGeom_2[brushCursorGeom * 2 + 1] = ot_.getZ(brushCursorGeom);
    }
    const brushCursorMat = new MeshBasicMaterial({
      color: re_,
      transparent: true,
      opacity: se_,
      side: DoubleSide,
      depthWrite: false
    });
    const brushCursor = new Mesh(brushCursorGeom, brushCursorMat);
    brushCursor.frustumCulled = false;
    brushCursor.renderOrder = brushLinePositions;
    return {
      mesh: brushCursor,
      geom: brushCursorGeom,
      mat: brushCursorMat,
      baseXZ: brushCursorGeom_2
    };
  }
  const brushCursorMat = buildBrushRing(0.9, 1, 64, 2362145, 0.92, 11);
  const Te_ = buildBrushRing(0.74, 0.93, 64, 14269131, 0.4, 10);
  const xe_ = buildBrushRing(0, 0.065, 24, 2362145, 0.72, 12);
  brushCursor.add(Te_.mesh, brushCursorMat.mesh, xe_.mesh);
  scene.add(brushCursor);
  function updateTerrainBrushCursor(cx, cz, radius, radius_2, se_) {
    const pos = cx.geom.attributes.position;
    const CURSOR_SEGS = cx.baseXZ;
    for (let i = 0; i < pos.count; i++) {
      const wx = cz + CURSOR_SEGS[i * 2] * radius_2;
      const wz = radius + CURSOR_SEGS[i * 2 + 1] * radius_2;
      const wy = terrainEngine.getHeight(wx, wz) + se_;
      pos.setXYZ(i, wx, wy, wz);
    }
    pos.needsUpdate = true;
  }
  function updateTerrainBrushCursor_2(N_, D_, Q_) {
    updateTerrainBrushCursor(brushCursorMat, N_, D_, Q_, 0.085);
    updateTerrainBrushCursor(Te_, N_, D_, Q_, 0.075);
    updateTerrainBrushCursor(xe_, N_, D_, Math.max(0.55, Math.min(1.4, Q_ * 0.5)), 0.095);
  }
  const drawPreviewGroup = new Group();
  scene.add(drawPreviewGroup);
  function rebuildDrawPreview(hoverPt = null) {
    while (drawPreviewGroup.children.length) {
      const c = drawPreviewGroup.children.pop();
      if (c.geometry) {
        c.geometry.dispose();
      }
      if (c.material) {
        c.material.dispose();
      }
    }
    const pts = [...state.drawPoints];
    if (hoverPt) {
      pts.push(hoverPt);
    }
    if (pts.length === 0) {
      return;
    }
    const dotGeom = new SphereGeometry(0.11, 12, 10);
    const dotMat = new MeshBasicMaterial({
      color: 2362145
    });
    for (const p of state.drawPoints) {
      const m = new Mesh(dotGeom, dotMat);
      m.position.set(p.x, terrainEngine.getHeight(p.x, p.z) + 0.09, p.z);
      drawPreviewGroup.add(m);
    }
    if (pts.length >= 2) {
      const linePts = pts.map(p => new Vector3(p.x, terrainEngine.getHeight(p.x, p.z) + 0.09, p.z));
      if (state.drawPoints.length >= 3) {
        linePts.push(linePts[0].clone());
      }
      const lineGeom = new BufferGeometry().setFromPoints(linePts);
      const lineMat = new LineBasicMaterial({
        color: 14269131
      });
      drawPreviewGroup.add(new Line(lineGeom, lineMat));
    }
  }
  updateSkirtElevation();
  deckContext.conformToTerrain();
  buildShowcaseNZGarden(engine, propsEngine);
  heroEnv.conformToTerrain();
  grassField.rebuild(engine, poolEngine, archEngine);
  updateNZSun(state.sunHour, true);
  updateSlopeReadout();
  const raycaster = new Raycaster();
  const pointer = new Vector2();
  const navHintEl = document.getElementById("nav-hint");
  let isPainting = false;
  let lastPaintPos = false;
  let spaceHeld = false;
  const activeTouches = new Set();
  const heldKeys = new Set();
  let lastPaintPos_2 = new Vector3(999, 0, 999);
  function setRayFromPointer(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = (clientX - rect.left) / rect.width * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
  }
  function raycastTerrain(N_, D_) {
    setRayFromPointer(N_, D_);
    const hits = raycaster.intersectObject(terrainMesh, false);
    if (hits.length > 0) {
      return hits[0];
    } else {
      return null;
    }
  }
  function hitPoolWater(N_, D_) {
    if (!poolEngine.waterMesh || !poolEngine.group.visible) {
      return null;
    }
    setRayFromPointer(N_, D_);
    const Q_ = raycaster.intersectObject(poolEngine.waterMesh, false);
    if (Q_.length > 0) {
      return Q_[0];
    } else {
      return null;
    }
  }
  function hitsBuildingAt(pt, D_, Q_) {
    setRayFromPointer(pt, D_);
    const re_ = [];
    if (archEngine.group && archEngine.group.visible) {
      re_.push(archEngine.group);
    }
    if (poolEngine.group && poolEngine.group.visible) {
      re_.push(poolEngine.group);
    }
    if (re_.length === 0) {
      return false;
    }
    const se_ = raycaster.intersectObjects(re_, true);
    return se_.length > 0 && se_[0].distance < Q_ - 0.05;
  }
  function applyBrushAt(pt) {
    if (state.tool === "paint-mix") {
      const comp = NZ_COMPOSITIONS.find(c => c.id === state.selectedCompositionId) || NZ_COMPOSITIONS[0];
      engine.paintCompositionBrush(pt.x, pt.z, state.brushRadius, comp, state.densityMult, state.clumping);
    } else if (state.tool === "paint-plant") {
      engine.paintSpeciesBrush(pt.x, pt.z, state.brushRadius, state.selectedPlantId, state.densityMult, true);
    } else if (state.tool === "paint-surface") {
      engine.paintSurfaceDisc(pt.x, pt.z, state.brushRadius, state.selectedSurfaceChannel, 0.88, 0.6);
    } else if (state.tool === "erase") {
      engine.erasePlantsInRadius(pt.x, pt.z, state.brushRadius);
      for (const fn of hooks.erase) fn(pt, state.brushRadius);
    } else {
      for (const fn of hooks.brush) fn(state.tool, pt, state.brushRadius, state.densityMult);
    }
    refreshSolarHeatmapIfActive();
    updateStatsUI();
  }
  function updateNavHint() {
    if (!navHintEl) {
      return;
    }
    if (spaceHeld) {
      navHintEl.textContent = "Space held · Left-drag to orbit · Shift+drag to pan · Scroll to zoom";
      navHintEl.classList.add("orbit-active");
      return;
    }
    const N_ = state.tool === "orbit";
    navHintEl.classList.toggle("orbit-active", N_);
    if (N_) {
      navHintEl.textContent = "Left-drag to orbit · Shift+drag to pan · Scroll to zoom · WASD to glide";
    } else if (state.tool === "draw-bed") {
      navHintEl.textContent = "Click terrain to trace bed · Right-drag, Space+drag or WASD to move";
    } else if (state.tool === "place-prop") {
      navHintEl.textContent = "Click terrain to place feature · Right-drag, Space+drag or WASD to move";
    } else if (state.tool === "erase") {
      navHintEl.textContent = "Left-drag terrain to erase · Right-drag, Space+drag or WASD to move";
    } else {
      navHintEl.textContent = "Left-drag terrain to paint · Right-drag, Space+drag or WASD to move";
    }
  }
  function updateControlBindings() {
    const isOrbit = state.tool === "orbit" || spaceHeld;
    controls.mouseButtons.LEFT = isOrbit ? MOUSE.ROTATE : null;
    controls.mouseButtons.MIDDLE = MOUSE.ROTATE;
    controls.mouseButtons.RIGHT = MOUSE.ROTATE;
    controls.touches.ONE = isOrbit ? TOUCH.ROTATE : null;
    controls.touches.TWO = TOUCH.DOLLY_PAN;
    renderer.domElement.style.cursor = isOrbit ? "grab" : "crosshair";
    const colors = {
      "paint-mix": 2362145,
      "paint-plant": 9529968,
      "paint-surface": 11828018,
      "place-prop": 6638158,
      erase: 10169388,
      "draw-bed": 2362145,
      orbit: 16777215
    };
    const colors_2 = {
      "paint-mix": 14269131,
      "paint-plant": 14269131,
      "paint-surface": 15978908,
      "place-prop": 14269131,
      erase: 16557477,
      "draw-bed": 14269131,
      orbit: 16777215
    };
    const re_ = colors[state.tool] || 2362145;
    brushCursorMat.mat.color.setHex(re_);
    xe_.mat.color.setHex(re_);
    Te_.mat.color.setHex(colors_2[state.tool] || 14269131);
    if (isOrbit) {
      brushCursor.visible = false;
    }
    document.getElementById("draw-hint").classList.toggle("hidden", state.tool !== "draw-bed");
    updateNavHint();
  }
  renderer.domElement.addEventListener("contextmenu", e => e.preventDefault());
  renderer.domElement.addEventListener("pointermove", e => {
    if (!isPainting && !lastPaintPos && e.buttons === 0) {
      const se_ = hitPoolWater(e.clientX, e.clientY);
      if (se_) {
        poolEngine.triggerRippleAtWorldPoint(se_.point, 0.55, true);
      }
    }
    if (state.tool === "orbit" || spaceHeld || lastPaintPos || activeTouches.size >= 2) {
      brushCursor.visible = false;
      return;
    }
    const pt = raycastTerrain(e.clientX, e.clientY);
    if (!pt || !isPainting && hitsBuildingAt(e.clientX, e.clientY, pt.distance)) {
      brushCursor.visible = false;
      return;
    }
    const pt_2 = pt.point;
    brushCursor.visible = true;
    const cursorR = state.tool === "draw-bed" ? 0.35 : state.tool === "place-prop" ? 0.65 : state.brushRadius;
    updateTerrainBrushCursor_2(pt_2.x, pt_2.z, cursorR);
    if (state.tool === "draw-bed" && state.drawPoints.length > 0) {
      rebuildDrawPreview(pt_2);
    }
    if (isPainting && state.tool !== "place-prop") {
      const step2 = state.tool === "paint-surface" ? state.brushRadius * 0.22 : state.brushRadius * 0.42;
      if (pt_2.distanceTo(lastPaintPos_2) >= step2) {
        applyBrushAt(pt_2);
        lastPaintPos_2.copy(pt_2);
      }
    }
  });
  renderer.domElement.addEventListener("pointerdown", e => {
    camAnim = null;
    if (e.pointerType === "touch" && (activeTouches.add(e.pointerId), activeTouches.size >= 2)) {
      isPainting = false;
      brushCursor.visible = false;
      controls.touches.ONE = TOUCH.ROTATE;
      controls.touches.TWO = TOUCH.DOLLY_PAN;
      return;
    }
    if (e.button === 2) {
      isPainting = false;
      lastPaintPos = true;
      brushCursor.visible = false;
      controls.mouseButtons.RIGHT = e.shiftKey ? MOUSE.PAN : MOUSE.ROTATE;
      return;
    }
    if (e.button === 1) {
      isPainting = false;
      lastPaintPos = true;
      brushCursor.visible = false;
      controls.mouseButtons.MIDDLE = e.shiftKey ? MOUSE.PAN : MOUSE.ROTATE;
      return;
    }
    if (e.button !== 0) {
      return;
    }
    const D_ = hitPoolWater(e.clientX, e.clientY);
    if (D_) {
      poolEngine.triggerRippleAtWorldPoint(D_.point, 1.2, false);
    }
    if (state.tool === "orbit" || spaceHeld) {
      controls.mouseButtons.LEFT = e.shiftKey ? MOUSE.PAN : MOUSE.ROTATE;
      renderer.domElement.style.cursor = "grabbing";
      return;
    }
    const pt = raycastTerrain(e.clientX, e.clientY);
    if (!pt || !!D_ || hitsBuildingAt(e.clientX, e.clientY, pt.distance)) {
      lastPaintPos = true;
      isPainting = false;
      brushCursor.visible = false;
      controls.mouseButtons.LEFT = e.shiftKey ? MOUSE.PAN : MOUSE.ROTATE;
      renderer.domElement.style.cursor = "grabbing";
      return;
    }
    controls.mouseButtons.LEFT = null;
    const pt_2 = pt.point;
    if (state.tool === "draw-bed") {
      state.drawPoints.push({
        x: pt_2.x,
        z: pt_2.z
      });
      rebuildDrawPreview(pt_2);
      return;
    }
    if (state.tool === "place-prop") {
      engine.pushUndoState();
      propsEngine.addProp(state.selectedPropId, pt_2.x, pt_2.z);
      updateStatsUI();
      return;
    }
    engine.pushUndoState();
    isPainting = true;
    lastPaintPos_2.copy(pt_2);
    applyBrushAt(pt_2);
  }, {
    capture: true
  });
  function endPointerGesture(N_) {
    if (N_ && N_.pointerType === "touch") {
      activeTouches.delete(N_.pointerId);
    }
    isPainting = false;
    lastPaintPos = false;
    updateControlBindings();
  }
  window.addEventListener("pointerup", endPointerGesture);
  window.addEventListener("pointercancel", endPointerGesture);
  renderer.domElement.addEventListener("dblclick", () => {
    if (state.tool === "draw-bed" && state.drawPoints.length >= 3) {
      finishDrawingBed();
    }
  });
  function finishDrawingBed() {
    if (state.drawPoints.length < 3) {
      return;
    }
    engine.pushUndoState();
    const comp = NZ_COMPOSITIONS.find(c => c.id === state.selectedCompositionId) || NZ_COMPOSITIONS[0];
    engine.createBed(state.drawPoints, comp, state.selectedEdgingId, state.densityMult, state.clumping);
    state.drawPoints = [];
    rebuildDrawPreview(null);
    refreshSolarHeatmapIfActive();
    updateStatsUI();
  }
  const photoFileInput = document.getElementById("file-site-photo");
  const dropOverlay = document.getElementById("photo-drop-overlay");
  const siteStatusEl = document.getElementById("site-status");
  document.getElementById("btn-load-photo").addEventListener("click", () => photoFileInput.click());
  photoFileInput.addEventListener("change", async () => {
    const f = photoFileInput.files && photoFileInput.files[0];
    if (f) {
      try {
        const res = await photoMatch.loadPhotoFile(f);
        siteStatusEl.textContent = `Photo Match: ${res.name} (Horizon ${Math.round(res.horizonRatio * 100)}%)`;
      } catch (err) {
        siteStatusEl.textContent = `Photo error: ${err.message}`;
      }
      photoFileInput.value = "";
    }
  });
  document.getElementById("btn-auto-horizon").addEventListener("click", () => {
    const res = photoMatch.autoAlignHorizon();
    siteStatusEl.textContent = `Horizon aligned (${Math.round(res.horizonRatio * 100)}%, Pitch ${res.horizonPitchDeg.toFixed(1)}°, FOV ${res.lensFov}°)`;
  });
  document.getElementById("btn-clear-photo").addEventListener("click", () => {
    photoMatch.clearPhoto();
    siteStatusEl.textContent = terrainEngine.siteLabel;
  });
  let dragDepth = 0;
  window.addEventListener("dragenter", e => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files")) {
      e.preventDefault();
      dragDepth++;
      dropOverlay.classList.remove("hidden");
    }
  });
  window.addEventListener("dragover", e => {
    e.preventDefault();
  });
  window.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      dropOverlay.classList.add("hidden");
    }
  });
  window.addEventListener("drop", async e => {
    e.preventDefault();
    dragDepth = 0;
    dropOverlay.classList.add("hidden");
    const files = e.dataTransfer && e.dataTransfer.files;
    if (!files || files.length === 0) {
      return;
    }
    const f = files[0];
    if (/image\/(jpeg|png|webp)/i.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name)) {
      try {
        const res = await photoMatch.loadPhotoFile(f);
        siteStatusEl.textContent = `Photo Match: ${res.name} (Horizon ${Math.round(res.horizonRatio * 100)}%)`;
      } catch (err) {
        siteStatusEl.textContent = `Photo drop error: ${err.message}`;
      }
    }
  });
  const presetSelect = document.getElementById("terrain-preset");
  for (const preset of NZ_TERRAIN_PRESETS) {
    const opt = document.createElement("option");
    opt.value = preset.id;
    opt.textContent = preset.name;
    presetSelect.appendChild(opt);
  }
  presetSelect.value = terrainEngine.currentPresetId;
  presetSelect.addEventListener("change", () => {
    terrainEngine.applyPreset(presetSelect.value, true);
  });
  const linzKeyInput = document.getElementById("linz-api-key");
  try {
    const savedKey = localStorage.getItem(LINZ_KEY_STORAGE);
    if (savedKey) {
      linzKeyInput.value = savedKey;
    }
  } catch {}
  linzKeyInput.addEventListener("input", () => {
    try {
      localStorage.setItem(LINZ_KEY_STORAGE, linzKeyInput.value.trim());
    } catch {}
  });
  const addressInput = document.getElementById("nz-address");
  const loadAddrBtn = document.getElementById("btn-load-address");
  async function handleLoadAddress() {
    const q = addressInput.value.trim();
    if (!q) {
      siteStatusEl.textContent = "Enter an NZ address to fetch elevation…";
      return;
    }
    loadAddrBtn.disabled = true;
    loadAddrBtn.textContent = "…";
    try {
      const res = await terrainEngine.loadNZAddress(q, linzKeyInput.value.trim(), msg => {
        siteStatusEl.textContent = msg;
      });
      siteStatusEl.textContent = res.summary;
    } catch (err) {
      siteStatusEl.textContent = `Error: ${err.message}`;
    } finally {
      loadAddrBtn.disabled = false;
      loadAddrBtn.textContent = "Load";
    }
  }
  loadAddrBtn.addEventListener("click", handleLoadAddress);
  addressInput.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      handleLoadAddress();
    }
  });
  const geoFileInput = document.getElementById("file-geojson");
  document.getElementById("btn-import-geojson").addEventListener("click", () => geoFileInput.click());
  geoFileInput.addEventListener("change", async () => {
    const f = geoFileInput.files && geoFileInput.files[0];
    if (f) {
      try {
        const text = await f.text();
        const res = terrainEngine.importGeoJSON(text);
        const areaTxt = res.parcelAreaM2 ? ` · ${Math.round(res.parcelAreaM2)} m²` : "";
        siteStatusEl.textContent = `Loaded ${res.count} LINZ parcel(s)${areaTxt} · ${res.crs}`;
      } catch (err) {
        siteStatusEl.textContent = `GeoJSON error: ${err.message}`;
      }
      geoFileInput.value = "";
    }
  });
  const glbFileInput = document.getElementById("file-glb");
  document.getElementById("btn-import-glb").addEventListener("click", () => glbFileInput.click());
  glbFileInput.addEventListener("change", async () => {
    const f = glbFileInput.files && glbFileInput.files[0];
    if (f) {
      try {
        const buf = await f.arrayBuffer();
        const res = await terrainEngine.importGLBArrayBuffer(buf, f.name, 0, 0);
        siteStatusEl.textContent = `Imported 3D model: ${res.filename}`;
      } catch (err) {
        siteStatusEl.textContent = `GLB error: ${err.message}`;
      }
      glbFileInput.value = "";
    }
  });
  function exportSceneToGLB() {
    const exportRoot = new Group();
    exportRoot.name = "assembl_nz_site_v7";
    const addSanitizedGroup = (srcGroup, label2) => {
      if (!srcGroup || !srcGroup.visible) {
        return;
      }
      const g = new Group();
      g.name = label2;
      srcGroup.updateMatrixWorld(true);
      srcGroup.traverse(obj => {
        if (!obj.isMesh || !obj.geometry || !obj.visible) {
          return;
        }
        let mat = obj.material;
        if (mat && (mat.isNodeMaterial || mat.type === "MeshStandardNodeMaterial" || mat.type === "MeshPhysicalNodeMaterial")) {
          mat = new MeshStandardMaterial({
            color: label2 === "Pool_F9" ? "#1fb6d4" : "#6c8752",
            roughness: label2 === "Pool_F9" ? 0.12 : 0.88,
            metalness: 0.04,
            transparent: !!mat.transparent,
            opacity: mat.transparent ? 0.72 : 1
          });
        }
        const clone2 = new Mesh(obj.geometry, mat);
        clone2.matrixAutoUpdate = false;
        clone2.matrix.copy(obj.matrixWorld);
        g.add(clone2);
      });
      if (g.children.length > 0) {
        exportRoot.add(g);
      }
    };
    const terrainExport = new Mesh(terrainEngine.geometry, new MeshStandardMaterial({
      color: "#5c7c42",
      roughness: 0.92,
      metalness: 0
    }));
    terrainExport.name = "NZ_Terrain_DEM";
    exportRoot.add(terrainExport);
    addSanitizedGroup(archEngine.group, "NZ_Architecture");
    addSanitizedGroup(archEngine.dxfGroup, "DXF_FloorPlan");
    addSanitizedGroup(poolEngine.group, "Pool_F9");
    addSanitizedGroup(engine.edgingGroup, "Planting_Bed_Edging");
    addSanitizedGroup(terrainEngine.buildingGroup, "LINZ_Buildings");
    const exporter = new GLTFExporter();
    return new Promise((resolve, reject) => {
      exporter.parse(exportRoot, result => {
        const blob = new Blob([result], {
          type: "model/gltf-binary"
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `assembl-nz-site-${new Date().toISOString().slice(0, 10)}.glb`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        resolve({
          bytes: blob.size
        });
      }, err => reject(err), {
        binary: true
      });
    });
  }
  const exportGlbBtn = document.getElementById("btn-export-glb");
  exportGlbBtn.addEventListener("click", async () => {
    const prevTxt = exportGlbBtn.textContent;
    exportGlbBtn.disabled = true;
    exportGlbBtn.textContent = "Exporting .glb…";
    try {
      const res = await exportSceneToGLB();
      exportGlbBtn.textContent = `Exported (${(res.bytes / 1024).toFixed(0)} KB)`;
      setTimeout(() => {
        exportGlbBtn.textContent = prevTxt;
      }, 2200);
    } catch (err) {
      console.error("GLB export error:", err);
      exportGlbBtn.textContent = "Export failed";
      setTimeout(() => {
        exportGlbBtn.textContent = prevTxt;
      }, 2200);
    } finally {
      exportGlbBtn.disabled = false;
    }
  });
  const edgingSelect = document.getElementById("edging-select");
  for (const ed of NZ_EDGINGS) {
    const opt = document.createElement("option");
    opt.value = ed.id;
    opt.textContent = ed.pricePerM > 0 ? `${ed.name} (~$${ed.pricePerM}/m)` : ed.name;
    edgingSelect.appendChild(opt);
  }
  edgingSelect.addEventListener("change", () => {
    state.selectedEdgingId = edgingSelect.value;
    if (engine.beds.length > 0) {
      engine.setBedEdging(engine.beds[engine.beds.length - 1].id, state.selectedEdgingId);
      updateStatsUI();
    }
  });
  function setTool(toolId) {
    state.tool = toolId;
    if (toolId !== "draw-bed") {
      state.drawPoints = [];
      rebuildDrawPreview(null);
    }
    document.querySelectorAll(".tool-btn").forEach(b => b.classList.toggle("active", b.dataset.tool === toolId));
    if (toolId === "paint-mix" || toolId === "draw-bed") {
      setTab("compositions");
    }
    if (toolId === "paint-plant") {
      setTab("plants");
    }
    if (toolId === "paint-surface") {
      setTab("surfaces");
    }
    if (toolId === "place-prop") {
      setTab("props");
    }
    updateControlBindings();
  }
  document.querySelectorAll(".tool-btn").forEach(btn => {
    btn.addEventListener("click", () => setTool(btn.dataset.tool));
  });
  function setTab(tabId) {
    state.tab = tabId;
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === tabId));
    document.getElementById("plant-cat-row").classList.toggle("hidden", tabId !== "plants");
    document.getElementById("surface-cat-row").classList.toggle("hidden", tabId !== "surfaces");
    renderCardsRail();
  }
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      setTab(btn.dataset.tab);
      if (btn.dataset.tab === "compositions" && state.tool !== "draw-bed") {
        setTool("paint-mix");
      }
      if (btn.dataset.tab === "plants") {
        setTool("paint-plant");
      }
      if (btn.dataset.tab === "surfaces") {
        setTool("paint-surface");
      }
      if (btn.dataset.tab === "props") {
        setTool("place-prop");
      }
    });
  });
  document.querySelectorAll(".cat-pill").forEach(btn => {
    btn.addEventListener("click", () => {
      state.plantCat = btn.dataset.cat;
      document.querySelectorAll(".cat-pill").forEach(b => b.classList.toggle("active", b === btn));
      renderCardsRail();
    });
  });
  document.querySelectorAll(".surf-pill").forEach(btn => {
    btn.addEventListener("click", () => {
      state.surfaceCat = btn.dataset.surfcat;
      document.querySelectorAll(".surf-pill").forEach(b => b.classList.toggle("active", b === btn));
      renderCardsRail();
    });
  });
  function renderCardsRail() {
    const rail = document.getElementById("cards-rail");
    rail.innerHTML = "";
    if (state.tab === "compositions") {
      for (const comp of NZ_COMPOSITIONS) {
        const card = document.createElement("div");
        card.className = "card" + (comp.id === state.selectedCompositionId ? " active" : "");
        card.innerHTML = `
          <div class="palette-bar">${comp.palette.map(c => `<span style="background:${c}"></span>`).join("")}</div>
          <div class="card-title">${comp.name}</div>
          <div class="card-sub">${comp.subtitle}</div>
          <div class="card-meta"><span>${comp.soil}</span><span>${comp.density}/m²</span></div>
        `;
        card.addEventListener("click", () => {
          state.selectedCompositionId = comp.id;
          renderCardsRail();
        });
        rail.appendChild(card);
      }
    } else if (state.tab === "plants") {
      const list = state.plantCat === "all" ? NZ_PLANTS : NZ_PLANTS.filter(p => p.category === state.plantCat);
      for (const p of list) {
        const card = document.createElement("div");
        card.className = "card" + (p.id === state.selectedPlantId ? " active" : "");
        const bloomStr = p.bloomStart < 12.5 ? `${NZ_MONTHS[Math.floor(p.bloomStart) % 12]}–${NZ_MONTHS[Math.floor(p.bloomEnd) % 12]}` : "Evergreen";
        card.innerHTML = `
          <div class="plant-swatch-row">
            <span class="plant-dot" style="background:${p.swatch}"></span>
            <span class="card-title">${p.maori}</span>
          </div>
          <div class="card-sub"><em>${p.botanical}</em></div>
          <div class="card-meta"><span>${bloomStr}</span><span>$${p.priceNZD.toFixed(0)}</span></div>
        `;
        card.addEventListener("click", () => {
          state.selectedPlantId = p.id;
          setTool("paint-plant");
          renderCardsRail();
        });
        rail.appendChild(card);
      }
    } else if (state.tab === "surfaces") {
      const list = state.surfaceCat === "all" ? NZ_SURFACES : NZ_SURFACES.filter(s => s.category === state.surfaceCat);
      for (const s of list) {
        const card = document.createElement("div");
        card.className = "card" + (s.channel === state.selectedSurfaceChannel ? " active" : "");
        const priceTag = s.depth > 0 ? `$${s.pricePerM3}/m³` : `$${s.pricePerM2}/m²`;
        card.innerHTML = `
          <div class="surface-preview" style="background:${s.swatch}"></div>
          <div class="card-title">${s.name}</div>
          <div class="card-sub">${s.spec}</div>
          <div class="card-meta"><span>${s.brand}</span><span>${priceTag}</span></div>
        `;
        card.addEventListener("click", () => {
          state.selectedSurfaceChannel = s.channel;
          setTool("paint-surface");
          renderCardsRail();
        });
        rail.appendChild(card);
      }
    } else {
      for (const pr of NZ_GARDEN_PROPS) {
        const card = document.createElement("div");
        card.className = "card" + (pr.id === state.selectedPropId ? " active" : "");
        card.innerHTML = `
          <div class="plant-swatch-row">
            <span class="plant-dot" style="background:${pr.swatch}"></span>
            <span class="card-title">${pr.name}</span>
          </div>
          <div class="card-sub">${pr.subtitle}</div>
          <div class="card-meta"><span>${pr.category}</span><span>$${pr.priceNZD}</span></div>
        `;
        card.addEventListener("click", () => {
          state.selectedPropId = pr.id;
          setTool("place-prop");
          renderCardsRail();
        });
        rail.appendChild(card);
      }
    }
  }
  const bindSlider = (id, lblId, fmt, fn) => {
    const el = document.getElementById(id);
    const lbl = document.getElementById(lblId);
    el.addEventListener("input", () => {
      const v = parseFloat(el.value);
      lbl.textContent = fmt(v);
      fn(v);
    });
  };
  bindSlider("brush-size", "lbl-brush", v => `${v.toFixed(1)} m`, v => {
    state.brushRadius = v;
  });
  bindSlider("density-mult", "lbl-density", v => `${v.toFixed(1)}×`, v => {
    state.densityMult = v;
  });
  bindSlider("clump-slider", "lbl-clump", v => `${Math.round(v * 100)}%`, v => {
    state.clumping = v;
  });
  bindSlider("photo-eye-height", "lbl-eye-height", v => `${v.toFixed(2)} m`, v => photoMatch.setEyeHeight(v));
  bindSlider("photo-horizon-pitch", "lbl-horizon-pitch", v => `${v.toFixed(1)}°`, v => photoMatch.setHorizonPitch(v));
  bindSlider("photo-lens-fov", "lbl-lens-fov", v => `${Math.round(v)}°`, v => photoMatch.setLensFov(v));
  bindSlider("photo-parcel-bearing", "lbl-parcel-bearing", v => `${Math.round(v)}°`, v => photoMatch.setParcelBearing(v));
  document.getElementById("btn-regenerate").addEventListener("click", () => {
    if (engine.beds.length === 0) {
      return;
    }
    engine.pushUndoState();
    const comp = NZ_COMPOSITIONS.find(c => c.id === state.selectedCompositionId) || NZ_COMPOSITIONS[0];
    engine.regenerateBed(engine.beds[engine.beds.length - 1].id, comp, true);
    refreshSolarHeatmapIfActive();
    updateStatsUI();
  });
  document.getElementById("btn-reshuffle").addEventListener("click", () => {
    if (engine.beds.length === 0) {
      return;
    }
    engine.pushUndoState();
    const lastBed = engine.beds[engine.beds.length - 1];
    const comp = NZ_COMPOSITIONS.find(c => c.id === lastBed.compositionId) || NZ_COMPOSITIONS[0];
    engine.regenerateBed(lastBed.id, comp, true);
    refreshSolarHeatmapIfActive();
    updateStatsUI();
  });
  const labourChk = document.getElementById("chk-include-labour");
  labourChk.addEventListener("change", () => {
    state.includeLabour = labourChk.checked;
    updateStatsUI();
  });
  document.getElementById("btn-export-quote").addEventListener("click", () => {
    const poolQ = poolEngine.getQuantities();
    const q = computeClientQuote(engine, propsEngine, {
      includeLabour: state.includeLabour,
      poolQuantities: poolQ
    });
    updateStatsUI();
    const maturityYear = document.getElementById("maturity-slider")?.value || "4";
    exportClientQuoteHTML(q, {
      siteLabel: terrainEngine.siteLabel,
      slopeLabel: document.getElementById("slope-readout").textContent,
      seasonLabel: document.getElementById("season-label").textContent,
      yearLabel: `Yr ${maturityYear}`
    });
  });
  function export2DPlan() {
    const prevPos = camera.position.clone();
    const prevTarget = controls.target.clone();
    const prevCursorVis = brushCursor.visible;
    brushCursor.visible = false;
    camera.position.set(0, 24.5, 0.05);
    controls.target.set(0, 0, -2.5);
    controls.update();
    renderer.render(scene, camera);
    let planImageDataUrl = "";
    try {
      planImageDataUrl = renderer.domElement.toDataURL("image/png");
    } catch (err) {
      console.warn("Plan snapshot fallback:", err);
    }
    camera.position.copy(prevPos);
    controls.target.copy(prevTarget);
    brushCursor.visible = prevCursorVis;
    controls.update();
    renderer.render(scene, camera);
    const poolQ = poolEngine.getQuantities();
    const q = computeClientQuote(engine, propsEngine, {
      includeLabour: state.includeLabour,
      poolQuantities: poolQ
    });
    const f9 = poolEngine.checkF9Compliance(engine.plants, PLANT_MAP, propsEngine.props);
    const archM = archEngine.getMetrics();
    const hardPavingM2 = (q.pavingItems || []).reduce((a, b) => a + b.areaM2, 0);
    const comp = complianceEngine.evaluate({
      parcelAreaM2: terrainEngine.parcelAreaM2 || 900,
      roofAreaM2: archM.roofAreaM2,
      poolFootprintM2: poolQ.footprintM2,
      hardPavingM2: hardPavingM2
    });
    const nectar = computeNectarCalendar(engine.plants);
    const solarStats = poolEngine.lastSolarStats;
    const maturityYear = document.getElementById("maturity-slider")?.value || "4";
    return export2DArchitecturalPlanHTML({
      planImageDataUrl: planImageDataUrl,
      quote: q,
      compliance: comp,
      f9: f9,
      archMetrics: archM,
      solarStats: solarStats,
      nectarCalendar: nectar,
      siteLabel: terrainEngine.siteLabel,
      slopeLabel: document.getElementById("slope-readout").textContent,
      hasRealParcelArea: terrainEngine.hasRealParcelArea,
      seasonLabel: document.getElementById("season-label").textContent,
      yearLabel: `Yr ${maturityYear}`
    });
  }
  document.getElementById("btn-export-plan").addEventListener("click", export2DPlan);
  const seasonSlider = document.getElementById("season-slider");
  const seasonLabel = document.getElementById("season-label");
  function updateSeason(val) {
    const m = (val % 12 + 12) % 12;
    sharedUniforms.uMonth.value = m;
    const idx = Math.floor(m);
    const frac = m - idx;
    const prefix = frac < 0.33 ? "Early" : frac < 0.67 ? "Mid" : "Late";
    seasonLabel.textContent = `${prefix}-${NZ_MONTHS[idx]} · ${NZ_SEASONS[idx]}`;
  }
  seasonSlider.addEventListener("input", () => updateSeason(parseFloat(seasonSlider.value)));
  updateSeason(parseFloat(seasonSlider.value));
  const playBtn = document.getElementById("btn-play-season");
  playBtn.addEventListener("click", () => {
    state.playingSeason = !state.playingSeason;
    playBtn.classList.toggle("playing", state.playingSeason);
    playBtn.textContent = state.playingSeason ? "❚❚" : "▶";
  });
  // Plant maturity: year 1 (just planted) to year 12 (established), drives the growth curves in the plant shaders.
  const maturitySlider = document.getElementById("maturity-slider");
  const maturityLabel = document.getElementById("maturity-label");
  maturitySlider?.addEventListener("input", () => {
    const yr = parseInt(maturitySlider.value, 10);
    sharedUniforms.uYear.value = yr;
    if (maturityLabel) maturityLabel.textContent = `Yr ${yr}`;
  });
  document.getElementById("sun-slider").addEventListener("input", e => updateNZSun(parseFloat(e.target.value), false));
  let camAnim = null;
  function transitionCamera(toPos, toTarget) {
    camAnim = {
      startPos: camera.position.clone(),
      startTarget: controls.target.clone(),
      endPos: toPos.clone(),
      endTarget: toTarget.clone(),
      t: 0
    };
  }
  function applyStudioModelMode(enable) {
    const isModel = !!enable;
    state.modelStudioActive = isModel;
    sharedUniforms.uModelMode.value = isModel ? 1 : 0;
    document.body.classList.toggle("model-mode", isModel);
    renderer.setClearColor(isModel ? 16250354 : 13952757, 1);
    sky.visible = !isModel;
    scene.fog = isModel ? null : defaultArchVizFog;
    skirtMesh.visible = !isModel;
    modelGridGroup.visible = isModel;
    heroEnv.setModelMode(isModel);
    const grassChecked = document.getElementById("chk-v8-grass")?.checked !== false;
    grassField.setVisible(!isModel && !photoMatch.active && grassChecked);
    renderer.toneMappingExposure = isModel ? 1.04 : 1.06;
    scene.environmentIntensity = 0.22;
    updateNZSun(state.sunHour, false);
  }
  function setViewMode(mode) {
    state.modelStudioActive;
    if (mode !== "photo" && photoMatch.active) {
      photoMatch.setActive(false);
    }
    state.viewMode = mode;
    document.getElementById("btn-plan").classList.toggle("active", mode === "plan");
    document.getElementById("btn-3d").classList.toggle("active", mode === "3d");
    document.getElementById("btn-model").classList.toggle("active", mode === "model");
    document.getElementById("btn-photo-match").classList.toggle("active", mode === "photo");
    if (mode === "plan") {
      transitionCamera(new Vector3(0, 23, 0.25), new Vector3(0, 0, -2));
    } else if (mode === "3d") {
      applyStudioModelMode(false);
      if (!state.userPinnedPlantStyle && state.plantStyle !== "photo") {
        setPlantStyle("photo", {
          recordPreference: false
        });
      }
      transitionCamera(new Vector3(11.8, 8.2, 11.8), new Vector3(0.2, 0.8, -1.8));
    } else if (mode === "model") {
      applyStudioModelMode(true);
      if (!state.userPinnedPlantStyle && state.plantStyle !== "mesh3d") {
        setPlantStyle("mesh3d", {
          recordPreference: false
        });
      }
      transitionCamera(new Vector3(12.2, 8.8, 12.2), new Vector3(0.2, 0.6, -1.8));
    } else if (mode === "photo") {
      camAnim = null;
      applyStudioModelMode(false);
      if (!state.userPinnedPlantStyle && state.plantStyle !== "photo") {
        setPlantStyle("photo", {
          recordPreference: false
        });
      }
      photoMatch.setActive(true);
    }
  }
  function focusCamera() {
    if (state.viewMode === "plan") {
      transitionCamera(new Vector3(0, 23, 0.25), new Vector3(0, 0, -2));
    } else if (state.modelStudioActive) {
      transitionCamera(new Vector3(12.2, 8.8, 12.2), new Vector3(0.2, 0.6, -1.8));
    } else {
      transitionCamera(new Vector3(11.8, 8.2, 11.8), new Vector3(0.2, 0.8, -1.8));
    }
  }
  document.getElementById("btn-plan").addEventListener("click", () => setViewMode("plan"));
  document.getElementById("btn-3d").addEventListener("click", () => setViewMode("3d"));
  document.getElementById("btn-model").addEventListener("click", () => setViewMode("model"));
  document.getElementById("btn-focus").addEventListener("click", focusCamera);
  document.getElementById("btn-photo-match").addEventListener("click", () => {
    camAnim = null;
    if (photoMatch.active) {
      photoMatch.setActive(false);
      setViewMode("3d");
    } else {
      setViewMode("photo");
    }
  });
  function reshuffleAllBeds() {
    if (engine.beds.length !== 0) {
      engine.pushUndoState();
      for (const bed of engine.beds) {
        const comp = NZ_COMPOSITIONS.find(c => c.id === bed.compositionId) || NZ_COMPOSITIONS[0];
        engine.regenerateBed(bed.id, comp, true);
      }
      refreshSolarHeatmapIfActive();
      updateStatsUI();
    }
  }
  const dockReshuffleBtn = document.getElementById("btn-dock-reshuffle");
  if (dockReshuffleBtn) {
    dockReshuffleBtn.addEventListener("click", reshuffleAllBeds);
  }
  function setPlantStyle(style, engine_i = {}) {
    const next = style === "mesh3d" ? "mesh3d" : "photo";
    state.plantStyle = next;
    if (engine_i.recordPreference !== false && !state.modelStudioActive && state.viewMode !== "model") {
      state.preferred3DPlantStyle = next;
    }
    engine.setPlantStyle(next);
    document.getElementById("btn-plants-photo")?.classList.toggle("active", next === "photo");
    document.getElementById("btn-plants-3d")?.classList.toggle("active", next === "mesh3d");
  }
  document.getElementById("btn-plants-photo")?.addEventListener("click", () => {
    state.userPinnedPlantStyle = true;
    setPlantStyle("photo");
  });
  document.getElementById("btn-plants-3d")?.addEventListener("click", () => {
    state.userPinnedPlantStyle = true;
    setPlantStyle("mesh3d");
  });
  document.getElementById("btn-undo").addEventListener("click", () => {
    if (engine.undo()) {
      updateStatsUI();
    }
  });
  document.getElementById("btn-redo").addEventListener("click", () => {
    if (engine.redo()) {
      updateStatsUI();
    }
  });
  const MOVE_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
  window.addEventListener("keydown", e => {
    if (!document.activeElement || !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName) && !document.activeElement.isContentEditable) {
      if (e.code === "Space") {
        e.preventDefault();
        if (!spaceHeld) {
          spaceHeld = true;
          updateControlBindings();
        }
        return;
      }
      if (MOVE_KEYS.has(e.code)) {
        if (e.code.startsWith("Arrow")) {
          e.preventDefault();
        }
        heldKeys.add(e.code);
        return;
      }
      if (e.key === "1") {
        setTool("paint-mix");
      }
      if (e.key === "2") {
        setTool("paint-plant");
      }
      if (e.key === "3") {
        setTool("draw-bed");
      }
      if (e.key === "4") {
        setTool("paint-surface");
      }
      if (e.key === "5") {
        setTool("place-prop");
      }
      if (e.key === "6") {
        setTool("erase");
      }
      if (e.key === "7") {
        setTool("orbit");
      }
      if (e.key === "Enter" && state.tool === "draw-bed") {
        finishDrawingBed();
      }
      if (e.key === "Escape" && state.tool === "draw-bed") {
        state.drawPoints = [];
        rebuildDrawPreview(null);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey ? engine.redo() : engine.undo()) {
          updateStatsUI();
        }
      }
      if (e.key === "[") {
        state.brushRadius = Math.max(0.6, state.brushRadius - 0.3);
        document.getElementById("brush-size").value = state.brushRadius;
        document.getElementById("lbl-brush").textContent = `${state.brushRadius.toFixed(1)} m`;
      }
      if (e.key === "]") {
        state.brushRadius = Math.min(5.5, state.brushRadius + 0.3);
        document.getElementById("brush-size").value = state.brushRadius;
        document.getElementById("lbl-brush").textContent = `${state.brushRadius.toFixed(1)} m`;
      }
    }
  });
  window.addEventListener("keyup", N_ => {
    if (N_.code === "Space") {
      spaceHeld = false;
      updateControlBindings();
    }
    heldKeys.delete(N_.code);
  });
  window.addEventListener("blur", () => {
    spaceHeld = false;
    heldKeys.clear();
    activeTouches.clear();
    isPainting = false;
    lastPaintPos = false;
    updateControlBindings();
  });
  function fmtMoney(v) {
    return `$${Math.round(v).toLocaleString("en-NZ")}`;
  }
  function fmtCompactMoney(v) {
    if (v >= 1000) {
      return `$${(v / 1000).toFixed(1)}k incl. GST`;
    } else {
      return `$${Math.round(v)} incl. GST`;
    }
  }
  function renderNectarCalendarUI() {
    const chartEl = document.getElementById("nectar-chart");
    const badgeEl = document.getElementById("nectar-badge");
    const sumEl = document.getElementById("nectar-summary");
    if (!chartEl) {
      return;
    }
    const cal = computeNectarCalendar(engine.plants);
    if (badgeEl) {
      badgeEl.textContent = `${cal.coveredMonths}/12 MOS`;
      badgeEl.className = "mono-chip " + (cal.coveredMonths >= 9 ? "pass" : "subtle");
    }
    if (sumEl) {
      sumEl.textContent = cal.summary;
    }
    chartEl.innerHTML = cal.months.map(m => {
      const pct = m.score > 0 ? Math.max(18, Math.round(m.score / cal.maxScore * 100)) : 8;
      const cls = m.nectarCount > 0 ? "nectar-bar nectar-rich" : m.score > 0 ? "nectar-bar active" : "nectar-bar";
      return `
        <div class="nectar-col" title="${m.species.length > 0 ? `${m.label}: ${m.species.join(", ")}` : `${m.label}: No blooms`}">
          <div class="nectar-bar-wrap"><div class="${cls}" style="height:${pct}%"></div></div>
          <span class="nectar-lbl">${m.label[0]}</span>
        </div>
      `;
    }).join("");
  }
  function updateStatsUI() {
    const poolQ = poolEngine.getQuantities();
    const q = computeClientQuote(engine, propsEngine, {
      includeLabour: state.includeLabour,
      poolQuantities: poolQ
    });
    const f9 = poolEngine.checkF9Compliance(engine.plants, PLANT_MAP, propsEngine.props);
    const f9El = document.getElementById("f9-badge");
    const poolLbl = document.getElementById("pool-metrics-lbl");
    const consentChip = document.getElementById("pool-consent-chip");
    if (f9El && poolLbl) {
      if (!f9.active) {
        f9El.textContent = "NONE";
        f9El.className = "mono-chip subtle";
        if (consentChip) {
          consentChip.textContent = "NO POOL";
          consentChip.className = "mono-chip subtle";
        }
        poolLbl.textContent = "Select an NZ pool preset above";
      } else {
        f9El.textContent = f9.clashes > 0 ? "Below the F9/AS1 figure — check this" : "Meets the F9/AS1 figure — check this";
        f9El.title = f9.clashes > 0 ? `${f9.clashes} object(s) sit inside the 1.2 m zone outside the barrier. Concept check only; no compliance sign-off.` : "No climbable object found inside the 1.2 m zone by this concept check. No compliance sign-off.";
        f9El.className = "mono-chip " + (f9.clashes > 0 ? "warn" : "pass");
        const consentTxt = f9.over35kL ? "over 35 kL: shell + barrier consent likely — check with council" : "35 kL or less: barrier consent likely — check with council";
        if (consentChip) {
          consentChip.textContent = f9.over35kL ? "OVER 35 KL" : "35 KL OR LESS";
          consentChip.className = "mono-chip " + (f9.over35kL ? "warn" : "pass");
        }
        poolLbl.textContent = `${f9.volumeL.toLocaleString()} L · Cut ${poolQ.excavationM3} m³ · ${consentTxt}`;
      }
    }
    const archM = archEngine.getMetrics();
    const hardPavingM2 = (q.pavingItems || []).reduce((a, b) => a + b.areaM2, 0);
    const activeParcelArea = terrainEngine.parcelAreaM2 || 900;
    const comp = complianceEngine.evaluate({
      parcelAreaM2: activeParcelArea,
      roofAreaM2: archM.roofAreaM2,
      poolFootprintM2: poolQ.footprintM2,
      hardPavingM2: hardPavingM2
    });
    const impPctEl = document.getElementById("lbl-imp-pct");
    const impBarEl = document.getElementById("imp-bar");
    const impBadgeEl = document.getElementById("imp-badge");
    const parcelReadoutEl = document.getElementById("parcel-area-readout");
    const nzsEl = document.getElementById("nzs3604-badge");
    if (impPctEl) {
      impPctEl.textContent = `${comp.imperviousPct.toFixed(1)}% (${Math.round(comp.imperviousM2)} m²)`;
    }
    if (impBarEl) {
      impBarEl.style.width = `${Math.min(100, comp.imperviousPct)}%`;
      impBarEl.classList.toggle("over", !comp.compliant);
    }
    if (impBadgeEl) {
      impBadgeEl.textContent = comp.compliant ? "Within the 60% figure — check this" : "Over the 60% figure — check this";
      impBadgeEl.className = "mono-chip " + (comp.compliant ? "pass" : "warn");
    }
    if (parcelReadoutEl) {
      const srcTag = terrainEngine.hasRealParcelArea ? "LINZ Parcel" : "Parcel";
      parcelReadoutEl.textContent = `${srcTag} ${Math.round(comp.parcelAreaM2)} m² · AUP ${comp.imperviousPct.toFixed(1)}% impervious (concept figure)`;
    }
    if (nzsEl) {
      nzsEl.textContent = archM.nzs3604;
    }
    renderNectarCalendarUI();
    document.getElementById("top-quote-val").textContent = fmtCompactMoney(q.grandTotalInclGst);
    document.getElementById("bom-total").textContent = `${fmtMoney(q.grandTotalInclGst)}`;
    const summaryEl = document.getElementById("quote-summary");
    summaryEl.innerHTML = `
      <div class="q-row"><span>Plants (${q.totalPlants})</span><strong>${fmtMoney(q.plantsSubtotal)}</strong></div>
      <div class="q-row"><span>Bulk Bark &amp; Chip (${q.bulkItems.reduce((a, b) => a + b.volumeM3, 0).toFixed(1)} m³)</span><strong>${fmtMoney(q.bulkSubtotal)}</strong></div>
      <div class="q-row"><span>Paving &amp; Edging</span><strong>${fmtMoney(q.pavingAndEdgingSubtotal)}</strong></div>
      ${q.poolSubtotal > 0 ? `<div class="q-row"><span>NZ Pool, F9 &amp; Consent</span><strong>${fmtMoney(q.poolSubtotal)}</strong></div>` : ""}
      ${q.featuresSubtotal > 0 ? `<div class="q-row"><span>NZ Features (${q.totalProps})</span><strong>${fmtMoney(q.featuresSubtotal)}</strong></div>` : ""}
      ${q.extrasSubtotal > 0 ? `<div class="q-row"><span>Pond, Hive &amp; Moss</span><strong>${fmtMoney(q.extrasSubtotal)}</strong></div>` : ""}
      ${q.includeLabour ? `<div class="q-row"><span>Install Labour (${q.labourHours}h)</span><strong>${fmtMoney(q.labourSubtotal)}</strong></div>` : ""}
      <div class="q-row q-gst"><span>15% NZ GST</span><span>${fmtMoney(q.gstAmount)}</span></div>
      <div class="q-row q-grand"><span>Total incl. GST</span><span>${fmtMoney(q.grandTotalInclGst)}</span></div>
    `;
    if (hooks.afterStats.length) {
      // The editable bill of materials (extras/extrasUI.js) replaces the read-only list below.
      for (const fn of hooks.afterStats) fn(q);
      return;
    }
    const bom = document.getElementById("bom-list");
    if (q.plantItems.length === 0 && q.bulkItems.length === 0 && q.pavingItems.length === 0) {
      bom.innerHTML = "<div class=\"meta-note\">Paint supplies or plants on the terrain to build your NZ Client Quote.</div>";
      return;
    }
    const supplyHtml = q.bulkItems.map(r => `
      <div class="bom-item">
        <span class="bom-swatch" style="background:${r.surface.swatch}"></span>
        <div class="bom-info">
          <div class="bom-name">${r.surface.name}</div>
          <div class="bom-sub">${r.areaM2.toFixed(1)} m² · ${r.volumeM3.toFixed(2)} m³</div>
        </div>
        <div class="bom-qty">${fmtMoney(r.cost)}</div>
      </div>
    `).join("");
    const pavingHtml = q.pavingItems.map(r => `
      <div class="bom-item">
        <span class="bom-swatch" style="background:${r.surface.swatch}"></span>
        <div class="bom-info">
          <div class="bom-name">${r.surface.name}</div>
          <div class="bom-sub">${r.areaM2.toFixed(1)} m² @ $${r.surface.pricePerM2}/m²</div>
        </div>
        <div class="bom-qty">${fmtMoney(r.cost)}</div>
      </div>
    `).join("");
    const plantHtml = q.plantItems.map(row => `
      <div class="bom-item">
        <span class="bom-swatch" style="background:${row.plant.swatch}"></span>
        <div class="bom-info">
          <div class="bom-name">${row.plant.maori}</div>
          <div class="bom-sub">${row.plant.grade} · $${row.plant.priceNZD.toFixed(0)}</div>
        </div>
        <div class="bom-qty">${row.count}×</div>
      </div>
    `).join("");
    bom.innerHTML = supplyHtml + pavingHtml + plantHtml;
  }
  const archSel = document.getElementById("arch-preset");
  ARCH_PRESETS.forEach(p => {
    const o = document.createElement("option");
    o.value = p.id;
    o.textContent = p.name;
    archSel.appendChild(o);
  });
  archSel.value = archEngine.presetId;
  archSel.addEventListener("change", () => {
    archEngine.buildPreset(archSel.value);
    refreshSolarHeatmapIfActive();
    updateStatsUI();
  });
  const cladSel = document.getElementById("cladding-select");
  Object.entries(CLADDING_FINISHES).forEach(([k, v]) => {
    const o = document.createElement("option");
    o.value = k;
    o.textContent = v.name;
    cladSel.appendChild(o);
  });
  cladSel.addEventListener("change", () => archEngine.setCladding(cladSel.value));
  const planInput = document.getElementById("plan-file-input");
  document.getElementById("btn-import-plan").addEventListener("click", () => planInput.click());
  planInput.addEventListener("change", () => {
    const file = planInput.files && planInput.files[0];
    if (file) {
      if (file.name.toLowerCase().endsWith(".dxf")) {
        const r = new FileReader();
        r.onload = () => {
          try {
            archEngine.importDXFFloorPlan(String(r.result), file.name);
            archSel.value = "none";
            refreshSolarHeatmapIfActive();
            updateStatsUI();
          } catch (err) {
            alert(err.message);
          }
        };
        r.readAsText(file);
      } else {
        const r = new FileReader();
        r.onload = () => archEngine.importPlanImage(String(r.result), file.name);
        r.readAsDataURL(file);
      }
      planInput.value = "";
    }
  });
  const toggleHIRB = () => {
    const next = !complianceEngine.hirbGroup.visible;
    complianceEngine.setHIRBVisible(next);
    document.getElementById("btn-hirb").classList.toggle("active", next);
  };
  document.getElementById("btn-hirb").addEventListener("click", toggleHIRB);
  document.getElementById("btn-toggle-hirb").addEventListener("click", toggleHIRB);
  const poolSel = document.getElementById("pool-preset");
  NZ_POOL_PRESETS.forEach(p => {
    const o = document.createElement("option");
    o.value = p.id;
    o.textContent = p.name;
    poolSel.appendChild(o);
  });
  poolSel.value = poolEngine.config.presetId;
  poolSel.addEventListener("change", () => {
    poolEngine.updateConfig({
      presetId: poolSel.value
    });
    refreshSolarHeatmapIfActive();
    updateStatsUI();
  });
  const finSel = document.getElementById("pool-finish");
  Object.entries(POOL_FINISHES).forEach(([k, v]) => {
    const o = document.createElement("option");
    o.value = k;
    o.textContent = v.name;
    finSel.appendChild(o);
  });
  finSel.value = poolEngine.config.finishId;
  finSel.addEventListener("change", () => {
    poolEngine.updateConfig({
      finishId: finSel.value
    });
    updateStatsUI();
  });
  const fenSel = document.getElementById("pool-fence");
  Object.entries(FENCE_TYPES).forEach(([k, v]) => {
    const o = document.createElement("option");
    o.value = k;
    o.textContent = v.name;
    fenSel.appendChild(o);
  });
  fenSel.value = poolEngine.config.fenceType;
  fenSel.addEventListener("change", () => {
    poolEngine.updateConfig({
      fenceType: fenSel.value
    });
    updateStatsUI();
  });
  const poolX = document.getElementById("pool-x");
  const poolZ = document.getElementById("pool-z");
  const poolPosLbl = document.getElementById("lbl-pool-pos");
  const onPoolMove = () => {
    const x = parseFloat(poolX.value);
    const z = parseFloat(poolZ.value);
    poolPosLbl.textContent = `${x.toFixed(1)}, ${z.toFixed(1)} m`;
    poolEngine.updateConfig({
      x: x,
      z: z
    });
    refreshSolarHeatmapIfActive();
    updateStatsUI();
  };
  poolX.addEventListener("input", onPoolMove);
  poolZ.addEventListener("input", onPoolMove);
  document.getElementById("chk-f9-zone").addEventListener("change", e => poolEngine.updateConfig({
    showF9Zone: e.target.checked
  }));
  document.getElementById("chk-heat-pump").addEventListener("change", e => {
    poolEngine.updateConfig({
      heatPump: e.target.checked
    });
    updateStatsUI();
  });
  const solarBtn = document.getElementById("btn-solar-heatmap");
  function toggleSolarHeatmap(forceState = null) {
    const next = forceState !== null ? !!forceState : !poolEngine.config.showSolarHeatmap;
    poolEngine.setSolarHeatmapVisible(next);
    solarBtn.classList.toggle("solar-active", next);
    const solarLbl = document.getElementById("pool-solar-lbl");
    const legend = document.getElementById("solar-legend");
    if (next) {
      const stats = poolEngine.computeSolarHeatmap(archEngine, engine, PLANT_MAP, terrainEngine.siteLat);
      if (stats) {
        solarBtn.textContent = `Sun Hours · ${stats.avgHours.toFixed(1)}h`;
        if (solarLbl) {
          solarLbl.textContent = stats.summary;
        }
        if (legend) {
          legend.classList.remove("hidden");
        }
      }
    } else {
      solarBtn.textContent = "Sun Hours";
      if (legend) {
        legend.classList.add("hidden");
      }
    }
  }
  solarBtn.addEventListener("click", () => toggleSolarHeatmap());
  function inspectPool() {
    const N_ = poolEngine.getInspectCamera();
    if (!N_) {
      return false;
    }
    if (photoMatch.active) {
      photoMatch.setActive(false);
    }
    const D_ = state.modelStudioActive;
    if (D_) {
      applyStudioModelMode(false);
    }
    state.viewMode = "3d";
    if (D_ && state.plantStyle !== state.preferred3DPlantStyle) {
      setPlantStyle(state.preferred3DPlantStyle, {
        recordPreference: false
      });
    }
    document.getElementById("btn-plan")?.classList.remove("active");
    document.getElementById("btn-3d")?.classList.add("active");
    document.getElementById("btn-model")?.classList.remove("active");
    document.getElementById("btn-photo-match")?.classList.remove("active");
    transitionCamera(N_.position, N_.target);
    poolEngine.triggerRipple(0.46, 0.52, 1.2);
    return true;
  }
  const inspectPoolBtn = document.getElementById("btn-inspect-pool");
  if (inspectPoolBtn) {
    inspectPoolBtn.addEventListener("click", inspectPool);
  }
  renderCardsRail();
  updateControlBindings();
  updateStatsUI();
  const chkGrass = document.getElementById("chk-v8-grass");
  const chkTrees = document.getElementById("chk-v8-trees");
  const chkBirds = document.getElementById("chk-v8-birds");
  if (chkGrass) {
    chkGrass.addEventListener("change", e => grassField.setVisible(e.target.checked && !state.modelStudioActive && !photoMatch.active));
  }
  if (chkTrees) {
    chkTrees.addEventListener("change", e => heroEnv.setVisible(e.target.checked));
  }
  if (chkBirds) {
    chkBirds.addEventListener("change", e => birdFlock.setVisible(e.target.checked));
  }
  function renderStudioStill(N_ = false) {
    const D_ = Math.max(320, window.innerWidth || 1440);
    const Q_ = Math.max(240, window.innerHeight || 900);
    const re_ = Math.min(2, 2880 / D_, 1800 / Q_);
    const se_ = Math.max(640, Math.round(D_ * re_));
    const Be_ = Math.max(400, Math.round(Q_ * re_));
    const lt_ = renderer.getPixelRatio();
    const ot_ = brushCursor ? brushCursor.visible : false;
    if (brushCursor) {
      brushCursor.visible = false;
    }
    let gt_ = "";
    try {
      renderer.setPixelRatio(1);
      renderer.setSize(se_, Be_, false);
      camera.aspect = se_ / Be_;
      camera.updateProjectionMatrix();
      engine.updateLOD(camera, true);
      renderer.render(scene, camera);
      const ht_ = document.createElement("canvas");
      ht_.width = se_;
      ht_.height = Be_;
      const Je_ = ht_.getContext("2d");
      if (photoMatch.active && backdropEl && !backdropEl.classList.contains("hidden") && backdropEl.naturalWidth > 0) {
        const Gf_ = backdropEl.naturalWidth / backdropEl.naturalHeight;
        const vT_ = se_ / Be_;
        let zf_ = se_;
        let Of_ = Be_;
        let d0_ = 0;
        let f0_ = 0;
        if (Gf_ > vT_) {
          zf_ = Be_ * Gf_;
          d0_ = (se_ - zf_) * 0.5;
        } else {
          Of_ = se_ / Gf_;
          f0_ = (Be_ - Of_) * 0.5;
        }
        Je_.drawImage(backdropEl, d0_, f0_, zf_, Of_);
      } else {
        Je_.fillStyle = state.modelStudioActive ? "#f7f5f2" : "#d4e6f5";
        Je_.fillRect(0, 0, se_, Be_);
      }
      Je_.drawImage(renderer.domElement, 0, 0, se_, Be_);
      const cs_ = Math.max(44, Math.round(Be_ * 0.036));
      const Li_ = Be_ - cs_;
      Je_.fillStyle = "rgba(246, 241, 237, 0.93)";
      Je_.fillRect(0, Li_, se_, cs_);
      Je_.fillStyle = "rgba(36, 11, 33, 0.14)";
      Je_.fillRect(0, Li_, se_, 1);
      const xi_ = Math.round(cs_ * 0.55);
      const ki_ = Li_ + cs_ * 0.54;
      const or_ = Math.max(15, Math.round(cs_ * 0.44));
      const Va_ = Math.max(11, Math.round(cs_ * 0.25));
      Je_.textBaseline = "middle";
      Je_.font = `500 ${or_}px "Instrument Sans", -apple-system, BlinkMacSystemFont, sans-serif`;
      Je_.fillStyle = "#240B21";
      Je_.fillText("assembl", xi_, ki_);
      const Hu_ = Je_.measureText("assembl").width;
      Je_.fillStyle = "#D9BACB";
      Je_.fillText(".", xi_ + Hu_, ki_);
      const Lf_ = Je_.measureText(".").width;
      const kf_ = state.modelStudioActive ? "SCALE MODEL" : state.viewMode === "plan" ? "2D PLAN" : state.viewMode === "photo" ? "PHOTO MATCH" : "ARCHVIZ 3D";
      Je_.font = `500 ${Va_}px "IBM Plex Mono", ui-monospace, monospace`;
      Je_.fillStyle = "#916A70";
      Je_.fillText(`  LANDSCAPE & POOL STUDIO  ·  ${kf_}`, xi_ + Hu_ + Lf_ + 4, ki_ + 1);
      const Ot_ = (terrainEngine.siteLabel || "Aotearoa Site").split("(")[0].trim();
      const oc_ = document.getElementById("arch-preset")?.selectedOptions?.[0]?.textContent?.trim() || "NZ Architecture";
      const mT_ = `${Ot_}  ·  ${oc_}`;
      Je_.font = `500 ${Va_}px "Instrument Sans", -apple-system, BlinkMacSystemFont, sans-serif`;
      Je_.fillStyle = "#654A4E";
      Je_.textAlign = "center";
      Je_.fillText(mT_, se_ * 0.5, ki_ + 1);
      const gT_ = new Date().toISOString().slice(0, 10);
      const AT_ = document.getElementById("lbl-imp-pct")?.textContent?.split("(")[0]?.trim() || "0%";
      const xT_ = document.getElementById("imp-badge")?.textContent?.trim() || "AUP figure not checked";
      const yT_ = document.getElementById("f9-badge")?.textContent?.trim() || "F9 figure not checked";
      const bT_ = `${gT_}  ·  AUP ${AT_} impervious  ·  concept checks, no compliance sign-off`;
      Je_.font = `500 ${Va_}px "IBM Plex Mono", ui-monospace, monospace`;
      Je_.fillStyle = "#240B21";
      Je_.textAlign = "right";
      Je_.fillText(bT_, se_ - xi_, ki_ + 1);
      Je_.textAlign = "left";
      gt_ = ht_.toDataURL("image/png");
    } finally {
      if (brushCursor) {
        brushCursor.visible = ot_;
      }
      renderer.setPixelRatio(lt_);
      renderer.setSize(D_, Q_, false);
      camera.aspect = D_ / Q_;
      camera.updateProjectionMatrix();
    }
    if (!N_ && gt_) {
      const ht_ = document.createElement("a");
      ht_.href = gt_;
      ht_.download = "assembl-studio-still.png";
      document.body.appendChild(ht_);
      ht_.click();
      ht_.remove();
    }
    return gt_;
  }
  document.getElementById("btn-render-still")?.addEventListener("click", () => renderStudioStill(false));
  document.getElementById("btn-render-still-stage2")?.addEventListener("click", () => renderStudioStill(false));
  window.__nzStudio = {
    exposedSoil: (x_, y_) => {
      const hit_ = raycastTerrain(x_, y_);
      if (hit_ && !hitsBuildingAt(x_, y_, hit_.distance) && !hitPoolWater(x_, y_)) {
        return hit_.point;
      } else {
        return null;
      }
    },
    present: async () => {
      renderer.render(scene, camera);
      if (renderer.backend.device) {
        await renderer.backend.device.queue.onSubmittedWorkDone();
      }
    },
    hitsBuilding: (x_, z_) => {
      const hit_ = raycastTerrain(x_, z_);
      return hitsBuildingAt(x_, z_, hit_?.distance ?? Infinity);
    },
    grassField: grassField,
    heroEnv: heroEnv,
    birdFlock: birdFlock,
    terrainEngine: terrainEngine,
    engine: engine,
    propsEngine: propsEngine,
    archEngine: archEngine,
    poolEngine: poolEngine,
    complianceEngine: complianceEngine,
    photoMatch: photoMatch,
    camera: camera,
    controls: controls,
    getQuote: () => computeClientQuote(engine, propsEngine, {
      includeLabour: state.includeLabour,
      poolQuantities: poolEngine.getQuantities()
    }),
    getNectarCalendar: () => computeNectarCalendar(engine.plants),
    toggleSolarHeatmap: toggleSolarHeatmap,
    exportSceneToGLB: exportSceneToGLB,
    renderStudioStill: renderStudioStill,
    export2DPlan: export2DPlan,
    updateStatsUI: updateStatsUI,
    setStage: setStage,
    setCamera: (px2, py2, pz2, tx, ty, tz) => {
      camAnim = null;
      camera.position.set(px2, py2, pz2);
      controls.target.set(tx, ty, tz);
      controls.update();
    },
    setPreset: id => {
      presetSelect.value = id;
      terrainEngine.applyPreset(id, true);
    },
    placeProp: (typeId, x, z) => {
      engine.pushUndoState();
      propsEngine.addProp(typeId, x, z);
      updateStatsUI();
    },
    setSunHour: h => {
      document.getElementById("sun-slider").value = h;
      updateNZSun(h, false);
    },
    setTab: setTab,
    setTool: setTool,
    setViewMode: setViewMode,
    setPlantStyle: setPlantStyle,
    focusCamera: focusCamera,
    inspectPool: inspectPool,
    reshuffleAllBeds: reshuffleAllBeds,
    state: state,
    showBrushAt: (N_, D_, Q_) => {
      brushCursor.visible = true;
      updateTerrainBrushCursor_2(N_, D_, Q_ || state.brushRadius);
    },
    paintAt: (N_, D_) => {
      engine.pushUndoState();
      const Q_ = new Vector3(N_, terrainEngine.getHeight(N_, D_), D_);
      applyBrushAt(Q_);
      return engine.plants.length;
    }
  };
  // Homepage hero (?embed=hero): zero chrome, gentle orbit, and a ready message after the first frame.
  const heroEmbed = document.documentElement.classList.contains("hero-embed");
  const paintUI = document.documentElement.classList.contains("pui");
  if (paintUI) {
    // Paint studios (paint-studio.html): calm look, finished opening designs, bloom layer, ?embed=hero.
    window.__nzStudio.scene = scene;
    window.__nzStudio.renderer = renderer;
    window.__nzStudio.sharedUniforms = sharedUniforms;
    window.__nzStudio.swatch = (kind, id) => {
      const tex = kind === "surface" ? surfaceTextures[id] : kind === "arch" ? archEngine[id] : null;
      const img = tex?.image;
      if (!img) return "";
      try { if (img.toDataURL) { const c = document.createElement("canvas"); c.width = c.height = 160; c.getContext("2d").drawImage(img, 0, 0, 160, 160); return c.toDataURL("image/jpeg", 0.86); } } catch {}
      return "";
    };
    window.__nzStudio.data = { NZ_COMPOSITIONS, NZ_PLANTS, NZ_SURFACES, NZ_GARDEN_PROPS, ARCH_PRESETS, CLADDING_FINISHES, NZ_POOL_PRESETS, POOL_FINISHES, FENCE_TYPES, SPECIES_ATLAS_MAP };
    window.__nzStudio.showpiece = initPaintShowpiece({
      scene, camera, controls, renderer, sharedUniforms, engine, propsEngine, archEngine, poolEngine, terrainEngine, deckContext, hooks, birdFlock, heroEnv,
      setCamera: window.__nzStudio.setCamera,
      rebuildShowcase: () => buildShowcaseNZGarden(engine, propsEngine)
    });
    // soft coastal sky (the panorama the homepage garden uses) instead of the analytic sky, and a low warm sun
    const skyImg = new Image();
    skyImg.onload = () => {
      // a clear soft-blue sky with the panorama's clouds over it (the plain file reads washed-out at eye level)
      const cv = document.createElement("canvas");
      cv.width = skyImg.width; cv.height = skyImg.height;
      const cx = cv.getContext("2d"), H = cv.height;
      const gr = cx.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, "#2a5ea6"); gr.addColorStop(0.3, "#4a85c9"); gr.addColorStop(0.43, "#5e98d6"); gr.addColorStop(0.468, "#76a9dc"); gr.addColorStop(0.488, "#90b9df"); gr.addColorStop(0.5, "#a9c6de"); gr.addColorStop(0.53, "#9db6ae"); gr.addColorStop(1, "#8ba496");
      cx.fillStyle = gr; cx.fillRect(0, 0, cv.width, H);
      try {
        const tmp = document.createElement("canvas"); tmp.width = cv.width; tmp.height = H;
        const tx = tmp.getContext("2d"); tx.drawImage(skyImg, 0, 0, cv.width, H);
        const src = tx.getImageData(0, 0, cv.width, Math.floor(H * 0.49)).data, dst = cx.getImageData(0, 0, cv.width, Math.floor(H * 0.49));
        const d = dst.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = src[i], g = src[i + 1], b = src[i + 2], lum = (0.3 * r + 0.59 * g + 0.11 * b) / 255, sat = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
          const k = Math.min(1, Math.max(0, (lum - 0.7) / 0.2)) * Math.min(1, Math.max(0, 1 - sat * 2.2)) * 0.6;
          d[i] += (250 - d[i]) * k; d[i + 1] += (247 - d[i + 1]) * k; d[i + 2] += (242 - d[i + 2]) * k;
        }
        cx.putImageData(dst, 0, 0);
      } catch {}
      const pano = surfaceTextures.lawn.clone();
      pano.source = new surfaceTextures.lawn.source.constructor(cv);
      pano.mapping = 303;
      pano.repeat.set(1, 1);
      pano.needsUpdate = true;
      sky.visible = false;
      scene.background = pano;
      scene.backgroundIntensity = 0.92;
      const env = pmremGenerator.fromEquirectangular(pano);
      if (currentEnvRT) currentEnvRT.dispose();
      currentEnvRT = env;
      scene.environment = env.texture;
      scene.environmentIntensity = 0.85;
      document.documentElement.classList.add("pui-sky");
    };
    skyImg.src = new URL("./study-assets/coastal-sky.webp", location.href);
    // warm, clear late-morning light from the north-east: lights the faces the cameras see
    hooks.sun.push(() => {
      if (state.modelStudioActive) return;
      sunLight.color.setRGB(1, 0.89, 0.74);
      sunLight.intensity = 3.25;
      hemiLight.color.setRGB(0.83, 0.89, 1);
      hemiLight.groundColor.setRGB(0.46, 0.43, 0.3);
      hemiLight.intensity = 0.62;
      fillLight.color.setRGB(1, 0.93, 0.86);
      fillLight.intensity = 0.28;
      if (scene.fog) { scene.fog.color.setRGB(0.64, 0.76, 0.87); scene.fog.near = 70; scene.fog.far = 300; }
    });
    document.getElementById("sun-slider").value = 9.8;
    updateNZSun(9.8, false);
    renderer.toneMappingExposure = 1.04;
    if (new URLSearchParams(location.search).get("quality") === "low" || (heroEmbed && innerWidth < 700)) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
      sunLight.shadow.mapSize.setScalar(1024);
    }
  }
  if (heroEmbed && !paintUI) {
    setTool("orbit");
    controls.autoRotate = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    controls.autoRotateSpeed = 0.35;
    renderer.domElement.addEventListener("pointerdown", () => { controls.autoRotate = false; }, { once: true });
    // Homepage scroll journey: the parent page sends {type:"assembl-hero-scroll", t} (0..1) and the
    // camera travels a fixed path through this garden: arrival, down to the pool, along the planting,
    // then up to the plan view the tool works in. Pointer drag still turns the view between messages.
    const HERO_KEYS = [
      [0.00, [16.5, 11.0, 16.5], [0.2, 0.8, -1.8]],
      [0.22, [9.0, 4.2, 10.5], [0.0, 0.7, -1.4]],
      [0.45, [3.2, 1.25, 6.2], [-1.2, 0.6, -2.2]],
      [0.68, [-6.0, 1.9, 3.6], [-1.6, 0.9, -3.0]],
      [0.86, [-9.5, 7.5, -6.5], [0.0, 0.5, -2.0]],
      [1.00, [0.0, 24.5, 0.05], [0.0, 0.0, -2.5]]
    ];
    const heroGoal = { pos: new Vector3(), tgt: new Vector3() };
    let heroScroll = null;
    const heroEase = x => x * x * (3 - 2 * x);
    function heroPose(t) {
      t = Math.min(1, Math.max(0, t));
      let i = 0;
      while (i < HERO_KEYS.length - 2 && t > HERO_KEYS[i + 1][0]) i++;
      const [ta, pa, ga] = HERO_KEYS[i], [tb, pb, gb] = HERO_KEYS[i + 1];
      const k = heroEase((t - ta) / (tb - ta || 1));
      heroGoal.pos.set(pa[0] + (pb[0] - pa[0]) * k, pa[1] + (pb[1] - pa[1]) * k, pa[2] + (pb[2] - pa[2]) * k);
      heroGoal.tgt.set(ga[0] + (gb[0] - ga[0]) * k, ga[1] + (gb[1] - ga[1]) * k, ga[2] + (gb[2] - ga[2]) * k);
    }
    const heroParentOk = o => /^https:\/\/([a-z0-9-]+\.)*assembl\.co\.nz$/.test(o) || /^https:\/\/[a-z0-9-]+\.(assembl-lab\.pages\.dev|workers\.dev)$/.test(o) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(o);
    window.addEventListener("message", e => {
      if (!heroParentOk(e.origin) || !e.data || e.data.type !== "assembl-hero-scroll") return;
      const t = Number(e.data.t);
      if (!Number.isFinite(t)) return;
      heroPose(t);
      if (!heroScroll) { controls.autoRotate = false; heroScroll = { snap: !!e.data.snap }; }
      if (e.data.snap) { camera.position.copy(heroGoal.pos); controls.target.copy(heroGoal.tgt); controls.update(); }
    });
    hooks.afterRender.push(() => {
      if (!heroScroll) return;
      camera.position.lerp(heroGoal.pos, 0.08);
      controls.target.lerp(heroGoal.tgt, 0.08);
    });
    let heroReady = false;
    hooks.afterRender.push(() => {
      if (heroReady) return;
      heroReady = true;
      if (window.parent !== window) window.parent.postMessage({ type: "assembl-hero-ready", app: "landscape-pool-studio" }, "*");
    });
  }
  if (!agency && !heroEmbed) {
    window.__nzStudio.extras = initStudioExtras({
      scene, camera, controls, renderer, terrainEngine, terrainMesh, engine, propsEngine, poolEngine, archEngine,
      sharedUniforms, state, updateStatsUI, renderStudioStill, transitionCamera, setTool, setStage,
      getSunHour: () => state.sunHour,
      setSunHour: h => { document.getElementById("sun-slider").value = h; updateNZSun(h, false); },
      getQuote: () => computeClientQuote(engine, propsEngine, { includeLabour: state.includeLabour, poolQuantities: poolEngine.getQuantities() }),
      evaluateCompliance: () => {
        const q = computeClientQuote(engine, propsEngine, { includeLabour: state.includeLabour, poolQuantities: poolEngine.getQuantities() });
        const poolQ = poolEngine.getQuantities();
        const comp = complianceEngine.evaluate({ parcelAreaM2: terrainEngine.parcelAreaM2 || 900, roofAreaM2: archEngine.getMetrics().roofAreaM2, poolFootprintM2: poolQ.footprintM2, hardPavingM2: (q.pavingItems || []).reduce((a, b) => a + b.areaM2, 0) });
        return { comp, f9: poolEngine.checkF9Compliance(engine.plants, PLANT_MAP, propsEngine.props), poolQ, arch: archEngine.getMetrics() };
      }
    });
    updateStatsUI();
  }
  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
  let lastFrameTime = performance.now();
  let fpsFrameCount = 0;
  let fpsLastUpdate = performance.now();
  const fpsBadgeEl = document.getElementById("fps-badge");
  const agencyGarden = agency;
  if (!agency && !new URLSearchParams(location.search).has("project") && location.hash.startsWith("#public-bed=")) {
    const payload = location.hash.slice(12);
    history.replaceState(null, "", location.pathname + location.search);
    import("./public-bed.mjs?v=1").then(async ({
      restoreBed
    }) => {
      const summary = await restoreBed(window.__nzStudio, payload);
      if (parent !== window) {
        parent.postMessage({
          type: "assembl:bed-restored",
          ...summary
        }, location.origin);
      }
    }).catch(() => {
      if (parent !== window) {
        parent.postMessage({
          type: "assembl:bed-recovery"
        }, location.origin);
      } else {
        document.getElementById("backend-badge").textContent = "Original example · planting selection unavailable";
      }
    });
  }
  if (agencyGarden) {
    // Keyboard/touch Patch uses the same spacing, chosen composition and density as the brush.
    window.__nzStudio.plantMixAt = (px_, pz_) => {
      const mix_ = NZ_COMPOSITIONS.find(item => item.id === state.selectedCompositionId) || NZ_COMPOSITIONS[0];
      return engine.paintCompositionBrush(px_, pz_, state.brushRadius, mix_, state.densityMult, state.clumping);
    };
    const unavailable = () => {
      if (document.referrer) {
        parent.postMessage({
          studio: "assembl-planting",
          type: "unavailable"
        }, new URL(document.referrer).origin);
      }
    };
    renderer.domElement.addEventListener("webglcontextlost", unavailable, {
      once: true
    });
    renderer.backend.device?.lost.then(unavailable);
    const sky_ = new Image();
    sky_.onload = () => {
      const panorama = surfaceTextures.lawn.clone();
      panorama.source = new surfaceTextures.lawn.source.constructor(sky_);
      panorama.mapping = 303;
      panorama.repeat.set(1, 1);
      panorama.needsUpdate = true;
      sky.visible = false;
      scene.background = panorama;
      scene.backgroundIntensity = 1.22;
      const environment = pmremGenerator.fromEquirectangular(panorama);
      if (currentEnvRT) {
        currentEnvRT.dispose();
      }
      currentEnvRT = environment;
      scene.environment = environment.texture;
      scene.environmentIntensity = 0.69;
    };
    sky_.src = new URL("./study-assets/coastal-sky.webp", location.href);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => {
      sharedUniforms.uWindStrength.value = reduced.matches ? 0 : 0.85;
      if (birdFlock.group) {
        birdFlock.group.visible = !reduced.matches;
      }
    };
    motion();
    reduced.addEventListener("change", motion);
    import("./agency-entry.mjs?v=continue-bed2");
  }
  renderer.setAnimationLoop(() => {
    if ((agencyGarden || heroEmbed) && (document.hidden || document.documentElement.hasAttribute("data-garden-idle"))) {
      return;
    }
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;
    fpsFrameCount++;
    const fpsElapsed = now - fpsLastUpdate;
    if (fpsElapsed >= 500) {
      const fps = Math.max(1, Math.round(fpsFrameCount * 1000 / fpsElapsed));
      if (fpsBadgeEl) {
        fpsBadgeEl.textContent = `${fps} fps`;
      }
      fpsFrameCount = 0;
      fpsLastUpdate = now;
    }
    if (state.playingSeason) {
      const nextM = (sharedUniforms.uMonth.value + dt * 1.15) % 12;
      seasonSlider.value = nextM.toFixed(2);
      updateSeason(nextM);
    }
    if (camAnim) {
      camAnim.t = Math.min(1, camAnim.t + dt * 2.6);
      const ease = 1 - Math.pow(1 - camAnim.t, 3);
      camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
      controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
      if (camAnim.t >= 1) {
        camAnim = null;
      }
    }
    if (heldKeys.size > 0) {
      camAnim = null;
      const re_ = new Vector3().subVectors(controls.target, camera.position);
      re_.y = 0;
      if (re_.lengthSq() > 0.000001) {
        re_.normalize();
      } else {
        re_.set(0, 0, -1);
      }
      const se_ = new Vector3().crossVectors(re_, new Vector3(0, 1, 0)).normalize();
      const Be_ = new Vector3();
      if (heldKeys.has("KeyW") || heldKeys.has("ArrowUp")) {
        Be_.add(re_);
      }
      if (heldKeys.has("KeyS") || heldKeys.has("ArrowDown")) {
        Be_.sub(re_);
      }
      if (heldKeys.has("KeyD") || heldKeys.has("ArrowRight")) {
        Be_.add(se_);
      }
      if (heldKeys.has("KeyA") || heldKeys.has("ArrowLeft")) {
        Be_.sub(se_);
      }
      if (Be_.lengthSq() > 0) {
        const lt_ = camera.position.distanceTo(controls.target);
        const ot_ = Math.max(4.5, Math.min(18, lt_ * 0.68)) * dt;
        Be_.normalize().multiplyScalar(ot_);
        const gt_ = Math.max(-28, Math.min(28, controls.target.x + Be_.x));
        const ht_ = Math.max(-28, Math.min(28, controls.target.z + Be_.z));
        const Je_ = gt_ - controls.target.x;
        const cs_ = ht_ - controls.target.z;
        controls.target.x += Je_;
        controls.target.z += cs_;
        camera.position.x += Je_;
        camera.position.z += cs_;
      }
    }
    poolEngine.update(dt);
    birdFlock.update(dt);
    for (const fn of hooks.update) fn(dt);
    controls.update();
    engine.updateLOD(camera);
    renderer.render(scene, camera);
    for (const fn of hooks.afterRender) fn();
  });
}
function createArchitecturalDeckContext(scene, surfaceTextures, terrainEngine, normalTextures = null) {
  const deckGroup = new Group();
  const nTex = normalTextures || {};
  const deckMat = new MeshStandardMaterial({
    map: surfaceTextures.kwila,
    normalMap: nTex.kwila || null,
    normalScale: new Vector2(0.8, 0.8),
    roughness: 0.58,
    metalness: 0.04
  });
  const plinthMat = new MeshStandardMaterial({
    color: 0x4a4540,
    roughness: 0.88
  });
  const deckMesh = new Mesh(new BoxGeometry(9.5, 0.16, 3.6), deckMat);
  deckMesh.receiveShadow = true;
  deckMesh.castShadow = true;
  deckGroup.add(deckMesh);
  const plinthMesh = new Mesh(new BoxGeometry(9.35, 3.2, 3.45), plinthMat);
  plinthMesh.receiveShadow = true;
  plinthMesh.castShadow = true;
  deckGroup.add(plinthMesh);
  const wallMesh = new Mesh(new BoxGeometry(9.6, 0.5, 0.24), plinthMat);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  deckGroup.add(wallMesh);
  const paverMat = new MeshStandardMaterial({
    map: surfaceTextures.pavers,
    normalMap: nTex.pavers || null,
    normalScale: new Vector2(0.85, 0.85),
    roughness: 0.74,
    metalness: 0.03
  });
  const stepPositions = [[-4.8, -5.2], [-4.5, -4.1], [-4.1, -3], [-3.6, -1.9], [-3.1, -0.8], [-2.7, 0.3], [-2.5, 1.4], [-2.6, 2.5], [-3, 3.6]];
  const paverGeo = new BoxGeometry(0.85, 0.08, 0.48);
  const pavers = [];
  for (let i = 0; i < stepPositions.length; i++) {
    const [sx, sz] = stepPositions[i];
    const m = new Mesh(paverGeo, paverMat);
    m.rotation.y = Math.sin(i * 0.4) * 0.12;
    m.receiveShadow = true;
    m.castShadow = true;
    deckGroup.add(m);
    pavers.push({
      mesh: m,
      x: sx,
      z: sz
    });
  }
  scene.add(deckGroup);
  function conformToTerrain() {
    const corners = [[-11.2, -9.6], [-1.8, -9.6], [-11.2, -6], [-1.8, -6], [-6.5, -7.8]];
    let maxY = -Infinity;
    for (const [cx, cz] of corners) {
      maxY = Math.max(maxY, terrainEngine.getHeight(cx, cz));
    }
    const deckY = maxY + 0.1;
    deckMesh.position.set(-6.5, deckY, -7.8);
    plinthMesh.position.set(-6.5, deckY - 1.66, -7.8);
    wallMesh.position.set(-6.5, deckY + 0.2, -9.65);
    const n = new Vector3();
    for (const p of pavers) {
      const py2 = terrainEngine.getHeight(p.x, p.z);
      terrainEngine.getNormal(p.x, p.z, n);
      p.mesh.position.set(p.x, py2 + 0.015, p.z);
      p.mesh.rotation.x = Math.atan2(n.z, n.y) * 0.65;
      p.mesh.rotation.z = -Math.atan2(n.x, n.y) * 0.65;
    }
  }
  return {
    group: deckGroup,
    conformToTerrain: conformToTerrain
  };
}
function buildShowcaseNZGarden(engine, propsEngine) {
  for (let z = -5.4; z <= 4.4; z += 0.65) {
    const x = -4.6 + Math.sin((z + 5.4) * 0.32) * 1.9;
    engine.paintSurfaceDisc(x, z, 1.45, 4, 0.96, 0.58);
  }
  engine.paintSurfacePolygon([{
    x: -11.5,
    z: -10
  }, {
    x: -1.5,
    z: -10
  }, {
    x: -1.5,
    z: -5.4
  }, {
    x: -11.5,
    z: -5.4
  }], 8, 0.15);
  engine.paintSurfaceDisc(-0.9, 5.4, 1.65, 6, 0.92, 0.55);
  const heroBedPts = [{
    x: -1.4,
    z: -3.6
  }, {
    x: 2.3,
    z: -3.7
  }, {
    x: 6.1,
    z: -3.3
  }, {
    x: 7.7,
    z: -0.5
  }, {
    x: 6.7,
    z: 3.3
  }, {
    x: 3.1,
    z: 5
  }, {
    x: -0.8,
    z: 4.4
  }, {
    x: -2,
    z: 1.5
  }, {
    x: -2.1,
    z: -1.6
  }];
  const showcaseMix = {
    id: "coastal_native",
    name: "Auckland Coastal & Summer Border",
    density: 4.6,
    species: [{
      id: "pohutukawa",
      weight: 0.03,
      layer: "canopy"
    }, {
      id: "kowhai",
      weight: 0.03,
      layer: "canopy"
    }, {
      id: "nikau",
      weight: 0.04,
      layer: "canopy"
    }, {
      id: "tikouka",
      weight: 0.04,
      layer: "canopy"
    }, {
      id: "harakeke",
      weight: 0.09,
      layer: "structure"
    }, {
      id: "rengarenga",
      weight: 0.09,
      layer: "structure"
    }, {
      id: "manuka",
      weight: 0.05,
      layer: "structure"
    }, {
      id: "silver_spear",
      weight: 0.07,
      layer: "structure"
    }, {
      id: "platts_black",
      weight: 0.05,
      layer: "structure"
    }, {
      id: "oioi",
      weight: 0.11,
      layer: "matrix"
    }, {
      id: "toetoe",
      weight: 0.07,
      layer: "matrix"
    }, {
      id: "red_tussock",
      weight: 0.06,
      layer: "matrix"
    }, {
      id: "carex_testacea",
      weight: 0.07,
      layer: "matrix"
    }, {
      id: "libertia",
      weight: 0.06,
      layer: "matrix"
    }, {
      id: "agapanthus",
      weight: 0.07,
      layer: "flower"
    }, {
      id: "echinacea",
      weight: 0.07,
      layer: "flower"
    }, {
      id: "lavender",
      weight: 0.06,
      layer: "flower"
    }]
  };
  engine.createBed(heroBedPts, showcaseMix, "corten", 1.45, 0.72, "Auckland Coastal Hero Bed");
  const fernBedPts = [{
    x: -9.8,
    z: -4.2
  }, {
    x: -6.2,
    z: -4.4
  }, {
    x: -5.4,
    z: -1.4
  }, {
    x: -6.5,
    z: 2.2
  }, {
    x: -9.6,
    z: 1.8
  }, {
    x: -10.6,
    z: -1.2
  }];
  engine.createBed(fernBedPts, NZ_COMPOSITIONS[1], "macrocarpa", 1.35, 0.68, "Native Fern Glade");
  engine._addPlant("nikau", 0.8, -2.1, 1);
  engine._addPlant("nikau", 4.6, -2, 1);
  engine._addPlant("tikouka", 2.7, -1.4, 1);
  engine._addPlant("harakeke", 4.4, 0.8, 1);
  engine._addPlant("harakeke", 0.2, 0.9, 1);
  engine._addPlant("toetoe", 2.4, 0.5, 1);
  engine._addPlant("toetoe", 5.4, 0.1, 1);
  engine._addPlant("oioi", 1.5, 1.7, 1);
  engine._addPlant("oioi", 3.4, 1.8, 1);
  engine._addPlant("agapanthus", 2.5, 2.6, 1);
  engine._addPlant("agapanthus", 4.2, 2.4, 1);
  engine._addPlant("echinacea", 1.7, 3.2, 1);
  engine._addPlant("echinacea", 3.1, 3.5, 1);
  engine._addPlant("echinacea", 4.7, 2.9, 1);
  engine._addPlant("lavender", 0.4, 3.3, 1);
  engine._addPlant("libertia", 2.3, 3.8, 1);
  engine._addPlant("rengarenga", 1.1, 2.9, 1);
  engine._addPlant("rengarenga", 3.7, 3.3, 1);
  engine._addPlant("carex_testacea", 3.9, 4.1, 1);
  engine._addPlant("nikau", -7.2, -2.6, 2);
  engine._addPlant("kowhai", -8.6, -1.2, 2);
  engine._addPlant("ponga", -8.2, 0.6, 2);
  if (document.documentElement.classList.contains("agency-garden")) {
    // The west edge of the existing timber bed, clear of paving and below the view through the glass.
    const margin = [["oioi", -9.45, 0.63], ["oioi", -9.85, -0.1], ["oioi", -9.4, -0.55], ["harakeke", -8.96, -0.51], ["carex_testacea", -9.55, 1.05], ["libertia", -9.73, 0.17], ["toetoe", -9.69, -1.39]];
    for (const [species, x_, z_] of margin) {
      engine._addPlant(species, x_, z_, 2);
    }
  }
  engine.syncInstances();
  propsEngine.addProp("water_bowl", -0.9, 5.4, 0, 11);
  propsEngine.addProp("boulders", 5.5, 4.8, 0.6, 23);
  propsEngine.addProp("boulders", -5.6, 2.7, 2.1, 37);
  propsEngine.addProp("stepping_rounds", -2.6, 4.6, 0.4, 61);
  propsEngine.addProp("bollard_light", -2.1, -3.5, 0, 41);
  propsEngine.addProp("bollard_light", -2, 2.2, 0, 53);
}
init().catch(err => {
  console.error("assembl. Studio init error:", err);
  if (document.documentElement.classList.contains("agency-garden") && document.referrer) {
    parent.postMessage({
      studio: "assembl-planting",
      type: "unavailable"
    }, new URL(document.referrer).origin);
  }
  const b = document.getElementById("backend-badge");
  if (b) {
    b.textContent = "Init Error";
  }
});
