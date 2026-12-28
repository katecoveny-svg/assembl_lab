// A figure lying on a floor: how many square metres it is, in letters as long as a table. It is a stain like the sun's (sunmap.ts), so the light and the
// shadows that cross the boards cross it too, and it comes up from one side to the other as if it were being laid.
import * as THREE from 'three/webgpu';
import { clamp, float, mix, smoothstep, texture, uniform, uv, vec3 } from 'three/tsl';

type N = ReturnType<typeof float> & Record<string, any>;
export class Figure {
  private mesh: THREE.Mesh; private t = -1; private k = uniform(0); private slot = texture(new THREE.DataTexture(new Uint8Array(4), 1, 1)); private tex: THREE.CanvasTexture | null = null;
  constructor(into: THREE.Object3D) {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }) as any; m.name = 'figure'; m.userData.ours = true; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -3; m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.DstColorFactor; m.blendDst = THREE.ZeroFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
    const x = (uv() as unknown as N).x as N, k = this.k as unknown as N, seen = smoothstep(k.sub(0.22) as any, k as any, x as any).oneMinus() as unknown as N; m.colorNode = mix(vec3(1), vec3(0.2, 0.085, 0.16), clamp((this.slot as any).a.mul(seen).mul(0.94), 0, 1) as any);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m); this.mesh.name = 'figure'; this.mesh.visible = false; this.mesh.renderOrder = 6; this.mesh.raycast = () => {}; into.add(this.mesh);
  }
  /** writes it, `wide` metres across and no more than `tall` high, with its middle here, turned to be read from +z at 0. A 2 after a ^ is small and raised */
  write(text: string, x: number, y: number, z: number, wide: number, turn: number, tall = 9) {
    const W = 1024, c = document.createElement('canvas'), g = c.getContext('2d')!, font = (px: number) => `500 ${px}px "Instrument Sans", system-ui, sans-serif`, [a, up] = text.split('^'); let px = 400; const tight = (s: number) => { try { (g as any).letterSpacing = `${-0.04 * s}px`; } catch { /* an older browser spaces it plainly */ } };
    const size = (s: number) => { g.font = font(s); tight(s); const w = g.measureText(a).width; g.font = font(s * 0.56); return [w, up ? g.measureText(up).width : 0]; }; const [w0, w1] = size(px); px *= (W * 0.94) / (w0 + w1); const [wa, wb] = size(px), H = Math.ceil(px * 1.06); c.width = W; c.height = H; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
    const l = (W - wa - wb) / 2; g.font = font(px); tight(px); g.fillText(a, l, px * 0.84); if (up) { g.font = font(px * 0.56); g.fillText(up, l + wa, px * 0.5); }
    this.tex?.dispose(); const t = (this.tex = new THREE.CanvasTexture(c)); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; (this.slot as any).value = t; wide = Math.min(wide, (tall * W) / H); const m = this.mesh; m.scale.set(wide, 1, (wide * H) / W); m.position.set(x, y, z); m.rotation.y = turn; m.updateMatrixWorld(true); m.visible = true; this.t = 0; this.k.value = 0;
  }
  step(dt: number): boolean { if (this.t < 0 || this.t >= 1) return false; this.t = Math.min(1, this.t + dt / 1.1); this.k.value = this.t * (2 - this.t) * 1.22; return true; }
  drop() { this.t = -1; this.mesh.visible = false; }
}
