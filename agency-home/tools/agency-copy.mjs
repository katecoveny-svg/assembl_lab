// Shared by the root and /showcase/ builds. Keep the headline, examples and
// enquiry in the first HTML response, even on a browser without JavaScript.
const examples = {
  titiwai: ['Tourism advertising', 'Waitomo', 'after dark', 'Look up from the boat and follow the glow-worms through the cave.'],
  daylight: ['Marine sales', 'Yacht', 'Studio', 'Choose the hull finish and helm layout. Send both to the dealer for a quote.'],
  garden: ['Landscape design', 'Garden', 'Bloom', 'Describe a garden, pool and pavilion. Set a budget and watch the design take shape.'],
  architecture: ['Architecture · AI concept', 'Coastal', 'pavilion', 'Walk in from the pool. Look back through the sliding doors at dusk.'],
  inside: ['Interior specification', 'Inside the', 'coastal house', 'Compare two finishes in the same light. Save your choices for the builder.']
}

const interests = ['Interactive 3D', 'Architecture', 'Strategy', 'Creative', 'Paid media', 'AI agents']
const services = `<section class="services" aria-label="Agency services">
  <article><h3>Marketing &amp; advertising</h3><p>We find out which customers you’re missing, develop the campaign, buy the media and track which ads bring in business.</p><button type="button" data-service="Strategy">Plan a campaign ↗</button></article>
  <article><h3>Websites &amp; interactive 3D</h3><p>When a brochure can’t explain the options, we let people configure a product, compare prices and send their choices to sales.</p><button type="button" data-service="Interactive 3D">Build a sales tool ↗</button></article>
  <article><h3>Agentic AI</h3><p>We build AI agents that check new enquiries for missing details, draft replies and book follow-ups under rules you set.</p><button type="button" data-service="AI agents">Discuss a workflow ↗</button></article>
</section>`

