import {panelPart,laminate} from './module-detail.mjs';
// roof-solar · the three.js view: the place as it stands, the roof's planes, panels, the sun and the year's sun paths.
// One rule: the sums use the measured LiDAR surface (plan.mjs, pv.mjs) and nothing drawn here changes them. The picture is built from the
// same LINZ data (look.mjs): buildings are LINZ outlines raised from the ground model to roofs read from the surface, trees are grown from
// the canopy height (surface minus ground) and sized to it, the ground is the ground model. Roof finishes, cladding, grass and paving are
// drawn for looks, not read: LINZ heights carry no materials. "Measured LiDAR surface" shows the surface the sums use, drawn as it is.
// The sun's position is the same astronomy the yield uses (sun.mjs).
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Sky } from "three/addons/objects/Sky.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sunPosition, sunVector, daySteps } from "./sun.mjs";
import { heightAt, planeZ, inRings, cellIndex, PANEL } from "./roof.mjs";
import { drawCanopy } from "./foliage.mjs?v=crown3";
import { drawRoof, roofCap, nearestOnRings, ringsBox, canopyTrees } from "./look.mjs";

const UP = 2; // measured-surface view: each LiDAR cell is drawn as UP x UP quads, smoothly between the heights
const R_DRAW = 88; // metres round the point that are drawn; the ground fades out from 66 m
export const RAMP = ["#2d3a34", "#5c6d5c", "#a8984c", "#e2ad3b", "#fff0a8"]; // stone-forest to sunlight, for yearly yield (a data layer, off by default)
export const rampColour = (t) => { const x = Math.max(0, Math.min(1, t)) * (RAMP.length - 1), i = Math.min(RAMP.length - 2, Math.floor(x)), a = new THREE.Color(RAMP[i]), b = new THREE.Color(RAMP[i + 1]); return a.lerp(b, x - i); };

// small value noise in the fragment shader so no surface is a flat colour
const NOISE_GLSL = `
float h31(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float vn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fbm3(vec3 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vn3(p); p*=2.03; a*=.5; } return s; }`;
// bump from a scalar height field by screen derivatives (three's perturbNormalArb), used where no direction is known
const BUMP_GLSL = `{ vec2 dH = vec2(dFdx(bumpH), dFdy(bumpH)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1) * faceDirection;
  vec3 grad = sign(det) * (dH.x * R1 + dH.y * R2); vec3 nOut = abs(det) * normal - grad; normal = dot(nOut, nOut) > 1e-10 ? normalize(nOut) : normal; }`;

