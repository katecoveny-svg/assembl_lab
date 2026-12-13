// Pure helpers for the Auckland Live experience; presentation does not rename historical fixes as live.
import { heroPose } from './hero-path.mjs';

export const HARBOUR_TOUR_MS = 12000;
const CHAPTERS = [
  { step: '01 / 03', title: 'Waitematā Harbour' },
  { step: '02 / 03', title: 'Tāmaki Makaurau skyline' },
  { step: '03 / 03', title: 'Ferry Building' },
];
export function harbourTourAt(elapsed, views) {
  const t = Math.min(1, Math.max(0, Number(elapsed) / HARBOUR_TOUR_MS || 0));
  const chapter = CHAPTERS[t < .31 ? 0 : t < .65 ? 1 : 2];
  return { ...heroPose(t, views), ...chapter, done: t >= 1 };
}
export function positionState({ source, hasSnapshot, failure, fresh }) {
  if (!hasSnapshot) return failure ? 'unavailable' : 'checking';
  if (source === 'sample') return 'sample';
  return fresh && !failure ? 'current' : 'stale';
}
export function retryPositionsMs(failures, hidden = false) {
  if (hidden) return 120000;
  if (!failures) return 15000;
  return Math.min(120000, 15000 * 2 ** Math.min(3, failures));
}
