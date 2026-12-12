// Derives showcase/world/house-kit.js from the homepage's real house scene, agency-home/hero/scene.js.
// The scene's builders (planting engine, species, meadow, grass, moss, pool, pavilion, set-out, assembly, interior,
// fireplace, Franklin, yacht, launch) run unchanged. The patches below only hand it the showcase's renderer, scene and
// camera, take the showcase's time-of-day rig instead of the mood buttons, and drop its own camera path, loop and DOM.
// Every patch must match exactly once, so a change to scene.js that breaks one fails here instead of on the page.
//   node agency-home/showcase/tools/derive-house.mjs          (writes the file)
//   node agency-home/showcase/tools/derive-house.mjs --check  (fails if the committed file is out of date)
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const SRC = new URL('../../hero/scene.js', import.meta.url), OUT = new URL('../world/house-kit.js', import.meta.url);
const src = readFileSync(SRC, 'utf8');

// [find, replace]: exact text, must occur once.  [[from, to], replace]: the block from `from` through `to` (inclusive).
const PATCHES = [
  // The imported Gulf mesh has open edges suspended above the horizon from
  // the approach camera. Use the three continuous procedural ridges here.
  [["  // Real Hauraki Gulf Distant Landforms", "    scene.add(land);\n  }).catch(() => {});"], ""],
  // paths: the kit lives in /showcase/world/, so its imports are made absolute (same module instances as the page's)
  ["import * as THREE from '../pavilion/vendor/three.webgpu.min.js';", "import * as THREE from '/pavilion/vendor/three.webgpu.min.js';"],
  ["import { GLTFLoader } from '../pavilion/vendor/GLTFLoader.js';", "import { GLTFLoader } from '/pavilion/vendor/GLTFLoader.js';"],
  ["import { HDRLoader } from '../pavilion/vendor/HDRLoader.js';", "import { HDRLoader } from '/pavilion/vendor/HDRLoader.js';"],
  ["import { RoundedBoxGeometry } from '../pavilion/vendor/RoundedBoxGeometry.js';", "import { RoundedBoxGeometry } from '/pavilion/vendor/RoundedBoxGeometry.js';"],
  [/import \{ buildPhotorealAquarium \} from '\.\/aquarium\.js(\?v=[\w]+)?';/, "import { buildPhotorealAquarium } from '/hero/aquarium.js?v=20261209a';"],
  [/import \{ buildManuFlock \} from '\.\/tui-manu\.js(\?v=[\w]+)?';/, "import { buildManuFlock } from '/hero/tui-manu.js?v=20261209b';"],
  [/import \{ buildMeadow \} from '\.\/meadow\.js(\?v=[\w]+)?';/, "import { buildMeadow } from '/hero/meadow.js?v=20261207e';"],
  // the journey layout (garden approach, set-out, assembly) is the one the showcase walks through
  ["const EMBED = new URLSearchParams(location.search).get('embed') === 'journey';", "const EMBED = true;"],
  // the host owns renderer, scene, camera and the canvas; the house world goes into its own group so it can be hidden
  ["async function boot() {", "export async function boot(HOST) {"],
  ["  const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 820;", "  const isMobile = HOST.isMobile;"],
  ["  const canvas = document.getElementById('stage-canvas');", "  const canvas = HOST.eventTarget;   // detached: the scene's hover and click picking stays off on the homepage"],
  [["  const renderer = new THREE.WebGPURenderer(", "  await renderer.init();\n"], "  const renderer = HOST.renderer;\n"],
  [["  const scene = new THREE.Scene();\n", "  scene.fog = new THREE.FogExp2(EMBED ? 0xdecbb5 : 0xdccfc0, EMBED ? 0.0011 : 0.0020);\n"], "  const scene = HOST.root;\n"],
  ["  const camera = new THREE.PerspectiveCamera(isPortrait() ? 48 : 38, window.innerWidth / window.innerHeight, 0.05, 420);", "  const camera = HOST.camera;"],
  // the rig reads the scene's own three moods as the base of its seven keys
  ["  const initMoodParam = new URLSearchParams(location.search).get('mood');", "  if (HOST.onMoods) HOST.onMoods(MOODS);\n  const initMoodParam = null;"],
  ["        scene.environment = hdr;\n        scene.environmentIntensity = 0.94;\n        if (scene.environmentRotation) scene.environmentRotation.y = 0.52;",
   "        HOST.scene.environment = hdr;\n        HOST.scene.environmentIntensity = 0.94;\n        if (HOST.scene.environmentRotation) HOST.scene.environmentRotation.y = 0.52;"],
  // distant ridges and the gulf's landforms follow the rig's light and haze (they were tuned for one golden afternoon)
  ["    const hazeTop = EMBED ? vec3(0.54, 0.66, 0.78) : vec3(0.80, 0.82, 0.84);", "    const hazeTop = hazeColU.mul(vec3(0.68, 0.76, 0.84));"],
  ["        const lit = bush.mul(smoothstep(0.0, 1.0, g2.y).mul(0.55).add(0.72));", "        const lit = bush.mul(smoothstep(0.0, 1.0, g2.y).mul(0.55).add(0.72)).mul(HOST.rig.u.day.mul(0.85).add(0.15));"],
  // the wall tank is the live in-scene aquarium (hero/aquarium.js), not the still the r12 page handed over from
  ["    if (EMBED) {\n      // journey: the wall tank shows a still", "    if (false) {\n      // journey: the wall tank shows a still"],
  // tūī over the garden when the host asks for them (off by default, as in the r12 journey)
  ["    if (!EMBED) flock = buildManuFlock(perchPoint);", "    if (HOST.birds) flock = buildManuFlock(perchPoint);"],
  // the yacht exposes its finishes so the configurator beat can dress it
  ["  return {\n    root,\n    setDusk: (duskAmt) => {", "  return {\n    root, materials: { hullPearl, hullNavy, champagneAccent, carbonMat, teakMat, glassTinted },\n    setDusk: (duskAmt) => {"],
  // the host resizes; its camera is the only camera
  ["  window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.fov = isPortrait() ? 48 : 38; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });", ""],
  // compile the whole house from the build vantage with a private camera (the host keeps drawing its own view meanwhile)
  [["    const cp = camera.position.clone(), cq = camera.quaternion.clone();\n", "    camera.position.copy(cp); camera.quaternion.copy(cq); camera.updateMatrixWorld();\n"],
   "    const cc = camera.clone(); cc.aspect = 1.6; cc.updateProjectionMatrix();\n    cc.position.set(11.5, 7.4, 15.5); cc.lookAt(-1.0, 0.9, -1.2); cc.updateMatrixWorld();\n    try { await renderer.compileAsync(HOST.scene, cc); } catch { /* falls back to preparing each piece on first sight */ }\n    for (const [o, v] of was) o.visible = v;\n"],
  // species geometry is built ahead, one species per chunk, instead of all at once inside the planting engine
  ["const LAB_ORIGIN = 'https://' + 'lab.assembl.co.nz';", "const LAB_ORIGIN = 'https://' + 'lab.assembl.co.nz';\nconst SPECIES_CACHE = new Map();   // showcase: species built ahead in chunks"],
  ["      const built = buildSpeciesGeometry(plant);", "      const built = SPECIES_CACHE.get(plant.id) || buildSpeciesGeometry(plant);"],
  ["  const planting = new CoastalPlantingEngine(gardenGroup, groundHeight, sunDir, barkTex, barkNorm, !isMobile);", "  for (const plant of Object.values(NZ_NATIVE_SPECIES)) { SPECIES_CACHE.set(plant.id, buildSpeciesGeometry(plant)); await HOST.yield('species ' + plant.id); }\n  const planting = new CoastalPlantingEngine(gardenGroup, groundHeight, sunDir, barkTex, barkNorm, !isMobile);"],
  // the house is compiled a group at a time (each call only prepares what is visible), not in one long call
  ["    try { await renderer.compileAsync(HOST.scene, cc); } catch { /* falls back to preparing each piece on first sight */ }", "    const parts = [archBaseGroup, archWallsGroup, archGlassGroup, archRoofGroup, archInteriorGroup];\n    for (let k = -2; k < parts.length; k++) {\n      parts.forEach((g, j) => { g.visible = j === k; }); gardenGroup.visible = k === -1;\n      try { await renderer.compileAsync(HOST.scene, cc); } catch { /* falls back to preparing each piece on first sight */ }\n      await HOST.yield('compile ' + k);\n    }\n    parts.forEach((g) => { g.visible = true; }); gardenGroup.visible = true;"],
  // hand the host what it drives, then give it the per-frame update instead of an animation loop
  ["  renderer.setAnimationLoop(() => {", "  HOST.expose({ yacht, rideBoat, rideWater, gardenGroup, planting, pav, archBaseGroup, archWallsGroup, archGlassGroup, archRoofGroup, archInteriorGroup, groundHeight, headland, ocean, sunLight, hemiLight, rimLight, setout, floorPlan, BUILD_T, ensureAquariumLoaded, ensureFranklinLoaded, sunVec, duskU, skyHorizU, skyMidU, skyZenithU, hazeColU, cloudWarmU, cloudShadowU });\n  HOST.setUpdate(() => {"],
  ["    if ((document.hidden && firstFramePainted) || (EMBED ? (embedPaused && firstFramePainted) : window.scrollY > window.innerHeight * 5.2)) return;\n", ""],
  [["    const M = MOODS[targetMood] || MOODS.golden;\n", "    curMood.dusk += (M.dusk - curMood.dusk) * ml;\n"], "    HOST.rig.fill(curMood);\n"],
  ["    if (scene.fog) scene.fog.color.copy(curMood.fog);\n    renderer.toneMappingExposure = curMood.exp;\n", ""],
  [["    smoothScroll += (targetScroll - smoothScroll) * (EMBED ?", "    if (EMBED && Math.abs(targetScroll - smoothScroll) < 0.0004) smoothScroll = targetScroll;\n"], "    smoothScroll = HOST.houseS;\n"],
  [["    camPath.getPointAt(smoothScroll, camPos); lookPath.getPointAt(smoothScroll, lookPos);\n", "    camera.position.copy(camPos); camera.lookAt(lookPos);\n"], ""],
  ["    renderer.render(scene, camera);\n    if (!firstFramePainted) {", "    if (!firstFramePainted) {"],
  ["\nboot();\n", "\n"],
  // the garden arrival (showcase/world/garden-arrival.js): the garden ground follows the arrival's landform (a soft shore
  // instead of the straight drop into the water), the headland ducks under the arrival's ground mesh from z 11, and its
  // colour turns into the arrival's garden colour there so the two grounds meet unseen; finer rows so z 11 is one of them
  ["  const groundHeight = (x, z) => {", "  const groundHeight = (x, z) => (HOST.ground ? HOST.ground(x, z, groundHeight0(x, z)) : groundHeight0(x, z));\n  const groundHeight0 = (x, z) => {"],
  ["  const hGeo = new THREE.PlaneGeometry(84, 72, 112, 96); hGeo.rotateX(-Math.PI / 2);", "  const hGeo = new THREE.PlaneGeometry(84, 72, 112, HOST.headRows || 96); hGeo.rotateX(-Math.PI / 2);"],
  ["    hp.setXYZ(i, gx, groundHeight(gx, gz), gz);", "    hp.setXYZ(i, gx, HOST.headY ? HOST.headY(gx, gz, groundHeight(gx, gz)) : groundHeight(gx, gz), gz);"],
  ["    const wetEdge = smoothstep(float(-4.8), float(-2.8), wp.y);\n    return mix(vec3(0.36, 0.39, 0.36), landCol, wetEdge);",
   "    const wetEdge = smoothstep(float(-4.8), float(-2.8), wp.y);\n    if (HOST.groundColor) return HOST.groundColor(mix(vec3(0.36, 0.39, 0.36), landCol, wetEdge), wp, nW);\n    return mix(vec3(0.36, 0.39, 0.36), landCol, wetEdge);"],
  // the shore boulders and the stone stepping pads stood on the old flat lawn; the arrival has a beach and a mown path
  ["    for (const [bx, bz, sx, sy, sz, ry] of [[-2.6, 27.6", "    if (!HOST.garden) for (const [bx, bz, sx, sy, sz, ry] of [[-2.6, 27.6"],
  ["    for (let z = 25.2; z >= 9.6; z -= 1.35) {", "    if (!HOST.garden) for (let z = 25.2; z >= 9.6; z -= 1.35) {"],
  ["  if (EMBED) { for (let z = 25.2; z >= 9.6; z -= 1.35) stepPads.push", "  if (EMBED && !HOST.garden) { for (let z = 25.2; z >= 9.6; z -= 1.35) stepPads.push"],
  // the dahlia and cosmos meadow stays by the house; the garden down to the water is native planting (the sandbox's)
  ["      keep: (x, z) => !(x > -8.0", "      keep: (x, z) => !(HOST.garden && z > 8.6) && !(x > -8.0"],
  // the mown path runs on to the landing, and the lawn tufts keep off the sand
  ["const SPECIES_CACHE = new Map();   // showcase: species built ahead in chunks", "const SPECIES_CACHE = new Map();   // showcase: species built ahead in chunks\nlet PATH_Z = 20.0;   // showcase: how far the lawn path's tufts run from z 7.4"],
  ["  const isMobile = HOST.isMobile;", "  const isMobile = HOST.isMobile;\n  if (HOST.garden) PATH_Z = HOST.garden.pathZ;"],
  ["    const z = 7.4 + rand() * 20.0;", "    const z = 7.4 + rand() * PATH_Z;"],
  // the four lone outcrops by the house (and their moss) stood on open lawn; the garden is planted to the water now
  ["  for (const [rx, rz, sx, sy, sz, rot] of [[7.2, 4.9,", "  if (!HOST.garden) for (const [rx, rz, sx, sy, sz, rot] of [[7.2, 4.9,"],
  ["  buildCushionMoss(gardenGroup, groundHeight, [[7.2, 4.9, 1.5, 30]", "  buildCushionMoss(gardenGroup, groundHeight, HOST.garden ? [] : [[7.2, 4.9, 1.5, 30]"],
  ["    if (z > 9.5 && !EMBED) return true;", "    if (z > 9.5 && !EMBED) return true;\n    if (HOST.garden && HOST.garden.noGrass(x, z)) return true;"],
];

