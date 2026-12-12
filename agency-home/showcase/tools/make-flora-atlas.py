#!/usr/bin/env python3
"""Draws the homepage flora atlas (showcase/tex/flora-atlas.webp): the small leaf-part cut-outs that world/flora-real.js
puts on real frond geometry. Drawn here in code (no photographs, no outside art), so there is nothing to credit.

Layout (1024 x 1024, RGBA; RGB is a grey detail value the shader tints (128 = the part's own colour), A is the cut-out):
  y   0..127: two tree-fern pinnae (ponga), tip to the right, 512 px each
  y 128..255: a frond tip (the last of a frond as one piece) | a dead, thinned pinna
  y 256..511: a whole fern frond for far views (512 px) | two pohutukawa leaf rosettes seen from above (256 px each)
  y 512..767: two pohutukawa sprays seen from the side (256 px each) | a group of stamen brushes from above (256 px)
              | two strips of stamen brushes from the side (256 x 128 each)
  y 768..1023: free for later species; the last 24 x 24 px are solid (for plain geometry drawn with the cut-out material)
Run: python3 -I agency-home/showcase/tools/make-flora-atlas.py   (needs Pillow and numpy)
"""
import math, random, os
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

SS = 4                      # supersampling
W, H = 1024, 1024
big = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))
d = ImageDraw.Draw(big)

def poly(points, grey, a=255):
    d.polygon([(x * SS, y * SS) for x, y in points], fill=(grey, grey, grey, a))

def pinnule(ox, oy, ang, length, width, rnd, grey):
    """one pinnule: an oblong blade with a scalloped (crenate) margin and a blunt point, from (ox, oy) along ang"""
    ca, sa = math.cos(ang), math.sin(ang)
    n = max(4, int(length / 5.5))
    left, right = [], []
    for i in range(n + 1):
        t = i / n
        prof = (1 - t ** 2.6) ** 0.75 * (0.55 + 0.45 * min(1, t * 6))      # narrow foot, parallel sides, blunt tip
        for side, arr in ((1, left), (-1, right)):
            w = width * 0.5 * prof
            # scallops: each lobe bulges, with a notch between
            arr.append((t, side * w * 1.0))
            if i < n:
                tm = (i + 0.5) / n
                pm = (1 - tm ** 2.6) ** 0.75 * (0.55 + 0.45 * min(1, tm * 6))
                arr.append((tm, side * width * 0.5 * pm * (1.16 + 0.1 * rnd.random())))
                arr.append((tm + 0.42 / n, side * width * 0.5 * pm * 0.86))
    pts = left + [(1.0 + 0.5 / n, 0)] + right[::-1]
    out = [(ox + (t * length) * ca - s * sa, oy + (t * length) * sa + s * ca) for t, s in pts]
    poly(out, grey)
    # the pinnule's own midvein, lighter
    d.line([(ox * SS, oy * SS), ((ox + length * 0.9 * ca) * SS, (oy + length * 0.9 * sa) * SS)], fill=(min(255, grey + 46),) * 3 + (255,), width=max(1, int(0.9 * SS)))

