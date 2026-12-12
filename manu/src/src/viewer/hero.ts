import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createBranch, GRIP_X, loadBranch, PERCH_RANGE, perchFrames } from '../engine/env/branch';
import { createBird, type BirdHandle, type HopLayer } from '../engine/bird';
import { NZ_SPECIES } from '../engine/nz/species';
import { dressBranch } from '../engine/nz/flora';

// Real Manu Homepage Hero — Aotearoa Coastal Sanctuary
// Uses the unmodified Feather engine (Tūī plumage + skeletal rig + motion),
// Theo Tillberg's mossy perch.glb with 14-shell volumetric moss/felt fuzz,
// and assembl's crimson Pōhutukawa sprig, framed in front of a sunlit
// cantilevered coastal pavilion, Beer–Lambert white-quartz infinity pool,
// and Hauraki Gulf horizon.

type LightMode = 'morning' | 'dusk';

const params = new URLSearchParams(location.search);
const isEmbed = params.get('embed') === 'hero';
if (isEmbed) document.documentElement.classList.add('embed-hero');

const canvas = document.getElementById('hero-canvas') as HTMLCanvasElement;
const statusEl = document.getElementById('hero-status');
const modeBtn = document.getElementById('btn-mode') as HTMLButtonElement | null;
const shareBtn = document.getElementById('btn-share') as HTMLButtonElement | null;

function createSkyDome() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x5288b8) },
      uMid: { value: new THREE.Color(0x9ec0d9) },
      uHorizon: { value: new THREE.Color(0xf2e8df) },
      uSunDir: { value: new THREE.Vector3(-0.52, 0.42, -0.74).normalize() },
      uSunCol: { value: new THREE.Color(0xfff5e4) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunCol;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
        col = mix(col, uZenith, smoothstep(0.20, 0.82, h));
        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunCol * pow(sunDot, 14.0) * 0.26;
        col += uSunCol * pow(sunDot, 180.0) * 0.65;
        // Soft coastal horizon veil below eye level
        float below = smoothstep(0.0, -0.18, d.y);
        col = mix(col, uHorizon * 0.92, below);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(140, 32, 20), mat);
  mesh.renderOrder = -10;
  return { mesh, mat };
}

