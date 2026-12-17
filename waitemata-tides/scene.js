// Waitematā tides: the harbour edge, drawn live in the browser (three.js, WebGL 2).
// A sandy bay between a rocky pōhutukawa point and a timber jetty with a tide board, looking out past moored boats to
// Rangitoto and Motutapu. The water stands at the height the page gives it (metres above Auckland chart datum: the
// scene's y = 0), and the light is the real sun (and moon) for the time the page gives it. Everything else is
// illustrative. Units are metres; x is east, y is up, -z is north.
//
// Code that came from Kate's own lab: the pōhutukawa builder (BotanicalMeshBuilder, leaf clusters, growTree) from the
// homepage house scene (agency-home/hero/scene.js), and the water (screen-space refraction with Beer-Lambert absorption,
// Fresnel, sun glint) and caustics from the pool (configure/pool/water.js). The mirror maths follows three.js Reflector (MIT).
import * as THREE from './vendor/three.module.min.js';
import { sunPosition, moonPosition } from './tide.js';
import { islands } from './rangitoto.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 1831565813) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const h2 = (x, z) => { const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123; return n - Math.floor(n); };
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  return lerp(lerp(h2(ix, iz), h2(ix + 1, iz), ux), lerp(h2(ix, iz + 1), h2(ix + 1, iz + 1), ux), uz);
}
const fbm = (x, z, o = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return s; };

// ---------------------------------------------------------------------------------------------------------------
// the ground: a beach profile across the bay (monotone cubic through surveyed-looking control points), curved into a
// bay, with a rocky point on the west side.
const PROFILE = [[60, 6.2], [22, 5.0], [15, 4.45], [9, 3.75], [4, 3.05], [-2, 2.2], [-8, 1.35], [-13, 0.7], [-18, 0.2], [-24, -0.25], [-34, -0.8], [-55, -1.7], [-90, -3.0], [-160, -4.6], [-320, -7], [-900, -9.5], [-4000, -12]];
const profile = (() => {
  const P = PROFILE.slice().reverse(); // increasing z
  const n = P.length, xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
  const d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m.push(d[0]); for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2); m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
  return (z) => {
    if (z <= xs[0]) return ys[0]; if (z >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (z > xs[i + 1]) i++;
    const hh = xs[i + 1] - xs[i], t = (z - xs[i]) / hh, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * hh * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * hh * m[i + 1];
  };
})();
const bayZ = (x, z) => z + 0.0028 * x * x + 0.012 * x;
// the rocky point: rises west of x = -9, reaches out to about z = -55
const pointEdge = (z) => 3 + (z - 12) * 0.06;
function pointMask(x, z) { const e = pointEdge(z); return sstep(e + 1, e - 7.5, x) * sstep(-82, -50, z) * sstep(34, 18, z); }
export function ground(x, z) {
  const zz = bayZ(x, z);
  let y = profile(zz);
  y += (fbm(x * 0.09, z * 0.09, 3) - 0.5) * 0.18 * sstep(-80, -5, zz);         // low sand bars and hollows
  const pm = pointMask(x, z);
  if (pm > 0) {
    const rock = (fbm(x * 0.21 + 7, z * 0.21 - 3, 4) - 0.45) * 2.6 + (fbm(x * 0.9 - 2, z * 0.9 + 5, 3) - 0.5) * 0.7;
    let hgt = pm * (7.2 + rock * (0.6 + 0.4 * pm)) * sstep(0, 1, pm * 1.2);
    const th = 0.62, f = hgt / th, fl = Math.floor(f);
    hgt = (fl + sstep(0.55, 1, f - fl)) * th * 0.8 + hgt * 0.2;
    y = Math.max(y, y + hgt - (1 - pm) * 0.6);
  }
  return y;
}
const rockiness = (x, z) => clamp(pointMask(x, z) * 1.6 - 0.12);

// ---------------------------------------------------------------------------------------------------------------
// shared shader bits: the intertidal look (wet sand, barnacles and weed by height above chart datum) and caustics
const NOISE_GLSL = /* glsl */`
float tHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float tNoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(tHash(i), tHash(i + vec2(1, 0)), u.x), mix(tHash(i + vec2(0, 1)), tHash(i + vec2(1, 1)), u.x), u.y); }
float tFbm(vec2 p){ return tNoise(p) * 0.5 + tNoise(p * 2.03) * 0.25 + tNoise(p * 4.1) * 0.125 + tNoise(p * 8.3) * 0.0625; }
float poolCaustic(vec2 p, float t){
  vec2 q = p * 1.35; float c = 0.0;
  for (int i = 0; i < 3; i++) {
    q += vec2(sin(q.y * 1.9 + t * 0.55 + float(i) * 1.7), cos(q.x * 1.7 - t * 0.47 + float(i) * 2.3)) * 0.42;
    c += 1.0 / (1.0 + 26.0 * abs(sin(q.x * 2.2) * sin(q.y * 2.4)));
  }
  return pow(c / 3.0, 2.6) * 2.4;
}`;

