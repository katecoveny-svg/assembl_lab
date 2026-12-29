// studio.mjs  puts the calm frame (quiet.mjs) round the studios that share shared/design/studio.mjs: the boat, the houses and the lamp room.
// It works them through their own buttons and lists, so their undo, their sums and their schedules carry on as they were.
import { quiet } from './quiet.mjs?v=2'
const all = s => [...document.querySelectorAll(s)], tab = name => { const b = all('#tabs button').find(b => b.textContent === name); if (b && b.getAttribute('aria-pressed') !== 'true') b.click() }, row = label => all('#tools label').find(l => l.firstChild?.textContent.trim().startsWith(label)), still = matchMedia('(prefers-reduced-motion: reduce)')
export const view = name => all('#views button').find(b => b.textContent === name)?.click(), seen = () => all('#views button').find(b => b.getAttribute('aria-pressed') === 'true')?.textContent
export const get = (t, label) => { tab(t); const f = row(label)?.querySelector('select,input'); return f && (f.type === 'range' ? +f.value : f.value) }
export const set = (t, label, value) => { tab(t); const f = row(label)?.querySelector('select,input'); if (!f || f.value === String(value)) return false; f.value = value; if (f.type === 'range') f.dispatchEvent(new Event('input')); f.dispatchEvent(new Event('change')); return true }
/** makes a change with the last picture held over the new one, then wiped off it: '' goes along, 'down' goes down, 'iris' opens from a point */
export function sweep (change, how = '', at = [50, 50], ms = 1000) {
  const c = document.querySelector('#viewport canvas:not(.q-old)'); if (!c || still.matches) return change()
  requestAnimationFrame(() => { let o = document.createElement('canvas'); try { o.width = c.width; o.height = c.height; const g = o.getContext('2d'); g.drawImage(c, 0, 0); if (!g.getImageData(o.width >> 1, o.height >> 1, 1, 1).data[3]) o = null } catch { o = null }
    if (!o) return change(); o.className = 'q-old ' + how; o.style.setProperty('--x', at[0] + '%'); o.style.setProperty('--y', at[1] + '%'); all('.q-old').forEach(e => e.remove()); c.parentElement.append(o); change(); requestAnimationFrame(() => requestAnimationFrame(() => { o.classList.add('go'); setTimeout(() => o.remove(), ms + 60) })) })
}
/** little lights on the things themselves: [{ at: [x, y, z], label, go, is, when }], kept in place as the picture turns */
export function spots (list) {
  const c = document.querySelector('#viewport canvas:not(.q-old)'), S = c?.studio; if (!S) return; const box = document.createElement('div'); box.className = 'q q-spots'; const v = new S.T.Vector3(), L = list.map(s => { const e = document.createElement('button'); e.type = 'button'; e.className = 'q-spot'; e.title = s.label; e.setAttribute('aria-label', s.label); e.addEventListener('click', () => { s.go(s.where || [50, 50]) }); box.append(e); return [s, e] })
  const sync = () => L.forEach(([s, e]) => s.is && e.setAttribute('aria-pressed', String(!!s.is()))), place = () => { requestAnimationFrame(place); const w = c.clientWidth, h = c.clientHeight, cam = S.controls.object; for (const [s, e] of L) { v.set(...s.at).project(cam); const x = v.x * 50 + 50, y = 50 - v.y * 50, on = v.z < 1 && x > 2 && x < 98 && y > 9 && y < 86 && (!s.when || s.when()); s.where = [x, y]; if (e.hidden === on) e.hidden = !on; if (on) e.style.translate = `${(x * w / 100).toFixed(1)}px ${(y * h / 100).toFixed(1)}px` } }
  document.body.append(box); sync(); setInterval(sync, 250); place()
}
/** first: what the page is called and says straight away. then: the round buttons, once the studio is up */
export function studio (first, then) {
  const wait = (async () => { for (let i = 0; i < 1200; i++) { const t = document.getElementById('toggle'); if (t && !t.disabled) return { ...then(), more: [...(first.top || []), '#views', '.journey', '#location', '#panel', ...(first.more || [])], gone: first.gone || [] }; if (/unavailable/i.test(document.getElementById('loading')?.textContent || '')) break; await new Promise(r => setTimeout(r, 100)) } throw Error('no picture') })()
  return quiet({ home: '/', ...first, wait })
}
