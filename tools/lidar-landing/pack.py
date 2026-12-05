#!/usr/bin/env python3
"""Step 2 of the LiDAR landing bake: turn the raw LINZ heights (bake-heights.mjs) and LINZ aerial photos (imagery.py) into
the small static files the lab home loads from /landing/. Run outside the site build:

    python3 tools/lidar-landing/pack.py <work dir with dem.f32, dsm.f32, heights.json> <repo>/landing

Each grid is written as  <name>-h.bin  (gzip of little-endian int16 row deltas of the surface height in decimetres + 50,
i.e. h = v / 10 - 5 m, NZVD2016) and  <name>-o.bin  (gzip of uint8: 0 open water, 1 bare ground, 2..255 the height of
whatever stands on the ground, from LINZ DSM minus DEM, in quarter metres: (v - 2) / 4 m). The page reads both with
DecompressionStream('gzip'). Photos are WebP, north up, covering exactly the grid's extent (cell edges).
"""
import sys, os, json, gzip, math, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import imagery as I

work, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
H = json.load(open(os.path.join(work, 'heights.json')))
L = H['layers']['ground']; N = L['n']
E_W = L['originE'] - 0.5; N_N = L['originN'] + 0.5        # outer edges of the north-west cell
dem = np.fromfile(os.path.join(work, 'dem.f32'), '<f4').reshape(N, N)
dsm = np.fromfile(os.path.join(work, 'dsm.f32'), '<f4').reshape(N, N)
chm = np.clip(dsm - dem, 0, None)

# open water: the low, flat surface joined to the harbour edge of the square (LINZ fills the sea with a flat surface)
from scipy import ndimage as nd
flat = (dem < 1.2) & (chm < 0.4)
lab, _ = nd.label(flat)
seed = set(np.unique(lab[0, :])) - {0}
water = np.isin(lab, list(seed))
water = nd.binary_opening(water, iterations=2)
sea = float(np.median(dsm[water])) if water.any() else 0.0
print('water cells', int(water.sum()), 'sea surface', round(sea, 2))

