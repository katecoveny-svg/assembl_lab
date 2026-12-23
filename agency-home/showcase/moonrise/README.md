# Moonrise: the opening of assembl.co.nz and the lab

One real-time scene in three.js 0.188 on WebGPU. The homepage (`front:true`) lands on a finished house on still water at dusk.
A still of exactly that view (`home-wide.webp`, `home-tall.webp`) shows at once, and the live scene fades in over it only when
everything has loaded. Scrolling turns the house into its drawing and back, walks along the deck, and crosses to a yacht.

| File | What it does |
|---|---|
| `moonrise.js` | The scene, the camera move, bounced light and the picture sent to the screen |
| `house.js`, `house/` | The house on the water: geometry, its traced light, curtains and glass. Made by `tools/house-on-the-water/` |
| `fire.js` | The fire: a small gas simulation on the graphics card, coloured by temperature |
| `clouds.js` | Volumetric clouds grown from thermals and lit by the hidden moon, redrawn a strip at a time (after Phenomena, MIT) |
| `sky.js` | Night sky and glow in TSL, and the light the pearl and paint reflect |
| `sea.js`, `ocean/` | The sea: a wave spectrum turned into waves on the graphics card every frame (after Poseidon, MIT) |
| `letters.js` | The logo drawing at its own weight, in polished white metal under real thin-film colour (after Phenomena, MIT) |
| `dust.js` | Up to 210,000 specks moved by a compute shader. They write the word, vanish once it is solid, then draw the house (or the boat, in the lab) |
| `yacht.js`, `../boat.js` | Yacht Studio's boat, with materials for this light |
| `../tide.js` | The dive under the surface, in its own small WebGL canvas |

**Light.** Everything is worked out in high dynamic range. On desktop, light leaving the water, lamps, letters and paint is
gathered again each frame from what the camera can see (screen-space global illumination) and fed back as indirect light. It
can't include things outside the picture. The house carries its own light, traced once through every room and loaded with it. On an HDR screen, highlights are sent brighter than white.

**When a device is slow.** Bounced light goes first, then resolution. Phones skip bounced light and use 70,000 specks.
Without WebGPU, three.js draws the same scene in WebGL 2 with simpler waves, painted clouds, a simpler fire and no dust.

**Build.** `moonrise.min.js` is made from these files with esbuild and three 0.188.0:
`esbuild moonrise.js --bundle --minify --format=esm --target=es2022 --outfile=moonrise.min.js`

`moon.webp` is NASA data and is only fetched when the moon itself is shown, which it isn't at the moment.
