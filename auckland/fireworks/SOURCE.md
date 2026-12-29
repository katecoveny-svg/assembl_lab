# Auckland fireworks: sources, sums and limits

`/auckland/fireworks/` lets you set off fireworks over the lab's surveyed Auckland: tap the sky, write a name in it, or
play a 46 second midnight. It is **ours, not the official show**, and nobody who runs the real one has seen or checked
it. The one line about the real show (midnight, Thursday 31 December 2026, from the Sky Tower) was read on
[SkyCity's own page](https://skycityauckland.co.nz/whats-on/entertainment/new-years-eve/) on 29 December 2026, links to
it, and hides itself at 1 am on 1 January.

## What comes from where

| What | Source | Licence |
|---|---|---|
| City, harbour, roofs, trees, the Sky Tower | The lab's own city, `/tamaki-from-the-air/city/`: 2024 laser survey and aerial photos (LINZ, Auckland Council, AAM NZ, by way of OpenTopography) | CC BY 4.0 |
| Outlines and names | OpenStreetMap | ODbL 1.0, © OpenStreetMap contributors |
| Stars | Yale Bright Star Catalogue, turned to where they stand over Auckland at midnight on New Year's Eve (the moon is below the horizon) | public domain |
| Wind | Open-Meteo through `/api/live/?feeds=weather&place=auckland`. No answer, no wind: nothing is made up | CC BY 4.0. The key-less service is for non-commercial use, as on the lab's other pages |
| Windows, boats out watching, fireworks, smoke, the show | Made in code | assembl |
| Sound | `sounds.mp3`, worked out by `tools/sounds/make_fireworks.py`. No recordings | assembl |
| Six places on the notes sheet | Public places at the water's edge, `spots.mjs`. No maunga | our own list |

No effects code was copied from anywhere. three.js is MIT.

## How it is drawn

- One closed-form path for each star, so any moment can be drawn without the ones before it. Each star is a ribbon
  that lies back along its own path: it bends where the star slows and gravity takes it (`scene/shells.js`). A star
  that has all but stopped is one round point.
- Up to five bursts light every surface at once: buildings, trees, boats, smoke, cloud and the glitter on the water
  (`scene/night.js`). The harbour mirrors the whole sky.
- Letters are the lab's own typeface, sampled into points (`scene/word.js`).
- WebGPU, or WebGL 2 where that is missing. Phones draw fewer stars. The page opens on a picture of its own first
  moment, and keeps that picture if neither can be had.
- Every value a shader hands to `pow()` is held between 0 and 1 first. With multisampling a value can arrive a hair
  past the end of its range, `pow()` of a negative number is not a number, and the glow then spreads one bad pixel over
  the whole frame. That blacked out an early version of this page.

## The sums

- **How far** is the straight line from your eyes (ground + 1.7 m) to the tower's pod, 190 m up.
- **How late** is that distance ÷ 343 m/s: the seconds on the notes sheet. In the page itself a bang comes only a tenth
  as late as it really would, because three seconds between a flash and its bang felt broken under a finger. It is still
  quieter and duller with distance.
- **How much of the tower you can see** walks a line from your eyes to points up the tower and checks it against the
  ground, every mapped building and the laser survey where it covers the line (`terrain.mjs`, `spots.mjs`).
  `places.json` holds the answers; the tests work them out again.

## Limits, said plainly

- The ground grid is 32 m, and outside the central 3.4 km there is no laser survey in the sums, so trees and small
  buildings near a place are not counted. A few steps along Queens Wharf can change what you see.
- Shell sizes, colours and timings are plausible, not taken from a firing plan.
- It says nothing about crowds, road closures or whether a place is open.

## Checks

`node --test tests/live/auckland-fireworks.test.mjs`. For looking: `?debug=1` puts the scene on `window.sky`,
`?from=te-wero` starts at another place, `?say=Name` writes a word, `?still`, `?webgl`, `?quality=low`.
Build: `node tools/fireworks/build.mjs` (see the top of that file).
