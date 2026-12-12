import {run} from '../../../shared/design/studio.mjs'
import {createYacht,views} from './scene.mjs'
import {initial,measures} from './model.mjs'

function panel(tab,s,{field,action,note,update,view}){
  if(tab==='Yacht'){
    note('Aotearoa 64 · sport cruiser concept')
    field('hull','Gelcoat',['Titanium','Midnight','Porcelain','Harbour blue','Graphite','Sea mist'])
    field('stripe','Boot stripe',['Champagne','Ink','Silver','Copper'])
    field('deck','Deck',['Teak','Silvered teak'])
    field('light','Light',['Afternoon','Sunset','Blue hour'])
    field('sea','Water',['Calm','Breeze','Chop'])
    action(s.open?'Fold terraces':'Open terraces',()=>{update({open:!s.open});view('Stern')})
  }else if(tab==='Interior'){
    field('fabric','Squabs',['Oyster','Saddle','Sage','Marine'])
    field('trim','Joinery',['Walnut','Oak'])
    field('glass','Glazing',['Smoke','Azure'])
    action(s.cut?'Replace roof':'Lift roof',()=>{update({cut:!s.cut});view(s.cut?'Exterior':'Above')})
    action('Enter saloon',()=>view('Saloon'))
  }else{
    field('length','Hull length · m',[19,23,.1])
    field('width','Beam · m',[5.2,6.4,.1])
    field('draft','Draught · m',[1,2,.05])
    note('Concept dimensions. Deck area includes the cabin footprint. The finish schedule covers the sides above water and upper transom.')
    note('Water is simulated. This study does not assess stability or performance.')
  }
}
await run({initial,draw:createYacht(),panel,views,measures,cta:'Edit yacht',tabs:['Yacht','Interior','Dimensions','Costs']})
