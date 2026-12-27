# How the beach in Waitematā tides was made

The page draws Cheltenham Beach from measured heights and photographs. These are the scripts that turned them into the small files in
`waitemata-tides/bay/data` and `waitemata-tides/bay/sky`. They ran in `/tmp/bay` on one machine, so check the paths first. They are kept so
anyone can see where a number came from, and do it again when LINZ surveys the beach again.

| Step | Script | Makes |
| --- | --- | --- |
| 1 | `old.mjs` | the 1 m heights of LINZ's Auckland North survey, 2016 to 2018 (`auckland/auckland-north_2016-2018/dem_1m`) |
| 2 | `beach.py`, with `frame.py` and `flood.c` | `beach.bin`: heights above chart datum, turned to face Rangitoto, and how deep water lies in each hollow |
| 3 | `photo.mjs`, `flat.py`, `flat2.py` | `flat.webp` and `near.webp`: the colour of the sand, from LINZ's aerial photos |
| 4 | `wide.mjs`, `mosaic.mjs`, `strip.c`, `strip.py` | `land.webp`, `land-n.webp`: Rangitoto, Motutapu, Waiheke and Coromandel as seen from the beach, found by walking out along each bearing |
| 5 | `sky.py` | `sky/*.webp`, `sky/*.bin`: three photographed skies, light and cloud kept apart |
| 6 | `scan.py` | `wet.webp`, `dry.webp`, `rippled.webp`: how real sand leans and shades close to |
| 7 | `stars.py` | `sky/stars.bin`: the stars you can see without help. None is named on the page |
| 8 | `boat.py` | `boat.bin`: the homepage's boat, made light |

## The height of the sea

The tide tables count from Auckland chart datum. The survey counts from NZVD2016. LINZ gives chart datum as 5.233 m below benchmark DD1N
at Captain Cook Wharf ([standard port datums](https://www.linz.govt.nz/guidance/marine-information/tide-prediction-guidance/standard-port-datum-descriptions)), and DD1N
as 3.137 m above NZVD2016. So a height above chart datum is the survey's height plus 2.096 m. The survey itself agrees: the sea it saw stood
0.17 m above chart datum, a spring low.

Below the lowest water the survey saw only the sea, so the bed there is our guess, carried on down at the slope the beach leaves with.

## Sources

- Heights: Auckland North LiDAR 1 m DEM (2016-2018), flown by Aerial Surveys, licensed by Auckland Council; and New Zealand LiDAR 1 m DSM for the
  land across the water. Sourced from LINZ, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), read from the open bucket `nz-elevation`.
- Photos: Auckland 0.075 m Urban Aerial Photos (2015-2016) and (2017) for the sand, (2024-2025) for Rangitoto. Licensed by Auckland Council and,
  for 2017, AAM NZ. Sourced from LINZ, CC BY 4.0, read from the open bucket `nz-imagery`.
- Skies and close-up sand: [Poly Haven](https://polyhaven.com/), CC0. `kloofendal_48d_partly_cloudy_puresky`, `kloppenheim_06_puresky`, `belfast_sunset_puresky`,
  `damp_beach_sand_02`, `sand_03`, `aerial_beach_01`.
- Stars: Yale Bright Star Catalogue, 5th edition, public domain.
