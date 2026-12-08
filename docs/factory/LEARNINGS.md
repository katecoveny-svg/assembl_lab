# assembl factory learnings

Record only durable lessons that should change future work. (Same format as `docs/factory/LEARNINGS.md` in the assembl repo; this file did not exist in the lab repo until now.)

## Template

### YYYY-MM-DD — short lesson

**Context**  
**Observed**  
**Cause**  
**Factory change**  
**Applies to**  

---

## 2026-12-09 — four three.js render traps from the fireworks, live city and Google tiles work

**Context**  
Building the Auckland fireworks and Auckland Live pages on three r187 and checking them in headless Chromium and iPhone WebKit.

**Observed and cause**  
1. **`positionNode` scales about the world origin.** In r187 a material `positionNode` runs after the instance transform, so scaling inside it scales each instance about the world origin, not about its own base. Instances drift apart or sink. Fix: scale in local space before instancing, or put the scale in the instance matrix.
2. **WebGPU drops the whole frame; the screen goes black.** three's `WebGPURenderer` picks WebGPU on iPhones. A draw that WebGL silently skips (an attribute shorter than the draw count) makes WebGPU drop the entire frame. Headless browsers here cannot show WebGPU frames, so the fault is invisible in checks. Lab pages default to WebGL 2 (`WebGLRenderer`, or `forceWebGL: true`) unless the WebGPU path has been proved on a device.
3. **An unlit glTF drawn with a lit material renders black.** Google's photorealistic 3D tiles carry position and uv only, with no normals. A lit material has nothing to light, so they come out black. Use an unlit material for them.
4. **`pow()` of a slightly negative value is NaN, and bloom spreads it.** Multisampling can push a value just below zero; `pow(negative, y)` gives NaN, and the bloom blur smears that NaN across the frame. Clamp inputs before `pow()` and zero NaN/inf pixels before the post chain.

**Factory change**  
Fireworks shaders clamp before `pow()` and the post chain zeroes bad pixels (tested in `tests/live/auckland-fireworks.test.mjs`); lab pages use WebGL 2. The other two are rules to check by hand until a test exists.

**Applies to**  
Any lab three.js page: instanced scenes using node materials, pages that may open on iPhone, Google 3D tiles, and anything with bloom or other post effects.
