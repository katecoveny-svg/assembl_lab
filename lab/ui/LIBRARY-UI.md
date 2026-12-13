# assembl lab UI rules

One UI for the lab: the library (`/`, `/catalogue/`) now, and every tool's own chrome next. The tool-restyling job
should match these rules exactly. Tokens and components: `lab/ui/library.css`. Behaviour: `lab/ui/library.js`.
Both library pages are written by `tools/catalogue/library.mjs` from `catalogue/tools.json`; never edit `index.html`
or `catalogue/index.html` by hand. Brand source: `docs/assembl-brand-system.md` (company repo).

## 1. Ground and colour

- Chrome is paper `#FFFDFB`; the one quiet band is chalk `#F5F1F2`. No dark page grounds, no plum sections, no
  gradients, no glass (`backdrop-filter`), no tinted wash over a 3D scene.
- Deep plum `#240B21`: headlines, names, buttons, active states. Muted plum `#654A4E`: secondary words on paper.
  Dusty rose `#916A70`: focus ring and the active-shelf mark only. The colour on screen comes from the 3D itself.

## 2. The feature and the catalogue cards

- The Lab home opens with one full-width feature and a single page heading ("The lab."). The feature uses a first-party poster immediately and may progressively enhance to the live tool scene. Always provide a direct link, an explicit pause control for motion and a functional still fallback.
- Two companion studies follow the harbour at editorial scale. The home index is a compact illustrated list. The full image grid is on /catalogue/. Keep all families searchable on both pages.
- Art comes from the actual tools. Preserve a sharp poster and the intended point of interest. Use recorded scene motion only when it is just as clear as the still, try it on a phone, and budget your sources. Don’t use synthetic scenery to imply what a tool actually looks like.
- Each card has a shelf label, title, one purposeful line, and up to three direct links to optional views or companion pages. Keep those secondary links distinct from the card’s main destination.

## 3. Labels

- No quality grades (no "Prototype", "Beta", "Live"): only showcase tools are shown.
- A truth label appears only where the content is not real data: `Simulation`, `Illustrative`, `Concept`,
  `Generated images`. IBM Plex Mono 500, 11 px, uppercase, 0.08em tracking, a small dotted ring before it.

## 4. Type

- Instrument Sans 400/500 only; IBM Plex Mono 500 only for kickers, truth labels, counts and the footer line.
- Type stays legible and still while artwork moves; preserve focus, use deliberate spacing, and avoid hiding the title until a scroll animation runs.
  leaves; the line and links fade in after. The opening headline rises once on load.

## 5. Motion

- Gallery motion is tied to an explicit tide selection. The still is always a valid state; no JavaScript required.
- One live WebGL feature is permitted. Start it only when it is in view, and pause when it is offscreen or the tab is hidden. Reduced motion or Save-Data keeps the still until a selection and never starts continuous animation. Keep each gallery card free of WebGL.
- Recorded tile loops are optional and lazy; never require one to understand the tool.

## 6. Navigation

- One slim paper bar (60 px; 56 px on phones), hairline under it: wordmark `assembl.` (rose dot) + `lab`, the shelves
  by short name, `Everything`, an outlined `assembl.co.nz ↗` pill. The shelf in view gets a rose underline.
- Phones: wordmark and a `Shelves` button; the shelves open as a paper sheet under the bar (52 px rows). Without
  script, the links show as a wrapped row.
- `Everything`: an editorial image grid (poster, title, one line, truth label, and also-inside links), with
  search and shelf chips. The archive is linked once, in small type, and lives on `/catalogue/#archive`.

## 7. Controls (library and tools alike)

- Primary button `.lib-btn`: deep plum pill, paper text, 52 px (44 px minimum), lifts 2 px on hover, 97% on press.
- Chip / segmented choice `.lib-chip`: paper pill, hairline, 44 px; chosen = plum fill (`aria-pressed`).
- Secondary action: plum text, underlined, 44 px target. Focus: 3 px rose ring, always visible.
- Inputs: paper, 1 px plum-24% border, pill radius, 48 px, 16 px text (no zoom on iPhone).

## 8. Rules for each tool's own chrome (for the tool-restyling job)

- Top bar: the same slim paper bar as the library (wordmark back to `/`, the tool's name, at most two actions on
  the right such as Share, and nothing else). No second bar.
- One panel style: opaque paper `#FFFDFB`, 1 px hairline `rgba(36, 11, 33, .12)`, radius 16, shadow
  `0 18px 40px -24px rgba(36, 11, 33, .28)`, 20 px padding, plum text. Not glass, not plum, no blur.
- Where panels may sit: desktop, one column docked to the right edge (max 360 px) or a single strip along the bottom
  (max 96 px tall); never floating over the middle of the scene, never over the subject. Phones: one bottom sheet,
  collapsed by default to a 64 px handle with the tool's one main control; the scene keeps at least 60% of the screen.
- Scene buttons (views, presets, seasons): `.lib-chip`s in one row along the bottom strip, scrolling sideways inside
  the strip on phones (the page itself never scrolls sideways).
- Status line: one mono line at the bottom-left of the scene, 11 px, muted plum on light scenes and paper on dark:
  data source and date for live data, or the truth label.
- The "Drawn live in your browser. Not a photograph." line stays on every live 3D tool, in that status line.
- Every tool should open on its hero state (the view its library scene shows): a preset and a camera, nothing else, ideally reachable by URL (for example `?hero=1`).

## 9. Data (`catalogue/tools.json`, version 2)

- `groups`: shelves in order (id, name, short, lede, optional alias anchor). Adding the Health shelf is one entry here
  plus its tool.
- `tools`: one entry per tool family, best first; `featured: 1` opens the page; `inside` + `scene: true` adds a
  featured "inside" screen after its parent; `also` (at most three links); `label` (truth only); `poster`, `loop`
  or `stills`; `place`, `mplace`, `ink`, `fx`, `fy`, `mfx`; optional `phone_url`.
- `archive`: earlier versions and duplicates, kept reachable on `/catalogue/#archive`. Never list a broken page or
  anything private there.
- `node tools/catalogue/library.mjs --check` fails if a page is out of date, a listed tool has no poster, a named loop
  or still is missing, or any link does not resolve to a file in the repo.

## 10. Copy

- Plain New Zealand English, lowercase `assembl`, macrons always (Tāmaki Makaurau, Waitematā, tūī, Rūaumoko). One
  plain line per tool on what you can do with it. No hype, no invented numbers, no claim that a simulation is live.

### Harbour edition sources (#609, 8f32f82)

- `catalogue/media/harbour*.webp`: Chromium native canvas export of `/waitemata-tides/?view=harbour&capture&still&at=1797134820`, width/height 1440×810 and 650×688 at DPR 1. Low tide, 13 Dec 2026 17:07 NZDT. This fixed cover is an illustration, not the current tide. Buttons load the same scene and Auckland station 070 predictions for the selected event nearest Auckland noon, then deep-link that exact epoch. Source: Crown copyright LINZ tide predictions (CC BY 4.0).
- `catalogue/media/courtyard*.webp`: Chromium screenshot of the default canvas only, `/nz-planting-studio/garden-pool/?view=pool`, 1820×930 viewport, reduced motion, DPR 1; 1820×787 canvas. Both studies served from this repo; the tool uses its pinned Three 0.187.0. WebP quality 86 with 480/960 derivatives. `fullWidthSource` means use the unsuffixed poster itself at its native width.
- Aquarium reuses the existing first-party catalogue captures. No borrowed screenshots or new third-party media.
