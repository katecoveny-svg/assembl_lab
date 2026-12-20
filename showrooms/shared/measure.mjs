// Semantic takeoffs captured before render batching. Units are metres.
export function createTakeoff(){
  const items=[],ids=new Set()
  function add(id,group,zone,unit,quantity,basis){
    if(ids.has(id)||!Number.isFinite(quantity)||quantity<=0)throw new Error('Invalid or duplicate takeoff: '+id)
    ids.add(id);items.push(Object.freeze({id,group,zone,unit,quantity,basis}))
  }
  return Object.freeze({
    area:(id,group,zone,width,height,basis)=>{if(!(width>0&&height>0))throw Error('Invalid dimensions');add(id,group,zone,'m²',width*height,basis)},
    count:(id,group,zone,count,basis)=>{if(!Number.isInteger(count))throw Error('Invalid count');add(id,group,zone,'each',count,basis)},
    snapshot:()=>Object.freeze([...items])
  })
}
