# Plan to twin

Twins generated in three.js r187 from architectural drawings, on the WebGPU renderer (`three/webgpu`, with its WebGL 2
fallback shown as such). Built output lives in `plan-studio/twins/<name>/`; the editable source is `plan-studio/twins/src/`
(not deployed, see `.vercelignore`).

## 16A: two timber homes

`/plan-studio/twins/16a/`

- **Inputs.** Draft resource-consent set, issue A, 12 May 2025 (RC-02 survey, RC-04 site plan, RC-05 area plan, RC-06
  plans, RC-07 sections, RC-08/09 elevations), used with the owner's permission (Kate, 17 Nov 2026: "TOA is fine to use
  this is my house"). The plan model `src/twin/plan16a.json` (assembl.plan-model.v1) from Plan to 4D for walls,
  openings, partitions and rooms.
- **Survey.** Boundary computed from the surveyed bearings and distances; the printed survey fits them within 0.011 m at
  true 1:200 and 0.02° of north. Ground from traced 1 m contours plus 12 spot levels (0.5 m grid in `site16a.json`).
  Not survey-grade.
- **Placement.** Unit footprints segmented from the RC-05 coverage fill (10.75 × 5.95 and 10.72 × 5.96 m measured
  against 10.8 × 6.0 drawn); long sides at bearings 62.0° and 61.9°. The Plan to 4D model's sheet-up north is about
  28° off true north.
- **Levels.** Drawing RLs are on the architect's own datum: 456.99 m above the survey datum, fitted from four boundary
  ground levels on RC-07 (sd 0.22 m). A fifth (section C) is 2 m off and excluded. To be confirmed by the architect.
- **Generated, scaled, assumed.** Every part carries `source` (written, scaled, assumed, proposed, survey) in the
  inspector, glTF extras and IFC. Earthworks (pads 0.45 m below floor, retaining where cut > 150 mm), subfloor framing,
  finishes and planting are assumptions or proposals, labelled as such.

## Drop a plan

`/plan-studio/twins/drop/`

The tool's front door. Drop a plan model (assembl.plan-model.v1, as Plan to 4D saves it) and the houses are generated
from it, every room furnished from its name, and finished in the chosen palette; or drop an IFC or GLB and it is shown as
it is. Raster PDFs are calibrated and traced in Plan to 4D first. Nothing dropped leaves the browser.

## The plan page and its light (27 December 2026)

`/plan-studio/twins/drop/` fills the window with the house. One board under it (`drop/dock.mjs`, `drop/look.css`) holds where to stand, the
hour and the time of year; everything else is in the Details drawer. The still that is up while the house is built is drawn by the live scene
with the same camera (`drop/media/`), so nothing jumps when the live view takes over.

- **Light.** `src/twin/light/` follows the light through a generated home when it opens and again whenever the hour changes. A lattice of points,
  0.8 m apart in the rooms and 1.6 m apart round the house, is lit by rays in a web worker (`trace.ts`, five bounces off the model's own surfaces
  and colours, sun, sky and lamps). Every pixel reads the points round it (`gi.ts`). In a plain test room it comes close to following paths one
  by one: 0.210 against 0.211 by the window, 0.076 against 0.088 in the middle, 0.066 against 0.065 in the far corner
  (`tests/live/twin-light.test.mjs` keeps the check).
  The sun's shadow is drawn only when something may have moved. `?plainlight` turns the tracing off.
- **Sky.** Three photographs of real skies from Poly Haven, CC0: `kloofendal_48d_partly_cloudy` (day), `kloppenheim_06` (low sun),
  `belfast_sunset` (dusk). They are both the backdrop and the light. Each is stored as light (`tex/sky/*.bin`) and cloud (`tex/sky/*.webp`)
  apart, so it does not band, and turned so its sun stands where the real one is for the date and hour.
- **Glass, leaves, ground.** `surfaces.ts` and `undergrowth.ts`: clear glass that mirrors a picture taken all round, leaves that let the sun
  through, treated poles, leaf litter from the CC0 scans above, rough grass and piupiu (crown fern). Planting is proposed and says so.
- **The example.** Two glass doors stand open and two inside doors lie back; no size is changed. Its places and its way through are chosen by eye.
- **Walking.** Decks, balustrades, outside steps and landings count as well as rooms (`walkNav.ts`, `tests/plan-run/example-walk.test.mjs`).
- **Phones.** A phone starts less sharp and is made sharper or softer to keep pace. An old one draws the same light in one pass. An iPhone reports four
  cores whatever it has, so that count is not used to call it old.

## Fit-out and finishes

- `src/twin/fitout.ts`: rooms furnished from their names (bedroom, lounge, dining, kitchen, bath, laundry, WC, study,
  wardrobe) by simple placement rules. All fit-out is labelled proposed.
