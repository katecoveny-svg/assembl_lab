# Solar roof: how the opening scene was made

The page (`/roof-solar/`) shows a real roof from above with panels on it, and a sun to drag along its real path. The sums are the ones it always had
(`roof-solar/plan.mjs`, `pv.mjs`, `roof.mjs`, `irradiance.mjs`). `roof-solar/scene/` draws the place live (three.js r187, WebGPU with a WebGL 2 fallback), from shapes
worked out in a worker (`work.mjs`, `shapes.mjs`). Type an address and all of it is read from LINZ and NASA there and then.

It opens on one example, the boating club at Narrow Neck in Devonport. What that needs is in `roof-solar/light/`, made beforehand by the scripts here. They were
written for one machine, so check the paths at the top of each before running, in this order:

| Script | What it does | Makes |
| --- | --- | --- |
| `home.mjs` | reads the example with the page's own reader | `home.json` |
| `photos.py` (`linz.py`) | fetches LINZ's photograph at three sizes | working pictures |
| `plants.py` | marks which tall things are plants, by their colour in the photograph | `plants` in `home.json` |
| `things.mjs` | lists the cars and boats that were there, with the deck, and a few boats out sailing | `things.json` |
| `erase.py` | takes the flat cars, boats and people out of the photograph | working pictures |
| `delight.py` | takes the photograph's own shadows out, using the laser heights | `near.webp`, `close.webp`, `far.webp`, `crowns.webp` |
| `tones.py` | finds the colour of each roof near by | `tones` in `home.json` |
| `wide.py` | reads the islands across the channel | `isles.webp`, `land.json` |
| `woods.py` | the bare ground and the trees out to 640 m | `tops.webp`, `woods.bin` |
| `houses.mjs`, `houses.py` | the houses out to 640 m, under simple roofs | `houses.bin` |

The page's script: bundle `roof-solar/scene/main.js` with `vite.config.mjs`, squeeze it with esbuild (`--minify`) into `roof-solar/assets/solar.js`, then raise `?v=` on it
in `roof-solar/index.html`. After changing a file in `light/`, raise its `?v=` in `scene/desk.js`.

Handy while working: `?debug=1` leaves `window.__s`, `?gl=1` forces WebGL 2, `?small` uses the phone's lighter drawing, `?stay` skips the opening, and `?hold` loads
everything and draws nothing until asked, for example `__s.shot(24)`. `open.mjs` keeps such a page open in a software browser; `use.mjs` goes through it like a person.

Drawn in, and said so on the page: walls, windows, leaves, cars, boats, the deck. Measured: the ground, roofs, tree tops, the islands, and where all of them stand.
The older page, with every working shown, is `roof-solar/classic.html`.
