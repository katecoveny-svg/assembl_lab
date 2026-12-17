// Native trees are emitted in adjacent trunk and crown batches. Keep one
// matching near batch, flax and cabbage trees. This
// changes visibility only, leaving the survey and all instance data intact.
function compactBush(bush) {
  const parts = bush.children
  const i = parts.findIndex(part => part.name === 'kanuka_wood_1')
  if (i < 0 || parts[i + 1]?.name !== 'kanuka_foliage_1' ||
      parts[i].count !== parts[i + 1].count) return
  const hidden = parts.filter((part, j) => part.visible && j !== i && j !== i + 1 &&
    !['harakeke', 'ti_kouka'].includes(part.name))
  return full => { for (const part of hidden) part.visible = full }
}

// Public twin entrances only. Leave the embedded solar and plate viewers to
// their hosts. A visitor's plan, project or shared link gets no sample image.
if (window === window.top) {
  const params = new URLSearchParams(location.search)
  const project = document.body.dataset.project
  const known = ['example', 'hero', 'tier', 'q', 'webgl', 'still']
  const sample = [...params.keys()].every(key => known.includes(key)) && !location.hash &&
    (project === '16a' || params.get('example') === '1')
  const stage = document.querySelector('.stage')
  const status = document.getElementById('status')
  const cover = document.createElement('div')
  cover.className = 'twin-cover'
  const note = document.createElement('div')
  note.setAttribute('role', 'status')
  note.className = 'twin-note'
  if (sample) {
    const still = new Image()
    const timber = project === '16a'
    still.alt = timber ? 'Cutaway of a timber home in the 16A study.' : 'An example of a raised house in the bush.'
    still.src = timber ? '/catalogue/shots/plan-studio__twins__16a.webp'
      : './hero.webp'
    cover.append(still)
    note.textContent = 'Example still · assembling 3D'
    cover.append(note)
    stage.append(cover)
  }
  // Keep the viewer's status and handlers intact. Its boot routine catches
  // renderer failures, so an uncaught exception handler alone misses them.
  function fail() {
    observer.disconnect()
    document.body.classList.add('twin-offline')
    note.textContent = (sample ? 'Example still. ' : '') + 'The 3D view could not start. Check your connection and browser graphics support.'
    const retry = document.createElement('button')
    retry.type = 'button'
    retry.textContent = 'Retry 3D'
    retry.addEventListener('click', () => location.reload())
    const exit = document.createElement('a')
    exit.href = '/catalogue/'
    exit.textContent = 'All tools'
    const actions = document.createElement('div')
    actions.append(retry, exit)
    note.append(actions)
    cover.append(note)
    stage.append(cover)
  }
  // This single illustrative layer costs several million triangles per
  // draw on the house example. Keep a smaller canopy on software renderers.
  function prepareExample(app) {
    if (!sample || project !== 'plan' || params.get('tier') !== 'low' || !app?.lowTier) return
    const gl = app.renderer?.backend?.gl
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    if (!ext || !/swiftshader|llvmpipe|software/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))) return
    const index = app.built?.layers?.findIndex(layer => layer.id === 'bush' && layer.object?.name === 'bush_from_survey')
    const row = document.getElementById('layers')?.children[index]
    const toggle = row?.querySelector('input[type=checkbox]')
    if (!toggle?.checked || !row.textContent.startsWith('Bush')) return
    const setFull = compactBush(app.built.layers[index].object)
    if (setFull) {
      const detail = document.createElement('label')
      detail.className = 'row'
      const full = document.createElement('input')
      full.type = 'checkbox'
      detail.append(full, 'Full bush detail (slower)')
      row.parentElement.append(detail)
      setFull(false)
      full.addEventListener('change', () => {
        setFull(full.checked)
        app.controls.dispatchEvent({type: 'change'})
      })
      toggle.addEventListener('change', () => { full.disabled = !toggle.checked })
      return
    }
    toggle.checked = false
    toggle.dispatchEvent(new Event('change'))
    row.querySelector('small')?.prepend('Off initially for faster rendering. ')
  }
  function sync() {
    if (status.textContent.startsWith('The twin could not start')) return fail()
    if (stage.querySelector('.dropzone')) cover.remove()
    if (status.textContent.startsWith('Ready')) {
      observer.disconnect()
      prepareExample(window.__twin)
      // The renderer schedules its initial draw after reporting ready.
      requestAnimationFrame(() => {
        const reveal = () => requestAnimationFrame(() => cover.remove())
        const first = sample && window.__twin?.firstCompactFrame
        if (!first) return reveal()
        // On software WebGL, the first frame may still be queued. Keep
        // the labelled example visible until the driver completes it.
        const limit = setTimeout(reveal, 45000)
        first.then(() => { clearTimeout(limit); reveal() })
      })
    }
  }
  const observer = new MutationObserver(sync)
  observer.observe(status, {childList: true})
  observer.observe(stage, {childList: true})
  document.getElementById('twin-runtime').addEventListener('error', fail, {once: true})
  sync()
}
