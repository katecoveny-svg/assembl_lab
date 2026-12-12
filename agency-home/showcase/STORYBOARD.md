# assembl homepage showcase: storyboard and decisions

One continuous journey, one camera, one day. Time of day is the thread: dark cave, dawn on the water, morning garden,
midday build, golden hour inside, dusk, night sky. Native scroll drives everything (damped, reversible, no scroll-jacking).
This page lives at `/showcase/` while it is built and replaces the homepage root once it passes its checks.
`/journey2/` (the r12 page) stays reachable as the fallback.

Written 8 Dec 2026, before the build; updated as built (see "As built" at the end).

## Why the r12 page does not flow (read from the code)

- `journey2/journey.js` stitches five separate renderers: the lab's cave in an iframe, the house scene in an iframe
  (`journey2/house.html` loading `hero/scene.js`), a 2D canvas glow overlay, Nachat's tank in an iframe, and the lab's
  Matariki sky in an iframe, with a flat paper section in between. Each has its own camera, lens, tone mapping and light,
  joined by CSS cross-fades and radial masks. That is where the seams come from.
- The sky arrives in an iframe that is mounted late and is shown only after 4 s; until then the page shows
  `journey2/sky-wide.webp`, a 1600 px still stretched to the window, which is the blur Kate saw. The lab sky also starts
  at `G.dpr` and drops to 1.25 when its frame-time probe sees slow frames.
- The house waits behind its stills until the iframe has compiled, so on a slow first load the visitor reaches an empty
  lawn and the house builds late.

## Decisions (Kate is not available; these are mine, recorded here)

1. **One renderer.** `THREE.WebGPURenderer` from `agency-home/pavilion/vendor/three.webgpu.min.js` (r180), the build the
   house scene already uses. It uses WebGPU where the browser has it and falls back to WebGL 2 by itself. One canvas,
   one scene, one perspective camera, one animation loop. No iframes.
2. **The house world is the real `hero/scene.js`, imported, not rewritten.** `showcase/tools/derive-house.mjs` turns
   `agency-home/hero/scene.js` into `showcase/world/house-kit.js` with a short list of exact, asserted patches
   (take the host's renderer, scene and camera; take the time-of-day rig instead of the mood buttons; drop its own camera
   path, render loop and DOM; expose the yacht's materials; use the live in-scene aquarium (`hero/aquarium.js`) instead
   of the still). Every builder in it (planting engine, species, meadow, grass, moss, pool caustics, pavilion, set-out,
   assembly, interior, fireplace, Franklin, yacht) runs unchanged. Re-run the script when `scene.js` changes; it fails
   loudly if a patch no longer matches. `hero/meadow.js`, `hero/aquarium.js` and `hero/tui-manu.js` are imported as they are.
3. **Paint-studio seam.** The garden comes from `scene.js`'s planting engine (itself from
   `nz-planting-studio/studio-src`). The upgraded engine on `feat/paint-studios-r4` is not touched. The seam is
   `world/garden-bloom.js`: it takes whatever planting the house world built (`HOUSE.gardenGroup`) and grows it in along the
   path. When the r4 engine lands, swap the planting inside `gardenGroup` (or pass its group) and the bloom still works.
4. **The cave is ported, not iframed.** The lab cave (`nz-planting-studio/waitomo-glow-src/main.js`) is plain WebGL with
   GLSL shaders and a bundled `three`, so it cannot share the WebGPU renderer as it is. `world/cave.js` copies its cave
   geometry code (path, `surface()`, cave mesh, stalactites, glow-worm crack placement, threads, beads, ponga, drapes)
   verbatim and re-expresses its shaders in TSL. The black-mirror water is drawn by mirroring the cave geometry under the
   water plane (two extra draws) instead of a second render pass. Its poster still (`waitomo-glow-poster`) stands in
   until the first frame.
5. **The yacht is the homepage's own sculpted Aotearoa 64 (`buildLuxuryMotorYacht` in `scene.js`), dressed with the
   real configurator's option data**: hull gelcoat, boot stripe and teak lists copied from
   `architecture/yacht-configurator.html` (Whisper White, Waitematā Navy, Metallic Champagne, Charcoal Slate, Riviera
   Silver; Silver Mist, Gold Leaf, Signal Red, Waitematā Teal, Obsidian Black; Natural Aged, Warm Honey, Dark Oiled).
   The 1 MB configurator page is a bundled single file and cannot be imported; its data is copied with the source named.
