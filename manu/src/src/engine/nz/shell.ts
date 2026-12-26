// The measured shell: a bird's body loft built from its published measurements
// (./measured.ts) and a few proportions read off side-on photographs, instead of stretching the
// mountain-gem hummingbird the engine started from.
//
// Method (Kate's, from the Berlin 1917 film: measured shell first, detail attached after):
//   1. Size. Every bird is drawn at one on-screen length (LM model units for its published
//      total length), so k = LM / length is model units per millimetre for that bird.
//   2. Outline. Each bird has its own side profile: where the back line and the belly line lie at
//      eleven stations from the tail root to the bill base, read as landmark points off a side-on
//      photograph of a perched bird (`Outline`, in species.ts). Nothing of the engine's first bird,
//      a hummingbird, is left in the body: stretching it gave every bird a thin neck, a chin that
//      stuck out under the bill and a back like a wedge (Kate, 26 Dec: "they all look really weird").
//   3. Lengths from the measurements: bill (exposed culmen), tail, wing chord, tarsus. The
//      outline is scaled so that bill base to tail root is the published length less bill and tail.
//   4. The loft keeps the engine's 11 sections and their roles (0 tail root ... 10 bill base).
//   5. Detail (feather tracts, wing, tail, legs) is attached to this shell by the engine.
//
// docs/manu/proportions.md has the numbers and the photographs used (measured only, never shipped).

import * as THREE from 'three';
import { MOUNTAIN_GEM, type Section, type Species } from '../bird/species';
import { Loft } from '../bird/loft';
import type { Measures } from './measured';

const DEG = Math.PI / 180;

/** One on-screen length for every bird, model units (the stage was framed for about this). */
export const LM = 1.75;

/** One station of the side outline: back line [z, y], belly line [z, y]. z runs toward the bill, y runs DOWN, any unit. */
export type Station = [number, number, number, number];

export interface ShellDef {
  /** eleven stations, 0 tail root ... 10 bill base, as read off the photograph */
  outline: Station[];
  /** degrees the bird in the photograph is tipped up to reach the resting carriage shown here */
  turn?: number;
  /** body (stations 0-6) depth against the photograph: < 1 when that bird was fluffed up */
  slim?: number;
  /** bill base to tail root / the published length less bill and tail. Field-guide lengths are of a
   * stretched-out bird; a perched one with its neck drawn in is shorter */
  fit?: number;
  /** greatest body width / depth; head width / head height */
  width: number;
  headW: number;
  /** bill axis, degrees below horizontal (+ = bill pointing down) */
  headPitch: number;
  /** bill depth at the base / exposed bill; how far the tip curves down / exposed bill */
  billDepth: number;
  billDroop: number;
  /** visible eye diameter / head length */
  eye: number;
  /** tail angle, degrees below horizontal; central and outer feather as a fraction of the tail; one rectrix width / tail */
  tailDroop: number;
  tailShape: [number, number];
  tailWidth: number;
  /** tarsus lean from vertical, heel behind the foot (degrees); share of the tarsus hidden by belly feathers */
  heel: number;
  cover: number;
  /** middle toe / tarsus */
  toe: number;
  /** species-accurate bill cross-section & taper profile */
  billProfile?: 'honeyeater' | 'flycatcher' | 'insectivore' | 'pigeon';
}

export interface Shell {
  k: number;
  sections: Section[];
  shoulder: [number, number, number];
  heelPoint: [number, number, number];
  wingScale: number;
  bodyScale: number;
  /** model-unit lengths the engine uses */
  bill: { length: number; radius: number; droop: number; profile?: 'honeyeater' | 'flycatcher' | 'insectivore' | 'pigeon' };
  tail: { length: [number, number]; width: number; droop: number };
  legs: { spread: number; toe: number; thick: number };
  eyeRadius: number;
  chord: number;
  /** what the shell was built to, for the shape check */
  target: { torso: number; head: number; headH: number; depth: number; tarsus: number; wing: number; tail: number; bill: number };
}

// width of each section against its own depth: narrow at the tail root and the bill, full at the breast
const WIDTH = [0.9, 0.98, 1, 1, 0.98, 0.95, 0.95, 1, 1, 0.94, 1];

// the engine's own bird, only for the sizes the wing parts are scaled from
const T = MOUNTAIN_GEM.sections;
const TORSO_LEN = Math.hypot(T[5].y - T[0].y, T[5].z - T[0].z);
const TORSO_DEPTH = Math.max(...T.slice(0, 6).map((s) => s.rd + s.rv));
const TORSO_HALFW = Math.max(...T.slice(0, 6).map((s) => s.w));

/**
 * How large each bird stands on its own page, against LM. All eight were once drawn at one
 * length, which made the short, round birds look bigger than the kererū. This eases the small
 * ones down; the real-size views divide it out again, so those stay true to the measurements.
 */
export const STAGE: Record<string, number> = { piwakawaka: 0.88, tauhou: 0.88, miromiro: 0.82, toutouwai: 0.86, hihi: 0.92, korimako: 0.96 };

