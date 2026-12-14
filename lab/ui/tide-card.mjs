// The gallery owns the canvas, clock and visibility. This is an accelerated
// study of the harbour edge. The full tool owns the dated LINZ predictions.
import * as THREE from '../../waitemata-tides/vendor/three.module.min.js'
import { createScene } from '../../waitemata-tides/scene.js?v=harbourcard1'
import { sunPosition } from '../../waitemata-tides/tide.js'

const stopped = () => {}
const harbour = new URL('../../waitemata-tides/', import.meta.url)

function daylight() {
  const now = Date.now() / 1000
  // Preserve today's actual daylight where possible. In darkness use the
  // nearest sunlit hour so the changing strand line remains legible.
  if (sunPosition(now).alt >= 6) return now
  for (let h = 1; h <= 12; ++h) {
    for (const t of [now - 3600*h, now + 3600*h]) {
      if (sunPosition(t).alt >= 14) return t
    }
  }
  return now
}

export async function start(kind, canvas, signal) {
  if (signal.aborted) return stopped
  const loader = new THREE.TextureLoader()
  const textures = new Set()
  let scene, renderer, cancelled, disposed = false
  const stoppedLoading = new Promise(resolve => { cancelled = resolve })

  function dispose() {
    if (disposed) return
    disposed = true
    signal.removeEventListener('abort', dispose)
    cancelled()
    try {
      if (scene) scene.dispose()
      else renderer?.dispose()
    } finally {
      for (const texture of textures) texture.dispose()
      textures.clear()
      renderer?.forceContextLoss()
    }
  }
  signal.addEventListener('abort', dispose, {once:true})

  async function texture(path) {
    const map = await loader.loadAsync(new URL(path, harbour).href)
    if (disposed) { map.dispose(); return null }
    textures.add(map)
    return map
  }

  try {
    // Don't allocate a WebGL context while images are still in flight.
    const surfaces = await Promise.race([stoppedLoading, Promise.all([
      texture('vendor/waternormals.jpg'),
      texture('../ocean/reef-bed.webp').catch(() => null)
    ])])
    if (disposed) return stopped
    scene = await createScene(null, {
      card:true, canvas, surfaces, daylight:daylight(), low:true, still:true,
      onRenderer(r) { renderer = r }
    })
    if (disposed) { scene.dispose(); return stopped }
    return function draw(t) {
      if (disposed) return
      const phase = t * Math.PI / 9 - .25
      const level = 1.85 + 1.28 * Math.sin(phase)
      const trailing = 1.85 + 1.28 * Math.sin(phase - .5)
      try {
        scene.drawCard(t, level, Math.max(level, trailing), 3.13)
      } catch (error) {
        dispose()
        throw error
      }
    }
  } catch (error) {
    dispose()
    throw error
  }
}