// Cinema-grade editorial post pass matching lab01_moss.js: split-tone cool sky shadows / warm highlights, S-curve, 35mm grain, soft vignette.
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: 0.16 }, uGrain: { value: 0.014 }, uWarmth: { value: 0.04 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; uniform float uVig; uniform float uGrain; uniform float uWarmth; varying vec2 vUv;
    float grRand(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec3 x = clamp(c.rgb, 0.0, 1.0);
      x = x * 0.97 + 0.012;
      x = mix(x, x * x * (3.0 - 2.0 * x), 0.22);
      float l = dot(x, vec3(.2126,.7152,.0722));
      x = mix(vec3(l), x, 1.08);
      vec3 shadowTint = vec3(0.95, 0.98, 1.03);
      vec3 highTint = vec3(1.0 + uWarmth, 1.0 + uWarmth * 0.35, 1.0 - uWarmth * 0.6);
      x *= mix(shadowTint, highTint, smoothstep(0.15, 0.85, l));
      vec2 d = vUv - 0.5;
      float vig = smoothstep(0.92, 0.24, length(d));
      x *= mix(1.0 - uVig, 1.0, vig);
      x += (grRand(vUv * 850.0 + fract(uTime * 17.3)) - 0.5) * uGrain;
      gl_FragColor = vec4(clamp(x, 0.0, 1.0), c.a); }`,
};

// a small deterministic random from a number, so the same building always gets the same finish
const hash = (x) => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// finishes are drawn, not read: a palette of common New Zealand roofing and cladding colours
const ROOFS = ["#3b4448", "#454c4c", "#53595b", "#69625a", "#2e383a", "#6c5143", "#46514b", "#74797a", "#838681"];
const WALLS = ["#e9e5dc", "#d9d4c8", "#cfc8b9", "#bdb6a7", "#e3ddd2", "#a39a8a", "#c9c4bb", "#f0ece4"];

/** a box blur of a height grid, radius r cells: a cheap measure of how far below its surroundings a point sits (for contact shading) */
function blurGrid(g, r) {
  const N = g.n, a = new Float32Array(N * N), out = new Float32Array(N * N), v = (k) => (g.data[k] === g.data[k] ? g.data[k] : 0);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0, c = 0; for (let d = -r; d <= r; d++) { const ii = i + d; if (ii >= 0 && ii < N) { s += v(j * N + ii); c++; } } a[j * N + i] = s / c; }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0, c = 0; for (let d = -r; d <= r; d++) { const jj = j + d; if (jj >= 0 && jj < N) { s += a[jj * N + i]; c++; } } out[j * N + i] = s / c; }
  return { n: N, originE: g.originE, originN: g.originN, data: out };
}
const nearB = (e, n, build, bb, d) => { for (let q = 0; q < build.length; q++) { const t = bb[q]; if (e < t[0] || e > t[2] || n < t[1] || n > t[3]) continue; for (const r of build[q].rings) for (let i = 0; i < r.length - 1; i++) { const [x1, y1] = r[i], [x2, y2] = r[i + 1], dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy, u = L ? Math.max(0, Math.min(1, ((e - x1) * dx + (n - y1) * dy) / L)) : 0; if (Math.hypot(e - (x1 + u * dx), n - (y1 + u * dy)) <= d) return true; } } return false; };

export class RoofScene {
  constructor(canvas, { tier = "high", frame = null } = {}) {
    this.canvas = canvas; this.tier = tier; this.frame = frame; this.site = null; this.sunDate = new Date(); this.heat = false; this.pathsOn = true; this.clayOn = false;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.96; r.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(0xcfdce6, 60, 330);
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, 9000);
    this.controls = new OrbitControls(this.camera, canvas); this.controls.enableDamping = true; this.controls.dampingFactor = 0.08; this.controls.maxPolarAngle = Math.PI * 0.485; this.controls.minDistance = 6; this.controls.maxDistance = 320;
    this.root = new THREE.Group(); this.scene.add(this.root); this.look = new THREE.Group(); this.root.add(this.look);
    // sky and light
    this.sky = new Sky(); this.sky.scale.setScalar(5000); this.scene.add(this.sky); this.sky.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("gl_FragColor = vec4( retColor, 1.0 );", "gl_FragColor = vec4( retColor * 0.9, 1.0 );"); };
    const u = this.sky.material.uniforms; u.turbidity.value = 2.1; u.rayleigh.value = 1.45; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.8;
    this.sun = new THREE.DirectionalLight(0xfff4e6, 3.0); this.sun.castShadow = true; const S = tier === "high" ? 4096 : 2048; this.sun.shadow.mapSize.set(S, S);
    Object.assign(this.sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 900 }); this.sun.shadow.bias = -0.0003; this.sun.shadow.normalBias = 0.05;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xdce9f5, 0x8e8b80, 0.68); this.scene.add(this.hemi);
    this.pmrem = new THREE.PMREMGenerator(r);
    this.roomEnvRT = this.pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.roomEnvRT.texture;
    this.scene.environmentIntensity = 0.45;
    this.skyScene = new THREE.Scene(); this.skySky = new Sky(); this.skySky.scale.setScalar(5000); this.skyScene.add(this.skySky);
    this.skyBounce = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8e8b80 }));
    this.skyBounce.position.y = -20; this.skyScene.add(this.skyBounce);
    // contact shading and a cinema grade on the high tier; phones draw straight to the screen
    if (tier === "high") {
      const c = (this.composer = new EffectComposer(r)); c.addPass(new RenderPass(this.scene, this.camera));
      this.gtao = new GTAOPass(this.scene, this.camera, 800, 600);
      this.gtao.normalMaterial.side = THREE.DoubleSide;
      this.gtao.gtaoMaterial.fragmentShader = this.gtao.gtaoMaterial.fragmentShader
        .replace("vec3 normalInSlice = normalize(viewNormal - sliceBitangent * dot(viewNormal, sliceBitangent));", "vec3 nSliceRaw = viewNormal - sliceBitangent * dot(viewNormal, sliceBitangent); vec3 normalInSlice = dot(nSliceRaw, nSliceRaw) > 1e-8 ? normalize(nSliceRaw) : viewDir;")
        .replace("float sampleCosHorizon = dot(viewDir, normalize(viewDelta));", "float vdLen = length(viewDelta); float sampleCosHorizon = vdLen > 1e-4 ? dot(viewDir, viewDelta / vdLen) : cosHorizons.x;")
        .replace("float sampleCosHorizon = dot(viewDir, normalize(viewDelta));", "float vdLen2 = length(viewDelta); float sampleCosHorizon = vdLen2 > 1e-4 ? dot(viewDir, viewDelta / vdLen2) : cosHorizons.y;")
        .replace("vec2 sinHorizons = sqrt(1. - cosHorizons * cosHorizons);", "cosHorizons = clamp(cosHorizons, -1.0, 1.0); vec2 sinHorizons = sqrt(max(vec2(0.0), 1. - cosHorizons * cosHorizons));");
      this.gtao.gtaoMaterial.needsUpdate = true;
      const origOverrideVis = this.gtao.overrideVisibility.bind(this.gtao);
      this.gtao.overrideVisibility = () => {
        origOverrideVis();
        const leafMesh = this.foliageGroup?.children?.[0];
        if (leafMesh) { this.gtao._visibilityCache.set(leafMesh, leafMesh.visible); leafMesh.visible = false; }
      };
      this.gtao.updateGtaoMaterial({ radius: 1.1, distanceExponent: 1.35, thickness: 1.4, scale: 0.75, samples: 12 }); this.gtao.blendIntensity = 0.55; c.addPass(this.gtao);
      c.addPass(new OutputPass()); this.gradePass = new ShaderPass(GradeShader); c.addPass(this.gradePass);
    }
    this.pickables = []; this.ray = new THREE.Raycaster(); this.needs = true; this.resize();
    const reduceMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.controls.addEventListener("start", () => { this.intro = null; });
    r.setAnimationLoop((now) => {
      if (this.intro) this.stepIntro(now || performance.now());
      this.controls.update();
      const fu = this.foliageGroup?.userData?.uniforms;
      if (fu && this.trees?.length && !this.clayOn && !reduceMotion && !document.hidden) {
        fu.uTime.value = (now || performance.now()) * 0.001;
        this.needs = true;
      }
      if (this.gradePass) this.gradePass.uniforms.uTime.value = (now || performance.now()) * 0.001;
      if (this.needs || this.controls._moved) { this.draw(); this.needs = false; }
    });
    this.controls.addEventListener("change", () => (this.needs = true));
    this.observer = new ResizeObserver(() => this.resize()); this.observer.observe(canvas.parentElement);
  }
  draw() { if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera); }
  resize() { const p = this.canvas.parentElement, w = Math.max(200, p.clientWidth), h = Math.max(200, p.clientHeight); this.renderer.setSize(w, h, false); this.composer?.setPixelRatio(this.renderer.getPixelRatio()); this.composer?.setSize(w, h); this.camera.aspect = w / h; this.applyFrame(); this.needs = true; }
  // shift the picture (not the orbit) so the roof sits beside the answer panel: a fraction of the width, to the right
  applyFrame() { const c = this.camera, f = typeof this.frame === "function" ? this.frame() : 0; c.filmOffset = f ? -f * c.aspect * 2 * Math.tan((c.fov * Math.PI) / 360) * c.getFilmWidth() : 0; c.updateProjectionMatrix(); }
  // map (east, north, height) to scene
  toScene(e, n, z) { const s = this.site; return new THREE.Vector3(e - s.e0, z - s.z0, -(n - s.n0)); }
  fromScene(v) { const s = this.site; return { e: v.x + s.e0, n: -v.z + s.n0, z: v.y + s.z0 }; }

  clearSite() {
    for (const g of [this.root, this.look]) for (const o of [...g.children]) { if (o === this.look) continue; g.remove(o); o.traverse((c) => { c.geometry?.dispose?.(); c.customDepthMaterial?.dispose(); if (c.material) (Array.isArray(c.material) ? c.material : [c.material]).forEach((m) => { m.map?.dispose?.(); m.dispose(); }); }); }
    this.pickables = []; this.propertyLines=null; this.clay = null; this.foliageGroup = null; this.panelMesh = this.frameMesh = this.heatMesh = this.railMesh = null;
  }

  /** draw a site. site: from loadSite; plan: { chosen planes (fitted), usable ids, panels[] with .year } */
  setSite(site, plan) {
    this.clearSite(); this.latlon = { lat: site.point.lat, lon: site.point.lon }; this.siteData = site; this.site = { e0: site.point.e, n0: site.point.n, z0: heightAt(site.dem, site.point.e, site.point.n) || site.dem.data.find((v) => v === v) || 0, dsm: site.dsm }; this.plan = plan;
    const t0 = performance.now();
    this.buildGround(site); this.buildBuildings(site, plan); this.buildTrees(site); this.buildPanels(plan.panels); this.buildPaths(site); this.buildProperty(site.property);
    this.stats = { ms: Math.round(performance.now() - t0), trees: this.trees?.length ?? 0, buildings: this.drawnBuildings ?? 0 };
    if (this.clayOn) this.setClay(true);
    const b = plan.bounds || { cx: 0, cz: 0, r: 14, top: 8 }, c = this.toScene(b.e, b.n, b.z);
    const dist = Math.max(30, b.r * 3.25), best = plan.planes.filter((p) => p.usable).sort((a, b2) => b2.panels.length - a.panels.length)[0], az = ((best ? best.azimuth : 0) + 22) * Math.PI / 180, dx = Math.sin(az), dz = -Math.cos(az); // the plane faces `az`; the camera stands out in front of it
    this.controls.target.copy(c); this.camera.position.set(c.x + dx * dist, c.y + dist * 0.5, c.z + dz * dist); this.controls.update();
    // the opening shot: a slow drift down and round to the framed roof (a still under reduced motion)
    const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) {
      const to = this.camera.position.clone(), off = to.clone().sub(c), a0 = -0.62, ca = Math.cos(a0), sa = Math.sin(a0);
      const from = new THREE.Vector3(c.x + (off.x * ca - off.z * sa) * 1.55, c.y + off.y * 2.1, c.z + (off.x * sa + off.z * ca) * 1.55);
      this.intro = { from, to, c: c.clone(), t0: performance.now(), dur: 3400 }; this.stepIntro(this.intro.t0);
    }
    this.setSun(this.sunDate, true); this.needs = true;
  }
  stepIntro(now) {
    const it = this.intro, u = Math.min(1, (now - it.t0) / it.dur), f = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    // swing round the roof on a circle, easing in height and distance, so the move reads as one camera
    const a = it.from.clone().sub(it.c), b = it.to.clone().sub(it.c), ra = Math.hypot(a.x, a.z), rb = Math.hypot(b.x, b.z);
    let aa = Math.atan2(a.z, a.x), ab = Math.atan2(b.z, b.x); if (ab - aa > Math.PI) aa += 2 * Math.PI; if (aa - ab > Math.PI) ab += 2 * Math.PI;
    const ang = aa + (ab - aa) * f, rr = ra + (rb - ra) * f;
    this.camera.position.set(it.c.x + Math.cos(ang) * rr, it.c.y + a.y + (b.y - a.y) * f, it.c.z + Math.sin(ang) * rr);
    this.controls.target.copy(it.c); this.needs = true; if (u >= 1) this.intro = null;
  }

  buildProperty(property) {
    if(this.propertyLines){
      this.root.remove(this.propertyLines);this.propertyLines.geometry.dispose();this.propertyLines.material.dispose();
    }
    this.propertyLines=null; this.needs=true;
    if(!this.site||!property?.outlines?.length)return;
    const {e0,n0}=this.site,dem=this.siteData.dem, points=[];
    for(const g of property.outlines) {
      const rings=g.type==="Polygon"?g.coordinates:g.type==="MultiPolygon"?g.coordinates.flat():[];
      for(const ring of rings) for(let i=1;i<ring.length;i++) {
        const [e1,n1]=ring[i-1],[e2,n2]=ring[i],steps=Math.min(2000,Math.max(1,Math.ceil(Math.hypot(e1-e2,n1-n2))));
        // Large rural rings need not be sampled where the terrain isn't drawn.
        if(Math.max(e1,e2)<e0-R_DRAW||Math.min(e1,e2)>e0+R_DRAW||Math.max(n1,n2)<n0-R_DRAW||Math.min(n1,n2)>n0+R_DRAW)continue;
        let prev=null;
        for(let j=0;j<=steps;j++){
          const t=j/steps,e=e1+(e2-e1)*t,n=n1+(n2-n1)*t,z=heightAt(dem,e,n),visible=Math.hypot(e-e0,n-n0)<R_DRAW-4;
          const v=visible&&Number.isFinite(z)?this.toScene(e,n,z+.22):null;
          if(prev&&v)points.push(prev,v);
          prev=v;
        }
      }
    }
    if(!points.length)return;
    this.propertyLines=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0xae4263}));
    this.propertyLines.name="LINZ Property Boundaries 122657"; this.root.add(this.propertyLines);
  }
  setPropertyVisible(on){
    if(this.propertyLines)this.propertyLines.visible=on;
    this.needs=true;
  }

  /** the measured surface, as the sums see it; built the first time it is asked for */
  setClay(on) {
    this.clayOn = on; if (!this.site) return;
    if (on && !this.clay) { this.clay = this.buildClay(this.siteData, this.plan); this.root.add(this.clay); }
    if (this.clay) this.clay.visible = on; this.look.visible = !on;
    this.pickables = on ? [this.clay] : this.lookPickables; this.needs = true;
  }

  // ---- ground: LINZ's ground model (DTM), drawn with grass and, round the walls, paving -----------------------------------------------------
  buildGround(site) {
    const { dem, dsm } = site, st = this.tier === "high" ? 0.5 : 1, M = Math.round((2 * R_DRAW) / st) + 1, e0 = this.site.e0, n0 = this.site.n0, z0 = this.site.z0;
    const pos = new Float32Array(M * M * 3), att = new Float32Array(M * M * 3), dist = new Float32Array(M * M).fill(99);
    const groundAt = (e, n) => { let z = heightAt(dem, e, n); if (z !== z) z = heightAt(dsm, e, n); return z === z ? z : z0; };
    // distance to the nearest wall, for paving round buildings and contact shading; worked building by building over its own window
    for (const b of site.buildings) {
      const [a, c, d, f] = ringsBox(b.rings), i0 = Math.max(0, Math.floor((a - 2.5 - (e0 - R_DRAW)) / st)), i1 = Math.min(M - 1, Math.ceil((d + 2.5 - (e0 - R_DRAW)) / st)), j0 = Math.max(0, Math.floor((n0 + R_DRAW - (f + 2.5)) / st)), j1 = Math.min(M - 1, Math.ceil((n0 + R_DRAW - (c - 2.5)) / st));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const e = e0 - R_DRAW + i * st, n = n0 + R_DRAW - j * st, k = j * M + i; const dd = inRings(e, n, b.rings) ? 0 : nearestOnRings(e, n, b.rings).d; if (dd < dist[k]) dist[k] = dd; }
    }
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const e = e0 - R_DRAW + i * st, n = n0 + R_DRAW - j * st, k = j * M + i, z = groundAt(e, n), s = heightAt(dsm, e, n), d = dist[k];
      pos[k * 3] = e - e0; pos[k * 3 + 1] = z - z0; pos[k * 3 + 2] = -(n - n0);
      const canopy = d > 1.2 && s === s ? Math.max(0, s - z) : 0;
      att[k * 3] = d < 1.0 ? 1 : d < 1.6 ? (1.6 - d) / 0.6 : 0; // paving apron: drawn, not read
      att[k * 3 + 1] = Math.min(1, Math.max(0, (canopy - 1.5) / 3)); // under a canopy: leaf litter and shade
      att[k * 3 + 2] = 1 - 0.38 * Math.max(0, 1 - d / 2.4); // contact shading at the foot of walls
    }
    const idx = new Uint32Array((M - 1) * (M - 1) * 6); let t = 0;
    for (let j = 0; j < M - 1; j++) for (let i = 0; i < M - 1; i++) { const a = j * M + i, b = a + 1, c = a + M, d = c + 1; idx[t++] = a; idx[t++] = c; idx[t++] = b; idx[t++] = b; idx[t++] = c; idx[t++] = d; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aGrd", new THREE.BufferAttribute(att, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, transparent: true });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aGrd; varying vec3 vG; varying vec3 vW; varying float vUpN;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvG = aGrd; vW = (modelMatrix * vec4(position,1.)).xyz; vUpN = normal.y;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vG; varying vec3 vW; varying float vUpN; float bumpH; float gJoint; float gMica;\n" + NOISE_GLSL)
        .replace("#include <color_fragment>", `#include <color_fragment>
          float big = fbm3(vW*0.045), mid = fbm3(vW*0.28), fine = vn3(vW*6.0), fine2 = vn3(vW*17.0), blade = vn3(vW*vec3(40.,4.,40.));
          vec3 g1 = vec3(0.098,0.148,0.055), g2 = vec3(0.175,0.220,0.082), dry = vec3(0.36,0.32,0.18), soil = vec3(0.28,0.23,0.15);
          vec3 grass = mix(g1, g2, smoothstep(0.3,0.7,mid)); grass = mix(grass, dry, smoothstep(0.56,0.82,big)*0.58);
          grass *= 0.82 + 0.30*fine + 0.14*(blade-0.5);
          float slope = 1.0 - clamp(vUpN, 0.0, 1.0); grass = mix(grass, soil, smoothstep(0.35,0.7,slope));
          vec3 litter = mix(vec3(0.14,0.12,0.07), vec3(0.22,0.19,0.11), fine); grass = mix(grass, litter, vG.y*0.72);
          float pRow = floor(vW.z / 0.60);
          vec2 pCoord = vec2((vW.x + mod(pRow, 2.0) * 0.45) / 0.90, vW.z / 0.60);
          vec2 jt = abs(fract(pCoord) - 0.5);
          gJoint = smoothstep(0.46, 0.495, max(jt.x, jt.y));
          float stoneHash = h31(vec3(floor(pCoord), 3.1));
          gMica = smoothstep(0.74, 0.90, vn3(vW * 26.0));
          vec3 pave = vec3(0.48, 0.47, 0.43) * (0.88 + 0.12*stoneHash + 0.10*mid + 0.08*fine2 + 0.08*gMica - 0.28*gJoint);
          diffuseColor.rgb = mix(grass, pave, vG.x) * vG.z;
          float rr = length(vW.xz); diffuseColor.a *= 1.0 - smoothstep(${R_DRAW - 22}.0, ${R_DRAW}.0, rr);
          bumpH = (1.0 - vG.x) * (0.022*fine + 0.012*fine2 + 0.006*blade) + vG.x * (0.006*fine2 + 0.004*gMica - 0.007*gJoint);`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.92, 0.80 - 0.08*gMica + 0.10*gJoint, vG.x);")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + BUMP_GLSL);
    };
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.renderOrder = -1; this.ground = mesh; this.look.add(mesh); this.lookPickables = [mesh]; this.pickables = this.lookPickables;
    // beyond the drawn circle the land carries on as plain grass into the haze: drawn for looks only, never read or summed
    let edge = Infinity; for (let a = 0; a < 48; a++) { const t = (a / 48) * Math.PI * 2, z = groundAt(e0 + Math.cos(t) * (R_DRAW - 20), n0 + Math.sin(t) * (R_DRAW - 20)); if (z < edge) edge = z; }
    const far = new THREE.Mesh(new THREE.RingGeometry(R_DRAW - 30, 2600, 96, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8a956c, roughness: 1, metalness: 0 }));
    far.position.y = (isFinite(edge) ? edge : z0) - z0 - 0.6; far.receiveShadow = true; far.renderOrder = -2; this.look.add(far);
  }

  // ---- buildings: LINZ outlines raised to roofs read from the LiDAR surface -------------------------------------------------------------------
  buildBuildings(site, plan) {
    const { dsm, dem } = site, e0 = this.site.e0, n0 = this.site.n0, z0 = this.site.z0, hi = this.tier === "high";
    
    const edge = [], walls = { p: [], n: [], c: [], uv: [], wk: [] }, roofs = { p: [], c: [], d: [], k: [] }, mine = { p: [], c: [], d: [], k: [] };
    let count = 0;
    for (const b of site.buildings) {
      const box = ringsBox(b.rings), cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2; if (Math.hypot(cx - e0, cy - n0) > R_DRAW - 6) continue;
      const isMine = b === site.chosen, rf = isMine ? drawRoof(dsm, b.rings, plan.planes, dsm) : drawRoof(dsm, b.rings), roofAt = rf.roofAt, cap = roofCap(dsm, b.rings, rf.planes, rf.grid), seed = typeof b.id === "number" ? b.id : [...String(b.id ?? cx)].reduce((s, ch) => s * 31 + ch.charCodeAt(0), 7) % 100003;
      const wPick = hash(seed + 5), wallKind = wPick < 0.34 ? 0 : wPick < 0.68 ? 1 : 2;
      // the foot of the walls: the lowest ground under the outline, less a little so no wall floats on a slope
      let base = Infinity; for (const r of b.rings) for (const [x, y] of r) { const z = heightAt(dem, x, y); if (z === z && z < base) base = z; } if (!isFinite(base)) base = z0; base -= 0.3;
      // LiDAR cells that straddle an eave can include the ground below it. Pull
      // a supported plane back to that edge only when the nearer return is lower.
      // The clamp and short reach keep this drawing-only repair from hiding a real
      // adjacent pitched plane. The raw switch and solar plan keep their inputs.
      const rfGrid = rf.grid, rfN = rfGrid.n, ownPlane = new Int32Array(rfN * rfN).fill(-1);
      rf.planes.forEach((p, pid) => { for (const cellK of p.cells) ownPlane[cellK] = pid; });
      const sampleRoof = (e, n) => {
        const q = nearestOnRings(e, n, b.rings);
        const pull = Math.max(0, 0.85 - q.d);
        let qe = e + q.inE * pull, qn = n + q.inN * pull;
        if (pull > 0 && !inRings(qe, qn, b.rings)) { qe = e; qn = n; }
        const ci = Math.round(qe - rfGrid.originE), cj = Math.round(rfGrid.originN - qn);
        if (ci >= 0 && cj >= 0 && ci < rfN && cj < rfN) {
          const pid = ownPlane[cj * rfN + ci];
          if (pid >= 0) {
            let p = rf.planes[pid], pz = planeZ(p, e, n);
            const ds = heightAt(rfGrid, qe, qn);
            if (Number.isFinite(ds) && Math.abs(pz - ds) > 0.55) {
              // At a ridge/valley boundary where a quantized cell slightly overshoots, prefer an adjacent plane closer to ds
              let bestP = p, bestD = Math.abs(pz - ds);
              for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
                const ii = ci + di, jj = cj + dj;
                if (ii < 0 || jj < 0 || ii >= rfN || jj >= rfN) continue;
                const pid2 = ownPlane[jj * rfN + ii];
                if (pid2 < 0 || pid2 === pid) continue;
                const p2 = rf.planes[pid2], z2 = planeZ(p2, e, n), d2 = Math.abs(z2 - ds);
                if (p2.cells.length >= 8 && d2 + 0.15 < bestD) { bestD = d2; bestP = p2; }
              }
              p = bestP; pz = planeZ(p, e, n);
            }
            if (Number.isFinite(pz) && pz >= base + 0.4 && pz <= cap) return { z: pz, plane: p, own: true };
          }
        }
        let r = roofAt(e, n, qe, qn);
        if (q.d < 2.1 && !r.plane) {
          const ie = q.e + q.inE * 2.1, inn = q.n + q.inN * 2.1;
          if (inRings(ie, inn, b.rings)) {
            const v = roofAt(ie, inn);
            if (Number.isFinite(v.z)) {
              const proposed = v.plane ? planeZ(v.plane, e, n) : v.z;
              const dz = proposed - r.z;
              if (!Number.isFinite(r.z) || (dz > 0.48 && dz < 3.6)) {
                const edgeW = Math.max(0, Math.min(1, (2.1 - q.d) / 1.35));
                r = { z: Number.isFinite(r.z) ? r.z + dz * edgeW : proposed, plane: edgeW > 0.6 ? v.plane : null };
              }
            }
          }
        }
        let z = Number.isFinite(r.z) ? r.z : base + 3;
        if (r.plane && r.plane.cells.length < 8) {
          const ds = heightAt(rfGrid, qe, qn);
          if (Number.isFinite(ds) && Math.abs(z - ds) > 1.2) z = ds;
        }
        return { z: Math.max(base + 0.4, Math.min(z, cap)), plane: r.plane, own: false };
      };
      const wc = new THREE.Color(WALLS[Math.floor(hash(seed) * WALLS.length)]), rc = new THREE.Color(ROOFS[Math.floor(hash(seed + 1) * ROOFS.length)]);
      // roof heightfield grid first: lock fitted plane cells, remove isolated LiDAR spikes, and smooth non-planar eaves/transitions
      const gs = isMine ? 0.25 : hi ? 0.5 : 0.75, nx = Math.max(2, Math.ceil((box[2] - box[0]) / gs) + 1), ny = Math.max(2, Math.ceil((box[3] - box[1]) / gs) + 1);
      const vx = new Float32Array(nx * ny * 3), roofZGrid = new Float32Array(nx * ny), insideGrid = new Uint8Array(nx * ny), lockedGrid = new Uint8Array(nx * ny);
      const dir = new Float32Array(nx * ny * 2), flat = new Uint8Array(nx * ny), tgt = isMine ? mine : roofs;
      for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
        const k = iy * nx + ix;
        let e = box[0] + ix * gs, n = box[1] + iy * gs;
        if (!inRings(e, n, b.rings)) {
          const q = nearestOnRings(e, n, b.rings);
          if (q.d > gs * 1.6) continue;
          e = q.e; n = q.n;
        }
        insideGrid[k] = 1;
        const r = sampleRoof(e, n);
        roofZGrid[k] = r.z;
        vx[k * 3] = e - e0; vx[k * 3 + 2] = -(n - n0);
        if (r.own && r.plane && r.plane.cells.length >= 9) lockedGrid[k] = 1;
        if (r.plane) { const g = Math.hypot(r.plane.a, r.plane.b); if (g > 0.09) { dir[k * 2] = r.plane.a / g; dir[k * 2 + 1] = -r.plane.b / g; } else flat[k] = 1; } else flat[k] = 1;
      }
      // 2 passes of outlier clamping + 5 passes of smoothing on unlocked vertices (fitted solar planes stay exact)
      for (let pass = 0; pass < 2; pass++) {
        const prev = roofZGrid.slice();
        for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
          const k = iy * nx + ix; if (!insideGrid[k] || lockedGrid[k]) continue;
          const vals = [];
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            const ii = ix + di, jj = iy + dj;
            if (ii >= 0 && jj >= 0 && ii < nx && jj < ny && insideGrid[jj * nx + ii]) vals.push(prev[jj * nx + ii]);
          }
          if (vals.length < 3) continue;
          vals.sort((a, b) => a - b);
          const med = vals[vals.length >> 1];
          if (Math.abs(prev[k] - med) > 0.7) roofZGrid[k] = med;
        }
      }
      for (let pass = 0; pass < 5; pass++) {
        const prev = roofZGrid.slice();
        for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
          const k = iy * nx + ix; if (!insideGrid[k] || lockedGrid[k]) continue;
          let sum = 0, wSum = 0;
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            if (!di && !dj) continue;
            const ii = ix + di, jj = iy + dj;
            if (ii >= 0 && jj >= 0 && ii < nx && jj < ny && insideGrid[jj * nx + ii]) {
              const w = di && dj ? 0.7 : 1.0;
              sum += prev[jj * nx + ii] * w; wSum += w;
            }
          }
          if (wSum > 0) roofZGrid[k] = prev[k] * 0.35 + (sum / wSum) * 0.65;
        }
      }
      for (let k = 0; k < nx * ny; k++) if (insideGrid[k]) vx[k * 3 + 1] = roofZGrid[k] - z0 + 0.02;
      const gridRoofZ = (e, n) => {
        const fx = (e - box[0]) / gs, fy = (n - box[1]) / gs;
        const ix = Math.max(0, Math.min(nx - 2, Math.floor(fx))), iy = Math.max(0, Math.min(ny - 2, Math.floor(fy)));
        const ax = Math.max(0, Math.min(1, fx - ix)), ay = Math.max(0, Math.min(1, fy - iy));
        const ks = [iy * nx + ix, iy * nx + ix + 1, (iy + 1) * nx + ix, (iy + 1) * nx + ix + 1];
        const ws = [(1 - ax) * (1 - ay), ax * (1 - ay), (1 - ax) * ay, ax * ay];
        let s = 0, w = 0, anyLocked = false;
        for (let m = 0; m < 4; m++) if (insideGrid[ks[m]]) { s += roofZGrid[ks[m]] * ws[m]; w += ws[m]; if (lockedGrid[ks[m]]) anyLocked = true; }
        return { z: w > 1e-4 ? s / w : sampleRoof(e, n).z, locked: anyLocked };
      };
      // walls: continuous UV along each ring, top sampled from smoothed roof grid
      for (const ring of b.rings) {
        let u0 = 0;
        const segVerts = [];
        for (let i = 0; i < ring.length - 1; i++) {
          const [x1, y1] = ring[i], [x2, y2] = ring[i + 1], L = Math.hypot(x2 - x1, y2 - y1); if (L < 0.05) continue;
          let wnx = (y2 - y1) / L, wny = -(x2 - x1) / L; const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; if (inRings(mx + wnx * 0.05, my + wny * 0.05, b.rings)) { wnx = -wnx; wny = -wny; }
          const segs = Math.max(1, Math.ceil(L / 1));
          for (let s = 0; s < segs; s++) {
            const ta = s / segs, tb = (s + 1) / segs, ea = x1 + (x2 - x1) * ta, na = y1 + (y2 - y1) * ta, eb = x1 + (x2 - x1) * tb, nb = y1 + (y2 - y1) * tb;
            const ga = gridRoofZ(ea, na), gb = gridRoofZ(eb, nb), u1 = u0 + L / segs;
            segVerts.push({ ea, na, eb, nb, wnx, wny, za: ga.z, zb: gb.z, la: ga.locked, lb: gb.locked, u0, u1 });
            u0 = u1;
          }
        }
        // Gentle perimeter spike clamp on unlocked eave transitions
        for (let pass = 0; pass < 2 && segVerts.length > 2; pass++) {
          const zs = segVerts.map((v) => v.za);
          for (let i = 0; i < segVerts.length; i++) {
            if (segVerts[i].la) continue;
            const prev = zs[(i - 1 + segVerts.length) % segVerts.length], next = zs[(i + 1) % segVerts.length];
            const mid = 0.5 * (prev + next);
            if (Math.abs(zs[i] - mid) > 0.65) {
              const clamped = zs[i] * 0.4 + mid * 0.6;
              segVerts[i].za = clamped;
              segVerts[(i - 1 + segVerts.length) % segVerts.length].zb = clamped;
            }
          }
        }
        for (const sv of segVerts) {
          const { ea, na, eb, nb, wnx, wny, za, zb, u0: su0, u1: su1 } = sv;
          const A = [ea - e0, base - z0, -(na - n0)], B = [eb - e0, base - z0, -(nb - n0)], C = [eb - e0, zb - z0, -(nb - n0)], D = [ea - e0, za - z0, -(na - n0)];
          const oc = .018, ocMid = .014, ocIn = .002;
          const T1 = [D[0], D[1] + .030, D[2]], T2 = [C[0], C[1] + .030, C[2]];
          const E = [D[0] + wnx * oc, D[1] + .025, D[2] - wny * oc], F = [C[0] + wnx * oc, C[1] + .025, C[2] - wny * oc];
          const G = [C[0] + wnx * ocMid, C[1] - .105, C[2] - wny * ocMid], H = [D[0] + wnx * ocMid, D[1] - .105, D[2] - wny * ocMid];
          const I = [C[0] + wnx * ocIn, C[1] - .118, C[2] - wny * ocIn], J = [D[0] + wnx * ocIn, D[1] - .118, D[2] - wny * ocIn];
          edge.push(...T1, ...T2, ...F, ...T1, ...F, ...E);
          edge.push(...E, ...F, ...G, ...E, ...G, ...H);
          edge.push(...H, ...G, ...I, ...H, ...I, ...J);
          for (const [P, uu, top] of [[A, su0, za], [B, su1, zb], [C, su1, zb], [A, su0, za], [C, su1, zb], [D, su0, za]]) {
            walls.p.push(...P); walls.n.push(wnx, 0, -wny); walls.c.push(wc.r, wc.g, wc.b); walls.uv.push(uu, base - z0, top - z0); walls.wk.push(wallKind);
          }
        }
      }
      for (let iy = 0; iy < ny - 1; iy++) for (let ix = 0; ix < nx - 1; ix++) {
        const ea = box[0] + ix * gs, na = box[1] + iy * gs;
        for (const tri of [[[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 1], [0, 1]]]) {
          const ce = ea + gs * (tri[0][0] + tri[1][0] + tri[2][0]) / 3, cn = na + gs * (tri[0][1] + tri[1][1] + tri[2][1]) / 3; if (!inRings(ce, cn, b.rings)) continue;
          const ks = tri.map(([di, dj]) => (iy + dj) * nx + (ix + di));
          if (!insideGrid[ks[0]] || !insideGrid[ks[1]] || !insideGrid[ks[2]]) continue;
          const p0x = vx[ks[0] * 3], p0y = vx[ks[0] * 3 + 1], p0z = vx[ks[0] * 3 + 2];
          const p1x = vx[ks[1] * 3], p1y = vx[ks[1] * 3 + 1], p1z = vx[ks[1] * 3 + 2];
          const p2x = vx[ks[2] * 3], p2y = vx[ks[2] * 3 + 1], p2z = vx[ks[2] * 3 + 2];
          const cbx = p2x - p1x, cby = p2y - p1y, cbz = p2z - p1z, abx = p0x - p1x, aby = p0y - p1y, abz = p0z - p1z;
          const nrx = cby * abz - cbz * aby, nry = cbz * abx - cbx * abz, nrz = cbx * aby - cby * abx;
          if (Math.hypot(nrx, nry, nrz) < 1e-6) continue;
          const ordered = nry < 0 ? [ks[0], ks[2], ks[1]] : ks;
          for (const k of ordered) { tgt.p.push(vx[k * 3], vx[k * 3 + 1], vx[k * 3 + 2]); tgt.c.push(rc.r, rc.g, rc.b); tgt.d.push(dir[k * 2], dir[k * 2 + 1]); tgt.k.push(flat[k] ? 2 : hash(seed + 2) < 0.72 ? 0 : 1); }
        }
      }
      count++;
    }
    this.drawnBuildings = count;
    const sanitizeNormals = (g) => {
      const na = g.getAttribute("normal");
      if (!na) return;
      const a = na.array;
      for (let i = 0; i < a.length; i += 3) {
        const len = Math.hypot(a[i], a[i + 1], a[i + 2]);
        if (!Number.isFinite(len) || len < 1e-4) { a[i] = 0; a[i + 1] = 1; a[i + 2] = 0; }
      }
      na.needsUpdate = true;
    };
    if (edge.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(edge,3)); g.computeVertexNormals(); sanitizeNormals(g);
      const m = new THREE.MeshStandardMaterial({ color: 0x3b403e, roughness: 0.36, metalness: 0.58, envMapIntensity: 1.0, side: THREE.DoubleSide });
      const trim = new THREE.Mesh(g,m); trim.receiveShadow = true; this.look.add(trim);
    }
    const wg = new THREE.BufferGeometry(); wg.setAttribute("position", new THREE.Float32BufferAttribute(walls.p, 3)); wg.setAttribute("normal", new THREE.Float32BufferAttribute(walls.n, 3)); wg.setAttribute("color", new THREE.Float32BufferAttribute(walls.c, 3)); wg.setAttribute("aWall", new THREE.Float32BufferAttribute(walls.uv, 3)); wg.setAttribute("aWallKind", new THREE.Float32BufferAttribute(walls.wk, 1));
    const wm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.80, metalness: 0.02, side: THREE.DoubleSide });
    wm.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aWall; attribute float aWallKind; varying vec3 vWall; varying float vWy; varying float vWKind;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWall = aWall; vWy = (modelMatrix * vec4(position,1.)).y; vWKind = aWallKind;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWall; varying float vWy; varying float vWKind; float wFascia; float wFoot; float wRough; float bumpH;\n" + NOISE_GLSL)
        .replace("#include <color_fragment>", `#include <color_fragment>
          float hAboveBase = max(0.0, vWy - vWall.y);
          float below = vWall.z - vWy; wFascia = 1.0 - smoothstep(0.16, 0.24, below); wFoot = 1.0 - smoothstep(0.24, 0.44, hAboveBase);
          float wU = fwidth(vWall.x);
          vec3 wc = diffuseColor.rgb;
          if (vWKind < 0.5) {
            // Vertical Abodo / cedar timber slats with anisotropic woodgrain, shadow gaps, and fwidth anti-aliasing
            float fadeSlat = 1.0 - smoothstep(0.032, 0.105, wU);
            float bIdx = floor(vWall.x / 0.135);
            float bx = fract(vWall.x / 0.135);
            float groove = mix(0.84, smoothstep(0.0, 0.09, bx) * (1.0 - smoothstep(0.91, 1.0, bx)), fadeSlat);
            float grain = fbm3(vec3(vWall.x * 24.0 + bIdx * 3.1, vWy * 1.8, bIdx * 0.7));
            float rings = mix(0.5, sin(vWall.x * 48.0 + grain * 6.0) * 0.5 + 0.5, fadeSlat);
            float bTone = (h31(vec3(bIdx, 4.2, 1.7)) - 0.5) * 0.14 * fadeSlat;
            vec3 cedar = mix(vec3(0.42, 0.28, 0.18), vec3(0.56, 0.39, 0.25), grain * 0.7 + rings * 0.3);
            wc = mix(wc * 0.55, cedar, 0.68) * (0.85 + bTone + 0.15 * groove);
            wc *= 0.42 + 0.58 * groove;
            wRough = mix(0.88, 0.66 + 0.16 * (1.0 - rings), groove);
            bumpH = fadeSlat * (groove * (0.012 * grain + 0.006 * rings) - (1.0 - groove) * 0.024);
          } else if (vWKind < 1.5) {
            // Honed architectural lime plaster with formwork grid seams
            float fadeSeam = 1.0 - smoothstep(0.08, 0.35, wU);
            float fineP = vn3(vec3(vWall.x * 16.0, vWy * 16.0, 2.3));
            float trowel = fbm3(vec3(vWall.x * 3.5, vWy * 3.5, 1.1));
            float sx = abs(fract(vWall.x / 2.4) - 0.5);
            float sy = abs(fract(vWy / 1.2) - 0.5);
            float seam = smoothstep(0.486, 0.498, max(sx, sy)) * fadeSeam;
            wc = wc * (0.90 + 0.14 * trowel + 0.05 * fineP - 0.16 * seam);
            wRough = 0.86;
            bumpH = 0.008 * fineP + 0.006 * trowel - 0.014 * seam;
          } else {
            // Painted horizontal bevel-back weatherboard
            float fadeBoard = 1.0 - smoothstep(0.03, 0.12, fwidth(vWy));
            float board = fract(vWy / 0.18);
            float lap = mix(0.92, smoothstep(0.0, 0.08, board) * (1.0 - 0.18 * smoothstep(0.75, 1.0, board)), fadeBoard);
            wc = wc * (0.86 + 0.16 * lap + 0.06 * vn3(vec3(vWall.x * 3.0, vWy * 0.5, 1.0)));
            wRough = 0.66 + 0.14 * (1.0 - lap);
            bumpH = fadeBoard * (1.0 - wFascia) * (1.0 - wFoot) * (board < 0.08 ? -0.020 : 0.004 * board);
          }
          wc *= 1.0 - 0.26 * (1.0 - smoothstep(0.0, 1.4, hAboveBase));
          float plinthN = vn3(vec3(vWall.x * 18.0, vWy * 18.0, 7.1));
          wc = mix(wc, vec3(0.84, 0.83, 0.80), wFascia);
          wc = mix(wc, vec3(0.32, 0.31, 0.29) * (0.88 + 0.22 * plinthN), wFoot);
          bumpH = mix(bumpH, 0.014 * plinthN, wFoot);
          diffuseColor.rgb = wc;`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(wRough, 0.88, max(wFascia, wFoot));")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + BUMP_GLSL);
    };
    const wmesh = new THREE.Mesh(wg, wm); wmesh.castShadow = true; wmesh.receiveShadow = true; this.look.add(wmesh); this.lookPickables.push(wmesh);
    for (const [R, chosen] of [[roofs, false], [mine, true]]) {
      if (!R.p.length) continue;
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(R.p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(R.c, 3)); g.setAttribute("aDir", new THREE.Float32BufferAttribute(R.d, 2)); g.setAttribute("aKind", new THREE.Float32BufferAttribute(R.k, 1)); g.computeVertexNormals(); sanitizeNormals(g);
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.36, side: THREE.DoubleSide, shadowSide: THREE.BackSide, envMapIntensity: 0.9 });
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aDir; attribute float aKind; varying vec2 vDir; varying float vKind; varying vec3 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvDir = aDir; vKind = aKind; vW = (modelMatrix * vec4(position,1.)).xyz;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vDir; varying float vKind; varying vec3 vW; float rSlope; float kTile; float kFlat; float kIron; float rNoise;\n" + NOISE_GLSL)
          .replace("#include <color_fragment>", `#include <color_fragment>
            vec2 dn = length(vDir) > 0.1 ? normalize(vDir) : vec2(0.,1.); vec2 ac = vec2(-dn.y, dn.x);
            float s = dot(vW.xz, ac), t = dot(vW.xz, dn); float w = fwidth(s);
            kTile = step(0.5, vKind) * (1.0 - step(1.5, vKind)); kFlat = step(1.5, vKind); kIron = 1.0 - kTile - kFlat;
            float corr = sin(s * 6.2832 / 0.076); float fadeC = 1.0 - smoothstep(0.016, 0.042, w);
            float row = fract(t / 0.34 + 0.5*step(0.5, fract(s / 0.42))); float fadeTile = 1.0 - smoothstep(.025, .12, fwidth(t));
            rNoise = vn3(vW * 2.5);
            vec3 rc = diffuseColor.rgb * (0.91 + 0.11*vn3(vW*1.5) + 0.06*vn3(vW*9.0));
            rc *= mix(1.0, 0.85 + 0.15*smoothstep(0.0, 0.25, row), kTile);
            rc = mix(rc, diffuseColor.rgb * (0.78 + 0.26*fbm3(vW*2.0)), kFlat);
            rc *= 1.0 + kIron * 0.06 * corr * fadeC;
            diffuseColor.rgb = rc; rSlope = kIron * cos(s * 6.2832 / 0.076) * 1.05 * fadeC + kTile * fadeTile * (-1.35 * (1.0 - smoothstep(.04,.14,row)) + .14);`)
          .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.48 + 0.09 * rNoise, 0.86, kTile + kFlat);")
          .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = mix(0.36, 0.0, kTile + kFlat);")
          .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
            { vec3 acV = normalize((viewMatrix * vec4(ac.x, 0., ac.y, 0.)).xyz), dnV = normalize((viewMatrix * vec4(dn.x, 0., dn.y, 0.)).xyz);
              vec3 rN = normal + (kIron * acV + kTile * dnV) * rSlope * 0.36;
              normal = dot(rN, rN) > 1e-10 ? normalize(rN) : normal; }`);
      };
      const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; mesh.receiveShadow = true; this.look.add(mesh); this.lookPickables.push(mesh); if (chosen) this.chosenRoof = mesh;
    }
  }

  // ---- trees: grown from the canopy height, one instanced shape each, top at the measured top ---------------------------------------------
  buildTrees(site) {
    const hi = this.tier === "high", trees = canopyTrees(site.dsm, site.dem, site.buildings, { maxTrees: hi ? 700 : 280, centre: { e: this.site.e0, n: this.site.n0 }, radius: R_DRAW - 8 });
    this.trees = trees; if (!trees.length) return;
    this.foliageGroup = drawCanopy(trees, hi, this.siteData.point, this.toScene.bind(this));
    this.look.add(this.foliageGroup);
  }

  // ---- panels: frame, glass over 108 half-cut cells, and rails at the stated stand-off ---------------------------------------------------------
  buildPanels(panels) {
    this.panelData = panels; const n = panels.length; for (const m of [this.panelMesh, this.frameMesh, this.heatMesh, this.railMesh]) if (m) this.root.remove(m);
    if (!n) { this.panelMesh = this.frameMesh = this.heatMesh = this.railMesh = null; return; }
    const W = PANEL.w, L = PANEL.l, T = 0.035, F = 0.028;
    // the cell face: 6 x 18 half-cut mono cells with bus bars on a white back sheet, drawn once (the common 430 W layout; an assumption)
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = 800; const x = cv.getContext("2d"); x.fillStyle = "#1b2029"; x.fillRect(0, 0, 512, 800);
    const cw = (512 - 16) / 6, ch = (800 - 16) / 18;
    for (let cx = 0; cx < 6; cx++) for (let cy = 0; cy < 18; cy++) {
      const px = 8 + cx * cw + 1.5, py = 8 + cy * ch + (cy === 9 ? 3 : 1), w = cw - 3, h = ch - 2.5, g = x.createLinearGradient(px, py, px + w, py + h); g.addColorStop(0, "#151a24"); g.addColorStop(1, "#0b0f17");
      x.fillStyle = g; x.beginPath(); x.roundRect(px, py, w, h, cy % 2 ? [0, 0, 6, 6] : [6, 6, 0, 0]); x.fill();
      x.strokeStyle = "rgba(150,160,178,.22)"; x.lineWidth = 1; for (let f = 1; f < 10; f++) { x.beginPath(); x.moveTo(px + (w * f) / 10, py); x.lineTo(px + (w * f) / 10, py + h); x.stroke(); }
      x.strokeStyle = "rgba(160,170,190,.08)"; for (let f = 0.15; f < 1; f += 0.15) { x.beginPath(); x.moveTo(px, py + h * f); x.lineTo(px + w, py + h * f); x.stroke(); }
    }
    const coating=laminate(THREE,cv);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const face = new THREE.MeshPhysicalMaterial({ map: tex, roughnessMap: coating, roughness: 0.19, metalness: 0.0, clearcoat: 1, clearcoatRoughnessMap: coating, clearcoatRoughness: 0.10, specularIntensity: 1, ior: 1.5, envMapIntensity: 1.6 });
    const glassG = new THREE.PlaneGeometry(W - 2 * F, L - 2 * F); glassG.rotateX(-Math.PI / 2); glassG.translate(0, T / 2 - 0.004, 0);
    // a hollow aluminium frame: four bars with a lip over the glass, and a back
    const bars = [panelPart(THREE, W, T, F), panelPart(THREE, W, T, F), panelPart(THREE, F, T, L - 2 * F), panelPart(THREE, F, T, L - 2 * F), panelPart(THREE, W - 2 * F, 0.004, L - 2 * F)];
    bars[0].translate(0, 0, L / 2 - F / 2); bars[1].translate(0, 0, -L / 2 + F / 2); bars[2].translate(W / 2 - F / 2, 0, 0); bars[3].translate(-W / 2 + F / 2, 0, 0); bars[4].translate(0, -T / 2 + 0.002, 0);
    for(const side of [-1,1]){
      bars.push(panelPart(THREE,.036,.007,.044,true).translate(side*(W-F)*.5,T*.5+.0035,side*L*.25));
    }
    const frameG = mergeGeometries(bars), frame = new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.32, metalness: 0.9 });
    this.panelMesh = new THREE.InstancedMesh(glassG, face, n); this.frameMesh = new THREE.InstancedMesh(frameG, frame, n);
    // two rails under each panel, from the roof up to the panel (the stand-off the sums assume)
    const so = PANEL.standoff, railG = mergeGeometries([new THREE.BoxGeometry(W + PANEL.gap, 0.04, 0.04).translate(0, -T / 2 - 0.02, L * 0.25), new THREE.BoxGeometry(W + PANEL.gap, 0.04, 0.04).translate(0, -T / 2 - 0.02, -L * 0.25),
      new THREE.BoxGeometry(0.05, so, 0.05).translate(-W * 0.3, -T / 2 - so / 2, L * 0.25), new THREE.BoxGeometry(0.05, so, 0.05).translate(W * 0.3, -T / 2 - so / 2, L * 0.25), new THREE.BoxGeometry(0.05, so, 0.05).translate(-W * 0.3, -T / 2 - so / 2, -L * 0.25), new THREE.BoxGeometry(0.05, so, 0.05).translate(W * 0.3, -T / 2 - so / 2, -L * 0.25)]);
    this.railMesh = new THREE.InstancedMesh(railG, new THREE.MeshStandardMaterial({ color: 0x9ea4aa, roughness: 0.4, metalness: 0.85 }), n);
    const heatG = new THREE.PlaneGeometry(W - 0.03, L - 0.03); heatG.rotateX(-Math.PI / 2); heatG.translate(0, T / 2 + 0.006, 0);
    this.heatMesh = new THREE.InstancedMesh(heatG, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.72, toneMapped: false, depthWrite: false }), n); this.heatMesh.visible = this.heat;
    const M4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
    panels.forEach((p, i) => {
      const az = (p.azimuth * Math.PI) / 180; X.set(Math.cos(az), 0, Math.sin(az)); Y.set(p.normal[0], p.normal[2], -p.normal[1]); Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z).normalize();
      if (p.landscape) { const t = X.clone(); X.copy(Z); Z.copy(t).negate(); }
      M4.makeBasis(X, Y, Z); M4.setPosition(this.toScene(p.e, p.n, p.z + T / 2)); for (const m of [this.panelMesh, this.frameMesh, this.heatMesh, this.railMesh]) m.setMatrixAt(i, M4);
      this.heatMesh.setColorAt(i, rampColour(p.year ? p.year.share : 0.5));
    });
    for (const m of [this.panelMesh, this.frameMesh, this.heatMesh, this.railMesh]) { m.instanceMatrix.needsUpdate = true; m.castShadow = m !== this.heatMesh; m.receiveShadow = true; m.frustumCulled = false; this.root.add(m); }
    this.heatMesh.castShadow = false; this.heatMesh.receiveShadow = false; if (this.heatMesh.instanceColor) this.heatMesh.instanceColor.needsUpdate = true;
  }
  setHeat(on) { this.heat = on; if (this.heatMesh) this.heatMesh.visible = on; this.needs = true; }
  setPaths(on) { this.pathsOn = on; if (this.paths) this.paths.visible = on; this.needs = true; }

  /** the sun's arcs over the site on the solstices and an equinox, an hourly dot on each, and the sun itself */
  buildPaths(site) {
    if (this.paths) this.root.remove(this.paths); const g = new THREE.Group(), R = 78, { lat, lon } = site.point, year = new Date().getFullYear();
    const days = [[12, 21, "#f6c453", "21 Dec"], [3, 20, "#f1e6d6", "20 Mar · 23 Sep"], [6, 21, "#7fb2d6", "21 Jun"]]; this.pathPoints = [];
    for (const [mo, d, colr, label] of days) {
      const steps = daySteps(year, mo, d, lat, lon, 10), pts = steps.map((s) => new THREE.Vector3(s.vec[0] * R, s.vec[2] * R, -s.vec[1] * R));
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: colr, transparent: true, opacity: 0.85, fog: false })); g.add(line);
      const dots = steps.filter((s, i) => i % 6 === 0).map((s) => new THREE.Vector3(s.vec[0] * R, s.vec[2] * R, -s.vec[1] * R)); const pg = new THREE.BufferGeometry().setFromPoints(dots);
      g.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: colr, size: 2.2, sizeAttenuation: true, fog: false })));
      const top = pts.reduce((a, b) => (b.y > a.y ? b : a), pts[0]); g.add(this.label(label, colr, top));
    }
    this.sunBall = new THREE.Mesh(new THREE.SphereGeometry(2.6, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false, toneMapped: false })); g.add(this.sunBall);
    g.position.copy(this.toScene(this.site.e0, this.site.n0, this.site.z0 + 4)); this.paths = g; g.visible = this.pathsOn; this.root.add(g);
  }
  label(text, color, at) {
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 64; const x = cv.getContext("2d"); x.font = "500 26px 'IBM Plex Mono', monospace"; x.fillStyle = color; x.textAlign = "center"; x.fillText(text, 128, 40);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthTest: false, fog: false })); sp.scale.set(15, 3.75, 1); sp.position.copy(at).add(new THREE.Vector3(0, 5, 0)); return sp;
  }

  /** put the sun where it really is at `date`; light, sky and shadows follow */
  setSun(date, force) {
    this.sunDate = date; if (!this.site || !this.latlon) return; const ll = this.latlon;
    const p = sunPosition(date, ll.lat, ll.lon), v = sunVector(p), up = p.elevation > 0;
    this.sunPos = p; const dir = new THREE.Vector3(v[0], v[2], -v[1]);
    const c = this.controls.target; this.sun.position.copy(c).addScaledVector(dir, 400); this.sun.target.position.copy(c); this.sun.target.updateMatrixWorld();
    const k = Math.max(0, Math.min(1, p.elevation / 12)), warm = new THREE.Color(0xff9a52).lerp(new THREE.Color(0xfff4e6), Math.min(1, p.elevation / 30));
    this.sun.color.copy(warm); this.sun.intensity = up ? 5.4 * Math.pow(k, 0.6) : 0; this.sun.castShadow = up && k > 0.01;
    for (const s of [this.sky, this.skySky]) { s.material.uniforms.sunPosition.value.copy(dir); s.material.uniforms.rayleigh.value = 1.45 + (p.elevation < 8 ? 1.2 : 0); s.material.uniforms.turbidity.value = 2.1; }
    const dusk = Math.max(0, Math.min(1, (p.elevation + 6) / 12)); this.renderer.toneMappingExposure = 0.34 + 0.50 * dusk; this.hemi.intensity = 0.12 + 0.20 * dusk;
    this.scene.fog.color.setRGB(0.52 * dusk + 0.03, 0.66 * dusk + 0.04, 0.78 * dusk + 0.07);
    if (this.foliageGroup?.userData?.uniforms) {
      this.foliageGroup.userData.uniforms.uSunDir.value.copy(dir);
      this.foliageGroup.userData.uniforms.uSunWarmth.value = up ? Math.min(1.1, 0.4 + 0.7 * k) : 0.08;
    }
    if (this.sunBall) this.sunBall.position.set(v[0] * 78, v[2] * 78, -v[1] * 78), (this.sunBall.visible = up);
    clearTimeout(this._env); this._env = setTimeout(() => { const old = this.envRT; this.envRT = this.pmrem.fromScene(this.skyScene, 0.02); this.scene.environment = this.envRT.texture; this.scene.environmentIntensity = 0.20 + 0.34 * dusk; old?.dispose(); this.needs = true; }, force ? 0 : 140);
    this.needs = true;
  }
  /** the point on the drawn place under a pointer, as east and north, or null */
  pick(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.camera);
    const hit = this.ray.intersectObjects(this.pickables, false)[0]; return hit ? this.fromScene(hit.point) : null;
  }
  dispose() { this.renderer.setAnimationLoop(null); this.observer?.disconnect(); this.controls.dispose(); clearTimeout(this._env); this.clearSite(); this.envRT?.dispose(); this.roomEnvRT?.dispose(); this.skyBounce?.geometry?.dispose(); this.skyBounce?.material?.dispose(); this.pmrem.dispose(); this.renderer.dispose(); }
  /** the measured surface (DSM) as one clay sheet, as the page drew it before: what the shade sums walk across */
  buildClay(site, plan) {
    const { dsm, dem } = site, N = dsm.n, M = (N - 1) * UP + 1, pos = new Float32Array(M * M * 3), col = new Float32Array(M * M * 3), wr = new Float32Array(M * M), wv = new Float32Array(M * M), agl = new Float32Array(M * M), aoA = new Float32Array(M * M), blur = blurGrid(dsm, 3);
    const build = site.buildings, chosen = site.chosen, planeMask = new Map(); for (const p of plan.planes) for (const k of p.cells) planeMask.set(k, p);
    const bb = build.map((b) => { let a = 1e9, c = 1e9, d = -1e9, e = -1e9; for (const r of b.rings) for (const [x, y] of r) { if (x < a) a = x; if (x > d) d = x; if (y < c) c = y; if (y > e) e = y; } return [a - 1.5, c - 1.5, d + 1.5, e + 1.5]; });
    const ground = new THREE.Color("#8a8a70"), veg = new THREE.Color("#8a8a70"), roof = new THREE.Color("#7b7e84"), mine = new THREE.Color("#53575d");
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const e = dsm.originE + i / UP, n = dsm.originN - j / UP, k = j * M + i; let z = heightAt(dsm, e, n), zg = heightAt(dem, e, n);
      if (z !== z) z = zg === zg ? zg : this.site.z0; if (zg !== zg) zg = z;
      let inB = false, isChosen = false;
      for (let q = 0; q < build.length; q++) { const t = bb[q]; if (e < t[0] || e > t[2] || n < t[1] || n > t[3]) continue; if (inRings(e, n, build[q].rings)) { inB = true; if (build[q] === chosen) isChosen = true; break; } }
      const diff = z - zg; let c = ground, kd = 0;
      if (inB && diff > 0.8) { c = isChosen ? mine : roof; kd = 1;
        if (isChosen) { const ci = cellIndex(dsm, e, n), p = ci >= 0 ? planeMask.get(ci) : null; if (p) z = planeZ(p, e, n); } }
      else if (diff > 0.6) { if (nearB(e, n, build, bb, 1.6) && diff > 1.5) { c = roof; kd = 1; } else { c = veg; kd = 2; } }
      pos[k * 3] = e - this.site.e0; pos[k * 3 + 1] = z - this.site.z0; pos[k * 3 + 2] = -(n - this.site.n0); col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b; wr[k] = kd === 1 ? 1 : 0; wv[k] = kd === 2 ? 1 : 0; agl[k] = Math.max(0, diff); { const bz = heightAt(blur, e, n); aoA[k] = bz === bz ? 1 - Math.max(0, Math.min(0.75, (bz - z) * 0.1)) : 1; }
    }
    const idx = new Uint32Array((M - 1) * (M - 1) * 6); let t = 0;
    for (let j = 0; j < M - 1; j++) for (let i = 0; i < M - 1; i++) { const a = j * M + i, b = a + 1, c = a + M, d = c + 1; idx[t++] = a; idx[t++] = c; idx[t++] = b; idx[t++] = b; idx[t++] = c; idx[t++] = d; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("wRoof", new THREE.BufferAttribute(wr, 1)); g.setAttribute("wVeg", new THREE.BufferAttribute(wv, 1)); g.setAttribute("agl", new THREE.BufferAttribute(agl, 1)); g.setAttribute("ao", new THREE.BufferAttribute(aoA, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.FrontSide });
    m.transparent = true;
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float wRoof; attribute float wVeg; attribute float agl; attribute float ao; varying float vR; varying float vV; varying float vAgl; varying float vAo; varying vec3 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvR = wRoof; vV = wVeg; vAgl = agl; vAo = ao; vW = (modelMatrix * vec4(position,1.)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vR; varying float vV; varying float vAgl; varying float vAo; varying vec3 vW; float bumpH;\n" + NOISE_GLSL)
        .replace("#include <color_fragment>", `#include <color_fragment>
          float big = fbm3(vW*0.22), mid = fbm3(vW*1.3), fine = vn3(vW*7.0), fine2 = vn3(vW*11.0);
          vec3 gc = diffuseColor.rgb * (0.74 + 0.55*big + 0.2*(mid-0.5) + 0.16*(fine-0.5) + 0.1*(fine2-0.5));
          vec3 rc = diffuseColor.rgb * (0.88 + 0.18*vn3(vW*3.0) + 0.14*(fine-0.5) + 0.08*(fine2-0.5));
          float leaf = 0.55*mid + 0.3*fine + 0.15*fine2; vec3 dark = vec3(0.075,0.13,0.055), light = vec3(0.27,0.38,0.12);
          vec3 lc = mix(dark, light, clamp(0.25 + vAgl*0.035 + (leaf-0.5)*1.1, 0.0, 1.0)); lc += vec3(0.05,0.03,-0.01)*(big-0.5);
          diffuseColor.rgb = mix(mix(gc, rc, clamp(vR,0.,1.)), lc, clamp(vV,0.,1.)) * mix(0.55, 1.0, vAo);
          float rr = length(vW.xz); diffuseColor.a *= 1.0 - smoothstep(66.0, 88.0, rr);
          bumpH = clamp(vV,0.,1.) * (0.9*mid + 0.5*fine + 0.15*fine2) * 0.9 + clamp(vR,0.,1.) * (0.4*fine + 0.25*fine2) * 0.25 + (1.0 - max(clamp(vV,0.,1.), clamp(vR,0.,1.))) * (0.5*fine + 0.4*fine2) * 0.18;`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          { vec2 dH = vec2(dFdx(bumpH), dFdy(bumpH)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1) * faceDirection;
            vec3 grad = sign(det) * (dH.x * R1 + dH.y * R2); vec3 nOut = abs(det) * normal - grad; normal = dot(nOut, nOut) > 1e-10 ? normalize(nOut) : normal; }`)
    };
    const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
  }

}
