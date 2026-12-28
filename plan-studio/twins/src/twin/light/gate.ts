// The sun let in slowly. A pixel in the sun indoors is lit by a line that came through a pane. Seen from the sun, a small picture says which pane that
// was, so the pixel knows how far its light has come since the glass, and is lit once the light has got that far (slowday.ts).
import * as THREE from 'three/webgpu';
import { abs, clamp, dot, exp, float, int, ivec2, positionWorld, select, smoothstep, textureLoad, vec2 } from 'three/tsl';
import { shared } from './gi';
import type { Gate } from './slowday';

type N = ReturnType<typeof float> & Record<string, any>;
class SunGate {
  /** whether the blinds are being used; how far the day has come in; and how far behind it the dark has, once they are down again */
  on = shared(0); went = shared(-1); gone = shared(-9);
  /** how far, across the sun's shadow picture, half the edge of a shadow thrown from the trees is; and how much nearer the sun than what it falls on a thing has to be to count as that far off */
  soft = shared(0.0016); off = shared(0.01);
  private u = shared(new THREE.Vector3(1, 0, 0)); private v = shared(new THREE.Vector3(0, 0, 1)); private s = shared(new THREE.Vector3(0, 1, 0)); private min = shared(new THREE.Vector2()); private size = shared(1);
  private pic: THREE.DataTexture | null = null; fine = 256;
  /** made once, before anything is drawn, so that it never has to be swapped for one of another size */
  make(fine: number) { this.fine = fine; const t = (this.pic = new THREE.DataTexture(new Float32Array(fine * fine * 4), fine, fine, THREE.RGBAFormat, THREE.FloatType)); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; }
  take(g: Gate) { if (!this.pic || g.n !== this.fine) return; (this.pic.image as unknown as { data: Float32Array }).data.set(g.data); this.pic.needsUpdate = true; this.u.value.set(...g.u); this.v.value.set(...g.v); this.s.value.set(...g.s); this.min.value.set(...g.min); this.size.value = g.size; }
  /** how much of the sun has got to the pixel being drawn; out of doors, and on the glass itself, all of it. And whether it came by a pane */
  come(): { much: N; in: N } {
    const { went, gone, u, v, s, min, size } = this as unknown as Record<string, N>, p = positionWorld as unknown as N, n = this.fine, at = (vec2 as any)(dot(p as any, u as any), dot(p as any, v as any)).sub(min).div(size).mul(n) as N;
    const pane = (textureLoad as any)(this.pic!, (ivec2 as any)(int(clamp(at.x, 0, n - 1)), int(clamp(at.y, 0, n - 1)))).toVar() as N, slope = dot(pane.xyz, s as any).toVar() as unknown as N, far = pane.w.sub(dot(pane.xyz, p as any)).div(slope).toVar() as unknown as N, w = 0.035;
    const here = smoothstep(far.sub(w), far.add(w), went).sub(smoothstep(far.sub(w), far.add(w), gone)), fresh = exp(went.sub(far).div(0.18).pow(2).negate()).mul(0.7).add(1);
    const by = abs(slope as any).greaterThanEqual(1e-3).and(far.greaterThanEqual(0.09)); return { much: select(by, (here as any).mul(fresh), float(1)) as N, in: by as unknown as N };
  }
}
export const sunGate = new SunGate();
