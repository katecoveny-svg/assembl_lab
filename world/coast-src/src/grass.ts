import * as THREE from 'three';
import { height, coastZ, fbm, FLOOR } from './terrain';
import { rng } from './flora';
import { POOL } from './house';
// Grass: the blade from the Landscape & Pool Studio's grassField.js (createGrassBladeGeometry, lifted as written),
// instanced over the bluff and the terrace lawn, bent by the wind in the vertex shader.
function createGrassBladeGeometry() {
  const positions: number[] = [], normals: number[] = [], tipness: number[] = [], indices: number[] = [];
  const tiers = [{ y: 0, w: 0.026, z: 0, t: 0 }, { y: 0.075, w: 0.017, z: 0.018, t: 0.55 }];
  for (let i = 0; i < tiers.length; i++) {
    const { y, w, z, t } = tiers[i];
    positions.push(-w, y, z, w, y, z);
    normals.push(-0.26, 0.76, 0.6, 0.26, 0.76, 0.6);
    tipness.push(t, t);
  }
  positions.push(0, 0.145, 0.052); normals.push(0, 0.58, 0.81); tipness.push(1);
  for (let i = 0; i < tiers.length - 1; i++) { const b = i * 2; indices.push(b, b + 1, b + 2); indices.push(b + 1, b + 3, b + 2); }
  const topBase = (tiers.length - 1) * 2; indices.push(topBase, topBase + 1, topBase + 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('aBladeTip', new THREE.Float32BufferAttribute(tipness, 1));
  geo.setIndex(indices);
  return geo;
}
export function buildGrass(uTime: THREE.IUniform, lowQ: boolean) {
  const N = lowQ ? 40000 : 120000;
  const geo = createGrassBladeGeometry();
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8, vertexColors: false });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; attribute float aBladeTip; varying float vTip;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vTip = aBladeTip;
        vec3 ip = instanceMatrix[3].xyz;
        float w = sin(uTime*1.6 + ip.x*0.35 + ip.z*0.21)*0.5 + sin(uTime*2.7 + ip.x*0.9)*0.2;
        transformed.x += w * 0.06 * aBladeTip * aBladeTip; transformed.z += w*0.03*aBladeTip;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTip;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.45, 1.25, vTip);');
  };
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  const r = rng(77); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  let n = 0;
  for (let k = 0; k < N * 4 && n < N; k++) {
    const x = (r() - 0.5) * 110, z = 4 - r() * 70;
    const d = coastZ(x) - z; if (d < 17) continue;
    // not on the house plinth, pool or under the roof
    if (x > -19 && x < 25 && z < -30.5 && z > -52) continue;
    if (x > POOL.x0 - 1 && x < POOL.x1 + 1 && z > POOL.z0 - 1 && z < POOL.z1 + 1) continue;
    const clump = fbm(x * 0.15, z * 0.15, 3); if (clump < 0.38 && r() < 0.7) continue;
    const y = height(x, z);
    e.set((r() - 0.5) * 0.35, r() * 6.28, (r() - 0.5) * 0.35); q.setFromEuler(e);
    const s = 2.2 + r() * 2.4 * clump; sc.set(s * 1.3, s * (0.8 + r() * 0.7), s * 1.3);
    m.compose(p.set(x, y - 0.02, z), q, sc); mesh.setMatrixAt(n, m);
    c.setHSL(0.20 + r() * 0.07, 0.38 + r() * 0.2, 0.22 + r() * 0.12); mesh.setColorAt(n, c);
    n++;
  }
  mesh.count = n; mesh.receiveShadow = true; mesh.frustumCulled = false;
  void FLOOR;
  return mesh;
}