/** Build the shell for one bird. */
export function shell(m: Measures, d: ShellDef, stage = 1): Shell {
  const k = (LM * stage) / m.length;
  const O = d.outline;
  const mid = (o: Station) => ({ z: (o[0] + o[2]) / 2, y: -(o[1] + o[3]) / 2 });
  const from = mid(O[0]);
  const to = mid(O[10]);
  // model units per photograph unit
  const u = ((m.length - m.billF - m.tail) * k * (d.fit ?? 1)) / Math.hypot(to.z - from.z, to.y - from.y);
  const t = (d.turn ?? 0) * DEG;
  const place = (z: number, y: number) => {
    const dz = (z - from.z) * u;
    const dy = (-y - from.y) * u;
    return { z: dz * Math.cos(t) - dy * Math.sin(t), y: dz * Math.sin(t) + dy * Math.cos(t) };
  };
  const billR = (d.billDepth * m.billF * k) / 2;
  const out: Section[] = O.map((o, i) => {
    const D = place(o[0], o[1]);
    const V = place(o[2], o[3]);
    const slim = i <= 5 ? (d.slim ?? 1) : i === 6 ? lerp(1, d.slim ?? 1, 0.5) : 1;
    const depth = Math.hypot(D.z - V.z, D.y - V.y) * slim;
    // the section stands square to the line from belly to back; the last one is the bill's own
    const a = i === 10 ? -d.headPitch : Math.atan2(V.z - D.z, D.y - V.y) / DEG;
    // widest a little below the middle, as a bird is
    const c = i >= 7 ? 0.5 : 0.54;
    const z = lerp(V.z, D.z, 0.5 + (c - 0.5) * slim);
    const y = lerp(V.y, D.y, 0.5 + (c - 0.5) * slim);
    const ratio = i <= 5 ? d.width : i === 6 ? (d.width + d.headW) / 2 : d.headW;
    if (i === 10) return { y, z, a, w: billR * 1.15, rd: billR * 1.12, rv: billR * 1.12 };
    return { y, z, a, w: (depth / 2) * ratio * WIDTH[i], rd: depth * (1 - c), rv: depth * c };
  });
  const Lt = Math.hypot(out[5].y - out[0].y, out[5].z - out[0].z);
  const D = Math.max(...out.slice(0, 6).map((s) => s.rd + s.rv));
  const Hh = out[8].rd + out[8].rv;
  const head = (m.thl - m.billF) * k;
  const sL = Lt / TORSO_LEN;
  const sD = D / TORSO_DEPTH;
  const sW = Math.max(...out.slice(0, 6).map((s) => s.w)) / TORSO_HALFW;
  // the shoulder joint sits high on the side of the body between the chest and shoulder sections
  const tShoulder = { y: lerp(out[4].y, out[5].y, 0.6) + 0.12 * D, z: lerp(out[4].z, out[5].z, 0.6) - 0.1 * D };

  // --- seat it: the heel under the belly feathers, the belly over the feet --------------------
  const Th = m.tarsus * k;
  const heelY = Th * Math.cos(d.heel * DEG);
  const heelZ = -Th * Math.sin(d.heel * DEG);
  const probe = { ...MOUNTAIN_GEM, sections: out } as Species;
  const loft = new Loft(probe);
  const pt = new THREE.Vector3();
  let low = { y: Infinity, z: 0 };
  for (let s = 1.2; s <= 4.4; s += 0.05) {
    loft.point(s, 0, pt);
    if (pt.y < low.y) low = { y: pt.y, z: pt.z };
  }
  const dy = heelY * (1 - d.cover) - low.y;
  const dz = heelZ + 0.25 * Th - low.z;
  for (const s of out) {
    s.y += dy;
    s.z += dz;
  }
  const shoulder: [number, number, number] = [MOUNTAIN_GEM.wing.shoulder[0] * sW, tShoulder.y + dy, tShoulder.z + dz];

  // the visible bill starts about where the face section's radius closes on it
  // the feathers of the forehead and chin run a little way out over the root of the bill
  const billEmbed = 0.16 * m.billF * k;
  return {
    k,
    sections: out,
    shoulder,
    heelPoint: [MOUNTAIN_GEM.legs.hip[0] * sW, heelY, heelZ],
    wingScale: sL,
    bodyScale: sD,
    bill: { length: m.billF * k + billEmbed, radius: billR, droop: d.billDroop * m.billF * k, profile: d.billProfile },
    tail: { length: [d.tailShape[0] * m.tail * k, d.tailShape[1] * m.tail * k], width: d.tailWidth * m.tail * k, droop: d.tailDroop },
    legs: { spread: MOUNTAIN_GEM.legs.spread * sW, toe: d.toe * Th, thick: 0.036 * Th },
    eyeRadius: (d.eye * head) / 2,
    chord: m.wing * k,
    target: { torso: Lt, head, headH: Hh, depth: D, tarsus: Th, wing: m.wing * k, tail: m.tail * k, bill: m.billF * k },
  };
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
