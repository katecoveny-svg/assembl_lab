# Boat designer

`index.html` is the boat on a still evening: the same boat, sea, sky, house and saloon as the lab's front page, drawn by the same engine (`agency-home/showcase/moonrise`). There a page scrolls past them; here you go where you like. Drag to go round her. Tap the hull and new paint runs along it from your finger. Tap the cabin to step aboard, the sofa to change its covers, and take the wheel at the helm to bring her round.

- `dusk/src/scene.js`: where you stand, what a finger is on, and the wheel. Bundled with three.js 0.188 into `dusk/scene.min.js` (esbuild, as `agency-home/showcase/moonrise/README.md` describes).
- `dusk/page.js`: the places to stand, the way between them, touches and buttons.
- `dusk/still/`: the page opens on these; they are drawn by the scene itself at the moment it opens. Draw them again if a stand, the hull or the light changes.
- `?view=deck|inside|helm`, `?hull=` (the names the homepage uses) and `?palette=` open it part way along. `?debug=1` gives `window.boat`.

It is a concept. Nothing on the page is a price, a size or a promise. The light in the saloon was traced once for the way she lies at anchor, so it does not follow her when she is turned.

The older studio, with its dimensions, costs and tour, is `studio.html` (/architecture/yacht/studio), and links that ask for something only it can do go there. The rest of this file is about that.

# Yacht studio

The [Bay of Islands](BAY.md) is the opening scene. Select Waitematā over the canvas or use ?location=waitemata&view=harbour. The setting changes only the illustrated surroundings and helm label; it is independent of the tides tool.

Open /architecture/yacht/studio on the preview. Run node architecture/yacht/build.mjs to test and create the static dist tree. Serve dist at the root. Readable ES modules are the entry point in both builds. Three.js r187 and its matching addons are loaded by import map, with the MIT notice included in the garden package. Font requests use the same styles as the garden.

This draft studies the Aotearoa 64 as a low sport cruiser with an raked stem, wraparound windscreen and cockpit terraces. The hull form, adjustable dimensions, cabin, islands, sky and wind effects are illustrative. No live sea conditions, passage estimates or stability calculations. Existing fleet and marine routes remain unchanged while the draft is reviewed.

The station model in src/model.mjs produces the triangles measured in the schedule and rendered by src/scene.mjs. The schedule includes gross deck area under the saloon. Upper transom and side finishes include window openings. Both terrace faces count once each whether stowed or deployed. Fittings, underwater areas, installation, wastage and unpriced items are excluded. Prices are user inputs.

shared/design/studio.mjs supplies the responsive stage, keyboard orbit, history, screenshots, controls and priced CSV export. Its source is identical to the independent house draft. shared/garden/surface.mjs supplies daylight, finishes and the reflection cache. The water shader changes the reflected view with a directional wave field, leaving geometry stationary. Reduced motion holds the water still.

## The room inside

src/room.mjs draws the saloon and the helm: the same room, from the same files, as the lab's front page (agency-home/showcase/moonrise/saloon, made by agency-home/tools/boat-saloon). It was modelled in code at real sizes and its light traced once, in two parts: what the evening gives, and what her lamps give. The page scales the two for the hour and the lamps, and changes the fabric, joinery and stone over them. That is an approximation: the traced light always comes from a sunset, whichever hour is chosen.

scene.mjs draws the boat's shell alone when asked (hollow), and hangs this page's working displays on the new helm. The open express has no roof, window posts or doors, so those lists of the room are left out. If the room's files can't be loaded, the page draws the plain cabin it had before.
