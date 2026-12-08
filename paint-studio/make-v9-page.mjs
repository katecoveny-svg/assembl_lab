// Builds nz-planting-studio/paint-studio.html: the v9.2 studio page with the calm paint UI on top.
// Run after studio-v9.2.html is rebuilt:  node paint-studio/make-v9-page.mjs
// Studio-specific behaviour (look, opening designs, bloom layer, ?embed=hero) lives in the v9.2 source behind the
// html.pui class this page adds (studio-src/src/extras/paintShowpiece.js), so studio-v9.2.html itself is unchanged.
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const V = 5;
let html = readFileSync(new URL('nz-planting-studio/studio-v9.2.html', root), 'utf8');
html = html.replace(/<title>[^<]*<\/title>/, '<title>Landscape paint studio · assembl</title>');
// Homepage embed: poster first (body background), WebGL fades in over it once drawn.
const head = `<title>Landscape paint studio · assembl</title>
<script>(function(){var d=document.documentElement,q=new URLSearchParams(location.search),s=q.get('studio');s=s==='combined'||s==='architecture'?s:'landscape';d.classList.add('pui');d.dataset.studio=s;
document.title={landscape:'Landscape studio',combined:'House, pool and garden studio',architecture:'Architecture studio'}[s]+' · assembl';
if(q.get('embed')==='hero'){d.style.setProperty('--poster-w','url(/paint-studio/posters/'+s+'-wide.webp?v=${V})');d.style.setProperty('--poster-t','url(/paint-studio/posters/'+s+'-tall.webp?v=${V})');}})()</script>
<link rel="stylesheet" href="/lab/ui/assembl-lab.css?v=${V}">
<link rel="stylesheet" href="/paint-studio/v9-skin.css?v=${V}">
<script type="module" src="/paint-studio/v9-ui.mjs?v=${V}"></script>`;
// inject right after the first <title> (the bundle itself contains '</head>' and '</body>' inside strings)
html = html.replace('<title>Landscape paint studio · assembl</title>', head);
writeFileSync(new URL('nz-planting-studio/paint-studio.html', root), html);
console.log('wrote nz-planting-studio/paint-studio.html', html.length);
