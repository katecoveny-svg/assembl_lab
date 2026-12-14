import {products,lights,selection} from '../shared/coastal.mjs'

// An optional, local record of one prototype session. It contains no address,
// model, dimensions, notes, version token, install ID, referrer or user agent.
// A configured draft is not a lead. Receipt and qualification need a person.
const steps=['controls','first-draw','inspection','finish','light','delivery','delivery-drawn',
  'path-played','shortlisted','saved','copied','prepared-brief','schedule','copied-brief',
  'saved-brief','artwork-ready','image-saved','caption-saved','copy-brief-saved','clip-ready','clip-saved',
  'compared','comparison-applied','print-ready','print-saved']
function duration(seconds){
  return typeof seconds==='number'&&Number.isFinite(seconds)&&seconds>=0?Math.round(seconds*1000)/1000:null
}
export function timingReport(s,view,metric,renders,clips=[]){
  const lines=selection(s)
  const milestones=Object.fromEntries(steps.flatMap(k=>{
    const value=duration(metric[k]);return value===null?[]:[[k,value]]
  }))
  return {
    format:'assembl.coastal.trial.1',
    example:true,
    view:view==='webgl'?'3D':view==='stills'?'Reference':'Starting',
    productLines:lines.length,units:lines.reduce((a,p)=>a+p.qty,0),
    prepared:milestones['prepared-brief']!=null,
    savedBrief:milestones['saved-brief']!=null||milestones['copied-brief']!=null,
    secondsSinceControlsOpened:milestones,
    artworkSeconds:renders.map(duration).filter(v=>v!==null),
    clipSeconds:clips.map(duration).filter(v=>v!==null),
    received:null,qualified:null,productionMinutes:null
  }
}

// Use a strict list of fields for the creative hand-off. No notes, contact
// data, measurements, share parameters or inferred claims belong here.
export function campaignBrief(s){
  const i=s.selected,f=s['f'+i],item=products[i]
  const [finish]=item.options[f]
  return [
    'Coastal House / copy brief for review',
    'Illustrative concept by assembl. No supplier has approved this product.',
    '',
    'Draft two alternatives for a New Zealand audience. Write one product-card line under 20 words and a social caption under 50 words. Invite readers to try the finish in the room.',
    '',
    'Use only the following example details.',
    item.id+'-'+(f+1)+' · '+item.name+' · '+finish,
    item.size+' · '+lights[s.light]+' light',
    item.detail,
    '',
    'Identify this as an illustrative design study in both drafts. Use New Zealand English. Retain the exact finish and product name. Mention the need for a physical sample before specifying a colour.',
    'Do not imply endorsement, availability, price, origin, measured colour accuracy, guaranteed fit or delivery. Ask for missing information instead of guessing.',
    'Flag any claims that need supplier approval. Keep this material private until a human has checked the copy, image rights and product data.'
  ].join('\n')
}
