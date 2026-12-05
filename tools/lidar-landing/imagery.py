"""LINZ aerial photos over a box of NZTM2000 metres, read from LINZ's open imagery bucket (nz-imagery, Registry of Open
Data on AWS, CC BY 4.0) with rasterio/GDAL over HTTP range requests. Only the overview level that matches the asked
resolution is fetched, never the full 7.5 cm files. Used by pack.py; run outside the repo build."""
import os, math, numpy as np, rasterio
from rasterio.windows import from_bounds
from rasterio.enums import Resampling

BUCKET = 'https://nz-imagery.s3.ap-southeast-2.amazonaws.com'
COLLECTION = 'auckland/auckland_2024_0.075m/rgb/2193'
# LINZ map-sheet tiles at 1:1000 are 480 m wide and 720 m high inside a Topo50 sheet (github.com/linz/argo-tasks mapsheet.ts)
SHEET_LEFT, SHEET_TOP, SHEET_W, SHEET_H = 988000, 6234000, 24000, 36000
TW, TH = 480, 720

def _letters():
    out = []
    for a in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ':
        for b in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ':
            code = a + b
            if code < 'AS' or code in ('BI', 'BO', 'CI'):
                continue
            out.append(code)
    return out
ROWS = _letters()

def tile_name(e, n):
    col = math.floor((e - SHEET_LEFT) / SHEET_W); row = math.floor((SHEET_TOP - n) / SHEET_H)
    left = SHEET_LEFT + col * SHEET_W; top = SHEET_TOP - row * SHEET_H
    tc = math.floor((e - left) / TW) + 1; tr = math.floor((top - n) / TH) + 1
    return f'{ROWS[row]}{col:02d}_1000_{tr:02d}{tc:02d}', left + (tc - 1) * TW, top - (tr - 1) * TH

def env():
    ca = os.environ.get('CURL_CA_BUNDLE') or ('/root/.ccr/ca-bundle.crt' if os.path.exists('/root/.ccr/ca-bundle.crt') else None)
    o = dict(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MULTIRANGE='YES', GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES', VSI_CACHE='TRUE')
    if ca: o.update(GDAL_CURL_CA_BUNDLE=ca, CURL_CA_BUNDLE=ca)
    return rasterio.Env(**o)

def read_rgb(e0, n0, e1, n1, res):
    """RGB uint8 array (rows north to south) covering [e0,e1] x [n0,n1] at res metres per pixel; returns (img, tiles used)."""
    W = int(round((e1 - e0) / res)); H = int(round((n1 - n0) / res))
    img = np.zeros((H, W, 3), np.uint8); have = np.zeros((H, W), bool); used = []
    names = {}
    e = e0
    while e < e1 + TW:
        n = n0
        while n < n1 + TH:
            nm, l, t = tile_name(min(e, e1 - 0.01), min(n, n1 - 0.01)); names[nm] = (l, t); n += TH / 2
        e += TW / 2
    def one(item):
        nm, (l, t) = item
        r, b = l + TW, t - TH
        ie0, ie1, in0, in1 = max(e0, l), min(e1, r), max(n0, b), min(n1, t)
        if ie1 <= ie0 or in1 <= in0: return None
        c0 = int(round((ie0 - e0) / res)); c1 = int(round((ie1 - e0) / res)); r0 = int(round((n1 - in1) / res)); r1 = int(round((n1 - in0) / res))
        if c1 <= c0 or r1 <= r0: return None
        with env():
            try:
                src = rasterio.open(f'/vsicurl/{BUCKET}/{COLLECTION}/{nm}.tiff')
            except Exception as err:
                print('  no tile', nm, str(err)[:80]); return None
            with src:
                win = from_bounds(e0 + c0 * res, n1 - r1 * res, e0 + c1 * res, n1 - r0 * res, src.transform)
                bands = [1, 2, 3, 4] if src.count >= 4 else [1, 2, 3]
                d = src.read(bands, window=win, out_shape=(len(bands), r1 - r0, c1 - c0), resampling=Resampling.average)
        return nm, (r0, r1, c0, c1), d
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(16) as ex:
        for res_ in ex.map(one, sorted(names.items())):
            if not res_: continue
            nm, (r0, r1, c0, c1), d = res_
            rgb = np.moveaxis(d[:3], 0, -1); ok = d[3] > 0 if d.shape[0] == 4 else rgb.sum(-1) > 0
            sub = img[r0:r1, c0:c1]; sub[ok] = rgb[ok]; have[r0:r1, c0:c1] |= ok
            used.append(nm)
    return img, have, sorted(used)
