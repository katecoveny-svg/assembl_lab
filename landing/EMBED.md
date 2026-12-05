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
