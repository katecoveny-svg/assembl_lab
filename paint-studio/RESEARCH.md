# Paint studios research — Dreamscape and open-source techniques
Date: 6 Dec 2026. Prepared for the assembl landscape paint studio upgrade (branch feat/paint-studios).

## 1. What is publicly known about Dreamscape (dreamscape.garden)
Closed source. Used as a look/UX reference only; no Dreamscape code was copied.

Public facts found:
- Site meta description: "Draw your garden in 3D: beds, trees, paths… then watch it change through the seasons." (https://dreamscape.garden, fetched 6 Dec 2026)
- Page language en-GB with a French alternate (i18n en/fr). Favicon is a two-leaf sprout on cream (#f3eee3) with a sage stroke (#4d6b4a) — calm, paper-like palette.
- No creator name, credits, blog, X/LinkedIn post, Product Hunt or Hacker News launch could be found with standard and extended web searches (queries: "dreamscape.garden", "Dreamscape draw your garden in 3D seasons", "Dreamscape garden planner three.js"). Searches return unrelated businesses named Dreamscape. So: who made it and how they talk about it is NOT publicly documented as of this date.

What the public page's own shipped file names show (read from the HTML <head>, the public modulepreload list — observation only):
- Built with Vite using the Rolldown bundler (rolldown-runtime chunk), React for UI (react chunk), a store with selector subscriptions (zustand-style `subscribe(selector, fn, {equalityFn})`).
- three.js with WebGLRenderer (not WebGPU), InstancedMesh and BatchedMesh present in the three chunk; MeshLambert/MeshStandard/MeshToon/ShadowMaterial, AgX and ACES tone mapping present (the three build includes them; which ones it uses is not certain).
- Module names: planting, plants, items, "melanges-composes" / "melanges-publies" (French: composed/published plant mixes), lawn, things, parts, side, size, touch, history (undo), underlay (a plan/site image underlay), generate, rng (seeded randomness), analysis, time (seasons/time of year), floatMenu, view, sandbox, claude + mcp-seams (some Claude/MCP integration).
- Planting tools are zone tools: "planting-lasso" and "planting-polygon" — you draw a zone (lasso or polygon) and it is filled with a plant mix, placed by a seeded generator, rather than stamping single plants.
Inference (labelled as inference): the core UX is (a) draw zones with a lasso/polygon or brush, (b) each zone gets a mix (a recipe of species with ratios), (c) a seeded scatter fills it so it is repeatable and undoable, (d) a time/season control re-colours and re-sizes plants, (e) a touch module makes it work on tablets, (f) a site underlay lets you trace your real plot.

## 2. UX patterns taken into the assembl studios
- One tool rail, one panel. Brushes, not forms.
- Paint a zone, it fills with a recipe ("mix") — reused Kate's NZ_COMPOSITIONS (coastal native, bush understorey, tussock, subtropical, pollinator, tūī sanctuary) as mixes.
- Seeded scatter (deterministic) so the same stroke gives the same planting; undo.
- Season / month slider that drives flowering (bloomStart/bloomEnd in nzPlants.js), deciduous colour and growth year.
- Big touch targets, plain words, live plant list with counts and indicative NZD.

## 3. Open-source code and references (licence checked)
| Source | Licence | Used for | How |
|---|---|---|---|
| three.js r170 (already vendored at /assets/vendor/three) | MIT | renderer, InstancedMesh, OrbitControls | imported |
| dgreenheck/ez-tree https://github.com/dgreenheck/ez-tree | MIT | Tree method: recursive branch levels, sections along each branch, gnarliness, twist, taper, growth force, leaves as crossed billboard quads, wind via update(time) | Algorithm re-implemented in our own compact generator (paint-studio/flora.mjs); credit in paint-studio/CREDIT.md |
| Codrops "Fractals to Forests" (Greenheck) https://tympanus.net/codrops/2025/01/27/fractals-to-forests-creating-realistic-3d-trees-with-three-js/ | article | explanation of the same method | reference |
| al-ro grass https://al-ro.github.io/projects/grass | MIT (repo) | idea: one instanced blade geometry, tip-weighted wind bend in the vertex shader, colour from base to tip | re-implemented via onBeforeCompile |
| three.js forum "Simple instanced grass example" https://discourse.threejs.org/t/simple-instanced-grass-example/26694 | forum | instanced grass pattern | reference |
| Kate's own grassField.js / botanicalBuilders.js / nzPlants.js / poolEngine.js rates | assembl | NZ species data, prices, growth, bloom months, pool and fence rates | imported data / copied numbers with source noted |

Not used: Flowscape (commercial), any GPL code.

## 4. Price sources used (all indicative, never invented)
- Plants, surfaces (lawn, bark, chip, pavers, kwila deck): nz-planting-studio/studio-src/src/data/nzPlants.js
- Pool shells, finishes, fences: studio-src/src/engine/poolEngine.js
- Garden props (pergola, fireplace, bollard): studio-src/src/engine/gardenProps.js
- Cladding/roof per m² (cedar 195, Abodo 245, standing seam 165, slate 220, schist 480, gabion 390): architecture/cladding-stone-studio.html
- Joinery package (APL Metro, lump sum): architecture/nz-architecture-configurator.html
- Glazing per m²: no rate in her data — shown as "no rate yet".

## 5. Sources
- https://dreamscape.garden
- https://github.com/dgreenheck/ez-tree
- https://www.cgchannel.com/2025/04/ez-tree-is-a-lightweight-free-open-source-tree-generator
- https://tympanus.net/codrops/2025/01/27/fractals-to-forests-creating-realistic-3d-trees-with-three-js/
- https://al-ro.github.io/projects/grass
- https://discourse.threejs.org/t/simple-instanced-grass-example/26694
- https://80.lv/articles/flowscape-create-3d-scenes-by-painting (Flowscape, same paint-a-world UX, commercial — reference only)
- https://discourse.threejs.org/t/digital-garden-a-four-season-flower-garden-three-js-webgpu-houdini-gltf/95709 (four-season garden in three.js — reference only)
