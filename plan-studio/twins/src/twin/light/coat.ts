// Something in another colour: a floor, the walls, a sofa. The new colour spreads out from one place like paint finding its level, the grain and the weave
// under it stay, and the light in the room is worked out again to go with it (asked.ts). Nothing here is compiled into a page that does not use it.
import * as THREE from 'three/webgpu';
import { clamp, diffuseColor, distance, dot, float, mix, positionWorld, smoothstep, vec3 } from 'three/tsl';
import { shared } from './gi';

type N = ReturnType<typeof float> & Record<string, any>;
const LUM = vec3(0.27, 0.6, 0.13);
/** what one thing is painted: what it was before, what it is becoming, and how far from `at` that has got */
export class Coat {
  was = shared(new THREE.Color()); wasOn = shared(0); now = shared(new THREE.Color()); nowOn = shared(0); at = shared(new THREE.Vector3()); far = shared(1e4); /** how pale the thing is by itself, which its grain is told from; and how much of that grain is still to be seen through the paint */ mean = shared(0.3); shows = shared(0.62);
  colour(c: N): N {
    const k = clamp(dot(c as any, LUM).div(this.mean as any), 0.3, 1.9) as unknown as N, grain = mix(float(1), k, this.shows as any) as unknown as N, a = mix(c as any, (this.was as unknown as N).mul(grain) as any, this.wasOn as any) as unknown as N, b = mix(c as any, (this.now as unknown as N).mul(grain) as any, this.nowOn as any) as unknown as N;
    const d = distance(positionWorld as any, this.at as any) as unknown as N; return mix(b as any, a as any, smoothstep((this.far as unknown as N).sub(0.22) as any, this.far as any, d as any) as any) as unknown as N;
  }
}
const coats = new Map<string, Coat>(); let fitted = false;
function fit() {
  if (fitted) return; fitted = true; const P = THREE.MeshStandardNodeMaterial.prototype as any, colour = P.setupDiffuseColor;
  for (const M of [THREE.Material.prototype, THREE.NodeMaterial.prototype] as any[]) if (Object.prototype.hasOwnProperty.call(M, 'customProgramCacheKey')) { const key = M.customProgramCacheKey; M.customProgramCacheKey = function () { const k = key.call(this), c = this.userData?.coat; return c ? `${k}|coat ${c}` : k; }; }
  P.setupDiffuseColor = function (b: any) { colour.call(this, b); const c = coats.get(this.userData?.coat); if (c) { const d = diffuseColor as unknown as N; d.rgb.assign(c.colour(d.rgb as N)); } };
}
/** makes a material ready to be painted, under this name; every material of that name is painted together */
export function coated(m: THREE.Material, name: string): Coat { fit(); let c = coats.get(name); if (!c) { coats.set(name, (c = new Coat())); if (/units|walls|ceiling|door|vanity|wardrobe/.test(name)) c.shows.value = 0.24; } if (m.userData.coat !== name) { m.userData.coat = name; m.needsUpdate = true; } return c; }
export const coatOf = (name: string) => coats.get(name) ?? null;
