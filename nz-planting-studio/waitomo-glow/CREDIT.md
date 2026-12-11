# Titiwai — Waitomo glow-worm caves: code sources

- three.js r187 (MIT, (c) 2010-2026 three.js authors) — bundled. Includes the Reflector, UnrealBloomPass, FullScreenQuad and BufferGeometryUtils addons.
- Water slope-normal + Schlick Fresnel approach: after Kate's `configure/pool/water.js`.
- Ponga (tree fern) builder: adapted from Kate's `agency-home/hero/scene.js` buildPonga.
- Depth of field: none. The page renders every glow-worm sharp (HDR target, tight bloom, grade); the earlier thin-lens blur and its outside source were removed on 12 Dec 2026 and nothing replaces them.
- Cave shape, limestone shading, glow-worm / silk-thread / droplet shaders, drip ripples and synthesised sound: written for assembl lab.

Source: `nz-planting-studio/waitomo-glow-src/` (build with vite + three 0.187, see vite.config.js) (main.js is minified into this folder's waitomo-glowworm-caves-*.js).
