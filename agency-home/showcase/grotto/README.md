# The grotto

The homepage opening, at dusk. You start inside a sea cave, glow-worm lights gather into the word assembl, and as you scroll they stream out under the lip and lead you over dark water to the yacht. The cave is imagined, and the page says so.

- `cave.bin`, `cave.json`: the cave as real geometry, plus how brightly glow-worms light each point. `cave.webp`: its scanned stone with traced light (Blender Cycles), graded dark green.
- `worms.bin`: where the lights rest on the roof. The word is the header logo's own drawing: a vector line in `tools.html` keeps it sharp, and `grotto.js` strings the lights along it.
- `sky`, `isles`, `sand`: evening sky, islands and sea floor. `still-*`: what shows before the 3D starts (no word in them).
- `-m` files are for phones.
- Live in `../grotto.js`: water, reflections, glow and lights. The yacht and its lamps are in `../marine.js`.

Stone and sky from [Poly Haven](https://polyhaven.com/), CC0: marble_cliff_03 and 05, rock_boulder_dry, coast_sand_05, syferfontein_0d_clear_puresky. Scripts are in `agency-home/tools/grotto/` and need `bpy`. `dusk_assets.py` makes the evening sky and stone.
