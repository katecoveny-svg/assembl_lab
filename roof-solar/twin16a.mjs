import {panelPart,laminate} from './module-detail.mjs';
import { applyStudyFinish } from './study-finish.mjs';
// Mount the existing published design-study viewer, not a second model. Roof positions are
// raycast onto the real corrugated sheets before the removable overlay is added.
const url = '/plan-studio/twins/16a/?still=1';
const STUDY_UNITS = ['16C', '16D'];
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

function extractTwinThree(app, roof, win) {
  const Group = app.plain?.constructor;
  const Vector3 = app.camera?.position?.constructor;
  const Matrix4 = app.camera?.matrixWorld?.constructor;
  const Mesh = roof?.constructor;
  const BufferGeometry = roof?.geometry?.constructor;
  const RawAttr = roof?.geometry?.attributes?.position?.constructor;
  const WinFloat32Array = win?.Float32Array || Float32Array;

  let CanvasTexture = null;
  let FallbackTexture = null;
  let MeshStandardMaterial = null;
  let MeshPhysicalMaterial = null;

  const inspectMat = (m) => {
    if (!m) return;
    if (!MeshPhysicalMaterial && m.isMeshPhysicalMaterial) MeshPhysicalMaterial = m.constructor;
    if (!MeshStandardMaterial && m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial) MeshStandardMaterial = m.constructor;
    for (const slot of ['map', 'normalMap', 'roughnessMap', 'bumpMap', 'aoMap', 'emissiveMap']) {
      const tex = m[slot];
      if (!tex) continue;
      if (!CanvasTexture && tex.isCanvasTexture) CanvasTexture = tex.constructor;
      if (!FallbackTexture && tex.isTexture && !tex.isDataTexture) FallbackTexture = tex.constructor;
    }
  };

  const inspectObj = (o) => {
    if (!o) return;
    if (Array.isArray(o.material)) o.material.forEach(inspectMat);
    else inspectMat(o.material);
  };

  app.scene?.traverse(inspectObj);
  for (const l of app.built?.layers || []) l.object?.traverse?.(inspectObj);

  if (!CanvasTexture && FallbackTexture) {
    CanvasTexture = class extends FallbackTexture {
      constructor(canvas, ...rest) {
        super(canvas, ...rest);
        this.isCanvasTexture = true;
        this.needsUpdate = true;
      }
    };
  }

  function Float32BufferAttribute(array, itemSize, normalized) {
    const typed = array instanceof WinFloat32Array ? array : new WinFloat32Array(array);
    return new RawAttr(typed, itemSize, normalized);
  }

  const hasPhysical = Boolean(MeshPhysicalMaterial);
  if (!MeshPhysicalMaterial) MeshPhysicalMaterial = MeshStandardMaterial;
  if (!MeshStandardMaterial) MeshStandardMaterial = MeshPhysicalMaterial;

  if (!Group || !Vector3 || !Matrix4 || !Mesh || !BufferGeometry || !RawAttr || !CanvasTexture || !MeshStandardMaterial) {
    throw Error('The compatible Three.js classes were not available in the mounted viewer.');
  }

  return {
    Group,
    Vector3,
    Matrix4,
    Mesh,
    BufferGeometry,
    Float32BufferAttribute,
    CanvasTexture,
    MeshStandardMaterial,
    MeshPhysicalMaterial,
    hasPhysical,
  };
}

function buildWorldTriangles(T, mesh) {
  mesh.updateWorldMatrix(true, false);
  const geo = mesh.geometry;
  const pos = geo.attributes.position;
  const idx = geo.index;
  const count = idx ? idx.count : pos.count;
  const tris = [];
  const va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3();
  const readV = (i, out) => {
    const k = idx ? idx.getX(i) : i;
    out.set(pos.getX(k), pos.getY(k), pos.getZ(k)).applyMatrix4(mesh.matrixWorld);
  };
  for (let i = 0; i + 2 < count; i += 3) {
    readV(i, va); readV(i + 1, vb); readV(i + 2, vc);
    tris.push([
      va.x, va.y, va.z,
      vb.x, vb.y, vb.z,
      vc.x, vc.y, vc.z,
      Math.min(va.x, vb.x, vc.x), Math.max(va.x, vb.x, vc.x),
      Math.min(va.z, vb.z, vc.z), Math.max(va.z, vb.z, vc.z),
    ]);
  }
  return tris;
}

