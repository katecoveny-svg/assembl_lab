// Regenerated from the live studio-v9.2 bundle (see studio-src/README.md).
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, Vector3 } from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { Fn, attribute, float, positionLocal, sin, time, vec3 } from 'three/tsl';

function createSweptBirdGeometry() {
  const verts = [0, 0, 0.19, 0, 0.04, 0.07, 0, -0.035, 0.05, 0, 0.015, -0.12, -0.05, 0.01, -0.22, 0.05, 0.01, -0.22, -0.042, 0.01, 0.03, 0.042, 0.01, 0.03, -0.17, 0.025, 0.01, -0.31, 0.005, -0.06, -0.15, 0.01, -0.09, 0.17, 0.025, 0.01, 0.31, 0.005, -0.06, 0.15, 0.01, -0.09];
  const wingFactor = [0, 0, 0, 0, 0, 0, 0, 0, 0.58, 1, 0.45, 0.58, 1, 0.45];
  const indices = [0, 6, 1, 0, 1, 7, 1, 6, 3, 1, 3, 7, 0, 2, 6, 0, 7, 2, 2, 3, 6, 2, 7, 3, 3, 4, 5, 6, 8, 10, 8, 9, 10, 6, 10, 3, 7, 13, 11, 11, 13, 12, 7, 3, 13];
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(verts, 3));
  geo.setAttribute("aWingFactor", new Float32BufferAttribute(wingFactor, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
function createBirdMaterial(colorHex, phaseOffset, flapSpeed) {
  const mat = new MeshStandardNodeMaterial({
    color: new Color(colorHex),
    roughness: 0.42,
    metalness: 0.18,
    envMapIntensity: 0.45,
    side: DoubleSide
  });
  const aWingFactor = attribute("aWingFactor", "float");
  const uPhase = float(phaseOffset);
  const uSpeed = float(flapSpeed);
  mat.positionNode = Fn(() => {
    const beat = sin(time.mul(uSpeed).add(uPhase));
    const glide = sin(time.mul(0.85).add(uPhase)).mul(0.35).add(0.65);
    const dy = beat.mul(glide).mul(aWingFactor).mul(0.115);
    return vec3(positionLocal.x, positionLocal.y.add(dy), positionLocal.z);
  })();
  return mat;
}
class BirdFlockEngine {
  constructor(scene, count = 12) {
    this.scene = scene;
    this.enabled = true;
    this.group = new Group();
    this.scene.add(this.group);
    this.baseGeo = createSweptBirdGeometry();
    this.boids = [];
    for (let i = 0; i < count; i++) {
      const isKereru = i % 4 === 0;
      const mat = createBirdMaterial(isKereru ? "#355444" : "#1b2b34", i * 1.37, isKereru ? 6.2 : 8.6);
      const mesh = new Mesh(this.baseGeo, mat);
      const sc = isKereru ? 1.22 : 0.86;
      mesh.scale.setScalar(sc);
      mesh.castShadow = true;
      const angle = i / count * Math.PI * 2;
      const rad = 5.5 + i % 5 * 2.1;
      const pos = new Vector3(Math.cos(angle) * rad, 5.8 + i % 4 * 1.25, Math.sin(angle) * rad - 2);
      const vel = new Vector3(-Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(2.6 + i % 3 * 0.45);
      mesh.position.copy(pos);
      this.group.add(mesh);
      this.boids.push({
        mesh: mesh,
        pos: pos,
        vel: vel,
        acc: new Vector3(),
        maxSpeed: isKereru ? 3.2 : 4.1,
        preferredAlt: 5.8 + i % 4 * 1.15
      });
    }
    this._tmpDiff = new Vector3();
    this._tmpTarget = new Vector3(0.8, 6.8, -1.5);
    this._tmpLook = new Vector3();
  }
  setVisible(vis) {
    this.enabled = !!vis;
    this.group.visible = this.enabled;
  }
  update(dt, attractorXZ = null) {
    if (!this.enabled || dt <= 0) {
      return;
    }
    const step2 = Math.min(dt, 0.04);
    if (attractorXZ) {
      this._tmpTarget.set(attractorXZ.x, 6.6, attractorXZ.z);
    } else {
      this._tmpTarget.set(0.5, 6.8, -1.5);
    }
    const n = this.boids.length;
    for (let i = 0; i < n; i++) {
      const b = this.boids[i];
      b.acc.set(0, 0, 0);
      let sepX = 0;
      let sepY = 0;
      let sepZ = 0;
      let sepN = 0;
      let aliX = 0;
      let aliY = 0;
      let aliZ = 0;
      let aliN = 0;
      let cohX = 0;
      let cohY = 0;
      let cohZ = 0;
      let cohN = 0;
      for (let j = 0; j < n; j++) {
        if (i === j) {
          continue;
        }
        const o = this.boids[j];
        const dx = b.pos.x - o.pos.x;
        const dy = b.pos.y - o.pos.y;
        const dz = b.pos.z - o.pos.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq > 0.001 && dSq < 4.840000000000001) {
          const inv = 1 / Math.sqrt(dSq);
          sepX += dx * inv * inv;
          sepY += dy * inv * inv;
          sepZ += dz * inv * inv;
          sepN++;
        }
        if (dSq < 42.25) {
          aliX += o.vel.x;
          aliY += o.vel.y;
          aliZ += o.vel.z;
          aliN++;
          cohX += o.pos.x;
          cohY += o.pos.y;
          cohZ += o.pos.z;
          cohN++;
        }
      }
      if (sepN > 0) {
        b.acc.x += sepX / sepN * 2.4;
        b.acc.y += sepY / sepN * 1.4;
        b.acc.z += sepZ / sepN * 2.4;
      }
      if (aliN > 0) {
        b.acc.x += (aliX / aliN - b.vel.x) * 0.55;
        b.acc.y += (aliY / aliN - b.vel.y) * 0.45;
        b.acc.z += (aliZ / aliN - b.vel.z) * 0.55;
      }
      if (cohN > 0) {
        b.acc.x += (cohX / cohN - b.pos.x) * 0.16;
        b.acc.y += (cohY / cohN - b.pos.y) * 0.12;
        b.acc.z += (cohZ / cohN - b.pos.z) * 0.16;
      }
      const rx = b.pos.x - this._tmpTarget.x;
      const rz = b.pos.z - this._tmpTarget.z;
      const distR = Math.hypot(rx, rz) || 1;
      if (distR > 12.5) {
        b.acc.x -= rx / distR * 1.45;
        b.acc.z -= rz / distR * 1.45;
      } else {
        b.acc.x += -rz / distR * 0.32;
        b.acc.z += rx / distR * 0.32;
      }
      b.acc.y += (b.preferredAlt - b.pos.y) * 0.48;
      b.vel.addScaledVector(b.acc, step2);
      const spd = b.vel.length();
      if (spd > b.maxSpeed) {
        b.vel.multiplyScalar(b.maxSpeed / spd);
      } else if (spd < 1.8) {
        b.vel.multiplyScalar(1.8 / (spd || 1));
      }
      b.pos.addScaledVector(b.vel, step2);
      b.mesh.position.copy(b.pos);
      this._tmpLook.copy(b.pos).add(b.vel);
      b.mesh.lookAt(this._tmpLook);
      const crossY = b.vel.x * b.acc.z - b.vel.z * b.acc.x;
      b.mesh.rotateZ(Math.max(-0.48, Math.min(0.48, crossY * 0.08)));
    }
  }
}

export { BirdFlockEngine };
