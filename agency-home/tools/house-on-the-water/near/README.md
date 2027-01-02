# Small things, made to be looked at closely

People zoom in. At 3.4 times, a mug with a six-sided handle stops being a mug. This folder makes the small things in the house hold up at
30 centimetres, in code, without sending more than a few hundred kilobytes. The same four ideas work in any assembl scene.

## The four ideas
1. **Send the recipe, not the shape.** A mug is an outline spun round, a handle is a line with a thickness, a leaf is a curve folded along its
   middle. `showcase/moonrise/forms.js` turns those few numbers into a surface in the browser, never further from the real shape than it is told
   (0.18 mm on a computer, 0.28 mm on a phone, more for what stands further off: about half a point of the screen at the closest anyone can look). Every edge gets a small round, because nothing real has an edge with no width.
2. **Trace the light, but only at a few points.** Light changes slowly across a small thing, so each keeps it at a handful of crossings, traced in
   Blender's Cycles with the thing standing in the finished room. The browser reads it smoothly in between. Where a shadow is finer than that, give the
   surface a picture of its light (the table top) or work the shadow out (the spectacles on the book).
3. **Everything finer is worked out as it is drawn.** Cloth weave, orange pits, throwing rings, leaf veins and print are height, not paint: they lean
   the surface, and what leans towards the light is brighter. Read the slope across a little more than one point of the screen, or it turns into noise.
4. **Never below what the screen can show.** Every pattern fades out before it gets finer than a point, so nothing shimmers from across the room.

## Running it
Needs the house scripts beside it (`../README.md`), laid out as they say, and the evening sky at `/home/claude/ph/hdr/belfast_sunset_puresky_4k.hdr` (Poly Haven, CC0).
1. `python3 list.py` lists every small thing in the house with its recipe, and the plain version each takes the place of.
2. `node points.mjs forms.json points.bin points.json` lays out the points light is kept at.
3. `RAYS=256 SPP=110 python3 light.py bake` traces the evening, then the lamps. Twelve minutes on two cores.
   `python3 light.py look out.jpg 700 900 24 "[((4.0,-1.7,2.50),(.95,.75,1.46),21,.5)]"` traces a picture instead (run `points.mjs` with `.00012` on the end first): that is the target to match.
   `ONLY=air python3 light.py bake` does ferns and flowers again by themselves, in half a minute.
4. `python3 laid.py` adds the table laid for dinner. Those things were lit before, in the same room, so they take the light of their plain versions and need no trace.
   It writes everything to `near/laid/`, so the next step is `NEAR=.../near/laid/ python3 pack.py`.
5. `python3 pack.py` cleans the light, finds which side most of it comes from, and writes `near.pack`, `top.webp` and `top-s.webp`.
6. `python3 yarn.py` makes the bouclé and the linen, curl by curl and thread by thread.
7. Build `moonrise.min.js` and `shape.min.js` (the helper that does the shaping beside the page, so a phone never stops for it), then change `ISSUE` and the `?v=` keys: `check/release.sh` does both bundles and the keys.

Nothing in the house's own files changes. If `near.pack` can't be had, the plain versions stay.

## In the browser
| File | What it does |
|---|---|
| `forms.js` | Recipes to surfaces: `lathe`, `tube`, `block`, `slab`, `book`, `pages`, `heart`, `greens`, `frond`, `brush`, `napkin`, `loaf`, `label`. No three.js, no house: use it anywhere |
| `small.js`, `shape.js` | Every small thing as lists for the graphics card, made in a helper beside the page |
| `near.js` | One material for all of them, so one shader to wait for. `SKINS` in `small.js` names what it can be made of |
| `soft.js` | Divides a cushion again so it is smooth, and sews the cord into its seam |
| `weave.js` | `lean()` gives cloth and leather real relief; `raised()` does it for anything with a height; `travertine()` is one block of stone, whichever way it is cut |

## The close-up check
Before anything 3D goes live, look at it the way a visitor can:
- Zoom to the limit on every object that is the subject of a view, on a phone-sized screen and a computer.
- Outlines: no straight pieces in anything round, no razor edges, no see-through gaps.
- Surfaces: they say what they are made of without a label. No smears, no pepper, no pattern you can see repeat.
- Light: everything that rests on something has a shadow where they touch. Nothing glows that shouldn't.
- Put the live picture beside a traced one, and beside the one before.
- If it can't hold at the zoom allowed, allow less zoom until it can.

`node check/shot.mjs out '[{"n":"salad","u":3,"x":0.3,"y":0.62,"zoom":3.4}]' 402x760 low` takes that picture. `u` is how far down the page (0 to 4), `x` and `y` where to look, `zoom` how close.
Use `gl` in place of `low` for browsers without WebGPU, and `DPR=2` in front for a phone's sharpness.

## Faults that came up, and the cause
- **Streaks across a round pot:** its grain was read along one slanting line. Read it from three sides and blend (`n3` in `near.js`).
- **Smears on turned stone:** two ways of measuring it were mixed halfway round. Treat it as one solid block and cut it.
- **A dashed white line under a shelf:** the brightest face in the room, seen edge on and thinner than a point of the screen. Dim it as it turns edge on.
- **Dashes along a shiny tube:** which way it faces was kept in too few steps for a highlight that sharp. Sixteen bits, not eight.
- **A black fern:** drawn as coarsely as light is kept, its leaves sealed each other in. Light airy things point by point.
- **A label that vanished:** the curve behind it bulged past it. Long straight sides need a point near each end.
- **A bright rim round wood and leaves:** everything mirrors at its edge, but rough things much less. Scale that by roughness.
- **A knot in a cushion's corner:** left by the cloth simulation. `soft.js` teases it out before it divides the cloth.
