// The Finishes panel's data for an opened IFC or GLB, free of three.js so it can be tested on its own: the groups the parts are
// gathered into, the surfaces a group can be given instead of the one it was read as, and what is kept in the browser.
//
// Groups and surfaces follow the NZ Studio prototype's semantic classes and its NZ architectural palette (sunset bronze glass,
// dark bronze aluminium, Colorsteel standing seam, heritage red brick, cedar, fair-faced concrete, warm mineral plaster,
// herringbone pavers, weathered asphalt, lawn). The values are the prototype's where they read better than the page's own; the
// textures stay the lab's (CC0 scans and drawn-in-code sets). Every choice is a proposal for a viewer to compare, not a specification.

import type { Finish } from './dressRules';

export type GroupId = 'timber' | 'walls' | 'steel' | 'concrete' | 'ground' | 'roofing' | 'brick' | 'roads' | 'pavers' | 'glazing' | 'furnishings';
export interface Group { id: GroupId; label: string; finishes: Finish[] }

export const GROUPS: Group[] = [
  { id: 'glazing', label: 'Glazing and curtain wall', finishes: ['glass'] },
  { id: 'steel', label: 'Mullions and steelwork', finishes: ['mullion', 'darkMetal', 'frameMetal', 'metal'] },
  { id: 'roofing', label: 'Roofing and cladding', finishes: ['roof'] },
  { id: 'brick', label: 'Brick and masonry', finishes: ['brick'] },
  { id: 'timber', label: 'Timber, cedar and soffits', finishes: ['timberCladding', 'timber', 'decking', 'frameTimber', 'door'] },
  { id: 'walls', label: 'Walls and plaster', finishes: ['plaster', 'render', 'neutral'] },
  { id: 'concrete', label: 'Concrete and slabs', finishes: ['concrete', 'slab'] },
  { id: 'pavers', label: 'Pavers, stone and forecourt', finishes: ['paving', 'stone', 'tile'] },
  { id: 'roads', label: 'Roads and asphalt', finishes: ['asphalt'] },
  { id: 'ground', label: 'Site ground and lawn', finishes: ['lawn', 'bed'] },
  { id: 'furnishings', label: 'Furnishings', finishes: ['fabric'] },
];
const BY_FINISH = new Map<Finish, GroupId>(GROUPS.flatMap((g) => g.finishes.map((f) => [f, g.id] as [Finish, GroupId])));
export const groupOf = (f: Finish): GroupId => BY_FINISH.get(f) ?? 'walls';
export const groupLabel = (id: GroupId) => GROUPS.find((g) => g.id === id)?.label ?? id;
/** furnishings are listed but not overridable: they are not part of the building's surfaces */
export const overridable = (id: GroupId) => id !== 'furnishings';

export type SurfaceId = 'clearGlass' | 'sunsetGlass' | 'champagneGlass' | 'greyGlass' | 'lowEGlass' | 'frostedGlass' | 'frittedGlass' | 'darkBronze' | 'colorsteel' | 'heritageBrick' | 'cedar' | 'fairConcrete' | 'warmPlaster' | 'herringbone' | 'asphalt' | 'lawn';
export interface Surface {
  id: SurfaceId;
  label: string;
  /** the texture set and drawing rules it is built on (dressModel.ts) */
  finish: Finish;
  /** sRGB colour: multiplied onto a texture that carries its own colour (brick, cedar, pavers, lawn), else the surface's average colour */
  colour: number;
  tint: boolean;
  roughness: number; metalness: number; envMapIntensity: number;
  /** glass only */
  glass?: { opacity: number; darken: number; ior?: number; /** a ceramic dot frit built in */ frit?: boolean };
  note: string;
}

