import {layout,rib,ski,suggest} from './layout.mjs'
import {sizeField} from './sizing.mjs'
import {craft} from './equipment.mjs'

const mm=n=>Math.ceil(Math.abs(n)*1000-1e-7)+' mm'
function report(a,s){
  const warnings=[]
  if(a.edge< -1e-8)warnings.push(mm(a.edge)+' beyond deck')
  if(a.base)warnings.push('crane base conflict')
  if(a.hatch)warnings.push('hatch conflict')
  const reach=s.reach-a.radius
  return (warnings.join(', ')||'inside deck')+' · centre '+a.radius.toFixed(2)+' m from pivot'+
    (reach< -1e-8?' ('+mm(reach)+' beyond reach)':'')
}

export function planner(s,ui){
  const {note,field,action,update,view}=ui
  const plan=layout(s)
  function apply(changes){update(changes);view('Fit plan')}
  if(plan){
    const result=document.createElement('p')
    result.role='status'
    result.style.cssText='border-left:3px solid '+(plan.clear?'#278275':'#be5434')+';padding:8px 12px;font-weight:500'
    result.textContent=(plan.deck.manual?'Entered dimensions':'Concept only')+' · '+
      (plan.clash?'Tender and jet ski overlap':plan.clear?'Buffered footprints clear':'Deck or fitting conflict')
    document.getElementById('tools').append(result)
    note('Tender · '+report(plan.t,s))
    if(plan.j)note('Jet ski · '+report(plan.j,s))
    if(plan.j)action('Find space for jet ski',()=>{
      const change=suggest(s)
      if(change)return apply(change)
      result.textContent=!plan.t.clear?'Resolve the fixed tender conflict first.':'No position found at 15° intervals on a 50 mm grid. Try manual placement or another size.'
    })
    action('Overhead',()=>view('Fit plan'))
    action('View crane',()=>view('Davit'))
  }
  field('loads','Bow load',['Off','Tender','Both'],loads=>apply({loads,hook:'Parked'}))
  sizeField(s,ui)
  if(s.loads==='Off'){
    note('Choose Both to check a tender and jet ski together. Stern loads stay separate.')
    return
  }
  field('deckSource','Foredeck',['Concept','Measured'],deckSource=>apply({deckSource}))
  if(s.deckSource==='Measured'){
    note('Enter the clear length and widths inside the rails. Exclude the windlass, access routes and fixed fittings. Use a conservative straight taper centred on the boat.')
    field('run','Length · m',[.5,8,.001],run=>apply({run}))
    field('aft','Aft width · m',[.5,s.width,.001],aft=>apply({aft}))
    field('forward','Forward width · m',[.5,s.width,.001],forward=>apply({forward}))
    if(!plan){note('All three dimensions are needed. The check is paused.');return}
  }else note('Illustrative bow · '+plan.deck.run.toFixed(2)+' m long, tapering from '+plan.deck.aft.toFixed(2)+' to '+plan.deck.forward.toFixed(2)+' m. Switch to Measured for your own boat.')
  field('buffer','Buffer per edge · mm',[0,500,1])
  note('Measure centres forward from the aft edge of the usable area and across from the centreline. Starboard is positive. 0° points forward, 90° across. Include the engine and cradle in your overall dimensions.')
  for(const [key,name,item,standard] of [['t','Tender','tender',rib],['j','Jet ski','jet',ski]]){
    if(key==='j'&&!plan.j)continue
    field(item,name,[standard,'Custom'],value=>apply({[item]:value,...(value===standard?{[key+'Length']:craft[value][0],[key+'Width']:craft[value][1]}:{})}))
    for(const [id,label] of [['Length','Length'],['Width','Width']]){
      field(key+id,label+' · m',[.45,6,.001],value=>apply({[key+id]:value,[item]:'Custom'}))
    }
    field(key+'X','Forward · m',[0,8,.001])
    field(key+'Z','Across · m',[-4,4,.001])
    field(key+'Angle','Rotation · °',[0,359,1])
  }
  note('Crane and obstacles')
  field('pivotX','Pivot forward · m',[0,8,.001])
  field('pivotZ','Pivot across · m',[-4,4,.001])
  field('baseRadius','Base radius · m',[.05,.8,.01])
  field('reach','Maximum reach · m',[.5,6,.01])
  field('hook','Winch demo',['Parked','Run'],hook=>{update({hook});view('Davit')})
  field('exclusion','Keep clear',['None','Hatch'])
  if(plan.hatch){
    field('hatchX','Hatch forward · m',[0,8,.001])
    field('hatchZ','Hatch across · m',[-4,4,.001])
    field('hatchLength','Hatch length · m',[.1,4,.001])
    field('hatchWidth','Hatch width · m',[.1,4,.001])
  }
  note('The white outline drives the check. The hull and crane animation are illustrative. Centre distance is a reach comparison only. Confirm actual lifting points, loaded weights, rated capacity at radius, swing path, sightlines, structure and stability with the builder or a naval architect.')
}
