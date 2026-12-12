import {specifyPanel,productLink} from './products.mjs'
import {run} from '../../../shared/design/studio.mjs'
import {createHouse,views} from './scene.mjs'
import {initial,types,house,measures,presets,tent,coastal,geometry} from './model.mjs'

function panel(tab,s,{field,action,note,update,view}){
  if(tab==='Specify')return specifyPanel(s,geometry(s).deckWidth,{field,note,action,update,view})
  if(tab==='House'){
    field('type','House',Object.keys(types),type=>update({...house(type),cut:false,...(type==='Coastal house'?{cladding:'Charred timber'}:{})}))
    field('width','Width · m',[coastal(s)?12:7.6,16,.1])
    field('length','Length · m',[7,13,.1])
    field('height',tent(s)?'Ridge · m':'Wall · m',tent(s)?[7,10,.1]:[2.7,4,.05])
    field('deck','Deck depth · m',[1,6,.1])
    field('wind','Wind',['Still','Breeze','Gusts'])
    if(coastal(s)){
      field('bed','Planting',['Mixed natives','Daisies','Flax','Clear'])
      field('terrace','Deck setting',['Loungers','Bench','Clear'])
      if(s.deck<2.3)note('Deck furniture is hidden below 2.3 m depth.')
    }
    if(tent(s))field('projection','Ridge overhang · m',[.6,2.8,.05])
    action(s.cut?'Restore shell':'Cut away roof',()=>update({cut:!s.cut}))
    if(tent(s))note('Layout inferred from photographs and sections. Room and furniture dimensions are illustrative.')
    note('Illustrative dimensions. The schedule measures the complete shell even in cutaway.')
  }else if(tab==='Light'){
    field('time','Sky',['Daylight','Golden hour','Dusk'])
    for(const [name,values] of Object.entries(presets))action(name,()=>{update({lights:values,time:'Dusk'});view('Living')})
    const zones=tent(s)?['Kitchen','Loft','Living','Stair']:['Island','Joinery','Reading','Hearth']
    zones.forEach((zone,i)=>{
      fieldProxy(zone,i)
    })
    function fieldProxy(zone,i){
      const label=document.createElement('label')
      const slider=document.createElement('input')
      const text=document.createTextNode(zone+' '+Math.round(100*s.lights[i])+'%')
      slider.type='range'
      slider.value=s.lights[i]*100
      slider.oninput=()=>text.nodeValue=zone+' '+slider.value+'%'
      slider.onchange=()=>{
        const lights=s.lights.slice()
        lights[i]=+slider.value/100
        update({lights})
        document.querySelectorAll('#tools input')[i].focus({preventScroll:true})
      }
      label.append(text,slider)
      document.getElementById('tools').append(label)
    }
    note('Simulated lighting. The sliders set relative brightness.')
  }else{
    field('cladding','Cladding',['Silvered timber','Charred timber','Cedar'])
    field('roof','Roof',['FlaxPod','Pale zinc'])
    field('frame','Joinery',['Graphite','Chalk'])
    field('timber','Floor and kitchen',['Oak','Walnut'])
    field('stone','Island',['Travertine','Basalt','Marble'])
    field('fabric','Upholstery',['Ivory wool','Sage linen'])
  }
}
// Review links select existing modes without changing the default hero.
const query=new URLSearchParams(location.search)
const selected=views.find(name=>name.toLowerCase()===query.get('view')?.toLowerCase())
const order=selected?[selected,...views.filter(name=>name!==selected)]:views
function opening(){
  const state=initial()
  if(query.get('house')==='coastal')Object.assign(state,house('Coastal house'),{cladding:'Charred timber'})
  if(query.get('house')==='pavilion')Object.assign(state,house('Waiheke Pavilion'))
  if(query.get('time')==='dusk')state.time='Dusk'
  return productLink(state,query)
}
await run({initial:opening,draw:createHouse(),panel,views:order,measures,cta:'Edit house',tabs:query.has('mixer')||query.has('board')?['Specify','House','Finishes','Light','Costs']:['House','Finishes','Specify','Light','Costs']})
