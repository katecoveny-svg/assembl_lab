// cloth.mjs  What cloth and leather look like close up, for any of the lab's WebGL rooms. (The homepage's own, for WebGPU, is moonrise/weave.js.)
//
// Give it a material and what it is made of: close(material, 'linen'). Nothing about the shape has to change. The threads are placed by where a point is on
// the thing itself, in metres, looked at from its three sides, so they are the right size on everything and can't stretch over an arm or smear down a side.
// They are height, not paint: they lean the surface, and what leans towards the light is brighter. Finer than a point of the screen they fade into plain colour.
//
// The pictures are the homepage's. Bouclé and linen are yarn laid down in code, curl by curl and thread by thread; leather is photographed.
import { Texture, ImageLoader, RepeatWrapping, LinearMipmapLinearFilter, NoColorSpace, SRGBColorSpace } from 'three'
const HOUSE = new URL('/agency-home/showcase/moonrise/house/', import.meta.url).href
// pic: which picture. size: how much cloth it shows, metres. high: from its deepest point to its highest. mean: how light it is on average. k: how strongly it is marked. worn: how much shinier its high points are than its creases
const KINDS = {
  linen: { pic: 'slub', size: .09, high: .00036, mean: .4512, k: .62 },
  wool: { pic: 'slub', size: .09, high: .00030, mean: .4512, k: .55 },
  boucle: { pic: 'boucle', size: .215, high: .0034, mean: .6314, k: .62 },
  leather: { pic: 'hide', size: .25, high: .0005, mean: .3307, k: .8, photo: true, worn: .42 }
}
export const kinds = Object.keys(KINDS)
const shelf = new Map(), waiting = new Set()
function picture (name, photo) {
  if (shelf.has(name)) return shelf.get(name)
  const t = new Texture(); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = photo ? SRGBColorSpace : NoColorSpace; t.flipY = false; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter
  const it = { texture: t, here: { value: 0 } }; shelf.set(name, it)
  new ImageLoader().load(HOUSE + name + '.webp', i => { t.image = i; t.needsUpdate = true; it.here.value = 1; for (const draw of waiting) draw() }, undefined, () => {})
  return it
}
const VERTEX = 'varying vec3 clothP; varying vec3 clothN; varying mat3 clothM;\n', BEGIN = `#include <begin_vertex>
{ mat4 m = modelMatrix;
#ifdef USE_INSTANCING
 m = m * instanceMatrix;
#endif
 vec3 s = vec3(length(m[0].xyz), length(m[1].xyz), length(m[2].xyz)); clothP = position * s; clothN = normal / s; clothM = mat3(viewMatrix) * mat3(m[0].xyz / s.x, m[1].xyz / s.y, m[2].xyz / s.z); }`
const TOP = `varying vec3 clothP; varying vec3 clothN; varying mat3 clothM; uniform sampler2D clothMap; uniform vec4 clothSet; uniform vec3 clothHow;
// one side of the three: how high the cloth stands there, and which way it slopes. Read across a little more than one point of the screen, so what is too fine to see makes no noise
void clothSide(vec2 p, vec2 dx, vec2 dy, float w, float e, vec3 U, vec3 V, inout vec3 slope, inout float high) {
 if (w < .015) return; float z = 1. / clothSet.x; vec2 u = p * z; dx *= z; dy *= z; float h = textureGrad(clothMap, u, dx, dy).r;
 slope += w * (U * (textureGrad(clothMap, u + vec2(e * z, 0.), dx, dy).r - h) + V * (textureGrad(clothMap, u + vec2(0., e * z), dx, dy).r - h)) / e; 
 // a photograph's own large patches are what gives its repeat away: keep the grain, and a fifth of them
 if (clothHow.x > .99) h -= .8 * (textureLod(clothMap, u, 5.).r - clothSet.z); high += w * h; }
`
const COLOUR = `#include <color_fragment>
vec3 clothSlope = vec3(0.); float clothHigh = 0.;
{ vec3 n = normalize(clothN), w = pow(abs(n), vec3(7.)); w /= w.x + w.y + w.z; vec3 dx = dFdx(clothP), dy = dFdy(clothP); float e = max(length(dx), length(dy)) * .9 + .00035;
 clothSide(clothP.zy, dx.zy, dy.zy, w.x, e, vec3(0., 0., 1.), vec3(0., 1., 0.), clothSlope, clothHigh);
 clothSide(clothP.xz, dx.xz, dy.xz, w.y, e, vec3(1., 0., 0.), vec3(0., 0., 1.), clothSlope, clothHigh);
 clothSide(clothP.xy, dx.xy, dy.xy, w.z, e, vec3(1., 0., 0.), vec3(0., 1., 0.), clothSlope, clothHigh);
 diffuseColor.rgb *= mix(1., pow((clothHigh * clothHow.x + 1. - clothHow.x) / (clothSet.z * clothHow.x + 1. - clothHow.x), clothSet.w), clothHow.y); }`
const ROUGH = `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor - (clothHigh / clothSet.z - 1.) * clothHow.z * clothHow.y, .06, 1.);`
const NORMAL = `#include <normal_fragment_maps>
{ vec3 g = clothM * clothSlope * clothSet.y * clothHow.y; normal = normalize(normal - (g - normal * dot(normal, g))); }`

/** material: any of three's lit ones. kind: see kinds. strength: 1 is as it is. level: how light the picture it had before was, so the colour stays what it was. draw: called when the picture arrives, for a page that only draws on a change */
export function close (material, kind = 'linen', { strength = 1, level = 1, draw } = {}) {
  const k = KINDS[kind]; if (!k) throw Error('No such cloth: ' + kind)
  const it = picture(k.pic, k.photo); if (draw) waiting.add(draw); if (level !== 1) material.color.multiplyScalar(level)
  material.map = material.bumpMap = material.normalMap = null; if (k.worn) material.roughnessMap = null
  const before = material.onBeforeCompile, key = material.customProgramCacheKey, set = { value: [k.size, k.high * strength, k.mean, k.k * Math.min(1.4, .4 + .6 * strength)] }, how = { value: [k.photo ? 1 : .86, 0, k.worn || 0] }
  material.onBeforeCompile = (s, r) => {
    before?.call(material, s, r); s.uniforms.clothMap = { value: it.texture }; s.uniforms.clothSet = set; s.uniforms.clothHow = { get value () { how.value[1] = it.here.value; return how.value } }
    s.vertexShader = VERTEX + s.vertexShader.replace('#include <begin_vertex>', BEGIN); s.fragmentShader = TOP + s.fragmentShader.replace('#include <color_fragment>', COLOUR).replace('#include <roughnessmap_fragment>', ROUGH).replace('#include <normal_fragment_maps>', NORMAL)
  }
  material.customProgramCacheKey = () => (key ? key.call(material) : '') + '|cloth1'; material.needsUpdate = true; material.userData.cloth = kind
  // a copy of it is made of the same cloth (three leaves that out of a copy)
  material.clone = function () { const m = new this.constructor().copy(this); if (before && before !== this.constructor.prototype.onBeforeCompile) m.onBeforeCompile = before; return close(m, kind, { strength, draw }) }
  return material
}
