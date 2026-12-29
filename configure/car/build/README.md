# configure / car: how the model and the film are made

Everything is computed from curves in `car.py` and `cabin.py` with Blender's Python module. No scan, bought model, AI mesh
or tracing is used, and no production car was copied. No badge or maker's name appears on it.

```
python3 -m venv venv && venv/bin/pip install bpy==5.3.1 pillow
export ASSEMBL_FONTS=/path/to/fonts        # IS400.ttf and IS500.ttf: Instrument Sans Regular and Medium (OFL)
venv/bin/python export_car.py car_raw.glb && node pack.mjs car_raw.glb ../car.glb
venv/bin/python export_cabin.py cabin_raw.glb && node pack.mjs cabin_raw.glb ../cabin.glb
SPP=8 venv/bin/python shots.py S6 render    # one film shot, S1 to S6
```

- `car.py`: body, glass, arches, lights, wheels and brakes. `AX_F`, `AX_R`, `WR` are the axles and wheel radius in metres;
  `../options.js` repeats them as `AXLES` and a test holds the two together.
- `export_car.py`: a lighter mesh, two more wheel designs, and contact shading traced into vertex colours.
- `shots.py`: the six film shots (Cycles, 1280 x 536, 24 fps).
- `post.py`: glow, vignette, fine grain, cuts and the end card. Needs opencv-python-headless and ffmpeg.
