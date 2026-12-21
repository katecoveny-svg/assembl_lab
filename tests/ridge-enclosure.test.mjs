import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'

test('mobile enclosure matches the dimensions and checksum used at startup', () => {
  const source = new URL('../showrooms/ridge/', import.meta.url)
  const page = readFileSync(new URL('index.html', source), 'utf8')
  const path = page.match(/fetch\('(.\/enclosure\d+\.bin)'\)/)?.[1]
  assert.ok(path)
  const field = gunzipSync(readFileSync(new URL(path, source)))
  assert.equal(field.length, 176 * 80 * 72)
  assert.ok(page.includes(createHash('sha256').update(field).digest('hex')))
})