// Patches applied after the hand edits (showcase performance pass, 12 Dec 2026): [find, replace], exact, once each.
const LATE = [
  // the sky light (HDRI) is loaded before the page reveals, not 1.2 s after the house: setting scene.environment
  // late changed every lit material's shader mid-scroll (a full recompile of the house world). The host awaits envReady.
  ["  if (!isMobile) {\n    setTimeout(() => {\n      new HDRLoader().loadAsync(ASSET_BASE + 'kloofendal_38d_partly_cloudy_puresky.hdr').then((hdr) => {",
   "  HOST.envReady = isMobile ? Promise.resolve() : new Promise((done) => {\n    {\n      new HDRLoader().loadAsync(ASSET_BASE + 'kloofendal_38d_partly_cloudy_puresky.hdr').then((hdr) => {"],
  ["        if (HOST.scene.environmentRotation) HOST.scene.environmentRotation.y = 0.52;\n      }).catch(() => {});\n    }, 1200);\n  }\n",
   "        if (HOST.scene.environmentRotation) HOST.scene.environmentRotation.y = 0.52;\n      }).catch(() => {}).then(done);\n    }\n  });\n"],
  // Franklin and the wall aquarium hand back a promise, so the host loads (and compiles) them behind its loader instead
  // of on first approach (the aquarium also brings two lights: adding a light mid-scroll recompiles every lit material)
  ["    if (franklinLoading) return;\n    franklinLoading = true;\n    gltfLoader.loadAsync(ASSET_BASE + 'living-room-dog.glb').then((dogGltf) => {",
   "    if (franklinLoading) return franklinLoading;\n    franklinLoading = gltfLoader.loadAsync(ASSET_BASE + 'living-room-dog.glb').then((dogGltf) => {"],
  ["      franklinGroup = dog; franklinBaseScale = dScale;\n    }).catch(() => {});\n  };",
   "      franklinGroup = dog; franklinBaseScale = dScale;\n    }).catch(() => {});\n    return franklinLoading;\n  };"],
  ["    if (aquariumLoading) return;\n    aquariumLoading = true;", "    if (aquariumLoading) return aquariumLoading;\n    aquariumLoading = true;"],
  ["    buildPhotorealAquarium(archWallsGroup, new THREE.Vector3(-1.65, 1.62, -6.04)).then((aq) => {",
   "    return (aquariumLoading = buildPhotorealAquarium(archWallsGroup, new THREE.Vector3(-1.65, 1.62, -6.04)).then((aq) => {"],
  ["    }).catch((e) => console.warn('Aquarium load:', e));\n  };", "    }).catch((e) => console.warn('Aquarium load:', e)));\n  };"],
];