def pinna(x0, y0, w, h, seed, dead=False):
    """a pinna lying left to right in the cell (x0, y0, w, h): costa along the middle, pinnules either side"""
    rnd = random.Random(seed)
    cy = y0 + h / 2
    n = 27
    L = w - 10
    for i in range(n):
        t = (i + 0.5) / n
        x = x0 + 4 + t * L
        # longest a third of the way out, tapering to a long point; the first pairs are a little shorter
        prof = (1 - t) ** 0.72 * (0.62 + 0.38 * min(1, t * 5))
        ln = (h * 0.5 - 5) * prof * (0.94 + 0.12 * rnd.random())
        wd = (L / n) * (0.9 if not dead else 0.6)
        lean = 0.22 + 0.25 * t                                   # pinnules sweep toward the tip, more so near it
        for side in (-1, 1):
            off = (0.5 if side > 0 else 0.0) * (L / n) * 0.9       # alternate
            grey = int(150 + 50 * rnd.random() - 25 * abs(0.4 - t))
            a = side * (math.pi / 2 - lean) + (rnd.random() - 0.5) * (0.1 if not dead else 0.5)
            if dead and rnd.random() < 0.22: continue
            pinnule(x + off, cy + side * 1.2, a, ln * (1 if not dead else 0.55 + 0.4 * rnd.random()), wd, rnd, grey if not dead else int(grey * 0.9))
    # the costa
    d.polygon([(x0 * SS, (cy - 1.7) * SS), ((x0 + L) * SS, (cy - 0.4) * SS), ((x0 + L + 5) * SS, cy * SS), ((x0 + L) * SS, (cy + 0.4) * SS), (x0 * SS, (cy + 1.7) * SS)], fill=(226, 226, 226, 255))

def frond_tip(x0, y0, w, h, seed):
    """the last fifth of a frond: the rachis with small pinnae shrinking to the point (tip to the right)"""
    rnd = random.Random(seed)
    cy = y0 + h / 2
    n = 15
    L = w - 8
    for i in range(n):
        t = (i + 0.5) / n
        x = x0 + 4 + t * L
        ln = (h * 0.5 - 4) * (1 - t) ** 0.8 * (0.95 + 0.1 * rnd.random())
        lean = 0.3 + 0.35 * t
        for side in (-1, 1):
            off = (0.5 if side > 0 else 0.0) * (L / n)
            a = side * (math.pi / 2 - lean)
            # each small pinna: a row of tiny pinnules along its own axis
            ca, sa = math.cos(a), math.sin(a)
            m = max(3, int(ln / 6))
            for k in range(m):
                u = (k + 0.5) / m
                px, py = x + off + ca * ln * u, cy + sa * ln * u
                pl = (L / n) * 0.62 * (1 - u) ** 0.7 + 1.5
                grey = int(150 + 50 * rnd.random())
                for s2 in (-1, 1):
                    pinnule(px, py, a + s2 * (math.pi / 2 - 0.35), pl, 5.2, rnd, grey)
            d.line([((x + off) * SS, cy * SS), ((x + off + ca * ln) * SS, (cy + sa * ln) * SS)], fill=(220, 220, 220, 255), width=int(1.1 * SS))
    d.polygon([(x0 * SS, (cy - 2.0) * SS), ((x0 + L) * SS, (cy - 0.4) * SS), ((x0 + L + 4) * SS, cy * SS), ((x0 + L) * SS, (cy + 0.4) * SS), (x0 * SS, (cy + 2.0) * SS)], fill=(230, 230, 230, 255))

