# Garden & pool

Run node build.mjs from this directory with Node 20 or newer. It runs the geometry tests and stages a self-contained directory structure under dist. Serve the repo or dist over HTTP and visit /nz-planting-studio/garden-pool/?hero=1. The reference view is the default. review.html frames that same route at 390 by 844 CSS pixels for layout checks. It does not emulate a device GPU.

The browser loads the pinned MIT Three.js modules from jsDelivr (notice in THREE-LICENSE.txt) and the two lab typefaces from Google Fonts. No paid image service is called.

## Shared modules

Import from /shared/garden using the same Three.js import map as index.html. surface.mjs exposes daylight(scene), material(hex, timber) and poolSurface(shapeGeometry, depthMetres). Set the water material time uniform in seconds. Dispose the reflector and geometry on replacement. plants.mjs exposes plant(type, seed, illustrativeAge, month). The generated plant forms and flowering dates are illustrative. random.mjs provides deterministic variation. No imported botanical artwork.

## Review limits

The local origin is the site centre, x east and z south, in metres. The house has three opaque walls and a glazed front. Deck boards are measured by footprint. Water volume uses a flat bottom and a 280 mm shelf where applicable. Oval quantities use the rendered polygon. The planting surface brush paints half-metre squares. Costs exclude GST, unpriced work and any quantities outside the list. Dimensions describe a concept only. There is no cadastral or regulatory check. The fallback plan uses the same geometry and editable state without a WebGL dependency for drawing.

Keep the old entries available pending review. The library owner can link the single canonical route once approved.
