import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { doesNotMatch } from 'node:assert/strict'

// Check authored UI, including loaders and fallback screens, without restricting
// type choices inside customer artwork or text editors.
const surfaces = [
  "worlds/milford-bioluminescence.html",
  "lab/lab.css",
  "lab/catalogue-home.css",
  "bloom/garden.css",
  "bloom/spring.css",
  "aquarium/reef/reef.css",
  "worlds/ruaumoko/section.css",
  "pursuit/app/creative/media-studio.css",
  "cars/dealer-twin/css/site.css",
  "architecture/ops.css",
  "architecture/house/site.html",
  "architecture/interior-lighting-studio.html",
  "architecture/index.html",
  "cars/dealer-twin/index.html",
  "architecture/js/theme.js",
  "shared/quiet/quiet.css",
  "lab/ui/library.css",
  "lab/ui/assembl-lab.css",
  "auckland/fireworks/index.html",
  "auckland/fireworks/page.css",
  "auckland/fireworks/new-year.css",
  "unseen-bloom-3d.html",
  "agency-home/journey/journey.css"
]
for (const file of surfaces) {
  test(`Sans display type in ${file}`, () => {
    const source = readFileSync(new URL('../../' + file, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    doesNotMatch(source, /Instrument[ +]Serif|family=Spectral\b|--serif\b|(?:font(?:-family)?\s*:)[^;}]*?(?:\bGeorgia\b|\bPalatino\b|Times New Roman|(?<![\w-])(?:ui-)?serif\b)/i)
  })
}
