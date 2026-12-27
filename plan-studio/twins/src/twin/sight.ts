// What stands between a place to look from and the building, once the neighbours are drawn: a view that opens on the side of the
// house next door is no view. Pure: no three.js, so it can be tested as it is.
export type P3 = [number, number, number];
/** something standing on the ground: its outline on the flat (x, z) and the height its top reaches */
export interface Block { ring: [number, number][]; top: number }

const inside = (x: number, z: number, r: [number, number][]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

/** the share of the lines from `eye` to `to` that a block cuts: 0 is all clear, 1 is nothing seen. Standing in a block, or up against its wall, counts as nothing seen */
export function hidden(eye: P3, to: P3[], blocks: Block[]): number {
  let cut = 0;
  const near = blocks.filter((b) => b.ring.length > 2);
  for (const b of near) if (b.top > eye[1] - 0.4) for (const [dx, dz] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) if (inside(eye[0] + dx, eye[2] + dz, b.ring)) return 1;
  for (const p of to) {
    const ax = eye[0], az = eye[2], dx = p[0] - ax, dz = p[2] - az, x0 = Math.min(ax, p[0]), x1 = Math.max(ax, p[0]), z0 = Math.min(az, p[2]), z1 = Math.max(az, p[2]);
    if (near.some((b) => {
      if (b.top < Math.min(eye[1], p[1])) return false;
      for (let i = 0, j = b.ring.length - 1; i < b.ring.length; j = i++) {
        const [cx, cz] = b.ring[j], ex = b.ring[i][0] - cx, ez = b.ring[i][1] - cz; if (Math.max(cx, cx + ex) < x0 || Math.min(cx, cx + ex) > x1 || Math.max(cz, cz + ez) < z0 || Math.min(cz, cz + ez) > z1) continue;
        const d = dx * ez - dz * ex; if (Math.abs(d) < 1e-9) continue;
        const t = ((cx - ax) * ez - (cz - az) * ex) / d, u = ((cx - ax) * dz - (cz - az) * dx) / d;
        if (t > 0 && t < 1 && u >= 0 && u <= 1 && eye[1] + (p[1] - eye[1]) * t < b.top) return true;
      }
      return false;
    })) cut++;
  }
  return to.length ? cut / to.length : 0;
}

/** whether a place on the ground lies in a block, or within `room` metres of one: nothing is planted there */
export function taken(x: number, z: number, blocks: Block[], room: number): boolean {
  return blocks.some(({ ring: r }) => {
    if (r.length < 3) return false; if (inside(x, z, r)) return true;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, az] = r[j], ex = r[i][0] - ax, ez = r[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); if (Math.hypot(x - ax - ex * t, z - az - ez * t) < room) return true; }
    return false;
  });
}