function createBeerLambertPool(width: number, depthLen: number) {
  const geo = new THREE.PlaneGeometry(width, depthLen, 48, 32);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.52, 0.42, -0.74).normalize() },
      uSunCol: { value: new THREE.Color(0xfff6e8) },
      uSkyCol: { value: new THREE.Color(0x9ac1dc) },
      uHorizonCol: { value: new THREE.Color(0xf2e8df) },
      uPlaster: { value: new THREE.Color(0xf1f0ea) }, // White-quartz plaster albedo ~0.94
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w = sin(p.x * 1.9 + uTime * 1.45) * 0.012
                + cos(p.z * 2.4 - uTime * 1.15) * 0.010
                + sin((p.x + p.z) * 3.1 + uTime * 1.9) * 0.006;
        p.y += w;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunCol;
      uniform vec3 uSkyCol;
      uniform vec3 uHorizonCol;
      uniform vec3 uPlaster;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float voronoiCaustic(vec2 p) {
        vec2 n = floor(p);
        vec2 f = fract(p);
        float md = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = vec2(hash21(n + g), hash21(n + g + 17.3));
            o = 0.5 + 0.45 * sin(uTime * 1.1 + 6.2831 * o);
            vec2 r = g + o - f;
            float d = dot(r, r);
            md = min(md, d);
          }
        }
        return pow(clamp(1.0 - sqrt(md), 0.0, 1.0), 3.0);
      }

      void main() {
        vec2 wp = vWorldPos.xz;
        // Analytical ripple normal
        float dx = cos(wp.x * 1.9 + uTime * 1.45) * 0.032 + cos((wp.x + wp.y) * 3.1 + uTime * 1.9) * 0.022;
        float dz = -sin(wp.y * 2.4 - uTime * 1.15) * 0.028 + cos((wp.x + wp.y) * 3.1 + uTime * 1.9) * 0.022;
        vec3 N = normalize(vec3(-dx, 1.0, -dz));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Sloped pool floor depth: 1.15 m shallow steps -> 1.85 m infinity edge
        float waterDepth = mix(1.15, 1.85, smoothstep(0.0, 1.0, vUv.y));
        // Beer-Lambert water absorption coefficients (m^-1): alpha_R = 0.45, alpha_G = 0.06, alpha_B = 0.015
        vec3 transmittance = exp(-waterDepth * 1.55 * vec3(0.45, 0.06, 0.015));

        // Dual-layer Voronoi underwater caustics on white-quartz plaster
        float c1 = voronoiCaustic(wp * 0.85 + vec2(uTime * 0.12, -uTime * 0.09));
        float c2 = voronoiCaustic(wp * 1.35 - vec2(uTime * 0.08, uTime * 0.14));
        float caustics = (c1 + c2) * 0.42;

        // Subtle plaster edge shadow near coping
        float edgeAO = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x) * smoothstep(0.0, 0.1, vUv.y);
        vec3 floorCol = uPlaster * (0.82 + 0.18 * edgeAO) * (0.94 + caustics * 0.55);
        vec3 refracted = floorCol * transmittance;

        // Schlick Fresnel reflection of sky & sun
        float cosTheta = max(dot(N, V), 0.0);
        float fresnel = 0.02 + 0.98 * pow(1.0 - cosTheta, 5.0);
        vec3 R = reflect(-V, N);
        vec3 skyRefl = mix(uHorizonCol, uSkyCol, smoothstep(0.0, 0.45, max(R.y, 0.0)));
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 220.0) * 1.45;

        vec3 col = mix(refracted, skyRefl, clamp(fresnel * 0.72 + 0.08, 0.0, 0.82)) + uSunCol * spec;
        // Subtle atmospheric distance mist to integrate with coastal backdrop
        float dist = length(cameraPosition - vWorldPos);
        float fog = smoothstep(14.0, 58.0, dist) * 0.24;
        col = mix(col, uHorizonCol, fog);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, mat };
}

function createCoastalSea() {
  const geo = new THREE.PlaneGeometry(240, 120, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.52, 0.42, -0.74).normalize() },
      uSunCol: { value: new THREE.Color(0xfff4e0) },
      uSeaDeep: { value: new THREE.Color(0x285a78) },
      uSeaShallow: { value: new THREE.Color(0x4b89a6) },
      uHorizonCol: { value: new THREE.Color(0xf2e8df) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunCol;
      uniform vec3 uSeaDeep;
      uniform vec3 uSeaShallow;
      uniform vec3 uHorizonCol;
      varying vec3 vWorldPos;
      void main() {
        vec2 p = vWorldPos.xz;
        float w1 = sin(p.x * 0.28 + p.y * 0.16 + uTime * 0.9);
        float w2 = cos(p.x * 0.52 - p.y * 0.41 + uTime * 1.25);
        vec3 N = normalize(vec3((w1 + w2) * 0.035, 1.0, (w1 - w2) * 0.035));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);
        vec3 base = mix(uSeaDeep, uSeaShallow, clamp(fresnel * 0.7 + 0.15, 0.0, 1.0));
        vec3 H = normalize(L + V);
        float glitter = pow(max(dot(N, H), 0.0), 90.0) * 0.75;
        vec3 col = base + uSunCol * glitter;
        float dist = length(cameraPosition - vWorldPos);
        float fog = smoothstep(26.0, 115.0, dist);
        col = mix(col, uHorizonCol, clamp(fog * 0.88, 0.0, 0.94));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, -4.8, -68);
  return { mesh, mat };
}

