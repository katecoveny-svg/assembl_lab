#!/usr/bin/env python3
"""The sounds of the button board, in one small file: buttons/sounds.mp3, each take in its own slot of SLOT ms.

  npm pack button-sounds@1.0.2 && tar xzf button-sounds-1.0.2.tgz
  python3 -I tools/sounds/make_board.py package/assets buttons

The hard ones (key, switch, dial, pop, petals) are recordings by Josh Comeau (https://buttons.joshwcomeau.com), MIT, some with a little weight
added underneath. The soft ones (jelly, liquid, glass, wool, film) nobody has recorded for us, so they are worked out here from how such things
sound: a bubble in water rings higher as it rises, a struck marble has a few high notes that die at their own speeds, wool is only breath.
"""
import json, os, subprocess, sys
import numpy as np
SRC, OUT = sys.argv[1], sys.argv[2]
R, SLOT = 44100, 300
rng = np.random.default_rng(12)
N = int(R * SLOT / 1000)
t = np.arange(N) / R
def rec(n, way='d'):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{SRC}/{n}.mp3', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    a, out = np.frombuffer(raw, np.float32), []
    for i in range(1, len(a) // R):
        s = int((i + (.2 if way == 'u' else 0)) * R); b = a[s:s + int(R * (.7 if way == 'u' else .2))]
        if len(b) < 2000 or np.abs(b).max() < .02: continue
        on = int(np.argmax(np.abs(b) > np.abs(b).max() * .06)); b = b[max(0, on - 40):][:int(R * .16)].copy(); f = int(R * .02); b[-f:] *= np.linspace(1, 0, f) ** 2; b[:20] *= np.linspace(0, 1, 20)
        c = np.zeros(N); c[:len(b)] = b / np.abs(b).max(); out.append(c)
    return out
def tone(f, a=1., fall=.05, rise=.0008, at=0.):
    """A note whose pitch may move: f is a number or a curve over the slot."""
    f = np.broadcast_to(f, t.shape); d = np.clip(t - at, 0, None); ph = 2 * np.pi * np.cumsum(f * (t >= at)) / R
    return a * np.sin(ph) * np.exp(-d / fall) * np.clip(d / rise, 0, 1)
def glide(a, b, secs, at=0.): return a * (b / a) ** np.clip((t - at) / secs, 0, 1)
def band(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / R); X *= 1 / (1 + (lo / np.maximum(f, 1)) ** 6) ** .5 / (1 + (f / hi) ** 6) ** .5; return np.fft.irfft(X, len(x))
noise = lambda: rng.normal(size=N)
def drip(f0, up, fall, a, at=0.): return tone(f0 * (1 + up * np.clip(t - at, 0, None) / fall * .5), a, fall, .0012, at)
def wet(n, lo, hi, spread, a): return sum(drip(rng.uniform(lo, hi), rng.uniform(.1, .6), rng.uniform(.006, .016), a * rng.uniform(.4, 1), spread * rng.uniform(0, 1) ** 1.5) for _ in range(n))
def thump(a=.6, f=(140, 70), fall=.035): return tone(glide(*f, .05), a, fall, .0015)
def glass(hard=1.):
    k = rng.uniform(.97, 1.03); o = sum(tone(f * k * rng.uniform(.995, 1.005), a, d, .0001) for f, a, d in ((3120, 1, .050), (5240, .7 * hard, .036), (8330, .5 * hard, .021), (11900, .3 * hard, .013), (14600, .2 * hard, .008)))
    return o * .5 + band(noise(), 2500, 9000) * np.exp(-t / .0008) * .4
deep, up = rec('halo-space'), rec('halo-space', 'u'); ton, toff, tsoft = rec('guitar-toggle-on', 'u'), rec('guitar-toggle-off', 'u'), rec('guitar-toggle-on')
knob, popper, latch, low, soft = rec('hi75-knob'), rec('popper-empty'), rec('camera-latch', 'u'), rec('low-thumps', 'u'), rec('uhk-soft')
S = {
 'thock': (.92, [d * .8 + thump(.55) for d in deep[:4]]),
 'thock-up': (.52, [d * .8 + tone(210, .12, .012) for d in up[:4]]),
 'switch-on': (.92, [d * .8 + thump(.42, (190, 95), .026) for d in ton[:3]]),
 'switch-off': (.86, [d * .8 + thump(.48, (165, 80), .03) for d in toff[:3]]),
 'rattle': (.3, [d * .8 for d in tsoft[:2]]),
 'detent': (.46, [d * .8 for d in knob[:7]]),
 'pop': (.9, [d * .55 + tone(glide(1050, 560, .012), .7, .0075, .0002) + band(noise(), 700, 7000) * np.exp(-t / .0016) * .55 for d in popper[:5]]),
 'film': (.18, [sum(band(noise(), 1800, 9000) * (t >= a) * np.exp(-np.clip(t - a, 0, None) / .0011) * rng.uniform(.3, 1) for a in np.sort(rng.uniform(0, .07, 7))) for _ in range(2)]),
 'fill': (.24, [tone(glide(rng.uniform(270, 340), rng.uniform(760, 980), .034), .8, .022, .004) + band(noise(), 500, 2500) * np.exp(-t / .01) * .05 for _ in range(3)]),
 'squelch': (.80, [tone(glide(165, 74, .075), .8, .052, .002) + wet(12, 330, 1300, .085, .22) + band(noise(), 350, 1500) * np.exp(-((t - .03) / .028) ** 2) * .10 for _ in range(3)]),
 'boing': (.72, [tone(glide(84, 168, .06) * (1 + .05 * np.sin(2 * np.pi * 9.5 * t) * np.exp(-t / .12)), .75, .080, .003) + wet(5, 420, 1500, .03, .16) + tone(glide(168, 330, .06), .10, .05, .003) for _ in range(3)]),
 'plop': (.62, [drip(rng.uniform(400, 480), 1.3, .034, .8) + drip(rng.uniform(760, 960), .9, .018, .28, .018) + thump(.22, (120, 70), .02) for _ in range(4)]),
 'plop-up': (.44, [drip(rng.uniform(620, 760), 1.6, .024, .8) + drip(rng.uniform(1150, 1500), .8, .011, .22, .026) for _ in range(3)]),
 'glass': (.28, [glass(.5) for _ in range(2)]),
 'clink': (.62, [glass(1.) for _ in range(4)]),
 'brush': (.20, [band(noise(), 1100, 4600) * np.exp(-((t - .10) / .055) ** 2) * (1 + .5 * band(noise(), 12, 60) / .06).clip(.2, 2) for _ in range(4)]),
 'soft': (.26, [d * .7 + thump(.35, (120, 75), .02) for d in soft[:3]]),
 'lock': (.60, [d * .8 + tone(1180, .14, .012) for d in latch[:3]]),
 'home': (.96, [d * .55 + latch[(i + 3) % len(latch)] * .45 + thump(.7, (130, 62), .05) + tone(523.25, .30, .10, .001) + tone(523.25 * 3.93, .08, .022, .001) for i, d in enumerate(low[:2])]),
 'again': (.6, [d * .5 + thump(.5) + tone(523.25, .2, .07, .001) for d in low[2:4]]),
}
out, plan, slot = [np.zeros(int(R * .1))], {}, 0
for name, (top, takes) in S.items():
    loud = np.median([np.abs(b).max() for b in takes]); keep = 0
    for b in takes:
        b = np.asarray(b) * top / loud; f = int(R * .025); b[-f:] *= np.linspace(1, 0, f) ** 2; b = np.tanh(b * 1.02) / np.tanh(1.02) if np.abs(b).max() > .98 else b; out.append(b)
        e = np.cumsum(b ** 2); keep = max(keep, np.searchsorted(e, .9995 * e[-1]) / R)
    plan[name] = [slot, len(takes), round(min(keep + .012, SLOT / 1000), 3)]; slot += len(takes)
wav = (np.clip(np.concatenate(out + [np.zeros(int(R * .1))]), -1, 1) * 32767).astype('<i2').tobytes()
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(R), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '80k', f'{OUT}/sounds.mp3'], input=wav, check=True)
lic = os.path.join(os.path.dirname(SRC.rstrip('/')), 'LICENSE')
open(f'{OUT}/sounds.LICENSE.txt', 'w').write('The key, switch, dial, pop, latch and thump in sounds.mp3 are cut from recordings in button-sounds 1.0.2, https://github.com/joshwcomeau/button-sounds\nThe rest is worked out by tools/sounds/make_board.py.\n\n' + open(lic).read())
print(json.dumps(plan)); print(slot, 'takes', os.path.getsize(f'{OUT}/sounds.mp3'), 'bytes')
