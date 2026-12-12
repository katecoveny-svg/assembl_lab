export const types={'Waiheke Pavilion':[12,7,3.25,2.5],'Waiheke Tent House':[7.6,10.8,7.9,5.2]}
export const presets={'Blue hour':[0,.55,0,.85],Dinner:[1,.85,.45,.9],Fireside:[0,0,.65,1],'Full house':[1,1,1,1],'All off':[0,0,0,0]}
export const tent=s=>s.type==='Waiheke Tent House'
export function house(type){
  const [width,length,height,deck]=types[type]
  return {type,width,length,height,deck}
}
export const initial=()=>({...house('Waiheke Tent House'),rates:{},cladding:'Silvered timber',roof:'FlaxPod',stone:'Travertine',timber:'Oak',frame:'Graphite',fabric:'Ivory wool',time:'Daylight',lights:presets.Dinner,cut:false})
export function geometry(s){
  const {width:w,length:d,height:h,deck}=s
  const a=tent(s),over=a?0:.65
  return {run:d+1.5,span:a?Math.hypot(w/2,h):w+2*over,deckWidth:w+(a?1.2:0),deck,
    glazing:a?w*h/2:w*h,walls:a?w*h/2:(w+2*d)*h,
    loft:a?w*(1-3/h)*(d*.36):0}
}
export function measures(s){
  const g=geometry(s)
  return [['floor','Ground floor','m²',s.length*s.width],...(g.loft?[['loft','Loft platform','m²',g.loft]]:[]),
    ['deck','Deck','m²',g.deckWidth*g.deck],[s.cladding,s.cladding,'m²',g.walls],
    ['glass','Glazed frontage','m²',g.glazing],[s.roof,s.roof,'m²',g.span*g.run*(tent(s)?2:1)]]
}
