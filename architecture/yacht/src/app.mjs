import {run} from '../../../shared/design/studio.mjs'
import {createYacht,views} from './scene.mjs'
import {initial,measures,locations} from './model.mjs'

const locationPicker=document.getElementById('location')
for(const where of locations)locationPicker.add(new Option(where))
const drawYacht=createYacht()
function draw(s,kit){
  locationPicker.value=s.location
  document.getElementById('place').textContent=s.location===locations[0]?'Pēwhairangi · off Urupukapuka Island':'Waitematā Harbour · towards Rangitoto'
  return drawYacht(s,kit)
}
function panel(tab,s,{field,action,note,update,view}){
  locationPicker.onchange=()=>update({location:locationPicker.value})
  if(tab==='Yacht'){
    note('Switch location above the water without changing your yacht. Light and sea states are simulated.')
    field('style','Superstructure',['Sport cruiser','Open express','Flybridge'],style=>{
      update({style,cut:false})
      view('Exterior')
    })
    field('hull','Gelcoat',['Titanium','Midnight','Porcelain','Harbour blue','Graphite','Sea mist','Kauri bronze','Deep jade','Pacific pearl'])
    field('stripe','Boot stripe',['Champagne','Ink','Silver','Copper'])
    field('deck','Deck',['Teak','Silvered teak'])
    field('light','Light',['Afternoon','Sunset','Blue hour'])
    field('sea','Water',['Calm','Breeze','Chop'])
    const market=document.createElement('a')
    market.href='https://www.alexandermarinenz.co.nz/boats/2016-Elite-Marine-20m-MidPilothouseSkylounge-Motor-Yacht/'
    market.target='_blank'
    market.rel='noopener noreferrer'
    market.textContent='2016 Elite Marine 20 m · Alexander Marine ↗'
    document.getElementById('tools').append(market)
    note('Separate brokerage listing · NZ$2,750,000 asking · 13 Dec 2026. Confirm GST and availability. This configurator concept requires a builder quote.')
    field('fenders','Wilco Mega fenders',[0,12,1],fenders=>update({fenders,rates:{...s.rates,fender:s.rates.fender??277.39}},false))
    note('Optional supply · 35 × 110 cm · NZ$319 each incl GST at standard retail. Confirm fit with dealer.')
    const source=document.createElement('a')
    source.href='https://www.smartmarine.co.nz/products/category/196/fenders-portable'
    source.target='_blank'
    source.rel='noopener noreferrer'
    source.textContent='Smart Marine · 8037291 · 13 Dec 2026 ↗'
    document.getElementById('tools').append(source)
    action(s.open?'Fold terraces':'Open terraces',()=>{update({open:!s.open});view('Stern')})
  }else if(tab==='Interior'){
    field('fabric','Squabs',['Oyster','Saddle','Sage','Marine'])
    field('trim','Joinery',['Walnut','Oak'])
    field('glass','Glazing',['Smoke','Azure'])
    if(s.style!=='Open express')action(s.cut?'Replace roof':'Lift roof',()=>{update({cut:!s.cut});view(s.cut?'Exterior':'Above')})
    action('Enter saloon',()=>view('Saloon'))
  }else{
    field('length','Hull length · m',[19,23,.1])
    field('width','Beam · m',[5.2,6.4,.1])
    field('draft','Draught · m',[1,2,.05])
    note('Concept dimensions. Deck area includes the cabin footprint. The finish schedule covers the sides above water and upper transom.')
    note('Water is simulated. This study does not assess stability or performance.')
  }
}
const requested=new URLSearchParams(location.search).get('view')?.toLowerCase()
const first=views.find(name=>name.toLowerCase()===requested)
const order=first?[first,...views.filter(v=>v!==first)]:views
const place=new URLSearchParams(location.search).get('location')
await run({initial:()=>initial(place),draw,panel,views:order,measures,cta:'Edit yacht',tabs:['Yacht','Interior','Dimensions','Costs']})
