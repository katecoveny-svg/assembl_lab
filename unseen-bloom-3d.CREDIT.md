# unseen-bloom-3d.html: code sources

- three.js r147 (MIT, (c) 2010-2022 three.js authors), loaded from jsDelivr with an unpkg fallback, plus its OrbitControls (MIT).
- dicom-parser 1.8.21 (MIT), loaded from jsDelivr with an unpkg fallback.
- Reflection lighting (`buildSoftboxRoom`): a softbox room written for assembl lab (dark room, one large overhead panel, tall strip lights and a warm floor bounce card), baked once with three.js's PMREMGenerator.
- Skin on the sculpted surface: three.js MeshPhysicalMaterial (sheen, satin clearcoat), with an `onBeforeCompile` patch written for assembl lab. Its back-light translucency term follows three.js's MIT example shader `examples/jsm/shaders/SubsurfaceScatteringShader.js` (technique after Barré-Brisebois and Bouchard, GDC 2011); its warm terminator band is standard wrap lighting (Green, "Real-Time Approximations to Subsurface Scattering", GPU Gems, 2004).
- On 12 Dec 2026 the earlier studio environment and skin shader, which had been ported from a repository with no licence, were removed and replaced by the code above.
- The rest of the page (sculpted surface, tissue and duct layers, focal markers, morph view, layout) carries no outside-source notes; this change did not re-audit it.