def ell_leaf(cx, cy, ang, L, Wd, grey, rnd, fore=1.0, rib=True):
    """one pohutukawa leaf (elliptic, leathery, blunt point), its foot at (cx, cy), along ang; fore < 1 foreshortens it"""
    ca, sa = math.cos(ang), math.sin(ang)
    L *= fore
    pts = []
    n = 14
    for i in range(n + 1):
        t = i / n
        w = Wd * 0.5 * (math.sin(math.pi * t ** 0.9) ** 0.75) * (1.0 if t < 0.6 else 1.0 - 0.25 * ((t - 0.6) / 0.4) ** 2)
        pts.append((t, w))
    pet = 0.1 * L
    out = [(cx + (pet + t * L) * ca - w * sa, cy + (pet + t * L) * sa + w * ca) for t, w in pts] + [(cx + (pet + t * L) * ca + w * sa, cy + (pet + t * L) * sa - w * ca) for t, w in pts[::-1]]
    poly(out, grey)
    # one half a touch lighter (the blade is slightly folded along the midrib)
    half = [(cx + (pet + t * L) * ca - w * sa * 0.96, cy + (pet + t * L) * sa + w * ca * 0.96) for t, w in pts] + [(cx + (pet + L) * ca, cy + (pet + L) * sa), (cx + pet * ca, cy + pet * sa)]
    poly(half, min(255, grey + 14))
    if rib:
        d.line([(cx * SS, cy * SS), ((cx + (pet + L * 0.97) * ca) * SS, (cy + (pet + L * 0.97) * sa) * SS)], fill=(min(255, grey + 60),) * 3 + (255,), width=max(2, int(1.3 * SS)))
        # faint side veins
        for k in range(3, 11):
            t = k / 12
            w = Wd * 0.5 * (math.sin(math.pi * t ** 0.9) ** 0.75) * 0.55
            for sgn in (-1, 1):
                x0, y0 = cx + (pet + t * L) * ca, cy + (pet + t * L) * sa
                x1, y1 = x0 + (0.05 * L) * ca - sgn * w * sa, y0 + (0.05 * L) * sa + sgn * w * ca
                d.line([(x0 * SS, y0 * SS), (x1 * SS, y1 * SS)], fill=(min(255, grey + 16),) * 3 + (255,), width=max(1, int(0.5 * SS)))
    else:
        d.line([(cx * SS, cy * SS), ((cx + pet * ca) * SS, (cy + pet * sa) * SS)], fill=(grey,) * 3 + (255,), width=max(2, int(1.3 * SS)))

def rosette_top(x0, y0, sz, seed):
    """a leafy shoot seen from above: opposite pairs, each pair turned a quarter from the last, older leaves lowest and
    darkest, the young pair at the centre pale"""
    rnd = random.Random(seed)
    cx, cy = x0 + sz / 2, y0 + sz / 2
    R = sz * 0.5 - 3
    base = rnd.random() * math.pi
    pairs = 7
    for k in range(pairs):
        f = k / (pairs - 1)                       # 0 the lowest pair .. 1 the top
        ang = base + k * (math.pi / 2 + 0.52) + (rnd.random() - 0.5) * 0.4
        L = R * (0.9 - 0.55 * f * f) * (0.9 + 0.2 * rnd.random())
        grey = int(92 + 62 * f + 20 * rnd.random()) if f < 0.85 else int(196 + 20 * rnd.random())
        for s in (0, math.pi):
            a = ang + s + (rnd.random() - 0.5) * 0.3
            fore = 0.82 + 0.18 * rnd.random() - 0.22 * f
            ell_leaf(cx + math.cos(a) * 2, cy + math.sin(a) * 2, a, L, L * (0.4 + 0.07 * rnd.random()), grey + int((rnd.random() - 0.5) * 16), rnd, fore)
    d.ellipse([(cx - 3) * SS, (cy - 3) * SS, (cx + 3) * SS, (cy + 3) * SS], fill=(210, 210, 210, 255))

def spray_side(x0, y0, sz, seed):
    """a leafy shoot seen from the side: the twig rising from the bottom, leaves in pairs out to either side, some
    turned toward the eye (short), the young pair upright at the tip"""
    rnd = random.Random(seed)
    cx, by = x0 + sz / 2, y0 + sz - 3
    top = y0 + sz * 0.2
    lean = (rnd.random() - 0.5) * 0.25
    pairs = 8
    stem = []
    for k in range(pairs + 1):
        t = k / pairs
        stem.append((cx + lean * sz * t * t, by + (top - by) * t))
    # the back leaves first (those pointing toward or away from the eye are drawn short)
    order = list(range(pairs))
    for k in order:
        f = k / (pairs - 1)
        px, py = stem[k + 1] if k + 1 < len(stem) else stem[-1]
        L = sz * (0.4 - 0.2 * f * f) * (0.9 + 0.2 * rnd.random())
        grey = int(96 + 60 * f + 20 * rnd.random()) if f < 0.85 else int(198 + 20 * rnd.random())
        side_on = (k % 2 == 0)
        for sgn in (-1, 1):
            up = (62 - 34 * f) * math.pi / 180                         # angle out from the twig
            a = -math.pi / 2 + sgn * up + lean + (rnd.random() - 0.5) * 0.25
            if side_on: ell_leaf(px, py, a, L, L * 0.41, grey + int((rnd.random() - 0.5) * 18), rnd, 1.0)
            else: ell_leaf(px, py, -math.pi / 2 + sgn * up * 0.45 + lean, L, L * 0.46, grey - 14, rnd, 0.55 + 0.2 * rnd.random())
    for i in range(len(stem) - 1):
        d.line([(stem[i][0] * SS, stem[i][1] * SS), (stem[i + 1][0] * SS, stem[i + 1][1] * SS)], fill=(170, 170, 170, 255), width=int((3.4 - 1.6 * i / pairs) * SS))

