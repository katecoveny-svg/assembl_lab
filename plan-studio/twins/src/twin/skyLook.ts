// Sky presets for the sun card, free of three.js so the maths can be tested on their own.
//
// Three looks for an opened model, taken from the NZ Studio prototype's golden hour, clear morning and blue hour: sun colour and
// strength, the light the sky gives, haze, exposure, and how the sky itself is toned. The prototype's elevations are kept. Its
// azimuths were angles in its own scene frame, so here each look is aimed from the building's own front instead: the sun
// stands a stated number of degrees round from the side the opening view looks from (and the sliders turn it from there), or,
// when no front is known, at a compass bearing. The real date and time stays the default; a preset is an option beside it.

export type SkyKey = 'sunset-bronze' | 'crisp-morning' | 'blue-dusk';
export type RGB = [number, number, number];
export interface SkyPreset {
  key: SkyKey;
  label: string;
  /** the sky painted behind it, which sets the haze and the sun's glow */
  mood: 'golden' | 'day' | 'dusk';
  /** compass bearing of the sun when the building's front is not known (0 = north, clockwise) */
  bearing: number;
  /** degrees round from the side the opening view looks from, + clockwise seen from above */
  frontOffset: number;
  elevation: number;
  sunColor: number;
  /** strength at the page's usual scale (the page lifts it for an opened model) */
  sunIntensity: number;
  hemiSky: number; hemiGround: number; hemiIntensity: number;
  fogHex: number;
  exposure: number;
  /** how the photographed sky is toned (0–1 sRGB): multiplied from the horizon band up to the zenith */
  horizon: RGB; zenith: RGB;
  /** how strongly the sky's own light (its reflection in glass and on surfaces) is turned up or down */
  envScale: number;
}

export const SKY_PRESETS: Record<SkyKey, SkyPreset> = {
  'sunset-bronze': {
    key: 'sunset-bronze', label: 'Architect sunset, bronze golden hour', mood: 'golden', bearing: 255, frontOffset: 28, elevation: 14,
    sunColor: 0xffcb88, sunIntensity: 3.1, hemiSky: 0xf2dcc2, hemiGround: 0x8a7560, hemiIntensity: 1.18, fogHex: 0xd2c2b2, exposure: 1.06,
    horizon: [1.0, 0.72, 0.48], zenith: [0.94, 0.97, 1.0], envScale: 1.3,
  },
  'crisp-morning': {
    key: 'crisp-morning', label: 'Crisp Auckland morning', mood: 'day', bearing: 78, frontOffset: -35, elevation: 32,
    sunColor: 0xfff4e0, sunIntensity: 2.75, hemiSky: 0xd8ecff, hemiGround: 0x7e8274, hemiIntensity: 1.25, fogHex: 0xc8d4dc, exposure: 1.02,
    horizon: [0.96, 0.98, 1.0], zenith: [0.9, 0.96, 1.0], envScale: 1.1,
  },
  'blue-dusk': {
    key: 'blue-dusk', label: 'Blue-hour dusk', mood: 'dusk', bearing: 272, frontOffset: 60, elevation: 6,
    sunColor: 0xff9f68, sunIntensity: 1.75, hemiSky: 0x7c96c2, hemiGround: 0x463d3a, hemiIntensity: 0.88, fogHex: 0x6c656e, exposure: 1.1,
    horizon: [0.95, 0.62, 0.5], zenith: [0.42, 0.5, 0.8], envScale: 1.0,
  },
};
export const SKY_KEYS = Object.keys(SKY_PRESETS) as SkyKey[];
export const isSkyKey = (k: unknown): k is SkyKey => typeof k === 'string' && k in SKY_PRESETS;

export const SKY_NOTE = 'Sky and sun looks are illustrative presets, not a sun study; the real date and time is the default.';

const rad = (d: number) => (d * Math.PI) / 180;
/** compass bearing (0 = north, clockwise) → 0–360 */
export const wrap360 = (d: number) => ((d % 360) + 360) % 360;

/** the sun's unit direction (x, y up, z) for a compass bearing and elevation, with the project's north as a ground direction */
export function sunVector(bearingDeg: number, elevationDeg: number, north: { x: number; y: number }): [number, number, number] {
  const b = rad(bearingDeg), e = rad(elevationDeg), east = Math.sin(b) * Math.cos(e), nrth = Math.cos(b) * Math.cos(e);
  const ex = -north.y, ez = north.x;
  const v: [number, number, number] = [east * ex + nrth * north.x, Math.sin(e), east * ez + nrth * north.y];
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
/** the compass bearing of a direction on the ground (x, z), with the project's north: the inverse of sunVector's horizontal part */
export function bearingOf(x: number, z: number, north: { x: number; y: number }): number {
  const ex = -north.y, ez = north.x, east = x * ex + z * ez, nrth = x * north.x + z * north.y;
  return wrap360((Math.atan2(east, nrth) * 180) / Math.PI);
}
/** where a preset puts the sun: round from the front it is looked from, else at its own bearing */
export function presetBearing(p: SkyPreset, front: { x: number; z: number } | null | undefined, north: { x: number; y: number }): number {
  if (front && Math.hypot(front.x, front.z) > 1e-6) return wrap360(bearingOf(front.x, front.z, north) + p.frontOffset);
  return p.bearing;
}
/** a bearing as words for the readout: 255° WSW */
export function bearingWords(b: number) {
  const pts = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return `${Math.round(wrap360(b))}° ${pts[Math.round(wrap360(b) / 22.5) % 16]}`;
}