- `src/twin/furniture.ts`: assembl's own pieces at real sizes, and the finishes palettes (cladding, floor, benchtop,
  cabinetry, fabric, trims).
- `src/twin/library.ts`: Kate's asset library fills matching slots first: the 33 Kōwhai Studio pieces exported from
  her generator (CC BY 4.0) and pieces from her curated asset site (cleared by Kate). Files are meshopt + WebP GLBs
  served as base64 text at `twin/lib/<ID>.glb.b64.txt` (5.2 MB binary in all). Every slot keeps an assembl procedural
  piece as its fallback.
- `src/twin/landscape.ts`: paths draped on the ground, mulched beds with layered native planting (ferns on the shady
  south sides), a 1.8 m paling fence on the side and rear boundaries, indicative weatherboards for the existing house.
  Path routes are read from the area plan RC-05 ("permeable surface"); widths, beds, fence and furniture are proposed.
- Interiors: matte wall paint, skirtings, sheer curtains at glazing, plants and styling. Indoors the viewer adapts like
  an eye: exposure rises, sky ambient falls, and two daylight panels sit in the room's largest nearby openings.
- `src/twin/plants.ts`: native planting as geometry (harakeke, nīkau, tree ferns, ground ferns, tussock, tī kōuka,
  shrubs), so it casts real shadows and path-traces.

## Studio look for an opened model

An opened IFC or GLB is finished by rule (`src/twin/dressRules.ts`, `dressModel.ts`); the studio look adds:

- `src/twin/worldUV.ts`: world-metre box-projected UVs, for a model with none (the usual case for IFC and Revit GLBs), so a
  brick course reads at 75 mm and seams and boards at their real size. Tested on an invented UV-less box.
- `src/twin/dressSurfaces.ts`: the Finishes panel's groups and surfaces (an NZ architectural palette: bronze glass, dark
  bronze aluminium, Colorsteel, heritage brick, cedar, concrete, plaster, pavers, asphalt, lawn), and what the browser
  keeps per model. Local only: the workspace's hand-over has no kind for finishes yet (`handoff.ts` BACK_KINDS).
- `src/twin/skyLook.ts`, `skyPhoto.ts`: three sky and sun presets beside the real date and time, on the lab's own CC0
  photographed sky (`tex/sky.webp`, Poly Haven), toned in a canvas. Illustrative, not a sun study.
- `src/twin/frontView.ts`: the opening view looks at the largest glazed façade, else the entry.
- Glazing picker in the Finishes panel (per glazing group, remembered per model): clear low-iron, sunset bronze, champagne,
  grey tint, low-e neutral, frosted / acid-etched, fritted. Each is a physically based material (IOR 1.52, tuned sky
  reflectance, no transmission pass, so a phone stays smooth); attenuation is not modelled.
- Optional, illustrative effects (from maths, no artwork): a dot frit on glass, timber rafters with linear LEDs under roofs.
- `src/twin/motifs.ts`, `patternNodes.ts`: three plain geometric pattern rhythms (waves, zigzag teeth, scattered stars) drawn
  in code to small canvases and laid at metre scale in world space: as a frit on glazing, a tonal band round interior
  walls, on ceilings, and on carpet (carpet off by default). Illustrative; final designs come from the architect and the
  practice's kaupapa Māori advisors. Nothing is copied from any drawing.
