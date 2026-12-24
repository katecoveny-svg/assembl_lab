# Yacht studio

The [Bay of Islands](BAY.md) is the opening scene. Select Waitematā over the canvas or use ?location=waitemata&view=harbour. The setting changes only the illustrated surroundings and helm label; it is independent of the tides tool.

Open /architecture/yacht/?hero=1 on the preview. Run node architecture/yacht/build.mjs to test and create the static dist tree. Serve dist at the root. Readable ES modules are the entry point in both builds. Three.js r187 and its matching addons are loaded by import map, with the MIT notice included in the garden package. Font requests use the same styles as the garden.

This draft studies the Aotearoa 64 as a low sport cruiser with an raked stem, wraparound windscreen and cockpit terraces. The hull form, adjustable dimensions, cabin, islands, sky and wind effects are illustrative. No live sea conditions, passage estimates or stability calculations. Existing fleet and marine routes remain unchanged while the draft is reviewed.

The station model in src/model.mjs produces the triangles measured in the schedule and rendered by src/scene.mjs. The schedule includes gross deck area under the saloon. Upper transom and side finishes include window openings. Both terrace faces count once each whether stowed or deployed. Fittings, underwater areas, installation, wastage and unpriced items are excluded. Prices are user inputs.

shared/design/studio.mjs supplies the responsive stage, keyboard orbit, history, screenshots, controls and priced CSV export. Its source is identical to the independent house draft. shared/garden/surface.mjs supplies daylight, finishes and the reflection cache. The water shader changes the reflected view with a directional wave field, leaving geometry stationary. Reduced motion holds the water still.

## The room inside

src/room.mjs draws the saloon and the helm: the same room, from the same files, as the lab's front page (agency-home/showcase/moonrise/saloon, made by agency-home/tools/boat-saloon). It was modelled in code at real sizes and its light traced once, in two parts: what the evening gives, and what her lamps give. The page scales the two for the hour and the lamps, and changes the fabric, joinery and stone over them. That is an approximation: the traced light always comes from a sunset, whichever hour is chosen.

scene.mjs draws the boat's shell alone when asked (hollow), and hangs this page's working displays on the new helm. The open express has no roof, window posts or doors, so those lists of the room are left out. If the room's files can't be loaded, the page draws the plain cabin it had before.
