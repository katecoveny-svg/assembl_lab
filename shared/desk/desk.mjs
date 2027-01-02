// desk.mjs  Opens one of the lab's own tools inside another, with its buttons put away, so that a page can work it.
const sleep = ms => new Promise(r => setTimeout(r, ms))
/** src: the tool's address. up: is it drawing yet? Comes back with the tool's window, or throws if it never draws. */
export async function tool (stage, { src, title, up, wait = 45000 }) {
  const f = document.createElement('iframe'); f.title = title; f.src = src; f.setAttribute('allow', 'fullscreen'); stage.append(f)
  await new Promise(r => f.addEventListener('load', r, { once: true }))
  const w = f.contentWindow, s = w.document.createElement('style'); s.textContent = '.q{display:none!important}'; w.document.head.append(s)
  for (const t = performance.now(); performance.now() - t < wait; await sleep(120)) { let ok = false; try { ok = up(w) } catch {} if (ok) { stage.classList.add('live'); return w } }
  throw new Error('It did not start')
}
/** waits until a thing is so, but never for ever */
export async function until (is, most = 8000) { for (const t = performance.now(); performance.now() - t < most; await sleep(60)) if (is()) return true; return false }
export const pause = sleep
export async function copy (text) { try { await navigator.clipboard.writeText(text); return true } catch { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy') } catch {} t.remove(); return ok } }
export const clock = (d = new Date()) => d.toLocaleTimeString('en-NZ', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s/g, ' ').toLowerCase()
