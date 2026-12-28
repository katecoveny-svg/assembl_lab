# Year thirty: how it was made

The page (`/year-thirty/`) shows one house on one morning, 21 December at ten, in any year from the day it was finished to its thirtieth. It is drawn
live by `year-thirty/src/` (three.js r187, WebGPU with a WebGL 2 fallback). The files in `year-thirty/light/` were worked out beforehand by the
scripts here. They were written for one machine, so check the paths at the top of each before running.

| Script | What it does | Makes |
| --- | --- | --- |
| `dump.mjs` | opens the plan tool's own house and writes down every part of it | working files |
| `mesh.py`, `house.py` | builds the house again board by board, with real gaps, bevels and grain | working files |
| `grow.py` | grows the pōhutukawa a season at a time for thirty years: where every shoot opens, how long it lives and how the wood thickens | working files |
| `bush.py`, `nz.py`, `pohu.py`, `fronds.py` | the shapes of the other plants | working files |
| `plan.py` | what is planted, where, and how each kind grows; and the bush, one tree for every tree top the survey found | working files |
| `light.c`, `light.py` | follows light and rain about the house at five ages: `seen house floor air sprigs wear glass mist`, in that order | working files |
| `cards.py`, `pinna.py`, `skins.py`, `skies.py`, `heaven.py`, `fetch.py` | the pictures: a shoot of kānuka, a leaflet of ponga, boards, bark, ground and sky | `*.webp`, `blue.pack` |
| `pack.py` | squeezes it all down | `*.pack`, `mirror.webp` |
| `peek.py` | a quick traced picture from anywhere, to choose where to stand | a picture |

To follow light: `gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC light.c -o light.so -lm`. The whole trace takes about twenty minutes on two cores.

To build the page's script: bundle `year-thirty/src/main.js` with `vite.config.mjs`, then squeeze it with esbuild (`--minify`) into
`year-thirty/assets/year.js`. After changing it, raise `?v=` on the script in `index.html`; after changing a light file, raise `ISSUE` in `src/kit.js`.

Handy while working: `?debug=1` shows the speed, `?gl=1` forces WebGL 2, `?small=1` uses the phone's lighter settings, `?stay=1` keeps it on day one, and
`?hold=1` draws nothing by itself and leaves `window.__year.shot({ stand: 'garden', year: 30 }, 48)` to draw a still. `open.mjs` keeps a page open in a
software browser and takes pictures of it.

What is certain, likely and possible is set out on the page and in `year-thirty/CREDITS.md`.