function coastPatch(material, U, { sand = false, rock = false, timber = false } = {}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCoast; attribute float aRock; varying float vRock;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 cw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          cw = instanceMatrix * cw;
        #endif
        vCoast = (modelMatrix * cw).xyz;
        vRock = ${sand ? 'aRock' : rock ? '1.0' : '0.0'};`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vCoast; varying float vRock;
        uniform sampler2D shoreDetail;
        uniform float hasShore;
        // A reflected tile keeps adjacent atlas cells out of the footprint.
        // Fade it before a texel spans a whole feature at glancing angles.
        vec3 strandSample(vec2 q, vec2 origin){
          vec2 tile=1.0-abs(mod(q,2.0)-1.0);
          return texture2D(shoreDetail,origin+vec2(.015)+tile*.47).rgb;
        }
        uniform float uTime; uniform float uWaterY; uniform float uWetTo; uniform float uStrand; uniform float uCaustic; uniform vec3 uCausticColor;
        ${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float cY = vCoast.y;
        float shoreRelief = 0.0;
        float shoreFade = hasShore * (1.0 - smoothstep(14., 58., distance(cameraPosition, vCoast)));
        float wetness = 1.0 - smoothstep(uWetTo, uWetTo + 0.22, cY + (tNoise(vCoast.xz * 1.7) - 0.5) * 0.12);
        ${sand ? `
        // sand: fine ripples and shell grit; darker and glossier where the tide has been
        float grit = tNoise(vCoast.xz * 9.0) * 0.6 + tNoise(vCoast.xz * 31.0) * 0.4;
        float ripple = sin(dot(vCoast.xz, vec2(0.36, 2.1)) + tNoise(vCoast.xz * 0.6) * 5.0) * 0.5 + 0.5;
        float onFlat = 1.0 - smoothstep(2.6, 3.4, cY);
        float patchy = tFbm(vCoast.xz * 0.18);
        vec2 flatUv=mat2(.86,.51,-.51,.86)*vCoast.xz;
        vec3 shell=strandSample(flatUv*.73+patchy*.20,vec2(.5,0.));
        float chip = dot(shell,vec3(.25,.63,.12))-.58;
        float gritWeight=shoreFade*(1.0-vRock)*(.34+.52*smoothstep(.3,.75,patchy));
        diffuseColor.rgb *= 1.0+gritWeight*(chip*1.55+(shell-shell.g)*.31);
        shoreRelief+=chip*gritWeight*.46;
        diffuseColor.rgb *= mix(1.0, 0.86 + 0.2 * grit, 1.0 - vRock) * mix(1.0, 0.92 + 0.12 * ripple, onFlat * (1.0 - vRock)) * (0.93 + 0.12 * patchy);
        // the strandline: weed and shell grit left where the last high tide reached
        float sl = 1.0 - smoothstep(0.0, 0.09, abs(cY - uStrand + (tNoise(vCoast.xz * 0.9) - 0.5) * 0.08));
        float bits = smoothstep(0.55, 0.8, tNoise(vCoast.xz * vec2(3.0, 7.0)) * 0.6 + tNoise(vCoast.xz * 13.0) * 0.4);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.17, 0.14, 0.08), vec3(0.86, 0.83, 0.76), step(0.93, tNoise(vCoast.xz * 29.0))), sl * bits * (1.0 - vRock) * 0.85);
        ` : ''}
        ${timber ? `
        float grain = tNoise(vec2((vCoast.x - vCoast.z) * 22.0, vCoast.y * 0.9)) * 0.7 + tNoise(vec2((vCoast.x + vCoast.z) * 9.0, vCoast.y * 0.3)) * 0.3;
        vec3 bark=strandSample(vec2((vCoast.x-vCoast.z)*1.4,cY*.49),vec2(0.));
        float fissure=dot(bark,vec3(.3,.58,.12))-.37;
        diffuseColor.rgb *= (.89 + .21 * grain) * (1.0 + 1.25 * fissure * shoreFade);
        shoreRelief+=fissure*shoreFade*.72;
        ` : ''}
        ${sand || rock ? `
        float strata = sin(cY * 7.5 + tNoise(vCoast.xz * 0.35) * 3.0) * 0.5 + 0.5;
        vec3 gn2 = normalize(cross(dFdx(vCoast), dFdy(vCoast))); vec3 tw2 = abs(gn2) / (abs(gn2.x) + abs(gn2.y) + abs(gn2.z) + 1e-4);
        float rn = tNoise(vCoast.zy * 4.0) * tw2.x + tNoise(vCoast.xz * 4.0) * tw2.y + tNoise(vCoast.xy * 4.0) * tw2.z;
        vec3 rockUv=vCoast*.58+rn*.043;
        vec3 basalt = strandSample(rockUv.zy,vec2(0.))*tw2.x + strandSample(rockUv.xz,vec2(0.))*tw2.y + strandSample(rockUv.xy,vec2(0.))*tw2.z;
        float fracture = dot(basalt,vec3(.24,.64,.12))-.36;
        float rockTone = max(.26,.86 + .18 * strata + (rn - .5)*.2 + shoreFade*fracture*1.48);
        shoreRelief+=fracture*shoreFade*vRock;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * rockTone * vec3(1.02, 1.0, 0.95), ${sand ? 'smoothstep(0.3, 0.7, vRock)' : '1.0'});
        ` : ''}
        ${sand || rock || timber ? `
        // the intertidal: barnacle band near high water, brown weed below it, green weed near low water
        float rk = ${timber ? '0.75' : 'vRock'};
        float band = (1.0 - smoothstep(3.35, 3.75, cY)) * rk;
        float barn = smoothstep(2.55, 2.95, cY) * band;
        float weed = (1.0 - smoothstep(2.25, 2.85, cY)) * band;
        float speck = tNoise(vCoast.xz * 23.0 + vCoast.y * 17.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.43, 0.42, 0.39) * (0.8 + 0.5 * speck), barn * 0.55);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.16, 0.14, 0.07), vec3(0.11, 0.17, 0.07), 1.0 - smoothstep(0.6, 1.6, cY)) * (0.8 + 0.4 * speck), weed * 0.78);
        ` : ''}
        diffuseColor.rgb *= mix(1.0, ${timber ? '0.62' : '0.58'}, wetness);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, ${sand ? '0.3' : '0.42'}, wetness);
        roughnessFactor = clamp(roughnessFactor - shoreRelief*.42,.16,.98);
        ${sand ? `float film = 1.0 - smoothstep(0.0, 0.32, vCoast.y - uWaterY); roughnessFactor = mix(roughnessFactor, 0.06, film * (1.0 - vRock));` : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        // Convert pigment relief into a tangent-plane normal in view space.
        vec3 shoreDx=dFdx(vViewPosition), shoreDy=dFdy(vViewPosition);
        vec3 axisX=cross(shoreDy,normal), axisY=cross(normal,shoreDx);
        float jac=dot(shoreDx,axisX);
        vec3 gritGrad=(axisX*dFdx(shoreRelief)+axisY*dFdy(shoreRelief))*sign(jac)/max(abs(jac),1.e-8);
        normal=normalize(normal+gritGrad*min(.004,.33/max(length(gritGrad),.01)));
        ${sand || rock ? `{
          float rk2 = ${sand ? 'smoothstep(0.35, 0.75, vRock)' : '1.0'};
          // triplanar: noise is read in the plane the surface faces, so cliffs do not streak
          vec3 gn = normalize(cross(dFdx(vCoast), dFdy(vCoast)));
          vec3 tw = pow(abs(gn), vec3(4.0)); tw /= (tw.x + tw.y + tw.z + 1e-4);
          float e = 0.07;
          #define RN(P) (tFbm((P) * 1.6) + 0.35 * tNoise((P) * 7.0))
          vec3 P0 = vCoast;
          float hX = RN(P0.zy), hY = RN(P0.xz), hZ = RN(P0.xy);
          float dXa = RN(P0.zy + vec2(e, 0.0)) - hX, dXb = RN(P0.zy + vec2(0.0, e)) - hX;
          float dYa = RN(P0.xz + vec2(e, 0.0)) - hY, dYb = RN(P0.xz + vec2(0.0, e)) - hY;
          float dZa = RN(P0.xy + vec2(e, 0.0)) - hZ, dZb = RN(P0.xy + vec2(0.0, e)) - hZ;
          vec3 bump = (vec3(0.0, -dXb, -dXa) * tw.x + vec3(-dYa, 0.0, -dYb) * tw.y + vec3(-dZa, -dZb, 0.0) * tw.z) / e * 0.5 * rk2;
          bump.y += -(sin(vCoast.y * 7.5) * 0.5) * 0.25 * rk2 * (1.0 - tw.y);
          normal = normalize(normal + mat3(viewMatrix) * bump);
        }` : ''}
        ${sand ? `{
          // ripple marks on the tidal flat, faded with distance so they never shimmer
          vec2 pp = vCoast.xz; float fade = 1.0 - smoothstep(9.0, 38.0, length(cameraPosition.xz - pp));
          float warp = tNoise(pp * 0.45) * 5.0;
          vec2 k1 = vec2(0.42, 3.4); float a1 = dot(pp, k1) + warp;
          vec2 g = k1 * cos(a1) * 0.045 * fade;
          vec2 k2 = vec2(0.9, 0.35); g += k2 * cos(dot(pp, k2) + tNoise(pp * 0.1) * 6.0) * 0.06 * (1.0 - smoothstep(30.0, 90.0, length(cameraPosition.xz - pp)));
          g *= (1.0 - smoothstep(2.4, 3.3, vCoast.y)) * (1.0 - vRock);
          normal = normalize(normal + mat3(viewMatrix) * vec3(-g.x, 0.0, -g.y));
        }` : ''}`)
      .replace('#include <opaque_fragment>', `
        float coastD = uWaterY - vCoast.y;
        if (coastD > 0.0 && uCaustic > 0.0) {
          float cz = poolCaustic(vCoast.xz * 0.55 + vec2(vCoast.y * 0.35), uTime);
          outgoingLight += diffuseColor.rgb * uCausticColor * cz * uCaustic * exp(-coastD * 0.9) * smoothstep(0.0, 0.12, coastD);
        }
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'coast' + (sand ? 's' : '') + (rock ? 'r' : '') + (timber ? 't' : '');
  return material;
}

// ---------------------------------------------------------------------------------------------------------------
// Pōhutukawa, ported from Kate's homepage house scene (agency-home/hero/scene.js): individual leaves in clusters,
// crimson brush flowers, recursive limbs. Only the pōhutukawa path is kept.
class BotanicalMeshBuilder {
  constructor() { this.positions = []; this.normals = []; this.colors = []; this.indices = []; }
  addVertex(x, y, z, nx, ny, nz, col) { const idx = this.positions.length / 3; this.positions.push(x, y, z); this.normals.push(nx, ny, nz); this.colors.push(col.r, col.g, col.b); return idx; }
  addTri(a, b, c) { this.indices.push(a, b, c); }
  addBranch({ points, rStart, rEnd, radialSegs = 5, color }) {
    const rings = [], c = new THREE.Color();
    for (let i = 0; i < points.length; i++) {
      const t = i / (points.length - 1), p = points[i], rad = rStart * (1 - t) + rEnd * t;
      const tangent = (i < points.length - 1 ? points[i + 1].clone().sub(p) : p.clone().sub(points[i - 1])).normalize();
      const up = Math.abs(tangent.y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0);
      const side = new THREE.Vector3().crossVectors(tangent, up).normalize(), bin = new THREE.Vector3().crossVectors(tangent, side).normalize();
      c.copy(color).multiplyScalar(0.84 + t * 0.2);
      const ring = [];
      for (let j = 0; j < radialSegs; j++) {
        const a = (j / radialSegs) * Math.PI * 2;
        const nx = side.x * Math.cos(a) + bin.x * Math.sin(a), ny = side.y * Math.cos(a) + bin.y * Math.sin(a), nz = side.z * Math.cos(a) + bin.z * Math.sin(a);
        ring.push(this.addVertex(p.x + nx * rad, p.y + ny * rad, p.z + nz * rad, nx, ny, nz, c));
      }
      rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < radialSegs; j++) { const jn = (j + 1) % radialSegs; this.addTri(rings[i][j], rings[i][jn], rings[i + 1][j]); this.addTri(rings[i][jn], rings[i + 1][jn], rings[i + 1][j]); }
  }
  addBead({ center, rx, ry, rz, dir, colorBase, colorTip }) {
    const cTip = colorTip || colorBase, up = dir.clone().normalize();
    const ref = Math.abs(up.y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0);
    const s1 = new THREE.Vector3().crossVectors(up, ref).normalize(), s2 = new THREE.Vector3().crossVectors(up, s1).normalize();
    const v = (o, s, n) => this.addVertex(center.x + o.x * s, center.y + o.y * s, center.z + o.z * s, n.x, n.y, n.z, colorBase);
    const iT = this.addVertex(center.x + up.x * ry, center.y + up.y * ry, center.z + up.z * ry, up.x, up.y, up.z, cTip);
    const iB = v(up, -ry, up.clone().negate()), iA = v(s1, rx, s1), iC = v(s2, rz, s2), iD = v(s1, -rx, s1.clone().negate()), iE = v(s2, -rz, s2.clone().negate());
    this.addTri(iT, iA, iC); this.addTri(iT, iC, iD); this.addTri(iT, iD, iE); this.addTri(iT, iE, iA);
    this.addTri(iB, iC, iA); this.addTri(iB, iD, iC); this.addTri(iB, iE, iD); this.addTri(iB, iA, iE);
  }
  addStarFlower(center, faceDir, radius, petals, petalCol, centerCol) {
    const fwd = faceDir.clone().normalize(), ref = Math.abs(fwd.y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0);
    const u = new THREE.Vector3().crossVectors(fwd, ref).normalize(), v = new THREE.Vector3().crossVectors(fwd, u).normalize();
    for (let p = 0; p < petals; p++) {
      const a = (p / petals) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const pDir = u.clone().multiplyScalar(ca).addScaledVector(v, sa), pSide = u.clone().multiplyScalar(-sa).addScaledVector(v, ca);
      const pLen = radius * (p % 2 === 0 ? 1.04 : 0.94), pWid = radius * 0.24;
      const base = center.clone().addScaledVector(pDir, radius * 0.08);
      const mid = center.clone().addScaledVector(pDir, pLen * 0.52).addScaledVector(fwd, radius * 0.06);
      const tip = center.clone().addScaledVector(pDir, pLen).addScaledVector(fwd, -radius * 0.12);
      const i0 = this.addVertex(base.x, base.y, base.z, fwd.x, fwd.y, fwd.z, petalCol);
      const iL = this.addVertex(mid.x - pSide.x * pWid, mid.y - pSide.y * pWid, mid.z - pSide.z * pWid, fwd.x, fwd.y, fwd.z, petalCol);
      const iR = this.addVertex(mid.x + pSide.x * pWid, mid.y + pSide.y * pWid, mid.z + pSide.z * pWid, fwd.x, fwd.y, fwd.z, petalCol);
      const iT = this.addVertex(tip.x, tip.y, tip.z, fwd.x, fwd.y, fwd.z, petalCol);
      this.addTri(i0, iL, iT); this.addTri(i0, iT, iR);
    }
    this.addBead({ center: center.clone().addScaledVector(fwd, radius * 0.2), rx: radius * 0.2, ry: radius * 0.2, rz: radius * 0.2, dir: fwd, colorBase: centerCol, colorTip: new THREE.Color('#ffd014') });
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.setIndex(this.indices); g.computeVertexNormals(); g.computeBoundingBox();
    // round the crown's normals outward so it reads as one soft mass in light
    const pos = g.attributes.position, norm = g.attributes.normal, bb = g.boundingBox, c = bb.getCenter(new THREE.Vector3());
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.set(pos.getX(i) - c.x, Math.max(0.05, pos.getY(i) - bb.min.y - (bb.max.y - bb.min.y) * 0.38), pos.getZ(i) - c.z).normalize();
      n.set(norm.getX(i), norm.getY(i), norm.getZ(i)).lerp(v, 0.5).normalize();
      norm.setXYZ(i, n.x, n.y, n.z);
    }
    g.computeBoundingSphere(); return g;
  }
}
function addLeaf(b, at, dir, len, wid, col, colTip, crownC) {
  const d = dir.clone().normalize(), ref = Math.abs(d.y) > 0.9 ? V3(1, 0, 0) : V3(0, 1, 0);
  const side = new THREE.Vector3().crossVectors(d, ref).normalize();
  const fromC = at.clone().sub(crownC);
  const n = fromC.clone().normalize().multiplyScalar(0.68).add(V3(0, 0.42, 0)).normalize();
  const crownAO = 0.62 + 0.38 * Math.min(1, fromC.length() / 2.2);
  const c0 = col.clone().multiplyScalar(crownAO * 0.92), c1 = colTip.clone().multiplyScalar(crownAO * 1.04);
  const pLow = at.clone().addScaledVector(d, len * 0.32), pHigh = at.clone().addScaledVector(d, len * 0.72), tip = at.clone().addScaledVector(d, len);
  const arch = n.clone().multiplyScalar(len * 0.09), w1 = wid * 0.92, w2 = wid * 0.74;
  const P = (p, s, w, k) => b.addVertex(p.x + side.x * w * s + arch.x * k, p.y + side.y * w * s + arch.y * k, p.z + side.z * w * s + arch.z * k, n.x, n.y, n.z, k === 1 ? c0 : c1);
  const i0 = b.addVertex(at.x, at.y, at.z, n.x, n.y, n.z, c0);
  const i1 = P(pLow, 1, w1, 1), i2 = P(pLow, -1, w1, 1), i3 = P(pHigh, 1, w2, 0.8), i4 = P(pHigh, -1, w2, 0.8);
  const i5 = b.addVertex(tip.x, tip.y, tip.z, n.x, n.y, n.z, c1);
  b.addTri(i0, i1, i2); b.addTri(i1, i3, i2); b.addTri(i2, i3, i4); b.addTri(i3, i5, i4);
}
function addLeafCluster(b, at, out, P, rand, crownC) {
  const cA = new THREE.Color(), cB = new THREE.Color();
  for (let k = 0; k < P.leavesPerTip; k++) {
    const off = V3(rand() - 0.5, (rand() - 0.35) * 0.8, rand() - 0.5).multiplyScalar(P.clusterR);
    const dir = out.clone().multiplyScalar(0.6).add(V3((rand() - 0.5) * 1.55, 0.28, (rand() - 0.5) * 1.55)).normalize();
    const v = 0.80 + rand() * 0.34;
    cA.copy(P.leafCol).multiplyScalar(v); cB.copy(P.leafTip).multiplyScalar(v);
    addLeaf(b, at.clone().add(off), dir, P.leaf * (0.75 + rand() * 0.45), P.leaf * P.leafW, cA, cB, crownC);
  }
  if (rand() < P.flowerP) for (let f = 0; f < P.flowersPerTip; f++) {
    const q = at.clone().add(V3(rand() - 0.5, rand() * 0.55, rand() - 0.5).multiplyScalar(P.clusterR * 0.88));
    b.addStarFlower(q, out.clone().add(V3(0, 0.9, 0)).normalize(), P.flowerR, P.flowerPetals, P.flowerCol, P.flowerCol2);
  }
}
function growPohutukawa(P, rand) {
  const b = new BotanicalMeshBuilder();
  const crownC = V3(0, P.H * P.crownMid, 0);
  const grow = (p, dir, len, r, depth) => {
    const bend = V3((rand() - 0.5) * P.gnarl, (rand() - 0.5) * P.gnarl * 0.5, (rand() - 0.5) * P.gnarl);
    const d2 = dir.clone().add(bend).add(V3(0, -P.droop * (1 - depth / P.depth), 0)).normalize();
    const mid = p.clone().addScaledVector(dir, len * 0.5).addScaledVector(bend, len * 0.15);
    const end = mid.clone().addScaledVector(d2, len * 0.5);
    b.addBranch({ points: [p, mid, end], rStart: r, rEnd: r * 0.62, radialSegs: depth >= P.depth - 1 ? 8 : depth > 1 ? 5 : 4, color: P.bark });
    if (depth <= 0) { addLeafCluster(b, end, end.clone().sub(crownC).setY(0).normalize(), P, rand, crownC); return; }
    if (depth <= 1) addLeafCluster(b, mid, mid.clone().sub(crownC).setY(0).normalize(), { ...P, leavesPerTip: Math.round(P.leavesPerTip * 0.6), flowerP: 0 }, rand, crownC);
    const n = P.kids + (rand() < 0.4 ? 1 : 0), base = rand() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const az = base + (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.6;
      const perp = V3(Math.cos(az), 0, Math.sin(az));
      const cd = d2.clone().multiplyScalar(Math.cos(P.spread)).addScaledVector(perp, Math.sin(P.spread)).add(V3(0, P.rise, 0)).normalize();
      const radial = end.clone().setY(0); if (radial.lengthSq() > 0.01) cd.addScaledVector(radial.normalize(), P.outward).normalize();
      grow(end, cd, len * P.lenRatio * (0.85 + rand() * 0.3), r * P.rRatio, depth - 1);
    }
  };
  const fills = Math.round(P.H * P.fill);
  for (let k = 0; k < fills; k++) {
    const u = rand() * Math.PI * 2, v = Math.acos(2 * rand() - 1) * 0.75, rr = Math.pow(rand(), 0.4);
    const out = V3(Math.sin(v) * Math.cos(u), Math.cos(v) * 0.6, Math.sin(v) * Math.sin(u));
    addLeafCluster(b, crownC.clone().add(V3(out.x * P.H * P.crownW * rr, out.y * P.H * 0.3 * rr, out.z * P.H * P.crownW * rr)), out.clone().setY(0).normalize(), P, rand, crownC);
  }
  for (let s = 0; s < P.stems; s++) {
    const az = (s / P.stems) * Math.PI * 2 + rand() * 0.8;
    grow(V3(Math.cos(az) * 0.05, -0.05, Math.sin(az) * 0.05), V3(Math.cos(az) * P.stemLean, 1, Math.sin(az) * P.stemLean).normalize(), P.H * P.trunkFrac, P.r0, P.depth);
  }
  return b.build();
}
function makePohutukawa(lite, seed) {
  const g = growPohutukawa({
    H: 4.4, crownW: 0.88, leaf: 0.118, leafW: 0.29, leavesPerTip: Math.round(52 * (lite ? 0.36 : 0.6)), clusterR: 0.56,
    leafCol: new THREE.Color('#23421f'), leafTip: new THREE.Color('#4f6f3b'), flowerP: 0.72, flowersPerTip: 6, flowerR: 0.085, flowerPetals: 16,
    flowerCol: new THREE.Color('#b0101c'), flowerCol2: new THREE.Color('#e62934'),
    stems: 4, stemLean: 0.85, trunkFrac: 0.22, r0: 0.20, depth: 5, kids: 2, spread: 0.78, rise: 0.0, outward: 0.45, lenRatio: 0.72, rRatio: 0.60,
    gnarl: 0.45, droop: 0.05, crownMid: 0.48, bark: new THREE.Color('#5a4c40'), fill: lite ? 14 : 22,
  }, mulberry32(seed));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.72, metalness: 0 }));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------------------------------------------------------
// moored keelboats: a lofted hull, deck, cabin, mast and a covered mainsail
function makeYacht(len, hullColor, coverColor, rand) {
  const g = new THREE.Group();
  const N = 18, M = 9, B = len * 0.17, D = len * 0.09, pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;                                       // 0 stern, 1 bow
    const beam = B * Math.pow(Math.sin(Math.PI * Math.min(1, 0.18 + u * 0.86)), 0.75) * (u > 0.92 ? (1 - u) / 0.08 * 0.6 + 0.4 : 1);
    const sheer = D * 0.55 + D * 0.25 * Math.pow(u, 2.2);
    const keel = -D * (0.45 + 0.15 * Math.sin(Math.PI * u));
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI;                         // across the hull: deck edge, bottom, deck edge
      const sx = -Math.cos(a), sy = Math.sin(a);
      pos.push(sx * beam * Math.pow(Math.abs(Math.sin(a * 0.5 + Math.PI / 4)), 0.1), lerp(sheer, keel, Math.pow(sy, 1.6)), (u - 0.5) * len);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b2 = a + M + 1; idx.push(a, b2, a + 1, b2, b2 + 1, a + 1); }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setIndex(idx); hg.computeVertexNormals();
  const hull = new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.32, side: THREE.DoubleSide }));
  hull.material.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHy = position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHy;').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.07, 0.1), step(vHy, ' + (-D * 0.05).toFixed(3) + '));\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.18, 0.32), step(abs(vHy - ' + (D * 0.12).toFixed(3) + '), ' + (D * 0.05).toFixed(3) + '));');
  };
  g.add(hull);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(B * 1.6, D * 0.12, len * 0.8), new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.6 }));
  deck.position.set(0, D * 0.6, -len * 0.04); g.add(deck);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(B * 1.05, D * 0.55, len * 0.3), new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.4 }));
  cabin.position.set(0, D * 0.9, -len * 0.02); g.add(cabin);
  const mastH = len * 1.35;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(len * 0.007, len * 0.009, mastH, 6), new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.3, metalness: 0.6 }));
  mast.position.set(0, D * 0.6 + mastH / 2, len * 0.08); g.add(mast);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(len * 0.016, len * 0.016, len * 0.42, 7), new THREE.MeshStandardMaterial({ color: coverColor, roughness: 0.7 }));
  boom.rotation.x = Math.PI / 2; boom.position.set(0, D * 0.6 + len * 0.13, -len * 0.13); g.add(boom);
  const wire = new THREE.MeshBasicMaterial({ color: 0x4a4f55 });
  for (const [x, z] of [[0, len * 0.48], [0, -len * 0.46]]) {
    const top = V3(0, D * 0.6 + mastH, len * 0.08), bot = V3(x, D * 0.7, z), d = top.clone().sub(bot);
    const s = new THREE.Mesh(new THREE.CylinderGeometry(len * 0.002, len * 0.002, d.length(), 3), wire);
    s.position.copy(bot).lerp(top, 0.5); s.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); g.add(s);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  g.userData.phase = rand() * 10;
  return g;
}
// the small wooden dinghy pulled up above the high-water line
function makeDinghy() {
  const g = new THREE.Group();
  const L = 2.6, B = 0.62, D = 0.34, N = 12, M = 7, pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, beam = B * Math.pow(Math.sin(Math.PI * (0.12 + u * 0.88)), 0.7) * (u > 0.94 ? 0.5 : 1);
    for (let j = 0; j <= M; j++) { const a = (j / M) * Math.PI; pos.push(-Math.cos(a) * beam, D * (1 - Math.pow(Math.sin(a), 1.4)) + D * 0.18 * u * u, (u - 0.5) * L); }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setIndex(idx); hg.computeVertexNormals();
  const hull = new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ color: 0x2f5d73, roughness: 0.5, side: THREE.DoubleSide }));
  const inside = new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ color: 0xb08a5c, roughness: 0.7, side: THREE.BackSide }));
  inside.scale.setScalar(0.985); inside.position.y = 0.006;
  g.add(hull, inside);
  const wood = new THREE.MeshStandardMaterial({ color: 0x9c7650, roughness: 0.75 });
  for (const z of [-0.4, 0.45]) { const th = new THREE.Mesh(new THREE.BoxGeometry(B * 1.7, 0.03, 0.22), wood); th.position.set(0, D * 0.75, z); g.add(th); }
  for (const s of [-1, 1]) { const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.1, 5), wood); oar.rotation.x = Math.PI / 2; oar.rotation.z = s * 0.08; oar.position.set(s * 0.16, D * 0.8, 0.1); g.add(oar); }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// the tide board: white enamel, black decimetre marks and metre numbers, zero at chart datum
function tideBoardTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 2048;
  const x = c.getContext('2d');
  const top = 4.6, bottom = -0.4, ppm = c.height / (top - bottom);
  x.fillStyle = '#f3f0e8'; x.fillRect(0, 0, c.width, c.height);
  const Y = (m) => (top - m) * ppm;
  for (let dm = Math.ceil(bottom * 10); dm <= top * 10; dm++) {
    const m = dm / 10, y = Y(m);
    x.fillStyle = dm % 10 === 0 ? '#b3241c' : '#17191c';
    if (dm % 10 === 0) x.fillRect(0, y - 5, c.width, 10);
    else if (dm % 2 === 0) x.fillRect(0, y - 3, c.width * (dm % 5 === 0 ? 0.62 : 0.4), 6);
  }
  x.fillStyle = '#17191c'; x.font = 'bold 92px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let m = 0; m <= 4; m++) x.fillText(String(m), c.width * 0.66, Y(m + 0.5));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { tex: t, top, bottom };
}

// ---------------------------------------------------------------------------------------------------------------
// sky: gradient, sun and moon discs, soft fair-weather cloud, stars at night
function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uHorSun: { value: new THREE.Color() },
      uSunDir: { value: V3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uSunVis: { value: 1 },
      uMoonDir: { value: V3(0, -1, 0) }, uMoonFrac: { value: 0 }, uNight: { value: 0 }, uTime: { value: 0 }, uCloud: { value: new THREE.Color() },
    },
    vertexShader: /* glsl */`varying vec3 vDir; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vDir = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uZen; uniform vec3 uHor; uniform vec3 uHorSun; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uSunVis;
      uniform vec3 uMoonDir; uniform float uMoonFrac; uniform float uNight; uniform float uTime; uniform vec3 uCloud;
      varying vec3 vDir;
      ${NOISE_GLSL}
      float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vDir);
        float up = clamp(d.y, 0.0, 1.0);
        vec2 sxz = normalize(uSunDir.xz + 1e-5), dxz = normalize(d.xz + 1e-5);
        float toward = pow(max(dot(sxz, dxz), 0.0), 2.0);
        vec3 hor = mix(uHor, uHorSun, toward);
        vec3 col = mix(hor, uZen, pow(up, 0.48));
        col = mix(col, hor * 0.92, smoothstep(0.0, -0.08, d.y));
        float sd = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunCol * (pow(sd, 6.0) * 0.10 + pow(sd, 64.0) * 0.32) * uSunVis;
        // clouds on a dome above the bay
        vec2 cp = d.xz / (d.y + 0.12) * 1.6 + vec2(uTime * 0.004, uTime * 0.0015);
        float cl = tFbm(cp * 1.3) * 0.7 + tFbm(cp * 3.7 + 4.0) * 0.3;
        float cov = smoothstep(0.56, 0.78, cl) * smoothstep(0.02, 0.2, d.y) * (1.0 - smoothstep(0.55, 0.95, d.y));
        vec3 cc = mix(uCloud * 0.82, uCloud * 1.08 + uSunCol * 0.05 * uSunVis, smoothstep(0.55, 0.9, cl)) + uSunCol * pow(sd, 8.0) * 0.18 * uSunVis;
        col = mix(col, cc, cov * 0.85);
        // the sun's disc
        col += uSunCol * smoothstep(0.99996, 0.99999, sd) * 40.0 * uSunVis * (1.0 - cov);
        // stars and the moon at night
        if (uNight > 0.01) {
          vec3 sp = d * 260.0; vec3 id = floor(sp); float hs = h3(id);
          vec3 ctr = id + 0.5 + (vec3(h3(id + 1.3), h3(id + 2.7), h3(id + 5.1)) - 0.5) * 0.7;
          float star = smoothstep(0.3, 0.0, length(sp - ctr)) * step(0.975, hs) * pow((hs - 0.975) / 0.025, 2.0);
          col += vec3(0.9, 0.93, 1.0) * star * 1.3 * uNight * smoothstep(0.03, 0.25, d.y) * (1.0 - cov);
          col += vec3(0.55, 0.38, 0.22) * 0.12 * uNight * pow(max(0.0, -d.x * 0.7 + 0.3), 2.0) * exp(-max(d.y, 0.0) * 9.0);
        }
        float md = dot(d, uMoonDir);
        float mr = 0.0075;
        if (md > cos(mr) && uMoonDir.y > -0.02) {
          vec3 right = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0))); vec3 upv = cross(right, uMoonDir);
          vec2 q = vec2(dot(d, right), dot(d, upv)) / sin(mr);
          float r2 = dot(q, q);
          vec3 nrm = normalize(q.x * right + q.y * upv - sqrt(max(0.0, 1.0 - r2)) * uMoonDir);
          float lit = smoothstep(-0.06, 0.06, dot(nrm, normalize(uSunDir)));
          float disc = smoothstep(1.0, 0.92, r2);
          col = mix(col, vec3(0.95, 0.95, 0.9) * (0.06 + 1.25 * lit) * mix(1.0, 0.55, uSunVis), disc * (0.35 + 0.65 * uNight));
        }
        col += uZen * pow(max(dot(d, uMoonDir), 0.0), 40.0) * 0.25 * uMoonFrac * uNight;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// the water: Kate's pool water (refraction through the depth buffer with absorption, Fresnel, glint) taken out to sea,
