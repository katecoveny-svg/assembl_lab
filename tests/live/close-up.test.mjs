// The close-up kit works by adding to three.js's own shaders. If an upgrade renames a piece it hooks on to, the cloth would quietly go smooth: this says so instead.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8'), kit = read('shared/close-up/cloth.mjs')
test('every place the cloth hooks on to is still in the three.js the rooms use', () => {
  const hooks = [...new Set([...kit.matchAll(/replace\('(#include <\w+>)'/g)].map(m => m[1]))]; assert.ok(hooks.length >= 4)
  for (const f of ['lab/v3/r187/three.mjs', 'assets/vendor/three/three.module.min.js', 'assets/vendor/three/three.core.min.js'].filter(f => fs.existsSync(new URL('../../' + f, import.meta.url)))) { const t = read(f); if (!/ShaderLib|begin_vertex/.test(t)) continue; for (const h of hooks) assert.ok(t.includes(h), `${h} in ${f}`) }
})
test('its pictures are where it looks for them, and the rooms that use it ask for the same copy', () => {
  for (const [, pic] of kit.matchAll(/pic: '(\w+)'/g)) assert.ok(fs.existsSync(new URL(`../../agency-home/showcase/moonrise/house/${pic}.webp`, import.meta.url)), pic)
  const keys = new Set(); for (const f of ['architecture/house/src/waiheke.mjs', 'architecture/house/src/tent-living.mjs', 'showrooms/coastal-house/workshop.mjs', 'showrooms/coastal-house/specification/room-start.mjs']) { const m = read(f).match(/shared\/close-up\/cloth\.mjs\?v=(\d+)/); assert.ok(m, f); keys.add(m[1]) } assert.equal(keys.size, 1)
})
