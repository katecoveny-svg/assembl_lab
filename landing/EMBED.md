# LiDAR flight: embed contract

Page: `/landing/?embed=hero` (same origin as the lab, or via `https://lab.assembl.co.nz/landing/?embed=hero`).

What it shows: the LiDAR flight only. No lab header, words, callouts or footer. The small LINZ CC BY 4.0
credit line stays (bottom left). It's a licence requirement, so don't cover or crop it.

Loading: the poster (`still-wide.webp` / `still-tall.webp`, about 100–250 KB) paints first, and the WebGL picture fades
in over it once the overview tile is ready. Detail tiles stream in after that. Total about 5.5 MB, all static.
If WebGL 2 or the data fail, the poster simply stays.

## Messages

Parent → iframe:

```js
iframe.contentWindow.postMessage({ type: 'assembl-hero-scroll', t: 0.42 }, 'https://lab.assembl.co.nz');
```

- `t` is flight progress, 0 to 1. 0 is above the harbour (with the light-curtain reveal, which plays once on load),
  and 1 is down at the one tree in Auckland Domain. Values outside 0..1 are clamped.
- The iframe has no scroll of its own. Send `t` whenever your page scrolls; it renders only when `t` changes.
- It only accepts messages from these origins: `assembl.co.nz`, `*.assembl.co.nz`, `*.pages.dev`, `*.assembl-studio.workers.dev` (homepage branch previews), `localhost`, `127.0.0.1`.

Iframe → parent:

```js
{ type: 'assembl-hero-ready' }   // all detail tiles loaded (sent once, target '*')
```

## Beats (t at the middle of each hold)

| t | place |
|---|---|
| 0.00 | above the harbour, curtain reveal |
| 0.13 | Waitematā wharves |
| 0.25 | Ferry Building |
| 0.36 | city centre / Sky Tower |
| 0.47 | Auckland Domain bush |
| 0.58 | a section in Parnell |
| 0.70 | a backyard |
| 0.81 | Auckland Museum roof |
| 0.90–1.00 | descent to the one tree (16.2 m) |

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

Checks: `/matariki-sky/?embed=hero&still=0.5` holds the move-in at t = 0.5 with everything drawn and no motion.

---

# Auckland fireworks: hero embed contract

Page: `/auckland/fireworks/?embed=hero` (or `https://lab.assembl.co.nz/auckland/fireworks/?embed=hero`).

What it shows: the night city and the fireworks only, looping, silent. No panels, timeline, countdown or buttons. The
small LINZ CC BY 4.0 credit line stays bottom left (licence requirement; don't cover or crop it). It is a simulation, not
the official show programme: say so beside the frame if you add words. No Google tiles, no keys, no sound.

Loading: a poster (`poster-wide.webp` / `poster-tall.webp`) paints first; the 3D picture fades in after three frames.
If WebGL 2 fails the poster stays.

Parent → iframe: `{ type: 'assembl-hero-scroll', t }`, `t` from 0 to 1 (clamped). Same allowed origins as the other embeds.
Iframe → parent: `{ type: 'assembl-hero-ready' }` once it has drawn (sent once, target `'*'`).

| t | camera |
|---|---|
| 0.00 | wide, across the Waitematā to the city |
| 0.50 | low over the water, reflections in front |
| 1.00 | close on the Sky Tower's pod and mast |

Checks: `?embed=hero&t=0.5` holds the camera; `&show=137` holds the show at that second (for stills).
