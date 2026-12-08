import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

test('auckland live: credit, Google attribution and footer share one bottom stack so they cannot overlap on phones', () => {
  const html = read('auckland/live/index.html'), css = read('auckland/live/live.css'), js = read('auckland/live/app.js');
  const stack = html.match(/<div class="bstack" id="bstack">([\s\S]*?)<\/div>\s*<noscript>/);
  assert.ok(stack, 'the stack wraps the credit lines and the footer');
  for (const id of ['id="credit"', 'id="g-attr"', 'id="truth"']) assert.ok(stack[1].includes(id), id + ' is inside the stack');
  assert.ok(stack[1].indexOf('id="credit"') < stack[1].indexOf('id="g-attr"') && stack[1].indexOf('id="g-attr"') < stack[1].indexOf('id="truth"'));
  assert.match(css, /@media \(max-width: 899px\) \{\s*\.bstack \{ display: flex; flex-direction: column;/);
  assert.match(css, /\.bstack > \.credit, \.bstack > \.g-attr, \.bstack > \.truth \{ position: static;/);
  assert.match(css, /--stack-h/); assert.match(js, /setProperty\('--stack-h'/);
});
