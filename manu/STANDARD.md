# The Manu standard: how a living thing is built on assembl lab

The eight birds on lab.assembl.co.nz/manu/ are the reference for every plant and animal on the lab
(garden plants, homepage birds and fish, the aquarium). Kate's words (12 Dec 2026): "I love this
level of realism and want this as the standard for flora and fauna across the board." This note
says what makes them read as real, what they cost, and how their shape is checked, for a builder
who has not seen the code.

Code: `manu/src/src/engine/` (bird engine = Theo Tillberg's Feather engine, MIT, keep the credit in
`manu/src/LICENSE-manu`; Aotearoa species, shells and flora by assembl). Build: `cd manu/src && npm
ci && npm run build`, then copy `dist/manu/*` over `/manu/` (the HTML pages name the hashed JS files,
so always ship them together).

## 1. Shape first, detail after

Detail never rescues a wrong shape. A bird with perfect feathers on a ball-shaped body looks wrong to
anyone who knows the bird, and Kate rejects it on sight. So:

1. **Measured lengths.** Every body is a *shell* built from published measurements
   (`engine/nz/measured.ts`: HANZAB via NZ Birds Online; total length and weight from NZ Birds
   Online). Head = THL - exposed bill; torso = length - bill - head - tail; tail, wing chord and
   tarsus from the same table. All birds are drawn at one on-screen length (1.75 model units),
   like plates in a field guide; the compare page shows real sizes.
2. **Proportions read off photographs** (`SHELL` in `engine/nz/species.ts`): posture of the torso,
   depth and width, head height, where the head sits on the shoulders, tail and heel angles, how
   much of the leg the belly hides, and a per-section belly/back profile (`rvMul`, `rdMul`).
3. **A songbird is not an egg.** The template the shells start from was a hummingbird, whose belly
   hangs round and low behind the legs. The shell builder now applies a songbird profile by default
   (fullness in the breast, belly tucked up toward the vent and the legs, slightly flatter back) and
   a pigeon gets its own (deep, forward chest, slim belly, flat back, smooth thick neck). If you
   build a new animal, write its profile from photographs; never scale a whole model non-uniformly.
4. **Rest pose matters as much as the mesh.** Two engine defaults puffed every bird into a ball:
   a resting "fluff" of 0.2 rad on every feather and the head sunk 0.032 units into the shoulders
   when calm. Both are now small (0.06 rad, 0.012). Check the shape in the pose visitors actually
   see (the live page after a few seconds), not only in a test harness.

5. **One line from the mantle to the back of the head.** Under the feathers the template has a thin
   neck sunk between the head and the shoulders. With close-lying feathers the shoulders then stand
   up as a hump behind a notch at the nape (Kate, 12 Dec: "a funny hump back", on every bird). The
   shell builder now sets the back radii of the shoulder and neck sections so the outline runs
   straight from the mantle to the hindcrown (`nape bridge` in `engine/nz/shell.ts`). Check it with
   `python3 -I scripts/back_line.py <dir> <birds>` on the shape harness's side silhouettes: it draws
   the tail-tip to crown line on each bird and reports the nape notch. Look at the sheet; the back
   should meet the head in one smooth line.

## 2. Proportion check (do this for every new species, and after any shape change)

Measure the model and several side-on photographs with *the same landmarks*, and write both down.

Tools (not shipped; in the PR notes): the shape harness `manu/src/harness/shape.html?bird=<id>&view=side`
(orthographic silhouettes: all, no legs, no bill) via `npx vite --port 5181`, plus a ratio script.
Photographs: iNaturalist NZ research-grade observations, viewed for measuring only, never committed
or traced. Read landmarks off a grid overlay: bill tip, tail tip, eye, bill base (feather line),
crown above the eye, back and belly outline points, top of the bare leg, foot.

| Ratio | Definition |
|---|---|
| depth/L | widest chord across the bird perpendicular to the bill-tip to tail-tip line, measured over the middle 20-75 % of that line, ÷ that line |
| eye-crown/D | crown height straight above the eye (perpendicular to the bill axis) ÷ depth: head size |
| bill/eye-base | exposed bill ÷ eye-to-bill-base distance: eye placement and bill length |
| axis | bill-tail line, degrees below horizontal: carriage |
| leg/L | bare leg from the belly feathers to the perch ÷ L |
| bill/head, tail/L, wing/L | from the published measurements (model is built to them) |