- `src/twin/modelNav.ts`: walking an opened model. Walls and glazing stop you (read from the model's upright faces); door,
  roof, furniture and planting parts are left out, so a door opening is open; floors, treads and ramps carry you (up-facing
  faces, 20 cm grid); eye height 1.65 m. The inspector (click a part) shows its finish and swaps it for that element.

## An opened model in its own light

A building opened from Revit or IFC is lit the way a generated home is (`src/twin/light/`): rays are followed from points in every room and
outside, five bounces, in a worker, on the visitor's own device, and again whenever the sun, the finishes, the lamps or the ground change.

- Rooms are told from hollows, wardrobes, tables and thin partitions in `trace.ts` (`spaces()`), storey by storey. Nothing is assumed about how a
  file names its rooms. A room has to be at least 0.76 m wide. Lights are hung one to a room, proposed, and can be switched off with the layer.
- `gi.ts`: the light's own settings are shared by the whole picture, and `wake()` has every surface pick up light that has just been swapped:
  three.js r187 leaves a material alone while nothing about it changes, so plants and trunks went on using a texture that had been thrown away.
- What a part is comes from its class, then its shape and what can be seen through it (`dressRules.ts` `refineElement`, `needsFrame`): panes and
  frames that share one element are finished apart, and a frame is only drawn on a window that has none.
- `src/twin/sight.ts` and `drop/dock.mjs` `fit()`: the opening views are framed for the screen, and go round or over a neighbour that stands in the way.
- Very large files keep the plain sky light at first; the followed light fades in when it is ready.
- Oak: https://polyhaven.com/a/oak_veneer_01 and https://polyhaven.com/a/laminate_floor_02, CC0 (`tex/oak_*`, `tex/oakfloor_*`).
- Proposed finishes and lights are a reading of the model's own names and classes, not a specification. Not checked on every authoring tool.

## Slow light, in any building opened here (28 December 2026)

`?slow` (or the Slow light button) opens by day: the blinds are down, then every one goes up at once and the light comes in through the glass at a
walk. `?slow=lamp` puts every light off and lets one lamp's light do the same after dark. `/slow-light/` shows the example inside its own page
(`&in=page`: no header, and the wheel or an upward swipe moves the page, not the view); `/slow-light/after-dark/` is where it began.

By day:

- `src/twin/light/slowday.ts` (in the worker) finds the quarter of an hour that puts the most sun in the room, where to stand to see it, and how
  bright what is in the picture will be. It then follows the light in from the panes: the sun along its own line, the sky and what stands outside
  along every ray that leaves by a window. What the picture ends on is the tracer's own daylight, unchanged.
- `src/twin/light/gate.ts` keeps a small picture, seen from the sun, of which pane each line of sunlight came by, so a pixel knows how far its light
  has come. `soft.ts` gives shadows thrown from more than 4.5 m off an edge 15 cm wide, as the width of the sun does.
- A blind lets 30% through (`LEAK`), an assumption. The film on the windows and the exposure are set as a photographer would, from the picture.
- The hour and the time of year can be picked on the board (`shade(room, stay, hour)`). The date is the page's own, and is put back afterwards.

After dark, and for both:

- `src/twin/light/slowtrace.ts` (in the worker) sends one lamp's light on through the same points and rays the day's light uses, kept apart by how
  far it has gone: steps of 0.4 m, so one pass carries every bounce. Each point keeps how much it gets in the end and how that arrives.
- `src/twin/light/slow.ts` (in the page) puts that into the block of light every surface already reads, for the distance on the strip. What comes
  straight from the lamp is a real light, cut off at the same distance, with a soft edge to its shadows.
- A touch follows 2,600 ways back from that spot to the lamp. Each way remembers how often it met each surface, so a surface tried in another shade
  gives the change without starting again.
- Rooms take their names from the file or the plan. The lamps are the ones that can be seen; a room without one gets a small light let into its
  ceiling, and the page says so. Where to stand is chosen by what can be seen from there.
- Put aside: mirrored light, light through curtains, and the time light takes to reach your eye. How bright each lamp is was set by eye.
- `tests/live/twin-slow-light.test.mjs` compares it with 60,000 ways followed one at a time in a plain room, and with a black ceiling.
- The page's part is `drop/slow.mjs` and `drop/slow.css`; `media/slow-*.webp` are drawn by the scene itself, so the picture and the room line up.

A square of floor beside a door that stands open counts as part of its room (`trace.ts`), so the ceiling there no longer takes the light of outdoors.

## Nothing made up (28 December 2026)

`/nothing-made-up/`, `/plan-studio/twins/drop/?example=1&record=1`, or *On record* on the board of any home drawn from a plan.

A line runs across the building. On one side everything is drawn as it will be. On the other only what is on record is left, in white: what was
drawn, measured or surveyed. Everything we put in ourselves is gone from that side, and so is the photographed sky.

- **Who decides.** Nothing in the code that draws it. Every part already carries `userData.source`; `told()` in `light/record.ts` reads the nearest
  one: `scaled`, `written`, `survey`, `read`, `model`, `drawn` are on record, `proposed` and `assumed` are ours. A covering that is ours (a floor,
  a gutter) stays as white card, because the thing it covers is on record. The tree ferns under the bush are ours: a survey from the air sees
  treetops only. The bench and the island are on the drawings as plain boxes (`fitout` in the plan), so boxes stand in for the joinery.
- **Trees left out.** The proposed clearing leaves out surveyed trees. On the white side each has a broken ring on the ground at its surveyed
  spread, and says so when it is touched.
- **How it is drawn.** `fit()` adds one question to every lit surface (which side of the line am I on?), so there is one scene and one pass. What is
  part of the building is cut at the line with a mask; furniture, fittings and plants rise out of the floor as the line goes by. Edges of what
  was drawn are inked (`edges()`), the ground carries a line for every metre it rises.
- **Its light.** With ours taken away and every surface white, the light is followed again in a worker of its own. It is laid behind the first in
  the same atlas (`TracedLight.beside`), so a surface past the line only looks further in and costs no more to draw.
- **The words** a touch says are in `drop/record-words.mjs`, and never say more than the part's own `source` and `note`.
  `tests/live/nothing-made-up.test.mjs` checks them against every part of the example (`fixtures/on-record-parts.json`).
- **A plan somebody drops in.** A floor plan has walls and openings, and nothing else is on record: `traced` and `ai` count as the drawing, while
  the roof, the ceiling, the piles, the floor level and the planting are marked `assumed` or `proposed` in `homes.ts` and `nativeTrees.ts`, so
  they go. The ground nobody measured turns to blank paper (`userData.sheet`, no contour lines). The words for it are `yours()` in
  `record-words.mjs`, checked against `fixtures/on-record-own-plan.json`.
- **The number** counts furniture, fittings and plants one by one (`OnRecord.count`). Finishes, lights, framing and ground cover are not in it.

- **Opening** (all the pages that follow light, 28 December 2026). `App.prime()` has every surface made ready for drawing while the light is still being
  followed, with three.js's `compileAsync`, so a first visit no longer stands still for seconds. It has to match the real thing exactly or it is
  wasted: the same lights (so it waits for the sky, `skyIn`), the same context for both passes, nothing drawn meanwhile (`before`). The normals pass
  has its lights off. `App.drawn()` waits until the graphics card has finished the first frames, and only then does the still in front go.

The stair rails stand on posts now: clear glass alone left them hanging in the air from any distance. The barrier is still marked as assumed.

## Ask the house (28 December 2026)

`/ask-the-house/`, `/plan-studio/twins/drop/?example=1&ask=1`, or *Ask the house* on the board of any home drawn from a plan. `&q=` asks something at once.

A question goes in, and the house answers by doing it: the day's sun crosses the floor and leaves a track, a colour goes on and the light follows, a
table is put in where it fits, a room is emptied and its size written on the floor.

- **What was meant** is worked out in `drop/ask-words.mjs`, on the page, from a list of words and patterns. No AI model reads the question and nothing
  that is typed is sent anywhere. What it cannot place it says it cannot answer. `tests/live/ask-the-house.test.mjs` holds the questions it must know.
- **What is said** is put together there too, from figures the tracer gives. Times are to a quarter of an hour.
- **The sun on a floor** (`light/floorsun.ts`, in the worker): a line to the sun from every 4 cm of floor (7 cm on a deck), for every quarter of an hour.
  It lies on a rug as well as on the boards. Bands are smoothed by a hand's width before they are drawn (`light/sunmap.ts`), as a stain that keeps the
  grain and the sunlight under it. A phone draws fewer leaves, so its times can differ by a quarter of an hour.
- **Another colour** (`light/coat.ts`, `asked.ts` `paint`): the tracer is told the new colour and follows the light again, and the share said is the room's
  light set against what it had before anything was painted.
- **What fits** (`light/fits.ts`): a grid of clear floor from the tracer, doorways kept free, and the best place by how much is left round it. Tables, beds and
  sofas are models; anything else is taped out on the floor with its name in it (`light/tape.ts`), because its size is known and its looks are not.
- **Where to stand** for the example is chosen by eye (`HERE` in `drop/ask.mjs`); for any other plan `floorsun.ts` `viewOf` finds a place.
- **The eye** is set by the light in the whole room and not by what is in front of it, and holds still while something is being painted.
- While `App.prime()` makes new surfaces ready no frame is drawn (`priming`): the renderer is set to draw into something else until it is done.
- `sunEdge` on phones weighs four squares by four, so the edge of a shadow has no steps. three.js leaves the chip's own blending off under Android.

## Rebuild

The source builds with Vite inside a project that has `three@0.187`, `three-gpu-pathtracer@0.0.28`, `web-ifc@0.0.79`,
`pdfjs-dist`, `qrcode`, `@vercel/blob` and `fflate`: put `src/twin` and `src/objects` under `src/`, `twin.html` at the root, add it to Vite's
`rollupOptions.input`, and serve `web-ifc.wasm` as base64 text at `twin/web-ifc.wasm.b64.txt` and library GLBs as `twin/lib/<ID>.glb.b64.txt`. Build with `VITE_PUBLIC_BUILD=1` for this site. In Vite's config a small transform changes `_compileYieldInterval = 8` to `24` in three.js's renderer: it waits for a frame between
turns at making surfaces ready, and nothing is being drawn while this page does that. Then copy the page and
the assets it loads into `plan-studio/twins/<name>/` and add `<script src="/lab/navigation.js" defer>` before `</body>`; the drop page is the same build with `<body data-project="plan">`.