export const SURFACES: Record<SurfaceId, Surface> = {
  clearGlass: { id: 'clearGlass', label: 'Clear low-iron glass', finish: 'glass', colour: 0xe6f2f7, tint: true, roughness: 0.05, metalness: 0, envMapIntensity: 1.6, glass: { opacity: 0.22, darken: 0.18, ior: 1.52 }, note: 'low-iron clear glass, the rooms plain behind it' },
  sunsetGlass: { id: 'sunsetGlass', label: 'Sunset bronze glass', finish: 'glass', colour: 0xb67247, tint: true, roughness: 0.035, metalness: 0, envMapIntensity: 2.35, glass: { opacity: 0.5, darken: 0.5, ior: 1.52 }, note: 'bronze-tinted glass that holds the sky at a glancing angle' },
  champagneGlass: { id: 'champagneGlass', label: 'Champagne bronze glass', finish: 'glass', colour: 0xd0a274, tint: true, roughness: 0.04, metalness: 0, envMapIntensity: 2.25, glass: { opacity: 0.42, darken: 0.55, ior: 1.52 }, note: 'a paler, lighter bronze-tinted glass' },
  greyGlass: { id: 'greyGlass', label: 'Grey tint glass', finish: 'glass', colour: 0x8d949a, tint: true, roughness: 0.04, metalness: 0, envMapIntensity: 1.9, glass: { opacity: 0.46, darken: 0.45, ior: 1.52 }, note: 'a neutral grey-tinted glass, the view cooler and dimmer' },
  lowEGlass: { id: 'lowEGlass', label: 'Low-e neutral glass', finish: 'glass', colour: 0xcbd8d6, tint: true, roughness: 0.03, metalness: 0, envMapIntensity: 3.0, glass: { opacity: 0.3, darken: 0.3, ior: 1.52 }, note: 'a neutral low-emissivity coating: a faint green-grey cast and a stronger sky reflection' },
  frostedGlass: { id: 'frostedGlass', label: 'Frosted / acid-etched glass', finish: 'glass', colour: 0xe9eef0, tint: true, roughness: 0.6, metalness: 0, envMapIntensity: 1.1, glass: { opacity: 0.86, darken: 0.05, ior: 1.52 }, note: 'a diffuse etched surface: light passes, the view does not' },
  frittedGlass: { id: 'frittedGlass', label: 'Fritted glass (dot pattern)', finish: 'glass', colour: 0xdbe7ea, tint: true, roughness: 0.05, metalness: 0, envMapIntensity: 1.8, glass: { opacity: 0.28, darken: 0.2, ior: 1.52, frit: true }, note: 'clear glass with a ceramic dot frit, denser low and thinning upward' },
  darkBronze: { id: 'darkBronze', label: 'Dark bronze aluminium', finish: 'mullion', colour: 0x241b16, tint: false, roughness: 0.22, metalness: 0.88, envMapIntensity: 1.6, note: 'anodised dark bronze frames and fins' },
  colorsteel: { id: 'colorsteel', label: 'Colorsteel standing seam', finish: 'roof', colour: 0x3b3837, tint: false, roughness: 0.3, metalness: 0.72, envMapIntensity: 1.45, note: 'pre-painted steel standing-seam roofing, dark' },
  heritageBrick: { id: 'heritageBrick', label: 'NZ heritage red brick', finish: 'brick', colour: 0xe29b76, tint: true, roughness: 0.78, metalness: 0, envMapIntensity: 0.88, note: 'warm red clay brick, 75 mm courses' },
  cedar: { id: 'cedar', label: 'NZ cedar / tōtara timber', finish: 'timberCladding', colour: 0xc89970, tint: true, roughness: 0.62, metalness: 0.02, envMapIntensity: 0.9, note: 'warm oiled timber boards' },
  fairConcrete: { id: 'fairConcrete', label: 'Fair-faced concrete', finish: 'concrete', colour: 0x9e958b, tint: false, roughness: 0.84, metalness: 0.02, envMapIntensity: 0.75, note: 'board-smooth, warm grey concrete' },
  warmPlaster: { id: 'warmPlaster', label: 'Warm mineral plaster', finish: 'plaster', colour: 0xc9b9a6, tint: false, roughness: 0.84, metalness: 0, envMapIntensity: 0.75, note: 'a warm mineral plaster' },
  herringbone: { id: 'herringbone', label: 'Herringbone stone pavers', finish: 'paving', colour: 0xefe3ce, tint: true, roughness: 0.7, metalness: 0, envMapIntensity: 0.92, note: 'pale warm pavers laid in herringbone' },
  asphalt: { id: 'asphalt', label: 'Weathered asphalt', finish: 'asphalt', colour: 0x4a4a48, tint: false, roughness: 0.92, metalness: 0, envMapIntensity: 0.7, note: 'weathered grey asphalt' },
  lawn: { id: 'lawn', label: 'South Auckland lawn', finish: 'lawn', colour: 0x92a36e, tint: true, roughness: 0.9, metalness: 0, envMapIntensity: 0.72, note: 'a mown lawn, drier patches and a fine mottle' },
};
export const SURFACE_IDS = Object.keys(SURFACES) as SurfaceId[];
export const isSurfaceId = (s: unknown): s is SurfaceId => typeof s === 'string' && s in SURFACES;