6. **The stars are the real Matariki sky data and code.** `matariki-sky/astro.js` (horizon frame), `matariki-sky/milkyway.js`
   (Te Ikaroa band) and `matariki-sky/data/stars.json` (Gaia DR3 cluster, HYG v4.4 sky) are imported as they are; the
   star look (gaussian core, halo, spikes on the brightest) is the lab's `starFS` in TSL. Stars are instanced sprites sized
   in device pixels; the renderer runs at devicePixelRatio up to 2. No stills of the sky are used anywhere in the live
   page. Place and time are the lab's defaults: Tāmaki Makaurau, 27 June 2027, the night running to 06:15 NZST, when
   Matariki has risen in the east-north-east before dawn. Cultural rules from `matariki-sky/SOURCE.md` hold: the cluster
   is named as a whole, no name is tied to any star, nothing cultural is added.
7. **One time-of-day rig** (`world/rig.js`). Seven keys (cave, dawn, morning, midday, golden, dusk, night) built on the
   house scene's own Morning / Golden Hour / Dusk values. The rig owns sun direction, colour and strength, hemisphere,
   rim, sky dome colours, clouds, fog colour and density, exposure, the house's dusk lights, the yacht's lights and star
   visibility. Every chapter reads it; nothing sets its own light.
8. **Progressive loading.** The cave is built first (poster until it draws). The house world is built in idle time while
   the visitor is in the cave (on phones, a little later, once the cave has drawn). The star data and astronomy engine
   load during the house chapters. Chapters behind the camera are hidden (no draw calls) and shown again on the way back.
   On phones the cave interior is freed (geometry and materials disposed) once it is well behind (p 0.5) and built again
   if the visitor scrolls back (p 0.42). The house is built in chunks: the scene yields between its sections, builds its
   plant species one per chunk and compiles a group at a time, so the cave keeps drawing (see Performance pass).
9. **Phones are first-class**: same story and camera; portrait lens and framings are set per beat so the subject sits in
   the upper part of the screen and the panel sits at the bottom. Lower densities: cave glow-worms 14k (desktop 40k),
   house world's own mobile counts, Milky Way 40k points (desktop 90k), no faint stars.
10. **Reduced motion and no WebGL**: one still per beat (`showcase/stills/`), made from this renderer, with the same
    panels; no camera motion.
11. **Business ending (Kate, 8 Dec, while this was being built):** "don't really need the waffle here!!!! what about what
    should we assembl?" The strategy / creative / digital section and its heading are gone. The journey lands under the
    stars on one short ending: **What should we assembl?**, one line, a row of chips naming what the journey showed (a
    garden, a house, a configurator, a showpiece, something else) and a text field, and one button that opens the
    visitor's email to assembl@assembl.co.nz with the subject "Start a project" and their choice and words in the body.

## The beats (p is progress through the scroll track, 0 to 1)

