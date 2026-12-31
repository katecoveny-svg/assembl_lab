// One take per recorder. Call start() directly from a click so Safari can unlock
// Web Audio. The canvas must already have its final pixel dimensions and aspect.
// Audio comes from a local score only. No device capture, uploads or permissions.
export function makeRecorder(canvas, {
  audioURL = null, monitor = false, offset = 0, fps = 30,
  videoBitsPerSecond = 12000000, onError = null
} = {}) {
  let state = 'idle', stream, recorder, ctx, source, bus, request, timer
  let started = 0, duration = 0, extension = '', problem, rejectStart, finish, resolveEnd, rejectEnd
  const chunks = [], dispose = []
  const listen = (target, type, fn) => {
    target.addEventListener(type, fn)
    dispose.push(() => target.removeEventListener(type, fn))
  }
  const clock = () => ctx ? ctx.currentTime : performance.now() / 1000
  const elapsed = () => state === 'recording' ? Math.max(0, clock() - started) : duration
  const safe = fn => { try { fn() } catch {} }

  function release() {
    clearTimeout(timer)
    request?.abort()
    dispose.splice(0).forEach(fn => safe(fn))
    if (recorder) {
      recorder.ondataavailable = recorder.onstop = recorder.onerror = null
      if (recorder.state !== 'inactive') safe(() => recorder.stop())
    }
    safe(() => source?.stop())
    safe(() => source?.disconnect())
    safe(() => bus?.disconnect())
    const tracks = new Set([...(stream?.getTracks() || []), ...(bus?.stream.getTracks() || [])])
    for (const track of tracks) safe(() => track.stop())
    safe(() => ctx?.close().catch(() => {}))
    chunks.length = 0
    source = ctx = recorder = bus = stream = request = null
  }

  function fail(err, notify = true) {
    if (problem || state === 'saved') return
    problem = err instanceof Error ? err : new Error('Recording was interrupted. Please try again.')
    duration = elapsed()
    state = 'failed'
    release()
    rejectStart?.(problem)
    rejectEnd?.(problem)
    if (notify) onError?.(problem)
  }
  const cancel = () => fail(new DOMException('Recording cancelled', 'AbortError'), false)
  const interrupted = reason => fail(new Error('Recording interrupted. '+reason))
  const ensureActive = () => { if (problem) throw problem }

  async function scoreBytes() {
    const url = new URL(audioURL, location.href)
    if (url.protocol === 'data:' && /^data:(?:audio\/[^,;]+|application\/octet-stream);base64,/i.test(url.href)) {
      const payload = url.href.slice(url.href.indexOf(',') + 1)
      if (Uint8Array.fromBase64) return Uint8Array.fromBase64(payload).buffer
      const bytes = atob(payload), data = new Uint8Array(bytes.length)
      for (let i = 0; i < bytes.length; i++) data[i] = bytes.charCodeAt(i)
      return data.buffer
    }
    if (url.origin !== location.origin || !['https:', 'http:', 'blob:'].includes(url.protocol))
      throw new Error('Use the embedded or same-site score, or turn off music.')
    request = new AbortController()
    const response = await fetch(url, {signal: request.signal, credentials: 'omit', redirect: 'error'})
    if (!response.ok) throw new Error('The music could not load. Try again or turn off music.')
    return response.arrayBuffer()
  }

  async function prepareScore() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!Context) throw new Error('Audio export unavailable. Try with music off.')
    ctx = new Context()
    // Resume before the first await, while the user's tap is still active.
    const [, bytes] = await Promise.all([ctx.resume(), scoreBytes()])
    ensureActive()
    const buffer = await new Promise((resolve, reject) => {
      ctx.decodeAudioData(bytes, resolve, reject)?.catch(reject)
    })
    ensureActive()
    if (ctx.state !== 'running' || !(offset >= 0 && offset < buffer.duration))
      throw new Error('Music was interrupted. Try again or turn off music.')
    source = ctx.createBufferSource()
    source.buffer = buffer
    bus = ctx.createMediaStreamDestination()
    source.connect(bus)
    if (monitor) source.connect(ctx.destination)
    listen(ctx, 'statechange', () => { if (state === 'recording' && ctx.state !== 'running') interrupted('Audio paused. Try again with music off.') })
  }

  function openEncoder() {
    const codecs = (type, audio) => 'video/' + type + (audioURL ? ',' + audio : '')
    const options = { videoBitsPerSecond }
    if (audioURL) options.audioBitsPerSecond = 192000
    // Some browsers accept only the container name. Verify the bytes at stop.
    for (const mimeType of [
      codecs('mp4;codecs=avc1.42E028', 'mp4a.40.2'), codecs('mp4;codecs=avc1', 'mp4a.40.2'), 'video/mp4',
      codecs('webm;codecs=vp8', 'opus'), codecs('webm;codecs=vp9', 'opus'), 'video/webm'
    ]) {
      if (MediaRecorder.isTypeSupported?.(mimeType) === false) continue
      try {
        recorder = new MediaRecorder(stream, { ...options, mimeType })
        recorder.ondataavailable = e => { if (e.data?.size) chunks.push(e.data) }
        recorder.onerror = e => fail(e.error || new Error('Video encoding failed. Try another format.'))
        recorder.onstop = finalise
        recorder.start(1000)
        extension = mimeType.includes('mp4') ? 'mp4' : 'webm'
        return
      } catch {
        if (recorder) recorder.ondataavailable = recorder.onerror = recorder.onstop = null
        recorder = null
      }
    }
    throw new Error('This browser could not record the requested video size.')
  }

  async function start() {
    if (state !== 'idle') throw problem || new Error('Create a new recorder for each take.')
    state = 'opening'
    try {
      if (!canvas?.captureStream || typeof MediaRecorder !== 'function')
        throw new Error('Video recording is unavailable in this browser.')
      if (!canvas.width || !canvas.height) throw new Error('The scene has no image to record.')
      listen(document, 'visibilitychange', () => { if (document.hidden && state !== 'finishing') interrupted('The page was hidden. Keep the screen awake and this tab visible.') })
      listen(window, 'pagehide', () => interrupted('You left the page. Please try again.'))
      if (document.hidden) throw new Error('Keep this page open while making your video.')
      if (audioURL) {
        await new Promise((resolve, reject) => {
          rejectStart = reject
          timer = setTimeout(() => reject(new Error('Music timed out. Try with music off.')), 15000)
          prepareScore().then(resolve, reject)
        })
        clearTimeout(timer)
        rejectStart = null
      }
      ensureActive()
      stream = canvas.captureStream(fps)
      if (bus) stream.addTrack(bus.stream.getAudioTracks()[0])
      const video = stream.getVideoTracks()[0]
      if (!video) throw new Error('Canvas recording unavailable.')
      const settings = video.getSettings?.()
      if ((settings?.width && settings.width !== canvas.width) || (settings?.height && settings.height !== canvas.height))
        throw new Error('This browser cannot preserve the requested video dimensions.')
      for (const track of stream.getTracks()) {
        if (track.readyState === 'ended') throw new Error('The recording stream has ended.')
        listen(track, 'ended', () => { if (state === 'recording') interrupted('The '+track.kind+' track ended. Please try again.') })
      }
      openEncoder()
      state = 'recording'
      started = clock()
      source?.start(0, offset)
      safe(() => video.requestFrame?.())
    } catch (err) {
      fail(err, false)
      throw problem
    }
  }

  async function finalise() {
    if (state !== 'finishing') return interrupted('The encoder stopped early. Please try again.')
    try {
      const raw = new Blob(chunks)
      const header = new Uint8Array(await raw.slice(0, 12).arrayBuffer())
      ensureActive()
      if (String.fromCharCode(...header.slice(4, 8)) === 'ftyp') extension = 'mp4'
      else if (header.length >= 4 && new DataView(header.buffer).getUint32(0) === 0x1a45dfa3) extension = 'webm'
      else throw new Error('The browser did not return a valid video. Please try another browser.')
      const file = new Blob([raw], {type: 'video/' + extension})
      state = 'saved'
      release()
      resolveEnd(file)
    } catch (err) { fail(err) }
  }

  function stop() {
    if (finish) return finish
    if (state !== 'recording') return Promise.reject(problem || new Error('Start recording first.'))
    duration = elapsed()
    state = 'finishing'
    finish = new Promise((resolve, reject) => { resolveEnd = resolve; rejectEnd = reject })
    timer = setTimeout(() => fail(new Error('The video could not be finalised. Please try again.')), 15000)
    try { recorder.stop(); safe(() => source?.stop()) } catch (err) { fail(err) }
    return finish
  }
  return { start, elapsed, stop, cancel, get extension() { return extension } }
}