/** what a group may be given: glazing takes glass surfaces, everything else takes any solid surface */
export function optionsFor(g: GroupId): Surface[] {
  if (!overridable(g)) return [];
  return SURFACE_IDS.map((id) => SURFACES[id]).filter((s) => (g === 'glazing') === (s.finish === 'glass'));
}

export type Overrides = Partial<Record<GroupId, SurfaceId>>;
/** keep only groups and surfaces that exist, and a surface that suits its group */
export function sanitise(o: unknown): Overrides {
  const out: Overrides = {};
  if (!o || typeof o !== 'object') return out;
  for (const [g, s] of Object.entries(o as Record<string, unknown>)) {
    if (!GROUPS.some((x) => x.id === g) || !isSurfaceId(s)) continue;
    if (optionsFor(g as GroupId).some((x) => x.id === s)) out[g as GroupId] = s;
  }
  return out;
}

// --- what the browser keeps: one record per model, local to this browser --------------------------------------------------
export const STORE_KEY = 'assembl.twin.finishes.v1';
export const KEEP_MODELS = 24;
export type Store = Record<string, { at: number; o: Overrides }>;
/** a key for a model: its file name and size (no path, nothing from inside the file) */
export const modelKey = (name: string, bytes: number) => `${String(name ?? '').replace(/[\\/]/g, '_').slice(0, 80)}#${Math.max(0, Math.round(bytes || 0))}`;
export function parseStore(text: string | null | undefined): Store {
  try {
    const v = JSON.parse(text ?? '{}') as Store, out: Store = {};
    for (const [k, r] of Object.entries(v ?? {})) if (r && typeof r === 'object' && typeof r.at === 'number') out[k] = { at: r.at, o: sanitise(r.o) };
    return out;
  } catch { return {}; }
}
export const readOverrides = (store: Store, key: string): Overrides => sanitise(store[key]?.o);
/** the store with this model's choices set (an empty choice removes the record), the oldest dropped past KEEP_MODELS */
export function writeOverrides(store: Store, key: string, o: Overrides, now = Date.now()): Store {
  const next: Store = { ...store }, clean = sanitise(o);
  if (Object.keys(clean).length) next[key] = { at: now, o: clean }; else delete next[key];
  const keys = Object.keys(next).sort((a, b) => next[b].at - next[a].at);
  for (const k of keys.slice(KEEP_MODELS)) delete next[k];
  return next;
}

/** the panel's one line of honesty, shown above the list */
export const FINISHES_LABEL = 'Finishes interpreted from the model’s classes and names; choices are proposed, not specified.';

/**
 * Whether choices can go back to the project's records: only when the hand-over has a kind for them. The 3D page's kinds are
 * listed in handoff.ts (BACK_KINDS); there is none for finishes today, so choices stay in this browser. Returns the kind to use
 * or null.
 */
export function backKindFor(known: readonly string[]): string | null {
  return known.includes('finishes') ? 'finishes' : null;
}

export interface GroupCount { id: GroupId; label: string; n: number; chosen: SurfaceId | null; options: Surface[] }
/** the panel's rows: each group that has parts, with its count, its choice and what it may be given; most parts first */
export function panelRows(counts: Partial<Record<GroupId, number>>, ov: Overrides): GroupCount[] {
  return GROUPS.filter((g) => (counts[g.id] ?? 0) > 0)
    .map((g) => ({ id: g.id, label: g.label, n: counts[g.id]!, chosen: ov[g.id] ?? null, options: optionsFor(g.id) }))
    .sort((a, b) => b.n - a.n);
}