Results, 12 Dec 2026 (model = shape harness after this pass; before = what was live; photo = mean of
side-on iNaturalist photos measured by hand, roughly ±10-15 %):

| Bird | depth/L before → after (photo) | eye-crown/D before → after (photo) | bill/eye-base before → after (photo) | axis° before → after (photo) | leg/L before → after (photo) |
|---|---|---|---|---|---|
| Kererū | 0.376 → 0.325 (0.31-0.35) | 0.056 → 0.105 (0.09) | 0.96 → 0.96 (0.75-0.95) | 49 → 39 (29-41) | 0.04 → 0.03 (0.03-0.08) |
| Tūī | 0.294 → 0.276 (0.29) | 0.111 → 0.160 (0.10) | 1.54 → 1.55 (0.87) | 39 → 39 (upright 60, leaning -5) | 0.07 → 0.08 (0.16 leaning) |
| Korimako | 0.283 → 0.293 (0.32; 0.47 fluffed) | 0.138 → 0.176 (0.12) | 1.23 → 1.25 (0.85) | 26 → 26 (22-45) | 0.05 → 0.08 (0.16) |
| Pīwakawaka | 0.389 → 0.279 (0.32-0.34) | 0.117 → 0.208 (0.14-0.33) | 0.90 → 0.95 (0.62-0.86) | -6 → 24 (30-32) | 0.04 → 0.04 (hidden) |
| Tauhou | 0.347 → 0.271 (0.44-0.52, see note) | 0.148 → 0.238 (0.22-0.26) | 1.23 → 1.23 (0.64-1.44) | 30 → 20 (8-31) | 0.06 → 0.07 (0.08) |
| Miromiro | 0.408 → 0.362 (0.47-0.57) | 0.200 → 0.277 (0.26-0.33) | 0.96 → 0.96 (0.61-0.79) | 26 → 26 (-3 to 30) | 0.07 → 0.10 (0.17) |
| Toutouwai | 0.419 → 0.338 (0.38-0.44) | 0.154 → 0.254 (0.18) | 1.04 → 1.03 (0.59-0.87) | 46 → 46 (43-48) | 0.14 → 0.16 (0.16-0.24) |
| Hihi | 0.372 → 0.343 (0.37-0.49) | 0.149 → 0.174 (0.13-0.17) | 1.15 → 1.21 (0.98-1.30) | 23 → 23 (29-36) | 0.06 → 0.08 (0.09-0.12) |

Tauhou note: the three photographs measured (two fluffed winter birds, one sleek pair) give 0.44-0.52 on
this metric, yet the model at 0.31 still read as a ball to Kate and the review. The metric counts the
folded wing tips on the back; the impression of a ball comes from a round breast, a short body and a
low-hanging belly. The tauhou now follows Kate's direction (slim, level, warbler-like); the number is
below the photo range and is reported as such.

Read the depth column with care: it divides by the whole length *including the tail*, so a long-
tailed bird looks slim on it even when its body is a ball. Always look at the side, three-quarter
and back stills as well as the numbers.

## 3. Feathers: why the coat reads as real

- **Every feather is geometry**, not a texture: small cupped cards for contour feathers, long blades
  for flight and tail feathers, merged into three skinned buffers per bird (contour, flight, fuzz)
  that share one material (`engine/bird/plumageGeometry.ts`, `plumageMaterial.ts`).
- **Tracts, not paint.** Each species lists feather tracts (`tracts` in `species.ts`): a region on
  the body in loft coordinates (s = 0 tail root … 10 bill base, phi = 0 belly … 1 back) and a
  *look* (width, aspect, row step, tilt, lift, cup, roundness, looseness, fuzz, base and tip colour,
  iridescence). Plumage boundaries such as the kererū's bib line are tract edges with a small
  `soft`, so they are crisp where the real bird is crisp.
