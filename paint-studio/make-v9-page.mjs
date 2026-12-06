// Builds nz-planting-studio/paint-studio.html: the v9.2 studio page with the calm paint UI on top.
// Run after studio-v9.2.html is rebuilt:  node paint-studio/make-v9-page.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
let html = readFileSync(new URL('nz-planting-studio/studio-v9.2.html', root), 'utf8');
html = html.replace(/<title>[^<]*<\/title>/, '<title>Landscape paint studio · assembl</title>');
// inject right after the first <title> (the bundle itself contains '</head>' and '</body>' inside strings)
html = html.replace('<title>Landscape paint studio · assembl</title>', `<title>Landscape paint studio · assembl</title>\n<script>document.documentElement.classList.add('pui')</script>\n<link rel="stylesheet" href="/paint-studio/v9-skin.css?v=3">\n<script type="module" src="/paint-studio/v9-ui.mjs?v=3"></script>`);
writeFileSync(new URL('nz-planting-studio/paint-studio.html', root), html);
console.log('wrote nz-planting-studio/paint-studio.html', html.length);
