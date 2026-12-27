// The contact shading (GTAO) comes out as a fine speckle at part size. This rubs it smooth over a four-by-four patch without letting it
// run across an edge: neighbours count only if they are about as far away.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, add, cameraFar, cameraNear, float, int, max, perspectiveDepthToViewZ, rtt, screenUV, texture, vec2 } from 'three/tsl';
import { sunGate } from './gate';
type N = ReturnType<typeof float> & Record<string, any>;
void THREE; void int;
export function softened(ao: N, depth: N, scale: number): N {
  const z = (u: N) => (perspectiveDepthToViewZ as any)(depth.sample(u).r, cameraNear, cameraFar) as N;
  return (rtt as any)(Fn(() => {
    const u = screenUV as N, z0 = z(u).toVar() as N, px = (vec2 as any)(1).div((ao as any).size ? (ao as any).size(0) : 1) as N, sum = float(0).toVar() as N, wt = float(1e-4).toVar() as N; void scale;
    (Loop as any)({ start: int(-2), end: int(2), type: 'int', condition: '<', name: 'i' }, ({ i }: any) => { (Loop as any)({ start: int(-2), end: int(2), type: 'int', condition: '<', name: 'j' }, ({ j }: any) => {
      const q = u.add((vec2 as any)(float(i).add(0.5), float(j).add(0.5)).mul(px)) as N, w = max(float(1).sub(z(q).sub(z0).abs().div(max(z0.abs().mul(0.03), 0.04))), 0) as N;
      sum.addAssign((ao as any).sample(q).r.mul(w)); wt.addAssign(w);
    }); });
    return sum.div(wt).mul(wt.greaterThan(0.5).select(float(1), float(0))).add(wt.greaterThan(0.5).select(float(0), (ao as any).sample(u).r));
  })(), null, null, { type: THREE.UnsignedByteType, depthBuffer: false });
}

/** the sun's shadow edge, evenly soft: three.js's own scatters a few samples and leaves a dot screen across cloth and leaves */
export function sunEdge(size: number, few: boolean) {
  const at = few ? [-0.95, 0.95] : [-1.8, -0.6, 0.6, 1.8], w = few ? [1, 1] : [0.6, 1, 1, 0.6], all = w.reduce((a, b) => a + b, 0) ** 2; sunGate.make(few ? 256 : 384);
  return Fn(({ depthTexture, shadowCoord }: any) => {
    const s = (add as any)(...at.flatMap((x, i) => at.map((y, j) => (texture as any)(depthTexture, shadowCoord.xy.add((vec2 as any)(x, y).div(size))).compare(shadowCoord.z).mul(w[i] * w[j])))).div(all).toVar();
    // with the blinds in use (slowday.ts) the sun indoors is only as far along as it has got
    (If as any)((sunGate.on as any).greaterThan(0.5), () => { s.mulAssign(sunGate.come()); }); return s;
  });
}
