// assembl configure / car: our own grand tourer, built with the shared configurator kit.
// The shape is computed in build/car.py (no traced, scanned or bought geometry) and exported to car.glb. The wheel-arch
// openings, the front intake and the metallic flake are drawn per pixel here, so their edges stay sharp at any zoom.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { createConfigurator, contactShadow, dissolveTo, flyTo, tween } from '../../shared/configurator/index.js';
import { createCabin } from './cabin.js';
import { PAINTS, WHEELS, RIMS, CALIPERS, FINISHES, ROOFLINES, SETTINGS, LEATHERS, INLAYS, MODES, AXLES, byValue, wheelbase, schema } from './options.js';

const phone = () => matchMedia('(max-width: 760px)').matches;
const fmt = (n, d = 2) => n.toLocaleString('en-NZ', { minimumFractionDigits: d, maximumFractionDigits: d });

// ---- light ----------------------------------------------------------------------------------------------------------
const SETS = {
  day: {
    env: 1.0, exposure: 0.98, sun: 0.9, shadow: 0.12, contact: 1.0, mirror: 0.09, pool: 0.0,
    sky: 'radial-gradient(120% 80% at 50% 30%, #FFFDFB 0%, #F6F2ED 46%, #E9E2DB 74%, #DDD4CC 100%)', stops: ['#FFFDFB', '#F6F2ED', '#E9E2DB', '#DDD4CC'],
  },
  night: {
    env: 1.0, exposure: 1.05, sun: 0.0, shadow: 0.0, contact: 0.0, mirror: 0.5, pool: 1.0,
    sky: 'radial-gradient(90% 60% at 50% 62%, #2B2120 0%, #171213 48%, #0B090A 100%)', stops: ['#0B090A', '#171213', '#2B2120', '#0F0C0D'],
  },
};

