# Auckland fireworks: where to watch. Sources, sums and limits

`/auckland/fireworks/` is a **simulation** of New Year fireworks from the Sky Tower, drawn on the lab's 3D Auckland. It is
not the official show programme, and nobody who runs the real show has seen or checked it. The page gives no real date,
time, closure or access information; for those it points people to the organisers' official information. By default
the show is fired from the tower alone. Three harbour barges can be added from the list ("Add three imagined harbour
barges"); they are imagined, not part of the real show.

The show runs on a loop and can be scrubbed: every particle is alive when (t − birth) mod 300 s is within its life, so
the end of one run carries into the next countdown without a jump (`fireworks.mjs`, `uLoop`).

## What each part comes from

| What | Source | Licence |
|---|---|---|
| Ground heights | `auckland/live/data/ground-height.bin`: LINZ 8 m DEM via AWS Terrain Tiles, 32 m grid (see `../live/SOURCE.md`) | CC BY 4.0, Toitū Te Whenua LINZ; underlying data © Regional Software Holdings Ltd |
| Roofs, trees and towers in the central city (for line of sight) | `/landing/ov-h.bin`: LINZ Auckland Part 1 LiDAR 1 m DSM (2024), resampled to 4 m, 3.4 km square | CC BY 4.0, Auckland Council via LINZ |
| Ground photos (seen when a burst lights the city) | `/landing/ov-2k.webp`, `ct.webp`: Auckland Council 0.075 m aerial photos via LINZ | CC BY 4.0 |
| Building outlines and heights, street map for the lights, land and sea mask | OpenStreetMap via OpenFreeMap tiles, baked in `auckland/live/data/` | ODbL 1.0, © OpenStreetMap contributors |
| Sky Tower shape | `auckland/3d/skytower-parts.json` (OSM parts; heights unverified) | ODbL 1.0 |
| Wind and cloud | Open-Meteo forecast API through the lab's `/api/live/?feeds=weather&place=auckland` | CC BY 4.0, "Weather data by Open-Meteo.com". The key-less service is for non-commercial use. The page uses the live wind only when the answer carries a direction (`windFromDeg`); the feed on `main` does not yet ask Open-Meteo for it, so today the page says "typical, not live" and uses a south-westerly |
| Viewing spots | Ten public places, WGS84 coordinates in `spots.mjs` | our own list |
| Fireworks, smoke, sound | Made in code in the browser. No recordings, photos or third-party effects code | assembl |

On screen: the LINZ / Auckland Council CC BY 4.0 line is always visible. OpenStreetMap and Open-Meteo are credited in the
"Data sources" fold of the spots panel, because their licences ask for credit too. No Google tiles and no keys are used.

The look and the idea of "where it looks best" follow Re:Earth's Sumida River fireworks demo (Eukarya). Nothing was copied
from it: the demo page could not be fetched from the build machine, so its code and licence were never read.

**For Kate to decide:** Open-Meteo's key-less service is free for non-commercial use only. The lab is a free demonstration today, so the page uses it as the other lab pages do. If this page is ever used commercially (a paid product, a sponsor's event page), it needs a paid Open-Meteo plan or another wind source first. Until then nothing breaks if the feed is switched off: the page says so and uses the typical south-westerly.

## The sums

- **Distance** is the straight line from the viewer's eyes (ground + 1.7 m) to the tower's main pod (190 m up).
- **Sound delay** = distance ÷ 343 m/s (air at about 20 °C). In the page each lift, break and crackle is heard that much
  late from wherever you stand, quieter with distance (1/distance) and duller (a low-pass that falls with distance).
- **Line of sight** walks the ray from your eyes to points up the tower and checks it against the ground grid, every
  mapped building outline at its mapped height, and the LiDAR surface where it covers the ray. The first 25 m around you
  is skipped. The list says how much of the tower's top shows.
- **Wind** is the 10 m wind. Smoke and sparks drift with it scaled by 1.57 (power law, exponent 0.14, to about 250 m).
  If the feed cannot be reached, or gives no direction, the page says "typical, not live" and uses a typical Auckland
  south-westerly, 15 km/h.
- **Smoke** is a rule of thumb: each burst leaves a puff that travels downwind, widens and thins; it counts against a
  spot while it sits across that spot's sight line. The same rule dims the fireworks in 3D when you stand downwind.
- **"How good from here" (0–100)** = view × (0.5 × distance + 0.35 × clear of smoke + 0.15 × height). View is the share
  of the tower between 180 m and its tip that you can see. Distance is best between 0.8 and 3 km. It is our rule of
  thumb, not a measurement, and it knows nothing about crowds, road closures, trees or where you may legally stand. The
  page says so under the list, and makes no claim about safety or crowds at any spot.

## Limits, said plainly

- The 32 m ground grid rounds off summits and cliffs: Maungawhau reads about 186 m here against 196 m surveyed, and
  Takaparawhau's cliff top reads low. Outside the central 3.4 km there is no LiDAR, so trees and small buildings near a
  spot are not in the sight-line check.
- OSM building heights are mapped heights or a 5 m default, not surveyed. The Queens Wharf spot is the open north end of
  the wharf, about 1.1 km from the tower. From there a downtown tower about 710 m along the sight line (144 m in the LiDAR
  grid) hides the tower below about 220 m; the crown, the mast and the upper shots show. A few steps along the wharf can
  change it.
- Shell sizes, colours and timings are plausible, not taken from any real firing plan. Sound is synthesised.
- Cloud cover from the feed thins the stars; rain is not drawn.
- Checked in headless Chromium (1400×900) and headless WebKit as an iPhone 15, both with software rendering. Not yet
  checked on a real GPU or a real phone; software rendering cannot show smoothness, so frame budgets are given instead
  (desktop about 57 to 70 draw calls and 2.2 million triangles a frame, mostly the city drawn twice for the harbour
  mirror; phone settings about 66 draw calls and 0.6 million triangles).

## The black frame of round 2 (PR #460 and #461), and the rule that came out of it

Those rounds drew burst stars as streak quads whose fragment shader took `pow(1.0 - vUV.x, 1.65)`. The scene is drawn
into a 4× multisampled half-float buffer, and with multisampling a varying is extrapolated past the edge of a triangle,
so `vUV.x` arrives a hair above 1 on edge pixels. `pow()` of a negative number is NaN. About 1,500 NaN pixels a frame
survived additive blending (measured by reading the buffer back), and the bloom pass blurred them across every mip and
the whole frame: black, including the city, while the HTML panels drew normally. Clamping the varying removed every NaN
and the frame came back. In this version every value a shader feeds to `pow()` or `smoothstep()` is clamped first, and
the post chain zeroes any NaN or infinite pixel before the bloom, so one bad pixel can never black out the picture.

## Checks

`node --test tests/live/auckland-fireworks.test.mjs`. For stills: `?still=<seconds>&spot=<id>&ui=0`, `?list=1`,
`?wind=<from°>,<km/h>` (labelled "set for checking"), `?barges=1`, `?quality=low`,
`?cam=<yaw>,<dist>,<camH>,<up>,<fov>` for the harbour view. `window.__fwStats()` gives draw calls, triangles and the
camera. Reduced motion shows the poster still and the list, with a button for the moving show.
