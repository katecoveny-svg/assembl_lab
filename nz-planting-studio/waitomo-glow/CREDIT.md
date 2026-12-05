# Titiwai — Waitomo glow-worm caves: code sources

- three.js r187 (MIT, (c) 2010-2026 three.js authors) — bundled. Includes the Reflector, UnrealBloomPass, FullScreenQuad and BufferGeometryUtils addons.
- Water slope-normal + Schlick Fresnel approach: after Kate's `configure/pool/water.js`.
- Ponga (tree fern) builder: adapted from Kate's `agency-home/hero/scene.js` buildPonga.
- Thin-lens gather (golden-angle spiral with per-pixel spin; a farther sample may reach no further than the pixel's own disc): ported from TSL to GLSL from Akella's codevember 2026, `24-nest/src/lens.ts` (reused with permission, no licence file).
- Cave shape, limestone shading, glow-worm / silk-thread / droplet shaders, drip ripples and synthesised sound: written for assembl lab.

Source: `nz-planting-studio/waitomo-glow-src/` (build with vite + three 0.187, see vite.config.js) (main.js is minified into this folder's index-*.js).
