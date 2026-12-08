# Te Whai Sanctuary: a design concept

`/concepts/te-whai-sanctuary/` is a **design concept** made in the assembl lab: imagined overwater villas along a curved
kwila boardwalk in a cove in Pēwhairangi (the Bay of Islands). It is not a real or planned resort, takes no bookings, shows
no prices or reviews, and is not connected to any existing business. (A web search on 9 Dec 2026 found no resort of this
name; there is an unrelated real lodge called The Sanctuary at Bay of Islands near Opua.)

It replaces Kate's two Gemini prototypes ("Te Whai Sanctuary, Pēwhairangi", WebGPU TSL, 5 Dec 2026, and the earlier
"NZ luxury resort visualizer"), rebuilt in the lab's look on WebGL 2, and reuses the lab's own Blender villa
(`villa.glb`, a copy of `architecture/assets/whai-villa-hero.glb`).

## What is real

- The cove, headland, island and bush are shaped in code and are not a surveyed place. The prototypes' map coordinates
  (35.228° S, 174.122° E) were dropped so the concept is not tied to a real shore.
- Invented specifications in the earlier versions ("18 Whai suites", "640 m kwila arc", "titanium-zinc") were not carried
  over. The page says only what the picture shows.
- Building over water in Pēwhairangi would need resource consents; the page says nothing here shows it could be built.
- Pōhutukawa are drawn in flower, as they are in December.

## Code and parts

| Part | Source |
|---|---|
| three.js r170 | `/assets/vendor/three/` (MIT), served from the lab, no outside hosts |
| Fonts | `/lab/v3/`, served from the lab |
| Villa model | `villa.glb`, the lab's own Blender model; merged by material and drawn once per material for all ten villas |
| Cove, water, boardwalk, trees, rays | written for this page (assembl) |

Checks: `?view=overview|villa|headland`, `?look=gold`, `?ui=0`, `?quality=low`, `?still`. The cove draws at once and the
villas join when `villa.glb` (1.2 MB) has loaded. With reduced motion the scene is drawn once and redrawn only when
dragged; without WebGL 2 the page shows the posters and the words.
