import {BIRDS, ORDER} from '../content/birds.mjs';
import {SOURCES} from '../content/sources.mjs';
import {readFileSync} from 'node:fs';
// The field guide at the top of /manu/: the live bird fills the screen on a bright daylight stage, with plum glass
// chrome over it (the lab's shared look, /lab/ui/assembl-lab.css; layout in src/styles/stage.css). Words, facts and
// links are all in the HTML, so the page reads without script; src/viewer/plate.js wires it up and fetches the
// renderer (src/viewer/atlas.ts) after the first paint.
const client=readFileSync(new URL('../src/viewer/plate.js',import.meta.url),'utf8');
const family={tui:'Honeyeaters',korimako:'Honeyeaters',piwakawaka:'Fantails',tauhou:'White-eyes',miromiro:'Australasian robins',toutouwai:'Australasian robins',hihi:'Stitchbirds',kereru:'Pigeons'};
const cues={tui:'Look for the paired white tufts below the curved bill.',korimako:'Look at the curved bill and the dark line through the eye.',piwakawaka:'Turn the bird to see the white edges of the raised tail.',tauhou:'Zoom in on the white feather ring around the eye.',miromiro:'Find the white forehead spot above the short bill.',toutouwai:'Compare the upright stance and the length of the legs.',hihi:'Find the white ear tufts behind the black crown.',kereru:'Trace the clean edge where the green breast meets the white belly.'};
const svg=(p)=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
const icons={light:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>',focus:'<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',reset:'<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>',left:'<path d="m14 5-7 7 7 7"/>',right:'<path d="m10 5 7 7-7 7"/>',eye:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2"/>',pause:'<path d="M8 5v14m8-14v14"/>'};
const button=(id,label,key,pressed=false)=>'<button type="button" class="ib" id="plate-'+id+'" title="'+label+'" aria-label="'+label+'"'+(pressed?' aria-pressed="false"':'')+'>'+svg(icons[key])+'</button>';
const data=Object.fromEntries(ORDER.map(k=>{const b=BIRDS[k];return [k,{name:b.reo,latin:b.scientific,english:b.englishShort===b.reo?b.english:b.englishShort,family:family[k],length:b.glance[0].v,weight:b.glance.find(g=>g.k==='Weight')?.v||'',description:b.summary,habitat:b.lives[0].t,cue:cues[k],source:SOURCES[b.sources.find(s=>s.startsWith('nzbo-'))].url}];}));
export function fieldPlate(entry){
 const b=data.tui;
 return `
<section class="atlas" id="field-guide" aria-labelledby="atlas-name">
<div class="fg-stage">
<div id="plate-stage" class="fg-gl" tabindex="0" role="group" aria-label="Tūī specimen. Drag to rotate, pinch or use plus and minus to zoom. Arrow keys turn. Zero resets."><img id="plate-image" src="/manu/stills/tui-1200.webp" width="1200" height="960" alt="Tūī perched on a kōwhai branch" fetchpriority="high"><canvas aria-hidden="true"></canvas></div>
<nav class="fg-dock glass" aria-label="Bird specimens"><div role="tablist" aria-label="Choose a bird">${ORDER.map((k,i)=>`<a href="/manu/${k}/" role="tab" aria-controls="atlas-info" aria-selected="${i===0}"${i===0?'':' tabindex="-1"'} data-bird="${k}"><span class="th"><img width="134" height="107" src="/manu/stills/${k}-tab.webp" alt=""></span><span class="nm" lang="mi">${BIRDS[k].reo}</span></a>`).join('')}</div></nav>
<div class="fg-scale glass scale-mark" title="Length in the plane of the specimen"><i></i><span class="mono">5 cm</span></div>
<p class="fg-credit mono"><span class="live-only">Drawn live in your browser. Not a photograph.</span><span class="still-only">A still of the 3D model.</span></p>
<p id="plate-status" class="fg-status mono" role="status">Opening the 3D specimen…</p>
</div>
<header class="fg-top">
<a class="pill glass" href="/" aria-label="assembl lab home">assembl <span>lab</span></a>
<nav class="pill glass" aria-label="Native NZ birds"><a class="nav-all" href="#birds-title">All eight birds</a><a href="/manu/compare/">Compare</a><a href="/manu/taonga-atlas">Taonga atlas</a></nav>
</header>
<div class="fg-rail glass" role="toolbar" aria-label="Specimen controls" aria-orientation="vertical">${button('pause','Pause bird movement','pause',true)}${button('light','Dusk light','light',true)}${button('expand','Hide the panels','focus',true)}<span class="sep" aria-hidden="true"></span>${button('left','Turn left 90 degrees','left')}<button type="button" class="ib ib-txt" id="plate-turn" aria-label="Turn all the way round">360°</button>${button('right','Turn right 90 degrees','right')}<span class="sep" aria-hidden="true"></span>${button('plus','Zoom in','plus')}${button('minus','Zoom out','minus')}${button('reset','Reset view','reset')}</div>
<article class="fg-panel panel glass glass-dense" id="atlas-info" role="tabpanel" aria-live="polite"><div class="info-text">
<p class="chap-k mono"><span id="plate-count">Plate 01 / 08</span><span id="plate-family">${b.family}</span></p>
<h1 id="atlas-name" lang="mi">${b.name}</h1>
<p class="fg-latin"><span id="plate-english">${b.english}</span> · <i id="plate-latin" lang="la">${b.latin}</i></p>
<p class="chap-p" id="plate-desc">${b.description}</p>
<dl class="fg-facts"><div><dt class="mono">Length</dt><dd id="plate-length">${b.length}</dd></div><div><dt class="mono">Weight</dt><dd id="plate-weight">${b.weight}</dd></div></dl>
<p class="fg-cue" id="plate-cue">${b.cue}</p>
<details class="fg-where"><summary>Where to look</summary><p id="plate-habitat">${b.habitat}</p></details></div>
<div class="fg-toggles"><button type="button" class="chip-btn" id="plate-detail" aria-pressed="false">${svg(icons.eye)} Inspect plumage</button><label class="chip-btn"><input type="checkbox" id="plate-shared"> Compare at the same scale</label></div>
<div class="chap-actions"><a class="btn btn-light" id="plate-lesson" href="/manu/tui/">Species notes and quiz</a><a class="quiet" id="plate-source" href="${b.source}">NZ Birds Online ↗</a></div></article>
</section><script type="module">${client.replace('BIRD_DATA',JSON.stringify(data)).replace('ATLAS_MODULE',JSON.stringify(entry))}</script>`;
}
