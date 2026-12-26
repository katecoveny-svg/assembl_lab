# Manu birds: measured proportions

The body of every bird on lab.assembl.co.nz/manu/ is a measured shell (code:
`manu/src/src/engine/nz/shell.ts`, numbers: `manu/src/src/engine/nz/measured.ts`, per-bird
photo proportions: `SHELL` in `manu/src/src/engine/nz/species.ts`). Shape first, detail after:
the feather tracts, wing, tail, legs, bill and eye are attached to the shell and sized from the
same measurements.

Birds are drawn at close to one on-screen length: k = 1.75 x STAGE / length (model units per mm),
where STAGE is 1 for the kererū and tūī and 0.82 to 0.96 for the smaller birds. Real-size views
divide STAGE back out.

## Published measurements (adult males where the sexes differ; mm, g)

| Bird | Length (cm) | Mass | Wing | Tail | Bill F (exposed) | Bill S (skull) | THL | Tarsus | Form measured |
|---|---|---|---|---|---|---|---|---|---|
| Tūī | 30 | 125 | 154.5 | 119.9 | 24.5 | 33.5 | 63.3 | 38.3 | nominate, NZ skins; THL live (Tiritiri Matangi) |
| Korimako | 20 | 34 | 90.5 | 86.2 | 14.2 | 20.8 | 41.1 | 26.4 | nominate melanura, NI/SI skins; bill F, THL live |
| Pīwakawaka | 16 | 8 | 74.9 | 95.5 | 7.6 * | 11.4 | 24.5 * | 19.2 | nominate fuliginosa, SI skins |
| Tauhou | 12 | 13 | 61.4 | 46.2 | 9.9 | 13.0 | 28.0 | 17.5 | nominate lateralis, NZ skins; bill F, THL live NZ birds |
| Miromiro | 13 | 11 | 73.1 | 52.3 | 10.2 | 13.7 | 31.4 | 22.5 | nominate macrocephala, SI skins |
| Toutouwai | 18 | 35 | 93.3 | 66.2 | 13.8 * | 19.8 | 41.9 | 35.4 | longipes, NI skins; THL live (Pureora) |
| Hihi | 18 | 36.5 | 103.0 | 73.9 | 14.8 * | 21.5 | 43.6 | 28.2 | NZ skins; THL live (Little Barrier I.) |
| Kererū | 50 | 630 | 262.8 | 193.6 | 17.0 | 20.5 * | 62 * | 34.8 | nominate novaeseelandiae, skins |

\* stand-ins, not measured for this form: pīwakawaka bill F from NI live birds and THL from
Tasmanian birds; toutouwai bill F is the South Island robin's; hihi bill F = bill S x 0.69 (the
korimako's ratio); kererū bill S and THL scaled from photographs (HANZAB gives neither).

Sources
- Wing, tail, bill, THL, tarsus: Higgins, P.J. et al. (eds), *Handbook of Australian, New Zealand
  and Antarctic Birds* (HANZAB), species accounts for tūī, bellbird, New Zealand fantail,
  silvereye, tomtit, North Island robin, stitchbird and New Zealand pigeon, as reproduced on
  NZ Birds Online (nzbirdsonline.org.nz, "Literature" PDFs on each species page).
- Total length and weight: NZ Birds Online species pages (rounded field-guide figures).

## Derived lengths used by the shell (model units)

The head and torso lines below describe the bodies before 26 December 2026. They now come from each
bird's own outline (see the last section).

- head = (THL - bill F) x k, the feathered head from the nape to the bill feathers
- torso = (length - bill F - tail) x k - head (pīwakawaka x 1.3: its rounded 16 cm total gives
  too short a body against its wing and the photographs)
- visible bill = bill F x k; tail = tail x k; folded wing chord = wing x k (sets where the
  wingtips meet over the tail); tarsus = tarsus x k (foot on the perch to the heel under the belly)

## Proportions read off photographs

Side-on photographs (iNaturalist, NZ observations, study only: not committed, not shipped) give
what the measurements cannot: posture of the torso, its depth and width, head height, where the
head sits on the shoulders, tail angle, heel angle and how much of the tarsus the belly hides.
Values are in `SHELL` (species.ts); for example tūī torso 58 degrees above horizontal, tail 70
degrees below; korimako 30 and 15; toutouwai 60 and 62 on long legs (only a quarter of the
tarsus hidden).

## Silhouette check (bodies before 26 December 2026, not re-run since)

`manu/src/scripts/shape_check.py` renders each bird orthographic (side, front, top) from
`manu/src/harness/shape.html`, legs left out of the side comparison, and overlays the side
silhouette on an outline traced from one side-on photograph (GrabCut with hand hints; perch and
feet removed). The fit allows scale, small shifts and up to 10 degrees of camera tilt, so posture
errors still count. IoU = overlap / union (1 = identical).

| Bird | IoU before (hummingbird template) | IoU after (measured shell) |
|---|---|---|
| Tūī | 0.638 | 0.801 |
| Korimako | 0.384 | 0.800 |
| Pīwakawaka | 0.613 | 0.761 |
| Tauhou | 0.600 | 0.781 |
| Miromiro | 0.504 | 0.794 |
| Toutouwai | 0.769 | 0.873 |
| Hihi | 0.505 | 0.762 |
| Kererū | 0.691 | 0.741 |

