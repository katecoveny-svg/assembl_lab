# Moonrise: the evening the homepage and the lab share

One real-time scene in three.js 0.188 on WebGPU (WebGL 2 where a browser has no WebGPU yet): a house on still water at dusk, its rooms,
its garden and a boat. Each page has its own way through it, driven by the scroll. Nothing that has been made ever comes apart: things
are only ever put together.

| File | What it does |
|---|---|
| `moonrise.js` | The scene, the camera and the picture sent to the screen. `opening(canvas, low, {front, boat, at})` resolves when the view from `at()` can be drawn, `settle()` brings in the rest behind it, `ready(place)` says whether everything seen from a place is in, `draw(clock, place, dx, dy, hull)` |
| `ready.js` | Getting a browser ready: in Safari the shaders are built side by side by four workers |
| `stroll.js` | The homepage's way: the water, in through the door, the sofa, the table (which lays itself), the boat (which rises from the waterline) |
| `voyage.js` | The lab's way: round the boat's stern and in through her doors, out again to the garden, the room, then overhead for the drawing and down as the house goes up out of it |
| `house.js`, `house/` | The house and the table laid for six: geometry, traced light, curtains, glass, candles. Made by `tools/house-on-the-water/` |
| `near.js`, `small.js`, `forms.js`, `house/near.pack` | Every small thing in the rooms (books, ivy, mugs, fruit, frames), sent as the few numbers it is made from and shaped in the browser to a tenth of a millimetre, with light of its own. They take the place of plain ones in the house's file. How, and the check to do before anything 3D goes out: `tools/house-on-the-water/near/README.md` |
| `lounge.js`, `soft.js`, `weave.js` | The sofa, rug and chairs; dividing a cushion again so that it is smooth, with a cord in its seam; and what cloth, leather, wood and concrete are like close up |
| `shape.js`, `shape.min.js` | The long sums for both, done in a helper beside the page so that it never stops for them |
| `fire.js` | The two wood fires, their embers and the firebox. The flames are worked out as moving gas (`tools/house-on-the-water/fire/`) and kept as a film, `house/flame.webp` |
| `garden.js` | The garden walls and the soil of the beds |
| `grove.js`, `garden/` | Everything that grows: New Zealand planting, grown in code, every lot of leaves with light of its own. Two leaf shaders and one for bark, whatever the plant. Made by `tools/house-on-the-water/garden/grove/` |
| `sky.js`, `dusk.js`, `sky/` | The evening sky, its light, and the line of the far shore |
| `sea.js`, `ocean/` | The sea: a wave spectrum turned into waves on the graphics card every frame (after Poseidon, MIT) |
| `yacht.js`, `../boat.js`, `boat/` | The boat: her shapes, written in code (`boat.js`), her materials for this light, and the light itself, traced once. `boat(low, _, true)` gives her shell alone, for a room of its own. Made with `tools/boat-hull/` |
| `saloon.js`, `saloon/` | That room, on the lab only: geometry and traced light. Made by `tools/boat-saloon/` |

Whole numbers are the places you stop. The page turns the scroll into a place (`../home.js`, `lab/ui/home.js`) and shows a still of each
one until the scene is running, or where it can't. The stills and the first frame must match: shoot them again after changing a view.

**Light.** The house carries its own light, traced once through every room. Plain surfaces where a compressed picture would show its
blocks (the painting) and soft things hold their light at their corners instead. Everything is worked out in high dynamic range.

**Soft things.** Twigs, stamens and plumes are pieces of one picture (`garden/sheet.webp`), partly see-through at their edges. Where a point is drawn several times
over (phones, WebGL 2, the water's mirror) their cover is shared out among those; where frames are added together instead (`steady.js`) a point is there or not by a
grain that changes every frame. `garden()` is told which by `calm`.

**When a device is slow.** The mirror in the water is drawn smaller, then the picture. Phones start with smaller pictures and fewer flames.

**Starting.** Nearly all the waiting is for shaders, and a phone waits longest. So what differs between two finishes or two plants is a number
handed to the shader, never written into it (`num`, `tint`): a new finish of a kind that is already there costs nothing. `needs` in `stroll.js`
and `voyage.js` lists what can be seen from each place. If WebGPU fails at any point the scene starts again on WebGL 2, on a fresh canvas, and
only then gives up. `?debug=1` on either page shows what happened (`report`).

**Build.** `moonrise.min.js` is made from these files with esbuild and three 0.188.0 (check which copy it finds):
`esbuild moonrise.js --bundle --minify --format=esm --target=es2022 --outfile=moonrise.min.js`
`esbuild shape.js --bundle --minify --format=iife --target=es2022 --outfile=shape.min.js`
