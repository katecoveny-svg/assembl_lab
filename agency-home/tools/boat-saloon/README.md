# The boat's saloon

The room inside the boat on the lab's front page, modelled in Python at real sizes and lit by tracing the evening and its own lamps
through it with her hull, deck and roof in place. An assembl design. The scripts are kept as they were run, so the folder names inside
them point at the build machine (`/home/claude/boat`, `/home/claude/house`). Change those before running them anywhere else. They use
`kit.py` and `everyday.py` from `../house-on-the-water/`.

1. `node boatdump.mjs shell.json` writes the boat's shell (hull, deck, glass, roof, nothing inside) as plain triangles.
2. `saloon.py` builds the room the way a boat is fitted out: a teak and holly floor with a lift-out hatch, seating built in on lockers
   with one fluted seat and back that turn the corner (`swept()` carries a section along the front edge), a table on a steel leg with a
   raised edge and a paper chart on it, louvred lockers to port, rails overhead, clock and barometer, compass, and two helm seats.
   Nothing in it is loose except what would live in a rack. Each piece says whether it holds its light in a picture or at its corners.
   The chart is made up: no real place, no real soundings.
3. `stuffed.py` holds the shapes for foam and cloth; the helm seats use `foam()` from `../house-on-the-water/soft/sofa.py`.
4. `python3 light.py look out.jpg 1100 690 20 "[((-4.6,.72,2.50),(-.9,-1.25),54.5,.475)]"` traces a picture through the page's own exposure.
   Judge the design here before going further.
5. `RAYS=200 python3 light.py bake 1536 64` traces the light twice, once from the evening and once from the lamps.
6. `RAYS=400 python3 light.py patch patch.npz 'name,name*'` lights a few pieces again on their own, in a couple of minutes.
   Only for pieces that hold their light at their corners. `pack.py` lays them over the full bake when `patch.npz` is there.
   Each surface keeps the light that falls on the side it faces, so one that faces the wrong way comes out black. If a piece does, look at the
   order of its points before anything else.
7. `python3 pack.py 1536` cleans the light and writes `showcase/moonrise/saloon/`.

The browser side is `showcase/moonrise/saloon.js`. Metres: x forward from midships, y to port, z up from the waterline (in the browser: x
forward, y up, z to starboard).
