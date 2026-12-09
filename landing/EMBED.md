# LiDAR flight: embed contract

Page: `/landing/?embed=hero` (same origin as the lab, or via `https://lab.assembl.co.nz/landing/?embed=hero`).

What it shows: the LiDAR flight only. No lab header, words, callouts or footer, and none of the lab home's "What is
LiDAR?" explainer (the pulse at the tree, its tags and captions stay on the lab home). The small LINZ CC BY 4.0
credit line stays (bottom left). It's a licence requirement, so don't cover or crop it.

The look (Dec 2026, "glowing points"): trees over 2 m above the ground (LINZ DSM − DEM, sorted from buildings by a
labelled rule: green in the aerial photo and uneven on top) glow as soft green-gold points, warmer the taller; roofs
carry quieter, cooler points; bare ground has fine faint returns; the water stays as it was. On load a scan line sweeps
the survey north to south and reveals the points; after that a soft band of light passes over the canopy every 14 s
(off for reduced motion).

Loading: the poster (`still-wide.webp` / `still-tall.webp`, about 100–250 KB) paints first, and the WebGL picture fades
in over it once the overview tile is ready. Detail tiles stream in after that. Total about 5.5 MB, all static.
If WebGL 2 or the data fail, the poster simply stays.

## Messages

Parent → iframe:

```js
iframe.contentWindow.postMessage({ type: 'assembl-hero-scroll', t: 0.42 }, 'https://lab.assembl.co.nz');
```

- `t` is flight progress, 0 to 1. 0 is above the harbour (the canopy rises once on load),
  and 1 is down at the one tree in Auckland Domain. Values outside 0..1 are clamped.
- The iframe has no scroll of its own. Send `t` whenever your page scrolls; it renders only when `t` changes.
- It only accepts messages from these origins: `assembl.co.nz`, `*.assembl.co.nz`, `*.pages.dev`, `*.assembl-studio.workers.dev` (homepage branch previews), `localhost`, `127.0.0.1`.

Iframe → parent:

```js
{ type: 'assembl-hero-ready' }   // all detail tiles loaded (sent once, target '*')
```

## Path (one short descent; since the Dec 2026 lab home rebuild the look is daylight, not the earlier navy night)

| t | place |
|---|---|
| 0.00 | above the Waitematā, the whole city centre in view (the canopy rises once on load) |
| 0.46 | over Auckland Domain |
| 0.80 | the one tree, from a distance |
| 0.92–1.00 | down at the one tree's crown (16.2 m), held |

## Example

```html
<iframe src="https://lab.assembl.co.nz/landing/?embed=hero" title="Auckland from LINZ LiDAR"
  style="position:sticky;top:0;width:100%;height:100svh;border:0" loading="eager"></iframe>
<script>
  const f = document.querySelector('iframe'), track = document.querySelector('#hero-track');
  addEventListener('scroll', () => {
    const r = track.getBoundingClientRect(), t = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
    f.contentWindow.postMessage({ type: 'assembl-hero-scroll', t }, 'https://lab.assembl.co.nz');
  }, { passive: true });
</script>
```

