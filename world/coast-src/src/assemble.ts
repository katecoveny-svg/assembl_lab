import * as THREE from 'three';
import { FLOOR } from './terrain';
// The house builds itself as the camera reaches the terrace: its plan drawn on the ground first, then slab,
// walls, glazing, roof and the pool filling, each tied to scroll (it unbuilds on the way back up).
type Item = { o: THREE.Object3D; y: number; sy: number; h: number; kind: string };
const S = (a: number, b: number, t: number) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const START: Record<string, number> = { base: 0.47, walls: 0.49, glass: 0.505, roof: 0.52, pool: 0.53, interior: 0.54 };
const DUR = 0.025;
export function createAssembly(house: THREE.Object3D, interiors: THREE.Object3D[], scene: THREE.Scene) {
  const items: Item[] = [];
  const box = new THREE.Box3(), size = new THREE.Vector3();
  const lines: number[] = [];
  const rect = (b: THREE.Box3, y: number) => { const { min: a, max: c } = b; lines.push(a.x, y, a.z, c.x, y, a.z, c.x, y, a.z, c.x, y, c.z, c.x, y, c.z, a.x, y, c.z, a.x, y, c.z, a.x, y, a.z); };
  house.updateMatrixWorld(true);
  house.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh && !(o as THREE.Light).isLight) return;
    box.setFromObject(o); box.getSize(size);
    let kind = 'base';
    const isGlass = (m.material as THREE.Material & { opacity?: number })?.transparent && (m.material as any).opacity < 0.3 && size.y > 2;
    if (box.min.y > FLOOR + 3.2) kind = 'roof';
    else if (isGlass || (size.y > 2.5 && Math.max(size.x, size.z) < 0.2)) kind = 'glass';
    else if (size.y > 1.6 && box.max.y > FLOOR + 1) kind = 'walls';
    else if (box.max.y < FLOOR + 0.05 && box.min.y > FLOOR - 1.6 && size.x > 5 && size.z < 5 && size.z > 1) kind = 'pool';
    if ((o as THREE.Light).isLight) kind = 'interior';
    items.push({ o, y: o.position.y, sy: o.scale.y, h: size.y, kind });
    if (kind !== 'roof' && size.x * size.z > 0.05) rect(box, FLOOR + 0.04);
  });
  for (const g of interiors) g.traverse((o) => { if (o !== g && o.parent === g) items.push({ o, y: o.position.y, sy: o.scale.y, h: 0, kind: 'interior' }); });
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  const lm = new THREE.LineBasicMaterial({ color: 0xf9f6f2, transparent: true, opacity: 0, depthWrite: false });
  const plan = new THREE.LineSegments(lg, lm); plan.renderOrder = 5; scene.add(plan);
  function update(t: number) {
    lm.opacity = S(0.455, 0.47, t) * (1 - S(0.54, 0.57, t)) * 0.9;
    plan.visible = lm.opacity > 0.01;
    for (const it of items) {
      const k = S(START[it.kind], START[it.kind] + DUR, t);
      const o = it.o;
      o.visible = k > 0.001;
      if (it.kind === 'roof') { o.position.y = it.y + (1 - k) * 5; }
      else if (it.kind === 'interior') { o.scale.setScalar(Math.max(k, 0.001)); }
      else if (it.kind === 'pool') { o.position.y = it.y - (1 - k) * 1.3; }
      else { o.scale.y = it.sy * Math.max(k, 0.001); o.position.y = it.y - (1 - k) * it.h / 2; }
    }
  }
  return { update };
}
