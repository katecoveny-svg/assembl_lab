# The house on the water

The house in the homepage opening, modelled in Python at real sizes and lit by tracing light through its rooms.

1. `house.py` builds every board, chair and lamp (`kit.py` holds the shapes, `scene.py` the finishes and lamps). An assembl design, not a client's.
2. `python3 bake.py 3072 16` unwraps what can be seen, traces direct and bounced light with Blender's Cycles, and saves it.
3. `python3 pack.py 3072` cleans the light with Intel's Open Image Denoise and writes `showcase/moonrise/house/` for the browser.

Needs `pip install bpy pyoidn opencv-python numpy`. The browser side is `showcase/moonrise/house.js`.
