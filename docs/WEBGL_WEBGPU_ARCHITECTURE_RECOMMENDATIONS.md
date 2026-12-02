# Procedural WebGL2 & WebGPU Research and Architectural Recommendations
**Applying Modern Browser Graphics & Geospatial Workflows to the Business Simulator and Aotearoa NZ Architecture & Landscaping Environments**

**Scope:** `assembl-nz-arch` (`lab.assembl.co.nz`) & `assembl-lab`  
**Date:** 2026-11-29  
**Baseline Stack Audited:** Three.js `r170` (vendored WebGL2), Three.js `0.187.0` (WebGL2 + `@sparkjsdev/spark@2.4.0`), Three.js `0.187.0` (`three/webgpu` + `three/tsl`)  
**Status:** Canonical Architecture Recommendation (Deliverable R4)

---

## Executive Summary

Across `assembl-lab` and `assembl-nz-arch` (`lab.assembl.co.nz`), real-time browser 3D has evolved rapidly across two distinct product domains:
1. **The Business Simulator Portfolio** — 22 interactive operational worlds in `assembl-nz-arch` (`store/dc/`, `ed/floor/`, `dairy/plant/`, `cafe/`, `store/`, `retail/`, `office/`, `stay/`, `home/`, `cars/`, etc.) built on headless simulation engines (`sim.js`, `assets/twin/3/path.js`), NVIDIA SimReady meshopt-compressed GLB kits, and the four-stage digital-twin maturity ladder (`lab/maturity.json`: `Model` → `Shadow` → `Twin` → `Exploratory`).
2. **The Aotearoa NZ Architecture, Landscaping & Geospatial Environment** — `assembl-lab` (material & coastal physics studio: `lab01_moss.js`, `lab03_taonga.js`, `lab05_waterways.js`, `lab07_pounamu.js`, `lab08_erosion.js`, `lab09_tension.js`) alongside `assembl-nz-arch` production routes (`/landscape/`, `/roof-solar/`, `/auckland/live/`, `/architecture/`, `/reality/`), integrating live LINZ cadastral parcels (`50772`), building footprints (`101290`), browser-direct S3 1m LiDAR (COG + LERC2), NASA POWER solar climatology, Supabase Edge IoT/transit feeds, and 3D Gaussian Splatting (3DGS).

An empirical audit of both repositories reveals a **three-way engine and shader split**:
- **Stack A (Vendored `r170` WebGL2 + GLSL `onBeforeCompile`)**: Powers `assets/twin/1|2|3`, `/roof-solar/`, `/auckland/live/`, `/architecture/`, and `/reality/`.
- **Stack B (`0.187.0` WebGL2 + raw GLSL `ShaderMaterial`)**: Powers `assembl-lab` via Vite 6.2 and `@sparkjsdev/spark@2.4.0`.
- **Stack C (`0.187.0` `WebGPURenderer` + `three/tsl`)**: Powers `/landscape/` via an external esbuild bundle (`landscape/assets/landscape-app.js`).

This split prevents shader reuse between `assembl-lab` and `/landscape/`, creates iframe constructor-realm bugs across version boundaries (`roof-solar/twin16a.mjs`), leaves `/ed/floor/` (`~2.3M` triangles) and `/dairy/plant/` (`470–570` draw calls) above SimReady overview budgets, and leaves 12 legacy business twins on `r170` card-maquette stages (`assets/twin/1|2`).

**Core Architectural Recommendation:** Standardize both repositories on **Three.js `0.187+` `WebGPURenderer` + Three.js Shading Language (`three/tsl`) + node-based `RenderPipeline` (MRT)** as a single-source rendering kernel that transpiles to **WGSL on WebGPU (~88–89% global browser reach)** and **GLSL on WebGL2 (~11% fallback reach)**. Pair this with strict **capability-gated WebGPU compute (`renderer.backend?.isWebGPUBackend`)**, **packed `<= 16`-sampler texture atlases**, **headless JS simulation decoupling**, **GPU-driven HLOD/indirect culling** for SimReady business twins, **client-side NZTM2000 COG/LERC2 LiDAR streaming + GPU-sorted 3DGS compositing** for NZ architecture/landscaping, and **explicit modular cultural-care boundaries** for taonga Māori modules.

---

## 1. Current-State Baseline Audit & Empirical Constraints

### 1.1 The Three-Stack Engine & Bundling Split

| Stack | Target Codebases & Routes | Three.js Version & Backend | Shader & Post-Processing Pipeline | Build / Packaging Mechanism | Primary Architectural Friction |
|---|---|---|---|---|---|
| **Stack A** | `assets/twin/1/stage.js`, `assets/twin/2/stage.js`, `assets/twin/3/kit.js`, `/store/dc/`, `/ed/floor/`, `/dairy/plant/`, `/roof-solar/`, `/auckland/live/`, `/architecture/`, `/reality/` | Vendored `r170` (`assets/vendor/three/three.module.min.js`), `WebGLRenderer` (WebGL2) | Raw GLSL `ShaderMaterial`, `onBeforeCompile`, `EffectComposer` + `GTAOPass` + `UnrealBloomPass` + `OutputPass`, `three-gpu-pathtracer@0.0.23` | Direct native ESM imports; copied verbatim into `dist/` by `scripts/cf-build.mjs` | Locked to `r170`; cannot consume `three/tsl` nodes; `onBeforeCompile` breaks under `WebGPURenderer`; version mismatch when embedding `0.187.0` iframes |
| **Stack B** | `assembl-lab` (`src/labs/lab01_moss.js`, `lab03_taonga.js`, `lab05_waterways.js`, `lab07_pounamu.js`, `lab08_erosion.js`, `lab09_tension.js`, `src/shared/*`) | `three@^0.187.0` + `@sparkjsdev/spark@^2.4.0` + `three-gpu-pathtracer@^0.0.28`, `WebGLRenderer` | Raw GLSL (`UNDERWATER_OPTICS_GLSL`, Chermain sand glint, Kajiya-Kay awns), `EffectComposer` + `CinemaGradePass` / `MacroPostPipeline` | Vite `6.2.0` (`npm run build`) | Hyper-real visual shaders are locked in raw WebGL2 GLSL and live outside `assembl-nz-arch/scripts/cf-build.mjs` |
| **Stack C** | `assembl-nz-arch/landscape/` (`src/main.mjs`, `tslMaterials.mjs`, `splatEngine.js`, `wowAtmosphere.js`, `terrainEngine.js`, `architectureEngine.js`, `complianceEngine.js`) | `three@0.187.0` (`three/webgpu`, `three/tsl`) | `WebGPURenderer` (auto-fallback to WebGL2), `MeshStandardNodeMaterial`, `MeshBasicNodeMaterial`, `PointsNodeMaterial`, `Fn().compute()` | Pre-bundled via esbuild (`landscape/assets/landscape-app.js`, ~1.4 MB) | `landscape-app.js` build is manual rather than wired into `scripts/cf-build.mjs`; lacks `RenderPipeline` MRT post-processing; `splatEngine.js` still sorts on CPU |

