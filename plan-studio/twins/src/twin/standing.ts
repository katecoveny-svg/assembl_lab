// How high to stand so that the land is under your feet and not over your head, and so that it doesn't come between you and what you look at.
// Plain numbers, so that it can be tested without a browser.
export type Ground = (x: number, z: number) => number;
type P3 = [number, number, number];

/** the height for an eye at `eye` looking at `look`: never lower than it was, `up` metres above the land there, and with the land out of the way */
export function above(eye: P3, look: P3, ground: Ground, up: number): number {
  let y = Math.max(eye[1], ground(eye[0], eye[2]) + up);
  for (let i = 1; i <= 17; i++) {
    const t = i / 20, need = ground(eye[0] + (look[0] - eye[0]) * t, eye[2] + (look[2] - eye[2]) * t) + 0.45;
    if (y + (look[1] - y) * t < need) y = (need - look[1] * t) / (1 - t);
  }
  return y;
}
