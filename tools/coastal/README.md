# Coastal House light and reference images

These are authoring tools for the illustrative room in `showrooms/coastal-house`.
They run locally and are excluded from the site bundle. The room opens without
the light volume. No external image generator or texture service is needed.

## Rebuild after moving fixed furniture or openings

Use Python 3 with Playwright and Chromium, a little-endian machine, a C++17
compiler, OpenMP and zlib headers. Run from the repository root. Omit
`--chromium` to use Playwright’s installed Chromium.

```sh
python3 tools/coastal/export.py /tmp/coastal-room.tri --chromium /path/to/chromium
g++ -std=c++17 -O3 -fopenmp tools/coastal/daylight.cpp -lz -o /tmp/coastal-light
OMP_NUM_THREADS=6 /tmp/coastal-light /tmp/coastal-room.tri showrooms/coastal-house/daylight.bin
```

The extractor visits opaque, non-emissive room geometry with the original
finishes. It excludes the backdrop and removable rug. Each temporary triangle
has nine float coordinates in metres and one scalar reflectance estimate.
Keep the mesh stream and executable outside the repository.

The bake takes 128 directions at each of 128 × 32 × 80 positions over
a 14 × 3 × 8 m room. The four channels estimate local visibility, window
exposure and a single diffuse bounce for day and dusk. They are filtered,
quantised and deflated. These are appearance cues, not illuminance readings.
The shader samples the volume in world space. Direct light, shadows, camera
and selected finishes still change in the browser. Light reflected from a
different colour of upholstery is approximated using the original palette.

Inspect both directions and the six detail cameras after significant geometry,
lighting or material changes. Confirm that interrupted downloads, browsers
without DecompressionStream and data-saving connections remain usable.

## Rebuild the finish samples

```sh
python3 -B tools/coastal/samples.py showrooms/coastal-house --chromium /path/to/chromium
```

On an isolated machine without a graphics processor, add `--software` to use
SwiftShader for these local renders. The script only permits the local origin.
Each 2160 × 1512 WebP sheet contains nine 720 × 504 renders, one row of
finishes apiece for day, dusk and neutral light. Only the inspected product
changes. A browser in reference mode requests one sheet when needed. The
whole-room images retain the original palette. Keep the sheet order in sync
with `shared/coastal.mjs` and regenerate after changing the example items.

Test the fallback at `/showrooms/coastal-house/?view=stills` by selecting a
different finish and light, copying the decision link, checking the shortlist
and reopening the link with and without WebGL. Keep branded items and
supplier data out of this example until approved for use.

## Verify the desktop and film outputs

The room renders to the existing WebGL context. The print export uses a
6 × 4 set of perspective windows, each 1280 × 1080 plus an eight-pixel
gutter on every side. A 2D canvas joins their interiors and creates the
JPEG. The larger action is reserved for desktops. Regular campaign crops
and the showroom itself keep their independent size limits.

The optional silent MP4 uses WebCodecs and the repository’s existing
single-track AVC writer. The JavaScript copy in `showrooms/shared/mp4.mjs`
is generated from `plan-studio/twins/src/twin/mp4Mux.ts` with
`node:module` and `stripTypeScriptTypes(source, {mode:'transform'})`.
Keep the two provenance lines at the top when regenerating. The existing
Plan code and API do not depend on this copy.

Verify both a clear carry and an obstruction. The failed path never cuts
to an arrival. Validate the downloaded files with an independent decoder,
check cancellation, compare the first frame after returning to the room
and inspect both sides of every print window. No microphone or screen
capture is involved.