function buildCoastalPavilion() {
  const group = new THREE.Group();
  // Positioned cleanly in the left-midground behind the branch so the foreground Tūī
  // owns the right-center frame and the sunlit pavilion & azure pool frame the left.
  group.position.set(-7.2, -3.55, -17.5);
  group.rotation.y = 0.28;

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe6e0d8, roughness: 0.78, metalness: 0.02 });
  const limestoneMat = new THREE.MeshStandardMaterial({ color: 0xddd4c8, roughness: 0.82, metalness: 0.0 });
  const darkCedarMat = new THREE.MeshStandardMaterial({ color: 0x2f2826, roughness: 0.76, metalness: 0.04 });
  const warmTimberMat = new THREE.MeshStandardMaterial({ color: 0x9c724d, roughness: 0.65, metalness: 0.02 });
  const mullionMat = new THREE.MeshStandardMaterial({ color: 0x1b1a1c, roughness: 0.35, metalness: 0.75 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdcebf2,
    roughness: 0.06,
    metalness: 0.08,
    transmission: 0.55,
    transparent: true,
    opacity: 0.62,
    reflectivity: 0.9,
  });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf4eadc,
    emissive: 0xffd59e,
    emissiveIntensity: 0.32,
    roughness: 0.85,
  });

  // Broad limestone terrace deck
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.9, 11.5), limestoneMat);
  terrace.position.set(1.2, -0.45, 0.8);
  terrace.receiveShadow = true;
  group.add(terrace);

  // Subtle coastal cliff plinth beneath the infinity terrace (warm basalt stone, no fake blob trees)
  const cliffMat = new THREE.MeshStandardMaterial({ color: 0x5c5852, roughness: 0.94, metalness: 0.0 });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(24, 3.6, 13.5), cliffMat);
  plinth.position.set(1.6, -2.7, 0.2);
  group.add(plinth);

  // Main pavilion volume: cantilevered roof slab + warm cedar soffit
  const roof = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.44, 6.8), concreteMat);
  roof.position.set(-2.2, 3.85, -1.6);
  group.add(roof);

  const soffit = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.08, 6.4), warmTimberMat);
  soffit.position.set(-2.2, 3.6, -1.6);
  group.add(soffit);

  // Dark vertical cedar feature wall (left wing)
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.6, 5.2), darkCedarMat);
  leftWall.position.set(-6.0, 1.8, -1.7);
  group.add(leftWall);

  // Crisp cedar batten fins across the feature wall
  const battenGeo = new THREE.BoxGeometry(0.08, 3.58, 0.14);
  for (let i = 0; i < 12; i++) {
    const b = new THREE.Mesh(battenGeo, darkCedarMat);
    b.position.set(-7.65 + i * 0.3, 1.8, 0.94);
    group.add(b);
  }

  // Sunlit interior living room shell visible through full-height glazing
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(7.8, 3.55, 0.3), warmGlowMat);
  backWall.position.set(-0.6, 1.78, -4.1);
  group.add(backWall);

  const interiorFloor = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.06, 4.9), warmTimberMat);
  interiorFloor.position.set(-0.6, 0.03, -1.7);
  group.add(interiorFloor);

  // Architectural dining/lounge silhouette inside the glass room
  const sofa = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.62, 0.95), concreteMat);
  sofa.position.set(-1.3, 0.34, -2.1);
  group.add(sofa);

  // Full-height architectural glazing + slender black aluminium mullions
  const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 3.5), glassMat);
  glassPane.position.set(-0.6, 1.8, 0.72);
  group.add(glassPane);

  for (let i = 0; i <= 4; i++) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.55, 0.12), mullionMat);
    mullion.position.set(-4.35 + i * 1.875, 1.8, 0.74);
    group.add(mullion);
  }

  // Right concrete anchor blade wall
  const rightBlade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.8, 4.8), concreteMat);
  rightBlade.position.set(3.45, 1.9, -1.6);
  group.add(rightBlade);

  // Beer-Lambert White-Quartz Infinity Pool on the sunlit terrace
  const pool = createBeerLambertPool(9.2, 4.2);
  pool.mesh.position.set(3.9, 0.03, 3.0);
  group.add(pool.mesh);

  // Crisp honed-limestone pool coping + infinity weir edge
  const copingBack = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.12, 0.38), concreteMat);
  copingBack.position.set(3.9, 0.06, 0.8);
  const copingLeft = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 4.5), concreteMat);
  copingLeft.position.set(-0.78, 0.06, 3.0);
  const weirEdge = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.08, 0.14), darkCedarMat);
  weirEdge.position.set(3.9, 0.01, 5.12);
  group.add(copingBack, copingLeft, weirEdge);

  // Two minimal teak sun loungers beside the pool
  for (let i = 0; i < 2; i++) {
    const lounger = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.24, 1.95), warmTimberMat);
    lounger.position.set(-2.6 + i * 1.15, 0.14, 3.15);
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 1.88), concreteMat);
    cushion.position.set(-2.6 + i * 1.15, 0.29, 3.15);
    group.add(lounger, cushion);
  }

  // Distant volcanic island silhouette (Rangitoto / Waiheke profile) on the far horizon
  const islandShape = new THREE.Shape();
  islandShape.moveTo(-26, 0);
  islandShape.quadraticCurveTo(-12, 1.2, -3.5, 4.2);
  islandShape.quadraticCurveTo(0, 4.8, 3.5, 4.1);
  islandShape.quadraticCurveTo(13, 1.0, 26, 0);
  islandShape.lineTo(-26, 0);
  const islandGeo = new THREE.ShapeGeometry(islandShape, 24);
  const islandMat = new THREE.MeshBasicMaterial({ color: 0x8ea8b8, transparent: true, opacity: 0.42 });
  const island = new THREE.Mesh(islandGeo, islandMat);
  island.position.set(16, -4.9, -86);
  island.rotation.y = -0.12;
  group.add(island);

  return { group, poolMat: pool.mat, warmGlowMat, islandMat };
}