| # | p | Time of day | Camera | Real code used | Panel (offer · headline · sentence) |
|---|---|---|---|---|---|
| 1 | 0.000 to 0.125 | inside the cave (night outside) | first person in the punt, eye 1.05 m over the water, drifting through the grotto toward the mouth (the lab's `path=ride`, s 0.56 to 0.06) | cave geometry and glow placement from `waitomo-glow-src/main.js`; shaders ported to TSL | 01 Interactive 3D · **assembl what's possible.** · Strategy, digital journeys and interactive 3D tools for Aotearoa businesses, built to show what you sell before it's built. |
| 2 | 0.125 to 0.300 | dawn (sun just up, mist on the water) | out through the mouth onto the inlet, the punt gliding past the moored yacht at three-quarter view | yacht: `buildLuxuryMotorYacht` (scene.js); finishes: configurator option lists | 02 Product configurators · **Shape it, dress it, see it.** · Shape, finish and light a real object in 3D, see the quantities update, and share the exact configuration by link. (live chip: the finish showing) |
| 3 | 0.300 to 0.450 | morning | the punt reaches the jetty; the camera steps up and walks the stone path while the garden blooms in ahead | planting engine, species, meadow, grass, moss (scene.js, meadow.js); `garden-bloom.js` grows it in | 03 Landscape, planting & pools · **Gardens, planting and pools in live 3D.** · Lay out native planting, decks and pools on the real site, with indicative NZ pricing as you design. |
| 4 | 0.450 to 0.620 | midday | rises to the three-quarter build vantage before the build starts; pegs, plan, slab, walls, glazing, roof, fit-out tied to scroll (p 0.46 to 0.58), then held finished | set-out, floor-plan draw, `makeAssembly` and `BUILD_T` (scene.js) | 04 Architecture · **From plans to a place you can walk through.** · Send a floor-plan PDF, Revit export or IFC file and we place the building on its real New Zealand site. (build meter) |
| 5 | 0.620 to 0.780 | golden hour | down onto the terrace beside the pool, through the glass doors, into the living room, then in to the aquarium on the back wall | pavilion interior, fireplace, rug, Franklin, `hero/aquarium.js` (Nachat CC0 assets) | 05 Interiors & walk-throughs · **Step inside before a single nail is driven.** · Clients walk the rooms in any browser or phone, from one link you share. Then 06 Craft & live detail · **Every finish and living detail, assembled.** · From bespoke interiors to a living aquascape, each detail is modelled and moving. |
| 6 | 0.780 to 0.965 | dusk, then night running to 06:15 | back out onto the deck as the house and garden lights come on; the camera tilts up over the harbour; the stars come through and wheel; Matariki rises in the east-north-east; the camera flies out along the line of sight into the cluster | `matariki-sky/astro.js`, `milkyway.js`, `data/stars.json`; star shading from `sky.js` | 07 Showpieces · **Matariki, rising over Aotearoa.** · Real star catalogues, drawn live in your browser, for places and nights across Aotearoa. |
| 7 | 0.965 to 1.000 | among the stars | slow turn inside the cluster | | **What should we assembl?** · Tell us what you want to make possible. · chips + field · **Start a project** |

Every panel: one small plum glass panel, mono number and offer, one headline (8 words or fewer), one sentence,
"Start a project" (mailto:assembl@assembl.co.nz?subject=Start%20a%20project). Placed beside the subject, never over it
(desktop: left or right per beat; phone: bottom, with the subject framed in the upper part). All copy is Kate's existing
wording from the r12 page or the configurator hub; nothing invented. Small lines kept: "Drawn live in your browser. Not
a photograph.", "Stars: HYG v4.4 and Gaia DR3, CC BY-SA.", "Aquarium: Nachat's Cardinal Tetra Tank assets, CC0."

## Frame budget (to keep in mind; software rendering cannot measure it)

Instancing everywhere it already exists (planting, meadow, grass, stars, glow-worms are one draw each); chapters behind
the camera are hidden; one shadow map (house only); no post-processing passes (glow halos are drawn in the sprites).
Draw calls and triangles per beat are logged by `?stats` and reported with each check.

## As built (9 Dec 2026)

Files: `showcase/index.html`, `showcase.css`, `main.js` (renderer, camera, scroll, panels, the ending, capture API),
`world/journey.js` (every beat, the camera keys, time of day, build clock, bloom front), `world/rig.js`,
`world/cave.js`, `world/inlet.js`, `world/house-kit.js` (generated), `world/yacht-finish.js`, `world/garden-bloom.js`,
`world/sky.js`, `tools/derive-house.mjs`, `stills/` (reduced motion). The homepage root (`index.html` in
`tools/public-files.json`) now ships this page; `/journey2/` still serves the r12 page.

| # | p (panel fully in) | Time of day | What is on screen | Real code |
|---|---|---|---|---|
| 1 | 0 to 0.095 | pre-dawn outside | punt ride through the grotto, glow-worms and their reflection, the mouth ahead | cave.js: lab cave path, `surface()`, cave mesh, stalactites, crack-cluster glow placement, threads, beads, punt, drapes |
| 2 | 0.178 to 0.282 | dawn | out of the mouth, past the Aotearoa 64 at anchor on its sunlit side; hull, boot stripe and teak step through five whole configurations, the chip names the gelcoat | `buildLuxuryMotorYacht` (scene.js) + configurator option lists |
| 3 | 0.352 to 0.432 | morning | tie up at the jetty beside the launch, walk the stepping pads; the garden grows in ahead; pegs and string lines stand up at the end | scene.js planting engine, species, meadow (`hero/meadow.js`), grass, moss, launch; bank planting uses the same engine |
| 4 | 0.47 to 0.605 | midday | three-quarter vantage: plan draws, slab, walls, glazing, roof, fit-out (p 0.462 to 0.585), held built | scene.js set-out, floor plan, `makeAssembly`, `BUILD_T`; the panel's meter reads the same timetable |
| 5 | 0.69 to 0.735, then 0.752 to 0.79 | golden hour | down to the terrace, through the glass, the living room, in to the wall aquarium | scene.js pavilion and interior, Franklin, `hero/aquarium.js` (Nachat CC0 models and textures, loaded from the Nachat site) |
| 6 | 0.875 to 0.935 | dusk, then night 03:30 to 06:15 | back out by the pool, house lights up, the camera rises over the harbour and settles on Matariki as it clears the horizon; at 0.905 it flies out along the line of sight into the cluster | `matariki-sky/astro.js`, `milkyway.js`, `stars.json`, Astronomy Engine; lab star colour and star shading in TSL |
| 7 | 0.968 to 1 | among the stars | slow turn inside the cluster; "What should we assembl?" | |

Not as first planned: the cave's ponga stood on dry ground at the lab cave's mouth; here the mouth opens onto water, so
only the hanging ferns were kept. The bank and cliff shapes, the water, the mist and the jetty are new code (inlet.js).

## Checks (9 Dec 2026, software rendering)

- 24 evenly spaced scroll positions down the whole journey and back up, at 1400x900 and 390x844, against the built
  bundle (`cf-pages-build`) served as the site root. Contact sheet: `/home/claude/shots-showcase/contact.jpg` (on the
  build machine). Down and up frames match apart from live water, flame and twinkle (largest mean difference 6 of 255).
  Positions 17 to 23 were re-shot after the last two fixes (camera held on the tank; sky glow and soft points).
- Stars: at devicePixelRatio 2 every star is a few device pixels with a sharp core (`stars-crop-3x.png`, nearest
  neighbour). No still of the sky is used in the live page.
- Console: no errors. Known warnings only: WebGPU unavailable in the headless browser (WebGL 2 is used), a GPU-stall
  note from the screenshot read-back, and one three.js "normal attribute not found" warning from a sprite material.
- The real page (not the capture mode) goes live from the bundle, builds the house in idle time and scrolls to three
  positions without errors.

Frame budget per beat (1400x900, objects that pass three's frustum test; instanced meshes count every instance):

| Beat | Draw calls | Triangles | Sprites |
|---|---|---|---|
| cave | 48 | 0.24 M | 150 k (glow-worms, haze, beads, their mirror) |
| inlet and yacht | 130 to 210 | 2.9 to 3.2 M | cave sprites until the mouth |
| garden | 115 to 140 | 6.0 to 6.2 M (instanced planting; the pōhutukawa alone is about 2.5 M) | 0 |
| house build, built | 145 to 395 | 6.2 to 6.7 M | 0 |
| inside, aquarium | 150 to 200 | 0.3 M (garden not drawn while facing the tank) | 99 k (sky loaded) |
| dusk, night | 210 to 380 | 6.6 M | 99 k (Te Ikaroa 90 k, stars 9 k, cluster 454) |
| flight, ending | 3 | 0 | 99 k |

Software rendering cannot show frame rate or smoothness; these numbers are what a real GPU would be handed.

## Performance pass (9 Dec 2026)

- **Planting LOD and culling** (`world/garden-bloom.js`). Planting not yet grown, or outside the camera's view, is not
  drawn. Pōhutukawa (194k triangles) and kōwhai (82k) switch to lighter copies past 9 m and 22 m (phones 7 m and 16 m):
  every branch stays, 30 % then 12 % of leaves and blossoms stay (phones 16 % and 7 %), each enlarged 1.6x then 2.4x
  about its own centre so the canopy keeps its cover. Dense meadow keeps everything within 12 m and thins to half,
  then a fifth, further out. The scene's species meshes skipped frustum culling; this does it per plant.
- **No long stall in the cave.** The house build yields to the browser between its sections, builds its plant species
  one per chunk and compiles a group at a time. Longest main-thread task while the cave is on screen (after its first
  frame), measured in this headless software renderer on 2 CPUs: desktop 1394 ms before, 383 ms after; phone 1131 ms
  before, 252 ms after. (Before the first frame, while the poster still shows, the page build and the first software
  frame take about 1.5 s and 0.9 s; on a real GPU the second is far shorter.)
- **Phones free the cave** interior (geometry and materials disposed) at p 0.5 and rebuild it at p 0.42 on the way
  back; the down and up frames match.
- **Aquarium assets vendored**: the cardinal tetra model (Nachat, CC0, confirmed on the Nachat site) is in
  `agency-home/aquarium/nachat/`; `hero/aquarium.js` loads from `/aquarium/nachat/`, nothing from another host.
- The yacht is passed on its sunlit side so every finish reads; glow-worm haze brighter; the pale "island" in the night
  harbour was a gulf landform lit by the old fixed haze colour and is now dark.

Frame budget per beat after the pass (objects passing the frustum test; instanced meshes count every drawn instance):

| Beat | Draw calls desktop | Triangles desktop | Triangles phone |
|---|---|---|---|
| cave | 48 | 0.24 M | 0.09 M |
| inlet and yacht | 130 to 212 | 0.3 to 0.5 M | 0.13 to 0.21 M |
| garden walk | 113 to 136 | 0.8 to 2.0 M | 0.25 to 0.61 M |
| house build, built | 145 to 391 | 1.3 to 1.6 M | 0.45 to 0.66 M |
| inside, aquarium | 159 to 330 | 0.33 to 1.1 M | 0.34 to 0.55 M |
| dusk, night | 209 to 367 | 1.1 to 1.2 M | 0.66 M |
| flight, ending | 3 | 0 | 0 |

## Kate's aquarium (9 Dec 2026)

- The wall tank is now Kate's Iwagumi nature aquarium (her 7 Dec file, also the lab tool at lab.assembl.co.nz/aquarium/):
  dark Seiryu stones with pale veins, rotala, Alternanthera, Monte Carlo and hairgrass, her rummy-nose tetras and boids,
  against her misty aqua-grey lightscreen. Her scene code lives once, in `aquarium/tank.js` (lab); the homepage copy,
  `hero/amano-parts.js`, is derived from it by `showcase/tools/derive-amano.mjs` (`--check` fails if out of date) with
  homepage densities, no shadows and her caustics read in her tank space. `hero/aquarium.js` sets it in the 2.85 m niche
  (her 120 cm tank scaled up) and draws the school as three instanced meshes. Nachat's tank assets are no longer used
  here; the credit line now reads "Aquarium: stones, plants and fish modelled in code".
- The beat is longer and closer: 06 Craft & live detail runs 0.756 to 0.814. Desktop: the camera settles square to the
  glass, the view is lifted (`dy`) and nudged left (`dx`) so the tank fills about three quarters of the width above the
  panel and clear of the rail. Portrait: `OUT_KEYS` entries may carry a sixth item, `[pos, look]`, used on tall
  screens; the camera comes close (the tank fills the height above the panel) and pans along it, and the panel is compact
  (label and headline only). Then on out through the room into dusk (0.83 to 0.868) and the stars as before.
- Frame budget (software renderer, objects passing the frustum test): phone 0.36 to 0.39 M triangles while on the tank,
  0.55 to 0.68 M from across the room (p 0.68 to 0.72; the planting is thinned to a quarter when the camera is more than
  6.5 m away, 8.5 m on desktop); desktop 0.57 M on the tank.

## Sharpness and visible fixes (12 Dec 2026, r30)

- **Resolution.** The render path is chosen by the device, not the window: a narrow laptop window used to get the
  phone path at 1.0x (the "blurry" Kate saw in a 601x975 pane on her 2x MacBook). Pixel ratio is now the screen's own
  up to 2 on laptops and phones. A sustained slow stretch (frames that overlap a long task or a stall are not counted)
  steps it down, never below 1.5 (laptop) or 1.25 (phone), and back up when frames recover. No more day/night switch
  (it resized the canvas mid-scroll). Phone memory: the drawing buffer at 2x is about 36 to 46 MB against about 9 to
  12 MB at 1x; textures on the phone path are already 768 px or less (about 52 MB), vertex data about 22 MB, no
  shadow map, no render targets, the cave is still freed behind the visitor.
- **Cave "white blob"** (p 0 to 0.08): the mouth's daylight was a hard cut-out once the bloom pass was removed
  (11 Dec). A pre-blurred additive halo sprite over the opening and its reflection gives the glow back, no extra pass.
- **Camera inside garden trees** at the build vantage (p 0.5 giant red and yellow leaves, p 0.56 a blank frame):
  planting whose bounds the camera path crosses (landscape or portrait) is not planted (`clearCorridor`).
- **Two headlines at once** (p 0.44, 0.62 to 0.74): neighbouring chapters' word windows now meet at the midpoint of
  the gap; the title has lifted away by p 0.05, before the first chapter comes in.
- **`?perf`**: fps, worst frame (2 s), long tasks and stalls since the first frame, draw calls, triangles, programs
  linked (and since the first frame), pixel ratio, canvas size; `window.__showcasePerf.snapshot()` / `.mem()`.

## Smooth scroll pass: compile before the reveal (12 Dec 2026, r31)

Kate on her M5 MacBook: "it's stopping, it's sticky". Measured: main-thread freezes of 0.6 to 6.3 s between 15 % and 40 %
of the scroll; a CPU profile put almost all of it in shader generation (TSL node building) and synchronous program
linking (`getProgramParameter`) the first time new materials were drawn mid-scroll. Root causes found, and what changed:

1. **One program per instanced mesh** (three r180). `InstanceNode` puts the matrices of any InstancedMesh with 1000 or
   fewer instances in a uniform array named after the node and sized by the count, so every such mesh generated its
   own shader source, even forty meshes sharing one material (the garden-arrival planting alone: 151 programs from two
   materials). `main.js shareInstancePrograms()` sends every instanced mesh down three's per-instance-attribute path,
   whose shader text is shared. Programs for the whole journey: 436 before, 114 after (desktop); phone 192 → 100.
2. **The set of lights changed mid-scroll.** A material's shader is built for the exact set of lights it is drawn
   with; the house world's lights sit in groups that came and went (house, build stages, fire, lamp, aquarium), so
   each appearance relinked every lit material in view. The sun, sky and rim now sit at the scene root; every other
   light is mirrored by a stand-in at the root that copies its colour, reach and position and goes dark (intensity 0)
   when its group is hidden. Same light on screen, one fixed light set.
3. **Late arrivals.** The sky light (HDRI) was set 1.2 s after the house (recompiling everything lit), and the aquarium
   (with two lights), Franklin and the star sky loaded on approach. All are now loaded before the reveal
   (`derive-house.mjs` LATE patches: `HOST.envReady`, the two `ensure…Loaded()` return promises).
4. **Warm-up behind a loader.** Everything is built, then compiled a slice at a time (`renderer.compileAsync` on the
   scene with only a slice visible; about 40 ms of shader building per task; linking polled with
   KHR_parallel_shader_compile where the browser has it), then drawn once per chapter into a 1x1 pixel corner with
   culling off so textures, buffers and the shadow pass are on the GPU. Nothing is added to the scene during scroll.
   Checked by stepping the whole journey after the reveal: 0 new programs (desktop and phone).
5. **The loader** (Kate: "surely we can have some cool glow assembling?"): pre-blurred glow pieces drift in on CSS
   keyframes (transform and opacity only, so they keep moving while the main thread compiles) and the title's letters
   land in four steps at 25/50/75/100 % of real progress; a small "assembling 62%" line. It ends the moment warm-up
   is done (never a fixed wait over 1.2 s); reduced motion gets no drifting.
On top of stage 1's cave halo: deep in the cave the mouth now opens onto the real, compiled dawn world (inlet, sky,
headlands, the house far off) instead of a flat fog colour, and the harbour stays hidden until p 0.1 (it showed
through gaps under the mirror water). The sun, sky and rim no longer switch on at p 0.116 (a visible lighting jump).
Phones: when the visitor scrolls back up, the freed cave is rebuilt ahead of view (p 0.47) and its materials compiled
one object at a time before it is shown.
