# From the rain up: how it was made

The page (`/from-the-rain-up/`) is one shot from a raindrop over Lindis Pass to a jumper on a hanger, steered by scrolling. It is drawn live by
`from-the-rain-up/src/` (three.js r187, WebGPU with a WebGL 2 fallback). The files in `from-the-rain-up/light/` were worked out beforehand by the
scripts here. They were written for one machine, so check the paths at the top of each before running.

| Folder | What it does | Makes |
| --- | --- | --- |
| `hill/` | `linz.py` and `get*.py` read LINZ's open heights and aerial photos; `prep.py` joins them; `albedo.py` takes the photographs' own sun out; `bake.c` follows the light of 8.30 am on 14 September over the hills; `pack.py` writes the files | `hill`, `disc`, `sunlit`, `dome`, `land`, `axes`, `slope` |
| `sky/` | picks and prepares the photographed sky | `sky` |
| `mob/` | `sheep.py`, `coat.py`, `herd.py` build 38 merinos; `place.py` stands them on the real ground; `grass.py`, `mat.py` the tussock and turf; `bakemob.py` lights them; `packmob.py` packs them and shapes the ears of the nearest | `mob`, `tussock`, `mat`, `ground26`, `ground60` |
| `fleece/` | `tips.py` traces the tips of the staples from above; `scales.py` draws the scales on a fibre | `tips`, `scales` |
| `jumper/` | `pattern.py` cuts the jumper, `cloth.c` and `hang.py` hang it and let it settle, `final.py` counts the stitches; `stitch.mjs` works out how much sun and sky reach into one stitch | `jumper`, `stitch` |
| `room/` | builds the window, sill and things on it, traces their light, and lays it back on the shapes | `room` (both), `things` |

To build the page's script: bundle `from-the-rain-up/src/main.js` with `vite.config.mjs`, then squeeze it with esbuild (`--minify`) into
`from-the-rain-up/assets/rain.js`. After changing it, raise `?v=` on the script in `index.html`; after changing a light file, raise `ISSUE` in `src/shared.js`.

Handy while working: `?debug=1` shows the speed, `?gl=1` forces WebGL 2, `?small=1` uses the phone's lighter files, and `?hold=1` loads everything,
draws nothing by itself and leaves `window.__rain.shot({ s: .43 }, 24)` to draw a still at any place on the journey (0 to 1).

What is on record and what is made up is set out on the page and in `from-the-rain-up/CREDITS.md`.
