// Local preference suggestions for the louvre demo. Examples are synthetic,
// with no customer data. Each | separates training utterances. "other"
// teaches the classifier to distinguish a spec or a question from a priority.
const samples = {
  evening: [
    'LEDs|LED strips|lighting|warm lights|integrated lighting',
    'light up the deck|illuminate the patio|soft lighting for dining',
    'after dark|at night|evening meals|evening entertaining|most evenings',
    'night time dining|dine outside after sunset|dinner on the deck',
    'evening drinks|summer evenings|LED lights|outdoor dinner|family meals at night',
    'after sunset|after dusk|late meals|evening use|warm LED|outside at night',
    'late night barbecues|summer nights|evening BBQ|long evenings outside',
    'light up after sunset|night|family dinners|dinner outside|entertain outside late',
    'enjoy dinner after dark|when it gets dark|mostly at night|in the evenings',
    'entertain into the evening|when the sun goes down|drinks at dusk'
  ],
  ease: [
    'motorised|automatic|hands free|push button|fully automated|motorised blades',
    'remote control|easy to operate|easy opening|easy to use|electric louvres',
    'open at the touch of a button|operate with a remote|use a switch',
    'hand cranking is difficult|hard to turn a crank|too hard to wind by hand',
    'let it open itself|closes automatically in rain|automate the roof',
    'close itself when the rain starts|winding manually is difficult',
    'automatic opening|motorised controls|motorised operation|electric motor',
    'automatic blades|remote operation|easy operation|press a button',
    'difficult to wind manually|rain sensor|handsfree controls|self closing',
    'set and forget|push a button|one touch operation|effortless operation'
  ],
  area: [
    'maximum cover|maximum shade|maximise coverage|largest area possible',
    'all the deck|whole deck|full deck|full footprint|every square metre',
    'maximum area|keep the footprint|keep the depth|keep the area|keep full size',
    'span the full width|fixed span|fixed dimensions|exact size|fixed size',
    'keep the width|preserve size|keep dimensions|same footprint|keep the span',
    'cover as much as possible|cover everything|wall to wall|end to end',
    'as much shelter possible|same size|preserve footprint|full width|maximum shelter|size unchanged',
    'width must stay|keep original size|retain area|same depth|full coverage',
    'all of the terrace|keep full depth|keep size unchanged|size must stay',
    'cover the entire space|cover all of it|as large as possible|full area'
  ],
  saving: [
    'cheapest|economical|affordable|affordability|budget first|cost first',
    'save money|save as much as possible|best value|value for money',
    'lowest cost|lowest price|minimum cost|minimise the cost|keep costs down',
    'budget is tight|limited budget|on a shoestring|spend as little as possible',
    'cost is the priority|price matters most|money is tight|economy option',
    'cut the cost|keep price low|cheap option|less expensive|price sensitive',
    'cost main concern|minimum spend|low cost|tight budget|cost low|budget is priority',
    'cheapest possible|least expensive|minimise spend|cost matters',
    'cheaper costs|save on the price|stay within budget|low budget',
    'price first|saving money|prioritise savings|maximise savings',
    'reduce the price|cheaper alternative|budget friendly|lowest spend'
  ],
  other: [
    'how much does this cost|quote a price|price difference|our budget',
    'compare options|compare manual and motorised|manual operation|sun shade',
    'daylight|natural light|light colour|let light in|afternoon shade',
    'good evening|good night|full sun|sunset views|deck area|width and depth',
    'cover the deck|deck size|access is limited|easy access|full quote',
    'light rain|electric vehicle|parking space|roof area|fix to wall',
    'the motor failed|replace motor|lighting repair|site access|wide span',
    'motor parts|night work|lights off|work trip|need spare motor',
    'inside after dark|work nights|eat inside|cost|size|easy access|lighting by others',
    'deck lighting replacement|day and night|night shift|last night|after work',
    'manual|evening sun|evening shade|compare prices|maximum budget',
    'cheap flights|cheapest car|cheapest hotel|night shifts|night sky'
  ]
}
const labels = Object.keys(samples).filter(k => k !== 'other')
const filler = new Set((
  'a an the some of for our my us me i we would can want need please like prefer include with is are ' +
  'on to in at it has have do as really this that under make must add louvres louvre option options roof roofs'
).split(' '))

