// Prices always come from the configurator. A brief supplies measurements,
// selections and a spending limit only. Keep omitted fields absent.
import {bounds as limits} from './estimate.mjs?v=deck1'

const labels = {
  width: 'Width', depth: 'Projection', angle: 'Blade opening', finish: 'Finish',
  motor: 'Motor', light: 'Lighting', budget: 'Supply budget',
  site: 'Site or suburb', fixing: 'Fixing method', access: 'Site access'
}
const notes = {site: 80, fixing: 120, access: 120}
const maxBudget = 99999999
const blank = /^(?:unknown|unsure|undecided|not sure|not (?:yet )?(?:known|confirmed|specified|decided)|to be (?:advised|decided|confirmed)|tbc|tbd|n\/?a|none|[?–-]+)$/i
const unclear = note => blank.test(note.replace(/^(?:site )?(?:access|fixing|location|suburb)(?: is)?\s*[:=]?\s*/i,'')) ||
  /^(?:(?:site )?access|no (?:access|site|fixing) details(?: yet)?|not sure (?:about|of) .+)$/i.test(note)
const clean = text => typeof text === 'string' ? text.slice(0, 5000).normalize('NFC').replace(/[ \t]+/g,' ').trim() : ''
const negation = /\b(?:no|not|without|omit|skip|exclude|remove|avoid|instead of|rather than|don['’]t|do not)\b/i
const words = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ')
const digit = new RegExp('\\b(' + words.join('|') + ')\\b', 'gi')
function numbers(text) {
  return text.toLowerCase()
    .replace(/[×✕⨉*]/g,'x').replace(/[−–—]/g,'-')
    .replace(/(\d)[ ,](?=\d{3}(?!\d))/g,'$1')
    .replace(digit, w => words.indexOf(w))
    .replace(/(\d+) point (\d)\b/g,'$1.$2')
    .replace(/(\d)[ -]*(milli|centi)?met(?:re|er)s?\b/g, (_,n,u) => n+(u?u[0]:'')+'m')
    .replace(/(\d)\s*-\s*(mm|cm|m)\b/g,'$1$2')
}
const amount = '(-?\\d+(?:\\.\\d+)?)\\s*(mm|cm|m)?'
const axis = '(width|wide|span|across|projection|projecting|depth|deep|out)'
const pair = new RegExp('(?<![\\d.$-])'+amount+'\\s*'+axis+'?\\s*(?:x|by)\\s*'+amount+'\\s*'+axis+'?(?![a-z0-9])', 'g')
const before = new RegExp('\\b'+axis+'(?: of| is)?\\s*[:=]?\\s*'+amount+'(?![a-z0-9])','g')
const after = new RegExp('(?<![\\d.$-])'+amount+'\\s*(?:(?:in|of) )?'+axis+'\\b','g')
const dimension = word => word && (/^w|across|span/.test(word) ? 'width' : 'depth')
const unrelated = /\b(?:gate|driveway|path|access|stairs?|pool|window|door|table|shed|truck)\b/
const unsupported = /^\s*(?:ft\b|feet\b|foot\b|inches\b|['"′″])/
function dimensions(text, put, warn) {
  if (/\d\s*(?:ft\b|feet\b|inches\b|['"′″])/.test(text)) warn('Please give roof dimensions in metres or millimetres.')
  function record(key, n, unit) {
    const metres = +n / (unit === 'mm' ? 1000 : unit === 'cm' ? 100 : 1)
    if (!unit && +n >= 1000) {
      warn('I read the large dimensions as millimetres. Please check them.')
      put(key, +n / 1000)
    } else put(key, metres)
  }
  const remainder = text.replace(pair, (match, a, u, labelA, b, v, labelB, i) => {
    const prefix = text.slice(0,i).split(/[,;\n.]|\band\b/).pop().trim()
    const suffix = text.slice(i+match.length)
    if (unrelated.test(prefix.slice(-15)) || unrelated.test(suffix.trim().split(/\s/)[0])) return ' '
    if (unsupported.test(suffix) || (labelA && labelB && dimension(labelA) === dimension(labelB))) {
      warn('Please give the roof width and projection in metres or millimetres.')
      return ' '
    }
    const reversed = dimension(labelA) === 'depth' || dimension(labelB) === 'width' ||
      (!labelA && !labelB && /\b(?:depth|projection)\s*[:=]?$/.test(prefix))
    record(reversed ? 'depth' : 'width', a, u || v)
    record(reversed ? 'width' : 'depth', b, v || u)
    return ' '
  })
  // Consume the prefix form first so “width 5m depth 3m” can't also
  // yield a second projection of 5m from the middle of the phrase.
  function labelled(m, axisName, n, u, i, whole) {
    const lead = whole.slice(0,i).split(/[,;\n.]|\band\b/).pop()
    const tail = whole.slice(i+m.length)
    if (unrelated.test(lead.slice(-24)) || unrelated.test(tail.trim().split(/\s/)[0])) return ' '
    if (unsupported.test(tail)) warn('Please give roof dimensions in metres or millimetres.')
    else record(dimension(axisName), n, u)
    return ' '
  }
  remainder.replace(before,labelled).replace(after,(m,n,u,name,i,whole)=>labelled(m,name,n,u,i,whole))
}

function spending(text, put, warn) {
  const named = /\b(?:budget|spend|allowance|cap|ceiling|maximum|limit|under|up to|max)\b(?:\s*(?:is|around|of|about|roughly|approximately|at|for supply|for the roof|up to|[:=~]))*$/
  const amounts = /(?<![\w.])((?:nz\s*\$|nzd\s*\$?|\$)\s*)?(-?\d+(?:\.\d+)?)\s*(k|thousand|grand)?(?:\s*(nzd|dollars?))?(?![a-z0-9°])/g
  const options = []
  for (const m of text.matchAll(amounts)) {
    const lead = text.slice(0,m.index).split(/[,;\n.]|\band\b/).pop().trim()
    const tail = text.slice(m.index+m[0].length).trim()
    const explicit = named.test(lead.slice(-40)) || /^(?:supply budget|budget|max|maximum|limit|cap)\b/.test(tail)
    if (!m[1] && !m[3] && !m[4] && !explicit) continue
    if (/\b(?:usd|aud|us|au|eur|gbp|a)\s*\$$|\b(?:usd|aud|eur|gbp)$|[€£]$/.test(lead) || /^(?:usd|aud|eur|gbp)\b/.test(tail)) {
      warn('Please confirm the budget in NZ dollars.')
      continue
    }
    if (/^(?:per\b|\/|(?:for\s+)?(?:installation|install\b|delivery|labour|deposit)|extra\b|saved\b)/.test(tail)) continue
    if (!explicit && /\b(?:costs?|price|quote|deposit|delivery|install(?:ation)?|discount|saving|extra|rate|per)\b/.test(lead)) continue
    if (!m[1] && !m[3] && !m[4] && /^(?:x|by|m|mm|cm|degrees?|months?|days?|weeks?|people)\b/.test(tail)) continue
    if (!m[1] && !m[4] && m[3] === 'k' && +m[2] > 1000) continue
    if (/^(?:million|m\b|,\d|\.\d|[–-]|to\s+(?:\$|\d))/.test(tail)) {
      warn('Please give one positive supply budget in whole NZ dollars.')
      return
    }
    const value = +m[2] * (m[3] ? 1000 : 1)
    if (!Number.isSafeInteger(value) || value <= 0 || value > maxBudget || /-$/.test(lead)) {
      warn('Please give a whole-dollar budget from NZ$1 to NZ$99,999,999.')
      return
    }
    options.push({value, explicit})
  }
  const hasNamed = options.some(o=>o.explicit)
  for (const o of options) if (!hasNamed || o.explicit) put('budget',o.value)
}

function preferences(text, put, warn) {
  const choices = /\b(bronze|carbon|chalk|manual(?:ly)?|hand[- ](?:operated|cranked)|motor(?:s|i[sz]ed)?|electric(?:ally)? operated|(?:powered|electric|automatic) (?=blades?|louvres?|roof)|leds?(?: strip)?(?: lights?| lighting)?|lighting|lights|strip lights?|light strip)\b/g
  for (const phrase of text.split(/[.,;!?\n]|\b(?:but|except|however)\b/)) {
    for (const m of phrase.matchAll(choices)) {
      const lead = phrase.slice(0,m.index).split(/\b(?:with|plus|and (?:include|want|add|need|prefer))\b/).pop()
      const tail = phrase.slice(m.index+m[0].length)
      const off = negation.test(lead) || /^\s*(?:[:=]\s*no\b|no\s*$|[:=]?\s*(?:off|not (?:needed|required|wanted))\b)/.test(tail)
      const item = m[0]
      if (/\b(?:maybe|might|may|possibly|optional|considering|undecided)\b/.test(lead) || /^\s+(?:is )?optional\b/.test(tail)) {
        warn('Please confirm any optional finishes, motor or lighting.')
        continue
      }
      if (/^(?:bronze|carbon|chalk)$/.test(item)) {
        if (!off) put('finish',item[0].toUpperCase()+item.slice(1))
      } else if (/^(?:hand|manual)/.test(item)) {
        if (!off) put('motor',false)
      } else if (/^(?:motor|electric|powered|automatic)/.test(item)) put('motor',!off)
      else put('light',!off)
    }
  }
  for (const m of text.matchAll(/(-?\d+(?:\.\d+)?)\s*-?\s*(?:°|degrees?\b)/g)) {
    const pre = text.slice(0,m.index).split(/[,;\n.]|\band\b/).pop()
    if (!/\b(?:sun|solar|elevation|slope|pitch|temperature)\b/.test(pre) && !/^\s*(sun|solar|slope|pitch|temperature)\b/.test(text.slice(m.index+m[0].length))) put('angle',+m[1])
  }
  for (const m of text.matchAll(/\b(?:blade angle|blade opening|blades open|blade tilt|louvres open|angle)\s*(?:at |of |to |[:=]\s*)?(-?\d+(?:\.\d+)?)(?![\d%]|\.\d)/g)) {
    if (!/\b(?:sun|solar)\s*$/.test(text.slice(0,m.index))) put('angle',+m[1])
  }
}

const nzCity = /^(?:auckland|tauranga|rotorua|hamilton|wellington|christchurch|queenstown|wānaka|wanaka|dunedin|napier|nelson|waiheke|whangārei|whangarei|palmerston north|taupō|taupo|new plymouth|lower hutt|invercargill|havelock north)$/i
function siteNotes(text, put) {
  for (let part of text.split(/[,;!?\n]|\.(?!\d)|\s+and\s+(?=(?:access|fixing|mount|installation|site|budget)\b)/i)) {
    part = part.trim()
    if (nzCity.test(part)) put('site',part)
    const site = part.match(/\b(?:suburb|location|site(?: location)?)\s*(?:is (?:in |at )?|[:=]\s*)(.+)/i)
    const place = site || part.match(/\b(?:in|near|at|close to|based in|located in)\s+([\p{L}][\p{L}'’\- ]{1,80})/iu)
    if (place) {
      const name = place[1].split(/\s+(?:with|without|and|but|for|a|we|on|budget|under|access|to|please|roof|deck|pergola)\b/i)[0].trim()
      if (name && name.split(/\s/).length<=5 && !blank.test(name) &&
          !/^(?:a|the|my|our|this|any|your|bronze|chalk|carbon|white|black|charcoal|manual|motor|motorised|leds?|lights?|shade|summer|winter|deck|place|front|back|access|width|depth)\b/i.test(name) &&
          (site || /^\p{Lu}/u.test(name) || nzCity.test(name))) put('site',name)
    }
    const attachment = part.match(/\b(?:fix(?:ing|ed)|mount(?:ing|ed))\s*[:=]\s*(.+)/i) ||
      part.match(/\b((?:free[- ]?standing|stand[- ]?alone|wall[- ](?:mounted|fixed)|(?:post|house|fascia|roof|deck|fence)[- ]mounted)\b|(?:attach(?:ed)?|fix(?:ed)?|mount(?:ed)?|bolt(?:ed)?|anchor(?:ed)?) (?:to|into|onto|on) [^,;]{1,72})/i)
    if (attachment && !negation.test(part.slice(0,attachment.index)) && !blank.test(attachment[1])) put('fixing',attachment[1])
    const entry = part.match(/\b((?:(?:limited|clear|restricted|narrow|easy|no|flat|level|rear|side|gate|vehicle|pedestrian|truck|site) ){0,4}access\b.*|(?:via|through) (?:the |a )?[^,;]{0,32}(?:gate|stairs|driveway)\b.*)/i)
    if (entry && !unclear(entry[1])) put('access',entry[1])
  }
}

export function parseBrief(text) {
  const raw = clean(text), normal = numbers(raw)
  const values = {}, warnings = new Set(), uncertain = new Set()
  const warn = message => warnings.add(message)
  function put(key,value) {
    if (uncertain.has(key)) return
    const range = limits[key]
    if (range && !(value >= range[0] && value <= range[1])) {
      warn('Please check '+labels[key].toLowerCase()+'. This study supports '+range.join('–')+(key === 'angle' ? '°.' : ' m.'))
    } else if (key === 'angle' && !Number.isInteger(value)) {
      warn('Please give the blade opening in whole degrees.')
    } else if (range && +value.toFixed(3) !== value) {
      warn('Please give the '+labels[key].toLowerCase()+' to the nearest millimetre.')
    } else if (key in notes && value.length > notes[key]) {
      warn('Please shorten the '+labels[key].toLowerCase()+' note.')
    } else if (key in values && values[key] !== value) {
      warn('Please confirm one value for '+labels[key].toLowerCase()+'.')
    } else {
      values[key] = value
      return
    }
    delete values[key]
    uncertain.add(key)
  }
  dimensions(normal,put,warn)
  spending(normal,put,warn)
  preferences(normal,put,warn)
  siteNotes(raw,put)
  return {values, warnings:[...warnings]}
}

// An on-device model can identify additional site notes in natural language.
// Copy only verbatim excerpts. Measurements, prices and product settings
// never originate from generated text.
export function normalizeAI(object, text) {
  const result = parseBrief(text)
  const ai = object?.values ?? object
  if (!ai || typeof ai !== 'object' || Array.isArray(ai)) return result
  const raw = clean(text)
  for (const [key,max] of Object.entries(notes)) {
    const value = clean(ai[key])
    if (key in result.values || value.length < 2 || value.length > max ||
        unclear(value) || !/\p{L}/u.test(value) || /[<>\n@$]|\b(?:budget|unknown|tbc|unsure)\b/i.test(value) ||
        !raw.includes(value)) continue
    result.values[key] = value
  }
  return result
}

export function missingDetails(config = {}) {
  const keys = ['width','depth','budget','site','fixing','access']
  return keys.filter(key => {
    const value = config?.[key]
    if (key in notes) return !clean(value) || unclear(clean(value))
    if (key === 'budget') return !Number.isSafeInteger(+value) || +value <= 0 || +value > maxBudget
    const [min,max] = limits[key]
    return !(+value >= min && +value <= max)
  }).map(key=>labels[key])
}
