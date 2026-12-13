import {platformArea,taper} from './platform.mjs'
import {priceRows,boards} from './products.mjs'
export const coastal=s=>s.type==='Coastal house'
export const types={'Coastal house':[14,8,3.15,3.6],'Waiheke Pavilion':[12,7,3.25,2.5],'Waiheke Tent House':[7.6,13,7.9,2.8]}
export const presets={'Blue hour':[0,.55,0,.85],Dinner:[1,.85,.45,.9],Fireside:[0,0,.65,1],'Full house':[1,1,1,1],'All off':[0,0,0,0]}
export const tent=s=>s.type==='Waiheke Tent House'
export function house(type){
  const [width,length,height,deck]=types[type]
  return {type,width,length,height,deck,projection:2.05}
}
export const initial=()=>({...house('Waiheke Tent House'),board:'Concept',pendant:'Linear',cove:0,uplights:0,mixer:'Concept',gap:4,extra:0,outdoor:'On',wind:'Breeze',bed:'Mixed natives',terrace:'Loungers',rates:{},cladding:'Silvered timber',roof:'FlaxPod',stone:'Basalt',timber:'Oak',frame:'Graphite',fabric:'Ivory wool',time:'Daylight',lights:presets.Dinner,cut:false})
// Coordinates inferred from the supplied elevations. The ridge falls to a low
// rear upstand. The projecting tip and the glazed gable are separate sections.
export function wedge(s){
  const {width:w,length:d,height:h,projection:p}=s
  const back=.22,front=back+(h-back)*d/(d+p)
  const heightAt=z=>front+(h-front)*z/p
  const edge=z=>[w/2*taper(z,d),0,z]
  const ridge=z=>[0,heightAt(z),z]
  const faces=[]
  const n=48
  for(let i=0;i<n;i++){
    const a=-d*i/n,b=-d*(i+1)/n
    faces.push([edge(a),ridge(a),edge(b)],[ridge(a),ridge(b),edge(b)])
  }
  faces.push([edge(0),ridge(0),ridge(p)])
  const area=faces.reduce((sum,[a,b,c])=>{
    const [x,y,z]=b.map((q,i)=>q-a[i]),[r,t,u]=c.map((q,i)=>q-a[i])
    return sum+Math.hypot(y*u-z*t,z*r-x*u,x*t-y*r)/2
  },0)
  const loftDepth=Math.min(d*.28,3.12)
  const loftWidth=w*taper(-loftDepth,d)*(1-3/heightAt(-loftDepth))
  return {front,back,faces,heightAt,loftDepth,loftWidth,roofArea:2*area}
}
export function geometry(s){
  const {width:w,length:d,height:h,deck}=s
  if(tent(s)){
    const g=wedge(s)
    return {...g,deckWidth:w+.48,deck,glazing:w*g.front/2,walls:w*taper(-d,d)*g.back/2,loft:g.loftWidth*g.loftDepth}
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
