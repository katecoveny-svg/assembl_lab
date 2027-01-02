# Close up

People zoom in. This is the kit that makes cloth and leather hold up when they do, in any of the lab's rooms.

    import { close } from '/shared/close-up/cloth.mjs?v=1'
    close(material, 'linen')     // or wool, boucle, leather

One line for each material. The shape doesn't change, its unwrapping doesn't matter, and a clone of the material keeps its cloth.

- **Why nothing smears:** the threads are placed by where a point is on the thing itself, in metres, looked at from three sides. A picture wrapped round an arm stretches. This can't.
- **Why it looks deep:** the threads are height. They lean the surface, and what leans towards the light is brighter.
- **Why it doesn't shimmer:** anything finer than a point of the screen fades to plain colour.

`strength` makes the weave coarser or finer to the eye. `level` is how light the old picture was, so the colour people chose stays the same. `draw` is called when the
picture arrives, for a page that only draws when something changes.

The homepage and the boat use the same pictures through `agency-home/showcase/moonrise/weave.js`, which is the WebGPU version. How the pictures were made, and how to
model small things that stand being looked at, is in `agency-home/tools/house-on-the-water/near/README.md`.

## Where it is used
| Page | What it dresses |
|---|---|
| Room lighting (`architecture/house/src/waiheke.mjs`) | bouclé sofa, linen cushions, wool throw, cloth-bound books |
| Room finishes (`showrooms/coastal-house/workshop.mjs`) | sofa, cushions, curtains, leather chair |
| Tent House (`architecture/house/src/tent-living.mjs`, then `node architecture/house/pack.mjs`) | leather sofa |

The same four ideas, done by hand where cloth is not the subject:

| Page | What holds up close |
|---|---|
| Solar roof (`roof-solar/scene/world.js`) | pōhutukawa leaves and flowers: `spray()`, `blossom()` |
| Aquarium (`aquarium/tank.js`) | scales laid in rows along the fish: `tetraSkin()`. Ribs and veins in the leaves: `veined()` |
| Hauraki Gulf reef (`ocean/moon.mjs`) | the moon jelly's ruffled arms, its bell and its veins |

## Looking before it goes live
`look.mjs` draws any lab page on a machine without a graphics card. Look at double sharpness, at the closest a visitor can get, and beside the picture from before.

## Faults that came up, and the cause
- **Streaks down a sofa arm:** its picture was wrapped round it and stretched. Use this kit.
- **Smooth, as if the cloth never arrived:** the room cloned the material, and three.js leaves the shader out of a clone. The kit puts it back.
- **Dashed white lines along window frames:** a rounded edge thinner than a point of the screen catches the whole sky in one pixel and nothing in the next. Divide the
  reflection by how fast the surface turns across a pixel (`turning` in `showrooms/coastal-house/lighting.mjs`).
- **Leather with a pattern you can see repeat:** the large patches in the photograph give it away. Keep the grain and a fifth of the patches.
- **Trees like green sponge with red slabs:** leaves drawn too large, and flowers coloured a whole spray at a time. Small blunt leaves, and brushes of stamens that open
  bunch by bunch (`blossom()` in `roof-solar/scene/world.js`).
- **Plastic fish:** one smooth colour and a round nose. Lay scales in offset rows by where they are on the body, let each catch the light a little differently, and sit the eye in
  the head.
- **Thin folds like broken glass:** each triangle was lit by itself. Work out which way the surface faces from the recipe (`facing()` in `ocean/moon.mjs`) and carry it smoothly.
- **Thorns along a ruffle:** the frill is finer than the mesh, or taller than it is long. Ten rows or more to a wave, and keep its height under half its length.
- **Dotted fine lines:** a line thinner than a point of the screen hits some points and misses others. Draw it one point wide and fainter. If dots are left, the pattern wraps
  there: measure its step before the wrap.
- **A dent at the top of a dome:** something still depends on the angle where every angle meets. Fade it out towards the middle.
- **An opening picture poorer than the page:** it was drawn in the page's low-power mode. Turn that off for the picture.
