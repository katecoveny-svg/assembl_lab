# Matariki sky: sources, licences and checks

A stylised sky drawn live in the browser from catalogue data. Not a photograph. The stars are real and in their
true places for the place and time chosen; the glow, the Milky Way band, the horizon and the water are drawn.

## Names in te reo Māori

### The nine stars of Matariki

**The cultural hold (default).** `SHOW_STAR_MATCHING` in `sky.js` is `false`. While it is, the page names the
cluster as a whole, lists the nine names as Te Papa publishes them (Matariki, Pōhutukawa, Tupuānuku, Tupuārangi,
Waitī, Waitā, Ururangi, Waipunarangi, Hiwa-i-te-Rangi), and ties no name or association to an individual star;
bright stars carry catalogue names only. Lifting the hold is Kate's decision after cultural review. To preview
the matching below without lifting it, open the page with `?matching=1`.

The table below is what the preview shows:

| Name on the page | Catalogued star | One-line association on the page |
|---|---|---|
| Matariki | Alcyone (η Tau) | People's health and wellbeing |
| Pōhutukawa | Sterope (21 Tau; IAU name Asterope) | Those who have passed on |
| Tupuānuku | Pleione (28 Tau) | Food gathered or harvested from the soil |
| Tupuārangi | Atlas (27 Tau) | Things that grow up in the trees: fruits, berries and birds |
| Waitī | Maia (20 Tau) | Freshwater and the foods that come from it |
| Waitā | Taygeta (19 Tau) | The ocean and the foods that come from it |
| Waipuna-ā-rangi | Electra (17 Tau) | Rainfall |
| Ururangi | Merope (23 Tau) | The winds |
| Hiwa-i-te-rangi | Celaeno (16 Tau) | The attainment of goals |

- **Matching of names to stars, and the associations:** Stardome Observatory & Planetarium, "The Matariki star
  cluster", Science Learning Hub – Pokapū Akoranga Pūtaiao, University of Waikato,
  https://www.sciencelearn.org.nz/resources/2322-the-matariki-star-cluster (checked 7 December 2026). The
  associations are that page's, plainly reworded; nothing is added.
- **The nine names:** Te Papa Tongarewa, "The Matariki star cluster – are there seven or nine stars?",
  https://tepapa.govt.nz/digital-museum/explore-digital-museum/matariki-maori-new-year/matariki-regional-variations/matariki
  (checked 7 November and 7 December 2026). Te Papa lists the nine names but does not match them to stars.
- **Matariki as the name of the cluster and of its brightest star (Alcyone):** Te Papa, "What is Matariki?",
  https://www.tepapa.govt.nz/what-matariki.
- **Spellings.** Sources differ: Te Papa writes Waipunarangi and Hiwa-i-te-Rangi; the Science Learning Hub writes
  Tupu-ā-nuku, Tupu-ā-rangi, Waipuna-ā-rangi and Hiwa-i-te-rangi. The page uses Tupuānuku, Tupuārangi,
  Waipuna-ā-rangi and Hiwa-i-te-rangi and says that spellings vary between iwi and hapū.
- **Not consulted directly:** Professor Rangi Mātāmua, *Matariki: The Star of the Year* (Huia, 2017). The
  nine-star account above is the one his work has made widely known, but this page was checked against the two
  web sources above, not the book. A cultural adviser should confirm the matching and spellings against it.
- **Status.** The cultural layer is a draft, pending cultural review. The page says so, and stays
  `noindex` until it has been. Different iwi hold different kōrero about Matariki (some name seven stars; some
  mark the new year by Puanga). The page holds no karakia, whaikōrero, mihimihi, pepeha or waiata, and no
  kōrero beyond the published one-line associations.

### Other stars

Names as given by Te Ara, the Encyclopedia of New Zealand (checked 7 December 2026):

- "Matariki in the night sky", https://teara.govt.nz/en/diagram/5159/matariki-in-the-night-sky : Tautoru (Orion's
  Belt), Puanga (Rigel), Takurua (Sirius), Taumata-kuku (Aldebaran).
- "Ranginui – the sky: origin of the celestial bodies", https://teara.govt.nz/en/ranginui-the-sky/page-4 :
  Te Ikaroa (the Milky Way), Atutahi (Canopus), Rehua (Antares), Whānui (Vega), and again Takurua, Puanga, Tautoru.

Left out because no name was confirmed in the sources read for this page: the Southern Cross, the Pointers, the
Magellanic Clouds, the planets and the Moon. They are drawn; the planets and Moon carry English labels only.

### Dates

