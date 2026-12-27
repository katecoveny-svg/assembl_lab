# How central Auckland in "Tāmaki Makaurau from the air" was made

The page draws 4.3 by 4 km of the city from a laser survey, aerial photographs and a map. These are the scripts that turned them into the small
files in `tamaki-from-the-air/city/data` and `tamaki-from-the-air/city/sky`. They ran in `/tmp/city` on one machine with two processors, so check
the paths first. They are kept so anyone can see where a number came from, and do it again when Auckland is next surveyed.

The block runs east from 1755520 and south from 5921960 (NZTM2000). Heights are metres above NZVD2016. On the page x is east of 1757500, z is
south of 5920300, and the sea stands at -0.55 m.

| Step | Script | Makes |
| --- | --- | --- |
| 1 | `ras.c`, `vox.c`, `grids.py`, `fill.py`, `prep.py` | 220 million laser returns sorted into half metre cells: ground, highest, lowest, plants, buildings, strength |
| 2 | `photo.py` | LINZ's aerial photographs, three summers, laid over the same cells |
| 3 | `sunfit.c`, `albedo.py`, `albedo2.py` | where the sun stood in each photograph, and the ground with those shadows taken out |
| 4 | `feet.py`, `ids.py`, `seg.c`, `mesh.py` | about 10,800 building outlines, each split into roofs at the heights the laser found |
| 5 | `land.py`, `float.py`, `boats.py` | the shoreline and wharves, and 1,844 boats: where each lies, how long, how wide, which way it points |
| 6 | `more.py`, `extras.py`, `towers.py` | bridges, ships, stacked containers and pontoons; 812 taller buildings squared up floor by floor where the laser went through their glass |
| 7 | `pack2.py`, `lay.mjs`, `vis2.c`, `fillvis.py`, `remake.sh` | `town.bin`, and `light.bin`: how much sky every corner of every building can see |
| 8 | `tin.py`, `quay.py` | `quay.bin`: the ground, cut along the shore |
| 9 | `crowns.py`, `fine.py`, `trees.py`, `trunks.py` | `trees.bin`, `trees-s.bin`, `trunks.bin`: every crown as clumps of leaves, finer round the last tree |
| 10 | `skin.py`, `near.py`, `lawn.py` | `city.avif`, `viaduct.avif`, `lawn.avif`: the ground's own colour |
| 11 | `wide.py`, `round.py` | `suburbs.avif`, `hills.avif`, `round.bin`: everything past the edge, out to the ranges |
| 12 | `marks.mjs` | `marks.bin`: the lab's own simplified Sky Tower and Harbour Bridge |
| 13 | `streets.py` | `lamps.avif`: street lamps spaced along the real roads. Where each lamp stands on its road is ours |
| 14 | `citysky.py` (and `sky.py`) | `sky/*`: three photographed skies, each laid out with its own sun in the middle, light and cloud kept apart |

`stills.mjs` draws the page's stills and share picture from the finished scene.

## What is measured and what is ours

Measured: the height and shape of the ground, roofs, trees, wharves and boats, where the shore runs, and the colour of the ground. Worked out:
the sun, its shadows, and the hours of sun at a spot, from the measured heights and the date. Ours: windows, wall colours, hull shapes, trunks,
flowers, lamps, clouds, and the light at night. A building's height is its tallest roof above the ground at its foot.

## Sources

- Laser survey: Auckland Part 1 LiDAR (2024), flown by Woolpert between 30 April and 27 June 2024 for Regional Software Holdings Limited.
  Sourced from Toitū Te Whenua LINZ and [OpenTopography](https://doi.org/10.5069/G9HH6H8T), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Photographs: Auckland 0.075 m Urban Aerial Photos (2024-2025), (2017) and (2015-2016). Licensed by Auckland Council and, for 2017, AAM NZ.
  Sourced from LINZ, CC BY 4.0, read from the open bucket `nz-imagery`.
- Beyond the survey: New Zealand LiDAR 1 m DSM, LINZ, CC BY 4.0. New Zealand 10 m Satellite Imagery (2024-2025), produced by the European Space
  Agency, licensed by Planet, sourced from LINZ, CC BY 4.0.
- Outlines, names and roads: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL, by way of OpenFreeMap.
- Skies: [Poly Haven](https://polyhaven.com/), CC0. `kloofendal_48d_partly_cloudy_puresky`, `kloppenheim_06_puresky`, `belfast_sunset_puresky`.
