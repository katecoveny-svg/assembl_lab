# Auckland live: sources, licences and limits

`/auckland/live/` shows Auckland's buses, trains and ferries on a 3D city. What each part comes from:

| What | Source | Licence | How fresh |
|---|---|---|---|
| Vehicle positions | Auckland Transport realtime vehicle locations, through Assembl’s same-origin Cloudflare Worker at `/api/auckland-positions` (the AT key stays server-side) | Contains Auckland Transport data, CC BY 4.0 | Live when actual fixes are recent; the page reads a shared snapshot every 15 s, Cloudflare polls AT once per minute |
| Late, on time, alerts, next arrivals | AT realtime trip updates, alerts and GTFS timetable. The legacy adapter is kept in `supabase/functions/at-live` as a reference; Auckland Live no longer calls it. | Same | Unavailable in the positions-first cutover; verify the replacement separately before enabling. |
| Routes, stops, route lines (`data/routes.json`, `stops.json`, `shapes.json`) | AT GTFS static, https://gtfs.at.govt.nz/gtfs.zip, baked by `tools/transit/bake-at.mjs` | CC BY 4.0 (https://at.govt.nz/about-us/at-data-sources/general-transit-feed-specification) | Timetable 12 Nov 2026 to 7 Feb 2027; rebake when AT publishes a new file |
| Streets near a chosen stop | [LINZ NZ Addresses: Roads, layer 123110](https://data.linz.govt.nz/layer/123110-nz-addresses-roads/), queried near that published stop | CC BY 4.0 | Queried on selection; street names are context, not directions or ETA. |
| Ground heights (`data/ground-height.bin`) | AWS Terrain Tiles (Terrarium, zoom 13, about 15 m), whose New Zealand source is the LINZ 8 m DEM; baked by `tools/transit/bake-ground.mjs` on the lab's LINZ terrain box | CC BY 4.0, Toitū Te Whenua LINZ; underlying data © Regional Software Holdings Ltd | Static |
| Ground colours, water, street lights (`data/ground-colour.webp`, `ground-lights.webp`) | OpenStreetMap via OpenFreeMap vector tiles (zoom 14), painted by `tools/transit/paint-ground.py` | ODbL 1.0, © OpenStreetMap contributors; tiles © OpenMapTiles | Static |
| Waterfront ground photography (`data/waterfront-aerial.webp`) | [Auckland 0.075 m Urban Aerial Photos (2024–2025)](https://data.linz.govt.nz/layer/121852-auckland-0075m-urban-aerial-photos-index-tiles-2024-2025/); six RGB COGs from [New Zealand Imagery](https://registry.opendata.aws/nz-imagery/) | Licensed by Auckland Council for re-use under CC BY 4.0; imagery captured by Aerial Surveys Ltd | Static; survey capture range Feb 2024 to Mar 2025. Accessed 25 Nov 2026. See bounds below. |
| Buildings (`data/buildings.bin`) | The same tiles' building outlines and `render_height` | ODbL 1.0 | Static |
| Harbour Bridge and Sky Tower models (`data/landmarks/*.glb`) | Simplified models built in code for Kate Hudson's "Auckland Live Landmarks" prototype (3 Dec 2026), published here with her confirmation; placed on OSM positions (see "Landmark models" below) | Models: assembl's own. Positions: ODbL 1.0, © OpenStreetMap contributors | Static |
| Sky Tower fallback | `auckland/3d/skytower-parts.json` (OSM parts, heights unverified), drawn only if the model cannot load | ODbL 1.0 | Static |
| Weather chip, cloud in the sky | Open-Meteo via the lab's `/api/live/?feeds=weather` (modelled) | Open-Meteo free tier, non-commercial | Hourly |
| Sun position | Computed in the browser (NOAA formula) for the real time in Auckland | n/a | Live; `?time=HH:MM` sets it for checking, and the page says so |

## Limits, said plainly

- **Delays are never guessed.** A vehicle is grey ("delay not known") unless a fresh AT trip update gives its delay. "On time" is our display band (up to 1 min early or 5 min late), not AT's punctuality measure.
- **Speed units.** AT's feed mixes units: whole numbers (buses) read as km/h, fractions (trains, ferries) as m/s. That is our reading of the data on 23 Nov 2026; the page says "about".
- **Without at-live**, a stop shows vehicles out on its routes by straight-line distance. It is not an arrival time, and the page says so.
- **The 3D area** is the lab's LINZ box (central isthmus, about 21 × 19 km). Vehicles outside it are listed, not drawn.
- **Vehicles** are built in code at typical sizes (12 m bus, three-car 72 m train, 34 m catamaran). No operator liveries or logos.
- **Buildings** use OSM height or levels where mapped, otherwise a 5 m default; courtyards are filled. Low buildings are drawn only within 2.5 km of the city centre, with phones additionally retaining the low buildings immediately around the downtown wharves.
- **Ground** colour is about 5 m a pixel and heights 32 m apart: fine from the air, soft at street level. The water shader varies wave direction, shoreline tint and reflections for presentation only; it does not model tidal depth or safety conditions. The Harbour Bridge is a model (below); a bus reported on its footprint is drawn on the model's roadway. Other bridges are not modelled; a vehicle over water stays at the ground line.
- `data/sample-positions.json` is a saved copy of a real `bus-positions` answer (23 Nov 2026, 1:10 pm). The page uses it only if the live feed cannot be reached, and labels it "saved sample, not live".

## Waterfront inset

Six EPSG:2193 RGB source tiles (BA32_1000_3503, 3504, 3505, 3603, 3604, 3605) are cropped, downsampled and feathered onto the existing terrain. NZTM bounds: E 1756960–1758400 and N 5920080–5921520. The initial export is 1536 × 1536 (about 0.94 m per pixel). A desktop camera below 620 m range around the waterfront can request a same-extent 3072 × 3072 (about 0.47 m per pixel) WebP; phones and reported constrained connections stay with the lighter map. Rebuild the close-up with `python tools/transit/bake-waterfront-aerial.py`. Neither imagery tier is a façade survey. The STAC items give the survey range, not individual flight dates. Neither vessel shapes visible in the archival photos nor the illustrative buildings are live. The Ferry Building shading references [Heritage New Zealand Listing 102](https://www.heritage.org.nz/list-details/102/Listing) and [Engineering New Zealand](https://www.engineeringnz.org/programmes/heritage/engineering-heritage-records/buildings/auckland-ferry-terminal-building/); no reference-photo pixels are reused on its façades.

## Rebuild

```
curl -sSL -o /tmp/gtfs.zip https://gtfs.at.govt.nz/gtfs.zip && unzip -o /tmp/gtfs.zip -d /tmp/at-gtfs
node tools/transit/bake-at.mjs /tmp/at-gtfs
node tools/transit/bake-ground.mjs /tmp/assembl-tiles && python3 tools/transit/paint-ground.py /tmp/assembl-tiles/ground-draw.json
```

## Optional camera flight

“Fly in” is an optional, cancellable camera move from the current map angle to a composed waterfront view. After choosing a mapped stop or ferry terminal, “Fly to stop” starts at the Waitematā Harbour view and moves to that target. When directly selecting a ferry with a fresh live fix inside the map, “Fly to ferry” aims at the position AT reported when you start the flight. Saved or stale ferry positions never offer this live-ferry flight. It does not move a vehicle marker, change the transit selection, simulate data or change the time of day. Chrome’s mobile view uses the same approach with a shorter duration; reduce-motion moves straight to the destination. The separate camera channels and log-distance approach were inspired by [Makio64’s Cinematic Zoom](https://github.com/Makio64/threejs-cinematic-world-zoom); the local implementation uses a minimal MIT-licensed easing extract from upstream commit [3db19b7](https://github.com/Makio64/threejs-cinematic-world-zoom/blob/3db19b77933ead8241b1fcaf31a5576670f631f3/src/camera/easing.js) (David Ronai, 2026; [full MIT notice](licenses/cinematic-world-zoom-MIT.txt)). It does not import Google tiles, Cesium or the token workflow. The closer view retains approximate building façades and terrain, not a textured scan.

## Ferry Building model

The downtown Ferry Building’s original handcrafted mesh is positioned on the existing mapped OSM long block and tower footprints (ODbL 1.0). [Heritage New Zealand Listing 102](https://www.heritage.org.nz/list-details/102/Listing) and [Engineering New Zealand](https://www.engineeringnz.org/programmes/heritage/engineering-heritage-records/buildings/auckland-ferry-terminal-building/) ground the architecture and materials. Façades, roof profile and clock are approximate, not a measured scan. The time on the model clock is decorative, not a live clock. The small repeating brick and terracotta textures are cropped, mirror-seamed, colour-adjusted and rescaled from [Auckland Ferry Terminal from Harbour, 17 March 2006](https://commons.wikimedia.org/wiki/File:Auckland_Ferry_Terminal_from_Harbour.jpg) by Alexander Klink, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). [Paora’s 12 December 2025 photo](https://commons.wikimedia.org/wiki/File:Auckland_Ferry_Building_PA02.jpg), CC0, was used only as a visual reference. No city-wide 3D scan was used.

Height check: Auckland Part 1 1 m DSM (2024), NZTM 2000 EPSG:2193, NZVD2016 vertical; [registry object](https://nz-elevation.s3.ap-southeast-2.amazonaws.com/auckland/auckland-part-1_2024/dsm_1m/2193/BA32_10000_0401.tiff), accessed 25 Nov 2026. Sourced from the LINZ Data Service and licensed by Auckland Council for re-use under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), per [LINZ attribution guidance](https://www.linz.govt.nz/products-services/data/licensing-and-using-data/attributing-elevation-or-aerial-imagery-data). Samples in the OSM-aligned local frame: pavement ~3.1 m, eave band ~24.9 m, ridge band ~27.6 m, upper tower ~48.8 m (1 m cells, rounded). Only these summary dimensions inform the mesh; no raster duplicated here. DSM does not provide wall profiles, overhangs or glazing. Keep the RSHL notice above for the separate regional base DEM.

## Landmark models (Dec 2026)

The Auckland Harbour Bridge and the Sky Tower in the open-data city are simplified 3D models, not photographs, scans or
surveys. They come from Kate Hudson's Gemini-built prototype "Auckland Live Landmarks" (3 Dec 2026), which she confirmed is
hers to publish. Its three embedded GLBs were made by code (generator `assembl-auckland-landmark-builder`): flat colours with
baked vertex-colour shading, no textures, no photographs and no third-party meshes. They are re-packed here with
`gltf-transform meshopt` (EXT_meshopt_compression, decoded by the vendored `meshopt_decoder.module.js`); geometry unchanged.

| Model | Size in the model | Placement | Draw cost |
|---|---|---|---|
| Harbour Bridge (`auckland-harbour-bridge.glb`, 287 KB) | 1,020 m long, 34.5 m wide; roadway 43.75 m above the harbour at mid-span; piers either side of a 244 m navigation span; truss top 66 m | Axis fitted to the 42 nodes of the OSM motorway ways tagged `bridge=yes` (77452175, 77452184, 623894433, 1278461702–1278463579). That mapped run is 1,100 m including the abutments; the 1,020 m model is centred on it, so each end may sit up to about 40 m off. Checked top-down: both ends land on the St Marys Bay and Northcote Point headlands of the page's own LINZ/OSM ground | 6 meshes, 11,140 triangles |
| Sky Tower (`sky-tower.glb`, 110 KB) | 328 m to the mast tip; 12 m shaft; pod about 180–230 m | Centre of the mapped OSM Sky Tower parts (relation 19745928), on the mapped ground (27.6 m). The OSM tower extrusions are left out of the building mesh so the tower is drawn once | 6 meshes, 4,008 triangles |

Published figures used as the check: bridge 1,020 m long, 243.8 m main span, about 43 m clearance at high water; Sky Tower
328 m. The models' girders, clip-on boxes, piers, pod and mast are approximate and symmetric; they are not engineering
drawings. When Google Photorealistic 3D Tiles are drawn, the models are hidden (Google's photo city has the real ones), and
the credit's "3D models, not photographs" note hides with them. The old box-segment bridge (about 100 draw calls, aligned
due north) was removed; the model is 6 draw calls and follows the mapped alignment.

Left out of the prototype: its Commercial Bay tower (good model, but the mapped OSM building already stands there, and the
prototype placed it by eye, not on the footprint), its box Ferry Building (the page's existing Ferry Building model is more
detailed and sits about 4 m from the OSM footprint centroid, way 23904427), its CBD box massing, cone headlands and tide
panel (placeholders or illustrative only).

## Next visual pass: Quay Street, not the entire city

The photographs and glazing in this branch do not replace building geometry. Start behind the Ferry Building with a small crop of [LINZ Auckland Part 1 1 m DSM, 121992](https://data.linz.govt.nz/layer/121992-auckland-part-1-lidar-1m-dsm-2024/) and the matching [bare-earth DEM, 121990](https://data.linz.govt.nz/layer/121990-auckland-part-1-lidar-1m-dem-2024/). Use the survey tile index linked by LINZ and their required elevation attribution. Both use NZTM2000 (EPSG:2193) and NZVD2016. Check raster dates and no-data beside wharves before baking. Use the existing registered outlines, erode the edge before sampling roof cells, compare upper and lower roof quantiles and reject vegetation or acquisition artefacts rather than snapping a whole block to its tallest point. Preserve the Ferry Building mesh and AT vehicle positions, arrival logic and camera paths. For plausible façades, use properly licensed street-level references; a DSM measures surface heights, not windows or wall materials. Compare matching Harbour and Ferry Building cameras, then check phone-sized Chrome and actual iOS Safari before promoting.

## Passenger demo

Nearby stops asks the browser for location only on a button press. Distance is calculated on the device from the same baked AT stops; it is not walking distance. Saved stops use this browser's storage, not an account or server. A stop board rechecks its timetable while visible and keeps isolated lookup failures separate from network-wide vehicle and delay status. Schedule-only rows are distinct from estimates derived from the latest reported trip delay. The School buses link opens AT's own timetable: the public route snapshot used by this map does not include dedicated route 418, so the map does not label or invent a vehicle for it.

Entering a bus route can offer Follow a bus when a matching AT position is recent and inside the 3D coverage area. The camera frames the selected bus or ferry from a three-quarter angle when the feed includes a bearing. Near the selected vehicle the renderer adds glazing and interior geometry. For a bus, its model represents a typical low-floor bus and does not identify AT's actual bus make, livery or registration. Today's motion is interpolation between reported positions, not continuous GPS. No follow shortcut is offered for stale or saved-sample positions.

The follow camera's single near-detail bus borrows low-floor proportions and panel placement from [AT's bus design guide](https://at.govt.nz/media/pkrnwgiy/auckland-transport-bus-services-design-guide.pdf), pp. 11–12 and 36, without copying logos, graphics, photographs or a specific operator livery. Front and rear LED-style displays show the route code from the static feed, not the unconfirmed destination or physical display. In AT demo mode the route panel offers route 70, CityLink (CTY) and 75 as alternatives; counts are based on fresh, in-coverage fixes and distinguish the small downtown detail area.
The close-up camera checks the local mapped building footprints before choosing its angle, with a higher fallback for a fix falling inside a mapped footprint. It does not shift positions to make the scene look better. On small screens the results sheet collapses after following, so the 3D view stays visible; “Show results” brings it back.

Route and stop links open independently of weather, trip updates, and the planned route-line file. “Follow a bus” becomes available only when a fresh recorded position arrives. A direct vehicle link waits for that position check and cannot override a newer passenger selection. The route line is the planned path from the static timetable, not a detour trace; live fixes are drawn where reported.

**School services:** 413 uses the separately published [AT school timetable](https://at.govt.nz/bus-train-ferry/timetables/school-bus-timetables?route=S413-202-st-heliers-to-baradene-college&school=baradene-college). The public GTFS archive did not include that service when checked on 27 November 2026 (NZDT); the live endpoint did report its exact ID, S413-202. The app does not infer its schedule from live positions or draw a route line without geometry. Uncatalogued school IDs matching AT's S-number-agency format are discoverable when observed in the positions feed; no destinations are guessed. A searchable vehicle ID is the identifier the AT feed publishes, not a claim about the printed fleet number (not provided by this endpoint).


### Auckland Live Lab cover

The Lab ferry cover is a cropped browser capture from Auckland Live on 27 November 2026 NZDT. Auckland Transport reported vehicle 512000532 on the MTIA route five seconds before the captured detail view. The hull and interior are original representative geometry drawn by assembl. The picture records one report. Open the tool for current positions.

Contains Auckland Transport data, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). City and harbour geography uses [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), LINZ terrain and Auckland Council aerial imagery credited above. The distant Ferry Building includes the façade texture adapted from [Alexander Klink’s harbour photograph](https://commons.wikimedia.org/wiki/File:Auckland_Ferry_Terminal_from_Harbour.jpg), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).

## LiDAR look and Google 3D tiles (Dec 2026)

- The opening LiDAR look is drawn from the same ground and building meshes as the city (random points on their
  surfaces). It is a style, not a separate laser survey; nothing extra is downloaded.
- Google Photorealistic 3D Tiles are optional and only switch on when the site owner has put `GOOGLE_MAPS_API_KEY` in
  Cloudflare. The page never asks for or stores a key. See `GOOGLE-TILES.md`.

## Round 2 (Dec 2026): wider photos, real LiDAR, no Esri

- **Wider ground photos:** the ground and roofs now drape two more layers from the lab's LiDAR flight (`/landing/ov-2k.webp`, 3.4 km
  square at 1.66 m/px; `/landing/ct.webp`, city centre 1.25 km at 0.61 m/px), baked from the same Auckland Council 0.075 m
  aerial photos via LINZ (CC BY 4.0). Walls take a muted tone from their own roof in the photo. Outside those 3.4 km the
  ground is still OSM colour.
- **LiDAR look:** the intro points are now the real LINZ Auckland Part 1 2024 LiDAR surface heights (`/landing/ov-h.bin`,
  4 m cells; `/landing/ct-h.bin`, 2 m cells), CC BY 4.0, not points sampled from our meshes.
- **LINZ Basemaps** was considered for wider tiles: its XYZ service returned 400 without a key, and developer keys are
  issued by email (basemaps@linz.govt.nz). Not used; no key in the page.
- **Esri World Imagery removed** from close-up suburb detail. It was drawn without the attribution and ArcGIS account its
  terms require. Close-ups now use only the LINZ / Auckland Council layers above.
- **Google logo:** `img/google-maps-logo.svg` is Google's own "Google Maps logo with light outline" from the Map Tiles
  attribution assets zip, unaltered, shown at 18 px with the required clear space only while Google tiles are drawn.

### Harbour Tour launch

The route from Waitematā Harbour to the skyline and Ferry Building uses the existing open-data city and existing camera viewpoints. It is a designed camera tour, not a scheduled ferry journey. It is optional and cancellable, and reduces to the waterfront still camera when reduced-motion is requested. If 3D cannot start, the list uses the licensed Auckland Council waterfront aerial above, not a static export of Google tiles; the image is visibly credited. Google 3D is opt-in, subject to the existing Google attribution and caching restrictions.

The browser normally checks the shared positions snapshot after 15 seconds; only the scheduled Cloudflare Worker calls AT (once per minute). See [the positions runbook](../../workers/auckland-transit/README.md). Arrivals, delays and alerts are disabled separately until their replacement is verified. Unsuccessful checks back off to 30 seconds, then 60 seconds and 120 seconds, with no position polling while the tab is hidden. Unreachable proxy endpoints do not establish whether AT itself is down. The product distinguishes fresh fixes, last received fixes, the dated saved AT example, and absence of fixes. Tile scenery and the status of the transit feeds are separate.
