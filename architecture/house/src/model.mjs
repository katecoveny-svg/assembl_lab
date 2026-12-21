import {platformArea,taper} from './platform.mjs'
import {priceRows,boards} from './products.mjs'
export const coastal=s=>s.type==='Coastal house'
// ArchDaily 876886 reports 70 m² INCLUDING the sleeping mezzanine.
// Preserve the measured ratios, then calibrate to the combined floor area.
// These nominal spans yield 59.90 m² downstairs and 10.05 m² above.
export const types={'Coastal house':[14,8,3.15,3.6],'Waiheke Pavilion':[12,7,3.25,2.5],'Waiheke Tent House':[6.7,14.9,7.4,3.45]}
export const presets={'Blue hour':[0,.55,0,.85],Dinner:[1,.85,.45,.9],Fireside:[0,0,.65,1],'Full house':[1,1,1,1],'All off':[0,0,0,0]}
export const tent=s=>s.type==='Waiheke Tent House'
export function house(type){
  const [width,length,height,deck]=types[type]
  return {type,width,length,height,deck,projection:type==='Waiheke Tent House'?2.1:2.05}
}
export const initial=()=>({...house('Waiheke Tent House'),board:'Concept',pendant:'Linear',cove:0,uplights:0,mixer:'Concept',gap:4,extra:0,outdoor:'On',wind:'Breeze',bed:'Mixed natives',terrace:'Clear',rates:{},cladding:'Silvered timber',roof:'FlaxPod',stone:'Basalt',timber:'Oak',frame:'Graphite',fabric:'Ivory wool',time:'Daylight',lights:presets.Dinner,cut:false})
// Redrawn from Chris Tate Architecture's published floor plans and sections
// (ArchDaily 876886). Approximate metres, not a survey. In gable coordinates
// the rear wall is ~2.24 front spans back and ~.33 spans to the right.
// The plan's long construction lines converge beyond the enclosed nook.
export const drift=s=>Math.min(.33*s.width,.165*s.length)
export function wedge(s){
  const {width:w,length:d,height:h,projection:p}=s
  const tail=d/.8,skew=drift(s),axis=z=>-Math.min(z,0)*skew/d
  const heightAt=z=>h*(tail+z)/(tail+p)
  const front=heightAt(0),back=heightAt(-d)
  const edge=z=>[w/2*taper(z,d),0,z]
  const ridge=z=>[0,heightAt(z),z]
  // The tip is a single vertex on each of the folded planes. The
  // zero-width tail does not generate a collapsed quad or a back wall.
  const faces=[[edge(0),ridge(0),edge(-d)],[ridge(0),ridge(-d),edge(-d)],
    [edge(-d),ridge(-d),ridge(-tail)],[edge(0),ridge(0),ridge(p)]]
  const slope=sign=>faces.map(face=>face.map(([x,y,z])=>[axis(z)+sign*x,y,z]))
  const roofArea=[...slope(-1),...slope(1)].reduce((sum,[a,b,c])=>{
    const [x,y,z]=b.map((q,i)=>q-a[i]),[r,t,u]=c.map((q,i)=>q-a[i])
    return sum+Math.hypot(y*u-z*t,z*r-x*u,x*t-y*r)/2
  },0)
  const loftDepth=Math.min(d*.28,3.25)
  const loftWidth=w*taper(-loftDepth,d)*(1-3/heightAt(-loftDepth))
  return {front,back,faces,heightAt,loftDepth,loftWidth,axis,tail,slope,roofArea}
}
export function geometry(s){
  const {width:w,length:d,height:h,deck}=s
  if(tent(s)){
    const g=wedge(s)
    return {...g,deckWidth:w+.48,deck,glazing:w*g.front/2,walls:w*taper(-d,d)*g.back/2,loft:.5*(g.loftWidth+w*(1-3/g.front))*g.loftDepth}
  }
  const run=d+1.5,span=w+1.3
  const glazing=coastal(s)?w*(.52*h+.21*(h-.62)):w*h
  return {run,span,deckWidth:w,deck,glazing,walls:2*(w+d)*h-glazing,loft:0,roofArea:span*run}
}
export function measures(s){
  const g=geometry(s)
  return [['floor','Ground floor','m²',s.length*s.width*(tent(s)?.6:1)],...(g.loft?[['loft','Loft platform','m²',g.loft]]:[]),
    [boards[s.board]?'frameOnly':'deck',boards[s.board]?'Deck excluding boards':'Deck','m²',tent(s)?platformArea(g.deckWidth,g.deck):g.deckWidth*g.deck],...priceRows(s,g.deckWidth),[s.cladding,s.cladding,'m²',g.walls],
    ['glass','Glazed frontage','m²',g.glazing],[s.roof,s.roof,'m²',g.roofArea]]
}
