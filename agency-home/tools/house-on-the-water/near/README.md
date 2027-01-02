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
4. `python3 pack.py` cleans the light, finds which side most of it comes from, and writes `near.pack`, `top.webp` and `top-s.webp`.
5. `python3 yarn.py` makes the bouclé and the linen, curl by curl and thread by thread.
6. Build `moonrise.min.js` and `shape.min.js` (the helper that does the shaping beside the page, so a phone never stops for it), then change `ISSUE` and the `?v=` keys.

Nothing in the house's own files changes. If `near.pack` can't be had, the plain versions stay.

## In the browser
| File | What it does |
|---|---|
| `forms.js` | Recipes to surfaces: `lathe`, `tube`, `block`, `book`, `heart`, `pages`. No three.js, no house: use it anywhere |
| `small.js`, `shape.js` | Every small thing as lists for the graphics card, made in a helper beside the page |
| `near.js` | One material for all of them, so one shader to wait for. `SKINS` in `small.js` names what it can be made of |
| `soft.js` | Divides a cushion again so it is smooth, and sews the cord into its seam |
| `weave.js` | `lean()` gives cloth and leather real relief; `raised()` does it for anything with a height |

## The close-up check
Before anything 3D goes live, look at it the way a visitor can:
- Zoom to the limit on every object that is the subject of a view, on a phone-sized screen and a computer.
- Outlines: no straight pieces in anything round, no razor edges, no see-through gaps.
- Surfaces: they say what they are made of without a label. No smears, no pepper, no pattern you can see repeat.
- Light: everything that rests on something has a shadow where they touch. Nothing glows that shouldn't.
- Put the live picture beside a traced one, and beside the one before.
- If it can't hold at the zoom allowed, allow less zoom until it can.
