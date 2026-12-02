// World-metre box-projected texture coordinates, kept free of three.js so they can be tested on their own.
//
// An IFC or Revit GLB usually has no UV attribute at all, so a texture laid on it stretches one image across the whole building
// (a brick wall that is one brick tall). These coordinates are measured on the part as it stands in the scene: for each vertex
// the dominant axis of its normal picks a plane (up-facing → x,z; east/west-facing → z,y; north/south-facing → x,y), and the
// position on that plane, in metres, divided by the texture's tile size in metres, is the coordinate. So 1.0 in u or v is one
// tile of the texture, whatever size the part is, and courses, boards and seams keep their real size.
// Roofs can run down the slope instead (standing seams); doors turn the grain to run up the leaf.
//
// Idea taken from the NZ Studio prototype's "world box UV" step; the code is the lab's own and also handles a part placed at an
// angle (its own turn is undone first, so courses stay level) and a part with a scale.

export type Mat3 = readonly [number, number, number, number, number, number, number, number, number]; // row-major
export interface UVOpts {
  /** roofs: down the slope and across it */
  slope?: boolean;
  /** a door: the grain runs up the leaf */
  upright?: boolean;
  /** metres per texture tile */
  tile: number;
  /** the part's scale in the scene (default 1,1,1) */
  scale?: [number, number, number];
  /** the part's rotation as a row-major 3x3 (default identity) */
  rot?: Mat3;
}
const I3: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const apply = (m: Mat3, x: number, y: number, z: number): [number, number, number] => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];

/** the (u, v) of one point with a normal, both in the part's world frame (metres) */
export function boxUV(p: [number, number, number], n: [number, number, number], o: { slope?: boolean; upright?: boolean; tile: number }): [number, number] {
  const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
  let u: number, v: number;
  if (o.slope && ay > 0.12 && ay < 0.985) {
    // down the slope t (the steepest line on the face) and across it b
    const tx = n[0] * n[1], ty = n[1] * n[1] - 1, tz = n[2] * n[1], tl = Math.hypot(tx, ty, tz) || 1;
    const t: [number, number, number] = [tx / tl, ty / tl, tz / tl];
    let b: [number, number, number] = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
    const bl = Math.hypot(...b) || 1; b = [b[0] / bl, b[1] / bl, b[2] / bl];
    u = p[0] * b[0] + p[1] * b[1] + p[2] * b[2]; v = p[0] * t[0] + p[1] * t[1] + p[2] * t[2];
  } else if (ay >= ax && ay >= az) { u = p[0]; v = p[2]; }
  else if (ax >= az) { u = p[2]; v = p[1]; }
  else { u = p[0]; v = p[1]; }
  if (o.upright) { const t2 = u; u = v; v = t2; }
  return [u / o.tile, v / o.tile];
}

/** a whole position + normal array (flat, 3 per vertex) → flat uv array (2 per vertex). With no normals the part's faces are
 *  read from its triangles by the caller; here a missing normal array is an error. */
export function boxUVs(pos: ArrayLike<number>, nor: ArrayLike<number>, o: UVOpts): Float32Array {
  const count = Math.floor(pos.length / 3), out = new Float32Array(count * 2), rot = o.rot ?? I3, [sx, sy, sz] = o.scale ?? [1, 1, 1];
  for (let i = 0; i < count; i++) {
    const p = apply(rot, pos[i * 3] * sx, pos[i * 3 + 1] * sy, pos[i * 3 + 2] * sz);
    // normals transform by the inverse scale, then the turn
    let n = apply(rot, nor[i * 3] / sx, nor[i * 3 + 1] / sy, nor[i * 3 + 2] / sz);
    const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
    const [u, v] = boxUV(p, n, o);
    out[i * 2] = u; out[i * 2 + 1] = v;
  }
  return out;
}

/** the real height of one course of a texture laid by boxUV: `courses` courses across one tile of `tile` metres */
export const courseHeight = (tile: number, courses: number) => tile / courses;
