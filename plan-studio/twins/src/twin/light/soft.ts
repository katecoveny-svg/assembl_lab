// The contact shading (GTAO) comes out as a fine speckle at part size. This rubs it smooth over a four-by-four patch without letting it
// run across an edge: neighbours count only if they are about as far away.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, add, cameraFar, cameraNear, cos, float, int, max, mix, perspectiveDepthToViewZ, rtt, screenUV, sin, smoothstep, texture, vec2 } from 'three/tsl';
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

/** the sun's shadow edge, evenly soft: three.js's own scatters a few samples and leaves a dot screen across cloth and leaves. `blends`: the graphics chip blends the answers of four squares by itself, which three.js does not count on under Android */
export function sunEdge(size: number, few: boolean, blends = true) {
  const at = [-1.8, -0.6, 0.6, 1.8], w = [0.6, 1, 1, 0.6], all = w.reduce((a, b) => a + b, 0) ** 2; sunGate.make(few ? 256 : 384);
  // points laid out as the seeds of a sunflower are, so that they are evenly spread and leave no weave of their own on what the light falls on
  const round = (lit: (x: N, y: N) => N, n: number, out: number) => {
    let all = 0; const k1 = (i: number) => 1 - 0.5 * ((i + 0.5) / n) ** 2; for (let i = 0; i < n; i++) all += k1(i); const sum = float(0).toVar() as N;
    (Loop as any)({ start: int(0), end: int(n), type: 'int', condition: '<', name: `r${n}` }, (u: any) => { const i = float(u[`r${n}`]).toVar() as N, f = i.add(0.5).div(n).toVar() as N, r = f.sqrt().mul(out) as N, a = i.mul(2.399963) as N; sum.addAssign(lit(r.mul(cos(a as any)) as N, r.mul(sin(a as any)) as N).mul(float(1).sub(f.mul(f).mul(0.5)))); });
    return sum.div(all) as N;
  };
  return Fn(({ depthTexture, shadowCoord }: any) => {
    const lit = (x: any, y: any, z: any) => (texture as any)(depthTexture, shadowCoord.xy.add((vec2 as any)(x, y))).compare(z) as N, spread = (n: number, out: number, z: any) => round((x, y) => lit(x.mul(sunGate.soft as any), y.mul(sunGate.soft as any), z), n, out);
    // on a phone the squares are few and big, so they are weighed by how near each is (four by four of them): there is no step where one gives way to the next
    const near = () => {
      const p = shadowCoord.xy.mul(size).sub(0.5).toVar() as N, i = p.floor().toVar() as N, f = p.sub(i).toVar() as N, f2 = f.mul(f).toVar() as N, f3 = f2.mul(f).toVar() as N, k = 1 / 6, see = (x: N, y: N) => (texture as any)(depthTexture, (vec2 as any)(x, y).add(0.5).div(size)).compare(shadowCoord.z) as N;
      const a = f3.negate().add(f2.mul(3)).sub(f.mul(3)).add(1).mul(k).toVar() as N, b = f3.mul(3).sub(f2.mul(6)).add(4).mul(k).toVar() as N, d = f3.mul(k).toVar() as N, c = float(1).sub(a as any).sub(b as any).sub(d as any).toVar() as unknown as N;
      if (!blends) { const W = [a, b, c, d]; return (add as any)(...W.flatMap((u, x) => W.map((v, y) => see(i.x.add(x - 1), i.y.add(y - 1)).mul(u.x).mul(v.y)))) as N; }
      const A = a.add(b).toVar() as N, B = c.add(d).toVar() as N, from = i.sub(1).add(b.div(A)).toVar() as N, to = i.add(1).add(d.div(B)).toVar() as N; return (add as any)(see(from.x, from.y).mul(A.x).mul(A.y), see(to.x, from.y).mul(B.x).mul(A.y), see(from.x, to.y).mul(A.x).mul(B.y), see(to.x, to.y).mul(B.x).mul(B.y)) as N;
    };
    const s = (few ? near() : (add as any)(...at.flatMap((x, i) => at.map((y, j) => lit(x / size, y / size, shadowCoord.z).mul(w[i] * w[j])))).div(all)).toVar();
    // with the blinds in use (slowday.ts) the sun indoors is only as far along as it has got
    (If as any)((sunGate.on as any).greaterThan(0.5), () => {
      const g = sunGate.come(), much = g.much.toVar() as N;
      // the sun is half a degree wide: what a tree ten or twenty metres off throws into a room has no edge to it, only a soft change
      (If as any)(g.in.and(much.greaterThan(0.004)), () => { const clear = spread(10, 1.3, shadowCoord.z.sub(sunGate.off as any)).toVar(); (If as any)(clear.lessThan(0.995), () => { s.assign(mix(spread(few ? 20 : 56, 1.1, shadowCoord.z), s, smoothstep(0.72, 0.995, clear))); }); });
      s.mulAssign(much);
    });
    return s;
  });
}