Matariki Advisory Group, "Matariki dates 2022 to 2052" (MBIE),
https://www.mbie.govt.nz/assets/matariki-dates-2022-to-2052-matariki-advisory-group.pdf.

## Star data and licences

| What | Source | Licence |
|---|---|---|
| Cluster members (454 stars to Gaia G 15) | ESA Gaia DR3 (ESA/Gaia/DPAC), simple kinematic selection: see `scripts/build-matariki-sky-data.py` | CC BY-SA 3.0 IGO |
| The sky to magnitude 6.5 (8,906 stars), names, HIP/HD numbers | HYG database v4.4, David Nash (astronexus), https://codeberg.org/astronexus/hyg | CC BY-SA 4.0 |
| Fainter stars, magnitude 6.5 to 9.0 (74,556 stars) | HYG v4.4, built by `matariki-sky/tools/build-faint.mjs` | CC BY-SA 4.0 |
| `data/stars.json`, `data/faint.bin` (derived) | from the above | CC BY-SA 4.0 (attribution on the page and in the embed) |
| Cluster distance 136.2 ± 1.2 pc | Melis et al. 2014, *Science* 345, 1029 | citation |
| Horizon frame, rise times, twilight, Moon and planets | Astronomy Engine 2.1.19, Don Cross | MIT |
| Rendering | three.js r170 | MIT |
| Almanac values for the check | US Naval Observatory Astronomical Applications API (celestial navigation data) | US Government work, public domain |

HYG is CC BY-SA, not public domain. The Yale Bright Star Catalogue (public domain) would cover the 9,110 brightest
stars, but the page already carried HYG with attribution and uses its names and identifiers, so HYG stays and the
credit line stays on every view, including `?embed=hero`.

Star positions are J2000 with no proper motion applied. Atmospheric refraction is in the rise times but not in
the drawn star field.

## What is drawn, not data

- **Te Ikaroa, the Milky Way** (`milkyway.js`): about 320,000 points (120,000 on phones) placed by a simple
  density model in galactic coordinates. Not catalogued stars. Its plane, centre, the Coalsack and the Magellanic
  Clouds sit at their real coordinates; brightness and dust lanes are approximate.
  Its diffuse light is the same model evaluated per texel on the GPU once at load (`sky.js`, `mwBakeFS`) into a
  galactic-coordinate map, so the glow and the points share one set of dust lanes. Drawn, not measured.
- **Horizon and water** (`land.js`): a stylised north-east facing shoreline with tī kōuka, ponga and harakeke in
  silhouette. Not surveyed. From Tāmaki Makaurau the skyline carries a low volcanic outline in the manner of
  Rangitoto; it is not placed by bearing from any particular beach.
- **Star drawing.** Each star is a crisp point whose core width and brightness follow its flux (10^(0.4 × the
  magnitudes it sits above the current limit); only the few brightest in view carry thin four-way diffraction
  glints. Colour is approximate, from the colour index.
- **Glow, diffraction spikes, twinkle, dawn colours, the blue nebulosity around the cluster and the occasional
  shooting star** are drawn effects. Extinction and reddening near the horizon follow a standard airmass formula
  (Kasten & Young 1989) with a typical 0.2 magnitude per airmass.
- **The Moon** is placed from Earth's centre (up to about a degree from its place as seen from the ground), and
  its light does not wash out the sky.

## Deterministic checks

`node --test matariki-sky/tests/astronomy.test.mjs` (no network; the almanac values are saved in
`tests/usno-celnav-2027-06-26T1815Z-auckland.json`). Result on 7 December 2026:

| Check | Result |
|---|---|
| 30 navigational stars, page code vs USNO almanac, Tāmaki Makaurau (36.85° S, 174.76° E), 06:15 NZST 27 June 2027 | mean error 0.36′, worst 1.76′ (Rigil Kentaurus, whose own motion since 2000 is about 1.7′). Aldebaran (Taumata-kuku), the nearest almanac star to Matariki: 0.28′ |
| Matariki (Alcyone) alt/az, page code vs an independent textbook calculation (Meeus precession and sidereal time) | page alt 10.487° az 48.738°; independent alt 10.488° az 48.739°; difference 0.11′ |
| Matariki's rising | 05:06 NZST towards 59.3° (east-north-east); astronomical dawn 06:01 NZST |
| Southern Cross circumpolar from Tāmaki Makaurau | lowest any of its four stars gets in a day: 4.12° (Gacrux); textbook value 3.96° |
| Milky Way plane | galactic centre and pole land on their J2000 coordinates to 0.01° |

The USNO almanac does not list the Pleiades themselves, so the direct almanac comparison is on the navigational
stars around them; the Matariki position is checked against the independent calculation.
