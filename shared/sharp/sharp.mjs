// How sharp a live picture is drawn. It starts at the screen's own pixel ratio and stays there unless the graphics card
// shows, over several seconds and not while things are loading, that it cannot keep up; and whatever you stop to look at is
// always drawn at full sharpness. No dependencies. Tests: tests/live/sharp.test.mjs
//
//   const sharp = sharpness({ full: Math.min(devicePixelRatio, 2), onChange: ratio => { ... resize ... } })
//   sharp.frame(now, { drew, work })   once a frame: `now` in ms, `drew` false if nothing was drawn, `work` the card's own ms if known
//   sharp.still(now)                   the picture is not moving (or `sharp.still()`: it has stopped, go to full now)
//   sharp.ratio                        what to draw at
//   sharp.card = cardWork(renderer)    then sharp.begin() and sharp.end() round a frame's drawing, and `work` fills itself in

const STEP = .85, START = 5000, SETTLE = 2000, GAP = 200, STRETCH = 1000, STILL = 500, BETTER = 4000
/** The lowest a moving picture may go: 1.5 on a sharp screen (1.25 on a phone), and no lower than `full` itself when that is less. */
export function lowest (full, floor = 0, phone = false) {
  const least = phone && full >= 2 ? 1.25 : full >= 1.5 ? 1.5 : full
  return Math.min(full, Math.max(least, floor || 0))
}
/** A phone, not a small window on a computer: only a phone may go as low as 1.25. */
export const isPhone = () => !!globalThis.matchMedia?.('(pointer: coarse)').matches && Math.min(globalThis.screen?.width || 0, globalThis.screen?.height || 0) < 700
const middle = a => { const s = [...a].sort((p, q) => p - q); return s[s.length >> 1] }

export function sharpness ({ full = Math.min(globalThis.devicePixelRatio || 1, 2), floor = 0, phone = isPhone(), onChange, listen = true, card } = {}) {
  let wanted = full, k = 0, ratio = full, began = null, until = 0, last = null, rhythm = 34, timed = false, stillSince = null
  let from = null, gaps = [], works = [], near = [], slow = 0, good = 0
  const falls = []                                                        // how often each step has been too much
  const bottom = () => lowest(wanted, floor, phone)
  const level = (i = k) => Math.max(bottom(), wanted * STEP ** i)
  const show = v => { if (Math.abs(v - ratio) > 1e-6) { ratio = v; from = null; gaps = []; works = []; onChange?.(ratio) } }
  const forget = () => { from = null; gaps = []; works = []; slow = 0; good = 0 }
  const settle = now => { until = Math.max(until, now + SETTLE); last = null; forget() }
  const told = {}                                                        // what the last stretch measured, for ?debug and checks
  const judge = span => {
    told.gap = gaps.length ? middle(gaps) : undefined; told.work = works.length ? middle(works) : undefined
    let bad, fine
    // The card's time, when known, decides; but a browser's measure of it can include the wait for the screen, so
    // frames that are arriving on the screen's own beat are never slow, whatever the measure says.
    if (timed) { if (works.length < 3) return; const w = middle(works), on = gaps.length && middle(gaps) <= Math.max(21, rhythm * 1.25); bad = w > 34 && !on; fine = w < 22 || on }
    else { if (gaps.length < 4) return; const g = middle(gaps); bad = g > Math.max(38, rhythm * 1.6); fine = !bad }
    if (bad) {
      good = 0
      if (++slow >= 3) { slow = 0; if (level() > bottom() + 1e-6) { falls[k] = (falls[k] || 0) + 1; k++; show(level()) } }
    } else {
      slow = 0
      if (!fine) { good = 0; return }
      good += span
      if (good >= BETTER) { good = 0; if (k > 0 && (falls[k - 1] || 0) < 2) { k--; show(level()) } }
    }
  }
  const api = {
    get ratio () { return ratio },
    get full () { return wanted },
    get floor () { return bottom() },
    get last () { return told },
    card,
    begin () { api.card?.begin() },
    end () { api.card?.end() },
    still (now) {
      if (now === undefined) { stillSince = -Infinity; show(wanted); return }
      stillSince ??= now
      if (now - stillSince >= STILL) show(wanted)
    },
    frame (now, { drew = true, work } = {}) {
      if (began === null) { began = now; until = now + START }
      work ??= api.card?.take()
      if (Number.isFinite(work)) timed = true
      if (!drew) { api.still(now); return ratio }
      if (stillSince !== null) { stillSince = null; show(level()) }
      const gap = last === null ? null : now - last
      last = now
      if (gap === null || gap <= 0) return ratio
      if (gap > GAP) { settle(now); last = now; return ratio }
      // the screen's own rhythm: the smallest gap that keeps coming
      near.push(gap); if (near.length >= 20) { near.sort((a, b) => a - b); rhythm = Math.min(rhythm, near[4]); near = [] }
      if (now < until) return ratio
      if (from === null) { from = now - gap; gaps = []; works = [] }
      gaps.push(gap); if (Number.isFinite(work)) works.push(work)
      if (now - from >= STRETCH) { const span = now - from; judge(span); from = null }
      return ratio
    },
    /** The window has changed, or the page has just been shown again: count nothing for two seconds. */
    resize (now = performance.now()) { settle(now) },
    /** The screen or the page's own limit has changed. */
    limit (next) { if (Math.abs(next - wanted) < 1e-6) return ratio; wanted = next; forget(); show(stillSince === null ? level() : wanted); return ratio },
    dispose () { if (!listening) return; removeEventListener('resize', changed); globalThis.document?.removeEventListener('visibilitychange', seen) }
  }
  const changed = () => api.resize(), seen = () => { if (!document.hidden) api.resize() }
  const listening = listen && typeof globalThis.addEventListener === 'function'
  if (listening) { addEventListener('resize', changed); globalThis.document?.addEventListener('visibilitychange', seen) }
  globalThis.__sharp = api
  return api
}

