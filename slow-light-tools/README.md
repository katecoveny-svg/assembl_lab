# Slow light: how its light was worked out

The page (`/slow-light/after-dark/`) shows the house on the water from the homepage with its lamps off, and lets the light of each lamp cross the room at
1.5 metres a second, about 200 million times slower than it goes.

What the browser needs for that was worked out here, once, by following light through the same shapes the page draws:

| File on the page | What it holds |
| --- | --- |
| `before.avif`, `cloth-before.avif` | the room before any lamp: the evening through the glass (from the homepage's own pictures) and the fire |
| `straight.avif` | what lands straight from the sofa lamp, the globes and the lantern, one to each colour channel |
| `bounced.avif`, `tint.avif` | what comes off everything else once it has all arrived: how much, and what colour |
| `fourth.avif` | the kitchen lights: straight in red, bounced in green |
| `top.avif` | the same for the table top |
| `corners.pack` | the same again for small and soft things, which keep their light at their corners |
| `when.pack` | at 4,902 points in the air and for each lamp: how much of the bounced light had come by each distance |
| `room.json` | where the lamps are, how bright each picture is at its brightest, what each thing is made of, and which board edges need telling where to look |

The pictures are AVIF without colour subsampling: three lamps share one picture, a colour each, and ordinary subsampling lets one leak into the
next. Each has a WebP twin for a browser that can't open AVIF.

So the light on any spot at any moment is: straight light, if a ball growing from the lamp at the speed of light has reached it, plus bounced
light times the share of it that has come by then. That can be asked for at any distance, forwards or backwards, which is why the strip can be
dragged. A lamp going out is the same thing taken away: a ball of dark growing after the light.

Touching something is different. That is worked out in the visitor's browser (`slow-light/src/ask.js`), by following about 2,600 rays back from
the spot through the same shapes.

## Running it

    export WORK=/tmp/slow-light
    python3 export.py                      # the page's own shapes, opened out: 462,120 triangles
    gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC -o $WORK/trace.so trace.c -lm
    python3 bake.py quick && python3 encode.py quick    # a rough look, half a minute
    python3 bake.py && python3 encode.py                # the real thing, about eight minutes on two cores

Needs numpy, scipy, OpenCV and Pillow. `trace.c` is our own: boxes round boxes, eight at a time, no library.

Then build the page's scripts. `slow-light/src/slow.js` is bundled with three.js 0.188.0 into `slow-light/room/slow.min.js`, and
`slow-light/src/ask.js` into `slow-light/room/ask.min.js` (esbuild, ES modules, minified).

## What is and isn't true

- True: distances, the order things light up in, shadows, and how much of a spot's light comes off which surface, for these shapes and colours.
- Set by eye: how bright each lamp is, and how bright the evening and the fire are next to them.
- Left out: mirrored light (everything passes light on as a matt surface would), and the time light takes to reach your eye. You see the light
  where it is.
- The sofa lamp is shut at the top. The house's model has a small hole there that no real lamp would want.
- What is painted on the canvas by the table is paint: it throws no shadow on it.

## In someone's own building

`/plan-studio/twins/drop/?drop=1&slow=1` does the same in any plan or 3D model that is opened there, worked out on the spot in the visitor's browser.
See `plan-studio/twins/SOURCE.md`. `media/own-*.webp` are pictures of it.

## Checked by

`tests/live/slow-light.test.mjs`. One test builds a closed box whose answer is known (every side sends on half of what lands on it, so the light
on its sides must add up to twice what comes straight from the lamp) and asks the visitor's light finder for it.

## From elsewhere

Nothing new. The house, its surfaces and the sky are the homepage's: see `agency-home/showcase/moonrise/LICENSES.txt` (Poly Haven, CC0).

The daylight page (`/slow-light/`) uses none of this: it is the plan tool itself, shown inside the page. See `plan-studio/twins/SOURCE.md`.
