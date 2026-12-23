# The night opening

The homepage and lab opening. You look out from inside a sea cave at a clear night. Star dust leaves the Milky Way and writes the word assembl. As you scroll it flows out over the sea, draws the lines of the yacht, and the real yacht appears behind it. All of it is drawn live in `../night.js`; the yacht and its lamps are in `../marine.js`.

- `cave.bin`, `cave-m.bin`, `cave.json`: the cave mouth as real geometry (Blender, `agency-home/tools/grotto/`). The cave is imagined.
- `rock.webp`, `rock-m.webp`: scanned stone, height above brightness, from [Poly Haven](https://polyhaven.com/), CC0 (marble_cliff_03, rock_boulder_dry).
- `../night/night.bin`: real stars, looking east from Auckland at local sidereal time 13 h, made by `agency-home/tools/night/sky.mjs` from the lab's Matariki sky data (HYG v4.4, CC BY-SA 4.0; see `matariki-sky/SOURCE.md`). No star is named or labelled.
- `../night/dust.bin`, `../night/band.webp`: specks and soft light of the Milky Way, from the density model in `matariki-sky/milkyway.js`. Drawn, not catalogued.
- `still-*`: what shows before the 3D starts (no word in them). `-m` files are for phones.