/** How long the graphics card itself takes, on WebGPU: from the end of a frame's drawing until the card says it is done. */
export function webgpuWork (device) {
  let latest, busy = false
  return {
    begin () {},
    end () {
      if (busy || !device?.queue?.onSubmittedWorkDone) return
      busy = true
      const t = performance.now()
      device.queue.onSubmittedWorkDone().then(() => { latest = performance.now() - t; busy = false }, () => { busy = false })
    },
    take () { const w = latest; latest = undefined; return w }
  }
}

/** The same on WebGL 2, when the browser will time the card. Otherwise it never knows, and the page is judged by its frames. */
export function webglWork (gl) {
  const ext = gl?.getExtension?.('EXT_disjoint_timer_query_webgl2')
  let open = null, waiting = null, latest
  return {
    begin () {
      if (!ext || open || waiting) return
      open = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, open)
    },
    end () {
      if (!open) return
      gl.endQuery(ext.TIME_ELAPSED_EXT); waiting = open; open = null
    },
    take () {
      if (waiting && gl.getQueryParameter(waiting, gl.QUERY_RESULT_AVAILABLE)) {
        if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) latest = gl.getQueryParameter(waiting, gl.QUERY_RESULT) / 1e6
        gl.deleteQuery(waiting); waiting = null
      }
      const w = latest; latest = undefined; return w
    }
  }
}

/** Whichever of the two a three.js renderer is using. Call begin() before the frame's drawing, end() after it, take() for the last time measured. */
export function cardWork (renderer) {
  // a function, where a page makes its renderer again after the card is taken back
  let of = null, one = null
  const now = () => {
    const r = typeof renderer === 'function' ? renderer() : renderer
    if (r !== of) { of = r; const b = r?.backend; one = !r ? null : b?.device ? webgpuWork(b.device) : webglWork(b?.gl ?? r.getContext?.() ?? r) }
    return one
  }
  return { begin () { now()?.begin() }, end () { now()?.end() }, take () { return now()?.take() } }
}

/** For the scenes that take `resize(width, height, scale)` and have a `lean` (how many effects to leave out):
 *  `scale()` is what to hand to resize; a step down also leaves effects out, and they come back with the sharpness. */
export function sceneSharpness (scene, changed, options = {}) {
  const full = Math.min(globalThis.devicePixelRatio || 1, 2)
  const sharp = sharpness({
    full,
    card: cardWork(() => scene()?.renderer),
    onChange: ratio => {
      const s = scene()
      if (s) s.lean = ratio > sharp.full - .01 ? 0 : ratio > sharp.floor + .01 ? 1 : 2
      changed?.()
    },
    ...options
  })
  sharp.scale = () => sharp.ratio / sharp.full
  return sharp
}
