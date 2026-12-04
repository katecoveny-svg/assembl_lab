import { AdditiveBlending, Mesh, PlaneGeometry } from 'three';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import { Fn, float, mx_worley_noise_float, pow, time, uniform, uv, vec2, vec3 } from 'three/tsl';
import { NZ_POOL_PRESETS } from '../engine/poolEngine.js';

// Animated sunlight caustics on the pool floor. Two drifting Worley layers, multiplied,
// added over the floor and faded by daylight (night: off, LEDs take over).
export function attachPoolCaustics(poolEngine) {
  const uStrength = uniform(1);
  const mat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
  mat.colorNode = Fn(() => {
    const st = uv().mul(vec2(poolEngine.waterSize.L, poolEngine.waterSize.W).mul(1.6));
    const a = mx_worley_noise_float(vec3(st.x, st.y, time.mul(0.32)));
    const b = mx_worley_noise_float(vec3(st.x.mul(1.37).add(3.1), st.y.mul(1.37).sub(1.7), time.mul(0.41).add(5.0)));
    const ca = pow(float(1).sub(a), float(5));
    const cb = pow(float(1).sub(b), float(5));
    const c = ca.add(cb).mul(0.55).add(ca.mul(cb).mul(1.6));
    return vec3(0.72, 0.93, 1.0).mul(c).mul(uStrength).mul(0.55);
  })();
  let mesh = null;
  const attach = () => {
    if (mesh) { mesh.parent?.remove(mesh); mesh.geometry.dispose(); mesh = null; }
    const root = poolEngine.poolRoot;
    const preset = NZ_POOL_PRESETS.find(p => p.id === poolEngine.config.presetId);
    if (!root || !preset || preset.id === 'none') return;
    const s = Math.min(1.42, preset.depthDeep * 0.76);
    mesh = new Mesh(new PlaneGeometry(poolEngine.waterSize.L * 0.97, poolEngine.waterSize.W * 0.95), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, -s - 0.035, 0);
    mesh.renderOrder = 1;
    mesh.name = 'PoolFloorCaustics';
    root.add(mesh);
  };
  const origRebuild = poolEngine.rebuild.bind(poolEngine);
  poolEngine.rebuild = (...args) => { const r = origRebuild(...args); attach(); return r; };
  attach();
  return {
    setSunHour(hour) {
      const day = Math.max(0, Math.sin(Math.PI * (hour - 6.6) / 13.4));
      uStrength.value = Math.min(1, day * 1.4);
    },
    get mesh() { return mesh; }
  };
}