// with a mirror pass for the far reflections and lapping at the edge of the sand.
function waterMaterial(normals) {
  return new THREE.ShaderMaterial({
    fog: false,
    uniforms: {
      tScene: { value: null }, tDepth: { value: null }, tReflect: { value: null }, tNormal: { value: normals },
      textureMatrix: { value: new THREE.Matrix4() }, uHasReflect: { value: 1 },
      uRes: { value: new THREE.Vector2(1, 1) }, uNear: { value: 0.5 }, uFar: { value: 40000 }, uTime: { value: 0 }, uWaterY: { value: 1.6 },
      uAbsorb: { value: V3(0.62, 0.21, 0.24) }, uScatter: { value: new THREE.Color(0.05, 0.13, 0.13) },
      uSkyZen: { value: new THREE.Color() }, uSkyHor: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uFogSun: { value: new THREE.Color() }, uFogDensity: { value: 1e-4 },
      uSunDir: { value: V3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uGlint: { value: 1 }, uFoamLight: { value: 1 }, uRipple: { value: 1 },
    },
    vertexShader: /* glsl */`
      uniform mat4 textureMatrix; varying vec4 vMirror; varying vec3 vWorld; varying vec3 vView;
      void main(){ vMirror = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vec4 v = viewMatrix * w; vView = v.xyz; gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */`
      #include <packing>
      uniform sampler2D tScene; uniform sampler2D tDepth; uniform sampler2D tReflect; uniform sampler2D tNormal; uniform float uHasReflect;
      uniform vec2 uRes; uniform float uNear; uniform float uFar; uniform float uTime; uniform float uWaterY;
      uniform vec3 uAbsorb; uniform vec3 uScatter; uniform vec3 uSkyZen; uniform vec3 uSkyHor; uniform vec3 uFog; uniform vec3 uFogSun; uniform float uFogDensity;
      uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uGlint; uniform float uFoamLight; uniform float uRipple;
      varying vec4 vMirror; varying vec3 vWorld; varying vec3 vView;
      ${NOISE_GLSL}
      float viewDepth(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar); }
      void main(){
        vec3 toEye = cameraPosition - vWorld; float dist = length(toEye); vec3 V = toEye / dist;
        vec2 p = vWorld.xz;
        vec3 n1 = texture2D(tNormal, p * 0.031 + vec2(uTime * 0.0045, uTime * 0.0031)).rgb * 2.0 - 1.0;
        vec3 n2 = texture2D(tNormal, p * 0.083 + vec2(-uTime * 0.0071, uTime * 0.0052)).rgb * 2.0 - 1.0;
        vec3 n3 = texture2D(tNormal, p * 0.0042 + vec2(uTime * 0.0011, -uTime * 0.0007)).rgb * 2.0 - 1.0;
        float far = smoothstep(25.0, 700.0, dist);
        float k = mix(0.30, 0.09, far) * uRipple;
        vec2 sl = (n1.xy * 0.5 + n2.xy * 0.32 * (1.0 - far) + n3.xy * 0.6) * k;
        // Short ripples in the shallows, filtered down before the horizon.
        vec2 cap = texture2D(tNormal,mat2(.76,-.65,.65,.76)*p*.183+uTime*vec2(.014,.011)).xy*2.-1.;
        sl+=cap*k*.17*(1.-smoothstep(9.,60.,dist));
        vec3 n = normalize(vec3(sl.x, 1.0, sl.y));
        vec2 suv = gl_FragCoord.xy / uRes;
        float surf = -vView.z;
        float baseDepth = viewDepth(suv);
        float thick = max(baseDepth - surf, 0.0);
        vec2 ruv = suv + n.xz * 0.045 * clamp(thick, 0.0, 1.5) / max(surf * 0.12, 1.0);
        float sceneZ = viewDepth(ruv);
        if (sceneZ < surf || any(lessThan(ruv,vec2(0.))) || any(greaterThan(ruv,vec2(1.)))) {
          ruv = suv; sceneZ = baseDepth;
        }
        float path = max(sceneZ - surf, 0.0) * length(vView) / surf;
        vec3 hit = cameraPosition - V * (sceneZ * length(vView) / surf);
        float column = clamp(uWaterY - hit.y, 0.0, 12.0);
        vec3 T = exp(-uAbsorb * (path + column * 0.55));
        vec3 refr = texture2D(tScene, ruv).rgb;
        vec3 body = refr * T + uScatter * (vec3(1.0) - T);
        vec3 R = reflect(-V, n); R.y = abs(R.y);
        vec3 refl = mix(uSkyHor, uSkyZen, pow(clamp(R.y, 0.0, 1.0), 0.5));
        if (uHasReflect > 0.5) {
          vec2 muv = vMirror.xy / vMirror.w + n.xz * mix(0.05, 0.0025, far);
          refl = texture2D(tReflect, muv).rgb;
        }
        float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
        vec3 col = mix(body, refl, fres);
        float sd = max(dot(R, normalize(uSunDir)), 0.0);
        float disc = mix(2150.,530.,clamp(fwidth(sd)*230.+far*.45,0.,1.));
        col += uSunCol * (pow(sd,disc) * (.0079*disc) + pow(sd, 90.0) * 0.22) * uGlint;
        // the water's edge: lapping, a little foam on the wettest sand, no hard line
        float lap = 0.018 + 0.022 * sin(uTime * 0.8 + p.x * 0.31 + tNoise(p * 0.4) * 4.0);
        float edge = 1.0 - smoothstep(0.0, 0.05, column - lap * 0.6);
        // A lace fringe and the retiring wash share the same displaced edge.
        // Pay for the bubble detail only in the narrow intertidal strip.
        float fringe = 1. - smoothstep(.014,.123,abs(column-.092-lap));
        if (column < .28 && far < 1.) {
          vec2 wash=p*vec2(2.2,5.)+vec2(uTime*.15,lap*3.);
          float flecks=tNoise(p*11.+n.xz*.75);
          float lather=tNoise(wash)*.7+flecks*.3;
          float foam=edge*smoothstep(.42,.85,lather)*.54
                    +fringe*smoothstep(.59,.82,lather)*.29;
          col=mix(col,vec3(.86,.88,.86)*uFoamLight,foam*(1.-far));
        }
        float toward = pow(max(dot(normalize(uSunDir.xz + 1e-5), normalize(-V.xz + 1e-5)), 0.0), 2.0);
        float f = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, mix(uFog, uFogSun, toward), f);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// ---------------------------------------------------------------------------------------------------------------
// distant land, true to bearing and distance from the eastern bays: Rangitoto's shield and summit cone, Motutapu
// behind it, and the low North Shore with Takarunga and Maungauika (North Head) to the west.
function farLand(scene, geometry) {
  const out = new THREE.Group();
  const place = (bearing, dist) => V3(Math.sin(bearing * Math.PI / 180) * dist, 0, -Math.cos(bearing * Math.PI / 180) * dist);
  const colors=[],c=new THREE.Color(),dark=new THREE.Color('#142b25'),light=new THREE.Color('#496243'),grass=new THREE.Color('#728449');
  const p=geometry.getAttribute('position');
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const rough=fbm(x*.016,z*.016,3);
    const field=sstep(8050,9220,Math.hypot(x,z))*sstep(.44,.59,Math.atan2(x,-z));
    c.copy(dark).lerp(light,.31*rough+clamp(y/360)*.33).lerp(grass,field*(.4+.53*rough));
    colors.push(c.r,c.g,c.b);
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const ridge=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96,side:THREE.DoubleSide}));
  ridge.name='Rangitoto and Motutapu · LINZ BA32';
  out.add(ridge);
  // the North Shore: a long low shore with two cones, Maungauika (North Head) and Takarunga
  const nsPos = [], nsIdx = [], nsCol = [], cc = new THREE.Color(), S = 120;
  for (let i = 0; i <= S; i++) for (let j = 0; j <= 4; j++) {
    const b = -118 + (i / S) * 100, dist = 2700 + j * 700 + Math.max(0, -b - 70) * 20;
    const p = place(b, dist);
    const cone = (bc, dc, hc, w) => hc * Math.exp(-Math.pow((b - bc) / w, 2)) * Math.exp(-Math.pow((dist - dc) / 900, 2));
    const y = j === 0 ? -3 : 14 + 22 * fbm(i * 0.12, j * 0.5, 2) + cone(-37, 3400, 50, 3.5) + cone(-47, 4100, 70, 3);
    nsPos.push(p.x, y, p.z); cc.set(j === 0 ? '#5d5a50' : '#34472f').lerp(new THREE.Color('#5d6a4e'), clamp(y / 90) * h2(i, j)); nsCol.push(cc.r, cc.g, cc.b);
  }
  for (let i = 0; i < S; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j, b = a + 5; nsIdx.push(a, b, a + 1, a + 1, b, b + 1); }
  const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(nsPos, 3)); ng.setAttribute('color', new THREE.Float32BufferAttribute(nsCol, 3)); ng.setIndex(nsIdx); ng.computeVertexNormals();
  out.add(new THREE.Mesh(ng, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide })));
  scene.add(out);
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// light by time of day, keyed on the sun's altitude in degrees
const MOODS = [
  { alt: -18, zen: '#0d1d40', hor: '#2a3d63', horSun: '#2e4068', sun: '#000000', sunI: 0, hemiS: '#5872a8', hemiG: '#1a2130', hemiI: 0.95, cloud: '#26344f', exp: 1.55 },
  { alt: -7, zen: '#1d3a6b', hor: '#6d7f9a', horSun: '#df9466', sun: '#000000', sunI: 0, hemiS: '#7688ad', hemiG: '#2f2c2e', hemiI: 0.9, cloud: '#8b7f7b', exp: 1.25 },
  { alt: -1, zen: '#3a68a8', hor: '#c2bdb2', horSun: '#f5a868', sun: '#ff9250', sunI: 0.7, hemiS: '#a9bbd8', hemiG: '#665146', hemiI: 0.85, cloud: '#f0c39a', exp: 1.05 },
  { alt: 5, zen: '#3f78c6', hor: '#dcd8cc', horSun: '#f7c98e', sun: '#ffc27e', sunI: 2.1, hemiS: '#bcd1ee', hemiG: '#7a6650', hemiI: 1.05, cloud: '#f7e6cf', exp: 1.0 },
  { alt: 14, zen: '#327fdc', hor: '#cfe2f1', horSun: '#f1e6d2', sun: '#ffeacb', sunI: 2.9, hemiS: '#c8ddf6', hemiG: '#8a7860', hemiI: 1.2, cloud: '#ffffff', exp: 1.0 },
  { alt: 40, zen: '#2c7ce0', hor: '#cbe1f3', horSun: '#e3edf3', sun: '#fff6ea', sunI: 3.3, hemiS: '#cfe2f8', hemiG: '#958369', hemiI: 1.3, cloud: '#ffffff', exp: 0.98 },
];
const COLOR_KEYS = ['zen', 'hor', 'horSun', 'sun', 'hemiS', 'hemiG', 'cloud'];
function mood(alt) {
  let i = 0; while (i < MOODS.length - 2 && alt > MOODS[i + 1].alt) i++;
  const a = MOODS[i], b = MOODS[i + 1], t = sstep(a.alt, b.alt, alt);
  const out = {};
  for (const k of COLOR_KEYS) out[k] = new THREE.Color(a[k]).lerp(new THREE.Color(b[k]), t);
  for (const k of ['sunI', 'hemiI', 'exp']) out[k] = lerp(a[k], b[k], t);
  return out;
}
const dirOf = (alt, az) => { const a = alt * Math.PI / 180, z = az * Math.PI / 180; return V3(Math.sin(z) * Math.cos(a), Math.sin(a), -Math.cos(z) * Math.cos(a)); };

