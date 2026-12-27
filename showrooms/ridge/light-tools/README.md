# How the light, the bay and the leaves of the Ridge House were made

The page does not work out its own light. It was followed ahead of time through these exact shapes, and the page looks it up. The sun on the
garden and its shadows, the wind, the waves and every reflection are drawn live.

## The light

| Step | Script | Makes |
| --- | --- | --- |
| 1 | `shapes.mjs` | opens the page in Chrome and writes down every shape in the house and the garden, and what can be seen in every direction from in front and behind, by day and at dusk |
| 2 | `house.py`, `lamps.py`, `around.py` | the house as the tracer needs it: its colours, a place in one picture for every flat face, and every lamp found from its shape |
| 3 | `trace.c`, `bake.py` | follows sun, sky and lamps until they have bounced themselves out (about 1.2 thousand million rays, ten minutes on two cores) |
| 4 | `encode.py` | `light/day`, `dusk` and `lamp` pictures, `light/corners.pack` and `light/house.json` |
| 5 | `garden.py` | `light/air.pack`: the light in the garden, a cell of air at a time, through the leaves, off the ground and out of the lit rooms |

Run them with `WORK=/some/folder`, after building the tracer:

    gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC -o $WORK/trace.so trace.c -lm
    node shapes.mjs $WORK && python3 bake.py && python3 encode.py && python3 garden.py

`quick` after the last three gives a rough answer in two minutes. Then raise `KEY` in `light.mjs`, `heavens.mjs` and `air.mjs`, and the same key in
`index.html`.

### When to run it again

Whenever a shape in `house.mjs`, `interiors.mjs` or `kitchen.mjs` is added, moved or cut differently. The page checks that every corner has its
light and refuses a house that doesn't match. Planting can change without it, but the shade under it will be the old planting's. A change of
colour alone will still work, but the colour it throws on its neighbours will be the old one.

### What is measured and what is chosen

- Suns: the page's own two (`SUNS` in `heavens.mjs`), one 33 degrees up and one about to set.
- Lamps: found from the shapes. How bright each kind is was chosen by eye.
- Surfaces: timber, stone and concrete are pictures (Poly Haven, CC0), brought to about the brightness the real thing has. So are the leaves.
- Glass lets everything through. A leaf lets some light by, a curtain about a third.
- A finish chosen on the page changes its own colour. The light it throws on other things stays that of the finishes the house opens with.

## The land across the water

`coast/`: Te Matuku Bay on Waiheke, and the channel behind, painted from LINZ's measured surface and aerial photos as they look from one spot on
a ridge there. Every point knows how far off it is, so near headlands slide across far ones as you walk. The ridge the house stands on is imagined.
`photo.mjs` fetches the photos, `wide.mjs` in `waitemata-tides-tools/bay` the heights, `coast.c` and `coast.py` paint the strip, `sky.py` lays out the skies.

## The leaves

`planting/`: `flora.py` sets scanned leaves at the ends of real twigs in Blender and photographs each spray flat, once for its colour and once for
which way every leaf faces. `pack.py` brings the greens to what the plants send back in daylight and writes `../planting/`.

## Where things came from

| What | Source | Licence |
| --- | --- | --- |
| Heights | Toitū Te Whenua LINZ: New Zealand LiDAR 1 m surface model (`nz-elevation`, `new-zealand/dsm_1m`), read at 1, 4 and 16 m | CC BY 4.0 |
| Aerial photos | Auckland 0.5 m Rural Aerial Photos (2010-2012), `nz-imagery`: made by New Zealand Aerial Mapping, licensed by Auckland Council, hosted by LINZ | CC BY 4.0 |
| Skies | Poly Haven: `kloofendal_48d_partly_cloudy_puresky`, `industrial_sunset_02_puresky` | CC0 |
| Leaves | Poly Haven: `island_tree_02`, `fern_02`. Mānuka, tussock and the flowers are modelled | CC0 |
