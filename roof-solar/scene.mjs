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
import { openSky, haze } from "./sky.mjs?v=1";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sunPosition, sunVector, daySteps } from "./sun.mjs";
import { heightAt, planeZ, inRings, cellIndex, PANEL } from "./roof.mjs";
import { drawCanopy } from "./foliage.mjs?v=photo1";
import { drawRoof, roofCap, nearestOnRings, ringsBox, canopyTrees } from "./look.mjs";
import { foldRoof } from "./fold.mjs?v=1";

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
// the place from above (photo.mjs): the same picture lies over the ground and the roofs, with a sharper piece round the chosen building.
// It was taken on one day in one light, so its darkest shadows are lifted a little: here the sun moves.
const PHOTO_GLSL = `
uniform sampler2D uPhoto, uClose; uniform float uPhotoOn, uPhotoHalf, uCloseOn; uniform vec3 uCloseAt;
vec4 fromAbove(vec3 w){ vec2 p = w.xz / (2.*uPhotoHalf) + .5; vec4 c = texture2D(uPhoto, p); c.a *= uPhotoOn * step(max(abs(p.x-.5), abs(p.y-.5)), .5);
  vec2 q = (w.xz - uCloseAt.xy) / (2.*uCloseAt.z) + .5; vec4 k = texture2D(uClose, q); float e = max(abs(q.x-.5), abs(q.y-.5)); c.rgb = mix(c.rgb, k.rgb, k.a * uCloseOn * (1. - smoothstep(.46, .5, e)));
  float l = dot(c.rgb, vec3(.2126,.7152,.0722)); c.rgb *= .82 * mix(1., clamp(.055/max(l,.008), 1., 2.6), .6); return c; }`;
