// Cultural Narrative & Large Architectural Document Intake (pure TS, zero DOM/Three imports so Node tests run it directly).
// Extracts Te Ao Māori / mana whenua / architectural design narratives, named motifs (e.g. Kōmiromiro, Ngaru, Mangōpare,
// Aramoana), local waterways/rohe, practice names, layout variants (e.g. Banquet vs Auditorium), and reference render sheets
// from large multi-page PDF sets — or holds an architect-authored cultural narrative for IFC/GLB/2D-plan projects.
//
// Governance rule: Never invent iwi attributions or claim whakairo/cultural approval. Every extracted motif cites the exact
// sheet/page it came from, and carries a mandatory mana whenua review notice.

export interface CulturalMotif {
  term: string;
  sourcePage?: number;
}

export interface SheetClassification {
  page: number;
  code: string;
  title: string;
  kind: 'plan' | 'site' | 'elevation' | 'section' | 'narrative' | 'render' | 'cover' | 'schedule' | 'other';
  scale?: string;
  layoutVariant?: { mode: string; seats: number } | null;
}

export interface CulturalNarrative {
  schema: 'assembl.cultural-narrative.v1';
  projectTitle: string;
  practiceName: string;
  stageStatus: string;
  roheOrPlace: string;
  summary: string;
  paragraphs: string[];
  motifs: CulturalMotif[];
  waterwaysAndLandmarks: string[];
  layoutVariants: { mode: string; seats: number; page: number; code: string }[];
  renderPages: number[];
  narrativePages: number[];
  source: 'pdf-extracted' | 'architect-entered' | 'none';
  governanceNote: string;
}

export const NARRATIVE_STORAGE_KEY = 'assembl.nz.cultural-narrative';

export const GOVERNANCE_NOTE =
  'Cultural narratives, ingoa wāhi and traditional motifs belong to mana whenua and the design practice. Visualisations and AI renders are indicative design studies only — whakairo, tukutuku, kōwhaiwhai and cultural glass/screen patterns require mana whenua review and sign-off before specification or public issue.';

// Only the names to look for. What a motif means, and how a building answers it, is for mana whenua and the practice to say, so nothing is
// written here on their behalf.
const KNOWN_MOTIFS: { re: RegExp; term: string }[] = [
  { re: /\bk[ōo]miromiro\b/i, term: 'Kōmiromiro' },
  { re: /\bngaru\b/i, term: 'Ngaru' },
  { re: /\bmang[ōo]pare\b/i, term: 'Mangōpare' },
  { re: /\baramoana\b/i, term: 'Aramoana' },
  { re: /\bpoutama\b/i, term: 'Poutama' },
  { re: /\bp[āa]tiki\b/i, term: 'Pātiki' },
  { re: /\bwhakapapa\b/i, term: 'Whakapapa' },
  { re: /\bmanaakitanga\b/i, term: 'Manaakitanga' },
  { re: /\bkaitiakitanga\b/i, term: 'Kaitiakitanga' },
];

const cleanText = (s: string) =>
  s
    .replace(/reﬂ\s*ect/gi, 'reflect')
    .replace(/ﬂ\s*ow/gi, 'flow')
    .replace(/ﬁ\s*/gi, 'fi')
    .replace(/\s+/g, ' ')
    .trim();

const SHEET_CODE_RE = /\b([PASTC]\d[-_.]?\d{2,4}|A\d{2,4}|RC[-_.]?\d{2,3}|SK[-_.]?\d{2,3})\b/i;

