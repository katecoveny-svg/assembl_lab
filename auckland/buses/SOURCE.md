# Buses, trains and ferries: sources, licences and limits

`/auckland/buses/` shows every Auckland bus, train and ferry where the timetable has it at the time on the clock, in the lab's own 3D city.
**It is the timetable, not a live feed**, and the page says so.

| What | Source | Licence | How fresh |
|---|---|---|---|
| When and where everything runs (`data/day.bin`) | Auckland Transport's GTFS timetable, https://gtfs.at.govt.nz/gtfs.zip, baked by `tools/transit/bake_day.py` | Contains Auckland Transport data, CC BY 4.0 (https://at.govt.nz/about-us/at-data-sources/general-transit-feed-specification) | 10 Dec 2026 to 28 Mar 2027. Bake it again when AT publishes a new file |
| The city: ground, buildings, trees, water, boats, sky | `tamaki-from-the-air/city/` (see `LICENSES.txt` there) | CC BY 4.0, ODbL, CC0 | 2024 survey |
| Harbour Bridge deck height | `auckland/live/landmarks-data.mjs` | see `auckland/live/SOURCE.md` | Static |
| Vehicles | `auckland/live/vehicles.js`: built in code at typical sizes, no liveries or logos | assembl's own | Static |

## How a vehicle is placed

- A trip leaves and arrives at each stop at the timetable's minute. Between two stops it pulls away, runs and slows, so the distance in between is worked out, not measured.
- It follows the timetable’s own line for its route (`shapes.txt`), simplified to about a metre in the city and a little more further out, on the left of the road. In the detailed city block the line sits on the laser survey's ground; on the Harbour Bridge it sits on the deck.
- Times run past midnight, as they do in the timetable. The page's day goes from 4:30 am to 2 am.
- Real services can be early, late, moved or cancelled. None of that is here.
- Past the last date in the file, the page uses the same weekday from the timetable it has and shows that date in the corner of the day.

## What is ours

The colour of the lines, how long they trail (80 seconds, longer when the day is playing fast), the vehicles' size from far off (up to about three times, so they can be seen), windows on the buildings and the clouds.

## Make it again

```
curl -sSL -o /tmp/gtfs.zip https://gtfs.at.govt.nz/gtfs.zip
python3 -I tools/transit/bake_day.py /tmp/gtfs.zip auckland/buses/data
NODE_PATH=<somewhere with esbuild, three 0.188 and delaunator> node tools/transit/build-buses.mjs
node --test tests/live/auckland-buses.test.mjs
```

`page.js` loads `scene.min.js` and `data/day.bin` with a `?v=` number: put it up by one whenever either changes.

## Live positions, later

AT's realtime feed needs a key (`AT_API_KEY`, set in Cloudflare). With it, `/api/auckland-positions` gives each vehicle's trip, which is made of the shape and start time that `day.bin` also has, so a live position could move the same vehicle.
