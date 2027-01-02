// Playable ad: the file somebody downloads is a real ad. It follows Google's published rules for uploaded HTML5 ads, and nothing typed into it can break out.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { ad, zip, crc, address, SIZES, LIMIT, photoSize } from '../../playable-ad/ad.mjs'
import { difference, behind, steady, even } from '../../playable-ad/shape.mjs'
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
const product = { shape: 'shape.png', plate: 'plate.jpg', tall: 1.5, bounds: [.1, .5, .9, .8], pop: true }
test('with the paint in it, it still asks for nothing from anywhere, and is still one small page', () => {
  for (const k of Object.keys(SIZES)) { const h = ad({ ...base, size: k, product }); assert.deepEqual([...h.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]), ['1.jpg', '2.jpg', 'shape.png', 'plate.jpg']); assert.doesNotMatch(h.replace(/var clickTag = [^\n]+/, ''), /https?:|@import|import\(|fetch\(|XMLHttp|cookie|localStorage/); assert.ok(h.length < 40000, h.length + ''); assert.equal(h.match(/<\/script>/g).length, 2); for (const s of h.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(s[1]) }
  const odd = ad({ ...base, product: { ...product, shape: '"><script>', tall: 'x', bounds: ['</script>', {}, null, 2] } }); assert.equal(odd.match(/<script>/g).length, 2); assert.equal(odd.match(/<\/script>/g).length, 2); assert.match(ad(base), /start\(\)/); assert.doesNotMatch(ad(base), /webgl2/)
})
// A box of one colour in front of a wall, photographed once for each colour. by: how far the camera moved. lamp: how bright it was.
const W = 120, H = 150, room = (colour, by = [0, 0], lamp = 1) => { const a = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = x - by[0], Y = y - by[1], i = (y * W + x) * 4, box = X >= 35 && X < 80 && Y >= 60 && Y < 120, wall = 150 + 40 * Math.sin(X * .5) * Math.cos(Y * .3); for (let k = 0; k < 3; k++) a[i + k] = (box ? colour[k] * (1 - .35 * (X - 35) / 45) : wall - k * 12) * lamp; a[i + 3] = 255 } return a }, near = (a, b, by) => assert.ok(Math.abs(a - b) <= by, `${a} is not near ${b}`)
test('it finds the product from the photos alone, and says so only when they line up', () => {
  const r = difference([room([200, 60, 50]), room([40, 90, 170]), room([60, 130, 80])], W, H); assert.ok(r.lined); assert.ok(r.pop); [35 / W, 60 / H, 80 / W, 120 / H].forEach((v, i) => near(r.bounds[i], v, .03))
  assert.equal(r.whole[90 * W + 57], 1); assert.equal(r.whole[20 * W + 20], 0); assert.ok(r.cut.reduce((a, b) => a + b) < r.whole.reduce((a, b) => a + b))
  assert.equal(difference([room([200, 60, 50]), room([40, 90, 170], [31, 17])], W, H).lined, false); assert.equal(difference([room([200, 60, 50]), room([200, 60, 50])], W, H).lined, false)
})
test('a shaky hand and a brighter lamp are put right', () => {
  const lists = [room([200, 60, 50]), room([40, 90, 170], [3, -2])], m = steady(lists, W, H); near(m[1][0] * W, -3, .6); near(m[1][1] * W, 2, .6); assert.deepEqual(m[0], [0, 0])
  const lit = [room([200, 60, 50]), room([40, 90, 170], [0, 0], .9)], k = even(lit, difference(lit, W, H), W, H); assert.deepEqual(k[0], [1, 1, 1]); near(k[1][0], 1.11, .03); near(lit[1][(20 * W + 20) * 4], lit[0][(20 * W + 20) * 4], 3)
})
test('behind the product there is wall, not product', () => {
  const a = room([255, 0, 0]), r = difference([a, room([0, 0, 255])], W, H), b = behind(a, r.whole, W, H); for (const [x, y] of [[57, 90], [40, 65], [75, 115]]) { const i = (y * W + x) * 4; assert.ok(b[i + 1] > 90 && b[i + 2] > 80, [...b.slice(i, i + 3)] + '') } assert.equal(b[(20 * W + 20) * 4], a[(20 * W + 20) * 4])
})
