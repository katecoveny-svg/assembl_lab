// Kept as a validation entry point for existing build commands.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const source = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const html = source('index.html'), css = source('showcase.css')
assert.doesNotMatch(html, /loader:begin|id="ld"|classList.add\('loading'/)
assert.doesNotMatch(css, /html\.loading|\.ld-done/)
assert.match(html, /stills\/cave-tall\.webp/)
assert.match(html, /stills\/cave-wide\.webp/)
assert.match(html, /class="title"/)
console.log('Homepage poster and title present without a blocking loader')
