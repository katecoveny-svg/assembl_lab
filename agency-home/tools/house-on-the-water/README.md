# The house on the water, and its garden

The evening the homepage and the lab share: a house, its rooms and a New Zealand garden, modelled in Python at real sizes and lit
by tracing light through them. An assembl design, not a client's. The scripts are kept as they were run, so the folder names inside
them point at the build machine (`/home/claude/house` and `/home/claude/ph`). Change those before running them anywhere else.

## The house
1. `house.py` builds every board, chair and lamp. `everyday.py` puts the ordinary things in the rooms. `kit.py` holds the shapes, `scene.py` the finishes and lamps.
2. `python3 bake2.py 4096 28` traces direct and bounced light with Blender's Cycles: a light picture for flat things, light at every corner for soft ones.
3. `ONLY=soft python3 bake2.py 4096 28` gives the upholstery finer light. `ONLY=soft KINDS=ceramic,clay,fruit,bisque RAYS=300 python3 bake2.py 4096 28` does the pots.
4. `python3 pack3.py 4096` cleans the light with Intel's Open Image Denoise and writes `showcase/moonrise/house/`. `SHAPES=1` skips the light pictures when only the geometry changed. The painting's canvas holds its light at a grid of points, because a compressed picture shows its blocks on a plain surface.
5. `python3 storey.py write` marks every piece with the part of the build it belongs to, for `showcase/moonrise/raise.js`: hearth, rooms, roof, floor above, hanging lamps. Run it after each `pack3.py`, on a copy of what that wrote.
6. `python3 drawing.py` draws the floor plan to scale: two sheets for the lab page and one, without words, that lies on the real deck. The page's sheet and the deck line up exactly, so the paper can slide off one and leave the other.

## The living room (`soft/` and `lounge/`)
The sofa and everything on it, the rug, the coffee table, the leather chairs, the chairs at the table and the books are a set of their
own, made and lit like the boat's saloon (`../boat-saloon/`) and drawn by `showcase/moonrise/lounge.js`.
- `soft/settle.py` lets soft things come to rest. A cushion is two pieces of cloth sewn together with a fixed amount of filling; it is let go
  just clear of its place and falls until the seat, the back and its neighbours hold it. A throw is one sheet let go over an arm, so it
  hangs straight down outside. Each is done after the one before, which by then is solid. Blender's cloth does the work and `cache/` keeps it.
  Leave self-collision off for the throw: with it on, one throw took more than nine minutes and looked no better.
- `soft/sofa.py` is the sofa: `foam()` for the frame and seats, which are cut square and covered tight, then the cushions and the throw in the
  order they would be put down. `python3 sofa.py b c` shows it in plain clay.

1. `lounge/pieces.py` holds the tools: how a piece keeps its light, and how a cover is cut into panels where it is sewn.
2. `lounge/lounge.py` builds everything at real sizes, standing where the first furniture stood, so the shadows already traced on the floor
   still fit. `gone()` says what it replaces; `pack3.py` leaves that out of the house. The books take the places of the ones `house.py` put on the shelves.
3. `python3 light.py look out.jpg 1280 720 20 "[((4.6,-1.3,2.35),(1.9,1.7,1.45),40,.5)]"` traces a picture of it in the finished house, through the page's own exposure.
4. `AO=96 RAYS=256 python3 light.py bake 1536 64` traces the light twice (evening, lamps), then which way every surface faces and how deep in a fold it lies. About half an hour on two cores.
5. `python3 pack.py 1536` cleans the light by those two and writes `showcase/moonrise/house/lounge.*`.

## Surfaces close up
Oak, linen, looped wool, bouclé, leather and concrete are real ones, photographed flat (Poly Haven, CC0; the list is in `LICENSES.txt`).
`python3 scans.py [folder with the downloads]` evens each one out, so that no part of it stands out where it repeats, writes it small to
`showcase/moonrise/house/` and puts its average into `showcase/moonrise/weave.js`. There it only makes a thing lighter or darker than its own
colour, so the light that was traced still holds. Every board, chair and cushion takes its own part of the picture.

## What arrives first
`python3 parcel.py` is the last step before a release. It sorts the house, the living room and the garden into what shows from the water
and what lies about inside or grows, each with a file of its own, so a phone has less than half as much to fetch before the scene starts.

## The fires (`fire/`)
`BUOY=11 SEEP=9 PATCH=-.42 LEAN=3.0 SWIRL=.05 SUB=3 python3 burn.py big.npy 200 176 45 7` follows the burning gas of a wood fire through the air: fuel seeps
from three logs in patches, and where it meets enough air it burns in a thin sheet. Ten minutes on one core. `python3 film.py big.npy flame.webp flame-s.webp`
makes 144 small pictures of it, a thirtieth of a second apart, for `showcase/moonrise/house/`. `showcase/moonrise/fire.js` draws them. Needs numpy, scipy and numba.

