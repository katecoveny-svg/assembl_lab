// Deep link to the existing Garden & Quote inspector. Leave the normal
// House entry, OS embed and all other modes to the studio.
const params = new URLSearchParams(location.search)
if (params.get('stage') === 'garden' && params.get('embed') !== 'os') {
  const button = document.getElementById('stage-btn-garden')
  const cards = document.getElementById('cards-rail')
  const badge = document.getElementById('backend-badge')
  if (button && cards && badge) {
    // The bundled studio binds the stage buttons before populating its
    // composition rail. Both happen in the same task after renderer.init().
    const ready = () => {
      if (!cards.childElementCount && badge.textContent !== 'Init Error') return
      observer.disconnect()
      if (cards.childElementCount && badge.textContent !== 'Init Error' && !button.classList.contains('active')) {
        document.body.classList.add('garden-entry')
        button.click()
        const studio = window.__nzStudio
        if (studio) openBorder(studio)
        gardenView(button)
        button.scrollIntoView({block: 'nearest', inline: 'nearest'})
      }
    }
    const observer = new MutationObserver(ready)
    observer.observe(cards, {childList:true})
    observer.observe(badge, {childList:true})
    ready()
  }
}

// The bundled studio exposes the same camera and terrain sampler used by
// its Plan and 3D controls. Open just outside the planted border, looking
// past its boulders towards the house. Keep the original 3D overview one
// tap away. This alters neither planting nor the quote.
function openBorder(studio) {
  const { terrainEngine, wowAtmosphere, photoMatch } = studio
  if (!photoMatch?.active && terrainEngine && typeof studio.setCamera === 'function') {
    const eye = terrainEngine.getHeight(10.4, 9.7)
    const aim = terrainEngine.getHeight(2.1, -.3)
    if (Number.isFinite(eye) && Number.isFinite(aim)) {
      studio.setCamera(10.4, eye + 5.5, 9.7, 2.1, aim + 1.1, -.3)
    }
  }
  const renderer = wowAtmosphere?.renderer
  if (!renderer?.setPixelRatio || !renderer.domElement) return
  // Preserve selected moods and photo calibration. Keep headroom on the
  // backlit foliage in the default afternoon study.
  if (!params.has('mood') && !photoMatch?.active) renderer.toneMappingExposure = .94
  const canvas = renderer.domElement
  const constrained = navigator.connection?.saveData || navigator.deviceMemory <= 4
  const fit = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    const compact = w <= 720 || matchMedia('(pointer:coarse)').matches
    const pixels = constrained ? 960000 : compact ? 1500000 : 3200000
    const ratio = Math.min(devicePixelRatio || 1, compact ? 1.55 : 1.8,
      Math.sqrt(pixels / (w * h)), 4096 / Math.max(w,h))
    if (Math.abs(renderer.getPixelRatio() - ratio) > .001) renderer.setPixelRatio(ratio)
  }
  fit()
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(canvas)
  else window.addEventListener('resize', fit, { passive: true })
}

// In preview a drag should orbit the garden, never plant a bed behind
// hidden controls. Return to the chosen brush when the tools reopen.
function gardenView(stage) {
  const toolbar = document.querySelector('.top-right')
  const orbit = document.querySelector('[data-tool="orbit"]')
  if (!toolbar || !orbit) return
  const view = document.createElement('button')
  view.type = 'button'
  view.id = 'garden-view'
  view.className = 'pill-btn'
  toolbar.prepend(view)
  let previous
  function preview(on) {
    if (on) {
      previous = document.querySelector('.tool-btn.active')
      if (previous !== orbit) orbit.click()
    } else if (previous) {
      if (previous !== orbit && orbit.classList.contains('active')) previous.click()
      previous = null
    }
    document.body.classList.toggle('garden-preview', on)
    view.textContent = on ? 'Edit garden' : 'View garden'
    view.setAttribute('aria-expanded', String(!on))
  }
  preview(false)
  view.onclick = () => preview(!document.body.classList.contains('garden-preview'))
  const exit = () => {
    if (document.body.classList.contains('garden-preview')) preview(false)
  }
  document.addEventListener('click', event => {
    if (event.target.closest('.stage-pill, #btn-quote-pill, #btn-photo-match')) exit()
  }, true)
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' || /^[1-7]$/.test(event.key)) exit()
  }, true)
  new MutationObserver(() => {
    if (!stage.classList.contains('active')) exit()
    view.classList.toggle('hidden', !stage.classList.contains('active'))
  }).observe(stage, { attributes:true, attributeFilter:['class'] })
}
