// Shared by the root and /showcase/ builds. Keep the headline, examples and
// enquiry in the first HTML response, even on a browser without JavaScript.
const examples = {
  titiwai: ['Tourism advertising', 'Before they', 'book', 'We build ads around the questions travellers ask. How dark is the cave? What will I see from the boat?'],
  daylight: ['Marine sales', 'Quote the', 'right boat', 'Let buyers choose a hull finish and helm layout. Give the dealer those choices with the enquiry.'],
  garden: ['Landscape design', 'What fits', 'the budget?', 'Plant a bed, change the pool size and see how the estimate changes before you commit to a design.'],
  architecture: ['Architecture · AI concept', 'Coastal', 'pavilion', 'Let buyers compare afternoon sun and evening lighting before the build.'],
  inside: ['Interior specification', 'Get the', 'sign-off', 'Compare two schemes in the same light. Save the approved finishes in a brief the builder can use.']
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
  set(/<a class="tool in-folio" data-destination="tent"[^>]+>.*?<\/a>\s*<a class="tool" data-destination="studio"[^>]+>.*?<\/a>/, '<a class="tool" data-destination="studio" href="https://lab.assembl.co.nz/showrooms/coastal-house/specification/">Compare finishes in 3D <i aria-hidden="true">↗</i></a>')
  set('<div class="vignette"', '<div id="coast-study" hidden><div class="coast-photo"></div><span role="status"></span></div>\n    <div class="vignette"')
  set('<div id="garden-views"', '<button type="button" id="coast-light" hidden aria-controls="coast-study" aria-pressed="false">View at dusk</button>\n  <div id="garden-views"')
  set('Follow a blue maomao through the kelp forests of the Hauraki Gulf.', 'Take a class below the waterline. Find the blue maomao in a Hauraki Gulf kelp forest.')
  set('See how a timber cabinet sits against a stone bench at full scale.', 'Let buyers compare timber and stone together before they order a kitchen.')
  set('What would you like your customers to explore or choose?', 'Where are you losing customers, time or money?')
  set('Compare two kitchen schemes and their costs with our client.', 'We get leads, but quoting takes three days.')
  set(/(<div class="chips"[^>]*>)[\s\S]*?<\/div>/, '$1\n' + interests.map(name => `        <button type="button" class="chip-btn" aria-pressed="false">${name}</button>`).join('\n') + '\n      </div>')
  set(/\/showcase\/estuary-(wide|tablet)\.jpg/g, (_, shape) => '/showcase/stills/room-day-' + (shape === 'tablet' ? 'tall' : 'wide') + '.webp')
  set('width="1920" height="1080"', 'width="2160" height="1215"')
  set(/(\/showcase\/(?:main\.js|entry\.js|showcase\.css))\?v=[\w.-]+/g, '$1?v=agency6')
  set(/(\/showcase\/(?:main\.js|showcase\.css))\?v=agency6/g, '$1?v=coast1')
  set('</body>', '<script type="module" src="/showcase/services.js?v=agency6"></script></body>')
  return html
}
