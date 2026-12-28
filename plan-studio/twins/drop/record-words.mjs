// What a touch says on Nothing made up: what the thing is, whose it is, and how anyone knows. It never says more than the part itself does
// (`source` and `note` in the model): scaled from the drawings, written on them, surveyed, assumed or suggested.
const one=(s,re)=>String(s??'').match(re)
const mm=s=>s.replace(/ × /g,' by ')
const PLANT=/harakeke|kōuka|ponga|hebe|kawakawa|tussock|plant/i
/** `t`: {is, name, cls, kind, source, note, material, past, gone, sky, own} → {name, tag: 'record' | 'ours' | 'out' | 'none', why}. `own`: somebody's own plan, not the example */
export function words(t){
 const n=String(t.name??''),cls=t.cls??'',src=t.source??'',note=t.note??'',mat=t.material??'',rec=(name,why)=>({name,tag:'record',why}),ours=(name,why)=>({name,tag:'ours',why})
 if(t.sky)return t.past?{name:'No sky',tag:'none',why:'Nobody measured the weather, so there isn’t any.'}:ours('The sky','A photograph of another sky. The sun is where it would be at this hour.')
 if(t.gone)return{name:'A tree we left out',tag:'out',why:`The survey has one standing here, ${Math.round(t.gone[2])} metres tall. We took it out for open ground, a view and morning sun on the deck.`}
 if(t.own){const w=yours(t,n,cls,src,mat);if(w)return w}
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
  if(cls==='IfcDoor')return/cedar/.test(src)?rec('The front door','Cedar, as asked for, at the size on the drawings. Its boards and its handle are assumed.'):rec('A door',`Where it goes and its size are scaled from the drawings.${/to confirm/.test(src)?' How it opens is still to confirm.':''}`)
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
 if(n==='kitchen joinery')return ours('Kitchen cupboards','The bench is on the drawings. Its doors, its top and everything in it are our suggestion.')
 if(/^Island/.test(n))return ours('The island','It’s on the drawings as a plain bench. The oak and the stone are our suggestion.')
 if(n==='wardrobe')return ours('A wardrobe','The plan has a wardrobe here. Its doors and shelves are our suggestion.')
 if(/^(shower|toilet|vanity)$/.test(n))return ours(tidy(n),'The plan gives the bathroom. What goes in it is our suggestion.')
 return ours(tidy(n),/assumed/.test(src)?'Assumed.':/not from the plan/i.test(note)?'Our suggestion. It isn’t on the plan.':'Our suggestion.')
}
/** a plan somebody dropped here: a floor plan, read by its lines or by AI. It has the walls and the openings. It has no heights, no roof and no ground */
function yours(t,n,cls,src,mat){
 const rec=(name,why)=>({name,tag:'record',why}),ours=(name,why)=>({name,tag:'ours',why}),how=/^traced/.test(src)?'Traced from your drawing':/^ai\b/.test(src)?'Read from your drawing by AI, to about 150 mm either way':/^written/.test(src)?'Written on your drawing':''
 if(t.kind==='terrain'&&t.is==='ours')return t.past?{name:'Blank paper',tag:'none',why:'Your plan doesn’t say how the land lies, so there isn’t any.'}:ours('The ground','Flat grass, assumed. Your plan doesn’t say how the land lies.')
 if(how){
  if(cls==='IfcWall')return rec(/^partition/.test(n)?'A wall between rooms':'An outside wall',how+'. How high it goes is assumed.')
  if(cls==='IfcWindow')return rec('A window',how+': where it goes and how wide it is. How high it sits is assumed.')
  if(cls==='IfcDoor')return rec('A door',how+': where it goes and how wide it is. How it opens is still to confirm.')
  if(/boards$/.test(n))return rec('The deck',how+'. What it’s made of is assumed.')
  if(/roof/.test(n))return rec('The roof',how+'. The sheet on it is ours.')
 }
 if(t.is==='record')return null
 if(/roof|soffit|fascia|gutter|flashing/.test(n))return ours('The roof','A floor plan doesn’t show the roof, so this one is ours.')
 if(/ceiling/.test(n))return ours('The ceiling','A floor plan doesn’t show how high the ceiling is, so this one is ours.')
 if(/piles$/.test(n))return ours('The piles','Assumed. Your plan doesn’t say what the house stands on.')
 if(/cladding/.test(n))return ours('The cladding','Our suggestion. Your plan doesn’t say.')
 if(n==='kitchen joinery')return ours('The kitchen','Your plan gives the room. Everything in it is our suggestion.')
 if(t.kind==='planting')return ours(tidy(n==='Native planting'||n==='Bush'?'Trees':n==='Ground cover'?'Grass and ferns':n),'Planted by us. It’s not on your plan.')
 return null
}
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s
const NAMES={desk:'A desk',shower:'A shower',vanity:'A vanity',toilet:'A toilet'}
/** a part's own name as a person would say it */
export const tidy=n=>NAMES[n]??cap(n.replace(/_/g,' ').split(/: |, /)[0].trim())