// ---------------------------------------------------------------------------------------------------------------
export async function createScene(holder, opts = {}) {
  const measuredLand = await islands(THREE,AbortSignal.timeout?.(12000));
  const phone = !!opts.phone, card = !!opts.card;
  const renderer = new THREE.WebGLRenderer({ ...(card ? {canvas: opts.canvas} : {}), antialias: !card, alpha: false, powerPreference: card ? 'default' : 'high-performance', preserveDrawingBuffer: !!opts.capture });
  if (card) opts.onRenderer?.(renderer);
  if (!renderer.capabilities.isWebGL2) { renderer.dispose(); throw new Error('WebGL 2 is not available'); }
  // Use the existing lightweight reflection path on software-only devices.
  // No GPU names are retained, transmitted or used by the tide calculations.
  const context=renderer.getContext()
  const info=context.getExtension('WEBGL_debug_renderer_info')
  const software=!!(info&&/SwiftShader|llvmpipe|softpipe|software rasterizer/i.test(context.getParameter(info.UNMASKED_RENDERER_WEBGL)))
  const low=!!opts.low||(software&&!card&&!opts.still&&!opts.capture)
  let shaderFailed = false;
  renderer.debug.onShaderError = () => { shaderFailed = true; };
  const dprCap = opts.dpr || (low ? (software?.86:1.25) : phone ? 1.6 : 1.75);

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const canvas = renderer.domElement;
  if (!card) canvas.setAttribute('role', 'img');
  if (!card) canvas.setAttribute('aria-label', 'A sandy Waitematā bay with a pōhutukawa on the rocky point, a jetty with a tide board and moored boats, looking out to Rangitoto. The water stands at the predicted height for the time shown.');

  const scene = new THREE.Scene();
  const fogCol = new THREE.Color();
  scene.fog = new THREE.FogExp2(fogCol, 1.32e-4);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 45000);

  const U = { shoreDetail:{value:null},hasShore:{value:0},uTime: { value: 0 }, uWaterY: { value: 1.6 }, uWetTo: { value: 2 }, uStrand: { value: 3 }, uCaustic: { value: 0.5 }, uCausticColor: { value: new THREE.Color(1, 0.97, 0.9) } };

  // ground
  const X0 = -150, X1 = 170, Z0 = -460, Z1 = 40;
  const xs = [], zs = [];
  const lite = low || phone;
  for (let x = X0; x <= X1;) { xs.push(x); x += Math.abs(x) < 50 ? (lite ? 1.3 : 0.9) : Math.abs(x) < 100 ? 2.5 : 6; }
  for (let z = Z1; z >= Z0;) { zs.push(z); z -= z > -70 ? (lite ? 0.9 : 0.6) : z > -160 ? 2.5 : 8; }
  const gp = [], gc = [], gr = [], gi = [], col = new THREE.Color();
  const sandDry = new THREE.Color('#dcc8a0'), sandLow = new THREE.Color('#c9b48d'), basalt = new THREE.Color('#8f8774'), grass = new THREE.Color('#6a7c40'), clay = new THREE.Color('#9a7b55');
  for (const z of zs) for (const x of xs) {
    const y = ground(x, z), rk = rockiness(x, z);
    gp.push(x, y, z);
    col.copy(sandLow).lerp(sandDry, sstep(1.2, 3.6, y));
    const n = fbm(x * 0.35, z * 0.35, 3);
    if (rk > 0) {
      const r = col.clone().lerp(basalt.clone().multiplyScalar(0.75 + 0.5 * n), sstep(0.05, 0.45, rk));
      col.copy(r);
      const top = sstep(7.4, 8.6, y) * sstep(0.6, 0.95, rk);
      col.lerp(grass.clone().multiplyScalar(0.8 + 0.4 * n), top);
      col.lerp(clay, sstep(0.4, 0.7, rk) * sstep(5.5, 7.6, y) * (1 - top) * 0.5);
    }
    gc.push(col.r, col.g, col.b); gr.push(rk);
  }
  const W = xs.length;
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, b = a + W; gi.push(a, a + 1, b, a + 1, b + 1, b); }
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3)); gg.setAttribute('aRock', new THREE.Float32BufferAttribute(gr, 1));
  gg.setIndex(gi); gg.computeVertexNormals();
  const groundMesh = new THREE.Mesh(gg, coastPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 }), U, { sand: true }));
  groundMesh.receiveShadow = true; groundMesh.castShadow = true;
  scene.add(groundMesh);

  // boulders on the point and a few reef rocks on the sand flat
  const rand = mulberry32(31);
  const rockGeos = [0, 1, 2].map((s) => {
    const g = new THREE.SphereGeometry(1, low || phone ? 14 : 22, low || phone ? 8 : 12); const p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + (fbm(v.x * 1.1 + s * 5, v.z * 1.1 + v.y * 1.5, 3) - 0.5) * 0.7 + (vnoise(v.x * 3 + s, v.y * 3 - v.z * 2) - 0.5) * 0.18; v.multiplyScalar(k); v.y = Math.min(0.42 + s * 0.05, Math.max(-0.4, v.y * 0.8)); v.x *= 1.2 + s * 0.2; v.z *= 1.05; p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return g;
  });
  const rockMat = coastPatch(new THREE.MeshStandardMaterial({ color: 0x7d7566, roughness: 0.88 }), U, { rock: true });
  const placed = [[], [], []];
  for (let k = 0; k < 110; k++) {
    const onPoint = k < 100;
    const zz = onPoint ? 10 - rand() * 64 : -12 - rand() * 12;
    const x = onPoint ? pointEdge(zz) + 1.2 - rand() * 5 : 3 + rand() * 8, z = zz;
    if (onPoint && pointMask(x, z) < 0.15) continue;
    if (onPoint && (ground(x, z) > 6.8 || pointMask(x, z) > 0.85)) continue;
    if (Math.hypot(x - 5.5, z - 9) < 16) continue;
    const s = onPoint ? 0.5 + rand() * 1.4 : 0.35 + rand() * 0.55;
    placed[k % 3].push([x, ground(x, z) - s * 0.25, z, s, rand() * 6.3]);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  const rockMeshes = [];
  placed.forEach((list, gi2) => {
    const im = new THREE.InstancedMesh(rockGeos[gi2], rockMat, list.length); rockMeshes.push(im);
    list.forEach(([x, y, z, s, r], i) => { q.setFromEuler(new THREE.Euler(rand() * 0.3, r, rand() * 0.3)); sc.set(s * (0.9 + rand() * 0.5), s, s * (0.9 + rand() * 0.5)); m4.compose(V3(x, y, z), q, sc); im.setMatrixAt(i, m4); });
    im.castShadow = true; im.receiveShadow = true; scene.add(im);
  });

  // the old wharf: a line of weathered piles walking out across the sand, the outermost carrying the tide board
  const timber = coastPatch(new THREE.MeshStandardMaterial({ color: 0x8a8174, roughness: 0.9 }), U, { timber: true });
  const pileGeo = new THREE.CylinderGeometry(0.19, 0.22, 1, 36, 12);
  // Salt-weathered end grain and hewn, slightly warped edges.
  const poles=pileGeo.attributes.position;
  for(let i=0;i<poles.count;i++){
    const x=poles.getX(i),y=poles.getY(i),z=poles.getZ(i);
    const r=1+(vnoise(x*18+8,z*18+12)-.5)*.078 + Math.sin(x*13+y*7)*.012;
    poles.setXYZ(i,x*r,y+(y>0.49?.006*(vnoise(x*22,z*22)-.5):0),z*r);
  }
  pileGeo.computeVertexNormals();
  const piles = [];
  for (let i = 0; i < 7; i++) {
    const x = 16 - i * 1.25, z = 3 - i * 3.0, bed = ground(x, z);
    const top = i === 6 ? 5.35 : 4.2 + h2(i, 9) * 1.1;
    piles.push([x, (top + bed - 1.2) / 2, z, top - (bed - 1.2), h2(i, 4) * 0.06]);
  }
  const pileMesh = new THREE.InstancedMesh(pileGeo, timber, piles.length);
  piles.forEach(([x, y, z, h, tilt], i) => { m4.compose(V3(x, y, z), q.setFromEuler(new THREE.Euler(tilt, 0, -tilt * 0.6)), V3(1, h, 1)); pileMesh.setMatrixAt(i, m4); });
  pileMesh.castShadow = true; pileMesh.receiveShadow = true; scene.add(pileMesh);
  // the tide board: zero at chart datum, so the water reads straight off it
  const [BX, , BZ] = piles[6];
  const BOARD_YAW = Math.atan2(8 - BX, 10 - BZ);
  const tb = tideBoardTexture();
  const boardH = tb.top - tb.bottom;
  const board = new THREE.Group();
  const backing = new THREE.Mesh(new THREE.BoxGeometry(0.34, boardH, 0.05), new THREE.MeshStandardMaterial({ color: 0xe4e0d6, roughness: 0.55 }));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.3, boardH), coastPatch(new THREE.MeshStandardMaterial({ map: tb.tex, roughness: 0.38 }), U, {}));
  face.position.z = 0.027;
  board.add(backing, face);
  backing.castShadow = true; backing.receiveShadow = true; face.receiveShadow = true;
  const boardOff = 0.24;
  board.position.set(BX + Math.sin(BOARD_YAW) * boardOff, (tb.top + tb.bottom) / 2, BZ + Math.cos(BOARD_YAW) * boardOff); board.rotation.y = BOARD_YAW;
  scene.add(board);
  const boardFace = (y) => V3(BX + Math.sin(BOARD_YAW) * (boardOff + 0.03), y, BZ + Math.cos(BOARD_YAW) * (boardOff + 0.03));

  // pōhutukawa on the point, leaning out over the sand
  const trees = [];
  const treeAt = (x, z, s, seed, lean) => {
    const t = makePohutukawa(low || phone, seed);
    t.scale.setScalar(s); t.position.set(x, ground(x, z) - 0.25, z);
    t.rotation.set(lean[0], seed * 0.7, lean[1]);
    scene.add(t); trees.push(t);
  };
  treeAt(-5.8, -20, 1.5, 11, [-0.05, -0.22]);
  treeAt(-4.4, -4, 1.3, 23, [0.0, -0.2]);

  // boats on moorings and a dinghy above the high-water mark
  const boats = [
    { g: makeYacht(9.5, 0xf4f2ec, 0x2b4f7a, rand), x: 30, z: -102, yaw: 0.6 },
    { g: makeYacht(11, 0xeceae4, 0x7a2b2b, rand), x: 62, z: -168, yaw: 0.9 },
    { g: makeYacht(8.5, 0xf1efe9, 0x24464a, rand), x: -12, z: -138, yaw: 0.4 },
    { g: makeYacht(12, 0xf3f1ea, 0x3a3f47, rand), x: 118, z: -260, yaw: 0.7 },
    { g: makeYacht(10, 0xefede6, 0x2b4f7a, rand), x: -60, z: -230, yaw: 0.5 },
  ];
  for (const b of boats) scene.add(b.g);
  const dinghy = makeDinghy();
  dinghy.position.set(4.6, ground(4.6, 12.2) + 0.02, 12.2); dinghy.rotation.y = 2.2; dinghy.rotation.z = 0.05;
  scene.add(dinghy);

  const far = farLand(scene, measuredLand);

  // sky and lights
  const sky = new THREE.Mesh(new THREE.SphereGeometry(30000, 48, 24), skyMaterial());
  sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x887766, 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true; sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 400 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  sun.target.position.set(6, 2, -12);
  scene.add(sun, sun.target);

  // image-based light from the live sky: rebuilt only when the sun or moon has moved enough to matter
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), sky.material);
  envScene.add(envSky);
  let envRT = null, envKey = '', envAt = 0;
  scene.environmentIntensity = 0.55;
  function refreshEnv(force) {
    const su = sky.material.uniforms, d = su.uSunDir.value;
    const key = Math.round(Math.asin(d.y) * 180 / Math.PI / 1.5) + ':' + Math.round(Math.atan2(d.x, -d.z) * 180 / Math.PI / 6) + ':' + Math.round(su.uNight.value * 10);
    const now = performance.now();
    if (key === envKey && !force) return true;
    if (!force && now - envAt < 220) return false;
    envKey = key; envAt = now;
    const old = envRT;
    envRT = pmrem.fromScene(envScene, 0.02, 0.1, 1000);
    scene.environment = envRT.texture;
    old?.dispose();
    return true;
  }

  // water and the passes it needs
  const [normals,shore] = card ? opts.surfaces : await Promise.all([
    new THREE.TextureLoader().loadAsync(new URL('./vendor/waternormals.jpg',import.meta.url).href),
    new THREE.TextureLoader().loadAsync(new URL('../ocean/reef-bed.webp',import.meta.url).href).catch(()=>null)
  ]);
  if(shore){
    shore.flipY=false;
    shore.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    U.shoreDetail.value=shore;
    U.hasShore.value=1;
  }
  normals.wrapS = normals.wrapT = THREE.RepeatWrapping;
  const wmat = waterMaterial(normals);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000), wmat);
  water.rotation.x = -Math.PI / 2; water.frustumCulled = false; scene.add(water);
  const gl = renderer.getContext();
  const floatOK = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const rtType = floatOK ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const rtScene = new THREE.WebGLRenderTarget(1, 1, { type: rtType });
  rtScene.depthTexture = new THREE.DepthTexture(1, 1); rtScene.depthTexture.type = THREE.UnsignedIntType;
  const useMirror = !low;
  const rtMirror = new THREE.WebGLRenderTarget(1, 1, { type: rtType });
  wmat.uniforms.tScene.value = rtScene.texture; wmat.uniforms.tDepth.value = rtScene.depthTexture; wmat.uniforms.tReflect.value = rtMirror.texture;
  wmat.uniforms.uHasReflect.value = useMirror ? 1 : 0;
  const mirrorCam = new THREE.PerspectiveCamera();
  const clipPlane = new THREE.Vector4(), plane = new THREE.Plane(), qv = new THREE.Vector4();

  // ---- state ----
  let strand = 3, width = 0, height = 0, level = 1.6, shownLevel = null, wetTo = 2, time = Date.now() / 1000, clock = 0, last = performance.now();
  let envDirty = true, paused = !!(opts.still || opts.reduced), active = true, visible = true, ready = false, dirtyShadow = true, frameCount = 0;
  let yaw = 0, pitch = 0, yawV = 0, pitchV = 0, drag = null;
  const camBase = { pos: V3(0, 0, 0), look: V3(0, 0, 0) };
  const sizeV = new THREE.Vector2();

  function frame() {
    const w = card ? canvas.width : holder.clientWidth, h = card ? canvas.height : holder.clientHeight;
    if (w < 2 || h < 2) return false;
    if (w !== width || h !== height) {
      width = w; height = h;
      const uncapped=opts.dpr||opts.capture||opts.still;
      const limit=uncapped?Infinity:Math.sqrt((low?1150000:phone?1500000:3000000)/(w*h));
      renderer.setDrawingBufferSize(w,h,card?1:Math.min(devicePixelRatio||1,dprCap,limit));
      renderer.getDrawingBufferSize(sizeV);
      const rs = phone || low ? 0.6 : 1; rtScene.setSize(Math.round(sizeV.x * rs), Math.round(sizeV.y * rs));
      if(useMirror)rtMirror.setSize(Math.round(sizeV.x * (phone ? 0.6 : 0.8)), Math.round(sizeV.y * (phone ? 0.6 : 0.8)));
      wmat.uniforms.uRes.value.copy(sizeV);
      const asp = w / h;
      // wide: the bay, the board and Rangitoto across the frame. Tall: in closer on the board and the water.
      if (asp >= 1.15) { camBase.pos.set(5.5, 4.75, 9); camBase.look.set(10.5, 1.3, -70); camera.fov = 31; }
      else if (asp >= 0.7) { camBase.pos.set(7, 4.85, 10.5); camBase.look.set(12.5, 2.3, -70); camera.fov = 42; }
      else { camBase.pos.set(7.5, 4.9, 11.5); camBase.look.set(13.5, 2.2, -70); camera.fov = 54; }
      if (opts.cam) { const c = opts.cam; camBase.pos.set(c[0], c[1], c[2]); camBase.look.set(c[3], c[4], c[5]); if (c[6]) camera.fov = c[6]; }
      camera.aspect = asp; camera.updateProjectionMatrix();
    }
    return true;
  }

  function placeCamera(t) {
    const drift = card ? 1 : opts.reduced || opts.still ? 0 : 1;
    if (card) t *= 7;
    const dx = Math.sin(t * 0.045) * 0.5 * drift, dy = Math.sin(t * 0.071) * 0.08 * drift;
    camera.position.set(camBase.pos.x + dx, camBase.pos.y + dy, camBase.pos.z);
    const look = camBase.look.clone();
    const dir = look.sub(camera.position);
    dir.applyAxisAngle(V3(0, 1, 0), -yaw);
    const right = V3().crossVectors(dir, V3(0, 1, 0)).normalize();
    dir.applyAxisAngle(right, pitch);
    camera.lookAt(camera.position.clone().add(dir));
    camera.updateMatrixWorld();
  }

  function applyLight() {
    const s = sunPosition(time), m = moonPosition(time);
    const md = mood(s.alt);
    const sunDir = dirOf(s.alt, s.az), moonDir = dirOf(m.alt, m.az);
    const night = sstep(-4, -14, s.alt);
    const su = sky.material.uniforms;
    su.uZen.value.copy(md.zen); su.uHor.value.copy(md.hor); su.uHorSun.value.copy(md.horSun);
    su.uSunDir.value.copy(sunDir); su.uSunCol.value.copy(md.sun).multiplyScalar(md.sunI > 0 ? 1 : 0); su.uSunVis.value = sstep(-3, 1, s.alt);
    su.uMoonDir.value.copy(moonDir); su.uMoonFrac.value = m.frac; su.uNight.value = night; su.uCloud.value.copy(md.cloud);
    hemi.color.copy(md.hemiS); hemi.groundColor.copy(md.hemiG); hemi.intensity = md.hemiI * 0.6;
    // the key light is the sun by day; at night the moon, if it is up, with its phase
    const moonLight = m.alt > 0 ? night * m.frac * 0.5 * sstep(0, 12, m.alt) : 0;
    if (s.alt > -2 || moonLight <= 0.01) {
      sun.position.copy(sun.target.position).addScaledVector(sunDir, 200);
      sun.color.copy(md.sun); sun.intensity = md.sunI * sstep(-2, 2, s.alt);
    } else {
      sun.position.copy(sun.target.position).addScaledVector(moonDir, 200);
      sun.color.set('#c9d6f2'); sun.intensity = moonLight;
    }
    const w = wmat.uniforms;
    w.uSkyZen.value.copy(md.zen); w.uSkyHor.value.copy(md.hor).lerp(md.horSun, 0.25);
    w.uSunCol.value.copy(s.alt > -2 ? md.sun : new THREE.Color('#d8e0f0')).multiplyScalar(s.alt > -2 ? md.sunI * 0.5 * sstep(-2, 2, s.alt) : moonLight * 3);
    w.uScatter.value.setRGB(0.045, 0.12, 0.125).multiplyScalar(lerp(0.18, 1, sstep(-10, 10, s.alt)));
    w.uFoamLight.value = lerp(0.22, 1, sstep(-10, 8, s.alt));
    fogCol.copy(md.hor).lerp(md.horSun, 0.15); scene.fog.color.copy(fogCol); w.uFog.value.copy(md.hor); w.uFogSun.value.copy(md.horSun);
    w.uSunDir.value.copy(s.alt > -2 ? sunDir : moonDir);
    U.uCaustic.value = 0.55 * sstep(5, 25, s.alt);
    renderer.toneMappingExposure = md.exp;
    dirtyShadow = true; envDirty = true;
    return { sun: s, moon: m };
  }

  function renderMirror() {
    // three.js Reflector maths (MIT): mirror the camera in the water plane, oblique near plane on the water
    const n = V3(0, 1, 0), wp = V3(0, water.position.y, 0), cp = V3().setFromMatrixPosition(camera.matrixWorld);
    const view = wp.clone().sub(cp); if (view.dot(n) > 0) return;
    view.reflect(n).negate().add(wp);
    const rot = new THREE.Matrix4().extractRotation(camera.matrixWorld);
    const lookAt = V3(0, 0, -1).applyMatrix4(rot).add(cp);
    const target = wp.clone().sub(lookAt).reflect(n).negate().add(wp);
    mirrorCam.position.copy(view); mirrorCam.up.set(0, 1, 0).applyMatrix4(rot).reflect(n); mirrorCam.lookAt(target);
    mirrorCam.far = camera.far; mirrorCam.updateMatrixWorld(); mirrorCam.projectionMatrix.copy(camera.projectionMatrix);
    const tm = wmat.uniforms.textureMatrix.value;
    tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    tm.multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse).multiply(water.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(n, wp).applyMatrix4(mirrorCam.matrixWorldInverse);
    clipPlane.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const pm = mirrorCam.projectionMatrix;
    qv.x = (Math.sign(clipPlane.x) + pm.elements[8]) / pm.elements[0];
    qv.y = (Math.sign(clipPlane.y) + pm.elements[9]) / pm.elements[5];
    qv.z = -1; qv.w = (1 + pm.elements[10]) / pm.elements[14];
    clipPlane.multiplyScalar(2 / clipPlane.dot(qv));
    pm.elements[2] = clipPlane.x; pm.elements[6] = clipPlane.y; pm.elements[10] = clipPlane.z + 1 - 0.003; pm.elements[14] = clipPlane.w;
    // phones: the mirror shows the sky, the far land, the boats and the piles; trees and stones only in the main view
    const hide = phone ? [...trees, ...rockMeshes] : [];
    for (const o of hide) o.visible = false;
    renderer.setRenderTarget(rtMirror); renderer.clear(); renderer.render(scene, mirrorCam);
    for (const o of hide) o.visible = true;
  }

  function draw() {
    if (!active || !frame()) return;
    const now = performance.now(); const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!paused) clock += dt;
    // the water eases to a new height instead of jumping (none of this is shown as a number)
    if (shownLevel === null || opts.reduced || opts.still) shownLevel = level;
    else shownLevel += (level - shownLevel) * (1 - Math.exp(-dt * 3.2));
    water.position.y = shownLevel;
    wmat.uniforms.uWaterY.value = shownLevel; U.uWaterY.value = shownLevel; U.uWetTo.value = Math.max(wetTo, shownLevel + 0.06); U.uStrand.value = strand;
    U.uTime.value = clock; wmat.uniforms.uTime.value = clock; sky.material.uniforms.uTime.value = clock;
    for (const b of boats) {
      const ph = b.g.userData.phase;
      b.g.position.set(b.x, shownLevel + Math.sin(clock * 0.7 + ph) * 0.05 + 0.18, b.z);
      b.g.rotation.set(Math.sin(clock * 0.55 + ph) * 0.018, b.yaw + Math.sin(clock * 0.03 + ph) * 0.12, Math.sin(clock * 0.8 + ph * 2) * 0.03);
    }
    yaw += yawV; pitch += pitchV; if (!drag) { yaw *= 0.985; pitch *= 0.985; } yawV *= 0.85; pitchV *= 0.85;
    placeCamera(clock);
    if (envDirty) envDirty = !refreshEnv(!ready);
    if (dirtyShadow) { renderer.shadowMap.needsUpdate = true; dirtyShadow = false; }
    water.visible = false;
    if (useMirror) renderMirror();
    renderer.setRenderTarget(rtScene); renderer.clear(); renderer.render(scene, camera);
    wmat.uniforms.uNear.value = camera.near; wmat.uniforms.uFar.value = camera.far;
    water.visible = true;
    renderer.setRenderTarget(null); renderer.render(scene, camera);
    frameCount++;
    if (!ready) {
      if (shaderFailed || gl.isContextLost()) throw new Error('The harbour scene did not draw');
      ready = true; if (!card) holder.prepend(canvas); opts.onReady?.();
    }
    opts.onFrame?.();
  }

  // Gallery previews use an existing canvas and a single external clock. Never
  // install the full-page drag controls, observers or second animation loop.
  if (card) {
    time = opts.daylight;
    applyLight();
    return {
      drawCard(seconds, tide, retreat, lastHigh) {
        if (!active) return;
        if (gl.isContextLost()) throw new Error('The harbour preview lost its context');
        clock = seconds; level = tide; wetTo = retreat; strand = lastHigh;
        draw();
      },
      dispose() {
        if (!active) return;
        active = false;
        const resources = new Set();
        for (const graph of [scene, envScene]) graph.traverse(o => {
          if (o.geometry) resources.add(o.geometry);
          if (o.material) {
            const materials = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of materials) {
              resources.add(m);
              if (m.map) resources.add(m.map);
            }
          }
          if (o.isInstancedMesh) resources.add(o);
          if (o.shadow) resources.add(o.shadow);
        });
        for (const resource of resources) resource.dispose();
        rtScene.dispose(); rtMirror.dispose(); envRT?.dispose(); pmrem.dispose();
        renderer.dispose();
      },
    };
  }

  // look around a little: drag sideways (and up and down with a mouse); the page still scrolls on phones
  canvas.style.touchAction = 'pan-y';
  canvas.addEventListener('pointerdown', (e) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = (e.clientX - drag.x) / Math.max(1, width), dy = (e.clientY - drag.y) / Math.max(1, height);
    drag.x = e.clientX; drag.y = e.clientY;
    yaw = clamp(yaw + dx * 0.9, -0.35, 0.35); if (e.pointerType !== 'touch') pitch = clamp(pitch - dy * 0.5, -0.08, 0.12);
    if (paused) draw();
  });
  const endDrag = () => { drag = null; };
  canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); active = false; opts.onLost?.(); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(holder);
  new ResizeObserver(() => { if (paused) draw(); }).observe(holder);

  applyLight();
  // compile everything before the first frame so it does not stall
  frame(); placeCamera(0);
  try { renderer.compile(scene, camera); } catch { /* compiled lazily instead */ }
  let submitted=null, lastPaint=0;
  renderer.setAnimationLoop(now => {
    if (!active || !visible || document.hidden || (paused && ready)) return;
    if (ready && now-lastPaint < (low?64:phone?33:24)) return;
    if (submitted) {
      if (gl.clientWaitSync(submitted,0,0)===gl.TIMEOUT_EXPIRED) return;
      gl.deleteSync(submitted);
    }
    draw();
    lastPaint=now;
    submitted=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  });

  if (opts.debug) {
    const f = opts.debug;
    if (f.includes('nofog')) scene.fog = null;
    if (f.includes('nowater')) water.material = new THREE.MeshBasicMaterial({ color: 0x224455 });
    if (f.includes('nosky')) sky.visible = false;
    window.__tidesDbg = { THREE, scene, renderer, camera, sun, hemi, sky, water, U };
  }
  const project = (x, y, z) => { const v = V3(x, y, z).project(camera); return { x: (v.x + 1) / 2 * width, y: (1 - v.y) / 2 * height, behind: v.z > 1 }; };
  const stats = () => { const i = renderer.info; return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, frames: frameCount, mirror: useMirror, rt: floatOK ? 'half-float' : '8-bit', dpr: renderer.getPixelRatio() }; };

  return {
    canvas,
    /** the time shown (seconds) and the water height there (metres above chart datum), plus where the sand is still wet to */
    set(t, h, wet, lastHigh) { time = t; if (Number.isFinite(h)) level = h; wetTo = Number.isFinite(wet) ? wet : level; if (Number.isFinite(lastHigh)) strand = lastHigh; const sky2 = applyLight(); if (paused) draw(); return sky2; },
    pause(v) { paused = v; last = performance.now(); if (!v) draw(); },
    draw,
    board: () => { const p = boardFace(shownLevel ?? level); return project(p.x, p.y, p.z); },
    project, stats,
    dispose() { active = false; renderer.setAnimationLoop(null); if(submitted)gl.deleteSync(submitted);shore?.dispose(); normals.dispose(); renderer.dispose(); },
  };
}
