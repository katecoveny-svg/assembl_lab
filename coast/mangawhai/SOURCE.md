# Mangawhai coast: what it is, what is real, what is not

`/coast/mangawhai/` is an **illustrative** 3D model of a sand spit like Mangawhai's: the open surf beach on one side, the
sheltered harbour on the other, foredunes planted with pīngao and spinifex, a roped-off nesting area with tara iti, and the
heads to the north. It replaces two of Kate's earlier Gemini prototypes ("Mangawhai Dunes & Erosion" v3.1 and "Mangawhai
Spit & Tara iti", 3 Dec 2026), rebuilt from scratch in the lab's look.

## Nothing here is measured

- The ground, dunes, harbour, heads and islands are shaped in code (`scene.js`, `ground()`), not taken from a survey.
- The page models **no erosion rates, no dates, no storm heights and no hazard lines**. The Storm button raises the water
  and the surf for illustration and says so on screen. For real coastal hazard information the page points to Northland
  Regional Council.
- The earlier prototypes showed invented figures (accreted sand in m³, "72 % storm erosion reduction", plant and NZD
  schedules, a "Cyclone Gabrielle +1.8 m surge", a "1978 +1.8 m" storm, "University of Auckland LiDAR"). None of them
  was sourced, so none was carried over.
- Real ground was tried and not used: the public AWS Terrain Tiles for this area (built from the LINZ 8 m DEM) are too
  coarse and noisy along the Mangawhai shore to stand for the spit. The right source would be the LINZ Northland LiDAR
  1 m DEM (CC BY 4.0, Toitū Te Whenua LINZ). If it is used later, the page must name it and its licence.

## Tara iti

Facts on the page come from the Department of Conservation's tara iti page
(https://www.doc.govt.nz/nature/native-animals/birds/birds-a-z/nz-fairy-tern-tara-iti/): threat status Threatened –
Nationally Critical; Mangawhai is one of four regular breeding sites; nest sites are roped off and signed. No numbers of
birds or pairs are given. The birds and the fenced area in the scene are illustrative and are not placed at a real nest
site. The bird is modelled from its well-known look: small and slim, white, pale grey wings, black cap that stops short
of the bill, orange-yellow bill and legs.

## Code and parts

| Part | Source |
|---|---|
| three.js r170 | `/assets/vendor/three/` (MIT), served from the lab, no outside hosts |
| Fonts | `/lab/v3/` (Instrument Sans, IBM Plex Mono), served from the lab |
| Scene, water, plants, birds | written for this page (assembl) |

Checks: `?view=spit|dunes|tara`, `?storm=1`, `?ui=0`, `?quality=low`, `?still`. With reduced motion the scene is drawn
once and redrawn only when dragged; without WebGL 2 the page shows `poster-wide.webp` / `poster-tall.webp` and the words.
