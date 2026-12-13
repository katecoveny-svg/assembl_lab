// Use published hull length for stations. Keep LOA separate.
const m='https://www.maritimo.com.au/model/maritimo-'
const r='https://www.rivieraaustralia.com/models/'
export const custom='Custom concept'
export const sizes=[
  ['m55','Maritimo M55 Black Edition',17.13,5.22,1.47,17.31,m+'m55-black-edition/'],
  ['m60','Maritimo M60 Black Edition',18.34,5.23,1.52,18.53,m+'m60-black-edition/'],
  ['m75','Maritimo M75',22.86,6,1.70,23.07,m+'m75/'],
  ['6000','Riviera 6000 Sport Yacht',17.60,5.38,1.499,19.30,r+'6000-sport-yacht-platinum-edition/'],
  ['6800','Riviera 6800 Sport Yacht',19.88,5.56,1.65,22.18,r+'6800-sport-yacht-platinum-edition/'],
  ['72','Riviera 72 Sports Motor Yacht',22.02,6,1.95,23.86,r+'72-sports-motor-yacht/']
].map(([id,name,length,width,draft,overall,url])=>({id,name,length,width,draft,overall,url}))

export function changeSize(item){
  const {name=custom,length=20.4,width=5.5,draft=1.45,id}=item??{}
  return {size:name,length,width,draft,style:id&&!['6000','6800'].includes(id)?'Flybridge':'Sport cruiser',
    cut:false,deckSource:'Concept',run:'',aft:'',forward:''}
}

export function sizeField(s,{field,note,update}){
  field('size','Boat size',[custom,...sizes.map(m=>m.name)],name=>{
    update(changeSize(sizes.find(m=>m.name===name)))
  })
  const ref=sizes.find(m=>m.name===s.size)
  if(ref){
    note('Hull '+ref.length+' m · Overall '+ref.overall+' m · Beam '+ref.width+' m · Draught '+ref.draft+' m')
    const link=document.createElement('a')
    link.href=ref.url
    link.target='_blank'
    link.rel='noopener noreferrer'
    link.textContent='Manufacturer specifications ↗'
    document.getElementById('tools').append(link)
    note('Reference dimensions only. The hull form, interior and decks are generic. Changing size clears deck measurements.')
  }
}
