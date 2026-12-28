# Garden designer: how it was made

The page (`/garden/`) is a back lawn you paint a garden on. It is drawn live by `garden/src/` (three.js r187, WebGPU with a WebGL 2 fallback). The files in
`garden/light/` were worked out beforehand by the scripts here, with help from `year-thirty-tools/` (the same house, the same leaf-by-leaf plants and the same
light tracer). They were written for one machine, so check the paths at the top of each before running.

| Script | What it does | Makes |
| --- | --- | --- |
| `yard.py` | lets the house and its deck down to the ground, and puts steps and a slatted fence round | `yard` |
| `place.py` | stands trees and scrub past the fence | `bush` |
| `flora.py` | draws every plant leaf by leaf, from its real size and habit | `plants` |
| `trees.py` | grows pōhutukawa, kōwhai, tī kōuka, nīkau and mamaku shoot by shoot over sixteen years | `plants` |
| `glow.py` | traces the sky and the sun's bounce through the yard | `air`, `lawn`, `yard`, `mirror` |
| `wrap.py` | packs all of it | everything in `garden/light/` |
| `peep.py` | a traced picture, to check the live one against | nothing |

The page's script: bundle `garden/src/main.js` with `vite.config.mjs`, squeeze it with esbuild (`--minify`) into `garden/assets/garden.js`, then raise `?v=` on it in
`garden/index.html`. After changing a light file, raise `ISSUE` in `garden/src/kit.js`.

Handy while working: `?debug=1` leaves `window.__g`, `?gl=1` forces WebGL 2, `?small=1` uses the phone's lighter drawing, `?stay=1` opens a bare lawn without the
page painting by itself, and `?hold=1` loads everything and draws nothing until asked, for example `__g.shot({ year: 8 }, 24)`.

Prices: `garden/stock.mjs` holds each product and the price read on the day it was written. `functions/api/plant-prices.js` asks the shops for today's and passes on
only those whose number, code, address and name all still match.