### 1.2 Empirically Verified Production Constraints (M1–M3 Learnings)

Recent upgrades across `assembl-lab` (M1) and `assembl-nz-arch` (`/landscape/`, `/roof-solar/`, `/auckland/live/`, `/architecture/`, M2–M3) surfaced six concrete hardware and runtime constraints that MUST govern the target architecture:

1. **Fragment Texture Sampler Ceiling (`<= 16` Sampled Textures per Stage):**
   - *Empirical Observation:* In `landscape/src/tslMaterials.mjs` (lines 167–220), binding 11 separate terrain surface textures alongside `PMREMGenerator` IBL environment maps, shadow maps, and splat control maps exceeded the 16-sampler fragment limit (`17 > 16`), triggering pipeline failures in `WebGPURenderer`.
   - *Verified Pattern:* `buildTerrainSurfaceAtlas()` packs all 11 textures into a single `2048×2048` 4×4 `CanvasTexture` grid (`512×512` cells with 4 px padding and `fract(uv)` cell sub-addressing), keeping total fragment samplers well below 16 on both WebGPU and WebGL2.
2. **WebGPU Compute Unavailability on WebGL2 Fallback:**
   - *Empirical Observation:* In `landscape/src/wowAtmosphere.js` (lines 438–483, 651–652), `StorageInstancedBufferAttribute` and `Fn().compute(count)` cannot execute when `WebGPURenderer` falls back to WebGL2 (e.g., headless SwiftShader, older GPUs, or non-secure HTTP contexts).
   - *Verified Pattern:* Compute pipelines must be strictly gated on `Boolean(renderer?.backend?.isWebGPUBackend)` and `typeof renderer.compute === 'function'`, paired with an equivalent `InstancedBufferAttribute` + CPU or vertex-shader fallback path.
3. **`NodeBuilder` Material & Blending Incompatibilities under `WebGPURenderer`:**
   - *Empirical Observation:* Legacy `THREE.ShaderMaterial`, `THREE.PointsMaterial`, and `material.onBeforeCompile` hooks fail or are ignored under `WebGPURenderer`'s `NodeBuilder`. Additionally, `MultiplyBlending` without `premultipliedAlpha` throws pipeline validation errors in `WebGPURenderer` (resolved in `landscape/src/architectureEngine.js` lines 424–429 by migrating the cavity contact-shadow skirt to standard `NormalBlending` transparent alpha).
   - *Verified Pattern:* All materials targeting `WebGPURenderer` must use `NodeMaterial` subclasses (`MeshStandardNodeMaterial`, `MeshPhysicalNodeMaterial`, `MeshBasicNodeMaterial`, `PointsNodeMaterial`).
4. **Cross-Realm Iframe Constructor Identity (`roof-solar/twin16a.mjs`):**
   - *Empirical Observation:* When `/roof-solar/` (`r170`) mounted an embedded `/plan-studio/twins/16a/` iframe running Three.js `0.187.0` `WebGPURenderer`, `WebGPUAttributeUtils._getVertexFormat` looked up vertex formats via `WeakMap`/`Map` keys bound to the iframe's own `Float32BufferAttribute` and `win.Float32Array` constructors. Passing parent-realm `Float32Array` instances caused `TypeError: Cannot read properties of undefined (reading '0')`.
   - *Verified Pattern:* `extractTwinThree(app, roof, win)` in `roof-solar/twin16a.mjs` (lines 8–78) extracts constructors from the child realm (`win.Float32Array`, `RawAttr`), and long-term stack convergence removes cross-version iframe bridges entirely.
5. **Linear-Space `InstancedMesh.instanceColor` Multiplication & Geometry Normalization:**
   - *Empirical Observation:* In `roof-solar/foliage.mjs`, `InstancedMesh.instanceColor` multiplies sRGB-decoded textures in linear space, severely darkening tree canopies when both texture shades and instance colors are low-luminance. Raising atlas greens (`#5a7046`–`#aab980`) and instance hues (`#647f54`–`#8ca06b`) restored accurate sunlit contrast. Separately, in `auckland/live/vehicles.js` (lines 291–292), computing vertex normals on indexed ferry cabin geometry created diagonal shading creases until `toNonIndexed(); computeVertexNormals();` was applied consistently across all LOD tiers.
6. **Shader `NaN` Hygiene, Depth-Pass Sync, Tone-Mapping Parity & `PMREM` Isolation:**
   - *Zero-`NaN` Geometry:* `lab08_erosion.js` proved unguarded `Math.pow(negative, 1.4)` corrupts >50% of mesh vertices to `NaN`; all procedural displacement/erosion exponents must be wrapped in `safePow(x, e) = Math.pow(Math.max(0, x), e)` and verified against `Number.isFinite()`.
   - *Shadow Depth-Pass Sync:* Vertex wind displacement on foliage/grass (`lab03_taonga.js`, `roof-solar/foliage.mjs`) requires a synchronized `customDepthMaterial` (or TSL `castShadowNode` / unified `positionNode`) so cast shadows track animated geometry without undeclared `objectNormal` errors.
   - *Export Tone-Mapping Parity:* Custom GLSL materials (`lab05_waterways.js`, `lab08_erosion.js`) must include `#include <tonemapping_fragment>` and `#include <colorspace_fragment>` (or use `NodeMaterial` where `RenderPipeline` handles output color space automatically) so direct still exports match live canvas grading.
   - *`RoomEnvironment` PMREM Isolation:* `architecture/js/pursuit-scene.js` and `model-view.js` demonstrated that self-contained procedural `buildRoomEnvironment(T)` + `PMREMGenerator` IBL + `ACESFilmicToneMapping` lifts flat architectural massing to studio parity without external HDR downloads.

### 1.3 Baseline Quantitative Inventory

