---
name: assembl-close-up-realism
description: Make an assembl 3D page hold up when people zoom in: cloth, leather, leaves, fish, food, small objects. Use when something looks plastic, smeared, jagged or blurry up close, or before publishing any 3D page.
---

# assembl close-up realism

People zoom in. This is how the homepage and lab pages are made to hold up at 30 centimetres, in code, without long loads.

Use it on a scene that already works. For a new world, or when the light itself looks fake, use `assembl-photoreal-scene` first. Good detail in bad light still looks like plastic.

Everything lives in the repo `katecoveny-svg/assembl_lab`. Read these first:
- `shared/close-up/README.md`: the kit, where it is used, and every fault met so far with its cause.
- `agency-home/tools/house-on-the-water/near/README.md`: small objects, and the close-up check.

## The four ideas
1. **Send the recipe, not the shape.** A mug is an outline spun round. A leaf is a curve folded along its middle. Build it in the browser from a few numbers, finer on a computer than on a phone. Round every edge a little.
2. **Trace the light at a few points.** Light changes slowly across a small thing, so keep it at a handful of points and read it smoothly in between. Everything that rests on something needs a shadow where they touch.
3. **Work out the fine detail as it is drawn, as height, not paint.** Weave, scales, veins and grain lean the surface, and the light does the rest. Place them by where a point is on the object, so nothing stretches.
4. **Never go below what the screen can show.** Fade every pattern out before it is finer than one point of the screen. That is what stops shimmer, pepper and dots.

## Order of work
1. **Look first.** Draw the page with `shared/close-up/look.mjs` at double sharpness, at the closest zoom a visitor can get. Keep that picture as the "before". The list of pages still to do is `not_yet` in `catalogue/front.json`, worst first.
2. **Name the fault, then find it in the README.** Smears, dashes, shards, dots and plastic each have a known cause. Fix the cause. Don't change colours to hide it.
3. **Keep what Kate made.** Shapes, colours, layout and movement stay unless she asks. Only the surface and its light change.
4. **Use the kit where it fits.** Cloth and leather in a WebGL room is one line: `close(material, 'linen')` from `shared/close-up/cloth.mjs`. WebGPU scenes use `weave.js` in `agency-home/showcase/moonrise/`.
5. **Draw again and compare.** Put before and after side by side, same view. Go round at least twice.
6. **Redraw the opening picture and the tile from the live scene,** same camera, full quality. If the page opens on an old picture, the work looks like it never happened.
7. **Raise the `?v=` key** of every changed file and every file that imports it.

## The close-up check
Zoom to the limit on everything that is the subject of a view, on a phone-sized screen and a computer.
- No straight pieces in anything round. No razor edges. No gaps you can see through.
- Each surface says what it is made of without a label.
- No smears, no pepper, no dots, no pattern you can see repeat.
- Nothing floats. Nothing glows that shouldn't.
- Speed: compare with the live version on a real computer. Keep phones on the lighter shapes.
- If it can't hold at the zoom allowed, allow less zoom until it can.

## Publishing
- Work on a branch. Run `node --test tests/live/*.test.mjs tests/catalogue/*.test.mjs`, the page's own tests, and the homepage build (`node agency-home/tools/cf-pages-build.mjs`) if a shared file changed.
- A new shared file used by the homepage must be listed in `agency-home/tools/public-files.json`.
- After editing `catalogue/tools.json`, run `node tools/catalogue/library.mjs`.
- Look at the preview on a real computer, merge once checks pass and Kate has said to publish, then compare the live files with the merged ones.
- Move the page from `not_yet` to `seen` in `catalogue/front.json`.
- Add any new fault and its cause to `shared/close-up/README.md`. That list is the most useful part of this.

## Telling Kate
Short and plain, with a before and after picture. Say what is live, what is still rough and what was not checked (usually a real phone).
