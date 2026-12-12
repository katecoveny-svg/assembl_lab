# House studio

Run node build.mjs and serve dist at its root. Open /architecture/house/?hero=1. This review build leaves the original bundled configurator and paid image buttons untouched. It uses the MIT Three.js version and notice pinned in the garden studio. Shared studio.mjs provides orbit, keyboard movement, render-on-change, history, still capture and the editable indicative NZD schedule. Geometry, cameras and the lighting study live in src.

Waiheke Tent House uses the earlier lantern study’s 7.6 m span, 7.9 m ridge, 10.8 m length and 5.2 m deck depth. The pavilion is a new illustrative layout. House dimensions are editable centre-line assumptions. Areas are gross projections of the drawn shell, before deductions for mullions, fixings, openings and waste. The roof includes the modelled overhang. The loft is counted separately. Furniture and fixtures are context, outside the schedule. The controls use the four original Waiheke lighting channels and preset intensities, simulated with real-time point lights. No illuminance, site or compliance assessment.

Review both houses in Exterior, Living, Kitchen, Inside, Profile and Plan. Switch to the roof cutaway for the plan. File imports use the repository root layout. The original parcel, AR, paid photography and video workflows remain in the original configurator and are outside this draft.

The Tent House is an interpretation of supplied photographs and sections. The overhang is an editable assumption. The rear ridge finishes at an illustrative 220 mm upstand. Source assumptions are in src/model.mjs. The glazed face sits behind the highest point. Both sheet surfaces including the projecting triangles are measured from the same triangles used to render the exterior. The deck and loft use gross rectangular areas and the cladding line covers the rear triangle. Plan and cutaway preserve those quantities. Profile shows the ridge slope. Four independent light groups serve kitchen, loft, living room and stair. Shared garden/fern.mjs builds a reusable tree fern crown from subdivided fronds, with no photographic plates. The studio uses Three.js r187 under its MIT notice.

## Woodland planting

Grove is the oblique check for foreground clearance. Compare it with Exterior and Profile in landscape and portrait, then orbit past the front left mamaku. The woodland is illustrative. It combines a tapered branch framework, curved leaf sprays, tree fern crowns and harakeke. The understorey uses shorter illustrative forms. No surveyed plant inventory or photography is used.

The shared garden modules woodland.mjs and fern.mjs build the two procedural leaf textures in memory once. Each cutout carries a terminal twig or a secondary frond, with separate UVs on curved strips. The frond axes and leaflets use the same seeded instance transforms. Pass woodland a list of [x, ground, z, radius, height] placements and treeFerns a list of [x, ground, z, trunk height, radius]. These modules use the existing MIT Three.js dependency.

## Room and planting review

Open the house with `?view=living`, `?view=kitchen`, `?view=outlook` or `?view=grove`. Add `&time=dusk` or `&house=pavilion` for the other lighting or house. Without these options the opening view stays on the daylight Tent House. Outlook looks from inside through the glazing. Check both aspect ratios, change fabrics and stone, then compare the four lighting controls and All off.

Both houses use src/interior.mjs for procedurally woven surfaces, shaped upholstery, stone worktops with sink openings, lighting fixtures and furniture. Contact shading and material response are illustrative. No new quantities or prices are assumed. The furniture arrangement is a concept at the default dimensions and is not a clearance assessment.

Shared garden/understory.mjs takes kawakawa placements in the same format as woodland, with a radius and height scale. The tree ferns share three crown forms, with younger foliage, curling tips and spent fronds. The studio retains one set of woodland, fern and kawakawa buffers across light and finish edits. Changing house, width, length or deck replaces this set. All the new geometry and textures are generated locally with the existing Three.js dependency.

## Coastal house and selections

`?house=coastal` selects the black-clad house. The old plain Architecture paint-mode link opens it through the scoped Pages route. Existing embeds, extra parameters and `?studio=architecture&legacy=1` keep their prior path. The old freehand garden and proposal workflows remain in the original tool. The coastal frontage and the Tent House rear joinery are illustrative studies. The reference photos establish the sequence of dining, stair and kitchen. This is not a measured plan. The concealed service rooms beyond the dark kitchen core remain unresolved. Review the layout before using any dimensions. The coastal openings are deducted from the perimeter. Chimney, trim, returns, deck furniture and fittings outside the selection list are excluded.

Choose **Edit house → Specify**. A selected board changes the actual courses, thickness and stock lengths on all three houses. Count rows across deck depth with editable gap, cut the number of whole lengths needed across each row and round up extra stock once. Equal segments show conceptual joints. End trimmings are not credited. The generic deck line becomes a separate unpriced support line to avoid double counting. The selected mixer is one unit. Shading, profiles, colours, joints and fitting shapes are illustrations. Confirm dimensions, availability, installation requirements and suitability with suppliers.

Static public NZ price references checked 13 December 2026 appear in src/products.mjs. Mitre 10 retail prices include GST per https://www.mitre10.co.nz/payment. Use listed RRP for the black mixer. The price list includes GST. Convert each unit price to cents excluding GST at 15% for the existing Costs schedule and allow an override or blank. The comparison shows listed prices. The product CSV records chosen quantities, product codes, effective rates and price basis, source links and snapshot date. The source date does not date a user's own quote. Delivery, fixings and installation are excluded. There are no sponsors or trackers. Review links accept recognised product codes only, for example `?house=coastal&board=386343` and `?view=kitchen&mixer=T101KM`. A link cannot override prices.

Wind moves leaf sprays, fern ribs and fronds in a shared shader field. Shadows remain static and mirrors refresh when the view changes. Still and reduced motion hold the foliage steady. Compare both settings with Gusts from Grove. Test the adjustable deck and cost export in portrait as well as landscape.

## Study, site and short clips

Open `?house=coastal&view=kitchen&study=lighting&pendant=77113` and choose Light. Compare the linear fitting with an approximate eight-globe pendant. The palette also works in the Waiheke Pavilion. The presets retain the camera. The cove and uplights use simulated light sources. The arrangement of arms, light output and colour are illustrative. One selected pendant assembly enters the schedule. Confirm the listed clearance product and required suspension with the supplier.

Site uses the existing same-origin POST lookup at `/api/garden-site`. Search by address, choose a result and adjust grid offsets in metres and clockwise rotation. This is a scaled diagram of the house and deck against the LINZ primary parcel. The offsets have no effect on the lighting, quantities, terrain or 3D camera. No address, coordinates or parcel enter design history or video. The map stays in this tab only.

Use Record a clip inside Edit house. Short silent clips include a concept label. The shared recorder takes the centre crop of the canvas at up to 30 frames per second. Review actual output on a supported mobile browser before publication. Download before leaving the page. Test portrait and landscape with the editing panel both open and closed. Run `node --test shared/design/clip.test.mjs shared/design/parcel.test.mjs` at repository root.
