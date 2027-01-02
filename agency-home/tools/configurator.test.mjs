import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

test('The published marine chapter identifies the service and carries the chosen hull into the configurator', () => {
  const page = JSON.parse(read('public-files.json')).files['index.html']
  const html = read('../../' + page)
  const chapter = html.match(/<section\b[^>]*\bid="daylight"[^>]*>([\s\S]*?)<\/section>/)?.[1]
  const title = chapter?.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/)?.[1]
  assert.equal(title?.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(), 'Campaigns.')
  // The boat in the scene is the boat in the ad.
  assert.match(chapter, /href="https:\/\/lab\.assembl\.co\.nz\/playable-ad\/"/)
  const target = chapter.match(/id="aboard"[^>]*href="([^"]+)"/)?.[1]
  const url = new URL(target.replaceAll('&amp;', '&'))
  assert.equal(url.origin + url.pathname, 'https://lab.assembl.co.nz/architecture/yacht/')
  assert.equal(url.searchParams.get('view'), 'exterior')
  assert.ok(url.searchParams.get('hull'))
  assert.match(read('../../architecture/yacht/index.html'), /<title>Boat designer/)
  // Every hull that can be chosen on the homepage is one the boat designer has.
  const names = read('../showcase/home.js').match(/const HULLS=\[([^\]]+)\]/)[1].split(',').map(x => x.replaceAll("'", '').toLowerCase()), boat = read('../../architecture/yacht/dusk/page.js')
  const has = [...boat.match(/const HULLS=\[(.+)\]\n/)[1].matchAll(/\['([^']+)'/g)].map(m => m[1].toLowerCase()), also = Object.fromEntries([...boat.match(/\{('pacific pearl'[^}]*)\}/)[1].matchAll(/'?([a-z ]+)'?:'([a-z ]+)'/g)].map(m => [m[1], m[2]]))
  for (const n of names) assert.ok(has.includes(also[n] || n), n)
})
