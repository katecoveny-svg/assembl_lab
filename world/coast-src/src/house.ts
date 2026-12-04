import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FLOOR } from './terrain';
import { SKY_GLSL } from './sky';
import { schist, oak, tile } from './textures';
import { tex } from './assets';
// The house: one long, low pavilion on the bluff. A cedar-lined roof plane cantilevers well past a glass box and a
// concrete plinth; the east end flies out over the gully. A schist wall anchors the west end and runs on into the
// garden. In front, a dark infinity pool whose far edge is the sea.
const F = FLOOR;
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: THREE.Material | THREE.Material[]) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  const mesh = new THREE.Mesh(g, m); mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}
// box UVs in metres so textures keep scale
function metricUV(mesh: THREE.Mesh, s = 1) {
  const g = mesh.geometry as THREE.BufferGeometry; const p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + mesh.position.x, y = p.getY(i) + mesh.position.y, z = p.getZ(i) + mesh.position.z;
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    if (ay > 0.5) uv.setXY(i, x * s, z * s); else if (ax > 0.5) uv.setXY(i, z * s, y * s); else uv.setXY(i, x * s, y * s);
  }
  uv.needsUpdate = true; return mesh;
}
export const POOL = { x0: -14, x1: 12, z0: -35.3, z1: -31.0, water: F - 0.06, floor: F - 1.45 };
export function buildHouse(uniforms: Record<string, THREE.IUniform>, env: { value: THREE.Texture | null }, lowQ: boolean) {
  const g = new THREE.Group();
  const mConc = new THREE.MeshStandardMaterial({ map: tex('concrete_wall_006.webp'), normalMap: tex('concrete_wall_006-n.webp', 1, 1, false), roughness: 0.8, color: 0xcfc8bd });
  const mCedar = new THREE.MeshStandardMaterial({ map: tex('cedar.webp'), roughness: 0.66, color: 0xe2bc94 });
  const mFascia = new THREE.MeshStandardMaterial({ color: 0x2a2421, roughness: 0.45, metalness: 0.6 });
  const mSchist = new THREE.MeshStandardMaterial({ map: schist([1, 1]), roughness: 0.92 });
  const mPlaster = new THREE.MeshStandardMaterial({ map: tex('plastered_wall_04.webp'), normalMap: tex('plastered_wall_04-n.webp', 1, 1, false), color: 0xeae2d4, roughness: 0.9 });
  (mPlaster.map as THREE.Texture).repeat.set(0.3, 0.3); (mPlaster.normalMap as THREE.Texture).repeat.set(0.3, 0.3);
  const mOak = new THREE.MeshStandardMaterial({ map: tex('brown_planks_08.webp'), normalMap: tex('brown_planks_08-n.webp', 1, 1, false), color: 0xdccab4, roughness: 0.52 });
  const mBronze = new THREE.MeshStandardMaterial({ color: 0x3a3029, roughness: 0.35, metalness: 0.85 });
  const mGlass = new THREE.MeshStandardMaterial({ color: 0x8fa3a6, roughness: 0.02, metalness: 0.9, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.4 });
  (mConc.map as THREE.Texture).repeat.set(0.3, 0.3); (mConc.normalMap as THREE.Texture).repeat.set(0.3, 0.3); (mCedar.map as THREE.Texture).repeat.set(0.4, 0.4);
  (mSchist.map as THREE.Texture).repeat.set(0.3, 0.3); (mOak.map as THREE.Texture).repeat.set(0.3, 0.3); (mOak.normalMap as THREE.Texture).repeat.set(0.3, 0.3);
  // plinth + terrace
  g.add(metricUV(box(-18, 16, F - 0.8, F - 0.02, -50, -35.6, mConc)));
  g.add(metricUV(box(-16, 21, F - 0.02, F + 0.02, -48, -38, mOak)));
  // the cantilevered east end: its floor slab, faced in dark bronze
  g.add(box(16, 21.3, F - 0.55, F - 0.02, -48.3, -37.7, mFascia));
  // roof plane: cedar soffit under, a thin bronze edge
  const roof = box(-20, 25, F + 3.4, F + 3.72, -51.2, -33.6, [mFascia, mFascia, mFascia, mCedar, mFascia, mFascia]);
  metricUV(roof); g.add(roof);
  // back wall: lime plaster inside, cedar outside
  g.add(box(-16, 21.3, F, F + 3.4, -48.6, -48.2, [mCedar, mCedar, mCedar, mCedar, mPlaster, mCedar]));
  metricUV(g.children[g.children.length - 1] as THREE.Mesh);
  // schist wall at the west end, running out into the garden as a landscape wall
  g.add(metricUV(box(-16.6, -16, F - 0.8, F + 3.4, -50, -36.5, mSchist)));
  g.add(metricUV(box(-38, -16.6, F - 1.2, F + 1.1, -36.9, -36.3, mSchist)));
  // glazing: front and east end, slim bronze mullions; two front panels slid open
  const gl = new THREE.Group();
  const pw = 2.4; const zf = -38;
  for (let x = -16; x < 21.2; x += pw) {
    const open = x > -3.5 && x < 4.5;
    const pz = open ? zf - 0.12 : zf;
    const px = open ? x - pw * 0.92 : x;
    const pane = box(px, px + pw, F + 0.02, F + 3.4, pz - 0.01, pz + 0.01, mGlass); pane.castShadow = false; gl.add(pane);
    if (!open && !(x > -3.5 && x < 7)) gl.add(box(x - 0.03, x + 0.03, F, F + 3.4, zf - 0.04, zf + 0.04, mBronze));
  }
  for (let z = -48; z < -38; z += 2.5) {
    const pane = box(21.29, 21.31, F + 0.02, F + 3.4, z, z + 2.5, mGlass); pane.castShadow = false; gl.add(pane);
    gl.add(box(21.26, 21.34, F, F + 3.4, z - 0.03, z + 0.03, mBronze));
  }
  gl.add(box(-16, 21.3, F + 3.32, F + 3.42, zf - 0.05, zf + 0.05, mBronze));
  g.add(gl);
  // two slim steel columns carry the roof's front corners
  g.add(box(-19.2, -19.05, F - 0.8, F + 3.4, -35.2, -35.05, mBronze), box(23.6, 23.75, F - 3, F + 3.4, -35.2, -35.05, mBronze));
  // linear lights recessed in the soffit (inside and under the eave)
  const mLight = new THREE.MeshBasicMaterial({ color: 0xffd9a8 });
  for (const z of [-47, -42, -39.2, -36]) g.add(box(-15, 20, F + 3.385, F + 3.395, z - 0.03, z + 0.03, mLight));
  // interior: a rug, a kitchen bench in travertine at the east end
  const mTrav = new THREE.MeshStandardMaterial({ map: tex('studio-limestone.webp'), color: 0xe6dfd2, roughness: 0.48 });
  (mTrav.map as THREE.Texture).repeat.set(0.4, 0.4);
  g.add(metricUV(box(13, 19.5, F, F + 0.92, -45.5, -44.4, mTrav)));
  const rug = box(-3, 6, F + 0.02, F + 0.035, -46, -39.5, new THREE.MeshStandardMaterial({ color: 0x8f7b6e, roughness: 1 })); rug.castShadow = false; g.add(rug);
  // ---- the pool ----
  const P = POOL;
  const mTile = new THREE.MeshStandardMaterial({ map: tile([1, 1]), roughness: 0.4, color: 0x9aa09d });
  (mTile.map as THREE.Texture).repeat.set(1.2, 1.2);
  // structure: the basin walls, and the concrete face that drops to the bluff
  g.add(metricUV(box(P.x0 - 0.4, P.x1 + 0.4, F - 3.6, P.floor, P.z0 - 0.3, P.z1 + 0.4, mConc)));
  g.add(metricUV(box(P.x0 - 0.4, P.x0, P.floor, F, P.z0 - 0.3, P.z1 + 0.4, mTile)));
  g.add(metricUV(box(P.x1, P.x1 + 0.4, P.floor, F, P.z0 - 0.3, P.z1 + 0.4, mTile)));
  g.add(metricUV(box(P.x0, P.x1, P.floor, F, P.z0 - 0.3, P.z0, mTile)));
  g.add(metricUV(box(P.x0, P.x1, P.floor, P.water - 0.01, P.z1, P.z1 + 0.25, mTile)));
  g.add(metricUV(box(P.x0 - 0.4, P.x1 + 0.4, F - 3.6, P.water - 0.35, P.z1 + 0.25, P.z1 + 0.4, mConc)));
  // the floor: tile lit through moving water. Caustics by the method in Akella's Codevember "10-caustic": light
  // landing on the floor is brightened by 1/det(I + depth·curvature) of the surface above it (here in closed form).
  const floorMat = new THREE.MeshStandardMaterial({ map: mTile.map, roughness: 0.5, color: 0x8c9692 });
  // Floor shading lifted from Kate's Landscape & Pool Studio (nz-planting-studio/studio-src/src/engine/poolEngine.js):
  // Beer-Lambert shell colour by depth, and two drifting Worley fields raised to a power for the caustic web.
  floorMat.onBeforeCompile = (s) => {
    s.uniforms.uTime = uniforms.uTime; s.uniforms.uSun = uniforms.uSun;
    s.uniforms.uDeck = { value: F - 0.06 }; s.uniforms.uCtr = { value: new THREE.Vector2((P.x0 + P.x1) / 2, (P.z0 + P.z1) / 2) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uTime; uniform vec3 uSun; uniform float uDeck; uniform vec2 uCtr; varying vec3 vWp;
vec2 h22(vec2 p){ p = vec2(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
float worley(vec2 p){ vec2 i=floor(p), f=fract(p); float d=8.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=h22(i+g); d=min(d, length(g+o-f)); } return d; }`)
    .replace('#include <map_fragment>', `#include <map_fragment>
  float depthM = clamp(uDeck - vWp.y, 0.05, 2.4);
  vec3 beerTrans = vec3(exp(-depthM*0.62), exp(-depthM*0.2), exp(-depthM*0.1));
  float basePool = smoothstep(0.15, 1.45, depthM);
  vec3 shell = vec3(0.16,0.20,0.21), shallowC = vec3(0.10,0.42,0.46), deepC = vec3(0.02,0.13,0.18);
  vec3 st = shell*beerTrans*0.72 + mix(shallowC, deepC, basePool)*0.42;
  vec2 p1 = uSun.xz * depthM * 0.38;
  vec2 st2 = vWp.xz - uCtr + p1 + vec2(vWp.y*0.35, -vWp.y*0.28);
  float w12 = worley(st2*1.85 + vec2(uTime*0.36, uTime*0.24));
  float w22 = worley(st2*2.85 - vec2(uTime*0.28, -uTime*0.33));
  float caustic = pow(clamp(w12*0.56 + w22*0.54, 0., 1.), 2.65);
  float Cn = pow(clamp(w12*w22*1.65, 0., 1.), 1.8);
  float En = (caustic*0.85 + Cn*0.75) * exp(-depthM*0.28) * 1.25;
  diffuseColor.rgb = st*1.6 + vec3(0.74,0.99,1.)*En*0.9;`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.74,0.99,1.)*En*0.35*smoothstep(-0.05,0.08,uSun.y);');
  };
  const pf = new THREE.Mesh(new THREE.PlaneGeometry(P.x1 - P.x0, P.z1 - P.z0 + 0.25), floorMat);
  pf.rotation.x = -Math.PI / 2; pf.position.set((P.x0 + P.x1) / 2, P.floor + 0.002, (P.z0 + P.z1 + 0.25) / 2); pf.receiveShadow = true; g.add(pf);
  // water: sky by Fresnel, the dark basin through it
  const wMat = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uEnv: env }, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: SKY_GLSL + `varying vec3 vW;
    void main(){
      vec3 V = normalize(cameraPosition - vW);
      vec2 q = vW.xz;
      vec2 gr = vec2(0.);
      gr += vec2(0.8,0.6)*cos(dot(q,vec2(0.8,0.6))*2.1 - uTime*1.2)*0.05;
      gr += vec2(-0.6,0.8)*cos(dot(q,vec2(-0.6,0.8))*2.6 - uTime*1.4)*0.05;
      gr += vec2(0.95,-0.3)*cos(dot(q,vec2(0.95,-0.3))*5.3 - uTime*2.0)*0.03;
      gr += vec2(-0.2,-0.98)*cos(dot(q,vec2(-0.2,-0.98))*8.9 - uTime*2.6)*0.02;
      vec3 N = normalize(vec3(-gr.x, 1., -gr.y));
      float fr = 0.02 + 0.98*pow(1.-max(dot(N,V),0.),5.);
      vec3 R = reflect(-V,N); R.y=abs(R.y);
      vec3 refl = skyCol(R);
      float g = pow(max(dot(R,uSun),0.), 400.)*20.;
      vec3 col = refl*fr + vec3(1.,0.8,0.55)*g*smoothstep(-0.02,0.05,uSun.y);
      float a = clamp(0.06 + fr*0.75, 0., 1.);
      gl_FragColor = vec4(col/a* (a>0.?1.:0.), a);
      gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(8.));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(P.x1 - P.x0, P.z1 - P.z0 + 0.25), wMat);
  water.rotation.x = -Math.PI / 2; water.position.set((P.x0 + P.x1) / 2, P.water, (P.z0 + P.z1 + 0.25) / 2); water.renderOrder = 2; g.add(water);
  // basin tint: a dark volume under the water surface (cheap absorption)
  const tint = box(P.x0, P.x1, P.floor + 0.01, P.water - 0.02, P.z0, P.z1 + 0.25, new THREE.MeshBasicMaterial({ color: 0x0a2a30, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.BackSide }));
  tint.castShadow = false; tint.receiveShadow = false; tint.renderOrder = 1; g.add(tint);
  // the spill sheet over the infinity edge
  const spill = box(P.x0, P.x1, P.water - 0.6, P.water, P.z1 + 0.4, P.z1 + 0.42, new THREE.MeshStandardMaterial({ color: 0x5a7a80, roughness: 0.1, metalness: 0.4, transparent: true, opacity: 0.55 }));
  spill.castShadow = false; g.add(spill);
  return g;
}
// ---------- furniture: three original pieces, modelled in code ----------
// 1. "Tidal" lounge chair: one bent-ash ribbon that is base, back and arm in a single line, a slung leather seat on it
// 2. "Plinth" table: a 3.2 m travertine slab balanced off-centre on two offset stone drums
// 3. "Halo" pendant: a 1.8 m ring of bronze carrying a warm light, tipped on its wire
function sweep(curve: THREE.Curve<THREE.Vector3>, w: number, t: number, steps = 120) {
  // a flat ribbon of width w (across x) and thickness t along a curve in the y-z plane
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps; const p = curve.getPointAt(u); const tg = curve.getTangentAt(u);
    const nrm = new THREE.Vector3(0, -tg.z, tg.y).normalize(); // in-plane normal
    for (const sx of [-w / 2, w / 2]) for (const sn of [-t / 2, t / 2]) pos.push(p.x + sx, p.y + nrm.y * sn, p.z + nrm.z * sn);
  }
  for (let i = 0; i < steps; i++) {
    const a = i * 4, b = (i + 1) * 4;
    const quad = (p0: number, p1: number, p2: number, p3: number) => idx.push(p0, p1, p2, p0, p2, p3);
    quad(a + 1, b + 1, b + 3, a + 3); quad(a + 2, b + 2, b + 0, a + 0); quad(a + 0, b + 0, b + 1, a + 1); quad(a + 3, b + 3, b + 2, a + 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export function buildFurniture() {
  const g = new THREE.Group();
  const ash = new THREE.MeshStandardMaterial({ map: oak([1, 1]), color: 0xe6c9a3, roughness: 0.45 });
  (ash.map as THREE.Texture).repeat.set(0.6, 4);
  const leather = new THREE.MeshStandardMaterial({ color: 0x6b3a26, roughness: 0.55 });
  const mBronze = new THREE.MeshStandardMaterial({ color: 0x9a7a52, roughness: 0.3, metalness: 1 });
  const chair = (rot: number) => {
    const c = new THREE.Group();
    const pts = [[0, 0.02, 0.55], [0, 0.02, -0.45], [0, 0.18, -0.62], [0, 0.42, -0.5], [0, 0.40, 0.1], [0, 0.36, 0.42], [0, 0.95, 0.7], [0, 1.0, 0.62]].map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    for (const sx of [-0.36, 0.36]) { const r = new THREE.Mesh(sweep(curve, 0.07, 0.035), ash); r.position.x = sx; r.castShadow = true; c.add(r); }
    // cross rails
    for (const u of [0.05, 0.38, 0.93]) { const p = curve.getPointAt(u); const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 10), ash); rail.rotation.z = Math.PI / 2; rail.position.copy(p); c.add(rail); }
    // the slung seat and back: a soft leather sheet hanging between the ribbons
    const seat = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.09, 0.62, 4, 0.04), leather); seat.position.set(0, 0.42, 0.18); seat.rotation.x = -0.12; c.add(seat);
    const back = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.08, 0.5, 4, 0.04), leather); back.position.set(0, 0.7, 0.55); back.rotation.x = -1.05; c.add(back);
    c.rotation.y = rot; c.traverse((o) => { (o as THREE.Mesh).castShadow = true; (o as THREE.Mesh).receiveShadow = true; });
    return c;
  };
  const c1 = chair(-2.4); c1.position.set(2.2, F, -41.2); g.add(c1);
  const c2 = chair(2.6); c2.position.set(-1.0, F, -41.6); g.add(c2);
  // low curved sofa facing the aquarium? no: the Plinth table and Halo pendant at the dining end
  const trav = new THREE.MeshStandardMaterial({ map: tex('studio-limestone.webp'), color: 0xe6dfd2, roughness: 0.48 });
  (trav.map as THREE.Texture).repeat.set(1, 0.6);
  const slab = new THREE.Mesh(new RoundedBoxGeometry(3.2, 0.1, 1.05, 3, 0.02), trav); slab.position.set(9.5, F + 0.74, -43.2);
  const drum = (x: number, z: number, r: number) => { const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, 0.69, 48), trav); d.position.set(x, F + 0.345, z); return d; };
  g.add(slab, drum(8.6, -43.05, 0.26), drum(10.55, -43.35, 0.2));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.025, 12, 96), mBronze); ring.position.set(9.5, F + 2.15, -43.2); ring.rotation.x = Math.PI / 2 - 0.12; g.add(ring);
  const glow = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.012, 8, 96), new THREE.MeshBasicMaterial({ color: 0xffd6a0 })); glow.position.copy(ring.position).add(new THREE.Vector3(0, -0.025, 0)); glow.rotation.copy(ring.rotation); g.add(glow);
  for (const a of [0, 2.1, 4.2]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 1.2, 4), mBronze); w.position.set(9.5 + Math.cos(a) * 0.9, F + 2.8, -43.2 + Math.sin(a) * 0.9); g.add(w); }
  const lamp = new THREE.PointLight(0xffc88a, 6, 7, 1.6); lamp.position.set(9.5, F + 1.95, -43.2); g.add(lamp);
  // dining chairs: simple ash frames with leather, kept quiet
  for (let i = 0; i < 3; i++) for (const side of [-1, 1]) {
    const ch = new THREE.Group();
    const seat = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.05, 0.46, 3, 0.02), leather); seat.position.y = 0.46; ch.add(seat);
    const bk = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.24, 0.035, 3, 0.015), ash); bk.position.set(0, 0.78, -0.2); bk.rotation.x = -0.12; ch.add(bk);
    for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, lz < 0 ? 0.92 : 0.46, 8), ash); l.position.set(lx, lz < 0 ? 0.46 : 0.23, lz); ch.add(l); }
    ch.position.set(8.5 + i * 1.0, F, -43.2 + side * 0.82); ch.rotation.y = side > 0 ? Math.PI : 0; g.add(ch);
  }
  // "Shoal" sofa: a 6 m gently curved bouclé bench facing the aquarium, a low back rising along its outer edge
  const R0 = 6.3, R1 = 7.15, A0 = Math.PI * 1.36, A1 = Math.PI * 1.64;
  const sofaShape = new THREE.Shape(); sofaShape.absarc(0, 0, R1, A0, A1, false); sofaShape.absarc(0, 0, R0, A1, A0, true);
  const boucle = new THREE.MeshStandardMaterial({ map: tex('rough_linen.webp', 0.8, 0.8), normalMap: tex('rough_linen-n.webp', 0.8, 0.8, false), color: 0xe9dfcf, roughness: 0.95 });
  const sofa = new THREE.Mesh(new THREE.ExtrudeGeometry(sofaShape, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.09, bevelSegments: 6, curveSegments: 64 }), boucle);
  sofa.rotation.x = -Math.PI / 2; sofa.position.set(-6.5, F + 0.1, -52.6); sofa.castShadow = true; sofa.receiveShadow = true;
  const sofaBack = new THREE.Shape(); sofaBack.absarc(0, 0, R1, A0 + 0.02, A1 - 0.02, false); sofaBack.absarc(0, 0, R1 - 0.22, A1 - 0.02, A0 + 0.02, true);
  const sb = new THREE.Mesh(new THREE.ExtrudeGeometry(sofaBack, { depth: 0.72, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 5, curveSegments: 64 }), boucle);
  sb.rotation.x = -Math.PI / 2; sb.position.copy(sofa.position); sb.castShadow = true;
  g.add(sofa, sb);
  return g;
}
