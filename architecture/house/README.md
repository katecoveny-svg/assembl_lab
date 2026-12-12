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
