# Titiwai — Waitomo glow-worm caves: code sources

- three.js r170 (MIT, (c) 2010-2024 three.js authors) — served locally from assets/vendor/three. The Vite fallback for browsers without import maps uses r187 (MIT, (c) 2010-2026 three.js authors). Includes the Reflector, UnrealBloomPass, FullScreenQuad and BufferGeometryUtils addons.
- Water slope-normal + Schlick Fresnel approach: after Kate's `configure/pool/water.js`.
- Ponga (tree fern) builder: adapted from Kate's `agency-home/hero/scene.js` buildPonga.
- Depth of field: none. The page renders every glow-worm sharp (HDR target, tight bloom, grade); the earlier thin-lens blur and its outside source were removed on 12 Dec 2026 and nothing replaces them.
- Cave shape, limestone shading, glow-worm / silk-thread / droplet shaders, drip ripples and synthesised sound: written for assembl lab.

Source: `nz-planting-studio/waitomo-glow-src/main.js` is served directly using the import map in the deployed HTML. The optional Vite build replaces the deployed HTML with a bundled version.
