# Scroll kit

Scroll-driven page patterns and the checkpoint screenshot script, adapted from Scrolltide's open
skill (github.com/scrolltide/ai-studio-skill, MIT, see LICENSE-scrolltide.txt). Only the MIT parts
are here: the patterns, checks, house-style notes and `scrollshot.mjs`. Scrolltide's library builds
are not copied into this repo (their licence does not allow redistribution).

- `patterns/engine.md` first: one requestAnimationFrame loop, pinned stages, beats as windows.
- `checks.md` and `scrollshot.mjs`: photograph a page at scroll checkpoints on desktop and phone.
  `node tools/scroll-kit/scrollshot.mjs https://www.assembl.co.nz shots --reduced`
- assembl's own rules for 3D scroll pages are in the `assembl-scroll-3d-site` skill.