Checks: `/landing/?embed=hero&still=0.5` holds the flight at t = 0.5 with every tile loaded (it's for stills).
On the lab home, `?still=<t>` also takes `&curtain=<0..1>` (the reveal sweep), `&scan=<0..1>` (an idle scan pass) and
`&pulse=<seconds>` (the explainer's pulse; default: landed). `tools/lidar-landing/stills.mjs` renders the posters.

---

# Auckland Live: hero embed contract

Page: `/auckland/live/?embed=hero` (or `https://lab.assembl.co.nz/auckland/live/?embed=hero`).

What it shows: the Auckland Live city only: the open-data photo city (Auckland Council 0.075 m aerial photos on LINZ
heights, 3D buildings, harbour water) with the live buses, trains and ferries moving on it. No search, panels, buttons or
status bar. The small CC BY 4.0 credit line stays bottom left (licence requirement; don't cover or crop it). Google 3D
tiles are never used in this mode, so it costs nothing.

Loading: a poster (`/catalogue/shots/auckland__live.webp`) paints first; the 3D city fades in over it once a few frames
have drawn. If WebGL fails the poster stays.

## Messages

Parent → iframe: `{ type: 'assembl-hero-scroll', t }`, `t` from 0 to 1 (clamped). Same allowed origins as the LiDAR
flight: `assembl.co.nz`, `*.assembl.co.nz`, `*.pages.dev`, `*.assembl-studio.workers.dev`, `localhost`, `127.0.0.1`.

Iframe → parent: `{ type: 'assembl-hero-ready' }` once the city has drawn (sent once, target `'*'`).

| t | camera |
|---|---|
| 0.00 | Harbour, in the LiDAR look (fine points over deep plum) |
| 0.00–0.18 | the points thin out and the photo city comes up underneath |
| 0.50 | City (Sky Tower and the CBD) |
| 1.00 | Ferry Building, close in |

Checks: `?embed=hero&t=0.5` holds the camera at that point without any messages; `&look=0` or `&look=1` pins the LiDAR /
photo mix (for stills).

---

# Matariki sky: hero embed contract

Page: `/matariki-sky/?embed=hero` (or `https://lab.assembl.co.nz/matariki-sky/?embed=hero`).

What it shows: the sky only: the pre-dawn north-east from Tāmaki Makaurau on 27 June 2027 at 06:15 NZST, with the
horizon in silhouette and still water. No lab header, title, controls, hints or footer. The small credit line
stays bottom left ("Stars: HYG v4.4 and Gaia DR3, CC BY-SA. Milky Way band, horizon and water are drawn."). The
star data licence asks for it, so don't cover or crop it. It is a stylised sky drawn from catalogue data, not a
photograph; say so near it if the page around it does not.

Loading: a poster (`/matariki-sky/still-wide.webp` or `still-tall.webp`, about 25–40 KB) paints first; the WebGL
sky fades in over it on the first frame, the points gather into place, and the Milky Way band fills in over the
next second or two. About 1.9 MB all up, mostly three.js and the star files, all static. If WebGL fails the poster
stays. Other places, dates and times: add `place=akl|tga|hlz|rot|wlg|chc|dud`, `date=YYYY-MM-DD`, `time=<minutes
after midnight, NZ time>`.

## Messages

Parent → iframe: `{ type: 'assembl-hero-scroll', t }`, `t` from 0 to 1 (clamped). 0 is the wide sky over the
water; 1 is in among the bright stars of Matariki, with a list of the nine names (which name belongs to which star is held for cultural review). Until the first message arrives the sky
plays its own slow tour. Same allowed origins as the LiDAR flight: `assembl.co.nz`, `*.assembl.co.nz`,
`*.pages.dev`, `*.assembl-studio.workers.dev`, `localhost`, `127.0.0.1`.

Iframe → parent: `{ type: 'assembl-hero-ready' }` once the sky is fully drawn (sent once, target `'*'`).

The iframe takes no pointer input in this mode, so the page behind it scrolls normally.

With `&path=fly` (the assembl homepage's closing chapter) the scroll goes further, into the cluster in 3D:

| t | view |
|---|---|
| 0.00–0.50 | the same move in: wide sky over the water to the bright stars of the cluster |
| 0.50–0.72 | out along the line of sight to the cluster as the ground and sky fade (the page's Cluster in 3D flight) |
| 0.72–1.00 | at the cluster, turning slowly to show its depth (56°) |

Every pose is a function of t alone, so scrolling back runs it in reverse. The star callouts carry catalogue names
only; which Māori name belongs to which star stays held for cultural review (`SHOW_STAR_MATCHING = false`).

Checks: `/matariki-sky/?embed=hero&still=0.5` holds the move-in at t = 0.5 with everything drawn and no motion
(`&path=fly&still=0.9` holds the 3D turn).

---

# Paint studios (landscape, house pool and garden, architecture): hero embed contract

Pages, one per studio (the real tools, not a homepage-only scene):

- `/nz-planting-studio/paint-studio.html?studio=landscape&embed=hero`: a native garden in bloom
- `/nz-planting-studio/paint-studio.html?studio=combined&embed=hero`: house, pool and garden
- `/nz-planting-studio/paint-studio.html?studio=architecture&embed=hero`: a house on its site

(or the same paths on `https://lab.assembl.co.nz`). Add `&quality=low` on phones: lower pixel ratio, smaller
shadow map, fewer groundcover flowers.

What it shows: the studio's own opening design, picture only. No toolbar, panels, estimate, words or footer, and no
credit line (everything is drawn in code; the sky is a CC0 Poly Haven derivative that needs no on-screen credit). It
is drawn live, not a photograph; say so near it if the page around it does not. The frame fills whatever box you give
it (no scroll of its own, `overflow:hidden`); the page background is transparent behind the poster.

Loading: a poster (`/paint-studio/posters/<studio>-wide.webp`, or `-tall.webp` when the frame is 4:5 or taller, about
40 to 200 KB) paints first as the page background; the WebGL scene fades in over it once three frames have drawn. All
up about 3.2 MB (the studio page with three.js inlined, about 1.45 MB, plus the plant photo atlases), all static and
same-origin. If WebGL fails the poster stays. Load the iframe lazily or just before it scrolls into view.

## Messages

Parent → iframe: `{ type: 'assembl-hero-scroll', t }`, `t` from 0 to 1 (clamped). The scene eases towards the newest
`t` (so a fast flick still reads as one slow, smooth camera move), and every part of it is a pure function of `t`, so
scrolling back runs it backwards. Add `snap: true` to jump straight to `t` (for stills). Same allowed origins as the
LiDAR flight: `assembl.co.nz`, `*.assembl.co.nz`, `*.pages.dev`, `*.assembl-studio.workers.dev`, `localhost`,
`127.0.0.1`.

Iframe → parent: `{ type: 'assembl-hero-ready', app: 'paint-studio', studio }` once the scene has drawn (sent once,
target `'*'`).

The iframe takes no pointer input in this mode, so the page behind it scrolls normally. Rendering pauses while the
iframe's document is hidden.

The finished design shows from `t = 0` (since Dec 2026, planting r5: it no longer starts from bare beds or an
unbuilt house). The planting is at maturity in December, pōhutukawa in flower; the scroll is one camera move.

| t | landscape | combined (house, pool and garden) | architecture |
|---|---|---|---|
| 0.00 | above the whole finished garden | above the finished house, pool and garden | above the finished house in its garden |
| 0.60 | the studio's opening view | the opening view | the opening view, down the garden path to the house |
| 1.00 | down at eye level among the beds | down by the pool | at the terrace, close to the glass |

Checks: `?studio=<studio>&embed=hero&still=0.5` holds `t = 0.5` with no wind or birds (for stills); `&t=0.5` holds the
same pose but keeps the wind.

---

# Auckland fireworks: hero embed contract

Page: `/auckland/fireworks/?embed=hero`. Shows the night city and the simulated show only, looping and silent: no
panels, timeline or buttons. The LINZ CC BY 4.0 credit line stays bottom left (licence; don't cover or crop it). It is
a simulation, not the official show programme: say so beside the frame if you add words. No Google tiles, no keys.

Loading: `poster-wide.webp` / `poster-tall.webp` paints first; the 3D picture fades in after three frames. If WebGL 2
fails the poster stays.

Parent → iframe: `{ type: 'assembl-hero-scroll', t }`, `t` from 0 to 1 (clamped), same allowed origins as the other
embeds. Iframe → parent: `{ type: 'assembl-hero-ready' }` once it has drawn (sent once, target `'*'`).
`t` 0 is wide across the Waitematā, 0.5 low over the water, 1 close on the tower. Checks: `&t=0.5` holds the camera;
`&show=<seconds>` holds the show.
