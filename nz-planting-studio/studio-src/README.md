# assembl. Landscape & Pool Studio — source

Editable source for `nz-planting-studio/studio-v9.2.html` (internally still **Studio v9.2**; the page title is
"assembl. Landscape & Pool Studio"). Three.js r187 WebGPU + TSL with automatic WebGL 2 fallback, built by Vite into one
self-contained HTML file. This folder is not served (see `.vercelignore`).

## Build

Keep `node_modules` outside the repo (disk is tight and the lab must not serve it):

```bash
# once: install build deps somewhere outside the repo
mkdir -p ~/landbuild && cp package.json ~/landbuild/ && (cd ~/landbuild && npm install)
ln -s ~/landbuild/node_modules node_modules        # node_modules is git-ignored here

# build to a temp folder, then copy over the served file
STUDIO_OUT=~/landbuild/dist npx vite build
cp ~/landbuild/dist/index.html ../studio-v9.2.html
```

`index.html` here is the build entry. Output is about 1.4 MB. Plant photo atlases are not inlined; the page loads them
from `../study-assets/plant-atlas-*.webp`. The lab modules beside the page (`coastal-spray.mjs`, `coastal-interior.mjs`,
`native-foliage.mjs`, `agency-entry.mjs`, `public-bed.mjs`) stay runtime imports (see `vite.config.js`).

## Where things live

| Area | File |
| --- | --- |
| App wiring, UI, camera, render loop, `window.__nzStudio` API | `src/main.js` |
| Terrain, presets, LINZ parcel/building meshes, GeoJSON | `src/engine/terrainEngine.js` |
| House presets, cladding, imported plans/GLB | `src/engine/architectureEngine.js` |
| Pool, water shader, F9 1.2 m zone check, quantities | `src/engine/poolEngine.js` |
| AUP impervious figure, HIRB planes | `src/engine/complianceEngine.js` |
| Planting brush, beds, splat surfaces, plant instancing, undo | `src/engine/plantingEngine.js` |
| Plant species data, surfaces, edging, mixes | `src/data/nzPlants.js` |
| Procedural 3D plant geometry | `src/geometry/botanicalBuilders.js` |
| Photo-card plants and atlases | `src/geometry/photorealCards.js` |
| Plant / terrain TSL materials (growth by year, wind, season) | `src/shaders/tslMaterials.js` |
| Hero trees, boundary bush | `src/engine/heroTree.js` |
| 3D grass | `src/engine/grassField.js` |
| Birds | `src/engine/birdFlock.js` |
| Garden props (boulders, bowl, bollards, louvre pergola, fireplace) | `src/engine/gardenProps.js` |
| Quote, nectar calendar, quote/plan HTML exports | `src/engine/quoteEngine.js` |
| Photo match | `src/engine/photoMatchEngine.js` |
| Procedural textures | `src/textures/proceduralTextures.js` |
| Paint studios: feature natives (pōhutukawa, kōwhai, ponga, tī kōuka), near and far detail; shared with the homepage (`agency-home/hero/scene.js` holds a copy) | `src/geometry/nativeTrees.js` |
| Paint studios: which geometry each species uses, near and far | `src/geometry/paintSpecies.js` |

Extras merged from Landscape & Pool Pro v6–v8 live in `src/extras/` and join the core through `src/extras/hooks.js`
(quote sources, per-frame update, after-render, sun, brush and erase hooks):

| Extra | File |
| --- | --- |
| UI wiring for all extras | `extrasUI.js` |
| Pond with goldfish, lilies, oioi | `pondEngine.js` |
| Beehive and bees | `hiveEngine.js` |
| Paintable cushion moss | `mossEngine.js` |
| Pool-floor caustics | `caustics.js` |
| Price book, BOM lines, CSV | `priceBook.js` |
| A4 client proposal | `proposal.js` |
| iPhone AR (.usdz) | `arExport.js` |
| 10 s walkthrough (16:9, 1:1, 9:16) | `recorder.js` |
| Plan Studio bridge reader (`assembl-site-v1`) | `siteBridge.js` |
| Paint studios: opening designs, look, bloom layer, homepage embed | `paintShowpiece.js`, `bloomCarpet.js` |
| Paint studios: bed layout by design (focal trees, drifts by depth, edge ribbons) | `paintDesign.js` |
| Paint studios: near/far detail and per-plant culling for instanced plants | `lodInstances.js` |
| Paint studios: merge static meshes by material (fence, props, house) | `paintMerge.js` |

## URL modes

- `?embed=hero` — homepage hero: no chrome, slow orbit, posts `{type:'assembl-hero-ready'}` to the parent after the first frame.
- `?embed=agency` — homepage garden embed (lab `agency-entry.mjs`).
- `#site-bridge=<base64>` or `?from=plan-studio` (reads `localStorage['assembl_plan_studio_site_bridge_v1']`) — Plan Studio site.
- `#public-bed=` — restores a bed painted on the homepage.
- `?renderer=webgl` — force WebGL 2.

## Truth rules in this tool

- Compliance readouts are concept checks: "Meets / Below the F9/AS1 figure — check this", "Within / Over the 60% figure —
  check this", and a line that the tool gives no compliance sign-off.
- Prices are indicative defaults, not a cited NZ price list: "Indicative — edit to your supplier price book". Unit prices and
  supplier names are editable (saved in the browser). Supplier names are example catalogue entries; no partnership implied.

## How this source was made

The original Gemini export (`Assembl-Studio-v9.2`) was older than the live page: it lacked the v9.3 sync (navigation, still
render, inspect pool, mobile sheet, ripples, botanical work) and the lab patches (agency embed, native foliage, coastal
house, study-assets atlases). So each module was regenerated from the live `studio-v9.2.html`: identifiers were restored by
aligning the live bundle against a build of the older source, checked to resolve to the same bindings as live (scope check),
unminified, and given imports/exports. The rebuilt page matched live (1,329,709 vs 1,330,019 bytes; same UI; no console
errors) before the extras were added. Comments from the older export were lost in that process; numbers such as
`-10.399999999999999` are constant-folded from the live code and are intentional.
