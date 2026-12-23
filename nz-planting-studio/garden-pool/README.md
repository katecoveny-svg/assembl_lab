# Garden & pool

Run node build.mjs from this directory with Node 20 or newer. It runs the geometry tests and stages a self-contained directory structure under dist. Serve the repo or dist over HTTP and visit /nz-planting-studio/garden-pool/?hero=1. The reference view is the default. review.html frames that same route at 390 by 844 CSS pixels for layout checks. It does not emulate a device GPU.

The browser loads the pinned MIT Three.js modules from jsDelivr (notice in THREE-LICENSE.txt) and the two lab typefaces from Google Fonts. No paid image service is called.

## Shared modules

Import from /shared/garden using the same Three.js import map as index.html. surface.mjs exposes daylight(scene), material(hex, timber) and poolSurface(shapeGeometry, state). Pass x, z, length, width, depth, shelf and shape from the model. Set the water material time uniform in seconds. Dispose the reflector and geometry on replacement. plants.mjs exposes plant(type, seed, illustrativeAge, month). The generated plant forms and flowering dates are illustrative. random.mjs provides deterministic variation. No imported botanical artwork.

## Review limits

The local origin is the site centre, x east and z south, in metres. The house has three opaque walls and a glazed front. Deck boards are measured by footprint. Water volume uses a flat bottom and a 280 mm shelf where applicable. Oval quantities use the rendered polygon. The planting surface brush paints half-metre squares. Costs exclude GST, unpriced work and any quantities outside the list. Dimensions describe a concept only. There is no cadastral or regulatory check. The optional plan uses the same geometry and editable state without a WebGL dependency for drawing.

Keep the old entries available pending review. The library owner can link the single canonical route once approved.

## Courtyard revision

The default route uses Three.js WebGLRenderer. Plan editing without 3D is an explicit choice at ?mode=plan. The two stills are captured from the same Three.js geometry with a local OpenGL ES test context at desktop and portrait aspect ratios. They are labelled as stills while loading or if WebGL 2 is unavailable. To test live rendering, confirm the live status line and rotate the camera. The planted geometry is batched in src/specimens.mjs and generated in shared/garden/plants.mjs. Pōhutukawa branches, leaves, harakeke fans, tī kōuka crowns, sedges, hebe and Marlborough rock daisies are meshes. Surface reflections are refreshed when the camera or geometry changes. Water distortion is animated unless reduced motion is requested. The pavilion, boundary, rocks and surrounding paving are illustrative context. Paving added with the brush is measured separately.

## Summer garden

The opening view looks across the Marlborough rock daisies towards a white pavilion. The mixed planting includes kōhūhū, bougainvillea and Italian cypress. The last two are introduced ornamentals. No photograph or project-specific data is embedded. Clouds, hills, flowering, sunlight and growth are illustrative. The water shader uses an analytic basin intersection, simulated caustics and a cached planar reflection. The lighting is an artistic study, not a site-specific sun model.

The deck by the house and the two pool end decks have separate measured footprints. Each end uses the editable board count and a 126 mm pitch including a 4 mm gap. Furniture, accessories, boundary walls, the planter and paths between the pool and deck are outside the estimate. Shrubs are positioned by stem. Canopies can overlap. The camera clearance model uses approximate plant envelopes.

For review, check Garden, Pool, Plan and Deck at desktop and phone sizes. Drag across the daisy bed, resize the pool, compare the shelf with an oval, change the month and undo. Verify the live status, water motion, reduced motion and touch interaction on a WebGL 2 device. The portrait frame alone cannot establish mobile performance.

### Plant detail

Specimen variation is derived from the stem location, so deleting the first item leaves the appearance of the rest of the garden intact. Ground contact shade is a generated mask built from the same stems and age. The geometry is an interpretation, including the daisy heads which are enlarged for visibility. Botanical references for form, without copied imagery, are the NZ Plant Conservation Network profiles for [kōhūhū](https://www.nzpcn.org.nz/flora/species/pittosporum-tenuifolium/) and [Marlborough rock daisy](https://www.nzpcn.org.nz/flora/species/shawia-insignis/).

### Lighting and planting pass

Three.js r187 (MIT). shared/garden/coast.mjs supplies a generated, prefiltered sky environment, instanced ridgeline vegetation and seeded grass. Use outdoors once per scene, and dispose the environment on teardown. Bush geometry belongs to its group. Seasonal plant buffers belong to the nursery. The short grass is illustrative ground cover and is excluded from the plant count. Tree leaves use a backlighting approximation. Water uses the Reflector camera and texture matrix, an analytic basin, animated wave normals and simulated caustic bands. The preview stills in views come from the interactive Garden camera.

### Native border and light study

Open ?view=garden for the courtyard, ?view=pool for the waterline, or
?view=border for the planted edge. Edit garden → Plant or Edit pool → Pool
offers Late sun and Midday. These are illustrative shadow, sky, pool-glint
and lighting studies, not an astronomical calculation or a site report.

Three editable mamaku replace the opening cypresses, which remain available
in the palette. src/border.mjs adapts Assembl’s shared/garden/fern.mjs into
instanced nursery parts with their original local transforms. New procedural
Carex testacea blades carry a root-to-tip bend weight. Wind pauses with
reduced motion. The shadow and reflection caches use the resting foliage
pose between edits. All species, including mamaku, participate in the plan,
growth, cost and undo paths. These are visual approximations, not botanical
scans. No third-party plant models or image plates were used.

The two JPEGs in views/ are direct exports of the 3D canvas on the opening
Garden route, with reduced motion. The initial still is labelled and is
removed on WebGL startup. Validate hardware performance separately; a
software WebGL screenshot does not establish mobile frame rate.

## Ground and reflection detail

The lawn uses the sRGB albedo and OpenGL normal from [Grass 004 by ambientCG](https://ambientcg.com/view?id=Grass004) under [CC0](https://docs.ambientcg.com/license/). The 1K-JPG archive has SHA-256 `4b63495f459db8481f4d5144e4e9069345c81cf898cc71f2216f5dd3bb344469`. The two mobile WebP derivatives are 768 px and 512 px square. The surface repeats at the source scale of 1.4 m, with local blade geometry and contact shade. The textures load independently of the controls.

Pool and glazing reflections use a reduced index for distant subpixel detail. The camera, picking, dimensions and brush still use the full model. The last camera position after an orbit always triggers a new reflection.

## The bush behind the wall

`views/bush.webp` (`-m` for phones) is one path-traced picture of scanned trees, wrapped round the garden and relit for each time of day. It is illustrative and sits outside the costed garden. The trees are Poly Haven scans (CC0): island_tree_01 and 02, tree_small_02, searsia_lucida. They are not New Zealand species. The script is `tools/hedge.py`.
