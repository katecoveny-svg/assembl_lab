import * as THREE from 'three/webgpu';
import { editorialSky, LOOK, type Mood } from './editorial';
import { SKY_PRESETS, SKY_NOTE, bearingWords, presetBearing, sunVector, isSkyKey, type SkyKey } from './skyLook';
import { tintPhotoSky, PHOTO_SUN_U } from './skyPhoto';
import { RectAreaLightTexturesLib } from 'three/addons/lights/RectAreaLightTexturesLib.js';
import { initArrange } from './arrange';
import { applyCameraFromURL, cameraQuery, shareSheet, viewLink } from './share';
import { photoRenderPrompt } from './renderBrief';
import { siteFactsPanel } from './siteFacts';
import { floorAt, step as walkStep, EYE, type Nav } from './walkNav'; // walk mode that stops at walls and climbs stairs (agent/freeform-walk-1122): this import, `walkNav` in Built, and the walk-mode lines marked below
import { walkJoystick, touchScreen, type Stick } from './walkTouch';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SkyMesh } from 'three/addons/objects/SkyMesh.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import type * as Light from './light';
import type { FloorRect, Lamp } from './light/trace';
import { builtinAOContext, clamp, dot, emissive, float, mix, mrt, normalView, output, pass, renderOutput, screenUV, uniform, vec3, vec4 } from 'three/tsl';

// The twin viewer shell, shared by every project: WebGPU renderer (WebGL 2 fallback, shown
// truthfully), sky and a sun placed by date and time for the project's latitude, layers,
// x-ray and a section cut, an inspector that reads each part's element data and provenance,
// walk mode, a camera path with WebM recording, path-traced stills and downloads.

export interface Layer {
  id: string;
  label: string;
  note?: string;
  visible: boolean;
  /** built on first show */
  make?: () => Promise<THREE.Object3D> | THREE.Object3D;
  object?: THREE.Object3D;
  /** belongs to the model the x-ray and section act on */
  model?: boolean;
  /** included in path-traced stills */
  traced?: boolean;
}
export interface Key {
  eye: THREE.Vector3;
  look: THREE.Vector3;
  label: string;
}
export interface Chip {
  text: string;
  tone?: 'ok' | 'warn' | 'plain';
  title?: string;
}
export interface Built {
  layers: Layer[];
  focus: THREE.Vector3;
  radius: number;
  /** optional overrides for big sites: haze range in metres, how far the camera may pull back, and the half-width the sun's shadows cover */
  fog?: [number, number];
  /** a photographed sky (equirectangular) and where its sun sits across the picture, 0 to 1 */
  skyPhoto?: { url: string; sunU: number };
  /** 'editorial': a brighter, warmer presentation: filmic tone curve, sky fill, soft haze, late-afternoon sun */
  look?: 'editorial';
  /** a generated home on its ground: its light is traced (light/) in place of an even sky glow and lamps that shine through walls */
  traced?: {
    /** it stands on a lawn, not in cleared bush: nobody has said what the land is */
    mown?: () => boolean;
    house: THREE.Object3D; around: () => THREE.Object3D[]; floors: FloorRect[]; groundAt: (x: number, z: number) => number; /** where nothing may grow: under the building, its decks and its steps */ built: (x: number, z: number) => boolean;
    /** a building opened from a file: the box it stands in, how many spaces may stand one above another in it, and the group its proposed lights go in */
    /** what the plan says of its rooms, decks and doors, for asking after them (light/asked.ts) */
    layout?: Light.Layout;
    opened?: { box: THREE.Box3; deep: number; lights: THREE.Group; /** the share of the sight lines from a place that the neighbours cut (sight.ts), once they are drawn */ hidden?: (eye: [number, number, number], to: [number, number, number][]) => number };
  };
  /** with the editorial look, keep AgX tone mapping (an opened IFC or GLB: model-dress) instead of the filmic ACES curve */
  agx?: boolean;
  /** the outward normal of the façade the opening view looks at: the opening hour is chosen so low sun falls on it */
  sunFace?: THREE.Vector3;
  siteChip?: { text: string; title?: string };
  /** a building standing in shade (bush all round): lifts sky light and exposure the way a camera would */
  shade?: number;
  /** thins or thickens the editorial haze (1 = as designed) */
  fogScale?: number;
  /** the hour of day the sun opens at (default 15) */
  sunHour?: number;
  /** the plan's own name, where it has one */
  title?: string;
  maxDistance?: number;
  shadowRadius?: number;
  view: { eye: THREE.Vector3; look: THREE.Vector3 };
  path: Key[];
  /** world y range the section slider covers */
  section: [number, number];
  labels?: { text: string; at: THREE.Vector3 }[];
  /** a dropped plan to upload so a shared link can rebuild it */
  sharePlan?: () => unknown;
  /** extra info rows for the inspector, from a world point */
  probe?: (p: THREE.Vector3) => [string, string][];
  /** ground (or floor) height for walk mode */
  support?: (p: THREE.Vector3) => number | null;
  /** walls, doorways, floors and stairs for walk mode (walkNav.ts): with it, walking stops at walls and climbs stairs */
  walkNav?: Nav;
  panels?: HTMLElement[];
  /** cards that open the panel, above the layers */
  topPanels?: HTMLElement[];
  exports: { label: string; note?: string; run: () => Promise<{ name: string; blob: Blob }> }[];
  sources: string[];
  /** the north direction in world xz (default −z) */
  north?: THREE.Vector2;
}
export interface Project {
  key: string;
  title: string;
  kicker: string;
  chips: Chip[];
  lat: number;
  lon: number;
  build(app: App): Promise<Built>;
}

type Saver = (name: string, blob: Blob) => Promise<void>;
/** as much of three.js's renderer, and of a pass over the scene, as `prime` has to do with */
interface Drawer { compileAsync(o: THREE.Object3D, c: THREE.Camera, s?: THREE.Scene): Promise<void> }

const fmt = (n: number, d = 2) => n.toFixed(d);

