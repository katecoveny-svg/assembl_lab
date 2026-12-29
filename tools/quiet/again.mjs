// again.mjs  In the first minute after a release a file can go missing on its way to somebody. A tool without its script is a blank page, so each one
// carries shared/quiet/again.js in its head, ahead of everything else: if one of its own files does not come, it asks for the page again, three times at
// most. This puts that line into every tool: node tools/quiet/again.mjs   (--check only looks)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../../', import.meta.url)), skip = /^(node_modules|agency-home-dist|\.git|tests|docs)$/
export const line = () => '<script>' + fs.readFileSync(path.join(root, 'shared/quiet/again.js'), 'utf8').trim() + '</script>\n'
const quiet = (dir = root, out = []) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { if (skip.test(e.name)) continue; const p = path.join(dir, e.name); if (e.isDirectory()) quiet(p, out); else if (e.name.endsWith('.html') && /<html[^>]*class="[^"]*\bquiet\b/.test(fs.readFileSync(p, 'utf8').slice(0, 1200))) out.push(p) } return out }
/** Every page in the quiet frame, and every tool in the library (the mammograms stand up without their script, and are left as they are). */
export function tools () {
  const listed = JSON.parse(fs.readFileSync(path.join(root, 'catalogue/tools.json'), 'utf8')).tools.filter(t => t.slug !== 'mammograms').map(t => { const p = path.join(root, t.url.split(/[?#]/)[0]); return [path.join(p, 'index.html'), p + '.html', p].find(f => fs.existsSync(f) && fs.statSync(f).isFile()) })
  return [...new Set([...quiet(), ...listed])].sort()
}
export function put (s) { const was = /<script>\{const k='again'[\s\S]*?<\/script>\n/, now = line(); if (was.test(s)) return s.replace(was, () => now); const m = s.match(/<meta charset=["']?utf-8["']?\s*\/?>[ \t]*\n?/i); if (!m) throw new Error('no <meta charset>'); const at = m.index + m[0].length; return s.slice(0, at) + (m[0].endsWith('\n') ? '' : '\n') + now + s.slice(at) }
if (process.argv[1] === fileURLToPath(import.meta.url)) { let n = 0; for (const p of tools()) { const s = fs.readFileSync(p, 'utf8'), t = put(s); if (t === s) continue; n++; if (!process.argv.includes('--check')) fs.writeFileSync(p, t); console.log(path.relative(root, p)) } console.log(n ? n + (process.argv.includes('--check') ? ' to do' : ' done') : 'every tool has it'); if (n && process.argv.includes('--check')) process.exitCode = 1 }
