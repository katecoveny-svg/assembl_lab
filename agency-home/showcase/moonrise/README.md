# Moonrise: the opening of assembl.co.nz and the lab

One real-time scene in three.js 0.188 on WebGPU. The word stands on open water at night, breaks into dust, the dust draws a
yacht, and the yacht is built from stern to bow.

| File | What it does |
|---|---|
| `moonrise.js` | The scene, the camera move, bounced light and the picture sent to the screen |
| `sky.js` | Night sky, cloud and glow in TSL, and the light the pearl and paint reflect |
| `sea.js`, `ocean/` | The sea: a wave spectrum turned into waves on the graphics card every frame (after Poseidon, MIT) |
| `letters.js` | The logo drawing at its own weight, in polished white metal under real thin-film colour (after Phenomena, MIT) |
| `dust.js` | Up to 210,000 specks moved by a compute shader. They write the word, vanish once it is solid, then draw the boat |
| `yacht.js`, `../boat.js` | Yacht Studio's boat, with materials for this light |
| `../tide.js` | The dive under the surface, in its own small WebGL canvas |

**Light.** Everything is worked out in high dynamic range. On desktop, light leaving the water, lamps, letters and paint is
gathered again each frame from what the camera can see (screen-space global illumination) and fed back as indirect light. It
can't include things outside the picture. On an HDR screen, highlights are sent brighter than white.

**When a device is slow.** Bounced light goes first, then resolution. Phones skip bounced light and use 70,000 specks.
Without WebGPU, three.js draws the same scene in WebGL 2 with simpler waves and no dust.

**Build.** `moonrise.min.js` is made from these files with esbuild and three 0.188.0:
`esbuild moonrise.js --bundle --minify --format=esm --target=es2022 --outfile=moonrise.min.js`

`moon.webp` is NASA data and is only fetched when the moon itself is shown, which it isn't at the moment.
