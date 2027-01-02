# assembl lab UI rules

One UI for the lab: the library (`/`, `/catalogue/`) now, and every tool's own chrome next. The tool-restyling job
should match these rules exactly. Tokens and components: `lab/ui/library.css`. Catalogue behaviour: `lab/ui/library.js`. Homepage: `lab/ui/home.css` and `lab/ui/home.js`.
Both library pages are written by `tools/catalogue/library.mjs` from `catalogue/tools.json`; never edit `index.html`
or `catalogue/index.html` by hand. Brand source: `docs/assembl-brand-system.md` (company repo).

## 1. Ground and colour

- Chrome is paper `#F9F6F2`; the one quiet band is blush `#F1EAE9`. No dark page grounds, no plum sections, no
  gradients, no glass (`backdrop-filter`), no tinted wash over a 3D scene.
- Plum ink `#33212F`: headlines, names, buttons, active states. Muted plum `#5D4B58`: secondary words on paper.
  Dusty rose `#916A70`: focus ring and the active-shelf mark only. The colour on screen comes from the 3D itself.

## 2. The feature and the catalogue cards

- The Lab home opens with the live Yacht studio. The second full-width view is the Auckland LiDAR flight, driven by the flight stops and a native range control. Keep the search, grid and archive in /catalogue/ behind All tools. The standalone flight keeps its own address.
- The index is an image-led catalogue: a wall of pictures in rows of two and three (`wall.css`), two columns on tablets and one on phones. Each has a name and one line. Search and shelf results use an even grid. The archive uses the regular grid too.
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

- Gallery motion is subtle poster depth tied to scroll. Native scroll timelines and the visible-only animation frame fallback use the same short range. The still is always a valid state; no JavaScript required.
- Only one scene may draw at once. Pause the yacht before mounting the flight, then unload the flight before resuming the yacht. Use the stills for reduced motion, Save-Data or unavailable WebGL. Keep the two survey endpoints and direct links available.
- Recorded tile loops are optional and lazy; never require one to understand the tool.

## 6. Navigation

- Keep All tools visible on the homepage at phone and desktop sizes. Keep the catalogue filters linkable. Forward the old shelf hashes to that catalogue and preserve #flight and #lidar-about on the standalone flight page.
- `Everything`: an editorial image grid (poster, title, one line, truth label, and also-inside links), with
  search and shelf chips. Earlier versions are not listed anywhere (2 January 2027): they keep their addresses, and `archive` in `tools.json` remembers them.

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
- `archive`: earlier versions and duplicates. A record only: nothing on the site lists them. Never list a broken page or
  anything private there.
- `node tools/catalogue/library.mjs --check` fails if a page is out of date, a listed tool has no poster, a named loop
  or still is missing, or any link does not resolve to a file in the repo.

## 10. Copy

- Plain New Zealand English, lowercase `assembl`, macrons always (Tāmaki Makaurau, Waitematā, tūī, Rūaumoko). One
  plain line per tool on what you can do with it. No hype, no invented numbers, no claim that a simulation is live.
