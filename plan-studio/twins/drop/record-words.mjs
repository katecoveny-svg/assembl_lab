// What a touch says on Nothing made up: what the thing is, whose it is, and how anyone knows. It never says more than the part itself does
// (`source` and `note` in the model): scaled from the drawings, written on them, surveyed, assumed or suggested.
const one=(s,re)=>String(s??'').match(re)
const mm=s=>s.replace(/ × /g,' by ')
const PLANT=/harakeke|kōuka|ponga|hebe|kawakawa|tussock|plant/i
/** `t`: {is, name, cls, kind, source, note, material, past, gone, sky} → {name, tag: 'record' | 'ours' | 'out', why} */
export function words(t){
 const n=String(t.name??''),cls=t.cls??'',src=t.source??'',note=t.note??'',mat=t.material??'',rec=(name,why)=>({name,tag:'record',why}),ours=(name,why)=>({name,tag:'ours',why})
 if(t.sky)return t.past?rec('No sky','Nobody measured the weather, so there isn’t any.'):ours('The sky','A photograph of another sky. The sun is where it would be at this hour.')
 if(t.gone)return{name:'A tree we left out',tag:'out',why:`The survey has one standing here, ${Math.round(t.gone[2])} metres tall. We took it out to make room for the house and its view.`}
 if(t.is==='record'){
  if(t.kind==='terrain')return rec('The ground',t.past?'Measured from the air, with a height for every metre. Each line is a metre further up the hill.':'Measured from the air, with a height for every metre. The grass on it is ours.')
  if(t.kind==='boundary')return rec('The boundary','The legal edge of the section, from Land Information New Zealand.')
  const kept=one(n,/^(Kānuka|Pōhutukawa), kept/);if(kept){const m=one(note,/([\d.]+) m height and ([\d.]+) m spread/);return rec('A tree',`${m?`The survey has it here, ${m[1]} metres tall and ${m[2]} across.`:'The survey has it here.'} That it’s a ${kept[1].toLowerCase()} is our guess, and every leaf is ours.`)}
  if(t.kind==='planting')return rec('A tree','The survey found the top of a tree here. Where it is, how tall and how wide are on record. What kind it is, and every leaf, is ours.')
  if(t.kind==='drawn')return rec(n,'Where it goes and how long it is are scaled from the drawings. Its height is assumed.')
  if(/car bay/i.test(n))return rec('The car bay','Its outline is on the site sheet, which takes it from an earlier consent and hasn’t checked it.')
  if(t.kind==='retaining'||/retaining/i.test(n))return rec('The retaining wall','The site sheet shows it as indicative. Its height is from the drawing.')
  if(/landing/i.test(n)&&cls==='IfcSlab')return rec('A landing','Where it goes is scaled from the site sheet. How high it sits is assumed.')
  if(cls==='IfcStair'){const m=one(note,/(\d+) risers of (\d+) mm/);return rec('The stairs',`${m?`${m[1]} steps of ${m[2]} mm, placed`:'Placed'} from the layout plan. The flights are simplified.`)}
  if(cls==='IfcWindow')return rec('A window',`Where it goes and its size are scaled from the drawings.${/to confirm/.test(src)?' It reads as fixed glass, which is still to confirm.':''}`)
  if(cls==='IfcDoor')return/cedar/.test(src)?rec('The front door','Cedar, as the owner asked, at the size on the drawings. Its boards and its handle are ours.'):rec('A door',`Where it goes and its size are scaled from the drawings.${/to confirm/.test(src)?' How it opens is still to confirm.':''}`)
  if(cls==='IfcPile')return rec('The piles','The drawings stand the house on timber piles.')
  if(/roof/.test(n))return rec('The roof','Its pitch and its overhangs are scaled from the elevations. The shape of the sheet is ours.')
  if(/ceiling/.test(n))return rec('The ceiling','It follows the roof, scaled from the drawings.'+(t.past?'':' The colour is ours.'))
  if(/cladding/i.test(n)&&cls==='IfcCovering')return rec('The cladding',`The drawings say ${mat}. Its exact profile is still to confirm.`)
  if(/boards$/.test(n)){const m=one(mat,/^(.+?) (\d+ × \d+), (\d+) mm gaps/);return rec('The deck',m?`Written on the drawings: ${m[1]}, ${mm(m[2])} mm, with ${m[3]} mm gaps.`:'Written on the drawings.')}
  if(cls==='IfcRailing')return rec('The balustrade','Its line is scaled from the drawings.')
  if(cls==='IfcWall')return rec(/^partition/.test(n)?'A wall between rooms':'An outside wall','Where it goes, how long and how thick it is are scaled from the drawings.'+(t.past?'':' The paint is ours.'))
  return rec(tidy(n),/survey|LINZ/i.test(src)?'From the survey.':/written/.test(src)?'Written on the drawings.':'Scaled from the drawings.')
 }
 const size=one(mat,/(\d+ × \d+)(?: at (\d+) centres)?/)
 if(/joists$/.test(n))return ours(/deck/.test(n)?'Deck joists':'Floor joists',`Assumed: ${mm(size[1])} mm, one every ${size[2]} mm. Something has to hold the floor up.`)
 if(/bearers$/.test(n))return ours(/deck/.test(n)?'Deck bearers':'Floor bearers',`Assumed: ${mm(size[1])} mm. Something has to hold the joists up.`)
 if(/downpipe/.test(n))return ours('Downpipes','Assumed. The rain has to go somewhere.')
 if(/fascia|gutter|flashing/.test(n))return ours('Gutters and flashings','Assumed. The rain has to go somewhere.')
 if(/ribs/.test(n))return ours('Ribs in the cladding','The drawings say metal cladding. The size of its ribs is assumed until the profile is confirmed.')
 if(cls==='IfcRailing')return ours('The stair balustrade','Glass, as the owner asked. The drawings show rails here, so this one counts as ours.')
 if(/downlights/i.test(n))return ours('Downlights','Our suggestion. How many and where are only indicative.')
 if(/uplights/i.test(n))return ours('Deck lights','Our suggestion. How many and where are only indicative.')
 if(/tree ferns/i.test(n)&&/survey/.test(note))return ours('Tree ferns','Usual under bush like this, but a survey from the air only sees the treetops.')
 if(/ground cover/i.test(n))return ours('Grass and ferns','Ours. Nobody surveyed what grows down here.')
 if(/^floor_/.test(n))return ours('The floor',`${cap(mat.split(/ on | tile/)[0]||'This finish')}${/tile/.test(mat)?' tile':''}, our suggestion.`)
 if(/skirtings|square stops/i.test(n))return ours(/skirt/i.test(n)?'Skirting':'Ceiling trim','Our suggestion.')
 if(PLANT.test(n)&&(t.kind==='planting'||/plant/i.test(n)))return ours(n==='Potted plant'?'A pot plant':n,/indoor|styling/i.test(note)||n==='Potted plant'?'Our suggestion.':'We planted it. It isn’t on the plan or in the survey.')
 return ours(tidy(n),/assumed/.test(src)?'Assumed.':'Our suggestion. It isn’t on the plan.')
}
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s
const NAMES={'kitchen joinery':'Kitchen cupboards',wardrobe:'A wardrobe',desk:'A desk',shower:'A shower',vanity:'A vanity',toilet:'A toilet'}
/** a part's own name as a person would say it */
export const tidy=n=>NAMES[n]??cap(n.replace(/_/g,' ').split(/: |, /)[0].trim())