export class App {
  canvas: HTMLCanvasElement;
  renderer!: THREE.WebGPURenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(42, 1, 0.05, 6000);
  controls!: OrbitControls;
  sun = new THREE.DirectionalLight(0xfff4e6, 3.2);
  hemi = new THREE.HemisphereLight(0xeee8df, 0x8a7458, 0.6);
  clip = new THREE.ClippingGroup();
  modelRoot = new THREE.Group();
  plain = new THREE.Group();
  sectionPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6);
  built!: Built;
  project: Project;
  webgpu = false;
  save: Saver | null = null;
  status: HTMLElement;
  quality: 'web' | 'hq';
  paused = false;
  private skyTex: THREE.Texture | null = null;
  sky = new SkyMesh();
  private envSky = new SkyMesh();
  private envScene = new THREE.Scene();
  private pmrem: THREE.PMREMGenerator | null = null;
  private envRT: THREE.RenderTarget | null = null;
  private envBusy = false;
  private envAgain = false;
  pipeline: THREE.RenderPipeline | null = null;
  night = 0;
  private when = new Date();
  private walk = { on: false, yaw: 0, pitch: 0, reviewEyeY: null as number | null, keys: new Set<string>(), stick: { x: 0, y: 0, on: false } as Stick, pad: null as { remove: () => void } | null };
  private playing: { t0: number; dur: number; rec?: MediaRecorder; chunks?: Blob[] } | null = null;
  private highlight = new THREE.Box3Helper(new THREE.Box3(), 0xd9bacb);
  private labelsEl: HTMLElement;
  private north2 = new THREE.Vector2(0, -1);
  // interiors: the eye adapts indoors (exposure up), the sky's ambient is mostly shut out by walls
  // and roof, and daylight comes in through the glazing of the room you are in
  private interiors: THREE.Object3D[] | null = null;
  inside = 0;
  private envBase = 0.2;
  private hemiBase = 0.26;
  private exposureBase = 0.62;
  private day = 1;
  private windowLights: THREE.RectAreaLight[] = [];
  lastStill: Blob | null = null;
  lastVideo: Blob | null = null;
  /** a flight that Play and Record follow in place of the preset views (a confirmed camera path: cameraPathUI.ts); t runs 0 to 1 */
  flight: { dur: number; at: (t: number) => { eye: THREE.Vector3; look: THREE.Vector3 } } | null = null;
  /** the inspector's finish picker for a picked mesh's element (dressModel.ts), or null where it has none */
  inspectFinish?: (o: THREE.Object3D) => HTMLElement | null;
  /** a click on the 3D view that a card wants for itself (picking points on the ground): return true to keep it from the inspector */
  pickHook: ((ev: PointerEvent) => boolean) | null = null;
  /** told when Play or Record starts (true) and stops (false): e.g. to keep path markers out of the film */
  onPlay: ((on: boolean) => void)[] = [];

  constructor(project: Project, canvas: HTMLCanvasElement) {
    this.project = project;
    this.canvas = canvas;
    this.status = document.getElementById('status')!;
    this.labelsEl = document.getElementById('labels')!;
    const q = new URLSearchParams(location.search).get('q');
    this.quality = q === 'hq' ? 'hq' : 'web';
  }

  log(msg: string) {
    this.status.textContent = msg;
  }

  async start() {
    const force = new URLSearchParams(location.search).has('webgl');
    this.renderer = new THREE.WebGPURenderer({ canvas: this.canvas, antialias: true, forceWebGL: force });
    await this.renderer.init();
    this.webgpu = !!(this.renderer.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend;
    // phones: less sharp to begin with, coarser contact shading, a smaller shadow. The low tier (an old phone, or ?tier=low) draws the
    // same light and colour in one pass. An iPhone says it has four cores whatever it has, so that count is only believed elsewhere.
    const tierQ = new URLSearchParams(location.search).get('tier');
    this.phone = tierQ === 'low' || tierQ === 'phone' || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820);
    const nav = navigator as Navigator & { deviceMemory?: number }, apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
    this.lowTier = tierQ === 'low' || (this.phone && tierQ !== 'phone' && ((nav.deviceMemory ?? 8) <= 3 || (!apple && (navigator.hardwareConcurrency ?? 8) <= 4)));
    this.sharp = Math.min(devicePixelRatio, this.phone ? 1.75 : 2); this.sharpest = Math.min(devicePixelRatio, this.phone ? 2.25 : 2);
    this.renderer.setPixelRatio(this.sharp);
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 0.62;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const chip = document.getElementById('renderer')!;
    chip.textContent = this.webgpu ? 'WebGPU · three r187' : 'WebGL 2 fallback · three r187';
    chip.className = `chip ${this.webgpu ? 'ok' : 'warn'}`;
    chip.title = this.webgpu ? 'Rendering with WebGPURenderer on the WebGPU backend' : 'This browser has no WebGPU here, so WebGPURenderer is running on its WebGL 2 backend. Path-traced stills need WebGPU.';

    this.scene.add(this.sun, this.sun.target, this.hemi, this.plain);
    for (const k of [this.sky, this.envSky]) {
      k.scale.setScalar(4000);
      k.turbidity.value = 2.6;
      k.rayleigh.value = 1.4;
      k.mieCoefficient.value = 0.004;
      k.mieDirectionalG.value = 0.82;
      k.cloudCoverage.value = 0.28;
      k.cloudDensity.value = 0.35;
    }
    this.sky.name = 'sky';
    for (const k of [this.sky, this.envSky]) (k.material as THREE.Material & { fog?: boolean }).fog = false;
    this.scene.add(this.sky);
    this.envScene.add(this.envSky);
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.clip.clippingPlanes = [this.sectionPlane];
    this.clip.enabled = false;
    this.clip.add(this.modelRoot);
    this.scene.add(this.clip);
    this.highlight.visible = false;
    (this.highlight.material as THREE.LineBasicMaterial).depthTest = false;
    this.highlight.renderOrder = 10;
    this.scene.add(this.highlight);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.495;

    this.setupDownloads();
    this.log('Building the model…');
    this.built = await this.project.build(this);
    if (this.built.traced && !new URLSearchParams(location.search).has('plainlight')) {
      const L = this.L = await import('./light');
      this.traced = new L.TracedLight(this.built.traced.opened?.deep); L.useTraced(this.traced); this.traced.prepare(); this.ready = new L.Ready(this.renderer); this.heaven = new L.PlanSky(`${import.meta.env.BASE_URL}../tex/sky/`);
      this.scene.backgroundNode = this.heaven.node.mul(this.traced.held as never) as never;
    }
    if (this.built.look === 'editorial') {
      this.editorial = true; this.renderer.toneMapping = this.built.agx ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping; this.exposureBase = 0.98;
      this.hemi.color.set(0xdce8f8); this.hemi.groundColor.set(0x4c443a);
      this.fill = new THREE.DirectionalLight(0xa4bede, 0.5); this.scene.add(this.fill, this.fill.target);
      // alive until touched: a slow turn about the building from outside, back after 25 s of stillness
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !new URLSearchParams(location.search).has('still')) {
        this.orbitOn = true;
        this.controls.autoRotateSpeed = 0.35;
        let idle = 0;
        const rest = () => { this.orbitOn = false; clearTimeout(idle); idle = window.setTimeout(() => (this.orbitOn = true), 25000); };
        this.controls.addEventListener('start', rest);
        for (const ev of ['pointerdown', 'wheel', 'keydown'] as const) window.addEventListener(ev, rest, { passive: true });
      }
    }
    if (this.built.skyPhoto) {
      try {
        const t = await new THREE.TextureLoader().loadAsync(this.built.skyPhoto.url);
        t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; this.photoSky = t;
      } catch (e) { console.warn('photographed sky unavailable; using the drawn sky', e); }
    }
    if (this.built.north) this.north2.copy(this.built.north).normalize();
    for (const l of this.built.layers) await this.setLayer(l, l.visible);
    const { eye, look } = this.built.view;
    this.camera.position.copy(eye);
    this.controls.target.copy(look);
    // on a tall, narrow screen step back along the view so the building still fits across it
    const asp = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
    if (this.editorial && asp < 1.0) this.camera.position.copy(look).add(eye.clone().sub(look).multiplyScalar(Math.min(1.5, 1.05 / Math.max(0.5, asp))));
    // a page that knows where it opens from says so (drop/index.html): what is made ready first is then what is seen first
    const from = (window as unknown as { __from?: Record<'wide' | 'tall', number[][]> }).__from?.[asp >= 1 ? 'wide' : 'tall'];
    if (from && this.traced && !this.built.traced!.opened) { this.camera.position.set(from[0][0], from[0][1], from[0][2]); this.controls.target.set(from[1][0], from[1][1], from[1][2]); this.controls.update(); }
    applyCameraFromURL(this);
    this.controls.maxDistance = this.built.maxDistance ?? this.built.radius * 6;
    // an opened building is also looked at from the ground, a little upwards, as a person standing there sees it
    if (this.built.traced?.opened) { const at = this.built.traced.groundAt; this.controls.maxPolarAngle = Math.PI * 0.57; this.controls.addEventListener('change', () => { const p = this.camera.position, y = at(p.x, p.z) + 0.5; if (!this.walk?.on && p.y < y) p.y = y; }); }
    const fine = this.lowTier ? 1024 : this.phone ? 2048 : 4096;
    this.sun.shadow.mapSize.set(fine, fine);
    this.sun.shadow.radius = 3;
    const r = this.built.shadowRadius ?? this.built.radius;
    const sc = this.sun.shadow.camera as THREE.OrthographicCamera;
    sc.left = sc.bottom = -r;
    sc.right = sc.top = r;
    sc.near = 1;
    sc.far = r * 6;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.sun.castShadow = true;
    if (this.traced) { (this.sun.shadow as unknown as { filterNode: unknown }).filterNode = this.L.sunEdge(fine, this.phone, (this.renderer as unknown as { hasCompatibility(k: string): boolean }).hasCompatibility(THREE.Compatibility.TEXTURE_COMPARE)); this.first = /[?&](ask|sun)\b/.test(location.search) && !this.built.traced!.opened && this.built.traced!.layout?.rooms.length ? (/[?&]sun\b/.test(location.search) ? 8.25 : 9.25) : null; await this.readRooms(); }
    this.initSunUI();
    this.resize();
    if (!new URLSearchParams(location.search).has('nopost')) this.setupPipeline();
    // two daylight panels that follow you into a room and sit in its two nearest glazed openings; a home whose light is followed has the real thing
    if (!this.traced) {
      THREE.RectAreaLightNode.setLTC(RectAreaLightTexturesLib.init());
      for (let i = 0; i < 2; i++) {
        const l = new THREE.RectAreaLight(0xfbf8f2, 0, 1, 1);
        l.name = `window_daylight_${i}`;
        this.windowLights.push(l);
        this.scene.add(l);
      }
    }
    if (this.first !== null) this.log('Following the light through the rooms…');
    else if (this.traced && this.lit) {
      // the surfaces are made ready in the meantime, except for a page that goes straight to one lamp: that gives them all another light first
      const ready = /[?&]slow\b/.test(location.search) ? null : this.prime();
      this.log('Following the light through the rooms…'); const t = this.traced, ok = await Promise.race([this.settled(), new Promise<null>((r) => setTimeout(() => r(null), this.built.traced!.opened ? 6000 : 20000))]);
      if (ok) t.amount.value = 1;
      // a large building is shown by plain sky light first, and its own comes up in it when it is ready
      else if (ok === null) void this.settled().then((late) => { if (!late) return; const from = performance.now(), up = () => { const k = Math.min(1, (performance.now() - from) / 1400); t.amount.value = k * k * (3 - 2 * k); this.wake(0.5); if (k < 1) requestAnimationFrame(up); else this.look = true; }; up(); });
      if (ready) await ready; this.look = false;
    }
    this.buildUI();
    this.resize();
    addEventListener('resize', () => this.resize());
    initArrange(this);
    this.initInspector();
    this.initWalk();
    this.initShare();
    const straight = /[?&](slow|sun)\b/.test(location.search) || this.first !== null;
    if (this.traced && !straight) await this.prime();   // whatever has come in the meantime: the garden does
    this.paused = straight && !!this.traced;   // straight to one of its other pages: nothing is drawn until that is ready (drop/slow.mjs, ask.mjs)
    this.renderer.setAnimationLoop(() => this.frame());
    this.log(this.webgpu ? 'Ready. Drag to orbit, scroll to zoom, click a part to inspect it.' : 'Ready on the WebGL 2 fallback. Drag to orbit, click a part to inspect it.');
    (window as unknown as { __twin: App }).__twin = this;
  }

  resize() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    // the page's own board stands over the foot of the picture: what is looked at sits in the middle of what is left (drop/dock.mjs)
    if (this.lift || this.aside) this.camera.setViewOffset(w, h, this.aside, this.lift, w, h); else if (this.camera.view) this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }
  /** how far up the picture is moved, in page pixels, and how far to the left when the drawer is open beside it */
  lift = 0;
  aside = 0;

  async setLayer(l: Layer, on: boolean) {
    l.visible = on;
    if (on && !l.object && l.make) {
      this.log(`Building ${l.label.toLowerCase()}…`);
      l.object = await l.make();
      this.log('');
    }
    if (l.object && !l.object.parent) {
      l.object.userData.layer = l.id;
      (l.model ? this.modelRoot : this.plain).add(l.object);
    }
    if (l.object) l.object.visible = on;
    // the lights in an opened model's rooms: switched off, the light they give goes too
    if (l.object && l.object === this.built.traced?.opened?.lights && this.traced && this.lastSun) this.setTraced(this.lastSun.v, this.lastSun.alt);
  }

  // --- sun and sky -------------------------------------------------------------------------------
  /** the sun's direction (three axes) at a UTC instant for lat/lon, after suncalc's formulae */
  sunDir(date: Date) {
    const rad = Math.PI / 180;
    const d = date.valueOf() / 86400000 - 0.5 + 2440588 - 2451545;
    const M = rad * (357.5291 + 0.98560028 * d);
    const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    const L = M + C + rad * 102.9372 + Math.PI;
    const e = rad * 23.4397;
    const dec = Math.asin(Math.sin(e) * Math.sin(L));
    const ra = Math.atan2(Math.sin(L) * Math.cos(e), Math.cos(L));
    const lw = rad * -this.project.lon;
    const phi = rad * this.project.lat;
    const H = rad * (280.16 + 360.9856235 * d) - lw - ra;
    const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
    const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)); // from south, westward
    // east, north, up → world, honouring the project's north
    const east = -Math.sin(az) * Math.cos(alt);
    const north = -Math.cos(az) * Math.cos(alt);
    const n = this.north2;
    // world xz of north = n; of east = (−n.y, n.x) rotated so that east is clockwise from north
    const ex = -n.y;
    const ez = n.x;
    const v = new THREE.Vector3(east * ex + north * n.x, Math.sin(alt), east * ez + north * n.y);
    return { v: v.normalize(), alt: alt / rad, azFromNorth: ((az / rad + 180) % 360 + 360) % 360 };
  }

  /** NZ local time (NZST +12, NZDT +13 from the last Sunday in September to the first Sunday in April) → UTC */
  static nzToUTC(y: number, m: number, d: number, hour: number) {
    const lastSunSep = (() => {
      const t = new Date(Date.UTC(y, 8, 30));
      return 30 - t.getUTCDay();
    })();
    const firstSunApr = (() => {
      const t = new Date(Date.UTC(y, 3, 1));
      return 1 + ((7 - t.getUTCDay()) % 7);
    })();
    const md = m * 100 + d;
    const dst = md >= 900 + lastSunSep || md < 400 + firstSunApr;
    const off = dst ? 13 : 12;
    return new Date(Date.UTC(y, m - 1, d, 0, 0) + (hour - off) * 3600000);
  }

  setSun(date: Date) {
    this.when = date;
    if (this.skyKey) { this.skyKey = null; this.edMood = ''; }   // the real date and time takes the sky back from a preset
    const s = this.sunDir(date);
    this.applySun(s.v, s.alt, s.azFromNorth, s.alt > 0 ? `Sun ${fmt(s.alt, 0)}° up, bearing ${fmt(s.azFromNorth, 0)}°` : 'Sun below the horizon');
  }

  // --- sky presets (agent: studio look): a look for the sun and sky in place of the real date and time ---------------------
  /** the preset in use, or null for the real date and time */
  skyKey: SkyKey | null = null;
  skyBearing = 0;
  skyElev = 14;
  private photoImg: CanvasImageSource | null = null;
  private photoAsked = false;
  /** the CC0 photographed sky (tex/sky.webp, Poly Haven), loaded once the first time a preset needs it */
  private loadSkyPhoto() {
    if (this.photoAsked) return;
    this.photoAsked = true;
    new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}../tex/sky.webp`).then((t) => {
      this.photoImg = t.image as CanvasImageSource; this.edMood = '';
      if (this.skyKey) this.setSkyPreset(this.skyKey, this.skyBearing, this.skyElev);
    }).catch((e) => console.warn('photographed sky unavailable; the painted sky stays', e));
  }
  /** a preset on (with its default bearing round from the building's front, or the bearing and height given), or null for the real date */
  setSkyPreset(key: SkyKey | null, bearing?: number, elev?: number) {
    if (!key || !isSkyKey(key)) { this.skyKey = null; this.edMood = ''; this.setSun(this.when ?? new Date()); return; }
    const p = SKY_PRESETS[key];
    const first = this.skyKey !== key;
    this.skyKey = key;
    this.skyBearing = bearing ?? presetBearing(p, this.built.sunFace ? { x: this.built.sunFace.x, z: this.built.sunFace.z } : null, this.north2);
    this.skyElev = elev ?? p.elevation;
    if (first) this.edMood = '';
    this.loadSkyPhoto();
    const v = sunVector(this.skyBearing, this.skyElev, this.north2);
    this.applySun(new THREE.Vector3(...v), this.skyElev, this.skyBearing, `Sun ${fmt(this.skyElev, 0)}° up, bearing ${bearingWords(this.skyBearing)}. ${SKY_NOTE}`);
  }

  // --- light that is traced (light/): a photographed sky, one sun, and what bounces between them and the building ---------------
  traced: Light.TracedLight | null = null;
  private L!: typeof Light;
  private heaven: Light.PlanSky | null = null;
  private lamps: Lamp[] = [];
  /** the lamps that are there to be seen, and what each part the tracer knows is called */
  fittings: Light.Fitting[] = []; partNames: Light.PartName[] = [];
  /** one lamp with its light slowed down (light/slow.ts), made when it is first asked for */
  slow: Light.SlowLight | null = null;
  /** the sun, sky and lamps as they were last asked for; and how finely their light is followed */
  lights: Light.Lights | null = null; rays: Light.Reach = {}; extent: Light.Gathered['house'] | null = null;
  /** every surface is put together afresh */
  /** everything a touch can find */
  roots() { return [this.modelRoot, this.plain].filter((o) => o.visible); }
  relit() { const met = new Set<THREE.Material>(); this.scene.traverse((o) => { const m = (o as THREE.Mesh).material; for (const x of Array.isArray(m) ? m : m ? [m] : []) met.add(x); }); for (const m of met) m.needsUpdate = true; this.L.wake(this.scene); this.wake(2); }
  /** a house that answers (light/asked.ts), made when it is first asked something */
  private asked: Light.Asked | null = null;
  asking(): Light.Asked | null { return this.traced && (this.traced.plan || this.first !== null) && !this.built.traced?.opened && this.built.traced?.layout?.rooms.length ? (this.asked ??= new this.L.Asked(this)) : null; }
  slowly(): Light.SlowLight | null { return this.traced?.plan ? (this.slow ??= new this.L.SlowLight(this)) : null; }
  /** every light is off, whatever the hour; or on, this much at the least */
  private dark = false; private lampsOn = 0;
  /** the hour of midsummer's day a page opens at that goes straight to being asked things; null on any other, and once that has been taken up */
  private first: number | null = null;
  /** every light off and the sky at dusk, or at the hour `when`, until the day's own is asked for again */
  async dusk(on: boolean, when?: number) {
    // (its light was sent for as the page opened)
    if (on && this.dark && when !== undefined && when === this.first && this.when) { this.first = null; if (await this.settled()) this.traced!.amount.value = 1; return; }
    this.dark = on; this.lampsOn = 0; for (const l of this.built.layers) if (l.object && (l.id === 'lights' || l.object === this.built.traced?.opened?.lights)) l.object.visible = on ? false : l.visible;
    if (!on) { if (this.when) this.setSun(this.when); return; }
    // the evening of the day being shown, when the sun has not long gone
    const [y, m, d] = (document.getElementById('sundate') as HTMLInputElement).value.split('-').map(Number), at = (h: number) => this.sunDir(App.nzToUTC(y, m, d, h)); let a = 13, b = 23.9; if (when === undefined) for (let i = 0; i < 24; i++) { const h = (a + b) / 2; if (at(h).alt > -4.6) a = h; else b = h; } else b = when;
    const s = at(b); this.night = 0; this.setTraced(s.v.clone(), s.alt); for (const cb of this.onSun) cb(0, s.alt); await this.settled();
  }
  /** an hour of the day being shown with whatever lamps are on by then, and `least` of them if it is a room that wants them by day */
  async lampsAt(hour: number, least = 0) {
    this.dark = false; this.lampsOn = least; for (const l of this.built.layers) if (l.object && (l.id === 'lights' || l.object === this.built.traced?.opened?.lights)) l.object.visible = l.visible;
    const s = this.sunFor(hour); this.night = Math.max(0, Math.min(1, (2 - s.alt) / 8)); this.setTraced(s.v.clone(), s.alt); for (const cb of this.onSun) cb(this.night, s.alt); await this.settled();
  }
  /** the sun all through the day being shown, every quarter of an hour that it is up: where it is and how strong */
  suns() {
    const [y, m, d] = (document.getElementById('sundate') as HTMLInputElement).value.split('-').map(Number), out: { h: number; v: [number, number, number]; e: number }[] = [];
    for (let h = 4.5; h < 22; h += 0.25) { const s = this.sunDir(App.nzToUTC(y, m, d, h)); if (s.alt > 4) out.push({ h, v: s.v.toArray() as [number, number, number], e: this.L.hour(s.alt).sun[1] }); } return out;
  }
  /** how an eye is set where this much light is: how wide open, and what it does to red, green and blue */
  eyeFor(v: [number, number, number], most?: number) { const o = !!this.built.traced?.opened, l = v[0] * 0.25 + v[1] * 0.6 + v[2] * 0.15; return [Math.max(0.65, Math.min(most ?? (o ? 6.4 : 5.2), (o ? 0.87 : 0.95) * Math.pow(0.74 / Math.max(l, 0.01), 0.8))), ...[0, 1, 2].map((a) => Math.pow(l / Math.max(v[a], 1e-3), 0.62))]; }
  get north() { return this.north2; }
  private lit: Promise<boolean> | null = null;
  private litAt = '';
  private skyEnv: THREE.RenderTarget | null = null;
  /** how bright it is where the camera stands, beside open ground: the eye opens for the difference */
  private adapt = 1;
  /** the view is being held back (updateInterior) */
  private heldBack = false;
  /** the eye also takes some of the colour out of a room's own light */
  private tint = uniform(new THREE.Color(1, 1, 1));
  /** blacks are lifted a trace; in a dim room, with the eye wide open, by no more than that */
  private veil = uniform(1);
  /** shadows are drawn again only when something may have moved */
  private stir = 2;
  /** takes the building and its ground into the tracer, which works on by itself: resolves once the finishes and the ground cover are in */
  private async takeIn() {
    const b = this.built.traced!, t = this.traced!, o = b.opened, small = this.phone;
    this.scene.updateMatrixWorld(true);
    const L = this.L, g = L.gather(b.house, b.around(), b.groundAt, o ? { box: o.box, reach: Math.max(60, this.built.radius * 1.7), most: small ? 260000 : 700000 } : {}); this.lamps = o ? [] : g.lamps; this.extent = g.house; this.fittings = g.fittings; this.partNames = g.names; t.stats.gather = g.ms;
    if (g.crowns) t.cover(g.crowns.n, g.crowns.min, g.crowns.span, g.crowns.data);
    // a building of several storeys gets more points to hold its light, and fewer rays from each
    void t.start(g.soup, b.floors, g.house, this.rays = { inner: small ? 0.95 : 0.8, outer: small ? 2 : 1.6, margin: small ? 4 : 5, raysIn: small ? 256 : o ? 288 : 384, raysOut: small ? 128 : 192, most: small ? 2600 : o ? 7000 : 5200 }).then((ok) => { if (ok && o) { L.downlights(o.lights, t.hang); this.wake(1); } });
    await L.finishSurfaces(b.house, b.around(), t, this.built.focus, !!b.mown?.());
    if (g.crowns) {
      const K = g.crowns, un = THREE.DataUtils.fromHalfFloat, cover = (x: number, z: number) => { const i = Math.floor(((x - K.min[0]) / K.span) * K.n), j = Math.floor(((z - K.min[1]) / K.span) * K.n); return i < 0 || j < 0 || i >= K.n || j >= K.n ? 1 : un(K.data[(j * K.n + i) * 4]); };
      const u = L.undergrowth({ at: { x: this.built.focus.x, z: this.built.focus.z }, groundAt: b.groundAt, cover, blocked: b.built, few: this.phone, mown: !!b.mown?.(), out: o ? Math.max(0, this.built.radius / 0.9 / 2 - 7) : 0 }), home = this.built.layers.find((l) => l.id === 'bush' || l.id === 'dress-planting')?.object ?? this.plain;
      if (this.grass) { this.grass.removeFromParent(); this.grass.traverse((m) => { const im = m as THREE.InstancedMesh; if (im.isInstancedMesh) { im.geometry.dispose(); im.dispose(); } }); } home.add((this.grass = u)); L.wake(this.scene);
    }
  }
  /** the light asked for last, however often it is asked again meanwhile */
  /** resolves once the light has been followed through the building: false if it cannot be, here or at all */
  followed(): Promise<boolean> { return this.traced && this.lit ? this.settled() : Promise.resolve(false); }
  private async settled(): Promise<boolean> { for (;;) { const l = this.lit, ok = await l; if (l === this.lit) return !!ok; } }
  private grass: THREE.Object3D | null = null;
  private again = 0;
  /** the building's finishes, its place or the ground under it changed: its light is followed afresh, and the old one stays until the new is ready */
  relight() {
    if (!this.traced || !this.lastSun) return; clearTimeout(this.again); this.wake(3);
    this.again = window.setTimeout(() => void this.takeIn().then(() => { this.setTraced(this.lastSun!.v, this.lastSun!.alt); return this.lit?.then((ok) => { if (!ok) return; this.traced!.amount.value = 1; this.lookRound(); this.wake(2); }); }).catch((e) => console.warn('the light could not be followed afresh', e)), 300);
  }
  /** something is about to change in the view by itself: keeps it drawing for this long */
  wake(s = 2) { this.awake = Math.max(this.awake, s); this.stir = Math.max(this.stir, Math.min(s, 1.2)); }
  private lastSun: { v: THREE.Vector3; alt: number } | null = null;
  private async readRooms() {
    const t = this.traced!;
    this.log('Reading the rooms…'); await new Promise((r) => setTimeout(r, 0));
    this.scene.traverse((o) => { if ((o as THREE.PointLight).isPointLight) o.userData.traced = true; });
    await this.takeIn();
    this.scene.traverse((o) => { if (o.userData.traced && (o as THREE.PointLight).isPointLight) o.visible = false; });
    t.onLight = () => { this.L.wake(this.scene); this.look = true; this.awake = Math.max(this.awake, 1.5); };
    this.renderer.toneMapping = THREE.AgXToneMapping;
    for (const ev of ['pointerup', 'input', 'change', 'click', 'keyup'] as const) window.addEventListener(ev, () => { this.stir = 1.2; this.awake = Math.max(this.awake, 2); }, { passive: true });
    for (const ev of ['pointermove', 'pointerdown', 'wheel', 'resize', 'keydown'] as const) window.addEventListener(ev, () => (this.awake = Math.max(this.awake, 0.4)), { passive: true });
    document.addEventListener('visibilitychange', () => (this.awake = Math.max(this.awake, 1)));
  }
  private setTraced(dir: THREE.Vector3, alt: number) {
    const t = this.traced!, sky = this.heaven!, h = this.L.hour(alt), f = this.built.focus, R = this.built.radius * 3; this.lastSun = { v: dir, alt };
    if (!sky.at(dir, alt)) { this.lit = sky.ready(alt).then(() => { this.setTraced(dir, alt); return this.lit!; }); return; }
    const top = Math.max(...h.sun, 1e-5);
    this.sun.position.copy(f).addScaledVector(dir, R); this.sun.target.position.copy(f); this.sun.color.setRGB(h.sun[0] / top, h.sun[1] / top, h.sun[2] / top); this.sun.intensity = top;
    this.hemi.intensity = this.hemiBase = 0; if (this.fill) this.fill.visible = false; this.hemi.visible = false;
    for (const l of this.windowLights) l.visible = false;
    const next = this.lightsOf(dir, alt)!, { sky: globe, skyW: W, skyH: H } = next;
    // the same light as three.js keeps it: half precision, its rows from the ground up and its middle at x
    const eq = new Uint16Array(W * H * 4), hf = THREE.DataUtils.toHalfFloat;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = (j * W + i) * 3, o = ((H - 1 - j) * W + ((i + W / 2) % W)) * 4; for (let c = 0; c < 3; c++) eq[o + c] = hf(globe[a + c]); eq[o + 3] = 15360; }
    const tex = new THREE.DataTexture(eq, W, H, THREE.RGBAFormat, THREE.HalfFloatType); tex.mapping = THREE.EquirectangularReflectionMapping; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.wrapS = THREE.RepeatWrapping; tex.needsUpdate = true;
    // (until a picture has been taken all round, the glass mirrors the sky)
    // (into the same picture every time, and the same haze below: a new one of either has every surface in the scene put together again, at every step along the day)
    try { this.skyEnv = this.pmrem!.fromEquirectangular(tex, this.skyEnv ?? null); this.scene.environment = this.skyEnv.texture; if (!this.cubeEnv) this.L.around.value = this.skyEnv.texture; } catch (e) { console.warn('sky light failed', e); }
    tex.dispose();
    this.photoOn = true; this.sky.visible = false; this.scene.background = null; this.envBase = 1; this.scene.environmentIntensity = 1;
    const haze = 0.007 * Math.min(0.4, this.built.fogScale ?? 1); if (this.scene.fog instanceof THREE.FogExp2) { this.scene.fog.color.set(sky.haze()); this.scene.fog.density = haze; } else this.scene.fog = new THREE.FogExp2(sky.haze(), haze);
    this.exposureBase = h.eye; this.day = 1 - h.low; this.stir = 1; this.L.unlit(Math.min(1, h.sun[1] / 5 + 0.2 * h.sky)); const hung = this.dark || this.built.traced?.opened?.lights.visible === false ? 0 : Math.max(h.lamps, this.lampsOn); this.L.glow(hung);
    this.lit = t.light(this.lights = next); this.skyCame();
  }
  /** the sun, the sky and the lamps when the sun is in this direction, this high, as the tracer is told of them; null while a sky is still on its way */
  private lightsOf(dir: THREE.Vector3, alt: number): Light.Lights | null {
    const h = this.L.hour(alt), look = this.heaven!.look(dir, alt), W = 128, H = 64, on = Math.max(h.lamps, this.lampsOn), hung = this.dark || this.built.traced?.opened?.lights.visible === false ? 0 : on; if (!look) return null;
    return { sun: [dir.x, dir.y, dir.z], sunE: h.sun, sky: this.heaven!.globe(W, H, [0.1, 0.11, 0.055], h.sun, dir.y, look), skyW: W, skyH: H, lamps: this.dark ? [] : this.lamps.map((l) => ({ p: l.p, i: l.i * 3.4 * on })), hung: 4.6 * hung, lampColour: [1, 0.78, 0.52], bounces: 5 };
  }
  /** the sun at an hour of the day being shown, or of another in the same year (`md`, its month and day): where it is, and how high */
  sunFor(hour: number, md?: string) { const [y, m, d] = (document.getElementById('sundate') as HTMLInputElement).value.split('-').map(Number), [M, D] = md ? md.split('-').map(Number) : [m, d]; return this.sunDir(App.nzToUTC(y, M, D, hour)); }
  /** what the tracer would be told of an hour that is not the one being shown */
  lightsAt(hour: number, md?: string) { const s = this.sunFor(hour, md); return this.lightsOf(s.v, s.alt); }
  /** the sun moved along to an hour, for a day going by: itself, its shadows and the sky it is in. What bounces off things is somebody else's to see to (light/asked.ts), and what the glass mirrors is left until it stops */
  sunAt(hour: number): boolean {
    const { v, alt } = this.sunFor(hour), h = this.L.hour(alt), f = this.built.focus, top = Math.max(...h.sun, 1e-5); if (!this.heaven!.at(v, alt)) { void this.heaven!.ready(alt); return false; }
    this.sun.position.copy(f).addScaledVector(v, this.built.radius * 3); this.sun.target.position.copy(f); this.sun.color.setRGB(h.sun[0] / top, h.sun[1] / top, h.sun[2] / top); this.sun.intensity = top; this.lastSun = { v, alt };
    if (this.scene.fog) this.scene.fog.color.set(this.heaven!.haze()); this.exposureBase = h.eye; this.day = 1 - h.low; this.L.unlit(Math.min(1, h.sun[1] / 5 + 0.2 * h.sky)); this.stir = Math.max(this.stir, 0.02); this.awake = Math.max(this.awake, 0.4); return true;
  }
  /** every sky there is, for a sun that is about to be taken from one end of the day to the other */
  skies() { return Promise.all([50, 14, -3].map((alt) => this.heaven!.ready(alt))); }
  private skyCame!: () => void;
  /** there is a sky, and the plain lights that stood in for it are out */
  private skyIn = new Promise<void>((r) => { this.skyCame = r; });

  private look = false; /** and what is in it is ready to be drawn (rest) */ private round = false;
  private cube: THREE.CubeCamera | null = null;
  private cubeEnv: THREE.RenderTarget | null = null;
  /** a camera that looks every way at once, stood in front of the building */
  private mirror() {
    const b = this.built.traced!, f = b.floors[0], n = this.built.sunFace ?? new THREE.Vector3(0, 0, 1);
    const cube = (this.cube ??= new THREE.CubeCamera(0.4, 500, new THREE.CubeRenderTarget(this.phone ? 128 : b.opened ? 512 : 256, { type: THREE.HalfFloatType, generateMipmaps: false })));
    if (cube.coordinateSystem !== this.renderer.coordinateSystem) { cube.coordinateSystem = this.renderer.coordinateSystem; cube.updateCoordinateSystem(); }
    cube.position.set((f.x0 + f.x1) / 2 + n.x * ((f.x1 - f.x0) / 2 + 3), f.y + 1.7, (f.z0 + f.z1) / 2 + n.z * ((f.z1 - f.z0) / 2 + 3)); cube.updateMatrixWorld(); return cube;
  }
  /** a picture all round from in front of the building, without it */
  private shoot() {
    const cube = this.mirror(), hide = [this.modelRoot, this.highlight].filter((o) => o.visible), tone = this.renderer.toneMapping, view = this.traced!.held, held = view.value; for (const o of hide) o.visible = false; this.renderer.toneMapping = THREE.NoToneMapping; view.value = 1;
    try { cube.update(this.renderer as never, this.scene); } finally { this.renderer.toneMapping = tone; view.value = held; for (const o of hide) o.visible = true; }
  }
  /** the windows have that to mirror, and take it up over a second or so (frame) */ private clear = false;
  /** takes one for its windows to mirror */
  private lookRound() {
    if (!this.pmrem) return;
    try { this.shoot(); this.cubeEnv = this.pmrem.fromCubemap((this.cube!.renderTarget as THREE.CubeRenderTarget).texture as THREE.CubeTexture, this.cubeEnv ?? null); this.L.around.value = this.cubeEnv.texture; this.clear = true; } catch (e) { console.warn('no picture for the glass to mirror', e); }
  }

  private applySun(sv: THREE.Vector3, alt: number, azFromNorth: number, readout: string) {
    const s = { v: sv, alt, azFromNorth };
    if (this.traced && !this.skyKey) {
      this.night = Math.max(0, Math.min(1, (2 - alt) / 8)); this.setTraced(sv.clone(), alt);
      for (const cb of this.onSun) cb(this.night, alt);
      const read = document.getElementById('sunread'); if (read) read.textContent = readout;
      return;
    }
    const f = this.built.focus;
    const R = this.built.radius * 3;
    const up = Math.max(0, Math.sin((s.alt * Math.PI) / 180));
    this.sun.position.copy(f).addScaledVector(s.v, R);
    this.sun.target.position.copy(f);
    this.sun.intensity = s.alt > 0 ? 0.8 + 4.2 * Math.min(1, up * 1.6) : 0;
    this.sun.color.setHSL(0.09, 0.6, 0.55 + 0.4 * Math.min(1, up * 2));
    this.hemiBase = 0.08 + 0.18 * Math.min(1, up * 2 + 0.15);
    this.hemi.intensity = this.hemiBase;
    this.makeSky(s.v, s.alt);
    this.sky.sunPosition.value.copy(s.v).multiplyScalar(1000);
    this.envSky.sunPosition.value.copy(s.v).multiplyScalar(1000);
    this.night = Math.max(0, Math.min(1, (2 - s.alt) / 8));
    this.updateEnv();
    this.usePhotoSky(s.v, s.alt);
    if (this.editorial) this.useEditorialSky(s.v, s.alt);
    for (const cb of this.onSun) cb(this.night, s.alt);
    const out = document.getElementById('sunread');
    if (out) out.textContent = readout;
  }

  makeSky(dir: THREE.Vector3, alt: number) {
    const W = 512;
    const H = 256;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d')!;
    const day = Math.max(0, Math.min(1, (alt + 4) / 20));
    const zen = new THREE.Color().lerpColors(new THREE.Color(0x2a2236), new THREE.Color(0x7fa3c7), day);
    const hor = new THREE.Color().lerpColors(new THREE.Color(0x8b6f7c), new THREE.Color(0xe9ece8), day);
    const img = g.createImageData(W, H);
    const sunU = (Math.atan2(dir.x, -dir.z) / (2 * Math.PI) + 0.5) % 1;
    for (let y = 0; y < H; y++) {
      const lat = (0.5 - y / H) * Math.PI;
      for (let x = 0; x < W; x++) {
        const lon = (x / W - 0.5) * 2 * Math.PI;
        const v = new THREE.Vector3(Math.sin(lon) * Math.cos(lat), Math.sin(lat), -Math.cos(lon) * Math.cos(lat));
        let col: THREE.Color;
        if (lat >= 0) {
          const t = Math.pow(1 - lat / (Math.PI / 2), 2.2);
          col = new THREE.Color().lerpColors(zen, hor, t);
        } else {
          col = new THREE.Color().lerpColors(hor, new THREE.Color(0x4c4a40), Math.min(1, -lat * 3));
        }
        const cos = v.dot(dir);
        const glow = Math.pow(Math.max(0, cos), 24) * 0.6 * (0.3 + day) + Math.pow(Math.max(0, cos), 900) * 4;
        col.r += glow;
        col.g += glow * 0.92;
        col.b += glow * 0.8;
        const i = (y * W + x) * 4;
        img.data[i] = Math.min(255, col.r * 255);
        img.data[i + 1] = Math.min(255, col.g * 255);
        img.data[i + 2] = Math.min(255, col.b * 255);
        img.data[i + 3] = 255;
      }
    }
    void sunU;
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
    const old = this.skyTex;
    this.skyTex = t;
    this.scene.background = null;
    this.envBase = 0.05 + 0.15 * day;
    this.day = day;
    this.scene.environmentIntensity = this.envBase;
    this.scene.fog = new THREE.Fog(hor.getHex(), this.built.fog?.[0] ?? this.built.radius * 3, this.built.fog?.[1] ?? this.built.radius * 9);
    if (old) setTimeout(() => old.dispose(), 500);
  }

  /** callbacks run every frame with the time step in seconds (planting in the breeze) */
  onFrame: ((dt: number) => void)[] = [];
  /** callbacks for projects that react to the time of day (lights on at dusk) */
  onSun: ((night: number, alt: number) => void)[] = [];

  /** a photographed sky, when the project brings one: used as the backdrop and the fill light by day, turned so its sun sits where the sun is */
  photoSky: THREE.Texture | null = null;
  private editorial = false;
  /** a phone: capped pixel ratio, lighter AO */
  phone = false;
  /** the low tier: no post-processing passes */
  lowTier = false;
  orbitOn = false;
  private fill: THREE.DirectionalLight | null = null;
  private photoOn = false;
  private photoEnv: THREE.Texture | null = null;
  private usePhotoSky(dir: THREE.Vector3, alt: number) {
    const on = !!this.photoSky && alt > 8;
    this.photoOn = on; this.sky.visible = !on;
    if (!on || !this.photoSky || !this.built.skyPhoto) { if (this.scene.background === this.photoSky) this.scene.background = null; return; }
    const rot = (this.built.skyPhoto.sunU - 0.5) * 2 * Math.PI - Math.atan2(dir.z, dir.x) + this.photoTurn;
    if (!this.photoEnv && this.pmrem) { try { this.photoEnv = this.pmrem.fromEquirectangular(this.photoSky).texture; } catch (e) { console.warn('sky light from the photo failed', e); } }
    this.scene.background = this.photoSky; this.scene.environment = this.photoEnv ?? this.photoSky;
    this.scene.backgroundRotation.set(0, rot, 0); this.scene.environmentRotation.set(0, rot, 0);
    this.envBase = 2.7; this.scene.environmentIntensity = this.envBase; this.scene.backgroundIntensity = 1.2;
  }
  /** the editorial look: a soft painted sky that lights the scene, warm haze, a low key light and cool fill */
  private edSky: THREE.Texture | null = null;
  private edEnv: THREE.Texture | null = null;
  private edMood = '';
  private useEditorialSky(dir: THREE.Vector3, alt: number) {
    const P = this.skyKey ? SKY_PRESETS[this.skyKey] : null;
    const mood: Mood = P ? P.mood : alt < 2 ? 'dusk' : alt < 26 ? 'golden' : 'day';
    const photo = !!(P && this.photoImg);
    const tag = `${P?.key ?? mood}/${photo}/${Math.round(this.skyElev)}`;
    if (tag !== this.edMood) {
      this.edMood = tag;
      const old = [this.edSky, this.edEnv];
      // a preset takes the CC0 photographed sky, toned for the look (skyPhoto.ts); otherwise the painted sky with real cloud
      this.edSky = P && this.photoImg ? tintPhotoSky(this.photoImg, P, this.skyElev) : editorialSky(mood, !!this.built.agx);
      this.edEnv = null;
      if (this.pmrem) { try { this.edEnv = this.pmrem.fromEquirectangular(this.edSky).texture; } catch (e) { console.warn('sky light failed', e); } }
      setTimeout(() => old.forEach((t) => t?.dispose()), 500);
    }
    this.photoOn = true; this.sky.visible = false;
    const rot = -Math.atan2(dir.z, dir.x) + this.photoTurn + (photo ? (PHOTO_SUN_U - 0.5) * 2 * Math.PI : 0);
    this.scene.background = this.edSky; this.scene.environment = this.edEnv ?? this.edSky;
    this.scene.backgroundRotation.set(0, rot, 0); this.scene.environmentRotation.set(0, rot, 0);
    const L = LOOK[mood], sh = this.built.shade ?? 1;
    this.envBase = L.env * sh * (this.built.agx ? 0.62 : 1) * (P?.envScale ?? 1); this.scene.environmentIntensity = this.envBase; this.scene.backgroundIntensity = 1;
    this.scene.fog = new THREE.FogExp2(P ? P.fogHex : L.fog, L.fogDensity * (this.built.fogScale ?? 1));
    this.sun.color.setHex(P ? P.sunColor : L.sun); this.sun.intensity = alt > -2 ? (P ? P.sunIntensity * 1.5 : L.sunI) * (this.built.agx ? 1.5 : 1) : 0;   // an opened model: more sun against sky light, so faces and cast shadows read
    this.hemiBase = (P ? P.hemiIntensity * 0.5 : L.hemi) * sh * (this.built.agx ? 0.7 : 1); this.hemi.intensity = this.hemiBase;
    if (P) { this.hemi.color.setHex(P.hemiSky); this.hemi.groundColor.setHex(P.hemiGround); }
    else if (sh > 1) { this.hemi.color.set(0xe6ebee); this.hemi.groundColor.set(0x5a5f48); }
    const f = this.built.focus, R = this.built.radius * 3;
    if (this.fill) { this.fill.position.copy(f).add(new THREE.Vector3(-dir.x, 0.7, -dir.z).multiplyScalar(R)); this.fill.target.position.copy(f); this.fill.intensity = L.fill; }
    this.exposureBase = (P ? P.exposure * 0.92 : L.exposure) * (1 + (sh - 1) * 0.22) * (this.built.agx ? 1.35 : 1);   // AgX sits darker than ACES at the same exposure
  }
  /** a test hook: extra turn of the photographed sky, radians */
  photoTurn = 0;

  /** the sky as image-based light: PMREM of a second SkyMesh, refreshed when the sun moves */
  async updateEnv() {
    if (this.photoOn) return;
    if (!this.pmrem) return;
    if (this.envBusy) {
      this.envAgain = true;
      return;
    }
    this.envBusy = true;
    try {
      const rt = this.pmrem.fromScene(this.envScene, 0, 1, 10000);
      const old = this.envRT;
      this.envRT = rt;
      this.scene.environment = rt.texture;
      if (old) setTimeout(() => old.dispose(), 400);
    } catch (e) {
      console.warn('environment from sky failed; using the painted sky', e);
      this.scene.environment = this.skyTex;
    } finally {
      this.envBusy = false;
      if (this.envAgain) {
        this.envAgain = false;
        void this.updateEnv();
      }
    }
  }

  /** light to picture: the film curve, a little more colour and depth, and a trace of darkening at the corners */
  private graded(light: ReturnType<typeof vec3>) {
    const c = renderOutput(vec4(light.mul(this.tint as never).add(vec3(0.0035, 0.0036, 0.0038).mul(this.veil as never)), 1), THREE.AgXToneMapping, THREE.SRGBColorSpace).rgb, l = dot(c, vec3(0.25, 0.6, 0.15)), v = screenUV.sub(0.5).length();
    const rich = clamp(mix(vec3(l), c, 1.14), 0, 1), s2 = rich.mul(rich).mul(float(3).sub(rich.mul(2)));
    return vec4(mix(rich, s2, 0.4).mul(float(1).sub(v.mul(v).mul(0.2))), 1);
  }

  private sharp = 1;
  private sharpest = 1;
  private beat = { born: 0, list: [] as number[], good: 0, slow: 0, ease: 0, tries: 0 };
  /** keeps it moving: a little less sharp when a device falls behind, sharper again when it has time to spare, and as a last step no contact shading */
  private pace(ms: number) {
    if (!this.traced || document.hidden || (navigator.webdriver && !new URLSearchParams(location.search).has('pace'))) return;
    // the middle one of the last second or so of frames: a single long one, while something loads, says nothing about the device
    const b = this.beat, now = performance.now(); b.born ||= now; if (now - b.born < 2500) return;
    b.list.push(Math.min(ms, 250)); const n = b.list.length; if (n < 12 || (n < 90 && b.list.reduce((q, v) => q + v, 0) < 1200)) return;
    const each = b.list.sort((p, q) => p - q)[n >> 1], least = Math.min(devicePixelRatio, this.phone ? 1.2 : 1), most = Math.min(devicePixelRatio, this.phone ? 2.25 : 2); b.list = [];
    const to = (r: number) => { this.sharp = r; this.renderer.setPixelRatio(r); this.resize(); };
    if (each > 140) return;   // a few frames a second is a page that is covered up or held back by the browser: it says nothing about the device either
    if (each > 24) {
      b.good = b.ease = 0;
      if (this.sharp > least + 0.01) { this.sharpest = Math.max(least, this.sharp * 0.92); to(Math.max(least, this.sharp * Math.max(0.7, Math.sqrt(18 / each)))); }
      else if (each > 34 && ++b.slow > 1 && !this.lowTier) { this.lowTier = true; this.setupPipeline(); }
    } else if (each < 17.6) {
      if (this.sharp < this.sharpest - 0.01) { if (++b.good > 2) { b.good = 0; to(Math.min(this.sharpest, this.sharp * 1.15)); } }
      // keeping up for a good while: whatever slowed it has passed, so it may try a little sharper than it last managed
      else if (this.sharpest < most - 0.01 && ++b.ease > 9 * (b.tries + 1) && b.tries < 4) { b.ease = 0; b.tries++; this.sharpest = Math.min(most, this.sharpest * 1.18); }
    }
  }

  private ready: Light.Ready | null = null;
  /** Gets everything the next picture needs ready to draw, from where the camera now stands: its surfaces, its shadows, and what is done to it afterwards, all at
   *  once and off the page's own thread (light/ready.ts). What is ready already is passed over; the rest of the building follows once a few pictures have been drawn (`frame`), or comes with it if `all` is asked for */
  async prime(all = false) {
    // (not before the sky is in, which is what lights them)
    if (this.traced) await Promise.race([this.skyIn, new Promise((r) => setTimeout(r, 6000))]);
    const from = performance.now(); let n = 0; this.priming++; this.scene.updateMatrixWorld();
    try { if (this.ready?.can) n = await this.ready.go(() => this.picture(), { wide: all ? this.scene : undefined }); else await (this.renderer as unknown as Drawer).compileAsync(this.scene, this.camera); }
    catch (e) { console.warn('surfaces are made ready as they are met instead', e); } finally { this.priming--; this.primed = { things: n, ms: Math.round(performance.now() - from) }; this.resting = null; this.shown = 0; this.wake(0.3); }
  }
  /** no frame is drawn while that goes on: it would only be held up by what is missing */
  private priming = 0;
  /** one picture of the building as it stands */
  private picture() { if (this.pipeline) this.pipeline.render(); else this.renderer.render(this.scene, this.camera); }
  private resting: Promise<void> | null = null; /** pictures drawn since something was last made ready */ private shown = 0;
  /** the rest of the building, what is behind the camera and in the other rooms, and then what its windows mirror: a little at a time, with the picture already up */
  rest(): Promise<void> {
    return (this.resting ??= (async () => {
      const R = this.ready, first = !this.round; let n = 0; if (!this.traced) return;
      // (an opened building can have thousands of things in it: only what is in view)
      if (R?.can) try { if (!this.built.traced?.opened) await R.go(() => this.picture(), { calm: true, wide: this.scene }); if (this.pmrem) n = await R.go(() => this.shoot(), { calm: true, bare: true }); } catch (e) { console.warn('the rest is made ready as it is met', e); }
      this.round = true; if (first || n) { this.look = true; this.wake(0.3); }
    })());
  }
  /** how many things that was the last time, and how long it took */
  primed = { things: 0, ms: 0 };
  /** the picture as it now stands is on the screen: asked for, drawn, and finished by the graphics card */
  async drawn(frames = 3) {
    const next = () => new Promise<unknown>((r) => requestAnimationFrame(r)), late = new Promise((r) => setTimeout(r, 2e4)), b = this.renderer.backend as unknown as { device?: { queue: { onSubmittedWorkDone(): Promise<void> } }; gl?: WebGL2RenderingContext };
    for (let i = 0; i < frames; i++) await next();
    // no more are asked for until those are done: a slow card would only fall further behind
    this.held = true;
    if (b.device) await Promise.race([b.device.queue.onSubmittedWorkDone(), late]);
    else if (b.gl) { const gl = b.gl, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let i = 0; s && i < 900 && gl.clientWaitSync(s, 0, 0) === gl.TIMEOUT_EXPIRED; i++) await next(); if (s) gl.deleteSync(s); }
    this.held = false; await next();
  }
  private held = false;

  /** scene pass with ground-truth ambient occlusion and bloom from emissive surfaces (lamps, LEDs) */
  setupPipeline() {
    if (this.lowTier && !this.traced) { this.pipeline = null; const c = document.getElementById('renderer'); if (c) c.textContent += ' · low tier'; return; }
    try {
      const rp = new THREE.RenderPipeline(this.renderer);
      if (this.lowTier) {
        const only = pass(this.scene, this.camera);
        rp.outputColorTransform = false; rp.outputNode = this.graded(only.getTextureNode('output').rgb);
        this.pipeline = rp; const c = document.getElementById('renderer'); if (c && !c.textContent!.includes('low tier')) c.textContent += ' · low tier'; return;
      }
      const pre = pass(this.scene, this.camera, this.phone && this.traced ? { samples: 0 } : {});
      // which way things face is all that is asked of this one, so nothing in it is lit
      const unlit = new THREE.Lighting(); (unlit as unknown as { enabled: boolean }).enabled = false; (pre as unknown as { lighting: unknown }).lighting = unlit;
      pre.setMRT(mrt({ output: normalView })); if (this.traced) (pre as unknown as { transparent: boolean }).transparent = false;
      if (this.traced) {
        const r = this.renderer as unknown as { getRenderObjectFunction(): unknown; setRenderObjectFunction(f: unknown): void }, own = pre.updateBefore, plain = this.L.plainly(this.renderer);
        pre.updateBefore = function (this: unknown, frame: never) { const f = r.getRenderObjectFunction(); r.setRenderObjectFunction(plain); try { return own.call(this as never, frame); } finally { r.setRenderObjectFunction(f); } } as never;
      }
      const preN = pre.getTextureNode();
      const preD = pre.getTextureNode('depth');
      const scenePass = pass(this.scene, this.camera);
      scenePass.setMRT(mrt({ output, emissive }));
      const aoPass = ao(preD, preN, this.camera);
      (aoPass as unknown as { resolutionScale: number }).resolutionScale = this.phone ? 0.35 : 0.5;
      (aoPass as unknown as { radius: { value: number } }).radius.value = this.traced ? 0.42 : 0.6; if (this.traced && !this.phone) (aoPass as unknown as { samples: { value: number } }).samples.value = 24;
      const aoTex = this.traced ? this.L.softened(aoPass.getTextureNode() as never, preD as never, this.phone ? 0.35 : 0.5) : aoPass.getTextureNode();
      if (this.traced) this.L.settled(aoPass, aoTex);
      scenePass.contextNode = builtinAOContext((aoTex as ReturnType<typeof aoPass.getTextureNode>).sample(screenUV).r);
      const col = scenePass.getTextureNode('output');
      const glow = bloom(scenePass.getTextureNode('emissive'), 0.9, 0.35, 0.0);
      rp.outputNode = col.add(glow);
      if (this.traced) {
        rp.outputColorTransform = false; rp.outputNode = this.graded(col.add(glow.mul(0.6)).rgb);
      }
      this.pipeline = rp;
      const c = document.getElementById('renderer');
      if (c) c.textContent += ' · AO + bloom';
    } catch (e) {
      console.warn('post-processing unavailable; plain render', e);
      this.pipeline = null;
    }
  }

  initSunUI() {
    const now = new Date();
    const date = document.getElementById('sundate') as HTMLInputElement;
    const time = document.getElementById('suntime') as HTMLInputElement;
    const y = now.getFullYear();
    date.value = `${y}-12-21`;
    let h0 = this.built.sunHour ?? (this.built.look === 'editorial' ? 18.5 : 15);
    const face = this.built.sunFace;
    if (this.built.sunHour === undefined && this.built.look === 'editorial' && face) {
      // open at the golden hour that lights the face being looked at
      let best = -2;
      // an opened model (agx): a daytime sun raking across the face, high enough for a clear cast shadow on the ground
      // an opened model opens at golden hour (warm, low sun, as architects' renders are lit), still high enough for a cast shadow
      const hours = this.built.agx ? [7, 7.5, 8, 8.5, 9, 17, 17.5, 18, 18.5, 19] : [7, 7.5, 8, 8.5, 18, 18.5, 19, 19.5];
      const [lo, hi] = this.built.agx ? [12, 25] : [9, 27];
      // where the light is followed: clear daylight across the face, not flat on to it, so its depth shows
      if (this.built.traced) for (const h of [8.5, 9, 9.5, 10, 15.5, 16, 16.5, 17, 17.5, 18]) {
        const sd = this.sunDir(App.nzToUTC(y, 12, 21, h)), l = Math.hypot(sd.v.x, sd.v.z) || 1, d = (sd.v.x * face.x + sd.v.z * face.z) / (l * (Math.hypot(face.x, face.z) || 1)), v = d > 0 ? 1 - Math.abs(d - 0.66) - Math.abs(sd.alt - 34) * 0.006 : d - 1;
        if (v > best) { best = v; h0 = h; }
      }
      else for (const h of hours) {
        const sd = this.sunDir(App.nzToUTC(y, 12, 21, h));
        if (sd.alt < lo || sd.alt > hi) continue;
        const d = sd.v.x * face.x + sd.v.z * face.z;
        if (d > best) { best = d; h0 = h; }
      }
    }
    time.value = String(h0);
    const apply = () => {
      const [yy, mm, dd] = date.value.split('-').map(Number);
      const h = Number(time.value);
      document.getElementById('suntimeout')!.textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
      this.setSun(App.nzToUTC(yy, mm, dd, h));
    };
    date.addEventListener('input', apply);
    time.addEventListener('input', apply);
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-sunpreset]')) {
      b.addEventListener('click', () => {
        const [md, h] = b.dataset.sunpreset!.split(' ');
        date.value = `${y}-${md}`;
        time.value = h;
        apply();
      });
    }
    // a page that opens by being asked things opens at an hour of its own, whatever hour it would go back to
    if (this.first !== null) { this.when = App.nzToUTC(y, 12, 21, h0); void this.dusk(true, this.first); } else apply();
    // the sky presets (skyLook.ts): only where the look is editorial (a dropped plan or an opened model); the real date is the default
    const sel = document.getElementById('skypreset') as HTMLSelectElement | null, fine = document.getElementById('skyfine');
    if (sel && this.editorial) {
      const az = document.getElementById('skyaz') as HTMLInputElement, el = document.getElementById('skyel') as HTMLInputElement;
      document.getElementById('skybox')?.removeAttribute('hidden');
      sel.innerHTML = '<option value="date">Real date and time</option>' + Object.values(SKY_PRESETS).map((p) => `<option value="${p.key}">${p.label}</option>`).join('');
      const out = () => { document.getElementById('skyazout')!.textContent = bearingWords(Number(az.value)); document.getElementById('skyelout')!.textContent = `${el.value}°`; };
      const back = () => { if (sel.value !== 'date') { sel.value = 'date'; fine?.setAttribute('hidden', ''); } };
      sel.addEventListener('change', () => {
        if (!isSkyKey(sel.value)) { fine?.setAttribute('hidden', ''); this.setSkyPreset(null); return; }
        this.setSkyPreset(sel.value);
        az.value = String(Math.round(this.skyBearing)); el.value = String(Math.round(this.skyElev)); out(); fine?.removeAttribute('hidden');
      });
      const move = () => { if (isSkyKey(sel.value)) { this.setSkyPreset(sel.value, Number(az.value), Number(el.value)); out(); } };
      az.addEventListener('input', move); el.addEventListener('input', move);
      date.addEventListener('input', back); time.addEventListener('input', back);
      for (const b of document.querySelectorAll<HTMLButtonElement>('[data-sunpreset]')) b.addEventListener('click', back);
    }
  }

  // --- UI ---------------------------------------------------------------------------------------
  buildUI() {
    const p = this.project;
    document.getElementById('title')!.textContent = this.built.title ?? p.title;
    document.getElementById('kicker')!.textContent = p.kicker;
    const chips = document.getElementById('chips')!;
    for (const c of p.chips) {
      const s = document.createElement('span');
      s.className = `chip ${c.tone ?? 'plain'}`;
      s.textContent = c.text;
      if (c.title) s.title = c.title;
      // a project that found surveyed ground says so in place of the generic site chip
      if (this.built.siteChip && c.text.startsWith('Site:')) { s.textContent = this.built.siteChip.text; s.title = this.built.siteChip.title ?? ''; s.className = 'chip plain'; }
      chips.append(s);
    }
    const layers = document.getElementById('layers')!;
    for (const l of this.built.layers) {
      const row = document.createElement('label');
      row.className = 'row';
      row.innerHTML = `<input type="checkbox" ${l.visible ? 'checked' : ''}><span>${l.label}${l.note ? `<small>${l.note}</small>` : ''}</span>`;
      row.querySelector('input')!.addEventListener('change', (e) => void this.setLayer(l, (e.target as HTMLInputElement).checked));
      layers.append(row);
    }
    for (const el of this.built.panels ?? []) document.getElementById('extra')!.append(el);
    for (const el of [...(this.built.topPanels ?? [])].reverse()) document.getElementById('panel')!.prepend(el);
    document.getElementById('extra')!.append(siteFactsPanel((m) => this.log(m)));   // live public maps for a point the person types in
    // x-ray
    const xr = document.getElementById('xray') as HTMLInputElement;
    xr.addEventListener('input', () => this.setXray(Number(xr.value)));
    // section
    const [s0, s1] = this.built.section;
    const sec = document.getElementById('section') as HTMLInputElement;
    const secOn = document.getElementById('sectionOn') as HTMLInputElement;
    sec.min = String(s0);
    sec.max = String(s1);
    sec.step = '0.05';
    sec.value = String((s0 + s1) / 2);
    const applySec = () => {
      this.clip.enabled = secOn.checked;
      this.sectionPlane.constant = Number(sec.value);
      document.getElementById('sectionout')!.textContent = secOn.checked ? `cut at RL ${fmt(Number(sec.value))}` : 'off';
    };
    sec.addEventListener('input', applySec);
    secOn.addEventListener('change', applySec);
    applySec();
    // path
    const keys = document.getElementById('keys')!;
    this.built.path.forEach((k, i) => {
      const b = document.createElement('button');
      b.className = 'pill';
      b.textContent = k.label;
      b.addEventListener('click', () => this.goTo(i));
      keys.append(b);
    });
    document.getElementById('play')!.addEventListener('click', () => this.play(false));
    document.getElementById('record')!.addEventListener('click', () => this.play(true));
    document.getElementById('walk')!.addEventListener('click', () => this.toggleWalk());
    {
      // the photo-render prompt: text to take, with the recorded fly-through, to a model that re-renders it as photographs
      const row = document.getElementById('walk')!.parentElement!, pb = document.createElement('button');
      pb.className = 'pill'; pb.id = 'renderPrompt'; pb.textContent = 'Photo-render prompt'; pb.title = 'Copy the prompt that goes with the fly-through for photo rendering (an artist\u2019s impression; nothing is rendered here)';
      pb.addEventListener('click', async () => {
        const text = photoRenderPrompt(this.scene, this.project.title, this.when ?? null, document.getElementById('sunread')?.textContent ?? '');
        await navigator.clipboard?.writeText(text).catch(() => void 0);
        await this.save?.(`${this.project.key}-photo-render-prompt.txt`, new Blob([text], { type: 'text/plain' }))?.catch(() => void 0);
        this.log('Photo-render prompt copied and offered for download. Use it with the recorded fly-through.');
      });
      row.append(pb);
    }
    document.getElementById('shot')!.addEventListener('click', () => void this.rasterStill());
    const pt = document.getElementById('trace') as HTMLButtonElement;
    if (!this.webgpu) {
      pt.disabled = true;
      pt.title = 'Path tracing needs WebGPU';
      document.getElementById('traceNote')!.textContent = 'Path-traced stills need WebGPU. This browser is on the WebGL 2 fallback; the raster still works.';
    }
    pt.addEventListener('click', () => void this.traceStill());
    // exports
    const ex = document.getElementById('exports')!;
    for (const e of this.built.exports) {
      const b = document.createElement('button');
      b.className = 'pill';
      b.textContent = e.label;
      if (e.note) b.title = e.note;
      b.addEventListener('click', async () => {
        if (!this.save) return this.log('Downloads aren’t available in this view.');
        b.disabled = true;
        this.log(`Preparing ${e.label.toLowerCase()}…`);
        try {
          const { name, blob } = await e.run();
          await this.save(name, blob);
          this.log(`${name} (${(blob.size / 1e6).toFixed(1)} MB) offered for download.`);
        } catch (err) {
          const code = (err as { code?: string })?.code;
          this.log(code === 'declined' ? 'Download cancelled.' : `Couldn’t make that file: ${(err as Error)?.message ?? code}`);
        } finally {
          b.disabled = false;
        }
      });
      ex.append(b);
    }
    const src = document.getElementById('sources')!;
    src.innerHTML = this.built.sources.map((s) => `<li>${s}</li>`).join('');
    document.getElementById('panelToggle')?.addEventListener('click', () => document.body.classList.toggle('panel-closed'));
  }

  setXray(opacity: number) {
    const seen = new Set<THREE.Material>();
    this.modelRoot.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (!m) return;
      for (const x of Array.isArray(m) ? m : [m]) {
        if (seen.has(x)) continue;
        seen.add(x);
        const mm = x as THREE.MeshPhysicalMaterial;
        if (mm.userData.baseTransparent === undefined) {
          mm.userData.baseTransparent = mm.transparent;
          mm.userData.baseOpacity = mm.opacity;
          mm.userData.baseDepthWrite = mm.depthWrite;
        }
        const glass = (mm.transmission ?? 0) > 0 || /glass/.test(mm.name ?? '');
        if (opacity >= 0.999) {
          mm.transparent = mm.userData.baseTransparent;
          mm.opacity = mm.userData.baseOpacity;
          mm.depthWrite = mm.userData.baseDepthWrite ?? true;
        } else if (!glass) {
          mm.transparent = true;
          mm.opacity = opacity;
          mm.depthWrite = opacity > 0.6;
        }
        mm.needsUpdate = true;
      }
    });
    document.getElementById('xrayout')!.textContent = opacity >= 0.999 ? 'solid' : `${Math.round(opacity * 100)}%`;
  }

  // --- inspector ---------------------------------------------------------------------------------
  initInspector() {
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const tip = document.getElementById('tip')!;
    const card = document.getElementById('inspect')!;
    let down: [number, number] | null = null;
    const pick = (ev: PointerEvent) => {
      const r = this.canvas.getBoundingClientRect();
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, this.camera);
      const roots = this.roots();
      const hits = ray.intersectObjects(roots, true).filter((h) => {
        if (!(h.object as THREE.Mesh).isMesh || (h.object as unknown as { isGaussianSplat?: boolean }).isGaussianSplat) return false;
        let o: THREE.Object3D | null = h.object;
        while (o) {
          if (!o.visible) return false;
          o = o.parent;
        }
        if (this.clip.enabled && h.point.y > this.sectionPlane.constant && this.isUnder(h.object, this.modelRoot)) return false;
        return true;
      });
      return hits[0] ?? null;
    };
    const tagged = (o: THREE.Object3D) => {
      let t: THREE.Object3D | null = o;
      while (t && !(t.userData?.ifcClass || t.userData?.semantic_id || t.userData?.kind)) t = t.parent;
      return t ?? o;
    };
    this.canvas.addEventListener('pointermove', (ev) => {
      if (this.walk.on || ev.buttons || this.pickHook) {
        tip.hidden = true;
        return;
      }
      const h = pick(ev);
      if (!h) {
        tip.hidden = true;
        return;
      }
      const t = tagged(h.object);
      tip.hidden = false;
      tip.style.left = `${ev.clientX + 14}px`;
      tip.style.top = `${ev.clientY + 12}px`;
      tip.innerHTML = `<b>${nice(t.userData?.name ?? t.name)}</b><span>${[t.userData?.ifcClass, t.userData?.predefinedType].filter(Boolean).join(' · ')}</span><span class="mono">RL ${fmt(h.point.y)}</span>`;
    });
    this.canvas.addEventListener('pointerleave', () => (tip.hidden = true));
    this.canvas.addEventListener('pointerdown', (ev) => (down = [ev.clientX, ev.clientY]));
    this.canvas.addEventListener('pointerup', (ev) => {
      if (!down || Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 4 || this.walk.on) return;
      if (this.pickHook?.(ev)) { card.hidden = true; this.highlight.visible = false; return; }
      const h = pick(ev);
      if (!h) {
        card.hidden = true;
        this.highlight.visible = false;
        return;
      }
      const t = tagged(h.object);
      const box = new THREE.Box3().setFromObject(t);
      this.highlight.box.copy(box);
      this.highlight.visible = true;
      const size = box.getSize(new THREE.Vector3());
      const u = t.userData ?? {};
      const rows: [string, string][] = [];
      if (u.ifcClass) rows.push(['Element', [u.ifcClass, u.predefinedType].filter(Boolean).join(' · ')]);
      if (u.semantic_id) rows.push(['Semantic id', String(u.semantic_id)]);
      if (u.material) rows.push(['Material', String(u.material)]);
      for (const k of ['operation', 'overallWidth', 'overallHeight', 'thickness', 'pitch', 'risers', 'riser', 'going', 'area', 'ffl', 'eave', 'ridge', 'cladding', 'basis']) {
        if (u[k] !== undefined && u[k] !== '') rows.push([k.replace(/([A-Z])/g, ' $1').toLowerCase(), String(u[k])]);
      }
      rows.push(['Bounding box', `${fmt(size.x)} × ${fmt(size.z)} × ${fmt(size.y)} m (x, z, height)`]);
      rows.push(['Point picked', `RL ${fmt(h.point.y)}`]);
      for (const r of this.built.probe?.(h.point) ?? []) rows.push(r);
      if (u.globalId) rows.push(['Global id', String(u.globalId)]);
      const src = String(u.source ?? u.basis ?? '');
      card.hidden = false;
      card.innerHTML = `<button class="x" aria-label="Close">×</button><h4>${nice(u.name ?? t.name)}</h4>${src ? `<span class="src ${src.split(/[^a-z]/i)[0].toLowerCase()}">${srcLabel(src)}</span>` : ''}${u.note ? `<p class="note">${u.note}</p>` : ''}<dl>${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;
      { const extra = this.inspectFinish?.(h.object); if (extra) card.insertBefore(extra, card.querySelector('dl')?.nextSibling ?? null); }
      card.querySelector('.x')!.addEventListener('click', () => {
        card.hidden = true;
        this.highlight.visible = false;
      });
    });
  }

  isUnder(o: THREE.Object3D, root: THREE.Object3D) {
    let p: THREE.Object3D | null = o;
    while (p) {
      if (p === root) return true;
      p = p.parent;
    }
    return false;
  }

  // --- walk mode ---------------------------------------------------------------------------------
  initWalk() {
    addEventListener('keydown', (e) => {
      if (!this.walk.on || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      this.walk.keys.add(e.key.toLowerCase());
      if (e.key === 'Escape') this.toggleWalk();
    });
    addEventListener('keyup', (e) => this.walk.keys.delete(e.key.toLowerCase()));
    let last: [number, number] | null = null;
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.walk.on) last = [e.clientX, e.clientY];
    });
    addEventListener('pointerup', () => (last = null));
    addEventListener('pointermove', (e) => {
      if (!this.walk.on || !last) return;
      this.walk.yaw -= (e.clientX - last[0]) * 0.004;
      this.walk.pitch = Math.max(-1.2, Math.min(1.2, this.walk.pitch - (e.clientY - last[1]) * 0.004));
      last = [e.clientX, e.clientY];
    });
  }

  toggleWalk() {
    this.walk.on = !this.walk.on;
    this.walk.reviewEyeY = null;
    this.controls.enabled = !this.walk.on;
    const b = document.getElementById('walk')!;
    b.classList.toggle('on', this.walk.on);
    b.textContent = this.walk.on ? 'Leave walk mode' : 'Walk';
    if (this.walk.on) {
      const d = new THREE.Vector3();
      this.camera.getWorldDirection(d);
      this.walk.yaw = Math.atan2(-d.x, -d.z);
      this.walk.pitch = 0;
      const s = this.built.support?.(this.camera.position);
      const nv = this.built.walkNav, p = this.camera.position, land = (x: number, z: number) => this.built.support?.(new THREE.Vector3(x, 0, z)) ?? null;
      // already standing on a floor, a deck or a stair: walk from here
      const under = nv && !nv.near ? floorAt(nv, p.x, p.z, p.y - EYE + 0.4, land) : null, here = under != null && Math.abs(p.y - EYE - under) < 1.2;
      if (here) p.y = under! + EYE;
      else if (nv?.start && (s == null || this.camera.position.y - s > 3)) {
        // walk mode: start where the model says a visitor arrives, at eye height
        this.camera.position.set(nv.start.at[0], nv.start.y + EYE, nv.start.at[1]);
        this.walk.yaw = Math.atan2(-(nv.start.look[0] - nv.start.at[0]), -(nv.start.look[1] - nv.start.at[1]));
      } else if (s != null && this.camera.position.y - s > 3) {
        // drop to eye height at the orbit target
        const t = this.controls.target.clone();
        const st = (nv && !nv.near ? floorAt(nv, t.x, t.z, t.y + 1, land) : null) ?? this.built.support?.(t) ?? t.y;
        this.camera.position.set(t.x, st + EYE, t.z);
      }
      if (touchScreen()) this.walk.pad = walkJoystick(this.canvas.parentElement!, this.walk.stick);
      this.log(nv ? `Walk: ${touchScreen() ? 'the thumb pad to move, drag to look' : 'W A S D or arrow keys to move (Shift to hurry), drag to look, Esc to leave'}. Walls stop you; doorways and stairs take you through and up.` : 'Walk: W A S D or arrow keys to move, drag to look, Esc to leave. Walk mode does not stop at walls.');
    } else {
      this.walk.keys.clear();
      this.walk.pad?.remove(); this.walk.pad = null;
      const d = new THREE.Vector3();
      this.camera.getWorldDirection(d);
      this.controls.target.copy(this.camera.position).addScaledVector(d, 6);
      this.log('');
    }
  }

  private stepWalk(dt: number) {
    const k = this.walk.keys;
    const st = this.walk.stick;
    const f = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0) + (st.on ? st.y : 0);
    const s = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0) + (st.on ? st.x : 0);
    const speed = (k.has('shift') ? 3.2 : 1.4) * Math.min(dt, 0.1);
    const yaw = this.walk.yaw;
    const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const p = this.camera.position;
    const nav = this.built.walkNav;
    if (nav) {
      // walls stop you, doorways let you through, floors and stairs carry you (walkNav.ts); the floor is eased, not snapped
      const mv = fwd.clone().multiplyScalar(f * speed).addScaledVector(right, s * speed);
      const r = walkStep(nav, { x: p.x, y: p.y, z: p.z }, mv.x, mv.z, (x, z) => this.built.support?.(new THREE.Vector3(x, 0, z)) ?? null);
      p.x = r.x; p.z = r.z; p.y += (r.y - p.y) * Math.min(1, dt * 10);
    } else {
      p.addScaledVector(fwd, f * speed).addScaledVector(right, s * speed);
      // An opened file has no floor navigation mesh. Keep a chosen review point’s eye level
      // rather than pulling it down to the site terrain (which may be below the actual room).
      const y = this.walk.reviewEyeY;
      const g = y === null ? this.built.support?.(p) : null;
      if (y !== null) p.y = y;
      else if (g != null) p.y += (g + EYE - p.y) * Math.min(1, dt * 10);
    }
    this.camera.rotation.set(this.walk.pitch, yaw, 0, 'YXZ');
  }

  get isWalking() { return this.walk.on; }

  focusReviewPoint(eye: THREE.Vector3, look: THREE.Vector3) {
    if (this.playing) this.stopPlay();
    this.camera.position.copy(eye);
    this.camera.lookAt(look);
    this.controls.target.copy(look);
    if (this.walk.on) {
      const d = look.clone().sub(eye).normalize();
      this.walk.yaw = Math.atan2(-d.x, -d.z);
      this.walk.pitch = Math.max(-1.2, Math.min(1.2, Math.asin(d.y)));
      this.walk.keys.clear();
      this.walk.reviewEyeY = this.built.walkNav ? null : eye.y;
    } else this.controls.update();
  }

  // --- camera path -------------------------------------------------------------------------------
  goTo(i: number) {
    const k = this.built.path[i];
    if (this.walk.on) this.toggleWalk();
    this.camera.position.copy(k.eye);
    this.controls.target.copy(k.look);
    this.controls.update();
  }

  play(record: boolean) {
    if (this.playing) {
      this.stopPlay();
      return;
    }
    if (this.walk.on) this.toggleWalk();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced && !record) {
      this.goTo(this.built.path.length - 1);
      this.log('Reduced motion is on, so the path jumps to its last view instead of playing.');
      return;
    }
    const dur = this.flight ? this.flight.dur : Math.max(8, this.built.path.length * 5) * 1000;
    this.playing = { t0: performance.now(), dur };
    for (const cb of this.onPlay) cb(true);
    this.controls.enabled = false;
    if (record) {
      const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
      if (!mime) {
        this.log('This browser cannot record WebM.');
      } else {
        const stream = this.canvas.captureStream(30);
        const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12_000_000 });
        const chunks: Blob[] = [];
        rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        rec.onstop = async () => {
          const blob = new Blob(chunks, { type: 'video/webm' });
          this.lastVideo = blob;
          if (this.save) {
            await this.save(`${this.project.key}-flythrough.webm`, blob).catch(() => void 0);
            this.log(`Fly-through recorded (${(blob.size / 1e6).toFixed(1)} MB WebM) and offered for download.`);
          }
        };
        rec.start(250);
        this.playing.rec = rec;
        this.log('Recording the fly-through…');
      }
    } else this.log('Playing the fly-through. Click Play again to stop.');
    document.getElementById('play')!.textContent = 'Stop';
  }

  stopPlay() {
    if (!this.playing) return;
    this.playing.rec?.stop();
    this.playing = null;
    for (const cb of this.onPlay) cb(false);
    this.controls.enabled = true;
    const d = new THREE.Vector3();
    this.camera.getWorldDirection(d);
    this.controls.target.copy(this.camera.position).addScaledVector(d, 6);
    document.getElementById('play')!.textContent = 'Play';
  }

  private stepPlay() {
    const p = this.playing!;
    const t = Math.min(1, (performance.now() - p.t0) / p.dur);
    if (this.flight) {
      // a confirmed camera path: even speed along it, eased in and out over its first and last few percent
      const a = 0.05, v = 1 / (1 - a), e = t < a ? (v * t * t) / (2 * a) : t > 1 - a ? 1 - (v * (1 - t) * (1 - t)) / (2 * a) : v * (t - a / 2);
      const at = this.flight.at(Math.min(1, Math.max(0, e)));
      this.camera.position.copy(at.eye);
      this.camera.lookAt(at.look);
      if (t >= 1) this.stopPlay();
      return;
    }
    const keys = this.built.path;
    const eyes = new THREE.CatmullRomCurve3(keys.map((k) => k.eye), false, 'centripetal');
    const looks = new THREE.CatmullRomCurve3(keys.map((k) => k.look), false, 'centripetal');
    const e = t * t * (3 - 2 * t);
    this.camera.position.copy(eyes.getPoint(e));
    this.camera.lookAt(looks.getPoint(e));
    if (t >= 1) this.stopPlay();
  }

  // --- stills --------------------------------------------------------------------------------------
  async rasterStill() {
    if (!this.save) return this.log('Downloads aren’t available in this view.');
    this.highlight.visible = false;
    if (this.pipeline) this.pipeline.render();
    else this.renderer.render(this.scene, this.camera);
    const url = this.canvas.toDataURL('image/png');
    const blob = await (await fetch(url)).blob();
    this.lastStill = blob;
    await this.save(`${this.project.key}-view.png`, blob);
    this.log(`Raster still (${this.canvas.width} × ${this.canvas.height}) offered for download.`);
  }

  async traceStill() {
    if (!this.webgpu) return;
    const btn = document.getElementById('trace') as HTMLButtonElement;
    const samples = Number((document.getElementById('samples') as HTMLSelectElement).value);
    btn.disabled = true;
    this.paused = true;
    this.highlight.visible = false;
    this.log('Preparing the path tracer (building the BVH)…');
    try {
      const { WebGPUPathTracer } = await import('three-gpu-pathtracer/webgpu');
      const pts = new THREE.Scene();
      pts.background = this.skyTex;
      pts.environment = this.skyTex;
      pts.environmentIntensity = this.envBase;
      const sun = this.sun.clone();
      sun.target = this.sun.target.clone();
      pts.add(sun, sun.target);
      for (const l of this.built.layers) {
        if (!l.visible || !l.object || l.traced === false) continue;
        const c = l.object.clone(true);
        c.traverse((o) => {
          if ((o as THREE.Line).isLine || (o as unknown as { isGaussianSplat?: boolean }).isGaussianSplat || (o as THREE.Points).isPoints) o.visible = false;
        });
        c.applyMatrix4(l.object.parent?.matrixWorld ?? new THREE.Matrix4());
        pts.add(c);
      }
      pts.updateMatrixWorld(true);
      const pt = new WebGPUPathTracer(this.renderer);
      pt.maxSamples = samples;
      pt.renderScale = Math.min(1, 1600 / this.canvas.width);
      pt.dynamicLowRes = false;
      pt.minSamples = 1;
      this.log("Building the path tracer’s acceleration structure…");
      await new Promise((r) => setTimeout(r, 30));
      pt.setScene(pts, this.camera);
      const t0 = performance.now();
      let n = 0;
      await new Promise<void>((done) => {
        const tick = async () => {
          pt.renderSample();
          n++;
          if (n % 8 === 0) {
            const c = await pt.getSampleCountsAsync().catch(() => null);
            const s = (c as unknown as { min?: number; samples?: number } | null)?.min ?? (c as unknown as { samples?: number } | null)?.samples ?? n;
            this.log(`Path tracing… ${Math.min(samples, Math.round(s))} of ${samples} samples, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
            if (pt.complete || s >= samples) {
              done();
              return;
            }
          }
          if (n > samples * 6) return done();
          requestAnimationFrame(() => void tick());
        };
        void tick();
      });
      pt.renderSample();
      const url = this.canvas.toDataURL('image/png');
      const blob = await (await fetch(url)).blob();
      this.lastStill = blob;
      this.log(`Path-traced still done in ${((performance.now() - t0) / 1000).toFixed(0)} s.`);
      if (this.save) await this.save(`${this.project.key}-pathtraced.png`, blob);
      await new Promise((r) => setTimeout(r, 2500));
      (pt as unknown as { dispose?: () => void }).dispose?.();
    } catch (err) {
      this.log(`Path tracing failed: ${(err as Error).message}`);
      console.error(err);
    } finally {
      this.paused = false;
      btn.disabled = false;
    }
  }

  // --- downloads ---------------------------------------------------------------------------------
  setupDownloads() {
    const claude = (window as unknown as { claude?: { use?: (n: string) => Promise<unknown> } }).claude;
    if (claude?.use) {
      claude
        .use('downloads')
        .then((ns) => {
          const d = ns as { save?: (r: { filename: string; data: Blob }) => Promise<unknown> } | null;
          if (d?.save) this.save = async (filename, data) => void (await d.save!({ filename, data }));
        })
        .catch(() => void 0);
    } else {
      this.save = async (filename, data) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(data);
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      };
    }
  }

  // --- frame -------------------------------------------------------------------------------------
  /** left alone, the view drifts from side to side by a step or so: enough to see round things, never enough to walk into a tree */
  private sway = { t: 0, at: new THREE.Vector3() };
  private drift(dt: number) {
    const w = this.sway;
    if (!this.orbitOn || this.inside > 0.01 || this.slow?.on) { w.t = 0; w.at.set(0, 0, 0); return; }
    w.t += dt; const far = this.camera.position.distanceTo(this.controls.target), a = Math.min(0.62, far * 0.035) * Math.min(1, w.t / 4), to = this.tmpA.set(1, 0, 0).applyQuaternion(this.camera.quaternion).multiplyScalar(a * Math.sin(w.t * 0.24)); to.y += a * 0.22 * Math.sin(w.t * 0.17);
    this.camera.position.add(to).sub(w.at); w.at.copy(to);
  }
  /** seconds for which every frame is drawn, whatever happens; after that only a view that has changed is, and one a second to be safe */
  awake = 4;
  private seen = { p: new THREE.Vector3(), q: new THREE.Quaternion(), m: 0, wait: 0 };
  private changed(dt: number) {
    const v = this.seen, c = this.camera, e = this.renderer.toneMappingExposure, m = c.projectionMatrix.elements[0] + c.projectionMatrix.elements[9] * 7 + c.projectionMatrix.elements[8] * 3 + e * 11;
    this.awake -= dt; v.wait += dt;
    if (this.awake > 0 || (this.look && this.round) || this.stir > 0 || this.playing || this.walk.on || v.wait > 1 || v.p.distanceToSquared(c.position) > 1e-10 || Math.abs(v.q.dot(c.quaternion)) < 1 - 1e-10 || Math.abs(m - v.m) > 1e-4) { v.p.copy(c.position); v.q.copy(c.quaternion); v.m = m; v.wait = 0; return true; }
    return false;
  }
  private lastT = performance.now();
  frame() {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastT) / 1000);
    if (!this.paused && this.seen.wait === 0) this.pace(now - this.lastT);
    this.lastT = now;
    if (this.paused || this.held || this.priming) return;
    if (this.playing) this.stepPlay();
    else if (this.walk.on) this.stepWalk(dt);
    else { if (this.traced) this.drift(dt); else this.controls.autoRotate = this.orbitOn && this.inside < 0.01; this.controls.update(); }
    this.updateInterior(dt);
    for (const cb of this.onFrame) cb(dt);
    if (this.traced && !this.changed(dt)) return;
    if (this.look && this.round) { this.look = false; this.lookRound(); }
    if (this.clear) { const m = this.L.mirrors as unknown as { value: number }; m.value += (1 - m.value) * (1 - Math.exp(-dt / 0.35)); if (m.value > 0.995) { m.value = 1; this.clear = false; } else this.awake = Math.max(this.awake, 0.1); }
    if (this.traced) { this.stir -= dt; const sh = this.sun.shadow; sh.autoUpdate = false; if (this.stir > 0) sh.needsUpdate = true; }
    if (this.pipeline) {
      try {
        this.pipeline.render();
      } catch (e) {
        console.warn('post-processing failed; plain render from now on', e);
        this.pipeline = null;
        this.renderer.render(this.scene, this.camera);
      }
    } else this.renderer.render(this.scene, this.camera);
    if (this.traced && !this.resting && ++this.shown > 2) void this.rest();
    this.drawLabels();
    // north arrow
    const d = new THREE.Vector3();
    this.camera.getWorldDirection(d);
    const head = Math.atan2(d.x * this.north2.y - d.z * this.north2.x, d.x * this.north2.x + d.z * this.north2.y);
    (document.getElementById('north') as HTMLElement).style.transform = `rotate(${head}rad)`;
  }

  initShare() {
    const fin = () => new URLSearchParams(location.search).get('fin');
    document.getElementById('shareView')?.addEventListener('click', () => {
      if (this.built.sharePlan) {
        const q = new URLSearchParams();
        if (fin()) q.set('fin', fin()!);
        q.set('cam', cameraQuery(this));
        void shareSheet(this, { kind: 'scene', title: document.getElementById('title')?.textContent ?? this.project.title, plan: this.built.sharePlan(), query: q.toString() }, { needsUpload: true });
      } else void shareSheet(this, { kind: 'scene', title: this.project.title }, { needsUpload: false, link: viewLink(this) });
    });
    document.getElementById('shareStill')?.addEventListener('click', () => {
      if (!this.lastStill) return this.log('Make a still first: Path-trace this view, or Raster PNG.');
      void shareSheet(this, { kind: 'still', title: `${this.project.title}: still`, blob: this.lastStill }, { needsUpload: true });
    });
    document.getElementById('shareVideo')?.addEventListener('click', () => {
      if (!this.lastVideo) return this.log('Record a fly-through first: Record WebM.');
      void shareSheet(this, { kind: 'video', title: `${this.project.title}: fly-through`, blob: this.lastVideo }, { needsUpload: true });
    });
  }

  /** where is the camera: in a room of a fitted-out home? adapt exposure, ambient and window daylight */
  private tmpV = new THREE.Vector3();
  private tmpA = new THREE.Vector3();
  updateInterior(dt: number) {
    // one lamp being watched: the eye is set for its room, wherever in it you look
    if (this.slow?.on) { if (this.heldBack) { this.traced!.held.value = 1; this.traced!.roomy.value = 0; this.L.heldLines(1); this.heldBack = false; } const k = 1 - Math.exp(-dt / 0.22), r = this.renderer, c = this.tint.value as THREE.Color, w = this.slow.tint; r.toneMappingExposure += (this.slow.exposure - r.toneMappingExposure) * k; this.veil.value = Math.min(1, 3 / r.toneMappingExposure); c.lerp(w, k); this.labelsEl.style.opacity = '0'; return; } this.veil.value = 1;
    // something is being tried in place of something else: the eye holds still, or it would hide the difference
    if (this.asked?.steady) return;
    if (!this.interiors) {
      this.interiors = [];
      this.scene.traverse((o) => {
        if (o.userData.interior) this.interiors!.push(o);
      });
    }
    const p = this.camera.position;
    let hit: { o: THREE.Object3D; l: THREE.Vector3 } | null = null;
    const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));
    for (const o of this.interiors) {
      if (!shown(o)) continue;
      const l = o.worldToLocal(this.tmpV.copy(p));
      const rooms = o.userData.interior.rooms as { u0: number; u1: number; v0: number; v1: number; ceil: number }[];
      if (rooms.some((r) => l.x > r.u0 - 0.06 && l.x < r.u1 + 0.06 && l.z > r.v0 - 0.06 && l.z < r.v1 + 0.06 && l.y > -0.3 && l.y < r.ceil + 0.25)) {
        hit = { o, l: l.clone() };
        break;
      }
    }
    const target = hit ? 1 : 0;
    const k = 1 - Math.exp(-dt / 0.35);
    this.inside += (target - this.inside) * (Math.abs(target - this.inside) < 0.01 ? 1 : k);
    const f = this.inside;
    if (this.traced) {
      // the eye opens for a room by about as much as the room is darker than outside, and no more than an eye would
      // it looks a step ahead as well, so a doorway is a change of light and not a flash
      const ahead = this.camera.getWorldDirection(this.tmpA).multiplyScalar(1.5).add(p), b = this.built.traced!, roofed = (q: THREE.Vector3) => !!b.opened || b.floors.some((r) => q.x > r.x0 && q.x < r.x1 && q.z > r.z0 && q.z < r.z1 && q.y > r.y - 0.3 && q.y < r.y + 3.4), asked = this.asked?.on ? this.asked : null, here = asked?.level(p) ?? (hit || b.opened ? this.traced.level(p) : null);
      if (asked && !here && roofed(p)) return;   // (part way through a wall)
      const eyes = [here, this.playing || this.walk.on ? (roofed(ahead) ? this.traced.level(ahead) : null) : here].map((v) => {
        if (!v) return [asked ? 2.3 : 1, 1, 1, 1];   // (a deck under trees is asked after to be seen, and is shown as if one had stood on it a while)
        const e = this.eyeFor(v, asked ? 11 : undefined); e[0] *= (asked ? 1.22 : 1) / this.exposureBase; const q = asked?.grade?.[asked.lit ? 'lamps' : 'day']; if (q) { e[0] *= q[0]; for (let i = 1; i < 4; i++) e[i] = (1 + (e[i] - 1) * q[1]) * (1 + q[2] * [1, 0, -1.7][i - 1]); } return e;
      });
      const g = asked && this.traced.fading ? 1 - Math.exp(-dt / 0.06) /* (lamps coming on: the eye goes with them, or the room would flash) */ : this.playing || this.walk.on ? 1 - Math.exp(-dt / 0.6) : k, to = (i: number) => (eyes[0][i] + eyes[1][i]) / 2, c = this.tint.value as THREE.Color, near = Math.abs(to(0) - this.adapt) < 0.01 ? 1 : g;
      this.adapt += (to(0) - this.adapt) * near; c.r += (to(1) - c.r) * near; c.g += (to(2) - c.g) * near; c.b += (to(3) - c.b) * near;
      this.renderer.toneMappingExposure = this.exposureBase * this.adapt; this.labelsEl.style.opacity = String(1 - f);
      // the wider the eye is open for a room, the more what is outside its windows would burn out: a photographer holds the view back
      const view = asked?.grade?.view, held = view ? Math.max(0.24, Math.min(1, Math.pow(view / Math.max(this.adapt, 0.01), 1.3))) : 1; if (view || this.heldBack) { this.traced.held.value = this.traced.glare.value = held; this.traced.roomy.value = view ? 1 : 0; this.L.heldLines(held); this.heldBack = !!view; }
      return;
    }
    this.renderer.toneMappingExposure = this.exposureBase * (1 + (this.editorial ? 0.22 : 1.3) * f);
    this.scene.environmentIntensity = this.envBase * (1 - 0.82 * f);
    // indoors the fill is light bounced off timber floors and warm walls, not open sky
    this.hemi.intensity = this.hemiBase * (1 - 0.25 * f);
    this.hemi.color.setRGB(0.93 + 0.07 * f, 0.91 + 0.05 * f, 0.87 - 0.02 * f);
    this.hemi.groundColor.setRGB(0.54 + 0.26 * f, 0.45 + 0.22 * f, 0.35 + 0.13 * f);
    this.labelsEl.style.opacity = String(1 - f);
    if (hit) {
      const wins = hit.o.userData.interior.windows as { c: [number, number, number]; n: [number, number]; w: number; h: number }[];
      const L = hit.l;
      // the openings that light this spot most: big glazing nearby, inside face toward the camera
      const near = wins
        .map((w) => {
          const d = Math.hypot(w.c[0] - L.x, w.c[2] - L.z);
          return { w, d, facing: (L.x - w.c[0]) * w.n[0] + (L.z - w.c[2]) * w.n[1], score: (w.w * w.h) / (d + 1.5) ** 2 };
        })
        .filter((x) => x.facing > -0.2 && x.d < 10)
        .sort((a, b) => b.score - a.score)
        .slice(0, this.windowLights.length);
      this.windowLights.forEach((light, i) => {
        const x = near[i];
        if (!x) {
          light.intensity = 0;
          return;
        }
        const c = hit!.o.localToWorld(new THREE.Vector3(...x.w.c));
        const t = hit!.o.localToWorld(new THREE.Vector3(x.w.c[0] + x.w.n[0], x.w.c[1] - 0.25, x.w.c[2] + x.w.n[1]));
        light.position.copy(c);
        light.width = x.w.w * 0.95;
        light.height = x.w.h * 0.95;
        light.lookAt(t);
        light.intensity = (this.editorial ? 3.6 : 9) * this.day * f * (1 - this.night);
      });
    } else for (const l of this.windowLights) l.intensity = 0;
  }

  private labelEls: HTMLElement[] = [];
  drawLabels() {
    const L = this.built.labels ?? [];
    if (this.labelEls.length !== L.length) {
      this.labelsEl.innerHTML = '';
      this.labelEls = L.map((l) => {
        const s = document.createElement('span');
        s.textContent = l.text;
        this.labelsEl.append(s);
        return s;
      });
    }
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const v = new THREE.Vector3();
    L.forEach((l, i) => {
      v.copy(l.at).project(this.camera);
      const el = this.labelEls[i];
      const vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && !this.walk.on && !this.playing;
      el.style.display = vis ? '' : 'none';
      if (vis) el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`;
    });
  }
}

export function nice(s: string) {
  return String(s ?? '')
    .replace(/^unit_/, 'Unit ')
    .replace(/_/g, ' ')
    .replace(/\b(\w)/, (m) => m.toUpperCase());
}
function srcLabel(s: string) {
  const k = s.toLowerCase();
  if (k.startsWith('written')) return 'Written on the drawings';
  if (k.startsWith('scaled')) return 'Scaled from the drawings';
  if (k.startsWith('assumed')) return 'Assumed';
  if (k.startsWith('proposed')) return 'Proposed by assembl';
  if (k.startsWith('survey')) return 'From the survey';
  if (k.startsWith('traced')) return 'Traced from the drawing linework';
  if (k === 'ai') return 'Read from the drawing by AI: check';
  if (k.startsWith('simulated')) return 'Simulated';
  if (/^d\b|^d$/.test(k)) return 'D · drawing-labelled';
  if (/^r/.test(k)) return 'R · raster proportion';
  if (/^c/.test(k)) return 'C · concept board';
  if (/^i/.test(k)) return 'I · inferred';
  return s;
}
