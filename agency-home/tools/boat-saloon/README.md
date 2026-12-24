# The boat's saloon

The room inside the boat on the lab's front page, modelled in Python at real sizes and lit by tracing the evening and its own lamps
through it with her hull, deck and roof in place. An assembl design. The scripts are kept as they were run, so the folder names inside
them point at the build machine (`/home/claude/boat`, `/home/claude/house`). Change those before running them anywhere else. They use
`kit.py` and `everyday.py` from `../house-on-the-water/`.

1. `node boatdump.mjs shell.json` writes the boat's shell (hull, deck, glass, roof, nothing inside) as plain triangles.
2. `stuffed.py` makes the cushions, pillows and blanket: a cover cut a little too large, sewn, filled and left to settle by Blender's
   cloth simulation. Results are kept, so it only runs once for each.
3. `saloon.py` builds the room: panels, battens, sofa, table, cupboard, helm, and the small things people leave. Each piece says whether
   it holds its light in a picture or at its corners.
4. `python3 light.py look out.jpg 960 600 40 "[((-4.1,.98,2.44),(-.9,-1.55),52,.48)]"` traces a picture through the page's own exposure.
   Judge the design here before going further.
5. `RAYS=200 python3 light.py bake 2048 64` traces the light twice, once from the evening and once from the lamps. About 25 minutes on
   two cores.
6. `RAYS=400 python3 light.py patch patch.npz 'awning,awlamp*,doorframe,steps,stair*,chair-edge*,shelf'` lights a few pieces again on their own, in a couple of minutes.
   Only for pieces that hold their light at their corners. `pack.py` lays them over the full bake when `patch.npz` is there.
7. `python3 pack.py 2048` cleans the light and writes `showcase/moonrise/saloon/`.

The browser side is `showcase/moonrise/saloon.js`. Metres: x forward from midships, y to port, z up from the waterline (in the browser: x
forward, y up, z to starboard).
