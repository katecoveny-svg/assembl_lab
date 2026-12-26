import * as THREE from 'three';

/**
 * Seals a see-through canvas behind feather edges.
 *
 * Feather cut-outs use alpha to coverage: a feather edge covers some of a pixel's samples, but
 * each covered sample still stores the edge's own part-way alpha. On a transparent canvas that
 * let the page's colour shine through the middle of the bird as pale scratches. This draws once,
 * straight after the solid objects: five full-screen triangles that each double the stored alpha
 * (dst + dst, clamped; the finest down is stored as thin as 0.05, so it takes five), so every covered sample ends up solid and colour is left alone. Empty
 * samples stay empty, so the outline keeps its smooth edge. One draw call.
 */
export function createCanvasSeal(): THREE.Mesh {
  const g = new THREE.BufferGeometry();
  const tri = [-1, -1, 0, 3, -1, 0, -1, 3, 0];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...tri, ...tri, ...tri, ...tri, ...tri]), 3));
  const m = new THREE.ShaderMaterial({
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }',
    transparent: true, // sorted after everything solid
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.DstAlphaFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'canvas.seal';
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000; // first of the see-through things: glass, blur and shadows come after
  return mesh;
}
