import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

test('The published marine chapter identifies the service and carries the chosen hull into the configurator', () => {
  const page = JSON.parse(read('public-files.json')).files['index.html']
  const html = read('../../' + page)
  const chapter = html.match(/<section\b[^>]*\bid="daylight"[^>]*>([\s\S]*?)<\/section>/)?.[1]
  const title = chapter?.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/)?.[1]
  assert.equal(title?.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(), 'Luxury product configurators')
  const target = chapter.match(/id="aboard"[^>]*href="([^"]+)"/)?.[1]
  const url = new URL(target.replaceAll('&amp;', '&'))
  assert.equal(url.origin + url.pathname, 'https://lab.assembl.co.nz/architecture/yacht/')
  assert.equal(url.searchParams.get('view'), 'exterior')
  assert.ok(url.searchParams.get('hull'))
  assert.match(read('../../architecture/yacht/index.html'), /<h1>Marine configurator<\/h1>/)
})