export function agencyCopy(template) {
  let html = template
  function set(pattern, replacement) {
    const next = html.replace(pattern, replacement)
    if (next === html) throw Error('Missing agency template slot ' + pattern)
    html = next
  }
  set('<script type="importmap">{"imports":','<script type="importmap">{"scopes":{"/assets/vendor/three/addons/":{"three":"/assets/vendor/three/three.module.min.js","three/addons/":"/assets/vendor/three/addons/","three/addons/geometries/RoundedBoxGeometry.js":"/assets/vendor/three/addons/geometries/RoundedBoxGeometry.js","three/addons/utils/BufferGeometryUtils.js":"/assets/vendor/three/addons/utils/BufferGeometryUtils.js"},"/showrooms/grounds/":{"three":"/assets/vendor/three/three.module.min.js","three/addons/":"/assets/vendor/three/addons/","three/addons/geometries/RoundedBoxGeometry.js":"/assets/vendor/three/addons/geometries/RoundedBoxGeometry.js","three/addons/utils/BufferGeometryUtils.js":"/assets/vendor/three/addons/utils/BufferGeometryUtils.js"}},"imports":')
  set(/<title>.*?<\/title>/, '<title>assembl what’s possible. Full-service marketing and advertising agency in Auckland</title>')
  set(/<meta name="description" [^>]+>/, '<meta name="description" content="Auckland marketing and advertising agency for strategy, creative, media buying, interactive 3D and AI agents that help New Zealand businesses win and serve customers." />')
  set(/<p class="discipline mono">.*?<\/p>/, '<p class="discipline mono">Full-service marketing &amp; advertising agency</p>')
  set(/<h1 class="title".*?<\/h1>/, '<h1 class="title" aria-label="assembl what’s possible."><span class="t1">assembl</span> <span class="t2">what’s possible<span class="stop">.</span></span></h1>')
  set(/<p class="sub">.*?<\/p>/, '<p class="sub">We make AI tangible. We create campaigns, buy media and build 3D tools that let buyers try your products. AI agents turn their choices into briefs your team can quote.</p>')
  set('<p class="sub-acts">', '<p class="sub-acts"><a id="services" class="btn" href="#ask" aria-haspopup="dialog" aria-controls="buyer">What we do <span aria-hidden="true">↗</span></a>')
  set('<div id="walk-panel"', '<button id="light-switch" type="button" aria-pressed="false" hidden>View at dusk</button>\n      <div id="walk-panel"')
  set('data-rail="Coastal House"', 'data-rail="assembl"')
  set('Selected <span>work</span>', 'What we do')
  set('<p>Try a studio or ', services + '<p>Try an example or ')
  for (const [id, [topic, first, second, copy]] of Object.entries(examples)) {
    const pattern = new RegExp('(<section [^>]*id="'+id+'"[^>]*>)[\\s\\S]*?<p class="say">.*?</p>')
    set(pattern, `$1
      <p class="k">${topic}</p>
      <h2 class="lines"><span class="ln" data-split>${first}</span> <span class="ln" data-split>${second}</span></h2>
      <p class="say">${copy}</p>`)
  }
  set(/<a class="tool in-folio" data-destination="tent"[^>]+>.*?<\/a>\s*<a class="tool" data-destination="studio"[^>]+>.*?<\/a>/, '<a class="tool" data-pavilion href="https://lab.assembl.co.nz/showrooms/coastal-pavilion/">Explore the pavilion <i aria-hidden="true">↗</i></a>')
  set('<div class="vignette"', '<div id="coast-study" hidden><div class="coast-photo"></div><span role="status"></span></div>\n    <div class="vignette"')
  set('<div id="garden-views"', '<button type="button" id="coast-light" hidden aria-controls="coast-study" aria-pressed="false">View at dusk</button>\n  <div id="garden-views"')
  set('Follow a blue maomao through the kelp forests of the Hauraki Gulf.', 'Start at the aquarium. Open the reef to explore a Hauraki Gulf kelp forest with your class.')
  set('See how a timber cabinet sits against a stone bench at full scale.', 'Let buyers compare timber and stone together before they order a kitchen.')
  set('What would you like your customers to explore or choose?', 'Where are you losing customers, time or money?')
  set('Compare two kitchen schemes and their costs with our client.', 'We get leads, but quoting takes three days.')
  set(/(<div class="chips"[^>]*>)[\s\S]*?<\/div>/, '$1\n' + interests.map(name => `        <button type="button" class="chip-btn" aria-pressed="false">${name}</button>`).join('\n') + '\n      </div>')
  set(/\/showcase\/estuary-(wide|tablet)\.jpg/g, (_, shape) => '/showcase/stills/room-day-' + (shape === 'tablet' ? 'tall' : 'wide') + '.webp')
  set('width="1920" height="1080"', 'width="2160" height="1215"')
  set(/(\/showcase\/(?:main\.js|entry\.js|showcase\.css))\?v=[\w.-]+/g, '$1?v=spatial1')
  set(/\/showcase\/main\.js\?v=spatial1/g,'/showcase/main.js?v=springs1')
  set('/showcase/showcase.css?v=spatial1','/showcase/showcase.css?v=springs1')
  set('Garden Bloom still views','Garden viewpoints')
  set(/data-destination="pool" href="[^"]+">Design a pool <i/,'href="https://lab.assembl.co.nz/showrooms/grounds/">Build from a brief <i')
  set('data-rail="Enquire"','data-rail="Finale"')
  set('data-rail="Night sky"','data-rail="Fireworks"')
  set('<section id="sky"', '<section id="summer" data-beat="summer" data-rail="Summer" hidden></section><section id="sky"')
  set('<h2 id="ask-h">','<button id="brief-close" type="button" aria-label="Close enquiry">×</button><h2 id="ask-h">')
  set('<div class="vignette"',`<div id="special-study" hidden>
    <div id="garden-walk" hidden></div><div id="moment" tabindex="0" role="group"></div>
    <div id="moment-status" role="status"></div></div><div class="vignette"`)
  set('<div id="garden-views"',`<div id="moment-controls" hidden>
    <button type="button" id="moment-dolly">Walk inside</button><button type="button" id="moment-material"></button>
    <button type="button" id="moment-switch"></button>
    <button type="button" id="moment-minus" aria-label="Zoom out">−</button><button type="button" id="moment-plus" aria-label="Zoom in">+</button>
    <button type="button" id="moment-reset">Reset view</button>
  </div>
  <section class="moment-copy" id="summer-panel" hidden>
    <p class="k">Summer campaign</p><h2 id="summer-place"></h2>
    <p id="summer-cue">Walk through the house. Drag to look around.</p>
    <a id="summer-link" href="https://lab.assembl.co.nz/showrooms/summer/">Open the house ↗</a>
  </section>
  <section class="moment-copy" id="sky-panel" hidden>
    <h2>Waitematā</h2><p id="sky-cue">Tap the sky to launch fireworks. Drag to orbit.</p>
    <a href="https://lab.assembl.co.nz/auckland/fireworks/?chapter=1">Choose a viewing spot ↗</a>
  </section>
  <section class="moment-copy" id="finale-panel" hidden>
    <p id="finale-cue">Drag to orbit. Tap to scatter the stars.</p>
    <a href="#ask" data-jump="ask" id="project-start">Start a project ↗</a>
    <button type="button" id="scatter">Scatter</button>
  </section>
  <div id="garden-views"`)
  set('</body>', '<script type="module" src="/showcase/services.js?v=agency6"></script></body>')
  return html
}
