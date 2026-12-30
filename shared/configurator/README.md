# assembl configurator kit

Plain ES modules for a 3D product configurator: one object centre stage on a calm warm-ivory ground, a slim option
rail, materials that dissolve from one PBR set into the next, a camera that eases to the part being edited, a live
summary fed from the same state that poses the model, a PNG snapshot, and a URL hash that stores the configuration.
Keyboard accessible, phone layout with a bottom sheet, instant swaps under `prefers-reduced-motion`.

First user: `configure/pool/` (read it alongside this file).

## Files

| File | What it does |
| --- | --- |
| `configurator.js` | `createConfigurator(root, definition)`: builds the bar, stage, rail and summary and wires them to one store. |
| `state.js` | The store. Schema → defaults, validation, hash encode/decode, subscribe. |
| `stage.js` | Renderer (WebGL 2, Neutral tone mapping, soft shadows), orbit camera, softbox environment, contact shadow, PNG snapshot, panel-aware framing. |
| `motion.js` | `tween`, `flyTo` (camera), `dissolveTo` (material change), `ease`. All honour reduced motion. |
| `kit.css` | The look. Locked palette, Instrument Sans + IBM Plex Mono, pill buttons, phone bottom sheet. |
| `index.js` | Re-exports everything. |

## Make a new configurator

1. **Page.** Copy `configure/pool/index.html`: the fonts, `kit.css`, the import map (three r181 from jsDelivr) and a
   `<div id="configurator">`. Your module calls `createConfigurator(root, definition)`.

2. **Schema.** Groups of controls. Each control has a `key` (it becomes a hash key), a `type` and a `default`.

   ```js
   const schema = { groups: [
     { id: 'frame', label: 'Frame', camera: 'frame',            // camera: a key of cameras() below
       controls: [{ key: 'frame', type: 'swatch', label: 'Frame finish', hideLabel: true, default: 'oak',
                    options: [{ value: 'oak', label: 'Oiled oak', note: 'Warm, matt', swatch: '#b88a5a' }] }] },
     { id: 'size', label: 'Size', camera: 'hero',
       describe: (v) => `${v.width.toFixed(1)} m`,               // optional: the one-line value under the group name
       controls: [{ key: 'width', type: 'range', label: 'Width', min: 1, max: 3, step: 0.1, unit: 'm', decimals: 1, default: 2 }] },
     { id: 'mood', label: 'Lighting', controls: [{ key: 'light', type: 'segmented', label: 'Light', options: [{ value: 'day', label: 'Day' }], default: 'day' }] },
   ] };
   ```

   Types: `swatch` (round chips; `swatch` is any CSS background, an image thumbnail works best), `segmented` (pills),
   `range` (slider). Swatch and segmented groups are radio groups: one tab stop, arrow keys, Home and End.

3. **Setup.** `definition.setup({ stage, values })` builds the scene into `stage.scene` and resolves to a model:

   ```js
   async function setup({ stage, values }) {
     // build meshes from values ...
     return {
       update(values, changedKeys, { reduced }) { /* rebuild or dissolveTo(...) */ },
       summary(values) { return { title, rows: [{ label, value, strong? }], notes: [ ... ] }; },
       cameras(values, { aspect, fov }) { return { hero: { position: [x, y, z], target: [x, y, z] }, frame: { ... } }; },
       sky: (values) => 'css background',  skyKeys: ['light'],  skyStops: (values) => ['#hex', ...], // optional
       celebrate() {},                                                                              // optional, on Review
       focus(groupId, { reduced, ctx }) {},                                                             // optional, before the camera moves to a group (null when it closes)
     };
   }
   createConfigurator(root, { id: 'chair', title: 'Lounge chair', crumb: 'chair', intro: '…', reviewLabel: 'Review', schema, setup });
   ```

   - `definition.summaryStyle: 'strip'` lays the summary along the foot of the stage, for wide, low objects (the car).
   - `cameras()` must return a `hero` preset. Use `{ aspect, fov }` to fit the object: `radius / sin(min(vFov, hFov) / 2)`.
     The aspect given is that of the stage *not* covered by the summary card, and the camera's centre is already shifted
     into that free area, so frame for it.
   - `summary()` is the only place numbers for people come from. Compute them from the same geometry the model uses
     (see `configure/pool/geometry.js`), never from a second formula.
   - The stage renders every frame. If you need a custom render (the pool's water does two passes) call
     `stage.setRender(fn)`. Sun shadows only update when you call `stage.markShadows()`.

4. **Materials.** Cache one material per option. Change with `dissolveTo(meshes, material, { reduced, dir })`; it
   draws the new material over the old along a soft noisy front with a warm edge (~520 ms, eased) and then hands the
   mesh over. It works on `MeshStandardMaterial`/`MeshPhysicalMaterial` and keeps any `onBeforeCompile` you added
   (the pool adds caustics that way). For colours and uniforms use `tween`/`tweenColor`.

5. **Ground and light.** `stage.ground` is a shadow-only plane: the page background is the ground colour. Add
   `contactShadow(stage, { size, y })` and call `.update()` after geometry changes. `softboxEnvironment(renderer, { tint,
   room, floor, level })` makes a studio environment map; make two for day and dusk and swap them mid-tween.

6. **Assets.** CC0 or procedural only, ≤ 1k per texture, WebP (or KTX2), the whole page under about 10 MB. List every
   texture with its source and licence in a `CREDITS.md` beside the page.

## Rules the kit expects you to keep

- No prices unless they come from a sourced supplier list. Say where pricing comes from.
- Compliance: never "passes" or "complies". Say what to check against and that the tool does not assess it.
- Lowercase "assembl". Dusty rose `#D9BACB` only on the active option. No violet text.

## Test hooks

- `window.__configurator` → `{ store, stage, model, focusGroup(id), review(), snapshot(), copyLink(), setSheet() }`.
- `?slowmo=8` on the address stretches every transition eight times (demos, and catching a still mid-way).
- Playwright's `page.clock` pauses the kit's motion deterministically (`pause_at`, then `run_for`).

## Not done yet

- **WebGPU.** The kit runs on WebGL 2 only. The dissolve and the pool water are GLSL `onBeforeCompile`/`ShaderMaterial`
  code; a WebGPU path needs them rewritten in TSL with `three/webgpu` mapped as `three` in the import map.
- KTX2 textures (the pool uses WebP; KTX2 needs the Basis transcoder from the CDN).