function raycastDown(T, tris, origin) {
  const qx = origin.x, qy = origin.y, qz = origin.z;
  let bestY = -Infinity;
  for (let i = 0; i < tris.length; i++) {
    const t = tris[i];
    if (qx < t[9] - 1e-5 || qx > t[10] + 1e-5 || qz < t[11] - 1e-5 || qz > t[12] + 1e-5) continue;
    const ax = t[0], ay = t[1], az = t[2];
    const v0x = t[6] - ax, v0z = t[8] - az;
    const v1x = t[3] - ax, v1z = t[5] - az;
    const v2x = qx - ax, v2z = qz - az;
    const denom = v0x * v1z - v1x * v0z;
    if (Math.abs(denom) < 1e-10) continue;
    const inv = 1 / denom;
    const u = (v2x * v1z - v1x * v2z) * inv;
    const v = (v0x * v2z - v2x * v0z) * inv;
    if (u >= -1e-5 && v >= -1e-5 && u + v <= 1 + 1e-5) {
      const y = ay + u * (t[7] - ay) + v * (t[4] - ay);
      if (y <= qy + 1e-4 && y > bestY) bestY = y;
    }
  }
  return bestY > -Infinity ? new T.Vector3(qx, bestY, qz) : null;
}

// Bake the fixed offsets into one reusable buffer per material. The module
// itself remains independent for registration, culling and camera selection.
// panelPart emits non-indexed triangles in metres, including the bolt heads.
function assembly(T,parts) {
  const out=new T.BufferGeometry();
  for (const [attribute,width] of [['position',3],['normal',3],['uv',2]]) {
    const length=parts.reduce((n,[g])=>n+g.attributes[attribute].array.length,0);
    const values=new Float32Array(length);
    let cursor=0;
    for(const [g,x,y,z] of parts){
      const a=g.attributes[attribute].array;
      values.set(a,cursor);
      if(attribute==='position')for(let j=cursor;j<cursor+a.length;j+=3){
        values[j]+=x;values[j+1]+=y;values[j+2]+=z;
      }
      cursor+=a.length;
    }
    out.setAttribute(attribute,new T.Float32BufferAttribute(values,width));
  }
  return out;
}