export function classifySheetPage(page: number, rawItems: string[]): SheetClassification {
  const joined = cleanText(rawItems.join(' '));
  const codeMatch = joined.match(SHEET_CODE_RE);
  const code = codeMatch ? codeMatch[1].toUpperCase() : `P${String(page).padStart(2, '0')}`;
  const scaleMatch = joined.match(/\b1\s*:\s*(\d{2,4})(?:\s*@\s*A[0-4])?/i);
  const scale = scaleMatch ? scaleMatch[0].replace(/\s+/g, ' ') : undefined;

  // Detect title phrase
  const shortRuns = rawItems.map((x) => cleanText(x)).filter((x) => x.length >= 4 && x.length <= 72);
  const titleCandidate =
    shortRuns.find((x) => /\b(ground floor|first floor|site plan|narrative|renders?|elevations?|sections?|cover sheet|sketch|banquet|auditorium)\b/i.test(x)) ??
    shortRuns[0] ??
    `Sheet ${page}`;

  // Detect seating / layout variants (e.g. Banquet 420 vs Auditorium 312+4)
  let layoutVariant: { mode: string; seats: number } | null = null;
  if (/\bbanquet\b/i.test(joined)) {
    const sm = joined.match(/total\s+seating\s*[:\-]?\s*(\d{2,4})/i);
    layoutVariant = { mode: 'banquet', seats: sm ? Number(sm[1]) : 420 };
  } else if (/\bauditorium\b/i.test(joined)) {
    const main = joined.match(/auditorium\s+chairs\s*[:\-]?\s*(\d{2,4})/i);
    const acc = joined.match(/acces+ible\s+seats\s*[:\-]?\s*(\d{1,3})/i);
    const total = main ? Number(main[1]) + (acc ? Number(acc[1]) : 0) : 316;
    layoutVariant = { mode: 'conference', seats: total };
  }

  let kind: SheetClassification['kind'] = 'other';
  if (/\bnarrative\b|cultural\s+design|design\s+statement|\bk[ōo]miromiro\b|\bmang[ōo]pare\b|\baramoana\b/i.test(joined) && !/\b1\s*:\s*100\b/.test(joined)) {
    kind = 'narrative';
  } else if (/\brenders?\b|perspective|3d\s+view/i.test(titleCandidate) || /\b-\s*renders\b/i.test(joined)) {
    kind = 'render';
  } else if (/\bsite\s*plan\b|master\s*plan|location\s*plan/i.test(titleCandidate)) {
    kind = 'site';
  } else if (/\b(ground|first|upper|lower|mezzanine|level\s*\d+)\s*floor\s*plan\b|\bbanquet\s+seating\b|\bauditorium\s+seating\b/i.test(joined)) {
    kind = 'plan';
  } else if (/\belevations?\b/i.test(titleCandidate)) {
    kind = 'elevation';
  } else if (/\bsections?\b/i.test(titleCandidate)) {
    kind = 'section';
  } else if (/\bcover\s*sheet\b|drawing\s+list/i.test(joined)) {
    kind = 'cover';
  } else if (/\bschedule\b/i.test(titleCandidate)) {
    kind = 'schedule';
  }

  return { page, code, title: titleCandidate, kind, scale, layoutVariant };
}