async function init() {
  const phone = matchMedia('(pointer: coarse)').matches;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.25 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 220);

  // Studio-grade IBL for Tūī iridescent plumage flash & glass reflections
  {
    const envScene = new THREE.Scene();
    envScene.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(20, 24, 14),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9cb8cc).multiplyScalar(0.55), side: THREE.BackSide }),
      ),
    );
    const addPanel = (w: number, h: number, c: THREE.Color, pos: THREE.Vector3) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
      m.position.copy(pos);
      m.lookAt(0, 0.5, 0);
      envScene.add(m);
    };
    addPanel(10, 10, new THREE.Color(1.0, 0.97, 0.92).multiplyScalar(3.4), new THREE.Vector3(-4, 9, 3));
    for (let i = 0; i < 3; i++) {
      const a = 0.5 + (i * Math.PI * 2) / 3;
      addPanel(2.4, 10, new THREE.Color(0.96, 0.97, 1.0).multiplyScalar(2.1), new THREE.Vector3(Math.sin(a) * 8, 1.8, Math.cos(a) * 8));
    }
    addPanel(16, 16, new THREE.Color(0xd9bacb).multiplyScalar(0.3), new THREE.Vector3(0, -6, 0));
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(envScene, 0.02).texture;
    scene.environmentIntensity = 1.05;
    pmrem.dispose();
    envScene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
  }

  // Lighting
  const hemi = new THREE.HemisphereLight(0xeef6ff, 0x625056, 0.85);
  const key = new THREE.DirectionalLight(0xfff4e2, 2.55);
  key.position.set(-2.2, 4.2, 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -1.4, right: 1.8, bottom: -1.2, top: 1.4, near: 0.5, far: 12 });
  key.shadow.bias = -0.0012;
  key.shadow.normalBias = 0.022;
  key.target.position.set(0.2, 0.45, 0);

  const rim = new THREE.DirectionalLight(0xdbeeff, 1.25);
  rim.position.set(2.0, 2.0, -2.6);
  rim.target.position.set(0.2, 0.45, 0);
  scene.add(hemi, key, key.target, rim, rim.target);

  // Backdrop: Sky + Hauraki Gulf Sea + Coastal Pavilion & Beer-Lambert Pool
  const sky = createSkyDome();
  const sea = createCoastalSea();
  const pavilion = buildCoastalPavilion();
  scene.add(sky.mesh, sea.mesh, pavilion.group);

  // Real Manu Perch (Theo Tillberg's mossy perch.glb + 14-shell volumetric moss fuzz + crimson Pōhutukawa sprig)
  let perch: THREE.Object3D;
  try {
    const b = await loadBranch('/manu/models/perch.glb');
    dressBranch(b.group, 'pohutukawa');
    perch = b.group;
  } catch {
    const b = createBranch();
    dressBranch(b.group, 'pohutukawa');
    perch = b.group;
  }
  scene.add(perch);

  // Real Manu Tūī (3,000+ shingled iridescent feathers, curled white poi, lacy collar, skeletal rig)
  const tuiSpecies = {
    ...NZ_SPECIES.tui,
    plumage: phone ? { density: 0.82, fuzzLayers: 2 } : { density: 0.62, fuzzLayers: 4 },
  };
  const bird: BirdHandle = createBird({ species: tuiSpecies });
  bird.root.position.x = GRIP_X;
  bird.layer<HopLayer>('hop').home = GRIP_X;
  bird.setPerch(perchFrames(perch), PERCH_RANGE);
  if (phone) bird.feathers.contour.castShadow = false;
  scene.add(bird.root);

  // Framing: Tūī & Pōhutukawa sprig sit hero-sized on right-center;
  // sunlit pavilion + azure Beer-Lambert pool sit cleanly on left-midground above the headline slot.
  const target = new THREE.Vector3(-0.22, 0.42, 0.0);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.enableZoom = !isEmbed;
  controls.minDistance = 2.1;
  controls.maxDistance = 4.6;
  controls.minPolarAngle = 1.24;
  controls.maxPolarAngle = 1.66;
  controls.minAzimuthAngle = -1.18;
  controls.maxAzimuthAngle = -0.32;
  controls.rotateSpeed = 0.42;

  const baseSph = new THREE.Spherical(3.35, 1.44, -0.74);
  const applyBaseCam = (dx = 0, dy = 0) => {
    const s = new THREE.Spherical(baseSph.radius, THREE.MathUtils.clamp(baseSph.phi + dy, 1.28, 1.60), THREE.MathUtils.clamp(baseSph.theta + dx, -1.08, -0.42));
    camera.position.copy(target).add(new THREE.Vector3().setFromSpherical(s));
    camera.lookAt(target);
  };
  applyBaseCam();
  controls.update();

  // Gentle pointer parallax (disabled while user drags)
  let pointerX = 0;
  let pointerY = 0;
  let smoothX = 0;
  let smoothY = 0;
  let userDragging = false;
  controls.addEventListener('start', () => {
    userDragging = true;
    renderer.shadowMap.autoUpdate = false;
  });
  controls.addEventListener('end', () => {
    userDragging = false;
    renderer.shadowMap.autoUpdate = true;
    renderer.shadowMap.needsUpdate = true;
  });
  window.addEventListener(
    'pointermove',
    (e) => {
      if (phone || reduced) return;
      pointerX = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
      pointerY = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
    },
    { passive: true },
  );

  // Lighting mode toggle (Morning Daylight default / Coastal Dusk)
  let lightMode: LightMode = 'morning';
  function applyLightMode(mode: LightMode) {
    lightMode = mode;
    if (mode === 'morning') {
      sky.mat.uniforms.uZenith.value.setHex(0x5288b8);
      sky.mat.uniforms.uMid.value.setHex(0x9ec0d9);
      sky.mat.uniforms.uHorizon.value.setHex(0xf2e8df);
      sky.mat.uniforms.uSunCol.value.setHex(0xfff5e4);
      sky.mat.uniforms.uSunDir.value.set(-0.52, 0.42, -0.74).normalize();
      pavilion.poolMat.uniforms.uSkyCol.value.setHex(0x9ac1dc);
      pavilion.poolMat.uniforms.uHorizonCol.value.setHex(0xf2e8df);
      pavilion.poolMat.uniforms.uSunCol.value.setHex(0xfff6e8);
      pavilion.warmGlowMat.emissiveIntensity = 0.28;
      pavilion.islandMat.color.setHex(0x8ea8b8);
      sea.mat.uniforms.uSeaDeep.value.setHex(0x285a78);
      sea.mat.uniforms.uSeaShallow.value.setHex(0x4b89a6);
      sea.mat.uniforms.uHorizonCol.value.setHex(0xf2e8df);
      key.color.setHex(0xfff4e2);
      key.intensity = 2.55;
      hemi.color.setHex(0xeef6ff);
      hemi.groundColor.setHex(0x625056);
      hemi.intensity = 0.85;
      renderer.toneMappingExposure = 1.08;
    } else {
      sky.mat.uniforms.uZenith.value.setHex(0x252a48);
      sky.mat.uniforms.uMid.value.setHex(0x7c6078);
      sky.mat.uniforms.uHorizon.value.setHex(0xe8a888);
      sky.mat.uniforms.uSunCol.value.setHex(0xffbe88);
      sky.mat.uniforms.uSunDir.value.set(-0.72, 0.12, -0.68).normalize();
      pavilion.poolMat.uniforms.uSkyCol.value.setHex(0x6c5978);
      pavilion.poolMat.uniforms.uHorizonCol.value.setHex(0xe2a88a);
      pavilion.poolMat.uniforms.uSunCol.value.setHex(0xffc996);
      pavilion.warmGlowMat.emissiveIntensity = 1.45;
      pavilion.islandMat.color.setHex(0x52465a);
      sea.mat.uniforms.uSeaDeep.value.setHex(0x1f2d46);
      sea.mat.uniforms.uSeaShallow.value.setHex(0x49536e);
      sea.mat.uniforms.uHorizonCol.value.setHex(0xe0a488);
      key.color.setHex(0xffcca0);
      key.intensity = 2.15;
      hemi.color.setHex(0xdcb8c4);
      hemi.groundColor.setHex(0x3a2c38);
      hemi.intensity = 0.68;
      renderer.toneMappingExposure = 1.02;
    }
    if (modeBtn) {
      modeBtn.textContent = mode === 'morning' ? 'Morning' : 'Dusk';
      modeBtn.setAttribute('aria-pressed', String(mode === 'dusk'));
    }
  }
  applyLightMode('morning');
  modeBtn?.addEventListener('click', () => applyLightMode(lightMode === 'morning' ? 'dusk' : 'morning'));

  shareBtn?.addEventListener('click', async () => {
    const url = location.href.split('?')[0];
    try {
      if (navigator.share) await navigator.share({ title: 'assembl. — Aotearoa Coastal Sanctuary', url });
      else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        shareBtn.textContent = 'Copied';
        setTimeout(() => (shareBtn.textContent = 'Share'), 1600);
      }
    } catch {
      /* user cancelled */
    }
  });

  function resize() {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.95 ? 38 : 32;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // Pause when off-screen or tab hidden
  let visible = true;
  new IntersectionObserver((es) => {
    visible = es.some((e) => e.isIntersecting);
  }).observe(canvas);
  document.addEventListener('visibilitychange', () => {
    visible = !document.hidden;
  });

  // Compile & render first real frame, then signal assembl.co.nz parent!
  try {
    await renderer.compileAsync(scene, camera);
  } catch {
    /* compile on first draw */
  }
  const look = new THREE.Vector3(GRIP_X - 1.4, 0.95, 1.8);
  bird.setAttention(look);
  bird.update(0);
  renderer.render(scene, camera);
  if (statusEl) statusEl.remove();

  // True first-frame handoff for ?embed=hero on assembl.co.nz
  if (window.parent && window.parent !== window) {
    window.parent.postMessage({ type: 'assembl-hero-ready' }, '*');
  }

  let elapsed = 0;
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const raw = Math.max(0, (now - last) / 1000);
    last = now;
    if (!visible) return;
    const dt = Math.min(raw, 1 / 20);
    elapsed += dt;

    pavilion.poolMat.uniforms.uTime.value = elapsed;
    sea.mat.uniforms.uTime.value = elapsed;

    if (!reduced) {
      // Gentle living gaze toward the viewer and left toward the pavilion
      look.set(GRIP_X - 1.3 + Math.sin(elapsed * 0.45) * 0.45, 0.92 + Math.cos(elapsed * 0.32) * 0.1, 1.9);
      bird.setAttention(look);
      bird.update(dt);

      if (!userDragging) {
        smoothX += (pointerX * 0.11 - smoothX) * Math.min(1, dt * 3.0);
        smoothY += (pointerY * 0.045 - smoothY) * Math.min(1, dt * 3.0);
        applyBaseCam(-smoothX, smoothY);
      }
    }
    controls.update();
    renderer.render(scene, camera);
  });
}

init().catch((err) => {
  console.error(err);
  if (statusEl) statusEl.textContent = 'WebGL unavailable';
});
