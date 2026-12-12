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

## 2. The scene (library)

- Each tool is one full-screen, edge-to-edge scene: `height: 100svh - nav`, no margin, no radius, no card. It opens
  on the tool's single best close-up, captured from the tool itself at device pixel ratio 2 (desktop: 2880 x 1800,
  served by `srcset` at 2880, 1920 and 1280 wide) and, for phones held upright, a separate portrait capture at ratio 3
  (1170 x 2532, and 780 wide). Never upscale: a picture is shown only from a source at least as large as its box.
- Sharp and still beats moving and soft. A loop is used only when it is filmed at ratio 2 (at least 1920 x 1200; the
  opening scene 2560 x 1600) and a 100% crop of a frame is as crisp as the poster; otherwise the poster carries a slow
  scroll-tied drift (a few per cent of travel, never a scale above 1 at rest, no CSS blur or filter on a scene).
- On phones the portrait capture is used, positioned around the subject (`fx`/`fy`, `mfx` in the data).
- Words sit over the calm part of the frame named in the data (`place`: tl, tr, bl, br; `mplace` for phones) in plum
  (`ink: dark`) or paper (`ink: light`) with only a soft halo in the ground's own colour. Never a panel, pill or card
  on a picture, never over the subject.
- Order of words: small mono kicker (the shelf, or "Inside <tool>"), the name (500, 46 to 112 px, -0.055em), one
  plain line, then `Open` (text with a rule that lengthens on hover) and up to three "also inside" links.
- The whole scene is the link (stretched from the name). Choosing it pushes the scene in to fill the screen (View
  Transitions where supported, a scale fallback), then the tool loads. Phones may open a phone-ready version
  (`phone_url`).
- The opening screen is the first scene, with the page's only `h1` ("The lab.") and one line above the tool's name.

## 3. Labels

- No quality grades (no "Prototype", "Beta", "Live"): only showcase tools are shown.
- A truth label appears only where the content is not real data: `Simulation`, `Illustrative`, `Concept`,
  `Generated images`. IBM Plex Mono 500, 11 px, uppercase, 0.08em tracking, a small dotted ring before it.

## 4. Type

- Instrument Sans 400/500 only; IBM Plex Mono 500 only for kickers, truth labels, counts and the footer line.
- Kinetic type is tied to scroll: names rise word by word out of a clip as their scene arrives and lift away as it
  leaves; the line and links fade in after. The opening headline rises once on load.

## 5. Motion

- Scroll-tied only, transforms and opacity only, one number per scene (`--p`: 0 entering, .5 centred, 1 leaving),
  moved by CSS scroll-driven animations or by `library.js` (one passive listener, one rAF, scenes in view only).
  The resting value is the finished frame, so no script still shows everything.
- Loops are lazy (attached 60% of a screen ahead), play only while at least 55% in view (one on phones, two on large
  screens), pause off-screen and in hidden tabs. Reduced motion and Save-Data: posters only, gentle fades, no travel.
- No WebGL, canvas or smooth-scroll library on library pages.

## 6. Navigation

- One slim paper bar (60 px; 56 px on phones), hairline under it: wordmark `assembl.` (rose dot) + `lab`, the shelves
  by short name, `Everything`, an outlined `assembl.co.nz ↗` pill. The shelf in view gets a rose underline.
- Phones: wordmark and a `Shelves` button; the shelves open as a paper sheet under the bar (52 px rows). Without
  script, the links show as a wrapped row.
- `Everything`: a compact list (16:10 thumbs, radius 12, name, one line, truth label, also-inside links), with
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
