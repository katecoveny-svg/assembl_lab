// A strip of paper laid against the staple, with the year's rain on it, a line for each day. The staple is the scale: ninety
// millimetres for the year, the first day at the tip and the last at the skin.
import * as THREE from 'three/webgpu'
import { Fn, uniform, texture, uv, vec2, vec3, vec4, float, mix, smoothstep, positionLocal, sin, clamp, max } from 'three/tsl'
import { SUNLIGHT, noise } from './shared.js'
import RAIN from './rain.json'
export { RAIN }
export const DAY0 = Date.UTC(2025, 8, 15), TALL = 90, PER = TALL / RAIN.length
export const yOf = day => TALL - (day + .5) * PER, dayAt = y => Math.min(RAIN.length - 1, Math.max(0, Math.floor((TALL - y) / PER)))
const W = 25, H = 106, LOW = -6.5, AXIS = 8.2, MM = .098
export function diary ({ small = false } = {}) {
  const k = small ? 22 : 40, c = document.createElement('canvas'); c.width = W * k; c.height = H * k; const g = c.getContext('2d'), X = v => v * k, Y = v => (H + LOW - v) * k
  const draw = () => {
    g.fillStyle = '#fbf7f0'; g.fillRect(0, 0, c.width, c.height)
    for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? 'rgba(120,100,80,.035)' : 'rgba(255,255,255,.10)'; g.fillRect(Math.random() * c.width, Math.random() * c.height, k * .05 + Math.random() * k * .35, k * .03) } // the tooth of the paper
    const ink = '#2b2530', rain = '#2d5475', mono = w => `${w} px "IBM Plex Mono", ui-monospace, Menlo, monospace`
    g.textBaseline = 'middle'; g.fillStyle = 'rgba(43,37,48,.16)'; for (const m of [50, 100]) g.fillRect(X(AXIS + m * MM), Y(TALL), Math.max(1, k * .035), Y(0) - Y(TALL))
    g.fillStyle = rain; RAIN.forEach((v, i) => { if (v >= .1) g.fillRect(X(AXIS), Y(yOf(i) + PER * .39), Math.max(k * .06, X(v * MM)), PER * k * .78) })
    g.fillStyle = ink; g.fillRect(X(AXIS) - Math.max(1, k * .05), Y(TALL), Math.max(1, k * .05), Y(0) - Y(TALL))
    const D = i => new Date(DAY0 + i * 864e5); g.textAlign = 'left'
    for (let i = 0; i < RAIN.length; i++) { const d = D(i); if (i && d.getUTCDate() !== 1) continue; const y = Y(TALL - i * PER); g.fillStyle = ink; g.fillRect(X(AXIS - .9), y - k * .02, X(.9), Math.max(1, k * .04)); if (!i) continue; g.font = `500 ${1.62 * k}px "IBM Plex Mono", ui-monospace, Menlo, monospace`; const n = d.toLocaleDateString('en-NZ', { month: 'short', timeZone: 'UTC' }).slice(0, 3); g.fillText(n, X(1.5), y + k * 1.15); if (d.getUTCMonth() === 0) { g.font = `400 ${1.2 * k}px "IBM Plex Mono", ui-monospace, Menlo, monospace`; g.fillText('2026', X(1.5), y + k * 2.75) } }
    g.fillStyle = ink; g.font = `600 ${1.75 * k}px "Instrument Sans", system-ui, sans-serif`; g.fillText('Rain, day by day', X(1.5), Y(TALL + 6.2)); g.font = `400 ${1.3 * k}px "IBM Plex Mono", ui-monospace, Menlo, monospace`; g.fillText('mm', X(1.5), Y(TALL + 2.6)); g.textAlign = 'center'; for (const m of [50, 100]) g.fillText(String(m), X(AXIS + m * MM), Y(TALL + 2.6)); g.textAlign = 'left'
    const wet = RAIN.indexOf(Math.max(...RAIN)), wy = Y(yOf(wet)); g.font = `500 ${1.36 * k}px "IBM Plex Mono", ui-monospace, Menlo, monospace`; g.fillStyle = ink; g.textAlign = 'right'; g.fillText('145 mm, 22 Oct', X(W - 1.2), wy + k * 1.45)
    g.textAlign = 'left'; g.font = `400 ${1.3 * k}px "IBM Plex Mono", ui-monospace, Menlo, monospace`; g.fillText('tip', X(1.5), Y(TALL - 1.6)); g.fillText('skin, 14 Sep 2026', X(1.5), Y(-3.1))
  }
  draw(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter
  document.fonts?.load?.('500 20px "IBM Plex Mono"').then(() => document.fonts.load('600 20px "Instrument Sans"')).then(() => { draw(); t.needsUpdate = true }).catch(() => {})
  const geo = new THREE.PlaneGeometry(W, H, 12, 40); geo.translate(0, H / 2 + LOW, 0); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / W, y = (p.getY(i) - LOW) / H; p.setZ(i, 1.5 + x * x * 2.2 + Math.sin(y * 5 + 1) * .35 + (y < .06 ? (.06 - y) * 18 : 0)) } geo.computeVertexNormals()
  const V = { sun: uniform(new THREE.Vector3(.836, .214, .505)), show: uniform(1) }, m = new THREE.MeshBasicNodeMaterial(); m.side = THREE.DoubleSide
  m.colorNode = Fn(() => { const c = texture(t, uv()).rgb, e = max(uv().x.sub(.5).abs().mul(2), 0), lit = float(.66).add(uv().x.sub(.5).mul(-.30)); return vec4(c.mul(.88).mul(vec3(SUNLIGHT).mul(lit).add(vec3(.62, .66, .74))).div(Math.PI).mul(mix(1, .93, smoothstep(.94, 1, e))), 1) })()
  const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; return { mesh, V, W, H, LOW, texture: t }
}