/** the studio as a reflection: long softboxes with feathered edges, and a dark band at the horizon that draws the shoulder line */
function studio(renderer, night) {
  const env = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uNight: { value: night ? 1 : 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 vP; uniform float uNight;
      float box(vec2 p, vec2 c, vec2 h, float f){ vec2 d = abs(p - c) - h; return smoothstep(f, -f, max(d.x, d.y)); }
      void main(){
        vec3 d = normalize(vP); vec3 col;
        vec3 warm = vec3(1.0, 0.965, 0.93);
        float up = max(d.y, 0.001);
        vec2 ceil = d.xz / up;                        // where this ray meets a ceiling one unit up
        float az = atan(d.z, d.x);
        if (uNight > 0.5) {
          col = vec3(0.004);
          if (d.y > 0.0) {
            col += warm * 7.0 * box(ceil, vec2(0.0, 0.0), vec2(1.9, 0.52), 0.05);       // one long softbox overhead
            col += warm * 0.9 * box(ceil, vec2(0.0, 1.75), vec2(2.2, 0.10), 0.03);
            col += warm * 0.9 * box(ceil, vec2(0.0, -1.75), vec2(2.2, 0.10), 0.03);
          }
          float s = smoothstep(0.17, 0.20, d.y) * smoothstep(0.33, 0.29, d.y);
          col += warm * 2.6 * s * (smoothstep(0.75, 0.62, abs(abs(az) - 1.5708)));      // a strip down each side
          col += vec3(1.0, 0.80, 0.72) * 0.55 * smoothstep(-0.02, -0.28, d.y) * 0.12;
        } else {
          float wall = mix(0.34, 0.98, smoothstep(0.06, 0.55, d.y));
          col = vec3(0.98, 0.965, 0.95) * wall;
          if (d.y > 0.0) {
            col += warm * 3.4 * box(ceil, vec2(0.0, 0.0), vec2(1.9, 0.55), 0.06);
            col *= 1.0 - 0.82 * box(ceil, vec2(0.0, 0.0), vec2(2.5, 1.00), 0.10) * (1.0 - box(ceil, vec2(0.0, 0.0), vec2(1.95, 0.60), 0.06));
          }
          float band = smoothstep(-0.06, 0.0, d.y) * smoothstep(0.20, 0.10, d.y);        // dark cards at the horizon
          col = mix(col, vec3(0.085, 0.078, 0.075), 0.92 * band);
          col = mix(col, vec3(0.62, 0.59, 0.56), smoothstep(-0.02, -0.12, d.y));         // pale floor
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 64, 40), mat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(env, 0, 0.1, 100, { size: phone() ? 256 : 512 }).texture;
  pmrem.dispose(); mat.dispose();
  return tex;
}

// ---- paint ----------------------------------------------------------------------------------------------------------
const PAINT_GLSL = `
varying vec3 vCar;
uniform float uFlake;
float carHash(vec3 p){ p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
vec3 carHash3(vec3 p){ return vec3(carHash(p), carHash(p + 17.1), carHash(p + 41.7)) - 0.5; }`;
/** cuts the arches and paints the mouth on the body; adds the flake to every painted part. The car stands at the origin, so world space is car space. */
function dressPaint(m, { body = false, flake = 0 } = {}) {
  const u = { uFlake: { value: flake } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCar;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvCar = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PAINT_GLSL);
    if (body) {
      s.fragmentShader = s.fragmentShader
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  { vec2 a = vec2(vCar.x - ${AXLES.front.toFixed(3)}, vCar.y - ${AXLES.height}), b = vec2(vCar.x - (${AXLES.rear.toFixed(3)}), vCar.y - ${AXLES.height});
    if (abs(vCar.z) > 0.45 && min(length(a), length(b)) < 0.392) discard; }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
  float carMouth = 0.0;
  { vec2 p = vec2(vCar.z / 0.66, (vCar.y - 0.292) / 0.078), q = vec2(vCar.z / 0.60, (vCar.y - 0.300) / 0.105);
    p *= p; q *= q; float f = p.x * p.x + p.y * p.y, r = q.x * q.x + q.y * q.y; float e = max(fwidth(f), 1e-4) * 0.75, g = max(fwidth(r), 1e-4) * 0.75;
    carMouth = max((1.0 - smoothstep(1.0 - e, 1.0 + e, f)) * step(1.6, vCar.x), (1.0 - smoothstep(1.0 - g, 1.0 + g, r)) * step(1.6, -vCar.x)); }
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004), carMouth);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.6, carMouth);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor *= 1.0 - carMouth;')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  material.clearcoat *= 1.0 - carMouth; material.specularF90 *= 1.0 - 0.7 * carMouth;');
    }
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'if (!gl_FrontFacing) outgoingLight = vec3(0.0);\n#include <opaque_fragment>');
    // flake: tiny tilted mirrors in the base coat; the clear coat above keeps the smooth normal. Fades before it can shimmer.
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { float px = length(fwidth(vCar)); float k = uFlake * smoothstep(0.0035, 0.0006, px);
    if (k > 0.001) normal = normalize(normal + carHash3(floor(vCar * 1400.0)) * 0.085 * k); }`);
  };
  m.customProgramCacheKey = () => 'car-paint' + (body ? '-body' : '');
  return m;
}

/** contact shading traced into the model's vertex colours: darkens the base through three's own path, and the clear coat here */
function shade(m) {
  m.vertexColors = true; const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) { prev.call(this, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n  material.clearcoat *= mix(0.2, 1.0, vColor.r);\n#endif'); };
  m.customProgramCacheKey = function () { return key.call(this) + '|shade'; };
  return m;
}

async function setup({ stage, values }) {
  const { renderer, scene, controls } = stage;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  controls.minDistance = 1.3; controls.maxDistance = 34; controls.maxPolarAngle = Math.PI * 0.492;

  const envs = { day: studio(renderer, false), night: studio(renderer, true) };
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(new URL('./car.glb', import.meta.url).href);
  const part = {};
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => { if (o.isMesh) part[o.name] = o; });

  // ---- materials that never change ----
  const std = (o) => shade(new THREE.MeshPhysicalMaterial(o));
  const fixed = {
    rubber: std({ color: '#161617', roughness: 0.78, specularIntensity: 0.35 }),
    disc: std({ color: '#4a4a4d', metalness: 1, roughness: 0.42 }),
    dark: std({ color: '#1a1a1c', metalness: 0.4, roughness: 0.45 }),
    black: new THREE.MeshBasicMaterial({ color: '#020202', side: THREE.DoubleSide }),
    trim: std({ color: '#0b0b0c', roughness: 0.3, clearcoat: 0.5 }),
    steel: std({ color: '#c3c4c6', metalness: 1, roughness: 0.22 }),
    steel2: std({ color: '#77706e', metalness: 1, roughness: 0.28 }),
    chrome: std({ color: '#d8d0cb', metalness: 1, roughness: 0.12 }),
    rose: std({ color: '#d9a08f', metalness: 1, roughness: 0.18 }),
    glass: std({ color: '#050506', roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0, specularIntensity: 1, side: THREE.DoubleSide }),
  };
  const headMat = new THREE.MeshBasicMaterial({ toneMapped: false }), tailMat = new THREE.MeshBasicMaterial({ toneMapped: false });

  const LAMP = { head: new THREE.Color('#fff6ea'), headOff: new THREE.Color('#5c5a58'), tail: new THREE.Color('#ff2414'), tailOff: new THREE.Color('#3a0806') };

  const cache = new Map();
  const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
  function paintMat(v, body) {
    return memo(`${v.paint}:${v.finish}:${body}`, () => {
      const p = byValue(PAINTS, v.paint), satin = v.finish === 'satin';
      return shade(dressPaint(new THREE.MeshPhysicalMaterial({
        color: p.color, metalness: p.metal, roughness: satin ? 0.46 : 0.3 + 0.12 * (1 - p.metal), side: body ? THREE.DoubleSide : THREE.FrontSide,
        clearcoat: satin ? 0.28 : 1, clearcoatRoughness: satin ? 0.42 : 0.012,
      }), { body, flake: satin ? p.flake * 0.4 : p.flake }));
    });
  }
  const roofMat = (v) => v.roof === 'paint' ? paintMat(v, false) : v.roof === 'black' ? memo('roof-black', () => std({ color: '#070708', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.01 }))
    : memo('roof-alloy', () => std({ color: '#c9c7c4', metalness: 1, roughness: 0.26, anisotropy: 0.8 }));
  const rimMat = (v) => memo('rim-' + v.rim, () => { const r = byValue(RIMS, v.rim); return std({ color: r.color, metalness: 1, roughness: r.rough, clearcoat: 0.5, clearcoatRoughness: 0.08 }); });
  const calMat = (v) => memo('cal-' + v.caliper, () => std({ color: byValue(CALIPERS, v.caliper).color, metalness: 0.25, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.04 }));

  // ---- the car ----
  const car = new THREE.Group(); scene.add(car);
  const add = (name, mat, parent = car) => { const m = part[name]; if (!m) throw new Error('car.glb is missing ' + name); m.material = mat; m.castShadow = true; parent.add(m); return m; };
  const body = add('car__body', paintMat(values, true)), small = add('car__paint2', paintMat(values, false)), arch = add('car__arch', roofMat(values));
  for (const k of ['black', 'trim', 'chrome', 'steel2', 'glass']) add('car__' + k, fixed[k]);
  add('car__front', headMat); add('car__tail', tailMat);
  body.receiveShadow = true;

  // four corners share one set of wheel geometry; the right-hand side is mirrored
  const corners = [], rims = [], cals = [], designs = { twin: [], five: [], aero: [] };
  for (const [x, track] of [[AXLES.front, AXLES.trackFront], [AXLES.rear, AXLES.trackRear]]) {
    for (const side of [1, -1]) {
      const hub = new THREE.Group(); hub.position.set(x, AXLES.height, -track * side); hub.scale.z = side; car.add(hub);
      const spin = new THREE.Group(); hub.add(spin);
      const put = (name, mat, to) => { const s = part[name], m = new THREE.Mesh(s.geometry, mat); m.applyMatrix4(s.matrixWorld0 ||= s.matrixWorld.clone()); m.castShadow = true; to.add(m); return m; };
      put('tyreset__rubber', fixed.rubber, spin); put('brakedisc__disc', fixed.disc, spin); put('brakedisc__dark', fixed.dark, spin); put('brakedisc__black', fixed.black, spin);
      cals.push(put('brakecaliper__caliper', calMat(values), hub)); put('brakecaliper__black', fixed.black, hub);
      for (const d of Object.keys(designs)) {
        const g = new THREE.Group(); spin.add(g); designs[d].push(g);
        rims.push(put(`wheel_${d}__rim`, rimMat(values), g)); put(`wheel_${d}__rose`, fixed.rose, g);
        for (const k of ['dark', 'steel']) if (part[`wheel_${d}__${k}`]) put(`wheel_${d}__${k}`, fixed[k], g);
        g.visible = d === values.wheel;
      }
      const cap = new THREE.Mesh(new THREE.CircleGeometry(0.262, 48), fixed.black); cap.position.z = 0.127; hub.add(cap); // closes the back, so the floor never mirrors a bare rim
      corners.push({ hub, spin, side });
    }
  }
  const size = new THREE.Box3().setFromObject(body).union(new THREE.Box3().setFromObject(arch)).getSize(new THREE.Vector3());

  // ---- floor: a soft mirror that fades away from the car, a contact shadow, and light spilling from the lamps ----
  const mirror = new Reflector(new THREE.PlaneGeometry(13, 8), {
    textureWidth: phone() ? 512 : 1024, textureHeight: phone() ? 512 : 1024, clipBias: 0.001, multisample: phone() ? 0 : 4,
    shader: {
      name: 'CarFloor',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uAmount: { value: 0.2 } },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv = textureMatrix * vec4(position, 1.0); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uAmount; varying vec4 vUv; varying vec3 vW;
        void main(){
          vec2 uv = vUv.xy / vUv.w; vec4 c = vec4(0.0); float w = 0.0;
          float away = max(0.0, abs(vW.z) - 0.85) + max(0.0, abs(vW.x) - 2.2);
          float r = 0.0016 + 0.006 * smoothstep(0.0, 1.4, away);
          for (int i = -3; i <= 3; i++) for (int j = -3; j <= 3; j++) { vec2 o = vec2(float(i), float(j)); float k = exp(-dot(o, o) * 0.16); c += texture2D(tDiffuse, uv + o * r * vec2(0.6, 1.0)) * k; w += k; }
          c /= w; float fade = exp(-away * 1.5) * smoothstep(6.4, 4.2, abs(vW.x)) * smoothstep(4.0, 2.4, abs(vW.z));
          gl_FragColor = vec4(c.rgb, c.a * uAmount * fade);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  mirror.rotation.x = -Math.PI / 2; mirror.position.y = 0.001; mirror.material.transparent = true; mirror.material.depthWrite = false;
  mirror.userData.cfgHelper = true; mirror.renderOrder = -2; scene.add(mirror);
  const contact = contactShadow(stage, { size: 8, height: 0.62, resolution: 1024, blur: 2.2, darkness: 2.3, opacity: 1, y: 0.002 });
  const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.36)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const spill = (color, w, h, x, z = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.position.set(x, 0.004, z); m.userData.cfgHelper = true; scene.add(m); return m; };
  const pools = [spill('#ffe9d2', 3.4, 2.2, 3.5, -0.62), spill('#ffe9d2', 3.4, 2.2, 3.5, 0.62), spill('#ff3a22', 2.0, 2.8, -2.95)];
  Object.assign(stage.sun.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4 }); stage.sun.shadow.camera.updateProjectionMatrix();
  stage.sun.position.set(-2.5, 8, -3.5);

  // ---- the cabin: swapped onto the stage when its group opens, so both share one light and one camera ----
  let cabin = null, view = 'car', latest = values;
  const outside = [car, mirror, contact.group, ...pools], canvas = renderer.domElement;
  function curtain(reduced) { if (reduced) return; canvas.style.transition = 'none'; canvas.style.opacity = '0'; requestAnimationFrame(() => requestAnimationFrame(() => { canvas.style.transition = 'opacity 520ms ease-out'; canvas.style.opacity = '1'; })); }
  const loadCabin = () => (cabin ||= createCabin(stage, latest, shade));
  function limits(inside) {
    Object.assign(controls, inside ? { minDistance: 0.32, maxDistance: 0.95, minPolarAngle: 0.35, maxPolarAngle: 1.12, minAzimuthAngle: -1.0, maxAzimuthAngle: 0.55 }
      : { minDistance: 1.3, maxDistance: 34, minPolarAngle: 0.12, maxPolarAngle: Math.PI * 0.492, minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity });
    const k = inside ? 0.42 : 3.4; Object.assign(stage.sun.shadow.camera, { left: -k, right: k, top: k, bottom: -k, near: 0.05, far: inside ? 3 : 40 }); stage.sun.shadow.camera.updateProjectionMatrix();
    stage.sun.position.set(...(inside ? [-0.55, 0.75, -0.42] : [-2.5, 8, -3.5])); stage.sun.shadow.normalBias = inside ? 0.0008 : 0.02;
  }
  const place = (p, back = 1) => { const t = new THREE.Vector3(...p.target); stage.camera.position.set(...p.position).sub(t).multiplyScalar(back).add(t); controls.target.copy(t); };
  function show(name, reduced) {
    if (view === name) return; view = name; const inside = name === 'cabin';
    curtain(reduced); outside.forEach((o) => (o.visible = !inside)); stage.ground.visible = !inside; limits(inside);
    if (inside) loadCabin().then((c) => { c.root.visible = view === 'cabin'; c.update(latest, ['leather', 'inlay', 'metal', 'mode'], { reduced: true }); stage.markShadows(); });
    else cabin?.then((c) => (c.root.visible = false));
    apply(); stage.markShadows();
  }

  // ---- state that eases ----
  const now = { ...SETS[values.setting], lamp: values.lights === 'on' ? 1 : 0 };
  function apply() {
    scene.environmentIntensity = now.env * (view === 'cabin' ? 0.62 : 1); renderer.toneMappingExposure = now.exposure; stage.sun.intensity = view === 'cabin' ? 0.9 + 0.9 * (1 - now.pool) : now.sun;
    stage.ground.material.opacity = now.shadow; contact.opacity = now.contact; mirror.material.uniforms.uAmount.value = now.mirror;
    const L = now.lamp;
    headMat.color.lerpColors(LAMP.headOff, LAMP.head, L); tailMat.color.lerpColors(LAMP.tailOff, LAMP.tail, L);
    pools.forEach((p, i) => (p.material.opacity = L * now.pool * (i < 2 ? 0.34 : 0.3)));
    mirror.visible = view === 'car' && now.mirror > 0.01;
  }
  let setTween = null, lampTween = null, spinTween = null;
  const num = ['env', 'exposure', 'sun', 'shadow', 'contact', 'mirror', 'pool'];
  function setSetting(name, reduced) {
    setTween?.cancel(); const a = { ...now }, b = SETS[name];
    stage.host.closest('.cfg').dataset.sky = name;
    setTween = tween({ duration: 1000, reduced, onUpdate: (k) => { // dip through low light, so the studio change reads as lights going down and up
      for (const n of num) now[n] = a[n] + (b[n] - a[n]) * k;
      if (!reduced && k < 1) now.env *= 1 - 0.75 * Math.sin(Math.PI * k);
      if (k >= 0.5) scene.environment = envs[name];
      apply(); stage.markShadows();
    } });
  }
  function turnWheels(turns, reduced, ms = 1100) {
    spinTween?.cancel(); const from = corners.map((c) => c.spin.rotation.z);
    spinTween = tween({ duration: ms, reduced, onUpdate: (k) => corners.forEach((c, i) => (c.spin.rotation.z = from[i] - turns * Math.PI * 2 * k)) });
  }
  scene.environment = envs[values.setting]; stage.host.closest('.cfg').dataset.sky = values.setting;
  apply(); stage.markShadows(); contact.update();

  // the softboxes drift slowly, so the light keeps travelling along the body
  let phase = 0;
  stage.onFrame((dt) => { if (stage.reduced) return; phase += dt; scene.environmentRotation.y = Math.sin(phase * 0.22) * 0.16; });

  const model = {
    parts: { car, body, corners, size, mirror, get cabin() { return cabin; }, get view() { return view; } },
    focus(id, { reduced, ctx }) {
      const want = id === 'cabin' ? 'cabin' : 'car', from = view; if (from === want) return; show(want, reduced);
      const p = model.cameras(latest, ctx);
      place(want === 'cabin' ? p.cabin : p.hero, want === 'cabin' ? 1.25 : 1.12); // start a little further back; the kit's move eases in from here
      if (id === null) flyTo(stage, p.hero, { reduced });
    },
    update(v, changed, { reduced }) {
      latest = v; cabin?.then((c) => { c.update(v, changed, { reduced }); if (view === 'cabin') setTimeout(() => stage.markShadows(), reduced ? 0 : 640); });
      const has = (k) => changed.includes(k);
      if (has('paint') || has('finish')) { dissolveTo([body], paintMat(v, true), { reduced, duration: 760, dir: [-1, 0.15, 0] }); dissolveTo([small], paintMat(v, false), { reduced, duration: 760, dir: [-1, 0.15, 0] }); }
      if (has('roof') || ((has('paint') || has('finish')) && v.roof === 'paint')) dissolveTo([arch], roofMat(v), { reduced, duration: 760, dir: [-1, 0.15, 0] });
      if (has('wheel')) {
        turnWheels(0.5, reduced);
        tween({ duration: 360, reduced, onUpdate: (k) => { if (k >= 0.5 || reduced) for (const d of Object.keys(designs)) designs[d].forEach((g) => (g.visible = d === v.wheel)); } });
        setTimeout(() => stage.markShadows(), reduced ? 0 : 420);
      }
      if (has('rim')) rims.forEach((m) => (m.material = rimMat(v)));
      if (has('caliper')) cals.forEach((m) => (m.material = calMat(v)));
      if (has('lights')) { lampTween?.cancel(); const a = now.lamp, b = v.lights === 'on' ? 1 : 0; lampTween = tween({ duration: 700, reduced, onUpdate: (k) => { now.lamp = a + (b - a) * k; apply(); } }); }
      if (has('setting')) setSetting(v.setting, reduced);
    },
    summary(v) {
      return {
        title: 'Grand tourer',
        rows: [
          { label: 'Paint', value: `${byValue(PAINTS, v.paint).label}, ${byValue(FINISHES, v.finish).label.toLowerCase()}`, strong: true },
          { label: 'Roofline', value: byValue(ROOFLINES, v.roof).label },
          { label: 'Wheels', value: `${byValue(WHEELS, v.wheel).label}, ${byValue(RIMS, v.rim).label.toLowerCase()}` },
          { label: 'Brakes', value: byValue(CALIPERS, v.caliper).label },
          { label: 'Cabin', value: `${byValue(LEATHERS, v.leather).label} leather, ${byValue(INLAYS, v.inlay).label.toLowerCase()}` },
          { label: 'Length', value: `${fmt(size.x)} m` },
        ],
        notes: [`Our own design, modelled in code. Not a production car, and not for sale. Wheelbase ${fmt(wheelbase())} m, measured from the model.`, 'For a real range we load the maker’s approved 3D model and your own options and prices.'],
      };
    },
    cameras(v, ctx = { aspect: 1.5, fov: 30 }) {
      const vf = THREE.MathUtils.degToRad(ctx.fov), hf = 2 * Math.atan(Math.tan(vf / 2) * ctx.aspect);
      // the distance that fits a width and a height, looking along d
      const fit = (w, h) => Math.max(w / 2 / Math.tan(hf / 2), h / 2 / Math.tan(vf / 2));
      const at = (t, d, k) => { const n = new THREE.Vector3(...d).normalize().multiplyScalar(k); return { target: t, position: [t[0] + n.x, t[1] + n.y, t[2] + n.z] }; };
      return {
        cabin: at([0.04, 0.0, 0.006], [-0.36, 0.72, 1], Math.max(0.42, fit(0.31, 0.2))),
        hero: at([0, 0.52, 0], [-0.62, 0.15, -1], fit(5.1, 1.7) + 0.9),
        paint: at([0, 0.52, 0], [0.12, 0.13, -1], fit(5.1, 1.7) + 0.9),
        roof: at([-0.2, 0.8, 0], [-0.75, 0.42, -1], fit(4.2, 1.7) + 0.6),
        wheel: at([AXLES.front, 0.36, -0.8], [0.34, 0.1, -1], fit(1.2, 0.92)),
        brake: at([AXLES.front - 0.06, 0.36, -0.8], [0.2, 0.06, -1], Math.max(1.35, fit(0.75, 0.56))),
        tail: at([-1.9, 0.66, -0.1], [-1, 0.2, -0.62], fit(2.6, 1.15)),
      };
    },
    sky: (v) => SETS[v.setting].sky,
    skyKeys: ['setting'],
    skyStops: (v) => SETS[v.setting].stops,
    celebrate() { turnWheels(1, stage.reduced, 1800); },
  };
  setTimeout(loadCabin, 3500); // fetched quietly once the car is up, so the first visit to the cabin is instant
  return model;
}

export async function start(root) {
  const api = await createConfigurator(root, definition);
  // tap the drive selector itself to turn it
  const { stage, model, store } = api; if (!stage || !model) return api;
  const ray = new THREE.Raycaster(), at = new THREE.Vector2(); let down = null; const el = stage.renderer.domElement;
  el.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]));
  el.addEventListener('pointerup', async (e) => {
    if (!down || model.parts.view !== 'cabin' || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const b = el.getBoundingClientRect(); at.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(at, stage.camera);
    const c = await model.parts.cabin; if (!ray.intersectObject(c.knob, true).length) return;
    const i = MODES.findIndex((o) => o.value === store.values.mode); store.set('mode', MODES[(i + 1) % MODES.length].value, { source: 'stage' });
  });
  return api;
}

const definition = {
  id: 'car', title: 'Grand tourer', crumb: 'car', eyebrow: 'configure · automotive', fov: 24,
  intro: 'Dress it, turn it, and watch the light run along the body. Every build is a link you can send.',
  reviewLabel: 'See your build', summaryStyle: 'strip', schema, setup,
};