def block(a, k, how):
    n = (a.shape[0] // k) * k
    b = a[:n, :n].reshape(n // k, k, n // k, k)
    if how == 'mean': return b.mean((1, 3))
    if how == 'max': return b.max((1, 3))
    if how == 'any': return b.any((1, 3))
    if how == 'frac': return b.mean((1, 3))

def window(e0, n0, e1, n1):
    c0 = int(round(e0 - E_W)); c1 = int(round(e1 - E_W)); r0 = int(round(N_N - n1)); r1 = int(round(N_N - n0))
    return slice(r0, r1), slice(c0, c1)

def surface(rs, cs, k):
    d, c, w = dsm[rs, cs], chm[rs, cs], water[rs, cs]
    if k == 1: h, o, wt = d.copy(), c.copy(), w.astype(float)
    else:
        h = 0.5 * block(d, k, 'max') + 0.5 * block(d, k, 'mean')
        o = 0.5 * block(c, k, 'max') + 0.5 * block(c, k, 'mean')
        wt = block(w.astype(float), k, 'frac')
    wm = wt > 0.5
    h = np.where(wm, sea - 1.6, h)                      # under the water surface the page draws
    obj = np.where(wm, 0, np.where(o < 0.5, 1, np.clip(np.round(o * 4) + 2, 2, 255))).astype(np.uint8)
    return h, obj

def write_grid(name, h, obj):
    v = np.clip(np.round((h + 5) * 10), 0, 65535).astype(np.int32)
    d = np.diff(v, axis=1, prepend=0).astype('<i2')     # row deltas: first column is the value itself
    hb = gzip.compress(d.tobytes(), 9, mtime=0); ob = gzip.compress(obj.tobytes(), 9, mtime=0)
    open(os.path.join(out, f'{name}-h.bin'), 'wb').write(hb); open(os.path.join(out, f'{name}-o.bin'), 'wb').write(ob)
    return len(hb) + len(ob)

def write_photo(name, e0, n0, e1, n1, px, q=80):
    res = (e1 - e0) / px
    img, have, used = I.read_rgb(e0, n0, e1, n1, res)
    im = Image.fromarray(img)
    p = os.path.join(out, f'{name}.webp'); im.save(p, 'WEBP', quality=q, method=6)
    return os.path.getsize(p), used, round(res, 3)

def at(e, n):
    r, c = int(math.floor(N_N - n)), int(math.floor(e - E_W))
    return float(dem[r, c]), float(dsm[r, c])

AREA = {
    'ov': dict(box=(E_W, N_N - 3400, E_W + 3400, N_N), k=4, photo=[('ov-1k', 1024, 78), ('ov-2k', 2048, 80)]),
    'dt': dict(box=(1758000, 5918750, 1759300, 5920050), k=2, photo=[('dt', 2048, 80)]),
    'ct': dict(box=(1756500, 5919900, 1757800, 5921150), k=2, photo=[('ct', 2048, 80)]),
    'tr': dict(box=(1758286, 5918896, 1758526, 5919136), k=1, photo=[('tr', 1600, 82)]),
}
meta = {'about': 'Baked by tools/lidar-landing (bake-heights.mjs, pack.py) from LINZ open LiDAR and aerial photos. Do not edit by hand.',
        'crs': 'EPSG:2193 NZTM2000, heights in metres above NZVD2016', 'sea': round(sea, 2), 'grids': {}, 'bytes': {}}
total = 0
for name, a in AREA.items():
    e0, n0, e1, n1 = a['box']; rs, cs = window(e0, n0, e1, n1); k = a['k']
    h, obj = surface(rs, cs, k)
    total += (b := write_grid(name, h, obj)); meta['bytes'][name + '-grid'] = b
    meta['grids'][name] = {'w': int(h.shape[1]), 'h': int(h.shape[0]), 'cell': k, 'west': e0, 'north': n1, 'east': e0 + h.shape[1] * k, 'south': n1 - h.shape[0] * k,
                           'min': round(float(h.min()), 1), 'max': round(float(h.max()), 1), 'photos': []}
    for pn, px, q in a['photo']:
        g = meta['grids'][name]
        size, used, res = write_photo(pn, g['west'], g['south'], g['east'], g['north'], px, q)
        total += size; meta['bytes'][pn] = size
        g['photos'].append({'file': f'{pn}.webp', 'px': px, 'metresPerPixel': res, 'tiles': len(used)})
    print(name, h.shape, meta['bytes'])

# the places the page names, with LINZ heights read at each (ground, top of surface)
P = {
    'harbour': (1757980, 5921560), 'city': (1757111, 5920485), 'ferry': (1757538, 5921085), 'bush': (1758165, 5919640),
    'museum': (1758478, 5919150), 'section': (1759035, 5919310), 'backyard': (1759075, 5919511), 'tree': (1758406, 5919016),
}
# the tree: the highest cell of the crown nearest the chosen point
te, tn = P['tree']; r, c = int(N_N - tn), int(te - E_W); sub = chm[r - 8:r + 9, c - 8:c + 9]
dr, dc = np.unravel_index(np.argmax(sub), sub.shape); r += dr - 8; c += dc - 8
P['tree'] = (E_W + c + 0.5, N_N - r - 0.5)
crown = nd.label(chm[r - 20:r + 21, c - 20:c + 21] > 2)[0]; cm = crown == crown[20, 20]
meta['tree'] = {'height': round(float(chm[r, c]), 1), 'top': round(float(dsm[r, c]), 1), 'ground': round(float(dem[r, c]), 1),
                'crownCells': int(cm.sum()), 'crownWidth': round(2 * math.sqrt(cm.sum() / math.pi), 1)}
# the city point: the highest LiDAR return within 40 m (the top of Sky Tower's mast)
ce, cn = P['city']; r, c = int(N_N - cn), int(ce - E_W); sub = dsm[r - 40:r + 41, c - 40:c + 41]
dr, dc = np.unravel_index(np.argmax(sub), sub.shape); P['city'] = (E_W + c + dc - 40 + 0.5, N_N - (r + dr - 40) - 0.5)
meta['places'] = {}
for k_, (e, n) in P.items():
    g, s = at(e, n)
    from_ll = None
    meta['places'][k_] = {'e': round(e, 1), 'n': round(n, 1), 'ground': round(g, 1), 'top': round(s, 1)}
meta['totalBytes'] = total
meta['source'] = {
    'heights': {'dem': 'New Zealand LiDAR 1m DEM', 'dsm': 'New Zealand LiDAR 1m DSM', 'files': [f['url'] for f in H['layers']['ground']['files'] + H['layers']['surface']['files']],
                'read': H['read'][:10], 'surveys': H['surveys']},
    'photos': {'title': 'Auckland 0.075m Urban Aerial Photos (2024-2025)', 'collection': f"{I.BUCKET}/{I.COLLECTION}/collection.json",
               'captured': '2024-02-01 to 2025-03-06 (NZ time)', 'licence': 'CC-BY-4.0', 'licensor': 'Auckland Council', 'producer': 'Aerial Surveys'},
    'licence': 'CC BY 4.0', 'attribution': 'Sourced from Toitū Te Whenua LINZ and licensed by Auckland Council and Regional Software Holdings Limited for re-use under the Creative Commons Attribution 4.0 International licence.',
}
json.dump(meta, open(os.path.join(out, 'meta.json'), 'w'), indent=1)
print('total', round(total / 1e6, 2), 'MB'); print(json.dumps(meta['tree']), json.dumps(meta['places']))