let out = src, n = 0;
for (const [find, replace] of PATCHES) {
  n++;
  if (Array.isArray(find)) {
    const [from, to] = find, a = out.indexOf(from), a2 = out.indexOf(from, a + 1);
    if (a < 0 || a2 >= 0) throw new Error(`patch ${n}: block start found ${a < 0 ? 0 : 2}+ times: ${from.slice(0, 80)}`);
    const b = out.indexOf(to, a);
    if (b < 0) throw new Error(`patch ${n}: block end not found: ${to.slice(0, 80)}`);
    out = out.slice(0, a) + replace + out.slice(b + to.length);
  } else if (find instanceof RegExp) {
    const m = out.match(new RegExp(find.source, 'g'));
    if (!m || m.length !== 1) throw new Error(`patch ${n}: regex matched ${m ? m.length : 0} times: ${find}`);
    out = out.replace(find, replace);
  } else {
    const a = out.indexOf(find), a2 = out.indexOf(find, a + 1);
    if (a < 0 || a2 >= 0) throw new Error(`patch ${n}: found ${a < 0 ? 0 : '2+'} times: ${find.slice(0, 80)}`);
    out = out.slice(0, a) + replace + out.slice(a + find.length);
  }
}
// Split the build into chunks: the host yields to the browser between the scene's sections, so the cave keeps drawing
// while the house is built (no single long task). Yields go before each top-level section of boot().
{
  const a = out.indexOf('export async function boot(HOST) {'), b = out.indexOf('  HOST.setUpdate(() => {');
  if (a < 0 || b < 0) throw new Error('yield pass: boot() bounds not found');
  const marks = [/^  \/\/ === /, /^  const planting = new CoastalPlantingEngine/, /^  planting\.syncInstances\(\);/, /^  buildFineGrassField\(/, /^  if \(EMBED\) \{$/, /^  const updateOutdoorFire/, /^  buildCushionMoss\(/];
  let n = 0;
  const body = out.slice(a, b).split('\n').map((line, i) => {
    if (i === 0 || !marks.some((m) => m.test(line))) return line;
    n++; return `  await HOST.yield(${JSON.stringify(line.trim().slice(0, 48))});\n` + line;
  }).join('\n');
  if (n < 12) throw new Error(`yield pass: only ${n} section marks found`);
  out = out.slice(0, a) + body + out.slice(b);
  PATCHES.push(['(yield pass)', `${n} yields`]);
}
// Edits made by hand to house-kit.js on main (9 to 11 Dec 2026: fireplace, dusk mood, Hauraki Gulf headlands, interior
// details, no compile loop), kept as exact [find, replace] pairs so the file can be derived again and --check means
// something. Each must match exactly once, like the patches above. (Generated once from the committed file, 12 Dec 2026.)
if (!process.argv.includes('--no-hand')) {
  const HAND = JSON.parse(readFileSync(new URL('./house-kit-hand-edits.json', import.meta.url), 'utf8'));
  HAND.forEach(([find, replace], i) => {
    const a = out.indexOf(find), a2 = out.indexOf(find, a + 1);
    if (a < 0 || a2 >= 0) throw new Error(`hand edit ${i + 1}: found ${a < 0 ? 0 : '2+'} times: ${find.slice(0, 80)}`);
    out = out.slice(0, a) + replace + out.slice(a + find.length);
  });
  PATCHES.push(['(hand edits)', `${HAND.length} edits`]);
}
for (const [find, replace] of LATE) {
  const a = out.indexOf(find), a2 = out.indexOf(find, a + 1);
  if (a < 0 || a2 >= 0) throw new Error(`late patch: found ${a < 0 ? 0 : '2+'} times: ${find.slice(0, 80)}`);
  out = out.slice(0, a) + replace + out.slice(a + find.length);
  PATCHES.push([find, replace]);
}
const sha = createHash('sha256').update(src).digest('hex').slice(0, 16);
const header = `// GENERATED from agency-home/hero/scene.js (sha256 ${sha}) by agency-home/showcase/tools/derive-house.mjs.\n// Do not edit by hand: change scene.js or the patch list, then re-run the script. ${PATCHES.length} patches.\n`;
out = header + out;
if (process.argv.includes('--check')) {
  const cur = readFileSync(OUT, 'utf8');
  if (cur !== out) { console.error('house-kit.js is out of date with hero/scene.js: run node agency-home/showcase/tools/derive-house.mjs'); process.exit(1); }
  console.log('house-kit.js matches hero/scene.js');
} else {
  writeFileSync(OUT, out);
  console.log(`wrote ${OUT.pathname} (${PATCHES.length} patches, ${out.length} bytes)`);
}
