# How the light in the Ridge House was made

The page does not work out its own light. It was followed ahead of time through these exact shapes, and the page looks it up.

| Step | Script | Makes |
| --- | --- | --- |
| 1 | `shapes.mjs` | opens the page in Chrome and writes down every shape in the house, the plants that shade it, and what can be seen in every direction from in front and behind, by day and at dusk |
| 2 | `house.py`, `lamps.py`, `around.py` | the house as the tracer needs it: its colours, a place in one picture for every flat face, and every lamp found from its shape |
| 3 | `trace.c`, `bake.py` | follows sun, sky and lamps until they have bounced themselves out (about 1.2 thousand million rays, ten minutes on two cores) |
| 4 | `encode.py` | `light/day`, `dusk` and `lamp` pictures, `light/corners.pack` and `light/house.json` |

Run them with `WORK=/some/folder`, after building the tracer:

    gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC -o $WORK/trace.so trace.c -lm
    node shapes.mjs $WORK && python3 bake.py && python3 encode.py

`python3 bake.py quick` gives a rough answer in a minute.

## When to run it again

Whenever a shape in `house.mjs`, `interiors.mjs` or `kitchen.mjs` is added, moved or cut differently. The page checks that every corner has its
light and refuses a house that doesn't match. A change of colour alone will still work, but the colour it throws on its neighbours will be the old one.

## What is measured and what is chosen

- Sun: the page's own two suns, one 30° up and one about to set. Its strength by day was already the page's.
- Lamps: found from the shapes. How bright each kind is was chosen by eye.
- Surfaces: timber, stone and concrete are pictures (Poly Haven, CC0), brought to about the brightness the real thing has.
- Glass lets everything through. Leaves let about a third of the sun by, a curtain the same.
- A finish chosen on the page changes its own colour. The light it throws on other things stays that of the finishes the house opens with.
