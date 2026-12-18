// Shared by the root and /showcase/ builds. Keep the headline, examples and
// enquiry in the first HTML response, even on a browser without JavaScript.
const examples = {
  titiwai: ['Tourism advertising', 'Waitomo', 'after dark', 'Look up from the boat and follow the glow-worms through the cave.'],
  daylight: ['Marine sales', 'Yacht', 'Studio', 'Choose the hull finish and helm layout. Send both to the dealer for a quote.'],
  garden: ['Landscape design', 'Garden', 'Bloom', 'Describe a garden, pool and pavilion. Set a budget and watch the design take shape.'],
  architecture: ['Architecture · AI concept', 'Coastal', 'pavilion', 'Walk in from the pool. Look back through the sliding doors at dusk.'],
  inside: ['Interior specification', 'Inside the', 'coastal house', 'Compare two finishes in the same light. Save your choices for the builder.']
}

const interests = ['Interactive 3D', 'Architecture', 'Strategy', 'Service design', 'Campaigns', 'AI agents']
const offers = [
  ['discovery','Strategy &amp; discovery','We bring your team into a workshop with customer feedback and sales data. Together we choose one problem worth solving and a way to measure progress.', 'Plan a workshop'],
  ['journeys','Service design &amp; agentic AI','We map the steps from first enquiry to follow-up. A service blueprint shows what an agent prepares, who can approve an action and what gets recorded.', 'Map a customer journey'],
  ['case','Business cases','We compare options, costs and assumptions against what happens today. Your team gets a recommendation and the evidence behind it.', 'Compare options'],
  ['software','Software &amp; interactive 3D','We build working prototypes your customers can try. A buyer can change a design, check a budget and give sales a clearer brief.', 'Scope a prototype'],
  ['delivery','Campaigns &amp; delivery','We bring design, media and engineering together to launch the service and advertise it. We track which enquiries turn into sales and how long each quote takes.', 'Plan delivery'],
  ['pitch','Proposals &amp; pitches','We turn the business case into a pitch with a working example, cost assumptions, milestones and a clear decision for the people funding it.', 'Shape a pitch']
]
const services = `<section class="services" aria-label="Agency services">
  <p class="service-intro">Based in Aotearoa, we help businesses use customer insight to decide what to build, how to market it and where AI can help.</p>
  ${offers.map(([key,title,detail,action])=>`<article><h3>${title}</h3><p>${detail}</p><a href="/work/?service=${key}#plan">${action} ↗</a></article>`).join('')}
  <div class="service-footer"><button type="button" data-service="AI agents">Discuss an AI workflow ↗</button><a href="https://lab.assembl.co.nz/showrooms/grounds/?example=winter">Try the $120,000 outdoor brief ↗</a></div>
</section>`

export function agencyCopy(template) {
  // The sales journey supplies its own fully authored sections and enquiry.
  if(template.includes('<body data-tools-journey>'))return template
  let html = template
  function set(pattern, replacement) {
    const next = html.replace(pattern, replacement)
    if (next === html) throw Error('Missing agency template slot ' + pattern)
    html = next
  }
  set('<script type="importmap">{"imports":','<script type="importmap">{"scopes":{"/assets/vendor/three/addons/":{"three":"/assets/vendor/three/three.module.min.js","three/addons/":"/assets/vendor/three/addons/","three/addons/geometries/RoundedBoxGeometry.js":"/assets/vendor/three/addons/geometries/RoundedBoxGeometry.js","three/addons/utils/BufferGeometryUtils.js":"/assets/vendor/three/addons/utils/BufferGeometryUtils.js"},"/showrooms/grounds/":{"three":"/assets/vendor/three/three.module.min.js","three/addons/":"/assets/vendor/three/addons/","three/addons/geometries/RoundedBoxGeometry.js":"/assets/vendor/three/addons/geometries/RoundedBoxGeometry.js","three/addons/utils/BufferGeometryUtils.js":"/assets/vendor/three/addons/utils/BufferGeometryUtils.js"}},"imports":')
  set('<div id="walk-panel"', '<button id="light-switch" type="button" aria-pressed="false" hidden>View at dusk</button>\n      <div id="walk-panel"')
  set('data-rail="Coastal House"', 'data-rail="assembl"')
  set('Selected <span>work</span></h2>', 'What we do</h2><button id="switch-view" type="button">Work ↗</button>')
  set('<p>Try a studio or ', services + '<p>Try these working examples or ')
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
  set(/(<div class="chips"[^>]*>)[\s\S]*?<\/div>/, '$1\n' + interests.map(name => `        <button type="button" class="chip-btn" aria-pressed="false">${name}</button>`).join('\n') + '\n      </div>')
  set(/\/showcase\/estuary-(wide|tablet)\.jpg/g, (_, shape) => '/showcase/stills/pavilion-day-' + (shape === 'tablet' ? 'tall' : 'wide') + '.webp')
  set('width="1920" height="1080"', 'width="2160" height="1215"')
  set(/(\/showcase\/(?:main\.js|entry\.js|showcase\.css))\?v=[\w.-]+/g, '$1?v=spatial1')
  set(/\/showcase\/main\.js\?v=spatial1/g,'/showcase/main.js?v=ps7')
  set(/\/showcase\/entry\.js\?v=spatial1/g,'/showcase/entry.js?v=ps7')
  set('/showcase/showcase.css?v=spatial1','/showcase/showcase.css?v=ps7')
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
  set('</body>', '<script type="module" src="/showcase/services.js?v=ps7"></script></body>')
  return html
}