def brush(cx, cy, R, a0, a1, n, rnd):
    """one flower's stamens: fine filaments fanning from (cx, cy) between angles a0..a1, a pale anther on each tip"""
    for i in range(n):
        a = a0 + (a1 - a0) * (i + rnd.random()) / n
        ln = R * (0.72 + 0.28 * rnd.random())
        bend = (rnd.random() - 0.5) * 0.25
        g = int(88 + 70 * rnd.random())
        x1, y1 = cx + math.cos(a) * ln * 0.55, cy + math.sin(a) * ln * 0.55
        x2, y2 = cx + math.cos(a + bend) * ln, cy + math.sin(a + bend) * ln
        d.line([(cx * SS, cy * SS), (x1 * SS, y1 * SS), (x2 * SS, y2 * SS)], fill=(g, g, g, 255), width=int(1.55 * SS), joint='curve')
        r = 1.7 + 0.5 * rnd.random()
        d.ellipse([(x2 - r) * SS, (y2 - r) * SS, (x2 + r) * SS, (y2 + r) * SS], fill=(255, 255, 255, 255))
    d.ellipse([(cx - R * 0.09) * SS, (cy - R * 0.09) * SS, (cx + R * 0.09) * SS, (cy + R * 0.09) * SS], fill=(104, 104, 104, 255))

def brushes_top(x0, y0, sz, seed):
    """a flowering shoot end from above: a rounded group of stamen brushes"""
    rnd = random.Random(seed)
    cx, cy = x0 + sz / 2, y0 + sz / 2
    spots = [(0, 0)] + [(math.cos(i * 1.05 + 0.3) * sz * 0.25, math.sin(i * 1.05 + 0.3) * sz * 0.25) for i in range(6)]
    rnd.shuffle(spots)
    for (ox, oy) in spots:
        brush(cx + ox + (rnd.random() - 0.5) * 8, cy + oy + (rnd.random() - 0.5) * 8, sz * 0.215, 0, 2 * math.pi, 64, rnd)

def brushes_side(x0, y0, w, h, seed):
    """the same group from the side: brushes standing up from the bottom edge"""
    rnd = random.Random(seed)
    n = 5
    for i in range(n):
        cx = x0 + w * (0.14 + 0.72 * i / (n - 1)) + (rnd.random() - 0.5) * 8
        cy = y0 + h - 4 - rnd.random() * h * 0.22
        tilt = (i / (n - 1) - 0.5) * 0.9
        brush(cx, cy, h * 0.74, -math.pi / 2 + tilt - 1.25, -math.pi / 2 + tilt + 1.25, 46, rnd)

