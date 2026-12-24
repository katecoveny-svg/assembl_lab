# The house on the water, and its garden

The evening the homepage and the lab share: a house, its rooms and a New Zealand garden, modelled in Python at real sizes and lit
by tracing light through them. An assembl design, not a client's. The scripts are kept as they were run, so the folder names inside
them point at the build machine (`/home/claude/house` and `/home/claude/ph`). Change those before running them anywhere else.

## The house
1. `house.py` builds every board, chair and lamp. `everyday.py` puts the ordinary things in the rooms. `kit.py` holds the shapes, `scene.py` the finishes and lamps.
2. `python3 bake2.py 4096 28` traces direct and bounced light with Blender's Cycles: a light picture for flat things, light at every corner for soft ones.
3. `ONLY=soft python3 bake2.py 4096 28` gives the upholstery finer light. `ONLY=soft KINDS=ceramic,clay,fruit,bisque RAYS=300 python3 bake2.py 4096 28` does the pots.
4. `python3 pack3.py 4096` cleans the light with Intel's Open Image Denoise and writes `showcase/moonrise/house/`. `SHAPES=1` skips the light pictures when only the geometry changed. The painting's canvas holds its light at a grid of points, because a compressed picture shows its blocks on a plain surface.
5. `python3 plan.py wide tall`, then `python3 ink.py`, draws the ink floor plan through the same camera the live scene ends on.

## The table
`dinner.py` lays the table for six and says when each thing is put down. `python3 table.py bake 2048 64` traces it, empty and laid, under the sky and under the lamps; `python3 table.py pack 2048` writes `showcase/moonrise/house/table.*`. `python3 table.py look out.jpg ...` draws a quick picture of it.

## The garden (`garden/`)
1. `nz.py` grows each plant at real size: nīkau, ponga, tī kōuka, harakeke, toetoe, rengarenga, kiokio, sedge and the low mats. `pohu.py` grows the pōhutukawa: branches reach for light until they fill the crown. `reeds.py` does the rushes.
2. `lay.py` holds the lie of the ground and the garden lamps. `flora.py` is the planting plan.
3. `leaflight.py` works out how much sky and lamplight reaches every plant. `corners.py q 48` traces the walls, ground and trunks.
4. `skin.py` makes the bark and leaf-floor pictures. `pack_garden.py q` writes `showcase/moonrise/garden/`.

`fold.py` packs the numbers small; `showcase/moonrise/fold.js` unpacks them. Needs `pip install bpy pyoidn opencv-python numpy scipy numba`.
The browser side is `house.js`, `garden.js` and `moonrise.js` in `showcase/moonrise/`. Sources and licences are in `showcase/moonrise/LICENSES.txt`.

## Check the scroll

`node agency-home/tools/house-on-the-water/check-scroll.mjs home` (or `lab`, and `PH=1` for a phone) travels the whole scroll and counts
the graphics programs built on the way. Past the first step it should be nought: anything built mid-scroll is a catch in the picture.
`prepare()` in `moonrise.js` builds everything while the still is showing, and the yacht carries her own lamps so that nothing else is
rebuilt when she comes into view. Keep the scene's list of lights the same from the first frame to the last.
