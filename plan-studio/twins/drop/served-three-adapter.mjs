// The viewer's own copy of three.js, by name (src/twin/main.ts puts it on the window before anything else on the page runs).
const T = window.__twinThree;
export const Group = T.Group, BufferGeometry = T.BufferGeometry, Float32BufferAttribute = T.Float32BufferAttribute,
  LineSegments = T.LineSegments, LineBasicMaterial = T.LineBasicMaterial, Sprite = T.Sprite,
  SpriteMaterial = T.SpriteMaterial, CanvasTexture = T.CanvasTexture, SRGBColorSpace = T.SRGBColorSpace;