def frond_whole(x0, y0, w, h, seed):
    """a whole fern frond for far views: stalk to the left, about 28 pairs of pinnae, each a toothed tapering strip"""
    rnd = random.Random(seed)
    cy = y0 + h / 2
    n = 28
    L = w - 8
    for i in range(n):
        t = (i + 0.5) / n
        x = x0 + 4 + t * L
        prof = (0.5 + 0.5 * min(1, t / 0.28)) * (1.0 if t < 0.34 else max(0.0, 1 - ((t - 0.34) / 0.66) ** 1.55))
        ln = (h * 0.5 - 4) * prof * (0.95 + 0.1 * rnd.random())
        lean = 0.14 + 0.5 * t
        wd = (L / n) * 0.47
        for side in (-1, 1):
            off = (0.5 if side > 0 else 0.0) * (L / n)
            a = side * (math.pi / 2 - lean)
            ca, sa = math.cos(a), math.sin(a)
            m = max(4, int(ln / 3.2))
            lft, rgt = [], []
            for k in range(m + 1):
                u = k / m
                ww = wd * (1 - u) ** 0.55 * (1.0 if k % 2 == 0 else 0.6)
                lft.append((x + off + ca * ln * u - sa * ww, cy + sa * ln * u + ca * ww))
                rgt.append((x + off + ca * ln * u + sa * ww, cy + sa * ln * u - ca * ww))
            poly(lft + rgt[::-1], int(140 + 60 * rnd.random()))
            d.line([((x + off) * SS, cy * SS), ((x + off + ca * ln * 0.95) * SS, (cy + sa * ln * 0.95) * SS)], fill=(215, 215, 215, 255), width=int(0.8 * SS))
    d.polygon([(x0 * SS, (cy - 2.2) * SS), ((x0 + L) * SS, (cy - 0.5) * SS), ((x0 + L + 4) * SS, cy * SS), ((x0 + L) * SS, (cy + 0.5) * SS), (x0 * SS, (cy + 2.2) * SS)], fill=(232, 232, 232, 255))

pinna(0, 0, 512, 128, 11)
pinna(512, 0, 512, 128, 29)
frond_tip(0, 128, 512, 128, 5)
pinna(512, 128, 512, 128, 47, dead=True)
frond_whole(0, 256, 512, 256, 3)
rosette_top(512, 256, 256, 101)
rosette_top(768, 256, 256, 202)
spray_side(0, 512, 256, 303)
spray_side(256, 512, 256, 404)
brushes_top(512, 512, 256, 505)
brushes_side(768, 512, 256, 128, 606)
brushes_side(768, 640, 256, 128, 707)
d.rectangle([1000 * SS, 1000 * SS, 1024 * SS, 1024 * SS], fill=(128, 128, 128, 255))

img = big.resize((W, H), Image.LANCZOS)
a = np.asarray(img).astype(np.float32)
# bleed the colour outward under the transparent pixels, so filtering and mipmaps never pull in black at the edges
rgb, al = a[..., :3].copy(), a[..., 3:4] / 255.0
acc, wsum = rgb * al, al.copy()
for _ in range(10):
    blur_c = np.asarray(Image.fromarray(np.clip(acc, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))).astype(np.float32)
    blur_w = np.asarray(Image.fromarray(np.clip(wsum[..., 0] * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))).astype(np.float32)[..., None] / 255.0
    fill = blur_c / np.maximum(blur_w, 1e-3)
    m = (wsum < 0.999)
    acc = np.where(m, fill * np.maximum(blur_w, wsum) , acc); wsum = np.maximum(wsum, np.minimum(1.0, blur_w * 1.6))
    acc = np.where(al > 0.5, rgb, acc)
out = np.concatenate([np.clip(np.where(al > 0.02, rgb, acc / np.maximum(wsum, 1e-3)), 0, 255), a[..., 3:4]], axis=-1).astype(np.uint8)
dst = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tex', 'flora-atlas.webp')
Image.fromarray(out, 'RGBA').save(dst, quality=86, alpha_quality=100, method=6, exact=True)
print('wrote', os.path.normpath(dst), os.path.getsize(dst), 'bytes')
Image.fromarray(out, 'RGBA').save('/tmp/flora-atlas-preview.png')
