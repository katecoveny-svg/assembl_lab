# configure / pool: credits and sources

## Textures

Every photo texture on this page comes from [Poly Haven](https://polyhaven.com) and is released under
**CC0 1.0 (public domain)**: <https://polyhaven.com/license>. No attribution is required; it is given here anyway.
Downloaded 2 December 2026 at 1k from `dl.polyhaven.org`, converted to WebP (colour and normal at 1024 px, the packed
AO/roughness/metal "ARM" map at 512 px). `_col` is the diffuse/albedo map, `_nrm` the OpenGL normal map, `_arm` the
ARM map.

| Files in `textures/` | Poly Haven asset | Author(s) | Licence | Changes |
| --- | --- | --- | --- | --- |
| `plaster_col/nrm/arm.webp` | [White Plaster 02](https://polyhaven.com/a/white_plaster_02) | Rob Tuytel | CC0 | none (tinted in the shader for slate plaster and the planter) |
| `pebble_col/nrm/arm.webp` | [Clean Pebbles](https://polyhaven.com/a/clean_pebbles) | Dario Barresi, Charlotte Baglioni | CC0 | none |
| `mosaic_col/nrm/arm.webp` | [Rounded Square Tiled Wall](https://polyhaven.com/a/rounded_square_tiled_wall) | Charlotte Baglioni | CC0 | none |
| `basalt_col/nrm/arm.webp` | [Granite Tile 04](https://polyhaven.com/a/granite_tile_04) | Amal Kumar | CC0 | colour map desaturated to 30% |
| `limestone_col/nrm/arm.webp` | [Marble 01](https://polyhaven.com/a/marble_01) | Rob Tuytel | CC0 | colour map desaturated to 55% |
| `terrazzo_col/nrm/arm.webp` | [Concrete Floor 01](https://polyhaven.com/a/concrete_floor_01) | Rob Tuytel | CC0 | none |
| `timber_col/nrm/arm.webp` | [Hinoki Planks](https://polyhaven.com/a/hinoki_planks) | Charlotte Baglioni | CC0 | colour map turned to greyscale and levelled, so one grain serves kwila, garapa and silvered cedar by tint |
| `swatch-*.webp` | made from the files above (96 px crops, tinted as on the model) | — | CC0 | derived |

Material names (kwila, garapa, limestone, basalt and so on) describe the look the tint aims for. The photographs are
not of those species or stones.

## Made for this page (no outside assets)

- Pool, coping, deck, planter and harakeke geometry: procedural, `pool.js` and `geometry.js`.
- Water (screen-space refraction, Beer–Lambert absorption, Fresnel sky, caustics): `water.js`, written for this page.
- Studio softbox environment and contact shadow: `shared/configurator/stage.js`.
- Material dissolve: `shared/configurator/motion.js`.

## Libraries (loaded from jsDelivr, not stored here)

- [three.js](https://threejs.org) r181, MIT licence. `three.module.js`, `OrbitControls`, `HorizontalBlurShader`,
  `VerticalBlurShader`.
- Fonts: Instrument Sans and IBM Plex Mono from Google Fonts, SIL Open Font Licence 1.1.

## Inspiration

The interaction ideas (one object on a calm ground, a slim option rail, animated material changes, a camera that eases
to the part being edited, a live specification, a satisfying finish) come from the Formhavn chair configurator by
frida ([@aqua_ne0n](https://x.com/aqua_ne0n) on X). No code, assets or branding from it are used.
