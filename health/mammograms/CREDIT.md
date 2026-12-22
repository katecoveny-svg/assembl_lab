# Mammograms, year on year: credits and sources

The tool, its words and the mammograms, ultrasound and MRI pictures in it are Kate's own. The pictures are her own
medical images with her name removed; they are not licensed for reuse.

## Code from other people

| What | Where it is used | Source | Licence |
| --- | --- | --- | --- |
| three.js 0.187.0 (`three.core.js`, `three.webgpu.js`, `three.tsl.js`, addons `BloomNode`, `BufferGeometryUtils`, `RoomEnvironment`, `RoundedBoxGeometry`) | every 3D view | npm `three@0.187.0`, minified with esbuild, in `vendor/three/` | MIT, © 2010-2026 three.js authors (`vendor/three/LICENSE`) |
| daikon 1.2.45 | reads DICOM files a visitor adds, in their browser | npm `daikon@1.2.45`, `release/current/daikon-min.js`, in `vendor/daikon/` | BSD-style licence, © 2012-2023 RII-UTHSCSA (`vendor/daikon/LICENSE`; package.json lists MIT) |
| Instrument Sans | type | Google Fonts, loaded at runtime | SIL Open Font License 1.1 |

## Written for this page

- The opening scan (`scan.js`) is the author's own left side-view 3D mammograms, 2022 to 2026, drawn by a ray caster
  written for this page. `body/YYYY.webp` holds 40 depths of the real slices, lined up on the nipple and scaled to one width,
  with local contrast raised so the strands show; `body/YYYY-t.png` is the thickness. The outline is the scan's own. The
  depth is rounded in towards the skin, because the breast is held flat for the scan. `scripts/mammogram-body.py` makes them.

- The light-table, the layer views, the comparer and the
  review are written for this tool.
- The glowing lobule cells (`makeCells` in `explore.html`) are our own shader: a fresnel rim with a
  slow shimmer, a faint lit core and a soft halo shell. They replace an earlier version adapted from Akella's
  Codevember 2026 "09 Membrane", which is under the PolyForm Noncommercial licence and so cannot be used here.

## Data sources quoted on the page

- NZ Medical Journal, March 2026: breast density reporting in Aotearoa New Zealand.
- Health New Zealand (Te Whatu Ora) technical review, 2025: breast density project report.
