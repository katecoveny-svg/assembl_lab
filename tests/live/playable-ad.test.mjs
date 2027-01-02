// Playable ad: the file somebody downloads is a real ad. It follows Google's published rules for uploaded HTML5 ads, and nothing typed into it can break out.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { ad, zip, crc, address, SIZES, LIMIT, photoSize } from '../../playable-ad/ad.mjs'
const shades = [{ name: 'Pearl', colour: '#efe9e0', src: '1.jpg' }, { name: 'Midnight', colour: '#16283c', src: '2.jpg' }], base = { headline: 'Which one is yours?', button: 'Book a viewing', link: 'example.co.nz/boats', shades }

test('each size says how big it is, and asks for nothing from anywhere else', () => {
  for (const [k, s] of Object.entries(SIZES)) { const h = ad({ ...base, size: k }); assert.match(h, /^<!DOCTYPE html>\n<html/); assert.match(h, /<\/body>\n<\/html>/); if (s.w) assert.ok(h.includes(`<meta name="ad.size" content="width=${s.w},height=${s.h}">`), k); else assert.match(h, /name="viewport"/)
    assert.deepEqual([...h.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]), ['1.jpg', '2.jpg']); assert.doesNotMatch(h.replace(/var clickTag = [^\n]+/, ''), /https?:|@import|fetch\(|XMLHttp|cookie|localStorage/); assert.ok(photoSize(k).every(n => n >= 300)) }
})
test('the button goes where it should, and only to a web address', () => {
  assert.match(ad(base), /var clickTag = "https:\/\/example\.co\.nz\/boats";/); assert.equal(address('https://a.nz/?q=1'), 'https://a.nz/?q=1')
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'nonsense', '', 'file:///etc']) assert.equal(address(bad), '', bad)
})
test('what somebody types stays words', () => {
  const nasty = '</script><img src=x onerror=alert(1)>"', h = ad({ ...base, headline: nasty, button: nasty, link: 'https://a.nz/</script>', shades: [{ name: nasty, colour: 'red;}</style>', src: '1.jpg' }, shades[1]] })
  assert.equal(h.match(/<script>/g).length, 2); assert.equal(h.match(/<\/script>/g).length, 2); assert.equal(h.match(/<\/style>/g).length, 1); assert.equal(h.match(/<img /g).length, 2); assert.doesNotMatch(h, /<img src=x/)
  for (const s of h.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(s[1])
})
test('the zip opens anywhere, whole, and its files have names Google takes', () => {
  assert.equal(crc(new TextEncoder().encode('123456789')), 0xCBF43926); assert.throws(() => zip([['a b.jpg', new Uint8Array(1)]]))
  const html = new TextEncoder().encode(ad(base)), pic = fs.readFileSync(new URL('../../playable-ad/img/boat-pearl.jpg', import.meta.url)), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ad-')), f = path.join(dir, 'ad.zip')
  fs.writeFileSync(f, zip([['index.html', html], ['1.jpg', pic]])); const out = JSON.parse(execFileSync('python3', ['-I', '-c', 'import zipfile,sys,json;z=zipfile.ZipFile(sys.argv[1]);print(json.dumps([z.testzip(),z.namelist(),[len(z.read(n)) for n in z.namelist()]]))', f], { encoding: 'utf8' })); assert.deepEqual(out, [null, ['index.html', '1.jpg'], [html.length, pic.length]]); fs.rmSync(dir, { recursive: true }); assert.equal(LIMIT, 614400)
})