## The table
`dinner.py` lays the table for six and says when each thing is put down. `python3 table.py bake 2048 64` traces it, empty and laid, under the sky and under the lamps; `python3 table.py pack 2048` writes `showcase/moonrise/house/table.*`. `python3 table.py look out.jpg ...` draws a quick picture of it.

## The garden (`garden/grove/`)
Everything that grows, at real size, in New Zealand's own plants. A long leaf is three points, a width and a keel (`blades.py`), and the browser makes its
triangles from the same numbers, so a head of two hundred leaves is a few kilobytes and its light can be traced on exactly what is drawn.
1. `tikouka.py` grows the cabbage trees: heads of sword leaves with a skirt of dead ones, on limbs that divide again and again towards open air. `nikau.py` the
   palms, `plants.py` the rest (boughs of pōhutukawa, ponga, harakeke, toetoe, sedge, oioi, rengarenga, kiokio, coprosma), `pohu.py` the pōhutukawa's limbs,
   `wood.py` the trunks. Weight acts straight down on all of it, however a head or a frond leans.
2. `python3 atlas.py` models the small things (a leafy twig, a brush of stamens, a plume, a fern's leaflet, a flower spray) and draws them into `sheet.webp`, with a
   second picture of which way each bit leans. `python3 bark.py` makes the barks from CC0 scans.
3. `plan.py` is the planting plan and the garden lamps.
4. `python3 grove.py 96` grows it all, lets the evening (`light.py`, `dusk2.py`) and the lamps go round three times between a hundred and twenty thousand leaves,
   and writes `grove.json` and `grove.pack`: for each lot of leaves, what falls on it from above and from below. A minute and a half on two cores.
   Needs `pip install embreex` as well. After a change to the rectangles in `atlas.py`, run this again: the two must agree.

The walls and the soil (`ground.pack`) were made with the first planting (the scripts beside this folder), and are lit by `corners.py`. The light on the soil between
the plants comes with the grove. `garden.pack`, `garden.json` and the four pictures of that first planting are still fetched by `/slow-light/` and by the boat's own page,
which carry an older copy of the scene in their own scripts; when those are bundled again the files can go.

`fold.py` packs the numbers small; `showcase/moonrise/fold.js` unpacks them. Needs `pip install bpy pyoidn opencv-python numpy scipy numba`.
The browser side is `house.js`, `garden.js` and `moonrise.js` in `showcase/moonrise/`. Sources and licences are in `showcase/moonrise/LICENSES.txt`.

## The sky (`sky/`)
The sky behind everything and mirrored in everything is made in code, by `sky/sky.c`: sunlight scattered through real air, and three
sheets of cloud standing in it at their real heights, each lit by what is left of the sun after its long way in.
1. `gcc -O3 -march=native -ffast-math -fopenmp sky.c -o sky -lm`, then `./sky 6144 1536 full.f32 evening.txt`. A quarter of an hour on two cores. `evening.txt` says where the sun is and how much of each cloud there is. For a quick look, `./sky 1536 384 small.f32 evening.txt` takes under a minute.
2. `python3 view.py look.jpg full.f32 6144 1536` shows it as the two openings do. `grade.py` is the camera: white balance, film curve, gold by the sun and rose further out.
3. `python3 lay.py full.f32 6144 1536 ../../../showcase/moonrise/sky` writes `dusk.bin` (the broad light, with no cloud in it) and `dusk.webp` (the cloud). They are apart so that `showcase/moonrise/dusk.js` can carry the cloud along on the wind while the glow stays where it is.

The light on the house, the garden and the boat was traced under a real evening photographed in high dynamic range (`garden/sky.py` laid
that one out). `sky/rooms.npy` is that evening as 64 x 16 soft colours, and the new sky leans a quarter of the way towards it, so what
is outside agrees with the light indoors. A sky with its sun somewhere else needs all of that light traced again.

## Check the scroll

`node agency-home/tools/house-on-the-water/check-scroll.mjs home` (or `lab`, and `PH=1` for a phone) travels the whole scroll and counts
the graphics programs built on the way. Past the first step it should be nought: anything built mid-scroll is a catch in the picture.
`prepare()` in `moonrise.js` builds everything while the still is showing, and the yacht carries her own lamps so that nothing else is
rebuilt when she comes into view. Keep the scene's list of lights the same from the first frame to the last.
