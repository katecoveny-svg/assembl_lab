// Tape on the floor where something would stand, which is what people do in a real room when they want to know whether it would go in. For whatever there
// is no model of: its size is known and its looks are not, so its size is all that is shown.
import * as THREE from 'three/webgpu';

let stuff: THREE.MeshStandardMaterial | null = null;
/** four strips, rolled out one after another, each a little past the corner; along x and z, the middle of it at the origin */
export function tape(w: number, d: number): THREE.Group {
  const T = 0.05, over = 0.045, g = new THREE.Group(); stuff ??= new THREE.MeshStandardMaterial({ name: 'floor_tape', color: 0xa8626b, roughness: 0.78 });
  const strip = (x: number, z: number, long: number, turn: number, i: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(long + 2 * over, 0.0014, T).translate((long + 2 * over) / 2, 0, 0), stuff!), q = new THREE.Group(); m.receiveShadow = true; q.add(m); q.position.set(x, 0.003 + i * 0.0009, z); q.rotation.y = turn; q.userData = { comes: 'unroll', wait: 0.15 + i * 0.26 }; q.name = 'floor_tape'; g.add(q); };
  strip(-w / 2 - over, d / 2 - T / 2, w, 0, 0); strip(w / 2 - T / 2, d / 2 + over, d, Math.PI / 2, 1); strip(w / 2 + over, -d / 2 + T / 2, w, Math.PI, 2); strip(-w / 2 + T / 2, -d / 2 - over, d, -Math.PI / 2, 3); return g;
}
