#!/usr/bin/env python3
"""The clicks under your finger, cut from recordings into one small file.

  npm pack button-sounds@1.0.2 && tar xzf button-sounds-1.0.2.tgz
  python3 -I tools/sounds/make_press.py package/assets agency-home/showcase

Recorded by Josh Comeau (https://buttons.joshwcomeau.com), MIT. Each recording there has a second of silence, then one press at each whole
second and its release 200 ms after. Here every take sits in its own slot of SLOT ms, so the page can find it again by ear whatever a browser
adds to the front of the file. The licence goes beside the sound.
"""
import json, os, subprocess, sys
import numpy as np
SRC, OUT = sys.argv[1], sys.argv[2]
RATE, SLOT = 44100, 180
# name in the page: (recording, 'd'own or 'u'p, how many takes, how much of each to keep in ms, loudest it gets)
PARTS = [('down', 'uhk-medium', 'd', 6, 100, .80), ('up', 'uhk-medium', 'u', 6, 90, .55), ('deep', 'halo-space', 'd', 4, 120, .90), ('lift', 'halo-space', 'u', 4, 110, .62),
         ('notch', 'hi75-knob', 'd', 7, 45, .42), ('on', 'led-blacklight', 'd', 4, 110, .80), ('off', 'led-blacklight', 'u', 4, 110, .55), ('pop', 'popper-empty', 'd', 5, 80, .7)]
def load(n):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{SRC}/{n}.mp3', '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)
out, plan = [np.zeros(int(RATE * .1), np.float32)], {}
slot = 0
for name, rec, way, want, keep, top in PARTS:
    a, first = load(rec), slot
    takes = []
    for i in range(1, len(a) // RATE):
        s = int((i + (.2 if way == 'u' else 0)) * RATE)
        b = a[s:s + int(RATE * (.7 if way == 'u' else .2))]
        if len(b) < 2000 or np.abs(b).max() < .02: continue
        on = int(np.argmax(np.abs(b) > np.abs(b).max() * .06)); b = b[max(0, on - 40):][:int(RATE * keep / 1000)].copy()
        fade = int(RATE * .012); b[-fade:] *= np.linspace(1, 0, fade) ** 2; b[:20] *= np.linspace(0, 1, 20)
        takes.append(b)
    takes = takes[:want]; loud = np.median([np.abs(b).max() for b in takes])
    for b in takes:
        c = np.zeros(int(RATE * SLOT / 1000), np.float32); b = np.clip(b * top / loud, -.98, .98); c[:len(b)] = b; out.append(c); slot += 1
    plan[name] = [first, slot - first, keep]
wav = (np.concatenate(out + [np.zeros(int(RATE * .1), np.float32)]) * 32767).astype('<i2').tobytes()
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', f'{OUT}/press.mp3'], input=wav, check=True)
lic = os.path.join(os.path.dirname(SRC.rstrip('/')), 'LICENSE')
open(f'{OUT}/press.LICENSE.txt', 'w').write('press.mp3 is cut from recordings in button-sounds 1.0.2, https://github.com/joshwcomeau/button-sounds\n\n' + open(lic).read())
print(json.dumps({'slot': SLOT, 'parts': plan}), os.path.getsize(f'{OUT}/press.mp3'), 'bytes', slot, 'takes')
