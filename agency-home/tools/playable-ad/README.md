# The playable ad: how its pictures are made

The ad is in `playable-ad/`:

- `ad.mjs` writes the ad itself. Preview, download and tests all use it.
- `pour.mjs` is the paint. It is written into the ad as it stands, so it can use nothing but what a browser has.
- `shape.mjs` finds somebody's product from their photos: it steadies a shaky hand, evens the light, and takes whatever still differs to be the product.
- `page.mjs` is the page people make one on.

## How the paint works

1. Every point on a 128-wide grid gets a time: when the paint will reach it. The time comes from a fast marching method, quicker downhill than sideways, slower uphill, with patches that hold it back. That keeps the edge round, where a plain shortest path goes blocky.
2. The shader draws everything from how long ago that was: a rounded wet lip, ripples that settle, the photo's own sky in the gloss, and shade on the dry side.
3. Times are counted from the start of each pour. Counted from when the page opened, they run out of precision after about 15 seconds and the edge goes into steps.
4. Lip width is in points of the screen, not in time, or it smears wherever the edge runs fast.
5. A new pour over a wet one first draws what is there into a texture (`keep`) and goes on from that.

## Making the boat's photos again

The boat comes out of the homepage scene, seen from `eye.json`, in five hull colours, plus the same evening without her, plus three outlines.

1. Copy `agency-home/showcase/moonrise`, apply `hooks.patch` to the copy (a camera, a mirror and outline hooks) and bundle it to `ad.min.js` with esbuild. Change the hull list there for other colours.
2. `EYE_=$(cat eye.json) DPR=2 node take.mjs tall '[]' 600x900 low` takes the pictures. Paths are from the machine this was written on: check them first.
3. `python3 assets.py` puts a little light back on the near side, cuts the outline at the waterline and writes `playable-ad/img/`. Copy the bounds it prints into `OUTLINE` in `page.mjs`.

## Looking at it

- `node ad-shot.mjs out 2 '[["run",300],["tap",150,360],["run",400],["shot","a"]]' half` steps one ad by hand, so a pour can be looked at mid-way. Sizes: `half`, `box`, `phone`, `page`.
- `node page-shot.mjs out 390x844 2 '[["files","a.jpg","b.jpg"],["wait",5000],["shot","a"]]'` tries the whole page with somebody's photos.

Headless Chrome at double sharpness tells a boxed-in frame it is half its size. `page-shot.mjs` turns that off. Real browsers are fine.

## Google's rules it keeps to

600 KB and 40 files at most, everything in the zip, an `ad.size` tag, nothing fetched. It stops moving by itself after 30 seconds. `tests/live/playable-ad.test.mjs` keeps the files to this, and the page keeps the zip under the weight.
