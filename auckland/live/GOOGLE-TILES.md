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
