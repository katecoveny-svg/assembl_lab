# hump.py <dir> <birds>: back-line check from the side silhouettes (<bird>-noLegs.png, bird facing right).
#   hump/L  = how far the back stands above the straight line tail tip -> crown top (real birds: about 0)
#   notch/L = deepest dip of the outline under its own upper hull between the back's high point and the crown
# also writes <dir>/hump-sheet.jpg with the line drawn on each bird.
import sys, json
import numpy as np
from PIL import Image, ImageDraw
d, birds = sys.argv[1], sys.argv[2].split(',')
tiles = []; res = {}
for b in birds:
    im = Image.open(f'{d}/{b}-noLegs.png').convert('RGBA')
    js = json.load(open(f'{d}/{b}.json'))
    a = np.array(im)[:, :, 3] > 40
    H, W = a.shape
    cols = np.where(a.any(axis=0))[0]
    top = {x: int(np.argmax(a[:, x])) for x in cols}
    xs = np.array(sorted(top)); ys = np.array([top[x] for x in xs])
    eye = js['px']['eye']; bill = js['px']['billTip']
    # tail tip: the leftmost column; its top pixel
    tx, ty = xs[0], ys[0]
    # crown top: highest outline point within the head (around the eye)
    hw = abs(bill[0] - eye[0]) * 1.1
    m = (xs > eye[0] - hw) & (xs < eye[0] + hw * 0.6)
    ci = np.where(m)[0][np.argmin(ys[m])]
    cx, cy = xs[ci], ys[ci]
    L = np.hypot(bill[0] - tx, bill[1] - ty)
    # signed height of every outline point above the line T->C (image y is down)
    dx, dy = cx - tx, cy - ty; ln = np.hypot(dx, dy)
    seg = (xs > tx) & (xs < cx)
    h = ((xs - tx) * (-dy) + (ys - ty) * dx) / ln * -1  # positive = above the line
    h = -((xs - tx) * dy - (ys - ty) * dx) / ln
    h = ((xs - tx) * dy - (ys - ty) * dx) / ln
    hi = np.where(seg)[0][np.argmax(h[seg])]
    hump = h[hi]
    # notch: outline below the chord from the back's high point to the crown
    if xs[hi] < cx - 2:
        s2 = (xs > xs[hi]) & (xs < cx)
        ex, ey = xs[hi], ys[hi]
        d2 = ((xs - ex) * (cy - ey) - (ys - ey) * (cx - ex)) / np.hypot(cx - ex, cy - ey)
        notch = max(0.0, float(-d2[s2].min())) if s2.any() else 0.0
        ni = np.where(s2)[0][np.argmin(d2[s2])] if s2.any() else hi
    else:
        notch = 0.0; ni = hi
    res[b] = (round(float(hump / L), 3), round(float(notch / L), 3))
    bg = Image.new('RGBA', im.size, (255, 255, 255, 255)); bg.alpha_composite(im); bg = bg.convert('RGB')
    dr = ImageDraw.Draw(bg)
    dr.line([(tx, ty), (cx, cy)], fill=(220, 30, 90), width=2)
    dr.ellipse([xs[hi] - 5, ys[hi] - 5, xs[hi] + 5, ys[hi] + 5], outline=(220, 30, 90), width=2)
    dr.ellipse([xs[ni] - 4, ys[ni] - 4, xs[ni] + 4, ys[ni] + 4], outline=(30, 90, 220), width=2)
    dr.text((10, 10), f'{b}  hump {res[b][0]}  notch {res[b][1]}', fill=(0, 0, 0))
    box = (max(0, tx - 20), max(0, int(ys.min()) - 60), min(W, int(bill[0]) + 30), min(H, int(ys.min()) + int(L * 0.75)))
    t = bg.crop(box); t.thumbnail((520, 420)); tiles.append(t)
n = len(tiles); cw, ch = 520, 420
sh = Image.new('RGB', (cw * min(4, n), ch * ((n + 3) // 4)), 'white')
for i, t in enumerate(tiles): sh.paste(t, ((i % 4) * cw, (i // 4) * ch))
sh.save(f'{d}/hump-sheet.jpg', quality=88)
for b, (hu, no) in res.items(): print(f'{b:11s} hump/L {hu:+.3f}   notch/L {no:.3f}')