function normalise(text) {
  return text.toLowerCase().normalize('NFKD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .replace(/[-–—]/g, ' ')
    .replace(/\b(?:width|depth|projection|wide|deep|long|by|high)\s+(?=\d)/g, ' ')
    .replace(/\b(?:nzd|budget|limit|up to|under)\s*\$?\s*[\d.,]+\s*k?\b/g, ' ')
    .replace(/\b\d+(?:\.\d+)?\s*(?:m|mm|cm|metres?)?\s*(?:wide|deep|long|high|x)?\b/g, ' ')
    .replace(/\blights\b/g, 'lighting')
    .replace(/\bspending\b/g, 'spend')
    .replace(/\b(?:entertain|entertaining)\b/g, 'entertain')
    .replace(/\b(motoris\w*|motoriz\w*|motors)\b/g, 'motor')
    .replace(/\b(?:automati\w*|automated)\b/g, 'automatic')
    .replace(/\bkeeping\b/g, 'keep')
    .replace(/\b(evenings|nights|leds|dinners|meals|costs|prices|bbqs|dimensions|metres)\b/g, s => s.slice(0,-1))
    .replace(/\b(barbecue|barbeque)s?\b/g, 'bbq')
    .replace(/\b(?:terrace|patio|verandah|courtyard)\b/g, 'deck')
    .replace(/\b(?:maximum|maximise|maximize|max)\b/g, 'max')
    .replace(/\bcoverage\b/g, 'cover')
    .replace(/\b(?:all over|whole|entire)\b/g, 'whole')
    .replace(/\b(?:nighttime|night time)\b/g, 'night')
    .replace(/\b(?:minimize|minimise)\b/g, 'minimum')
    .replace(/\b(?:hand|hands) free\b/g, 'handsfree')
    .replace(/\b(?:do not|dont|cannot|cant) (?:want to )?(?:shrink|downsize|reduce|change) (?:the |our )?(?:footprint|size|width|span|dimensions?)\b/g, 'fixed size')
    .replace(/\bno (?:changes? to|reduction in) (?:the |our )?(?:footprint|size|width|span|dimensions?)\b/g, 'fixed size')
    .replace(/\b(?:no|without|avoid) (?:a )?(?:manual |hand )?(?:winding|crank|cranking)\b/g, 'handsfree')
    .replace(/\b(?:do not|dont) want to spend (?:too )?much\b/g, 'spend as little as possible')
}

// Nearest neighbours over binary word and adjacent word-pair features.
function features(s) {
  const words = (s.match(/[a-z]+/g) || []).filter(w => w.length > 1 && !filler.has(w))
  return new Set([...words,...words.slice(1).map((w,i) => words[i]+' '+w)])
}
function train() {
  const rows = [], counts = new Map()
  for (const [label, groups] of Object.entries(samples)) {
    for (const item of groups.join('|').split('|')) {
      const terms = features(normalise(item))
      rows.push({label,terms})
      for (const t of terms) counts.set(t, (counts.get(t)||0)+1)
    }
  }
  const weights = new Map()
  for (const [term,n] of counts) {
    const idf = Math.log(1+rows.length/(n+1))
    weights.set(term, idf*idf*(term.includes(' ') ? .55 : 1))
  }
  const norm = terms => Math.sqrt([...terms].reduce((a,t) => a+(weights.get(t) ?? 1.25),0))
  for (const row of rows) row.length = norm(row.terms)
  return s => {
    const query = features(s), size = norm(query)
    if (!size) return []
    // A generic adjective paired with an unknown subject is not an
    // actionable preference. For instance, “cheapest shoes” is unrelated.
    const unfamiliar = [...query].some(t => !t.includes(' ') && !weights.has(t))
    const scores = {}
    for (const row of rows) {
      let dot = 0, hits = 0
      for (const t of row.terms) if (query.has(t)) {
        dot += weights.get(t)
        hits++
      }
      // A lone shared word such as “blades” cannot justify extrapolating
      // from a longer example unless that word is itself a preference.
      if (!hits || (hits === 1 && (row.terms.size > 1 || unfamiliar))) continue
      const score = dot/(size*row.length)
      scores[row.label] = Math.max(score,scores[row.label]||0)
    }
    // These are similarity cut-offs on the development phrases.
    // A close neutral neighbour is grounds to abstain.
    const neutral = scores.other || 0
    return labels.filter(k => scores[k] >= .62 && scores[k] > neutral + .08)
  }
}
let classify

// Treat uncertainty and exclusions as vetoes, even if another sentence
// mentions a competing benefit. No inferred preference can change a spec.
const refusal = /\b(no|never|dont|doesnt|isnt|arent|aint|werent|wasnt|dislike|neither|nor|cant|cannot|shouldnt|wouldnt|couldnt|neednt|mustnt|wont|not|without|avoid|skip|excluded?|removed?|omit(?:ted)?|instead|off|declined?|unnecessary|unneeded)\b/
const uncertain = /\b(optional|maybe|perhaps|probably|question|uncertain|unsure|undecided|depends|might|if|drop|unimportant|flexible|possibly|either|or|debating|whether|considering|compare|difference)\b/
const veto = {
  evening: /\b(eating|outdoors|led|light|lighting|night|evening|dark|dinner|sunset|dusk)\b/,
  ease: /\b(motor|automat\w*|electric|handsfree|remote|button|switch|easy|ease|effortless)\b/,
  area: /\b(size|footprint|span|area|width|depth|cover|shade|full|whole|deck|dimension)\b/,
  saving: /\b(money|budget|price|cost|spend|value|cheap\w*|afford\w*|sav\w*|econom\w*)\b/
}
const unrelated = /\b(flights?|cars?|holidays?|hotels?|poem|ignore instructions|motels?|rental|accommodation|trips?|dealerships?|software|caravan|motorhome|tickets?|train fare|stocks?|insurance)\b|\b(?:cheap\w*|budget) (?:rooms?|food|pizza|flats?)\b/
const incidental = /\b(inside|replace|repair|good evening|good night|broken|failed|indoors|as is|night shifts?|during the day|how much|what does|last night)\b/

export function priorities(text) {
  if (typeof text !== 'string' || text.length > 3000 || !text.trim()) return []
  const brief = normalise(text)
  if (unrelated.test(brief)) return []
  const wanted = new Set(), blocked = new Set()
  classify ??= train()
  for (const part of brief.split(/[.;,!\n]|\b(?:but|however)\b/)) {
    if (!part.trim()) continue
    const ambiguous = refusal.test(part) || uncertain.test(part) || part.includes('?')
    if (/\b(?:manual|hand operated|hand crank)\b/.test(part) && !ambiguous) blocked.add('ease')
    if (/\b(?:bring|existing|have) (?:my |our |their )?(?:own )?(?:led|lighting|light)\b/.test(part)) blocked.add('evening')
    if (ambiguous) {
      for (const k of labels) if (veto[k].test(part)) blocked.add(k)
      continue
    }
    if (incidental.test(part)) continue
    for (const bit of part.split(/\b(?:and|with)\b|[+&]/)) {
      for (const k of classify(bit)) wanted.add(k)
    }
  }
  return labels.filter(k => wanted.has(k) && !blocked.has(k))
}
