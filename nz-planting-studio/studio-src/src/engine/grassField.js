// Regenerated from the live studio-v9.2 bundle (see studio-src/README.md).
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Object3D, Vector3 } from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { Fn, attribute, cameraPosition, clamp, cos, dot, float, mix, mx_noise_float, normalize, positionLocal, positionWorld, pow, sin, smoothstep as smoothstep$1, time, uniform, vec2, vec3 } from 'three/tsl';

function createGrassBladeGeometry() {
  const positions = [];
  const normals = [];
  const tipness = [];
  const indices = [];
  const tiers = [{
    y: 0,
    w: 0.026,
    z: 0,
    t: 0
  }, {
    y: 0.075,
    w: 0.017,
    z: 0.018,
    t: 0.55
  }];
  for (let i = 0; i < tiers.length; i++) {
    const {
      y: y,
      w: w,
      z: z,
      t: t
    } = tiers[i];
    positions.push(-w, y, z, w, y, z);
    normals.push(-0.26, 0.76, 0.6, 0.26, 0.76, 0.6);
    tipness.push(t, t);
  }
  positions.push(0, 0.145, 0.052);
  normals.push(0, 0.58, 0.81);
  tipness.push(1);
  for (let i = 0; i < tiers.length - 1; i++) {
    const b = i * 2;
    indices.push(b, b + 1, b + 2);
    indices.push(b + 1, b + 3, b + 2);
  }
  const topBase = (tiers.length - 1) * 2;
  indices.push(topBase, topBase + 1, topBase + 2);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geo.setAttribute("aBladeTip", new Float32BufferAttribute(tipness, 1));
  geo.setIndex(indices);
  return geo;
}
function createGrassFieldMaterial(shared) {
  const mat = new MeshStandardNodeMaterial({
    roughness: 0.84,
    metalness: 0,
    envMapIntensity: 0.03,
    side: DoubleSide
  });
  const aBladeTip = attribute("aBladeTip", "float");
  const aGrassVar = attribute("aGrassVar", "vec4");
  const uRootCol = uniform(new Color("#18290f"));
  const uMidCol = uniform(new Color("#344d20"));
  const uMidAltCol = uniform(new Color("#2b421a"));
  const uTipCol = uniform(new Color("#516b30"));
  const uTipAltCol = uniform(new Color("#425c26"));
  mat.positionNode = Fn(() => {
    const tip = aBladeTip;
    const flex = tip.mul(tip).mul(shared.uWindStrength);
    const phase = aGrassVar.z.mul(6.2831);
    const worldXZ = vec2(aGrassVar.x, aGrassVar.y);
    const gustUV = worldXZ.mul(0.22).sub(shared.uWindDir.mul(time.mul(0.85)));
    const gust = mx_noise_float(gustUV).mul(0.5).add(0.5);
    const wave = sin(time.mul(2.3).add(worldXZ.x.mul(0.55)).add(worldXZ.y.mul(0.35)).add(phase)).mul(0.034);
    const flutter = cos(time.mul(5.4).add(phase.mul(2.1))).mul(0.009);
    const bend = gust.mul(0.075).add(wave).add(flutter).mul(flex);
    const dx = shared.uWindDir.x.mul(bend);
    const dz = shared.uWindDir.y.mul(bend);
    const droop = bend.mul(bend).mul(0.45);
    return vec3(positionLocal.x.add(dx), positionLocal.y.sub(droop), positionLocal.z.add(dz));
  })();
  mat.colorNode = Fn(() => {
    const tip = aBladeTip;
    const hue = clamp(aGrassVar.w.add(0.5), 0, 1);
    const worldXZ = vec2(aGrassVar.x, aGrassVar.y);
    const patch = mx_noise_float(worldXZ.mul(0.18)).mul(0.5).add(0.5);
    const midCol = mix(uMidAltCol, uMidCol, patch);
    const tipCol = mix(uTipAltCol, uTipCol, hue);
    const lowBlend = mix(uRootCol, midCol, smoothstep$1(float(0), float(0.48), tip));
    return mix(lowBlend, tipCol, smoothstep$1(float(0.45), float(1), tip));
  })();
  mat.emissiveNode = Fn(() => {
    const viewDir = normalize(cameraPosition.sub(positionWorld));
    const back = pow(clamp(dot(viewDir, shared.uSunDir.negate()), 0, 1), float(3.5));
    const tipGlow = aBladeTip.mul(aBladeTip).mul(back.mul(0.055));
    return uTipCol.mul(tipGlow);
  })();
  return mat;
}
function pointInPoly(px2, pz2, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x;
    const zi = pts[i].z;
    const xj = pts[j].x;
    const zj = pts[j].z;
    if (zi > pz2 != zj > pz2 && px2 < (xj - xi) * (pz2 - zi) / (zj - zi || 0.000001) + xi) {
      inside = !inside;
    }
  }
  return inside;
}
class GrassFieldEngine {
  constructor(scene, terrainEngine, sharedUniforms, maxBlades = 5500) {
    this.scene = scene;
    this.terrainEngine = terrainEngine;
    this.sharedUniforms = sharedUniforms;
    this.maxBlades = maxBlades;
    this.enabled = true;
    this.geometry = createGrassBladeGeometry();
    this.material = createGrassFieldMaterial(sharedUniforms);
    this.mesh = null;
  }
  setVisible(vis) {
    this.enabled = !!vis;
    if (this.mesh) {
      this.mesh.visible = this.enabled;
    }
  }
  rebuild(plantingEngine, poolEngine, archEngine) {
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh = null;
    }
    const beds = plantingEngine ? plantingEngine.beds : [];
    const poolCfg = poolEngine ? poolEngine.config : null;
    const hasPool = poolCfg && poolCfg.presetId !== "none";
    const hasHouse = archEngine && archEngine.presetId !== "none";
    let seed = 48271;
    const rand2 = () => {
      seed = seed * 16807 % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const isExcluded = (x, z) => {
      if (x < -15 || x > 15.6 || z < -14.6 || z > 14.8 || hasHouse && x > -13 && x < 2.1 && z > -13.2 && z < -5.15) {
        return true;
      }
      if (hasPool) {
        const dx = x - poolCfg.x;
        const dz = z - poolCfg.z;
        if (Math.abs(dx) < 3.65 && Math.abs(dz) < 2.65) {
          return true;
        }
      }
      const pathX = -4.6 + Math.sin((z + 5.4) * 0.32) * 1.9;
      if (z >= -5.4 && z <= 4.5 && Math.abs(x - pathX) < 0.72 || Math.hypot(x + 0.9, z - 5.4) < 1.15) {
        return true;
      }
      for (const b of beds) {
        if (b.points && b.points.length >= 3 && pointInPoly(x, z, b.points)) {
          return true;
        }
      }
      return false;
    };
    const tuftAnchors = [];
    for (const b of beds) {
      const pts = b.points || [];
      if (pts.length < 3) {
        continue;
      }
      let cx = 0;
      let cz = 0;
      for (const p of pts) {
        cx += p.x;
        cz += p.z;
      }
      cx /= pts.length;
      cz /= pts.length;
      for (let i = 0; i < pts.length; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % pts.length];
        const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
        const steps = Math.max(2, Math.round(segLen / 0.45));
        for (let s = 0; s < steps; s++) {
          const f = (s + rand2() * 0.7) / steps;
          const ex = p0.x + (p1.x - p0.x) * f;
          const ez = p0.z + (p1.z - p0.z) * f;
          const outX = ex - cx;
          const outZ = ez - cz;
          const outLen = Math.hypot(outX, outZ) || 1;
          const push = 0.14 + rand2() * 0.38;
          tuftAnchors.push({
            x: ex + outX / outLen * push,
            z: ez + outZ / outLen * push,
            blades: 16,
            spread: 0.22,
            heightBoost: 1.08
          });
        }
      }
    }
    for (let z = -5.2; z <= 4.4; z += 0.42) {
      const pathX = -4.6 + Math.sin((z + 5.4) * 0.32) * 1.9;
      for (const side of [-1, 1]) {
        tuftAnchors.push({
          x: pathX + side * (0.86 + rand2() * 0.34),
          z: z + (rand2() - 0.5) * 0.25,
          blades: 13,
          spread: 0.2,
          heightBoost: 0.92
        });
      }
    }
    if (hasHouse) {
      for (let x = -8; x <= 2.2; x += 0.55) {
        tuftAnchors.push({
          x: x + (rand2() - 0.5) * 0.2,
          z: -4.92 + rand2() * 0.32,
          blades: 14,
          spread: 0.22,
          heightBoost: 0.95
        });
      }
      for (let z = -12.6; z <= -5.2; z += 0.65) {
        tuftAnchors.push({
          x: -13.25 - rand2() * 0.35,
          z: z + (rand2() - 0.5) * 0.2,
          blades: 12,
          spread: 0.24,
          heightBoost: 1.05
        });
      }
    }
    if (hasPool) {
      for (let t = -3.8; t <= 3.8; t += 0.65) {
        tuftAnchors.push({
          x: poolCfg.x + t,
          z: poolCfg.z + 2.82 + rand2() * 0.28,
          blades: 12,
          spread: 0.22,
          heightBoost: 0.92
        });
        tuftAnchors.push({
          x: poolCfg.x + t,
          z: poolCfg.z - 2.82 - rand2() * 0.28,
          blades: 10,
          spread: 0.22,
          heightBoost: 0.96
        });
      }
      for (let t = -2.6; t <= 2.6; t += 0.65) {
        tuftAnchors.push({
          x: poolCfg.x + 3.85 + rand2() * 0.3,
          z: poolCfg.z + t,
          blades: 12,
          spread: 0.24,
          heightBoost: 0.98
        });
      }
    }
    for (let x = -14.8; x <= 14.8; x += 0.72) {
      tuftAnchors.push({
        x: x + (rand2() - 0.5) * 0.3,
        z: -14.42 + rand2() * 0.42,
        blades: 14,
        spread: 0.28,
        heightBoost: 1.18
      });
    }
    for (let z = -14.2; z <= 12; z += 0.72) {
      tuftAnchors.push({
        x: -14.82 + rand2() * 0.42,
        z: z + (rand2() - 0.5) * 0.3,
        blades: 14,
        spread: 0.28,
        heightBoost: 1.18
      });
    }
    for (let k = 0; k < 14; k++) {
      const a = k / 14 * Math.PI * 2;
      tuftAnchors.push({
        x: -0.9 + Math.cos(a) * (1.36 + rand2() * 0.25),
        z: 5.4 + Math.sin(a) * (1.36 + rand2() * 0.25),
        blades: 12,
        spread: 0.18,
        heightBoost: 0.95
      });
    }
    const transforms = [];
    const vars = [];
    const dummy = new Object3D();
    const n = new Vector3();
    for (const anchor of tuftAnchors) {
      if (transforms.length >= this.maxBlades) {
        break;
      }
      for (let b = 0; b < anchor.blades && transforms.length < this.maxBlades; b++) {
        const ang = rand2() * Math.PI * 2;
        const rad = Math.sqrt(rand2()) * anchor.spread;
        const x = anchor.x + Math.cos(ang) * rad;
        const z = anchor.z + Math.sin(ang) * rad;
        if (isExcluded(x, z)) {
          continue;
        }
        const y = this.terrainEngine ? this.terrainEngine.getHeight(x, z) : 0;
        if (this.terrainEngine) {
          this.terrainEngine.getNormal(x, z, n);
        } else {
          n.set(0, 1, 0);
        }
        const scaleH = (0.68 + rand2() * 0.65) * anchor.heightBoost;
        const scaleW = 0.78 + rand2() * 0.48;
        dummy.position.set(x, y - 0.01, z);
        dummy.rotation.set((rand2() - 0.5) * 0.26 + Math.atan2(n.z, n.y) * 0.5, rand2() * Math.PI * 2, (rand2() - 0.5) * 0.26 - Math.atan2(n.x, n.y) * 0.5);
        dummy.scale.set(scaleW, scaleH, scaleW);
        dummy.updateMatrix();
        transforms.push(dummy.matrix.clone());
        vars.push(x, z, rand2(), rand2() - 0.5);
      }
    }
    const count = transforms.length;
    if (count === 0) {
      return;
    }
    const instGeo = this.geometry.clone();
    instGeo.setAttribute("aGrassVar", new InstancedBufferAttribute(new Float32Array(vars), 4));
    const mesh = new InstancedMesh(instGeo, this.material, count);
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, transforms[i]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.visible = this.enabled;
    mesh.frustumCulled = false;
    this.mesh = mesh;
    this.scene.add(mesh);
  }
}

export { GrassFieldEngine };