| Domain / Route | Current Renderer | Measured Complexity / Bottlenecks | Live Data / Assets |
|---|---|---|---|
| `/store/dc/` (SimReady Benchmark) | `r170` WebGL2 | **19/22** score; 15 SimReady models (`4.2 MB` total), 84 racks, 1,100 pallets, 220 totes; within `<1.5M` tris / `<400` calls; lacks interactive levers & NZ feed chips | Headless `store/dc/sim.js` (6h shift in `<1s` in Node) |
| `/ed/floor/` | `r170` WebGL2 + `kit.js` v3 | **21/22** score; **`~2.3M` triangles**, `330–390` draw calls (exceeds `1.5M` tri ceiling due to un-LOD'd hospital beds/curtains & 5-draw `makePerson()`) | `ed/sim.js` + Health NZ 6-hour & weather/holiday shadow feeds |
| `/dairy/plant/` | `r170` WebGL2 + `kit.js` v3 | **20/22** score; **`470–570` draw calls** (exceeds `400` call ceiling due to un-instanced tankers & `makePerson()`); lacks GDT/EMI chips on floor view | `dairy/plant/sim.js` + DCANZ seasonal curves |
| 12 Maquette Business Twins (`store/`, `cafe/`, `retail/`, `office/`, `stay/`, `home/`, `cars/`, etc.) | `r170` WebGL2 (`stage.js` v1/v2) | `BoxGeometry` / card-maquette stand-ins awaiting `SIMREADY-PLAN.md` (~21 builder-days total) | `lab/maturity.json` (`Model` & `Shadow` stages) |
| `/landscape/` | `0.187.0` `WebGPURenderer` + TSL | 30+ NZ botanicals, 11-surface atlas, CPU 16-bit radix 3DGS sort (`splatEngine.js`), fixed `34m` terrain patch | `/api/linz`, `/api/garden-site`, `/api/live`, S3 1m LiDAR, Open-Meteo DEM |
| `/roof-solar/` | `r170` WebGL2 + `0.187.0` iframe | Cross-realm iframe bridge (`twin16a.mjs`), linear-calibrated foliage, bevelled Colorsteel/cedar shaders | Direct S3 COG+LERC2 (`roof-solar/linz/ground.js`), NASA POWER, ArcGIS |
| `/auckland/live/` | `r170` WebGL2 | Up to 712 instanced fleet vehicles (`bus_low` 5,652v, `train` 12,096v, `ferry_low` 19,476v); Beer-Lambert harbour water + optional `Reflector` | Supabase Edge Functions (`bus-positions`, `at-live`), Open-Meteo, `sample-positions.json` |
| `/architecture/` | `r170` WebGL2 + `three-gpu-pathtracer@0.0.23` | `immersive-stage.js` (1024px `mulberry32` PBR, planar pool reflection, 1.68m Walk Mode); BVH path tracer hides `InstancedMesh` & `ShaderMaterial` | Supabase `arch.*` DB/storage, `/api/live/?feeds=site`, `/landscape/?embed=os` |
| `/reality/` | `r170` WebGL2 + `@sparkjsdev/spark@0.1.10` | Standalone 3DGS `.splat`/`.ply` walkthrough; isolated from `/landscape/` and `/architecture/` | Local/remote `.splat` & `.ply` captures |

---

## 2. State of Browser Procedural WebGL2 & WebGPU Techniques (2025–2026)

### 2.1 Platform Availability, Secure-Context Mandates & Capability Gating

Per W3C WebGPU & WGSL specifications and current 2025–2026 browser telemetry (*Can I use* / MDN Web Docs):
- **Global WebGPU Reach (~88%–89%):** Chromium/Edge supports WebGPU across Windows, macOS, ChromeOS (since Chrome 113), Android (since Chrome 121), and Linux Intel Gen12+ / Wayland (Chrome 144–147, early 2026). Apple ships WebGPU across macOS, iOS, iPadOS, and visionOS (Safari 26 ecosystem, late 2025). Mozilla ships WebGPU by default on Windows (Firefox 141, Jul 2025) and Apple Silicon macOS (Firefox 145–147, Nov 2025–Jan 2026), with Linux/Android progressively enabled.
- **Why WebGL2 Fallback Remains Mandatory:** WebGPU remains classified as **Limited Availability** rather than universal Baseline. It strictly requires a **secure context** (HTTPS or `localhost`), excludes older Linux drivers, Windows on ARM configurations, legacy Android GPUs, and enterprise/embedded webviews with disabled Vulkan/Metal adapters, and falls back to software/WebGL2 in headless CI environments (SwiftShader).
- **WebGPU `subgroups` Feature:** Shipped in **Chrome 134** (early 2025), WGSL `enable subgroups;` exposes `subgroupAdd()`, `subgroupBallot()`, and `subgroupShuffle()` for warp-level reductions and 32-bit radix sorting. Because subgroup availability varies across Safari/Metal and Firefox/Vulkan backends, compute kernels **must** inspect `adapter.features.has('subgroups')` and fall back to workgroup shared-memory (`var<workgroup>`) reductions on WebGPU or CPU/vertex paths on WebGL2.

### 2.2 Three.js `WebGPURenderer`, `three/tsl`, and Node-Based `RenderPipeline`

Three.js (`0.172` through `0.187.0+`) replaces monolithic GLSL string injection (`onBeforeCompile`) and `EffectComposer` chains with a unified **Three.js Shading Language (`three/tsl`)** node graph:
1. **Single-Source Dual-Backend Transpilation:** A TSL graph authored once in JavaScript compiles to **WGSL** when `WebGPURenderer` acquires a `GPUDevice`, and transparently compiles to **GLSL ES 3.00** when `WebGPURenderer` initializes its built-in `WebGLBackend` fallback.
2. **MRT `RenderPipeline` Post-Processing:** `RenderPipeline` (using `pass(scene, camera)` + `setMRT(mrt({ output, emissive, normal: normalView }))` from `three/tsl`, reading depth via `passNode.getTextureNode('depth')`) generates scene color, selective emissive buffers, view-space normals, and depth in a single geometry pass. `ao()` (`three/addons/tsl/display/GTAONode.js`) consumes `depth` and `normal` directly, while `bloom()` (`three/addons/tsl/display/BloomNode.js`) consumes only the `emissive` MRT target—preventing high-albedo plaster, concrete, or cardboard cartons from blooming unintentionally.
3. **Render Bundles & Indirect Draw Readiness:** `WebGPURenderer` supports static render-bundle caching for unchanging architectural/warehouse shells and `StorageInstancedBufferAttribute` bindings for GPU-driven animation.

### 2.3 GPU-Driven Compute Pipelines & Indirect Culling

For scenes exceeding 50,000–250,000 instances (such as dense tussock/moss tufts, supermarket/DC palletized SKUs, or multi-tier hospital/plant crowds):
- **Compute Frustum, Distance & Hi-Z Culling:** A WebGPU compute pass (`Fn().compute(instanceCount)`) evaluates each instance's world bounding sphere against the 6 camera frustum planes and view distance, selects an LOD bucket (`LOD0` full mesh vs. `LOD1` proxy), and atomically compacts surviving instance transforms into an output `StorageBufferAttribute` while incrementing an indirect draw argument buffer (`DrawIndexedIndirectParameters`: `indexCount`, `instanceCount`, `firstIndex`, `baseVertex`, `firstInstance`).
- **Zero-Readback Execution:** The CPU never reads back visibility arrays or rebuilds `InstancedMesh` matrices per frame. On WebGL2 fallback, the application routes to CPU coarse-grid frustum bucketing + `InstancedMesh` `count` updates (already proven in `assets/twin/3/kit.js` `Instanced`/`Repeat`).

### 2.4 Procedural Surface, Botanical & Coastal Optical Shaders

Modern browser rendering achieves studio-grade photorealism without bloated 4K texture downloads by combining compact procedural BRDFs with physically calibrated optics:
- **Stochastic Microfacet Glint BRDF (Chermain et al., SIGGRAPH / HPG 2020):** Evaluates discrete micro-normal sparkle across multi-scale spatial hash cells using a `<1 MiB` 1D marginal normal distribution function (NDF) dictionary. As camera distance increases, cells smoothly converge to standard GGX roughness without temporal aliasing. Validated in `assembl-lab/src/labs/lab08_erosion.js` for quartz coastal sand grains, this technique applies directly to NZ Waitematā basalt, Colorsteel metallic flecks, brushed stainless dairy silos, and honed concrete aggregates.
- **Slope, Curvature & Moisture Cavity Weathering:** Procedural TSL nodes perturb roughness (`roughnessNode`), albedo (`colorNode`), and normal micro-relief using world-space elevation, surface slope ($\mathbf{n} \cdot \mathbf{y}$), and curvature proxies—producing wet intertidal rock darkening (`auckland/live/scene.js`), windward vs. 34° slip-face sand ripple masking (`lab08_erosion.js`), and rain-slicked yard asphalt.
- **Volumetric Botanicals, Kajiya-Kay Grazing Sheen & Backlit SSS:** Combining a multi-shell volumetric undercoat (`lab01_moss.js` 16-shell moss) with instanced curved blades, grazing-angle card fade (`smoothstep(0.14, 0.38, abs(dot(N, V)))` in `tslMaterials.mjs`), Kajiya-Kay cylindrical specular highlight (`lab03_taonga.js` coastal bunny tails awns), and wrap/backlit subsurface scattering (`pow(clamp(dot(V, -L)), 2.8)`) delivers crisp botanical silhouettes that never read as flat intersecting cards.
- **Beer–Lambert Spectral Attenuation & Snell-Refracted Caustics:** Modeling depth-dependent RGB light extinction via $I(z) = I_0 e^{-\sigma_{\text{RGB}} z}$ paired with Schlick Fresnel ($F_0 = 0.02$) and dual-layer surface-normal refracted caustics (`lab05_waterways.js`, `auckland/live/scene.js`) unifies underwater, intertidal, and infinity-pool optics across New Zealand coastal contexts.

### 2.5 3D Gaussian Splatting (3DGS) & Client-Side Geospatial Streaming

- **3DGS in the Browser (`@sparkjsdev/spark` & WebGPU Compute):** Following Kerbl et al. (SIGGRAPH 2023), real-time 3DGS projects 3D anisotropic Gaussians ($\Sigma = R S S^T R^T$) into screen space via the 2×3 EWA splatting Jacobian, evaluates spherical harmonics (SH), and alpha-composites back-to-front (`exp(-0.5 * r²)`). While `landscape/src/splatEngine.js` currently uses a **CPU** 2-pass 16-bit radix sort (`Uint16Array` keys), modern `@sparkjsdev/spark@2.4.0+` and native WebGPU compute pipelines perform **GPU 32-bit radix sorting** (accelerated via WGSL `subgroups` when available) directly on storage buffers and render splats alongside standard triangle `Object3D`s with mutual depth occlusion.
- **Client-Side COG + LERC2 Streaming:** Cloud-Optimized GeoTIFFs (COGs) compressed with **LERC2** (Limited Error Raster Compression) allow browsers to fetch exact `256×256` or `512×512` 32-bit float elevation tiles via HTTP `Range` requests directly from object storage (`nz-elevation.s3.ap-southeast-2.amazonaws.com`, as implemented in `roof-solar/linz/ground.js`), bypassing Cloudflare edge cache range-stripping and eliminating backend DEM tiling servers.

---

## 3. Target Architecture I: The Business Simulator Environment

### 3.1 Preserving Headless Simulation & Digital-Twin Maturity Governance

The defining architectural strength of the `assembl-nz-arch` business simulator (`store/dc/`, `ed/floor/`, `dairy/plant/`, `assets/twin/3/path.js`, `lab/maturity.json`) is its **strict separation of simulation truth from rendering**:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    Authoritative Simulation Layer (Node + Browser)      │
│  • Pure JS agent/queue models: store/dc/sim.js, ed/sim.js,              │
│    dairy/plant/sim.js                                                   │
│  • Deterministic trajectories: assets/twin/3/path.js (Path, mulberry32) │
│  • Runs full 6h shift in <1s in Node.js for headless regression tests   │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ Read-only State Snapshot + Telemetry
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    Provenance & Maturity Gate (lab/maturity.json)       │
│  Level 1: Model  ──► Level 2: Shadow  ──► Level 3: Twin  ──► Exploratory│
│  • Injects live NZ feeds (Health NZ, GDT, EMI, MBIE, Stats NZ)          │
│  • Enforces honest DOM badges (Simulated / Shadow / Live / Sample)      │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ sync(simState, dt)
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│              New `assets/twin/4/` Rendering Kernel (WebGPU + WebGL2)    │
│  • WebGPURenderer + TSL NodeMaterials + RenderPipeline MRT (AO + Bloom) │
│  • Capability-gated WebGPU compute HLOD/culling + GPU crowd animation   │
│  • Deterministic InstancedMesh / CPU bucket fallback on WebGL2          │
└─────────────────────────────────────────────────────────────────────────┘
```

**Architectural Rule:** No GPU compute shader may alter authoritative KPIs, queue times, throughput, or financial totals. Simulation logic remains 100% deterministic in `sim.js` + `path.js`; WebGPU compute is strictly dedicated to **visual transform evaluation, culling, LOD selection, particle/steam physics, and telemetry heatmap rendering**.

### 3.2 Upgrading `assets/twin/3/kit.js` → `assets/twin/4/` (`WebGPURenderer` + TSL Twin Stage)

Creating `assets/twin/4/` (preserving `assets/twin/1|2|3` untouched for non-migrated twins per `STAGE.md` versioning discipline) resolves the `r170` bottlenecks while maintaining `SIMREADY-PLAN.md` visual standards:

1. **`RenderPipeline` MRT Post-Processing:**
   - Replace `EffectComposer` + `RenderPass` + `GTAOPass` + `UnrealBloomPass` (`kit.js:78-92`) with `THREE.RenderPipeline`:
     - Pass `mrt({ output, emissive, normal: normalView })` (from `three/tsl`) on `passNode = pass(scene, camera)` and read depth via `passNode.getTextureNode('depth')`.
     - Apply `ao(depthTexture, normalTexture, camera)` (imported from `three/addons/tsl/display/GTAONode.js`) only on `tier === 'high'`, matching `TIERS`.
     - Apply `bloom(emissiveTexture)` (imported from `three/addons/tsl/display/BloomNode.js`) selectively on `tier !== 'low'`—routing **only** true emitters (`lamp`, `gauge`, `amber` ED board call-lights, forklift beacons, charger LEDs) into `emissiveNode` so high-bay ceilings, white walls, and dairy powder sacks never wash out.
   - Maintain dynamic `< 24 fps` automatic tier step-down (`high` → `mid` → `low`) and `?quality=low|mid|high` overrides.
2. **TSL Ports of Custom GLSL `onBeforeCompile` Materials:**
   - **`makeFlow()` (`assets/twin/1/stage.js:152-188`):** Replace GLSL `onBeforeCompile` curve lookup with a TSL `positionNode` reading a `256×1` `RGBAFormat` `FloatType` spline `DataTexture` via `instanceIndex` + `instancedBufferAttribute` (`aOff`, `aScl`, `aIdx`). On WebGPU, an optional `Fn().compute()` pass updates flow arc-length offsets directly on the GPU.
   - **`cartonMaterial()` & `stackMaterial()` (`store/dc/world.js:84-107`, `dairy/plant/world.js:37-52`):** Port the `instanceMatrix` scale-aware box-mapping shader to a TSL `uvNode` (`extractScale(instanceMatrix)` driving tri-planar face UVs so stacked cartons and 25 kg milk-powder sacks tile at exact physical dimensions in **1 draw call** for all 1,100+ pallet loads).
   - **Sampler Budget Enforcement:** Pack SimReady `floor_albedo`, `floor_normal`, `floor_orm`, `panel_albedo`, `panel_normal`, `panel_orm`, and `carton` maps into shared ORM + albedo/normal atlases (`<= 16` fragment samplers including PMREM + shadow map).

### 3.3 Solving `/ed/floor/` (`2.3M` Tris) and `/dairy/plant/` (`570` Draw Calls) Budget Overruns

Both flagship SimReady twins (`ed/floor/` at `~2.3M` triangles and `dairy/plant/` at `470–570` draw calls) breach the `docs/SIMREADY-PLAN.md` ceiling (`<= 1.5M` overview triangles, `<= 400` draw calls). `assets/twin/4/` resolves both overruns directly:

1. **GPU-Instanced Vertex-Animated Workforce & Patients (`1–2` Draw Calls Total):**
   - *Current Bottleneck:* `makePerson()` (`assets/twin/3/kit.js:253-284`, `store/dc/world.js:118-140`) creates 5 separate `Mesh` draw calls (`body`, `legL`, `legR`, `armL`, `armR`) per person and updates limb Euler rotations on the CPU each frame. Across 60–120 staff/patients in `/ed/floor/` or `/office/`, this wastes 300–600 draw calls.
   - *Target Solution:* Merge each figure into a single vertex-tagged geometry (`aPartId`: `0` = torso/head, `1` = left leg, `2` = right leg, `3` = left arm, `4` = right arm, pivoted around hip/shoulder joint offsets stored in `aJointPivot`). Drive walk/push/seated limb articulation in a TSL `positionNode` using per-instance `InstancedBufferAttribute` (`aStateVec4 = [phase, speed, poseId, outfitIdx]`) and linear-calibrated vertex/palette colors. **Result:** 120+ animated clinicians, patients, and warehouse pickers render in **1 draw call** (plus 1 optional shadow proxy draw).
2. **2-Tier HLOD + WebGPU Compute Frustum/Distance Culling (`drawIndirect`):**
   - *Current Bottleneck:* `/ed/floor/` instances 44+ SimReady hospital beds and cubicle curtains at full close-up tessellation (~2.3M triangles in overview), and `/dairy/plant/` renders un-instanced tankers and individual facility components (`470–570` draw calls).
   - *Target Solution:* At build time (`scripts/simready/pipeline.mjs`), emit two meshopt primitives per heavy SimReady asset (`bed`, `curtain`, `forklift`, `tanker`): `LOD0` (full SimReady detail, `< 22 m`) and `LOD1` (meshoptimizer-decimated `15%` triangle shell + baked `shadowProxy` on `SHADOW_LAYER = 1`).
   - On **WebGPU**: A compute shader classifies all instances by camera frustum and distance (`d < 22 m` → `LOD0` indirect buffer; `d >= 22 m` → `LOD1` indirect buffer), writing `DrawIndexedIndirectParameters` directly with zero CPU readback.
   - On **WebGL2 fallback**: A lightweight JS pass partitions the `InstancedMesh` arrays into near (`LOD0`) and far (`LOD1`) index ranges once per camera move > `1.5 m`.
   - **Projected Budget Impact:** `/ed/floor/` drops from `~2.3M` to `~0.85M` overview triangles (`-63%`) and `< 160` draw calls; `/dairy/plant/` (after instancing tankers, silos, and people) drops from `470–570` to `< 180` draw calls (`-65%`).
3. **Industrial Material Realism Upgrades (TSL):**
   - **Chermain Microfacet Metallic Glint & Brushed Anisotropy (`dairy/plant/`):** Apply a TSL anisotropic + micro-glint node to the raw milk silos, falling-film evaporator calandrias, and stainless milk lines, eliminating flat grey metallic shading.
   - **Condensation & Wet-Floor Roughness Modulation (`store/dc/`, `store/`, `dairy/plant/`):** Modulate floor `roughnessNode` with procedural puddle/condensation `mx_noise_float` masks in chilled/washdown zones (`0.12` wet sheen vs. `0.88` dry concrete).
   - **GPU-Animated Steam & Cold-Store Vapour:** Port `dairy/plant/world.js`'s `ShaderMaterial` stack steam (`lines 175-180`) to a `PointsNodeMaterial` / billboard `MeshBasicNodeMaterial` driven by dryer throughput (`uRate`).

### 3.4 Real-Time `Shadow` / `Twin` Spatial Telemetry Overlays

To elevate `Shadow` (Level 2) and `Twin` (Level 3) feeds from DOM badges into spatial decision tools without breaking headless simplicity:
- **GPU Telemetry Buffer (`StorageBufferAttribute` / `DataTexture`):** Bind a compact `N × 1` float buffer updated whenever `sim.js` ticks or a live feed refreshes (`/api/live/?feeds=healthnz,gdt,emi,weather`).
- **Spatial Shader Overlays (Toggleable):**
  - **`/ed/floor/`:** Six-hour Health NZ breach halos (`emissiveNode` pulse around bays exceeding target stay), waiting-room queue density floor tinting.
  - **`/store/dc/`:** Aisle forklift congestion heat ribbons and dock-door turnaround countdown progress bars mapped directly onto dock floor aprons.
  - **`/dairy/plant/`:** Live GDT price / EMI wholesale tariff color-ramp indicators on dryer/evaporator status beacons and real-time silo fill-level emissive gauges.
  - **`/office/`:** Desk-zone occupancy vs. HVAC energy thermal overlay across the three floors.
- All telemetry overlays keep real DOM text tags and source/period chips (`createTags()`) synchronized with `lab/maturity.json`.

### 3.5 Phased Migration Roadmap for the 22-World Portfolio

| Phase | Scope | Target Files / Routes | Key Engineering Deliverable | Acceptance Gate |
|---|---|---|---|---|
| **Phase 1** | Shared `assets/twin/4/` Kernel | `assets/twin/4/{kit.js,path.js,materials.mjs,overlay.css}` | `WebGPURenderer` + TSL `RenderPipeline` MRT, vertex-animated instanced people, TSL `makeFlow`/`cartonMaterial`, HLOD culling helper | Zero `NaN`s; passes WebGPU + WebGL2 fallback parity in headless Chromium |
| **Phase 2** | Flagship SimReady Twins | `store/dc/`, `ed/floor/`, `dairy/plant/` | Port to `assets/twin/4/`; `LOD0`/`LOD1` SimReady beds/curtains/tankers; instanced staff/patients; live GDT/EMI/ED halos | `<= 1.5M` overview tris, `<= 400` draw calls, `<= 6 MB` GLBs, Node `sim.js` tests 100% green |
| **Phase 3** | High-Visibility Maquette Upgrades | `store/`, `cafe/`, `retail/`, `office/`, `stay/` | Execute `SIMREADY-PLAN.md` asset manifests on `assets/twin/4/`; preserve `cafe/` stage-v2 GLB rig contract & golden tests | `>= 19/22` `twins-standard.md` score per world; mobile `390px` & `prefers-reduced-motion` verified |
| **Phase 4** | Remaining Sims & Preservation | `home/`, `cars/`, `energy/`, `trades/` (`study/` frozen) | Add window-visible SimReady appliances (`home/`), workshop kit (`cars/`), optional site-shed (`trades/`); leave `/study/` untouched by decision | Zero regressions; clean `cf-build.mjs` `dist/` (< 25 MiB/file limit) |

---

## 4. Target Architecture II: The NZ Architecture & Landscaping Environment (Special Focus)

### 4.1 Converging Six Fragmented Modules into One Aotearoa Spatial Pipeline

Currently, NZ architecture, landscaping, reality capture, and coastal simulation are split across six isolated surfaces:
1. **`assembl-lab`** (`src/labs/lab01_moss.js`, `lab03_taonga.js`, `lab05_waterways.js`, `lab07_pounamu.js`, `lab08_erosion.js`, `lab09_tension.js`) — Highest material/optical realism, trapped in Vite + `r187` raw GLSL.
2. **`/landscape/`** (`landscape/src/*`) — Already on `WebGPURenderer` + TSL (`0.187.0`), with LINZ parcel lookup, 30+ NZ botanicals, AUP compliance, and CPU-sorted 3DGS.
3. **`/roof-solar/`** (`roof-solar/*`) — Best direct browser S3 COG + LERC2 1m LiDAR reader (`roof-solar/linz/ground.js`) and NASA POWER irradiance, trapped on `r170` + cross-realm iframe bridge (`twin16a.mjs`).
4. **`/auckland/live/`** (`auckland/live/*`) — Macro Waitematā Harbour Beer-Lambert water, wind-chop, CBD/Ferry Building PBR, and 700+ live transit vehicles, trapped on `r170`.
5. **`/architecture/`** (`architecture/js/*`) — Tactile NZ coastal pavilion (`immersive-stage.js` 1024px `mulberry32` PBR, 1.68m Walk Mode, NZD cost/lead-week telemetry, `pathtracer-mode.js`), trapped on `r170`.
6. **`/reality/`** (`reality/index.html`) — `@sparkjsdev/spark@0.1.10` 3DGS walkthrough on `r170`.

Unifying these around a **shared Aotearoa TSL shader library**, a **unified geospatial LiDAR/WFS terrain core**, **GPU-accelerated 3DGS photo-match**, and a **reproducible `cf-build.mjs` workspace bundle** eliminates duplicated rendering code and unlocks continuous workflows from **macro harbour context → parcel LiDAR & AUP compliance → native botanical painting → tactile interior walkthrough → photorealistic still export**.

```
┌──────────────────────────────┐   ┌───────────────────────────────┐
│   Geospatial & Live Feeds    │   │   Reality Capture & BIM       │
│ • S3 COG+LERC2 1m DEM/DSM    │   │ • .splat / .ply (3DGS)        │
│ • LINZ WFS 50772 / 101290    │   │ • Meshopt GLB Furniture/Manu  │
│ • NASA POWER / Open-Meteo    │   │ • Procedural NZ Pavilion      │
│ • Auckland Council Hazards   │   │   (Cedar/Concrete/Colorsteel) │
└──────────────┬───────────────┘   └───────────────┬───────────────┘
               │                                   │
               ▼                                   ▼
┌──────────────────────────────────────────────────────────────────┐
│           Unified Aotearoa Spatial Engine (Three.js 0.187+       │
│                 WebGPURenderer + three/tsl + MRT)                │
│                                                                  │
│  ┌─────────────────────┐  ┌────────────────────────────────────┐ │
│  │ Shared Aotearoa TSL │  │ Capability-Gated Compute Layer     │ │
│  │ Shader Library      │  │ (isWebGPUBackend + CPU/GL2 Fallbk) │ │
│  │ • 11-mat 4x4 Atlas  │  │ • Terrain Slope / Overland Flow    │ │
│  │ • Chermain Glints   │  │ • GPU 32-bit Subgroup 3DGS Sort    │ │
│  │ • Kajiya-Kay Flora  │  │ • Frustum/Distance Botanical HLOD  │ │
│  │ • Beer-Lambert H2O  │  │ • Coastal Erosion / Insolation     │ │
│  └─────────────────────┘  └────────────────────────────────────┘ │
└──────────────┬───────────────────────────────────┬───────────────┘
               │                                   │
               ▼                                   ▼
┌──────────────────────────────┐   ┌───────────────────────────────┐
│ Interactive Browser Viewport │   │ On-Demand "Cycles" Still Mode │
│ • 60fps Orbit & 1.68m Walk   │   │ • Isolated BVH PathTracer     │
│ • Live Compliance & Cost HUD │   │ • Flattened InstancedMesh +   │
│ • Tikanga-Decoupled Taonga   │   │   Equirect HDR Bridge         │
└──────────────────────────────┘   └───────────────────────────────┘
```

### 4.2 Shared Aotearoa TSL Shader Library (`packages/aotearoa-tsl`)

Porting the empirically validated GLSL shaders from `assembl-lab` into a shared `three/tsl` ESM package allows **both** `assembl-lab` and `assembl-nz-arch` (`/landscape/`, `/roof-solar/`, `/auckland/live/`, `/architecture/`) to run identical hyper-real materials on `WebGPURenderer` with automatic WebGL2 fallback:

| Source Breakthrough (`assembl-lab` / `assembl-nz-arch`) | Target TSL Node Module | Key Rendering & Hardware Rules |
|---|---|---|
| `lab08_erosion.js` Chermain sand glint, 34° angle-of-repose slip-face vs. windward ripples, `safePow` | `tsl/sandDuneNode.mjs` | Multi-scale hashed spatial cells sampling `<1 MiB` 1D marginal NDF `DataTexture`; `max(0, x)` before `pow()` to guarantee zero `NaN`s |
| `lab05_waterways.js` + `auckland/live/scene.js` Beer–Lambert optics & dual-layer caustics | `tsl/coastalWaterNode.mjs` | `exp(-depth * vec3(sigmaR, sigmaG, sigmaB))`, 4-octave wind-chop normals, multi-radius `uShore` shoreline foam, Schlick Fresnel (`F0 = 0.02`), eliminating quarter-res `Reflector` marbling |
| `lab03_taonga.js` + `landscape/src/tslMaterials.mjs` + `roof-solar/foliage.mjs` botanicals | `tsl/botanicalFloraNode.mjs` | Grazing-angle card fade, Kajiya-Kay awn sheen, wrap/backlit SSS (`pow(clamp(dot(V, -L)), 2.8)`), linear-calibrated `instanceColor`, and unified `positionNode` shadow depth sync |
| `lab01_moss.js` 16-shell moss + `landscape/src/tslMaterials.mjs` 11-surface splatmap | `tsl/terrainAtlasNode.mjs` | **Mandatory `2048×2048` 4×4 `CanvasTexture` packing** (`buildTerrainSurfaceAtlas`) + `0.5m` LiDAR contours + site-plan mix, strictly enforcing `<= 16` fragment texture samplers |
| `architecture/js/immersive-stage.js` 1024px cedar, charred timber, concrete, Colorsteel | `tsl/nzCladdingNode.mjs` | Procedural `mx_noise_float` wood-grain / formwork seams + Chermain micro-glint for Colorsteel & anodized bronze joinery + cavity/rain weathering |

### 4.3 Geospatial Streaming, 1m LiDAR Compute & Live LINZ Parcel Workflows

1. **Standardized NZTM2000 Quadtree / Clipmap COG+LERC2 Streaming:**
   - Currently, `roof-solar/linz/ground.js` streams arbitrary 1m LINZ LiDAR squares directly from AWS S3 (`nz-elevation.s3.ap-southeast-2.amazonaws.com`) via HTTP `Range` + `decodeLerc2()`, while `landscape/src/terrainEngine.js` samples only a fixed `34 m × 34 m` grid (`lines 829-862`).
   - **Recommendation:** Extract `roof-solar/linz/{ground,cog,lerc,nztm}.js` into a shared `shared/linz/` module consumed by `/landscape/`, `/roof-solar/`, and `/architecture/`. Upgrade `terrainEngine.js` to a **2-ring NZTM2000 (EPSG:2193, NZVD2016) terrain clipmap**:
     - *Inner Parcel Ring (`0.5m–1m` grid, `40m × 40m`):* Exact 1m `dem_1m` LiDAR with crisp LINZ WFS parcel (`50772`) boundary clipping and Open-Meteo 5×5 DEM fallback when a rural sheet returns `404`.
     - *Outer Neighbourhood Context Ring (`4m–8m` grid, `300m × 300m`):* Surrounding `dem_1m` + `dsm_1m` (canopy/roof height) + LINZ `101290` building footprint extrusions so coastal headlands, neighbouring ridge shadows, and horizon sightlines match reality without blowing vertex budgets.
2. **WebGPU Terrain Compute & Wiring `api/_feeds/site.js` `not-wired` Facts:**
   - Recall `api/_feeds/site.js` (lines 270–280) explicitly flags three `not-wired` facts: `site.elevation`, `site.coastalErosion`, and `site.nzs3604Zones`.
   - **Browser-Side Elevation & Slope/Overland-Flow Compute:** On WebGPU (`isWebGPUBackend`), execute a `Fn().compute()` pass over the loaded 1m `dem_1m` storage buffer to compute per-vertex normals, local slope degrees, aspect, D8 overland flow accumulation paths, and solar horizon obstruction angles (with deterministic JS fallback on WebGL2). Surface exact parcel centroid and pad elevations (`NZVD2016`) directly into the UI alongside the live `site` envelope—closing the `site.elevation` gap honestly as client-measured LINZ LiDAR.
   - **Coastal Erosion & NZS 3604 Governance:** Because Auckland Council's `CoastalInstabilityAndErosion` layer consists of polyline setbacks (2050/2080/2130 Scenarios A/B/C) and BRANZ Maps restricts automated NZS 3604 scraping, keep server APIs strictly honest (`not-wired` or polyline distance-to-parcel calculation where geometry/licence permits), and render `CoastalInstabilityAndErosion` polylines directly as **3D temporal setback ribbons** (`2050`, `2080`, `2130`) on the parcel terrain in `/landscape/` and `/architecture/` rather than guessing point boolean values.
3. **LINZ Parcel-Conforming Botanical Painting & Visual Compliance:**
   - Pipe live GeoJSON polygons from `/api/linz?layer=50772` and `/api/garden-site` directly into `plantingEngine.mjs` (`pointInPolygon` parcel boundary & `101290` building footprint exclusion) and `complianceEngine.js`.
   - Upgrade `complianceEngine.js` (`lines 21-65`) from basic `MeshBasicMaterial` planes to a **TSL Fresnel-edge Height-in-Relation-to-Boundary (HIRB) & NZBC F9 Pool-Fence Plane Shader** that renders true parcel-perimeter `2.5 m + 45°` recession envelopes directly draped over the 1m LiDAR boundary elevations, plus live AUP 60% imperviousness feedback as the user paints crushed greywacke vs. permeable NZ planting beds.

### 4.4 3D Gaussian Splatting (3DGS) Site Photo-Match & Reality Capture Convergence

- **Current State:** `/reality/` runs `@sparkjsdev/spark@0.1.10` on `r170`, `assembl-lab` includes `@sparkjsdev/spark@^2.4.0`, and `/landscape/src/splatEngine.js` implements custom TSL EWA covariance projection (`MeshBasicNodeMaterial`) paired with a **CPU** 2-pass 16-bit radix sort (`Uint16Array`). Above ~150k splats, CPU sorting causes frame hitches during rapid orbit/walkthrough.
- **Target Architecture:**
  1. Standardize `/landscape/` and `/reality/` onto a unified **`SplatStage` module** built on `three@0.187+` (`WebGPURenderer`) + `@sparkjsdev/spark@2.4.0+` (or native WebGPU compute 32-bit radix sort with `adapter.features.has('subgroups')` warp acceleration, retaining `splatEngine.js`'s 16-bit CPU radix sort strictly as the WebGL2 fallback).
  2. **Depth-Occluded Architectural Compositing:** Render opaque parcel terrain (`dem_1m`), pavilion foundations, and NZ botanical meshes into the depth buffer *before* alpha-blended splats (`depthTest: true, depthWrite: false`), allowing an architect to drop an iPhone LiDAR/Polycam/SuperSplat `.splat` capture of a real Auckland backyard into `/landscape/` or `/architecture/`, align it to the LINZ `50772` parcel corners, mask out existing lawn/shed regions with a TSL spatial SDF crop box, and walk through the proposed timber pavilion and pīngao/tussock plantings inside the real photographic neighbourhood context.

### 4.5 Southern Hemisphere Solar, Harbour Optics & Path-Tracer Hybrid Bridge

1. **Unified Southern Hemisphere Sky, Sun & Irradiance (`sun.mjs` + `SkyMesh` + NASA POWER):**
   - Share `roof-solar/sun.mjs` (precise NZDT/NZST solar ephemeris + NASA POWER climatology) across `/landscape/`, `/roof-solar/`, and `/architecture/`. Drive `SkyMesh`, directional shadow key light, TSL foliage subsurface scattering (`shared.uSunDir`), and cumulative annual roof/garden kWh/m² false-color heatmaps from one solar kernel.
2. **Waitematā Harbour & Coastal Horizon Convergence (`/auckland/live/` + `/landscape/`):**
   - Replace `/landscape/src/wowAtmosphere.js`'s simple `RingGeometry` coastal water (`lines 485-498`) with the shared `coastalWaterNode.mjs` TSL shader tuned from `/auckland/live/scene.js` and `lab05_waterways.js` (Beer-Lambert absorption, multi-radius shore foam, wind-chop normals driven by live Open-Meteo `windKmh`/`windFromDeg`, and analytic sky Fresnel—without expensive full-scene planar `Reflector` passes on mobile tiers).
3. **Architectural Walk Mode & Progressive Path-Tracer Bridge (`/architecture/`):**
   - `architecture/js/pathtracer-mode.js` (`three-gpu-pathtracer@0.0.23` on `r170`, upgraded to `@0.0.28` matching `assembl-lab`) explicitly skips `InstancedMesh`, `ShaderMaterial`, and `CubeUVReflectionMapping` `PMREM` textures (`lines 21-78, 216-264`).
   - **Recommended Hybrid Architecture:** Until WebGPU ray-query path tracing achieves cross-browser parity, keep real-time 60fps interaction (`1.68 m` collision-aware Walk Mode + orbit + live NZD/lead-week telemetry) on `WebGPURenderer` + `RenderPipeline` MRT, and implement **"Cycles Architectural Still Mode"** as an on-demand offscreen/isolated `WebGLRenderer` (`WebGLPathTracer`) snapshot export that:
     1. Temporarily expands visible `InstancedMesh` architectural battens and botanicals within camera frustum into a flat merged `BufferGeometry` BVH scene;
     2. Converts procedural TSL cladding/timber/concrete node materials to standard `MeshPhysicalMaterial` with baked `CanvasTexture` PBR maps; and
     3. Renders an equirectangular HDR sky/environment `DataTexture` (bypassing `PMREM` `CubeUVReflectionMapping`) for progressive multi-sample still generation.

### 4.6 Reproducible Build Convergence (`scripts/cf-build.mjs`) & Cultural-Care Governance

1. **Eliminate Manual Bundles & Version Skew in `scripts/cf-build.mjs`:**
   - Currently, `landscape/assets/landscape-app.js` is built manually out-of-band with esbuild, while `assets/vendor/three/` stays pinned to `r170` and `assembl-lab` lives in a separate repo.
   - **Recommendation:** Upgrade `scripts/cf-build.mjs` to run a deterministic workspace build step (via `esbuild` or Vite library mode) that compiles shared `three@0.187+` TSL modules into hashed/manifested ESM chunks under Cloudflare Pages' 25 MiB per-file ceiling (`LIMIT = 25 * 1024 * 1024` in `cf-build.mjs:11`), and gradually retire `assets/vendor/three/` `r170` as pages migrate. Standardizing every route and embedded iframe onto `three@0.187+` permanently eliminates cross-realm `Float32Array` bugs like `roof-solar/twin16a.mjs`.
2. **Cultural-Care Architectural Separation (Tikanga Māori Decoupling):**
   - As established during the M1 overhaul of `assembl-lab/src/labs/lab07_pounamu.js`, taonga Māori subjects (such as carved Arahura/Takiwai pounamu toki and Piopiotahi bowenite) require genuine cultural care, accurate whakapapa/kōrero context, and quiet, non-gamified presentation.
   - **Architectural Rule:** Taonga modules **must remain architecturally decoupled** from commercial material-swatch hot-swapping engines, speculative pricing/quoting calculators (`quoteEngine.js`), and gamified scoring loops. Shared rendering utilities (`tsl/coastalWaterNode.mjs`, `macroPost.js`, `pbrTextures.js`) may provide physical optics (wet greywacke riverbed caustics, Beer-Lambert edge transmittance, `RoomEnvironment` IBL), while narrative state, UI controls, and material bindings for taonga live in dedicated, non-commercialized presentation modules.

---

## 5. Prioritized Implementation Roadmap & Verification Criteria

| Priority | Track | Concrete Work Package | Primary Files Affected | Verification / Acceptance Gate |
|---|---|---|---|---|
| **P0** | Shared Foundation | Upgrade `scripts/cf-build.mjs` to compile shared `three@0.187+` TSL kernel + `RenderPipeline` MRT + `<=16`-sampler atlas packer (`2048×2048` 4×4) | `scripts/cf-build.mjs`, new `shared/tsl/*`, `assembl-lab/src/shared/*` | `cf-build.mjs` produces reproducible `dist/` with 0 files `> 25 MiB`; WebGPU & WebGL2 fallback both render with 0 sampler errors |
| **P1** | Business Simulator | Create `assets/twin/4/` (`WebGPURenderer` + TSL); migrate `/store/dc/`, `/ed/floor/`, `/dairy/plant/` with GPU-instanced people & 2-tier HLOD culling | `assets/twin/4/`, `store/dc/world.js`, `ed/floor/world.js`, `dairy/plant/world.js` | `/ed/floor/` `<= 1.5M` tris; `/dairy/plant/` `<= 400` draw calls; `sim.js` headless Node tests 100% pass; `lab/maturity.json` truth badges intact |
| **P2** | NZ Geospatial & TSL | Unify `roof-solar/linz/` COG+LERC2 reader into 2-ring NZTM2000 terrain clipmap; port `assembl-lab` GLSL optics/sand/flora into shared TSL; wire WebGPU terrain slope/flow compute | `roof-solar/linz/*`, `landscape/src/{terrainEngine,tslMaterials,complianceEngine}.*`, `assembl-lab/src/labs/*` | Zero `NaN` mesh vertices (`safePow` enforced); live LINZ `50772`/`101290` parcel painting works end-to-end; `api/_feeds/site.js` `elevation` wired honestly |
| **P3** | 3DGS, Harbour & Architecture | Upgrade `splatEngine.js` & `/reality/` to GPU 32-bit subgroup radix sort (`@sparkjsdev/spark@2.4.0+`) with CPU 16-bit fallback; migrate `/roof-solar/`, `/auckland/live/`, `/architecture/` off `r170` + `twin16a.mjs` realm bridge; add BVH path-tracer flatten bridge | `landscape/src/splatEngine.js`, `reality/index.html`, `roof-solar/*`, `auckland/live/*`, `architecture/js/*` | Cross-route Playwright E2E (`tests/e2e/`), zero `401`/uncaught errors under offline API mocks, clean `WebGLPathTracer` still exports |
| **P4** | Portfolio Completion | Migrate remaining 12 maquette business twins (`store/`, `cafe/`, `retail/`, `office/`, `stay/`, `home/`, `cars/`, etc.) onto `assets/twin/4/` per `SIMREADY-PLAN.md` | `store/`, `cafe/`, `retail/`, `office/`, `stay/`, `home/`, `cars/` | Each twin scores `>= 19/22` against `docs/twins-standard.md`; `/study/` remains untouched |
