// Minify the homepage loader (tools/loader.src.js) into index.html between the loader markers.
// usage: node agency-home/showcase/tools/build-loader.mjs [path to esbuild]
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), idx = resolve(here, '../index.html');
const esb = process.argv[2] || 'esbuild';
const min = execFileSync(esb, [resolve(here, 'loader.src.js'), '--minify', '--target=es2017', '--log-level=warning'], { encoding: 'utf8' }).trim();
const html = readFileSync(idx, 'utf8'), a = html.indexOf('<!-- loader:begin -->'), b = html.indexOf('<!-- loader:end -->');
if (a < 0 || b < a) throw new Error('loader markers not found in index.html');
writeFileSync(idx, html.slice(0, a) + '<!-- loader:begin -->\n    <script>' + min + '</script>\n    ' + html.slice(b));
console.log(`loader: ${min.length} bytes minified`);