// bump from a scalar height field by screen derivatives (three's perturbNormalArb), used where no direction is known
const BUMP_GLSL = `{ vec2 dH = vec2(dFdx(bumpH), dFdy(bumpH)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1) * faceDirection;
  vec3 grad = sign(det) * (dH.x * R1 + dH.y * R2); vec3 nOut = abs(det) * normal - grad; normal = dot(nOut, nOut) > 1e-10 ? normalize(nOut) : normal; }`;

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
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(0xcfdce6, 110, 780);
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, 9000);
    this.controls = new OrbitControls(this.camera, canvas); this.controls.enableDamping = true; this.controls.dampingFactor = 0.08; this.controls.maxPolarAngle = Math.PI * 0.485; this.controls.minDistance = 6; this.controls.maxDistance = 320;
    this.root = new THREE.Group(); this.scene.add(this.root); this.look = new THREE.Group(); this.root.add(this.look);
    const blank = new THREE.DataTexture(new Uint8Array([120, 130, 90, 255]), 1, 1); blank.needsUpdate = true; this.aerial = { uPhoto: { value: blank }, uPhotoOn: { value: 0 }, uPhotoHalf: { value: 90 }, uClose: { value: blank }, uCloseOn: { value: 0 }, uCloseAt: { value: new THREE.Vector3(0, 0, 30) } }; this.blank = blank;
    // sky and light
    this.sky = openSky(); this.scene.add(this.sky);
    this.sun = new THREE.DirectionalLight(0xfff4e6, 3.0); this.sun.castShadow = true; const S = tier === "high" ? 4096 : 2048; this.sun.shadow.mapSize.set(S, S);
    Object.assign(this.sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 900 }); this.sun.shadow.bias = -0.0003; this.sun.shadow.normalBias = 0.05;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xdce9f5, 0x8e8b80, 0.68); this.scene.add(this.hemi);
    this.pmrem = new THREE.PMREMGenerator(r);
    this.roomEnvRT = this.pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.roomEnvRT.texture;
    this.scene.environmentIntensity = 0.45;
    this.skyScene = new THREE.Scene(); this.skySky = openSky(); this.skyScene.add(this.skySky);
    this.skyBounce = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8e8b80 }));
    this.skyBounce.position.y = -20; this.skyScene.add(this.skyBounce);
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
      if (this.needs || this.controls._moved) { this.draw(); this.needs = false; }
    });
    this.controls.addEventListener("change", () => (this.needs = true));
    this.observer = new ResizeObserver(() => this.resize()); this.observer.observe(canvas.parentElement);
  }
  draw() { this.renderer.render(this.scene, this.camera); }
  resize() { const p = this.canvas.parentElement, w = Math.max(200, p.clientWidth), h = Math.max(200, p.clientHeight); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.applyFrame(); this.needs = true; }
  // shift the picture (not the orbit) so the roof sits beside the answer panel: a fraction of the width, to the right
  applyFrame() { const c = this.camera, f = typeof this.frame === "function" ? this.frame() : 0; c.filmOffset = f ? -f * c.aspect * 2 * Math.tan((c.fov * Math.PI) / 360) * c.getFilmWidth() : 0; c.updateProjectionMatrix(); }
  // map (east, north, height) to scene
  toScene(e, n, z) { const s = this.site; return new THREE.Vector3(e - s.e0, z - s.z0, -(n - s.n0)); }
  fromScene(v) { const s = this.site; return { e: v.x + s.e0, n: -v.z + s.n0, z: v.y + s.z0 }; }

  clearSite() {
    for (const g of [this.root, this.look]) for (const o of [...g.children]) { if (o === this.look) continue; g.remove(o); o.traverse((c) => { c.geometry?.dispose?.(); c.customDepthMaterial?.dispose(); if (c.material) (Array.isArray(c.material) ? c.material : [c.material]).forEach((m) => { m.map?.dispose?.(); m.dispose(); }); }); }
    this.pickables = []; this.country = null; this.propertyLines=null; this.clay = null; this.foliageGroup = null; this.panelMesh = this.frameMesh = this.heatMesh = this.railMesh = null;
  }

  /** draw a site. site: from loadSite; plan: { chosen planes (fitted), usable ids, panels[] with .year } */
  setSite(site, plan) {
    this.clearSite(); this.latlon = { lat: site.point.lat, lon: site.point.lon }; this.siteData = site; this.site = { e0: site.point.e, n0: site.point.n, z0: heightAt(site.dem, site.point.e, site.point.n) || site.dem.data.find((v) => v === v) || 0, dsm: site.dsm }; this.plan = plan;
    const t0 = performance.now();
    this.buildGround(site); this.buildBuildings(site, plan); this.buildTrees(site); this.buildPanels(plan.panels); this.buildPaths(site); this.buildProperty(site.property);
    this.stats = { ms: Math.round(performance.now() - t0), trees: this.trees?.length ?? 0, buildings: this.drawnBuildings ?? 0 };
    if (this.clayOn) this.setClay(true);
    const b = plan.bounds || { cx: 0, cz: 0, r: 14, top: 8 }, c = this.toScene(b.e, b.n, b.z);
    const dist = Math.max(30, b.r * (b.r > 22 && this.camera.aspect > 1.1 ? 2.45 : 3.25)), best = plan.planes.filter((p) => p.usable).sort((a, b2) => b2.panels.length - a.panels.length)[0], az = ((best ? best.azimuth : 0) + 22) * Math.PI / 180, dx = Math.sin(az), dz = -Math.cos(az); // the plane faces `az`; the camera stands out in front of it
    // as low as the neighbours allow: the line from the eye to the roof has to clear every measured height on the way
    let rise = 0.4; for (; rise < 1.4; rise += 0.08) { let clear = true; for (let i = 0; i < 40 && clear; i++) { const t = 1 - i / 52, h = heightAt(site.dsm, this.site.e0 + c.x + dx * dist * t, this.site.n0 - c.z - dz * dist * t); if (h === h && h - this.site.z0 > c.y + dist * rise * t - 2.5) clear = false; } if (clear) break; }
    this.controls.target.set(c.x, c.y + b.r * 0.22, c.z); this.camera.position.set(c.x + dx * dist, c.y + dist * rise, c.z + dz * dist); this.controls.update();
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

  /** LINZ's aerial photo of the place, once it has been read: it lies over the ground and the roofs. `close` is a sharper piece, wherever it is centred. */
  setPhoto(photo, close = null) {
    const u = this.aerial, lay = (key, on, p) => {
      if (u[key].value !== this.blank) u[key].value.dispose(); u[key].value = this.blank; u[on].value = 0; if (!p) return;
      const t = new THREE.CanvasTexture(p.canvas); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.renderer.capabilities.getMaxAnisotropy(); u[key].value = t; u[on].value = 1;
    };
    lay("uPhoto", "uPhotoOn", photo); lay("uClose", "uCloseOn", close); if (photo) u.uPhotoHalf.value = photo.half; if (close && this.site) u.uCloseAt.value.set(close.at.e - this.site.e0, -(close.at.n - this.site.n0), close.half); this.needs = true;
  }

  /** the land and streets further out: LINZ's ground heights at 8 m with its aerial photo laid over them, fading into the haze. For the eye only. */
  setCountry(photo, relief) {
    if (this.country) { this.look.remove(this.country); this.country.geometry.dispose(); this.country.material.map.dispose(); this.country.material.dispose(); this.country = null; } if (!photo || !relief || !this.site) return;
    const { n, cell, originE, originN, data } = relief, { e0, n0, z0 } = this.site, H = photo.half, pos = [], uv = [], idx = [], id = new Int32Array(n * n).fill(-1);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const e = originE + i * cell, m = originN - j * cell, seen = data[j * n + i], z = seen === seen ? seen : z0 < 80 ? 0 : NaN, x = e - e0, y = -(m - n0), u = x / (2 * H) + 0.5, v = y / (2 * H) + 0.5; if (z !== z || u < 0 || v < 0 || u > 1 || v > 1) continue;
      id[j * n + i] = pos.length / 3; pos.push(x, z - z0 - 0.3 - 6 * Math.max(0, 1 - Math.hypot(x, y) / (R_DRAW - 24)), y); uv.push(u, v);
    }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = id[j * n + i], b = id[j * n + i + 1], c = id[(j + 1) * n + i], d = id[(j + 1) * n + i + 1]; if (a < 0 || b < 0 || c < 0 || d < 0) continue; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const t = new THREE.CanvasTexture(photo.canvas); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    this.country = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, color: 0xd2d2d2, roughness: 1, metalness: 0 })); this.country.renderOrder = -2; this.look.add(this.country); this.needs = true;
    let low = Infinity; for (let i = 1; i < pos.length; i += 3) if (pos[i] < low) low = pos[i]; if (this.beyond && low < Infinity) this.beyond.position.y = Math.min(this.beyond.position.y, low - 0.5);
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
    const sea = z0 < 80 ? Math.min(z0, 0) : z0; // where the laser met water LINZ gives no height
    const groundAt = (e, n) => { let z = heightAt(dem, e, n); if (z !== z) z = heightAt(dsm, e, n); return z === z ? z : sea; };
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
      Object.assign(sh.uniforms, this.aerial);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aGrd; varying vec3 vG; varying vec3 vW; varying float vUpN;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvG = aGrd; vW = (modelMatrix * vec4(position,1.)).xyz; vUpN = normal.y;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vG; varying vec3 vW; varying float vUpN; float bumpH; float gJoint; float gMica;\n" + NOISE_GLSL + PHOTO_GLSL)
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
          vec4 seen = fromAbove(vW); diffuseColor.rgb = mix(diffuseColor.rgb, seen.rgb * (0.93 + 0.14*fine) * mix(1., vG.z, .7), seen.a);
          float rr = length(vW.xz); diffuseColor.a *= 1.0 - smoothstep(${R_DRAW - 22}.0, ${R_DRAW}.0, rr);
          bumpH = (1.0 - vG.x) * (0.022*fine + 0.012*fine2 + 0.006*blade) + vG.x * (0.006*fine2 + 0.004*gMica - 0.007*gJoint); bumpH *= 1. - .75*seen.a;`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.92, 0.80 - 0.08*gMica + 0.10*gJoint, vG.x);")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + BUMP_GLSL);
    };
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.renderOrder = -1; this.ground = mesh; this.look.add(mesh); this.lookPickables = [mesh]; this.pickables = this.lookPickables;
    // beyond the drawn circle the land carries on as plain grass into the haze: drawn for looks only, never read or summed
    let edge = Infinity; for (let a = 0; a < 48; a++) { const t = (a / 48) * Math.PI * 2, z = groundAt(e0 + Math.cos(t) * (R_DRAW - 20), n0 + Math.sin(t) * (R_DRAW - 20)); if (z < edge) edge = z; }
    const far = new THREE.Mesh(new THREE.RingGeometry(R_DRAW - 30, 2600, 96, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xa9b6b2, roughness: 1, metalness: 0 }));
    far.position.y = (isFinite(edge) ? edge : z0) - z0 - 0.6; far.receiveShadow = true; far.renderOrder = -3; this.look.add(far); this.beyond = far;
  }

  // ---- buildings: LINZ outlines raised to roofs read from the LiDAR surface -------------------------------------------------------------------
  buildBuildings(site, plan) {
    const { dsm, dem } = site, e0 = this.site.e0, n0 = this.site.n0, z0 = this.site.z0, hi = this.tier === "high";
    
    const edge = [], walls = { p: [], n: [], c: [], uv: [], wk: [] }, roofs = { p: [], c: [], d: [], k: [] }, mine = { p: [], c: [], d: [], k: [] };
    let count = 0;
    for (const b of site.buildings) {
      const box = ringsBox(b.rings), cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2; if (Math.hypot(cx - e0, cy - n0) > R_DRAW - 6) continue;
      const isMine = b === site.chosen, rf = isMine ? drawRoof(dsm, b.rings, plan.planes, dsm) : drawRoof(dsm, b.rings), cap = roofCap(dsm, b.rings, rf.planes, rf.grid), seed = typeof b.id === "number" ? b.id : [...String(b.id ?? cx)].reduce((s, ch) => s * 31 + ch.charCodeAt(0), 7) % 100003;
      const wPick = hash(seed + 5), wallKind = wPick < 0.12 ? 0 : wPick < 0.5 ? 1 : 2;
      // the foot of the walls: the lowest ground under the outline, less a little so no wall floats on a slope
      let base = Infinity; for (const r of b.rings) for (const [x, y] of r) { const z = heightAt(dem, x, y); if (z === z && z < base) base = z; } if (!isFinite(base)) base = z0; base -= 0.3;
      const wc = new THREE.Color(WALLS[Math.floor(hash(seed) * WALLS.length)]), rc = new THREE.Color(ROOFS[Math.floor(hash(seed + 1) * ROOFS.length)]), tgt = isMine ? mine : roofs, tiled = hash(seed + 2) < 0.72 ? 0 : 1;
      // the roof as flat faces that meet in straight lines (fold.mjs); it reaches out over the walls, as LINZ's outline is the edge of the roof
      const fold = foldRoof(dsm, b.rings, rf, { gs: isMine ? 0.25 : hi ? 0.5 : 0.75, base, cap });
      for (const { p, face } of fold.tris) {
        const [A, B, C] = p, up = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(up) < 1e-7) continue;
        const g = face ? Math.hypot(face.a, face.b) : 0, dx = g > 0.09 ? face.a / g : 0, dz = g > 0.09 ? -face.b / g : 0, kind = g > 0.09 ? tiled : 2;
        for (const [e, n, z] of up > 0 ? [A, B, C] : [A, C, B]) { tgt.p.push(e - e0, z - z0 + 0.02, -(n - n0)); tgt.c.push(rc.r, rc.g, rc.b); tgt.d.push(dx, dz); tgt.k.push(kind); }
      }
      // along a straight line, the roof's height only turns where one face gives way to the next
      const along = (x1, y1, x2, y2, step) => {
        const L = Math.hypot(x2 - x1, y2 - y1), m = Math.max(1, Math.ceil(L / step)), pt = (t) => { const e = x1 + (x2 - x1) * t, n = y1 + (y2 - y1) * t; return { t, e, n, ...fold.at(e, n) }; }, out = [];
        let from = pt(0), last = from;
        for (let i = 1; i <= m; i++) {
          const q = pt(i / m);
          if (q.face !== last.face) {
            let t = (last.t + q.t) / 2; if (last.face && q.face) { const u = planeZ(last.face, last.e, last.n) - planeZ(q.face, last.e, last.n), v = planeZ(last.face, q.e, q.n) - planeZ(q.face, q.e, q.n); if (u < 0 !== v < 0 && u !== v) t = last.t + (q.t - last.t) * (u / (u - v)); }
            const e = x1 + (x2 - x1) * t, n = y1 + (y2 - y1) * t, lim = (z) => Math.max(base + 0.4, Math.min(cap, z)), za = last.face ? lim(planeZ(last.face, e, n)) : last.z, zb = q.face ? lim(planeZ(q.face, e, n)) : q.z;
            out.push([from, { t, e, n, z: za }]); from = { t, e, n, z: zb };
          }
          last = q;
        }
        out.push([from, last]); return out;
      };
      const SET = 0.42; // how far the walls stand in from the edge of the roof: drawn, not read
      for (const ring of b.rings) {
        const R = ring.slice(0, -1).filter((p, i, a) => Math.hypot(p[0] - a[(i + 1) % a.length][0], p[1] - a[(i + 1) % a.length][1]) > 0.05), m = R.length; if (m < 3) continue;
        const inward = R.map((p, i) => { const q = R[(i + 1) % m], L = Math.hypot(q[0] - p[0], q[1] - p[1]); let x = -(q[1] - p[1]) / L, y = (q[0] - p[0]) / L; if (!inRings((p[0] + q[0]) / 2 + x * 0.05, (p[1] + q[1]) / 2 + y * 0.05, b.rings)) { x = -x; y = -y; } return [x, y]; });
        const inner = R.map((p, i) => { const [ax, ay] = inward[(i + m - 1) % m], [bx, by] = inward[i], d = Math.max(0.45, 1 + ax * bx + ay * by); return [p[0] + ((ax + bx) * SET) / d, p[1] + ((ay + by) * SET) / d]; });
        let u0 = 0;
        for (let i = 0; i < m; i++) {
          const p = R[i], q = R[(i + 1) % m], [ix, iy] = inward[i], ox = -ix, oy = -iy;
          // the edge of the roof: a fascia board with a gutter's shadow line under it
          for (const [f, t] of along(p[0] + ix * 0.03, p[1] + iy * 0.03, q[0] + ix * 0.03, q[1] + iy * 0.03, isMine ? 0.25 : 0.5)) {
            const v = (s, out, dy) => [s.e + ox * out - e0, s.z - z0 + dy, -(s.n + oy * out - n0)], quad = (A, B, C, D) => edge.push(...A, ...B, ...C, ...A, ...C, ...D);
            quad(v(f, 0.03, 0.035), v(t, 0.03, 0.035), v(t, 0.085, 0.03), v(f, 0.085, 0.03)); quad(v(f, 0.085, 0.03), v(t, 0.085, 0.03), v(t, 0.075, -0.17), v(f, 0.075, -0.17)); quad(v(f, 0.075, -0.17), v(t, 0.075, -0.17), v(t, 0.01, -0.18), v(f, 0.01, -0.18));
          }
          const c = inner[i], d = inner[(i + 1) % m]; if ((d[0] - c[0]) * (q[0] - p[0]) + (d[1] - c[1]) * (q[1] - p[1]) <= 0) continue; // a nib too small to stand in from the edge
          const L = Math.hypot(d[0] - c[0], d[1] - c[1]);
          for (const [f, t] of along(c[0], c[1], d[0], d[1], isMine ? 0.25 : 0.5)) {
            const zf = f.z - 0.05, zt = t.z - 0.05, A = [f.e - e0, base - z0, -(f.n - n0)], B = [t.e - e0, base - z0, -(t.n - n0)], C = [t.e - e0, zt - z0, -(t.n - n0)], D = [f.e - e0, zf - z0, -(f.n - n0)], ua = u0 + f.t * L, ub = u0 + t.t * L;
            for (const [P, uu, top] of [[A, ua, zf], [C, ub, zt], [B, ub, zt], [A, ua, zf], [D, ua, zf], [C, ub, zt]]) { walls.p.push(...P); walls.n.push(ox, 0, -oy); walls.c.push(wc.r, wc.g, wc.b); walls.uv.push(uu, base - z0, top - z0); walls.wk.push(wallKind); }
          }
          u0 += L;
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
      const m = new THREE.MeshStandardMaterial({ color: 0xb4b3ac, roughness: 0.55, metalness: 0.05, envMapIntensity: 1.0, side: THREE.DoubleSide });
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
            float fadeSlat = 1.0 - smoothstep(0.018, 0.050, wU);
            float bIdx = floor(vWall.x / 0.135);
            float bx = fract(vWall.x / 0.135);
            float groove = mix(0.84, smoothstep(0.0, 0.09, bx) * (1.0 - smoothstep(0.91, 1.0, bx)), fadeSlat);
            float grain = mix(0.5, fbm3(vec3(vWall.x * 24.0 + bIdx * 3.1, vWy * 1.8, bIdx * 0.7)), fadeSlat);
            float rings = mix(0.5, sin(vWall.x * 48.0 + grain * 6.0) * 0.5 + 0.5, fadeSlat);
            float bTone = (h31(vec3(bIdx, 4.2, 1.7)) - 0.5) * 0.14 * fadeSlat;
            vec3 cedar = mix(vec3(0.42, 0.28, 0.18), vec3(0.56, 0.39, 0.25), grain * 0.7 + rings * 0.3);
            wc = mix(wc * 0.55, cedar, 0.68) * (0.85 + bTone + 0.15 * groove);
            wc *= 0.42 + 0.58 * groove;
            wRough = mix(0.88, 0.66 + 0.16 * (1.0 - rings), groove);
            bumpH = fadeSlat * (groove * (0.012 * grain + 0.006 * rings) - (1.0 - groove) * 0.024);
          } else if (vWKind < 1.5) {
            // Honed architectural lime plaster with formwork grid seams
            float fadeSeam = 1.0 - smoothstep(0.03, 0.10, wU);
            float fineP = mix(.5, vn3(vec3(vWall.x * 16.0, vWy * 16.0, 2.3)), 1.0 - smoothstep(0.012, 0.045, wU));
            float trowel = fbm3(vec3(vWall.x * 3.5, vWy * 3.5, 1.1));
            float sx = abs(fract(vWall.x / 2.4) - 0.5);
            float sy = abs(fract(vWy / 1.2) - 0.5);
            float seam = smoothstep(0.486, 0.498, max(sx, sy)) * fadeSeam;
            wc = wc * (0.90 + 0.14 * trowel + 0.05 * fineP - 0.16 * seam);
            wRough = 0.86;
            bumpH = (0.008 * fineP + 0.006 * trowel - 0.014 * seam) * (1.0 - smoothstep(0.02, 0.08, wU));
          } else {
            // Painted horizontal bevel-back weatherboard
            float fadeBoard = 1.0 - smoothstep(0.022, 0.070, fwidth(vWy));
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
        Object.assign(sh.uniforms, this.aerial);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aDir; attribute float aKind; varying vec2 vDir; varying float vKind; varying vec3 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvDir = aDir; vKind = aKind; vW = (modelMatrix * vec4(position,1.)).xyz;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vDir; varying float vKind; varying vec3 vW; float rSlope; float kTile; float kFlat; float kIron; float rNoise;\n" + NOISE_GLSL + PHOTO_GLSL)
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
            vec4 seen = fromAbove(vW); rc = mix(rc, seen.rgb * (0.96 + 0.08*rNoise) * (1. + kIron*.05*corr*fadeC), seen.a);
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
    this.foliageGroup = drawCanopy(trees, hi, this.siteData.point, this.toScene.bind(this), this.aerial);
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
      g.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: colr, size: 4 * this.renderer.getPixelRatio(), sizeAttenuation: false, fog: false })));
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
    const k = Math.max(0, Math.min(1, p.elevation / 12)), warm = new THREE.Color(0xff9a52).lerp(new THREE.Color(0xfff9f1), Math.min(1, p.elevation / 30));
    this.sun.color.copy(warm); this.sun.intensity = up ? 5.4 * Math.pow(k, 0.6) : 0; this.sun.castShadow = up && k > 0.01;
    for (const s of [this.sky, this.skySky]) s.material.uniforms.uSun.value.copy(dir);
    const dusk = Math.max(0, Math.min(1, (p.elevation + 6) / 12)); this.renderer.toneMappingExposure = 0.34 + 0.50 * dusk; this.hemi.intensity = 0.14 + 0.34 * dusk;
    haze(dir.y, this.scene.fog.color);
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
