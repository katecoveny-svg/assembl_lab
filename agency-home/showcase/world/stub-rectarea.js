// The homepage draws with three's WebGPU renderer, which has no WebGL ShaderLib for RectAreaLightUniformsLib to fill.
// Astra's Coastal House kitchen (architecture/house/src/coastal-kitchen.mjs) calls its init(); on the homepage its
// area lights are taken out after the kitchen is built (world/interior.js), so init() has nothing to do.
export const RectAreaLightUniformsLib = { init() {} };