export async function mountTwin16a(host, active, frameShift = () => 0) {
  const frame = document.createElement('iframe');
  frame.title = 'Two timber pavilions: interactive solar design study';
  frame.style.visibility = 'hidden';
  frame.setAttribute('data-solar-assembly','');
  // The direct buyer example can request the viewer's lighter tier.
  // Preserve the standard study for all other links.
  frame.src = new URLSearchParams(location.search).get('tier') === 'low' ? url + '&tier=low' : url;
  host.replaceChildren(frame);
  host.hidden = false;

  let w, a;
  for (let i = 0; i < 400 && active(); i++) {
    w = frame.contentWindow;
    a = w?.__twin;
    if (a?.built && a.controls && w.__at && a.status.textContent.startsWith('Ready')) break;
    if (a?.status?.textContent.includes('could not start')) throw Error(a.status.textContent);
    await delay(150);
  }
  if (!active()) return;
  if (!a?.status?.textContent.startsWith('Ready')) throw Error('The solar study viewer did not finish starting.');

  const d = frame.contentDocument, extra = d.createElement('style');
  extra.textContent = 'body{margin:0!important;padding:0!important}body>header,body>.skip,body>main>nav,#labels,#al-nav,#status,#tip,#inspect,#photoGo,#photoView,.compass,body>.lab-way{display:none!important}body>main{display:block!important;margin:0!important;height:100dvh!important}body>main>.stage{width:100%!important;height:100dvh!important;min-height:0!important;border-radius:0!important}body>main>.stage canvas{height:100%!important;width:100%!important}';
  d.head.append(extra);
  a.resize();

  const lines = a.built.layers.find((l) => l.id === 'lines');
  if (lines) await a.setLayer(lines, false);
  const homes = a.scene.getObjectByName('proposed_homes');
  if (!homes) throw Error('The mounted viewer does not identify its proposed pavilions.');
  a.scene.updateMatrixWorld(true);

  const sampleRoof = homes.children
    .map((h) => h.getObjectByName('roof_sheets'))
    .find((m) => m?.isMesh);
  const T = extractTwinThree(a, sampleRoof, w);
  const siteFinish = applyStudyFinish({ app: a, T, doc: d });

  const roofPoints = new T.Group();
  roofPoints.name = 'solar_design_study_overlay';

  // One shared, original monocrystalline laminate. Main busbars and clipped
  // cell corners remain visible at roof distance; mipmaps suppress finger-grid shimmer.
  const face = document.createElement('canvas');
  face.width = 1024;
  face.height = 640;
  const ink = face.getContext('2d');
  ink.fillStyle = '#555f66';
  ink.fillRect(0, 0, 1024, 640);
  for (let col = 0; col < 10; col++) for (let row = 0; row < 6; row++) {
    const x = 8 + col * 101, y = 7 + row * 105 + (row > 2 ? 2 : 0), rw = 98, rh = 101, c = 5;
    const k = (col * 7 + row * 3 + col * row) % 6;
    ink.fillStyle = 'rgb(' + [17 + k, 29 + k, 48 + k].join(',') + ')';
    ink.beginPath();
    for (const [dx, dy] of [[c, 0], [rw - c, 0], [rw, c], [rw, rh - c], [rw - c, rh], [c, rh], [0, rh - c], [0, c]]) ink.lineTo(x + dx, y + dy);
    ink.closePath();
    ink.fill();
    ink.save();
    ink.clip();
    // Slight variation in the blue anti-reflective film between wafers.
    // Draw thin silver ribbons and their solder pads into the same atlas.
    const film=ink.createLinearGradient(x,y+(k*5),x+rw*.76,y+rh);
    film.addColorStop(0,'rgba(23,43,70,.22)');
    film.addColorStop(.6,'rgba(43,76,113,.14)');
    film.addColorStop(1,'rgba(8,17,30,.37)');
    ink.fillStyle=film;
    ink.fillRect(x,y,rw,rh);
    for(let b=1;b<6;b++){
      const lane=x+b*rw/6;
      ink.fillStyle='rgba(5,16,24,.72)';
      ink.fillRect(lane-.85,y,1.65,rh);
      ink.fillStyle='rgba(197,213,229,.46)';
      ink.fillRect(lane-.42,y,.84,rh);
      for(let j=0;j<3;j++)ink.fillRect(lane-.93,y+13+j*35,1.86,4);
    }
    ink.restore();
    ink.fillStyle = 'rgba(166,181,184,.12)';
    for (let f = 3; f < rh - 2; f += 4) ink.fillRect(x + 2, y + f, rw - 4, .6);
  }
  const coating=laminate(T,face);
  const map = new T.CanvasTexture(face);
  map.colorSpace = 'srgb';
  map.anisotropy = 8;

  // A procedurally lit environment for the laminate only. The real modelled sun still sets the shadows.
  const sky = d.createElement('canvas');
  sky.width = 512;
  sky.height = 256;
  const skyInk = sky.getContext('2d'), pixels = skyInk.createImageData(512, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 512; x++) {
    const az = x / 512 * Math.PI * 2, alt = Math.PI * (.5 - y / 255), h = Math.max(0, Math.sin(alt));
    const cloud = .5 + .5 * Math.sin(az * 3 + alt * 12 + 1.2 * Math.sin(az * 2 - alt * 7));
    const band = Math.max(0, 1 - Math.abs(alt - .28) * 2.1) * cloud ** 3;
    const sheen = Math.exp(-Math.abs(alt-.32-.035*Math.cos(az*9))*24);
    const light = alt < 0 ? 28 + 17 * Math.cos(alt) : 179 - 108 * h + 51 * band + 53 * sheen;
    const offset = (y * 512 + x) * 4;
    pixels.data.set([light * .92, light * 1.02, light * 1.12, 255], offset);
  }
  skyInk.putImageData(pixels, 0, 0);
  const skyMap = new T.CanvasTexture(sky);
  skyMap.colorSpace = 'srgb';
  skyMap.mapping = 303; // THREE.EquirectangularReflectionMapping

  const frameMat = new T.MeshPhysicalMaterial({ color: 0x737f87, metalness: .81, roughness: .24, envMap: skyMap });
  const cellsMat = new T.MeshPhysicalMaterial(
    T.hasPhysical
      ? { map, roughnessMap: coating, color: 0xc8d7dc, envMap: skyMap, envMapIntensity: .71, metalness: .13, roughness: .23, clearcoat: .97, clearcoatRoughnessMap: coating, clearcoatRoughness: .14 }
      : { map, roughnessMap: coating, color: 0xc8d7dc, envMap: skyMap, envMapIntensity: .71, metalness: .13, roughness: .14 }
  );
  const footMat = new T.MeshStandardMaterial({ color: 0x353b3d, metalness: .26, roughness: .61 });

  const WB = 1.72, LB = 1.13;
  const chassis = panelPart(T, WB, .034, LB);
  const glass = panelPart(T, WB - .032, .009, LB - .032);
  // Four narrow lips sit proud of the glass, so the frame catches the
  // modelled sunlight at oblique angles. The module footprint stays put.
  const longLip = panelPart(T, WB, .009, .014);
  const shortLip = panelPart(T, .014, .009, LB-.028);
  const mountingRail = panelPart(T, WB * .96, .043, .042);
  const clip = panelPart(T, .047, .018, .045, true);

  // Thin dark isolators close the gap below the rails. Their outer plane
  // meets the existing roof datum, without moving a surveyed vertex.
  const gasket=panelPart(T,.077,.0085,.055);
  const alloy=[[chassis,0,0,0]],supports=[];
  for(const side of [-1,1]){
    alloy.push([longLip,0,.022,side*(LB/2-.007)],
      [shortLip,side*(WB/2-.007),.022,0],
      [clip,side*(WB/2-.012),.028,side*.34]);
    supports.push([mountingRail,0,-.035,side*.34]);
    for(const end of [-1,1])supports.push([gasket,end*WB*.41,-.06075,side*.34]);
  }
  const frameGeometry=assembly(T,alloy),supportGeometry=assembly(T,supports);
  const units = {};
  const systems = [];
  const roofCenters = {};

  for (let unitIdx = 0; unitIdx < STUDY_UNITS.length; unitIdx++) {
    const key = STUDY_UNITS[unitIdx];
    const base = w.__at(key, 0, 0, 0);
    const roof = homes.children.find((h) => h.position.distanceTo(base) < .1)?.getObjectByName('roof_sheets');
    if (!roof?.isMesh) throw Error('The existing roof sheet group was not found for pavilion ' + (unitIdx + 1) + '.');
    const roofTris = buildWorldTriangles(T, roof);
    const locate = (u, v) => raycastDown(T, roofTris, w.__at(key, u, v, 8));

    const u0 = locate(4, 1.6), u1 = locate(5, 1.6), v1 = locate(4, 2.5), v0 = locate(4, .7);
    if (!u0 || !u1 || !v1 || !v0) throw Error('Could not register the real roof slopes.');
    const u = new T.Vector3().subVectors(u1, u0).normalize();
    const v = new T.Vector3().subVectors(v1, v0).normalize();
    const n = new T.Vector3().crossVectors(v, u).normalize();
    if (n.y < 0) n.negate();
    const matrix = new T.Matrix4().makeBasis(u, n, new T.Vector3().crossVectors(u, n));

    units[key] = 0;
    systems.push(u0);
    roofCenters[key] = new T.Vector3();

    for (let row = 0; row < 2; row++) for (let col = 0; col < 5; col++) {
      const uu = 1.76 + 1.79 * col, vv = .49 + 1.15 * row;
      // Check the four corners against the real sheet as well as the midpoint.
      const x = locate(uu, vv);
      if (!x || ![-.83, .83].every((du) => [-.54, .54].every((dv) => locate(uu + du, vv + dv)))) continue;
      const g = new T.Group();
      g.name = 'solar_study_unit_' + (unitIdx + 1) + '_module';
      g.position.copy(x).addScaledVector(n, .065);
      g.quaternion.setFromRotationMatrix(matrix);
      const m = new T.Mesh(frameGeometry, frameMat);
      const feet = new T.Mesh(supportGeometry, footMat);
      const pane = new T.Mesh(glass, cellsMat);
      pane.position.y = .019;
      m.castShadow = pane.castShadow = true;
      m.receiveShadow = pane.receiveShadow = feet.receiveShadow = true;
      g.add(m, pane, feet);
      roofPoints.add(g);
      roofCenters[key].add(g.position);
      units[key]++;
    }
  }

  if (units[STUDY_UNITS[0]] !== 10 || units[STUDY_UNITS[1]] !== 10) {
    throw Error('Not all 20 panels landed on the actual roof sheets.');
  }

  a.plain.add(roofPoints);
  const look = new T.Vector3().addVectors(...systems).multiplyScalar(.5);
  const close = roofCenters[STUDY_UNITS[1]].multiplyScalar(1 / units[STUDY_UNITS[1]]);
  const eyeOffset = new T.Vector3(-19, 31, -17);
  const priorFog = a.scene.fog;
  // a light daylight haze for the garden shot: depth without greying the scene (the lab's haze, #E3E8EB, a touch warmer)
  const haze = { isFog: true, color: a.sun.color.clone().setHex(0xe1e7e8), near: 60, far: 260 };
  let travel = 0, placed = false;
  d.addEventListener('pointerdown', () => travel++, { capture: true });
  d.addEventListener('wheel', () => travel++, { capture: true, passive: true });

  const endModule=roofPoints.children[roofPoints.children.length-1];
  const initialMin=a.controls.minDistance;
  function reset(view = 'detail', ms = 1900) {
    const aspect = host.clientWidth / Math.max(1, host.clientHeight);
    const overview = view === 'overview', house = view === 'home';
    const target = overview ? look : house ? close.clone().add(new T.Vector3(-.28, -1.1, -.8)) : close.clone();
    const offset = overview ? eyeOffset : house ? new T.Vector3(.55, 7.4, -12.8) : new T.Vector3(3.65, 1.94, -4.9);
    if(view==='module'){
      target.copy(endModule.position).add(new T.Vector3(.33,.02,.13).applyQuaternion(endModule.quaternion));
      offset.set(.86,.74,1.18).applyQuaternion(endModule.quaternion);
    }
    if(Number.isFinite(initialMin))a.controls.minDistance=view==='module'?Math.min(initialMin,.45):initialMin;
    // Photographic depth only for the ground-oriented shot. The survey overview
    // stays clear, with its original surroundings and subject extents visible.
    a.scene.fog = house ? haze : priorFog;
    const destination = target.clone().addScaledVector(offset, aspect < 1 ? (overview ? 1.36 : house ? 1.28 : 1.31) : house ? 1.24 : 1);
    const ticket = ++travel;
    if (!placed || matchMedia('(prefers-reduced-motion:reduce)').matches) {
      placed = true;
      a.controls.target.copy(target);
      a.camera.position.copy(destination);
      a.controls.update();
      return;
    }
    const start = a.camera.position.clone(), pivot = a.controls.target.clone(), since = performance.now();
    const arc = Math.min(3, start.distanceTo(destination) * .14);
    function drift(now) {
      if (ticket !== travel || !active() || !frame.isConnected) return;
      const u = Math.min(1, (now - since) / ms), f = u * u * (3 - 2 * u);
      a.camera.position.copy(start).lerp(destination, f);
      a.camera.position.y += Math.sin(Math.PI * f) * arc;
      a.controls.target.copy(pivot).lerp(target, f);
      a.controls.update();
      if (u < 1) requestAnimationFrame(drift);
    }
    requestAnimationFrame(drift);
  }

  // Use the twin’s own summer design-study date, never a live observation.
  const date = new Intl.DateTimeFormat('en-NZ', { timeZone: 'Pacific/Auckland', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(a.when);
  const part = (k) => +date.find((i) => i.type === k).value;
  // open at 1 pm: the summer sun high over both roofs, the calm daylight look; the slider still runs 8 am to 8 pm
  a.setSun(a.constructor.nzToUTC(part('year'), part('month'), part('day'), 13));
  // Open directly on the pavilion. Keep the wide survey as a user choice.
  reset('home');
  if (a.renderer?.compileAsync) {
    try { await a.renderer.compileAsync(a.scene, a.camera); }
    catch (err) { console.warn('Solar shader warm-up unavailable', err); }
  }
  if (!active() || !frame.isConnected) return;
  frame.removeAttribute('data-solar-assembly');
  frame.style.visibility = 'visible';
  // keep the houses in the free part of the screen, beside the answer panel on wide screens (picture shift, not orbit)
  const shift = () => { const c = a.camera, f = frameShift(); if (!c?.isPerspectiveCamera) return; c.filmOffset = f ? -f * c.aspect * 2 * Math.tan((c.fov * Math.PI) / 360) * c.getFilmWidth() : 0; c.updateProjectionMatrix(); };
  shift(); new ResizeObserver(() => requestAnimationFrame(shift)).observe(host);
  return { app: a, frame, overlay: roofPoints, units, reset, siteFinish };
}