- **Layering.** Rows of contour feathers overlap like roof tiles along the body; under them,
  "fuzz" shells of fine hair (4 on desktop, 2 on phones) fray the silhouette so it reads as plumage,
  not as leaves. Feathers get finer toward the bill (`faceTaper`). Coat density is set per device
  (desktop 0.62 = about 2.5x the feathers of the phone's 0.85).
- **Colour.** Base-to-tip colour per feather, barbs and a shaft drawn in the shader, low-frequency
  mottling and a flank/underside value falloff (`shading`). Contour feathers on songbirds are mixed
  25 % toward each other's base and tip so the coat reads soft, not scaly.
- **Iridescence** (tūī, kererū, korimako forehead): structural colour as a narrow lobe around each
  feather's own platelet normal, sliding hue from the head-on colour (`iri`) to the glancing one
  (`iriGraze`), fed by the view direction, the scene lights and a softbox environment, scaled by
  ambient light. Keep `iriStrength` modest on large areas (0.4-0.6) or a dark metallic bib turns
  lime under the studio light.
- **Tails** are a shallow roof when closed: each pair sits a little lower and rolls its outer edge
  down (`vee`). The pose code used to reset that roll every frame, so every tail read as a needle
  from the side; it now keeps it and flattens the roof only as the tail spreads.
- **Motion** comes from state: breathing, blinks, gaze saccades, ruffles, tail flicks, preening,
  hops. Frame steps are clamped to 0 … 1/20 s inside the engine (a negative step from
  requestAnimationFrame once made the tūī fly off its legs for ten seconds on load).

## 4. Perch and flowers

- **Perch**: a Blender twig (`/manu/models/perch.glb`, meshopt-packed; Theo Tillberg) whose felt,
  moss and fine hairs are made at load, not baked into the file (baked cards read as straw): 16 000
  moss/felt strands on desktop, 7 000 on phones, scattered on the up-facing bark, taller and denser
  where the baked bark is green (cushions), tips going yellow-green; bark has fbm moss patches and
  lichen speckle in the shader (`engine/env/branch.ts`).
- **Sprigs** (kōwhai, pōhutukawa, mānuka; `engine/nz/flora.ts`): built in code along the twig's own
  side shoot as tubes and leaf/petal sheets with vertex colours, merged into two meshes ('shoot',
  'buds') so `env/sway.ts` can nod them after the twig. Kōwhai: hanging tubular flowers with one
  petal flared back, sheen, a pinnate leaf; mānuka: 26 five-petalled flowers with dark centres.
  Sized to the birds' scale. Art-directed from botanical descriptions and photographs, not scanned.
- **Light**: transparent canvas over the page's plate colour, a softbox environment baked once
  (dim warm room, big overhead panel, three tall strips, faint dusty-rose bounce), neutral tone
  mapping, PCF shadows. Phones: pixel ratio capped at 1.5, antialias on, feathers cast no shadows.

## 5. Cost (so other pieces can budget)

Shape-harness counts at coat density 1 (vertices; the desktop page is denser, the phone page
coarser): contour 68 000-155 000, flight 6 400-6 600, fuzz 9 800-29 400 per bird. Build time
on the CPU (swiftshader machine, so an upper bound) 1.9-3.4 s per bird. One bird plus perch and
sprig is a handful of draw calls; the viewer renders only while something moves and stops when
the stage is off screen. Measured per-page draw calls and triangles are in the PR that added this
note. Not measured: frame time on a real GPU or a real phone.

## 6. Checklist for a new plant or animal

1. Published measurements with sources, written in a table in `docs/`.
2. Several side-on photographs measured with the landmarks above; numbers next to the model's.
3. Shape (shell/profile) correct in the live pose from side, three-quarter front and behind, at
   1400x900 and on an iPhone 15 (WebKit), before any colour work.
4. Detail attached to the shape: tracts, layered geometry, crisp boundaries, no blur, no lowering of
   counts to hide a shape problem.
5. Labels sit on their parts; nothing passes through the perch; feet on the perch; no page errors.
6. Names with macrons; facts cited; "Drawn live in your browser. Not a photograph." where true.