Limits: one reference photograph per bird, in one pose (the tūī photograph is a rear
three-quarter view, the kererū's has its neck stretched up, the hihi's tail is cocked); front and
top views are checked by eye only (no reference outlines). The reference photographs and their
masks are kept out of the repo.

## Field-guide review, 27 November 2026

The table above records the earlier single-reference silhouette check. Its overlap results apply to that version. The field-guide pass kept the published head, bill, wing, tail and tarsus measurements and reviewed resting poses against the eight species accounts and photographs on NZ Birds Online.

The kererū has a fuller breast and a shorter exposed neck in a relaxed perch. The tūī has a shallower breast and a less vertical tail. The pīwakawaka holds its long tail above the perch with the rectrices partly spread. The korimako, tauhou, miromiro, toutouwai and hihi have individual shoulder angles, breast depths or leg exposure that distinguish their profiles. These are selected postures and visual interpretations. Toe reach uses each bird’s tarsus proportion and toe thickness follows its leg. The photographed references are for observation only.

The new plate offers a common physical scale based on published species lengths as well as magnification for identification. The viewer fits the visible specimen using a profile view, with a scale bar specified for its plane. The mobile stage, expanded view and shared scale use the same geometry.

## Shape pass, 12 December 2026 (after Kate: "some of them are overweight and fat; the kererū looks horrendously weird")

Method and full ratio table: `manu/STANDARD.md` section 2. Each bird was measured from the shape
harness and from two or three side-on iNaturalist photographs (NZ, research grade; measured only,
not committed) with the same landmarks. What was wrong and what changed:

- All birds: the shell started from a hummingbird egg whose belly hangs round behind the legs. The
  builder now applies a perching-bird profile by default (`rvMul`/`rdMul` in `shell.ts`: belly tucked
  toward the vent and legs, slightly flatter back) and each body was made about 10 % narrower. The
  resting pose no longer fluffs every feather by 0.2 rad or sinks the head 0.032 units, which had
  turned every perched bird into a ball with a head on top. Tails keep their closed roof in the pose
  (they were reset flat every frame, so they read as needles from the side).
- Kererū: posture 52 → 40 degrees, a deep forward chest over a slim belly and flat back (pigeon
  profile), head height 0.8 → 1.0 and head width 0.84 → 1.0 of the template proportions, the head on
  a thick smooth neck (pinch 0.5 → 0.88; it sat on a thin stalk a full head-length above the
  shoulders), tail carried at 38 degrees and broader, green bib down to the wing bend with a clean
  line to the white, darker metallic green, purple-bronze wing coverts, greyer green flight feathers.
- Pīwakawaka: body depth 1.02 → 0.92, breast 1.24 → 1.0, head 1.08 → 1.2, carriage 24 → 32 degrees,
  tail held 22 degrees below horizontal (it pointed up as a spike) and fanned 11 degrees a feather at
  rest (16.5 opened it like a display).
- Toutouwai: depth 0.78 → 0.72, breast 1.18 → 1.06, head 0.96 → 1.06, legs shown (cover 0.2 → 0.08,
  heel 16 → 12 degrees): the upright, long-legged robin.
- Miromiro: head 1.14 → 1.2 with a flatter nape (the big-headed tomtit), legs shown more.
- Tauhou (second pass, after Kate's screenshot of a ball-shaped tauhou): carriage 40 → 24 degrees, depth 0.74 → 0.66 with a
  longer torso (x1.12), its own slim profile (belly tucked hard toward the legs), width 0.86 → 0.72, tail at 24 degrees,
  head 0.9 → 1.04.
- Note: with only the frame-step fix applied, the old kererū already settles into a plausible pigeon; the 'thin stalk
  neck' Kate saw was most likely the load-time explosion (bird stretched up off its legs for 10-20 s).
- Tūī, korimako, hihi: legs shown more (cover reduced), eyes set further back; tūī collar filaments
  lie flatter; korimako and tūī depth rebalanced after the narrower profile.

## Shape pass, 26 December 2026 (after Kate: "they all look really weird", the kererū "oddly large")

- The shared body was stretched from a hummingbird. It is gone. Each bird now has its own side
  outline of eleven stations, read by eye off side-on photographs (iNaturalist NZ; looked at only,
  not traced, committed or shipped). Published bill, tail, wing and tarsus lengths still apply.
- Kererū: small rounded head on a clear curved neck, deep breast, slim toward the tail. The smaller
  birds are eased down with `STAGE` so the kererū no longer looks out of scale beside them.
- Colours, eye size, bill shape and marking positions were checked against the same photographs.
- The guide keeps the movement, feet and forest light that had been added by hand to the built files
  and never put back in the source (`viewer/perched.ts`, `viewer/specimen.ts`, `viewer/atlas.ts`).
  The hand-made body and colour changes in the built `profiles.mjs` are replaced by this pass.

Limits: checked by eye, not re-measured. Most outlines rest on one photograph. Front and top views
have no reference outline. The folded wing tips look slightly stepped, and the white wing-bar
feathers look a little flat very close up.

### Toutouwai, second look (26 December 2026)

The first outline came from a fluffed-up bird, so the head and body read heavy. It now follows a
sleek, upright bird standing side-on. The pale patch sits on the low breast instead of running up to
the throat, the coat is slate grey rather than blue-black, and the tail no longer carries the
engine's green sheen (`tail.plain`). Checked by eye against photographs, not re-measured.
