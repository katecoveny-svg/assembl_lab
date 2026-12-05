# Titiwai glow-worm caves — embed contract (homepage hero)

URL: `/nz-planting-studio/waitomo-glowworm-caves.html?embed=hero`
(Cloudflare Pages also serves it without `.html`.) Add `&quality=low` to force the light tier; phones with small screens get it automatically.

## What embed mode does
- Hides title, buttons, About panel, hints. Keeps one small line: "Drawn live in your browser · not a photograph" (bottom-left). Please keep it visible.
- No scroll/wheel handling of its own and no auto-drift. The parent drives the drift.
- Mouse/drag still look around; a tap on the roof makes nearby glow-worms dim and recover.
- Poster first: the page background is a still poster (`waitomo-glow-poster-*.jpg`, ~90 KB); the WebGL canvas fades in over it after ~3 frames.

## Messages
Parent -> iframe (drive the drift):
```js
iframe.contentWindow.postMessage({ type: 'assembl-hero-scroll', t: 0.42 }, 'https://<lab-host>');
```
`t` is 0..1 (0 = looking back at the daylight cave mouth, then it turns into the dark grotto; 1 = deep grotto). The boat eases toward the target, so you can post on every scroll event.

Iframe -> parent (once, when the live render is showing):
```js
window.addEventListener('message', e => { if (e.data?.type === 'assembl-hero-ready') { /* hide your own poster/loader */ } });
```
`ready` is posted to the referrer's origin (or the origin of the first accepted scroll message), and only if that origin is allowed.

Allowed parent origins: `https://*.assembl.co.nz` (incl. apex), `https://*.pages.dev`, `https://*.assembl-studio.workers.dev` (homepage branch previews), `http(s)://localhost[:port]`, `http(s)://127.0.0.1[:port]`. Messages from other origins are ignored.

## Suggested iframe
```html
<iframe src="https://<lab-host>/nz-planting-studio/waitomo-glowworm-caves.html?embed=hero"
  title="Glow-worms in a Waitomo cave, drawn live in your browser" loading="lazy"
  allow="fullscreen" style="border:0;width:100%;height:100vh;background:#000"></iframe>
```
Respect `prefers-reduced-motion` in the parent (send fewer/smaller `t` steps); the iframe itself also drops the boat bob and camera roll.

Other params: `?still=<0..1>` freezes a frame (for tests), `dark=1` starts in Lights-out look.

## Exit path (homepage opening: grotto -> cave mouth -> daylight)
Add `&path=exit`: `?embed=hero&path=exit`.
- `t=0` starts deep in the grotto (dark, glow-worm roof).
- As `t` rises the boat drifts back toward the entrance; from about t≈0.7 the view turns to face the mouth.
- `t=1` ends just inside the mouth (held back from the lip) facing out: ponga and hanging ferns silhouetted against bright overcast daylight, mirrored in the water. Exposure is held up on this path (no dark-adaptation dip), so the last frame is bright enough to cross-fade into the house scene.
- Same messages (`assembl-hero-scroll`, `assembl-hero-ready`), same allowed origins, same poster (a grotto frame).
