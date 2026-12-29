// The round button at the bottom right of two pages takes you somewhere: up over the beach, or on through the city. Both pages used to do it by scrolling
// themselves. Once a page is one picture high there is nothing to scroll, so each has to move by itself, and the wheel moves it too.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

test('The arrow on the tides rises over the beach where the page cannot scroll', () => {
  const js = read('waitemata-tides/page.js'), page = read('waitemata-tides/index.html');
  assert.match(page, /lift:\['#lift'/);
  assert.match(js, /flat=\(\)=>climb\(\)<40/); assert.match(js, /\$\('lift'\)\.onclick=\(\)=>flat\(\)\?rise\(lift>\.5\?0:1\):scrollTo/);
  assert.match(js, /if\(reduced\)return to\(l\)/); assert.match(js, /addEventListener\('wheel',e=>\{if\(!flat\(\)\|\|e\.ctrlKey\)return;e\.preventDefault\(\)/);
});

test('The arrow over Auckland flies on where the page cannot scroll, and says where', () => {
  const js = read('tamaki-from-the-air/page.js'), page = read('tamaki-from-the-air/index.html');
  assert.match(page, /\.flight\{height:100vh;height:100svh\}/); assert.match(page, /lift:\['#fly'/);
  assert.match(js, /flat=\(\)=>run\(\)<40/); assert.match(js, /flat\(\)\?way:clamp\(scrollY\/run\(\)\)/); assert.match(js, /const put=v=>\{if\(flat\(\)\)\{way=clamp\(v\/run\(\)\);read\(\)\}else scrollTo\(0,v\)\}/);
  assert.doesNotMatch(js.slice(js.indexOf('function glideTo'), js.indexOf('const wait=')).replace(/else scrollTo\(0,v\)/, ''), /scrollTo\(/);
  assert.match(js, /dispatchEvent\(new CustomEvent\('assembl:over'/); assert.match(page, /addEventListener\('assembl:over',e=>q\.say\(e\.detail/);
});