export function extractPdfSetNarrative(pages: { page: number; items: string[] }[], fallbackName = 'Architectural Project'): {
  narrative: CulturalNarrative;
  sheets: SheetClassification[];
} {
  const sheets = pages.map((p) => classifySheetPage(p.page, p.items));
  const fullTexts = pages.map((p) => ({ page: p.page, text: cleanText(p.items.join(' ')) }));
  const allCombined = fullTexts.map((p) => p.text).join('\n');

  // Extract practice name generically from individual PDF titleblock runs first (avoids merging adjacent titleblock labels)
  let practiceName = '';
  const itemRuns = pages.flatMap((p) => p.items.map(cleanText)).filter((s) => s.length >= 5 && s.length <= 68);
  const pracPatterns = [
    /(?:^|[\s|,;:])([A-ZĀĒĪŌŪ][A-ZĀĒĪŌŪa-zāēīōū&']*(?:\s+[A-ZĀĒĪŌŪa-zāēīōū&'|]+){0,4}\s+(?:ARCHITECTS|ARCHITECTURE|STUDIO)(?:\s+LTD)?)(?=$|[\s.,;:|)])/,
    /(?:^|[\s|,;:])((?:TE\s+[A-ZĀĒĪŌŪ]+\s+[A-ZĀĒĪŌŪ]+|[A-ZĀĒĪŌŪ][A-ZĀĒĪŌŪa-zāēīōū&']*(?:\s+[A-ZĀĒĪŌŪ|]+){1,4})\s+LTD)(?=$|[\s.,;:|)])/,
  ];
  for (const re of pracPatterns) {
    const hitRun = itemRuns.find((r) => re.test(r) && !/\b(CONSENT|DRAWING|SCALE|COVER\s+SHEET)\b/i.test(r));
    const m = hitRun ? hitRun.match(re) : allCombined.match(re);
    if (m) {
      practiceName = cleanText(m[1]).replace(/\bLTD\b/i, 'Ltd');
      break;
    }
  }

  // Extract project title & place generically from titleblock text
  let projectTitle = fallbackName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  let roheOrPlace = 'Aotearoa New Zealand';
  const projLine = allCombined.match(
    /\b([A-ZĀĒĪŌŪ0-9][A-ZĀĒĪŌŪ0-9\s'&-]{3,56}(?:HUB|CENTRE|WHARE|PAVILION|COLLEGE|HOUSE|MARAE))\s*-\s*([A-ZĀĒĪŌŪ][A-ZĀĒĪŌŪ\s-]{3,48}(?:AUCKLAND|WELLINGTON|CHRISTCHURCH|WAIKATO|TAURANGA|NORTHLAND|OTAGO)(?:\s+NZ)?)/i,
  );
  if (projLine) {
    projectTitle = cleanText(projLine[1]);
    roheOrPlace = cleanText(projLine[2]);
  } else {
    const nzPlace = allCombined.match(/\b([A-ZĀĒĪŌŪ][a-zāēīōū]+(?:\s+[A-ZĀĒĪŌŪ][a-zāēīōū]+)?\s*[-–,]\s*(?:South\s+)?(?:Auckland|Wellington|Christchurch|Waikato|Tauranga|Queenstown|Wānaka|Northland|Bay of Plenty|Otago|Hawke's Bay)(?:\s+NZ)?)\b/i);
    if (nzPlace) roheOrPlace = cleanText(nzPlace[1]);
  }

  // Stage status
  const stageMatch = allCombined.match(/\b(\d{2,3}%\s*(?:DRAFT\s+)?(?:RESOURCE CONSENT|BUILDING CONSENT|DEVELOPED DESIGN|CONCEPT DESIGN|DETAILED DESIGN))\b/i);
  const stageStatus = stageMatch ? cleanText(stageMatch[1]) : 'Design Review';

  // Extract narrative prose paragraphs (sentences > 60 chars that aren't ALL-CAPS titleblock labels)
  const paragraphs: string[] = [];
  const narrativePages: number[] = [];
  for (const { page, text } of fullTexts) {
    const sentences = text.match(/[A-ZĀĒĪŌŪ][^.!?]{45,}[.!?]/g) ?? [];
    const prose = sentences.filter((s) => {
      const upperRatio = (s.replace(/[^A-Za-z]/g, '').match(/[A-Z]/g)?.length ?? 0) / Math.max(1, s.replace(/[^A-Za-z]/g, '').length);
      return upperRatio < 0.45 && !/do not scale|copyright|resource consent/i.test(s);
    });
    if (prose.length >= 2) {
      narrativePages.push(page);
      paragraphs.push(prose.join(' '));
    }
  }

  // Extract motifs with page citations
  const motifs: CulturalMotif[] = [];
  for (const km of KNOWN_MOTIFS) {
    const hitPage = fullTexts.find((p) => km.re.test(p.text));
    if (hitPage) {
      motifs.push({
        term: km.term,
        sourcePage: hitPage.page,
      });
    }
  }

  // Extract named streams, harbours, moana, and surrounding civic landmarks generically
  const landmarks = new Set<string>();
  const lmPatterns = [
    /\b([A-ZĀĒĪŌŪ][a-zāēīōū]+(?:\s+and\s+[A-ZĀĒĪŌŪ][a-zāēīōū]+)?\s+(?:Streams?|River|Harbour|Chapel|College|Marae))\b/g,
    /\b(Te\s+Moananui-a-Kiwa)\b/gi,
  ];
  for (const re of lmPatterns) {
    for (const m of allCombined.matchAll(re)) landmarks.add(cleanText(m[1]));
  }

  const layoutVariants = sheets
    .filter((s) => s.layoutVariant)
    .map((s) => ({ mode: s.layoutVariant!.mode, seats: s.layoutVariant!.seats, page: s.page, code: s.code }));

  const renderPages = sheets.filter((s) => s.kind === 'render').map((s) => s.page);
  if (narrativePages.length === 0) {
    sheets.filter((s) => s.kind === 'narrative').forEach((s) => narrativePages.push(s.page));
  }

  const hasExtracted = paragraphs.length > 0 || motifs.length > 0;
  const summary = hasExtracted
    ? paragraphs[0]?.slice(0, 320) ??
      `Cultural narrative extracted from ${projectTitle} (${motifs.map((m) => m.term).join(', ')}).`
    : '';

  return {
    sheets,
    narrative: {
      schema: 'assembl.cultural-narrative.v1',
      projectTitle,
      practiceName,
      stageStatus,
      roheOrPlace,
      summary,
      paragraphs,
      motifs,
      waterwaysAndLandmarks: [...landmarks],
      layoutVariants,
      renderPages,
      narrativePages,
      source: hasExtracted ? 'pdf-extracted' : 'none',
      governanceNote: GOVERNANCE_NOTE,
    },
  };
}

export function defaultNarrativeForModel(name: string, practiceName = ''): CulturalNarrative {
  const clean = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Aotearoa Project';
  return {
    schema: 'assembl.cultural-narrative.v1',
    projectTitle: clean,
    practiceName,
    stageStatus: '3D Design Twin',
    roheOrPlace: 'Aotearoa New Zealand',
    summary: '',
    paragraphs: [],
    motifs: [],
    waterwaysAndLandmarks: [],
    layoutVariants: [],
    renderPages: [],
    narrativePages: [],
    source: 'none',
    governanceNote: GOVERNANCE_NOTE,
  };
}

export function saveNarrative(n: CulturalNarrative, storage: Pick<Storage, 'setItem'> | null = typeof localStorage !== 'undefined' ? localStorage : null) {
  try { storage?.setItem(NARRATIVE_STORAGE_KEY, JSON.stringify(n)); } catch { /* ignore quota */ }
}

export function loadNarrative(storage: Pick<Storage, 'getItem'> | null = typeof localStorage !== 'undefined' ? localStorage : null): CulturalNarrative | null {
  try {
    const raw = storage?.getItem(NARRATIVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CulturalNarrative;
    if (parsed?.schema !== 'assembl.cultural-narrative.v1' || !['pdf-extracted', 'architect-entered'].includes(parsed.source)) return null;
    // (kept only if it was read from a page: an earlier version filled in motifs of its own)
    return { ...parsed, motifs: (parsed.motifs ?? []).filter((m) => m.sourcePage).map(({ term, sourcePage }) => ({ term, sourcePage })) };
  } catch {
    return null;
  }
}
