# Auckland Live: Google 3D tiles (owner note)

Auckland Live always works without Google. By default it shows our own open-data photo city: Auckland Council's
0.075 m aerial photos (2024–25, CC BY 4.0) on LINZ ground heights, with smooth 3D buildings, real harbour water and the
live buses, trains and ferries. That costs nothing.

If you want Google's Photorealistic 3D Tiles as well, the page switches to them by itself once a key is on the server.
Nobody visiting the page is ever asked for a key, and the key is never sent to their browser.

## Turning it on

1. In Google Cloud Console, make an API key with **Map Tiles API** enabled. Under *API restrictions*, allow only
   **Map Tiles API**. Set a daily quota cap (APIs & Services → Map Tiles API → Quotas) so a busy day can't run up a bill.
2. In Cloudflare: **Workers & Pages → assembl-lab → Settings → Variables and Secrets → Add**.
   - Type: **Secret** (encrypted)
   - Name: `GOOGLE_MAPS_API_KEY`
   - Value: the key
   - Add it to **Production** (and to **Preview** if you want branch previews to use it too).
3. Redeploy (Deployments → latest → *Retry deployment*), or push any commit. New variables only reach new deployments.
4. Check: `https://lab.assembl.co.nz/api/google-tiles?status=1` should say `"configured": true`. It never shows the key.

To turn it off, delete the variable and redeploy. The page goes back to the open-data city on its own.

## Cost

Map Tiles API is a **paid Google API**. Google gives a free monthly allowance of requests, then charges per 1,000 tile
requests. Check the current numbers at https://developers.google.com/maps/billing-and-pricing/pricing (look for
"Photorealistic 3D Tiles") before turning it on. One visitor flying around the city can use hundreds of tile requests.
The quota cap in step 1 is the safety net.

## How it is kept safe and within Google's terms

- The key lives only in Cloudflare. `functions/api/_google-tiles.js` adds it on the server and relays the tiles; responses
  and errors are scrubbed so the key can't leak, and it is never logged.
- Only our own sites (lab.assembl.co.nz, *.assembl.co.nz, *.pages.dev previews, localhost) may use the relay from a
  browser. This is a light guard, not a lock: the quota cap is the real limit.
- Google's Map Tiles policies say not to store or cache tiles beyond what their HTTP headers allow. The relay passes
  Google's own cache headers through unchanged and adds no cache of its own.
- Google's attribution (the Google mark and the combined copyright line from the tiles on screen) shows at the bottom
  right whenever their tiles are drawn. Don't hide it.
- The hero embed (`?embed=hero`) never uses Google tiles, so the homepage never spends quota.

## If the page shows the open-data city instead of Google 3D

The page never waits on a black screen. Google's tiles are only drawn over the open-data city once they have really loaded
(at least two tiles in view). If they do not load within 25 seconds, or the tileset itself is refused, the open-data city
stays on screen and a small note says "Google 3D did not load. Open-data city shown." The "Open-data city / Google 3D"
button then lets a visitor try again. Add `?gtimeout=60` to the page address to give slow connections longer (5 to 600 seconds).

Checks, in order (none of them show the key):
1. `https://lab.assembl.co.nz/api/google-tiles?status=1` says `"configured": true`. If false, the secret is not on this deployment.
2. `https://lab.assembl.co.nz/api/google-tiles/v1/3dtiles/root.json` returns JSON (status 200). A 403 from Google means the key is
   restricted to a referrer or does not have **Map Tiles API** enabled: the relay calls Google from Cloudflare, so use an
   API restriction (Map Tiles API only), not an HTTP-referrer restriction.
3. Open the page with `?debug` and look in the browser console for "3D Tiles load warning".

### Fixed 9 Dec 2026: black city when Google was on

Google's tiles are baked photographs with no surface normals. The page used to swap their unlit material for a lit one, and a
lit material with no normals draws every pixel black. The tiles now keep Google's own unlit material.

### Data attributions
Each Google tile's glTF carries `asset.copyright`. The page counts these for the tiles in view, drops them when tiles leave
view, and shows the de-duplicated list, most frequent first, beside the Google logo (per Google's attribution guidelines).
It is empty and hidden in open-data mode. 3d-tiles-renderer's own plugin does this but needs the API key in the browser, so
the same counting is done in `photomesh-tiles.mjs`. `3d-tiles-renderer` is imported at the exact version 0.4.11 and has no
runtime dependencies besides three (served by our own copy), so it cannot drift; vendoring it later would remove the esm.sh dependency.

### Landmark models (9 Dec 2026)
The open-data city draws simplified models of the Harbour Bridge and Sky Tower (`landmarks.mjs`). They are hidden together
with our ground and buildings the moment Google's tiles are drawn, and come back if Google is switched off or fails, so the
two cities never double up. The credit's "3D models, not photographs" note hides with them.
