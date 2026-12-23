# The grotto

The homepage opening. You start inside a sea cave, glow-worm lights gather into the word assembl, and scrolling takes you out under the lip to open water and the yacht. The cave is imagined, and the page says so.

- `cave.bin`, `cave.json`: the cave as real geometry, plus how brightly glow-worms light each point. `cave.webp`: its scanned stone with sunlight and light off the water path traced into it (Blender Cycles).
- `worms.bin`: where the lights rest on the roof. The word itself is drawn from the header logo, so a new logo changes the lights too.
- `sky`, `isles`, `sand`: backdrop and sea floor. `still-*`: what shows before the 3D starts.
- `-m` files are for phones.
- Live in `../grotto.js`: water, reflections, glow, lights, yacht.

Stone and sky from [Poly Haven](https://polyhaven.com/), CC0: marble_cliff_03 and 05, rock_boulder_dry, coast_sand_05, lonely_road_afternoon_puresky. Scripts are in `agency-home/tools/grotto/` and need `bpy`.
