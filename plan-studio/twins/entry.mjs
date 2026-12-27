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
  const known = ['example', 'hero', 'tier', 'q', 'webgl', 'still', 'debug']
  const sample = [...params.keys()].every(key => known.includes(key)) && !location.hash &&
    (project === '16a' || params.get('example') === '1')
  const stage = document.querySelector('.stage')
  const status = document.getElementById('status')
  const cover = document.createElement('div')
  cover.className = 'twin-cover'
  const note = document.createElement('div')
  note.setAttribute('role', 'status')
  note.className = 'twin-note'
  // Draw a light, illustrative axonometric while the sample builds. It has
  // no external assets, timing dependency or connection to a visitor's plan.
  // The plan page opens on a still of its own first view instead (drop/look.css).
  if (sample && project !== 'plan') {
    const drawing = document.createElement('div')
    drawing.className = 'twin-drawing'
    drawing.setAttribute('aria-hidden', 'true')
    drawing.innerHTML = `
      <svg viewBox="0 0 310 202" fill="none" stroke="currentColor" stroke-linejoin="round">
        <g transform="matrix(1 .44 -1 .44 126 72)">
          <path stroke-width=".6" opacity=".4" d="M-24 0H172M-24 85H172M0 -21V108M148 -21V108M-14 -10H162V96H-14Z"/>
          <path stroke-width="1.5" fill="#e0e6dd" d="M0 0H148V85H0Z"/>
          <path stroke-width=".7" d="M105 85v19h20V85M105 90h20m-20 5h20m-20 5h20"/>
          <path stroke-dasharray="3 3" opacity=".62" d="M0 65H148M45 0V85M105 0V85"/>
          <path class="trace" pathLength="1" d="M0 0H148V65H0V0M45 0V41M45 51V65M105 0V15M105 26V65M105 39H148M0 24H23V0"/>
          <path stroke-width=".8" d="M45 41h10a10 10 0 0 1 -10 10M105 15h11a11 11 0 0 1 -11 11"/>
          <path stroke-width=".85" opacity=".65" d="M0 70H148M0 75H148M0 80H148"/>
        </g>
        <g class="rise">
          <path opacity=".55" d="M126 72V31M274 137V96M61 101V60M209 166V125M106 120V80M166 146V106"/>
          <path stroke-width="1.4" d="M126 31 274 96 209 125 61 60ZM61 60v41l148 65 65-29V96M209 125v41"/>
          <path class="roof" d="M61 60 94 27 242 92 209 125M94 27l32 4m116 61 32 4"/>
          <path class="rooms" d="M106 80 171 51M166 106l65-29M192 94l43 19M171 51v41M231 77v41"/>
        </g>
      </svg>`
    note.textContent = 'assembling'
    cover.append(drawing, note)
    stage.append(cover)
  }
  function savedView() {
    const still = new Image()
    const timber = project === '16a'
    still.alt = timber ? 'Cutaway of a timber home in the 16A study.' : 'An example of a raised house in the bush.'
    still.src = timber ? '/catalogue/shots/plan-studio__twins__16a.webp'
      : './hero.webp'
    cover.append(still)
  }
  // Keep the viewer's status and handlers intact. Its boot routine catches
  // renderer failures, so an uncaught exception handler alone misses them.
  function fail() {
    observer.disconnect()
    if (document.body.classList.contains('twin-offline')) return
    document.body.classList.add('twin-offline')
    cover.replaceChildren()
    if (sample) savedView()
    note.textContent = (sample ? 'Saved example. ' : '') + 'The 3D view could not start. Check your connection and browser graphics support.'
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
        const reveal = () => requestAnimationFrame(() => {
          if (!document.body.classList.contains('twin-offline')) cover.remove()
        })
        const first = sample && window.__twin?.firstCompactFrame
        if (!first) return reveal()
        // On software WebGL, the first frame may still be queued. Keep
        // the line drawing visible until the driver completes it.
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
